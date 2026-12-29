const ActivityEvent = require("../models/ActivityEvent");
const User = require("../models/User");
const { formatDateKey, diffDateKeys } = require("../utils/dates");
const { awardXP, syncGardenForSkill, checkAndUnlockAchievements } = require("./rewardEngine");
const { recalculateSkillMastery } = require("./skillMasteryEngine");

async function updateUserStreak(userId, timezone = "UTC", now = new Date()) {
  const user = await User.findById(userId);
  if (!user) return;
  const todayKey = formatDateKey(now, timezone);
  const lastKey = user.lastActiveDate ? formatDateKey(user.lastActiveDate, timezone) : null;

  if (!lastKey) {
    user.currentStreak = 1;
  } else {
    const gap = diffDateKeys(todayKey, lastKey);
    if (gap === 1) {
      user.currentStreak = (user.currentStreak || 0) + 1;
    } else if (gap > 1) {
      user.currentStreak = 1;
    }
  }
  if ((user.currentStreak || 0) > (user.longestStreak || 0)) {
    user.longestStreak = user.currentStreak;
  }
  user.lastActiveDate = now;
  await user.save();
}

/**
 * Central Activity Event Bus (idempotent).
 * Connects planning, learning, focus, revision, assessments, mastery, XP & garden.
 */
async function recordActivityEvent({
  userId,
  type,
  entityType = "",
  entityId = null,
  skillId = null,
  goalId = null,
  uniqueKey,
  xpSourceType = null,
  xpReason = "",
  payload = {},
  timezone = "UTC",
  milestoneCompleted = false,
  goalCompleted = false,
}) {
  const now = new Date();
  const dateKey = formatDateKey(now, timezone);

  let event = null;
  let isNew = false;

  try {
    event = await ActivityEvent.create({
      userId,
      type,
      entityType,
      entityId,
      skillId,
      goalId,
      uniqueKey,
      dateKey,
      payload,
      occurredAt: now,
    });
    isNew = true;
  } catch (err) {
    if (err && err.code === 11000) {
      event = await ActivityEvent.findOne({ userId, uniqueKey });
      return { event, duplicate: true, xpResult: { awarded: false, amount: 0 }, skill: null, unlockedAchievements: [] };
    }
    throw err;
  }

  // Update streak for meaningful actions
  await updateUserStreak(userId, timezone, now).catch(() => {});

  // Award XP if eligible
  let xpResult = { awarded: false, amount: 0 };
  if (xpSourceType) {
    xpResult = await awardXP({
      userId,
      sourceType: xpSourceType,
      activityKey: uniqueKey,
      sourceId: entityId,
      reason: xpReason,
      timezone,
    }).catch(() => ({ awarded: false, amount: 0 }));

    if (xpResult.awarded && event) {
      event.xpAwarded = xpResult.amount;
      await event.save().catch(() => {});
    }
  }

  // Recalculate skill mastery when learning evidence arrives
  let updatedSkill = null;
  if (skillId && ["quiz_submitted", "assessment_passed", "flashcard_reviewed", "revision_completed", "milestone_completed"].includes(type)) {
    updatedSkill = await recalculateSkillMastery(userId, skillId).catch(() => null);
  }

  // Sync Growth Garden visual progress
  if (skillId || milestoneCompleted || goalCompleted) {
    await syncGardenForSkill({
      userId,
      skillId,
      skillTitle: updatedSkill?.title || payload?.skillTitle || "",
      masteryEstimate: updatedSkill?.masteryEstimate || 0,
      milestoneCompleted,
      goalCompleted,
    }).catch(() => {});
  }

  // Check achievements asynchronously / safely
  const unlockedAchievements = isNew ? await checkAndUnlockAchievements(userId).catch(() => []) : [];

  return {
    event,
    duplicate: false,
    xpResult,
    skill: updatedSkill,
    unlockedAchievements,
  };
}

module.exports = { recordActivityEvent, updateUserStreak };
