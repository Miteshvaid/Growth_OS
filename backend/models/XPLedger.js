const mongoose = require("mongoose");

const xpLedgerSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    activityKey: { type: String, required: true },
    reason: { type: String, required: true, maxlength: 140 },
    sourceType: { type: String, required: true },
    sourceId: { type: mongoose.Schema.Types.ObjectId, default: null },
    amount: { type: Number, required: true, min: 0 },
    dateKey: { type: String, required: true, index: true },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

xpLedgerSchema.index({ userId: 1, activityKey: 1 }, { unique: true });
xpLedgerSchema.index({ userId: 1, dateKey: 1, sourceType: 1 });

module.exports = mongoose.model("XPLedger", xpLedgerSchema);
