const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const { aiLimiter } = require("../middleware/rateLimits");
const ai = require("../controllers/aiController");

router.get("/status", protect, ai.getAIStatus);
router.post("/summarize/:noteId", protect, aiLimiter, ai.summarizeNote);
router.post("/explain/:noteId", protect, aiLimiter, ai.explainNote);
router.post("/improve/:noteId", protect, aiLimiter, ai.improveNote);
router.post("/concepts/:noteId", protect, aiLimiter, ai.extractConcepts);
router.post("/generate-flashcards/:noteId", protect, aiLimiter, ai.generateFlashcardsFromNote);
router.post("/generate-quiz/:noteId", protect, aiLimiter, ai.generateQuizFromNote);
router.post("/suggest-roadmap", protect, aiLimiter, ai.suggestRoadmap);

module.exports = router;
