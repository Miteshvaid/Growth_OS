const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const ctrl = require("../controllers/examController");

router.get("/", protect, ctrl.getExams);
router.get("/:id", protect, ctrl.getExamById);
router.post("/", protect, ctrl.createExam);
router.put("/:id", protect, ctrl.updateExam);
router.post("/:id/plan", protect, ctrl.generatePlan);
router.post("/plans/:planId/approve", protect, ctrl.approvePlan);
router.delete("/:id", protect, ctrl.deleteExam);

module.exports = router;
