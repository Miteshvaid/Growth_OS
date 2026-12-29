const mongoose = require("mongoose");

const activityEventSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    type: {
      type: String,
      enum: [
        "task_created",
        "task_completed",
        "focus_session_completed",
        "manual_activity_logged",
        "quiz_submitted",
        "assessment_passed",
        "flashcard_reviewed",
        "revision_completed",
        "milestone_completed",
        "goal_completed",
        "note_created",
        "note_updated",
        "topic_status_changed",
        "exam_plan_generated",
        "subject_created",
        "daily_reflection",
        "garden_item_placed",
      ],
      required: true,
    },
    entityType: { type: String, default: "" },
    entityId: { type: mongoose.Schema.Types.ObjectId, default: null },
    subjectId: { type: mongoose.Schema.Types.ObjectId, ref: "Subject", default: null },
    topicId: { type: mongoose.Schema.Types.ObjectId, ref: "Topic", default: null },
    examId: { type: mongoose.Schema.Types.ObjectId, ref: "Exam", default: null },
    skillId: { type: mongoose.Schema.Types.ObjectId, ref: "Skill", default: null },
    goalId: { type: mongoose.Schema.Types.ObjectId, ref: "Goal", default: null },
    summary: { type: String, default: "", maxlength: 240 },
    uniqueKey: { type: String, required: true },
    dateKey: { type: String, required: true, index: true },
    xpAwarded: { type: Number, default: 0 },
    payload: { type: mongoose.Schema.Types.Mixed, default: {} },
    occurredAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

activityEventSchema.index({ userId: 1, uniqueKey: 1 }, { unique: true });
activityEventSchema.index({ userId: 1, dateKey: -1 });
activityEventSchema.index({ userId: 1, occurredAt: -1 });

module.exports = mongoose.model("ActivityEvent", activityEventSchema);
