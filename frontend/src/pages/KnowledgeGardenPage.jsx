import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  Sprout, BookOpen, FileText, Compass, Plus, Search, Grid, List, Pin,
  Trash2, RotateCcw, Copy, Sparkles, ExternalLink, Play, CheckCircle2,
  Circle, ArrowLeft, Link2, Layers, HelpCircle, Lightbulb, Wand2, Tag,
} from "lucide-react";
import { toast } from "sonner";
import AppShell from "../components/AppShell";
import RichEditor from "../components/RichEditor";
import { Badge, Button, Card, EmptyState, Modal, ProgressBar, Tabs } from "../components/ui";
import { useAuthStore } from "../lib/authStore";
import api, { getApiError } from "../lib/api";

const STAGE_META = {
  seed: { label: "Seed", color: "neutral", height: 22, leaves: 0 },
  sprout: { label: "Sprout", color: "accent", height: 34, leaves: 2 },
  plant: { label: "Plant", color: "growth", height: 48, leaves: 4 },
  growing: { label: "Growing", color: "growth", height: 62, leaves: 6 },
  tree: { label: "Tree", color: "growth", height: 78, leaves: 8 },
};

const TOPIC_STATUSES = [
  { id: "not_started", label: "Not Started" },
  { id: "learning", label: "Learning" },
  { id: "studied", label: "Studied" },
  { id: "needs_revision", label: "Needs Revision" },
  { id: "mastered", label: "Mastered" },
];

const SUBJECT_COLORS = ["#818CF8", "#34D399", "#38BDF8", "#FBBF24", "#F472B6", "#A78BFA"];

function MiniPlantSVG({ stage = "seed", color = "#34D399" }) {
  const m = STAGE_META[stage] || STAGE_META.seed;
  return (
    <svg viewBox="0 0 80 100" className="w-16 h-20 mx-auto" aria-hidden="true">
      <ellipse cx="40" cy="90" rx="22" ry="6" fill="rgb(var(--go-elevated))" />
      {stage === "seed" ? (
        <ellipse cx="40" cy="84" rx="7" ry="5" fill="#FBBF24" />
      ) : (
        <>
          <line x1="40" y1="88" x2="40" y2={88 - m.height} stroke="#34D399" strokeWidth="3.5" strokeLinecap="round" />
          {m.leaves >= 2 && (
            <>
              <path d={`M40 ${88 - m.height * 0.4} C24 ${88 - m.height * 0.55}, 24 ${88 - m.height * 0.25}, 40 ${88 - m.height * 0.35}`} fill={color} opacity="0.9" />
              <path d={`M40 ${88 - m.height * 0.45} C56 ${88 - m.height * 0.6}, 56 ${88 - m.height * 0.3}, 40 ${88 - m.height * 0.4}`} fill={color} opacity="0.85" />
            </>
          )}
          {m.leaves >= 4 && (
            <>
              <path d={`M40 ${88 - m.height * 0.7} C22 ${88 - m.height * 0.85}, 22 ${88 - m.height * 0.55}, 40 ${88 - m.height * 0.65}`} fill={color} />
              <path d={`M40 ${88 - m.height * 0.72} C58 ${88 - m.height * 0.87}, 58 ${88 - m.height * 0.57}, 40 ${88 - m.height * 0.67}`} fill={color} />
            </>
          )}
          {stage === "tree" && (
            <circle cx="40" cy={88 - m.height} r="18" fill={color} opacity="0.88" />
          )}
          {stage === "growing" && (
            <circle cx="40" cy={88 - m.height} r="11" fill={color} opacity="0.85" />
          )}
        </>
      )}
    </svg>
  );
}

