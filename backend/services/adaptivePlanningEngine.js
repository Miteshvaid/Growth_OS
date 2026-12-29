/**
 * Adaptive Daily Planning Engine (deterministic, respects user time & energy).
 */

const PRIORITY_WEIGHT = { high: 30, medium: 18, low: 8 };

function generateAdaptiveDailyPlan({
  tasks = [],
  dueFlashcards = [],
  skillsNeedingRevision = [],
  milestones = [],
  availableMinutes = 60,
  energyLevel = 3,
  avgFocusMinutes = 25,
  isComeback = false,
  lockedItems = [],
  now = new Date(),
}) {
  // Respect realistic capacity based on energy & comeback state
  const energyFactor = energyLevel <= 2 ? 0.7 : energyLevel >= 4 ? 1.0 : 0.85;
  const comebackCap = isComeback ? Math.min(availableMinutes, 55) : availableMinutes;
  const budgetMinutes = Math.max(15, Math.round(comebackCap * energyFactor));

  const items = [];
  let usedMinutes = 0;

  // 1. Preserve user-locked items first
  for (const locked of lockedItems) {
    items.push({ ...locked, isLocked: true });
    usedMinutes += locked.estimatedMinutes || 25;
  }

  const usedTaskIds = new Set(
    lockedItems.filter((i) => i.type === "task" && i.refId).map((i) => String(i.refId))
  );

  // 2. Schedule spaced repetition review block if cards are due
  if (dueFlashcards.length > 0 && usedMinutes + 10 <= budgetMinutes) {
    const revMins = Math.min(20, Math.max(10, Math.ceil(dueFlashcards.length * 1.5)));
    if (usedMinutes + revMins <= budgetMinutes || items.length === 0) {
      items.push({
        itemId: "rev_due_today",
        type: "revision",
        refId: dueFlashcards[0]?.deckId || null,
        skillId: dueFlashcards[0]?.skillId || null,
        title: `Review ${dueFlashcards.length} due flashcard${dueFlashcards.length === 1 ? "" : "s"}`,
        estimatedMinutes: revMins,
        priority: "high",
        reason: "Scheduled by FSRS spaced repetition to preserve recall.",
        status: "pending",
        isLocked: false,
      });
      usedMinutes += revMins;
    }
  }

  // 3. Score and rank open tasks
  const openTasks = tasks.filter((t) => t.status !== "done" && !usedTaskIds.has(String(t._id)));
  const scoredTasks = openTasks
    .map((task) => {
      let score = PRIORITY_WEIGHT[task.priority] || 15;
      let reason = task.priority === "high" ? "High priority task." : "Active task in your planner.";

      if (task.dueDate) {
        const daysUntil = (new Date(task.dueDate).getTime() - now.getTime()) / 86400000;
        if (daysUntil < 0) {
          score += isComeback ? 18 : 35;
          reason = "Overdue — prioritized to clear backlog.";
        } else if (daysUntil <= 1) {
          score += 28;
          reason = "Due within 24 hours.";
        } else if (daysUntil <= 3) {
          score += 14;
          reason = "Upcoming deadline this week.";
        }
      }

      if (task.skillId) {
        score += 8;
        if (skillsNeedingRevision.some((s) => String(s._id) === String(task.skillId))) {
          score += 12;
          reason = "Linked to a skill that needs revision.";
        }
      }

      // On low energy days, gently favor shorter tasks
      const est = Math.min(180, Math.max(10, Number(task.estimatedMinutes) || Math.min(35, avgFocusMinutes)));
      if (energyLevel <= 2 && est <= 30) {
        score += 12;
        reason = "Short, approachable win for a lower-energy day.";
      }

      return { task, score, est, reason };
    })
    .sort((a, b) => b.score - a.score);

  const maxTasks = isComeback ? 3 : 6;
  let addedTasks = 0;

  for (const entry of scoredTasks) {
    if (addedTasks >= maxTasks) break;
    if (usedMinutes + entry.est > budgetMinutes && items.length > 0) continue;

    items.push({
      itemId: `task_${entry.task._id}`,
      type: "task",
      refId: entry.task._id,
      skillId: entry.task.skillId || null,
      title: entry.task.title,
      estimatedMinutes: entry.est,
      priority: entry.task.priority || "medium",
      reason: entry.reason,
      status: "pending",
      isLocked: false,
    });
    usedMinutes += entry.est;
    addedTasks += 1;
  }

  // 4. Suggest weak-skill assessment if time remains
  const weakSkill = skillsNeedingRevision[0];
  const focusBlock = Math.max(15, Math.min(45, Math.round(avgFocusMinutes || 25)));
  if (weakSkill && usedMinutes + 15 <= budgetMinutes) {
    items.push({
      itemId: `assess_${weakSkill._id}`,
      type: "assessment",
      refId: weakSkill._id,
      skillId: weakSkill._id,
      title: `Quick check-in quiz: ${weakSkill.title}`,
      estimatedMinutes: 15,
      priority: "medium",
      reason: `Mastery estimate is ${weakSkill.masteryEstimate}% — a short quiz refreshes evidence.`,
      status: "pending",
      isLocked: false,
    });
    usedMinutes += 15;
  }

  // 5. Fallback deep focus suggestion when user has room & no tasks yet
  if (items.length === 0) {
    const nextMilestone = milestones.find((m) => !m.isCompleted);
    items.push({
      itemId: "focus_seed_session",
      type: "focus",
      refId: nextMilestone?._id || null,
      skillId: nextMilestone?.skillId || null,
      title: nextMilestone ? `Focus session: ${nextMilestone.title}` : `Focused ${focusBlock}-minute learning block`,
      estimatedMinutes: Math.min(focusBlock, budgetMinutes),
      priority: "medium",
      reason: "A calm starter session builds momentum toward your roadmap.",
      status: "pending",
      isLocked: false,
    });
    usedMinutes += Math.min(focusBlock, budgetMinutes);
  }

  const normalized = items.map((item, idx) => ({ ...item, order: idx }));
  const topThreeIds = normalized
    .filter((i) => i.priority === "high" || i.type === "task" || i.type === "revision")
    .slice(0, 3)
    .map((i) => i.itemId);

  if (topThreeIds.length === 0 && normalized.length > 0) {
    topThreeIds.push(normalized[0].itemId);
  }

  let aiRecommendation = "Start with your top priority in a single uninterrupted focus block, then take a short reset.";
  if (isComeback) {
    aiRecommendation = "Keep today intentionally light. Finishing even one recovery item protects momentum without burnout.";
  } else if (energyLevel <= 2) {
    aiRecommendation = "Energy is low today — stick to short wins and flashcard recall rather than heavy new material.";
  } else if (dueFlashcards.length >= 5) {
    aiRecommendation = `Clearing your ${dueFlashcards.length} due flashcards first locks in earlier learning before adding new concepts.`;
  } else if (weakSkill) {
    aiRecommendation = `Consider revisiting ${weakSkill.title} today to turn a weak signal into steady recall.`;
  }

  return {
    items: normalized,
    topThreeIds,
    totalPlannedMinutes: usedMinutes,
    budgetMinutes,
    aiRecommendation,
  };
}

module.exports = { generateAdaptiveDailyPlan };
