const FocusSession = require("../models/FocusSession");
const FocusCheckin = require("../models/FocusCheckin");
const Task = require("../models/Task");
const Topic = require("../models/Topic");
const { logActivity } = require("../services/logActivity");
const { recalculateTopicProgress } = require("../services/topicProgressService");
const { formatDateKey, getHourInTimeZone } = require("../utils/dates");
const { sanitizePlainText } = require("../utils/sanitize");
const { verifyOwnedRefs } = require("../utils/ownership");
const { asyncHandler, AppError, isValidObjectId } = require("../utils/apiResponse");

exports.createSession = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const tz = req.user.timezone || "Asia/Kolkata";
  const b = req.body || {};

  const durationMinutes = Math.max(1, Math.min(720, Math.round(Number(b.durationMinutes || b.duration) || 25)));
  const activityType = sanitizePlainText(b.activityType || (b.isBreak ? "Break" : "Studying"), 60);
  const isBreak = Boolean(b.isBreak) || ["Break", "Distracted"].includes(activityType);
  const mode = ["pomodoro", "stopwatch", "manual"].includes(b.mode) ? b.mode : "pomodoro";
  const focusRating = Math.max(1, Math.min(5, Math.round(Number(b.focusRating) || 4)));
  const startedAt = b.startedAt ? new Date(b.startedAt) : new Date(Date.now() - durationMinutes * 60000);
  const endedAt = b.endedAt ? new Date(b.endedAt) : new Date();
  const safeEnd = Number.isNaN(endedAt.getTime()) ? new Date() : endedAt;
  const safeStart = Number.isNaN(startedAt.getTime()) ? new Date(safeEnd.getTime() - durationMinutes * 60000) : startedAt;
  const dateKey = b.dateKey && /^\d{4}-\d{2}-\d{2}$/.test(b.dateKey) ? b.dateKey : formatDateKey(safeEnd, tz);
  const idempotencyKey = b.idempotencyKey ? sanitizePlainText(b.idempotencyKey, 120) : null;

  // Idempotent guard to prevent duplicate session completion across retries/tabs
  if (idempotencyKey) {
    const existing = await FocusSession.findOne({ userId, idempotencyKey });
    if (existing) {
      return res.status(200).json({ success: true, data: existing, duplicate: true });
    }
  }

  const refs = await verifyOwnedRefs(userId, {
    subjectId: b.subjectId || null,
    topicId: b.topicId || null,
    taskId: b.taskId || null,
  });
  const { subjectId, topicId, taskId } = refs;

  let session;
  try {
    session = await FocusSession.create({
      userId,
      subjectId,
      topicId,
      taskId,
      mode,
      activityType,
      durationMinutes,
      breakMinutes: Math.max(0, Math.min(240, Math.round(Number(b.breakMinutes) || 0))),
      isBreak,
      focusRating,
      distractionCount: Math.max(0, Math.min(500, Math.round(Number(b.distractionCount) || 0))),
      reflection: sanitizePlainText(b.reflection || b.notes, 1500),
      dateKey,
      startedAt: safeStart,
      endedAt: safeEnd,
      hourOfDay: getHourInTimeZone(safeStart, tz),
      idempotencyKey,
      source: "app",
    });
  } catch (err) {
    if (err.code === 11000 && idempotencyKey) {
      const existing = await FocusSession.findOne({ userId, idempotencyKey });
      if (existing) return res.status(200).json({ success: true, data: existing, duplicate: true });
    }
    throw err;
  }

  // Break time NEVER updates task duration, topic study time, or streak!
  if (!isBreak) {
    if (taskId) {
      await Task.updateOne({ _id: taskId, userId }, { $inc: { actualMinutes: durationMinutes } });
      if (b.markTaskDone) {
        await Task.updateOne({ _id: taskId, userId }, { $set: { status: "done", completedAt: new Date() } });
      }
    }
    if (topicId) {
      await Topic.updateOne(
        { _id: topicId, userId },
        {
          $set: {
            lastStudiedAt: safeEnd,
            ...(b.scheduleRevisionDate ? { nextRevisionDate: new Date(b.scheduleRevisionDate) } : {}),
          },
        }
      );
      await recalculateTopicProgress(userId, topicId);
    }

    await logActivity({
      user: req.user,
      type: mode === "manual" ? "manual_activity_logged" : "focus_session_completed",
      entityType: "FocusSession",
      entityId: session._id,
      subjectId,
      topicId,
      summary: `${mode === "manual" ? "Logged" : "Focused"} ${durationMinutes}m — ${session.activityType}`,
      uniqueKey: `focus:${session._id}`,
      occurredAt: safeEnd,
      countsForStreak: true,
    });
  }

  const populated = await FocusSession.findById(session._id)
    .populate("subjectId", "name color")
    .populate("topicId", "title")
    .populate("taskId", "title status");

  return res.status(201).json({ success: true, data: populated });
});

