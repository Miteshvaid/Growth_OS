const Task = require("../models/Task");
const Exam = require("../models/Exam");
const Flashcard = require("../models/Flashcard");
const { logActivity } = require("../services/logActivity");
const { recalculateTopicProgress } = require("../services/topicProgressService");
const { sanitizePlainText } = require("../utils/sanitize");
const { verifyOwnedRefs } = require("../utils/ownership");
const { formatDateKey } = require("../utils/dates");
const { asyncHandler, AppError, isValidObjectId } = require("../utils/apiResponse");

exports.getTasks = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const filter = { userId };
  if (req.query.archived === "true") filter.isArchived = true;
  else if (req.query.archived !== "all") filter.isArchived = { $ne: true };
  if (req.query.status && ["todo", "in-progress", "done"].includes(req.query.status)) filter.status = req.query.status;
  if (req.query.priority && ["low", "medium", "high"].includes(req.query.priority)) filter.priority = req.query.priority;
  if (req.query.subjectId && isValidObjectId(req.query.subjectId)) filter.subjectId = req.query.subjectId;
  if (req.query.topicId && isValidObjectId(req.query.topicId)) filter.topicId = req.query.topicId;

  const limit = Math.min(500, Math.max(1, parseInt(req.query.limit, 10) || 200));
  const tasks = await Task.find(filter)
    .populate("subjectId", "name color icon")
    .populate("topicId", "title status")
    .sort({ order: 1, scheduledDate: 1, createdAt: -1 })
    .limit(limit)
    .lean();

  if (req.query.search) {
    const q = String(req.query.search).toLowerCase();
    return res.json(tasks.filter((t) =>
      (t.title || "").toLowerCase().includes(q) || (t.description || "").toLowerCase().includes(q)
    ));
  }
  return res.json(tasks);
});

exports.getCalendarEvents = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const [tasks, exams, dueCards] = await Promise.all([
    Task.find({ userId, isArchived: { $ne: true }, $or: [{ scheduledDate: { $ne: null } }, { dueDate: { $ne: null } }] })
      .populate("subjectId", "name color")
      .lean(),
    Exam.find({ userId, status: { $ne: "archived" } }).populate("subjectId", "name color").lean(),
    Flashcard.find({ userId, "fsrs.dueDate": { $exists: true } }).select("fsrs.dueDate subjectId").lean(),
  ]);

  const events = [];
  for (const t of tasks) {
    const dateVal = t.scheduledDate || t.dueDate;
    if (!dateVal) continue;
    events.push({
      id: `task:${t._id}`,
      entityId: t._id,
      type: "task",
      title: t.title,
      date: formatDateKey(dateVal, req.user.timezone),
      status: t.status,
      priority: t.priority,
      color: t.subjectId?.color || "#818CF8",
      estimatedMinutes: t.estimatedMinutes || 30,
    });
  }
  for (const ex of exams) {
    events.push({
      id: `exam:${ex._id}`,
      entityId: ex._id,
      type: "exam",
      title: `Exam: ${ex.name}`,
      date: formatDateKey(ex.examDate, req.user.timezone),
      color: "#F87171",
    });
  }
  const revByDay = new Map();
  for (const c of dueCards) {
    const dk = formatDateKey(c.fsrs.dueDate, req.user.timezone);
    revByDay.set(dk, (revByDay.get(dk) || 0) + 1);
  }
  for (const [date, count] of revByDay.entries()) {
    events.push({
      id: `rev:${date}`,
      type: "revision",
      title: `${count} card${count > 1 ? "s" : ""} to review`,
      date,
      count,
      color: "#34D399",
    });
  }

  return res.json({ success: true, data: events });
});

exports.getTaskById = asyncHandler(async (req, res) => {
  if (!isValidObjectId(req.params.id)) throw new AppError(400, "Invalid task id", "INVALID_ID");
  const task = await Task.findOne({ _id: req.params.id, userId: req.user._id })
    .populate("subjectId", "name color")
    .populate("topicId", "title");
  if (!task) throw new AppError(404, "Task not found", "NOT_FOUND");
  return res.json(task);
});

