const Task = require("../models/Task");
const Note = require("../models/Note");
const Subject = require("../models/Subject");
const Topic = require("../models/Topic");
const Exam = require("../models/Exam");
const Flashcard = require("../models/Flashcard");
const FocusSession = require("../models/FocusSession");
const FocusCheckin = require("../models/FocusCheckin");
const ActivityEvent = require("../models/ActivityEvent");
const Notification = require("../models/Notification");
const Feedback = require("../models/Feedback");
const Goal = require("../models/Goal");
const { formatDateKey, getDateWindowKeys, diffDateKeys } = require("../utils/dates");
const { sanitizePlainText } = require("../utils/sanitize");
const { verifyOwnedRefs } = require("../utils/ownership");
const { asyncHandler, AppError, isValidObjectId } = require("../utils/apiResponse");

exports.getDashboard = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const tz = req.user.timezone || "Asia/Kolkata";
  const todayKey = formatDateKey(new Date(), tz);
  const { startKey: weekStartKey } = getDateWindowKeys(7, tz);
  const now = new Date();

  const [
    allTasks,
    todaySessions,
    weekSessions,
    legacyWeekCheckins,
    dueCards,
    upcomingExams,
    lastSession,
    recentActivity,
    subjectsCount,
    topicsCount,
  ] = await Promise.all([
    Task.find({ userId, isArchived: { $ne: true } })
      .populate("subjectId", "name color")
      .populate("topicId", "title")
      .sort({ priority: -1, dueDate: 1 })
      .lean(),
    FocusSession.find({ userId, dateKey: todayKey, isBreak: { $ne: true } }).lean(),
    FocusSession.find({ userId, dateKey: { $gte: weekStartKey, $lte: todayKey }, isBreak: { $ne: true } }).lean(),
    FocusCheckin.find({ userId, date: { $gte: weekStartKey, $lte: todayKey }, activityType: { $nin: ["Break", "Distracted"] } }).lean(),
    Flashcard.find({ userId, "fsrs.dueDate": { $lte: now } }).populate("topicId", "title").populate("subjectId", "name color").limit(20).lean(),
    Exam.find({ userId, status: "upcoming", examDate: { $gte: new Date(Date.now() - 86400000) } })
      .populate("subjectId", "name color")
      .sort({ examDate: 1 })
      .limit(4)
      .lean(),
    FocusSession.findOne({ userId, isBreak: { $ne: true } })
      .sort({ endedAt: -1 })
      .populate("subjectId", "name color icon")
      .populate("topicId", "title status")
      .lean(),
    ActivityEvent.find({ userId }).sort({ occurredAt: -1 }).limit(10).lean(),
    Subject.countDocuments({ userId, isArchived: { $ne: true } }),
    Topic.countDocuments({ userId }),
  ]);

  const seenLegacy = new Set(weekSessions.map((s) => s.idempotencyKey).filter(Boolean));
  const extraLegacyWeek = legacyWeekCheckins.filter((c) => !seenLegacy.has(`legacy:${c._id}`));

  const todayFocusMinutes =
    todaySessions.reduce((s, x) => s + (x.durationMinutes || 0), 0) +
    extraLegacyWeek.filter((c) => c.date === todayKey).reduce((s, x) => s + (x.duration || 25), 0);

  const todayTasks = allTasks.filter((t) => {
    const dk = t.scheduledDate ? formatDateKey(t.scheduledDate, tz) : (t.dueDate ? formatDateKey(t.dueDate, tz) : null);
    return dk === todayKey || (t.status !== "done" && dk && dk < todayKey);
  });

  // Fallback to top pending tasks if none scheduled specifically for today
  const todaysPlan = todayTasks.length > 0
    ? todayTasks
    : allTasks.filter((t) => t.status !== "done").slice(0, 6);

  const completedTasksToday = allTasks.filter(
    (t) => t.status === "done" && t.completedAt && formatDateKey(t.completedAt, tz) === todayKey
  ).length;
  const pendingTasksCount = allTasks.filter((t) => t.status !== "done").length;

  // Weekly 7-day study chart
  const weekBuckets = new Map();
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    weekBuckets.set(formatDateKey(d, tz), 0);
  }
  weekSessions.forEach((s) => {
    if (weekBuckets.has(s.dateKey)) weekBuckets.set(s.dateKey, weekBuckets.get(s.dateKey) + (s.durationMinutes || 0));
  });
  extraLegacyWeek.forEach((c) => {
    if (weekBuckets.has(c.date)) weekBuckets.set(c.date, weekBuckets.get(c.date) + (c.duration || 25));
  });
  const weeklyStudy = [...weekBuckets.entries()].map(([date, minutes]) => ({
    date,
    label: new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "short" }),
    minutes: Math.round(minutes),
    hours: Number((minutes / 60).toFixed(1)),
  }));

  const enrichedExams = upcomingExams.map((e) => {
    const topics = e.syllabusTopics || [];
    const done = topics.filter((t) => t.completed).length;
    return {
      _id: e._id,
      name: e.name,
      subject: e.subjectId,
      examDate: e.examDate,
      daysRemaining: Math.max(0, diffDateKeys(formatDateKey(e.examDate, tz), todayKey)),
      completionPercent: topics.length ? Math.round((done / topics.length) * 100) : 0,
      completedTopics: done,
      totalTopics: topics.length,
    };
  });

  // Auto-generate lightweight in-app reminders (non-duplicating)
  if (dueCards.length > 0 && req.user.notifications?.revisions !== false) {
    await Notification.findOneAndUpdate(
      { userId, dedupeKey: `rev-due:${todayKey}` },
      {
        $setOnInsert: {
          userId,
          type: "revision",
          title: `${dueCards.length} flashcard${dueCards.length > 1 ? "s" : ""} ready to review`,
          body: "Keep your memory fresh with a quick active recall session.",
          link: "/revision",
          dedupeKey: `rev-due:${todayKey}`,
        },
      },
      { upsert: true }
    ).catch(() => {});
  }

  return res.json({
    success: true,
    data: {
      dateKey: todayKey,
      overview: {
        todayStudyMinutes: Math.round(todayFocusMinutes),
        dailyGoalMinutes: req.user.dailyStudyGoalMinutes || 120,
        completedTasksToday,
        completedTasksTotal: allTasks.filter((t) => t.status === "done").length,
        pendingTasks: pendingTasksCount,
        revisionCardsDue: dueCards.length,
        streak: req.user.currentStreak || 0,
        subjectsCount,
        topicsCount,
      },
      todaysPlan: todaysPlan.slice(0, 8),
      continueLearning: lastSession
        ? {
            subject: lastSession.subjectId,
            topic: lastSession.topicId,
            lastStudiedAt: lastSession.endedAt,
            activityType: lastSession.activityType,
          }
        : null,
      upcomingExams: enrichedExams,
      dueFlashcardsPreview: dueCards.slice(0, 5),
      weeklyStudy,
      recentActivity,
    },
  });
});

