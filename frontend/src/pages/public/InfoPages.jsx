import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Send, ArrowRight } from "lucide-react";
import PublicLayout from "../../components/PublicLayout";
import api, { getApiError } from "../../lib/api";

export default function InfoPage({ type = "features" }) {
  const [contact, setContact] = useState({ email: "", subject: "", message: "" });
  const [sending, setSending] = useState(false);

  const handleContact = async (e) => {
    e.preventDefault();
    setSending(true);
    try {
      await api.post("/feedback", { ...contact, category: "contact" });
      toast.success("Message received. We will review it privately.");
      setContact({ email: "", subject: "", message: "" });
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSending(false);
    }
  };

  if (type === "contact") {
    return (
      <PublicLayout>
        <div className="max-w-xl mx-auto px-5 py-16 space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-ink">Contact GrowthOS</h1>
            <p className="text-sm text-muted mt-1">Share feedback, questions, or bug reports privately.</p>
          </div>
          <form onSubmit={handleContact} className="go-card p-6 space-y-4">
            <div>
              <label className="go-label">Email address</label>
              <input className="go-input" type="email" required value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} placeholder="you@example.com" />
            </div>
            <div>
              <label className="go-label">Subject</label>
              <input className="go-input" value={contact.subject} onChange={(e) => setContact({ ...contact, subject: e.target.value })} placeholder="Feature question or feedback" />
            </div>
            <div>
              <label className="go-label">Message</label>
              <textarea className="go-input min-h-[120px]" required value={contact.message} onChange={(e) => setContact({ ...contact, message: e.target.value })} placeholder="How can we help?" />
            </div>
            <button type="submit" disabled={sending} className="go-btn-primary w-full">
              <Send className="w-4 h-4" /> {sending ? "Sending..." : "Send Message"}
            </button>
          </form>
        </div>
      </PublicLayout>
    );
  }

  const content = {
    features: {
      title: "Features",
      body: [
        "Study Planner with Kanban, Calendar, and List views, subtasks, recurring schedules, and Focus Studio integration.",
        "Focus Studio featuring timestamp-reliable Pomodoro and stopwatch timers, optional ambient soundscapes, and offline activity logging.",
        "Knowledge Garden structured around Subjects → Chapters/Topics → Notes, Resources, and Learning Journey goals.",
        "Rich Text Notes editor with formatting, checklists, tables, syntax-highlighted code blocks, KaTeX math support, autosave, and PDF/Markdown export.",
        "Revision Hub with spaced-repetition (FSRS) flashcards, review history, and topic-based quizzes.",
        "Exam Center with syllabus tracking, countdowns, and a rule-based Smart Study Plan generator.",
      ],
    },
    how: {
      title: "How It Works",
      body: [
        "1. Create your Subjects and Topics inside Knowledge Garden.",
        "2. Schedule tasks in Study Planner or generate a plan from Exam Center.",
        "3. Launch Focus Studio directly from any task so actual study time is accurately tracked.",
        "4. Write notes, attach resources, and optionally run Growth AI to summarize, explain, or build flashcards.",
        "5. Review due flashcards in Revision Hub to strengthen recall over time.",
        "6. Inspect real study patterns inside Dashboard and Analytics.",
      ],
    },
    privacy: {
      title: "Privacy Policy",
      body: [
        "GrowthOS stores only the account and study information you explicitly create (profile, subjects, topics, notes, tasks, focus sessions, flashcards, quizzes, exams, and feedback).",
        "Every record is scoped strictly to your authenticated user ID. Other users cannot read or modify your private workspace.",
        "Optional Growth AI processing: Only when you explicitly trigger a Growth AI action (summarize, explain, improve, extract concepts, generate flashcards/quiz, or suggest roadmap) is the relevant text sent to the configured AI provider (such as Google Gemini). Core features work without sending note content externally.",
        "You may export a full JSON copy of your data or permanently delete your account and all associated records at any time from Settings.",
      ],
    },
    terms: {
      title: "Terms of Service",
      body: [
        "GrowthOS is provided as a personal learning and productivity tool. You retain full ownership of all notes, tasks, flashcards, and study content you create.",
        "AI-generated summaries, explanations, quizzes, flashcards, and roadmap suggestions may contain inaccuracies and should be reviewed by you before relying on them for exams.",
        "Do not upload unlawful content or attempt to access other users' data. We reserve the right to update these terms as GrowthOS evolves.",
      ],
    },
  }[type] || { title: "GrowthOS", body: [] };

  return (
    <PublicLayout>
      <div className="max-w-3xl mx-auto px-5 py-16 space-y-6">
        <h1 className="text-3xl font-bold text-ink tracking-tight">{content.title}</h1>
        <div className="go-card p-6 md:p-8 space-y-4">
          {content.body.map((p) => (
            <p key={p} className="text-sm text-muted leading-relaxed">{p}</p>
          ))}
        </div>
        <Link to="/register" className="go-btn-primary">
          Get Started <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </PublicLayout>
  );
}
