import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight, Sprout, Compass, BookOpen, Timer, BarChart3, CalendarDays,
  CheckCircle2, ChevronDown, Sparkles, RefreshCw, Brain,
} from "lucide-react";
import PublicLayout from "../../components/PublicLayout";
import BotanicalGardenSVG from "../../components/BotanicalGardenSVG";

const PREVIEW_GARDEN = [
  { id: "p1", species: "pathway", label: "Entry Stones", x: 600, y: 540, growthStage: 1, scale: 1 },
  { id: "p2", species: "oak", label: "JavaScript Core", x: 430, y: 310, growthStage: 4, scale: 1.05 },
  { id: "p3", species: "sakura", label: "React Mastery", x: 760, y: 295, growthStage: 4, scale: 1 },
  { id: "p4", species: "lavender", label: "Active Recall", x: 520, y: 425, growthStage: 3, scale: 1 },
  { id: "p5", species: "sunburst", label: "Focus Rhythm", x: 700, y: 420, growthStage: 3, scale: 1 },
  { id: "p6", species: "lantern", label: "Evening Calm", x: 650, y: 500, growthStage: 1, scale: 0.95 },
  { id: "p7", species: "fern", label: "System Design", x: 350, y: 435, growthStage: 2, scale: 1 },
  { id: "p8", species: "pond", label: "Mirror Pond", x: 860, y: 465, growthStage: 1, scale: 0.9 },
];

const FAQS = [
  {
    q: "How is Bloompath different from a normal to-do list?",
    a: "Tasks in Bloompath are connected directly to your learning roadmap, skills, notes, spaced repetition flashcards, focus sessions, and growth garden. Completing a quiz updates your skill mastery estimate and tomorrow's adaptive plan automatically.",
  },
  {
    q: "Do I need an AI API key or paid subscription to use core features?",
    a: "No. Task planning, manual roadmaps, skill trees, flashcards, FSRS revision scheduling, focus timers, live focus rooms, analytics, and your garden work deterministically even if the AI provider is unavailable.",
  },
  {
    q: "Will my garden plants die if I miss a few days?",
    a: "Never. When you return after time away, Bloompath activates Comeback Mode — keeping your garden intact and offering a calm, manageable recovery plan instead of overwhelming overdue lists.",
  },
  {
    q: "Does XP equal skill mastery?",
    a: "No. Bloompath intentionally separates effort rewards (XP, focus blocks, task completion) from knowledge mastery estimates, which rely on quiz accuracy, recall performance, difficulty, and completed milestones.",
  },
  {
    q: "Can I keep my progress completely private?",
    a: "Yes. Your workspace and growth portfolio are private by default. You only share selected highlights if you choose to publish a public portfolio link.",
  },
];

