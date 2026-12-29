const Notification = require("../models/Notification");
const Feedback = require("../models/Feedback");
const User = require("../models/User");
const Goal = require("../models/Goal");
const Skill = require("../models/Skill");
const Milestone = require("../models/Milestone");
const Task = require("../models/Task");
const Note = require("../models/Note");
const Garden = require("../models/Garden");
const UserAchievement = require("../models/UserAchievement");
const AIUsage = require("../models/AIUsage");
const EmailJob = require("../models/EmailJob");
const FocusRoom = require("../models/FocusRoom");
const { sanitizePlainText, sanitizeSlug } = require("../utils/sanitize");
const { sendSuccess, AppError, asyncHandler } = require("../utils/apiResponse");

// ---- NOTIFICATIONS ----
exports.getNotifications = asyncHandler(async (req, res) => {
  const notifications = await Notification.find({ userId: req.user._id }).sort({ createdAt: -1 }).limit(50);
  const unreadCount = notifications.filter((n) => !n.isRead).length;
  return sendSuccess(res, { notifications, unreadCount });
});

exports.markNotificationRead = asyncHandler(async (req, res) => {
  await Notification.updateOne(
    { _id: req.params.id, userId: req.user._id },
    { $set: { isRead: true, readAt: new Date() } }
  );
  return sendSuccess(res, { message: "Marked as read" });
});

exports.markAllNotificationsRead = asyncHandler(async (req, res) => {
  await Notification.updateMany(
    { userId: req.user._id, isRead: false },
    { $set: { isRead: true, readAt: new Date() } }
  );
  return sendSuccess(res, { message: "All notifications marked read" });
});

// ---- GLOBAL SEARCH ----
exports.globalSearch = asyncHandler(async (req, res) => {
  const q = String(req.query.q || "").trim().slice(0, 80);
  if (!q) return sendSuccess(res, { tasks: [], notes: [], skills: [], goals: [] });
  const regex = { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
  const userId = req.user._id;

  const [tasks, notes, skills, goals] = await Promise.all([
    Task.find({ userId, title: regex }).select("title status priority dueDate").limit(8),
    Note.find({ userId, isArchived: false, $or: [{ title: regex }, { plainText: regex }] }).select("title folder").limit(8),
    Skill.find({ userId, title: regex }).select("title stage status masteryEstimate").limit(8),
    Goal.find({ userId, title: regex }).select("title status progressPercent").limit(6),
  ]);

  return sendSuccess(res, { tasks, notes, skills, goals });
});

// ---- PUBLIC GROWTH PORTFOLIO ----
exports.getPublicPortfolio = asyncHandler(async (req, res) => {
  const slug = sanitizeSlug(req.params.slug);
  const user = await User.findOne({ portfolioSlug: slug, isPortfolioPublic: true, deletedAt: null });
  if (!user) throw new AppError(404, "This public portfolio was not found or is private.", "NOT_FOUND");

  const cfg = user.portfolioConfig || {};
  const [goals, skills, achievements, milestones, garden] = await Promise.all([
    cfg.showGoals !== false ? Goal.find({ userId: user._id, status: { $in: ["active", "completed"] } }).select("title progressPercent status category") : [],
    cfg.showSkills !== false ? Skill.find({ userId: user._id }).select("title stage status masteryEstimate evidenceCount confidence") : [],
    cfg.showAchievements !== false ? UserAchievement.find({ userId: user._id }).select("title description icon unlockedAt").sort({ unlockedAt: -1 }) : [],
    cfg.showMilestones !== false ? Milestone.find({ userId: user._id, isCompleted: true }).select("title completedAt").sort({ completedAt: -1 }).limit(12) : [],
    cfg.showGardenSnapshot ? Garden.findOne({ userId: user._id }).select("name theme items.species items.category items.growthStage items.x items.y items.scale") : null,
  ]);

  // Never expose private notes, tasks, email, or detailed activity logs
  return sendSuccess(res, {
    name: user.name,
    headline: user.headline || "",
    bio: cfg.showBio !== false ? user.bio || "" : "",
    profileImage: user.profileImage || "",
    level: user.level || 1,
    selfReportedSkills: cfg.showSkills !== false ? user.selfReportedSkills || [] : [],
    goals,
    assessmentBackedSkills: skills.map((s) => ({
      title: s.title,
      stage: s.stage,
      status: s.status,
      masteryEstimate: s.evidenceCount > 0 ? s.masteryEstimate : null,
      confidence: s.confidence,
    })),
    achievements,
    completedMilestones: milestones,
    projects: cfg.projects || [],
    gardenSnapshot: garden,
  });
});

// ---- FEEDBACK & CONTACT ----
exports.submitFeedback = asyncHandler(async (req, res) => {
  const { type = "feedback", subject, message, email = "" } = req.body;
  const cleanSubject = sanitizePlainText(subject, 160);
  const cleanMsg = sanitizePlainText(message, 3000);
  if (!cleanSubject || !cleanMsg) {
    throw new AppError(400, "Subject and message are required", "VALIDATION_ERROR");
  }

  const fb = await Feedback.create({
    userId: req.user?._id || null,
    email: req.user?.email || sanitizePlainText(email, 160),
    type: ["feedback", "bug", "feature", "abuse", "contact"].includes(type) ? type : "feedback",
    subject: cleanSubject,
    message: cleanMsg,
  });

  return sendSuccess(res, { id: fb._id, message: "Thank you — your message has been received." }, 201);
});

// ---- MINIMAL PROTECTED ADMIN OVERVIEW ----
exports.getAdminOverview = asyncHandler(async (req, res) => {
  const [usersCount, activeGoals, feedbacks, aiUsageStats, failedJobs, activeRooms] = await Promise.all([
    User.countDocuments({ deletedAt: null }),
    Goal.countDocuments({ status: "active" }),
    Feedback.find().sort({ createdAt: -1 }).limit(30).select("type subject message status email createdAt"),
    AIUsage.aggregate([
      { $group: { _id: "$status", count: { $sum: 1 }, tokens: { $sum: "$tokensEstimated" } } },
    ]),
    EmailJob.countDocuments({ status: "failed" }),
    FocusRoom.countDocuments({ expiresAt: { $gt: new Date() } }),
  ]);

  const users = await User.find({ deletedAt: null }).sort({ createdAt: -1 }).limit(25).select("name email role level xp emailVerified onboardingCompleted createdAt");

  return sendSuccess(res, {
    health: {
      uptimeSeconds: Math.round(process.uptime()),
      memoryMB: Math.round(process.memoryUsage().rss / 1024 / 1024),
      timestamp: new Date().toISOString(),
    },
    counts: { usersCount, activeGoals, failedJobs, activeRooms, openFeedback: feedbacks.filter((f) => f.status === "open").length },
    aiUsage: aiUsageStats,
    feedbacks,
    recentUsers: users,
  });
});

exports.updateFeedbackStatus = asyncHandler(async (req, res) => {
  const { status, adminNote } = req.body;
  if (!["open", "reviewed", "resolved"].includes(status)) {
    throw new AppError(400, "Invalid feedback status", "VALIDATION_ERROR");
  }
  const fb = await Feedback.findByIdAndUpdate(
    req.params.id,
    { $set: { status, ...(adminNote !== undefined ? { adminNote: sanitizePlainText(adminNote, 1000) } : {}) } },
    { new: true }
  );
  if (!fb) throw new AppError(404, "Feedback entry not found", "NOT_FOUND");
  return sendSuccess(res, fb);
});
