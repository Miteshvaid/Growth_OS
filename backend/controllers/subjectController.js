const Subject = require("../models/Subject");
const Topic = require("../models/Topic");
const Note = require("../models/Note");
const Task = require("../models/Task");
const Resource = require("../models/Resource");
const Flashcard = require("../models/Flashcard");
const { QuizAttempt } = require("../models/Quiz");
const FocusSession = require("../models/FocusSession");
const { recalculateTopicProgress } = require("../services/topicProgressService");
const { logActivity } = require("../services/logActivity");
const { sanitizePlainText, isSafeHttpUrl } = require("../utils/sanitize");
const { verifyOwnedRefs } = require("../utils/ownership");
const { asyncHandler, AppError, isValidObjectId } = require("../utils/apiResponse");
const Exam = require("../models/Exam");

// ---- SUBJECTS ----
exports.getSubjects = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const includeArchived = req.query.archived === "true";
  const filter = { userId, ...(includeArchived ? {} : { isArchived: { $ne: true } }) };

  const [subjects, topics, notes, sessions, dueCards] = await Promise.all([
    Subject.find(filter).sort({ order: 1, createdAt: -1 }).lean(),
    Topic.find({ userId }).select("subjectId status gardenStage masteryEstimate").lean(),
    Note.find({ userId, isDeleted: { $ne: true } }).select("subjectId").lean(),
    FocusSession.find({ userId, isBreak: { $ne: true } }).select("subjectId durationMinutes").lean(),
    Flashcard.find({ userId, "fsrs.dueDate": { $lte: new Date() } }).select("subjectId").lean(),
  ]);

  const enriched = subjects.map((sub) => {
    const sid = String(sub._id);
    const subTopics = topics.filter((t) => String(t.subjectId) === sid);
    const doneTopics = subTopics.filter((t) => ["studied", "mastered"].includes(t.status)).length;
    const studyMinutes = sessions
      .filter((s) => String(s.subjectId) === sid)
      .reduce((sum, s) => sum + (s.durationMinutes || 0), 0);
    const notesCount = notes.filter((n) => String(n.subjectId) === sid).length;
    const pendingRevisions = dueCards.filter((c) => String(c.subjectId) === sid).length;

    const stageOrder = { seed: 0, sprout: 1, plant: 2, growing: 3, tree: 4 };
    let gardenStatus = "seed";
    if (subTopics.length > 0) {
      const avg = subTopics.reduce((s, t) => s + (stageOrder[t.gardenStage] || 0), 0) / subTopics.length;
      if (avg >= 3.5) gardenStatus = "tree";
      else if (avg >= 2.5) gardenStatus = "growing";
      else if (avg >= 1.5) gardenStatus = "plant";
      else if (avg >= 0.5) gardenStatus = "sprout";
    }

    return {
      ...sub,
      stats: {
        totalTopics: subTopics.length,
        completedTopics: doneTopics,
        completionPercent: subTopics.length ? Math.round((doneTopics / subTopics.length) * 100) : 0,
        notesCount,
        studyMinutes: Math.round(studyMinutes),
        pendingRevisions,
        gardenStatus,
      },
    };
  });

  return res.json({ success: true, data: enriched });
});

exports.getSubjectWorkspace = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) throw new AppError(400, "Invalid subject id", "INVALID_ID");
  const userId = req.user._id;

  const subject = await Subject.findOne({ _id: id, userId }).lean();
  if (!subject) throw new AppError(404, "Subject not found", "NOT_FOUND");

  const [topics, notes, tasks, resources, flashcards, sessions] = await Promise.all([
    Topic.find({ userId, subjectId: id }).sort({ order: 1, createdAt: 1 }).lean(),
    Note.find({ userId, subjectId: id, isDeleted: { $ne: true } }).sort({ isPinned: -1, updatedAt: -1 }).lean(),
    Task.find({ userId, subjectId: id, isArchived: { $ne: true } }).sort({ status: 1, dueDate: 1 }).lean(),
    Resource.find({ userId, subjectId: id }).sort({ createdAt: -1 }).lean(),
    Flashcard.find({ userId, subjectId: id }).select("front back topicId fsrs.dueDate fsrs.state").lean(),
    FocusSession.find({ userId, subjectId: id, isBreak: { $ne: true } }).sort({ endedAt: -1 }).limit(30).lean(),
  ]);

  const totalStudyMinutes = sessions.reduce((s, x) => s + (x.durationMinutes || 0), 0);
  const doneTopics = topics.filter((t) => ["studied", "mastered"].includes(t.status)).length;

  return res.json({
    success: true,
    data: {
      subject,
      topics,
      notes,
      tasks,
      resources,
      flashcards,
      sessions,
      stats: {
        totalTopics: topics.length,
        completedTopics: doneTopics,
        syllabusPercent: topics.length ? Math.round((doneTopics / topics.length) * 100) : 0,
        studyMinutes: Math.round(totalStudyMinutes),
      },
    },
  });
});

