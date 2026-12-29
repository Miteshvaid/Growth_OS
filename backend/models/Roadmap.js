const mongoose = require("mongoose");

const roadmapSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    goalId: { type: mongoose.Schema.Types.ObjectId, ref: "Goal", required: true, index: true },
    subjectId: { type: mongoose.Schema.Types.ObjectId, ref: "Subject", default: null },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, default: "", maxlength: 1000 },
    source: { type: String, enum: ["manual", "template", "ai"], default: "manual" },
    status: { type: String, enum: ["draft", "approved", "archived"], default: "approved" },
    estimatedWeeks: { type: Number, default: 8, min: 1, max: 104 },
    stages: [
      {
        name: { type: String, required: true },
        order: { type: Number, default: 0 },
        summary: { type: String, default: "" },
      },
    ],
    approvedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Roadmap", roadmapSchema);
