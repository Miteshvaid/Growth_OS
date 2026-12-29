const mongoose = require("mongoose");

const noteSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    subjectId: { type: mongoose.Schema.Types.ObjectId, ref: "Subject", default: null, index: true },
    topicId: { type: mongoose.Schema.Types.ObjectId, ref: "Topic", default: null, index: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    content: { type: String, default: "" },
    plainText: { type: String, default: "" },
    folder: { type: String, default: "General", trim: true, maxlength: 80 },
    tags: [{ type: String, trim: true, maxlength: 40 }],
    icon: { type: String, default: "file-text" },
    editCount: { type: Number, default: 0 },
    version: { type: Number, default: 1 },
    isPinned: { type: Boolean, default: false },
    isBookmarked: { type: Boolean, default: false },
    isArchived: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false, index: true },
    deletedAt: { type: Date, default: null },
    aiSummary: { type: String, default: "" },
    aiKeyConcepts: [{ type: String, maxlength: 80 }],
    attachments: [
      {
        name: { type: String, required: true, maxlength: 160 },
        url: { type: String, required: true, maxlength: 1000 },
        type: { type: String, enum: ["pdf", "image", "link"], default: "link" },
        sizeBytes: { type: Number, default: 0 },
      },
    ],
  },
  { timestamps: true }
);

noteSchema.index({ userId: 1, isDeleted: 1, isPinned: -1, updatedAt: -1 });
noteSchema.index({ userId: 1, subjectId: 1, topicId: 1 });

module.exports = mongoose.model("Note", noteSchema);
