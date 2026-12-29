const { formatDateKey, addDaysToDateKey, diffDateKeys } = require("../utils/dates");

const PRIORITY_SCORE = { high: 3, medium: 2, low: 1 };
const DIFFICULTY_SCORE = { hard: 3, medium: 2, easy: 1 };

/**
 * Deterministic rule-based Smart Exam Study Plan generator.
 * - Reserves revision days right before exam
 * - Prioritizes high-priority and difficult topics
 * - Distributes remaining topics across available study days
 * - Flags unrealistic workloads instead of silently hiding overload
 */
function generateExamPlan({ exam, timezone = "Asia/Kolkata", now = new Date() }) {
  const todayKey = formatDateKey(now, timezone);
  const examKey = formatDateKey(exam.examDate, timezone);
  const totalDaysRemaining = Math.max(0, diffDateKeys(examKey, todayKey));
  const dailyCapacity = Math.max(15, Number(exam.dailyAvailableMinutes) || 120);
  const requestedRevisionDays = Math.max(0, Number(exam.reservedRevisionDays) || 0);
  const reservedRevisionDays = totalDaysRemaining > 1
    ? Math.min(requestedRevisionDays, totalDaysRemaining - 1)
    : 0;
  const availableStudyDays = Math.max(0, totalDaysRemaining - reservedRevisionDays);

  const remainingTopics = (exam.syllabusTopics || []).filter((t) => !t.completed);
  const warnings = [];

  if (totalDaysRemaining === 0) {
    warnings.push("Exam date is today or in the past. Focus on high-priority quick revision.");
  }
  if (remainingTopics.length === 0) {
    warnings.push("All syllabus topics are already marked completed! Consider light revision.");
  }

  // Sort by priority desc, then difficulty desc, then estimated time desc
  const sorted = [...remainingTopics].sort((a, b) => {
    const pDiff = (PRIORITY_SCORE[b.priority] || 2) - (PRIORITY_SCORE[a.priority] || 2);
    if (pDiff !== 0) return pDiff;
    const dDiff = (DIFFICULTY_SCORE[b.difficulty] || 2) - (DIFFICULTY_SCORE[a.difficulty] || 2);
    if (dDiff !== 0) return dDiff;
    return (Number(b.estimatedMinutes) || 60) - (Number(a.estimatedMinutes) || 60);
  });

  const totalRequiredMinutes = sorted.reduce((sum, t) => sum + Math.max(10, Number(t.estimatedMinutes) || 60), 0);
  const totalCapacityMinutes = availableStudyDays * dailyCapacity;
  const feasible = availableStudyDays > 0 && totalRequiredMinutes <= totalCapacityMinutes;

  if (!feasible && remainingTopics.length > 0) {
    const deficitMins = Math.max(0, totalRequiredMinutes - totalCapacityMinutes);
    const neededDaily = availableStudyDays > 0 ? Math.ceil(totalRequiredMinutes / availableStudyDays) : totalRequiredMinutes;
    warnings.push(
      `Workload exceeds available study time by ${Math.round(deficitMins / 60 * 10) / 10}h. ` +
      `Increase daily availability to ~${neededDaily} min/day, reduce revision days, or deprioritize low-priority topics.`
    );
  }

  const schedule = [];
  if (availableStudyDays > 0 && sorted.length > 0) {
    const buckets = Array.from({ length: availableStudyDays }, (_, i) => ({
      dateKey: addDaysToDateKey(todayKey, i),
      used: 0,
      items: [],
    }));

    for (const topic of sorted) {
      let minsLeft = Math.max(15, Number(topic.estimatedMinutes) || 60);
      let part = 1;
      for (const bucket of buckets) {
        if (minsLeft <= 0) break;
        const space = dailyCapacity - bucket.used;
        if (space < 15) continue;
        const alloc = Math.min(minsLeft, space);
        bucket.used += alloc;
        schedule.push({
          dateKey: bucket.dateKey,
          dayType: "study",
          topicId: topic.topicId || null,
          title: minsLeft > alloc || part > 1 ? `${topic.title} (Part ${part})` : topic.title,
          minutes: alloc,
          priority: topic.priority || "medium",
          difficulty: topic.difficulty || "medium",
        });
        minsLeft -= alloc;
        part += 1;
      }
      // If still unallocated (overload), place on final study day and mark warning
      if (minsLeft > 0) {
        const lastBucket = buckets[buckets.length - 1];
        schedule.push({
          dateKey: lastBucket.dateKey,
          dayType: "study",
          topicId: topic.topicId || null,
          title: `${topic.title} (Overflow)`,
          minutes: minsLeft,
          priority: topic.priority || "medium",
          difficulty: topic.difficulty || "medium",
        });
      }
    }
  }

  // Add reserved revision days right before exam
  for (let i = 0; i < reservedRevisionDays; i++) {
    const dateKey = addDaysToDateKey(todayKey, availableStudyDays + i);
    const label = i === reservedRevisionDays - 1
      ? `Final Revision & Mock Recall — ${exam.name}`
      : `Revision Day ${i + 1} — ${exam.name}`;
    schedule.push({
      dateKey,
      dayType: "revision",
      topicId: null,
      title: label,
      minutes: Math.min(dailyCapacity, 120),
      priority: "high",
      difficulty: "medium",
    });
  }

  schedule.sort((a, b) => a.dateKey.localeCompare(b.dateKey));

  return {
    availableStudyDays,
    reservedRevisionDays,
    totalRequiredMinutes,
    totalCapacityMinutes,
    feasible,
    warnings,
    schedule,
  };
}

module.exports = { generateExamPlan };
