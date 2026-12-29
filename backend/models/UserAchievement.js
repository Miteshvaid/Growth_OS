const mongoose = require("mongoose");

const userAchievementSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    code: { type: String, required: true },
    title: { type: String, required: true },
    description: { type: String, default: "" },
    category: { type: String, default: "growth" },
    icon: { type: String, default: "award" },
    xpReward: { type: Number, default: 0 },
    unlockedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

userAchievementSchema.index({ userId: 1, code: 1 }, { unique: true });

module.exports = mongoose.model("UserAchievement", userAchievementSchema);
