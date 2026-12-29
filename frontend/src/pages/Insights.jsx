import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import { Sparkles, CheckCircle2, AlertTriangle, Scale, Compass } from "lucide-react";
import AppShell from "../components/AppShell";
import api, { getApiError } from "../lib/api";
import { toast } from "sonner";

const HEAT_COLORS = [
  "bg-surface-alt border-border",
  "bg-leaf/40 border-leaf/60",
  "bg-leaf/80 border-growth/40",
  "bg-growth/80 border-growth",
  "bg-forest border-forest",
];

export default function Insights() {
  const navigate = useNavigate();
  const [period, setPeriod] = useState(30);
  const [data, setData] = useState(null);
  const [coach, setCoach] = useState(null);
  const [selectedDay, setSelectedDay] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadInsights = useCallback(async () => {
    setLoading(true);
    try {
      const [aRes, cRes] = await Promise.all([
        api.get("/analytics", { params: { period } }),
        api.get("/analytics/coach"),
      ]);
      setData(aRes.data);
      setCoach(cRes.data?.data || null);
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setLoading(false);
    }
  }, [period]);

  useEffect(() => { loadInsights(); }, [loadInsights]);

  const applyRecommendation = async (rec) => {
    if (rec.actionType === "navigate" && rec.actionPath) {
      navigate(rec.actionPath);
      return;
    }
    if (rec.actionType === "create_task" && rec.payload) {
      try {
        await api.post("/analytics/coach/apply", rec.payload);
        toast.success("Added recommended task to Planner!");
      } catch (err) {
        toast.error(getApiError(err));
      }
    }
  };

  const s = data?.summary || {};
  const rc = data?.realityCheck || {};
  const profile = data?.productivityProfile || {};

  return (
    <AppShell
      title="Growth Insights"
      subtitle="Timezone-aware learning analytics, Reality Check, and your AI Growth Coach"
      actions={
        <select value={period} onChange={(e) => setPeriod(Number(e.target.value))} className="bp-input py-1.5 px-3 text-xs w-auto">
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
          <option value={90}>Last 90 days</option>
          <option value={365}>Last 365 days</option>
        </select>
      }
    >
      {loading ? (
        <div className="bp-card h-96 animate-pulse bg-surface-alt" />
      ) : (
        <div className="space-y-6">
          {/* Summary KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="bp-card p-4">
              <p className="text-xs text-ink-muted">Focus Recorded</p>
              <p className="font-display text-2xl font-bold text-ink mt-1">{s.totalFocusMinutes || 0}m</p>
            </div>
            <div className="bp-card p-4">
              <p className="text-xs text-ink-muted">Tasks Done ({period}d)</p>
              <p className="font-display text-2xl font-bold text-ink mt-1">{s.windowCompletedTasks || 0}</p>
            </div>
            <div className="bp-card p-4">
              <p className="text-xs text-ink-muted">XP Earned</p>
              <p className="font-display text-2xl font-bold text-growth mt-1">{s.xpEarned || 0}</p>
            </div>
            <div className="bp-card p-4">
              <p className="text-xs text-ink-muted">Revision Recall</p>
              <p className="font-display text-2xl font-bold text-ink mt-1">{s.revisionAccuracy !== null ? `${s.revisionAccuracy}%` : "—"}</p>
            </div>
            <div className="bp-card p-4">
              <p className="text-xs text-ink-muted">Current Streak</p>
              <p className="font-display text-2xl font-bold text-ink mt-1">{s.currentStreak || 0}d</p>
            </div>
          </div>

          {/* Focus Trend Chart */}
          <div className="bp-card p-6 space-y-3">
            <h2 className="font-display text-base font-bold">Focus Minutes Trend</h2>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data?.trends?.focus || []}>
                  <defs>
                    <linearGradient id="bpFocusFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#52966B" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#52966B" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(16,43,35,0.08)" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={(v) => v.slice(5)} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Area type="monotone" dataKey="minutes" stroke="#52966B" strokeWidth={2} fill="url(#bpFocusFill)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* GitHub-Style Activity Heatmap */}
          <div className="bp-card p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold">Annual Activity Heatmap ({data?.timezone || "UTC"})</h2>
              {selectedDay && (
                <span className="text-xs text-ink-muted">
                  <strong>{selectedDay.date}</strong>: {selectedDay.focusMinutes}m focus · {selectedDay.tasksCompleted} task(s) · {selectedDay.xp} XP
                </span>
              )}
            </div>
            <div className="overflow-x-auto pb-2">
              <div className="grid grid-flow-col grid-rows-7 gap-1 w-max">
                {(data?.heatmap || []).map((day) => (
                  <button
                    key={day.date}
                    title={`${day.date}: ${day.focusMinutes}m, ${day.tasksCompleted} tasks, ${day.xp} XP`}
                    onClick={() => setSelectedDay(day)}
                    className={`w-3 h-3 rounded-[3px] border transition ${HEAT_COLORS[day.level] || HEAT_COLORS[0]}`}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Reality Check + Productivity Profile */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bp-card p-6 space-y-4">
              <h2 className="font-display text-base font-bold flex items-center gap-2"><Scale className="w-4 h-4 text-growth" /> Reality Check (Planned vs Actual)</h2>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-surface-alt"><p className="text-ink-muted">Planning Accuracy</p><p className="text-lg font-bold text-ink mt-0.5">{rc.planningAccuracy !== null ? `${rc.planningAccuracy}%` : "Insufficient"}</p></div>
                <div className="p-3 rounded-xl bg-surface-alt"><p className="text-ink-muted">Actual / Planned Min</p><p className="text-lg font-bold text-ink mt-0.5">{rc.actualFocusMinutes || 0} / {rc.plannedMinutes || 0}</p></div>
              </div>
              <ul className="space-y-1.5 text-xs text-ink-muted">
                {(rc.recommendations || []).map((r, i) => <li key={i} className="flex items-start gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-growth mt-0.5 shrink-0" />{r}</li>)}
              </ul>
            </div>

            <div className="bp-card p-6 space-y-4">
              <h2 className="font-display text-base font-bold flex items-center gap-2"><Compass className="w-4 h-4 text-growth" /> Productivity Profile</h2>
              {profile.sufficientData ? (
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-surface-alt"><p className="text-ink-muted">Typical Focus Block</p><p className="font-bold text-ink mt-0.5">{profile.typicalFocusMinutes ? `${profile.typicalFocusMinutes} min` : "—"}</p></div>
                  <div className="p-3 rounded-xl bg-surface-alt"><p className="text-ink-muted">Best Observed Window</p><p className="font-bold text-ink mt-0.5">{profile.bestFocusWindow || "—"}</p></div>
                  <div className="p-3 rounded-xl bg-surface-alt"><p className="text-ink-muted">Active Days (30d)</p><p className="font-bold text-ink mt-0.5">{profile.consistencyDaysLast30 || 0} / 30</p></div>
                  <div className="p-3 rounded-xl bg-surface-alt"><p className="text-ink-muted">Avg Quiz Score</p><p className="font-bold text-ink mt-0.5">{s.avgQuizScore !== null ? `${s.avgQuizScore}%` : "—"}</p></div>
                </div>
              ) : (
                <p className="text-xs text-ink-muted">Record at least 3 focus sessions or tasks to reveal your pattern observations.</p>
              )}
              <p className="text-[11px] text-ink-muted">{profile.disclaimer}</p>
            </div>
          </div>

          {/* Grounded Personal AI Growth Coach */}
          <div className="bp-card p-6 space-y-4">
            <div>
              <h2 className="font-display text-lg font-bold flex items-center gap-2"><Sparkles className="w-4 h-4 text-growth" /> Personal Growth Coach</h2>
              <p className="text-xs text-ink-muted mt-0.5">{coach?.summary}</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(coach?.recommendations || []).map((rec) => (
                <div key={rec.id} className="p-4 rounded-xl bg-surface-alt border border-border flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="bp-badge bg-growth/15 text-growth capitalize">{rec.category}</span>
                      {rec.priority === "high" && <AlertTriangle className="w-3.5 h-3.5 text-gold" />}
                    </div>
                    <h3 className="text-sm font-bold text-ink">{rec.title}</h3>
                    <p className="text-xs text-ink-muted mt-1 leading-relaxed">{rec.detail}</p>
                  </div>
                  <button onClick={() => applyRecommendation(rec)} className="bp-btn-secondary py-1.5 text-xs w-fit">
                    {rec.actionLabel}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
