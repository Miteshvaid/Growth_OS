const mongoose = require("mongoose");

const participantSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    name: { type: String, required: true },
    ready: { type: Boolean, default: false },
    joinedAt: { type: Date, default: Date.now },
    isOnline: { type: Boolean, default: true },
  },
  { _id: false }
);

const focusRoomSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    hostId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    status: { type: String, enum: ["lobby", "running", "paused", "break", "ended"], default: "lobby" },
    durationMinutes: { type: Number, default: 25, min: 5, max: 180 },
    breakMinutes: { type: Number, default: 5, min: 1, max: 60 },
    phaseStartedAt: { type: Date, default: null },
    phaseEndsAt: { type: Date, default: null },
    remainingMsWhenPaused: { type: Number, default: null },
    participants: [participantSchema],
    removedUserIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    completedSessions: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

focusRoomSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model("FocusRoom", focusRoomSchema);
