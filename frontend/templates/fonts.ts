import { Anton, Archivo, Bodoni_Moda, Bricolage_Grotesque, Fraunces, Instrument_Serif, JetBrains_Mono, Space_Mono, Syne, Newsreader, Instrument_Sans, Hanken_Grotesk } from "next/font/google";

// Template faces. preload:false so a site only downloads the faces its
// template actually uses (the @font-face rules are tiny).
export const instrumentSerif = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--f-instrument", preload: false });
export const anton = Anton({ subsets: ["latin"], weight: "400", variable: "--f-anton", preload: false });
export const fraunces = Fraunces({ subsets: ["latin"], style: ["normal", "italic"], axes: ["SOFT", "WONK", "opsz"], variable: "--f-fraunces", preload: false });
export const syne = Syne({ subsets: ["latin"], weight: ["500", "700", "800"], variable: "--f-syne", preload: false });
export const bricolage = Bricolage_Grotesque({ subsets: ["latin"], axes: ["wdth", "opsz"], variable: "--f-bricolage", preload: false });
export const spaceMono = Space_Mono({ subsets: ["latin"], weight: ["400", "700"], variable: "--f-spacemono", preload: false });
export const newsreader = Newsreader({ subsets: ["latin"], style: ["normal", "italic"], variable: "--f-newsreader", preload: false });
// Keyframe: one variable family carries every size (its width axis does the
// hierarchy and the name's one-time resolve); Bodoni Moda is the second display face.
export const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--f-archivo", preload: false });
export const bodoni = Bodoni_Moda({ subsets: ["latin"], axes: ["opsz"], variable: "--f-bodoni", preload: false });
// Daydream: a soft grotesk for display over a plain one for reading.
export const instrumentSans = Instrument_Sans({ subsets: ["latin"], axes: ["wdth"], variable: "--f-instrument-sans", preload: false });
export const hanken = Hanken_Grotesk({ subsets: ["latin"], variable: "--f-hanken", preload: false });
export const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--f-mono", preload: false });

export const allFontVars = [instrumentSerif, anton, fraunces, syne, bricolage, spaceMono, newsreader, archivo, bodoni, instrumentSans, hanken, mono].map((f) => f.variable).join(" ");

export const DISPLAY_VAR: Record<string, string> = {
  serif: "var(--f-instrument)",
  condensed: "var(--f-anton)",
  fraunces: "var(--f-fraunces)",
  syne: "var(--f-syne)",
  grotesk: "var(--f-bricolage)",
  mono: "var(--f-spacemono)",
  archivo: "var(--f-archivo)",
  bodoni: "var(--f-bodoni)",
  instrument: "var(--f-instrument-sans)",
};
