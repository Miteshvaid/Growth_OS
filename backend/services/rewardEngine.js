const XPLedger = require("../models/XPLedger");
const User = require("../models/User");
const Garden = require("../models/Garden");
const UserAchievement = require("../models/UserAchievement");
const Task = require("../models/Task");
const FocusCheckin = require("../models/FocusCheckin");
const Note = require("../models/Note");
const Flashcard = require("../models/Flashcard");
const Milestone = require("../models/Milestone");
const Notification = require("../models/Notification");
const { QuizAttempt } = require("../models/Quiz");
const { XP_RULES, ACHIEVEMENTS, calculateLevelFromXP } = require("../config/constants");
const { formatDateKey } = require("../utils/dates");

async function ensureGarden(userId) {
  let garden = await Garden.findOne({ userId });
  if (!garden) {
    garden = await Garden.create({
      userId,
      name: "My Growth Garden",
      theme: "spring",
      timeOfDay: "auto",
      unlockedAreas: 1,
      items: [
        { species: "pathway", label: "Entry Stepping Stones", category: "pathway", x: 600, y: 520, scale: 1 },
        { species: "sprout", label: "First Seed", category: "plant", x: 540, y: 390, scale: 1, growthStage: 1 },
      ],
    });
  }
  return garden;
}

/**
 * Server-authoritative idempotent XP award with anti-farming daily caps.
 */
async function awardXP({ userId, sourceType, activityKey, sourceId = null, reason = "", timezone = "UTC", customAmount = null }) {
  const rule = XP_RULES[sourceType];
  if (!rule && customAmount === null) {
    return { awarded: false, amount: 0, reason: "unknown_rule" };
  }

  const dateKey = formatDateKey(new Date(), timezone);
  const amount = customAmount !== null ? Math.max(0, Math.round(customAmount)) : rule.xp;

  // Idempotency check
  const existing = await XPLedger.findOne({ userId, activityKey });
  if (existing) {
    return { awarded: false, amount: 0, reason: "duplicate_activity" };
  }

  // Daily anti-farming cap
  if (rule && rule.dailyCapCount) {
    const todayCount = await XPLedger.countDocuments({ userId, dateKey, sourceType });
    if (todayCount >= rule.dailyCapCount) {
      return { awarded: false, amount: 0, reason: "daily_cap_reached" };
    }
  }

  try {
    await XPLedger.create({
      userId,
      activityKey,
      sourceType,
      sourceId,
      reason: reason || rule?.label || sourceType,
      amount,
      dateKey,
    });
  } catch (err) {
    if (err && err.code === 11000) {
      return { awarded: false, amount: 0, reason: "duplicate_activity" };
    }
    throw err;
  }

  const user = await User.findById(userId);
  if (!user) return { awarded: false, amount: 0 };

  const newXP = (user.xp || 0) + amount;
  const levelInfo = calculateLevelFromXP(newXP);
  const leveledUp = levelInfo.level > (user.level || 1);

  user.xp = newXP;
  user.level = levelInfo.level;
  await user.save();

  // Expand garden areas gently at levels 3, 6, 9
  const garden = await ensureGarden(userId);
  const targetAreas = levelInfo.level >= 9 ? 4 : levelInfo.level >= 6 ? 3 : levelInfo.level >= 3 ? 2 : 1;
  if (targetAreas > garden.unlockedAreas) {
    garden.unlockedAreas = targetAreas;
  }
  garden.lastTendedAt = new Date();
  await garden.save();

  if (leveledUp) {
    await Notification.create({
      userId,
      type: "achievement",
      title: `Growth Level ${levelInfo.level} Reached`,
      body: "New botanical species and garden space are ready to explore.",
      link: "/garden",
      dedupeKey: `level_up_${levelInfo.level}`,
    }).catch(() => {});
  }

  return {
    awarded: true,
    amount,
    totalXP: newXP,
    level: levelInfo.level,
    leveledUp,
    levelInfo,
  };
}

/**
 * Grow or plant a skill-linked botanical item when a user progresses.
 */
