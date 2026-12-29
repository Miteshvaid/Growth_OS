import { useState, useEffect, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  CheckCircle2, Circle, Play, Flame, Clock, Layers, GraduationCap,
  Plus, FileText, BookOpen, Timer, Calendar, ArrowRight, Activity,
} from "lucide-react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from "recharts";
import { toast } from "sonner";
import AppShell from "../components/AppShell";
import { Badge, Card, ProgressBar, Skeleton, EmptyState } from "../components/ui";
import { useAuthStore } from "../lib/authStore";
import api, { getApiError } from "../lib/api";

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

export default function DashboardPage() {
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(async () => {
    try {
      const res = await api.get("/dashboard");
      setData(res.data?.data || null);
    } catch (err) {
      toast.error(getApiError(err, "Unable to load dashboard."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadDashboard(); }, [loadDashboard]);

  const toggleTask = async (task) => {
    const nextStatus = task.status === "done" ? "todo" : "done";
    try {
      await api.put(`/tasks/${task._id}`, { status: nextStatus });
      toast.success(nextStatus === "done" ? "Task completed!" : "Task reopened.");
      loadDashboard();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const todayFormatted = new Date().toLocaleDateString("en-US", {
    weekday: "long", month: "long", day: "numeric",
  });

  const ov = data?.overview || {};
  const goalPct = ov.dailyGoalMinutes ? Math.min(100, Math.round(((ov.todayStudyMinutes || 0) / ov.dailyGoalMinutes) * 100)) : 0;

  return (
    <AppShell
      title={`${getGreeting()}, ${user?.name?.split(" ")[0] || "Student"}`}
      subtitle={`${todayFormatted} — Focus on what matters most today.`}
      actions={
        <div className="flex items-center gap-2">
          <Link to="/focus" className="go-btn-primary">
            <Play className="w-3.5 h-3.5" /> Start Focus
          </Link>
          <Link to="/planner?new=task" className="go-btn-secondary">
            <Plus className="w-3.5 h-3.5" /> Add Task
          </Link>
        </div>
      }
    >
      {/* Daily Overview Metrics */}
      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[1, 2, 3, 4].map((i) => <Card key={i} className="p-4"><Skeleton className="h-12" /></Card>)}
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Card className="p-4 space-y-2">
            <div className="flex items-center justify-between text-xs text-muted">
              <span>Today's Study Time</span>
              <Clock className="w-3.5 h-3.5 text-growth" />
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-semibold text-ink">{ov.todayStudyMinutes || 0}m</span>
              <span className="text-xs text-muted">/ {ov.dailyGoalMinutes || 120}m</span>
            </div>
            <ProgressBar value={goalPct} color="bg-growth" />
          </Card>

          <Card className="p-4 space-y-2">
            <div className="flex items-center justify-between text-xs text-muted">
              <span>Tasks Progress</span>
              <CheckCircle2 className="w-3.5 h-3.5 text-accent" />
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-semibold text-ink">{ov.completedTasksToday || 0}</span>
              <span className="text-xs text-muted">done today • {ov.pendingTasks || 0} pending</span>
            </div>
            <Link to="/planner" className="text-[11px] text-accent hover:underline inline-flex items-center gap-1">
              Open Planner <ArrowRight className="w-3 h-3" />
            </Link>
          </Card>

          <Card className="p-4 space-y-2">
            <div className="flex items-center justify-between text-xs text-muted">
              <span>Revision Due</span>
              <Layers className="w-3.5 h-3.5 text-warning" />
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-semibold text-ink">{ov.revisionCardsDue || 0}</span>
              <span className="text-xs text-muted">flashcards</span>
            </div>
            <Link to="/revision" className="text-[11px] text-warning hover:underline inline-flex items-center gap-1">
              Start Revision <ArrowRight className="w-3 h-3" />
            </Link>
          </Card>

          <Card className="p-4 space-y-2">
            <div className="flex items-center justify-between text-xs text-muted">
              <span>Study Streak</span>
              <Flame className="w-3.5 h-3.5 text-growth" />
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-semibold text-ink">{ov.streak || 0}</span>
              <span className="text-xs text-muted">consecutive days</span>
            </div>
            <span className="text-[11px] text-muted">{ov.subjectsCount || 0} subjects • {ov.topicsCount || 0} topics</span>
          </Card>
        </div>
      )}

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Today's Plan + Weekly Chart */}
        <div className="lg:col-span-8 space-y-4">
          <Card className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-ink">Today's Plan</h2>
                <p className="text-xs text-muted">Complete tasks or launch a linked Focus Studio session.</p>
              </div>
              <Link to="/planner" className="text-xs text-accent hover:underline">View all</Link>
            </div>

            {loading ? (
              <div className="space-y-2">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-11" />)}</div>
            ) : (data?.todaysPlan || []).length === 0 ? (
              <EmptyState
                icon={CheckCircle2}
                title="No tasks scheduled yet"
                description="Add a task in Study Planner to start tracking your daily plan."
                action={<Link to="/planner?new=task" className="go-btn-primary">Create Task</Link>}
              />
            ) : (
              <div className="divide-y divide-border">
                {data.todaysPlan.map((task) => {
                  const done = task.status === "done";
                  return (
                    <div key={task._id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <button
                          onClick={() => toggleTask(task)}
                          aria-label={done ? "Mark task incomplete" : "Mark task complete"}
                          className="mt-0.5 text-muted hover:text-growth shrink-0"
                        >
                          {done ? <CheckCircle2 className="w-4 h-4 text-growth" /> : <Circle className="w-4 h-4" />}
                        </button>
                        <div className="min-w-0">
                          <div className={`text-sm font-medium truncate ${done ? "line-through text-muted" : "text-ink"}`}>
                            {task.title}
                          </div>
                          <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                            {task.subjectId?.name && (
                              <span className="text-[11px] text-muted">{task.subjectId.name}</span>
                            )}
                            <span className="text-[11px] text-muted">{task.estimatedMinutes || 30}m est.</span>
                            <Badge color={task.priority === "high" ? "danger" : task.priority === "low" ? "growth" : "warning"}>
                              {task.priority}
                            </Badge>
                          </div>
                        </div>
                      </div>
                      {!done && (
                        <button
                          onClick={() => navigate(`/focus?task=${task._id}&subject=${task.subjectId?._id || ""}&topic=${task.topicId?._id || ""}`)}
                          className="go-btn-secondary !px-2.5 !py-1 !text-xs shrink-0"
                        >
                          <Play className="w-3 h-3 text-growth" /> Focus
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          {/* Weekly Study Activity */}
          <Card className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-ink">Weekly Study Activity</h2>
                <p className="text-xs text-muted">Focused minutes over the last 7 days (breaks excluded).</p>
              </div>
              <Link to="/analytics" className="text-xs text-accent hover:underline">Full Analytics</Link>
            </div>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data?.weeklyStudy || []}>
                  <XAxis dataKey="label" stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} width={34} />
                  <Tooltip
                    contentStyle={{ background: "#161B22", border: "1px solid #30363D", borderRadius: 8, fontSize: 12, color: "#F0F6FC" }}
                    formatter={(val) => [`${val} min`, "Focused"]}
                  />
                  <Bar dataKey="minutes" fill="#34D399" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>

        {/* Right: Continue Learning, Exams, Quick Actions, Activity */}
        <div className="lg:col-span-4 space-y-4">
          {data?.continueLearning && (
            <Card className="p-4 space-y-2.5 border-accent/30">
              <div className="text-[11px] font-medium uppercase tracking-wider text-accent">Continue Learning</div>
              <div className="text-sm font-semibold text-ink">
                {data.continueLearning.topic?.title || data.continueLearning.subject?.name || data.continueLearning.activityType}
              </div>
              {data.continueLearning.subject?.name && (
                <div className="text-xs text-muted">{data.continueLearning.subject.name}</div>
              )}
              <button
                onClick={() => navigate(`/focus?subject=${data.continueLearning.subject?._id || ""}&topic=${data.continueLearning.topic?._id || ""}`)}
                className="go-btn-primary w-full !py-1.5 !text-xs"
              >
                <Play className="w-3 h-3" /> Resume Focus
              </button>
            </Card>
          )}

          {/* Upcoming Exams */}
          <Card className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-ink flex items-center gap-1.5">
                <GraduationCap className="w-4 h-4 text-accent" /> Upcoming Exams
              </h2>
              <Link to="/exams" className="text-xs text-accent hover:underline">Manage</Link>
            </div>
            {(data?.upcomingExams || []).length === 0 ? (
              <p className="text-xs text-muted">No upcoming exams added yet.</p>
            ) : (
              <div className="space-y-2.5">
                {data.upcomingExams.map((ex) => (
                  <div key={ex._id} className="p-3 rounded-lg bg-bg border border-border space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-ink truncate">{ex.name}</span>
                      <Badge color={ex.daysRemaining <= 7 ? "danger" : "accent"}>{ex.daysRemaining}d left</Badge>
                    </div>
                    <ProgressBar value={ex.completionPercent} color="bg-accent" />
                    <div className="text-[11px] text-muted">{ex.completedTopics}/{ex.totalTopics} topics completed</div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Quick Actions */}
          <Card className="p-4 space-y-2.5">
            <h2 className="text-sm font-semibold text-ink">Quick Actions</h2>
            <div className="grid grid-cols-2 gap-2">
              {[
                { label: "Create Task", to: "/planner?new=task", icon: Plus },
                { label: "Create Note", to: "/garden?tab=notes&new=1", icon: FileText },
                { label: "Add Subject", to: "/garden?new=subject", icon: BookOpen },
                { label: "Focus Session", to: "/focus", icon: Timer },
                { label: "Log Offline", to: "/focus?mode=manual", icon: Calendar },
                { label: "Add Exam", to: "/exams?new=1", icon: GraduationCap },
              ].map((qa) => {
                const Icon = qa.icon;
                return (
                  <Link
                    key={qa.label}
                    to={qa.to}
                    className="flex items-center gap-2 p-2.5 rounded-lg bg-bg border border-border text-xs text-ink hover:bg-elevated transition-colors"
                  >
                    <Icon className="w-3.5 h-3.5 text-muted shrink-0" />
                    <span className="truncate">{qa.label}</span>
                  </Link>
                );
              })}
            </div>
          </Card>

          {/* Recent Activity */}
          <Card className="p-4 space-y-3">
            <h2 className="text-sm font-semibold text-ink flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-growth" /> Recent Activity
            </h2>
            {(data?.recentActivity || []).length === 0 ? (
              <p className="text-xs text-muted">Your learning events will appear here.</p>
            ) : (
              <div className="space-y-2.5">
                {data.recentActivity.slice(0, 6).map((act) => (
                  <div key={act._id} className="flex items-start justify-between gap-2 text-xs">
                    <span className="text-ink leading-snug">{act.summary || act.type.replace(/_/g, " ")}</span>
                    <span className="text-[11px] text-muted shrink-0">{act.dateKey}</span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
