import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { Bell, CheckCheck, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import AppShell from "../components/AppShell";
import { Button, Card, EmptyState } from "../components/ui";
import api, { getApiError } from "../lib/api";

export default function NotificationsPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get("/notifications");
      setItems(data?.data?.items || []);
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const markRead = async (id) => {
    await api.post(`/notifications/${id}/read`);
    load();
  };

  const markAllRead = async () => {
    await api.post("/notifications/read-all");
    toast.success("All notifications marked read.");
    load();
  };

  return (
    <AppShell
      title="Notifications"
      subtitle="Study reminders, upcoming exams, and due revisions."
      actions={items.some((n) => !n.isRead) && (
        <Button size="sm" variant="secondary" onClick={markAllRead}>
          <CheckCheck className="w-3.5 h-3.5" /> Mark all read
        </Button>
      )}
    >
      {loading ? (
        <Card className="p-6 text-xs text-muted">Loading...</Card>
      ) : items.length === 0 ? (
        <EmptyState icon={Bell} title="No notifications" description="You're all caught up. Revision, exam, and goal reminders will appear here." />
      ) : (
        <Card className="divide-y divide-border">
          {items.map((n) => (
            <div key={n._id} className={`p-4 flex items-start justify-between gap-3 ${n.isRead ? "opacity-70" : "bg-accent/5"}`}>
              <div className="space-y-0.5 min-w-0">
                <div className="text-sm font-medium text-ink">{n.title}</div>
                {n.body && <p className="text-xs text-muted">{n.body}</p>}
                {n.link && (
                  <Link to={n.link} onClick={() => markRead(n._id)} className="inline-flex items-center gap-1 text-xs text-accent hover:underline mt-1">
                    Open <ArrowRight className="w-3 h-3" />
                  </Link>
                )}
              </div>
              {!n.isRead && (
                <Button size="sm" variant="ghost" onClick={() => markRead(n._id)}>Mark read</Button>
              )}
            </div>
          ))}
        </Card>
      )}
    </AppShell>
  );
}
