const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const Session = require("../models/Session");
const VerificationToken = require("../models/VerificationToken");
const Note = require("../models/Note");
const Task = require("../models/Task");
const Subject = require("../models/Subject");
const Topic = require("../models/Topic");
const Resource = require("../models/Resource");
const FocusSession = require("../models/FocusSession");
const FocusCheckin = require("../models/FocusCheckin");
const FlashcardDeck = require("../models/FlashcardDeck");
const Flashcard = require("../models/Flashcard");
const { Quiz, QuizAttempt } = require("../models/Quiz");
const Exam = require("../models/Exam");
const ExamPlan = require("../models/ExamPlan");
const Goal = require("../models/Goal");
const Roadmap = require("../models/Roadmap");
const Milestone = require("../models/Milestone");
const ActivityEvent = require("../models/ActivityEvent");
const Notification = require("../models/Notification");
const Feedback = require("../models/Feedback");
const { env, isProd } = require("../config/env");
const { hashToken, extractToken } = require("../middleware/authMiddleware");
const { sendVerificationEmail, sendPasswordResetEmail, sendProductivityReport } = require("../emailService");
const { buildPeriodReportSummary } = require("../cronScheduler");
const { sanitizePlainText, isSafeHttpUrl } = require("../utils/sanitize");
const { resolveTimeZone } = require("../utils/dates");
const { asyncHandler, AppError } = require("../utils/apiResponse");

const SESSION_DAYS = 30;

