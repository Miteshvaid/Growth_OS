import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  User, Sliders, Shield, Download, Trash2, CheckCircle2, LogOut,
  Mail, Sparkles, Monitor,
} from "lucide-react";
import { toast } from "sonner";
import AppShell from "../components/AppShell";
import { Badge, Button, Card, Modal, Tabs } from "../components/ui";
import { useAuthStore } from "../lib/authStore";
import { useTheme } from "../context/ThemeContext";
import api, { getApiError } from "../lib/api";

const TIMEZONES = [
  "Asia/Kolkata", "UTC", "America/New_York", "America/Chicago",
  "America/Los_Angeles", "Europe/London", "Europe/Berlin",
  "Asia/Singapore", "Asia/Tokyo", "Australia/Sydney",
];

export default function SettingsPage() {
  const navigate = useNavigate();
  const { user, setAuth, logout } = useAuthStore();
  const { theme, setTheme } = useTheme();
  const [tab, setTab] = useState("profile"); // profile | preferences | security
  const [saving, setSaving] = useState(false);

  const [profileForm, setProfileForm] = useState({
    name: "", email: "", headline: "", bio: "", educationType: "college",
    learningGoals: "", profileImage: "",
  });

  const [prefsForm, setPrefsForm] = useState({
    dailyStudyGoalMinutes: 120,
    pomodoroFocusMinutes: 25,
    pomodoroShortBreakMinutes: 5,
    pomodoroLongBreakMinutes: 15,
    pomodoroCycles: 4,
    timezone: "Asia/Kolkata",
    themePreference: theme || "dark",
    ambientSoundDefault: "none",
    aiConsent: false,
    notifications: { deadlines: true, exams: true, revisions: true, dailyGoal: true, emailReports: false },
  });

  const [pwdForm, setPwdForm] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [sessions, setSessions] = useState([]);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteForm, setDeleteForm] = useState({ password: "", confirmText: "" });

  useEffect(() => {
    api.get("/auth/profile").then(({ data }) => {
      setProfileForm({
        name: data.name || "",
        email: data.email || "",
        headline: data.headline || "",
        bio: data.bio || "",
        educationType: data.educationType || "college",
        learningGoals: (data.learningGoals || []).join(", "),
        profileImage: data.profileImage || "",
      });
      setPrefsForm({
        dailyStudyGoalMinutes: data.dailyStudyGoalMinutes || 120,
        pomodoroFocusMinutes: data.pomodoroFocusMinutes || 25,
        pomodoroShortBreakMinutes: data.pomodoroShortBreakMinutes || 5,
        pomodoroLongBreakMinutes: data.pomodoroLongBreakMinutes || 15,
        pomodoroCycles: data.pomodoroCycles || 4,
        timezone: data.timezone || "Asia/Kolkata",
        themePreference: data.themePreference || theme || "dark",
        ambientSoundDefault: data.ambientSoundDefault || "none",
        aiConsent: Boolean(data.aiConsent),
        notifications: data.notifications || { deadlines: true, exams: true, revisions: true, dailyGoal: true, emailReports: false },
      });
    }).catch(() => {});

    api.get("/auth/sessions").then(({ data }) => setSessions(data?.data || [])).catch(() => {});
  }, [theme]);

  const handleAvatarUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!/^image\/(png|jpeg|jpg|webp)$/.test(file.type)) {
      toast.error("Please choose a PNG, JPG, or WebP image.");
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const size = Math.min(img.width, img.height);
        canvas.width = 200;
        canvas.height = 200;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, (img.width - size) / 2, (img.height - size) / 2, size, size, 0, 0, 200, 200);
        const compressed = canvas.toDataURL("image/jpeg", 0.8);
        setProfileForm((p) => ({ ...p, profileImage: compressed }));
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  };

  const saveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.put("/auth/profile", {
        ...profileForm,
        learningGoals: profileForm.learningGoals.split(",").map((g) => g.trim()).filter(Boolean),
      });
      setAuth(data.user || { ...user, ...data });
      toast.success("Profile updated.");
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const savePreferences = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.put("/auth/profile", {
        ...prefsForm,
        dailyStudyGoalMinutes: Number(prefsForm.dailyStudyGoalMinutes),
        pomodoroFocusMinutes: Number(prefsForm.pomodoroFocusMinutes),
        pomodoroShortBreakMinutes: Number(prefsForm.pomodoroShortBreakMinutes),
        pomodoroLongBreakMinutes: Number(prefsForm.pomodoroLongBreakMinutes),
        pomodoroCycles: Number(prefsForm.pomodoroCycles),
      });
      if (prefsForm.themePreference === "light" || prefsForm.themePreference === "dark") {
        setTheme(prefsForm.themePreference);
      }
      setAuth(data.user || { ...user, ...data });
      toast.success("Preferences saved.");
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (pwdForm.newPassword !== pwdForm.confirmPassword) {
      toast.error("New passwords do not match.");
      return;
    }
    try {
      const { data } = await api.put("/auth/change-password", {
        currentPassword: pwdForm.currentPassword,
        newPassword: pwdForm.newPassword,
      });
      if (data.token) setAuth(user, data.token);
      setPwdForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      toast.success("Password updated. Other sessions revoked.");
      api.get("/auth/sessions").then(({ data: s }) => setSessions(s?.data || [])).catch(() => {});
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleExport = async () => {
    try {
      const res = await api.get("/auth/export", { responseType: "blob" });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement("a");
      a.href = url;
      a.download = `growthos-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Personal data exported.");
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleDeleteAccount = async (e) => {
    e.preventDefault();
    try {
      await api.delete("/auth/account", { data: deleteForm });
      await logout();
      toast.success("Your account has been permanently deleted.");
      navigate("/", { replace: true });
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  return (
    <AppShell
      title="Settings & Profile"
      subtitle="Manage your profile, study preferences, Growth AI privacy, active sessions, and data."
    >
      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: "profile", label: "Profile", icon: User },
          { id: "preferences", label: "Preferences", icon: Sliders },
          { id: "security", label: "Account & Privacy", icon: Shield },
        ]}
      />

      {tab === "profile" && (
        <Card className="p-6 max-w-2xl">
          <form onSubmit={saveProfile} className="space-y-4">
            <div className="flex items-center gap-4">
              {profileForm.profileImage ? (
                <img src={profileForm.profileImage} alt="Avatar" className="w-16 h-16 rounded-full object-cover border border-border" />
              ) : (
                <div className="w-16 h-16 rounded-full bg-accent/15 text-accent border border-accent/25 flex items-center justify-center text-lg font-semibold">
                  {(profileForm.name || "S").slice(0, 2).toUpperCase()}
                </div>
              )}
              <div className="space-y-1">
                <label className="go-btn-secondary !py-1.5 !text-xs cursor-pointer">
                  Upload Photo
                  <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleAvatarUpload} />
                </label>
                {profileForm.profileImage && (
                  <button type="button" onClick={() => setProfileForm({ ...profileForm, profileImage: "" })} className="block text-[11px] text-muted hover:text-danger">Remove</button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="go-label">Display Name</label>
                <input className="go-input" required value={profileForm.name} onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })} />
              </div>
              <div>
                <label className="go-label flex items-center gap-1.5">
                  Email Address
                  {user?.emailVerified ? <Badge color="growth">Verified</Badge> : <Badge color="warning">Unverified</Badge>}
                </label>
                <input type="email" className="go-input" required value={profileForm.email} onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })} />
              </div>
            </div>

            {!user?.emailVerified && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={async () => {
                  try {
                    await api.post("/auth/request-verification");
                    toast.success("Verification email sent.");
                  } catch (err) {
                    toast.error(getApiError(err));
                  }
                }}
              >
                <Mail className="w-3.5 h-3.5" /> Send Verification Email
              </Button>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="go-label">Education Type</label>
                <select className="go-input" value={profileForm.educationType} onChange={(e) => setProfileForm({ ...profileForm, educationType: e.target.value })}>
                  <option value="school">School studies</option>
                  <option value="college">College studies</option>
                  <option value="competitive_exam">Competitive exams</option>
                  <option value="coding">Coding & development</option>
                  <option value="self_learning">Self-learning</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div>
                <label className="go-label">Headline (optional)</label>
                <input className="go-input" placeholder="B.Tech CS Student" value={profileForm.headline} onChange={(e) => setProfileForm({ ...profileForm, headline: e.target.value })} />
              </div>
            </div>

            <div>
              <label className="go-label">Learning Goals (comma-separated)</label>
              <input className="go-input" placeholder="Crack Placements, Master DSA" value={profileForm.learningGoals} onChange={(e) => setProfileForm({ ...profileForm, learningGoals: e.target.value })} />
            </div>
            <div>
              <label className="go-label">Bio (optional)</label>
              <textarea className="go-input min-h-[75px]" value={profileForm.bio} onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })} />
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-border">
              <Button type="button" variant="ghost" size="sm" onClick={() => navigate("/onboarding")}>Re-run Onboarding</Button>
              <Button type="submit" disabled={saving}>{saving ? "Saving..." : "Save Profile"}</Button>
            </div>
          </form>
        </Card>
      )}

      {tab === "preferences" && (
        <Card className="p-6 max-w-2xl">
          <form onSubmit={savePreferences} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="go-label">Daily Study Goal (minutes)</label>
                <input type="number" min={15} max={720} className="go-input" value={prefsForm.dailyStudyGoalMinutes} onChange={(e) => setPrefsForm({ ...prefsForm, dailyStudyGoalMinutes: e.target.value })} />
              </div>
              <div>
                <label className="go-label">Timezone</label>
                <select className="go-input" value={prefsForm.timezone} onChange={(e) => setPrefsForm({ ...prefsForm, timezone: e.target.value })}>
                  {TIMEZONES.map((tz) => <option key={tz} value={tz}>{tz}</option>)}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div><label className="go-label">Pomodoro (m)</label><input type="number" min={5} max={120} className="go-input" value={prefsForm.pomodoroFocusMinutes} onChange={(e) => setPrefsForm({ ...prefsForm, pomodoroFocusMinutes: e.target.value })} /></div>
              <div><label className="go-label">Short Break</label><input type="number" min={1} max={30} className="go-input" value={prefsForm.pomodoroShortBreakMinutes} onChange={(e) => setPrefsForm({ ...prefsForm, pomodoroShortBreakMinutes: e.target.value })} /></div>
              <div><label className="go-label">Long Break</label><input type="number" min={5} max={60} className="go-input" value={prefsForm.pomodoroLongBreakMinutes} onChange={(e) => setPrefsForm({ ...prefsForm, pomodoroLongBreakMinutes: e.target.value })} /></div>
              <div><label className="go-label">Cycles</label><input type="number" min={1} max={12} className="go-input" value={prefsForm.pomodoroCycles} onChange={(e) => setPrefsForm({ ...prefsForm, pomodoroCycles: e.target.value })} /></div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="go-label">Theme</label>
                <select className="go-input" value={prefsForm.themePreference} onChange={(e) => setPrefsForm({ ...prefsForm, themePreference: e.target.value })}>
                  <option value="dark">Dark (#0D1117)</option>
                  <option value="light">Light</option>
                </select>
              </div>
              <div>
                <label className="go-label">Default Ambient Sound</label>
                <select className="go-input" value={prefsForm.ambientSoundDefault} onChange={(e) => setPrefsForm({ ...prefsForm, ambientSoundDefault: e.target.value })}>
                  <option value="none">Off</option>
                  <option value="rain">Rain</option>
                  <option value="forest">Forest</option>
                  <option value="cafe">Café</option>
                  <option value="whitenoise">White Noise</option>
                </select>
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-border">
              <div className="text-xs font-semibold text-ink">Notifications</div>
              {[
                { key: "deadlines", label: "Upcoming task deadlines" },
                { key: "exams", label: "Exam countdown reminders" },
                { key: "revisions", label: "Due flashcard revision reminders" },
                { key: "dailyGoal", label: "Daily study goal reminders" },
                { key: "emailReports", label: "Automated weekly/monthly email reports (opt-in)" },
              ].map((n) => (
                <label key={n.key} className="flex items-center gap-2 text-xs text-muted cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(prefsForm.notifications?.[n.key])}
                    onChange={(e) => setPrefsForm({
                      ...prefsForm,
                      notifications: { ...prefsForm.notifications, [n.key]: e.target.checked },
                    })}
                  />
                  <span>{n.label}</span>
                </label>
              ))}
            </div>

            <div className="space-y-1.5 pt-2 border-t border-border">
              <label className="flex items-start gap-2.5 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  className="mt-0.5"
                  checked={prefsForm.aiConsent}
                  onChange={(e) => setPrefsForm({ ...prefsForm, aiConsent: e.target.checked })}
                />
                <span>
                  <strong className="text-ink inline-flex items-center gap-1"><Sparkles className="w-3.5 h-3.5 text-growth" /> Growth AI Consent</strong>
                  <span className="block text-muted mt-0.5">
                    Allow sending note text to the configured external AI provider (e.g., Google Gemini) only when I explicitly click a Growth AI button.
                  </span>
                </span>
              </label>
            </div>

            <div className="flex justify-end pt-2 border-t border-border">
              <Button type="submit" disabled={saving}>{saving ? "Saving..." : "Save Preferences"}</Button>
            </div>
          </form>
        </Card>
      )}

      {tab === "security" && (
        <div className="space-y-4 max-w-2xl">
          <Card className="p-6 space-y-4">
            <h2 className="text-sm font-semibold text-ink">Change Password</h2>
            <form onSubmit={handleChangePassword} className="space-y-3">
              <div><label className="go-label">Current Password</label><input type="password" required className="go-input" value={pwdForm.currentPassword} onChange={(e) => setPwdForm({ ...pwdForm, currentPassword: e.target.value })} /></div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div><label className="go-label">New Password</label><input type="password" required className="go-input" value={pwdForm.newPassword} onChange={(e) => setPwdForm({ ...pwdForm, newPassword: e.target.value })} /></div>
                <div><label className="go-label">Confirm New Password</label><input type="password" required className="go-input" value={pwdForm.confirmPassword} onChange={(e) => setPwdForm({ ...pwdForm, confirmPassword: e.target.value })} /></div>
              </div>
              <Button type="submit" size="sm">Update Password</Button>
            </form>
          </Card>

          <Card className="p-6 space-y-3">
            <h2 className="text-sm font-semibold text-ink">Active Sessions</h2>
            {sessions.length === 0 ? (
              <p className="text-xs text-muted">Only your current session is active.</p>
            ) : (
              <div className="divide-y divide-border">
                {sessions.map((s) => (
                  <div key={s._id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0 flex items-center gap-2">
                      <Monitor className="w-4 h-4 text-muted shrink-0" />
                      <div className="min-w-0">
                        <div className="text-ink truncate max-w-[300px]">{s.userAgent || "Browser session"}</div>
                        <div className="text-[11px] text-muted">{s.ipAddress || "Unknown IP"}</div>
                      </div>
                    </div>
                    {s.isCurrent ? (
                      <Badge color="growth"><CheckCircle2 className="w-3 h-3" /> Current</Badge>
                    ) : (
                      <Button size="sm" variant="ghost" onClick={async () => { await api.delete(`/auth/sessions/${s._id}`); setSessions((prev) => prev.filter((x) => x._id !== s._id)); toast.success("Session revoked."); }}>Revoke</Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-6 space-y-4">
            <h2 className="text-sm font-semibold text-ink">Data & Account Control</h2>
            <div className="flex flex-wrap gap-2.5">
              <Button variant="secondary" size="sm" onClick={handleExport}><Download className="w-3.5 h-3.5" /> Export My Data (JSON)</Button>
              <Button variant="secondary" size="sm" onClick={async () => { await logout(); navigate("/login"); }}><LogOut className="w-3.5 h-3.5" /> Log Out</Button>
              <Button variant="danger" size="sm" onClick={() => setDeleteOpen(true)}><Trash2 className="w-3.5 h-3.5" /> Delete Account</Button>
            </div>
          </Card>
        </div>
      )}

      <Modal open={deleteOpen} onClose={() => setDeleteOpen(false)} title="Permanently Delete Account" subtitle="This removes all subjects, topics, notes, tasks, focus sessions, flashcards, quizzes, and exams. It cannot be undone.">
        <form onSubmit={handleDeleteAccount} className="space-y-4">
          <div><label className="go-label">Current Password</label><input type="password" required className="go-input" value={deleteForm.password} onChange={(e) => setDeleteForm({ ...deleteForm, password: e.target.value })} /></div>
          <div><label className="go-label">Type DELETE to confirm</label><input className="go-input font-mono" required value={deleteForm.confirmText} onChange={(e) => setDeleteForm({ ...deleteForm, confirmText: e.target.value })} placeholder="DELETE" /></div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setDeleteOpen(false)}>Cancel</Button>
            <Button type="submit" variant="danger" disabled={deleteForm.confirmText !== "DELETE"}>Delete Forever</Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
