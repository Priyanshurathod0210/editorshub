/**
 * Subsequence matching for the command palette: every query character must
 * appear in order. Matches score higher when they are contiguous, start a
 * word, or come early. Returns -1 for no match, and the matched character
 * positions for highlighting.
 */
export function fuzzy(query: string, text: string): { score: number; hits: number[] } {
  const q = query.trim().toLowerCase();
  if (!q) return { score: 0, hits: [] };
  const t = text.toLowerCase();
  // An exact substring is the strongest signal; reward it directly.
  const at = t.indexOf(q);
  if (at >= 0) {
    const start = at === 0 || /[\s\-/·&]/.test(t[at - 1]);
    return { score: 1000 - at * 2 + (start ? 200 : 0) - (t.length - q.length) * 0.5, hits: Array.from({ length: q.length }, (_, i) => at + i) };
  }
  let score = 0, ti = 0, prev = -2;
  const hits: number[] = [];
  for (const ch of q) {
    if (ch === " ") continue;
    const i = t.indexOf(ch, ti);
    if (i < 0) return { score: -1, hits: [] };
    const wordStart = i === 0 || /[\s\-/·&]/.test(t[i - 1]);
    score += 10 + (i === prev + 1 ? 15 : 0) + (wordStart ? 25 : 0) - Math.min(i - ti, 10);
    hits.push(i);
    prev = i;
    ti = i + 1;
  }
  return { score: score - t.length * 0.2, hits };
}
