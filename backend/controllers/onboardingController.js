const User = require("../models/User");
const Goal = require("../models/Goal");
const Roadmap = require("../models/Roadmap");
const Skill = require("../models/Skill");
const Milestone = require("../models/Milestone");
const { GOAL_TEMPLATES } = require("../config/constants");
const { buildTemplateRoadmap, computeTreeLayout } = require("../services/roadmapEngine");
const { ensureGarden } = require("../services/rewardEngine");
const { sanitizePlainText } = require("../utils/sanitize");
const { isValidTimeZone } = require("../utils/dates");
const { sendSuccess, asyncHandler } = require("../utils/apiResponse");

exports.getTemplates = asyncHandler(async (req, res) => {
  return sendSuccess(res, GOAL_TEMPLATES);
});

exports.completeOnboarding = asyncHandler(async (req, res) => {
  const {
    name,
    templateId = "custom",
    goalTitle,
    goalDescription,
    experienceLevel = "beginner",
    existingSkills = [],
    interests = [],
    availableDailyMinutes = 60,
    targetDate = null,
    preferredSchedule = "flexible",
    timezone = "UTC",
    emailOptIn = true,
    customSkills = null,
  } = req.body;

  const user = await User.findById(req.user._id);
  if (name && sanitizePlainText(name, 100).length >= 2) user.name = sanitizePlainText(name, 100);
  if (["beginner", "intermediate", "advanced"].includes(experienceLevel)) user.experienceLevel = experienceLevel;
  if (["morning", "afternoon", "evening", "flexible"].includes(preferredSchedule)) user.preferredSchedule = preferredSchedule;
  if (isValidTimeZone(timezone)) user.timezone = timezone;
  user.availableDailyMinutes = Math.max(15, Math.min(480, Number(availableDailyMinutes) || 60));
  user.dailyFocusTargetMinutes = user.availableDailyMinutes;
  user.weeklyFocusTargetMinutes = user.availableDailyMinutes * 6;
  user.interests = Array.isArray(interests) ? interests.slice(0, 15).map((s) => sanitizePlainText(s, 60)).filter(Boolean) : [];
  user.selfReportedSkills = Array.isArray(existingSkills) ? existingSkills.slice(0, 25).map((s) => sanitizePlainText(s, 60)).filter(Boolean) : [];
  user.preferences.emailOptIn = Boolean(emailOptIn);
  user.onboardingCompleted = true;
  await user.save();

  // Build roadmap draft from selected template or user-edited list
  const blueprint = buildTemplateRoadmap({
    templateId,
    goalTitle: sanitizePlainText(goalTitle, 160),
    experienceLevel: user.experienceLevel,
    availableDailyMinutes: user.availableDailyMinutes,
  });

  const goal = await Goal.create({
    userId: user._id,
    title: sanitizePlainText(goalTitle, 160) || blueprint.title.replace(/ Roadmap$/, ""),
    description: sanitizePlainText(goalDescription, 1000) || blueprint.description,
    category: templateId,
    templateId,
    priority: "high",
    status: "active",
    targetDate: targetDate ? new Date(targetDate) : new Date(Date.now() + blueprint.estimatedWeeks * 7 * 86400000),
  });

  const skillDefs = Array.isArray(customSkills) && customSkills.length > 0 ? customSkills : blueprint.skills;
  const stageSet = [...new Set(skillDefs.map((s) => s.stage || "Core"))];
  const roadmap = await Roadmap.create({
    userId: user._id,
    goalId: goal._id,
    title: `${goal.title} Roadmap`,
    description: goal.description,
    source: "template",
    status: "approved",
    estimatedWeeks: blueprint.estimatedWeeks,
    stages: stageSet.map((s, idx) => ({ name: s, order: idx })),
    approvedAt: new Date(),
  });

  const positions = computeTreeLayout(skillDefs);
  const createdSkills = [];
  const keyToDoc = new Map();

  for (const def of skillDefs) {
    const pos = positions.get(def.key) || { x: 200, y: 120 };
    const doc = await Skill.create({
      userId: user._id,
      goalId: goal._id,
      roadmapId: roadmap._id,
      key: def.key,
      title: sanitizePlainText(def.title, 140),
      description: sanitizePlainText(def.description || "", 600),
      stage: sanitizePlainText(def.stage || "Core", 80),
      topics: Array.isArray(def.topics) ? def.topics.slice(0, 12) : [],
      estimatedHours: Math.max(1, Number(def.estimatedHours) || 10),
      resources: def.searchSuggestion
        ? [{ label: `Search: ${def.searchSuggestion}`, type: "search_suggestion", query: def.searchSuggestion }]
        : [],
      status: !def.prerequisites?.length ? "available" : "not_started",
      position: pos,
    });
    createdSkills.push(doc);
    keyToDoc.set(def.key, doc);
  }

  // Link prerequisites & create milestones
  for (let i = 0; i < skillDefs.length; i++) {
    const def = skillDefs[i];
    const doc = keyToDoc.get(def.key);
    if (doc && Array.isArray(def.prerequisites) && def.prerequisites.length > 0) {
      doc.prerequisites = def.prerequisites.map((k) => keyToDoc.get(k)?._id).filter(Boolean);
      await doc.save();
    }
    await Milestone.create({
      userId: user._id,
      goalId: goal._id,
      skillId: doc._id,
      title: def.milestoneTitle || `Complete practical checkpoint: ${def.title}`,
      order: i,
      type: "milestone",
    });
  }

  // Initialize garden with a seed for the user's goal
  const garden = await ensureGarden(user._id);
  if (createdSkills[0] && !garden.items.some((i) => String(i.skillId) === String(createdSkills[0]._id))) {
    garden.items.push({
      species: "sprout",
      label: createdSkills[0].title,
      category: "plant",
      skillId: createdSkills[0]._id,
      goalId: goal._id,
      growthStage: 1,
      x: 420,
      y: 350,
      scale: 1,
    });
    await garden.save();
  }

  return sendSuccess(
    res,
    { user: user.toSafeObject(), goal, roadmap, skillsCount: createdSkills.length },
    201
  );
});
