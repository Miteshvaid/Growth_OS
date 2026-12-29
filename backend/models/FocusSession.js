const mongoose = require("mongoose");

const focusSessionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    subjectId: { type: mongoose.Schema.Types.ObjectId, ref: "Subject", default: null, index: true },
    topicId: { type: mongoose.Schema.Types.ObjectId, ref: "Topic", default: null, index: true },
    taskId: { type: mongoose.Schema.Types.ObjectId, ref: "Task", default: null, index: true },
    mode: {
      type: String,
      enum: ["pomodoro", "stopwatch", "manual"],
      default: "pomodoro",
    },
    activityType: { type: String, default: "Studying", trim: true, maxlength: 60 },
    durationMinutes: { type: Number, required: true, min: 1, max: 720 },
    breakMinutes: { type: Number, default: 0, min: 0, max: 240 },
    isBreak: { type: Boolean, default: false },
    focusRating: { type: Number, min: 1, max: 5, default: 4 },
    distractionCount: { type: Number, default: 0, min: 0 },
    reflection: { type: String, default: "", maxlength: 1500 },
    dateKey: { type: String, required: true, index: true }, // YYYY-MM-DD in user timezone
    startedAt: { type: Date, default: Date.now },
    endedAt: { type: Date, default: Date.now },
    hourOfDay: { type: Number, min: 0, max: 23, default: 12 },
    idempotencyKey: { type: String, default: null },
    source: { type: String, enum: ["app", "legacy_checkin"], default: "app" },
  },
  { timestamps: true }
);

focusSessionSchema.index({ userId: 1, dateKey: -1 });
focusSessionSchema.index(
  { userId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: "string" } } }
);

module.exports = mongoose.model("FocusSession", focusSessionSchema);
