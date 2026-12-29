const mongoose = require("mongoose");

const flashcardDeckSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    subjectId: { type: mongoose.Schema.Types.ObjectId, ref: "Subject", default: null, index: true },
    topicId: { type: mongoose.Schema.Types.ObjectId, ref: "Topic", default: null, index: true },
    skillId: { type: mongoose.Schema.Types.ObjectId, ref: "Skill", default: null },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    description: { type: String, default: "", maxlength: 400 },
    color: { type: String, default: "#818CF8" },
  },
  { timestamps: true }
);

module.exports = mongoose.model("FlashcardDeck", flashcardDeckSchema);
