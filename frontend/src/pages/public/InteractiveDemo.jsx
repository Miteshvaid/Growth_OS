import { useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Circle, RotateCcw, ArrowRight, Sparkles } from "lucide-react";
import PublicLayout from "../../components/PublicLayout";
import BotanicalGardenSVG from "../../components/BotanicalGardenSVG";

const INITIAL_DEMO_TASKS = [
  { id: "d1", title: "Review JavaScript closures notes", minutes: 15, done: false, xp: 20 },
  { id: "d2", title: "Complete 25-min deep focus block", minutes: 25, done: false, xp: 30 },
  { id: "d3", title: "Finish 4 spaced repetition cards", minutes: 10, done: false, xp: 25 },
  { id: "d4", title: "Pass React Hooks checkpoint quiz", minutes: 15, done: false, xp: 50 },
];

export default function InteractiveDemo() {
  const [tasks, setTasks] = useState(INITIAL_DEMO_TASKS);
  const [flipped, setFlipped] = useState(false);
  const [theme, setTheme] = useState("spring");
  const [timeOfDay, setTimeOfDay] = useState("day");

  const doneCount = tasks.filter((t) => t.done).length;
  const demoXP = tasks.filter((t) => t.done).reduce((s, t) => s + t.xp, 0);
  const stage = Math.min(5, 1 + doneCount);

  const demoGarden = [
    { id: "g1", species: "pathway", label: "Entry Path", x: 600, y: 540, growthStage: 1 },
    { id: "g2", species: doneCount >= 4 ? "oak" : "sprout", label: "Your Learning Path", x: 590, y: 360, growthStage: stage, scale: 1.25 },
    { id: "g3", species: "lavender", label: "Spaced Recall", x: 420, y: 420, growthStage: tasks[2].done ? 4 : 1 },
    { id: "g4", species: "sunburst", label: "Focus Rhythm", x: 760, y: 410, growthStage: tasks[1].done ? 4 : 1 },
    ...(doneCount >= 2 ? [{ id: "g5", species: "lantern", label: "Milestone Light", x: 680, y: 495, growthStage: 1 }] : []),
    ...(doneCount >= 3 ? [{ id: "g6", species: "sakura", label: "Consistency Blossom", x: 460, y: 270, growthStage: 4 }] : []),
  ];

  const toggle = (id) => setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  const reset = () => { setTasks(INITIAL_DEMO_TASKS); setFlipped(false); };

  return (
    <PublicLayout>
      <section className="max-w-6xl mx-auto px-5 py-12 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-growth">
              <Sparkles className="w-3.5 h-3.5" /> Interactive Sandbox (Local Demo Data)
            </span>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-ink mt-1">
              Experience the Bloompath growth loop.
            </h1>
            <p className="text-sm text-ink-muted mt-2 max-w-2xl">
              Check off sample activities below and watch your sandbox garden, XP, and plant growth stage respond immediately. Nothing here touches real user data.
            </p>
          </div>
          <button onClick={reset} className="bp-btn-secondary shrink-0">
            <RotateCcw className="w-4 h-4" /> Reset Demo
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          {/* Left: Tasks + Flashcard */}
          <div className="lg:col-span-2 space-y-5">
            <div className="bp-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold">Sample Daily Plan</h2>
                <span className="bp-badge bg-growth/15 text-growth font-semibold">{demoXP} XP</span>
              </div>
              <div className="space-y-2">
                {tasks.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => toggle(t.id)}
                    className={`w-full flex items-center gap-3 p-3 rounded-xl border text-left transition-all ${
                      t.done ? "bg-growth/10 border-growth/40" : "bg-surface-alt border-border hover:border-growth/40"
                    }`}
                  >
                    {t.done ? <CheckCircle2 className="w-5 h-5 text-growth shrink-0" /> : <Circle className="w-5 h-5 text-ink-muted shrink-0" />}
                    <div className="flex-1 min-w-0">
                      <p className={`text-sm font-medium ${t.done ? "line-through text-ink-muted" : "text-ink"}`}>{t.title}</p>
                      <p className="text-xs text-ink-muted">{t.minutes} min · +{t.xp} XP</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="bp-card p-5 space-y-3">
              <h2 className="font-display text-base font-bold">Sample FSRS Flashcard</h2>
              <button
                onClick={() => setFlipped(!flipped)}
                className="w-full min-h-[120px] rounded-xl bg-surface-alt border border-border p-5 text-left hover:border-growth transition-colors"
              >
                <p className="text-[11px] font-semibold uppercase tracking-wider text-growth mb-2">
                  {flipped ? "Answer (click to flip back)" : "Prompt (click to reveal)"}
                </p>
                <p className="text-sm text-ink leading-relaxed">
                  {flipped
                    ? "A closure lets an inner function retain access to variables from its outer lexical scope even after the outer function finishes executing."
                    : "What is a JavaScript closure, and why is it useful?"}
                </p>
              </button>
            </div>
          </div>

          {/* Right: Live Garden */}
          <div className="lg:col-span-3 bp-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-bold">Sandbox Garden (Stage {stage} / 5)</h2>
                <p className="text-xs text-ink-muted">{doneCount} of {tasks.length} completed · Try seasonal &amp; lighting themes</p>
              </div>
              <div className="flex items-center gap-2">
                <select value={theme} onChange={(e) => setTheme(e.target.value)} className="bp-input py-1.5 px-2.5 text-xs w-auto">
                  <option value="spring">Spring</option>
                  <option value="summer">Summer</option>
                  <option value="autumn">Autumn</option>
                  <option value="winter">Winter</option>
                </select>
                <select value={timeOfDay} onChange={(e) => setTimeOfDay(e.target.value)} className="bp-input py-1.5 px-2.5 text-xs w-auto">
                  <option value="day">Day</option>
                  <option value="night">Night</option>
                </select>
              </div>
            </div>
            <BotanicalGardenSVG items={demoGarden} theme={theme} timeOfDay={timeOfDay} unlockedAreas={Math.min(4, 1 + Math.floor(doneCount / 2))} />
            <div className="flex items-center justify-between pt-2">
              <p className="text-xs text-ink-muted">Ready to persist your own real roadmap and garden?</p>
              <Link to="/register" className="bp-btn-primary text-xs">
                Create Free Account <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
