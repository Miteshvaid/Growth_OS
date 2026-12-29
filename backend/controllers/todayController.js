const DailyPlan = require("../models/DailyPlan");
const Task = require("../models/Task");
const Flashcard = require("../models/Flashcard");
const Skill = require("../models/Skill");
const Milestone = require("../models/Milestone");
const FocusCheckin = require("../models/FocusCheckin");
const Reflection = require("../models/Reflection");
const XPLedger = require("../models/XPLedger");
const Garden = require("../models/Garden");
const { generateAdaptiveDailyPlan } = require("../services/adaptivePlanningEngine");
const { buildRecoveryAssessment } = require("../services/recoveryEngine");
const { generateCoachRecommendations } = require("../services/coachEngine");
const { recordActivityEvent } = require("../services/activityEventService");
const { ensureGarden } = require("../services/rewardEngine");
const { calculateLevelFromXP } = require("../config/constants");
const { formatDateKey } = require("../utils/dates");
const { sanitizePlainText } = require("../utils/sanitize");
const { sendSuccess, AppError, asyncHandler } = require("../utils/apiResponse");

async function buildTodayContext(user, overrides = {}) {
  const userId = user._id;
  const tz = user.timezone || "UTC";
  const now = new Date();
  const todayKey = formatDateKey(now, tz);

  const [
    tasks,
    dueFlashcards,
    skills,
    milestones,
    todayCheckins,
    todayXP,
    reflection,
    garden,
    existingPlan,
  ] = await Promise.all([
    Task.find({ userId }).sort({ dueDate: 1, priority: -1, createdAt: -1 }),
    Flashcard.find({ userId, "fsrs.dueDate": { $lte: now } }).select("deckId skillId front").limit(50),
    Skill.find({ userId }).sort({ masteryEstimate: 1 }).select("title stage status masteryEstimate confidence evidenceCount weakTopics"),
    Milestone.find({ userId, isCompleted: false }).sort({ order: 1 }).limit(10),
    FocusCheckin.find({ userId, date: todayKey }),
    XPLedger.find({ userId, dateKey: todayKey }).select("amount reason sourceType"),
    Reflection.findOne({ userId, dateKey: todayKey }),
    ensureGarden(userId),
    DailyPlan.findOne({ userId, dateKey: todayKey }),
  ]);

  const overdueTasks = tasks.filter((t) => t.status !== "done" && t.dueDate && new Date(t.dueDate) < new Date(now.setHours(0, 0, 0, 0)));
  const recovery = buildRecoveryAssessment({
    lastActiveDate: user.lastActiveDate,
    overdueTasks,
    dueRevisionCount: dueFlashcards.length,
    timezone: tz,
  });

  const skillsNeedingRevision = skills.filter((s) => s.status === "needs_revision" || (s.evidenceCount >= 1 && s.masteryEstimate < 60));
  const avgFocusMinutes = todayCheckins.length > 0
    ? Math.round(todayCheckins.reduce((s, c) => s + (c.duration || 25), 0) / todayCheckins.length)
    : 25;

  const availableMinutes = overrides.availableMinutes || existingPlan?.availableMinutes || user.availableDailyMinutes || 60;
  const energyLevel = overrides.energyLevel || existingPlan?.energyLevel || reflection?.energyLevel || 3;

  let plan = existingPlan;
  if (!plan || overrides.forceRegenerate) {
    // Preserve user-locked items when regenerating
    const lockedItems = existingPlan?.items?.filter((i) => i.isLocked) || [];
    const generated = generateAdaptiveDailyPlan({
      tasks,
      dueFlashcards,
      skillsNeedingRevision,
      milestones,
      availableMinutes,
      energyLevel,
      avgFocusMinutes,
      isComeback: recovery.isComeback,
      lockedItems,
    });

    if (plan) {
      plan.availableMinutes = availableMinutes;
      plan.energyLevel = energyLevel;
      plan.isComebackPlan = recovery.isComeback;
      plan.items = generated.items;
      plan.topThreeIds = generated.topThreeIds;
      plan.totalPlannedMinutes = generated.totalPlannedMinutes;
      plan.aiRecommendation = generated.aiRecommendation;
      plan.status = "suggested";
      await plan.save();
    } else {
      plan = await DailyPlan.create({
        userId,
        dateKey: todayKey,
        availableMinutes,
        energyLevel,
        status: "suggested",
        isComebackPlan: recovery.isComeback,
        items: generated.items,
        topThreeIds: generated.topThreeIds,
        totalPlannedMinutes: generated.totalPlannedMinutes,
        aiRecommendation: generated.aiRecommendation,
      });
    }
  }

  const upcomingDeadlines = tasks
    .filter((t) => t.status !== "done" && t.dueDate)
    .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))
    .slice(0, 5);

  const xpToday = todayXP.reduce((s, x) => s + (x.amount || 0), 0);
  const focusMinutesToday = todayCheckins.reduce((s, c) => s + (c.duration || 0), 0);
  const completedTodayCount = tasks.filter(
    (t) => t.status === "done" && t.completedAt && formatDateKey(t.completedAt, tz) === todayKey
  ).length;

  return {
    dateKey: todayKey,
    timezone: tz,
    plan,
    recovery,
    dueRevisionsCount: dueFlashcards.length,
    upcomingDeadlines,
    activeSkills: skills.slice(0, 6),
    nextMilestone: milestones[0] || null,
    summary: {
      xpToday,
      focusMinutesToday,
      sessionsToday: todayCheckins.length,
      completedTodayCount,
      openTasksCount: tasks.filter((t) => t.status !== "done").length,
      currentStreak: user.currentStreak || 0,
      levelInfo: calculateLevelFromXP(user.xp || 0),
    },
    gardenPreview: {
      name: garden.name,
      theme: garden.theme,
      itemCount: garden.items.length,
      unlockedAreas: garden.unlockedAreas,
      items: garden.items.slice(0, 8),
    },
    reflection,
  };
}