export default function Home() {
  const [previewTab, setPreviewTab] = useState("garden");
  const [selectedPlant, setSelectedPlant] = useState(PREVIEW_GARDEN[1]);
  const [openFaq, setOpenFaq] = useState(0);

  return (
    <PublicLayout>
      {/* Hero */}
      <section className="max-w-6xl mx-auto px-5 pt-16 pb-14 lg:pt-24">
        <div className="max-w-3xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-surface border border-border text-xs font-medium text-growth mb-6">
            <Sprout className="w-3.5 h-3.5" />
            <span>Adaptive Learning &amp; Personal Growth Workspace</span>
          </div>
          <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold text-ink leading-[1.08] tracking-tight">
            Turn everyday effort into extraordinary growth.
          </h1>
          <p className="mt-5 text-base sm:text-lg text-ink-muted max-w-2xl mx-auto leading-relaxed">
            Plan your learning, master new skills, stay focused, and watch your personal growth come to life.
          </p>
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link to="/register" className="bp-btn-primary px-6 py-3 text-sm w-full sm:w-auto">
              Start Growing <ArrowRight className="w-4 h-4" />
            </Link>
            <Link to="/demo" className="bp-btn-secondary px-6 py-3 text-sm w-full sm:w-auto">
              Explore Interactive Demo
            </Link>
          </div>
        </div>

        {/* Interactive Product Preview */}
        <div className="mt-14 bp-card p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-3 border-b border-border">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-growth" />
              <span className="text-xs font-semibold text-ink">Bloompath Live Preview</span>
            </div>
            <div className="flex items-center gap-1 bg-surface-alt p-1 rounded-xl border border-border">
              {[
                { id: "garden", label: "Growth Garden" },
                { id: "tree", label: "Skill Tree" },
                { id: "today", label: "Adaptive Today" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setPreviewTab(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    previewTab === tab.id ? "bg-forest text-leaf dark:bg-leaf dark:text-forest" : "text-ink-muted hover:text-ink"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {previewTab === "garden" && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-center">
              <div className="lg:col-span-2">
                <BotanicalGardenSVG
                  items={PREVIEW_GARDEN}
                  theme="spring"
                  unlockedAreas={2}
                  selectedId={selectedPlant?.id}
                  onSelectItem={setSelectedPlant}
                  compact={false}
                />
              </div>
              <div className="space-y-4 p-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-growth">Interactive Preview</div>
                <h3 className="font-display text-xl font-bold text-ink">{selectedPlant?.label}</h3>
                <p className="text-sm text-ink-muted">
                  Click any tree, flower, or decoration in the garden. Skill-linked plants grow from assessment evidence and spaced revision — never arbitrary streaks.
                </p>
                <div className="bg-surface-alt border border-border rounded-xl p-3.5 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-ink-muted">Species</span>
                    <span className="font-semibold text-ink capitalize">{selectedPlant?.species}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-ink-muted">Growth Stage</span>
                    <span className="font-semibold text-growth">Stage {selectedPlant?.growthStage} / 5</span>
                  </div>
                </div>
                <Link to="/demo" className="bp-btn-secondary w-full text-xs">
                  Try Full Interactive Demo <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          )}

          {previewTab === "tree" && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 py-6 px-2">
              {[
                { stage: "Foundations", title: "HTML, CSS & Responsive UI", state: "Proficient", pct: 82, tone: "bg-growth/15 text-growth" },
                { stage: "Core", title: "Modern JavaScript (ES6+)", state: "In Progress", pct: 64, tone: "bg-gold/25 text-ink" },
                { stage: "Frontend", title: "React & State Architecture", state: "Needs Revision", pct: 48, tone: "bg-lavender/25 text-ink" },
              ].map((node) => (
                <div key={node.title} className="rounded-xl border border-border bg-surface-alt p-5 space-y-3">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">{node.stage}</span>
                  <h3 className="font-display text-base font-bold text-ink">{node.title}</h3>
                  <span className={`bp-badge ${node.tone}`}>{node.state}</span>
                  <div className="w-full h-2 rounded-full bg-border overflow-hidden">
                    <div className="h-full bg-growth rounded-full" style={{ width: `${node.pct}%` }} />
                  </div>
                  <p className="text-xs text-ink-muted">Estimated mastery: {node.pct}% (evidence-based)</p>
                </div>
              ))}
            </div>
          )}

          {previewTab === "today" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 py-4 px-2">
              <div className="space-y-2.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-growth">Sample Daily Capacity: 75 min</p>
                {[
                  { title: "Review 6 due spaced-repetition cards", meta: "12 min · FSRS Recall", done: true },
                  { title: "Complete Async/Await practice task", meta: "35 min · Linked to JavaScript", done: false },
                  { title: "Quick checkpoint quiz: Closures", meta: "15 min · Refreshes mastery", done: false },
                ].map((item) => (
                  <div key={item.title} className="flex items-center gap-3 p-3.5 rounded-xl bg-surface-alt border border-border">
                    <CheckCircle2 className={`w-4 h-4 shrink-0 ${item.done ? "text-growth" : "text-ink-muted"}`} />
                    <div className="min-w-0">
                      <p className={`text-sm font-medium ${item.done ? "line-through text-ink-muted" : "text-ink"}`}>{item.title}</p>
                      <p className="text-xs text-ink-muted">{item.meta}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="rounded-xl bg-forest text-ivory p-5 flex flex-col justify-between">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-leaf mb-2">
                    <Sparkles className="w-3.5 h-3.5" /> Adaptive Feedback Loop
                  </span>
                  <h3 className="font-display text-lg font-bold">Calm, realistic plans that match your energy.</h3>
                  <p className="text-sm text-ivory/75 mt-2 leading-relaxed">
                    Every session, flashcard rating, and quiz result feeds tomorrow’s plan — without burying you when life gets busy.
                  </p>
                </div>
                <div className="mt-5 pt-3 border-t border-ivory/15 text-xs text-leaf">
                  Zero fake metrics · 100% grounded in your activity
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* How the Feedback Loop Works */}
      <section className="max-w-6xl mx-auto px-5 py-16">
        <div className="max-w-2xl mb-10">
          <p className="text-xs font-semibold uppercase tracking-wider text-growth mb-2">One Connected System</p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-ink">
            Planning, learning, revision, and growth in one continuous loop.
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            { icon: Compass, step: "01", title: "Map your journey", desc: "Turn a goal into an editable roadmap and interactive skill tree with clear prerequisites." },
            { icon: CalendarDays, step: "02", title: "Plan realistically", desc: "Adaptive daily plans weigh available minutes, energy level, deadlines, and due revisions." },
            { icon: Brain, step: "03", title: "Learn & retain", desc: "Capture rich notes, generate flashcards & quizzes, and revise using FSRS spaced repetition." },
            { icon: RefreshCw, step: "04", title: "Adapt & bloom", desc: "Assessment evidence updates mastery estimates, grows your garden, and sharpens tomorrow's plan." },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.step} className="bp-card p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-xl bg-surface-alt flex items-center justify-center text-growth">
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-mono text-ink-muted">{item.step}</span>
                </div>
                <h3 className="font-display text-lg font-bold text-ink">{item.title}</h3>
                <p className="text-sm text-ink-muted leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Seven Core Modules */}
      <section className="max-w-6xl mx-auto px-5 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[
            { icon: CalendarDays, title: "Today Dashboard", desc: "Daily energy check-in, adaptive top 3 priorities, deadlines, due revisions, reflection, and gentle Comeback Mode." },
            { icon: Compass, title: "My Journey & Skill Tree", desc: "Multiple goals, structured roadmaps, cycle-safe dependency graphs, and evidence-based mastery estimates." },
            { icon: BookOpen, title: "Learning Studio", desc: "Rich text + code notes, folders, TXT import, AI summaries, flashcards, FSRS scheduling, and adaptive quizzes." },
            { icon: Timer, title: "Focus Space & Live Rooms", desc: "Persistent timestamp Pomodoro/Stopwatch, ambient soundscapes, and real-time private collaborative focus rooms." },
            { icon: Sprout, title: "Interactive Growth Garden", desc: "Botanical sanctuary with skill-linked plants, growth stages, unlockable trees, decorations, seasons, and snapshots." },
            { icon: BarChart3, title: "Growth Insights & Coach", desc: "Timezone-aware heatmap, Reality Check (planned vs actual), Productivity Profile, and actionable coach suggestions." },
          ].map((m) => {
            const Icon = m.icon;
            return (
              <div key={m.title} className="rounded-2xl border border-border bg-surface/70 p-6 space-y-2.5">
                <Icon className="w-5 h-5 text-growth" />
                <h3 className="font-display text-base font-bold text-ink">{m.title}</h3>
                <p className="text-sm text-ink-muted leading-relaxed">{m.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* FAQ */}
      <section className="max-w-3xl mx-auto px-5 py-16">
        <h2 className="font-display text-3xl font-bold text-ink text-center mb-8">Frequently asked questions</h2>
        <div className="space-y-3">
          {FAQS.map((faq, idx) => {
            const open = openFaq === idx;
            return (
              <div key={faq.q} className="bp-card overflow-hidden">
                <button
                  onClick={() => setOpenFaq(open ? -1 : idx)}
                  className="w-full px-5 py-4 flex items-center justify-between text-left gap-4"
                >
                  <span className="font-semibold text-sm text-ink">{faq.q}</span>
                  <ChevronDown className={`w-4 h-4 text-ink-muted transition-transform shrink-0 ${open ? "rotate-180" : ""}`} />
                </button>
                {open && (
                  <div className="px-5 pb-4 text-sm text-ink-muted leading-relaxed border-t border-border/60 pt-3">
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Final CTA */}
      <section className="max-w-5xl mx-auto px-5 pt-4 pb-8">
        <div className="rounded-3xl bg-forest text-ivory p-10 sm:p-14 text-center">
          <h2 className="font-display text-3xl sm:text-4xl font-bold">Ready to grow with intention?</h2>
          <p className="text-sm sm:text-base text-ivory/75 max-w-xl mx-auto mt-3">
            Build your personalized roadmap, focus without noise, and watch real learning take root day by day.
          </p>
          <div className="mt-7 flex flex-col sm:flex-row justify-center gap-3">
            <Link to="/register" className="inline-flex items-center justify-center gap-2 rounded-xl bg-leaf text-forest px-6 py-3 text-sm font-semibold hover:opacity-95 transition">
              Start Growing Free <ArrowRight className="w-4 h-4" />
            </Link>
            <Link to="/demo" className="inline-flex items-center justify-center gap-2 rounded-xl border border-ivory/25 text-ivory px-6 py-3 text-sm font-medium hover:bg-ivory/10 transition">
              Try Interactive Demo
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
