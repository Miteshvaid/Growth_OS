const FocusCheckin = require("../models/FocusCheckin");
const Task = require("../models/Task");
const Note = require("../models/Note");
const Skill = require("../models/Skill");
const XPLedger = require("../models/XPLedger");
const Flashcard = require("../models/Flashcard");
const { QuizAttempt } = require("../models/Quiz");
const { formatDateKey, getDateWindowKeys, diffDateKeys, addDaysToDateKey } = require("../utils/dates");

/**
 * Pure streak computation from sorted unique YYYY-MM-DD keys.
 */
function computeStreaks(uniqueDateKeys = [], todayKey = "") {
  if (!uniqueDateKeys.length) return { currentStreak: 0, maxStreak: 0 };
  const sorted = [...new Set(uniqueDateKeys)].sort();
  let maxStreak = 1;
  let running = 1;

  for (let i = 1; i < sorted.length; i++) {
    const diff = diffDateKeys(sorted[i], sorted[i - 1]);
    if (diff === 1) {
      running += 1;
      if (running > maxStreak) maxStreak = running;
    } else if (diff > 1) {
      running = 1;
    }
  }

  const last = sorted[sorted.length - 1];
  const gapFromToday = todayKey ? diffDateKeys(todayKey, last) : 0;
  const currentStreak = gapFromToday <= 1 ? running : 0;
  return { currentStreak, maxStreak };
}

/**
 * Pure Reality Check computation comparing planned vs actual effort.
 */
function computeRealityCheck({ tasks = [], focusSessions = [] }) {
  const completedTasks = tasks.filter((t) => t.status === "done");
  const totalEstimatedMins = tasks.reduce((s, t) => s + (t.estimatedMinutes || 0), 0);
  const completedEstimatedMins = completedTasks.reduce((s, t) => s + (t.estimatedMinutes || 0), 0);
  const actualFocusMinutes = focusSessions.reduce((s, c) => s + (c.duration || 0), 0);

  const planningAccuracy = tasks.length > 0
    ? Math.round((completedTasks.length / tasks.length) * 100)
    : null;

  let estimationGap = null;
  if (completedEstimatedMins > 0 && actualFocusMinutes > 0) {
    estimationGap = Math.round(((actualFocusMinutes - completedEstimatedMins) / completedEstimatedMins) * 100);
  }

  const recommendations = [];
  if (planningAccuracy !== null && planningAccuracy < 50 && tasks.length >= 4) {
    recommendations.push("You completed under half of planned tasks — try capping daily plans to 3 meaningful items.");
  } else if (planningAccuracy !== null && planningAccuracy >= 80 && tasks.length >= 3) {
    recommendations.push("Strong planning accuracy. Your daily estimates match your actual pace well.");
  }
  if (estimationGap !== null && estimationGap > 30) {
    recommendations.push("Sessions tend to run longer than estimated — add a 25% buffer to task durations.");
  }
  if (tasks.length === 0 && focusSessions.length === 0) {
    recommendations.push("Log a few tasks and focus sessions to unlock personalized Reality Check observations.");
  }

  return {
    plannedTasks: tasks.length,
    completedTasks: completedTasks.length,
    planningAccuracy,
    plannedMinutes: totalEstimatedMins,
    completedEstimatedMinutes: completedEstimatedMins,
    actualFocusMinutes,
    estimationGapPercent: estimationGap,
    recommendations,
  };
}

/**
 * Timezone-aware full Growth Insights aggregation.
 */