function validatePassword(password) {
  if (typeof password !== "string" || password.length < 8) return "Password must be at least 8 characters";
  if (!/[A-Z]/.test(password)) return "Password needs at least one uppercase letter (A-Z)";
  if (!/[a-z]/.test(password)) return "Password needs at least one lowercase letter (a-z)";
  if (!/[0-9]/.test(password)) return "Password needs at least one number (0-9)";
  if (!/[!@#$%^&*(),.?":{}|<>]/.test(password)) return "Password needs at least one special character";
  return null;
}

function serializeUser(u) {
  return {
    _id: u._id,
    name: u.name,
    email: u.email,
    role: u.role || "student",
    emailVerified: Boolean(u.emailVerified),
    notificationEmail: u.notificationEmail || "",
    profileImage: u.profileImage || "",
    onboardingCompleted: Boolean(u.onboardingCompleted),
    educationType: u.educationType || "college",
    learningGoals: u.learningGoals || [],
    headline: u.headline || "",
    bio: u.bio || "",
    timezone: u.timezone || "Asia/Kolkata",
    dailyStudyGoalMinutes: u.dailyStudyGoalMinutes || 120,
    pomodoroFocusMinutes: u.pomodoroFocusMinutes || 25,
    pomodoroShortBreakMinutes: u.pomodoroShortBreakMinutes || 5,
    pomodoroLongBreakMinutes: u.pomodoroLongBreakMinutes || 15,
    pomodoroCycles: u.pomodoroCycles || 4,
    themePreference: u.themePreference || "dark",
    ambientSoundDefault: u.ambientSoundDefault || "none",
    aiConsent: Boolean(u.aiConsent),
    notifications: u.notifications || { deadlines: true, exams: true, revisions: true, dailyGoal: true, emailReports: false },
    currentStreak: u.currentStreak || 0,
    customActivities: u.customActivities || [],
    xp: u.xp || 0,
    level: u.level || 1,
    createdAt: u.createdAt,
  };
}

function getCookieOptions() {
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
    maxAge: SESSION_DAYS * 86400000,
    path: "/",
  };
}

async function issueSession(res, req, user) {
  const jti = crypto.randomUUID();
  const token = jwt.sign({ id: user._id, tv: user.tokenVersion || 0, jti }, env.JWT_SECRET, {
    expiresIn: `${SESSION_DAYS}d`,
  });
  const tokenHash = hashToken(token);
  await Session.create({
    userId: user._id,
    tokenHash,
    userAgent: String(req.headers["user-agent"] || "").slice(0, 300),
    ipAddress: String(req.ip || "").slice(0, 64),
    expiresAt: new Date(Date.now() + SESSION_DAYS * 86400000),
  });

  res.cookie(env.COOKIE_NAME, token, getCookieOptions());
  return token;
}

exports.register = asyncHandler(async (req, res) => {
  const name = sanitizePlainText(req.body?.name, 120);
  const email = sanitizePlainText(req.body?.email, 160).toLowerCase();
  const password = req.body?.password;

  if (!name || !email || !password) {
    throw new AppError(400, "Name, email, and password are required", "VALIDATION_ERROR");
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new AppError(400, "Please provide a valid email address", "VALIDATION_ERROR");
  }
  const passwordError = validatePassword(password);
  if (passwordError) throw new AppError(400, passwordError, "WEAK_PASSWORD");

  const exists = await User.findOne({ email });
  if (exists) throw new AppError(409, "An account with this email already exists", "DUPLICATE_EMAIL");

  const timezone = resolveTimeZone(req.body?.timezone || "Asia/Kolkata");
  const user = await User.create({ name, email, password, timezone });
  const token = await issueSession(res, req, user);

  // Send verification email in background (non-blocking)
  const rawToken = crypto.randomBytes(32).toString("hex");
  await VerificationToken.create({
    userId: user._id,
    type: "email_verify",
    tokenHash: hashToken(rawToken),
    targetEmail: user.email,
    expiresAt: new Date(Date.now() + 24 * 3600000),
  }).catch(() => {});
  const verifyUrl = `${env.CLIENT_URL}/verify-email?token=${rawToken}`;
  sendVerificationEmail({ to: user.email, userName: user.name, verifyUrl }).catch(() => {});

  const safeUser = serializeUser(user);
  return res.status(201).json({ success: true, ...safeUser, user: safeUser, token });
});

exports.login = asyncHandler(async (req, res) => {
  const email = sanitizePlainText(req.body?.email, 160).toLowerCase();
  const password = req.body?.password;
  if (!email || !password) {
    throw new AppError(400, "Please provide email and password", "VALIDATION_ERROR");
  }

  const user = await User.findOne({ email });
  if (!user || !(await user.matchPassword(password))) {
    throw new AppError(401, "Invalid email or password", "INVALID_CREDENTIALS");
  }

  // Update lastLoginDate without failing legacy docs on unrelated schema fields
  await User.updateOne({ _id: user._id }, { $set: { lastLoginDate: new Date() } });
  user.lastLoginDate = new Date();

  const token = await issueSession(res, req, user);
  const safeUser = serializeUser(user);
  return res.json({ success: true, ...safeUser, user: safeUser, token });
});

exports.logout = asyncHandler(async (req, res) => {
  const token = req.sessionTokenHash ? null : extractToken(req);
  const hash = req.sessionTokenHash || (token ? hashToken(token) : null);
  if (hash) {
    await Session.updateOne({ tokenHash: hash }, { $set: { revokedAt: new Date() } });
  }
  res.clearCookie(env.COOKIE_NAME, { path: "/" });
  res.clearCookie(env.LEGACY_COOKIE_NAME, { path: "/" });
  return res.json({ success: true, message: "Logged out successfully" });
});

exports.me = asyncHandler(async (req, res) => {
  return res.json({ success: true, data: { user: serializeUser(req.user) } });
});

exports.getProfile = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const [notesCount, sessionsCount, legacyCount, totalTasks, completedTasks, subjectsCount] = await Promise.all([
    Note.countDocuments({ userId, isDeleted: { $ne: true } }),
    FocusSession.countDocuments({ userId, isBreak: { $ne: true } }),
    FocusCheckin.countDocuments({ userId, activityType: { $nin: ["Break", "Distracted"] } }),
    Task.countDocuments({ userId, isArchived: { $ne: true } }),
    Task.countDocuments({ userId, status: "done", isArchived: { $ne: true } }),
    Subject.countDocuments({ userId, isArchived: { $ne: true } }),
  ]);

  return res.json({
    success: true,
    ...serializeUser(req.user),
    stats: {
      notes: notesCount,
      streak: req.user.currentStreak || 0,
      logs: Math.max(sessionsCount, legacyCount),
      totalTasks,
      completedTasks,
      subjects: subjectsCount,
    },
  });
});

