import { Navigate, Link } from "react-router-dom";
import { useState } from "react";
import {
  ArrowRight, Timer, Sprout, ListTodo, Layers, GraduationCap, BarChart3,
  Sparkles, ChevronDown, CheckCircle2, BookOpen,
} from "lucide-react";
import PublicLayout from "../../components/PublicLayout";
import { useAuthStore } from "../../lib/authStore";

const FEATURES = [
  { icon: ListTodo, title: "Study Planner", desc: "Kanban, Calendar, and List views with subtasks, priorities, recurring tasks, and direct focus launch." },
  { icon: Timer, title: "Focus Studio", desc: "Timestamp-reliable Pomodoro and stopwatch timers, ambient audio, manual offline logs, and reflections." },
  { icon: Sprout, title: "Knowledge Garden", desc: "Organize Subjects → Topics → Notes, resources, and visual plant growth tied to real learning." },
  { icon: Layers, title: "Revision Hub", desc: "Flashcards powered by spaced repetition (FSRS) plus topic quizzes to retain what you study." },
  { icon: GraduationCap, title: "Exam Center", desc: "Track syllabus completion, countdowns, and generate feasible day-by-day study plans before exams." },
  { icon: BarChart3, title: "Learning Analytics", desc: "Real focus trends, subject breakdowns, consistency heatmaps, and chronological activity history." },
];

const WORKFLOW = [
  { step: "01", title: "Plan your subjects & goals", desc: "Add courses, chapters, learning goals, and upcoming exams inside one connected hierarchy." },
  { step: "02", title: "Focus deeply on real tasks", desc: "Launch Focus Studio straight from any task. Actual study time automatically logs back to your subject." },
  { step: "03", title: "Capture notes & distill concepts", desc: "Write structured rich-text notes with code blocks, tables, math, and optional Growth AI assistance." },
  { step: "04", title: "Revise & track genuine growth", desc: "Use spaced-repetition flashcards and quizzes to build mastery — never just empty hours." },
];

const FAQS = [
  {
    q: "Do I need an AI API key or paid plan to use GrowthOS?",
    a: "No. Study planning, Focus Studio, Knowledge Garden notes, flashcards, spaced repetition, Exam Center, and Analytics all work without AI. Growth AI is strictly optional and only sends note content with your consent.",
  },
  {
    q: "How is GrowthOS different from generic to-do apps?",
    a: "Every module connects around your Subjects and Topics. Completing a focus session updates your task duration, topic study history, daily goal, streak, and analytics together.",
  },
  {
    q: "Will my Knowledge Garden plants wither if I miss a day?",
    a: "Never. Growth stages progress calmly through meaningful study, revision, and practice — taking a rest day will not punish you.",
  },
  {
    q: "Is my study data private?",
    a: "Yes. Your notes, subjects, tasks, exams, and analytics are strictly isolated to your account. You can export your data as JSON or delete your account anytime in Settings.",
  },
];

