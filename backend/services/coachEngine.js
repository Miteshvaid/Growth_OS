const Goal = require("../models/Goal");
const Skill = require("../models/Skill");
const Task = require("../models/Task");
const Flashcard = require("../models/Flashcard");
const { QuizAttempt } = require("../models/Quiz");
const { buildGrowthInsights } = require("./insightEngine");

/**
 * Context-aware Personal AI Growth Coach (deterministic, grounded in real DB data).
 * Never mutates user data automatically — returns actionable suggestions with action payloads.
 */
async function generateCoachRecommendations({ userId, timezone = "UTC" }) {
  const [goals, skills, tasks, dueCardsCount, attempts, insights] = await Promise.all([
    Goal.find({ userId, status: "active" }).select("title targetDate progressPercent"),
    Skill.find({ userId }).select("title status masteryEstimate evidenceCount weakTopics"),
    Task.find({ userId, status: { $ne: "done" } }).select("title dueDate priority estimatedMinutes skillId"),
    Flashcard.countDocuments({ userId, "fsrs.dueDate": { $lte: new Date() } }),
    QuizAttempt.find({ userId }).sort({ completedAt: -1 }).limit(10).select("scorePercent weakTopics skillId completedAt"),
    buildGrowthInsights({ userId, days: 14, timezone }),
  ]);

  const recommendations = [];
  const hasEnoughData = goals.length > 0 || tasks.length > 0 || insights.summary.totalCheckins > 0 || attempts.length > 0;

  if (!hasEnoughData) {
    return {
      sufficientData: false,
      summary: "I need a bit more activity data before tailoring sharp recommendations. Start by creating a goal, logging a focus session, or adding a task.",
      recommendations: [
        {
          id: "coach_start_goal",
          priority: "high",
          category: "journey",
          title: "Set your primary learning goal",
          detail: "Choose a roadmap template or custom goal so daily plans and your skill tree can adapt to it.",
          actionType: "navigate",
          actionLabel: "Open My Journey",
          actionPath: "/journey",
        },
        {
          id: "coach_first_focus",
          priority: "medium",
          category: "focus",
          title: "Complete one 25-minute focus block",
          detail: "One recorded session gives GrowthOS baseline focus data and plants your first momentum spark.",
          actionType: "navigate",
          actionLabel: "Start Focus Session",
          actionPath: "/focus",
        },
      ],
    };
  }

  // 1. Weak skill / low quiz score
  const weakSkill = skills.find((s) => s.evidenceCount >= 1 && s.masteryEstimate < 60);
  if (weakSkill) {
    const weakTopic = weakSkill.weakTopics?.[0];
    recommendations.push({
      id: `coach_revise_${weakSkill._id}`,
      priority: "high",
      category: "revision",
      title: `Strengthen ${weakSkill.title}${weakTopic ? `: ${weakTopic}` : ""}`,
      detail: `Your current mastery estimate is ${weakSkill.masteryEstimate}% based on ${weakSkill.evidenceCount} evidence point(s). A targeted revision task or short quiz can reinforce it.`,
      actionType: "create_task",
      actionLabel: "Add Revision Task",
      payload: {
        title: `Revise ${weakSkill.title}${weakTopic ? ` (${weakTopic})` : ""}`,
        priority: "high",
        estimatedMinutes: 25,
        skillId: weakSkill._id,
        tags: ["revision", "coach"],
      },
    });
  }

  // 2. Due flashcards
  if (dueCardsCount > 0) {
    recommendations.push({
      id: "coach_due_flashcards",
      priority: "high",
      category: "revision",
      title: `Review ${dueCardsCount} due flashcard${dueCardsCount === 1 ? "" : "s"}`,
      detail: "Reviewing cards near their scheduled FSRS date keeps retention high with minimal study time.",
      actionType: "navigate",
      actionLabel: "Open Revision Queue",
      actionPath: "/studio?tab=revision",
    });
  }

  // 3. Unassessed skills
  const unassessed = skills.find((s) => s.status === "in_progress" && s.evidenceCount === 0);
  if (unassessed) {
    recommendations.push({
      id: `coach_assess_${unassessed._id}`,
      priority: "medium",
      category: "assessment",
      title: `Assess your progress in ${unassessed.title}`,
      detail: "You have no assessment evidence for this active skill yet. Taking a short quiz gives a more grounded mastery estimate.",
      actionType: "navigate",
      actionLabel: "Take Quiz in Studio",
      actionPath: "/studio?tab=quizzes",
    });
  }

  // 4. Planning overload check
  const overdue = tasks.filter((t) => t.dueDate && new Date(t.dueDate) < new Date());
  if (overdue.length >= 4 || (insights.realityCheck.planningAccuracy !== null && insights.realityCheck.planningAccuracy < 50)) {
    recommendations.push({
      id: "coach_reduce_load",
      priority: "medium",
      category: "planning",
      title: "Trim today's workload to stay realistic",
      detail: overdue.length >= 4
        ? `You have ${overdue.length} overdue tasks. Consider locking only the top 2–3 tasks and rescheduling the rest.`
        : `Recent planning accuracy is ${insights.realityCheck.planningAccuracy}%. Smaller daily commitments tend to improve follow-through.`,
      actionType: "navigate",
      actionLabel: "Review Today Plan",
      actionPath: "/today",
    });
  }

  // 5. Focus consistency suggestion
  if (insights.summary.totalFocusMinutes < 60 && goals.length > 0) {
    recommendations.push({
      id: "coach_short_focus",
      priority: "medium",
      category: "focus",
      title: `Schedule a 25-minute block for ${goals[0].title}`,
      detail: `You logged ${insights.summary.totalFocusMinutes} focus minutes in the last 14 days. A single short session moves your roadmap forward.`,
      actionType: "navigate",
      actionLabel: "Open Focus Space",
      actionPath: "/focus",
    });
  }

  // 6. Positive steady-progress signal
  if (recommendations.length === 0) {
    recommendations.push({
      id: "coach_keep_going",
      priority: "low",
      category: "momentum",
      title: "Steady pace — keep reinforcing core concepts",
      detail: `You've logged ${insights.summary.totalFocusMinutes} focus minutes and ${insights.summary.windowCompletedTasks} completed tasks over the past 14 days.`,
      actionType: "navigate",
      actionLabel: "Inspect My Garden",
      actionPath: "/garden",
    });
  }

  return {
    sufficientData: true,
    summary: `Grounded in your last 14 days: ${insights.summary.totalFocusMinutes} focus min, ${insights.summary.windowCompletedTasks} tasks completed, ${dueCardsCount} flashcards due, and ${skills.length} tracked skills.`,
    recommendations: recommendations.slice(0, 5),
  };
}

module.exports = { generateCoachRecommendations };