exports.updateProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) throw new AppError(404, "User not found", "NOT_FOUND");

  const {
    name, email, profileImage, educationType, learningGoals, headline, bio,
    timezone, dailyStudyGoalMinutes, pomodoroFocusMinutes, pomodoroShortBreakMinutes,
    pomodoroLongBreakMinutes, pomodoroCycles, themePreference, ambientSoundDefault,
    aiConsent, notifications, onboardingCompleted,
  } = req.body || {};

  if (name !== undefined) {
    const clean = sanitizePlainText(name, 120);
    if (!clean) throw new AppError(400, "Display name cannot be empty", "VALIDATION_ERROR");
    user.name = clean;
  }
  if (email !== undefined && email.toLowerCase().trim() !== user.email) {
    const cleanEmail = sanitizePlainText(email, 160).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new AppError(400, "Invalid email address", "VALIDATION_ERROR");
    }
    const exists = await User.findOne({ email: cleanEmail, _id: { $ne: user._id } });
    if (exists) throw new AppError(409, "Email is already taken", "DUPLICATE_EMAIL");
    user.email = cleanEmail;
    user.emailVerified = false;
  }
  if (profileImage !== undefined) {
    if (profileImage === "" || isSafeHttpUrl(profileImage) || /^data:image\/(png|jpeg|jpg|webp);base64,/i.test(profileImage)) {
      if (String(profileImage).length > 400_000) {
        throw new AppError(400, "Profile image is too large (max ~300KB compressed).", "FILE_TOO_LARGE");
      }
      user.profileImage = profileImage;
    } else {
      throw new AppError(400, "Invalid profile image format", "VALIDATION_ERROR");
    }
  }
  if (["school", "college", "competitive_exam", "coding", "self_learning", "other"].includes(educationType)) {
    user.educationType = educationType;
  }
  if (Array.isArray(learningGoals)) {
    user.learningGoals = learningGoals.map((g) => sanitizePlainText(g, 120)).filter(Boolean).slice(0, 10);
  }
  if (headline !== undefined) user.headline = sanitizePlainText(headline, 140);
  if (bio !== undefined) user.bio = sanitizePlainText(bio, 500);
  if (timezone !== undefined) user.timezone = resolveTimeZone(timezone);
  if (dailyStudyGoalMinutes !== undefined) user.dailyStudyGoalMinutes = Math.max(15, Math.min(720, Number(dailyStudyGoalMinutes) || 120));
  if (pomodoroFocusMinutes !== undefined) user.pomodoroFocusMinutes = Math.max(5, Math.min(120, Number(pomodoroFocusMinutes) || 25));
  if (pomodoroShortBreakMinutes !== undefined) user.pomodoroShortBreakMinutes = Math.max(1, Math.min(30, Number(pomodoroShortBreakMinutes) || 5));
  if (pomodoroLongBreakMinutes !== undefined) user.pomodoroLongBreakMinutes = Math.max(5, Math.min(60, Number(pomodoroLongBreakMinutes) || 15));
  if (pomodoroCycles !== undefined) user.pomodoroCycles = Math.max(1, Math.min(12, Number(pomodoroCycles) || 4));
  if (["dark", "light", "system"].includes(themePreference)) user.themePreference = themePreference;
  if (["none", "rain", "cafe", "forest", "whitenoise"].includes(ambientSoundDefault)) user.ambientSoundDefault = ambientSoundDefault;
  if (typeof aiConsent === "boolean") user.aiConsent = aiConsent;
  if (typeof onboardingCompleted === "boolean") user.onboardingCompleted = onboardingCompleted;
  if (notifications && typeof notifications === "object") {
    user.notifications = {
      deadlines: Boolean(notifications.deadlines ?? user.notifications?.deadlines ?? true),
      exams: Boolean(notifications.exams ?? user.notifications?.exams ?? true),
      revisions: Boolean(notifications.revisions ?? user.notifications?.revisions ?? true),
      dailyGoal: Boolean(notifications.dailyGoal ?? user.notifications?.dailyGoal ?? true),
      emailReports: Boolean(notifications.emailReports ?? user.notifications?.emailReports ?? false),
    };
  }

  await user.save();
  const safeUser = serializeUser(user);
  return res.json({ success: true, ...safeUser, user: safeUser, message: "Profile updated successfully" });
});

