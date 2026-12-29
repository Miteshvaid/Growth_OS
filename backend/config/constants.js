const XP_RULES = {
  task_completed: { xp: 20, dailyCapCount: 15, label: "Task Completed" },
  focus_session_completed: { xp: 30, dailyCapCount: 12, label: "Focus Session" },
  revision_completed: { xp: 25, dailyCapCount: 15, label: "Scheduled Revision" },
  assessment_passed: { xp: 50, dailyCapCount: 8, label: "Assessment Passed" },
  milestone_completed: { xp: 100, dailyCapCount: 10, label: "Milestone Completed" },
  goal_completed: { xp: 250, dailyCapCount: 5, label: "Goal Completed" },
  daily_reflection: { xp: 15, dailyCapCount: 1, label: "Daily Reflection" },
};

const LEVEL_XP_BASE = 120;
const LEVEL_XP_STEP = 80;

function calculateLevelFromXP(xp = 0) {
  let level = 1;
  let remaining = Math.max(0, Number(xp) || 0);
  let needed = LEVEL_XP_BASE;

  while (remaining >= needed) {
    remaining -= needed;
    level += 1;
    needed = LEVEL_XP_BASE + (level - 1) * LEVEL_XP_STEP;
  }

  return {
    level,
    currentLevelXP: remaining,
    nextLevelXP: needed,
    progressPercent: needed > 0 ? Math.min(100, Math.round((remaining / needed) * 100)) : 0,
  };
}

