const Topic = require("../models/Topic");
const Task = require("../models/Task");
const { QuizAttempt } = require("../models/Quiz");
const Flashcard = require("../models/Flashcard");
const FocusSession = require("../models/FocusSession");

/**
 * Computes meaningful Garden growth stage & assessment-based mastery estimate.
 * Stages: seed -> sprout -> plant -> growing -> tree
 * Does NOT punish users for taking breaks or missing days!
 */
function computeGardenStage({ status, studyMinutes, revisionCount, practiceCount, masteryEstimate }) {
  if (status === "mastered" || (masteryEstimate >= 80 && revisionCount >= 2 && practiceCount >= 1)) {
    return "tree";
  }
  if (practiceCount >= 1 && revisionCount >= 1) {
    return "growing";
  }
  if (revisionCount >= 1) {
    return "plant";
  }
  if (status === "learning" || status === "studied" || status === "needs_revision" || studyMinutes >= 10) {
    return "sprout";
  }
  return "seed";
}

async function recalculateTopicProgress(userId, topicId) {
  if (!topicId) return null;
  const topic = await Topic.findOne({ _id: topicId, userId });
  if (!topic) return null;

  const [sessions, doneTasks, quizAttempts, cards] = await Promise.all([
    FocusSession.find({ userId, topicId, isBreak: { $ne: true }, activityType: { $nin: ["Break", "Distracted"] } }).select("durationMinutes").lean(),
    Task.countDocuments({ userId, topicId, status: "done" }),
    QuizAttempt.find({ userId, topicId }).select("scorePercent completedAt").sort({ completedAt: -1 }).limit(10).lean(),
    Flashcard.find({ userId, topicId }).select("reviewHistory").lean(),
  ]);

  const studyMinutes = sessions.reduce((s, x) => s + (x.durationMinutes || 0), 0);
  const allReviews = cards.flatMap((c) => c.reviewHistory || []);
  const successfulReviews = allReviews.filter((r) => r.rating >= 3).length;

  // Assessment-based mastery estimate (strictly evidence-based!)
  let evidencePoints = 0;
  let weightedSum = 0;
  let totalWeight = 0;

  if (quizAttempts.length > 0) {
    const avgQuiz = quizAttempts.reduce((s, a) => s + a.scorePercent, 0) / quizAttempts.length;
    weightedSum += avgQuiz * 0.6;
    totalWeight += 0.6;
    evidencePoints += quizAttempts.length;
  }

  if (allReviews.length > 0) {
    const reviewAcc = (successfulReviews / allReviews.length) * 100;
    weightedSum += reviewAcc * 0.4;
    totalWeight += 0.4;
    evidencePoints += Math.min(allReviews.length, 6);
  }

  const masteryEstimate = totalWeight > 0 ? Math.round(weightedSum / totalWeight) : 0;
  const masteryConfidence =
    evidencePoints === 0 ? "insufficient" : evidencePoints < 3 ? "low" : evidencePoints < 7 ? "medium" : "high";

  topic.masteryEstimate = masteryEstimate;
  topic.masteryConfidence = masteryConfidence;
  topic.revisionCount = successfulReviews;
  topic.practiceCount = doneTasks + quizAttempts.length;
  topic.gardenStage = computeGardenStage({
    status: topic.status,
    studyMinutes,
    revisionCount: topic.revisionCount,
    practiceCount: topic.practiceCount,
    masteryEstimate,
  });

  await topic.save();
  return topic;
}

module.exports = { computeGardenStage, recalculateTopicProgress };
