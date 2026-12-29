const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const task = require("../controllers/taskController");

router.get("/calendar", protect, task.getCalendarEvents);
router.post("/reschedule-missed", protect, task.rescheduleMissed);
router.get("/", protect, task.getTasks);
router.get("/:id", protect, task.getTaskById);
router.post("/", protect, task.createTask);
router.put("/:id", protect, task.updateTask);
router.delete("/:id", protect, task.deleteTask);

module.exports = router;
