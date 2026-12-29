const { z } = require("zod");
const { GOAL_TEMPLATES } = require("../config/constants");

const roadmapSkillSchema = z.object({
  key: z.string().min(1).max(80),
  title: z.string().min(2).max(140),
  description: z.string().max(600).optional().default(""),
  stage: z.string().min(1).max(80).default("Core"),
  estimatedHours: z.number().min(1).max(300).default(10),
  prerequisites: z.array(z.string()).default([]),
  topics: z.array(z.string()).default([]),
  milestoneTitle: z.string().max(180).optional(),
  searchSuggestion: z.string().max(200).optional(),
});

const roadmapOutputSchema = z.object({
  title: z.string().min(2).max(160),
  description: z.string().max(1000).optional().default(""),
  estimatedWeeks: z.number().min(1).max(104).default(8),
  skills: z.array(roadmapSkillSchema).min(1).max(24),
});

/**
 * Detect dependency cycles using DFS (3-color marking).
 * nodes: Array<{ id: string, prerequisites: string[] }>
 */
function hasDependencyCycle(nodes) {
  const adj = new Map();
  nodes.forEach((n) => adj.set(String(n.id), (n.prerequisites || []).map(String)));

  const WHITE = 0, GRAY = 1, BLACK = 2;
  const color = new Map();

  function dfs(id) {
    color.set(id, GRAY);
    for (const dep of adj.get(id) || []) {
      if (!adj.has(dep)) continue;
      const c = color.get(dep) || WHITE;
      if (c === GRAY) return true;
      if (c === WHITE && dfs(dep)) return true;
    }
    color.set(id, BLACK);
    return false;
  }

  for (const id of adj.keys()) {
    if ((color.get(id) || WHITE) === WHITE) {
      if (dfs(id)) return true;
    }
  }
  return false;
}

/**
 * Compute topological positions for React Flow skill tree layout.
 */
function computeTreeLayout(skills) {
  const byKey = new Map(skills.map((s) => [s.key, s]));
  const depthMemo = new Map();

  function getDepth(key, visiting = new Set()) {
    if (depthMemo.has(key)) return depthMemo.get(key);
    if (visiting.has(key)) return 0;
    visiting.add(key);
    const skill = byKey.get(key);
    if (!skill || !skill.prerequisites?.length) {
      depthMemo.set(key, 0);
      return 0;
    }
    const maxParent = Math.max(
      0,
      ...skill.prerequisites.filter((p) => byKey.has(p)).map((p) => getDepth(p, visiting))
    );
    const depth = maxParent + 1;
    depthMemo.set(key, depth);
    return depth;
  }

  const levels = new Map();
  skills.forEach((s) => {
    const d = getDepth(s.key);
    if (!levels.has(d)) levels.set(d, []);
    levels.get(d).push(s);
  });

  const positioned = new Map();
  levels.forEach((group, depth) => {
    const totalWidth = (group.length - 1) * 300;
    group.forEach((s, idx) => {
      positioned.set(s.key, {
        x: Math.round(idx * 300 - totalWidth / 2 + 400),
        y: Math.round(depth * 190 + 60),
      });
    });
  });

  return positioned;
}

function getTemplateById(templateId) {
  return GOAL_TEMPLATES.find((t) => t.id === templateId) || GOAL_TEMPLATES[GOAL_TEMPLATES.length - 1];
}

function buildTemplateRoadmap({ templateId, goalTitle, experienceLevel = "beginner", availableDailyMinutes = 60 }) {
  const template = getTemplateById(templateId);
  const scale = experienceLevel === "advanced" ? 0.75 : experienceLevel === "intermediate" ? 0.9 : 1;
  const totalHours = template.skills.reduce((sum, s) => sum + Math.round(s.estimatedHours * scale), 0);
  const weeklyHours = Math.max(3, (availableDailyMinutes * 6) / 60);
  const estimatedWeeks = Math.max(2, Math.min(52, Math.ceil(totalHours / weeklyHours)));

  return {
    title: `${goalTitle || template.title} Roadmap`,
    description: template.description,
    estimatedWeeks,
    skills: template.skills.map((s) => ({
      key: s.key,
      title: s.title,
      description: `Core ${s.stage.toLowerCase()} skill covering ${s.topics.slice(0, 3).join(", ")}.`,
      stage: s.stage,
      estimatedHours: Math.max(2, Math.round(s.estimatedHours * scale)),
      prerequisites: s.prerequisites || [],
      topics: s.topics || [],
      milestoneTitle: `Complete practical checkpoint: ${s.title}`,
      searchSuggestion: `${s.title} ${s.topics?.[0] || "tutorial"} documentation`,
    })),
  };
}

module.exports = {
  roadmapOutputSchema,
  hasDependencyCycle,
  computeTreeLayout,
  getTemplateById,
  buildTemplateRoadmap,
};
