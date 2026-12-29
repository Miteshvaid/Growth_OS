const mongoose = require("mongoose");

const planItemSchema = new mongoose.Schema(
  {
    itemId: { type: String, required: true },
    type: { type: String, enum: ["task", "revision", "focus", "assessment", "milestone", "custom"], required: true },
    refId: { type: mongoose.Schema.Types.ObjectId, default: null },
    skillId: { type: mongoose.Schema.Types.ObjectId, ref: "Skill", default: null },
    title: { type: String, required: true, maxlength: 200 },
    estimatedMinutes: { type: Number, default: 25, min: 5, max: 240 },
    priority: { type: String, enum: ["low", "medium", "high"], default: "medium" },
    reason: { type: String, default: "", maxlength: 240 },
    status: { type: String, enum: ["pending", "completed", "skipped"], default: "pending" },
    isLocked: { type: Boolean, default: false },
    order: { type: Number, default: 0 },
  },
  { _id: false }
);

const dailyPlanSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    dateKey: { type: String, required: true }, // YYYY-MM-DD in user's TZ
    availableMinutes: { type: Number, default: 60 },
    energyLevel: { type: Number, min: 1, max: 5, default: 3 },
    status: { type: String, enum: ["suggested", "approved", "completed"], default: "suggested" },
    isComebackPlan: { type: Boolean, default: false },
    items: [planItemSchema],
    topThreeIds: [{ type: String }],
    totalPlannedMinutes: { type: Number, default: 0 },
    approvedAt: { type: Date, default: null },
    aiRecommendation: { type: String, default: "" },
  },
  { timestamps: true }
);

dailyPlanSchema.index({ userId: 1, dateKey: 1 }, { unique: true });

module.exports = mongoose.model("DailyPlan", dailyPlanSchema);