exports.createTask = asyncHandler(async (req, res) => {
  const title = sanitizePlainText(req.body?.title, 200);
  if (!title) throw new AppError(400, "Task title is required", "VALIDATION_ERROR");

  const subtasks = Array.isArray(req.body?.subtasks)
    ? req.body.subtasks
        .map((st) => ({
          title: sanitizePlainText(typeof st === "string" ? st : st?.title, 200),
          completed: Boolean(st?.completed),
        }))
        .filter((st) => st.title)
        .slice(0, 30)
    : [];

  const refs = await verifyOwnedRefs(req.user._id, {
    subjectId: req.body?.subjectId || null,
    topicId: req.body?.topicId || null,
    examId: req.body?.examId || null,
  });

  const task = await Task.create({
    userId: req.user._id,
    subjectId: refs.subjectId,
    topicId: refs.topicId,
    examId: refs.examId,
    title,
    description: sanitizePlainText(req.body?.description, 2000),
    dueDate: req.body?.dueDate ? new Date(req.body.dueDate) : null,
    scheduledDate: req.body?.scheduledDate ? new Date(req.body.scheduledDate) : null,
    reminderAt: req.body?.reminderAt ? new Date(req.body.reminderAt) : null,
    priority: ["low", "medium", "high"].includes(req.body?.priority) ? req.body.priority : "medium",
    status: ["todo", "in-progress", "done"].includes(req.body?.status) ? req.body.status : "todo",
    estimatedMinutes: Math.max(0, Math.min(1440, Number(req.body?.estimatedMinutes) || 30)),
    subtasks,
    tags: Array.isArray(req.body?.tags)
      ? req.body.tags.map((t) => sanitizePlainText(t, 40)).filter(Boolean).slice(0, 10)
      : [],
    recurrence: {
      type: ["none", "daily", "weekly", "weekdays"].includes(req.body?.recurrence?.type)
        ? req.body.recurrence.type
        : "none",
      intervalDays: Math.max(1, Math.min(90, Number(req.body?.recurrence?.intervalDays) || 1)),
    },
    source: req.body?.source || "manual",
  });

  await logActivity({
    user: req.user,
    type: "task_created",
    entityType: "Task",
    entityId: task._id,
    subjectId: task.subjectId,
    topicId: task.topicId,
    summary: `Planned task "${task.title}"`,
    uniqueKey: `task_created:${task._id}`,
  });

  const populated = await Task.findById(task._id)
    .populate("subjectId", "name color icon")
    .populate("topicId", "title status");
  return res.status(201).json(populated);
});

