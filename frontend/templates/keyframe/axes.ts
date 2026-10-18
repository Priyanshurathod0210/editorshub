/** Axis ranges, resting values and lens strength of each Keyframe display face (font axis units). */
export const AXES: Record<string, { wdth: [number, number]; wght: [number, number]; rest: { wdth: number; wght: number }; lens: { wdth: number; wght: number } }> = {
  gothic: { wdth: [50, 200], wght: [100, 900], rest: { wdth: 100, wght: 560 }, lens: { wdth: 70, wght: 260 } },
  anybody: { wdth: [50, 150], wght: [100, 900], rest: { wdth: 100, wght: 720 }, lens: { wdth: 44, wght: 170 } },
};

const segmenter = typeof Intl !== "undefined" && "Segmenter" in Intl ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;

/** Splits a word into what a reader sees as letters, keeping accents and conjuncts whole. */
export const graphemes = (w: string) => (segmenter ? [...segmenter.segment(w)].map((s) => s.segment) : Array.from(w));
