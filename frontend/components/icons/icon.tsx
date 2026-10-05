import { GLYPHS, type GlyphName } from "./glyphs";

/** A flat glyph in currentColor. Server-rendered, no JS. */
export function Icon({ name, size = 18, weight = 1.8, className = "", title }: { name: GlyphName; size?: number; weight?: number; className?: string; title?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={weight}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      // The glyph strings are our own static markup (glyphs.ts), not user input.
      dangerouslySetInnerHTML={{ __html: (title ? `<title>${title}</title>` : "") + GLYPHS[name] }}
    />
  );
}
