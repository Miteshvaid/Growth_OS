import { useState, useEffect, useCallback, useMemo } from "react";
import { ReactFlow, Background, Controls, MiniMap } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { Plus, Sparkles, CheckCircle2, Circle, Search, Trash2, X, Flag } from "lucide-react";
import AppShell from "../components/AppShell";
import api, { getApiError } from "../lib/api";
import { toast } from "sonner";

const STATUS_META = {
  not_started: { label: "Not Started", color: "bg-surface-alt text-ink-muted border-border" },
  available: { label: "Available", color: "bg-leaf/25 text-ink border-growth/40" },
  in_progress: { label: "In Progress", color: "bg-gold/25 text-ink border-gold/60" },
  needs_revision: { label: "Needs Revision", color: "bg-lavender/30 text-ink border-lavender" },
  proficient: { label: "Proficient", color: "bg-growth/20 text-growth border-growth/50" },
  mastered: { label: "Mastered", color: "bg-forest text-leaf border-forest" },
};

export default function Journey() {
  const [overview, setOverview] = useState({ goals: [], roadmaps: [], skills: [], milestones: [], templates: [] });
  const [loading, setLoading] = useState(true);
  const [selectedGoalId, setSelectedGoalId] = useState(null);
  const [skillSearch, setSkillSearch] = useState("");
  const [selectedSkill, setSelectedSkill] = useState(null);
  const [skillDetails, setSkillDetails] = useState(null);
  const [showNewGoal, setShowNewGoal] = useState(false);
  const [showNewSkill, setShowNewSkill] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [goalForm, setGoalForm] = useState({ title: "", description: "", templateId: "full-stack", targetDate: "" });
  const [skillForm, setSkillForm] = useState({ title: "", stage: "Core", estimatedHours: 10 });

  const loadJourney = useCallback(async () => {
    try {
      const res = await api.get("/journey");
      const data = res.data?.data || { goals: [], roadmaps: [], skills: [], milestones: [], templates: [] };
      setOverview(data);
      if (!selectedGoalId && data.goals.length > 0) setSelectedGoalId(data.goals[0]._id);
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setLoading(false);
    }
  }, [selectedGoalId]);

  useEffect(() => { loadJourney(); }, [loadJourney]);

  const activeGoal = overview.goals.find((g) => g._id === selectedGoalId) || overview.goals[0];
  const goalSkills = useMemo(
    () =>
      overview.skills.filter(
        (s) =>
          (!activeGoal || String(s.goalId) === String(activeGoal._id)) &&
          (!skillSearch.trim() || s.title.toLowerCase().includes(skillSearch.toLowerCase()))
      ),
    [overview.skills, activeGoal, skillSearch]
  );

  const goalMilestones = useMemo(
    () => overview.milestones.filter((m) => !activeGoal || String(m.goalId) === String(activeGoal._id)),
    [overview.milestones, activeGoal]
  );

  // Build React Flow nodes & edges
  const { nodes, edges } = useMemo(() => {
    const flowNodes = goalSkills.map((sk, idx) => {
      const meta = STATUS_META[sk.status] || STATUS_META.available;
      return {
        id: String(sk._id),
        position: sk.position || { x: (idx % 3) * 280 + 80, y: Math.floor(idx / 3) * 160 + 60 },
        data: {
          label: (
            <div className={`px-3 py-2 rounded-xl border text-left min-w-[180px] ${meta.color}`}>
              <div className="text-[10px] font-semibold uppercase tracking-wider opacity-75">{sk.stage}</div>
              <div className="text-xs font-bold leading-snug mt-0.5">{sk.title}</div>
              <div className="flex items-center justify-between text-[10px] mt-1.5 opacity-80">
                <span>{meta.label}</span>
                <span>{sk.confidence === "insufficient" ? "New" : `${sk.masteryEstimate}% est.`}</span>
              </div>
            </div>
          ),
        },
        style: { background: "transparent", border: "none", padding: 0, width: "auto" },
      };
    });

    const nodeSet = new Set(goalSkills.map((s) => String(s._id)));
    const flowEdges = [];
    goalSkills.forEach((sk) => {
      (sk.prerequisites || []).forEach((pre) => {
        if (nodeSet.has(String(pre))) {
          flowEdges.push({
            id: `${pre}-${sk._id}`,
            source: String(pre),
            target: String(sk._id),
            animated: sk.status === "in_progress",
            style: { stroke: "#52966B", strokeWidth: 2 },
          });
        }
      });
    });

    return { nodes: flowNodes, edges: flowEdges };
  }, [goalSkills]);

  const openSkill = async (skillId) => {
    const sk = overview.skills.find((s) => String(s._id) === String(skillId));
    setSelectedSkill(sk || null);
    try {
      const res = await api.get(`/journey/skills/${skillId}`);
      setSkillDetails(res.data?.data);
    } catch {
      setSkillDetails(null);
    }
  };

  const handleNodeDragStop = async (_, node) => {
    try {
      await api.put(`/journey/skills/${node.id}`, { position: { x: node.position.x, y: node.position.y } });
    } catch {
      // ignore drag save transient errors
    }
  };

  const handleCreateGoal = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post("/journey/goals", { ...goalForm, autoGenerateRoadmap: true });
      toast.success("Goal & starter roadmap created!");
      setShowNewGoal(false);
      setGoalForm({ title: "", description: "", templateId: "full-stack", targetDate: "" });
      setSelectedGoalId(res.data?.data?._id);
      loadJourney();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleGenerateRoadmap = async () => {
    if (!activeGoal) return;
    setGenerating(true);
    try {
      const res = await api.post("/journey/roadmaps/generate", { goalId: activeGoal._id });
      toast.success(res.data?.data?.isFallback ? "Roadmap generated from template." : "AI roadmap generated!");
      loadJourney();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setGenerating(false);
    }
  };

  const handleCreateSkill = async (e) => {
    e.preventDefault();
    if (!activeGoal) return;
    try {
      await api.post("/journey/skills", { ...skillForm, goalId: activeGoal._id });
      setShowNewSkill(false);
      setSkillForm({ title: "", stage: "Core", estimatedHours: 10 });
      toast.success("Skill added to tree.");
      loadJourney();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleOverrideStatus = async (skillId, status) => {
    try {
      await api.put(`/journey/skills/${skillId}`, { status, manualOverride: true });
      toast.success("Skill status updated.");
      await loadJourney();
      openSkill(skillId);
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleToggleMilestone = async (id) => {
    try {
      const res = await api.post(`/journey/milestones/${id}/toggle`);
      if (res.data?.data?.xpAwarded) toast.success(`Milestone reached! +${res.data.data.xpAwarded} XP`);
      loadJourney();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleDeleteGoal = async (id) => {
    if (!window.confirm("Delete this goal and its linked roadmap/skills?")) return;
    try {
      await api.delete(`/journey/goals/${id}`);
      toast.success("Goal removed.");
      setSelectedGoalId(null);
      loadJourney();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  return (
    <AppShell
      title="My Journey"
      subtitle="Goals, structured roadmaps, and your interactive skill tree"
      actions={
        <button onClick={() => setShowNewGoal(true)} className="bp-btn-primary text-xs py-2 px-3">
          <Plus className="w-3.5 h-3.5" /> New Goal
        </button>
      }
    >
      {loading ? (
        <div className="bp-card h-96 animate-pulse bg-surface-alt" />
      ) : (
        <div className="space-y-6">
          {/* Goals Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {overview.goals.map((g) => {
              const active = activeGoal && g._id === activeGoal._id;
              return (
                <button
                  key={g._id}
                  onClick={() => setSelectedGoalId(g._id)}
                  className={`bp-card p-5 text-left transition-all ${active ? "ring-2 ring-growth" : "hover:border-growth/50"}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-display font-bold text-ink">{g.title}</span>
                    <span className="bp-badge bg-surface-alt text-ink-muted capitalize">{g.status}</span>
                  </div>
                  <div className="mt-3 space-y-1.5">
                    <div className="flex justify-between text-xs text-ink-muted">
                      <span>Progress</span>
                      <span className="font-semibold text-growth">{g.progressPercent || 0}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-surface-alt overflow-hidden">
                      <div className="h-full bg-growth rounded-full transition-all" style={{ width: `${g.progressPercent || 0}%` }} />
                    </div>
                  </div>
                  {g.targetDate && (
                    <p className="text-[11px] text-ink-muted mt-2">Target: {new Date(g.targetDate).toLocaleDateString()}</p>
                  )}
                </button>
              );
            })}
            {overview.goals.length === 0 && (
              <div className="bp-card p-8 col-span-full text-center space-y-3">
                <p className="text-sm text-ink-muted">No learning goals yet. Create your first goal to generate an interactive skill tree.</p>
                <button onClick={() => setShowNewGoal(true)} className="bp-btn-primary text-xs">
                  <Plus className="w-4 h-4" /> Create Goal
                </button>
              </div>
            )}
          </div>

          {activeGoal && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Interactive React Flow Skill Tree */}
              <div className="lg:col-span-2 bp-card p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-bold text-ink">Skill Tree — {activeGoal.title}</h2>
                    <p className="text-xs text-ink-muted">Drag nodes to arrange · Click any node to view mastery evidence &amp; linked items</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-ink-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input value={skillSearch} onChange={(e) => setSkillSearch(e.target.value)} placeholder="Search skills…" className="bp-input py-1.5 pl-8 pr-2 text-xs w-36" />
                    </div>
                    <button onClick={() => setShowNewSkill(true)} className="bp-btn-secondary py-1.5 px-2.5 text-xs"><Plus className="w-3.5 h-3.5" /> Skill</button>
                    <button onClick={handleGenerateRoadmap} disabled={generating} className="bp-btn-accent py-1.5 px-3 text-xs">
                      <Sparkles className="w-3.5 h-3.5" /> {generating ? "Generating…" : "Generate Roadmap"}
                    </button>
                    <button onClick={() => handleDeleteGoal(activeGoal._id)} className="p-1.5 rounded-lg text-ink-muted hover:text-red-500" title="Delete goal">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="h-[460px] w-full rounded-xl border border-border overflow-hidden bg-surface-alt/40">
                  {nodes.length > 0 ? (
                    <ReactFlow
                      nodes={nodes}
                      edges={edges}
                      fitView
                      onNodeClick={(_, node) => openSkill(node.id)}
                      onNodeDragStop={handleNodeDragStop}
                    >
                      <Background gap={22} size={1} color="rgba(82,150,107,0.18)" />
                      <Controls />
                      <MiniMap zoomable pannable />
                    </ReactFlow>
                  ) : (
                    <div className="h-full flex flex-col items-center justify-center text-sm text-ink-muted gap-3">
                      <p>No skills in this goal yet.</p>
                      <button onClick={handleGenerateRoadmap} className="bp-btn-primary text-xs">Generate Starter Skills</button>
                    </div>
                  )}
                </div>
                <p className="text-[11px] text-ink-muted">
                  Mastery estimates combine quiz accuracy, difficulty, FSRS recall, and milestones. They are learning estimates, not certified exams.
                </p>
              </div>

              {/* Right Panel: Selected Skill Details or Milestones */}
              <div className="space-y-5">
                {selectedSkill ? (
                  <div className="bp-card p-5 space-y-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-growth">{selectedSkill.stage}</span>
                        <h3 className="font-display text-lg font-bold text-ink">{selectedSkill.title}</h3>
                      </div>
                      <button onClick={() => setSelectedSkill(null)} className="p-1 text-ink-muted hover:text-ink"><X className="w-4 h-4" /></button>
                    </div>
                    <p className="text-xs text-ink-muted">{selectedSkill.description || "Track evidence by completing milestones, quizzes, and spaced revision."}</p>

                    <div className="p-3.5 rounded-xl bg-surface-alt border border-border space-y-2 text-xs">
                      <div className="flex justify-between">
                        <span className="text-ink-muted">Mastery Estimate</span>
                        <span className="font-bold text-growth">
                          {selectedSkill.confidence === "insufficient" ? "Insufficient data" : `${selectedSkill.masteryEstimate}%`}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-ink-muted">Evidence Points</span>
                        <span className="font-semibold text-ink">{selectedSkill.evidenceCount || 0} ({selectedSkill.confidence})</span>
                      </div>
                    </div>

                    <div>
                      <label className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted block mb-1.5">Manual Status Override</label>
                      <select
                        value={selectedSkill.status}
                        onChange={(e) => handleOverrideStatus(selectedSkill._id, e.target.value)}
                        className="bp-input text-xs py-2"
                      >
                        {Object.entries(STATUS_META).map(([k, v]) => (
                          <option key={k} value={k}>{v.label}</option>
                        ))}
                      </select>
                    </div>

                    {selectedSkill.topics?.length > 0 && (
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted mb-1.5">Topics</p>
                        <div className="flex flex-wrap gap-1.5">
                          {selectedSkill.topics.map((t) => <span key={t} className="bp-badge bg-surface-alt border border-border text-ink">{t}</span>)}
                        </div>
                      </div>
                    )}

                    {selectedSkill.resources?.length > 0 && (
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted mb-1">Suggested Study Searches</p>
                        {selectedSkill.resources.map((r, i) => (
                          <p key={i} className="text-xs text-ink-muted bg-surface-alt p-2 rounded-lg mt-1">{r.label}</p>
                        ))}
                      </div>
                    )}

                    {skillDetails && (
                      <div className="pt-2 border-t border-border text-xs text-ink-muted flex justify-between">
                        <span>{skillDetails.tasks?.length || 0} linked tasks</span>
                        <span>{skillDetails.notes?.length || 0} notes</span>
                        <span>{skillDetails.attempts?.length || 0} quizzes</span>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="bp-card p-5 space-y-3">
                    <h3 className="font-display text-base font-bold flex items-center gap-1.5"><Flag className="w-4 h-4 text-growth" /> Milestones</h3>
                    {goalMilestones.length === 0 ? (
                      <p className="text-xs text-ink-muted">No milestones yet.</p>
                    ) : (
                      <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                        {goalMilestones.map((m) => (
                          <button
                            key={m._id}
                            onClick={() => handleToggleMilestone(m._id)}
                            className="w-full flex items-start gap-2.5 p-3 rounded-xl bg-surface-alt border border-border text-left hover:border-growth/40"
                          >
                            {m.isCompleted ? <CheckCircle2 className="w-4 h-4 text-growth shrink-0 mt-0.5" /> : <Circle className="w-4 h-4 text-ink-muted shrink-0 mt-0.5" />}
                            <span className={`text-xs font-medium ${m.isCompleted ? "line-through text-ink-muted" : "text-ink"}`}>{m.title}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* New Goal Modal */}
      {showNewGoal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-forest/50 backdrop-blur-xs">
          <form onSubmit={handleCreateGoal} className="bp-card w-full max-w-md p-6 space-y-4">
            <h2 className="font-display text-lg font-bold">Create Learning Goal</h2>
            <input required value={goalForm.title} onChange={(e) => setGoalForm({ ...goalForm, title: e.target.value })} className="bp-input" placeholder="Goal title (e.g., Master Backend Engineering)" />
            <textarea rows={2} value={goalForm.description} onChange={(e) => setGoalForm({ ...goalForm, description: e.target.value })} className="bp-input" placeholder="Optional description" />
            <select value={goalForm.templateId} onChange={(e) => setGoalForm({ ...goalForm, templateId: e.target.value })} className="bp-input">
              {overview.templates.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
            </select>
            <input type="date" value={goalForm.targetDate} onChange={(e) => setGoalForm({ ...goalForm, targetDate: e.target.value })} className="bp-input" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowNewGoal(false)} className="bp-btn-secondary">Cancel</button>
              <button type="submit" className="bp-btn-primary">Create Goal</button>
            </div>
          </form>
        </div>
      )}

      {/* New Skill Modal */}
      {showNewSkill && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-forest/50 backdrop-blur-xs">
          <form onSubmit={handleCreateSkill} className="bp-card w-full max-w-sm p-6 space-y-4">
            <h2 className="font-display text-lg font-bold">Add Skill Node</h2>
            <input required value={skillForm.title} onChange={(e) => setSkillForm({ ...skillForm, title: e.target.value })} className="bp-input" placeholder="Skill name" />
            <input value={skillForm.stage} onChange={(e) => setSkillForm({ ...skillForm, stage: e.target.value })} className="bp-input" placeholder="Stage (e.g., Core)" />
            <input type="number" min={1} max={200} value={skillForm.estimatedHours} onChange={(e) => setSkillForm({ ...skillForm, estimatedHours: Number(e.target.value) })} className="bp-input" placeholder="Estimated hours" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowNewSkill(false)} className="bp-btn-secondary">Cancel</button>
              <button type="submit" className="bp-btn-primary">Add Skill</button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
