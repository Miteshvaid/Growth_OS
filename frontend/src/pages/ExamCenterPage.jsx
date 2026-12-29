import { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import {
  GraduationCap, Plus, Sparkles, CheckCircle2, Circle, AlertTriangle,
  Trash2, Calendar, Check,
} from "lucide-react";
import { toast } from "sonner";
import AppShell from "../components/AppShell";
import { Badge, Button, Card, EmptyState, Modal, ProgressBar } from "../components/ui";
import api, { getApiError } from "../lib/api";

export default function ExamCenterPage() {
  const [params, setParams] = useSearchParams();
  const [exams, setExams] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    name: "",
    subjectId: "",
    examDate: "",
    dailyAvailableMinutes: 120,
    reservedRevisionDays: 2,
    importSubjectTopics: true,
    syllabusText: "",
  });

  const loadAll = useCallback(async () => {
    try {
      const [eRes, sRes] = await Promise.all([api.get("/exams"), api.get("/knowledge/subjects")]);
      const list = eRes.data?.data || [];
      setExams(list);
      setSubjects(sRes.data?.data || []);
      if (list.length > 0 && !selectedId) setSelectedId(list[0]._id);
    } catch (err) {
      toast.error(getApiError(err));
    }
  }, [selectedId]);

  const loadDetail = useCallback(async (id) => {
    if (!id) { setDetail(null); return; }
    try {
      const res = await api.get(`/exams/${id}`);
      setDetail(res.data?.data || null);
    } catch {
      setDetail(null);
    }
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);
  useEffect(() => { loadDetail(selectedId); }, [selectedId, loadDetail]);

  useEffect(() => {
    if (params.get("new") === "1") {
      setModalOpen(true);
      params.delete("new");
      setParams(params, { replace: true });
    }
  }, [params, setParams]);

  const handleCreate = async (e) => {
    e.preventDefault();
    const manualTopics = form.syllabusText
      .split("\n")
      .map((t) => t.trim())
      .filter(Boolean)
      .map((title) => ({ title, priority: "medium", difficulty: "medium", estimatedMinutes: 60 }));

    try {
      const { data } = await api.post("/exams", {
        name: form.name,
        subjectId: form.subjectId || null,
        examDate: form.examDate,
        dailyAvailableMinutes: Number(form.dailyAvailableMinutes) || 120,
        reservedRevisionDays: Number(form.reservedRevisionDays) ?? 2,
        importSubjectTopics: manualTopics.length === 0 && form.importSubjectTopics,
        syllabusTopics: manualTopics,
      });
      toast.success("Exam created!");
      setModalOpen(false);
      setForm({ name: "", subjectId: "", examDate: "", dailyAvailableMinutes: 120, reservedRevisionDays: 2, importSubjectTopics: true, syllabusText: "" });
      setSelectedId(data.data._id);
      loadAll();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const toggleSyllabusItem = async (idx) => {
    if (!detail?.exam) return;
    const updated = detail.exam.syllabusTopics.map((t, i) =>
      i === idx ? { ...t, completed: !t.completed } : t
    );
    try {
      await api.put(`/exams/${detail.exam._id}`, { syllabusTopics: updated });
      loadDetail(detail.exam._id);
      loadAll();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleGeneratePlan = async () => {
    if (!detail?.exam) return;
    try {
      await api.post(`/exams/${detail.exam._id}/plan`);
      toast.success("Smart Study Plan generated! Review it below before approving.");
      loadDetail(detail.exam._id);
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleApprovePlan = async () => {
    if (!detail?.plan) return;
    try {
      const { data } = await api.post(`/exams/plans/${detail.plan._id}/approve`, {
        schedule: detail.plan.schedule,
      });
      toast.success(data.message || "Tasks added to Study Planner!");
      loadDetail(detail.exam._id);
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  return (
    <AppShell
      title="Exam Center"
      subtitle="Track syllabus completion, countdowns, and generate feasible day-by-day preparation plans."
      actions={
        <Button size="sm" onClick={() => setModalOpen(true)}>
          <Plus className="w-3.5 h-3.5" /> Add Exam
        </Button>
      }
    >
      {exams.length === 0 ? (
        <EmptyState
          icon={GraduationCap}
          title="No upcoming exams"
          description="Add an exam date and syllabus topics to generate a realistic, revision-reserved study plan."
          action={<Button onClick={() => setModalOpen(true)}><Plus className="w-4 h-4" /> Add Your First Exam</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Exam List */}
          <div className="lg:col-span-4 space-y-2.5">
            {exams.map((ex) => (
              <Card
                key={ex._id}
                onClick={() => setSelectedId(ex._id)}
                className={`p-4 space-y-2 cursor-pointer transition-colors ${
                  selectedId === ex._id ? "border-accent bg-elevated/40" : "hover:border-muted/50"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-ink truncate">{ex.name}</div>
                    <div className="text-[11px] text-muted">{ex.subjectId?.name || "General"} • {ex.examDate.slice(0, 10)}</div>
                  </div>
                  <Badge color={ex.daysRemaining <= 7 ? "danger" : "accent"}>{ex.daysRemaining}d</Badge>
                </div>
                <ProgressBar value={ex.completionPercent} color="bg-growth" />
                <div className="text-[11px] text-muted">{ex.completedTopics}/{ex.totalTopics} topics • {Math.round(ex.remainingMinutes / 60 * 10) / 10}h remaining</div>
              </Card>
            ))}
          </div>

          {/* Exam Detail + Smart Plan */}
          <div className="lg:col-span-8 space-y-4">
            {detail?.exam && (
              <>
                <Card className="p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-semibold text-ink">{detail.exam.name}</h2>
                      <p className="text-xs text-muted mt-0.5">
                        {detail.exam.daysRemaining} days left • {detail.exam.dailyAvailableMinutes}m/day capacity • {detail.exam.reservedRevisionDays} revision days reserved
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button size="sm" variant="primary" onClick={handleGeneratePlan}>
                        <Sparkles className="w-3.5 h-3.5" /> Generate Study Plan
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label="Delete exam"
                        onClick={async () => {
                          if (!window.confirm("Delete this exam?")) return;
                          await api.delete(`/exams/${detail.exam._id}`);
                          setSelectedId(null);
                          loadAll();
                        }}
                      >
                        <Trash2 className="w-3.5 h-3.5 text-danger" />
                      </Button>
                    </div>
                  </div>

                  {/* Syllabus Checklist */}
                  <div className="space-y-2">
                    <div className="text-xs font-medium text-muted">Syllabus Topics ({detail.exam.completionPercent}% done)</div>
                    {(detail.exam.syllabusTopics || []).length === 0 ? (
                      <p className="text-xs text-muted">No syllabus topics attached.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {detail.exam.syllabusTopics.map((tp, idx) => (
                          <div key={idx} className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-bg border border-border text-xs">
                            <button onClick={() => toggleSyllabusItem(idx)} className="flex items-center gap-2 text-left">
                              {tp.completed ? <CheckCircle2 className="w-4 h-4 text-growth shrink-0" /> : <Circle className="w-4 h-4 text-muted shrink-0" />}
                              <span className={tp.completed ? "line-through text-muted" : "text-ink font-medium"}>{tp.title}</span>
                            </button>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <Badge color="neutral">{tp.difficulty}</Badge>
                              <span className="text-[11px] text-muted">{tp.estimatedMinutes}m</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </Card>

                {/* Generated Smart Study Plan */}
                {detail.plan && (
                  <Card className="p-5 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-semibold text-ink">Smart Study Plan</h3>
                          <Badge color={detail.plan.status === "approved" ? "growth" : "warning"}>
                            {detail.plan.status}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted mt-0.5">
                          {detail.plan.availableStudyDays} study days + {detail.plan.reservedRevisionDays} revision days • Required {Math.round(detail.plan.totalRequiredMinutes / 60 * 10) / 10}h / Capacity {Math.round(detail.plan.totalCapacityMinutes / 60 * 10) / 10}h
                        </p>
                      </div>
                      {detail.plan.status !== "approved" && (
                        <Button size="sm" variant="growth" onClick={handleApprovePlan}>
                          <Check className="w-3.5 h-3.5" /> Approve & Add to Planner
                        </Button>
                      )}
                    </div>

                    {(detail.plan.warnings || []).length > 0 && (
                      <div className="p-3 rounded-lg bg-warning/10 border border-warning/30 space-y-1">
                        {detail.plan.warnings.map((w, i) => (
                          <div key={i} className="flex items-start gap-2 text-xs text-warning">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                            <span>{w}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="space-y-1.5 max-h-80 overflow-y-auto">
                      {(detail.plan.schedule || []).map((item, i) => (
                        <div key={i} className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-bg border border-border text-xs">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="font-mono text-[11px] text-muted inline-flex items-center gap-1 shrink-0">
                              <Calendar className="w-3 h-3" /> {item.dateKey}
                            </span>
                            <span className="text-ink truncate">{item.title}</span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <Badge color={item.dayType === "revision" ? "growth" : "accent"}>{item.dayType}</Badge>
                            <span className="text-[11px] text-muted">{item.minutes}m</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </Card>
                )}
              </>
            )}
          </div>
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add Upcoming Exam" size="lg">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div><label className="go-label">Exam Name</label><input className="go-input" required placeholder="e.g., DBMS Final Exam" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div>
              <label className="go-label">Subject</label>
              <select className="go-input" value={form.subjectId} onChange={(e) => setForm({ ...form, subjectId: e.target.value })}>
                <option value="">General / Multiple</option>
                {subjects.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div><label className="go-label">Exam Date</label><input type="date" className="go-input" required value={form.examDate} onChange={(e) => setForm({ ...form, examDate: e.target.value })} /></div>
            <div><label className="go-label">Daily Study (mins)</label><input type="number" min={15} max={720} className="go-input" value={form.dailyAvailableMinutes} onChange={(e) => setForm({ ...form, dailyAvailableMinutes: e.target.value })} /></div>
            <div><label className="go-label">Revision Days Reserved</label><input type="number" min={0} max={30} className="go-input" value={form.reservedRevisionDays} onChange={(e) => setForm({ ...form, reservedRevisionDays: e.target.value })} /></div>
          </div>
          <div>
            <label className="go-label">Syllabus Topics (one per line, or leave blank to import subject topics)</label>
            <textarea className="go-input min-h-[110px] font-mono text-xs" placeholder={"ER Diagrams & Normalization\nSQL Joins & Indexing\nTransactions & ACID"} value={form.syllabusText} onChange={(e) => setForm({ ...form, syllabusText: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button><Button type="submit">Create Exam</Button></div>
        </form>
      </Modal>
    </AppShell>
  );
}
