export function BloompathMark({ size = 36, className = "" }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect width="64" height="64" rx="16" className="fill-forest dark:fill-[#1B4236]" />
      <path d="M32 50V26" stroke="#BFEA9B" strokeWidth="3.4" strokeLinecap="round" />
      <path d="M32 39C25 39 20 34.5 20 27.5C27 27.5 32 32 32 39Z" fill="#52966B" />
      <path d="M32 32C39 32 45 27.5 45 20C38 20 32 25 32 32Z" fill="#BFEA9B" />
      <path d="M32 26C32 19 27.5 14 21 14C21 20.5 25.5 26 32 26Z" fill="#E8C77A" />
      <circle cx="32" cy="14" r="2.6" fill="#F6F5ED" />
      <path d="M22 50H42" stroke="#52966B" strokeWidth="2.8" strokeLinecap="round" />
    </svg>
  );
}

export function BloompathLogo({ variant = "wordmark", size = 34, showTagline = false, inverted = false }) {
  if (variant === "icon") return <BloompathMark size={size} />;

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <BloompathMark size={size} />
      <div className="flex flex-col leading-none">
        <span
          className={`font-display font-bold tracking-tight ${
            inverted ? "text-ivory" : "text-ink"
          }`}
          style={{ fontSize: Math.round(size * 0.56) }}
        >
          Bloompath
        </span>
        {showTagline && (
          <span className={`text-[10px] font-medium tracking-[0.14em] uppercase mt-1 ${inverted ? "text-leaf" : "text-growth"}`}>
            Learn · Focus · Grow
          </span>
        )}
      </div>
    </div>
  );
}

export default BloompathLogo;
