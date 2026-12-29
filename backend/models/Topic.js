const mongoose = require("mongoose");

const topicSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    subjectId: { type: mongoose.Schema.Types.ObjectId, ref: "Subject", required: true, index: true },
    goalId: { type: mongoose.Schema.Types.ObjectId, ref: "Goal", default: null },
    roadmapId: { type: mongoose.Schema.Types.ObjectId, ref: "Roadmap", default: null },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    description: { type: String, default: "", maxlength: 1000 },
    status: {
      type: String,
      enum: ["not_started", "learning", "studied", "needs_revision", "mastered"],
      default: "not_started",
      index: true,
    },
    priority: { type: String, enum: ["low", "medium", "high"], default: "medium" },
    difficulty: { type: String, enum: ["easy", "medium", "hard"], default: "medium" },
    estimatedMinutes: { type: Number, default: 60, min: 5, max: 2000 },
    // Assessment-based mastery estimate (distinct from manual status)
    masteryEstimate: { type: Number, default: 0, min: 0, max: 100 },
    masteryConfidence: {
      type: String,
      enum: ["insufficient", "low", "medium", "high"],
      default: "insufficient",
    },
    // Garden growth stage: seed -> sprout -> plant -> growing -> tree
    gardenStage: {
      type: String,
      enum: ["seed", "sprout", "plant", "growing", "tree"],
      default: "seed",
    },
    revisionCount: { type: Number, default: 0 },
    practiceCount: { type: Number, default: 0 },
    lastStudiedAt: { type: Date, default: null },
    nextRevisionDate: { type: Date, default: null },
    targetDate: { type: Date, default: null },
    order: { type: Number, default: 0 },
  },
  { timestamps: true }
);

topicSchema.index({ userId: 1, subjectId: 1, order: 1 });
topicSchema.index({ userId: 1, nextRevisionDate: 1 });

module.exports = mongoose.model("Topic", topicSchema);