exports.globalSearch = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const q = sanitizePlainText(req.query.q, 80).trim();
  if (!q) {
    return res.json({ success: true, data: { subjects: [], topics: [], notes: [], tasks: [], exams: [], flashcards: [] } });
  }
  const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");

  const [subjects, topics, notes, tasks, exams, flashcards] = await Promise.all([
    Subject.find({ userId, isArchived: { $ne: true }, name: rx }).limit(6).select("name color icon").lean(),
    Topic.find({ userId, title: rx }).limit(6).select("title subjectId status").populate("subjectId", "name").lean(),
    Note.find({ userId, isDeleted: { $ne: true }, $or: [{ title: rx }, { plainText: rx }, { tags: rx }] }).limit(6).select("title subjectId topicId").lean(),
    Task.find({ userId, isArchived: { $ne: true }, title: rx }).limit(6).select("title status priority").lean(),
    Exam.find({ userId, name: rx }).limit(4).select("name examDate").lean(),
    Flashcard.find({ userId, $or: [{ front: rx }, { back: rx }] }).limit(5).select("front deckId").lean(),
  ]);

  return res.json({ success: true, data: { subjects, topics, notes, tasks, exams, flashcards } });
});

exports.getNotifications = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const [items, unreadCount] = await Promise.all([
    Notification.find({ userId }).sort({ createdAt: -1 }).limit(30).lean(),
    Notification.countDocuments({ userId, isRead: false }),
  ]);
  return res.json({ success: true, data: { items, unreadCount } });
});

