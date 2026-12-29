const ActivityEvent = require("../models/ActivityEvent");
const User = require("../models/User");
const { formatDateKey, diffDateKeys } = require("../utils/dates");

async function logActivity({
  user,
  userId,
  type,
  entityType = "",
  entityId = null,
  subjectId = null,
  topicId = null,
  examId = null,
  goalId = null,
  summary = "",
  uniqueKey,
  payload = {},
  timezone = "Asia/Kolkata",
  occurredAt = new Date(),
  countsForStreak = false,
}) {
  const uid = userId || user?._id;
  if (!uid) return null;
  const tz = user?.timezone || timezone || "Asia/Kolkata";
  const dateKey = formatDateKey(occurredAt, tz);
  const key = uniqueKey || `${type}:${entityId || "gen"}:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`;

  try {
    const event = await ActivityEvent.findOneAndUpdate(
      { userId: uid, uniqueKey: key },
      {
        $setOnInsert: {
          userId: uid,
          type,
          entityType,
          entityId,
          subjectId,
          topicId,
          examId,
          goalId,
          summary: String(summary || "").slice(0, 240),
          uniqueKey: key,
          dateKey,
          payload,
          occurredAt,
        },
      },
      { upsert: true, new: true }
    );

    if (countsForStreak) {
      const targetUser = user || (await User.findById(uid).select("currentStreak lastActiveDate timezone"));
      if (targetUser) {
        const last = targetUser.lastActiveDate || "";
        if (!last) {
          targetUser.currentStreak = 1;
          targetUser.lastActiveDate = dateKey;
          await targetUser.save();
        } else if (last !== dateKey) {
          const diff = diffDateKeys(dateKey, last);
          if (diff === 1) {
            targetUser.currentStreak = (targetUser.currentStreak || 0) + 1;
            targetUser.lastActiveDate = dateKey;
            await targetUser.save();
          } else if (diff > 1) {
            targetUser.currentStreak = 1;
            targetUser.lastActiveDate = dateKey;
            await targetUser.save();
          }
        }
      }
    }

    return event;
  } catch (err) {
    if (err.code !== 11000) {
      console.error("[logActivity]", err.message);
    }
    return null;
  }
}

module.exports = { logActivity };
