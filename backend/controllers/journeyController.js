const Goal = require("../models/Goal");
const Roadmap = require("../models/Roadmap");
const Skill = require("../models/Skill");
const Milestone = require("../models/Milestone");
const Task = require("../models/Task");
const Note = require("../models/Note");
const { QuizAttempt } = require("../models/Quiz");
const { GOAL_TEMPLATES } = require("../config/constants");
const { roadmapOutputSchema, hasDependencyCycle, computeTreeLayout, buildTemplateRoadmap } = require("../services/roadmapEngine");
const { generateAI } = require("../services/aiService");
const { recordActivityEvent } = require("../services/activityEventService");
const { sanitizePlainText, sanitizeSlug } = require("../utils/sanitize");
const { sendSuccess, AppError, asyncHandler } = require("../utils/apiResponse");

async function refreshGoalProgress(userId, goalId) {
  if (!goalId) return;
  const [milestones, skills] = await Promise.all([
    Milestone.find({ userId, goalId }).select("isCompleted"),
    Skill.find({ userId, goalId }).select("status"),
  ]);
  const total = milestones.length + skills.length;
  if (total === 0) return;
  const doneMilestones = milestones.filter((m) => m.isCompleted).length;
  const doneSkills = skills.filter((s) => s.status === "mastered" || s.status === "proficient").length;
  const progress = Math.min(100, Math.round(((doneMilestones + doneSkills) / total) * 100));
  await Goal.updateOne({ _id: goalId, userId }, { $set: { progressPercent: progress } });
}

exports.getJourneyOverview = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const [goals, roadmaps, skills, milestones] = await Promise.all([
    Goal.find({ userId }).sort({ status: 1, createdAt: -1 }),
    Roadmap.find({ userId }).sort({ createdAt: -1 }),
    Skill.find({ userId }).sort({ createdAt: 1 }),
    Milestone.find({ userId }).sort({ order: 1 }),
  ]);

  return sendSuccess(res, { goals, roadmaps, skills, milestones, templates: GOAL_TEMPLATES });
});

exports.createGoal = asyncHandler(async (req, res) => {
  const { title, description, category, templateId, priority, targetDate, autoGenerateRoadmap = true } = req.body;
  const cleanTitle = sanitizePlainText(title, 160);
  if (!cleanTitle) throw new AppError(400, "Goal title is required", "VALIDATION_ERROR");

  const goal = await Goal.create({
    userId: req.user._id,
    title: cleanTitle,
    description: sanitizePlainText(description, 1000),
    category: sanitizePlainText(category || templateId || "custom", 60),
    templateId: templateId || "",
    priority: ["low", "medium", "high"].includes(priority) ? priority : "medium",
    targetDate: targetDate ? new Date(targetDate) : null,
  });

  if (autoGenerateRoadmap && templateId) {
    await createRoadmapFromBlueprint(req.user, goal, templateId);
  }

  return sendSuccess(res, goal, 201);
});

