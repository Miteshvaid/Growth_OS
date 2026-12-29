const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true },

    // Legacy GrowthOS fields (preserved for backward compatibility)
    currentStreak: { type: Number, default: 0 },
    lastLoginDate: { type: Date, default: null },
    lastActiveDate: { type: String, default: "" }, // YYYY-MM-DD in user timezone
    customActivities: [
      {
        name: { type: String, required: true, trim: true, maxlength: 60 },
        emoji: { type: String, default: "zap", maxlength: 16 },
      },
    ],
    notificationEmail: { type: String, default: "", trim: true },
    emailVerified: { type: Boolean, default: false },
    profileImage: { type: String, default: "" },

    // GrowthOS v2 fields (all optional with safe defaults; includes legacy "user" role for existing docs)
    role: { type: String, enum: ["user", "student", "admin"], default: "student" },
    tokenVersion: { type: Number, default: 0 },
    onboardingCompleted: { type: Boolean, default: false },
    educationType: {
      type: String,
      enum: ["school", "college", "competitive_exam", "coding", "self_learning", "other"],
      default: "college",
    },
    learningGoals: [{ type: String, trim: true, maxlength: 120 }],
    headline: { type: String, default: "", maxlength: 140 },
    bio: { type: String, default: "", maxlength: 500 },
    timezone: { type: String, default: "Asia/Kolkata" },

    // Study & Timer Preferences
    dailyStudyGoalMinutes: { type: Number, default: 120, min: 15, max: 720 },
    pomodoroFocusMinutes: { type: Number, default: 25, min: 5, max: 120 },
    pomodoroShortBreakMinutes: { type: Number, default: 5, min: 1, max: 30 },
    pomodoroLongBreakMinutes: { type: Number, default: 15, min: 5, max: 60 },
    pomodoroCycles: { type: Number, default: 4, min: 1, max: 12 },
    themePreference: { type: String, enum: ["dark", "light", "system"], default: "dark" },
    ambientSoundDefault: {
      type: String,
      enum: ["none", "rain", "cafe", "forest", "whitenoise"],
      default: "none",
    },

    // Privacy & Notifications
    aiConsent: { type: Boolean, default: false },
    notifications: {
      deadlines: { type: Boolean, default: true },
      exams: { type: Boolean, default: true },
      revisions: { type: Boolean, default: true },
      dailyGoal: { type: Boolean, default: true },
      emailReports: { type: Boolean, default: false },
    },
    unsubscribeToken: {
      type: String,
      default: () => crypto.randomBytes(20).toString("hex"),
    },

    // Growth metrics (optional; separate from mastery)
    xp: { type: Number, default: 0 },
    level: { type: Number, default: 1 },
  },
  { timestamps: true }
);

userSchema.pre("save", async function () {
  if (!this.isModified("password")) return;
  this.password = await bcrypt.hash(this.password, 10);
});

userSchema.methods.matchPassword = async function (enteredPassword) {
  return bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model("User", userSchema);