async function syncGardenForSkill({ userId, skillId, skillTitle, masteryEstimate = 0, milestoneCompleted = false, goalCompleted = false }) {
  const garden = await ensureGarden(userId);
  let item = garden.items.find((i) => i.skillId && String(i.skillId) === String(skillId));

  const targetStage = masteryEstimate >= 85 ? 5 : masteryEstimate >= 65 ? 4 : masteryEstimate >= 40 ? 3 : masteryEstimate >= 15 ? 2 : 1;

  if (!item && skillId) {
    const idx = garden.items.length;
    const angle = (idx * 2.39996) % (Math.PI * 2); // golden angle spiral
    const radius = 90 + Math.min(240, idx * 24);
    const x = Math.max(90, Math.min(1110, Math.round(600 + Math.cos(angle) * radius * 1.45)));
    const y = Math.max(120, Math.min(610, Math.round(370 + Math.sin(angle) * radius * 0.72)));
    const speciesList = ["sprout", "lavender", "fern", "sunburst"];
    garden.items.push({
      species: targetStage >= 4 ? "sakura" : speciesList[idx % speciesList.length],
      label: skillTitle || "Skill Plant",
      category: targetStage >= 4 ? "tree" : "plant",
      skillId,
      growthStage: targetStage,
      x,
      y,
      scale: 1,
    });
  } else if (item && targetStage > item.growthStage) {
    item.growthStage = targetStage;
    if (targetStage >= 5 && item.category !== "tree") {
      item.species = "oak";
      item.category = "tree";
    }
  }

  if (milestoneCompleted) {
    const hasTreeCount = garden.items.filter((i) => i.category === "tree").length;
    if (hasTreeCount < 12) {
      garden.items.push({
        species: "sakura",
        label: skillTitle ? `${skillTitle} Tree` : "Milestone Blossom",
        category: "tree",
        skillId: skillId || null,
        growthStage: 4,
        x: Math.max(110, Math.min(1090, 260 + (hasTreeCount * 140) % 720)),
        y: Math.max(140, Math.min(580, 200 + Math.floor(hasTreeCount / 4) * 140)),
        scale: 1.05,
      });
    }
  }

  if (goalCompleted) {
    garden.unlockedAreas = Math.min(4, Math.max(garden.unlockedAreas, 2));
    garden.items.push({
      species: "arch",
      label: "Goal Completed Monument",
      category: "monument",
      growthStage: 5,
      x: 600,
      y: 160,
      scale: 1.15,
    });
  }

  garden.lastTendedAt = new Date();
  await garden.save();
  return garden;
}

async function checkAndUnlockAchievements(userId) {
  const [
    existing,
    completedTasks,
    focusSessions,
    notesCount,
    flashcards,
    passedQuizzes,
    completedMilestones,
    garden,
    user,
  ] = await Promise.all([
    UserAchievement.find({ userId }).select("code"),
    Task.countDocuments({ userId, status: "done" }),
    FocusCheckin.countDocuments({ userId, mode: { $in: ["pomodoro", "stopwatch", "custom"] } }),
    Note.countDocuments({ userId, isArchived: false }),
    Flashcard.find({ userId }).select("reviewHistory"),
    QuizAttempt.countDocuments({ userId, passed: true }),
    Milestone.countDocuments({ userId, isCompleted: true }),
    Garden.findOne({ userId }),
    User.findById(userId).select("currentStreak longestStreak timezone"),
  ]);

  const unlockedSet = new Set(existing.map((a) => a.code));
  const reviewCount = flashcards.reduce((s, f) => s + (f.reviewHistory?.length || 0), 0);
  const gardenItemCount = garden?.items?.length || 0;
  const maxStreak = Math.max(user?.currentStreak || 0, user?.longestStreak || 0);

  const checks = {
    first_step: completedTasks >= 1,
    focus_spark: focusSessions >= 1,
    five_focus: focusSessions >= 5,
    knowledge_keeper: notesCount >= 3,
    recall_builder: reviewCount >= 10,
    quiz_pass: passedQuizzes >= 1,
    milestone_tree: completedMilestones >= 1,
    week_streak: maxStreak >= 7,
    garden_architect: gardenItemCount >= 5,
  };

  const newlyUnlocked = [];
  for (const def of ACHIEVEMENTS) {
    if (unlockedSet.has(def.code)) continue;
    if (!checks[def.code]) continue;

    try {
      const created = await UserAchievement.create({
        userId,
        code: def.code,
        title: def.title,
        description: def.description,
        category: def.category,
        icon: def.icon,
        xpReward: def.xpReward,
      });
      newlyUnlocked.push(created);

      await awardXP({
        userId,
        sourceType: "milestone_completed",
        activityKey: `achievement:${def.code}`,
        sourceId: created._id,
        reason: `Achievement: ${def.title}`,
        timezone: user?.timezone || "UTC",
        customAmount: def.xpReward,
      });

      await Notification.create({
        userId,
        type: "achievement",
        title: `Unlocked: ${def.title}`,
        body: def.description,
        link: "/garden",
        dedupeKey: `ach_${def.code}`,
      }).catch(() => {});
    } catch {
      // Ignore duplicate unlock races
    }
  }

  return newlyUnlocked;
}

module.exports = {
  ensureGarden,
  awardXP,
  syncGardenForSkill,
  checkAndUnlockAchievements,
};