exports.markNotificationRead = asyncHandler(async (req, res) => {
  if (!isValidObjectId(req.params.id)) throw new AppError(400, "Invalid notification id", "INVALID_ID");
  await Notification.updateOne(
    { _id: req.params.id, userId: req.user._id },
    { $set: { isRead: true, readAt: new Date() } }
  );
  return res.json({ success: true });
});

exports.markAllNotificationsRead = asyncHandler(async (req, res) => {
  await Notification.updateMany({ userId: req.user._id, isRead: false }, { $set: { isRead: true, readAt: new Date() } });
  return res.json({ success: true });
});

exports.submitFeedback = asyncHandler(async (req, res) => {
  const message = sanitizePlainText(req.body?.message, 2000);
  if (!message || message.length < 5) throw new AppError(400, "Please share a brief message (min 5 chars).", "VALIDATION_ERROR");
  const fb = await Feedback.create({
    userId: req.user?._id || null,
    email: sanitizePlainText(req.body?.email || req.user?.email || "", 160),
    category: ["bug", "feature", "feedback", "contact"].includes(req.body?.category) ? req.body.category : "feedback",
    message,
    subject: sanitizePlainText(req.body?.subject || "GrowthOS Feedback", 160),
  });
  return res.status(201).json({ success: true, data: { _id: fb._id }, message: "Thank you! Your feedback was received privately." });
});

// ---- LEARNING JOURNEY (integrated into Knowledge Garden) ----
exports.getLearningJourney = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const [goals, topics] = await Promise.all([
    Goal.find({ userId, status: { $ne: "archived" } }).populate("subjectId", "name color").sort({ createdAt: -1 }).lean(),
    Topic.find({ userId, goalId: { $ne: null } }).select("goalId title status masteryEstimate gardenStage targetDate").lean(),
  ]);

  const enriched = goals.map((g) => {
    const gTopics = topics.filter((t) => String(t.goalId) === String(g._id));
    const done = gTopics.filter((t) => ["studied", "mastered"].includes(t.status)).length;
    return {
      ...g,
      topics: gTopics,
      progressPercent: gTopics.length ? Math.round((done / gTopics.length) * 100) : (g.progressPercent || 0),
    };
  });

  return res.json({ success: true, data: enriched });
});

exports.createLearningGoal = asyncHandler(async (req, res) => {
  const b = req.body || {};
  const title = sanitizePlainText(b.title, 160);
  if (!title) throw new AppError(400, "Goal title is required", "VALIDATION_ERROR");

  const { subjectId } = await verifyOwnedRefs(req.user._id, { subjectId: b.subjectId || null });
  const goal = await Goal.create({
    userId: req.user._id,
    subjectId,
    title,
    description: sanitizePlainText(b.description, 1000),
    priority: ["low", "medium", "high"].includes(b.priority) ? b.priority : "high",
    targetDate: b.targetDate ? new Date(b.targetDate) : null,
    color: sanitizePlainText(b.color || "#34D399", 20),
  });

  // Optionally create roadmap topics linked to subject & goal
  if (goal.subjectId && Array.isArray(b.topics)) {
    for (let i = 0; i < b.topics.length; i++) {
      const tTitle = sanitizePlainText(typeof b.topics[i] === "string" ? b.topics[i] : b.topics[i]?.title, 140);
      if (!tTitle) continue;
      await Topic.create({
        userId: req.user._id,
        subjectId: goal.subjectId,
        goalId: goal._id,
        title: tTitle,
        order: i,
      }).catch(() => {});
    }
  }

  return res.status(201).json({ success: true, data: goal });
});

exports.deleteLearningGoal = asyncHandler(async (req, res) => {
  if (!isValidObjectId(req.params.id)) throw new AppError(400, "Invalid goal id", "INVALID_ID");
  await Goal.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
  await Topic.updateMany({ userId: req.user._id, goalId: req.params.id }, { $set: { goalId: null } });
  return res.json({ success: true, message: "Learning goal removed" });
});
