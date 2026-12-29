import { useState, useEffect, useRef, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Play, Pause, RotateCcw, Square, Volume2, VolumeX, Maximize2, Minimize2,
  Bell, CheckCircle2, Plus, Trash2, Clock, AlertCircle,
} from "lucide-react";
import { toast } from "sonner";
import AppShell from "../components/AppShell";
import { Badge, Button, Card, Modal, ProgressBar, Tabs } from "../components/ui";
import { useAuthStore } from "../lib/authStore";
import api, { getApiError } from "../lib/api";

const TIMER_KEY = "growthos_focus_timer_v2";

function formatClock(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function playGentleChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    [523.25, 659.25].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.18);
      gain.gain.setValueAtTime(0.12, now + idx * 0.18);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.18 + 0.9);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.18);
      osc.stop(now + idx * 0.18 + 0.9);
    });
  } catch {
    // ignore audio block
  }
}

function startAmbient(type, volume = 0.08) {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx || type === "none") return null;
  const ctx = new AudioCtx();
  const bufferSize = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < bufferSize; i++) {
    const white = Math.random() * 2 - 1;
    if (type === "whitenoise") {
      data[i] = white * 0.4;
    } else if (type === "rain") {
      data[i] = (last + 0.04 * white) / 1.04;
      last = data[i];
      data[i] *= 2.4;
    } else if (type === "forest") {
      data[i] = (last + 0.015 * white) / 1.015;
      last = data[i];
      data[i] *= 3.0;
    } else {
      // cafe warm brown hum
      data[i] = (last + 0.025 * white) / 1.025;
      last = data[i];
      data[i] *= 2.1;
    }
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const gain = ctx.createGain();
  gain.gain.value = volume;
  source.connect(gain);
  gain.connect(ctx.destination);
  source.start();
  return { ctx, source, gain };
}