exports.completeOnboarding = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) throw new AppError(404, "User not found", "NOT_FOUND");

  const {
    name, educationType, learningGoals, subjects = [], dailyStudyGoalMinutes,
    pomodoroFocusMinutes, themePreference, timezone, upcomingExam,
  } = req.body || {};

  if (name) user.name = sanitizePlainText(name, 120) || user.name;
  if (["school", "college", "competitive_exam", "coding", "self_learning", "other"].includes(educationType)) {
    user.educationType = educationType;
  }
  if (Array.isArray(learningGoals)) {
    user.learningGoals = learningGoals.map((g) => sanitizePlainText(g, 120)).filter(Boolean).slice(0, 8);
  }
  if (dailyStudyGoalMinutes) user.dailyStudyGoalMinutes = Math.max(15, Math.min(720, Number(dailyStudyGoalMinutes) || 120));
  if (pomodoroFocusMinutes) user.pomodoroFocusMinutes = Math.max(5, Math.min(120, Number(pomodoroFocusMinutes) || 25));
  if (["dark", "light", "system"].includes(themePreference)) user.themePreference = themePreference;
  if (timezone) user.timezone = resolveTimeZone(timezone);
  user.onboardingCompleted = true;
  await user.save();

  // Create initial subjects idempotently
  const palette = ["#818CF8", "#34D399", "#38BDF8", "#FBBF24", "#F472B6", "#A78BFA"];
  const createdSubjects = [];
  for (let i = 0; i < Math.min(subjects.length, 10); i++) {
    const sName = sanitizePlainText(typeof subjects[i] === "string" ? subjects[i] : subjects[i]?.name, 100);
    if (!sName) continue;
    let existing = await Subject.findOne({ userId: user._id, name: sName });
    if (!existing) {
      existing = await Subject.create({
        userId: user._id,
        name: sName,
        color: subjects[i]?.color || palette[i % palette.length],
        order: i,
      });
    }
    createdSubjects.push(existing);
  }

  // Optional upcoming exam
  if (upcomingExam?.name && upcomingExam?.examDate) {
    const dt = new Date(upcomingExam.examDate);
    if (!Number.isNaN(dt.getTime())) {
      await Exam.create({
        userId: user._id,
        subjectId: createdSubjects[0]?._id || null,
        name: sanitizePlainText(upcomingExam.name, 160),
        examDate: dt,
        dailyAvailableMinutes: user.dailyStudyGoalMinutes,
      }).catch(() => {});
    }
  }

  const safeUser = serializeUser(user);
  return res.json({ success: true, data: { user: safeUser, subjects: createdSubjects } });
});

exports.changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!currentPassword || !newPassword) {
    throw new AppError(400, "Please provide current and new password", "VALIDATION_ERROR");
  }
  const user = await User.findById(req.user._id);
  if (!user || !(await user.matchPassword(currentPassword))) {
    throw new AppError(400, "Current password is incorrect", "INVALID_PASSWORD");
  }
  const err = validatePassword(newPassword);
  if (err) throw new AppError(400, err, "WEAK_PASSWORD");

  user.password = newPassword;
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  await user.save();

  // Revoke other sessions and issue fresh one
  await Session.updateMany({ userId: user._id }, { $set: { revokedAt: new Date() } }).catch(() => {});
  const token = await issueSession(res, req, user);

  return res.json({ success: true, message: "Password updated successfully", token });
});

exports.requestEmailVerification = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  const rawToken = crypto.randomBytes(32).toString("hex");
  await VerificationToken.create({
    userId: user._id,
    type: "email_verify",
    tokenHash: hashToken(rawToken),
    targetEmail: user.email,
    expiresAt: new Date(Date.now() + 24 * 3600000),
  });
  const verifyUrl = `${env.CLIENT_URL}/verify-email?token=${rawToken}`;
  await sendVerificationEmail({ to: user.email, userName: user.name, verifyUrl });
  return res.json({ success: true, message: "Verification email dispatched." });
});

exports.verifyEmail = asyncHandler(async (req, res) => {
  const token = String(req.body?.token || req.query?.token || "").trim();
  if (!token) throw new AppError(400, "Verification token is required", "VALIDATION_ERROR");

  const record = await VerificationToken.findOne({
    tokenHash: hashToken(token),
    type: "email_verify",
    usedAt: null,
    expiresAt: { $gt: new Date() },
  });
  if (!record) throw new AppError(400, "Verification link is invalid or expired", "INVALID_TOKEN");

  record.usedAt = new Date();
  await record.save();

  await User.updateOne({ _id: record.userId }, { $set: { emailVerified: true } });
  return res.json({ success: true, message: "Email verified successfully!" });
});

