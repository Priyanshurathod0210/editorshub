/**
 * Advance widths of the two display faces at their resting settings, in
 * thousandths of an em, measured once in Chromium (Archivo at width 86 and
 * weight 470, Bodoni Moda at optical size 96 and weight 450). They let the
 * server size the name and the contact email to fit their column exactly,
 * in CSS, before any script runs: no measuring, no jump on load. Kerning is
 * left out, so fits keep a small margin.
 */

const CHARS = " !\"#$%&'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~\u00c0\u00c1\u00c2\u00c3\u00c4\u00c5\u00c6\u00c7\u00c8\u00c9\u00ca\u00cb\u00cc\u00cd\u00ce\u00cf\u00d0\u00d1\u00d2\u00d3\u00d4\u00d5\u00d6\u00d8\u00d9\u00da\u00db\u00dc\u00dd\u00de\u00df\u00e0\u00e1\u00e2\u00e3\u00e4\u00e5\u00e6\u00e7\u00e8\u00e9\u00ea\u00eb\u00ec\u00ed\u00ee\u00ef\u00f0\u00f1\u00f2\u00f3\u00f4\u00f5\u00f6\u00f8\u00f9\u00fa\u00fb\u00fc\u00fd\u00fe\u00ff";
const WIDTHS: Record<string, number[]> = {
  archivo: [177,266,363,532,451,836,620,204,343,343,393,571,251,299,251,282,507,467,507,508,494,512,507,482,504,507,276,276,571,571,571,513,877,600,611,638,644,587,527,691,644,248,497,599,483,763,645,689,586,689,633,581,542,638,576,831,601,594,564,302,282,302,571,430,173,491,507,470,507,492,264,493,501,215,212,465,215,760,502,510,507,507,302,451,269,501,441,652,461,441,442,351,223,351,571,600,600,600,600,600,600,873,638,587,587,587,587,248,248,248,248,644,645,689,689,689,689,689,689,638,638,638,638,594,599,546,491,491,491,491,491,491,789,470,492,492,492,492,215,215,215,215,512,502,510,510,510,510,510,510,501,501,501,501,441,505,441],
  bodoni: [250,324,385,630,560,1003,812,208,363,364,632,530,223,360,208,520,625,443,557,528,601,505,567,510,557,567,206,223,560,560,560,555,1010,743,639,672,708,589,568,717,745,370,438,690,575,835,734,729,623,729,702,564,638,700,742,987,738,709,558,329,520,329,545,560,500,531,602,509,602,528,387,588,585,288,296,597,319,850,585,553,602,602,433,445,343,585,556,777,561,559,467,280,230,280,688,743,743,743,743,743,743,1007,672,589,589,589,589,370,370,370,370,708,734,729,729,729,729,729,729,700,700,700,700,709,614,693,531,531,531,531,531,531,819,509,528,528,528,528,288,288,288,288,567,585,553,553,553,553,553,553,585,585,585,585,559,580,559],
};

/**
 * Han, kana, Hangul and fullwidth forms: square glyphs, a full em each. Kana by script
 * extension, so the long vowel mark and the middle dot they share (ー, ・) count too.
 */
const WIDE = /[\p{Script=Han}\p{Script_Extensions=Hiragana}\p{Script_Extensions=Katakana}\p{Script=Hangul}\uff01-\uff60\uffe0-\uffe6]/u;
/** Marks that sit on the letter before them (accents, Devanagari virama and vowel signs above or below). */
const MARK = /[\p{Mn}\p{Me}]/u;

/**
 * Width in em of text set in a display face, with tracking (em per character).
 * Other characters come from a fallback font: wide ones count as 1em, marks
 * that sit on a letter as nothing, anything else as 0.6em.
 */
export function textEm(text: string, face: string, tracking = 0) {
  const w = WIDTHS[face] ?? WIDTHS.archivo;
  let sum = 0, n = 0;
  for (const ch of text) {
    if (MARK.test(ch)) continue;
    const i = CHARS.indexOf(ch);
    sum += i >= 0 ? w[i] / 1000 : WIDE.test(ch) ? 1 : 0.6;
    n++;
  }
  return sum + tracking * n;
}
