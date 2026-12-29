const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const ctrl = require("../controllers/sessionController");

router.get("/today", protect, ctrl.getTodaySummary);
router.get("/", protect, ctrl.getSessions);
router.post("/", protect, ctrl.createSession);
router.delete("/:id", protect, ctrl.deleteSession);

module.exports = router;
