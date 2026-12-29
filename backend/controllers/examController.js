const Exam = require("../models/Exam");
const ExamPlan = require("../models/ExamPlan");
const Task = require("../models/Task");
const Topic = require("../models/Topic");
const { generateExamPlan } = require("../services/examPlanningService");
const { logActivity } = require("../services/logActivity");
const { recalculateTopicProgress } = require("../services/topicProgressService");
const { sanitizePlainText } = require("../utils/sanitize");
const { verifyOwnedRefs } = require("../utils/ownership");
const { formatDateKey, diffDateKeys } = require("../utils/dates");
const { asyncHandler, AppError, isValidObjectId } = require("../utils/apiResponse");

function enrichExam(exam, tz = "Asia/Kolkata") {
  const todayKey = formatDateKey(new Date(), tz);
  const examKey = formatDateKey(exam.examDate, tz);
  const daysRemaining = Math.max(0, diffDateKeys(examKey, todayKey));
  const topics = exam.syllabusTopics || [];
  const completedCount = topics.filter((t) => t.completed).length;
  const remainingMinutes = topics
    .filter((t) => !t.completed)
    .reduce((sum, t) => sum + (t.estimatedMinutes || 60), 0);

  return {
    ...exam,
    daysRemaining,
    completedTopics: completedCount,
    totalTopics: topics.length,
    completionPercent: topics.length ? Math.round((completedCount / topics.length) * 100) : 0,
    remainingMinutes,
  };
}

exports.getExams = asyncHandler(async (req, res) => {
  const tz = req.user.timezone || "Asia/Kolkata";
  const exams = await Exam.find({ userId: req.user._id, status: { $ne: "archived" } })
    .populate("subjectId", "name color icon")
    .sort({ examDate: 1 })
    .lean();
  return res.json({ success: true, data: exams.map((e) => enrichExam(e, tz)) });
});

exports.getExamById = asyncHandler(async (req, res) => {
  if (!isValidObjectId(req.params.id)) throw new AppError(400, "Invalid exam id", "INVALID_ID");
  const exam = await Exam.findOne({ _id: req.params.id, userId: req.user._id })
    .populate("subjectId", "name color icon")
    .lean();
  if (!exam) throw new AppError(404, "Exam not found", "NOT_FOUND");
  const plan = await ExamPlan.findOne({ userId: req.user._id, examId: exam._id })
    .sort({ createdAt: -1 })
    .lean();
  return res.json({ success: true, data: { exam: enrichExam(exam, req.user.timezone), plan } });
});

exports.createExam = asyncHandler(async (req, res) => {
  const b = req.body || {};
  const name = sanitizePlainText(b.name, 160);
  if (!name || !b.examDate) throw new AppError(400, "Exam name and date are required", "VALIDATION_ERROR");
  const examDate = new Date(b.examDate);
  if (Number.isNaN(examDate.getTime())) throw new AppError(400, "Invalid exam date", "VALIDATION_ERROR");

  const { subjectId } = await verifyOwnedRefs(req.user._id, { subjectId: b.subjectId || null });
  let syllabusTopics = [];

  if (Array.isArray(b.syllabusTopics) && b.syllabusTopics.length > 0) {
    syllabusTopics = b.syllabusTopics
      .map((t) => ({
        topicId: isValidObjectId(t?.topicId) ? t.topicId : null,
        title: sanitizePlainText(typeof t === "string" ? t : t?.title, 140),
        priority: ["low", "medium", "high"].includes(t?.priority) ? t.priority : "medium",
        difficulty: ["easy", "medium", "hard"].includes(t?.difficulty) ? t.difficulty : "medium",
        estimatedMinutes: Math.max(10, Math.min(1200, Number(t?.estimatedMinutes) || 60)),
        completed: Boolean(t?.completed),
      }))
      .filter((t) => t.title);
  } else if (subjectId && b.importSubjectTopics) {
    const existingTopics = await Topic.find({ userId: req.user._id, subjectId }).lean();
    syllabusTopics = existingTopics.map((t) => ({
      topicId: t._id,
      title: t.title,
      priority: t.priority || "medium",
      difficulty: t.difficulty || "medium",
      estimatedMinutes: t.estimatedMinutes || 60,
      completed: ["studied", "mastered"].includes(t.status),
    }));
  }

  const exam = await Exam.create({
    userId: req.user._id,
    subjectId,
    name,
    description: sanitizePlainText(b.description, 1000),
    examDate,
    examTime: sanitizePlainText(b.examTime, 20),
    dailyAvailableMinutes: Math.max(15, Math.min(720, Number(b.dailyAvailableMinutes) || 120)),
    reservedRevisionDays: Math.max(0, Math.min(30, Number(b.reservedRevisionDays) ?? 2)),
    syllabusTopics,
  });

  const populated = await Exam.findById(exam._id).populate("subjectId", "name color icon").lean();
  return res.status(201).json({ success: true, data: enrichExam(populated, req.user.timezone) });
});