async function buildGrowthInsights({ userId, days = 30, timezone = "UTC", now = new Date() }) {
  const safeDays = Math.min(365, Math.max(7, Number(days) || 30));
  const { startKey, endKey } = getDateWindowKeys(safeDays, timezone, now);
  const startDate = new Date(now.getTime() - safeDays * 86400000);

  // Pull 365-day window for heatmap & streak accuracy
  const { startKey: yearStartKey } = getDateWindowKeys(365, timezone, now);

  const [
    checkins,
    yearCheckins,
    windowTasks,
    allTasks,
    notes,
    xpEntries,
    quizAttempts,
    skills,
    flashcards,
  ] = await Promise.all([
    FocusCheckin.find({ userId, date: { $gte: startKey, $lte: endKey } }).sort({ date: 1 }),
    FocusCheckin.find({ userId, date: { $gte: yearStartKey, $lte: endKey } }).select("date duration focusRating"),
    Task.find({ userId, $or: [{ createdAt: { $gte: startDate } }, { completedAt: { $gte: startDate } }] }),
    Task.find({ userId }).select("status estimatedMinutes actualMinutes completedAt createdAt"),
    Note.find({ userId, isArchived: false, createdAt: { $gte: startDate } }).select("createdAt"),
    XPLedger.find({ userId, dateKey: { $gte: yearStartKey, $lte: endKey } }).select("dateKey amount"),
    QuizAttempt.find({ userId, completedAt: { $gte: startDate } }).sort({ completedAt: -1 }),
    Skill.find({ userId }).select("title stage status masteryEstimate confidence weakTopics evidenceCount"),
    Flashcard.find({ userId }).select("reviewHistory"),
  ]);

  // Focus trend
  const focusMap = new Map();
  checkins.forEach((c) => {
    const entry = focusMap.get(c.date) || { totalRating: 0, count: 0, minutes: 0, activities: new Set() };
    entry.totalRating += c.focusRating || 0;
    entry.count += 1;
    entry.minutes += c.duration || 0;
    if (c.activityType) entry.activities.add(c.activityType);
    focusMap.set(c.date, entry);
  });

  const focusTrend = [];
  for (let i = 0; i < safeDays; i++) {
    const key = addDaysToDateKey(startKey, i);
    const entry = focusMap.get(key);
    focusTrend.push({
      date: key,
      avgFocus: entry ? Number((entry.totalRating / entry.count).toFixed(1)) : 0,
      sessions: entry ? entry.count : 0,
      minutes: entry ? entry.minutes : 0,
      activities: entry ? [...entry.activities] : [],
    });
  }

  // Activity breakdown & distraction / time-window profile
  const activityCounts = {};
  const hourBuckets = new Array(24).fill(0);
  const distractionCounts = {};
  let totalFocusMinutes = 0;

  checkins.forEach((c) => {
    activityCounts[c.activityType] = (activityCounts[c.activityType] || 0) + 1;
    totalFocusMinutes += c.duration || 0;
    if (typeof c.hourOfDay === "number" && c.hourOfDay >= 0 && c.hourOfDay <= 23) {
      hourBuckets[c.hourOfDay] += c.duration || 0;
    }
    (c.distractions || []).forEach((d) => {
      if (d) distractionCounts[d] = (distractionCounts[d] || 0) + 1;
    });
  });

  // Heatmap (365 days combining focus minutes + XP + completed tasks)
  const heatmapMap = new Map();
  const activeDatesSet = new Set();

  yearCheckins.forEach((c) => {
    activeDatesSet.add(c.date);
    const e = heatmapMap.get(c.date) || { date: c.date, focusMinutes: 0, sessions: 0, xp: 0, tasksCompleted: 0, count: 0 };
    e.focusMinutes += c.duration || 0;
    e.sessions += 1;
    e.count += 1;
    heatmapMap.set(c.date, e);
  });

  xpEntries.forEach((x) => {
    activeDatesSet.add(x.dateKey);
    const e = heatmapMap.get(x.dateKey) || { date: x.dateKey, focusMinutes: 0, sessions: 0, xp: 0, tasksCompleted: 0, count: 0 };
    e.xp += x.amount || 0;
    e.count += 1;
    heatmapMap.set(x.dateKey, e);
  });

  allTasks.forEach((t) => {
    if (t.status === "done" && t.completedAt) {
      const k = formatDateKey(t.completedAt, timezone);
      if (k >= yearStartKey && k <= endKey) {
        activeDatesSet.add(k);
        const e = heatmapMap.get(k) || { date: k, focusMinutes: 0, sessions: 0, xp: 0, tasksCompleted: 0, count: 0 };
        e.tasksCompleted += 1;
        e.count += 1;
        heatmapMap.set(k, e);
      }
    }
  });

  const heatmap = [];
  for (let i = 0; i < 365; i++) {
    const key = addDaysToDateKey(yearStartKey, i);
    const entry = heatmapMap.get(key) || { date: key, focusMinutes: 0, sessions: 0, xp: 0, tasksCompleted: 0, count: 0 };
    const intensityScore = entry.focusMinutes + entry.tasksCompleted * 20 + entry.xp * 0.4;
    const level = intensityScore === 0 ? 0 : intensityScore < 30 ? 1 : intensityScore < 75 ? 2 : intensityScore < 140 ? 3 : 4;
    heatmap.push({ ...entry, level });
  }

  const { currentStreak, maxStreak } = computeStreaks([...activeDatesSet], endKey);

  // Task & revision stats inside selected window
  const windowCompleted = windowTasks.filter((t) => t.status === "done" && t.completedAt && t.completedAt >= startDate).length;
  const windowXP = xpEntries.filter((x) => x.dateKey >= startKey && x.dateKey <= endKey).reduce((s, x) => s + (x.amount || 0), 0);

  let reviewsInWindow = 0;
  let successfulReviews = 0;
  flashcards.forEach((fc) => {
    (fc.reviewHistory || []).forEach((r) => {
      if (r.reviewedAt && new Date(r.reviewedAt) >= startDate) {
        reviewsInWindow += 1;
        if (r.rating >= 3) successfulReviews += 1;
      }
    });
  });

  const revisionAccuracy = reviewsInWindow > 0 ? Math.round((successfulReviews / reviewsInWindow) * 100) : null;
  const avgQuizScore = quizAttempts.length > 0
    ? Math.round(quizAttempts.reduce((s, q) => s + q.scorePercent, 0) / quizAttempts.length)
    : null;

  // Weak topics
  const weakTopicMap = new Map();
  quizAttempts.forEach((q) => (q.weakTopics || []).forEach((t) => weakTopicMap.set(t, (weakTopicMap.get(t) || 0) + 1)));
  skills.forEach((s) => (s.weakTopics || []).forEach((t) => weakTopicMap.set(t, (weakTopicMap.get(t) || 0) + 1)));
  const weakTopics = [...weakTopicMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([topic, count]) => ({ topic, count }));

  // Best focus window (non-diagnostic observation)
  let peakHour = null;
  let peakMins = 0;
  hourBuckets.forEach((m, h) => {
    if (m > peakMins) {
      peakMins = m;
      peakHour = h;
    }
  });
  const formatHour = (h) => `${h % 12 === 0 ? 12 : h % 12}:00 ${h < 12 ? "AM" : "PM"}`;

  const realityCheck = computeRealityCheck({ tasks: windowTasks, focusSessions: checkins });

  const avgFocusDuration = checkins.length > 0 ? Math.round(totalFocusMinutes / checkins.length) : 0;
  const avgFocusRating = checkins.length > 0
    ? Number((checkins.reduce((s, c) => s + c.focusRating, 0) / checkins.length).toFixed(1))
    : 0;

  const hasSufficientProfileData = checkins.length >= 3 || allTasks.length >= 3;

  return {
    period: `${safeDays} days`,
    startKey,
    endKey,
    timezone,
    summary: {
      totalCheckins: checkins.length,
      totalFocusMinutes,
      avgFocusDuration,
      avgFocus: avgFocusRating,
      totalTasks: allTasks.length,
      completedTasks: allTasks.filter((t) => t.status === "done").length,
      windowCompletedTasks: windowCompleted,
      completionRate: allTasks.length > 0 ? Math.round((allTasks.filter((t) => t.status === "done").length / allTasks.length) * 100) : 0,
      totalNotes: notes.length,
      xpEarned: windowXP,
      currentStreak,
      maxStreak,
      quizAttempts: quizAttempts.length,
      avgQuizScore,
      flashcardReviews: reviewsInWindow,
      revisionAccuracy,
    },
    trends: { focus: focusTrend },
    breakdown: { activities: activityCounts },
    heatmap,
    weakTopics,
    realityCheck,
    productivityProfile: {
      sufficientData: hasSufficientProfileData,
      typicalFocusMinutes: avgFocusDuration || null,
      bestFocusWindow: peakHour !== null ? `${formatHour(peakHour)} – ${formatHour((peakHour + 1) % 24)}` : null,
      commonDistractions: Object.entries(distractionCounts).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([label, count]) => ({ label, count })),
      planningAccuracy: realityCheck.planningAccuracy,
      consistencyDaysLast30: heatmap.slice(-30).filter((d) => d.level > 0).length,
      strongAreas: skills.filter((s) => s.evidenceCount >= 2 && s.masteryEstimate >= 70).map((s) => s.title).slice(0, 4),
      needsAttention: skills.filter((s) => s.evidenceCount >= 1 && s.masteryEstimate < 60).map((s) => s.title).slice(0, 4),
      disclaimer: "These observations summarize your recorded activity patterns only and are not medical, psychological, or diagnostic assessments.",
    },
  };
}

