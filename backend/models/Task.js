const mongoose = require("mongoose");

const subtaskSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    completed: { type: Boolean, default: false },
  },
  { _id: true }
);

const taskSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    subjectId: { type: mongoose.Schema.Types.ObjectId, ref: "Subject", default: null, index: true },
    topicId: { type: mongoose.Schema.Types.ObjectId, ref: "Topic", default: null, index: true },
    examId: { type: mongoose.Schema.Types.ObjectId, ref: "Exam", default: null, index: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, default: "", maxlength: 2000 },
    dueDate: { type: Date, default: null, index: true },
    scheduledDate: { type: Date, default: null, index: true },
    reminderAt: { type: Date, default: null },
    priority: { type: String, enum: ["low", "medium", "high"], default: "medium" },
    status: { type: String, enum: ["todo", "in-progress", "done"], default: "todo", index: true },
    estimatedMinutes: { type: Number, default: 30, min: 0, max: 1440 },
    actualMinutes: { type: Number, default: 0, min: 0 },
    subtasks: [subtasksSchemaFallback()],
    tags: [{ type: String, trim: true, maxlength: 40 }],
    recurrence: {
      type: { type: String, enum: ["none", "daily", "weekly", "weekdays"], default: "none" },
      intervalDays: { type: Number, default: 1, min: 1, max: 90 },
    },
    isArchived: { type: Boolean, default: false, index: true },
    completedAt: { type: Date, default: null },
    order: { type: Number, default: 0 },
    source: { type: String, enum: ["manual", "exam_plan", "recurring", "roadmap"], default: "manual" },
  },
  { timestamps: true }
);

function subtasksSchemaFallback() {
  return subtaskSchema;
}

taskSchema.index({ userId: 1, isArchived: 1, status: 1, order: 1 });
taskSchema.index({ userId: 1, scheduledDate: 1 });

module.exports = mongoose.model("Task", taskSchema);
