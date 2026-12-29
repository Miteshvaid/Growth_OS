const Subject = require("../models/Subject");
const Topic = require("../models/Topic");
const Task = require("../models/Task");
const Note = require("../models/Note");
const FlashcardDeck = require("../models/FlashcardDeck");
const Exam = require("../models/Exam");
const Goal = require("../models/Goal");
const { AppError, isValidObjectId } = require("./apiResponse");

const MODEL_MAP = {
  subject: { model: Subject, label: "Subject" },
  topic: { model: Topic, label: "Topic" },
  task: { model: Task, label: "Task" },
  note: { model: Note, label: "Note" },
  deck: { model: FlashcardDeck, label: "Flashcard deck" },
  exam: { model: Exam, label: "Exam" },
  goal: { model: Goal, label: "Learning goal" },
};

/**
 * Ensures a referenced ObjectId exists AND belongs to userId.
 * Returns null if id is empty/null; throws 404 if not owned/found.
 */
async function verifyOwnedId(kind, id, userId) {
  if (id === undefined || id === null || id === "") return null;
  const entry = MODEL_MAP[kind];
  if (!entry) throw new Error(`Unknown ownership kind: ${kind}`);
  if (!isValidObjectId(String(id))) {
    throw new AppError(400, `Invalid ${entry.label} id`, "INVALID_ID");
  }
  const exists = await entry.model.exists({ _id: id, userId });
  if (!exists) {
    throw new AppError(404, `${entry.label} not found or access denied`, "FORBIDDEN_REFERENCE");
  }
  return id;
}

/**
 * Validates a batch of optional references belonging to userId.
 * Example: await verifyOwnedRefs(userId, { subjectId, topicId, taskId })
 */
async function verifyOwnedRefs(userId, refs = {}) {
  const result = {};
  if ("subjectId" in refs) result.subjectId = await verifyOwnedId("subject", refs.subjectId, userId);
  if ("topicId" in refs) result.topicId = await verifyOwnedId("topic", refs.topicId, userId);
  if ("taskId" in refs) result.taskId = await verifyOwnedId("task", refs.taskId, userId);
  if ("noteId" in refs) result.noteId = await verifyOwnedId("note", refs.noteId, userId);
  if ("deckId" in refs) result.deckId = await verifyOwnedId("deck", refs.deckId, userId);
  if ("examId" in refs) result.examId = await verifyOwnedId("exam", refs.examId, userId);
  if ("goalId" in refs) result.goalId = await verifyOwnedId("goal", refs.goalId, userId);
  return result;
}

module.exports = { verifyOwnedId, verifyOwnedRefs };
