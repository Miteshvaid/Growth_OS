const mongoose = require("mongoose");

const routineSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    description: { type: String, default: "", maxlength: 400 },
    scheduleType: { type: String, enum: ["daily", "weekdays", "weekends", "custom"], default: "daily" },
    daysOfWeek: [{ type: Number, min: 0, max: 6 }],
    preferredTime: { type: String, default: "09:00" },
    durationMinutes: { type: Number, default: 20, min: 5, max: 180 },
    skillId: { type: mongoose.Schema.Types.ObjectId, ref: "Skill", default: null },
    isActive: { type: Boolean, default: true },
    completedDateKeys: [{ type: String }],
  },
  { timestamps: true }
);

module.exports = mongoose.model("Routine", routineSchema);
