import { useMemo } from "react";

const THEME_PALETTES = {
  spring: { ground: "#E6EEDB", grass: "#CFE1BA", hill: "#B8D3A1", skyDay: "#EAF4EC", skyNight: "#122B24", path: "#D7D2BE", tree: "#52966B", blossom: "#E8C77A" },
  summer: { ground: "#DFECCE", grass: "#BDD6A3", hill: "#9FC085", skyDay: "#E5F3E8", skyNight: "#0E241E", path: "#DDD4BC", tree: "#3E8156", blossom: "#F0C973" },
  autumn: { ground: "#EDE4D0", grass: "#D9CAA7", hill: "#C7B28A", skyDay: "#F4ECE0", skyNight: "#1B2320", path: "#C9BCA6", tree: "#C68A4A", blossom: "#E8C77A" },
  winter: { ground: "#E8ECE8", grass: "#D2DCD6", hill: "#BCCAC2", skyDay: "#EDF2F0", skyNight: "#112224", path: "#C7CDD0", tree: "#5C7D72", blossom: "#A8A5D6" },
};

function renderBotanicalItem(item, palette, isNight, onSelect, selectedId) {
  const s = (item.scale || 1) * (0.72 + (item.growthStage || 1) * 0.12);
  const selected = selectedId && String(selectedId) === String(item._id || item.id);
  const strokeCol = isNight ? "#BFEA9B" : "#102B23";

  const wrap = (node) => (
    <g
      key={item._id || item.id || `${item.species}-${item.x}-${item.y}`}
      transform={`translate(${item.x}, ${item.y}) scale(${s})`}
      onClick={(e) => { e.stopPropagation(); onSelect?.(item); }}
      style={{ cursor: onSelect ? "pointer" : "default" }}
    >
      {selected && <ellipse cx="0" cy="6" rx="30" ry="12" fill="none" stroke="#E8C77A" strokeWidth="2.5" strokeDasharray="4 3" />}
      <ellipse cx="0" cy="8" rx="18" ry="6" fill={isNight ? "rgba(0,0,0,0.35)" : "rgba(16,43,35,0.12)"} />
      {node}
      {selected && item.label && (
        <g transform="translate(0, -56)">
          <rect x="-56" y="-14" width="112" height="22" rx="11" fill="#102B23" />
          <text textAnchor="middle" y="1" fontSize="10" fill="#F6F5ED" fontWeight="600">
            {item.label.length > 16 ? item.label.slice(0, 15) + "…" : item.label}
          </text>
        </g>
      )}
    </g>
  );

  if (item.species === "pathway") {
    return wrap(
      <g>
        <ellipse cx="-16" cy="2" rx="11" ry="6" fill={palette.path} stroke={strokeCol} strokeOpacity="0.2" />
        <ellipse cx="6" cy="-4" rx="13" ry="7" fill={palette.path} stroke={strokeCol} strokeOpacity="0.2" />
        <ellipse cx="26" cy="4" rx="10" ry="5" fill={palette.path} stroke={strokeCol} strokeOpacity="0.2" />
      </g>
    );
  }

  if (item.species === "lantern") {
    return wrap(
      <g>
        <rect x="-6" y="-2" width="12" height="10" rx="2" fill="#8C9991" />
        <rect x="-3" y="-16" width="6" height="16" fill="#A3B0A8" />
        <rect x="-7" y="-26" width="14" height="10" rx="2" fill={isNight ? "#E8C77A" : "#D6DDD4"} />
        <path d="M-12 -26L0 -34L12 -26Z" fill="#5D6F66" />
        {isNight && <circle cx="0" cy="-21" r="18" fill="#E8C77A" opacity="0.22" />}
      </g>
    );
  }

  if (item.species === "bench") {
    return wrap(
      <g>
        <rect x="-24" y="-8" width="48" height="6" rx="2" fill="#8C6D4F" />
        <rect x="-22" y="-18" width="44" height="5" rx="2" fill="#9E7C5A" />
        <rect x="-18" y="-2" width="4" height="10" fill="#3B4D45" />
        <rect x="14" y="-2" width="4" height="10" fill="#3B4D45" />
      </g>
    );
  }

  if (item.species === "pond") {
    return wrap(
      <g>
        <ellipse cx="0" cy="0" rx="36" ry="18" fill="#7FAEA2" stroke="#5E8B80" strokeWidth="3" />
        <ellipse cx="-8" cy="-4" rx="14" ry="5" fill="#B6DDD4" opacity="0.65" />
        <circle cx="14" cy="4" r="4" fill="#52966B" />
        <circle cx="16" cy="2" r="2" fill="#E8C77A" />
      </g>
    );
  }

  if (item.species === "arch") {
    return wrap(
      <g>
        <path d="M-28 8V-20C-28 -44 28 -44 28 -20V8" fill="none" stroke="#E8C77A" strokeWidth="7" strokeLinecap="round" />
        <path d="M-28 8V-20C-28 -44 28 -44 28 -20V8" fill="none" stroke="#102B23" strokeWidth="1.5" strokeOpacity="0.3" />
        <circle cx="0" cy="-38" r="6" fill="#BFEA9B" />
        <circle cx="-18" cy="-31" r="4" fill="#52966B" />
        <circle cx="18" cy="-31" r="4" fill="#52966B" />
      </g>
    );
  }

  if (item.species === "lavender") {
    return wrap(
      <g>
        <path d="M0 6V-20M-6 6L-10 -14M6 6L10 -14" stroke="#52966B" strokeWidth="2.4" strokeLinecap="round" />
        <ellipse cx="0" cy="-22" rx="4" ry="8" fill="#A8A5D6" />
        <ellipse cx="-10" cy="-16" rx="3.5" ry="7" fill="#A8A5D6" />
        <ellipse cx="10" cy="-16" rx="3.5" ry="7" fill="#B5B2DF" />
      </g>
    );
  }

  if (item.species === "sunburst") {
    return wrap(
      <g>
        <path d="M0 6V-20" stroke="#52966B" strokeWidth="2.6" strokeLinecap="round" />
        <circle cx="0" cy="-22" r="9" fill="#E8C77A" />
        <circle cx="0" cy="-22" r="4.2" fill="#8C6D4F" />
        <path d="M0 -4C-7 -4 -11 -9 -11 -14C-5 -14 0 -10 0 -4Z" fill="#BFEA9B" />
      </g>
    );
  }

  if (item.species === "sakura" || item.species === "oak" || item.species === "bonsai" || item.category === "tree") {
    const canopyColor = item.species === "sakura" ? "#A8A5D6" : item.species === "oak" ? palette.tree : "#3F7A54";
    const highlightColor = item.species === "sakura" ? "#D5D2F0" : "#BFEA9B";
    return wrap(
      <g>
        <path d="M-5 8L-3 -24H3L5 8Z" fill="#6F5642" />
        <circle cx="0" cy="-32" r="20" fill={canopyColor} />
        <circle cx="-13" cy="-24" r="13" fill={canopyColor} />
        <circle cx="13" cy="-24" r="13" fill={canopyColor} />
        <circle cx="-6" cy="-38" r="9" fill={highlightColor} opacity="0.65" />
      </g>
    );
  }

  if (item.species === "fern") {
    return wrap(
      <g>
        <path d="M0 6C-10 -2 -16 -12 -14 -20C-6 -16 0 -8 0 6Z" fill="#52966B" />
        <path d="M0 6C10 -2 16 -12 14 -20C6 -16 0 -8 0 6Z" fill="#3F7A54" />
        <path d="M0 6C-3 -8 -2 -18 0 -24C2 -18 3 -8 0 6Z" fill="#BFEA9B" />
      </g>
    );
  }

  // Default Sprout
  return wrap(
    <g>
      <path d="M0 6V-18" stroke="#52966B" strokeWidth="3" strokeLinecap="round" />
      <path d="M0 -8C-9 -8 -14 -14 -14 -21C-6 -21 0 -15 0 -8Z" fill="#52966B" />
      <path d="M0 -13C9 -13 14 -19 14 -26C6 -26 0 -20 0 -13Z" fill="#BFEA9B" />
      {(item.growthStage || 1) >= 3 && <circle cx="0" cy="-22" r="3.5" fill="#E8C77A" />}
    </g>
  );
}

