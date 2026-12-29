import { X } from "lucide-react";

export function Button({ variant = "primary", size = "md", className = "", children, ...props }) {
  const variants = {
    primary: "go-btn-primary",
    secondary: "go-btn-secondary",
    growth: "go-btn-growth",
    danger: "go-btn-danger",
    ghost: "inline-flex items-center justify-center gap-2 rounded-lg text-muted hover:text-ink hover:bg-elevated px-2.5 py-1.5 text-sm font-medium transition-colors disabled:opacity-50",
  };
  const sizes = {
    sm: "!px-2.5 !py-1.5 !text-xs",
    md: "",
    lg: "!px-5 !py-2.5 !text-sm",
  };
  return (
    <button className={`${variants[variant] || variants.primary} ${sizes[size] || ""} ${className}`} {...props}>
      {children}
    </button>
  );
}

export function Card({ className = "", elevated = false, children, ...props }) {
  return (
    <div className={`${elevated ? "go-card-elevated" : "go-card"} ${className}`} {...props}>
      {children}
    </div>
  );
}

export function Badge({ color = "neutral", className = "", children }) {
  const colors = {
    neutral: "bg-elevated text-muted border-border",
    accent: "bg-accent/10 text-accent border-accent/25",
    growth: "bg-growth/10 text-growth border-growth/25",
    warning: "bg-warning/10 text-warning border-warning/25",
    danger: "bg-danger/10 text-danger border-danger/25",
  };
  return (
    <span className={`go-badge ${colors[color] || colors.neutral} ${className}`}>
      {children}
    </span>
  );
}

export function Skeleton({ className = "h-4 w-full" }) {
  return <div className={`animate-pulse rounded-md bg-elevated ${className}`} />;
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="go-card p-10 text-center flex flex-col items-center justify-center gap-2.5">
      {Icon && (
        <div className="w-10 h-10 rounded-xl bg-elevated border border-border flex items-center justify-center text-muted mb-1">
          <Icon className="w-5 h-5" />
        </div>
      )}
      <h3 className="text-sm font-semibold text-ink">{title}</h3>
      {description && <p className="text-xs text-muted max-w-sm leading-relaxed">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function Modal({ open, onClose, title, subtitle, size = "md", children }) {
  if (!open) return null;
  const sizes = { sm: "max-w-md", md: "max-w-lg", lg: "max-w-2xl", xl: "max-w-4xl" };
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => { if (e.target === e.currentTarget) onClose?.(); }}
    >
      <div className={`go-card w-full ${sizes[size] || sizes.md} max-h-[90vh] flex flex-col shadow-2xl`}>
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-border">
          <div>
            <h2 className="text-base font-semibold text-ink">{title}</h2>
            {subtitle && <p className="text-xs text-muted mt-0.5">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 rounded-lg text-muted hover:text-ink hover:bg-elevated transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function ProgressBar({ value = 0, color = "bg-growth", className = "" }) {
  const pct = Math.max(0, Math.min(100, Number(value) || 0));
  return (
    <div className={`h-1.5 w-full rounded-full bg-elevated overflow-hidden ${className}`}>
      <div className={`h-full rounded-full transition-all duration-300 ${color}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Tabs({ tabs, active, onChange, className = "" }) {
  return (
    <div className={`inline-flex items-center gap-1 p-1 rounded-lg bg-surface border border-border overflow-x-auto max-w-full ${className}`} role="tablist">
      {tabs.map((t) => {
        const Icon = t.icon;
        const isActive = active === t.id;
        return (
          <button
            key={t.id}
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(t.id)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
              isActive
                ? "bg-elevated text-ink shadow-sm border border-border"
                : "text-muted hover:text-ink"
            }`}
          >
            {Icon && <Icon className="w-3.5 h-3.5" />}
            {t.label}
            {typeof t.badge === "number" && t.badge > 0 && (
              <span className="ml-0.5 px-1.5 py-0.2 rounded-full text-[10px] bg-accent/15 text-accent">
                {t.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
