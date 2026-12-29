import { useState, useEffect, useRef, useCallback } from "react";
import { io } from "socket.io-client";
import { Play, Pause, RotateCcw, Users, Volume2, VolumeX, Maximize2, Minimize2, Copy, CheckCircle2 } from "lucide-react";
import AppShell from "../components/AppShell";
import { SOCKET_BASE_URL } from "../lib/api";
import api, { getApiError } from "../lib/api";
import { useAuthStore } from "../lib/authStore";
import { toast } from "sonner";

const TIMER_STORAGE_KEY = "bp_active_timer_v1";

function createAmbientNoise(ctx, type) {
  const bufferSize = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < bufferSize; i++) {
    const white = Math.random() * 2 - 1;
    if (type === "rain") {
      data[i] = (last + 0.04 * white) / 1.04;
      last = data[i];
      data[i] *= 2.2;
    } else {
      data[i] = (last + 0.015 * white) / 1.015;
      last = data[i];
      data[i] *= 3.0;
    }
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const gain = ctx.createGain();
  gain.gain.value = 0.08;
  source.connect(gain);
  gain.connect(ctx.destination);
  source.start();
  return { source, gain };
}

export default function FocusSpace() {
  const { user } = useAuthStore();
  const [tab, setTab] = useState("solo"); // solo | rooms | history
  const [mode, setMode] = useState("pomodoro"); // pomodoro | stopwatch | custom
  const [focusMins, setFocusMins] = useState(25);
  const [isRunning, setIsRunning] = useState(false);
  const [endsAt, setEndsAt] = useState(null);
  const [startedAt, setStartedAt] = useState(null);
  const [remainingSec, setRemainingSec] = useState(25 * 60);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [ambient, setAmbient] = useState("off"); // off | rain | forest
  const [activityType, setActivityType] = useState("Deep Focus");
  const [focusRating, setFocusRating] = useState(4);
  const [distractionNote, setDistractionNote] = useState("");
  const [linkedTaskId, setLinkedTaskId] = useState("");
  const [tasks, setTasks] = useState([]);
  const [history, setHistory] = useState([]);
  const [summary, setSummary] = useState(null);

  // Live Rooms state
  const [roomCodeInput, setRoomCodeInput] = useState("");
  const [newRoomName, setNewRoomName] = useState("");
  const [activeRoom, setActiveRoom] = useState(null);
  const [roomNow, setRoomNow] = useState(Date.now());
  const socketRef = useRef(null);
  const audioRef = useRef(null);

  // Restore timestamp-based timer across reloads/navigation
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(TIMER_STORAGE_KEY) || "null");
      if (saved) {
        setMode(saved.mode || "pomodoro");
        setFocusMins(saved.focusMins || 25);
        setActivityType(saved.activityType || "Deep Focus");
        if (saved.isRunning) {
          setIsRunning(true);
          setStartedAt(saved.startedAt);
          if (saved.endsAt) setEndsAt(saved.endsAt);
        } else if (typeof saved.remainingSec === "number") {
          setRemainingSec(saved.remainingSec);
        }
      }
    } catch {
      // ignore corrupt storage
    }
  }, []);

  useEffect(() => {
    localStorage.setItem(
      TIMER_STORAGE_KEY,
      JSON.stringify({ mode, focusMins, isRunning, endsAt, startedAt, remainingSec, activityType })
    );
  }, [mode, focusMins, isRunning, endsAt, startedAt, remainingSec, activityType]);

  const loadData = useCallback(async () => {
    try {
      const [hRes, sRes, tRes] = await Promise.all([
        api.get("/focus-checkin/history"),
        api.get("/focus-checkin/summary"),
        api.get("/tasks"),
      ]);
      setHistory(Array.isArray(hRes.data) ? hRes.data : []);
      setSummary(sRes.data || null);
      setTasks((Array.isArray(tRes.data) ? tRes.data : []).filter((t) => t.status !== "done"));
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  // Ambient Web Audio lifecycle
  useEffect(() => {
    if (audioRef.current) {
      try { audioRef.current.source.stop(); audioRef.current.ctx.close(); } catch {}
      audioRef.current = null;
    }
    if (ambient !== "off") {
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          const { source, gain } = createAmbientNoise(ctx, ambient);
          audioRef.current = { ctx, source, gain };
        }
      } catch {
        // autoplay policy fallback
      }
    }
    return () => {
      if (audioRef.current) {
        try { audioRef.current.source.stop(); audioRef.current.ctx.close(); } catch {}
      }
    };
  }, [ambient]);

  const logSession = useCallback(async (durationMinutes, sessionKey = null) => {
    try {
      const res = await api.post("/focus-checkin", {
        activityType,
        focusRating,
        duration: Math.max(1, Math.round(durationMinutes)),
        mode,
        taskId: linkedTaskId || null,
        distractions: distractionNote.trim() ? [distractionNote.trim()] : [],
        clientSessionId: sessionKey || `solo_${Date.now()}`,
      });
      toast.success(`Session saved!${res.data?.xpAwarded ? ` +${res.data.xpAwarded} XP` : ""}`);
      setDistractionNote("");
      loadData();
    } catch (err) {
      toast.error(getApiError(err));
    }
  }, [activityType, focusRating, mode, linkedTaskId, distractionNote, loadData]);

  // Timestamp-authoritative ticker (never drifts in background tabs)
  useEffect(() => {
    if (!isRunning) return;
    const id = setInterval(() => {
      const now = Date.now();
      if (mode === "stopwatch") {
        setElapsedSec(Math.floor((now - startedAt) / 1000));
      } else if (endsAt) {
        const left = Math.max(0, Math.ceil((endsAt - now) / 1000));
        setRemainingSec(left);
        if (left <= 0) {
          setIsRunning(false);
          setEndsAt(null);
          logSession(focusMins, `pomo_${endsAt}`);
        }
      }
    }, 500);
    return () => clearInterval(id);
  }, [isRunning, mode, endsAt, startedAt, focusMins, logSession]);

  // Live room clock tick
  useEffect(() => {
    if (!activeRoom) return;
    const id = setInterval(() => setRoomNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [activeRoom]);

  const startOrPause = () => {
    if (isRunning) {
      setIsRunning(false);
      setEndsAt(null);
    } else {
      const now = Date.now();
      if (mode === "stopwatch") {
        setStartedAt(now - elapsedSec * 1000);
      } else {
        setStartedAt(now);
        setEndsAt(now + remainingSec * 1000);
      }
      setIsRunning(true);
    }
  };

  const resetTimer = () => {
    setIsRunning(false);
    setEndsAt(null);
    setStartedAt(null);
    setRemainingSec(focusMins * 60);
    setElapsedSec(0);
  };

  const connectRoomSocket = (code) => {
    if (socketRef.current) socketRef.current.disconnect();
    const token = localStorage.getItem("bp_token") || localStorage.getItem("token");
    const socket = io(SOCKET_BASE_URL, {
      withCredentials: true,
      auth: token ? { token } : undefined,
      transports: ["websocket", "polling"],
    });
    socketRef.current = socket;

    socket.on("connect", () => {
      socket.emit("room:join", { code }, (ack) => {
        if (!ack?.ok) toast.error(ack?.message || "Could not join room.");
        else setActiveRoom(ack.room);
      });
    });
    socket.on("room:state", (room) => setActiveRoom(room));
    socket.on("room:removed", ({ userId }) => {
      if (String(userId) === String(user?._id)) {
        toast.error("You were removed from this focus room.");
        setActiveRoom(null);
        socket.disconnect();
      }
    });
    socket.on("connect_error", () => toast.error("Realtime connection issue. Reconnecting…"));
  };

  useEffect(() => () => { socketRef.current?.disconnect(); }, []);

  const handleCreateRoom = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post("/focus-checkin/rooms", { name: newRoomName || undefined, durationMinutes: focusMins });
      const room = res.data?.data;
      setNewRoomName("");
      connectRoomSocket(room.code);
      toast.success(`Focus room ${room.code} created!`);
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleJoinRoom = (e) => {
    e.preventDefault();
    if (!roomCodeInput.trim()) return;
    connectRoomSocket(roomCodeInput.trim().toUpperCase());
  };

  const displaySec = mode === "stopwatch" ? elapsedSec : remainingSec;
  const mm = String(Math.floor(displaySec / 60)).padStart(2, "0");
  const ss = String(displaySec % 60).padStart(2, "0");

  const roomRemainingSec = activeRoom?.status === "running" && activeRoom.phaseEndsAt
    ? Math.max(0, Math.ceil((new Date(activeRoom.phaseEndsAt).getTime() - roomNow) / 1000))
    : activeRoom?.status === "paused" && activeRoom.remainingMsWhenPaused
      ? Math.ceil(activeRoom.remainingMsWhenPaused / 1000)
      : (activeRoom?.durationMinutes || 25) * 60;

  return (
    <AppShell
      title="Focus Space"
      subtitle="Persistent deep focus timer, ambient audio, and private live focus rooms"
    >
      <div className="space-y-5">
        <div className="flex items-center gap-1.5 bg-surface border border-border p-1.5 rounded-2xl w-fit">
          {[
            { id: "solo", label: "Personal Focus" },
            { id: "rooms", label: "Private Live Rooms" },
            { id: "history", label: "History" },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
                tab === t.id ? "bg-forest text-leaf dark:bg-leaf dark:text-forest" : "text-ink-muted hover:text-ink"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* SOLO FOCUS */}
        {tab === "solo" && (
          <div className={`grid grid-cols-1 lg:grid-cols-3 gap-6 ${fullscreen ? "fixed inset-0 z-50 bg-bg p-8 overflow-auto" : ""}`}>
            <div className="lg:col-span-2 bp-card p-8 flex flex-col items-center justify-center text-center space-y-6">
              <div className="w-full flex flex-wrap items-center justify-between gap-2">
                <div className="flex gap-1 bg-surface-alt p-1 rounded-xl border border-border">
                  {["pomodoro", "stopwatch", "custom"].map((m) => (
                    <button
                      key={m}
                      disabled={isRunning}
                      onClick={() => {
                        setMode(m);
                        if (m === "pomodoro") { setFocusMins(25); setRemainingSec(25 * 60); }
                        else if (m === "custom") { setRemainingSec(focusMins * 60); }
                        else setElapsedSec(0);
                      }}
                      className={`px-3 py-1 rounded-lg text-xs font-medium capitalize ${mode === m ? "bg-forest text-leaf" : "text-ink-muted"}`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setAmbient((a) => (a === "off" ? "rain" : a === "rain" ? "forest" : "off"))}
                    className="bp-btn-secondary py-1.5 px-3 text-xs"
                  >
                    {ambient === "off" ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5 text-growth" />}
                    <span className="capitalize">{ambient === "off" ? "Ambient Off" : ambient}</span>
                  </button>
                  <button onClick={() => setFullscreen(!fullscreen)} className="bp-btn-secondary p-1.5" aria-label="Toggle fullscreen">
                    {fullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="w-56 h-56 rounded-full border-[6px] border-growth/25 bg-surface-alt flex flex-col items-center justify-center relative">
                <span className="font-mono text-5xl font-bold text-ink tracking-tight">{mm}:{ss}</span>
                <span className="text-xs text-ink-muted mt-1">{activityType}</span>
              </div>

              {mode !== "stopwatch" && !isRunning && (
                <div className="flex items-center gap-2 text-xs text-ink-muted">
                  <span>Duration:</span>
                  <input
                    type="number" min={1} max={180} value={focusMins}
                    onChange={(e) => {
                      const val = Math.max(1, Math.min(180, Number(e.target.value) || 25));
                      setFocusMins(val);
                      setRemainingSec(val * 60);
                    }}
                    className="bp-input w-20 py-1 px-2 text-center"
                  />
                  <span>min</span>
                </div>
              )}

              <div className="flex items-center gap-3">
                <button onClick={startOrPause} className="bp-btn-primary px-7 py-3">
                  {isRunning ? <><Pause className="w-4 h-4" /> Pause</> : <><Play className="w-4 h-4" /> Start</>}
                </button>
                <button onClick={resetTimer} className="bp-btn-secondary p-3" title="Reset"><RotateCcw className="w-4 h-4" /></button>
                {mode === "stopwatch" && elapsedSec >= 60 && (
                  <button onClick={() => { logSession(Math.round(elapsedSec / 60)); resetTimer(); }} className="bp-btn-accent px-4 py-3 text-xs">
                    Save &amp; Finish
                  </button>
                )}
              </div>
            </div>

            <div className="bp-card p-5 space-y-4">
              <h2 className="font-display text-base font-bold">Session Context &amp; Check-In</h2>
              <div>
                <label className="text-xs text-ink-muted block mb-1">Activity</label>
                <input value={activityType} onChange={(e) => setActivityType(e.target.value)} className="bp-input text-xs" placeholder="Studying, Coding, Reading…" />
              </div>
              <div>
                <label className="text-xs text-ink-muted block mb-1">Linked task (optional)</label>
                <select value={linkedTaskId} onChange={(e) => setLinkedTaskId(e.target.value)} className="bp-input text-xs">
                  <option value="">None</option>
                  {tasks.map((t) => <option key={t._id} value={t._id}>{t.title}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs text-ink-muted block mb-1">Focus quality ({focusRating}/5)</label>
                <div className="flex gap-1.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button key={n} type="button" onClick={() => setFocusRating(n)} className={`flex-1 py-1.5 rounded-lg text-xs font-bold ${focusRating === n ? "bg-forest text-leaf" : "bg-surface-alt text-ink-muted"}`}>{n}</button>
                  ))}
                </div>
              </div>
              <div>
                <label className="text-xs text-ink-muted block mb-1">Distraction log (optional)</label>
                <input value={distractionNote} onChange={(e) => setDistractionNote(e.target.value)} className="bp-input text-xs" placeholder="e.g., Notifications, context switching" />
              </div>
              <button onClick={() => logSession(mode === "stopwatch" ? Math.max(1, Math.round(elapsedSec / 60)) : focusMins)} className="bp-btn-secondary w-full text-xs">
                Log Quick Check-In
              </button>
              {summary && (
                <div className="pt-3 border-t border-border text-xs text-ink-muted space-y-1">
                  <p>Today: <strong className="text-ink">{summary.totalFocusMinutes} min</strong> across {summary.total} session(s)</p>
                  <p>Avg focus rating: <strong className="text-growth">{summary.avgFocus || 0} / 5</strong></p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* PRIVATE LIVE FOCUS ROOMS */}
        {tab === "rooms" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {!activeRoom ? (
              <>
                <form onSubmit={handleCreateRoom} className="bp-card p-6 space-y-4">
                  <h2 className="font-display text-lg font-bold">Create Private Room</h2>
                  <p className="text-xs text-ink-muted">Server-authoritative timer synchronized with participants. Rooms auto-expire in 12 hours. No video/chat clutter.</p>
                  <input value={newRoomName} onChange={(e) => setNewRoomName(e.target.value)} className="bp-input" placeholder="Room name (e.g., Evening Study)" />
                  <button type="submit" className="bp-btn-primary w-full">Create Room</button>
                </form>
                <form onSubmit={handleJoinRoom} className="bp-card p-6 space-y-4">
                  <h2 className="font-display text-lg font-bold">Join by Code</h2>
                  <p className="text-xs text-ink-muted">Enter the 6-character invite code shared by your host.</p>
                  <input required value={roomCodeInput} onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())} className="bp-input font-mono uppercase tracking-widest" placeholder="ABC123" />
                  <button type="submit" className="bp-btn-secondary w-full">Join Room</button>
                </form>
              </>
            ) : (
              <div className="lg:col-span-3 grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 bp-card p-8 text-center space-y-5">
                  <div className="flex items-center justify-between">
                    <span className="bp-badge bg-growth/15 text-growth uppercase">{activeRoom.status}</span>
                    <button onClick={() => { navigator.clipboard.writeText(activeRoom.code); toast.success("Room code copied!"); }} className="bp-btn-secondary py-1 px-3 text-xs font-mono">
                      {activeRoom.code} <Copy className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <h2 className="font-display text-2xl font-bold">{activeRoom.name}</h2>
                  <div className="font-mono text-6xl font-bold text-ink">
                    {String(Math.floor(roomRemainingSec / 60)).padStart(2, "0")}:{String(roomRemainingSec % 60).padStart(2, "0")}
                  </div>
                  {String(activeRoom.hostId) === String(user?._id) && (
                    <div className="flex flex-wrap justify-center gap-2">
                      <button onClick={() => socketRef.current?.emit("room:control", { code: activeRoom.code, action: "start" })} className="bp-btn-primary text-xs">Start</button>
                      <button onClick={() => socketRef.current?.emit("room:control", { code: activeRoom.code, action: "pause" })} className="bp-btn-secondary text-xs">Pause</button>
                      <button onClick={() => socketRef.current?.emit("room:control", { code: activeRoom.code, action: "break" })} className="bp-btn-secondary text-xs">Break</button>
                      <button onClick={() => socketRef.current?.emit("room:control", { code: activeRoom.code, action: "reset" })} className="bp-btn-secondary text-xs">Reset</button>
                    </div>
                  )}
                  <button onClick={() => { socketRef.current?.disconnect(); setActiveRoom(null); }} className="text-xs text-ink-muted underline">Leave Room</button>
                </div>

                <div className="bp-card p-5 space-y-3">
                  <h3 className="font-display text-base font-bold flex items-center gap-1.5"><Users className="w-4 h-4 text-growth" /> Participants ({activeRoom.participants?.length || 0})</h3>
                  <div className="space-y-2">
                    {(activeRoom.participants || []).map((p) => (
                      <div key={p.userId} className="flex items-center justify-between p-2.5 rounded-xl bg-surface-alt text-xs">
                        <span className="flex items-center gap-2">
                          <span className={`w-2 h-2 rounded-full ${p.isOnline ? "bg-growth" : "bg-ink-muted/40"}`} />
                          <span className="font-medium text-ink">{p.name}</span>
                        </span>
                        {p.ready && <CheckCircle2 className="w-3.5 h-3.5 text-growth" />}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* HISTORY */}
        {tab === "history" && (
          <div className="bp-card divide-y divide-border overflow-hidden">
            {history.length === 0 ? (
              <p className="p-8 text-center text-sm text-ink-muted">No recorded focus sessions yet.</p>
            ) : history.slice(0, 30).map((h) => (
              <div key={h._id} className="p-4 flex items-center justify-between gap-4 text-sm">
                <div>
                  <p className="font-medium text-ink">{h.activityType}</p>
                  <p className="text-xs text-ink-muted">{h.date} · {h.mode} · Rating {h.focusRating}/5</p>
                </div>
                <span className="bp-badge bg-growth/15 text-growth font-semibold">{h.duration} min</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
