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
    [651, 262],
    [957, 262],
    [951, 452],
    [657, 452],
  ] as Quad,
  /** Hover boxes [x, y, w, h], in the order they are named in settings. */
  objects: {
    laptop: [630, 240, 350, 260],
    plane: [180, 210, 150, 90],
    coffee: [380, 430, 120, 140],
    plant: [500, 360, 110, 160],
    notebook: [560, 640, 300, 150],
    keyboard: [660, 510, 300, 110],
    headphones: [1010, 480, 170, 150],
    reel: [1120, 640, 150, 200],
  } satisfies Record<DeskObject, [number, number, number, number]>,
};

export const SKY = `${ART}/sky.webp`;
export const CONTACT_SKY = { day: `${ART}/contact-day.webp`, dusk: `${ART}/contact-dusk.webp`, night: `${ART}/contact-night.webp` };
/** Where the mailbox stands in the contact skies, as a fraction of the picture. */
export const MAILBOX = { x: 0.69, y: 0.6, r: 0.07 };
export const PAPER_PLANE = `${ART}/paper-plane.webp`;
export const SLINGSHOT = `${ART}/slingshot.webp`;
export const BUBBLE = `${ART}/bubble.webp`;
export const CAREER_ART = [2026, 2022, 2020, 2018, 2016].map((y) => `${ART}/career-${y}.webp`);
/** Desk props for the "Also on the desk" cards when the editor picks them over thumbnails. */
export const PROPS = ["kit", "cancel", "omni", "loop", "chick"].map((p) => `${ART}/props/${p}.webp`);