exports.createSubject = asyncHandler(async (req, res) => {
  const name = sanitizePlainText(req.body?.name, 100);
  if (!name) throw new AppError(400, "Subject name is required", "VALIDATION_ERROR");

  const subject = await Subject.create({
    userId: req.user._id,
    name,
    description: sanitizePlainText(req.body?.description, 600),
    icon: sanitizePlainText(req.body?.icon || "book-open", 40),
    color: sanitizePlainText(req.body?.color || "#818CF8", 20),
    syllabusText: sanitizePlainText(req.body?.syllabusText, 5000),
    goalHours: Math.max(0, Math.min(1000, Number(req.body?.goalHours) || 20)),
  });

  await logActivity({
    user: req.user,
    type: "subject_created",
    entityType: "Subject",
    entityId: subject._id,
    subjectId: subject._id,
    summary: `Created subject "${subject.name}"`,
    uniqueKey: `subject_created:${subject._id}`,
  });

  return res.status(201).json({ success: true, data: subject });
});

exports.updateSubject = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) throw new AppError(400, "Invalid subject id", "INVALID_ID");
  const update = {};
  if (req.body?.name !== undefined) {
    const name = sanitizePlainText(req.body.name, 100);
    if (!name) throw new AppError(400, "Subject name cannot be empty", "VALIDATION_ERROR");
    update.name = name;
  }
  if (req.body?.description !== undefined) update.description = sanitizePlainText(req.body.description, 600);
  if (req.body?.icon !== undefined) update.icon = sanitizePlainText(req.body.icon, 40);
  if (req.body?.color !== undefined) update.color = sanitizePlainText(req.body.color, 20);
  if (req.body?.syllabusText !== undefined) update.syllabusText = sanitizePlainText(req.body.syllabusText, 5000);
  if (req.body?.goalHours !== undefined) update.goalHours = Math.max(0, Math.min(1000, Number(req.body.goalHours) || 0));
  if (typeof req.body?.isArchived === "boolean") update.isArchived = req.body.isArchived;

  const subject = await Subject.findOneAndUpdate({ _id: id, userId: req.user._id }, { $set: update }, { new: true });
  if (!subject) throw new AppError(404, "Subject not found", "NOT_FOUND");
  return res.json({ success: true, data: subject });
});

exports.deleteSubject = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) throw new AppError(400, "Invalid subject id", "INVALID_ID");
  const subject = await Subject.findOneAndDelete({ _id: id, userId: req.user._id });
  if (!subject) throw new AppError(404, "Subject not found", "NOT_FOUND");

  // Unlink notes/tasks safely instead of deleting user data!
  await Promise.all([
    Note.updateMany({ userId: req.user._id, subjectId: id }, { $set: { subjectId: null, topicId: null } }),
    Task.updateMany({ userId: req.user._id, subjectId: id }, { $set: { subjectId: null, topicId: null } }),
    Topic.deleteMany({ userId: req.user._id, subjectId: id }),
  ]);

  return res.json({ success: true, message: "Subject deleted; notes and tasks were kept in Unsorted." });
});

// ---- TOPICS ----
exports.getTopics = asyncHandler(async (req, res) => {
  const filter = { userId: req.user._id };
  if (req.query.subjectId && isValidObjectId(req.query.subjectId)) filter.subjectId = req.query.subjectId;
  if (req.query.status) filter.status = req.query.status;
  const topics = await Topic.find(filter).sort({ order: 1, createdAt: 1 }).lean();
  return res.json({ success: true, data: topics });
});

