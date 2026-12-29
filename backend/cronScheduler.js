const cron = require("node-cron");
const User = require("./models/User");
const FocusSession = require("./models/FocusSession");
const FocusCheckin = require("./models/FocusCheckin");
const Task = require("./models/Task");
const { sendProductivityReport } = require("./emailService");
const { env } = require("./config/env");
const { formatDateKey, getDateWindowKeys } = require("./utils/dates");

async function buildPeriodReportSummary(user, days = 7) {
  const tz = user.timezone || "Asia/Kolkata";
  const { startKey, endKey } = getDateWindowKeys(days, tz);
  const startDate = new Date(Date.now() - days * 86400000);

  const [sessions, legacyCheckins, tasks] = await Promise.all([
    FocusSession.find({
      userId: user._id,
      isBreak: { $ne: true },
      dateKey: { $gte: startKey, $lte: endKey },
    }).lean(),
    FocusCheckin.find({
      userId: user._id,
      date: { $gte: startKey, $lte: endKey },
      activityType: { $nin: ["Break", "Distracted"] },
    }).lean(),
    Task.find({
      userId: user._id,
      createdAt: { $gte: startDate },
    }).lean(),
  ]);

  const seenLegacy = new Set(sessions.map((s) => s.idempotencyKey).filter(Boolean));
  const extraLegacy = legacyCheckins.filter((c) => !seenLegacy.has(`legacy:${c._id}`));

  const allDurations = [
    ...sessions.map((s) => s.durationMinutes || 0),
    ...extraLegacy.map((c) => c.duration || 25),
  ];
  const allRatings = [
    ...sessions.map((s) => s.focusRating).filter(Boolean),
    ...extraLegacy.map((c) => c.focusRating).filter(Boolean),
  ];

  const totalFocusMinutes = Math.round(allDurations.reduce((a, b) => a + b, 0));
  const totalSessions = allDurations.length;
  const avgFocus = allRatings.length
    ? Number((allRatings.reduce((a, b) => a + b, 0) / allRatings.length).toFixed(1))
    : 0;

  return {
    totalSessions,
    totalCheckins: totalSessions,
    totalFocusMinutes,
    avgFocus,
    completedTasks: tasks.filter((t) => t.status === "done").length,
    totalTasks: tasks.length,
    currentStreak: user.currentStreak || 0,
    dateRange: `${startKey} to ${endKey}`,
  };
}

let started = false;

const startReportCronJobs = () => {
  if (started || !env.ENABLE_CRON) return;
  started = true;

  const cronOptions = { scheduled: true, timezone: "UTC" };

  const dispatchForPeriod = async (periodLabel, days) => {
    const users = await User.find({
      "notifications.emailReports": true,
      $or: [
        { notificationEmail: { $exists: true, $ne: "" } },
        { email: { $exists: true, $ne: "" } },
      ],
    }).select("name email notificationEmail timezone currentStreak unsubscribeToken");

    for (const user of users) {
      const target = user.notificationEmail || user.email;
      if (!target) continue;
      try {
        const summary = await buildPeriodReportSummary(user, days);
        const unsubscribeUrl = user.unsubscribeToken
          ? `${env.CLIENT_URL}/unsubscribe?token=${encodeURIComponent(user.unsubscribeToken)}`
          : "";
        await sendProductivityReport({
          to: target,
          userName: user.name,
          summary,
          period: periodLabel,
          unsubscribeUrl,
        });
      } catch (err) {
        console.error(`[CRON] ${periodLabel} email error for ${user._id}:`, err.message);
      }
    }
  };

  // Weekly report every Sunday at 16:00 UTC (21:30 IST)
  cron.schedule("0 16 * * 0", () => {
    dispatchForPeriod("Weekly", 7).catch((e) => console.error("[CRON] Weekly failed:", e.message));
  }, cronOptions);

  // Monthly report on 1st of each month at 16:30 UTC (22:00 IST)
  cron.schedule("30 16 1 * *", () => {
    dispatchForPeriod("Monthly", 30).catch((e) => console.error("[CRON] Monthly failed:", e.message));
  }, cronOptions);

  console.log("[CRON] Opt-in Weekly & Monthly GrowthOS email report scheduler initialized.");
};

module.exports = { startReportCronJobs, buildPeriodReportSummary, formatDateKey };
