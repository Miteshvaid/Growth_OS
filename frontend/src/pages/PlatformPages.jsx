import { useState, useEffect, useCallback } from "react";
import { useParams, Link } from "react-router-dom";
import {
  Bell, CheckCheck, Download, Trash2, Shield, ExternalLink, Copy, CheckCircle2,
  Award, Flag, LogOut, Send,
} from "lucide-react";
import AppShell from "../components/AppShell";
import PublicLayout from "../components/PublicLayout";
import BotanicalGardenSVG from "../components/BotanicalGardenSVG";
import { useAuthStore } from "../lib/authStore";
import api, { getApiError } from "../lib/api";
import { toast } from "sonner";

export function ProfilePage() {
  const { user, setAuth } = useAuthStore();
  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState({ name: "", headline: "", bio: "", interests: "", selfReportedSkills: "" });

  useEffect(() => {
    api.get("/auth/profile").then((res) => {
      const p = res.data;
      setProfile(p);
      setForm({
        name: p.name || "",
        headline: p.headline || "",
        bio: p.bio || "",
        interests: (p.interests || []).join(", "),
        selfReportedSkills: (p.selfReportedSkills || []).join(", "),
      });
    }).catch(() => {});
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      const res = await api.put("/auth/profile", {
        ...form,
        interests: form.interests.split(",").map((s) => s.trim()).filter(Boolean),
        selfReportedSkills: form.selfReportedSkills.split(",").map((s) => s.trim()).filter(Boolean),
      });
      setAuth({ ...user, ...res.data });
      toast.success("Profile updated.");
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  return (
    <AppShell title="My Profile" subtitle="Your identity, learning interests, and stats">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bp-card p-6 space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-forest text-leaf flex items-center justify-center font-display text-2xl font-bold">
            {(user?.name || "B").charAt(0).toUpperCase()}
          </div>
          <div>
            <h2 className="font-display text-xl font-bold text-ink">{profile?.name || user?.name}</h2>
            <p className="text-xs text-ink-muted">{profile?.email || user?.email}</p>
            <p className="text-xs text-growth font-semibold mt-1">Growth Level {profile?.levelInfo?.level || 1} · {profile?.xp || 0} XP</p>
          </div>
          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border text-xs">
            <div className="p-2.5 rounded-xl bg-surface-alt"><p className="text-ink-muted">Notes</p><p className="font-bold text-ink">{profile?.stats?.notes || 0}</p></div>
            <div className="p-2.5 rounded-xl bg-surface-alt"><p className="text-ink-muted">Tasks Done</p><p className="font-bold text-ink">{profile?.stats?.completedTasks || 0}</p></div>
            <div className="p-2.5 rounded-xl bg-surface-alt"><p className="text-ink-muted">Focus Logs</p><p className="font-bold text-ink">{profile?.stats?.logs || 0}</p></div>
            <div className="p-2.5 rounded-xl bg-surface-alt"><p className="text-ink-muted">Achievements</p><p className="font-bold text-ink">{profile?.stats?.achievements || 0}</p></div>
          </div>
        </div>
        <form onSubmit={handleSave} className="lg:col-span-2 bp-card p-6 space-y-4">
          <h3 className="font-display text-lg font-bold">Edit Profile</h3>
          <div>
            <label className="text-xs text-ink-muted block mb-1">Display name</label>
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="bp-input" />
          </div>
          <div>
            <label className="text-xs text-ink-muted block mb-1">Headline</label>
            <input value={form.headline} onChange={(e) => setForm({ ...form, headline: e.target.value })} className="bp-input" placeholder="CS Student · Full Stack Learner" />
          </div>
          <div>
            <label className="text-xs text-ink-muted block mb-1">Bio</label>
            <textarea rows={3} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} className="bp-input" />
          </div>
          <div>
            <label className="text-xs text-ink-muted block mb-1">Self-reported skills (comma separated)</label>
            <input value={form.selfReportedSkills} onChange={(e) => setForm({ ...form, selfReportedSkills: e.target.value })} className="bp-input" />
          </div>
          <div>
            <label className="text-xs text-ink-muted block mb-1">Interests (comma separated)</label>
            <input value={form.interests} onChange={(e) => setForm({ ...form, interests: e.target.value })} className="bp-input" />
          </div>
          <button type="submit" className="bp-btn-primary">Save Profile</button>
        </form>
      </div>
    </AppShell>
  );
}

export function PortfolioBuilderPage() {
  const { user, setAuth } = useAuthStore();
  const [slug, setSlug] = useState(user?.portfolioSlug || "");
  const [isPublic, setIsPublic] = useState(Boolean(user?.isPortfolioPublic));
  const [cfg, setCfg] = useState({
    showBio: true, showGoals: true, showSkills: true, showAchievements: true, showMilestones: true, showGardenSnapshot: false,
    ...(user?.portfolioConfig || {}),
  });

  const handleSave = async () => {
    try {
      const res = await api.put("/auth/profile", { portfolioSlug: slug, isPortfolioPublic: isPublic, portfolioConfig: cfg });
      setAuth({ ...user, ...res.data });
      setSlug(res.data.portfolioSlug || slug);
      toast.success("Portfolio settings saved.");
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const publicUrl = slug ? `${window.location.origin}/p/${slug}` : "";

  return (
    <AppShell title="Growth Portfolio" subtitle="Private by default — choose exactly what you want to share publicly">
      <div className="bp-card p-6 max-w-2xl space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-bold">Public Portfolio Visibility</h2>
            <p className="text-xs text-ink-muted">Private notes, tasks, email, and raw activity logs are never exposed.</p>
          </div>
          <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} className="w-5 h-5 accent-growth" />
        </div>
        <div>
          <label className="text-xs text-ink-muted block mb-1">Custom URL Slug</label>
          <input value={slug} onChange={(e) => setSlug(e.target.value)} className="bp-input font-mono text-xs" placeholder="your-name" />
        </div>
        {isPublic && slug && (
          <div className="p-3 rounded-xl bg-surface-alt border border-border flex items-center justify-between gap-2 text-xs">
            <a href={publicUrl} target="_blank" rel="noreferrer" className="text-growth truncate hover:underline flex items-center gap-1">
              {publicUrl} <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <button onClick={() => { navigator.clipboard.writeText(publicUrl); toast.success("URL copied!"); }} className="bp-btn-secondary py-1 px-2.5 text-xs"><Copy className="w-3.5 h-3.5" /></button>
          </div>
        )}
        <div className="grid grid-cols-2 gap-3 text-xs">
          {[
            ["showBio", "Show Bio"],
            ["showGoals", "Show Goals"],
            ["showSkills", "Show Skills & Estimates"],
            ["showAchievements", "Show Achievements"],
            ["showMilestones", "Show Milestones"],
            ["showGardenSnapshot", "Show Garden Snapshot"],
          ].map(([key, label]) => (
            <label key={key} className="flex items-center gap-2 p-3 rounded-xl bg-surface-alt cursor-pointer">
              <input type="checkbox" checked={cfg[key] !== false} onChange={(e) => setCfg({ ...cfg, [key]: e.target.checked })} className="accent-growth" />
              <span>{label}</span>
            </label>
          ))}
        </div>
        <button onClick={handleSave} className="bp-btn-primary">Save Portfolio Settings</button>
      </div>
    </AppShell>
  );
}

export function PublicPortfolioView() {
  const { slug } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get(`/portfolio/${slug}`)
      .then((res) => setData(res.data?.data))
      .catch((err) => setError(getApiError(err, "Portfolio not found or private.")));
  }, [slug]);

  return (
    <PublicLayout>
      <section className="max-w-4xl mx-auto px-5 py-14 space-y-6">
        {error ? (
          <div className="bp-card p-10 text-center space-y-3">
            <h1 className="font-display text-2xl font-bold">{error}</h1>
            <Link to="/" className="bp-btn-secondary">Back to Bloompath</Link>
          </div>
        ) : !data ? (
          <div className="bp-card h-64 animate-pulse bg-surface-alt" />
        ) : (
          <>
            <div className="bp-card p-7 space-y-2">
              <span className="bp-badge bg-growth/15 text-growth">Bloompath Portfolio · Level {data.level}</span>
              <h1 className="font-display text-3xl font-bold text-ink">{data.name}</h1>
              {data.headline && <p className="text-sm font-medium text-ink-muted">{data.headline}</p>}
              {data.bio && <p className="text-sm text-ink-muted pt-2">{data.bio}</p>}
            </div>

            {data.assessmentBackedSkills?.length > 0 && (
              <div className="bp-card p-6 space-y-3">
                <h2 className="font-display text-lg font-bold">Assessment-Backed Skills</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {data.assessmentBackedSkills.map((sk, i) => (
                    <div key={i} className="p-3 rounded-xl bg-surface-alt text-xs flex justify-between">
                      <span className="font-semibold text-ink">{sk.title}</span>
                      <span className="text-growth">{sk.masteryEstimate !== null ? `${sk.masteryEstimate}% est.` : "In progress"}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {data.achievements?.length > 0 && (
              <div className="bp-card p-6 space-y-3">
                <h2 className="font-display text-lg font-bold flex items-center gap-2"><Award className="w-5 h-5 text-gold" /> Achievements</h2>
                <div className="flex flex-wrap gap-2">
                  {data.achievements.map((a, i) => <span key={i} className="bp-badge bg-surface-alt border border-border text-ink">{a.title}</span>)}
                </div>
              </div>
            )}

            {data.completedMilestones?.length > 0 && (
              <div className="bp-card p-6 space-y-2">
                <h2 className="font-display text-lg font-bold flex items-center gap-2"><Flag className="w-5 h-5 text-growth" /> Completed Milestones</h2>
                {data.completedMilestones.map((m, i) => <p key={i} className="text-sm text-ink-muted">✓ {m.title}</p>)}
              </div>
            )}

            {data.gardenSnapshot && (
              <div className="bp-card p-6 space-y-3">
                <h2 className="font-display text-lg font-bold">Garden Snapshot</h2>
                <BotanicalGardenSVG items={data.gardenSnapshot.items || []} theme={data.gardenSnapshot.theme || "spring"} compact />
              </div>
            )}
          </>
        )}
      </section>
    </PublicLayout>
  );
}

export function NotificationsPage() {
  const [items, setItems] = useState([]);
  const load = useCallback(() => {
    api.get("/notifications").then((res) => setItems(res.data?.data?.notifications || [])).catch(() => {});
  }, []);
  useEffect(() => { load(); }, [load]);

  return (
    <AppShell
      title="Notifications"
      subtitle="Reminders, revision alerts, achievements, and weekly digests"
      actions={
        <button onClick={async () => { await api.post("/notifications/read-all"); load(); toast.success("All marked read."); }} className="bp-btn-secondary text-xs py-1.5 px-3">
          <CheckCheck className="w-3.5 h-3.5" /> Mark all read
        </button>
      }
    >
      <div className="bp-card divide-y divide-border overflow-hidden max-w-3xl">
        {items.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Bell className="w-8 h-8 text-ink-muted mx-auto" />
            <p className="text-sm text-ink-muted">You’re all caught up — no notifications yet.</p>
          </div>
        ) : items.map((n) => (
          <div key={n._id} className={`p-4 flex items-start justify-between gap-4 ${n.isRead ? "opacity-65" : "bg-growth/5"}`}>
            <div>
              <p className="text-sm font-semibold text-ink">{n.title}</p>
              <p className="text-xs text-ink-muted mt-0.5">{n.body}</p>
            </div>
            {!n.isRead && (
              <button onClick={async () => { await api.post(`/notifications/${n._id}/read`); load(); }} className="text-xs text-growth font-medium shrink-0">Read</button>
            )}
          </div>
        ))}
      </div>
    </AppShell>
  );
}

export function SettingsPage() {
  const { user, logout } = useAuthStore();
  const [sessions, setSessions] = useState([]);
  const [notifEmail, setNotifEmail] = useState(user?.notificationEmail || "");
  const [pwForm, setPwForm] = useState({ currentPassword: "", newPassword: "" });
  const [delForm, setDelForm] = useState({ password: "", confirm: "" });

  useEffect(() => {
    api.get("/auth/sessions").then((res) => setSessions(res.data?.data || [])).catch(() => {});
  }, []);

  const handleExport = async () => {
    try {
      const res = await api.get("/auth/export-data", { responseType: "blob" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(res.data);
      a.download = `bloompath-data-export.json`;
      a.click();
      toast.success("Data export downloaded.");
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  return (
    <AppShell title="Settings" subtitle="Notifications, security, sessions, data export, and account deletion">
      <div className="space-y-6 max-w-3xl">
        {/* Notification email + real 7-day report test */}
        <div className="bp-card p-6 space-y-4">
          <h2 className="font-display text-base font-bold">Email Reports &amp; Notifications</h2>
          <div className="flex flex-col sm:flex-row gap-2">
            <input type="email" value={notifEmail} onChange={(e) => setNotifEmail(e.target.value)} className="bp-input flex-1" placeholder="digest@example.com" />
            <button onClick={async () => { try { const r = await api.put("/auth/notification-email", { notificationEmail: notifEmail }); toast.success(r.data.message); } catch (e) { toast.error(getApiError(e)); } }} className="bp-btn-secondary text-xs">Save Email</button>
            <button onClick={async () => { try { const r = await api.post("/auth/send-test-report"); toast.success(r.data.message); } catch (e) { toast.error(getApiError(e)); } }} className="bp-btn-primary text-xs"><Send className="w-3.5 h-3.5" /> Send 7-Day Report</button>
          </div>
        </div>

        {/* Password Change */}
        <form onSubmit={async (e) => { e.preventDefault(); try { await api.put("/auth/change-password", pwForm); setPwForm({ currentPassword: "", newPassword: "" }); toast.success("Password updated."); } catch (err) { toast.error(getApiError(err)); } }} className="bp-card p-6 space-y-3">
          <h2 className="font-display text-base font-bold">Change Password</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input required type="password" value={pwForm.currentPassword} onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })} className="bp-input" placeholder="Current password" />
            <input required type="password" value={pwForm.newPassword} onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })} className="bp-input" placeholder="New strong password" />
          </div>
          <button type="submit" className="bp-btn-secondary text-xs">Update Password</button>
        </form>

        {/* Active Sessions */}
        <div className="bp-card p-6 space-y-3">
          <h2 className="font-display text-base font-bold">Active Sessions</h2>
          {sessions.map((s) => (
            <div key={s._id} className="flex items-center justify-between text-xs p-3 rounded-xl bg-surface-alt">
              <div className="truncate pr-3">
                <p className="font-medium text-ink truncate">{s.userAgent || "Browser session"} {s.isCurrent && <span className="text-growth">(Current)</span>}</p>
                <p className="text-ink-muted">Last active: {new Date(s.lastSeenAt).toLocaleString()}</p>
              </div>
              {!s.isCurrent && (
                <button onClick={async () => { await api.delete(`/auth/sessions/${s._id}`); setSessions((p) => p.filter((x) => x._id !== s._id)); }} className="text-red-500 flex items-center gap-1"><LogOut className="w-3.5 h-3.5" /> Revoke</button>
              )}
            </div>
          ))}
        </div>

        {/* Data Export */}
        <div className="bp-card p-6 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-bold">Export Personal Data</h2>
            <p className="text-xs text-ink-muted">Download all your goals, notes, tasks, flashcards, quizzes, focus logs, and garden state as JSON.</p>
          </div>
          <button onClick={handleExport} className="bp-btn-secondary text-xs shrink-0"><Download className="w-3.5 h-3.5" /> Export JSON</button>
        </div>

        {/* Account Deletion */}
        <form onSubmit={async (e) => {
          e.preventDefault();
          try {
            await api.delete("/auth/account", { data: delForm });
            await logout();
            toast.success("Account permanently deleted.");
            window.location.href = "/";
          } catch (err) {
            toast.error(getApiError(err));
          }
        }} className="bp-card p-6 border-red-500/30 space-y-3">
          <h2 className="font-display text-base font-bold text-red-600 dark:text-red-400">Delete Account</h2>
          <p className="text-xs text-ink-muted">Permanently removes your account and all data. This action cannot be undone.</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input required type="password" value={delForm.password} onChange={(e) => setDelForm({ ...delForm, password: e.target.value })} className="bp-input" placeholder="Confirm password" />
            <input required value={delForm.confirm} onChange={(e) => setDelForm({ ...delForm, confirm: e.target.value })} className="bp-input" placeholder='Type DELETE' />
          </div>
          <button type="submit" className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold"><Trash2 className="w-3.5 h-3.5" /> Permanently Delete Account</button>
        </form>
      </div>
    </AppShell>
  );
}

export function FeedbackPage() {
  const [form, setForm] = useState({ type: "feedback", subject: "", message: "" });
  const [done, setDone] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    try {
      await api.post("/feedback", form);
      setDone(true);
      toast.success("Feedback submitted!");
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  return (
    <AppShell title="Help & Feedback" subtitle="Share bugs, feature ideas, or questions">
      {done ? (
        <div className="bp-card p-8 max-w-xl text-center space-y-2">
          <CheckCircle2 className="w-9 h-9 text-growth mx-auto" />
          <h2 className="font-display text-lg font-bold">Thank you for helping improve Bloompath</h2>
          <button onClick={() => { setDone(false); setForm({ type: "feedback", subject: "", message: "" }); }} className="bp-btn-secondary text-xs mt-2">Send another</button>
        </div>
      ) : (
        <form onSubmit={submit} className="bp-card p-6 max-w-xl space-y-4">
          <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="bp-input">
            <option value="feedback">General Feedback</option>
            <option value="bug">Bug Report</option>
            <option value="feature">Feature Request</option>
            <option value="abuse">Abuse Report</option>
          </select>
          <input required value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="bp-input" placeholder="Short summary" />
          <textarea required rows={5} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="bp-input" placeholder="Tell us what happened or what you'd like to see…" />
          <button type="submit" className="bp-btn-primary">Submit Feedback</button>
        </form>
      )}
    </AppShell>
  );
}

export function AdminPage() {
  const [data, setData] = useState(null);
  useEffect(() => {
    api.get("/admin/overview").then((res) => setData(res.data?.data)).catch((err) => toast.error(getApiError(err)));
  }, []);

  return (
    <AppShell title="Admin Console" subtitle="Minimal system health, feedback, and usage overview">
      {!data ? <div className="bp-card h-64 animate-pulse bg-surface-alt" /> : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bp-card p-4"><p className="text-xs text-ink-muted">Users</p><p className="font-display text-2xl font-bold">{data.counts.usersCount}</p></div>
            <div className="bp-card p-4"><p className="text-xs text-ink-muted">Active Goals</p><p className="font-display text-2xl font-bold">{data.counts.activeGoals}</p></div>
            <div className="bp-card p-4"><p className="text-xs text-ink-muted">Open Feedback</p><p className="font-display text-2xl font-bold">{data.counts.openFeedback}</p></div>
            <div className="bp-card p-4"><p className="text-xs text-ink-muted">Failed Email Jobs</p><p className="font-display text-2xl font-bold">{data.counts.failedJobs}</p></div>
          </div>
          <div className="bp-card p-5 space-y-3">
            <h2 className="font-display text-base font-bold flex items-center gap-2"><Shield className="w-4 h-4 text-growth" /> Recent Feedback &amp; Reports</h2>
            {(data.feedbacks || []).map((f) => (
              <div key={f._id} className="p-3 rounded-xl bg-surface-alt text-xs flex justify-between gap-4">
                <div><p className="font-semibold text-ink">[{f.type}] {f.subject}</p><p className="text-ink-muted">{f.message}</p></div>
                <span className="bp-badge bg-surface border border-border capitalize shrink-0">{f.status}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </AppShell>
  );
}
