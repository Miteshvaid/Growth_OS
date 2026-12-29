import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  CheckCircle2, Circle, Lock, Unlock, RefreshCw, Plus, Timer, Sprout,
  Sparkles, Calendar, BookOpen, ArrowRight, HeartHandshake, Zap,
} from "lucide-react";
import AppShell from "../components/AppShell";
import BotanicalGardenSVG from "../components/BotanicalGardenSVG";
import { useAuthStore } from "../lib/authStore";
import api, { getApiError } from "../lib/api";
import { toast } from "sonner";

export default function Today() {
  const { user, setAuth } = useAuthStore();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [energy, setEnergy] = useState(3);
  const [availableMins, setAvailableMins] = useState(user?.availableDailyMinutes || 60);
  const [quickTask, setQuickTask] = useState("");
  const [reflection, setReflection] = useState({ mood: "calm", wins: "", blockers: "", tomorrowFocus: "" });
  const [showReflection, setShowReflection] = useState(false);

  const loadToday = useCallback(async () => {
    try {
      const res = await api.get("/today");
      const payload = res.data?.data;
      setData(payload);
      if (payload?.plan) {
        setEnergy(payload.plan.energyLevel || 3);
        setAvailableMins(payload.plan.availableMinutes || 60);
      }
      if (payload?.reflection) {
        setReflection({
          mood: payload.reflection.mood || "calm",
          wins: payload.reflection.wins || "",
          blockers: payload.reflection.blockers || "",
          tomorrowFocus: payload.reflection.tomorrowFocus || "",
        });
      }
    } catch (err) {
      toast.error(getApiError(err, "Unable to load Today workspace."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadToday(); }, [loadToday]);

  const greeting = () => {
    const h = new Date().getHours();
    if (h < 12) return "Good morning";
    if (h < 17) return "Good afternoon";
    return "Good evening";
  };

  const handleRegenerate = async () => {
    try {
      const res = await api.post("/today/regenerate", { availableMinutes: availableMins, energyLevel: energy });
      setData((prev) => ({ ...prev, ...res.data?.data }));
      toast.success("Adaptive plan refreshed (locked items preserved).");
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleApprove = async () => {
    try {
      const res = await api.post("/today/approve");
      setData((prev) => ({ ...prev, plan: res.data?.data }));
      toast.success("Today's plan approved.");
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const toggleItem = async (item) => {
    const nextStatus = item.status === "completed" ? "pending" : "completed";
    try {
      const res = await api.patch(`/today/items/${item.itemId}`, { status: nextStatus });
      setData((prev) => ({ ...prev, plan: res.data?.data }));
      if (item.type === "task" && item.refId && nextStatus === "completed") {
        await api.put(`/tasks/${item.refId}`, { status: "done" });
        toast.success("Task completed! +20 XP");
        loadToday();
      }
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const toggleLock = async (item) => {
    try {
      const res = await api.patch(`/today/items/${item.itemId}`, { isLocked: !item.isLocked });
      setData((prev) => ({ ...prev, plan: res.data?.data }));
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleQuickTask = async (e) => {
    e.preventDefault();
    if (!quickTask.trim()) return;
    try {
      await api.post("/tasks", { title: quickTask.trim(), priority: "medium", estimatedMinutes: 25 });
      setQuickTask("");
      toast.success("Task added to Planner.");
      loadToday();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleComebackAccept = async () => {
    try {
      const ids = (data?.recovery?.recoveryTasks || []).map((t) => t._id);
      await api.post("/today/comeback", { taskIds: ids });
      toast.success("Welcome back! Backlog gently rescheduled.");
      loadToday();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleSaveReflection = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post("/today/reflection", { ...reflection, energyLevel: energy });
      toast.success(res.data?.data?.xpAwarded ? `Reflection saved! +${res.data.data.xpAwarded} XP` : "Reflection saved.");
      setShowReflection(false);
      loadToday();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const dismissWalkthrough = async () => {
    try {
      const { data: updated } = await api.put("/auth/profile", { onboardingWalkthroughSeen: true });
      setAuth({ ...user, ...updated });
    } catch {
      // ignore
    }
  };

  if (loading) {
    return (
      <AppShell title="Today">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bp-card h-80 animate-pulse bg-surface-alt" />
          <div className="bp-card h-80 animate-pulse bg-surface-alt" />
        </div>
      </AppShell>
    );
  }

  const plan = data?.plan;
  const summary = data?.summary || {};
  const topThree = (plan?.items || []).filter((i) => plan?.topThreeIds?.includes(i.itemId));

  return (
    <AppShell
      title={`${greeting()}, ${(user?.name || "Learner").split(" ")[0]}`}
      subtitle={new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}
      actions={
        <Link to="/focus" className="bp-btn-primary text-xs py-2 px-3">
          <Timer className="w-3.5 h-3.5" /> Start Focus
        </Link>
      }
    >
      <div className="space-y-6">
        {/* Contextual first-run walkthrough banner */}
        {user && !user.onboardingWalkthroughSeen && (
          <div className="bp-card p-5 bg-forest text-ivory flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-leaf uppercase tracking-wider mb-1">Quick Tour</p>
              <p className="text-sm">Your roadmap lives in <strong>My Journey</strong>, tasks in <strong>Planner</strong>, notes &amp; flashcards in <strong>Learning Studio</strong>, and your progress grows inside <strong>My Garden</strong>.</p>
            </div>
            <button onClick={dismissWalkthrough} className="shrink-0 px-4 py-2 rounded-xl bg-leaf text-forest text-xs font-semibold">Got it</button>
          </div>
        )}

        {/* Comeback Mode Banner */}
        {data?.recovery?.isComeback && (
          <div className="bp-card p-5 border-gold/50 bg-gold/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <HeartHandshake className="w-6 h-6 text-forest dark:text-gold shrink-0 mt-0.5" />
              <div>
                <h2 className="font-display font-bold text-ink">Comeback Mode Active</h2>
                <p className="text-sm text-ink-muted mt-0.5">{data.recovery.message}</p>
              </div>
            </div>
            <button onClick={handleComebackAccept} className="bp-btn-primary shrink-0 text-xs">
              Approve Gentle Reset
            </button>
          </div>
        )}

        {/* Key Daily Stats Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bp-card p-4">
            <p className="text-xs text-ink-muted">XP Earned Today</p>
            <p className="font-display text-2xl font-bold text-growth mt-1">{summary.xpToday || 0} XP</p>
            <p className="text-[11px] text-ink-muted mt-0.5">Level {summary.levelInfo?.level || 1} · {summary.levelInfo?.progressPercent || 0}%</p>
          </div>
          <div className="bp-card p-4">
            <p className="text-xs text-ink-muted">Focus Recorded</p>
            <p className="font-display text-2xl font-bold text-ink mt-1">{summary.focusMinutesToday || 0} min</p>
            <p className="text-[11px] text-ink-muted mt-0.5">{summary.sessionsToday || 0} session(s)</p>
          </div>
          <div className="bp-card p-4">
            <p className="text-xs text-ink-muted">Revisions Due</p>
            <p className="font-display text-2xl font-bold text-ink mt-1">{data?.dueRevisionsCount || 0}</p>
            <Link to="/studio?tab=revision" className="text-[11px] text-growth hover:underline mt-0.5 inline-block">Open review queue</Link>
          </div>
          <div className="bp-card p-4">
            <p className="text-xs text-ink-muted">Active Streak</p>
            <p className="font-display text-2xl font-bold text-ink mt-1">{summary.currentStreak || 0} days</p>
            <p className="text-[11px] text-ink-muted mt-0.5">{summary.completedTodayCount || 0} task(s) done today</p>
          </div>
        </div>

        {/* Main Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Adaptive Daily Plan Column */}
          <div className="lg:col-span-2 space-y-6">
            <div className="bp-card p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-ink flex items-center gap-2">
                    Adaptive Daily Plan
                    {plan?.status === "approved" && <span className="bp-badge bg-growth/15 text-growth">Approved</span>}
                  </h2>
                  <p className="text-xs text-ink-muted mt-0.5">
                    {plan?.totalPlannedMinutes || 0} min planned within your {availableMins} min capacity
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={handleRegenerate} className="bp-btn-secondary py-1.5 px-3 text-xs">
                    <RefreshCw className="w-3.5 h-3.5" /> Regenerate
                  </button>
                  {plan?.status !== "approved" && (
                    <button onClick={handleApprove} className="bp-btn-primary py-1.5 px-3 text-xs">
                      Approve Plan
                    </button>
                  )}
                </div>
              </div>

              {/* Energy & Time Check-In */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-3.5 rounded-xl bg-surface-alt border border-border">
                <div>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="font-medium text-ink flex items-center gap-1"><Zap className="w-3.5 h-3.5 text-gold" /> Energy check-in</span>
                    <span className="font-semibold text-ink">{energy} / 5</span>
                  </div>
                  <div className="flex gap-1.5">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        onClick={() => setEnergy(n)}
                        className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                          energy === n ? "bg-forest text-leaf dark:bg-leaf dark:text-forest" : "bg-surface border border-border text-ink-muted"
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="font-medium text-ink">Available time today</span>
                    <span className="font-semibold text-growth">{availableMins} min</span>
                  </div>
                  <input
                    type="range" min={15} max={240} step={15}
                    value={availableMins}
                    onChange={(e) => setAvailableMins(Number(e.target.value))}
                    className="w-full accent-growth mt-1"
                  />
                </div>
              </div>

              {/* AI Coach Recommendation Strip */}
              {plan?.aiRecommendation && (
                <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-growth/10 border border-growth/25 text-xs text-ink">
                  <Sparkles className="w-4 h-4 text-growth shrink-0 mt-0.5" />
                  <p>{plan.aiRecommendation}</p>
                </div>
              )}

              {/* Plan Items */}
              <div className="space-y-2.5">
                {(plan?.items || []).map((item) => {
                  const isDone = item.status === "completed";
                  const isTop = topThree.some((t) => t.itemId === item.itemId);
                  return (
                    <div
                      key={item.itemId}
                      className={`flex items-start gap-3 p-3.5 rounded-xl border transition-colors ${
                        isDone ? "bg-surface-alt/60 border-border opacity-75" : "bg-surface border-border hover:border-growth/40"
                      }`}
                    >
                      <button onClick={() => toggleItem(item)} className="mt-0.5 shrink-0" aria-label="Toggle completion">
                        {isDone ? <CheckCircle2 className="w-5 h-5 text-growth" /> : <Circle className="w-5 h-5 text-ink-muted" />}
                      </button>
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className={`text-sm font-medium ${isDone ? "line-through text-ink-muted" : "text-ink"}`}>{item.title}</p>
                          {isTop && <span className="bp-badge bg-gold/25 text-ink text-[10px]">Top 3</span>}
                          <span className="bp-badge bg-surface-alt text-ink-muted text-[10px] capitalize">{item.type}</span>
                        </div>
                        <p className="text-xs text-ink-muted mt-0.5">{item.estimatedMinutes} min · {item.reason}</p>
                      </div>
                      <button onClick={() => toggleLock(item)} title={item.isLocked ? "Unlock item" : "Lock item"} className="p-1.5 rounded-lg text-ink-muted hover:text-ink">
                        {item.isLocked ? <Lock className="w-3.5 h-3.5 text-growth" /> : <Unlock className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Quick Add Task */}
              <form onSubmit={handleQuickTask} className="flex gap-2 pt-2 border-t border-border">
                <input value={quickTask} onChange={(e) => setQuickTask(e.target.value)} className="bp-input flex-1" placeholder="Quickly add a task to your Planner…" />
                <button type="submit" className="bp-btn-secondary shrink-0"><Plus className="w-4 h-4" /> Add</button>
              </form>
            </div>

            {/* End-of-Day Reflection */}
            <div className="bp-card p-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-base font-bold text-ink">End-of-Day Reflection</h2>
                  <p className="text-xs text-ink-muted">Capture wins, blockers, and tomorrow's focus (+15 XP once daily).</p>
                </div>
                <button onClick={() => setShowReflection((v) => !v)} className="bp-btn-secondary text-xs py-1.5 px-3">
                  {showReflection ? "Hide" : data?.reflection ? "Edit Reflection" : "Write Reflection"}
                </button>
              </div>
              {showReflection && (
                <form onSubmit={handleSaveReflection} className="mt-4 pt-4 border-t border-border space-y-3">
                  <div className="flex flex-wrap gap-2">
                    {["energized", "calm", "focused", "tired", "overwhelmed"].map((m) => (
                      <button
                        key={m} type="button" onClick={() => setReflection({ ...reflection, mood: m })}
                        className={`px-3 py-1 rounded-full text-xs font-medium capitalize border ${reflection.mood === m ? "bg-forest text-leaf border-forest" : "bg-surface-alt border-border text-ink-muted"}`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                  <input value={reflection.wins} onChange={(e) => setReflection({ ...reflection, wins: e.target.value })} className="bp-input" placeholder="Today's wins…" />
                  <input value={reflection.blockers} onChange={(e) => setReflection({ ...reflection, blockers: e.target.value })} className="bp-input" placeholder="Any friction or blockers?" />
                  <input value={reflection.tomorrowFocus} onChange={(e) => setReflection({ ...reflection, tomorrowFocus: e.target.value })} className="bp-input" placeholder="One priority for tomorrow…" />
                  <button type="submit" className="bp-btn-primary text-xs">Save Reflection</button>
                </form>
              )}
            </div>
          </div>

          {/* Right Column: Garden Preview, Skill Progress, Deadlines */}
          <div className="space-y-6">
            <div className="bp-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold flex items-center gap-1.5"><Sprout className="w-4 h-4 text-growth" /> Your Garden</h2>
                <Link to="/garden" className="text-xs text-growth font-medium hover:underline">Open</Link>
              </div>
              <BotanicalGardenSVG items={data?.gardenPreview?.items || []} theme={data?.gardenPreview?.theme || "spring"} unlockedAreas={data?.gardenPreview?.unlockedAreas || 1} compact />
              <p className="text-xs text-ink-muted">{data?.gardenPreview?.itemCount || 0} botanical items growing · Area {data?.gardenPreview?.unlockedAreas || 1}/4</p>
            </div>

            <div className="bp-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold flex items-center gap-1.5"><BookOpen className="w-4 h-4 text-growth" /> Skill Progress</h2>
                <Link to="/journey" className="text-xs text-growth font-medium hover:underline">Skill Tree</Link>
              </div>
              {(data?.activeSkills || []).length === 0 ? (
                <p className="text-xs text-ink-muted">No skills yet. Set up your goal in My Journey.</p>
              ) : (
                <div className="space-y-3">
                  {data.activeSkills.slice(0, 4).map((sk) => (
                    <div key={sk._id} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-ink truncate pr-2">{sk.title}</span>
                        <span className="text-ink-muted shrink-0">
                          {sk.confidence === "insufficient" ? "New" : `${sk.masteryEstimate}%`}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-surface-alt overflow-hidden">
                        <div className="h-full bg-growth rounded-full" style={{ width: `${sk.confidence === "insufficient" ? 6 : sk.masteryEstimate}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bp-card p-5 space-y-3">
              <h2 className="font-display text-base font-bold flex items-center gap-1.5"><Calendar className="w-4 h-4 text-growth" /> Upcoming Deadlines</h2>
              {(data?.upcomingDeadlines || []).length === 0 ? (
                <p className="text-xs text-ink-muted">No upcoming task deadlines right now.</p>
              ) : (
                <div className="space-y-2">
                  {data.upcomingDeadlines.map((t) => (
                    <div key={t._id} className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-surface-alt">
                      <span className="font-medium text-ink truncate pr-2">{t.title}</span>
                      <span className="text-ink-muted shrink-0">{new Date(t.dueDate).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span>
                    </div>
                  ))}
                </div>
              )}
              <Link to="/studio?tab=revision" className="bp-btn-secondary w-full text-xs">
                Continue Learning <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