export default function FocusStudioPage() {
  const user = useAuthStore((s) => s.user);
  const [params] = useSearchParams();

  const [mode, setMode] = useState(params.get("mode") === "manual" ? "manual" : "pomodoro");
  const [phase, setPhase] = useState("focus"); // focus | shortBreak | longBreak
  const [focusMins, setFocusMins] = useState(user?.pomodoroFocusMinutes || 25);
  const [shortBreakMins, setShortBreakMins] = useState(user?.pomodoroShortBreakMinutes || 5);
  const [longBreakMins, setLongBreakMins] = useState(user?.pomodoroLongBreakMinutes || 15);
  const [cycles, setCycles] = useState(user?.pomodoroCycles || 4);
  const [completedCycles, setCompletedCycles] = useState(0);
  const [autoTransition, setAutoTransition] = useState(false);

  const [subjects, setSubjects] = useState([]);
  const [topics, setTopics] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [todaySummary, setTodaySummary] = useState({ totalFocusMinutes: 0, dailyGoalMinutes: 120, totalSessions: 0, sessions: [] });

  const [subjectId, setSubjectId] = useState(params.get("subject") || "");
  const [topicId, setTopicId] = useState(params.get("topic") || "");
  const [taskId, setTaskId] = useState(params.get("task") || "");

  // Timestamp-based timer state (reliable across refresh & background tab throttling!)
  const [isRunning, setIsRunning] = useState(false);
  const [targetEndMs, setTargetEndMs] = useState(null);
  const [startedAtMs, setStartedAtMs] = useState(null);
  const [remainingMs, setRemainingMs] = useState((user?.pomodoroFocusMinutes || 25) * 60000);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [distractions, setDistractions] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);

  // Ambient sound
  const [ambientType, setAmbientType] = useState("none");
  const [volume, setVolume] = useState(0.08);
  const ambientRef = useRef(null);

  // Completion modal
  const [completeModal, setCompleteModal] = useState(null);
  const [reflectionForm, setReflectionForm] = useState({ focusRating: 4, reflection: "", markTaskDone: false, scheduleRevisionDate: "" });

  // Manual log form
  const [manualForm, setManualForm] = useState({
    activityType: "Studying",
    durationMinutes: 45,
    dateKey: new Date().toISOString().slice(0, 10),
    focusRating: 4,
    reflection: "",
  });

  const finishedRef = useRef(false);
  const activeIdempRef = useRef(null);

  const loadData = useCallback(async () => {
    try {
      const [sRes, tpRes, tkRes, tdRes] = await Promise.all([
        api.get("/knowledge/subjects"),
        api.get("/knowledge/topics"),
        api.get("/tasks", { params: { archived: "false" } }),
        api.get("/sessions/today"),
      ]);
      setSubjects(sRes.data?.data || []);
      setTopics(tpRes.data?.data || []);
      setTasks((Array.isArray(tkRes.data) ? tkRes.data : []).filter((t) => t.status !== "done"));
      setTodaySummary(tdRes.data?.data || { totalFocusMinutes: 0, dailyGoalMinutes: 120, totalSessions: 0, sessions: [] });
    } catch {
      // ignore initial error
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  // Restore timer state from localStorage across page refreshes
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(TIMER_KEY) || "null");
      if (!saved) return;
      if (saved.mode && params.get("mode") !== "manual") setMode(saved.mode);
      if (saved.phase) setPhase(saved.phase);
      if (saved.subjectId && !params.get("subject")) setSubjectId(saved.subjectId);
      if (saved.topicId && !params.get("topic")) setTopicId(saved.topicId);
      if (saved.taskId && !params.get("task")) setTaskId(saved.taskId);
      if (saved.distractions) setDistractions(saved.distractions);
      if (saved.idempotencyKey) activeIdempRef.current = saved.idempotencyKey;

      if (saved.isRunning) {
        if (saved.mode === "pomodoro" && saved.targetEndMs) {
          const left = saved.targetEndMs - Date.now();
          if (left > 0) {
            setTargetEndMs(saved.targetEndMs);
            setStartedAtMs(saved.startedAtMs);
            setRemainingMs(left);
            setIsRunning(true);
          } else {
            setRemainingMs(0);
            localStorage.removeItem(TIMER_KEY);
          }
        } else if (saved.mode === "stopwatch" && saved.startedAtMs) {
          setStartedAtMs(saved.startedAtMs);
          setElapsedMs(Date.now() - saved.startedAtMs);
          setIsRunning(true);
        }
      } else if (saved.remainingMs) {
        setRemainingMs(saved.remainingMs);
      }
    } catch {
      localStorage.removeItem(TIMER_KEY);
    }
  }, []);

  // Persist running state
  useEffect(() => {
    if (isRunning || remainingMs < focusMins * 60000) {
      localStorage.setItem(
        TIMER_KEY,
        JSON.stringify({
          mode, phase, isRunning, targetEndMs, startedAtMs, remainingMs,
          subjectId, topicId, taskId, distractions, idempotencyKey: activeIdempRef.current,
        })
      );
    }
  }, [mode, phase, isRunning, targetEndMs, startedAtMs, remainingMs, subjectId, topicId, taskId, distractions, focusMins]);

  // Ambient sound lifecycle
  useEffect(() => {
    if (ambientRef.current) {
      try { ambientRef.current.source.stop(); ambientRef.current.ctx.close(); } catch {}
      ambientRef.current = null;
    }
    if (ambientType !== "none") {
      try { ambientRef.current = startAmbient(ambientType, volume); } catch {}
    }
    return () => {
      if (ambientRef.current) {
        try { ambientRef.current.source.stop(); ambientRef.current.ctx.close(); } catch {}
        ambientRef.current = null;
      }
    };
  }, [ambientType]);

  useEffect(() => {
    if (ambientRef.current?.gain) {
      ambientRef.current.gain.gain.value = volume;
    }
  }, [volume]);

  const finishPomodoroPhase = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setIsRunning(false);
    setTargetEndMs(null);
    playGentleChime();
    localStorage.removeItem(TIMER_KEY);

    if ("Notification" in window && Notification.permission === "granted") {
      new Notification(phase === "focus" ? "Focus session complete!" : "Break finished!", {
        body: phase === "focus" ? `You completed ${focusMins}m of deep focus.` : "Ready to start your next session?",
        icon: "/favicon.svg",
      });
    }

    if (phase === "focus") {
      const nextCycles = completedCycles + 1;
      setCompletedCycles(nextCycles);
      setCompleteModal({
        mode: "pomodoro",
        durationMinutes: focusMins,
        startedAt: startedAtMs ? new Date(startedAtMs).toISOString() : new Date(Date.now() - focusMins * 60000).toISOString(),
        endedAt: new Date().toISOString(),
        distractionCount: distractions,
        idempotencyKey: activeIdempRef.current || `pomo-${Date.now()}`,
        isBreak: false,
      });
      if (autoTransition) {
        const nextPhase = nextCycles % cycles === 0 ? "longBreak" : "shortBreak";
        setPhase(nextPhase);
        setRemainingMs((nextPhase === "longBreak" ? longBreakMins : shortBreakMins) * 60000);
      }
    } else {
      toast.info("Break ended — time to refocus!");
      setPhase("focus");
      setRemainingMs(focusMins * 60000);
    }
  }, [phase, focusMins, completedCycles, cycles, longBreakMins, shortBreakMins, autoTransition, startedAtMs, distractions]);

  // Accurate tick driven by Date.now()
  useEffect(() => {
    if (!isRunning) return;
    const interval = setInterval(() => {
      if (mode === "pomodoro" && targetEndMs) {
        const left = targetEndMs - Date.now();
        if (left <= 0) {
          setRemainingMs(0);
          finishPomodoroPhase();
        } else {
          setRemainingMs(left);
        }
      } else if (mode === "stopwatch" && startedAtMs) {
        setElapsedMs(Date.now() - startedAtMs);
      }
    }, 250);
    return () => clearInterval(interval);
  }, [isRunning, mode, targetEndMs, startedAtMs, finishPomodoroPhase]);

  const handleStart = () => {
    finishedRef.current = false;
    if (!activeIdempRef.current) {
      activeIdempRef.current = `sess-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    }
    if (mode === "pomodoro") {
      const dur = remainingMs > 0 ? remainingMs : (phase === "focus" ? focusMins : phase === "shortBreak" ? shortBreakMins : longBreakMins) * 60000;
      const now = Date.now();
      setStartedAtMs((prev) => prev || now);
      setTargetEndMs(now + dur);
      setIsRunning(true);
    } else if (mode === "stopwatch") {
      setStartedAtMs(Date.now() - elapsedMs);
      setIsRunning(true);
    }
  };

  const handlePause = () => {
    if (mode === "pomodoro" && targetEndMs) {
      setRemainingMs(Math.max(0, targetEndMs - Date.now()));
    }
    setTargetEndMs(null);
    setIsRunning(false);
  };

  const handleReset = () => {
    setIsRunning(false);
    setTargetEndMs(null);
    setStartedAtMs(null);
    setDistractions(0);
    activeIdempRef.current = null;
    localStorage.removeItem(TIMER_KEY);
    if (mode === "pomodoro") {
      const mins = phase === "focus" ? focusMins : phase === "shortBreak" ? shortBreakMins : longBreakMins;
      setRemainingMs(mins * 60000);
    } else {
      setElapsedMs(0);
    }
  };

  const handleFinishStopwatch = () => {
    const mins = Math.max(1, Math.round(elapsedMs / 60000));
    setIsRunning(false);
    localStorage.removeItem(TIMER_KEY);
    setCompleteModal({
      mode: "stopwatch",
      durationMinutes: mins,
      startedAt: startedAtMs ? new Date(startedAtMs).toISOString() : new Date(Date.now() - elapsedMs).toISOString(),
      endedAt: new Date().toISOString(),
      distractionCount: distractions,
      idempotencyKey: activeIdempRef.current || `sw-${Date.now()}`,
      isBreak: false,
    });
  };

  const switchPhase = (next) => {
    setIsRunning(false);
    setTargetEndMs(null);
    setPhase(next);
    const mins = next === "focus" ? focusMins : next === "shortBreak" ? shortBreakMins : longBreakMins;
    setRemainingMs(mins * 60000);
  };

  const handleSaveSession = async (e) => {
    e.preventDefault();
    if (!completeModal) return;
    try {
      await api.post("/sessions", {
        ...completeModal,
        subjectId: subjectId || null,
        topicId: topicId || null,
        taskId: taskId || null,
        activityType: phase === "focus" ? "Studying" : "Break",
        focusRating: Number(reflectionForm.focusRating) || 4,
        reflection: reflectionForm.reflection,
        markTaskDone: Boolean(reflectionForm.markTaskDone && taskId),
        scheduleRevisionDate: reflectionForm.scheduleRevisionDate || null,
      });
      toast.success(`Saved ${completeModal.durationMinutes}m focus session!`);
      setCompleteModal(null);
      setReflectionForm({ focusRating: 4, reflection: "", markTaskDone: false, scheduleRevisionDate: "" });
      handleReset();
      loadData();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post("/sessions", {
        mode: "manual",
        activityType: manualForm.activityType,
        durationMinutes: Number(manualForm.durationMinutes) || 30,
        dateKey: manualForm.dateKey,
        focusRating: Number(manualForm.focusRating) || 4,
        reflection: manualForm.reflection,
        subjectId: subjectId || null,
        topicId: topicId || null,
        taskId: taskId || null,
        isBreak: manualForm.activityType === "Break",
      });
      toast.success("Manual study activity logged!");
      setManualForm({ ...manualForm, reflection: "" });
      loadData();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const requestNotifications = async () => {
    if (!("Notification" in window)) {
      toast.info("Browser notifications are not supported on this device.");
      return;
    }
    const perm = await Notification.requestPermission();
    toast.info(perm === "granted" ? "Timer notifications enabled." : "Notifications blocked in browser settings.");
  };

  const totalPhaseMs = (phase === "focus" ? focusMins : phase === "shortBreak" ? shortBreakMins : longBreakMins) * 60000;
  const pct = mode === "pomodoro" ? Math.max(0, Math.min(100, ((totalPhaseMs - remainingMs) / totalPhaseMs) * 100)) : 0;
  const circumference = 2 * Math.PI * 110;
  const strokeOffset = circumference * (1 - pct / 100);
  const filteredTopics = topics.filter((tp) => !subjectId || tp.subjectId === subjectId);
  const goalPct = todaySummary.dailyGoalMinutes ? Math.min(100, Math.round((todaySummary.totalFocusMinutes / todaySummary.dailyGoalMinutes) * 100)) : 0;

  return (
    <AppShell
      title={fullscreen ? undefined : "Focus Studio"}
      subtitle={fullscreen ? undefined : "Distraction-free study timer with timestamp persistence and manual logging."}
      actions={!fullscreen && (
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={requestNotifications}><Bell className="w-3.5 h-3.5" /> Alerts</Button>
          <Button variant="secondary" size="sm" onClick={() => setFullscreen(true)}><Maximize2 className="w-3.5 h-3.5" /> Fullscreen</Button>
        </div>
      )}
    >
      <div className={fullscreen ? "fixed inset-0 z-50 bg-bg p-6 flex flex-col items-center justify-center overflow-y-auto" : "space-y-4"}>
        {fullscreen && (
          <Button variant="secondary" size="sm" className="absolute top-5 right-5" onClick={() => setFullscreen(false)}>
            <Minimize2 className="w-3.5 h-3.5" /> Exit Fullscreen
          </Button>
        )}

        {!fullscreen && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <Tabs
              active={mode}
              onChange={(m) => { setIsRunning(false); setMode(m); }}
              tabs={[
                { id: "pomodoro", label: "Pomodoro" },
                { id: "stopwatch", label: "Stopwatch" },
                { id: "manual", label: "Manual Log" },
              ]}
            />
            <div className="flex items-center gap-3 text-xs text-muted min-w-[200px]">
              <Clock className="w-3.5 h-3.5 text-growth shrink-0" />
              <div className="flex-1">
                <div className="flex justify-between mb-1">
                  <span>Today: <strong className="text-ink">{todaySummary.totalFocusMinutes}m</strong></span>
                  <span>Goal: {todaySummary.dailyGoalMinutes}m</span>
                </div>
                <ProgressBar value={goalPct} color="bg-growth" />
              </div>
            </div>
          </div>
        )}

        <div className={fullscreen ? "w-full max-w-xl" : "grid grid-cols-1 lg:grid-cols-12 gap-4"}>
          {/* Main Timer / Manual Log */}
          <div className={fullscreen ? "" : "lg:col-span-8"}>
            {mode === "manual" ? (
              <Card className="p-6 space-y-4">
                <div>
                  <h2 className="text-sm font-semibold text-ink">Log Offline Study Activity</h2>
                  <p className="text-xs text-muted mt-0.5">Record reading, lectures, problem solving, or offline revision.</p>
                </div>
                <form onSubmit={handleManualSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="go-label">Activity Type</label>
                      <select className="go-input" value={manualForm.activityType} onChange={(e) => setManualForm({ ...manualForm, activityType: e.target.value })}>
                        {["Studying", "Coding", "Reading", "Lecture", "Revision", "Problem Solving", "Break"].map((a) => (
                          <option key={a} value={a}>{a}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="go-label">Duration (minutes)</label>
                      <input type="number" min={1} max={720} required className="go-input" value={manualForm.durationMinutes} onChange={(e) => setManualForm({ ...manualForm, durationMinutes: e.target.value })} />
                    </div>
                    <div>
                      <label className="go-label">Date</label>
                      <input type="date" required className="go-input" value={manualForm.dateKey} onChange={(e) => setManualForm({ ...manualForm, dateKey: e.target.value })} />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="go-label">Subject</label>
                      <select className="go-input" value={subjectId} onChange={(e) => { setSubjectId(e.target.value); setTopicId(""); }}>
                        <option value="">General Study</option>
                        {subjects.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="go-label">Topic</label>
                      <select className="go-input" value={topicId} onChange={(e) => setTopicId(e.target.value)}>
                        <option value="">Optional</option>
                        {filteredTopics.map((tp) => <option key={tp._id} value={tp._id}>{tp.title}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="go-label">Focus Rating (1–5)</label>
                      <select className="go-input" value={manualForm.focusRating} onChange={(e) => setManualForm({ ...manualForm, focusRating: e.target.value })}>
                        {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} / 5</option>)}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="go-label">Notes / Reflection (optional)</label>
                    <textarea className="go-input min-h-[80px]" placeholder="What did you cover?" value={manualForm.reflection} onChange={(e) => setManualForm({ ...manualForm, reflection: e.target.value })} />
                  </div>
                  <Button type="submit" variant="growth"><Plus className="w-4 h-4" /> Save Activity Log</Button>
                </form>
              </Card>
            ) : (
              <Card className="p-6 md:p-8 flex flex-col items-center space-y-6">
                {mode === "pomodoro" && (
                  <div className="flex items-center gap-1.5 p-1 rounded-lg bg-bg border border-border">
                    {[
                      { id: "focus", label: `Focus (${focusMins}m)` },
                      { id: "shortBreak", label: `Short (${shortBreakMins}m)` },
                      { id: "longBreak", label: `Long (${longBreakMins}m)` },
                    ].map((p) => (
                      <button
                        key={p.id}
                        onClick={() => switchPhase(p.id)}
                        className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                          phase === p.id ? "bg-elevated text-ink border border-border" : "text-muted hover:text-ink"
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                )}

                {/* Progress Ring Timer */}
                <div className="relative w-64 h-64 flex items-center justify-center">
                  <svg className="w-full h-full -rotate-90" viewBox="0 0 250 250">
                    <circle cx="125" cy="125" r="110" fill="none" stroke="rgb(var(--go-elevated))" strokeWidth="8" />
                    <circle
                      cx="125"
                      cy="125"
                      r="110"
                      fill="none"
                      stroke={phase === "focus" ? "rgb(var(--go-accent))" : "rgb(var(--go-growth))"}
                      strokeWidth="8"
                      strokeLinecap="round"
                      strokeDasharray={circumference}
                      strokeDashoffset={mode === "pomodoro" ? strokeOffset : 0}
                      className="transition-all duration-300"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <div className="text-xs font-medium uppercase tracking-wider text-muted mb-1">
                      {mode === "stopwatch" ? "Stopwatch" : phase === "focus" ? `Cycle ${(completedCycles % cycles) + 1} / ${cycles}` : "Break Time"}
                    </div>
                    <div className="text-5xl font-mono font-semibold text-ink tracking-tight tabular-nums">
                      {formatClock(mode === "pomodoro" ? remainingMs / 1000 : elapsedMs / 1000)}
                    </div>
                    {taskId && (
                      <div className="mt-2 px-2.5 py-0.5 rounded-full bg-elevated text-[11px] text-muted max-w-[180px] truncate">
                        {tasks.find((t) => t._id === taskId)?.title || "Linked Task"}
                      </div>
                    )}
                  </div>
                </div>

                {/* Controls */}
                <div className="flex items-center gap-3 flex-wrap justify-center">
                  {!isRunning ? (
                    <Button variant="primary" size="lg" onClick={handleStart}>
                      <Play className="w-4 h-4" /> Start
                    </Button>
                  ) : (
                    <Button variant="secondary" size="lg" onClick={handlePause}>
                      <Pause className="w-4 h-4" /> Pause
                    </Button>
                  )}
                  {mode === "stopwatch" && elapsedMs > 5000 && (
                    <Button variant="growth" size="lg" onClick={handleFinishStopwatch}>
                      <Square className="w-3.5 h-3.5" /> Finish & Save
                    </Button>
                  )}
                  <Button variant="secondary" size="lg" onClick={handleReset} aria-label="Reset timer">
                    <RotateCcw className="w-4 h-4" />
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setDistractions((d) => d + 1)}>
                    <AlertCircle className="w-3.5 h-3.5 text-warning" /> Distraction ({distractions})
                  </Button>
                </div>

                {/* Ambient Sound Strip */}
                <div className="w-full pt-4 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs text-muted mr-1 inline-flex items-center gap-1">
                      {ambientType === "none" ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5 text-growth" />}
                      Sound:
                    </span>
                    {[
                      { id: "none", label: "Off" },
                      { id: "rain", label: "Rain" },
                      { id: "forest", label: "Forest" },
                      { id: "cafe", label: "Café" },
                      { id: "whitenoise", label: "White Noise" },
                    ].map((s) => (
                      <button
                        key={s.id}
                        onClick={() => setAmbientType(s.id)}
                        className={`px-2.5 py-1 rounded-md text-xs border transition-colors ${
                          ambientType === s.id ? "bg-elevated border-accent text-ink" : "border-border text-muted hover:text-ink"
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                  {ambientType !== "none" && (
                    <input
                      type="range"
                      min="0.01"
                      max="0.25"
                      step="0.01"
                      value={volume}
                      onChange={(e) => setVolume(Number(e.target.value))}
                      aria-label="Ambient volume"
                      className="w-24 accent-indigo-400"
                    />
                  )}
                </div>
              </Card>
            )}
          </div>

          {/* Right Config + Today History */}
          {!fullscreen && (
            <div className="lg:col-span-4 space-y-4">
              <Card className="p-4 space-y-3">
                <h2 className="text-sm font-semibold text-ink">Session Context</h2>
                <div>
                  <label className="go-label">Subject</label>
                  <select className="go-input" value={subjectId} onChange={(e) => { setSubjectId(e.target.value); setTopicId(""); }}>
                    <option value="">General Study</option>
                    {subjects.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="go-label">Topic</label>
                  <select className="go-input" value={topicId} onChange={(e) => setTopicId(e.target.value)}>
                    <option value="">Optional</option>
                    {filteredTopics.map((tp) => <option key={tp._id} value={tp._id}>{tp.title}</option>)}
                  </select>
                </div>
                <div>
                  <label className="go-label">Linked Task</label>
                  <select className="go-input" value={taskId} onChange={(e) => setTaskId(e.target.value)}>
                    <option value="">None</option>
                    {tasks.map((t) => <option key={t._id} value={t._id}>{t.title}</option>)}
                  </select>
                </div>

                {mode === "pomodoro" && (
                  <div className="pt-2 border-t border-border space-y-2">
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="go-label">Focus</label>
                        <input type="number" min={5} max={120} disabled={isRunning} className="go-input !text-xs" value={focusMins} onChange={(e) => { const v = Math.max(5, Number(e.target.value) || 25); setFocusMins(v); if (phase === "focus") setRemainingMs(v * 60000); }} />
                      </div>
                      <div>
                        <label className="go-label">Short</label>
                        <input type="number" min={1} max={30} disabled={isRunning} className="go-input !text-xs" value={shortBreakMins} onChange={(e) => { const v = Math.max(1, Number(e.target.value) || 5); setShortBreakMins(v); if (phase === "shortBreak") setRemainingMs(v * 60000); }} />
                      </div>
                      <div>
                        <label className="go-label">Long</label>
                        <input type="number" min={5} max={60} disabled={isRunning} className="go-input !text-xs" value={longBreakMins} onChange={(e) => { const v = Math.max(5, Number(e.target.value) || 15); setLongBreakMins(v); if (phase === "longBreak") setRemainingMs(v * 60000); }} />
                      </div>
                    </div>
                    <label className="flex items-center gap-2 text-xs text-muted pt-1 cursor-pointer">
                      <input type="checkbox" checked={autoTransition} onChange={(e) => setAutoTransition(e.target.checked)} className="rounded" />
                      Auto-switch to break after focus
                    </label>
                  </div>
                )}
              </Card>

              <Card className="p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-ink">Today's Sessions</h2>
                  <Badge color="growth">{todaySummary.totalSessions} logged</Badge>
                </div>
                {(todaySummary.sessions || []).length === 0 ? (
                  <p className="text-xs text-muted">Complete a session or log offline study to see it here.</p>
                ) : (
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {todaySummary.sessions.map((s) => (
                      <div key={s._id} className="p-2.5 rounded-lg bg-bg border border-border flex items-start justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <div className="font-medium text-ink truncate">{s.durationMinutes}m • {s.subjectId?.name || s.activityType}</div>
                          <div className="text-[11px] text-muted truncate">{s.topicId?.title || s.mode} • Rating {s.focusRating}/5</div>
                        </div>
                        <button
                          aria-label="Delete session"
                          onClick={async () => { await api.delete(`/sessions/${s._id}`); loadData(); }}
                          className="text-muted hover:text-danger p-1"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          )}
        </div>
      </div>

      {/* Session Completion Modal */}
      <Modal open={Boolean(completeModal)} onClose={() => setCompleteModal(null)} title="Session Complete" subtitle="Reflect briefly and save your study progress.">
        {completeModal && (
          <form onSubmit={handleSaveSession} className="space-y-4">
            <div className="p-3 rounded-lg bg-growth/10 border border-growth/25 text-growth flex items-center gap-2 text-xs font-medium">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Completed {completeModal.durationMinutes} minutes of focused study ({completeModal.distractionCount} distractions).</span>
            </div>
            <div>
              <label className="go-label">Focus Quality Rating</label>
              <div className="flex gap-2">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setReflectionForm({ ...reflectionForm, focusRating: n })}
                    className={`flex-1 py-2 rounded-lg border text-xs font-semibold ${
                      reflectionForm.focusRating === n ? "bg-accent text-white dark:text-[#0D1117] border-accent" : "border-border text-muted hover:text-ink"
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="go-label">Learning Reflection (optional)</label>
              <textarea className="go-input min-h-[75px]" placeholder="Key takeaway or next step..." value={reflectionForm.reflection} onChange={(e) => setReflectionForm({ ...reflectionForm, reflection: e.target.value })} />
            </div>
            {taskId && (
              <label className="flex items-center gap-2 text-xs text-ink cursor-pointer">
                <input type="checkbox" checked={reflectionForm.markTaskDone} onChange={(e) => setReflectionForm({ ...reflectionForm, markTaskDone: e.target.checked })} />
                Mark linked task as completed
              </label>
            )}
            {topicId && (
              <div>
                <label className="go-label">Schedule Topic Revision (optional)</label>
                <input type="date" className="go-input" value={reflectionForm.scheduleRevisionDate} onChange={(e) => setReflectionForm({ ...reflectionForm, scheduleRevisionDate: e.target.value })} />
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <Button type="button" variant="secondary" onClick={() => setCompleteModal(null)}>Discard</Button>
              <Button type="submit" variant="growth">Save Session</Button>
            </div>
          </form>
        )}
      </Modal>
    </AppShell>
  );
}