const GOAL_TEMPLATES = [
  {
    id: "full-stack",
    title: "Full Stack Developer",
    description: "Build production web applications end-to-end with React, Node.js, databases, and deployment.",
    estimatedWeeks: 16,
    skills: [
      { key: "html-css", title: "HTML, CSS & Responsive UI", stage: "Foundations", estimatedHours: 14, prerequisites: [], topics: ["Semantic HTML", "Flexbox & Grid", "Accessibility", "Tailwind CSS"] },
      { key: "javascript", title: "Modern JavaScript (ES6+)", stage: "Foundations", estimatedHours: 24, prerequisites: ["html-css"], topics: ["Closures", "Async/Await", "DOM & Events", "Modules"] },
      { key: "react", title: "React & State Management", stage: "Frontend", estimatedHours: 28, prerequisites: ["javascript"], topics: ["Hooks", "Routing", "TanStack Query", "Forms & Validation"] },
      { key: "nodejs", title: "Node.js & Express APIs", stage: "Backend", estimatedHours: 24, prerequisites: ["javascript"], topics: ["REST Design", "Middleware", "Auth & Security", "Error Handling"] },
      { key: "databases", title: "Databases & Modeling", stage: "Backend", estimatedHours: 20, prerequisites: ["nodejs"], topics: ["MongoDB & Indexes", "SQL Joins", "Transactions", "Schema Design"] },
      { key: "testing-deploy", title: "Testing, Docker & Deployment", stage: "Production", estimatedHours: 18, prerequisites: ["react", "databases"], topics: ["Unit & API Tests", "Dockerfiles", "CI/CD", "Monitoring"] },
    ],
  },
  {
    id: "frontend",
    title: "Frontend Developer",
    description: "Craft fast, accessible, responsive interfaces with modern JavaScript, TypeScript, and React.",
    estimatedWeeks: 12,
    skills: [
      { key: "ui-foundations", title: "Semantic HTML & CSS Layouts", stage: "Foundations", estimatedHours: 16, prerequisites: [], topics: ["Grid & Flexbox", "Responsive Design", "CSS Variables"] },
      { key: "js-core", title: "JavaScript Core & Browser APIs", stage: "Foundations", estimatedHours: 22, prerequisites: ["ui-foundations"], topics: ["Promises", "Event Loop", "Fetch API", "Storage"] },
      { key: "typescript", title: "TypeScript for UI", stage: "Core", estimatedHours: 16, prerequisites: ["js-core"], topics: ["Types & Interfaces", "Generics", "Narrowing"] },
      { key: "react-ui", title: "React Architecture & Performance", stage: "Core", estimatedHours: 26, prerequisites: ["typescript"], topics: ["Custom Hooks", "Code Splitting", "Accessibility"] },
      { key: "ui-testing", title: "UI Testing & Web Vitals", stage: "Production", estimatedHours: 14, prerequisites: ["react-ui"], topics: ["Vitest", "Playwright", "Lighthouse"] },
    ],
  },
  {
    id: "backend",
    title: "Backend Developer",
    description: "Design secure, scalable APIs, data pipelines, authentication systems, and background workers.",
    estimatedWeeks: 14,
    skills: [
      { key: "http-node", title: "HTTP, Node.js & Express", stage: "Foundations", estimatedHours: 18, prerequisites: [], topics: ["HTTP Lifecycle", "Routing", "Streaming"] },
      { key: "data-modeling", title: "Relational & NoSQL Databases", stage: "Core", estimatedHours: 24, prerequisites: ["http-node"], topics: ["Indexing", "Aggregation", "Migrations"] },
      { key: "auth-security", title: "Authentication & API Security", stage: "Core", estimatedHours: 18, prerequisites: ["http-node"], topics: ["Sessions & Cookies", "RBAC", "Rate Limiting", "OWASP"] },
      { key: "caching-queues", title: "Caching, Queues & Realtime", stage: "Scale", estimatedHours: 20, prerequisites: ["data-modeling", "auth-security"], topics: ["Redis", "Job Queues", "WebSockets"] },
      { key: "observability", title: "Testing & Observability", stage: "Production", estimatedHours: 16, prerequisites: ["caching-queues"], topics: ["Supertest", "Logging", "Health Checks"] },
    ],
  },
  {
    id: "dsa",
    title: "Data Structures & Algorithms",
    description: "Build strong problem-solving intuition for technical interviews and engineering fundamentals.",
    estimatedWeeks: 12,
    skills: [
      { key: "complexity", title: "Time & Space Complexity", stage: "Foundations", estimatedHours: 8, prerequisites: [], topics: ["Big-O", "Amortized Analysis", "Recurrence"] },
      { key: "arrays-hashing", title: "Arrays, Strings & Hashing", stage: "Foundations", estimatedHours: 18, prerequisites: ["complexity"], topics: ["Two Pointers", "Sliding Window", "Prefix Sums"] },
      { key: "linked-stacks", title: "Linked Lists, Stacks & Queues", stage: "Core", estimatedHours: 16, prerequisites: ["arrays-hashing"], topics: ["Fast/Slow Pointers", "Monotonic Stack"] },
      { key: "trees-graphs", title: "Trees, Heaps & Graphs", stage: "Core", estimatedHours: 26, prerequisites: ["linked-stacks"], topics: ["BFS & DFS", "Dijkstra", "Topological Sort"] },
      { key: "dp-greedy", title: "Dynamic Programming & Greedy", stage: "Advanced", estimatedHours: 26, prerequisites: ["trees-graphs"], topics: ["Memoization", "Tabulation", "Interval Problems"] },
    ],
  },
  {
    id: "placement-prep",
    title: "Placement Preparation",
    description: "Structured preparation covering DSA, CS fundamentals, projects, and technical communication.",
    estimatedWeeks: 14,
    skills: [
      { key: "aptitude-plan", title: "Core CS Fundamentals", stage: "Foundations", estimatedHours: 20, prerequisites: [], topics: ["OOP", "DBMS", "OS", "Computer Networks"] },
      { key: "dsa-patterns", title: "Interview DSA Patterns", stage: "Core", estimatedHours: 36, prerequisites: [], topics: ["Arrays", "Trees", "Graphs", "DP"] },
      { key: "sql-system", title: "SQL & System Design Basics", stage: "Core", estimatedHours: 18, prerequisites: ["aptitude-plan"], topics: ["Joins", "Indexing", "Scalability Basics"] },
      { key: "project-defense", title: "Project Architecture & Storytelling", stage: "Readiness", estimatedHours: 14, prerequisites: ["sql-system", "dsa-patterns"], topics: ["Trade-offs", "Live Debugging", "Behavioral STAR"] },
    ],
  },
  {
    id: "competitive-exam",
    title: "Competitive Exam Preparation",
    description: "Master syllabus topics systematically with spaced repetition, timed practice, and mock reviews.",
    estimatedWeeks: 16,
    skills: [
      { key: "syllabus-map", title: "Syllabus Mapping & Fundamentals", stage: "Foundations", estimatedHours: 20, prerequisites: [], topics: ["Concept Notes", "Baseline Mock"] },
      { key: "core-concepts", title: "Core Subject Mastery", stage: "Core", estimatedHours: 40, prerequisites: ["syllabus-map"], topics: ["High-Weight Topics", "Error Log"] },
      { key: "active-recall", title: "Spaced Revision & Drills", stage: "Reinforcement", estimatedHours: 24, prerequisites: ["core-concepts"], topics: ["Flashcards", "Formula Sheets"] },
      { key: "mock-analysis", title: "Timed Mocks & Post-Mortems", stage: "Peak", estimatedHours: 22, prerequisites: ["active-recall"], topics: ["Time Management", "Weak Area Recovery"] },
    ],
  },
  {
    id: "ai-ml",
    title: "AI & Machine Learning",
    description: "Understand math foundations, classical ML, neural networks, and applied LLM engineering.",
    estimatedWeeks: 16,
    skills: [
      { key: "python-math", title: "Python & Math Foundations", stage: "Foundations", estimatedHours: 22, prerequisites: [], topics: ["Linear Algebra", "Probability", "NumPy & Pandas"] },
      { key: "classical-ml", title: "Classical Machine Learning", stage: "Core", estimatedHours: 26, prerequisites: ["python-math"], topics: ["Regression", "Trees", "Evaluation Metrics"] },
      { key: "deep-learning", title: "Deep Learning Essentials", stage: "Core", estimatedHours: 28, prerequisites: ["classical-ml"], topics: ["Backprop", "PyTorch", "Transformers"] },
      { key: "applied-llm", title: "Applied LLM Systems", stage: "Applied", estimatedHours: 20, prerequisites: ["deep-learning"], topics: ["Prompting", "RAG", "Evals & Safety"] },
    ],
  },
  {
    id: "personal-development",
    title: "Personal Development",
    description: "Build deep focus, clear writing, sustainable routines, and measurable personal habits.",
    estimatedWeeks: 8,
    skills: [
      { key: "clarity-goals", title: "Goal Clarity & Weekly Planning", stage: "Foundations", estimatedHours: 8, prerequisites: [], topics: ["Prioritization", "Energy Mapping", "Weekly Review"] },
      { key: "deep-focus", title: "Deep Work & Attention", stage: "Core", estimatedHours: 12, prerequisites: ["clarity-goals"], topics: ["Focus Blocks", "Distraction Hygiene"] },
      { key: "knowledge-writing", title: "Active Learning & Clear Writing", stage: "Core", estimatedHours: 12, prerequisites: ["clarity-goals"], topics: ["Feynman Notes", "Concise Summaries"] },
      { key: "reflection-consistency", title: "Reflection & Sustainable Consistency", stage: "Growth", estimatedHours: 10, prerequisites: ["deep-focus", "knowledge-writing"], topics: ["Evening Reflection", "Comeback Habits"] },
    ],
  },
  {
    id: "custom",
    title: "Custom Goal",
    description: "Start with a clean slate and design your own skills, milestones, and schedule.",
    estimatedWeeks: 8,
    skills: [
      { key: "foundations", title: "Core Foundations", stage: "Stage 1", estimatedHours: 10, prerequisites: [], topics: ["Key Concepts", "Initial Practice"] },
      { key: "practice", title: "Guided Practice", stage: "Stage 2", estimatedHours: 14, prerequisites: ["foundations"], topics: ["Hands-on Work", "Feedback"] },
    ],
  },
];

