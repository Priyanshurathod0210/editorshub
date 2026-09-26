import { Anton, Bricolage_Grotesque, Fraunces, Instrument_Serif, JetBrains_Mono, Space_Mono, Syne, Newsreader } from "next/font/google";

// Template faces. preload:false so a site only downloads the faces its
// template actually uses (the @font-face rules are tiny).
export const instrumentSerif = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--f-instrument", preload: false });
export const anton = Anton({ subsets: ["latin"], weight: "400", variable: "--f-anton", preload: false });
export const fraunces = Fraunces({ subsets: ["latin"], style: ["normal", "italic"], axes: ["SOFT", "WONK", "opsz"], variable: "--f-fraunces", preload: false });
export const syne = Syne({ subsets: ["latin"], weight: ["500", "700", "800"], variable: "--f-syne", preload: false });
export const bricolage = Bricolage_Grotesque({ subsets: ["latin"], axes: ["wdth", "opsz"], variable: "--f-bricolage", preload: false });
export const spaceMono = Space_Mono({ subsets: ["latin"], weight: ["400", "700"], variable: "--f-spacemono", preload: false });
export const newsreader = Newsreader({ subsets: ["latin"], style: ["normal", "italic"], variable: "--f-newsreader", preload: false });
export const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--f-mono", preload: false });

export const allFontVars = [instrumentSerif, anton, fraunces, syne, bricolage, spaceMono, newsreader, mono].map((f) => f.variable).join(" ");

export const DISPLAY_VAR: Record<string, string> = {
  serif: "var(--f-instrument)",
  condensed: "var(--f-anton)",
  fraunces: "var(--f-fraunces)",
  syne: "var(--f-syne)",
  grotesk: "var(--f-bricolage)",
  mono: "var(--f-spacemono)",
};
