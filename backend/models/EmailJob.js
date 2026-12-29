const mongoose = require("mongoose");

const emailJobSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
    to: { type: String, required: true },
    type: {
      type: String,
      enum: ["verify_email", "password_reset", "weekly_report", "daily_report", "reminder", "test_report"],
      required: true,
    },
    dedupeKey: { type: String, default: null },
    payload: { type: mongoose.Schema.Types.Mixed, default: {} },
    status: { type: String, enum: ["pending", "sent", "failed", "skipped"], default: "pending" },
    attempts: { type: Number, default: 0 },
    maxAttempts: { type: Number, default: 3 },
    lastError: { type: String, default: "" },
    sentAt: { type: Date, default: null },
  },
  { timestamps: true }
);

emailJobSchema.index({ status: 1, createdAt: 1 });
emailJobSchema.index(
  { dedupeKey: 1 },
  { unique: true, partialFilterExpression: { dedupeKey: { $type: "string" } } }
);

module.exports = mongoose.model("EmailJob", emailJobSchema);
