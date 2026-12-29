const mongoose = require("mongoose");

const goalSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    subjectId: { type: mongoose.Schema.Types.ObjectId, ref: "Subject", default: null },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, default: "", maxlength: 1000 },
    category: { type: String, default: "custom", trim: true, maxlength: 60 },
    templateId: { type: String, default: "" },
    priority: { type: String, enum: ["low", "medium", "high"], default: "high" },
    status: { type: String, enum: ["active", "paused", "completed", "archived"], default: "active" },
    targetDate: { type: Date, default: null },
    progressPercent: { type: Number, default: 0, min: 0, max: 100 },
    color: { type: String, default: "#52966B" },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

goalSchema.index({ userId: 1, status: 1 });

module.exports = mongoose.model("Goal", goalSchema);