export default function LandingPage() {
  const user = useAuthStore((s) => s.user);
  const initialized = useAuthStore((s) => s.initialized);
  const [openFaq, setOpenFaq] = useState(0);

  if (initialized && user) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <PublicLayout>
      {/* Hero */}
      <section className="max-w-6xl mx-auto px-5 pt-16 pb-14 md:pt-24 md:pb-20">
        <div className="max-w-3xl mx-auto text-center space-y-5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface border border-border text-xs text-muted">
            <Sparkles className="w-3.5 h-3.5 text-growth" />
            <span>Your AI-powered personal learning workspace</span>
          </div>

          <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-ink leading-[1.12]">
            Learn better. Focus deeper.{" "}
            <span className="text-growth">Grow every day.</span>
          </h1>

          <p className="text-base md:text-lg text-muted max-w-2xl mx-auto leading-relaxed">
            GrowthOS is your personal learning operating system for planning studies,
            organizing knowledge, staying focused, revising with spaced repetition, and
            preparing for exams — all in one calm workspace.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link to="/register" className="go-btn-primary !px-5 !py-2.5">
              Get Started Free <ArrowRight className="w-4 h-4" />
            </Link>
            <Link to="/login" className="go-btn-secondary !px-5 !py-2.5">
              Sign in to workspace
            </Link>
          </div>
        </div>

        {/* Clean product UI preview */}
        <div className="mt-14 go-card p-3 md:p-4 shadow-2xl max-w-5xl mx-auto">
          <div className="flex items-center gap-1.5 pb-3 border-b border-border px-2">
            <span className="w-2.5 h-2.5 rounded-full bg-danger/70" />
            <span className="w-2.5 h-2.5 rounded-full bg-warning/70" />
            <span className="w-2.5 h-2.5 rounded-full bg-growth/70" />
            <span className="ml-3 text-[11px] font-mono text-muted">growthos / dashboard</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 p-3 md:p-4">
            <div className="hidden md:block md:col-span-3 space-y-1 border-r border-border pr-3">
              {[
                { label: "Dashboard", active: true, icon: BookOpen },
                { label: "Study Planner", icon: ListTodo },
                { label: "Focus Studio", icon: Timer },
                { label: "Knowledge Garden", icon: Sprout },
                { label: "Revision Hub", icon: Layers },
                { label: "Exam Center", icon: GraduationCap },
                { label: "Analytics", icon: BarChart3 },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.label}
                    className={`flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs ${
                      item.active ? "bg-elevated text-ink font-medium border border-border" : "text-muted"
                    }`}
                  >
                    <Icon className={`w-3.5 h-3.5 ${item.active ? "text-accent" : ""}`} />
                    {item.label}
                  </div>
                );
              })}
            </div>
            <div className="md:col-span-9 space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {[
                  { label: "Daily Focus", val: "Goal bar", accent: "text-growth" },
                  { label: "Study Plan", val: "Task queue", accent: "text-accent" },
                  { label: "Revision Due", val: "FSRS queue", accent: "text-warning" },
                  { label: "Exam Prep", val: "Countdown", accent: "text-ink" },
                ].map((box) => (
                  <div key={box.label} className="bg-bg border border-border rounded-lg p-3">
                    <div className="text-[11px] text-muted">{box.label}</div>
                    <div className={`text-xs font-semibold mt-1 ${box.accent}`}>{box.val}</div>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="bg-bg border border-border rounded-lg p-3.5 space-y-2">
                  <div className="text-xs font-medium text-ink">Connected Workflow</div>
                  {["Subject: Data Structures", "Topic: Linked Lists", "Task → Start Focus Studio", "Notes → Generate Flashcards"].map((row) => (
                    <div key={row} className="flex items-center gap-2 text-xs text-muted">
                      <CheckCircle2 className="w-3.5 h-3.5 text-growth shrink-0" />
                      <span>{row}</span>
                    </div>
                  ))}
                </div>
                <div className="bg-bg border border-border rounded-lg p-3.5 space-y-2">
                  <div className="text-xs font-medium text-ink">Optional Growth AI</div>
                  <p className="text-xs text-muted leading-relaxed">
                    Summarize notes, explain tricky concepts simply, generate quizzes and flashcards,
                    or draft a study roadmap — always reviewable before saving.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="max-w-6xl mx-auto px-5 py-14">
        <div className="mb-8">
          <h2 className="text-2xl font-semibold text-ink tracking-tight">Everything students need, connected.</h2>
          <p className="text-sm text-muted mt-1">Six focused modules designed around one clean learning architecture.</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.title} className="go-card p-5 space-y-2.5 hover:border-muted/50 transition-colors">
                <div className="w-9 h-9 rounded-lg bg-elevated border border-border flex items-center justify-center text-accent">
                  <Icon className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-semibold text-ink">{f.title}</h3>
                <p className="text-xs text-muted leading-relaxed">{f.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="max-w-6xl mx-auto px-5 py-14">
        <div className="mb-8">
          <h2 className="text-2xl font-semibold text-ink tracking-tight">How GrowthOS works</h2>
          <p className="text-sm text-muted mt-1">A calm loop from planning to genuine mastery.</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {WORKFLOW.map((w) => (
            <div key={w.step} className="go-card p-5 space-y-2">
              <div className="text-xs font-mono text-growth font-semibold">{w.step}</div>
              <h3 className="text-sm font-semibold text-ink">{w.title}</h3>
              <p className="text-xs text-muted leading-relaxed">{w.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section className="max-w-3xl mx-auto px-5 py-14">
        <h2 className="text-2xl font-semibold text-ink tracking-tight mb-6 text-center">Frequently asked questions</h2>
        <div className="space-y-2.5">
          {FAQS.map((faq, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={faq.q} className="go-card overflow-hidden">
                <button
                  onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                  className="w-full px-5 py-3.5 flex items-center justify-between gap-4 text-left text-sm font-medium text-ink"
                >
                  <span>{faq.q}</span>
                  <ChevronDown className={`w-4 h-4 text-muted shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                </button>
                {isOpen && <div className="px-5 pb-4 text-xs text-muted leading-relaxed border-t border-border/60 pt-3">{faq.a}</div>}
              </div>
            );
          })}
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="max-w-4xl mx-auto px-5 pt-6">
        <div className="go-card p-8 md:p-10 text-center space-y-4">
          <h2 className="text-2xl font-semibold text-ink">Build a calmer, sharper study habit.</h2>
          <p className="text-sm text-muted max-w-md mx-auto">
            Create your free GrowthOS workspace and organize your subjects, tasks, notes, and exams in minutes.
          </p>
          <div className="pt-1">
            <Link to="/register" className="go-btn-growth !px-5 !py-2.5">
              Create your account <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
