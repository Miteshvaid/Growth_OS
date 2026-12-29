import { useState, useEffect, useCallback } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, ListTodo, Timer, Sprout, Layers, GraduationCap, BarChart3,
  Settings, MessageSquare, Sun, Moon, Search, Bell, Plus, LogOut, Menu, X,
  PanelLeftClose, PanelLeft, ChevronRight, FileText, BookOpen, Calendar, User, CheckSquare,
} from "lucide-react";
import GrowthOSLogo, { GrowthOSMark } from "./GrowthOSLogo";
import { useTheme } from "../context/ThemeContext";
import { useAuthStore } from "../lib/authStore";
import api from "../lib/api";

const WORKSPACE_NAV = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/planner", label: "Study Planner", icon: ListTodo },
  { to: "/focus", label: "Focus Studio", icon: Timer },
  { to: "/garden", label: "Knowledge Garden", icon: Sprout },
  { to: "/revision", label: "Revision Hub", icon: Layers },
  { to: "/exams", label: "Exam Center", icon: GraduationCap },
  { to: "/analytics", label: "Analytics", icon: BarChart3 },
];

const PREFERENCES_NAV = [
  { to: "/settings", label: "Settings", icon: Settings },
  { to: "/feedback", label: "Feedback", icon: MessageSquare },
];

const ROUTE_LABELS = {
  "/dashboard": "Dashboard",
  "/planner": "Study Planner",
  "/focus": "Focus Studio",
  "/garden": "Knowledge Garden",
  "/revision": "Revision Hub",
  "/exams": "Exam Center",
  "/analytics": "Analytics",
  "/settings": "Settings",
  "/feedback": "Feedback",
  "/profile": "Profile",
  "/notifications": "Notifications",
};

