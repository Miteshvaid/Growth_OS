import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, ArrowLeft, Check, Sprout, Clock, Sparkles } from "lucide-react";
import BloompathLogo from "../components/BloompathLogo";
import { useAuthStore } from "../lib/authStore";
import api, { getApiError } from "../lib/api";
import { toast } from "sonner";

export default function Onboarding() {
  const navigate = useNavigate();
  const { user, setAuth } = useAuthStore();
  const [step, setStep] = useState(0);
  const [templates, setTemplates] = useState([]);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: user?.name || "",
    templateId: "full-stack",
    goalTitle: "",
    experienceLevel: "beginner",
    existingSkills: "",
    interests: "",
    availableDailyMinutes: 60,
    targetDate: "",
    preferredSchedule: "flexible",
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
    emailOptIn: true,
    editableSkills: [],
  });

  useEffect(() => {
    api.get("/onboarding/templates")
      .then((res) => {
        const list = res.data?.data || [];
        setTemplates(list);
        const first = list.find((t) => t.id === "full-stack") || list[0];
        if (first) {
          setForm((f) => ({ ...f, goalTitle: f.goalTitle || first.title, editableSkills: first.skills || [] }));
        }
      })
      .catch(() => {});
  }, []);

  const selectTemplate = (tpl) => {
    setForm((f) => ({
      ...f,
      templateId: tpl.id,
      goalTitle: tpl.id === "custom" ? "" : tpl.title,
      editableSkills: tpl.skills || [],
    }));
  };

  const handleFinish = async () => {
    setSaving(true);
    try {
      const { data } = await api.post("/onboarding/complete", {
        ...form,
        existingSkills: form.existingSkills.split(",").map((s) => s.trim()).filter(Boolean),
        interests: form.interests.split(",").map((s) => s.trim()).filter(Boolean),
        customSkills: form.editableSkills,
      });
      if (data?.data?.user) setAuth(data.data.user);
      toast.success("Your Bloompath workspace and garden are ready!");
      navigate("/today", { replace: true });
    } catch (err) {
      toast.error(getApiError(err, "Could not complete onboarding."));
    } finally {
      setSaving(false);
    }
  };

  const steps = ["Your Goal", "Level & Skills", "Pace & Schedule", "Review Roadmap"];

  return (
    <div className="min-h-screen bg-bg text-ink px-5 py-10">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <BloompathLogo size={34} />
          <span className="text-xs font-medium text-ink-muted">Step {step + 1} of {steps.length}</span>
        </div>

        {/* Progress Bar */}
        <div className="grid grid-cols-4 gap-2 mb-8">
          {steps.map((label, idx) => (
            <div key={label} className="space-y-1.5">
              <div className={`h-1.5 rounded-full transition-colors ${idx <= step ? "bg-growth" : "bg-border"}`} />
              <p className={`text-[11px] font-medium truncate ${idx === step ? "text-ink" : "text-ink-muted"}`}>{label}</p>
            </div>
          ))}
        </div>

        <div className="bp-card p-6 sm:p-8 space-y-6">
          {step === 0 && (
            <div className="space-y-5">
              <div>
                <h1 className="font-display text-2xl font-bold">What are you growing toward?</h1>
                <p className="text-sm text-ink-muted mt-1">Choose a starter template or define your own goal. You can add more anytime.</p>
              </div>
              <div>
                <label className="text-xs font-medium text-ink-muted block mb-1">Your name</label>
                <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="bp-input max-w-sm" placeholder="Your display name" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {templates.map((tpl) => {
                  const active = form.templateId === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => selectTemplate(tpl)}
                      className={`p-4 rounded-xl border text-left transition-all ${
                        active ? "border-growth bg-growth/10" : "border-border bg-surface-alt/50 hover:border-growth/50"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-display font-bold text-sm text-ink">{tpl.title}</span>
                        {active && <Check className="w-4 h-4 text-growth shrink-0" />}
                      </div>
                      <p className="text-xs text-ink-muted mt-1 line-clamp-2">{tpl.description}</p>
                    </button>
                  );
                })}
              </div>
              <div>
                <label className="text-xs font-medium text-ink-muted block mb-1">Primary goal title</label>
                <input value={form.goalTitle} onChange={(e) => setForm({ ...form, goalTitle: e.target.value })} className="bp-input" placeholder="e.g., Become a Full Stack Developer" />
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-5">
              <div>
                <h1 className="font-display text-2xl font-bold">Where are you starting from?</h1>
                <p className="text-sm text-ink-muted mt-1">Optional — helps tailor durations and initial roadmap depth.</p>
              </div>
              <div className="grid grid-cols-3 gap-3">
                {["beginner", "intermediate", "advanced"].map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setForm({ ...form, experienceLevel: lvl })}
                    className={`p-4 rounded-xl border text-center capitalize text-sm font-semibold transition-all ${
                      form.experienceLevel === lvl ? "border-growth bg-growth/10 text-ink" : "border-border bg-surface-alt/50 text-ink-muted"
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
              <div>
                <label className="text-xs font-medium text-ink-muted block mb-1">Existing skills (comma-separated, optional)</label>
                <input value={form.existingSkills} onChange={(e) => setForm({ ...form, existingSkills: e.target.value })} className="bp-input" placeholder="HTML, Git, Python" />
              </div>
              <div>
                <label className="text-xs font-medium text-ink-muted block mb-1">Areas of interest (optional)</label>
                <input value={form.interests} onChange={(e) => setForm({ ...form, interests: e.target.value })} className="bp-input" placeholder="Web APIs, System Design, AI" />
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div>
                <h1 className="font-display text-2xl font-bold">Set a sustainable daily pace</h1>
                <p className="text-sm text-ink-muted mt-1">Adaptive daily plans will stay within your available time budget.</p>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-1.5 font-medium"><Clock className="w-4 h-4 text-growth" /> Daily learning time</span>
                  <span className="font-bold text-growth">{form.availableDailyMinutes} min / day</span>
                </div>
                <input
                  type="range" min={15} max={240} step={15}
                  value={form.availableDailyMinutes}
                  onChange={(e) => setForm({ ...form, availableDailyMinutes: Number(e.target.value) })}
                  className="w-full accent-growth"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium text-ink-muted block mb-1">Preferred schedule</label>
                  <select value={form.preferredSchedule} onChange={(e) => setForm({ ...form, preferredSchedule: e.target.value })} className="bp-input">
                    <option value="morning">Morning</option>
                    <option value="afternoon">Afternoon</option>
                    <option value="evening">Evening</option>
                    <option value="flexible">Flexible</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-ink-muted block mb-1">Target completion date (optional)</label>
                  <input type="date" value={form.targetDate} onChange={(e) => setForm({ ...form, targetDate: e.target.value })} className="bp-input" />
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-ink-muted block mb-1">Timezone</label>
                <input value={form.timezone} onChange={(e) => setForm({ ...form, timezone: e.target.value })} className="bp-input" />
              </div>
              <label className="flex items-center gap-2.5 text-sm text-ink-muted cursor-pointer">
                <input type="checkbox" checked={form.emailOptIn} onChange={(e) => setForm({ ...form, emailOptIn: e.target.checked })} className="accent-growth" />
                Send me weekly growth digest summaries by email
              </label>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-growth mb-1">
                  <Sparkles className="w-3.5 h-3.5" /> Initial Roadmap Draft
                </div>
                <h1 className="font-display text-2xl font-bold">{form.goalTitle || "Your Custom Goal"}</h1>
                <p className="text-sm text-ink-muted mt-1">Review your starting skills. You can edit, add, or reorganize them anytime inside My Journey.</p>
              </div>
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {form.editableSkills.map((sk, idx) => (
                  <div key={sk.key || idx} className="flex items-center justify-between gap-3 p-3 rounded-xl bg-surface-alt border border-border">
                    <input
                      value={sk.title}
                      onChange={(e) => {
                        const next = [...form.editableSkills];
                        next[idx] = { ...next[idx], title: e.target.value };
                        setForm({ ...form, editableSkills: next });
                      }}
                      className="bg-transparent text-sm font-medium text-ink flex-1 focus:outline-none"
                    />
                    <span className="bp-badge bg-surface border border-border text-ink-muted">{sk.stage}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="pt-4 border-t border-border flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={step === 0}
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              className="bp-btn-secondary"
            >
              <ArrowLeft className="w-4 h-4" /> Back
            </button>
            <div className="flex items-center gap-2">
              {step < 3 && (
                <button type="button" onClick={() => setStep((s) => Math.min(3, s + 1))} className="bp-btn-primary">
                  Continue <ArrowRight className="w-4 h-4" />
                </button>
              )}
              {step === 3 && (
                <button type="button" disabled={saving} onClick={handleFinish} className="bp-btn-primary">
                  <Sprout className="w-4 h-4" /> {saving ? "Planting workspace…" : "Launch My Bloompath"}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
