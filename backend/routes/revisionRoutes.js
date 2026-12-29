const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const ctrl = require("../controllers/revisionController");

router.get("/overview", protect, ctrl.getRevisionOverview);
router.get("/decks", protect, ctrl.getDecks);
router.post("/decks", protect, ctrl.createDeck);
router.delete("/decks/:deckId", protect, ctrl.deleteDeck);

router.get("/cards", protect, ctrl.getCards);
router.post("/cards", protect, ctrl.createCard);
router.put("/cards/:cardId", protect, ctrl.updateCard);
router.delete("/cards/:cardId", protect, ctrl.deleteCard);
router.post("/cards/:cardId/review", protect, ctrl.reviewCard);

router.get("/quizzes", protect, ctrl.getQuizzes);
router.post("/quizzes", protect, ctrl.createQuiz);
router.post("/quizzes/:quizId/submit", protect, ctrl.submitQuizAttempt);

module.exports = router;