export default function KnowledgeGardenPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { user, setAuth } = useAuthStore();

  const [tab, setTab] = useState(params.get("tab") || "subjects"); // subjects | notes | journey | garden
  const [subjects, setSubjects] = useState([]);
  const [topics, setTopics] = useState([]);
  const [notes, setNotes] = useState([]);
  const [goals, setGoals] = useState([]);
  const [gardenData, setGardenData] = useState({ subjects: [], topics: [], stageCounts: {} });
  const [viewMode, setViewMode] = useState("grid");
  const [search, setSearch] = useState("");
  const [showTrash, setShowTrash] = useState(false);

  // Selected subject workspace
  const [activeSubjectId, setActiveSubjectId] = useState(params.get("subject") || null);
  const [workspace, setWorkspace] = useState(null);

  // Modals
  const [subjectModal, setSubjectModal] = useState(false);
  const [subjectForm, setSubjectForm] = useState({ name: "", description: "", color: "#818CF8", syllabusText: "", goalHours: 20 });
  const [topicModal, setTopicModal] = useState(false);
  const [topicForm, setTopicForm] = useState({ title: "", description: "", difficulty: "medium", priority: "medium", estimatedMinutes: 60 });
  const [resourceModal, setResourceModal] = useState(false);
  const [resourceForm, setResourceForm] = useState({ title: "", url: "", type: "article", notes: "" });
  const [goalModal, setGoalModal] = useState(false);
  const [goalForm, setGoalForm] = useState({ title: "", subjectId: "", targetDate: "", topicsText: "" });

  // Active note editing + autosave
  const [activeNote, setActiveNote] = useState(null);
  const [noteTitle, setNoteTitle] = useState("");
  const [noteContent, setNoteContent] = useState("");
  const [noteTags, setNoteTags] = useState("");
  const [noteSubjectId, setNoteSubjectId] = useState("");
  const [noteTopicId, setNoteTopicId] = useState("");
  const [saveStatus, setSaveStatus] = useState("saved");
  const saveTimerRef = useRef(null);

  // Growth AI panel
  const [aiOpen, setAiOpen] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState(null);

  const loadAll = useCallback(async () => {
    try {
      const [sRes, tpRes, nRes, gRes, gdRes] = await Promise.all([
        api.get("/knowledge/subjects"),
        api.get("/knowledge/topics"),
        api.get("/notes", { params: { trash: showTrash ? "true" : "false" } }),
        api.get("/journey"),
        api.get("/knowledge/garden"),
      ]);
      setSubjects(sRes.data?.data || []);
      setTopics(tpRes.data?.data || []);
      setNotes(Array.isArray(nRes.data) ? nRes.data : []);
      setGoals(gRes.data?.data || []);
      setGardenData(gdRes.data?.data || { subjects: [], topics: [], stageCounts: {} });
    } catch (err) {
      toast.error(getApiError(err));
    }
  }, [showTrash]);

  const loadWorkspace = useCallback(async (sid) => {
    if (!sid) { setWorkspace(null); return; }
    try {
      const res = await api.get(`/knowledge/subjects/${sid}`);
      setWorkspace(res.data?.data || null);
    } catch {
      setWorkspace(null);
    }
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);
  useEffect(() => { loadWorkspace(activeSubjectId); }, [activeSubjectId, loadWorkspace]);

  useEffect(() => {
    const newParam = params.get("new");
    if (newParam === "subject") {
      setSubjectModal(true);
      params.delete("new");
      setParams(params, { replace: true });
    } else if (newParam === "1" && params.get("tab") === "notes") {
      handleCreateNote();
      params.delete("new");
      setParams(params, { replace: true });
    }
    const noteId = params.get("note");
    if (noteId && notes.length > 0) {
      const found = notes.find((n) => n._id === noteId);
      if (found) selectNote(found);
    }
  }, [params, notes.length]);

  const selectNote = (note) => {
    setActiveNote(note);
    setNoteTitle(note.title || "");
    setNoteContent(note.content || "");
    setNoteTags((note.tags || []).join(", "));
    setNoteSubjectId(note.subjectId?._id || note.subjectId || "");
    setNoteTopicId(note.topicId?._id || note.topicId || "");
    setSaveStatus("saved");
    setAiResult(null);
  };

  const handleCreateNote = async (presetSubjectId = "", presetTopicId = "") => {
    try {
      const { data } = await api.post("/notes", {
        title: "Untitled Note",
        content: "",
        subjectId: presetSubjectId || activeSubjectId || null,
        topicId: presetTopicId || null,
      });
      setTab("notes");
      setShowTrash(false);
      await loadAll();
      selectNote(data);
      toast.success("New note created.");
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const persistNote = useCallback(async (noteId, patch) => {
    if (!noteId) return;
    setSaveStatus("saving");
    try {
      const { data } = await api.put(`/notes/${noteId}`, patch);
      setActiveNote(data);
      setSaveStatus("saved");
      setNotes((prev) => prev.map((n) => (n._id === data._id ? data : n)));
    } catch (err) {
      if (err?.response?.status === 409) {
        setSaveStatus("conflict");
        toast.error("Note changed in another tab. Please reload.");
      } else {
        setSaveStatus("unsaved");
      }
    }
  }, []);

  const scheduleAutosave = (nextTitle, nextContent, nextTags, nextSubj, nextTopic) => {
    if (!activeNote) return;
    setSaveStatus("saving");
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      persistNote(activeNote._id, {
        title: nextTitle,
        content: nextContent,
        tags: nextTags.split(",").map((t) => t.trim()).filter(Boolean),
        subjectId: nextSubj || null,
        topicId: nextTopic || null,
        expectedVersion: activeNote.version,
      });
    }, 800);
  };

  const handleCreateSubject = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post("/knowledge/subjects", subjectForm);
      toast.success(`Subject "${data.data.name}" created.`);
      setSubjectModal(false);
      setSubjectForm({ name: "", description: "", color: "#818CF8", syllabusText: "", goalHours: 20 });
      loadAll();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleCreateTopic = async (e) => {
    e.preventDefault();
    if (!activeSubjectId) return;
    try {
      await api.post("/knowledge/topics", { ...topicForm, subjectId: activeSubjectId });
      toast.success("Topic added.");
      setTopicModal(false);
      setTopicForm({ title: "", description: "", difficulty: "medium", priority: "medium", estimatedMinutes: 60 });
      loadWorkspace(activeSubjectId);
      loadAll();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const updateTopicStatus = async (topicId, status) => {
    try {
      await api.put(`/knowledge/topics/${topicId}`, { status });
      loadWorkspace(activeSubjectId);
      loadAll();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleAddResource = async (e) => {
    e.preventDefault();
    try {
      await api.post("/knowledge/resources", { ...resourceForm, subjectId: activeSubjectId || null });
      toast.success("Resource saved.");
      setResourceModal(false);
      setResourceForm({ title: "", url: "", type: "article", notes: "" });
      loadWorkspace(activeSubjectId);
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleCreateGoal = async (e) => {
    e.preventDefault();
    try {
      const topicList = goalForm.topicsText.split("\n").map((t) => t.trim()).filter(Boolean);
      await api.post("/journey", {
        title: goalForm.title,
        subjectId: goalForm.subjectId || null,
        targetDate: goalForm.targetDate || null,
        topics: topicList,
      });
      toast.success("Learning goal & roadmap created!");
      setGoalModal(false);
      setGoalForm({ title: "", subjectId: "", targetDate: "", topicsText: "" });
      loadAll();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  // Growth AI consent check & runner
  const ensureAiConsent = async () => {
    if (user?.aiConsent) return true;
    const ok = window.confirm(
      "Growth AI sends the text of this note to the configured external AI provider (e.g. Google Gemini) to generate your result. Core features work without AI. Allow Growth AI processing?"
    );
    if (!ok) return false;
    try {
      const { data } = await api.put("/auth/profile", { aiConsent: true });
      setAuth(data.user || { ...user, aiConsent: true });
      return true;
    } catch {
      return false;
    }
  };

  const runGrowthAI = async (action) => {
    if (!activeNote) return;
    if (!(await ensureAiConsent())) return;
    setAiLoading(true);
    setAiOpen(true);
    setAiResult(null);
    try {
      const { data } = await api.post(`/ai/${action}/${activeNote._id}`);
      setAiResult({ action, ...data });
    } catch (err) {
      toast.error(getApiError(err, "Growth AI request failed."));
    } finally {
      setAiLoading(false);
    }
  };

  const saveGeneratedFlashcards = async () => {
    if (!aiResult?.flashcards?.length) return;
    try {
      for (const fc of aiResult.flashcards) {
        await api.post("/revision/cards", {
          front: fc.front,
          back: fc.back,
          subjectId: noteSubjectId || null,
          topicId: noteTopicId || null,
          noteId: activeNote?._id || null,
          source: "ai",
        });
      }
      toast.success(`Saved ${aiResult.flashcards.length} flashcards to Revision Hub!`);
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const saveGeneratedQuiz = async () => {
    if (!aiResult?.questions?.length) return;
    try {
      await api.post("/revision/quizzes", {
        title: `Quiz: ${noteTitle || "Study Note"}`,
        subjectId: noteSubjectId || null,
        topicId: noteTopicId || null,
        noteId: activeNote?._id || null,
        questions: aiResult.questions,
        isAIGenerated: true,
        source: "note",
      });
      toast.success("Quiz saved to Revision Hub!");
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const suggestAIRoadmap = async () => {
    if (!goalForm.title.trim()) {
      toast.error("Enter a learning goal title first.");
      return;
    }
    if (!(await ensureAiConsent())) return;
    try {
      toast.info("Growth AI is drafting your roadmap...");
      const { data } = await api.post("/ai/suggest-roadmap", { goalTitle: goalForm.title, weeks: 6 });
      const lines = (data.roadmap?.stages || []).flatMap((s) => s.topics || []);
      setGoalForm((g) => ({ ...g, topicsText: lines.join("\n") }));
      toast.success(data.isFallback ? "Suggested template roadmap (local fallback)." : "AI roadmap drafted! Review before saving.");
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const filteredNotes = notes.filter((n) =>
    !search.trim() || n.title.toLowerCase().includes(search.toLowerCase()) || (n.plainText || "").toLowerCase().includes(search.toLowerCase())
  );

  return (
    <AppShell
      title="Knowledge Garden"
      subtitle="Subjects, chapters, rich notes, resources, Learning Journey, and visual growth."
      actions={
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => setSubjectModal(true)}>
            <Plus className="w-3.5 h-3.5" /> Subject
          </Button>
          <Button variant="primary" size="sm" onClick={() => handleCreateNote()}>
            <FileText className="w-3.5 h-3.5" /> New Note
          </Button>
        </div>
      }
    >
      <Tabs
        active={tab}
        onChange={(t) => { setTab(t); if (t !== "subjects") setActiveSubjectId(null); }}
        tabs={[
          { id: "subjects", label: "Subjects", icon: BookOpen },
          { id: "notes", label: "Notes", icon: FileText },
          { id: "journey", label: "Learning Journey", icon: Compass },
          { id: "garden", label: "My Garden", icon: Sprout },
        ]}
      />

      {/* SUBJECT LIBRARY OR WORKSPACE */}
      {tab === "subjects" && !activeSubjectId && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input className="go-input pl-8 !py-1.5 !text-xs w-56" placeholder="Search subjects..." value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <div className="flex items-center gap-1 border border-border rounded-lg p-0.5 bg-surface">
              <button onClick={() => setViewMode("grid")} aria-label="Grid view" className={`p-1.5 rounded ${viewMode === "grid" ? "bg-elevated text-ink" : "text-muted"}`}><Grid className="w-3.5 h-3.5" /></button>
              <button onClick={() => setViewMode("list")} aria-label="List view" className={`p-1.5 rounded ${viewMode === "list" ? "bg-elevated text-ink" : "text-muted"}`}><List className="w-3.5 h-3.5" /></button>
            </div>
          </div>

          {subjects.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title="No subjects yet"
              description="Create your first subject (e.g., Data Structures, Organic Chemistry) to organize topics, notes, and exams."
              action={<Button onClick={() => setSubjectModal(true)}><Plus className="w-4 h-4" /> Create Subject</Button>}
            />
          ) : (
            <div className={viewMode === "grid" ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4" : "space-y-2.5"}>
              {subjects
                .filter((s) => !search.trim() || s.name.toLowerCase().includes(search.toLowerCase()))
                .map((sub) => (
                  <Card
                    key={sub._id}
                    className="p-5 space-y-3 cursor-pointer hover:border-muted/60 transition-colors"
                    onClick={() => setActiveSubjectId(sub._id)}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-3 h-3 rounded-full shrink-0" style={{ background: sub.color || "#818CF8" }} />
                        <h3 className="text-sm font-semibold text-ink truncate">{sub.name}</h3>
                      </div>
                      <Badge color="growth">{STAGE_META[sub.stats?.gardenStatus || "seed"]?.label}</Badge>
                    </div>
                    {sub.description && <p className="text-xs text-muted line-clamp-2">{sub.description}</p>}
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-[11px] text-muted">
                        <span>Topics completed</span>
                        <span>{sub.stats?.completedTopics || 0} / {sub.stats?.totalTopics || 0}</span>
                      </div>
                      <ProgressBar value={sub.stats?.completionPercent || 0} color="bg-growth" />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-muted pt-1 border-t border-border/60">
                      <span>{sub.stats?.notesCount || 0} notes</span>
                      <span>{sub.stats?.studyMinutes || 0}m studied</span>
                      <span>{sub.stats?.pendingRevisions || 0} due</span>
                    </div>
                  </Card>
                ))}
            </div>
          )}
        </div>
      )}

      {/* SUBJECT WORKSPACE */}
      {tab === "subjects" && activeSubjectId && workspace && (
        <div className="space-y-4">
          <button onClick={() => setActiveSubjectId(null)} className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-ink">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Subjects
          </button>

          <Card className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full" style={{ background: workspace.subject.color }} />
                <h2 className="text-lg font-semibold text-ink">{workspace.subject.name}</h2>
              </div>
              {workspace.subject.description && <p className="text-xs text-muted">{workspace.subject.description}</p>}
              <div className="flex items-center gap-3 text-xs text-muted pt-1">
                <span>{workspace.stats.completedTopics}/{workspace.stats.totalTopics} topics ({workspace.stats.syllabusPercent}%)</span>
                <span>{workspace.stats.studyMinutes}m studied</span>
                <span>{workspace.notes.length} notes</span>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <Button size="sm" variant="secondary" onClick={() => setTopicModal(true)}><Plus className="w-3.5 h-3.5" /> Topic</Button>
              <Button size="sm" variant="secondary" onClick={() => setResourceModal(true)}><Link2 className="w-3.5 h-3.5" /> Resource</Button>
              <Button size="sm" variant="primary" onClick={() => handleCreateNote(workspace.subject._id)}><FileText className="w-3.5 h-3.5" /> Note</Button>
              <Button size="sm" variant="growth" onClick={() => navigate(`/focus?subject=${workspace.subject._id}`)}><Play className="w-3.5 h-3.5" /> Focus</Button>
            </div>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Topics List */}
            <Card className="lg:col-span-7 p-5 space-y-3">
              <h3 className="text-sm font-semibold text-ink">Chapters & Topics</h3>
              {workspace.topics.length === 0 ? (
                <p className="text-xs text-muted">No topics added yet. Break your syllabus into chapters or topics.</p>
              ) : (
                <div className="space-y-2">
                  {workspace.topics.map((tp) => (
                    <div key={tp._id} className="p-3 rounded-lg bg-bg border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-medium text-ink truncate">{tp.title}</span>
                          <Badge color="growth">{STAGE_META[tp.gardenStage || "seed"]?.label}</Badge>
                        </div>
                        <div className="text-[11px] text-muted mt-0.5">
                          Difficulty: {tp.difficulty} • Mastery est: {tp.masteryConfidence === "insufficient" ? "Not enough evidence" : `${tp.masteryEstimate}% (${tp.masteryConfidence})`}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <select className="go-input !py-1 !px-2 !text-[11px] w-auto" value={tp.status} onChange={(e) => updateTopicStatus(tp._id, e.target.value)}>
                          {TOPIC_STATUSES.map((st) => <option key={st.id} value={st.id}>{st.label}</option>)}
                        </select>
                        <Button size="sm" variant="ghost" title="Start Focus" onClick={() => navigate(`/focus?subject=${workspace.subject._id}&topic=${tp._id}`)}>
                          <Play className="w-3 h-3 text-growth" />
                        </Button>
                        <Button size="sm" variant="ghost" title="Create Note" onClick={() => handleCreateNote(workspace.subject._id, tp._id)}>
                          <FileText className="w-3 h-3" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            {/* Right: Notes & Resources */}
            <div className="lg:col-span-5 space-y-4">
              <Card className="p-4 space-y-2.5">
                <h3 className="text-sm font-semibold text-ink">Notes</h3>
                {workspace.notes.length === 0 ? (
                  <p className="text-xs text-muted">No notes for this subject yet.</p>
                ) : (
                  workspace.notes.map((n) => (
                    <button key={n._id} onClick={() => { setTab("notes"); selectNote(n); }} className="w-full text-left p-2.5 rounded-lg bg-bg border border-border hover:bg-elevated text-xs font-medium text-ink truncate">
                      {n.title}
                    </button>
                  ))
                )}
              </Card>

              <Card className="p-4 space-y-2.5">
                <h3 className="text-sm font-semibold text-ink">Learning Resources</h3>
                {workspace.resources.length === 0 ? (
                  <p className="text-xs text-muted">Save YouTube videos, docs, articles, or practice links here.</p>
                ) : (
                  workspace.resources.map((r) => (
                    <div key={r._id} className="p-2.5 rounded-lg bg-bg border border-border flex items-center justify-between gap-2 text-xs">
                      <a href={r.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-accent hover:underline truncate">
                        <ExternalLink className="w-3 h-3 shrink-0" /> {r.title}
                      </a>
                      <Badge color="neutral">{r.type}</Badge>
                    </div>
                  ))
                )}
              </Card>
            </div>
          </div>
        </div>
      )}

      {/* NOTES EDITOR */}
      {tab === "notes" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Note List Sidebar */}
          <Card className="lg:col-span-4 xl:col-span-3 p-3 space-y-3 max-h-[75vh] flex flex-col">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input className="go-input pl-8 !py-1.5 !text-xs" placeholder="Search notes..." value={search} onChange={(e) => setSearch(e.target.value)} />
              </div>
              <Button variant={showTrash ? "danger" : "secondary"} size="sm" title="Trash" onClick={() => setShowTrash((v) => !v)}>
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-1.5">
              {filteredNotes.length === 0 ? (
                <p className="text-xs text-muted text-center py-6">{showTrash ? "Trash is empty." : "No notes yet."}</p>
              ) : (
                filteredNotes.map((n) => (
                  <div
                    key={n._id}
                    onClick={() => selectNote(n)}
                    className={`p-2.5 rounded-lg border cursor-pointer transition-colors ${
                      activeNote?._id === n._id ? "bg-elevated border-accent" : "bg-bg/50 border-border hover:bg-elevated/60"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-medium text-ink truncate">{n.title}</span>
                      {n.isPinned && <Pin className="w-3 h-3 text-accent shrink-0" />}
                    </div>
                    <div className="text-[11px] text-muted truncate mt-0.5">{n.subjectId?.name || "Unsorted"}</div>
                  </div>
                ))
              )}
            </div>
          </Card>

          {/* Note Editor Canvas */}
          <div className="lg:col-span-8 xl:col-span-9 space-y-3">
            {!activeNote ? (
              <EmptyState
                icon={FileText}
                title="Select or create a note"
                description="Write structured notes with code blocks, checklists, math formulas, autosave, PDF export, and optional Growth AI."
                action={<Button onClick={() => handleCreateNote()}><Plus className="w-4 h-4" /> New Note</Button>}
              />
            ) : (
              <>
                <Card className="p-4 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <input
                      className="bg-transparent text-lg font-semibold text-ink focus:outline-none flex-1"
                      value={noteTitle}
                      onChange={(e) => {
                        setNoteTitle(e.target.value);
                        scheduleAutosave(e.target.value, noteContent, noteTags, noteSubjectId, noteTopicId);
                      }}
                      placeholder="Note title..."
                    />
                    <div className="flex items-center gap-1 flex-wrap">
                      {showTrash ? (
                        <>
                          <Button size="sm" variant="secondary" onClick={async () => { await api.post(`/notes/${activeNote._id}/restore`); setActiveNote(null); loadAll(); }}>
                            <RotateCcw className="w-3.5 h-3.5" /> Restore
                          </Button>
                          <Button size="sm" variant="danger" onClick={async () => { if (!window.confirm("Permanently delete?")) return; await api.delete(`/notes/${activeNote._id}?permanent=true`); setActiveNote(null); loadAll(); }}>
                            Delete Forever
                          </Button>
                        </>
                      ) : (
                        <>
                          <Button size="sm" variant="ghost" title="Pin" onClick={() => persistNote(activeNote._id, { isPinned: !activeNote.isPinned })}><Pin className={`w-3.5 h-3.5 ${activeNote.isPinned ? "text-accent" : ""}`} /></Button>
                          <Button size="sm" variant="ghost" title="Duplicate" onClick={async () => { const { data } = await api.post(`/notes/${activeNote._id}/duplicate`); await loadAll(); selectNote(data); }}><Copy className="w-3.5 h-3.5" /></Button>
                          <Button size="sm" variant="ghost" title="Move to Trash" onClick={async () => { await api.delete(`/notes/${activeNote._id}`); setActiveNote(null); loadAll(); toast.info("Moved to Trash."); }}><Trash2 className="w-3.5 h-3.5 text-danger" /></Button>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <select className="go-input !py-1.5 !text-xs" value={noteSubjectId} onChange={(e) => { setNoteSubjectId(e.target.value); setNoteTopicId(""); scheduleAutosave(noteTitle, noteContent, noteTags, e.target.value, ""); }}>
                      <option value="">Unsorted Subject</option>
                      {subjects.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
                    </select>
                    <select className="go-input !py-1.5 !text-xs" value={noteTopicId} onChange={(e) => { setNoteTopicId(e.target.value); scheduleAutosave(noteTitle, noteContent, noteTags, noteSubjectId, e.target.value); }}>
                      <option value="">No specific topic</option>
                      {topics.filter((t) => !noteSubjectId || t.subjectId === noteSubjectId).map((t) => <option key={t._id} value={t._id}>{t.title}</option>)}
                    </select>
                    <div className="relative">
                      <Tag className="w-3 h-3 text-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input className="go-input pl-7 !py-1.5 !text-xs" placeholder="tags, comma, separated" value={noteTags} onChange={(e) => { setNoteTags(e.target.value); scheduleAutosave(noteTitle, noteContent, e.target.value, noteSubjectId, noteTopicId); }} />
                    </div>
                  </div>
                </Card>

                {/* Growth AI Action Bar */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[11px] font-medium text-growth inline-flex items-center gap-1 mr-1">
                    <Sparkles className="w-3.5 h-3.5" /> Growth AI:
                  </span>
                  <Button size="sm" variant="secondary" onClick={() => runGrowthAI("summarize")}>Summarize</Button>
                  <Button size="sm" variant="secondary" onClick={() => runGrowthAI("explain")}><Lightbulb className="w-3 h-3" /> Explain</Button>
                  <Button size="sm" variant="secondary" onClick={() => runGrowthAI("improve")}><Wand2 className="w-3 h-3" /> Improve</Button>
                  <Button size="sm" variant="secondary" onClick={() => runGrowthAI("concepts")}>Key Concepts</Button>
                  <Button size="sm" variant="secondary" onClick={() => runGrowthAI("generate-flashcards")}><Layers className="w-3 h-3" /> Flashcards</Button>
                  <Button size="sm" variant="secondary" onClick={() => runGrowthAI("generate-quiz")}><HelpCircle className="w-3 h-3" /> Quiz</Button>
                </div>

                {aiOpen && (
                  <Card className="p-4 space-y-3 border-accent/40">
                    <div className="flex items-center justify-between">
                      <div className="text-xs font-semibold text-accent inline-flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5" /> Growth AI Assistant
                        {aiResult?.isFallback && <Badge color="warning">Local Fallback</Badge>}
                      </div>
                      <button onClick={() => setAiOpen(false)} className="text-xs text-muted hover:text-ink">Close</button>
                    </div>
                    {aiLoading ? (
                      <p className="text-xs text-muted">Analyzing your note...</p>
                    ) : aiResult?.summary ? (
                      <pre className="text-xs text-ink whitespace-pre-wrap font-sans leading-relaxed">{aiResult.summary}</pre>
                    ) : aiResult?.explanation ? (
                      <pre className="text-xs text-ink whitespace-pre-wrap font-sans leading-relaxed">{aiResult.explanation}</pre>
                    ) : aiResult?.improved ? (
                      <pre className="text-xs text-ink whitespace-pre-wrap font-sans leading-relaxed">{aiResult.improved}</pre>
                    ) : aiResult?.concepts ? (
                      <div className="flex flex-wrap gap-1.5">{aiResult.concepts.map((c) => <Badge key={c} color="accent">{c}</Badge>)}</div>
                    ) : aiResult?.flashcards ? (
                      <div className="space-y-2">
                        {aiResult.flashcards.map((fc, i) => (
                          <div key={i} className="p-2.5 rounded-lg bg-bg border border-border text-xs">
                            <div className="font-medium text-ink">Q: {fc.front}</div>
                            <div className="text-muted mt-1">A: {fc.back}</div>
                          </div>
                        ))}
                        <Button size="sm" variant="growth" onClick={saveGeneratedFlashcards}>Save {aiResult.flashcards.length} Cards to Revision Hub</Button>
                      </div>
                    ) : aiResult?.questions ? (
                      <div className="space-y-2">
                        {aiResult.questions.map((q, i) => (
                          <div key={i} className="p-2.5 rounded-lg bg-bg border border-border text-xs">
                            <div className="font-medium text-ink">{i + 1}. {q.prompt}</div>
                            <div className="text-muted mt-1">
                              Answer: {q.type === "short_answer" ? (q.answer || q.sampleAnswer || q.explanation) : (q.options?.[q.correctIndex] || q.answer || q.sampleAnswer)}
                            </div>
                          </div>
                        ))}
                        <Button size="sm" variant="growth" onClick={saveGeneratedQuiz}>Save Quiz to Revision Hub</Button>
                      </div>
                    ) : null}
                  </Card>
                )}

                <RichEditor
                  title={noteTitle}
                  content={noteContent}
                  saveStatus={saveStatus}
                  onChange={(html) => {
                    setNoteContent(html);
                    scheduleAutosave(noteTitle, html, noteTags, noteSubjectId, noteTopicId);
                  }}
                />
              </>
            )}
          </div>
        </div>
      )}

      {/* LEARNING JOURNEY */}
      {tab === "journey" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted">Define learning goals and structured roadmaps connected directly to your subjects and topics.</p>
            <Button size="sm" onClick={() => setGoalModal(true)}><Plus className="w-3.5 h-3.5" /> New Learning Goal</Button>
          </div>
          {goals.length === 0 ? (
            <EmptyState icon={Compass} title="No learning goals yet" description="Create a custom roadmap or use optional Growth AI suggestions to break a big goal into topics." action={<Button onClick={() => setGoalModal(true)}>Create Goal</Button>} />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {goals.map((g) => (
                <Card key={g._id} className="p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-ink">{g.title}</h3>
                      <div className="text-[11px] text-muted mt-0.5">
                        {g.subjectId?.name || "General"}{g.targetDate ? ` • Target: ${g.targetDate.slice(0, 10)}` : ""}
                      </div>
                    </div>
                    <button onClick={async () => { await api.delete(`/journey/${g._id}`); loadAll(); }} className="text-muted hover:text-danger"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                  <ProgressBar value={g.progressPercent || 0} color="bg-growth" />
                  {(g.topics || []).length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      {g.topics.map((tp) => (
                        <div key={tp._id} className="flex items-center justify-between text-xs">
                          <span className="flex items-center gap-1.5 text-ink">
                            {["studied", "mastered"].includes(tp.status) ? <CheckCircle2 className="w-3.5 h-3.5 text-growth" /> : <Circle className="w-3.5 h-3.5 text-muted" />}
                            {tp.title}
                          </span>
                          <Badge color="neutral">{tp.status.replace("_", " ")}</Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* MY GARDEN VISUALIZATION */}
      {tab === "garden" && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {["seed", "sprout", "plant", "growing", "tree"].map((st) => (
              <Card key={st} className="p-3 text-center">
                <div className="text-lg font-semibold text-ink">{gardenData.stageCounts?.[st] || 0}</div>
                <div className="text-[11px] text-muted">{STAGE_META[st].label}</div>
              </Card>
            ))}
          </div>
          {gardenData.topics.length === 0 ? (
            <EmptyState icon={Sprout} title="Your garden is ready to plant" description="Create Subjects and Topics — each topic grows gently from Seed to Tree as you study, revise, and practice." />
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
              {gardenData.topics.map((tp) => {
                const subj = gardenData.subjects.find((s) => s._id === tp.subjectId);
                return (
                  <Card key={tp._id} className="p-4 text-center space-y-1.5">
                    <MiniPlantSVG stage={tp.gardenStage || "seed"} color={subj?.color || "#34D399"} />
                    <div className="text-xs font-medium text-ink truncate">{tp.title}</div>
                    <div className="text-[10px] text-muted truncate">{subj?.name || "Subject"}</div>
                    <Badge color="growth">{STAGE_META[tp.gardenStage || "seed"]?.label}</Badge>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* MODALS */}
      <Modal open={subjectModal} onClose={() => setSubjectModal(false)} title="Create Subject">
        <form onSubmit={handleCreateSubject} className="space-y-4">
          <div>
            <label className="go-label">Subject Name</label>
            <input className="go-input" required placeholder="e.g., Data Structures & Algorithms" value={subjectForm.name} onChange={(e) => setSubjectForm({ ...subjectForm, name: e.target.value })} />
          </div>
          <div>
            <label className="go-label">Description</label>
            <textarea className="go-input min-h-[65px]" value={subjectForm.description} onChange={(e) => setSubjectForm({ ...subjectForm, description: e.target.value })} />
          </div>
          <div>
            <label className="go-label">Color</label>
            <div className="flex gap-2">
              {SUBJECT_COLORS.map((c) => (
                <button key={c} type="button" onClick={() => setSubjectForm({ ...subjectForm, color: c })} className={`w-7 h-7 rounded-full border-2 ${subjectForm.color === c ? "border-ink scale-110" : "border-transparent"}`} style={{ background: c }} />
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setSubjectModal(false)}>Cancel</Button>
            <Button type="submit">Create Subject</Button>
          </div>
        </form>
      </Modal>

      <Modal open={topicModal} onClose={() => setTopicModal(false)} title="Add Chapter / Topic">
        <form onSubmit={handleCreateTopic} className="space-y-4">
          <div>
            <label className="go-label">Topic Title</label>
            <input className="go-input" required placeholder="e.g., Linked Lists" value={topicForm.title} onChange={(e) => setTopicForm({ ...topicForm, title: e.target.value })} />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="go-label">Difficulty</label>
              <select className="go-input" value={topicForm.difficulty} onChange={(e) => setTopicForm({ ...topicForm, difficulty: e.target.value })}>
                <option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option>
              </select>
            </div>
            <div>
              <label className="go-label">Priority</label>
              <select className="go-input" value={topicForm.priority} onChange={(e) => setTopicForm({ ...topicForm, priority: e.target.value })}>
                <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option>
              </select>
            </div>
            <div>
              <label className="go-label">Est. Mins</label>
              <input type="number" className="go-input" value={topicForm.estimatedMinutes} onChange={(e) => setTopicForm({ ...topicForm, estimatedMinutes: e.target.value })} />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setTopicModal(false)}>Cancel</Button>
            <Button type="submit">Add Topic</Button>
          </div>
        </form>
      </Modal>

      <Modal open={resourceModal} onClose={() => setResourceModal(false)} title="Save Learning Resource">
        <form onSubmit={handleAddResource} className="space-y-4">
          <div><label className="go-label">Title</label><input className="go-input" required value={resourceForm.title} onChange={(e) => setResourceForm({ ...resourceForm, title: e.target.value })} placeholder="e.g., MIT 6.006 Lecture 4" /></div>
          <div><label className="go-label">URL</label><input type="url" className="go-input" required value={resourceForm.url} onChange={(e) => setResourceForm({ ...resourceForm, url: e.target.value })} placeholder="https://..." /></div>
          <div>
            <label className="go-label">Type</label>
            <select className="go-input" value={resourceForm.type} onChange={(e) => setResourceForm({ ...resourceForm, type: e.target.value })}>
              <option value="youtube">YouTube</option><option value="article">Article</option><option value="documentation">Documentation</option><option value="pdf">PDF Link</option><option value="practice">Practice Problem</option>
            </select>
          </div>
          <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setResourceModal(false)}>Cancel</Button><Button type="submit">Save Resource</Button></div>
        </form>
      </Modal>

      <Modal open={goalModal} onClose={() => setGoalModal(false)} title="Create Learning Goal & Roadmap">
        <form onSubmit={handleCreateGoal} className="space-y-4">
          <div>
            <label className="go-label">Goal Title</label>
            <input className="go-input" required placeholder="e.g., Master Graph Algorithms" value={goalForm.title} onChange={(e) => setGoalForm({ ...goalForm, title: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="go-label">Link Subject (required for auto topics)</label>
              <select className="go-input" value={goalForm.subjectId} onChange={(e) => setGoalForm({ ...goalForm, subjectId: e.target.value })}>
                <option value="">Optional</option>
                {subjects.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="go-label">Target Date</label>
              <input type="date" className="go-input" value={goalForm.targetDate} onChange={(e) => setGoalForm({ ...goalForm, targetDate: e.target.value })} />
            </div>
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-medium text-muted">Roadmap Topics (one per line)</label>
              <Button type="button" size="sm" variant="ghost" onClick={suggestAIRoadmap}><Sparkles className="w-3 h-3 text-growth" /> Suggest with Growth AI</Button>
            </div>
            <textarea className="go-input min-h-[110px] font-mono text-xs" value={goalForm.topicsText} onChange={(e) => setGoalForm({ ...goalForm, topicsText: e.target.value })} placeholder={"BFS & DFS\nShortest Paths (Dijkstra)\nMinimum Spanning Trees"} />
          </div>
          <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setGoalModal(false)}>Cancel</Button><Button type="submit" variant="growth">Save Goal</Button></div>
        </form>
      </Modal>
    </AppShell>
  );
}