async function createRoadmapFromBlueprint(user, goal, templateId, customBlueprint = null, source = "template") {
  const blueprint = customBlueprint || buildTemplateRoadmap({
    templateId,
    goalTitle: goal.title,
    experienceLevel: user.experienceLevel || "beginner",
    availableDailyMinutes: user.availableDailyMinutes || 60,
  });

  const stageNames = [...new Set(blueprint.skills.map((s) => s.stage || "Core"))];
  const roadmap = await Roadmap.create({
    userId: user._id,
    goalId: goal._id,
    title: blueprint.title,
    description: blueprint.description || "",
    source,
    status: source === "ai" ? "draft" : "approved",
    estimatedWeeks: blueprint.estimatedWeeks || 8,
    stages: stageNames.map((name, order) => ({ name, order })),
  });

  const positions = computeTreeLayout(blueprint.skills);
  const keyMap = new Map();

  for (let i = 0; i < blueprint.skills.length; i++) {
    const def = blueprint.skills[i];
    const cleanKey = sanitizeSlug(def.key) || `skill-${i + 1}`;
    const doc = await Skill.create({
      userId: user._id,
      goalId: goal._id,
      roadmapId: roadmap._id,
      key: `${cleanKey}-${String(roadmap._id).slice(-4)}`,
      title: sanitizePlainText(def.title, 140),
      description: sanitizePlainText(def.description || "", 600),
      stage: sanitizePlainText(def.stage || "Core", 80),
      topics: Array.isArray(def.topics) ? def.topics.slice(0, 12) : [],
      estimatedHours: Math.max(1, Number(def.estimatedHours) || 10),
      resources: def.searchSuggestion
        ? [{ label: `Search: ${def.searchSuggestion}`, type: "search_suggestion", query: def.searchSuggestion }]
        : [],
      status: !def.prerequisites?.length ? "available" : "not_started",
      position: positions.get(def.key) || { x: 160 + (i % 3) * 260, y: 80 + Math.floor(i / 3) * 180 },
    });
    keyMap.set(def.key, doc);

    await Milestone.create({
      userId: user._id,
      goalId: goal._id,
      skillId: doc._id,
      title: def.milestoneTitle || `Checkpoint: ${doc.title}`,
      order: i,
    });
  }

  for (const def of blueprint.skills) {
    const doc = keyMap.get(def.key);
    if (doc && def.prerequisites?.length) {
      doc.prerequisites = def.prerequisites.map((k) => keyMap.get(k)?._id).filter(Boolean);
      await doc.save();
    }
  }

  return roadmap;
}

exports.generateRoadmap = asyncHandler(async (req, res) => {
  const { goalId, templateId, customPrompt } = req.body;
  const goal = await Goal.findOne({ _id: goalId, userId: req.user._id });
  if (!goal) throw new AppError(404, "Goal not found", "NOT_FOUND");

  const prompt = `Create a structured learning roadmap JSON for the goal "${goal.title}".
Experience level: ${req.user.experienceLevel || "beginner"}.
Daily available time: ${req.user.availableDailyMinutes || 60} minutes.
Additional context: """${sanitizePlainText(customPrompt || goal.description || "", 600)}"""
Do NOT invent external URLs. Use "searchSuggestion" strings instead.
Return strict JSON matching:
{
  "title": string,
  "description": string,
  "estimatedWeeks": number,
  "skills": [
    {
      "key": "slug-key",
      "title": string,
      "description": string,
      "stage": "Foundations|Core|Advanced|Production",
      "estimatedHours": number,
      "prerequisites": ["earlier-slug-key"],
      "topics": [string],
      "milestoneTitle": string,
      "searchSuggestion": string
    }
  ]
}
Include 5 to 8 skills with NO circular prerequisites.`;

  const aiResult = await generateAI({
    userId: req.user._id,
    timezone: req.user.timezone || "UTC",
    feature: "roadmap_generation",
    prompt,
    jsonMode: true,
    schema: roadmapOutputSchema,
    fallbackFn: () => buildTemplateRoadmap({
      templateId: templateId || goal.templateId || "custom",
      goalTitle: goal.title,
      experienceLevel: req.user.experienceLevel || "beginner",
      availableDailyMinutes: req.user.availableDailyMinutes || 60,
    }),
  });

  // Verify no dependency cycles
  const blueprint = aiResult.data;
  const cycle = hasDependencyCycle(blueprint.skills.map((s) => ({ id: s.key, prerequisites: s.prerequisites })));
  if (cycle) {
    blueprint.skills.forEach((s) => { s.prerequisites = []; });
  }

  const roadmap = await createRoadmapFromBlueprint(
    req.user,
    goal,
    templateId || goal.templateId || "custom",
    blueprint,
    aiResult.isFallback ? "template" : "ai"
  );

  return sendSuccess(res, { roadmap, isFallback: aiResult.isFallback }, 201);
});

