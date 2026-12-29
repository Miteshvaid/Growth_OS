const mongoose = require("mongoose");

const milestoneSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    goalId: { type: mongoose.Schema.Types.ObjectId, ref: "Goal", required: true, index: true },
    skillId: { type: mongoose.Schema.Types.ObjectId, ref: "Skill", default: null },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    description: { type: String, default: "", maxlength: 600 },
    dueDate: { type: Date, default: null },
    order: { type: Number, default: 0 },
    isCompleted: { type: Boolean, default: false },
    completedAt: { type: Date, default: null },
    type: { type: String, enum: ["practice", "project", "assessment", "milestone"], default: "milestone" },
  },
  { timestamps: true }
);

milestoneSchema.index({ userId: 1, goalId: 1, order: 1 });

module.exports = mongoose.model("Milestone", milestoneSchema);
