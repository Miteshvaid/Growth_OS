const mongoose = require("mongoose");

const examPlanSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    examId: { type: mongoose.Schema.Types.ObjectId, ref: "Exam", required: true, index: true },
    status: { type: String, enum: ["draft", "approved", "archived"], default: "draft" },
    warnings: [{ type: String }],
    availableStudyDays: { type: Number, default: 0 },
    reservedRevisionDays: { type: Number, default: 0 },
    totalRequiredMinutes: { type: Number, default: 0 },
    totalCapacityMinutes: { type: Number, default: 0 },
    feasible: { type: Boolean, default: true },
    schedule: [
      {
        dateKey: { type: String, required: true },
        dayType: { type: String, enum: ["study", "revision"], default: "study" },
        topicId: { type: mongoose.Schema.Types.ObjectId, ref: "Topic", default: null },
        title: { type: String, required: true, maxlength: 200 },
        minutes: { type: Number, default: 60 },
        priority: { type: String, enum: ["low", "medium", "high"], default: "medium" },
        difficulty: { type: String, enum: ["easy", "medium", "hard"], default: "medium" },
        taskId: { type: mongoose.Schema.Types.ObjectId, ref: "Task", default: null },
      },
    ],
    approvedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model("ExamPlan", examPlanSchema);
