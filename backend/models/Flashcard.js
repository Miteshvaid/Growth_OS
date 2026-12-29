const mongoose = require("mongoose");

const flashcardSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    deckId: { type: mongoose.Schema.Types.ObjectId, ref: "FlashcardDeck", required: true, index: true },
    subjectId: { type: mongoose.Schema.Types.ObjectId, ref: "Subject", default: null, index: true },
    topicId: { type: mongoose.Schema.Types.ObjectId, ref: "Topic", default: null, index: true },
    skillId: { type: mongoose.Schema.Types.ObjectId, ref: "Skill", default: null },
    noteId: { type: mongoose.Schema.Types.ObjectId, ref: "Note", default: null },
    front: { type: String, required: true, maxlength: 1500 },
    back: { type: String, required: true, maxlength: 2500 },
    difficulty: { type: String, enum: ["easy", "medium", "hard"], default: "medium" },
    source: { type: String, enum: ["manual", "ai"], default: "manual" },
    fsrs: {
      state: { type: String, enum: ["new", "learning", "review", "relearning"], default: "new" },
      stability: { type: Number, default: 0 },
      difficulty: { type: Number, default: 5 },
      elapsedDays: { type: Number, default: 0 },
      scheduledDays: { type: Number, default: 0 },
      reps: { type: Number, default: 0 },
      lapses: { type: Number, default: 0 },
      lastReview: { type: Date, default: null },
      dueDate: { type: Date, default: Date.now, index: true },
    },
    reviewHistory: [
      {
        rating: { type: Number, enum: [1, 2, 3, 4], required: true },
        reviewedAt: { type: Date, default: Date.now },
        intervalDays: { type: Number, default: 0 },
        retrievability: { type: Number, default: 1 },
      },
    ],
  },
  { timestamps: true }
);

flashcardSchema.index({ userId: 1, "fsrs.dueDate": 1 });

module.exports = mongoose.model("Flashcard", flashcardSchema);