exports.getSessions = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const filter = { userId };
  if (req.query.dateKey) filter.dateKey = req.query.dateKey;
  if (req.query.subjectId && isValidObjectId(req.query.subjectId)) filter.subjectId = req.query.subjectId;
  if (req.query.includeBreaks !== "true") filter.isBreak = { $ne: true };
  const limit = Math.min(200, Math.max(1, parseInt(req.query.limit, 10) || 50));

  const sessions = await FocusSession.find(filter)
    .populate("subjectId", "name color")
    .populate("topicId", "title")
    .populate("taskId", "title status")
    .sort({ endedAt: -1 })
    .limit(limit)
    .lean();

  return res.json({ success: true, data: sessions });
});

exports.getTodaySummary = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const tz = req.user.timezone || "Asia/Kolkata";
  const todayKey = formatDateKey(new Date(), tz);

  const [sessions, legacyCheckins] = await Promise.all([
    FocusSession.find({ userId, dateKey: todayKey })
      .populate("subjectId", "name color")
      .populate("topicId", "title")
      .populate("taskId", "title")
      .sort({ endedAt: -1 })
      .lean(),
    FocusCheckin.find({ userId, date: todayKey }).lean(),
  ]);

  const seenLegacy = new Set(sessions.map((s) => s.idempotencyKey).filter(Boolean));
  const extraLegacy = legacyCheckins.filter((c) => !seenLegacy.has(`legacy:${c._id}`));

  const focusOnly = sessions.filter((s) => !s.isBreak);
  const legacyFocusOnly = extraLegacy.filter((c) => !["Break", "Distracted"].includes(c.activityType));

  const totalFocusMinutes =
    focusOnly.reduce((s, x) => s + (x.durationMinutes || 0), 0) +
    legacyFocusOnly.reduce((s, x) => s + (x.duration || 25), 0);

  const totalSessions = focusOnly.length + legacyFocusOnly.length;
  const ratings = [
    ...focusOnly.map((s) => s.focusRating).filter(Boolean),
    ...legacyFocusOnly.map((c) => c.focusRating).filter(Boolean),
  ];
  const avgFocus = ratings.length ? Number((ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1)) : 0;

  return res.json({
    success: true,
    data: {
      dateKey: todayKey,
      totalFocusMinutes: Math.round(totalFocusMinutes),
      dailyGoalMinutes: req.user.dailyStudyGoalMinutes || 120,
      totalSessions,
      avgFocus,
      sessions: focusOnly,
    },
  });
});

exports.deleteSession = asyncHandler(async (req, res) => {
  if (!isValidObjectId(req.params.id)) throw new AppError(400, "Invalid session id", "INVALID_ID");
  const session = await FocusSession.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
  if (!session) throw new AppError(404, "Session not found", "NOT_FOUND");
  if (!session.isBreak && session.taskId) {
    const task = await Task.findOne({ _id: session.taskId, userId: req.user._id });
    if (task) {
      task.actualMinutes = Math.max(0, (task.actualMinutes || 0) - session.durationMinutes);
      await task.save();
    }
  }
  if (session.topicId) {
    await recalculateTopicProgress(req.user._id, session.topicId);
  }
  return res.json({ success: true, message: "Session deleted" });
});
