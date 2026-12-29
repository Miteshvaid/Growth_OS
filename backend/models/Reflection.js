const mongoose = require("mongoose");

const reflectionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    dateKey: { type: String, required: true },
    energyLevel: { type: Number, min: 1, max: 5, default: 3 },
    mood: { type: String, enum: ["energized", "calm", "focused", "tired", "overwhelmed"], default: "calm" },
    wins: { type: String, default: "", maxlength: 1000 },
    blockers: { type: String, default: "", maxlength: 1000 },
    tomorrowFocus: { type: String, default: "", maxlength: 500 },
    completedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

reflectionSchema.index({ userId: 1, dateKey: 1 }, { unique: true });

module.exports = mongoose.model("Reflection", reflectionSchema);
