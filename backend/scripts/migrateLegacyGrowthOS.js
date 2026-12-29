/**
 * Non-destructive, idempotent migration script: Legacy GrowthOS -> GrowthOS v2
 * Copies legacy FocusCheckins into FocusSessions (keeping original collection intact!)
 * Indexes plainText for existing Notes and fills safe defaults for Users.
 *
 * Usage:
 *   node backend/scripts/migrateLegacyGrowthOS.js --dry-run
 *   node backend/scripts/migrateLegacyGrowthOS.js
 */
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
const mongoose = require("mongoose");
const crypto = require("crypto");
const User = require("../models/User");
const Note = require("../models/Note");
const FocusCheckin = require("../models/FocusCheckin");
const FocusSession = require("../models/FocusSession");
const { stripHtmlToText } = require("../utils/sanitize");
const { formatDateKey } = require("../utils/dates");
const { env } = require("../config/env");

const dryRun = process.argv.includes("--dry-run");

async function run() {
  await mongoose.connect(env.MONGODB_URI);
  console.log(`[MIGRATION] Connected (dryRun=${dryRun})`);

  const users = await User.find({});
  let updatedUsers = 0;
  for (const user of users) {
    let dirty = false;
    if (!user.timezone) { user.timezone = "Asia/Kolkata"; dirty = true; }
    if (!user.unsubscribeToken) { user.unsubscribeToken = crypto.randomBytes(20).toString("hex"); dirty = true; }
    if (!user.dailyStudyGoalMinutes) { user.dailyStudyGoalMinutes = 120; dirty = true; }
    if (dirty) {
      updatedUsers += 1;
      if (!dryRun) {
        await User.updateOne(
          { _id: user._id },
          {
            $set: {
              timezone: user.timezone,
              unsubscribeToken: user.unsubscribeToken,
              dailyStudyGoalMinutes: user.dailyStudyGoalMinutes,
            },
          }
        );
      }
    }
  }

  const notes = await Note.find({ $or: [{ plainText: "" }, { plainText: { $exists: false } }] });
  let updatedNotes = 0;
  for (const note of notes) {
    updatedNotes += 1;
    if (!dryRun) {
      note.plainText = stripHtmlToText(note.content || "");
      await note.save();
    }
  }

  const checkins = await FocusCheckin.find({});
  let migratedSessions = 0;
  for (const c of checkins) {
    const idempotencyKey = `legacy:${c._id}`;
    const exists = await FocusSession.exists({ userId: c.userId, idempotencyKey });
    if (exists) continue;
    migratedSessions += 1;
    if (!dryRun) {
      await FocusSession.create({
        userId: c.userId,
        mode: "manual",
        activityType: c.activityType || "Studying",
        durationMinutes: Math.max(1, Number(c.duration) || 25),
        isBreak: ["Break", "Distracted"].includes(c.activityType),
        focusRating: Math.max(1, Math.min(5, Number(c.focusRating) || 3)),
        reflection: c.notes || "",
        dateKey: /^\d{4}-\d{2}-\d{2}$/.test(c.date || "") ? c.date : formatDateKey(c.timestamp || new Date(), "Asia/Kolkata"),
        startedAt: c.timestamp || new Date(),
        endedAt: c.timestamp || new Date(),
        idempotencyKey,
        source: "legacy_checkin",
      });
    }
  }

  console.log(`[MIGRATION] Done. Users updated: ${updatedUsers}/${users.length}, Notes indexed: ${updatedNotes}, Legacy check-ins mapped: ${migratedSessions}`);
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error("[MIGRATION ERROR]", err.message);
  process.exit(1);
});
