const mongoose = require("mongoose");

const feedbackSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    email: { type: String, default: "", maxlength: 160 },
    type: { type: String, enum: ["feedback", "bug", "feature", "abuse", "contact"], default: "feedback" },
    subject: { type: String, required: true, trim: true, maxlength: 160 },
    message: { type: String, required: true, trim: true, maxlength: 3000 },
    status: { type: String, enum: ["open", "reviewed", "resolved"], default: "open" },
    adminNote: { type: String, default: "", maxlength: 1000 },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Feedback", feedbackSchema);
