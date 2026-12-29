export function GrowthOSMark({ size = 28, className = "" }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <rect width="64" height="64" rx="16" fill="#DCEEE0" />
      <rect x="1.5" y="1.5" width="61" height="61" rx="14.5" stroke="#B8D8BF" strokeWidth="2" />
      <path
        d="M42.5 22.8A15.2 15.2 0 1 0 46.2 34H32"
        stroke="#183D2B"
        strokeWidth="5.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M35 28.2C35 20.6 41.2 16 49 16C49 23.8 44.4 29 36.8 29H35V28.2Z"
        fill="#267A4C"
      />
    </svg>
  );
}

export default function GrowthOSLogo({ size = 28, showTagline = false, collapsed = false }) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <GrowthOSMark size={size} />
      {!collapsed && (
        <div className="leading-none">
          <div className="font-semibold text-[15px] tracking-tight text-ink">
            Growth<span className="text-accent">OS</span>
          </div>
          {showTagline && (
            <div className="text-[11px] text-muted mt-0.5 tracking-wide">
              Learn. Focus. Grow.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
