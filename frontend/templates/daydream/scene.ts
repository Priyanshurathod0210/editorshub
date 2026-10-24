import type { Quad } from "./geometry";

/**
 * The template's own drawings (shipped with the app, the same for every
 * editor) and where things sit in them, in the drawing's own pixels.
 */
export const ART = "/templates/daydream";

export type DeskObject = "laptop" | "plane" | "coffee" | "plant" | "notebook" | "keyboard" | "headphones" | "reel";

/** What a click on a desk object does. Messages and pop-ups are the editor's (settings). */
export const DESK_ACTIONS: Record<DeskObject, "work" | "copy" | "pop" | "first" | "latest"> = {
  laptop: "work",
  plane: "copy",
  coffee: "pop",
  plant: "pop",
  notebook: "first",
  keyboard: "pop",
  headphones: "pop",
  reel: "latest",
};

export const DESK = {
  src: `${ART}/desk.webp`,
  w: 1536,
  h: 1024,
  /** The laptop screen's corners: the work section is drawn into them. */
  screen: [
    [620, 75],
    [915, 75],
    [914, 254],
    [620, 254],
  ] as Quad,
  /** Hover boxes [x, y, w, h], in the order they are named in settings. */
  objects: {
    laptop: [586, 60, 358, 280],
    plane: [330, 345, 205, 100],
    coffee: [362, 262, 156, 82],
    plant: [280, 36, 300, 222],
    notebook: [930, 330, 330, 120],
    keyboard: [560, 344, 340, 80],
    headphones: [996, 210, 228, 130],
    reel: [1200, 480, 160, 200],
  } satisfies Record<DeskObject, [number, number, number, number]>,
};

export const SKY = `${ART}/sky.webp`;
export const CONTACT_SKY = { day: `${ART}/contact-day.webp`, dusk: `${ART}/contact-dusk.webp`, night: `${ART}/contact-night.webp` };
/** Where the mailbox stands in each contact sky, as a fraction of the picture. */
export const MAILBOX = {
  day: { x: 0.77, y: 0.5, r: 0.055 },
  dusk: { x: 0.76, y: 0.545, r: 0.05 },
  night: { x: 0.778, y: 0.615, r: 0.055 },
};
/** The slingshot's two rings and the rest point between them, as a fraction of its picture. */
export const SLING = { l: { x: 0.231, y: 0.135 }, r: { x: 0.737, y: 0.135 }, rest: { x: 0.484, y: 0.26 } };
export const PAPER_PLANE = `${ART}/paper-plane.webp`;
export const SLINGSHOT = `${ART}/slingshot.webp`;
export const BUBBLE = `${ART}/bubble.webp`;
export const CAREER_ART = [2026, 2022, 2020, 2018, 2016].map((y) => `${ART}/career-${y}.webp`);
/** Desk props for the "Also on the desk" cards when the editor picks them over thumbnails. */
export const PROPS = ["kit", "cancel", "omni", "loop", "chick"].map((p) => `${ART}/props/${p}.webp`);
