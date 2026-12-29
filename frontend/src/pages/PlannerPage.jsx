import { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  Plus, Search, Play, Trash2, Edit3, CheckCircle2, Circle, Columns3, List,
  Calendar as CalIcon, RotateCcw, Archive, AlertTriangle, Repeat, ChevronLeft, ChevronRight,
} from "lucide-react";
import { toast } from "sonner";
import AppShell from "../components/AppShell";
import { Badge, Button, Card, EmptyState, Modal, Tabs } from "../components/ui";
import api, { getApiError } from "../lib/api";

const COLUMNS = [
  { id: "todo", label: "To Do" },
  { id: "in-progress", label: "In Progress" },
  { id: "done", label: "Completed" },
];

const EMPTY_FORM = {
  title: "",
  description: "",
  subjectId: "",
  topicId: "",
  priority: "medium",
  status: "todo",
  scheduledDate: "",
  dueDate: "",
  estimatedMinutes: 30,
  recurrenceType: "none",
  subtasksText: "",
};

export default function PlannerPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [view, setView] = useState("kanban"); // kanban | calendar | list
  const [tasks, setTasks] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [topics, setTopics] = useState([]);
  const [calEvents, setCalEvents] = useState([]);
  const [calDate, setCalDate] = useState(new Date());
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [showArchived, setShowArchived] = useState(false);
  const [dragTaskId, setDragTaskId] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const loadAll = useCallback(async () => {
    try {
      const [tRes, sRes, tpRes, cRes] = await Promise.all([
        api.get("/tasks", { params: { archived: showArchived ? "true" : "false" } }),
        api.get("/knowledge/subjects"),
        api.get("/knowledge/topics"),
        api.get("/tasks/calendar"),
      ]);
      setTasks(Array.isArray(tRes.data) ? tRes.data : []);
      setSubjects(sRes.data?.data || []);
      setTopics(tpRes.data?.data || []);
      setCalEvents(cRes.data?.data || []);
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setLoading(false);
    }
  }, [showArchived]);

  useEffect(() => { loadAll(); }, [loadAll]);

  useEffect(() => {
    if (params.get("new") === "task") {
      openCreate();
      params.delete("new");
      setParams(params, { replace: true });
    }
  }, [params, setParams]);

  const openCreate = (defaultStatus = "todo") => {
    setEditingTask(null);
    setForm({ ...EMPTY_FORM, status: defaultStatus, scheduledDate: new Date().toISOString().slice(0, 10) });
    setModalOpen(true);
  };

  const openEdit = (task) => {
    setEditingTask(task);
    setForm({
      title: task.title || "",
      description: task.description || "",
      subjectId: task.subjectId?._id || task.subjectId || "",
      topicId: task.topicId?._id || task.topicId || "",
      priority: task.priority || "medium",
      status: task.status || "todo",
      scheduledDate: task.scheduledDate ? task.scheduledDate.slice(0, 10) : "",
      dueDate: task.dueDate ? task.dueDate.slice(0, 10) : "",
      estimatedMinutes: task.estimatedMinutes || 30,
      recurrenceType: task.recurrence?.type || "none",
      subtasksText: (task.subtasks || []).map((st) => st.title).join("\n"),
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    const subtasks = form.subtasksText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean)
      .map((title) => {
        const existing = editingTask?.subtasks?.find((st) => st.title === title);
        return { title, completed: Boolean(existing?.completed) };
      });
    const payload = {
      title: form.title.trim(),
      description: form.description,
      subjectId: form.subjectId || null,
      topicId: form.topicId || null,
      priority: form.priority,
      status: form.status,
      scheduledDate: form.scheduledDate || null,
      dueDate: form.dueDate || null,
      estimatedMinutes: Number(form.estimatedMinutes) || 30,
      recurrence: { type: form.recurrenceType },
      subtasks,
    };

    try {
      if (editingTask) {
        await api.put(`/tasks/${editingTask._id}`, payload);
        toast.success("Task updated.");
      } else {
        await api.post("/tasks", payload);
        toast.success("Task created.");
      }
      setModalOpen(false);
      loadAll();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const updateStatus = async (task, status) => {
    if (task.status === status) return;
    try {
      await api.put(`/tasks/${task._id}`, { status });
      toast.success(status === "done" ? "Task completed!" : `Moved to ${status.replace("-", " ")}`);
      loadAll();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const toggleSubtask = async (task, subIdx) => {
    const updatedSubs = (task.subtasks || []).map((st, i) =>
      i === subIdx ? { title: st.title, completed: !st.completed } : { title: st.title, completed: st.completed }
    );
    try {
      await api.put(`/tasks/${task._id}`, { subtasks: updatedSubs });
      loadAll();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const toggleArchive = async (task) => {
    try {
      await api.put(`/tasks/${task._id}`, { isArchived: !task.isArchived });
      toast.success(task.isArchived ? "Task restored." : "Task archived.");
      loadAll();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleDelete = async (taskId) => {
    if (!window.confirm("Delete this task permanently?")) return;
    try {
      await api.delete(`/tasks/${taskId}`);
      toast.success("Task deleted.");
      loadAll();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleRescheduleMissed = async () => {
    try {
      const { data } = await api.post("/tasks/reschedule-missed");
      toast.success(`Rescheduled ${data.rescheduledCount || 0} overdue task(s) to today.`);
      loadAll();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const todayKey = new Date().toISOString().slice(0, 10);
  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (subjectFilter !== "all" && (t.subjectId?._id || t.subjectId) !== subjectFilter) return false;
      if (priorityFilter !== "all" && t.priority !== priorityFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        if (!t.title.toLowerCase().includes(q) && !(t.description || "").toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [tasks, subjectFilter, priorityFilter, search]);

  const overdueCount = tasks.filter(
    (t) => t.status !== "done" && !t.isArchived && t.dueDate && t.dueDate.slice(0, 10) < todayKey
  ).length;

  // Calendar grid helper
  const monthGrid = useMemo(() => {
    const year = calDate.getFullYear();
    const month = calDate.getMonth();
    const first = new Date(year, month, 1);
    const startOffset = first.getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < startOffset; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      const dk = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      cells.push({ day: d, dateKey: dk, events: calEvents.filter((e) => e.date === dk) });
    }
    return cells;
  }, [calDate, calEvents]);

  const subjectTopics = topics.filter((tp) => !form.subjectId || tp.subjectId === form.subjectId);

  const renderTaskCard = (task) => {
    const isOverdue = task.status !== "done" && task.dueDate && task.dueDate.slice(0, 10) < todayKey;
    const doneSubs = (task.subtasks || []).filter((s) => s.completed).length;
    return (
      <div
        key={task._id}
        draggable
        onDragStart={() => setDragTaskId(task._id)}
        onDragEnd={() => setDragTaskId(null)}
        className="go-card-elevated p-3 space-y-2.5 cursor-grab active:cursor-grabbing hover:border-muted/50 transition-colors"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2 min-w-0">
            <button onClick={() => updateStatus(task, task.status === "done" ? "todo" : "done")} aria-label="Toggle complete" className="mt-0.5 text-muted hover:text-growth shrink-0">
              {task.status === "done" ? <CheckCircle2 className="w-4 h-4 text-growth" /> : <Circle className="w-4 h-4" />}
            </button>
            <div className="min-w-0">
              <div className={`text-xs font-medium leading-snug ${task.status === "done" ? "line-through text-muted" : "text-ink"}`}>{task.title}</div>
              {task.subjectId?.name && (
                <div className="text-[10px] text-muted mt-0.5 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full" style={{ background: task.subjectId.color || "#818CF8" }} />
                  {task.subjectId.name}{task.topicId?.title ? ` / ${task.topicId.title}` : ""}
                </div>
              )}
            </div>
          </div>
          <Badge color={task.priority === "high" ? "danger" : task.priority === "low" ? "growth" : "warning"}>
            {task.priority}
          </Badge>
        </div>

        {(task.subtasks || []).length > 0 && (
          <div className="space-y-1 pl-6">
            {task.subtasks.slice(0, 3).map((st, i) => (
              <button key={st._id || i} onClick={() => toggleSubtask(task, i)} className="flex items-center gap-1.5 text-[11px] text-muted hover:text-ink text-left w-full">
                {st.completed ? <CheckCircle2 className="w-3 h-3 text-growth shrink-0" /> : <Circle className="w-3 h-3 shrink-0" />}
                <span className={st.completed ? "line-through" : ""}>{st.title}</span>
              </button>
            ))}
            <div className="text-[10px] text-muted">{doneSubs}/{task.subtasks.length} subtasks</div>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 pt-1 border-t border-border/60 text-[10px] text-muted">
          <div className="flex items-center gap-2 flex-wrap">
            <span>{task.actualMinutes || 0}m / {task.estimatedMinutes || 30}m</span>
            {task.dueDate && (
              <span className={isOverdue ? "text-danger font-medium" : ""}>
                {isOverdue ? "Overdue • " : "Due "}{task.dueDate.slice(5, 10)}
              </span>
            )}
            {task.recurrence?.type && task.recurrence.type !== "none" && (
              <span className="inline-flex items-center gap-0.5 text-accent"><Repeat className="w-2.5 h-2.5" /> {task.recurrence.type}</span>
            )}
          </div>
          <div className="flex items-center gap-1">
            {task.status !== "done" && (
              <button
                title="Start Focus Studio"
                aria-label="Start Focus"
                onClick={() => navigate(`/focus?task=${task._id}&subject=${task.subjectId?._id || ""}&topic=${task.topicId?._id || ""}`)}
                className="p-1 rounded hover:bg-surface text-growth"
              >
                <Play className="w-3 h-3" />
              </button>
            )}
            <button title="Edit" aria-label="Edit task" onClick={() => openEdit(task)} className="p-1 rounded hover:bg-surface text-muted hover:text-ink">
              <Edit3 className="w-3 h-3" />
            </button>
            <button title={task.isArchived ? "Restore" : "Archive"} aria-label="Archive task" onClick={() => toggleArchive(task)} className="p-1 rounded hover:bg-surface text-muted hover:text-ink">
              <Archive className="w-3 h-3" />
            </button>
            <button title="Delete" aria-label="Delete task" onClick={() => handleDelete(task._id)} className="p-1 rounded hover:bg-danger/10 text-muted hover:text-danger">
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <AppShell
      title="Study Planner"
      subtitle="Plan, schedule, prioritize, and launch focus sessions directly from tasks."
      actions={
        <>
          {overdueCount > 0 && (
            <Button variant="secondary" size="sm" onClick={handleRescheduleMissed}>
              <RotateCcw className="w-3.5 h-3.5 text-warning" /> Reschedule {overdueCount} Overdue
            </Button>
          )}
          <Button variant="primary" size="sm" onClick={() => openCreate("todo")}>
            <Plus className="w-3.5 h-3.5" /> New Task
          </Button>
        </>
      }
    >
      {/* Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <Tabs
          active={view}
          onChange={setView}
          tabs={[
            { id: "kanban", label: "Kanban", icon: Columns3 },
            { id: "calendar", label: "Calendar", icon: CalIcon },
            { id: "list", label: "List", icon: List },
          ]}
        />
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input className="go-input pl-8 !py-1.5 !text-xs w-44" placeholder="Search tasks..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <select className="go-input !py-1.5 !text-xs w-auto" value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)}>
            <option value="all">All Subjects</option>
            {subjects.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
          </select>
          <select className="go-input !py-1.5 !text-xs w-auto" value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)}>
            <option value="all">All Priorities</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
          <Button variant={showArchived ? "primary" : "secondary"} size="sm" onClick={() => setShowArchived((s) => !s)}>
            <Archive className="w-3.5 h-3.5" /> {showArchived ? "Archived" : "Active"}
          </Button>
        </div>
      </div>

      {/* Kanban View */}
      {view === "kanban" && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {COLUMNS.map((col) => {
            const colTasks = filteredTasks.filter((t) => t.status === col.id);
            return (
              <div
                key={col.id}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragTaskId) {
                    const task = tasks.find((t) => t._id === dragTaskId);
                    if (task) updateStatus(task, col.id);
                  }
                }}
                className="go-card p-3.5 space-y-3 min-h-[340px]"
              >
                <div className="flex items-center justify-between px-0.5">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-ink">{col.label}</span>
                    <span className="text-[11px] text-muted bg-elevated px-1.5 py-0.5 rounded-full">{colTasks.length}</span>
                  </div>
                  <button onClick={() => openCreate(col.id)} aria-label={`Add task to ${col.label}`} className="p-1 rounded hover:bg-elevated text-muted hover:text-ink">
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
                {loading ? (
                  <p className="text-xs text-muted px-1">Loading...</p>
                ) : colTasks.length === 0 ? (
                  <div className="border border-dashed border-border rounded-lg p-6 text-center text-xs text-muted">
                    Drop tasks here or click +
                  </div>
                ) : (
                  <div className="space-y-2.5">{colTasks.map(renderTaskCard)}</div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* List View */}
      {view === "list" && (
        filteredTasks.length === 0 ? (
          <EmptyState icon={List} title="No matching tasks" description="Create a new study task or clear your filters." action={<Button onClick={() => openCreate()}>Create Task</Button>} />
        ) : (
          <Card className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="border-b border-border text-muted text-left">
                <tr>
                  <th className="py-2.5 px-4 font-medium">Task</th>
                  <th className="py-2.5 px-3 font-medium">Subject</th>
                  <th className="py-2.5 px-3 font-medium">Status</th>
                  <th className="py-2.5 px-3 font-medium">Priority</th>
                  <th className="py-2.5 px-3 font-medium">Time (Act/Est)</th>
                  <th className="py-2.5 px-3 font-medium">Due</th>
                  <th className="py-2.5 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredTasks.map((t) => {
                  const overdue = t.status !== "done" && t.dueDate && t.dueDate.slice(0, 10) < todayKey;
                  return (
                    <tr key={t._id} className="hover:bg-elevated/40">
                      <td className="py-2.5 px-4 font-medium text-ink">
                        <button onClick={() => updateStatus(t, t.status === "done" ? "todo" : "done")} className="inline-flex items-center gap-2 text-left">
                          {t.status === "done" ? <CheckCircle2 className="w-4 h-4 text-growth shrink-0" /> : <Circle className="w-4 h-4 text-muted shrink-0" />}
                          <span className={t.status === "done" ? "line-through text-muted" : ""}>{t.title}</span>
                        </button>
                      </td>
                      <td className="py-2.5 px-3 text-muted">{t.subjectId?.name || "—"}</td>
                      <td className="py-2.5 px-3">
                        <select className="go-input !py-1 !px-2 !text-[11px] w-auto" value={t.status} onChange={(e) => updateStatus(t, e.target.value)}>
                          <option value="todo">To Do</option>
                          <option value="in-progress">In Progress</option>
                          <option value="done">Done</option>
                        </select>
                      </td>
                      <td className="py-2.5 px-3"><Badge color={t.priority === "high" ? "danger" : t.priority === "low" ? "growth" : "warning"}>{t.priority}</Badge></td>
                      <td className="py-2.5 px-3 text-muted">{t.actualMinutes || 0}m / {t.estimatedMinutes || 30}m</td>
                      <td className="py-2.5 px-3">
                        {t.dueDate ? (
                          <span className={overdue ? "text-danger font-medium inline-flex items-center gap-1" : "text-muted"}>
                            {overdue && <AlertTriangle className="w-3 h-3" />}
                            {t.dueDate.slice(0, 10)}
                          </span>
                        ) : "—"}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {t.status !== "done" && (
                            <Button variant="ghost" size="sm" onClick={() => navigate(`/focus?task=${t._id}&subject=${t.subjectId?._id || ""}&topic=${t.topicId?._id || ""}`)}>
                              <Play className="w-3 h-3 text-growth" /> Focus
                            </Button>
                          )}
                          <Button variant="ghost" size="sm" onClick={() => openEdit(t)}><Edit3 className="w-3 h-3" /></Button>
                          <Button variant="ghost" size="sm" onClick={() => handleDelete(t._id)}><Trash2 className="w-3 h-3 text-danger" /></Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>
        )
      )}

      {/* Calendar View */}
      {view === "calendar" && (
        <Card className="p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink">
              {calDate.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
            </h2>
            <div className="flex items-center gap-1.5">
              <Button variant="secondary" size="sm" onClick={() => setCalDate(new Date(calDate.getFullYear(), calDate.getMonth() - 1, 1))}><ChevronLeft className="w-3.5 h-3.5" /></Button>
              <Button variant="secondary" size="sm" onClick={() => setCalDate(new Date())}>Today</Button>
              <Button variant="secondary" size="sm" onClick={() => setCalDate(new Date(calDate.getFullYear(), calDate.getMonth() + 1, 1))}><ChevronRight className="w-3.5 h-3.5" /></Button>
            </div>
          </div>
          <div className="grid grid-cols-7 gap-1 text-[11px] text-muted font-medium text-center">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => <div key={d} className="py-1">{d}</div>)}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {monthGrid.map((cell, i) => (
              <div key={i} className={`min-h-[82px] p-1.5 rounded-lg border ${cell?.dateKey === todayKey ? "border-accent bg-accent/5" : "border-border/70 bg-bg/50"}`}>
                {cell && (
                  <>
                    <div className={`text-[11px] font-medium mb-1 ${cell.dateKey === todayKey ? "text-accent" : "text-muted"}`}>{cell.day}</div>
                    <div className="space-y-1">
                      {cell.events.slice(0, 3).map((ev) => (
                        <div key={ev.id} className="px-1.5 py-0.5 rounded text-[10px] truncate text-ink" style={{ background: `${ev.color}22`, borderLeft: `2px solid ${ev.color}` }}>
                          {ev.title}
                        </div>
                      ))}
                      {cell.events.length > 3 && <div className="text-[10px] text-muted">+{cell.events.length - 3} more</div>}
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Create / Edit Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editingTask ? "Edit Task" : "Create Study Task"} size="lg">
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="go-label">Task Title</label>
            <input className="go-input" required placeholder="e.g., Solve 5 Linked List problems" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </div>
          <div>
            <label className="go-label">Description</label>
            <textarea className="go-input min-h-[70px]" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Optional notes or checklist details" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="go-label">Subject</label>
              <select className="go-input" value={form.subjectId} onChange={(e) => setForm({ ...form, subjectId: e.target.value, topicId: "" })}>
                <option value="">General / Unassigned</option>
                {subjects.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="go-label">Topic</label>
              <select className="go-input" value={form.topicId} onChange={(e) => setForm({ ...form, topicId: e.target.value })}>
                <option value="">No specific topic</option>
                {subjectTopics.map((tp) => <option key={tp._id} value={tp._id}>{tp.title}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="go-label">Priority</label>
              <select className="go-input" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
            <div>
              <label className="go-label">Status</label>
              <select className="go-input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="todo">To Do</option>
                <option value="in-progress">In Progress</option>
                <option value="done">Completed</option>
              </select>
            </div>
            <div>
              <label className="go-label">Est. Minutes</label>
              <input type="number" min={5} max={720} className="go-input" value={form.estimatedMinutes} onChange={(e) => setForm({ ...form, estimatedMinutes: e.target.value })} />
            </div>
            <div>
              <label className="go-label">Recurrence</label>
              <select className="go-input" value={form.recurrenceType} onChange={(e) => setForm({ ...form, recurrenceType: e.target.value })}>
                <option value="none">None</option>
                <option value="daily">Daily</option>
                <option value="weekdays">Weekdays</option>
                <option value="weekly">Weekly</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="go-label">Scheduled Date</label>
              <input type="date" className="go-input" value={form.scheduledDate} onChange={(e) => setForm({ ...form, scheduledDate: e.target.value })} />
            </div>
            <div>
              <label className="go-label">Due Date</label>
              <input type="date" className="go-input" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="go-label">Subtasks (one per line)</label>
            <textarea className="go-input min-h-[75px] font-mono text-xs" placeholder={"Review definitions\nSolve 3 examples\nCheck edge cases"} value={form.subtasksText} onChange={(e) => setForm({ ...form, subtasksText: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-border">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">{editingTask ? "Save Changes" : "Create Task"}</Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
