import type { Palette } from "@/templates/registry";

/**
 * Small sketches of each portfolio template's signature layout, inked in one
 * of its palettes: Timecode's tracks and playhead, Contact Sheet's strip and
 * grease pencil, Broadcast's split-flap type and signal bars, Keyframe's
 * selected letter, safe guides, curve and keyframe diamonds. Decorative
 * (aria-hidden); used by the template picker and onboarding. 240 by 150.
 */
export function TemplateSketch({ template, p }: { template: string; p: Palette }) {
  const svg = { viewBox: "0 0 240 150", preserveAspectRatio: "xMidYMid slice", "aria-hidden": true as const };
  if (template === "contact-sheet") {
    return (
      <svg {...svg}>
        <rect width="240" height="150" fill={p.bg} />
        <rect x="14" y="14" width="64" height="7" rx="1" fill={p.fg} />
        <rect x="170" y="15" width="56" height="4" rx="1" fill={p.muted} opacity="0.7" />
        <rect x="0" y="36" width="240" height="58" fill={p.fg} />
        {Array.from({ length: 20 }, (_, i) => (
          <g key={i} fill={p.bg} opacity="0.85">
            <rect x={6 + i * 12} y="39" width="5" height="4" rx="1" />
            <rect x={6 + i * 12} y="87" width="5" height="4" rx="1" />
          </g>
        ))}
        {[0, 1, 2, 3].map((i) => (
          <rect key={i} x={8 + i * 58} y="47" width="52" height="36" fill={p.muted} opacity={0.35 + (i % 2) * 0.2} />
        ))}
        <ellipse cx="92" cy="65" rx="34" ry="24" fill="none" stroke={p.accent} strokeWidth="2.2" transform="rotate(-6 92 65)" />
        <path d="M188 52l22 26M210 52l-22 26" stroke={p.accent} strokeWidth="2.2" strokeLinecap="round" />
        <rect x="14" y="106" width="96" height="5" rx="1" fill={p.fg} opacity="0.85" />
        <rect x="14" y="116" width="140" height="3" rx="1" fill={p.muted} />
        <rect x="14" y="123" width="120" height="3" rx="1" fill={p.muted} />
        <rect x="170" y="106" width="56" height="30" fill="none" stroke={p.line} />
      </svg>
    );
  }
  if (template === "keyframe") {
    // The name as letter layers: one hops, one stretches, the first is selected.
    const widths = [24, 9, 15, 18, 0, 22, 18, 19, 18, 18];
    let x = 16;
    const letters = widths.map((w, i) => {
      const at = x;
      x += (w || 6) + 4;
      if (!w) return null;
      const lift = i === 2 ? -7 : 0;
      const ww = i === 7 ? w + 6 : w;
      if (i === 7) x += 6;
      return <rect key={i} x={at} y={46 + lift} width={ww} height="30" rx="1" fill={p.fg} />;
    });
    return (
      <svg {...svg}>
        <rect width="240" height="150" fill={p.bg} />
        <rect x="12.5" y="12.5" width="4" height="4" fill={p.accent} transform="rotate(45 14.5 14.5)" />
        <rect x="22" y="12.5" width="34" height="4" rx="1" fill={p.fg} opacity="0.85" />
        <rect x="186" y="12.5" width="40" height="4" rx="1" fill={p.muted} />
        <path d="M12 36v-6h6M228 36v-6h-6M12 82v6h6M228 82v6h-6" fill="none" stroke={p.muted} />
        {letters}
        <path d="M45 58c4-14 12-16 16-6" fill="none" stroke={p.accent} strokeDasharray="1 3" strokeLinecap="round" />
        <rect x="14" y="44" width="28" height="34" fill="none" stroke={p.accent} />
        {[[14, 44], [42, 44], [14, 78], [42, 78], [28, 44], [28, 78]].map(([hx, hy]) => (
          <rect key={`${hx}-${hy}`} x={hx - 1.5} y={hy - 1.5} width="3" height="3" fill={p.bg} stroke={p.accent} strokeWidth="0.8" />
        ))}
        <rect x="14" y="98" width="92" height="5" rx="1" fill={p.fg} opacity="0.85" />
        <rect x="14" y="107" width="64" height="5" rx="1" fill={p.fg} opacity="0.85" />
        <rect x="150" y="96" width="76" height="34" fill="none" stroke={p.line} />
        <path d="M156 126h14M220 100h-14" stroke={p.muted} strokeWidth="0.8" />
        <path d="M156 126C184 126 178 100 220 100" fill="none" stroke={p.accent} strokeWidth="1.6" />
        <circle cx="170" cy="126" r="2" fill={p.bg} stroke={p.accent} />
        <circle cx="206" cy="100" r="2" fill={p.bg} stroke={p.accent} />
        <rect x="0" y="137" width="240" height="1" fill={p.line} />
        {[22, 30, 52, 74, 82, 118, 140, 162, 190, 212].map((dx, i) => (
          <rect key={dx} x={dx} y="141" width="4" height="4" fill={i < 5 ? p.accent : "none"} stroke={p.accent} strokeWidth="0.8" transform={`rotate(45 ${dx + 2} 143)`} />
        ))}
        <rect x="98" y="134" width="1.5" height="16" fill={p.accent} />
      </svg>
    );
  }
  if (template === "broadcast") {
    const tile = (x: number, y: number, w: number, h: number) => (
      <g key={`${x}-${y}`}>
        <rect x={x} y={y} width={w} height={h} rx="1.5" fill={p.fg} />
        <rect x={x} y={y + h / 2 - 0.5} width={w} height="1" fill={p.bg} />
      </g>
    );
    return (
      <svg {...svg}>
        <rect width="240" height="150" fill={p.bg} />
        <rect x="14" y="12" width="26" height="5" fill={p.fg} />
        <circle cx="222" cy="14.5" r="3.5" fill={p.accent} />
        {[0, 1, 2, 3, 4, 5].map((i) => tile(14 + i * 24, 30, 21, 30))}
        {[0, 1, 2, 3].map((i) => tile(14 + i * 24, 64, 21, 30))}
        {[10, 22, 15, 30, 18, 26, 12, 34, 20].map((h, i) => (
          <rect key={i} x={124 + i * 11} y={94 - h} width="7" height={h} fill={p.accent} />
        ))}
        {[0, 1, 2].map((i) => (
          <g key={i}>
            <rect x="14" y={108 + i * 12} width="10" height="4" fill={p.muted} />
            <rect x="30" y={108 + i * 12} width={150 - i * 26} height="4" fill={p.fg} opacity="0.85" />
            <rect x="0" y={117 + i * 12} width="240" height="1" fill={p.line} opacity="0.35" />
          </g>
        ))}
      </svg>
    );
  }
  return (
    <svg {...svg}>
      <rect width="240" height="150" fill={p.bg} />
      <circle cx="16" cy="15" r="3" fill={p.accent} />
      <rect x="24" y="13" width="36" height="4" rx="1" fill={p.fg} opacity="0.85" />
      <rect x="186" y="13" width="40" height="4" rx="1" fill={p.muted} />
      <rect x="14" y="32" width="150" height="13" rx="1" fill={p.fg} />
      <rect x="14" y="49" width="104" height="13" rx="1" fill={p.fg} />
      <rect x="14" y="70" width="78" height="3" rx="1" fill={p.muted} />
      <rect x="0" y="92" width="240" height="1" fill={p.line} />
      {Array.from({ length: 21 }, (_, i) => (
        <rect key={i} x={6 + i * 11.4} y="88" width="1" height={i % 4 === 0 ? 4 : 2} fill={p.muted} />
      ))}
      <rect x="14" y="101" width="58" height="13" rx="2" fill={p.accent} />
      <rect x="76" y="101" width="40" height="13" rx="2" fill={p.line} />
      <rect x="120" y="101" width="92" height="13" rx="2" fill={p.line} />
      <rect x="30" y="118" width="78" height="13" rx="2" fill={p.line} />
      <rect x="112" y="118" width="52" height="13" rx="2" fill={p.accent} opacity="0.55" />
      <rect x="95" y="82" width="1.6" height="58" fill={p.accent} />
      <path d="M91.8 80h8l-4 5z" fill={p.accent} />
      <rect x="174" y="136" width="52" height="4" rx="1" fill={p.muted} />
    </svg>
  );
}