exports.updateGoal = asyncHandler(async (req, res) => {
  const goal = await Goal.findOne({ _id: req.params.id, userId: req.user._id });
  if (!goal) throw new AppError(404, "Goal not found", "NOT_FOUND");

  const { title, description, priority, status, targetDate } = req.body;
  const wasCompleted = goal.status === "completed";

  if (title !== undefined) goal.title = sanitizePlainText(title, 160);
  if (description !== undefined) goal.description = sanitizePlainText(description, 1000);
  if (["low", "medium", "high"].includes(priority)) goal.priority = priority;
  if (["active", "paused", "completed", "archived"].includes(status)) goal.status = status;
  if (targetDate !== undefined) goal.targetDate = targetDate ? new Date(targetDate) : null;

  if (goal.status === "completed" && !wasCompleted) {
    goal.completedAt = new Date();
    goal.progressPercent = 100;
    await goal.save();
    await recordActivityEvent({
      userId: req.user._id,
      type: "goal_completed",
      entityType: "Goal",
      entityId: goal._id,
      goalId: goal._id,
      uniqueKey: `goal_completed:${goal._id}`,
      xpSourceType: "goal_completed",
      xpReason: `Completed goal: ${goal.title}`,
      timezone: req.user.timezone || "UTC",
      goalCompleted: true,
    });
  } else {
    await goal.save();
  }

  return sendSuccess(res, goal);
});

exports.deleteGoal = asyncHandler(async (req, res) => {
  const goal = await Goal.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
  if (!goal) throw new AppError(404, "Goal not found", "NOT_FOUND");
  await Promise.all([
    Roadmap.deleteMany({ goalId: goal._id, userId: req.user._id }),
    Skill.deleteMany({ goalId: goal._id, userId: req.user._id }),
    Milestone.deleteMany({ goalId: goal._id, userId: req.user._id }),
  ]);
  return sendSuccess(res, { message: "Goal removed" });
});

exports.approveRoadmap = asyncHandler(async (req, res) => {
  const roadmap = await Roadmap.findOneAndUpdate(
    { _id: req.params.id, userId: req.user._id },
    { $set: { status: "approved", approvedAt: new Date() } },
    { new: true }
  );
  if (!roadmap) throw new AppError(404, "Roadmap not found", "NOT_FOUND");
  return sendSuccess(res, roadmap);
});

exports.createSkill = asyncHandler(async (req, res) => {
  const { goalId, title, description, stage, estimatedHours, prerequisites = [], topics = [] } = req.body;
  const cleanTitle = sanitizePlainText(title, 140);
  if (!cleanTitle) throw new AppError(400, "Skill title is required", "VALIDATION_ERROR");

  // Cycle check if prerequisites provided
  if (prerequisites.length > 0 && goalId) {
    const existing = await Skill.find({ userId: req.user._id, goalId }).select("_id prerequisites");
    const testNodes = [
      ...existing.map((s) => ({ id: String(s._id), prerequisites: (s.prerequisites || []).map(String) })),
      { id: "__new__", prerequisites: prerequisites.map(String) },
    ];
    if (hasDependencyCycle(testNodes)) {
      throw new AppError(400, "Cannot add prerequisite: dependency cycle detected", "CYCLE_DETECTED");
    }
  }

  const skill = await Skill.create({
    userId: req.user._id,
    goalId: goalId || null,
    key: `${sanitizeSlug(cleanTitle) || "skill"}-${Date.now().toString(36)}`,
    title: cleanTitle,
    description: sanitizePlainText(description || "", 600),
    stage: sanitizePlainText(stage || "Core", 80),
    estimatedHours: Math.max(1, Number(estimatedHours) || 10),
    prerequisites,
    topics: Array.isArray(topics) ? topics.slice(0, 12) : [],
    position: { x: 240 + Math.round(Math.random() * 240), y: 120 + Math.round(Math.random() * 180) },
    status: prerequisites.length ? "not_started" : "available",
  });

  return sendSuccess(res, skill, 201);
});

