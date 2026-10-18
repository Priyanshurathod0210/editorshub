/**
 * The hero's composition: a looping sequence of short type studies played on
 * the letters of the editor's name. Each study is a set of keyframed tracks;
 * every letter is a layer running the same keyframes, offset by a few frames
 * (the "sequence layers" move every motion designer knows). Values between
 * keyframes are interpolated through the visitor's curve, so bending the
 * curve in the graph editor changes the whole comp.
 *
 * Pure functions, no DOM: the hero component renders poses, and the tests
 * check the maths.
 */

export type Prop = "x" | "y" | "rot" | "rx" | "sy" | "wdth" | "wght";
/** [time in seconds from the study's start, value] */
export type Key = readonly [number, number];
export type Study = { key: string; name: string; dur: number; stagger: number; tracks: Partial<Record<Prop, readonly Key[]>> };

/** Offsets from the letter's resting state. x, y in em; rot, rx in degrees; sy a scale; wdth, wght in font axis units. */
export type Pose = Record<Prop, number>;
export const REST: Pose = { x: 0, y: 0, rot: 0, rx: 0, sy: 1, wdth: 0, wght: 0 };

export const FPS = 24;
const GAP = 0.9;

export const STUDIES: Study[] = [
  {
    key: "hop",
    name: "Hop",
    dur: 0.86,
    stagger: 0.045,
    tracks: {
      // Squash on take-off, stretch in the air, squash again on landing.
      y: [[0, 0], [0.34, -0.32], [0.64, 0]],
      x: [[0, 0], [0.34, 0.05], [0.64, 0]],
      sy: [[0, 1], [0.12, 0.9], [0.32, 1.07], [0.62, 1], [0.68, 0.88], [0.86, 1]],
      wdth: [[0, 0], [0.12, 16], [0.32, -12], [0.62, 0], [0.68, 22], [0.86, 0]],
    },
  },
  {
    key: "stretch",
    name: "Stretch",
    dur: 1.4,
    stagger: 0.06,
    tracks: { wdth: [[0, 0], [0.42, 58], [0.9, -34], [1.4, 0]] },
  },
  {
    key: "roll",
    name: "Roll",
    dur: 0.95,
    stagger: 0.05,
    tracks: { rx: [[0, 0], [0.95, 360]], y: [[0, 0], [0.46, 0.1], [0.95, 0]] },
  },
  {
    key: "weight",
    name: "Weight",
    dur: 1.4,
    stagger: 0.055,
    tracks: { wght: [[0, 0], [0.46, -360], [0.96, 240], [1.4, 0]], rot: [[0, 0], [0.46, -5], [0.96, 4], [1.4, 0]] },
  },
];

export type Slot = { study: Study; start: number; stagger: number; length: number };
export type Schedule = { slots: Slot[]; total: number; letters: number };

/**
 * Lays the studies end to end for a name of `letters` letters. Long names get
 * a tighter offset so one study never runs much longer than the others.
 */
export function schedule(letters: number, studies: Study[] = STUDIES): Schedule {
  const n = Math.max(1, letters);
  let t = 0.6;
  const slots = studies.map((study) => {
    const stagger = n > 1 ? Math.min(study.stagger, (study.dur * 1.1) / (n - 1)) : 0;
    const length = study.dur + stagger * (n - 1);
    const slot = { study, start: t, stagger, length };
    t += length + GAP;
    return slot;
  });
  return { slots, total: t, letters: n };
}

function sample(keys: readonly Key[], t: number, ease: (u: number) => number) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1] = keys[i];
    if (t <= t1) {
      const [t0, v0] = keys[i - 1];
      return v0 + (v1 - v0) * ease((t - t0) / (t1 - t0));
    }
  }
  return keys[keys.length - 1][1];
}

/** The pose of letter `i` at comp time `t` (wrapped into the loop). */
export function poseAt(s: Schedule, i: number, t: number, ease: (u: number) => number, out: Pose = { ...REST }): Pose {
  Object.assign(out, REST);
  const time = ((t % s.total) + s.total) % s.total;
  for (const slot of s.slots) {
    const local = time - slot.start - i * slot.stagger;
    if (local < 0 || local > slot.study.dur) continue;
    for (const [prop, keys] of Object.entries(slot.study.tracks) as [Prop, readonly Key[]][]) out[prop] = sample(keys, local, ease);
    // A full turn reads the same as none; keep the number small.
    out.rx %= 360;
    break;
  }
  return out;
}

/** The slot playing at `t`, or null during the holds between studies. */
export function slotAt(s: Schedule, t: number) {
  const time = ((t % s.total) + s.total) % s.total;
  return s.slots.find((sl) => time >= sl.start && time <= sl.start + sl.length) ?? null;
}

/** Keyframe times on the comp's timeline (first layer), for the diamonds under the hero. */
export function keyTimes(s: Schedule) {
  const out: { t: number; slot: number }[] = [];
  s.slots.forEach((slot, si) => {
    const times = new Set<number>();
    Object.values(slot.study.tracks).forEach((keys) => keys?.forEach(([kt]) => times.add(kt)));
    [...times].sort((a, b) => a - b).forEach((kt) => out.push({ t: slot.start + kt, slot: si }));
  });
  return out;
}

/** Whether a study moves letters around (and so has a motion path worth drawing). */
export const moves = (st: Study) => !!(st.tracks.x || st.tracks.y);

/** SMPTE-style timecode for comp time, at 24 fps. */
export function timecode(t: number) {
  const f = Math.max(0, Math.floor(t * FPS));
  const s = Math.floor(f / FPS);
  return `00:00:${String(s).padStart(2, "0")}:${String(f % FPS).padStart(2, "0")}`;
}