const GARDEN_SPECIES = [
  { id: "sprout", name: "Emerald Sprout", category: "plant", unlockLevel: 1, xpCost: 0 },
  { id: "lavender", name: "Calm Lavender", category: "flower", unlockLevel: 1, xpCost: 0 },
  { id: "fern", name: "Woodland Fern", category: "plant", unlockLevel: 2, xpCost: 0 },
  { id: "sunburst", name: "Gold Sunburst", category: "flower", unlockLevel: 3, xpCost: 0 },
  { id: "sakura", name: "Blossom Tree", category: "tree", unlockLevel: 4, xpCost: 0 },
  { id: "oak", name: "Mastery Oak", category: "tree", unlockLevel: 5, xpCost: 0 },
  { id: "bonsai", name: "Focus Bonsai", category: "tree", unlockLevel: 6, xpCost: 0 },
  { id: "lantern", name: "Stone Lantern", category: "decoration", unlockLevel: 2, xpCost: 0 },
  { id: "bench", name: "Cedar Bench", category: "decoration", unlockLevel: 3, xpCost: 0 },
  { id: "pond", name: "Mirror Pond", category: "decoration", unlockLevel: 4, xpCost: 0 },
  { id: "pathway", name: "Stepping Stones", category: "pathway", unlockLevel: 1, xpCost: 0 },
  { id: "arch", name: "Milestone Arch", category: "monument", unlockLevel: 5, xpCost: 0 },
];

const ACHIEVEMENTS = [
  { code: "first_step", title: "First Seed", description: "Complete your first task on Bloompath.", category: "planning", icon: "sprout", xpReward: 30 },
  { code: "focus_spark", title: "Deep Focus Spark", description: "Complete your first eligible focus session.", category: "focus", icon: "timer", xpReward: 40 },
  { code: "five_focus", title: "Steady Rhythm", description: "Complete 5 focus sessions.", category: "focus", icon: "flame", xpReward: 75 },
  { code: "knowledge_keeper", title: "Knowledge Keeper", description: "Create 3 learning notes in Learning Studio.", category: "learning", icon: "book-open", xpReward: 40 },
  { code: "recall_builder", title: "Memory Gardener", description: "Complete 10 flashcard reviews.", category: "revision", icon: "brain", xpReward: 60 },
  { code: "quiz_pass", title: "First Checkpoint", description: "Score 70% or higher on an assessment.", category: "assessment", icon: "award", xpReward: 60 },
  { code: "milestone_tree", title: "Milestone Reached", description: "Complete your first roadmap milestone.", category: "journey", icon: "flag", xpReward: 100 },
  { code: "week_streak", title: "Seven Days Growing", description: "Maintain a 7-day learning streak.", category: "consistency", icon: "calendar", xpReward: 120 },
  { code: "garden_architect", title: "Garden Architect", description: "Place 5 items in your Growth Garden.", category: "garden", icon: "trees", xpReward: 50 },
  { code: "goal_conqueror", title: "Full Bloom", description: "Complete an entire learning goal.", category: "journey", icon: "sparkles", xpReward: 200 },
];

module.exports = {
  XP_RULES,
  LEVEL_XP_BASE,
  LEVEL_XP_STEP,
  calculateLevelFromXP,
  GOAL_TEMPLATES,
  GARDEN_SPECIES,
  ACHIEVEMENTS,
};