/**
 * Date-bounded summary specifically for Weekly / Daily / Monthly emails (fixes legacy all-time bug).
 */
async function buildPeriodReportSummary({ userId, days = 7, timezone = "UTC", now = new Date() }) {
  const { startKey, endKey } = getDateWindowKeys(days, timezone, now);
  const startDate = new Date(now.getTime() - days * 86400000);

  const [checkins, completedTasks, totalActiveTasks, xpEntries, attempts, flashcards, milestones] = await Promise.all([
    FocusCheckin.find({ userId, date: { $gte: startKey, $lte: endKey } }),
    Task.countDocuments({ userId, status: "done", completedAt: { $gte: startDate } }),
    Task.countDocuments({ userId, $or: [{ createdAt: { $gte: startDate } }, { status: { $ne: "done" } }] }),
    XPLedger.find({ userId, dateKey: { $gte: startKey, $lte: endKey } }).select("amount"),
    QuizAttempt.find({ userId, completedAt: { $gte: startDate } }).select("scorePercent passed"),
    Flashcard.find({ userId }).select("reviewHistory"),
    require("../models/Milestone").countDocuments({ userId, isCompleted: true, completedAt: { $gte: startDate } }),
  ]);

  const totalFocusMinutes = checkins.reduce((s, c) => s + (c.duration || 0), 0);
  const avgFocus = checkins.length > 0
    ? Number((checkins.reduce((s, c) => s + (c.focusRating || 0), 0) / checkins.length).toFixed(1))
    : 0;
  const xpEarned = xpEntries.reduce((s, x) => s + (x.amount || 0), 0);

  let reviews = 0;
  let goodReviews = 0;
  flashcards.forEach((fc) => {
    (fc.reviewHistory || []).forEach((r) => {
      if (r.reviewedAt && new Date(r.reviewedAt) >= startDate) {
        reviews += 1;
        if (r.rating >= 3) goodReviews += 1;
      }
    });
  });

  return {
    startKey,
    endKey,
    totalCheckins: checkins.length,
    totalFocusMinutes,
    avgFocus,
    completedTasks,
    totalTasks: totalActiveTasks,
    xpEarned,
    assessmentsCompleted: attempts.length,
    avgAssessmentScore: attempts.length ? Math.round(attempts.reduce((s, a) => s + a.scorePercent, 0) / attempts.length) : 0,
    revisionCount: reviews,
    revisionAccuracy: reviews > 0 ? Math.round((goodReviews / reviews) * 100) : 0,
    milestonesCompleted: milestones,
  };
}

module.exports = { computeStreaks, computeRealityCheck, buildGrowthInsights, buildPeriodReportSummary };
