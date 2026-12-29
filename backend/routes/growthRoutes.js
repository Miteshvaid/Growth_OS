const express = require("express");
const router = express.Router();
const { protect, optionalAuth, requireAdmin } = require("../middleware/authMiddleware");
const { aiLimiter, publicFormLimiter } = require("../middleware/rateLimits");
const onboarding = require("../controllers/onboardingController");
const today = require("../controllers/todayController");
const journey = require("../controllers/journeyController");
const learning = require("../controllers/learningController");
const garden = require("../controllers/gardenController");
const platform = require("../controllers/platformController");

// Onboarding
router.get("/onboarding/templates", onboarding.getTemplates);
router.post("/onboarding/complete", protect, onboarding.completeOnboarding);

// Today Dashboard & Adaptive Planner
router.get("/today", protect, today.getToday);
router.post("/today/regenerate", protect, today.regeneratePlan);
router.post("/today/approve", protect, today.approvePlan);
router.patch("/today/items/:itemId", protect, today.updatePlanItem);
router.post("/today/comeback", protect, today.acceptComebackReschedule);
router.post("/today/reflection", protect, today.saveReflection);

// My Journey (Goals, Roadmaps, Skills, Milestones)
router.get("/journey", protect, journey.getJourneyOverview);
router.post("/journey/goals", protect, journey.createGoal);
router.put("/journey/goals/:id", protect, journey.updateGoal);
router.delete("/journey/goals/:id", protect, journey.deleteGoal);
router.post("/journey/roadmaps/generate", protect, aiLimiter, journey.generateRoadmap);
router.post("/journey/roadmaps/:id/approve", protect, journey.approveRoadmap);
router.post("/journey/skills", protect, journey.createSkill);
router.get("/journey/skills/:id", protect, journey.getSkillDetails);
router.put("/journey/skills/:id", protect, journey.updateSkill);
router.post("/journey/milestones", protect, journey.createMilestone);
router.post("/journey/milestones/:id/toggle", protect, journey.toggleMilestone);

// Learning Studio (Flashcards, FSRS, Quizzes)
router.get("/learning/decks", protect, learning.getDecks);
router.post("/learning/decks", protect, learning.createDeck);
router.delete("/learning/decks/:deckId", protect, learning.deleteDeck);
router.get("/learning/cards", protect, learning.getCards);
router.post("/learning/cards", protect, learning.createCard);
router.put("/learning/cards/:cardId", protect, learning.updateCard);
router.delete("/learning/cards/:cardId", protect, learning.deleteCard);
router.post("/learning/cards/:cardId/review", protect, learning.reviewCard);
router.get("/learning/quizzes", protect, learning.getQuizzes);
router.post("/learning/quizzes", protect, learning.createManualQuiz);
router.post("/learning/quizzes/:quizId/submit", protect, learning.submitQuizAttempt);

// My Garden & XP
router.get("/garden", protect, garden.getGarden);
router.put("/garden/settings", protect, garden.updateGardenSettings);
router.post("/garden/items", protect, garden.placeGardenItem);
router.patch("/garden/items/:itemId", protect, garden.moveGardenItem);
router.delete("/garden/items/:itemId", protect, garden.removeGardenItem);

// Platform (Notifications, Search, Public Portfolio, Feedback, Admin)
router.get("/notifications", protect, platform.getNotifications);
router.post("/notifications/read-all", protect, platform.markAllNotificationsRead);
router.post("/notifications/:id/read", protect, platform.markNotificationRead);
router.get("/search", protect, platform.globalSearch);
router.get("/portfolio/:slug", platform.getPublicPortfolio);
router.post("/feedback", optionalAuth, publicFormLimiter, platform.submitFeedback);
router.get("/admin/overview", protect, requireAdmin, platform.getAdminOverview);
router.patch("/admin/feedback/:id", protect, requireAdmin, platform.updateFeedbackStatus);

module.exports = router;
