const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const note = require("../controllers/noteController");

router.get("/", protect, note.getNotes);
router.get("/:id", protect, note.getNoteById);
router.post("/", protect, note.createNote);
router.put("/:id", protect, note.updateNote);
router.post("/:id/duplicate", protect, note.duplicateNote);
router.post("/:id/restore", protect, note.restoreNote);
router.delete("/:id", protect, note.deleteNote);

module.exports = router;
