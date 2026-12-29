const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const { authLimiter } = require("../middleware/rateLimits");
const auth = require("../controllers/authController");

router.post("/register", authLimiter, auth.register);
router.post("/login", authLimiter, auth.login);
router.post("/logout", auth.logout);
router.get("/me", protect, auth.me);

router.post("/forgot-password", authLimiter, auth.forgotPassword);
router.post("/reset-password", authLimiter, auth.resetPassword);
router.post("/verify-email", authLimiter, auth.verifyEmail);
router.post("/request-verification", protect, authLimiter, auth.requestEmailVerification);
router.post("/unsubscribe", auth.unsubscribe);

router.get("/profile", protect, auth.getProfile);
router.put("/profile", protect, auth.updateProfile);
router.post("/onboarding", protect, auth.completeOnboarding);
router.put("/change-password", protect, authLimiter, auth.changePassword);

router.get("/sessions", protect, auth.getSessions);
router.delete("/sessions/:sessionId", protect, auth.revokeSession);
router.get("/export", protect, auth.exportUserData);
router.delete("/account", protect, authLimiter, auth.deleteAccount);

// Legacy compatible routes
router.get("/custom-activities", protect, auth.getCustomActivities);
router.post("/custom-activities", protect, auth.addCustomActivity);
router.put("/notification-email", protect, auth.updateNotificationEmail);
router.post("/send-test-report", protect, auth.sendTestReport);

module.exports = router;
