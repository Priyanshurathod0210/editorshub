/**
 * The one moving line burned into review previews. Pure, so the settings
 * form and the worker share it (the render itself is delivery/watermark.ts).
 */

export const WATERMARK_TEXT_MAX = 80;

/** Single-spaced, printable, trimmed: what the 0011 check constraint accepts. */
export function cleanWatermarkText(s: string | null | undefined) {
  return (s ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
}

export function defaultWatermarkLine(editorName: string) {
  return `${(editorName.trim() || "Editor").toUpperCase()} · WATERMARKED REVIEW COPY`.slice(0, 120);
}

/** The editor's own words exactly as written, or the default line. */
export function watermarkLine(custom: string | null | undefined, editorName: string) {
  const own = cleanWatermarkText(custom);
  return own ? own.slice(0, WATERMARK_TEXT_MAX) : defaultWatermarkLine(editorName);
}