exports.updateTask = asyncHandler(async (req, res) => {
  if (!isValidObjectId(req.params.id)) throw new AppError(400, "Invalid task id", "INVALID_ID");
  const task = await Task.findOne({ _id: req.params.id, userId: req.user._id });
  if (!task) throw new AppError(404, "Task not found", "NOT_FOUND");

  const prevStatus = task.status;
  const b = req.body || {};

  if (b.title !== undefined) {
    const clean = sanitizePlainText(b.title, 200);
    if (!clean) throw new AppError(400, "Task title cannot be empty", "VALIDATION_ERROR");
    task.title = clean;
  }
  if (b.description !== undefined) task.description = sanitizePlainText(b.description, 2000);
  if (b.dueDate !== undefined) task.dueDate = b.dueDate ? new Date(b.dueDate) : null;
  if (b.scheduledDate !== undefined) task.scheduledDate = b.scheduledDate ? new Date(b.scheduledDate) : null;
  if (b.reminderAt !== undefined) task.reminderAt = b.reminderAt ? new Date(b.reminderAt) : null;
  if (["low", "medium", "high"].includes(b.priority)) task.priority = b.priority;
  if (["todo", "in-progress", "done"].includes(b.status)) task.status = b.status;
  if (b.estimatedMinutes !== undefined) task.estimatedMinutes = Math.max(0, Math.min(1440, Number(b.estimatedMinutes) || 0));
  if (b.subjectId !== undefined) {
    const refs = await verifyOwnedRefs(req.user._id, { subjectId: b.subjectId || null });
    task.subjectId = refs.subjectId;
  }
  if (b.topicId !== undefined) {
    const refs = await verifyOwnedRefs(req.user._id, { topicId: b.topicId || null });
    task.topicId = refs.topicId;
  }
  if (typeof b.isArchived === "boolean") task.isArchived = b.isArchived;
  if (typeof b.order === "number") task.order = b.order;
  if (Array.isArray(b.tags)) {
    task.tags = b.tags.map((t) => sanitizePlainText(t, 40)).filter(Boolean).slice(0, 10);
  }
  if (Array.isArray(b.subtasks)) {
    task.subtasks = b.subtasks
      .map((st) => ({
        title: sanitizePlainText(st?.title, 200),
        completed: Boolean(st?.completed),
      }))
      .filter((st) => st.title)
      .slice(0, 30);
  }
  if (b.recurrence && ["none", "daily", "weekly", "weekdays"].includes(b.recurrence.type)) {
    task.recurrence = {
      type: b.recurrence.type,
      intervalDays: Math.max(1, Math.min(90, Number(b.recurrence.intervalDays) || 1)),
    };
  }

  // Track completion & spawn next recurring task if newly completed
  if (task.status === "done" && prevStatus !== "done") {
    task.completedAt = new Date();
    await task.save();

    await logActivity({
      user: req.user,
      type: "task_completed",
      entityType: "Task",
      entityId: task._id,
      subjectId: task.subjectId,
      topicId: task.topicId,
      summary: `Completed task "${task.title}"`,
      uniqueKey: `task_completed:${task._id}:${formatDateKey(new Date(), req.user.timezone)}`,
      countsForStreak: true,
    });

    if (task.topicId) {
      await recalculateTopicProgress(req.user._id, task.topicId);
    }

    // Spawn next recurrence instance once
    if (task.recurrence?.type && task.recurrence.type !== "none") {
      const baseDate = task.scheduledDate || task.dueDate || new Date();
      const nextDate = new Date(baseDate);
      if (task.recurrence.type === "daily") nextDate.setDate(nextDate.getDate() + 1);
      else if (task.recurrence.type === "weekly") nextDate.setDate(nextDate.getDate() + 7);
      else if (task.recurrence.type === "weekdays") {
        nextDate.setDate(nextDate.getDate() + 1);
        while (nextDate.getDay() === 0 || nextDate.getDay() === 6) nextDate.setDate(nextDate.getDate() + 1);
      }
      await Task.create({
        userId: req.user._id,
        subjectId: task.subjectId,
        topicId: task.topicId,
        title: task.title,
        description: task.description,
        priority: task.priority,
        status: "todo",
        scheduledDate: nextDate,
        dueDate: task.dueDate ? nextDate : null,
        estimatedMinutes: task.estimatedMinutes,
        tags: task.tags,
        recurrence: task.recurrence,
        source: "recurring",
      }).catch(() => {});
    }
  } else {
    if (task.status !== "done") task.completedAt = null;
    await task.save();
    if (prevStatus === "done" && task.status !== "done" && task.topicId) {
      await recalculateTopicProgress(req.user._id, task.topicId);
    }
  }

  const populated = await Task.findById(task._id)
    .populate("subjectId", "name color icon")
    .populate("topicId", "title status");
  return res.json(populated);
});

exports.rescheduleMissed = asyncHandler(async (req, res) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const result = await Task.updateMany(
    {
      userId: req.user._id,
      status: { $ne: "done" },
      isArchived: { $ne: true },
      $or: [
        { scheduledDate: { $lt: today } },
        { scheduledDate: null, dueDate: { $lt: today } },
      ],
    },
    { $set: { scheduledDate: new Date() } }
  );
  return res.json({ success: true, rescheduledCount: result.modifiedCount || 0 });
});

exports.deleteTask = asyncHandler(async (req, res) => {
  if (!isValidObjectId(req.params.id)) throw new AppError(400, "Invalid task id", "INVALID_ID");
  const task = await Task.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
  if (!task) throw new AppError(404, "Task not found", "NOT_FOUND");
  if (task.topicId) await recalculateTopicProgress(req.user._id, task.topicId);
  return res.json({ success: true, message: "Task deleted successfully" });
});
