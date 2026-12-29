const test = require("node:test");
const assert = require("node:assert/strict");

const { scheduleNextReview, estimateRetrievability } = require("../services/revisionEngine");
const { hasDependencyCycle, computeTreeLayout, buildTemplateRoadmap } = require("../services/roadmapEngine");
const { calculateMasteryEstimate } = require("../services/skillMasteryEngine");
const { generateAdaptiveDailyPlan } = require("../services/adaptivePlanningEngine");
const { buildRecoveryAssessment } = require("../services/recoveryEngine");
const { computeStreaks, computeRealityCheck } = require("../services/insightEngine");
const { calculateLevelFromXP } = require("../config/constants");
const { diffDateKeys, formatDateKey, resolveTimeZone } = require("../utils/dates");
const { sanitizeRichHtml, stripHtmlToText, isSafeHttpUrl } = require("../utils/sanitize");

test("FSRS revision engine schedules intervals properly by rating", () => {
  const now = new Date("2026-12-20T10:00:00Z");
  const again = scheduleNextReview({ state: "new" }, 1, now);
  const good = scheduleNextReview({ state: "new" }, 3, now);
  const easy = scheduleNextReview({ state: "new" }, 4, now);

  assert.equal(again.fsrs.state, "learning");
  assert.ok(good.intervalDays > again.intervalDays);
  assert.ok(easy.intervalDays > good.intervalDays);

  const followUp = scheduleNextReview(good.fsrs, 3, new Date(now.getTime() + good.intervalDays * 86400000));
  assert.ok(followUp.intervalDays >= good.intervalDays);
  assert.ok(estimateRetrievability(10, 0) === 1);
  assert.ok(estimateRetrievability(10, 20) < 1);
});

test("Roadmap engine detects dependency cycles and builds valid tree layout", () => {
  assert.equal(
    hasDependencyCycle([
      { id: "a", prerequisites: [] },
      { id: "b", prerequisites: ["a"] },
      { id: "c", prerequisites: ["b"] },
    ]),
    false
  );
  assert.equal(
    hasDependencyCycle([
      { id: "a", prerequisites: ["c"] },
      { id: "b", prerequisites: ["a"] },
      { id: "c", prerequisites: ["b"] },
    ]),
    true
  );

  const roadmap = buildTemplateRoadmap({ templateId: "full-stack", experienceLevel: "intermediate", availableDailyMinutes: 90 });
  assert.ok(roadmap.skills.length >= 4);
  const layout = computeTreeLayout(roadmap.skills);
  assert.equal(layout.size, roadmap.skills.length);
});

test("Skill Mastery engine shows insufficient data with no evidence and rewards real evidence", () => {
  const empty = calculateMasteryEstimate({});
  assert.equal(empty.confidence, "insufficient");
  assert.equal(empty.masteryEstimate, 0);

  const strong = calculateMasteryEstimate({
    quizAttempts: [
      { scorePercent: 90, difficulty: "hard", completedAt: new Date(), weakTopics: [] },
      { scorePercent: 88, difficulty: "medium", completedAt: new Date(), weakTopics: [] },
    ],
    flashcardReviews: [
      { rating: 4, reviewedAt: new Date() },
      { rating: 3, reviewedAt: new Date() },
      { rating: 4, reviewedAt: new Date() },
      { rating: 3, reviewedAt: new Date() },
    ],
    completedMilestones: 2,
    totalMilestones: 2,
  });
  assert.ok(strong.masteryEstimate >= 85);
  assert.equal(strong.confidence, "high");
  assert.equal(strong.suggestedStatus, "mastered");
});

test("Adaptive Planner respects time budget, locks, and energy level", () => {
  const planLowEnergy = generateAdaptiveDailyPlan({
    tasks: [
      { _id: "1", title: "Heavy refactor", priority: "high", estimatedMinutes: 90, status: "todo" },
      { _id: "2", title: "Quick read", priority: "medium", estimatedMinutes: 20, status: "todo" },
    ],
    dueFlashcards: [{ deckId: "d1", front: "Q?" }],
    availableMinutes: 60,
    energyLevel: 2,
    lockedItems: [{ itemId: "lock1", type: "custom", title: "Locked standup", estimatedMinutes: 15, priority: "high", status: "pending", isLocked: true }],
  });

  assert.ok(planLowEnergy.items.some((i) => i.itemId === "lock1" && i.isLocked));
  assert.ok(planLowEnergy.totalPlannedMinutes <= 60);
  assert.ok(planLowEnergy.topThreeIds.length >= 1);
});

test("Recovery / Comeback Mode activates after 3+ days away and caps load", () => {
  const now = new Date("2026-12-20T10:00:00Z");
  const fiveDaysAgo = new Date("2026-12-15T10:00:00Z");
  const overdue = [
    { _id: "a", title: "Task 1", priority: "high", estimatedMinutes: 30 },
    { _id: "b", title: "Task 2", priority: "medium", estimatedMinutes: 25 },
    { _id: "c", title: "Task 3", priority: "low", estimatedMinutes: 15 },
    { _id: "d", title: "Task 4", priority: "high", estimatedMinutes: 45 },
  ];
  const recovery = buildRecoveryAssessment({ lastActiveDate: fiveDaysAgo, overdueTasks: overdue, now });
  assert.equal(recovery.isComeback, true);
  assert.equal(recovery.daysAway, 5);
  assert.equal(recovery.recoveryTasks.length, 3);

  const recent = buildRecoveryAssessment({ lastActiveDate: new Date("2026-12-19T10:00:00Z"), overdueTasks: overdue, now });
  assert.equal(recent.isComeback, false);
});

test("Analytics streaks and Reality Check calculate accurately", () => {
  const streaks = computeStreaks(["2026-12-10", "2026-12-11", "2026-12-18", "2026-12-19", "2026-12-20"], "2026-12-20");
  assert.equal(streaks.currentStreak, 3);
  assert.equal(streaks.maxStreak, 3);

  const broken = computeStreaks(["2026-12-10", "2026-12-11"], "2026-12-20");
  assert.equal(broken.currentStreak, 0);
  assert.equal(broken.maxStreak, 2);

  const rc = computeRealityCheck({
    tasks: [
      { status: "done", estimatedMinutes: 30 },
      { status: "todo", estimatedMinutes: 30 },
    ],
    focusSessions: [{ duration: 40 }],
  });
  assert.equal(rc.planningAccuracy, 50);
  assert.equal(rc.actualFocusMinutes, 40);
});

test("XP level curve, date utilities, and HTML sanitization are safe", () => {
  const lvl1 = calculateLevelFromXP(0);
  const lvl2 = calculateLevelFromXP(150);
  assert.equal(lvl1.level, 1);
  assert.ok(lvl2.level >= 2);

  assert.equal(diffDateKeys("2026-12-20", "2026-12-17"), 3);
  assert.equal(resolveTimeZone("Invalid/Zone"), "UTC");
  assert.match(formatDateKey(new Date("2026-12-20T12:00:00Z"), "UTC"), /^\d{4}-\d{2}-\d{2}$/);

  const dirty = `<p>Hello</p><script>alert(1)</script><img src=x onerror=alert(2)>`;
  const clean = sanitizeRichHtml(dirty);
  assert.ok(!clean.includes("<script"));
  assert.ok(!clean.includes("onerror"));
  assert.equal(stripHtmlToText("<p>Bloom <b>path</b></p>"), "Bloom path");
  assert.equal(isSafeHttpUrl("javascript:alert(1)"), false);
  assert.equal(isSafeHttpUrl("https://bloompath.app"), true);
});
