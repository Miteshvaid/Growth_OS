import { useState, useEffect, useCallback, useMemo } from "react";
import { Plus, Search, Trash2, CheckCircle2, Circle, Calendar as CalIcon, List, Columns3, Repeat } from "lucide-react";
import AppShell from "../components/AppShell";
import api, { getApiError } from "../lib/api";
import { toast } from "sonner";

const COLUMNS = [
  { id: "todo", label: "To Do" },
  { id: "in-progress", label: "In Progress" },
  { id: "done", label: "Done" },
];

export default function Planner() {
  const [view, setView] = useState("kanban"); // list | kanban | calendar | routines
  const [tasks, setTasks] = useState([]);
  const [skills, setSkills] = useState([]);
  const [routines, setRoutines] = useState([]);
  const [calEvents, setCalEvents] = useState([]);
  const [search, setSearch] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [dragTaskId, setDragTaskId] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ title: "", description: "", priority: "medium", dueDate: "", estimatedMinutes: 30, tags: "", skillId: "", recurrenceType: "none" });
  const [routineForm, setRoutineForm] = useState({ title: "", scheduleType: "daily", preferredTime: "09:00", durationMinutes: 20 });

  const loadAll = useCallback(async () => {
    try {
      const [tRes, jRes, rRes, cRes] = await Promise.all([
        api.get("/tasks"),
        api.get("/journey").catch(() => ({ data: { data: { skills: [] } } })),
        api.get("/tasks/routines").catch(() => ({ data: { data: [] } })),
        api.get("/tasks/calendar").catch(() => ({ data: { data: [] } })),
      ]);
      setTasks(Array.isArray(tRes.data) ? tRes.data : []);
      setSkills(jRes.data?.data?.skills || []);
      setRoutines(rRes.data?.data || []);
      setCalEvents(cRes.data?.data || []);
    } catch (err) {
      toast.error(getApiError(err));
    }
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (priorityFilter !== "all" && t.priority !== priorityFilter) return false;
      if (search.trim() && !t.title.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [tasks, priorityFilter, search]);

  const handleCreateTask = async (e) => {
    e.preventDefault();
    try {
      await api.post("/tasks", {
        ...form,
        tags: form.tags.split(",").map((s) => s.trim()).filter(Boolean),
        skillId: form.skillId || null,
        recurrence: { type: form.recurrenceType, interval: 1 },
      });
      setShowModal(false);
      setForm({ title: "", description: "", priority: "medium", dueDate: "", estimatedMinutes: 30, tags: "", skillId: "", recurrenceType: "none" });
      toast.success("Task added.");
      loadAll();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const updateStatus = async (task, status) => {
    try {
      const res = await api.put(`/tasks/${task._id}`, { status });
      if (res.data?.xpAwarded) toast.success(`Task completed! +${res.data.xpAwarded} XP`);
      loadAll();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const deleteTask = async (id) => {
    try {
      await api.delete(`/tasks/${id}`);
      toast.success("Task deleted.");
      loadAll();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleBulk = async (action, value) => {
    if (!selectedIds.length) return;
    try {
      await api.post("/tasks/bulk", { taskIds: selectedIds, action, value });
      setSelectedIds([]);
      toast.success("Bulk update applied.");
      loadAll();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleCreateRoutine = async (e) => {
    e.preventDefault();
    try {
      await api.post("/tasks/routines", routineForm);
      setRoutineForm({ title: "", scheduleType: "daily", preferredTime: "09:00", durationMinutes: 20 });
      toast.success("Routine created.");
      loadAll();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const toggleRoutine = async (id) => {
    try {
      await api.post(`/tasks/routines/${id}/toggle`);
      loadAll();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const todayKey = new Date().toLocaleDateString("en-CA");
  const calendarDays = useMemo(() => {
    const out = [];
    const now = new Date();
    for (let i = 0; i < 14; i++) {
      const d = new Date(now.getTime() + i * 86400000);
      const key = d.toLocaleDateString("en-CA");
      out.push({
        key,
        label: d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" }),
        events: calEvents.filter((ev) => ev.dateKey === key),
      });
    }
    return out;
  }, [calEvents]);

  const prioBadge = (p) =>
    p === "high" ? "bg-red-500/15 text-red-600 dark:text-red-300" : p === "low" ? "bg-surface-alt text-ink-muted" : "bg-gold/25 text-ink";

  return (
    <AppShell
      title="Planner"
      subtitle="Tasks, drag-and-drop Kanban, calendar, and learning routines"
      actions={
        <button onClick={() => setShowModal(true)} className="bp-btn-primary text-xs py-2 px-3">
          <Plus className="w-3.5 h-3.5" /> New Task
        </button>
      }
    >
      <div className="space-y-5">
        {/* Toolbar */}
        <div className="bp-card p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 bg-surface-alt p-1 rounded-xl border border-border">
            {[
              { id: "kanban", label: "Kanban", icon: Columns3 },
              { id: "list", label: "List", icon: List },
              { id: "calendar", label: "Calendar", icon: CalIcon },
              { id: "routines", label: "Routines", icon: Repeat },
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setView(tab.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    view === tab.id ? "bg-forest text-leaf dark:bg-leaf dark:text-forest" : "text-ink-muted hover:text-ink"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" /> {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-ink-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search tasks…" className="bp-input py-1.5 pl-8 pr-2.5 text-xs w-44" />
            </div>
            <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} className="bp-input py-1.5 px-2.5 text-xs w-auto">
              <option value="all">All priorities</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>
        </div>

        {/* Bulk action bar */}
        {selectedIds.length > 0 && (
          <div className="bp-card p-3 flex flex-wrap items-center justify-between gap-2 bg-forest text-ivory">
            <span className="text-xs font-medium">{selectedIds.length} task(s) selected</span>
            <div className="flex items-center gap-2">
              <button onClick={() => handleBulk("status", "done")} className="px-3 py-1 rounded-lg bg-leaf text-forest text-xs font-semibold">Mark Done</button>
              <button onClick={() => handleBulk("delete")} className="px-3 py-1 rounded-lg bg-red-500/80 text-white text-xs font-semibold">Delete</button>
              <button onClick={() => setSelectedIds([])} className="text-xs underline">Clear</button>
            </div>
          </div>
        )}

        {/* KANBAN VIEW */}
        {view === "kanban" && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {COLUMNS.map((col) => {
              const colTasks = filteredTasks.filter((t) => t.status === col.id);
              return (
                <div
                  key={col.id}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    const dragged = tasks.find((t) => t._id === dragTaskId);
                    if (dragged && dragged.status !== col.id) updateStatus(dragged, col.id);
                    setDragTaskId(null);
                  }}
                  className="bp-card p-4 min-h-[340px] flex flex-col gap-3"
                >
                  <div className="flex items-center justify-between pb-2 border-b border-border">
                    <h2 className="font-display text-sm font-bold text-ink">{col.label}</h2>
                    <span className="bp-badge bg-surface-alt text-ink-muted">{colTasks.length}</span>
                  </div>
                  <div className="space-y-2.5 flex-1">
                    {colTasks.map((t) => (
                      <div
                        key={t._id}
                        draggable
                        onDragStart={() => setDragTaskId(t._id)}
                        className="p-3.5 rounded-xl border border-border bg-surface-alt/50 cursor-grab active:cursor-grabbing hover:border-growth/50 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className={`text-sm font-medium ${t.status === "done" ? "line-through text-ink-muted" : "text-ink"}`}>{t.title}</span>
                          <button onClick={() => deleteTask(t._id)} className="text-ink-muted hover:text-red-500 shrink-0"><Trash2 className="w-3.5 h-3.5" /></button>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                          <span className={`bp-badge capitalize ${prioBadge(t.priority)}`}>{t.priority}</span>
                          <span className="bp-badge bg-surface border border-border text-ink-muted">{t.estimatedMinutes || 30}m</span>
                          {t.dueDate && <span className="bp-badge bg-surface border border-border text-ink-muted">{new Date(t.dueDate).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* LIST VIEW */}
        {view === "list" && (
          <div className="bp-card divide-y divide-border overflow-hidden">
            {filteredTasks.length === 0 ? (
              <div className="p-8 text-center text-sm text-ink-muted">No tasks match your filter.</div>
            ) : filteredTasks.map((t) => (
              <div key={t._id} className="p-4 flex items-center gap-3 hover:bg-surface-alt/40">
                <input
                  type="checkbox"
                  checked={selectedIds.includes(t._id)}
                  onChange={(e) => setSelectedIds(e.target.checked ? [...selectedIds, t._id] : selectedIds.filter((id) => id !== t._id))}
                  className="accent-growth"
                />
                <button onClick={() => updateStatus(t, t.status === "done" ? "todo" : "done")}>
                  {t.status === "done" ? <CheckCircle2 className="w-5 h-5 text-growth" /> : <Circle className="w-5 h-5 text-ink-muted" />}
                </button>
                <div className="flex-1 min-w-0">
                  <p className={`text-sm font-medium ${t.status === "done" ? "line-through text-ink-muted" : "text-ink"}`}>{t.title}</p>
                  <p className="text-xs text-ink-muted">{t.estimatedMinutes || 30} min{t.dueDate ? ` · Due ${new Date(t.dueDate).toLocaleDateString()}` : ""}</p>
                </div>
                <span className={`bp-badge capitalize ${prioBadge(t.priority)}`}>{t.priority}</span>
                <button onClick={() => deleteTask(t._id)} className="text-ink-muted hover:text-red-500 p-1"><Trash2 className="w-4 h-4" /></button>
              </div>
            ))}
          </div>
        )}

        {/* CALENDAR VIEW (Next 14 Days Time-Block Agenda) */}
        {view === "calendar" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3">
            {calendarDays.map((day) => (
              <div key={day.key} className={`bp-card p-3 space-y-2 min-h-[150px] ${day.key === todayKey ? "ring-2 ring-growth" : ""}`}>
                <p className="text-[11px] font-bold text-ink">{day.label}</p>
                {day.events.length === 0 ? (
                  <p className="text-[11px] text-ink-muted/60">Clear</p>
                ) : day.events.map((ev) => (
                  <div key={ev.id} className={`p-1.5 rounded-lg text-[10px] font-medium truncate ${
                    ev.type === "revision" ? "bg-lavender/25 text-ink" :
                    ev.type === "focus" ? "bg-growth/15 text-growth" :
                    ev.type === "milestone" ? "bg-gold/25 text-ink" :
                    "bg-surface-alt text-ink"
                  }`}>
                    {ev.title}
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}

        {/* ROUTINES VIEW */}
        {view === "routines" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form onSubmit={handleCreateRoutine} className="bp-card p-5 space-y-3">
              <h2 className="font-display text-base font-bold">New Learning Routine</h2>
              <input required value={routineForm.title} onChange={(e) => setRoutineForm({ ...routineForm, title: e.target.value })} className="bp-input" placeholder="e.g., Morning Flashcard Review" />
              <select value={routineForm.scheduleType} onChange={(e) => setRoutineForm({ ...routineForm, scheduleType: e.target.value })} className="bp-input">
                <option value="daily">Daily</option>
                <option value="weekdays">Weekdays</option>
                <option value="weekends">Weekends</option>
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input type="time" value={routineForm.preferredTime} onChange={(e) => setRoutineForm({ ...routineForm, preferredTime: e.target.value })} className="bp-input" />
                <input type="number" min={5} max={180} value={routineForm.durationMinutes} onChange={(e) => setRoutineForm({ ...routineForm, durationMinutes: Number(e.target.value) })} className="bp-input" />
              </div>
              <button type="submit" className="bp-btn-primary w-full text-xs">Add Routine</button>
            </form>
            <div className="lg:col-span-2 bp-card p-5 space-y-2.5">
              <h2 className="font-display text-base font-bold">Active Routines</h2>
              {routines.length === 0 ? (
                <p className="text-xs text-ink-muted">No routines configured yet.</p>
              ) : routines.map((r) => {
                const doneToday = (r.completedDateKeys || []).includes(todayKey);
                return (
                  <div key={r._id} className="flex items-center justify-between p-3.5 rounded-xl bg-surface-alt border border-border">
                    <button onClick={() => toggleRoutine(r._id)} className="flex items-center gap-3 text-left flex-1">
                      {doneToday ? <CheckCircle2 className="w-5 h-5 text-growth" /> : <Circle className="w-5 h-5 text-ink-muted" />}
                      <div>
                        <p className={`text-sm font-medium ${doneToday ? "line-through text-ink-muted" : "text-ink"}`}>{r.title}</p>
                        <p className="text-xs text-ink-muted capitalize">{r.scheduleType} · {r.preferredTime} · {r.durationMinutes} min</p>
                      </div>
                    </button>
                    <button onClick={async () => { await api.delete(`/tasks/routines/${r._id}`); loadAll(); }} className="text-ink-muted hover:text-red-500 p-1">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Create Task Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-forest/50 backdrop-blur-xs">
          <form onSubmit={handleCreateTask} className="bp-card w-full max-w-md p-6 space-y-3.5">
            <h2 className="font-display text-lg font-bold">New Task</h2>
            <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="bp-input" placeholder="Task title" />
            <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="bp-input" placeholder="Details (optional)" />
            <div className="grid grid-cols-2 gap-3">
              <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className="bp-input">
                <option value="low">Low priority</option>
                <option value="medium">Medium priority</option>
                <option value="high">High priority</option>
              </select>
              <input type="number" min={5} max={480} value={form.estimatedMinutes} onChange={(e) => setForm({ ...form, estimatedMinutes: Number(e.target.value) })} className="bp-input" placeholder="Minutes" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} className="bp-input" />
              <select value={form.recurrenceType} onChange={(e) => setForm({ ...form, recurrenceType: e.target.value })} className="bp-input">
                <option value="none">No repeat</option>
                <option value="daily">Daily</option>
                <option value="weekdays">Weekdays</option>
                <option value="weekly">Weekly</option>
              </select>
            </div>
            <select value={form.skillId} onChange={(e) => setForm({ ...form, skillId: e.target.value })} className="bp-input">
              <option value="">No linked skill</option>
              {skills.map((s) => <option key={s._id} value={s._id}>{s.title}</option>)}
            </select>
            <input value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} className="bp-input" placeholder="Tags (comma separated)" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowModal(false)} className="bp-btn-secondary">Cancel</button>
              <button type="submit" className="bp-btn-primary">Create Task</button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
