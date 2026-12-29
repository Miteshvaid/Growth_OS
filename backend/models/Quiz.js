const mongoose = require("mongoose");

const questionSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ["mcq", "short_answer"], default: "mcq" },
    prompt: { type: String, required: true, maxlength: 1000 },
    options: [{ type: String, maxlength: 400 }],
    correctIndex: { type: Number, min: 0, max: 5, default: 0 },
    sampleAnswer: { type: String, default: "", maxlength: 1000 },
    topic: { type: String, default: "Core", maxlength: 120 },
    difficulty: { type: String, enum: ["easy", "medium", "hard"], default: "medium" },
    explanation: { type: String, default: "", maxlength: 1200 },
  },
  { _id: true }
);

const quizSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    subjectId: { type: mongoose.Schema.Types.ObjectId, ref: "Subject", default: null, index: true },
    topicId: { type: mongoose.Schema.Types.ObjectId, ref: "Topic", default: null, index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    topic: { type: String, default: "", maxlength: 140 },
    difficulty: { type: String, enum: ["easy", "medium", "hard", "adaptive"], default: "medium" },
    source: { type: String, enum: ["note", "skill", "topic", "manual"], default: "note" },
    noteId: { type: mongoose.Schema.Types.ObjectId, ref: "Note", default: null },
    skillId: { type: mongoose.Schema.Types.ObjectId, ref: "Skill", default: null },
    questions: [questionSchema],
    isAIGenerated: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const quizAttemptSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    quizId: { type: mongoose.Schema.Types.ObjectId, ref: "Quiz", required: true, index: true },
    subjectId: { type: mongoose.Schema.Types.ObjectId, ref: "Subject", default: null },
    topicId: { type: mongoose.Schema.Types.ObjectId, ref: "Topic", default: null },
    skillId: { type: mongoose.Schema.Types.ObjectId, ref: "Skill", default: null },
    submissionKey: { type: String, required: true },
    answers: [
      {
        questionId: { type: mongoose.Schema.Types.ObjectId, required: true },
        selectedIndex: { type: Number, default: null },
        textAnswer: { type: String, default: "" },
        isCorrect: { type: Boolean, default: false },
        needsReview: { type: Boolean, default: false },
        feedback: { type: String, default: "" },
      },
    ],
    scorePercent: { type: Number, required: true, min: 0, max: 100 },
    correctCount: { type: Number, required: true },
    totalQuestions: { type: Number, required: true },
    difficulty: { type: String, default: "medium" },
    weakTopics: [{ type: String }],
    passed: { type: Boolean, default: false },
    xpAwarded: { type: Number, default: 0 },
    completedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

quizAttemptSchema.index({ userId: 1, submissionKey: 1 }, { unique: true });

module.exports = {
  Quiz: mongoose.model("Quiz", quizSchema),
  QuizAttempt: mongoose.model("QuizAttempt", quizAttemptSchema),
};