exports.forgotPassword = asyncHandler(async (req, res) => {
  const email = sanitizePlainText(req.body?.email, 160).toLowerCase();
  if (!email) throw new AppError(400, "Please provide your email address", "VALIDATION_ERROR");

  const user = await User.findOne({ email });
  if (user) {
    const rawToken = crypto.randomBytes(32).toString("hex");
    await VerificationToken.create({
      userId: user._id,
      type: "password_reset",
      tokenHash: hashToken(rawToken),
      targetEmail: user.email,
      expiresAt: new Date(Date.now() + 3600000),
    });
    const resetUrl = `${env.CLIENT_URL}/reset-password?token=${rawToken}`;
    sendPasswordResetEmail({ to: user.email, userName: user.name, resetUrl }).catch(() => {});
  }

  // Always return generic message to avoid user enumeration
  return res.json({
    success: true,
    message: "If an account exists for that email, a password reset link has been sent.",
  });
});

exports.resetPassword = asyncHandler(async (req, res) => {
  const token = String(req.body?.token || "").trim();
  const password = req.body?.password;
  if (!token || !password) throw new AppError(400, "Token and new password are required", "VALIDATION_ERROR");

  const pwdErr = validatePassword(password);
  if (pwdErr) throw new AppError(400, pwdErr, "WEAK_PASSWORD");

  const record = await VerificationToken.findOne({
    tokenHash: hashToken(token),
    type: "password_reset",
    usedAt: null,
    expiresAt: { $gt: new Date() },
  });
  if (!record) throw new AppError(400, "Reset link is invalid or expired", "INVALID_TOKEN");

  const user = await User.findById(record.userId);
  if (!user) throw new AppError(404, "User not found", "NOT_FOUND");

  user.password = password;
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  await user.save();

  record.usedAt = new Date();
  await record.save();
  await Session.updateMany({ userId: user._id }, { $set: { revokedAt: new Date() } });

  return res.json({ success: true, message: "Password reset successfully. You can now log in." });
});

exports.getSessions = asyncHandler(async (req, res) => {
  const sessions = await Session.find({
    userId: req.user._id,
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  })
    .sort({ lastSeenAt: -1 })
    .select("userAgent ipAddress createdAt lastSeenAt expiresAt tokenHash")
    .lean();

  return res.json({
    success: true,
    data: sessions.map((s) => ({
      _id: s._id,
      userAgent: s.userAgent,
      ipAddress: s.ipAddress,
      createdAt: s.createdAt,
      lastSeenAt: s.lastSeenAt,
      isCurrent: s.tokenHash === req.sessionTokenHash,
    })),
  });
});

exports.revokeSession = asyncHandler(async (req, res) => {
  await Session.updateOne(
    { _id: req.params.sessionId, userId: req.user._id },
    { $set: { revokedAt: new Date() } }
  );
  return res.json({ success: true, message: "Session revoked" });
});

exports.exportUserData = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const [
    user, subjects, topics, notes, resources, tasks, sessions, legacyCheckins,
    decks, flashcards, quizzes, attempts, exams, examPlans, goals, roadmaps,
    milestones, activity,
  ] = await Promise.all([
    User.findById(userId).select("-password -tokenVersion").lean(),
    Subject.find({ userId }).lean(),
    Topic.find({ userId }).lean(),
    Note.find({ userId }).lean(),
    Resource.find({ userId }).lean(),
    Task.find({ userId }).lean(),
    FocusSession.find({ userId }).lean(),
    FocusCheckin.find({ userId }).lean(),
    FlashcardDeck.find({ userId }).lean(),
    Flashcard.find({ userId }).lean(),
    Quiz.find({ userId }).lean(),
    QuizAttempt.find({ userId }).lean(),
    Exam.find({ userId }).lean(),
    ExamPlan.find({ userId }).lean(),
    Goal.find({ userId }).lean(),
    Roadmap.find({ userId }).lean(),
    Milestone.find({ userId }).lean(),
    ActivityEvent.find({ userId }).sort({ occurredAt: -1 }).limit(1000).lean(),
  ]);

  res.setHeader("Content-Type", "application/json");
  res.setHeader("Content-Disposition", `attachment; filename="growthos-export-${new Date().toISOString().slice(0, 10)}.json"`);
  return res.send(JSON.stringify({
    exportedAt: new Date().toISOString(),
    app: "GrowthOS",
    user,
    subjects,
    topics,
    notes,
    resources,
    tasks,
    focusSessions: sessions,
    legacyFocusCheckins: legacyCheckins,
    flashcardDecks: decks,
    flashcards,
    quizzes,
    quizAttempts: attempts,
    exams,
    examPlans,
    goals,
    roadmaps,
    milestones,
    activityHistory: activity,
  }, null, 2));
});

