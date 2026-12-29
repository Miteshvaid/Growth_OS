const mongoose = require("mongoose");

const skillSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    goalId: { type: mongoose.Schema.Types.ObjectId, ref: "Goal", default: null, index: true },
    roadmapId: { type: mongoose.Schema.Types.ObjectId, ref: "Roadmap", default: null },
    key: { type: String, required: true, trim: true, maxlength: 80 },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    description: { type: String, default: "", maxlength: 600 },
    stage: { type: String, default: "Core", maxlength: 80 },
    topics: [{ type: String, trim: true, maxlength: 100 }],
    prerequisites: [{ type: mongoose.Schema.Types.ObjectId, ref: "Skill" }],
    estimatedHours: { type: Number, default: 10, min: 1, max: 500 },
    resources: [
      {
        label: { type: String, maxlength: 140 },
        type: { type: String, enum: ["verified_url", "search_suggestion", "practice"], default: "search_suggestion" },
        url: { type: String, default: "", maxlength: 400 },
        query: { type: String, default: "", maxlength: 200 },
      },
    ],
    status: {
      type: String,
      enum: ["not_started", "available", "in_progress", "needs_revision", "proficient", "mastered"],
      default: "available",
    },
    manualOverride: { type: Boolean, default: false },
    masteryEstimate: { type: Number, default: 0, min: 0, max: 100 },
    evidenceCount: { type: Number, default: 0, min: 0 },
    confidence: { type: String, enum: ["insufficient", "low", "medium", "high"], default: "insufficient" },
    weakTopics: [{ type: String }],
    position: {
      x: { type: Number, default: 0 },
      y: { type: Number, default: 0 },
    },
    isCollapsed: { type: Boolean, default: false },
    lastEvidenceAt: { type: Date, default: null },
  },
  { timestamps: true }
);

skillSchema.index({ userId: 1, goalId: 1, key: 1 }, { unique: true });

module.exports = mongoose.model("Skill", skillSchema);
