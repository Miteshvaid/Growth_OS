const Skill = require("../models/Skill");
const { QuizAttempt } = require("../models/Quiz");
const Flashcard = require("../models/Flashcard");
const Milestone = require("../models/Milestone");

const DIFFICULTY_WEIGHT = { easy: 0.85, medium: 1.0, hard: 1.2 };

function recencyMultiplier(date, now = new Date()) {
  if (!date) return 0.6;
  const days = Math.max(0, (now.getTime() - new Date(date).getTime()) / 86400000);
  if (days <= 7) return 1.0;
  if (days <= 21) return 0.9;
  if (days <= 45) return 0.78;
  return 0.65;
}

/**
 * Pure mastery calculation (unit-testable, no DB).
 * Does NOT equate focus time or XP with skill mastery.
 */
function calculateMasteryEstimate({ quizAttempts = [], flashcardReviews = [], completedMilestones = 0, totalMilestones = 0, now = new Date() }) {
  let weightedScoreSum = 0;
  let totalWeight = 0;
  let evidenceCount = 0;
  let latestEvidenceAt = null;
  const weakTopicCounts = new Map();

  for (const attempt of quizAttempts) {
    const w = 3.0 * (DIFFICULTY_WEIGHT[attempt.difficulty] || 1.0) * recencyMultiplier(attempt.completedAt, now);
    weightedScoreSum += (Number(attempt.scorePercent) || 0) * w;
    totalWeight += w;
    evidenceCount += 1;
    if (!latestEvidenceAt || new Date(attempt.completedAt) > latestEvidenceAt) {
      latestEvidenceAt = new Date(attempt.completedAt);
    }
    for (const topic of attempt.weakTopics || []) {
      weakTopicCounts.set(topic, (weakTopicCounts.get(topic) || 0) + 1);
    }
  }

  for (const review of flashcardReviews) {
    const ratingScore = review.rating === 4 ? 100 : review.rating === 3 ? 82 : review.rating === 2 ? 52 : 20;
    const w = 0.6 * recencyMultiplier(review.reviewedAt, now);
    weightedScoreSum += ratingScore * w;
    totalWeight += w;
    evidenceCount += 1;
    if (!latestEvidenceAt || new Date(review.reviewedAt) > latestEvidenceAt) {
      latestEvidenceAt = new Date(review.reviewedAt);
    }
  }

  if (totalMilestones > 0 && completedMilestones > 0) {
    const milestoneScore = Math.round((completedMilestones / totalMilestones) * 100);
    const w = 2.0 * completedMilestones;
    weightedScoreSum += milestoneScore * w;
    totalWeight += w;
    evidenceCount += completedMilestones;
  }

  if (evidenceCount === 0 || totalWeight === 0) {
    return {
      masteryEstimate: 0,
      evidenceCount: 0,
      confidence: "insufficient",
      weakTopics: [],
      suggestedStatus: null,
      lastEvidenceAt: null,
    };
  }

  const rawEstimate = Math.round(weightedScoreSum / totalWeight);
  const masteryEstimate = Math.max(0, Math.min(100, rawEstimate));

  let confidence = "low";
  if (evidenceCount >= 8 && quizAttempts.length >= 2) confidence = "high";
  else if (evidenceCount >= 4) confidence = "medium";

  const weakTopics = [...weakTopicCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([topic]) => topic);

  const daysSinceEvidence = latestEvidenceAt
    ? (now.getTime() - latestEvidenceAt.getTime()) / 86400000
    : 999;

  let suggestedStatus = "in_progress";
  if (masteryEstimate >= 85 && confidence === "high" && daysSinceEvidence <= 30) {
    suggestedStatus = "mastered";
  } else if (masteryEstimate >= 70 && evidenceCount >= 3) {
    suggestedStatus = "proficient";
  } else if (masteryEstimate < 55 && evidenceCount >= 2) {
    suggestedStatus = "needs_revision";
  } else if (daysSinceEvidence > 35 && masteryEstimate >= 60) {
    suggestedStatus = "needs_revision";
  }

  return {
    masteryEstimate,
    evidenceCount,
    confidence,
    weakTopics,
    suggestedStatus,
    lastEvidenceAt: latestEvidenceAt,
  };
}

async function recalculateSkillMastery(userId, skillId) {
  if (!userId || !skillId) return null;
  const skill = await Skill.findOne({ _id: skillId, userId });
  if (!skill) return null;

  const [quizAttempts, flashcards, milestones] = await Promise.all([
    QuizAttempt.find({ userId, skillId }).sort({ completedAt: -1 }).limit(30),
    Flashcard.find({ userId, skillId }).select("reviewHistory"),
    Milestone.find({ userId, skillId }).select("isCompleted completedAt"),
  ]);

  const flashcardReviews = [];
  flashcards.forEach((fc) => {
    (fc.reviewHistory || []).slice(-10).forEach((r) => flashcardReviews.push(r));
  });

  const completedMilestones = milestones.filter((m) => m.isCompleted).length;
  const result = calculateMasteryEstimate({
    quizAttempts,
    flashcardReviews,
    completedMilestones,
    totalMilestones: milestones.length,
  });

  skill.masteryEstimate = result.masteryEstimate;
  skill.evidenceCount = result.evidenceCount;
  skill.confidence = result.confidence;
  skill.weakTopics = result.weakTopics;
  skill.lastEvidenceAt = result.lastEvidenceAt;

  if (!skill.manualOverride && result.suggestedStatus) {
    skill.status = result.suggestedStatus;
  }

  await skill.save();
  return skill;
}

module.exports = { calculateMasteryEstimate, recalculateSkillMastery };
