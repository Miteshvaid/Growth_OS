import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, Check, BookOpen, Code2, GraduationCap, Compass, School } from "lucide-react";
import { toast } from "sonner";
import GrowthOSLogo from "../components/GrowthOSLogo";
import { useAuthStore } from "../lib/authStore";
import { useTheme } from "../context/ThemeContext";
import api, { getApiError } from "../lib/api";

const PURPOSES = [
  { id: "school", label: "School studies", icon: School },
  { id: "college", label: "College studies", icon: GraduationCap },
  { id: "competitive_exam", label: "Competitive exams", icon: Compass },
  { id: "coding", label: "Coding & development", icon: Code2 },
  { id: "self_learning", label: "Self-learning", icon: BookOpen },
];

export default function OnboardingPage() {
  const navigate = useNavigate();
  const { user, setAuth } = useAuthStore();
  const { theme, setTheme } = useTheme();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: user?.name || "",
    educationType: user?.educationType || "college",
    subjectsText: "",
    dailyStudyGoalMinutes: 120,
    pomodoroFocusMinutes: 25,
    themePreference: theme || "dark",
    examName: "",
    examDate: "",
  });

  const handleFinish = async () => {
    setSaving(true);
    try {
      const subjects = form.subjectsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const { data } = await api.post("/auth/onboarding", {
        name: form.name,
        educationType: form.educationType,
        subjects,
        dailyStudyGoalMinutes: Number(form.dailyStudyGoalMinutes) || 120,
        pomodoroFocusMinutes: Number(form.pomodoroFocusMinutes) || 25,
        themePreference: form.themePreference,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata",
        upcomingExam: form.examName && form.examDate ? { name: form.examName, examDate: form.examDate } : null,
      });
      setTheme(form.themePreference);
      setAuth(data.data.user);
      toast.success("Welcome to GrowthOS! Your workspace is ready.");
      navigate("/dashboard", { replace: true });
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const steps = ["Profile", "Learning purpose", "Preferences", "Personalize"];

  return (
    <div className="min-h-screen bg-bg text-ink flex flex-col items-center justify-center p-5">
      <div className="mb-6">
        <GrowthOSLogo size={32} showTagline />
      </div>
      <div className="go-card w-full max-w-xl p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-between gap-2">
          {steps.map((s, idx) => (
            <div key={s} className="flex-1 flex flex-col gap-1.5">
              <div className={`h-1 rounded-full ${idx <= step ? "bg-accent" : "bg-elevated"}`} />
              <span className={`text-[11px] ${idx === step ? "text-ink font-medium" : "text-muted"}`}>{s}</span>
            </div>
          ))}
        </div>

        {step === 0 && (
          <div className="space-y-4">
            <div>
              <h1 className="text-lg font-semibold">Let's personalize your workspace</h1>
              <p className="text-xs text-muted mt-1">Confirm how you'd like GrowthOS to greet you.</p>
            </div>
            <div>
              <label className="go-label">Display Name</label>
              <input className="go-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Your name" />
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-semibold">What are you studying for?</h2>
              <p className="text-xs text-muted mt-1">This helps tailor your dashboard recommendations.</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {PURPOSES.map((p) => {
                const Icon = p.icon;
                const active = form.educationType === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setForm({ ...form, educationType: p.id })}
                    className={`flex items-center gap-3 p-3.5 rounded-lg border text-left text-sm transition-colors ${
                      active ? "border-accent bg-accent/10 text-ink" : "border-border bg-bg text-muted hover:text-ink"
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${active ? "text-accent" : ""}`} />
                    <span className="font-medium">{p.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-semibold">Study preferences</h2>
              <p className="text-xs text-muted mt-1">You can change these anytime in Settings.</p>
            </div>
            <div>
              <label className="go-label">Subjects (comma-separated, optional)</label>
              <input className="go-input" value={form.subjectsText} onChange={(e) => setForm({ ...form, subjectsText: e.target.value })} placeholder="Data Structures, Operating Systems, DBMS" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="go-label">Daily Study Goal (mins)</label>
                <input type="number" min={15} max={720} className="go-input" value={form.dailyStudyGoalMinutes} onChange={(e) => setForm({ ...form, dailyStudyGoalMinutes: e.target.value })} />
              </div>
              <div>
                <label className="go-label">Default Focus Block (mins)</label>
                <input type="number" min={5} max={120} className="go-input" value={form.pomodoroFocusMinutes} onChange={(e) => setForm({ ...form, pomodoroFocusMinutes: e.target.value })} />
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-semibold">Final touches</h2>
              <p className="text-xs text-muted mt-1">Pick your theme and optionally add an upcoming exam.</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {["dark", "light"].map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => { setForm({ ...form, themePreference: t }); setTheme(t); }}
                  className={`p-3 rounded-lg border text-sm font-medium capitalize ${
                    form.themePreference === t ? "border-accent bg-accent/10 text-ink" : "border-border bg-bg text-muted"
                  }`}
                >
                  {t} Theme
                </button>
              ))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="go-label">Upcoming Exam Name (optional)</label>
                <input className="go-input" value={form.examName} onChange={(e) => setForm({ ...form, examName: e.target.value })} placeholder="Mid-Term DSA" />
              </div>
              <div>
                <label className="go-label">Exam Date (optional)</label>
                <input type="date" className="go-input" value={form.examDate} onChange={(e) => setForm({ ...form, examDate: e.target.value })} />
              </div>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between pt-2 border-t border-border">
          <button type="button" onClick={() => (step === 0 ? handleFinish() : setStep(step - 1))} className="go-btn-secondary">
            {step === 0 ? "Skip setup" : <><ArrowLeft className="w-4 h-4" /> Back</>}
          </button>
          {step < steps.length - 1 ? (
            <button type="button" onClick={() => setStep(step + 1)} className="go-btn-primary">
              Continue <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button type="button" onClick={handleFinish} disabled={saving} className="go-btn-growth">
              {saving ? "Saving..." : <><Check className="w-4 h-4" /> Enter GrowthOS</>}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
