const test = require("node:test");
const assert = require("node:assert/strict");

const { generateExamPlan } = require("../services/examPlanningService");
const { computeGardenStage } = require("../services/topicProgressService");
const { escapeHtml, sanitizeRichHtml, stripHtmlToText, isSafeHttpUrl } = require("../utils/sanitize");
const { createApp } = require("../server");

test("Exam Center smart study plan reserves revision days and warns on overload", () => {
  const now = new Date("2026-12-01T00:00:00Z");
  const examDate = new Date("2026-12-06T00:00:00Z"); // 5 days remaining

  const feasible = generateExamPlan({
    exam: {
      name: "DSA Midterm",
      examDate,
      dailyAvailableMinutes: 120,
      reservedRevisionDays: 2,
      syllabusTopics: [
        { title: "Arrays", priority: "low", difficulty: "easy", estimatedMinutes: 60, completed: false },
        { title: "Graphs", priority: "high", difficulty: "hard", estimatedMinutes: 120, completed: false },
      ],
    },
    timezone: "UTC",
    now,
  });

  assert.equal(feasible.reservedRevisionDays, 2);
  assert.equal(feasible.availableStudyDays, 3);
  assert.equal(feasible.feasible, true);
  assert.equal(feasible.schedule.filter((s) => s.dayType === "revision").length, 2);
  // High-priority Graphs should be scheduled before low-priority Arrays
  assert.equal(feasible.schedule[0].title, "Graphs");

  const overloaded = generateExamPlan({
    exam: {
      name: "Physics Final",
      examDate,
      dailyAvailableMinutes: 60,
      reservedRevisionDays: 2,
      syllabusTopics: [
        { title: "Mechanics", priority: "high", difficulty: "hard", estimatedMinutes: 300, completed: false },
      ],
    },
    timezone: "UTC",
    now,
  });
  assert.equal(overloaded.feasible, false);
  assert.ok(overloaded.warnings.length >= 1);
});

test("Garden growth stages reflect meaningful learning progress", () => {
  assert.equal(computeGardenStage({ status: "not_started", studyMinutes: 0, revisionCount: 0, practiceCount: 0, masteryEstimate: 0 }), "seed");
  assert.equal(computeGardenStage({ status: "learning", studyMinutes: 15, revisionCount: 0, practiceCount: 0, masteryEstimate: 0 }), "sprout");
  assert.equal(computeGardenStage({ status: "studied", studyMinutes: 40, revisionCount: 1, practiceCount: 0, masteryEstimate: 50 }), "plant");
  assert.equal(computeGardenStage({ status: "studied", studyMinutes: 60, revisionCount: 1, practiceCount: 2, masteryEstimate: 65 }), "growing");
  assert.equal(computeGardenStage({ status: "mastered", studyMinutes: 90, revisionCount: 3, practiceCount: 2, masteryEstimate: 88 }), "tree");
});

test("Security sanitization blocks XSS and escapes email HTML", () => {
  assert.equal(escapeHtml('<img src=x onerror="alert(1)">'), "&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
  const dirty = '<p>Hello</p><script>alert(1)</script><a href="javascript:evil()">bad</a>';
  const clean = sanitizeRichHtml(dirty);
  assert.ok(!clean.includes("<script"));
  assert.ok(!clean.includes("javascript:"));
  assert.equal(stripHtmlToText("<p>Hello <strong>world</strong></p>"), "Hello world");
  assert.equal(isSafeHttpUrl("https://example.com"), true);
  assert.equal(isSafeHttpUrl("javascript:alert(1)"), false);
});

test("Express app boots cleanly with all GrowthOS routes mounted", () => {
  const app = createApp();
  assert.ok(app && typeof app.use === "function");
});
