const { diffDateKeys, formatDateKey } = require("../utils/dates");

/**
 * Recovery / Comeback Mode Engine.
 * Gentle, non-guilt recovery plan when a user returns after 3+ days away.
 */
function buildRecoveryAssessment({ lastActiveDate, overdueTasks = [], dueRevisionCount = 0, timezone = "UTC", now = new Date() }) {
  if (!lastActiveDate) {
    return { isComeback: false, daysAway: 0, message: "", recoveryTasks: [] };
  }

  const todayKey = formatDateKey(now, timezone);
  const lastKey = formatDateKey(lastActiveDate, timezone);
  const daysAway = diffDateKeys(todayKey, lastKey);

  if (daysAway < 3) {
    return { isComeback: false, daysAway, message: "", recoveryTasks: [] };
  }

  // Pick at most 3 high-leverage tasks so the user never feels buried
  const priorityScore = { high: 3, medium: 2, low: 1 };
  const ranked = [...overdueTasks].sort((a, b) => {
    const pDiff = (priorityScore[b.priority] || 1) - (priorityScore[a.priority] || 1);
    if (pDiff !== 0) return pDiff;
    return (a.estimatedMinutes || 30) - (b.estimatedMinutes || 30);
  });

  const recoveryTasks = ranked.slice(0, 3).map((t) => ({
    _id: t._id,
    title: t.title,
    priority: t.priority,
    estimatedMinutes: Math.min(30, t.estimatedMinutes || 25),
    dueDate: t.dueDate,
  }));

  return {
    isComeback: true,
    daysAway,
    overdueCount: overdueTasks.length,
    dueRevisionCount,
    recoveryTasks,
    message: `Welcome back after ${daysAway} days. Your garden stayed safe and waiting — let's ease back in with ${Math.max(1, recoveryTasks.length)} manageable win${recoveryTasks.length === 1 ? "" : "s"} today.`,
  };
}

module.exports = { buildRecoveryAssessment };
