const mongoose = require("mongoose");

const subjectSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    description: { type: String, default: "", maxlength: 600 },
    icon: { type: String, default: "book-open", maxlength: 40 },
    color: { type: String, default: "#818CF8", maxlength: 20 },
    syllabusText: { type: String, default: "", maxlength: 5000 },
    goalHours: { type: Number, default: 20, min: 0, max: 1000 },
    isArchived: { type: Boolean, default: false, index: true },
    order: { type: Number, default: 0 },
  },
  { timestamps: true }
);

subjectSchema.index({ userId: 1, isArchived: 1, order: 1 });

module.exports = mongoose.model("Subject", subjectSchema);