exports.getToday = asyncHandler(async (req, res) => {
  const data = await buildTodayContext(req.user);
  const coach = await generateCoachRecommendations({ userId: req.user._id, timezone: req.user.timezone || "UTC" });
  return sendSuccess(res, { ...data, coach });
});

exports.regeneratePlan = asyncHandler(async (req, res) => {
  const availableMinutes = Math.max(15, Math.min(480, Number(req.body.availableMinutes) || req.user.availableDailyMinutes || 60));
  const energyLevel = Math.max(1, Math.min(5, Number(req.body.energyLevel) || 3));
  const data = await buildTodayContext(req.user, { availableMinutes, energyLevel, forceRegenerate: true });
  return sendSuccess(res, data);
});

exports.approvePlan = asyncHandler(async (req, res) => {
  const tz = req.user.timezone || "UTC";
  const dateKey = formatDateKey(new Date(), tz);
  const plan = await DailyPlan.findOne({ userId: req.user._id, dateKey });
  if (!plan) throw new AppError(404, "No daily plan found for today", "NOT_FOUND");
  plan.status = "approved";
  plan.approvedAt = new Date();
  await plan.save();
  return sendSuccess(res, plan);
});

exports.updatePlanItem = asyncHandler(async (req, res) => {
  const { itemId } = req.params;
  const { status, isLocked, estimatedMinutes } = req.body;
  const dateKey = formatDateKey(new Date(), req.user.timezone || "UTC");
  const plan = await DailyPlan.findOne({ userId: req.user._id, dateKey });
  if (!plan) throw new AppError(404, "Plan not found", "NOT_FOUND");

  const item = plan.items.find((i) => i.itemId === itemId);
  if (!item) throw new AppError(404, "Plan item not found", "NOT_FOUND");

  if (["pending", "completed", "skipped"].includes(status)) item.status = status;
  if (typeof isLocked === "boolean") item.isLocked = isLocked;
  if (estimatedMinutes) item.estimatedMinutes = Math.max(5, Math.min(240, Number(estimatedMinutes)));
  plan.totalPlannedMinutes = plan.items.filter((i) => i.status !== "skipped").reduce((s, i) => s + (i.estimatedMinutes || 25), 0);
  await plan.save();

  return sendSuccess(res, plan);
});

exports.acceptComebackReschedule = asyncHandler(async (req, res) => {
  const { taskIds = [] } = req.body;
  const keepSet = new Set(taskIds.map(String));
  const tomorrow = new Date(Date.now() + 86400000);
  const nextWeek = new Date(Date.now() + 3 * 86400000);
  const now = new Date();

  const overdue = await Task.find({
    userId: req.user._id,
    status: { $ne: "done" },
    dueDate: { $lt: new Date(now.setHours(0, 0, 0, 0)) },
  });

  for (const t of overdue) {
    t.dueDate = keepSet.has(String(t._id)) ? tomorrow : nextWeek;
    await t.save();
  }

  return sendSuccess(res, { message: "Schedule gently adjusted for a calm comeback." });
});

exports.saveReflection = asyncHandler(async (req, res) => {
  const tz = req.user.timezone || "UTC";
  const dateKey = formatDateKey(new Date(), tz);
  const { energyLevel, mood, wins, blockers, tomorrowFocus } = req.body;

  const reflection = await Reflection.findOneAndUpdate(
    { userId: req.user._id, dateKey },
    {
      $set: {
        energyLevel: Math.max(1, Math.min(5, Number(energyLevel) || 3)),
        mood: ["energized", "calm", "focused", "tired", "overwhelmed"].includes(mood) ? mood : "calm",
        wins: sanitizePlainText(wins, 1000),
        blockers: sanitizePlainText(blockers, 1000),
        tomorrowFocus: sanitizePlainText(tomorrowFocus, 500),
        completedAt: new Date(),
      },
    },
    { upsert: true, new: true }
  );

  const eventResult = await recordActivityEvent({
    userId: req.user._id,
    type: "daily_reflection",
    entityType: "Reflection",
    entityId: reflection._id,
    uniqueKey: `reflection:${dateKey}`,
    xpSourceType: "daily_reflection",
    xpReason: "End-of-day reflection",
    timezone: tz,
  });

  return sendSuccess(res, { reflection, xpAwarded: eventResult.xpResult?.amount || 0 });
});
