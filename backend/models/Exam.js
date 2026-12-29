const mongoose = require("mongoose");

const examSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    subjectId: { type: mongoose.Schema.Types.ObjectId, ref: "Subject", default: null, index: true },
    name: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, default: "", maxlength: 1000 },
    examDate: { type: Date, required: true, index: true },
    examTime: { type: String, default: "", maxlength: 20 },
    dailyAvailableMinutes: { type: Number, default: 120, min: 15, max: 720 },
    reservedRevisionDays: { type: Number, default: 2, min: 0, max: 30 },
    status: { type: String, enum: ["upcoming", "completed", "archived"], default: "upcoming" },
    syllabusTopics: [
      {
        topicId: { type: mongoose.Schema.Types.ObjectId, ref: "Topic", default: null },
        title: { type: String, required: true, trim: true, maxlength: 140 },
        priority: { type: String, enum: ["low", "medium", "high"], default: "medium" },
        difficulty: { type: String, enum: ["easy", "medium", "hard"], default: "medium" },
        estimatedMinutes: { type: Number, default: 60, min: 10, max: 1200 },
        completed: { type: Boolean, default: false },
      },
    ],
  },
  { timestamps: true }
);

examSchema.index({ userId: 1, examDate: 1 });

module.exports = mongoose.model("Exam", examSchema);