export default function BotanicalGardenSVG({
  items = [],
  theme = "spring",
  timeOfDay = "auto",
  unlockedAreas = 1,
  zoom = 1,
  selectedId = null,
  onSelectItem = null,
  onCanvasClick = null,
  compact = false,
}) {
  const palette = THEME_PALETTES[theme] || THEME_PALETTES.spring;
  const isNight = useMemo(() => {
    if (timeOfDay === "night") return true;
    if (timeOfDay === "day") return false;
    const h = new Date().getHours();
    return h >= 19 || h < 6;
  }, [timeOfDay]);

  const sortedItems = useMemo(() => [...items].sort((a, b) => (a.y || 0) - (b.y || 0)), [items]);

  return (
    <div className={`relative w-full overflow-hidden rounded-2xl border border-border ${compact ? "h-52" : "h-[430px] sm:h-[520px]"}`}>
      <svg
        viewBox="0 0 1200 700"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full block transition-transform duration-300"
        style={{ transform: `scale(${zoom})`, transformOrigin: "center center" }}
        onClick={(e) => {
          if (!onCanvasClick) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const x = Math.round(((e.clientX - rect.left) / rect.width) * 1200);
          const y = Math.round(((e.clientY - rect.top) / rect.height) * 700);
          onCanvasClick({ x, y });
        }}
        role="img"
        aria-label="Bloompath interactive botanical garden"
      >
        <defs>
          <linearGradient id="bpSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={isNight ? palette.skyNight : palette.skyDay} />
            <stop offset="100%" stopColor={isNight ? "#183D32" : palette.ground} />
          </linearGradient>
        </defs>

        {/* Sky & Horizon */}
        <rect width="1200" height="700" fill="url(#bpSky)" />
        {isNight ? (
          <g>
            <circle cx="1020" cy="95" r="34" fill="#E8C77A" opacity="0.9" />
            <circle cx="1032" cy="87" r="30" fill={palette.skyNight} />
            <circle cx="180" cy="80" r="2.2" fill="#F6F5ED" opacity="0.7" />
            <circle cx="340" cy="110" r="1.8" fill="#F6F5ED" opacity="0.6" />
            <circle cx="640" cy="65" r="2.4" fill="#F6F5ED" opacity="0.8" />
            <circle cx="840" cy="120" r="1.6" fill="#F6F5ED" opacity="0.6" />
          </g>
        ) : (
          <circle cx="1020" cy="95" r="46" fill="#E8C77A" opacity="0.45" />
        )}

        {/* Rolling Botanical Hills */}
        <ellipse cx="260" cy="240" rx="440" ry="110" fill={isNight ? "#16382E" : palette.hill} opacity="0.65" />
        <ellipse cx="940" cy="255" rx="460" ry="120" fill={isNight ? "#133128" : palette.hill} opacity="0.55" />

        {/* Main Garden Terrace */}
        <ellipse cx="600" cy="430" rx={420 + unlockedAreas * 42} ry="255" fill={isNight ? "#1A3D32" : palette.grass} stroke={isNight ? "#2D5A4C" : palette.hill} strokeWidth="4" />

        {/* Winding stone path */}
        <path d="M580 650 Q560 540 600 460 T600 220" stroke={isNight ? "#2D4F44" : palette.path} strokeWidth="44" fill="none" strokeLinecap="round" opacity="0.65" />

        {/* Locked Area Hint Rings */}
        {!compact && unlockedAreas < 4 && (
          <text x="90" y="670" fontSize="14" fill={isNight ? "#9CB3A8" : "#4C635A"} fontFamily="Inter, sans-serif">
            Garden Sanctuary · Area {unlockedAreas} of 4 unlocked
          </text>
        )}

        {/* Rendered Plants & Decorations */}
        {sortedItems.map((item) => renderBotanicalItem(item, palette, isNight, onSelectItem, selectedId))}
      </svg>
    </div>
  );
}
