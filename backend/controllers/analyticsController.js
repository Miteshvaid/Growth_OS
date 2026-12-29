const FocusSession = require("../models/FocusSession");
const FocusCheckin = require("../models/FocusCheckin");
const Note = require("../models/Note");
const Task = require("../models/Task");
const Subject = require("../models/Subject");
const Topic = require("../models/Topic");
const Flashcard = require("../models/Flashcard");
const { QuizAttempt } = require("../models/Quiz");
const ActivityEvent = require("../models/ActivityEvent");
const { formatDateKey, getDateWindowKeys, diffDateKeys } = require("../utils/dates");
const { asyncHandler, isValidObjectId } = require("../utils/apiResponse");

exports.getAnalytics = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const tz = req.user.timezone || "Asia/Kolkata";
  let days = parseInt(req.query.period, 10);
  if (Number.isNaN(days) || days <= 0) days = 90;
  days = Math.min(365, Math.max(7, days));

  const { startKey, endKey } = getDateWindowKeys(days, tz);
  const heatmapStart = getDateWindowKeys(90, tz).startKey;
  const startDate = new Date(Date.now() - days * 86400000);
  const subjectFilter = req.query.subjectId && isValidObjectId(req.query.subjectId) ? { subjectId: req.query.subjectId } : {};

  const [
    sessions,
    legacyCheckins,
    notesCount,
    tasks,
    subjects,
    topics,
    cards,
    quizAttempts,
    activityHistory,
  ] = await Promise.all([
    FocusSession.find({ userId, dateKey: { $gte: heatmapStart, $lte: endKey }, ...subjectFilter })
      .populate("subjectId", "name color")
      .populate("topicId", "title")
      .sort({ endedAt: -1 })
      .lean(),
    FocusCheckin.find({ userId, date: { $gte: heatmapStart, $lte: endKey } }).lean(),
    Note.countDocuments({ userId, isDeleted: { $ne: true }, createdAt: { $gte: startDate }, ...subjectFilter }),
    Task.find({ userId, isArchived: { $ne: true }, ...subjectFilter }).lean(),
    Subject.find({ userId, isArchived: { $ne: true } }).select("name color").lean(),
    Topic.find({ userId, ...subjectFilter }).populate("subjectId", "name color").lean(),
    Flashcard.find({ userId, ...subjectFilter }).select("reviewHistory fsrs.state").lean(),
    QuizAttempt.find({ userId, ...subjectFilter }).sort({ completedAt: -1 }).limit(100).lean(),
    ActivityEvent.find({ userId, ...subjectFilter }).sort({ occurredAt: -1 }).limit(80).lean(),
  ]);

  const seenLegacy = new Set(sessions.map((s) => s.idempotencyKey).filter(Boolean));
  const extraLegacy = legacyCheckins.filter((c) => !seenLegacy.has(`legacy:${c._id}`));

  // Period-filtered focus sessions (breaks strictly EXCLUDED from focused time!)
  const periodFocusSessions = sessions.filter((s) => !s.isBreak && s.dateKey >= startKey && s.dateKey <= endKey);
  const periodBreakMinutes = sessions
    .filter((s) => s.isBreak && s.dateKey >= startKey && s.dateKey <= endKey)
    .reduce((sum, s) => sum + (s.durationMinutes || 0), 0);
  const periodLegacyFocus = extraLegacy.filter(
    (c) => !["Break", "Distracted"].includes(c.activityType) && c.date >= startKey && c.date <= endKey
  );

  const totalFocusMinutes =
    periodFocusSessions.reduce((s, x) => s + (x.durationMinutes || 0), 0) +
    periodLegacyFocus.reduce((s, x) => s + (x.duration || 25), 0);
  const totalSessions = periodFocusSessions.length + periodLegacyFocus.length;
  const avgSessionMinutes = totalSessions ? Math.round(totalFocusMinutes / totalSessions) : 0;

  const manualSessions = periodFocusSessions.filter((s) => s.mode === "manual").length + periodLegacyFocus.length;
  const timerSessions = periodFocusSessions.filter((s) => s.mode !== "manual").length;

  const ratings = [
    ...periodFocusSessions.map((s) => s.focusRating).filter(Boolean),
    ...periodLegacyFocus.map((c) => c.focusRating).filter(Boolean),
  ];
  const avgFocus = ratings.length ? Number((ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1)) : 0;

  // Daily study trend + heatmap
  const dailyMap = new Map();
  const addDay = (dk, mins) => {
    dailyMap.set(dk, (dailyMap.get(dk) || 0) + mins);
  };
  sessions.filter((s) => !s.isBreak).forEach((s) => addDay(s.dateKey, s.durationMinutes || 0));
  extraLegacy.filter((c) => !["Break", "Distracted"].includes(c.activityType)).forEach((c) => addDay(c.date, c.duration || 25));

  const dailyTrend = [...dailyMap.entries()]
    .filter(([d]) => d >= startKey && d <= endKey)
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, minutes]) => ({ date, minutes: Math.round(minutes), hours: Number((minutes / 60).toFixed(2)) }));

  const heatmap = [];
  for (let i = 89; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dk = formatDateKey(d, tz);
    heatmap.push({ date: dk, minutes: Math.round(dailyMap.get(dk) || 0) });
  }

  // Real streaks from active study days
  const activeDates = [...new Set([...dailyMap.entries()].filter(([, m]) => m > 0).map(([d]) => d))].sort();
  let maxStreak = 0;
  let temp = 0;
  for (let i = 0; i < activeDates.length; i++) {
    if (i === 0) temp = 1;
    else if (diffDateKeys(activeDates[i], activeDates[i - 1]) === 1) temp += 1;
    else {
      maxStreak = Math.max(maxStreak, temp);
      temp = 1;
    }
  }
  maxStreak = Math.max(maxStreak, temp);
  const yesterdayKey = getDateWindowKeys(2, tz).startKey;
  let currentStreak = 0;
  if (activeDates.length && (activeDates[activeDates.length - 1] === endKey || activeDates[activeDates.length - 1] === yesterdayKey)) {
    currentStreak = temp;
  }

  // Subject breakdown
  const subjectTotals = new Map();
  periodFocusSessions.forEach((s) => {
    const key = s.subjectId?.name || "General Study";
    const color = s.subjectId?.color || "#94A3B8";
    const prev = subjectTotals.get(key) || { name: key, minutes: 0, color };
    prev.minutes += s.durationMinutes || 0;
    subjectTotals.set(key, prev);
  });
  const bySubject = [...subjectTotals.values()].sort((a, b) => b.minutes - a.minutes);

  // Hour of day distribution
  const hoursArr = Array.from({ length: 24 }, (_, h) => ({ hour: h, label: `${h}:00`, minutes: 0 }));
  periodFocusSessions.forEach((s) => {
    const h = typeof s.hourOfDay === "number" ? Math.max(0, Math.min(23, s.hourOfDay)) : 12;
    hoursArr[h].minutes += s.durationMinutes || 0;
  });

  // Learning analytics
  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.status === "done").length;
  const completionRate = totalTasks ? Math.round((completedTasks / totalTasks) * 100) : 0;

  const topicsCompleted = topics.filter((t) => ["studied", "mastered"].includes(t.status)).length;
  const topicsNeedingAttention = topics
    .filter((t) => t.status === "needs_revision" || (t.masteryConfidence !== "insufficient" && t.masteryEstimate < 60))
    .slice(0, 8);

  const allReviews = cards.flatMap((c) => c.reviewHistory || []);
  const reviewAccuracy = allReviews.length
    ? Math.round((allReviews.filter((r) => r.rating >= 3).length / allReviews.length) * 100)
    : 0;
  const avgQuizScore = quizAttempts.length
    ? Math.round(quizAttempts.reduce((s, a) => s + a.scorePercent, 0) / quizAttempts.length)
    : 0;

  const dailyGoal = req.user.dailyStudyGoalMinutes || 120;
  const goalHitDays = dailyTrend.filter((d) => d.minutes >= dailyGoal).length;

  return res.json({
    success: true,
    period: `${days} days`,
    summary: {
      totalFocusMinutes: Math.round(totalFocusMinutes),
      periodBreakMinutes: Math.round(periodBreakMinutes),
      totalSessions,
      avgSessionMinutes,
      manualSessions,
      timerSessions,
      avgFocus,
      totalTasks,
      completedTasks,
      completionRate,
      totalNotes: notesCount,
      currentStreak,
      maxStreak,
      topicsTotal: topics.length,
      topicsCompleted,
      syllabusPercent: topics.length ? Math.round((topicsCompleted / topics.length) * 100) : 0,
      dailyGoalMinutes: dailyGoal,
      goalHitDays,
      reviewCount: allReviews.length,
      reviewAccuracy,
      quizAttemptsCount: quizAttempts.length,
      avgQuizScore,
    },
    charts: {
      dailyTrend,
      heatmap,
      bySubject,
      byHour: hoursArr,
    },
    learning: {
      topicsNeedingAttention,
      recentQuizzes: quizAttempts.slice(0, 10),
    },
    subjects,
    activityHistory,
  });
});

exports.getWeeklySummary = asyncHandler(async (req, res) => {
  req.query.period = "7";
  return exports.getAnalytics(req, res);
});
