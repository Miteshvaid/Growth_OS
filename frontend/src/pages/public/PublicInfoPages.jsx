import { useState } from "react";
import { Link } from "react-router-dom";
import { Compass, CalendarDays, BookOpen, Timer, Sprout, BarChart3, ArrowRight, Mail, ShieldCheck, FileText, CheckCircle2 } from "lucide-react";
import PublicLayout from "../../components/PublicLayout";
import api, { getApiError } from "../../lib/api";
import { toast } from "sonner";

export function FeaturesPage() {
  const sections = [
    { icon: CalendarDays, title: "Adaptive Today Workspace", points: ["Energy & available time check-in", "Lockable, editable daily plan", "Top 3 priorities & deadlines", "Gentle Comeback Mode after breaks", "End-of-day reflection"] },
    { icon: Compass, title: "My Journey & Skill Tree", points: ["Multiple learning goals & templates", "Structured AI or manual roadmaps", "Cycle-safe React Flow skill graph", "Evidence-based mastery estimates", "Manual overrides when needed"] },
    { icon: BookOpen, title: "Learning Studio", points: ["Tiptap rich text & code blocks", "Folders, tags, archiving & TXT import", "AI summaries, concepts & outlines", "Flashcard decks with FSRS scheduling", "MCQ & short-answer adaptive quizzes"] },
    { icon: Timer, title: "Focus Space & Live Rooms", points: ["Timestamp-persisted Pomodoro & Stopwatch", "Ambient Web Audio soundscapes", "Distraction & quality logging", "Socket.IO private rooms with host controls", "Server-authoritative synchronized timer"] },
    { icon: Sprout, title: "Interactive Growth Garden", points: ["Skill-linked botanical species", "Unlockable trees, flowers & monuments", "Pan, zoom & custom item placement", "Seasonal & day/night appearances", "Server-validated idempotent XP ledger"] },
    { icon: BarChart3, title: "Growth Insights & Coach", points: ["Timezone-aware activity heatmap", "Reality Check (planned vs actual)", "Non-diagnostic Productivity Profile", "Weak-topic detection", "Context-grounded actionable coach"] },
  ];

  return (
    <PublicLayout>
      <section className="max-w-6xl mx-auto px-5 py-16">
        <div className="max-w-2xl mb-12">
          <p className="text-xs font-semibold uppercase tracking-wider text-growth mb-2">Features</p>
          <h1 className="font-display text-4xl font-bold text-ink">Everything connected for steady, sustainable learning.</h1>
          <p className="text-ink-muted mt-3">Seven focused modules working through a single activity event loop.</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {sections.map((s) => {
            const Icon = s.icon;
            return (
              <div key={s.title} className="bp-card p-6 space-y-4">
                <div className="w-10 h-10 rounded-xl bg-surface-alt flex items-center justify-center text-growth"><Icon className="w-5 h-5" /></div>
                <h2 className="font-display text-lg font-bold text-ink">{s.title}</h2>
                <ul className="space-y-2 text-sm text-ink-muted">
                  {s.points.map((p) => (
                    <li key={p} className="flex items-start gap-2"><CheckCircle2 className="w-4 h-4 text-growth mt-0.5 shrink-0" /><span>{p}</span></li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
        <div className="mt-12 text-center">
          <Link to="/register" className="bp-btn-primary px-6 py-3">Start Growing <ArrowRight className="w-4 h-4" /></Link>
        </div>
      </section>
    </PublicLayout>
  );
}

export function HowItWorksPage() {
  const steps = [
    { num: "1", title: "Choose a goal and pace", desc: "Pick a goal template or create a custom goal, set your available daily minutes, timezone, and preferred schedule." },
    { num: "2", title: "Organize your roadmap", desc: "Edit your generated skill tree, inspect prerequisites, and break stages into realistic milestones." },
    { num: "3", title: "Execute with Today & Focus Space", desc: "Work through your top priorities with a persistent focus timer, logging distractions and quality cleanly." },
    { num: "4", title: "Capture knowledge & revise", desc: "Write notes in Learning Studio, convert key takeaways into flashcards, and review cards at optimal FSRS intervals." },
    { num: "5", title: "Measure real evidence", desc: "Short quizzes update mastery estimates and flag weak topics so tomorrow’s plan adapts to what actually needs work." },
    { num: "6", title: "Watch your garden evolve", desc: "Validated progress earns XP and grows botanical items tied directly to your learning journey — never lost when you rest." },
  ];

  return (
    <PublicLayout>
      <section className="max-w-4xl mx-auto px-5 py-16">
        <p className="text-xs font-semibold uppercase tracking-wider text-growth mb-2">How It Works</p>
        <h1 className="font-display text-4xl font-bold text-ink mb-4">From daily intention to lasting mastery.</h1>
        <p className="text-ink-muted mb-12">No hype, no guilt streaks — just an intelligent loop built around real learning evidence.</p>
        <div className="space-y-4">
          {steps.map((s) => (
            <div key={s.num} className="bp-card p-6 flex items-start gap-5">
              <div className="w-10 h-10 rounded-full bg-forest text-leaf flex items-center justify-center font-display font-bold shrink-0">{s.num}</div>
              <div>
                <h2 className="font-display text-lg font-bold text-ink">{s.title}</h2>
                <p className="text-sm text-ink-muted mt-1 leading-relaxed">{s.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </PublicLayout>
  );
}

export function AboutPage() {
  return (
    <PublicLayout>
      <section className="max-w-3xl mx-auto px-5 py-16 space-y-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-growth">About Bloompath</p>
        <h1 className="font-display text-4xl font-bold text-ink">Calm tools for people who learn seriously.</h1>
        <p className="text-ink-muted leading-relaxed">
          Bloompath began as GrowthOS and evolved into a complete adaptive learning workspace. Most productivity apps split tasks, notes, timers, and analytics into disconnected silos. Bloompath connects them so every focused session, flashcard review, and quiz shapes a clearer path forward.
        </p>
        <p className="text-ink-muted leading-relaxed">
          We deliberately avoid addictive dark patterns, public competitive leaderboards, punishing streak resets, and invented metrics. Progress should feel grounded, private by default, and genuinely encouraging.
        </p>
        <div className="bp-card p-6 bg-surface-alt">
          <h2 className="font-display text-lg font-bold text-ink mb-2">Core Principles</h2>
          <ul className="space-y-2 text-sm text-ink-muted">
            <li>• Evidence over vanity: focus hours never pretend to be skill mastery.</li>
            <li>• Realistic pacing: Comeback Mode protects momentum after breaks.</li>
            <li>• Resilient architecture: core workflows stay useful even without AI access.</li>
            <li>• User control: Bloompath recommends — you approve changes.</li>
          </ul>
        </div>
      </section>
    </PublicLayout>
  );
}

export function ContactPage() {
  const [form, setForm] = useState({ email: "", subject: "", message: "" });
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post("/feedback", { ...form, type: "contact" });
      setSent(true);
      toast.success("Message received. Thank you for reaching out!");
    } catch (err) {
      toast.error(getApiError(err, "Unable to send message right now."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      <section className="max-w-xl mx-auto px-5 py-16">
        <div className="flex items-center gap-2 text-growth text-xs font-semibold uppercase tracking-wider mb-2">
          <Mail className="w-3.5 h-3.5" /> Contact
        </div>
        <h1 className="font-display text-3xl font-bold text-ink mb-2">Get in touch</h1>
        <p className="text-sm text-ink-muted mb-8">Questions, bug reports, or product feedback — send us a note directly.</p>
        {sent ? (
          <div className="bp-card p-8 text-center space-y-3">
            <CheckCircle2 className="w-10 h-10 text-growth mx-auto" />
            <h2 className="font-display text-xl font-bold">Thank you for your message</h2>
            <p className="text-sm text-ink-muted">Your note has been recorded for the Bloompath team.</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="bp-card p-6 space-y-4">
            <div>
              <label className="text-xs font-medium text-ink-muted block mb-1">Email</label>
              <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="bp-input" placeholder="you@example.com" />
            </div>
            <div>
              <label className="text-xs font-medium text-ink-muted block mb-1">Subject</label>
              <input required value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="bp-input" placeholder="How can we help?" />
            </div>
            <div>
              <label className="text-xs font-medium text-ink-muted block mb-1">Message</label>
              <textarea required rows={5} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="bp-input" placeholder="Share details…" />
            </div>
            <button type="submit" disabled={submitting} className="bp-btn-primary w-full">
              {submitting ? "Sending…" : "Send Message"}
            </button>
          </form>
        )}
      </section>
    </PublicLayout>
  );
}

export function PrivacyPage() {
  return (
    <PublicLayout>
      <article className="max-w-3xl mx-auto px-5 py-16 space-y-5 text-sm text-ink-muted leading-relaxed">
        <div className="flex items-center gap-2 text-growth text-xs font-semibold uppercase tracking-wider">
          <ShieldCheck className="w-4 h-4" /> Legal Notice — Pending Owner Review
        </div>
        <h1 className="font-display text-3xl font-bold text-ink">Privacy Policy</h1>
        <p className="bp-card p-4 bg-gold/15 border-gold/40 text-ink text-xs">
          Note: This draft accurately describes implemented Bloompath functionality and must be reviewed by the platform owner and legal counsel before public commercial launch.
        </p>
        <h2 className="font-display text-lg font-bold text-ink pt-2">1. Data We Store</h2>
        <p>Bloompath stores your account details (name, email, hashed password), preferences, learning goals, roadmaps, skills, tasks, routines, notes, flashcards, quiz attempts, focus sessions, garden state, XP ledger, notifications, and session metadata.</p>
        <h2 className="font-display text-lg font-bold text-ink pt-2">2. How Data Is Used</h2>
        <p>Your data powers your personalized workspace, adaptive daily plans, spaced repetition schedules, analytics, and optional email digests. Public growth portfolios are private by default and only expose fields you explicitly enable.</p>
        <h2 className="font-display text-lg font-bold text-ink pt-2">3. AI Processing</h2>
        <p>When you invoke AI-assisted features (note summaries, flashcards, quizzes, or roadmap generation), only the relevant note or goal text is sent to the configured server-side AI provider. Private data is not used for unrelated processing.</p>
        <h2 className="font-display text-lg font-bold text-ink pt-2">4. Security &amp; Your Rights</h2>
        <p>Passwords are salted and hashed using bcrypt. Sessions use HttpOnly cookies with revocation support. You can export your personal data as JSON or permanently delete your account from Settings at any time.</p>
      </article>
    </PublicLayout>
  );
}

export function TermsPage() {
  return (
    <PublicLayout>
      <article className="max-w-3xl mx-auto px-5 py-16 space-y-5 text-sm text-ink-muted leading-relaxed">
        <div className="flex items-center gap-2 text-growth text-xs font-semibold uppercase tracking-wider">
          <FileText className="w-4 h-4" /> Legal Notice — Pending Owner Review
        </div>
        <h1 className="font-display text-3xl font-bold text-ink">Terms of Service</h1>
        <p className="bp-card p-4 bg-gold/15 border-gold/40 text-ink text-xs">
          Note: This draft accurately describes implemented Bloompath functionality and must be reviewed by the platform owner and legal counsel before public commercial launch.
        </p>
        <h2 className="font-display text-lg font-bold text-ink pt-2">1. Acceptable Use</h2>
        <p>You agree to use Bloompath lawfully, respect other participants in private focus rooms, and refrain from attempting to bypass security controls, rate limits, or reward eligibility checks.</p>
        <h2 className="font-display text-lg font-bold text-ink pt-2">2. Estimates &amp; AI Output</h2>
        <p>Skill mastery estimates, productivity profiles, and AI-generated content (summaries, quizzes, flashcards, roadmaps) are learning aids and not certified assessments or medical/psychological diagnoses.</p>
        <h2 className="font-display text-lg font-bold text-ink pt-2">3. Accounts &amp; Termination</h2>
        <p>You are responsible for safeguarding your account credentials. You may delete your account and associated data at any time through Settings.</p>
      </article>
    </PublicLayout>
  );
}

export function NotFoundPage() {
  return (
    <PublicLayout>
      <section className="max-w-xl mx-auto px-5 py-24 text-center space-y-4">
        <p className="font-mono text-sm font-semibold text-growth">404</p>
        <h1 className="font-display text-4xl font-bold text-ink">This path hasn’t bloomed yet.</h1>
        <p className="text-sm text-ink-muted">The page you’re looking for may have moved or no longer exists.</p>
        <div className="pt-4 flex justify-center gap-3">
          <Link to="/" className="bp-btn-primary">Return Home</Link>
          <Link to="/today" className="bp-btn-secondary">Open Workspace</Link>
        </div>
      </section>
    </PublicLayout>
  );
}
