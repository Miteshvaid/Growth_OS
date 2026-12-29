import { useState } from "react";
import { Send } from "lucide-react";
import { toast } from "sonner";
import AppShell from "../components/AppShell";
import { Button, Card } from "../components/ui";
import api, { getApiError } from "../lib/api";

export default function FeedbackPage() {
  const [form, setForm] = useState({ category: "feedback", subject: "", message: "" });
  const [sending, setSending] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSending(true);
    try {
      await api.post("/feedback", form);
      toast.success("Thank you! Your feedback has been saved privately.");
      setForm({ category: "feedback", subject: "", message: "" });
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <AppShell
      title="Feedback & Bug Reports"
      subtitle="Submissions are private and never displayed publicly."
    >
      <Card className="p-6 max-w-xl">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="go-label">Category</label>
            <select className="go-input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              <option value="feedback">General Feedback</option>
              <option value="bug">Bug Report</option>
              <option value="feature">Feature Suggestion</option>
            </select>
          </div>
          <div>
            <label className="go-label">Subject</label>
            <input className="go-input" required placeholder="Brief summary" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} />
          </div>
          <div>
            <label className="go-label">Details</label>
            <textarea className="go-input min-h-[140px]" required placeholder="Tell us what happened or what would make GrowthOS better..." value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
          </div>
          <Button type="submit" disabled={sending}>
            <Send className="w-3.5 h-3.5" /> {sending ? "Sending..." : "Submit Feedback"}
          </Button>
        </form>
      </Card>
    </AppShell>
  );
}