exports.getTopicWorkspace = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) throw new AppError(400, "Invalid topic id", "INVALID_ID");
  const userId = req.user._id;

  const topic = await Topic.findOne({ _id: id, userId }).populate("subjectId", "name color icon").lean();
  if (!topic) throw new AppError(404, "Topic not found", "NOT_FOUND");

  const [notes, tasks, resources, flashcards, quizAttempts, sessions] = await Promise.all([
    Note.find({ userId, topicId: id, isDeleted: { $ne: true } }).sort({ isPinned: -1, updatedAt: -1 }).lean(),
    Task.find({ userId, topicId: id, isArchived: { $ne: true } }).sort({ status: 1, dueDate: 1 }).lean(),
    Resource.find({ userId, topicId: id }).sort({ createdAt: -1 }).lean(),
    Flashcard.find({ userId, topicId: id }).sort({ "fsrs.dueDate": 1 }).lean(),
    QuizAttempt.find({ userId, topicId: id }).sort({ completedAt: -1 }).limit(15).lean(),
    FocusSession.find({ userId, topicId: id, isBreak: { $ne: true } }).sort({ endedAt: -1 }).limit(20).lean(),
  ]);

  return res.json({
    success: true,
    data: {
      topic,
      notes,
      tasks,
      resources,
      flashcards,
      quizAttempts,
      sessions,
      studyMinutes: sessions.reduce((s, x) => s + (x.durationMinutes || 0), 0),
    },
  });
});

exports.createTopic = asyncHandler(async (req, res) => {
  const { subjectId } = req.body || {};
  if (!isValidObjectId(subjectId)) throw new AppError(400, "Valid subjectId is required", "VALIDATION_ERROR");
  const subject = await Subject.findOne({ _id: subjectId, userId: req.user._id });
  if (!subject) throw new AppError(404, "Subject not found", "NOT_FOUND");

  const title = sanitizePlainText(req.body?.title, 140);
  if (!title) throw new AppError(400, "Topic title is required", "VALIDATION_ERROR");

  const topic = await Topic.create({
    userId: req.user._id,
    subjectId,
    goalId: isValidObjectId(req.body?.goalId) ? req.body.goalId : null,
    roadmapId: isValidObjectId(req.body?.roadmapId) ? req.body.roadmapId : null,
    title,
    description: sanitizePlainText(req.body?.description, 1000),
    status: ["not_started", "learning", "studied", "needs_revision", "mastered"].includes(req.body?.status)
      ? req.body.status
      : "not_started",
    priority: ["low", "medium", "high"].includes(req.body?.priority) ? req.body.priority : "medium",
    difficulty: ["easy", "medium", "hard"].includes(req.body?.difficulty) ? req.body.difficulty : "medium",
    estimatedMinutes: Math.max(5, Math.min(2000, Number(req.body?.estimatedMinutes) || 60)),
    targetDate: req.body?.targetDate ? new Date(req.body.targetDate) : null,
  });

  return res.status(201).json({ success: true, data: topic });
});

exports.updateTopic = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) throw new AppError(400, "Invalid topic id", "INVALID_ID");
  const topic = await Topic.findOne({ _id: id, userId: req.user._id });
  if (!topic) throw new AppError(404, "Topic not found", "NOT_FOUND");

  const prevStatus = topic.status;
  if (req.body?.title !== undefined) topic.title = sanitizePlainText(req.body.title, 140) || topic.title;
  if (req.body?.description !== undefined) topic.description = sanitizePlainText(req.body.description, 1000);
  if (["not_started", "learning", "studied", "needs_revision", "mastered"].includes(req.body?.status)) {
    topic.status = req.body.status;
  }
  if (["low", "medium", "high"].includes(req.body?.priority)) topic.priority = req.body.priority;
  if (["easy", "medium", "hard"].includes(req.body?.difficulty)) topic.difficulty = req.body.difficulty;
  if (req.body?.estimatedMinutes !== undefined) {
    topic.estimatedMinutes = Math.max(5, Math.min(2000, Number(req.body.estimatedMinutes) || 60));
  }
  if (req.body?.nextRevisionDate !== undefined) {
    topic.nextRevisionDate = req.body.nextRevisionDate ? new Date(req.body.nextRevisionDate) : null;
  }
  if (req.body?.targetDate !== undefined) {
    topic.targetDate = req.body.targetDate ? new Date(req.body.targetDate) : null;
  }

  await topic.save();
  await recalculateTopicProgress(req.user._id, topic._id);

  // Sync linked Exam syllabus completion automatically
  const isTopicDone = ["studied", "mastered"].includes(topic.status);
  await Exam.updateMany(
    { userId: req.user._id, "syllabusTopics.topicId": topic._id },
    { $set: { "syllabusTopics.$[el].completed": isTopicDone } },
    { arrayFilters: [{ "el.topicId": topic._id }] }
  ).catch(() => {});

  if (topic.status !== prevStatus) {
    await logActivity({
      user: req.user,
      type: "topic_status_changed",
      entityType: "Topic",
      entityId: topic._id,
      subjectId: topic.subjectId,
      topicId: topic._id,
      summary: `Marked "${topic.title}" as ${topic.status.replace("_", " ")}`,
      countsForStreak: ["learning", "studied", "mastered"].includes(topic.status),
    });
  }

  const updated = await Topic.findById(topic._id).lean();
  return res.json({ success: true, data: updated });
});

