/**
 * FSRS-inspired Spaced Repetition Engine (deterministic, pure JS).
 * Ratings: 1 = Again, 2 = Hard, 3 = Good, 4 = Easy
 */

const FSRS_WEIGHTS = {
  initialStability: { 1: 0.4, 2: 1.2, 3: 3.0, 4: 7.0 },
  initialDifficulty: { 1: 7.2, 2: 6.1, 3: 5.0, 4: 3.5 },
  difficultyDelta: { 1: 0.85, 2: 0.35, 3: -0.1, 4: -0.45 },
  decayFactor: 0.5,
  targetRetention: 0.9,
};

function clamp(num, min, max) {
  return Math.max(min, Math.min(max, num));
}

function estimateRetrievability(stabilityDays, elapsedDays) {
  if (!stabilityDays || stabilityDays <= 0) return 1;
  if (!elapsedDays || elapsedDays <= 0) return 1;
  return clamp(Math.pow(1 + elapsedDays / (9 * stabilityDays), -1), 0, 1);
}

function scheduleNextReview(currentFsrs = {}, rating = 3, now = new Date()) {
  const safeRating = clamp(Math.round(Number(rating) || 3), 1, 4);
  const prevState = currentFsrs.state || "new";
  const lastReview = currentFsrs.lastReview ? new Date(currentFsrs.lastReview) : null;
  const elapsedDays = lastReview
    ? Math.max(0, (now.getTime() - lastReview.getTime()) / 86400000)
    : 0;

  let stability = Number(currentFsrs.stability) || 0;
  let difficulty = Number(currentFsrs.difficulty) || 5;
  let reps = Number(currentFsrs.reps) || 0;
  let lapses = Number(currentFsrs.lapses) || 0;
  let nextState = "review";
  let intervalDays = 1;

  const retrievability = prevState === "new" ? 1 : estimateRetrievability(stability, elapsedDays);

  if (prevState === "new" || reps === 0) {
    stability = FSRS_WEIGHTS.initialStability[safeRating];
    difficulty = FSRS_WEIGHTS.initialDifficulty[safeRating];
    reps = 1;
    if (safeRating === 1) {
      nextState = "learning";
      intervalDays = 0.01; // ~15 minutes
      lapses += 1;
    } else if (safeRating === 2) {
      nextState = "learning";
      intervalDays = 0.5;
    } else {
      nextState = "review";
      intervalDays = Math.max(1, Math.round(stability));
    }
  } else {
    difficulty = clamp(difficulty + FSRS_WEIGHTS.difficultyDelta[safeRating], 1, 10);
    reps += 1;

    if (safeRating === 1) {
      // Lapse: shorten stability but retain some memory trace
      stability = Math.max(0.4, stability * 0.35);
      lapses += 1;
      nextState = "relearning";
      intervalDays = 0.04; // ~1 hour
    } else {
      const hardFactor = safeRating === 2 ? 0.8 : safeRating === 4 ? 1.35 : 1.0;
      const difficultyFactor = (11 - difficulty) / 6;
      const retrievabilityBoost = 1 + (1 - retrievability) * 0.8;
      stability = clamp(
        stability * (1 + FSRS_WEIGHTS.decayFactor * difficultyFactor * retrievabilityBoost * hardFactor),
        0.5,
        365
      );
      intervalDays = safeRating === 2
        ? Math.max(1, Math.round(stability * 0.85))
        : Math.max(1, Math.round(stability));
      nextState = "review";
    }
  }

  const dueDate = new Date(now.getTime() + intervalDays * 86400000);

  return {
    fsrs: {
      state: nextState,
      stability: Number(stability.toFixed(2)),
      difficulty: Number(difficulty.toFixed(2)),
      elapsedDays: Number(elapsedDays.toFixed(2)),
      scheduledDays: Number(intervalDays.toFixed(2)),
      reps,
      lapses,
      lastReview: now,
      dueDate,
    },
    intervalDays: Number(intervalDays.toFixed(2)),
    retrievability: Number(retrievability.toFixed(2)),
  };
}

module.exports = { scheduleNextReview, estimateRetrievability };