exports.updateSkill = asyncHandler(async (req, res) => {
  const skill = await Skill.findOne({ _id: req.params.id, userId: req.user._id });
  if (!skill) throw new AppError(404, "Skill not found", "NOT_FOUND");

  const { title, description, stage, status, manualOverride, position, prerequisites, topics } = req.body;
  if (title !== undefined) skill.title = sanitizePlainText(title, 140);
  if (description !== undefined) skill.description = sanitizePlainText(description, 600);
  if (stage !== undefined) skill.stage = sanitizePlainText(stage, 80);
  if (Array.isArray(topics)) skill.topics = topics.slice(0, 15).map((t) => sanitizePlainText(t, 80));
  if (position && typeof position.x === "number" && typeof position.y === "number") {
    skill.position = { x: Math.round(position.x), y: Math.round(position.y) };
  }
  if (Array.isArray(prerequisites)) {
    const others = await Skill.find({ userId: req.user._id, goalId: skill.goalId, _id: { $ne: skill._id } }).select("_id prerequisites");
    const graph = [
      ...others.map((s) => ({ id: String(s._id), prerequisites: (s.prerequisites || []).map(String) })),
      { id: String(skill._id), prerequisites: prerequisites.map(String) },
    ];
    if (hasDependencyCycle(graph)) {
      throw new AppError(400, "Updating prerequisites would create a circular dependency", "CYCLE_DETECTED");
    }
    skill.prerequisites = prerequisites;
  }
  if (["not_started", "available", "in_progress", "needs_revision", "proficient", "mastered"].includes(status)) {
    skill.status = status;
    skill.manualOverride = manualOverride !== undefined ? Boolean(manualOverride) : true;
  }
  await skill.save();
  await refreshGoalProgress(req.user._id, skill.goalId);
  return sendSuccess(res, skill);
});

exports.getSkillDetails = asyncHandler(async (req, res) => {
  const skill = await Skill.findOne({ _id: req.params.id, userId: req.user._id });
  if (!skill) throw new AppError(404, "Skill not found", "NOT_FOUND");
  const [tasks, notes, milestones, attempts] = await Promise.all([
    Task.find({ userId: req.user._id, skillId: skill._id }).sort({ createdAt: -1 }).limit(20),
    Note.find({ userId: req.user._id, skillIds: skill._id }).select("title folder updatedAt").limit(20),
    Milestone.find({ userId: req.user._id, skillId: skill._id }).sort({ order: 1 }),
    QuizAttempt.find({ userId: req.user._id, skillId: skill._id }).sort({ completedAt: -1 }).limit(10),
  ]);
  return sendSuccess(res, { skill, tasks, notes, milestones, attempts });
});

exports.toggleMilestone = asyncHandler(async (req, res) => {
  const milestone = await Milestone.findOne({ _id: req.params.id, userId: req.user._id });
  if (!milestone) throw new AppError(404, "Milestone not found", "NOT_FOUND");

  milestone.isCompleted = !milestone.isCompleted;
  milestone.completedAt = milestone.isCompleted ? new Date() : null;
  await milestone.save();

  let eventResult = null;
  if (milestone.isCompleted) {
    eventResult = await recordActivityEvent({
      userId: req.user._id,
      type: "milestone_completed",
      entityType: "Milestone",
      entityId: milestone._id,
      skillId: milestone.skillId,
      goalId: milestone.goalId,
      uniqueKey: `milestone:${milestone._id}`,
      xpSourceType: "milestone_completed",
      xpReason: `Milestone: ${milestone.title}`,
      timezone: req.user.timezone || "UTC",
      milestoneCompleted: true,
    });
  }

  await refreshGoalProgress(req.user._id, milestone.goalId);
  return sendSuccess(res, { milestone, xpAwarded: eventResult?.xpResult?.amount || 0 });
});

exports.createMilestone = asyncHandler(async (req, res) => {
  const { goalId, skillId, title, dueDate, type } = req.body;
  const cleanTitle = sanitizePlainText(title, 180);
  if (!goalId || !cleanTitle) throw new AppError(400, "Goal and milestone title are required", "VALIDATION_ERROR");
  const goal = await Goal.findOne({ _id: goalId, userId: req.user._id });
  if (!goal) throw new AppError(404, "Goal not found", "NOT_FOUND");

  const milestone = await Milestone.create({
    userId: req.user._id,
    goalId,
    skillId: skillId || null,
    title: cleanTitle,
    dueDate: dueDate ? new Date(dueDate) : null,
    type: ["practice", "project", "assessment", "milestone"].includes(type) ? type : "milestone",
  });
  return sendSuccess(res, milestone, 201);
});