exports.deleteTopic = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) throw new AppError(400, "Invalid topic id", "INVALID_ID");
  const topic = await Topic.findOneAndDelete({ _id: id, userId: req.user._id });
  if (!topic) throw new AppError(404, "Topic not found", "NOT_FOUND");
  await Promise.all([
    Note.updateMany({ userId: req.user._id, topicId: id }, { $set: { topicId: null } }),
    Task.updateMany({ userId: req.user._id, topicId: id }, { $set: { topicId: null } }),
    Resource.updateMany({ userId: req.user._id, topicId: id }, { $set: { topicId: null } }),
  ]);
  return res.json({ success: true, message: "Topic removed; linked notes and tasks were kept." });
});

// ---- RESOURCES ----
exports.getResources = asyncHandler(async (req, res) => {
  const filter = { userId: req.user._id };
  if (req.query.subjectId && isValidObjectId(req.query.subjectId)) filter.subjectId = req.query.subjectId;
  if (req.query.topicId && isValidObjectId(req.query.topicId)) filter.topicId = req.query.topicId;
  const resources = await Resource.find(filter).sort({ createdAt: -1 }).lean();
  return res.json({ success: true, data: resources });
});

exports.createResource = asyncHandler(async (req, res) => {
  const title = sanitizePlainText(req.body?.title, 180);
  const url = String(req.body?.url || "").trim();
  if (!title || !url) throw new AppError(400, "Title and URL are required", "VALIDATION_ERROR");
  if (!isSafeHttpUrl(url)) throw new AppError(400, "Please provide a valid http:// or https:// URL", "INVALID_URL");

  const refs = await verifyOwnedRefs(req.user._id, {
    subjectId: req.body?.subjectId || null,
    topicId: req.body?.topicId || null,
  });

  const resource = await Resource.create({
    userId: req.user._id,
    subjectId: refs.subjectId,
    topicId: refs.topicId,
    title,
    url,
    type: ["youtube", "article", "documentation", "pdf", "practice", "other"].includes(req.body?.type)
      ? req.body.type
      : "article",
    notes: sanitizePlainText(req.body?.notes, 600),
  });
  return res.status(201).json({ success: true, data: resource });
});

exports.toggleResource = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) throw new AppError(400, "Invalid resource id", "INVALID_ID");
  const resource = await Resource.findOne({ _id: id, userId: req.user._id });
  if (!resource) throw new AppError(404, "Resource not found", "NOT_FOUND");
  resource.isCompleted = !resource.isCompleted;
  await resource.save();
  return res.json({ success: true, data: resource });
});

exports.deleteResource = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) throw new AppError(400, "Invalid resource id", "INVALID_ID");
  await Resource.findOneAndDelete({ _id: id, userId: req.user._id });
  return res.json({ success: true, message: "Resource deleted" });
});

// ---- MY GARDEN VISUALIZATION ----
exports.getGardenOverview = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const [subjects, topics] = await Promise.all([
    Subject.find({ userId, isArchived: { $ne: true } }).sort({ order: 1, createdAt: 1 }).lean(),
    Topic.find({ userId }).sort({ updatedAt: -1 }).lean(),
  ]);

  const stageCounts = { seed: 0, sprout: 0, plant: 0, growing: 0, tree: 0 };
  topics.forEach((t) => {
    stageCounts[t.gardenStage || "seed"] = (stageCounts[t.gardenStage || "seed"] || 0) + 1;
  });

  return res.json({
    success: true,
    data: { subjects, topics, stageCounts },
  });
});