exports.updateExam = asyncHandler(async (req, res) => {
  if (!isValidObjectId(req.params.id)) throw new AppError(400, "Invalid exam id", "INVALID_ID");
  const exam = await Exam.findOne({ _id: req.params.id, userId: req.user._id });
  if (!exam) throw new AppError(404, "Exam not found", "NOT_FOUND");
  const b = req.body || {};

  if (b.name !== undefined) exam.name = sanitizePlainText(b.name, 160) || exam.name;
  if (b.description !== undefined) exam.description = sanitizePlainText(b.description, 1000);
  if (b.examDate) {
    const dt = new Date(b.examDate);
    if (!Number.isNaN(dt.getTime())) exam.examDate = dt;
  }
  if (b.examTime !== undefined) exam.examTime = sanitizePlainText(b.examTime, 20);
  if (b.dailyAvailableMinutes !== undefined) {
    exam.dailyAvailableMinutes = Math.max(15, Math.min(720, Number(b.dailyAvailableMinutes) || 120));
  }
  if (b.reservedRevisionDays !== undefined) {
    exam.reservedRevisionDays = Math.max(0, Math.min(30, Number(b.reservedRevisionDays) || 0));
  }
  if (["upcoming", "completed", "archived"].includes(b.status)) exam.status = b.status;
  if (Array.isArray(b.syllabusTopics)) {
    exam.syllabusTopics = b.syllabusTopics
      .map((t) => ({
        topicId: isValidObjectId(t?.topicId) ? t.topicId : null,
        title: sanitizePlainText(t?.title, 140),
        priority: ["low", "medium", "high"].includes(t?.priority) ? t.priority : "medium",
        difficulty: ["easy", "medium", "hard"].includes(t?.difficulty) ? t.difficulty : "medium",
        estimatedMinutes: Math.max(10, Math.min(1200, Number(t?.estimatedMinutes) || 60)),
        completed: Boolean(t?.completed),
      }))
      .filter((t) => t.title);
  }

  await exam.save();

  // Sync linked Knowledge Garden topic statuses when exam syllabus items change
  if (Array.isArray(b.syllabusTopics)) {
    for (const item of exam.syllabusTopics) {
      if (!item.topicId) continue;
      const topic = await Topic.findOne({ _id: item.topicId, userId: req.user._id });
      if (!topic) continue;
      if (item.completed && !["studied", "mastered"].includes(topic.status)) {
        topic.status = "studied";
        await topic.save();
        await recalculateTopicProgress(req.user._id, topic._id);
      } else if (!item.completed && topic.status === "studied") {
        topic.status = "needs_revision";
        await topic.save();
        await recalculateTopicProgress(req.user._id, topic._id);
      }
    }
  }

  const populated = await Exam.findById(exam._id).populate("subjectId", "name color icon").lean();
  return res.json({ success: true, data: enrichExam(populated, req.user.timezone) });
});

exports.generatePlan = asyncHandler(async (req, res) => {
  if (!isValidObjectId(req.params.id)) throw new AppError(400, "Invalid exam id", "INVALID_ID");
  const exam = await Exam.findOne({ _id: req.params.id, userId: req.user._id }).lean();
  if (!exam) throw new AppError(404, "Exam not found", "NOT_FOUND");

  const generated = generateExamPlan({ exam, timezone: req.user.timezone || "Asia/Kolkata" });

  // Archive old draft plans and create a new draft plan for user preview/editing
  await ExamPlan.updateMany(
    { userId: req.user._id, examId: exam._id, status: "draft" },
    { $set: { status: "archived" } }
  );

  const plan = await ExamPlan.create({
    userId: req.user._id,
    examId: exam._id,
    status: "draft",
    ...generated,
  });

  await logActivity({
    user: req.user,
    type: "exam_plan_generated",
    entityType: "ExamPlan",
    entityId: plan._id,
    examId: exam._id,
    subjectId: exam.subjectId,
    summary: `Generated study plan for "${exam.name}"`,
  });

  return res.status(201).json({ success: true, data: plan });
});

exports.approvePlan = asyncHandler(async (req, res) => {
  if (!isValidObjectId(req.params.planId)) throw new AppError(400, "Invalid plan id", "INVALID_ID");
  const plan = await ExamPlan.findOne({ _id: req.params.planId, userId: req.user._id });
  if (!plan) throw new AppError(404, "Exam plan not found", "NOT_FOUND");
  if (plan.status === "approved") {
    return res.json({ success: true, data: plan, message: "Plan was already approved." });
  }

  const exam = await Exam.findOne({ _id: plan.examId, userId: req.user._id });
  if (!exam) throw new AppError(404, "Exam not found", "NOT_FOUND");

  // Allow user-edited schedule items in preview before creating tasks
  const schedule = Array.isArray(req.body?.schedule) && req.body.schedule.length > 0
    ? req.body.schedule
    : plan.schedule;

  const createdTasks = [];
  for (const item of schedule) {
    if (!item?.title || !item?.dateKey) continue;
    const scheduledDate = new Date(`${item.dateKey}T09:00:00Z`);
    const task = await Task.create({
      userId: req.user._id,
      subjectId: exam.subjectId,
      topicId: isValidObjectId(item.topicId) ? item.topicId : null,
      examId: exam._id,
      title: sanitizePlainText(`[${exam.name}] ${item.title}`, 200),
      description: item.dayType === "revision" ? "Reserved exam revision block." : "Generated from approved Exam Center plan.",
      priority: ["low", "medium", "high"].includes(item.priority) ? item.priority : "medium",
      status: "todo",
      scheduledDate,
      dueDate: scheduledDate,
      estimatedMinutes: Math.max(15, Math.min(480, Number(item.minutes) || 60)),
      source: "exam_plan",
    });
    item.taskId = task._id;
    createdTasks.push(task);
  }

  plan.schedule = schedule;
  plan.status = "approved";
  plan.approvedAt = new Date();
  await plan.save();

  return res.json({
    success: true,
    data: { plan, createdTasksCount: createdTasks.length },
    message: `Created ${createdTasks.length} tasks in Study Planner without touching existing manual tasks.`,
  });
});

exports.deleteExam = asyncHandler(async (req, res) => {
  if (!isValidObjectId(req.params.id)) throw new AppError(400, "Invalid exam id", "INVALID_ID");
  const deleted = await Exam.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
  if (!deleted) throw new AppError(404, "Exam not found", "NOT_FOUND");
  await ExamPlan.deleteMany({ userId: req.user._id, examId: req.params.id });
  return res.json({ success: true, message: "Exam deleted" });
});
