import { useState, useEffect, useCallback } from "react";
import {
  ResponsiveContainer, AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip,
  CartesianGrid, PieChart, Pie, Cell,
} from "recharts";
import { BarChart3, Clock, BookOpen, Activity, FileDown } from "lucide-react";
import jsPDF from "jspdf";
import { toast } from "sonner";
import AppShell from "../components/AppShell";
import { Badge, Button, Card, ProgressBar, Skeleton, Tabs } from "../components/ui";
import api, { getApiError } from "../lib/api";

const HEAT_LEVELS = (mins) => {
  if (!mins || mins <= 0) return "bg-elevated border-border";
  if (mins < 30) return "bg-growth/25 border-growth/40";
  if (mins < 60) return "bg-growth/50 border-growth/60";
  if (mins < 120) return "bg-growth/75 border-growth";
  return "bg-growth border-growth";
};

export default function AnalyticsPage() {
  const [tab, setTab] = useState("overview"); // overview | focus | learning | history
  const [period, setPeriod] = useState(30);
  const [subjectId, setSubjectId] = useState("");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get("/analytics", {
        params: { period, ...(subjectId ? { subjectId } : {}) },
      });
      setData(res.data || null);
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setLoading(false);
    }
  }, [period, subjectId]);

  useEffect(() => { loadAnalytics(); }, [loadAnalytics]);

  const exportReportPDF = () => {
    const s = data?.summary || {};
    const doc = new jsPDF();
    doc.setFillColor(13, 17, 23);
    doc.rect(0, 0, 210, 32, "F");
    doc.setTextColor(240, 246, 252);
    doc.setFontSize(18);
    doc.text("GrowthOS — Learning Analytics Report", 14, 20);
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(11);
    doc.text(`Period: Last ${period} days`, 14, 46);
    doc.text(`Focused Study Time: ${s.totalFocusMinutes || 0} min (breaks excluded)`, 14, 56);
    doc.text(`Sessions Completed: ${s.totalSessions || 0} (avg ${s.avgSessionMinutes || 0} min)`, 14, 64);
    doc.text(`Task Completion Rate: ${s.completionRate || 0}% (${s.completedTasks || 0}/${s.totalTasks || 0})`, 14, 72);
    doc.text(`Syllabus Progress: ${s.syllabusPercent || 0}% (${s.topicsCompleted || 0}/${s.topicsTotal || 0} topics)`, 14, 80);
    doc.text(`Flashcard Review Accuracy: ${s.reviewAccuracy || 0}% (${s.reviewCount || 0} reviews)`, 14, 88);
    doc.text(`Average Quiz Score: ${s.avgQuizScore || 0}% (${s.quizAttemptsCount || 0} attempts)`, 14, 96);
    doc.text(`Current Streak: ${s.currentStreak || 0} days | Best Streak: ${s.maxStreak || 0} days`, 14, 104);
    doc.save(`GrowthOS_Analytics_${period}d.pdf`);
    toast.success("Analytics PDF exported.");
  };

  const s = data?.summary || {};
  const charts = data?.charts || {};

  return (
    <AppShell
      title="Analytics"
      subtitle="Real learning insights computed strictly from your study sessions, tasks, and revisions."
      actions={
        <div className="flex items-center gap-2 flex-wrap">
          <select className="go-input !py-1.5 !text-xs w-auto" value={period} onChange={(e) => setPeriod(Number(e.target.value))}>
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
          </select>
          <select className="go-input !py-1.5 !text-xs w-auto" value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
            <option value="">All Subjects</option>
            {(data?.subjects || []).map((sub) => <option key={sub._id} value={sub._id}>{sub.name}</option>)}
          </select>
          <Button variant="secondary" size="sm" onClick={exportReportPDF}><FileDown className="w-3.5 h-3.5" /> Export PDF</Button>
        </div>
      }
    >
      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: "overview", label: "Overview", icon: BarChart3 },
          { id: "focus", label: "Focus", icon: Clock },
          { id: "learning", label: "Learning", icon: BookOpen },
          { id: "history", label: "Activity History", icon: Activity },
        ]}
      />

      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">{[1, 2, 3, 4].map((i) => <Card key={i} className="p-4"><Skeleton className="h-14" /></Card>)}</div>
      ) : tab === "overview" ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { label: "Total Study Time", value: `${Math.round((s.totalFocusMinutes || 0) / 60 * 10) / 10}h`, sub: `${s.totalFocusMinutes || 0}m focused` },
              { label: "Task Completion", value: `${s.completionRate || 0}%`, sub: `${s.completedTasks || 0}/${s.totalTasks || 0} tasks` },
              { label: "Syllabus Progress", value: `${s.syllabusPercent || 0}%`, sub: `${s.topicsCompleted || 0}/${s.topicsTotal || 0} topics` },
              { label: "Study Streak", value: `${s.currentStreak || 0}d`, sub: `Best: ${s.maxStreak || 0} days` },
            ].map((stat) => (
              <Card key={stat.label} className="p-4">
                <div className="text-xs text-muted">{stat.label}</div>
                <div className="text-2xl font-semibold text-ink mt-1">{stat.value}</div>
                <div className="text-[11px] text-muted mt-0.5">{stat.sub}</div>
              </Card>
            ))}
          </div>

          <Card className="p-5 space-y-3">
            <h2 className="text-sm font-semibold text-ink">90-Day Study Consistency Heatmap</h2>
            <div className="flex flex-wrap gap-1">
              {(charts.heatmap || []).map((cell) => (
                <div
                  key={cell.date}
                  title={`${cell.date}: ${cell.minutes}m`}
                  className={`w-3.5 h-3.5 rounded-[3px] border ${HEAT_LEVELS(cell.minutes)}`}
                />
              ))}
            </div>
          </Card>

          <Card className="p-5 space-y-3">
            <h2 className="text-sm font-semibold text-ink">Daily Focus Trend (Minutes)</h2>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={charts.dailyTrend || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#30363D" opacity={0.4} />
                  <XAxis dataKey="date" stroke="#94A3B8" fontSize={11} />
                  <YAxis stroke="#94A3B8" fontSize={11} width={36} />
                  <Tooltip contentStyle={{ background: "#161B22", border: "1px solid #30363D", borderRadius: 8, fontSize: 12, color: "#F0F6FC" }} />
                  <Area type="monotone" dataKey="minutes" stroke="#818CF8" fill="#818CF8" fillOpacity={0.18} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      ) : tab === "focus" ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Card className="p-4"><div className="text-xs text-muted">Sessions</div><div className="text-2xl font-semibold text-ink mt-1">{s.totalSessions || 0}</div></Card>
            <Card className="p-4"><div className="text-xs text-muted">Avg Duration</div><div className="text-2xl font-semibold text-ink mt-1">{s.avgSessionMinutes || 0}m</div></Card>
            <Card className="p-4"><div className="text-xs text-muted">Timer vs Manual</div><div className="text-xl font-semibold text-ink mt-1">{s.timerSessions || 0} / {s.manualSessions || 0}</div></Card>
            <Card className="p-4"><div className="text-xs text-muted">Breaks Logged</div><div className="text-2xl font-semibold text-muted mt-1">{s.periodBreakMinutes || 0}m</div><div className="text-[10px] text-muted">Excluded from study time</div></Card>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card className="p-5 space-y-3">
              <h2 className="text-sm font-semibold text-ink">Subject Distribution</h2>
              {(charts.bySubject || []).length === 0 ? (
                <p className="text-xs text-muted">No subject-linked sessions yet.</p>
              ) : (
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={charts.bySubject} dataKey="minutes" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={3}>
                        {charts.bySubject.map((entry, idx) => <Cell key={idx} fill={entry.color || "#818CF8"} />)}
                      </Pie>
                      <Tooltip contentStyle={{ background: "#161B22", border: "1px solid #30363D", borderRadius: 8, fontSize: 12, color: "#F0F6FC" }} formatter={(v) => [`${v}m`, "Focus"]} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>
            <Card className="p-5 space-y-3">
              <h2 className="text-sm font-semibold text-ink">Study Time by Hour of Day</h2>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={charts.byHour || []}>
                    <XAxis dataKey="hour" stroke="#94A3B8" fontSize={10} tickLine={false} />
                    <YAxis stroke="#94A3B8" fontSize={10} width={30} />
                    <Tooltip contentStyle={{ background: "#161B22", border: "1px solid #30363D", borderRadius: 8, fontSize: 12, color: "#F0F6FC" }} />
                    <Bar dataKey="minutes" fill="#34D399" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>
        </div>
      ) : tab === "learning" ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card className="p-5 space-y-4">
            <h2 className="text-sm font-semibold text-ink">Assessment & Retention</h2>
            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-xs mb-1"><span className="text-muted">Flashcard Recall Accuracy</span><span className="text-ink font-medium">{s.reviewAccuracy || 0}%</span></div>
                <ProgressBar value={s.reviewAccuracy || 0} color="bg-growth" />
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1"><span className="text-muted">Average Quiz Score</span><span className="text-ink font-medium">{s.avgQuizScore || 0}%</span></div>
                <ProgressBar value={s.avgQuizScore || 0} color="bg-accent" />
              </div>
              <p className="text-[11px] text-muted leading-relaxed">
                GrowthOS separates raw study duration from assessment-based mastery. Complete quizzes and flashcard reviews to sharpen these estimates.
              </p>
            </div>
          </Card>
          <Card className="p-5 space-y-3">
            <h2 className="text-sm font-semibold text-ink">Topics Needing Attention</h2>
            {(data?.learning?.topicsNeedingAttention || []).length === 0 ? (
              <p className="text-xs text-muted">No weak topics flagged right now.</p>
            ) : (
              <div className="space-y-2">
                {data.learning.topicsNeedingAttention.map((tp) => (
                  <div key={tp._id} className="p-2.5 rounded-lg bg-bg border border-border flex items-center justify-between text-xs">
                    <span className="font-medium text-ink">{tp.title}</span>
                    <Badge color="warning">{tp.masteryEstimate || 0}% est.</Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      ) : (
        <Card className="p-5 space-y-3">
          <h2 className="text-sm font-semibold text-ink">Chronological Activity History</h2>
          {(data?.activityHistory || []).length === 0 ? (
            <p className="text-xs text-muted">No activity recorded yet.</p>
          ) : (
            <div className="divide-y divide-border">
              {data.activityHistory.map((ev) => (
                <div key={ev._id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="text-ink font-medium truncate">{ev.summary || ev.type.replace(/_/g, " ")}</div>
                    <div className="text-[11px] text-muted">{ev.type.replace(/_/g, " ")}</div>
                  </div>
                  <span className="font-mono text-[11px] text-muted shrink-0">{ev.dateKey}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}
    </AppShell>
  );
}
