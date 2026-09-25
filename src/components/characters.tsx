/**
 * Built-in characters an editor can pick instead of uploading a photo.
 * Drawn as line art so they take on each template's palette via
 * currentColor / --accent. They blink on a slow, irregular loop.
 */
export const CHARACTERS = [
  { key: "clapper", name: "Clapper" },
  { key: "camera", name: "Bolex" },
  { key: "reel", name: "Reel" },
  { key: "chair", name: "Director's chair" },
] as const;

export type CharacterKey = (typeof CHARACTERS)[number]["key"];

function Eyes({ cx, cy, gap = 14 }: { cx: number; cy: number; gap?: number }) {
  return (
    <g className="char-eyes">
      <ellipse cx={cx - gap / 2} cy={cy} rx="2.6" ry="3.4" fill="currentColor" />
      <ellipse cx={cx + gap / 2} cy={cy} rx="2.6" ry="3.4" fill="currentColor" />
    </g>
  );
}

export function Character({ k, size = 160, className = "" }: { k: string; size?: number; className?: string }) {
  const common = { width: size, height: size, viewBox: "0 0 120 120", className: `character ${className}`, "aria-hidden": true as const, fill: "none", stroke: "currentColor", strokeWidth: 2.2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  switch (k) {
    case "camera":
      return (
        <svg {...common}>
          <circle cx="38" cy="30" r="14" />
          <circle cx="70" cy="26" r="11" />
          <rect x="22" y="44" width="62" height="44" rx="6" />
          <path d="M84 56l18-8v36l-18-8" />
          <circle cx="44" cy="66" r="10" style={{ stroke: "var(--accent, currentColor)" }} />
          <Eyes cx={64} cy={62} gap={12} />
          <path d="M58 76q6 4 12 0" />
          <path d="M40 88l-6 22M66 88l6 22" />
        </svg>
      );
    case "reel":
      return (
        <svg {...common}>
          <circle cx="60" cy="54" r="38" />
          <circle cx="60" cy="54" r="6" style={{ stroke: "var(--accent, currentColor)" }} />
          {[0, 72, 144, 216, 288].map((a) => (
            <circle key={a} cx={60 + 22 * Math.cos(((a - 90) * Math.PI) / 180)} cy={54 + 22 * Math.sin(((a - 90) * Math.PI) / 180)} r="7" />
          ))}
          <Eyes cx={60} cy={40} gap={10} />
          <path d="M92 70q18 18 6 40" strokeDasharray="4 5" />
        </svg>
      );
    case "chair":
      return (
        <svg {...common}>
          <rect x="30" y="18" width="60" height="26" rx="3" style={{ stroke: "var(--accent, currentColor)" }} />
          <Eyes cx={60} cy={31} gap={14} />
          <path d="M34 44v24M86 44v24M26 68h68M30 68l32 42M90 68l-32 42M36 110h-10M84 110h10" />
        </svg>
      );
    case "clapper":
    default:
      return (
        <svg {...common}>
          <g className="char-arm" style={{ transformOrigin: "22px 40px" }}>
            <path d="M22 40l74-20 4 12-74 20z" style={{ stroke: "var(--accent, currentColor)" }} />
            <path d="M36 36l6 12M54 31l6 12M72 26l6 12" />
          </g>
          <rect x="22" y="52" width="78" height="48" rx="4" />
          <Eyes cx={61} cy={70} gap={16} />
          <path d="M53 84q8 6 16 0" />
          <path d="M40 100l-4 12M82 100l4 12" />
        </svg>
      );
  }
}

/** Keyframes for the blink/clap loop; include once per page that renders characters. */
export const characterCss = `
.character .char-eyes{transform-box:fill-box;transform-origin:center;animation:char-blink 6.2s infinite}
.character .char-arm{animation:char-clap 5.4s cubic-bezier(.7,0,.2,1) infinite}
@keyframes char-blink{0%,93%,100%{transform:scaleY(1)}95%{transform:scaleY(.1)}}
@keyframes char-clap{0%,80%,100%{transform:rotate(0)}86%{transform:rotate(-14deg)}90%{transform:rotate(0)}}
@media (prefers-reduced-motion:reduce){.character *{animation:none!important}}
`;
