const mongoose = require("mongoose");

const aiUsageSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    dateKey: { type: String, required: true, index: true },
    feature: { type: String, required: true },
    provider: { type: String, default: "fallback" },
    model: { type: String, default: "" },
    tokensEstimated: { type: Number, default: 0 },
    durationMs: { type: Number, default: 0 },
    status: { type: String, enum: ["success", "fallback", "error"], default: "success" },
    errorCode: { type: String, default: "" },
  },
  { timestamps: true }
);

aiUsageSchema.index({ userId: 1, dateKey: 1 });

module.exports = mongoose.model("AIUsage", aiUsageSchema);