export default function AppShell({ title, subtitle, actions, children }) {
  const { theme, toggleTheme } = useTheme();
  const { user, logout } = useAuthStore();
  const location = useLocation();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(() => localStorage.getItem("growthos_sidebar") === "true");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState("");
  const [searchResults, setSearchResults] = useState({ subjects: [], topics: [], notes: [], tasks: [], exams: [], flashcards: [] });
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      localStorage.setItem("growthos_sidebar", String(!prev));
      return !prev;
    });
  };

  useEffect(() => {
    api.get("/notifications")
      .then((res) => setUnreadCount(res.data?.data?.unreadCount || 0))
      .catch(() => {});
  }, [location.pathname]);

  // Ctrl+K / Cmd+K Command Palette
  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((o) => !o);
      } else if (e.key === "Escape") {
        setCmdOpen(false);
        setQuickAddOpen(false);
        setAccountMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const runSearch = useCallback(async (q) => {
    if (!q.trim()) {
      setSearchResults({ subjects: [], topics: [], notes: [], tasks: [], exams: [], flashcards: [] });
      return;
    }
    try {
      const { data } = await api.get("/search", { params: { q } });
      setSearchResults(data?.data || {});
    } catch {
      // ignore transient errors
    }
  }, []);

  useEffect(() => {
    if (!cmdOpen) return;
    const t = setTimeout(() => runSearch(cmdQuery), 180);
    return () => clearTimeout(t);
  }, [cmdQuery, cmdOpen, runSearch]);

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  const breadcrumb = ROUTE_LABELS[location.pathname] || title || "Workspace";

  const renderNavLink = (item, isCollapsed) => {
    const Icon = item.icon;
    const active = location.pathname === item.to || location.pathname.startsWith(`${item.to}/`);
    return (
      <Link
        key={item.to}
        to={item.to}
        onClick={() => setMobileOpen(false)}
        title={isCollapsed ? item.label : undefined}
        className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-medium transition-colors ${
          active
            ? "bg-elevated text-ink border border-border"
            : "text-muted hover:text-ink hover:bg-elevated/60 border border-transparent"
        } ${isCollapsed ? "justify-center" : ""}`}
      >
        <Icon className={`w-4 h-4 shrink-0 ${active ? "text-accent" : ""}`} />
        {!isCollapsed && <span className="truncate">{item.label}</span>}
      </Link>
    );
  };

  const quickActions = [
    { label: "New Task", icon: CheckSquare, action: () => navigate("/planner?new=task") },
    { label: "New Note", icon: FileText, action: () => navigate("/garden?tab=notes&new=1") },
    { label: "New Subject", icon: BookOpen, action: () => navigate("/garden?new=subject") },
    { label: "Start Focus Session", icon: Timer, action: () => navigate("/focus") },
    { label: "Log Manual Study", icon: Calendar, action: () => navigate("/focus?mode=manual") },
    { label: "Add Exam", icon: GraduationCap, action: () => navigate("/exams?new=1") },
    { label: "Add Flashcard", icon: Layers, action: () => navigate("/revision?new=card") },
  ];

  const initials = (user?.name || "S")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen bg-bg text-ink flex">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden md:flex flex-col border-r border-border bg-surface sticky top-0 h-screen shrink-0 transition-all duration-200 ${
          collapsed ? "w-16" : "w-60"
        }`}
      >
        <div className={`h-14 px-3.5 border-b border-border flex items-center ${collapsed ? "justify-center" : "justify-between"}`}>
          <Link to="/dashboard" aria-label="GrowthOS Dashboard">
            {collapsed ? <GrowthOSMark size={26} /> : <GrowthOSLogo size={26} />}
          </Link>
          {!collapsed && (
            <button
              onClick={toggleCollapsed}
              aria-label="Collapse sidebar"
              className="p-1.5 rounded-md text-muted hover:text-ink hover:bg-elevated"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-5" aria-label="Main navigation">
          <div className="space-y-1">
            {!collapsed && <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted/80">Workspace</div>}
            {WORKSPACE_NAV.map((item) => renderNavLink(item, collapsed))}
          </div>
          <div className="space-y-1">
            {!collapsed && <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted/80">Preferences</div>}
            {PREFERENCES_NAV.map((item) => renderNavLink(item, collapsed))}
          </div>
        </nav>

        <div className="p-2.5 border-t border-border relative">
          {collapsed && (
            <button
              onClick={toggleCollapsed}
              aria-label="Expand sidebar"
              className="w-full flex justify-center p-2 mb-1 rounded-md text-muted hover:text-ink hover:bg-elevated"
            >
              <PanelLeft className="w-4 h-4" />
            </button>
          )}
          <button
            onClick={() => setAccountMenuOpen((o) => !o)}
            className={`w-full flex items-center gap-2.5 p-2 rounded-lg hover:bg-elevated transition-colors text-left ${collapsed ? "justify-center" : ""}`}
          >
            {user?.profileImage ? (
              <img src={user.profileImage} alt="" className="w-7 h-7 rounded-full object-cover border border-border shrink-0" />
            ) : (
              <div className="w-7 h-7 rounded-full bg-accent/15 text-accent border border-accent/25 flex items-center justify-center text-[11px] font-semibold shrink-0">
                {initials}
              </div>
            )}
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <div className="text-xs font-medium text-ink truncate">{user?.name || "Student"}</div>
                <div className="text-[11px] text-muted truncate">{user?.email || ""}</div>
              </div>
            )}
          </button>

          {accountMenuOpen && (
            <div className="absolute bottom-16 left-2.5 right-2.5 min-w-[180px] go-card p-1.5 shadow-xl z-40">
              <Link
                to="/settings"
                onClick={() => setAccountMenuOpen(false)}
                className="flex items-center gap-2 px-2.5 py-2 rounded-md text-xs text-ink hover:bg-elevated"
              >
                <User className="w-3.5 h-3.5 text-muted" /> Profile & Settings
              </Link>
              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-md text-xs text-danger hover:bg-danger/10"
              >
                <LogOut className="w-3.5 h-3.5" /> Logout
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div className="fixed inset-0 bg-black/60" onClick={() => setMobileOpen(false)} />
          <div className="relative w-64 max-w-[82vw] bg-surface border-r border-border flex flex-col h-full z-10">
            <div className="h-14 px-4 border-b border-border flex items-center justify-between">
              <GrowthOSLogo size={26} />
              <button onClick={() => setMobileOpen(false)} aria-label="Close menu" className="p-1.5 text-muted hover:text-ink">
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-5">
              <div className="space-y-1">
                <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted">Workspace</div>
                {WORKSPACE_NAV.map((item) => renderNavLink(item, false))}
              </div>
              <div className="space-y-1">
                <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted">Preferences</div>
                {PREFERENCES_NAV.map((item) => renderNavLink(item, false))}
              </div>
            </nav>
            <div className="p-3 border-t border-border">
              <button onClick={handleLogout} className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-danger hover:bg-danger/10">
                <LogOut className="w-4 h-4" /> Logout
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col pb-16 md:pb-0">
        {/* Top Header */}
        <header className="sticky top-0 z-30 h-14 px-4 md:px-6 border-b border-border bg-bg/90 backdrop-blur-md flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              className="md:hidden p-1.5 rounded-lg border border-border text-muted hover:text-ink"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-1.5 text-xs text-muted min-w-0">
              <span className="hidden sm:inline">GrowthOS</span>
              <ChevronRight className="w-3.5 h-3.5 hidden sm:inline opacity-60" />
              <span className="text-ink font-medium truncate">{breadcrumb}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Global Search Trigger */}
            <button
              onClick={() => setCmdOpen(true)}
              className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-border bg-surface text-xs text-muted hover:text-ink hover:border-muted/50 transition-colors"
              aria-label="Global search"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">Search workspace...</span>
              <kbd className="hidden lg:inline px-1.5 py-0.5 rounded bg-elevated text-[10px] font-mono border border-border">Ctrl K</kbd>
            </button>

            {/* Quick Add */}
            <div className="relative">
              <button
                onClick={() => setQuickAddOpen((o) => !o)}
                aria-label="Quick add"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-accent text-white dark:text-[#0D1117] text-xs font-medium hover:opacity-90 transition-opacity"
              >
                <Plus className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Quick Add</span>
              </button>
              {quickAddOpen && (
                <div className="absolute right-0 mt-2 w-52 go-card p-1.5 shadow-xl z-40">
                  {quickActions.map((qa) => {
                    const Icon = qa.icon;
                    return (
                      <button
                        key={qa.label}
                        onClick={() => { setQuickAddOpen(false); qa.action(); }}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-xs text-ink hover:bg-elevated text-left"
                      >
                        <Icon className="w-3.5 h-3.5 text-muted" />
                        {qa.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Notifications */}
            <Link
              to="/notifications"
              aria-label="Notifications"
              className="relative p-2 rounded-lg border border-border bg-surface text-muted hover:text-ink transition-colors"
            >
              <Bell className="w-3.5 h-3.5" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-danger text-white text-[10px] font-semibold flex items-center justify-center">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </Link>

            {/* Theme Switcher */}
            <button
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="p-2 rounded-lg border border-border bg-surface text-muted hover:text-ink transition-colors"
            >
              {theme === "dark" ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>
          </div>
        </header>

        {/* Page Header + Content */}
        <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 md:px-6 py-5 md:py-6 space-y-5">
          {(title || actions) && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                {title && <h1 className="text-xl font-semibold tracking-tight text-ink">{title}</h1>}
                {subtitle && <p className="text-xs text-muted mt-0.5">{subtitle}</p>}
              </div>
              {actions && <div className="flex items-center gap-2 flex-wrap">{actions}</div>}
            </div>
          )}
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed bottom-0 inset-x-0 z-30 md:hidden border-t border-border bg-surface/95 backdrop-blur-md flex items-center justify-around h-14 px-1" aria-label="Mobile quick navigation">
        {[
          { to: "/dashboard", label: "Home", icon: LayoutDashboard },
          { to: "/planner", label: "Plan", icon: ListTodo },
          { to: "/focus", label: "Focus", icon: Timer },
          { to: "/garden", label: "Garden", icon: Sprout },
          { to: "/revision", label: "Revise", icon: Layers },
        ].map((item) => {
          const Icon = item.icon;
          const active = location.pathname === item.to;
          return (
            <Link
              key={item.to}
              to={item.to}
              className={`flex flex-col items-center justify-center gap-0.5 px-2 py-1 text-[10px] font-medium ${active ? "text-accent" : "text-muted"}`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Command Palette (Ctrl+K) */}
      {cmdOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-start justify-center pt-[12vh] px-4"
          onClick={(e) => { if (e.target === e.currentTarget) setCmdOpen(false); }}
        >
          <div className="go-card w-full max-w-xl shadow-2xl overflow-hidden">
            <div className="flex items-center gap-2.5 px-4 py-3 border-b border-border">
              <Search className="w-4 h-4 text-muted shrink-0" />
              <input
                autoFocus
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                placeholder="Search subjects, topics, notes, tasks, exams, flashcards..."
                className="flex-1 bg-transparent text-sm text-ink placeholder:text-muted focus:outline-none"
              />
              <button onClick={() => setCmdOpen(false)} className="text-[11px] text-muted px-1.5 py-0.5 rounded border border-border">ESC</button>
            </div>
            <div className="max-h-80 overflow-y-auto p-2 space-y-2">
              {!cmdQuery.trim() ? (
                <div className="space-y-1">
                  <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted">Jump to page</div>
                  {[...WORKSPACE_NAV, ...PREFERENCES_NAV].map((p) => {
                    const Icon = p.icon;
                    return (
                      <button
                        key={p.to}
                        onClick={() => { setCmdOpen(false); navigate(p.to); }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs text-ink hover:bg-elevated text-left"
                      >
                        <Icon className="w-4 h-4 text-muted" />
                        {p.label}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <>
                  {[
                    { key: "subjects", label: "Subjects", path: (x) => `/garden?subject=${x._id}`, text: (x) => x.name },
                    { key: "topics", label: "Topics", path: (x) => `/garden?subject=${x.subjectId?._id || x.subjectId}&topic=${x._id}`, text: (x) => x.title },
                    { key: "notes", label: "Notes", path: (x) => `/garden?tab=notes&note=${x._id}`, text: (x) => x.title },
                    { key: "tasks", label: "Tasks", path: () => `/planner`, text: (x) => x.title },
                    { key: "exams", label: "Exams", path: () => `/exams`, text: (x) => x.name },
                    { key: "flashcards", label: "Flashcards", path: () => `/revision`, text: (x) => x.front },
                  ].map((group) => {
                    const items = searchResults[group.key] || [];
                    if (!items.length) return null;
                    return (
                      <div key={group.key}>
                        <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted">{group.label}</div>
                        {items.map((item) => (
                          <button
                            key={item._id}
                            onClick={() => { setCmdOpen(false); setCmdQuery(""); navigate(group.path(item)); }}
                            className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs text-ink hover:bg-elevated text-left"
                          >
                            <span className="truncate">{group.text(item)}</span>
                            <ChevronRight className="w-3.5 h-3.5 text-muted shrink-0" />
                          </button>
                        ))}
                      </div>
                    );
                  })}
                  {Object.values(searchResults).every((arr) => !arr?.length) && (
                    <div className="p-6 text-center text-xs text-muted">No results matching "{cmdQuery}"</div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
