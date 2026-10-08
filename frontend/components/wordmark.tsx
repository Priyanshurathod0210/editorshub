/**
 * Dailie brand marks (Priyanshu picked these on 2026-10-04, see DECISIONS D-01;
 * the name became Dailie on 2026-10-08, D-27):
 *
 *  - SundownMark (logo 1, "Sundown"): a D laid on its side as a setting sun
 *                   over three horizon lines. The platform mark everywhere
 *                   (nav, favicon, app icon, dashboard).
 *  - RecordWordmark (logo 4, "Record dot"): lowercase "dailie" with the red
 *                   record light as its full stop. Hero and wherever a
 *                   wordmark is needed.
 *  - Wordmark: the lockup of both, used in navigation bars.
 *
 * Geometry is shared with app/icon.svg; keep them in step.
 */
export const SUNDOWN = {
  // 64-unit box. Sun: half disc on a baseline; three rounded horizon strokes.
  sun: "M12.5 33.5a19.5 19.5 0 0 1 39 0Z",
  lines: [
    { y: 39.5, x1: 4, x2: 60 },
    { y: 46.5, x1: 15, x2: 49 },
    { y: 53.5, x1: 25, x2: 39 },
  ],
  stroke: 3.6,
};

export function SundownMark({ size = 22, className = "", title }: { size?: number; className?: string; title?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} role={title ? "img" : undefined} aria-hidden={title ? undefined : true}>
      {title && <title>{title}</title>}
      <path d={SUNDOWN.sun} fill="currentColor" />
      {SUNDOWN.lines.map((l) => (
        <line key={l.y} x1={l.x1} x2={l.x2} y1={l.y} y2={l.y} stroke="currentColor" strokeWidth={SUNDOWN.stroke} strokeLinecap="round" />
      ))}
    </svg>
  );
}

/** "dailie" + red record dot. Sized by font-size, so it scales with its parent. */
export function RecordWordmark({ className = "", live = false }: { className?: string; live?: boolean }) {
  return (
    <span className={`brand-word ${className}`} aria-label="Dailie">
      <span aria-hidden="true">dailie</span>
      <i className={`brand-dot ${live ? "is-live" : ""}`} aria-hidden="true" />
    </span>
  );
}

/** Mark + wordmark lockup for navigation. */
export function Wordmark({ className = "", markClassName = "" }: { className?: string; markClassName?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 text-[19px] ${className}`}>
      <SundownMark size={24} className={markClassName} />
      <RecordWordmark />
    </span>
  );
}
