const express = require("express");
const router = express.Router();
const { protect, optionalAuth } = require("../middleware/authMiddleware");
const { publicFormLimiter } = require("../middleware/rateLimits");
const ctrl = require("../controllers/dashboardController");

router.get("/dashboard", protect, ctrl.getDashboard);
router.get("/search", protect, ctrl.globalSearch);
router.get("/notifications", protect, ctrl.getNotifications);
router.post("/notifications/read-all", protect, ctrl.markAllNotificationsRead);
router.post("/notifications/:id/read", protect, ctrl.markNotificationRead);
router.post("/feedback", optionalAuth, publicFormLimiter, ctrl.submitFeedback);

router.get("/journey", protect, ctrl.getLearningJourney);
router.post("/journey", protect, ctrl.createLearningGoal);
router.delete("/journey/:id", protect, ctrl.deleteLearningGoal);

module.exports = router;
