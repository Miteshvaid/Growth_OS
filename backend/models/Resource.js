const mongoose = require("mongoose");

const resourceSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    subjectId: { type: mongoose.Schema.Types.ObjectId, ref: "Subject", default: null, index: true },
    topicId: { type: mongoose.Schema.Types.ObjectId, ref: "Topic", default: null, index: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    url: { type: String, required: true, trim: true, maxlength: 1000 },
    type: {
      type: String,
      enum: ["youtube", "article", "documentation", "pdf", "practice", "other"],
      default: "article",
    },
    notes: { type: String, default: "", maxlength: 600 },
    isCompleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

resourceSchema.index({ userId: 1, subjectId: 1, topicId: 1 });

module.exports = mongoose.model("Resource", resourceSchema);
