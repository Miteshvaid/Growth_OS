const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const ctrl = require("../controllers/subjectController");

router.get("/subjects", protect, ctrl.getSubjects);
router.post("/subjects", protect, ctrl.createSubject);
router.get("/subjects/:id", protect, ctrl.getSubjectWorkspace);
router.put("/subjects/:id", protect, ctrl.updateSubject);
router.delete("/subjects/:id", protect, ctrl.deleteSubject);

router.get("/topics", protect, ctrl.getTopics);
router.post("/topics", protect, ctrl.createTopic);
router.get("/topics/:id", protect, ctrl.getTopicWorkspace);
router.put("/topics/:id", protect, ctrl.updateTopic);
router.delete("/topics/:id", protect, ctrl.deleteTopic);

router.get("/resources", protect, ctrl.getResources);
router.post("/resources", protect, ctrl.createResource);
router.patch("/resources/:id/toggle", protect, ctrl.toggleResource);
router.delete("/resources/:id", protect, ctrl.deleteResource);

router.get("/garden", protect, ctrl.getGardenOverview);

module.exports = router;