exports.deleteAccount = asyncHandler(async (req, res) => {
  const { password, confirmText } = req.body || {};
  if (confirmText !== "DELETE") {
    throw new AppError(400, 'Please type "DELETE" to confirm permanent account deletion.', "CONFIRMATION_REQUIRED");
  }
  const user = await User.findById(req.user._id);
  if (!user) throw new AppError(404, "User not found", "NOT_FOUND");
  if (!(await user.matchPassword(password || ""))) {
    throw new AppError(400, "Password is incorrect", "INVALID_PASSWORD");
  }

  const userId = user._id;
  await Promise.all([
    Subject.deleteMany({ userId }),
    Topic.deleteMany({ userId }),
    Note.deleteMany({ userId }),
    Resource.deleteMany({ userId }),
    Task.deleteMany({ userId }),
    FocusSession.deleteMany({ userId }),
    FocusCheckin.deleteMany({ userId }),
    FlashcardDeck.deleteMany({ userId }),
    Flashcard.deleteMany({ userId }),
    Quiz.deleteMany({ userId }),
    QuizAttempt.deleteMany({ userId }),
    Exam.deleteMany({ userId }),
    ExamPlan.deleteMany({ userId }),
    Goal.deleteMany({ userId }),
    Roadmap.deleteMany({ userId }),
    Milestone.deleteMany({ userId }),
    ActivityEvent.deleteMany({ userId }),
    Notification.deleteMany({ userId }),
    Feedback.deleteMany({ userId }),
    Session.deleteMany({ userId }),
    VerificationToken.deleteMany({ userId }),
  ]);
  await User.deleteOne({ _id: userId });

  res.clearCookie(env.COOKIE_NAME, { path: "/" });
  return res.json({ success: true, message: "Your account and all associated data have been permanently deleted." });
});

exports.unsubscribe = asyncHandler(async (req, res) => {
  const token = String(req.body?.token || req.query?.token || "").trim();
  if (!token) throw new AppError(400, "Unsubscribe token required", "VALIDATION_ERROR");
  const updated = await User.updateOne(
    { unsubscribeToken: token },
    { $set: { "notifications.emailReports": false } }
  );
  if (!updated.matchedCount) throw new AppError(404, "Invalid unsubscribe token", "INVALID_TOKEN");
  return res.json({ success: true, message: "You have been unsubscribed from automated study reports." });
});

// Legacy-compatible endpoints
exports.getCustomActivities = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select("customActivities");
  return res.json(user?.customActivities || []);
});

exports.addCustomActivity = asyncHandler(async (req, res) => {
  const name = sanitizePlainText(req.body?.name, 60);
  const emoji = sanitizePlainText(req.body?.emoji || "zap", 16);
  if (!name) throw new AppError(400, "Activity name is required", "VALIDATION_ERROR");
  const user = await User.findById(req.user._id);
  user.customActivities.push({ name, emoji });
  await user.save();
  return res.status(201).json(user.customActivities);
});

exports.updateNotificationEmail = asyncHandler(async (req, res) => {
  const notificationEmail = sanitizePlainText(req.body?.notificationEmail, 160).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(notificationEmail)) {
    throw new AppError(400, "Please provide a valid email address", "VALIDATION_ERROR");
  }
  const user = await User.findById(req.user._id);
  user.notificationEmail = notificationEmail;
  await user.save();
  return res.json({
    success: true,
    message: "Notification email saved.",
    notificationEmail: user.notificationEmail,
    emailVerified: user.emailVerified,
  });
});

exports.sendTestReport = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  const targetEmail = user.notificationEmail || user.email;
  const summary = await buildPeriodReportSummary(user, 7);
  await sendProductivityReport({
    to: targetEmail,
    userName: user.name,
    summary,
    period: "Last 7 Days",
  });
  return res.json({ success: true, message: `Real 7-day study report dispatched to ${targetEmail}.` });
});
