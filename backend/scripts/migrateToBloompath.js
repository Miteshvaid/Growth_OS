/**
 * Idempotent migration script: GrowthOS -> Bloompath (GrowthOS 2.0)
 * Run safely: node backend/scripts/migrateToBloompath.js
 */
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
const mongoose = require("mongoose");
const crypto = require("crypto");
const User = require("../models/User");
const Note = require("../models/Note");
const { ensureGarden } = require("../services/rewardEngine");
const { stripHtmlToText } = require("../utils/sanitize");
const { env } = require("../config/env");

async function run() {
  await mongoose.connect(env.MONGODB_URI);
  console.log("[MIGRATION] Connected to MongoDB");

  const users = await User.find({});
  let updatedUsers = 0;
  for (const user of users) {
    let dirty = false;
    if (!user.unsubscribeToken) {
      user.unsubscribeToken = crypto.randomBytes(20).toString("hex");
      dirty = true;
    }
    if (!user.timezone) {
      user.timezone = "UTC";
      dirty = true;
    }
    if (typeof user.xp !== "number") {
      user.xp = 0;
      dirty = true;
    }
    if (typeof user.level !== "number" || user.level < 1) {
      user.level = 1;
      dirty = true;
    }
    if (dirty) {
      await user.save();
      updatedUsers += 1;
    }
    await ensureGarden(user._id);
  }

  const notes = await Note.find({ $or: [{ plainText: "" }, { plainText: { $exists: false } }] });
  for (const note of notes) {
    note.plainText = stripHtmlToText(note.content || "");
    if (!note.folder) note.folder = "General";
    await note.save();
  }

  console.log(`[MIGRATION] Complete. Users migrated: ${updatedUsers}/${users.length}, Notes indexed: ${notes.length}`);
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error("[MIGRATION ERROR]", err.message);
  process.exit(1);
});
