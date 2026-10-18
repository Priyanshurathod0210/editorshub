import { describe, expect, it } from "vitest";
import { DEFAULT_CURVE, PRESETS, bezier, clampCurve, cssCurve, presetOf } from "@/templates/keyframe/ease";
import { REST, STUDIES, keyTimes, poseAt, schedule, slotAt, timecode } from "@/templates/keyframe/comp";

describe("keyframe easing curve", () => {
  it("linear is the identity", () => {
    const f = bezier([0, 0, 1, 1]);
    for (const t of [0.1, 0.25, 0.5, 0.8]) expect(f(t)).toBeCloseTo(t, 4);
  });

  it("matches known points of CSS's ease-in-out and pins the ends", () => {
    const f = bezier([0.42, 0, 0.58, 1]);
    expect(f(0)).toBe(0);
    expect(f(1)).toBe(1);
    expect(f(0.5)).toBeCloseTo(0.5, 4);
    // Symmetric curve: f(t) + f(1 - t) = 1.
    for (const t of [0.1, 0.3, 0.45]) expect(f(t) + f(1 - t)).toBeCloseTo(1, 4);
  });

  it("solves steep curves (the expo default) without drifting", () => {
    const f = bezier(DEFAULT_CURVE);
    let prev = 0;
    for (let i = 1; i < 200; i++) {
      const v = f(i / 200);
      expect(v).toBeGreaterThanOrEqual(prev - 1e-9);
      prev = v;
    }
    expect(f(0.5)).toBeCloseTo(0.5, 3);
  });

  it("lets overshoot go past 1", () => {
    const f = bezier(PRESETS.find((p) => p.key === "overshoot")!.curve);
    expect(Math.max(...Array.from({ length: 100 }, (_, i) => f(i / 100)))).toBeGreaterThan(1.05);
  });

  it("keeps handles inside the editor's range and prints valid CSS", () => {
    expect(clampCurve([-0.2, 3, 1.4, -2])).toEqual([0, 1.6, 1, -0.6]);
    expect(cssCurve([0.123456, 0, 0.5, 1])).toBe("cubic-bezier(0.123, 0, 0.5, 1)");
    expect(presetOf(DEFAULT_CURVE)?.key).toBe("expo");
    expect(presetOf([0.2, 0.2, 0.3, 0.9])).toBeNull();
  });
});

describe("keyframe comp schedule", () => {
  const linear = (u: number) => u;

  it("lays the studies end to end and caps the stagger for long names", () => {
    const short = schedule(5);
    const long = schedule(40);
    expect(short.slots).toHaveLength(STUDIES.length);
    short.slots.forEach((s, i) => i > 0 && expect(s.start).toBeGreaterThan(short.slots[i - 1].start + short.slots[i - 1].length));
    // However many letters, a study's sweep never runs past about twice its own length.
    long.slots.forEach((s) => expect(s.length).toBeLessThanOrEqual(s.study.dur * 2.1 + 1e-9));
  });

  it("holds every letter at rest between studies and loops", () => {
    const s = schedule(6);
    expect(poseAt(s, 0, 0.1, linear)).toEqual(REST);
    expect(slotAt(s, 0.1)).toBeNull();
    const mid = s.slots[0].start + s.slots[0].study.dur / 2;
    expect(slotAt(s, mid)?.study.key).toBe(s.slots[0].study.key);
    expect(poseAt(s, 0, mid + s.total, linear)).toEqual(poseAt(s, 0, mid, linear));
  });

  it("offsets each letter by the stagger", () => {
    const s = schedule(6);
    const slot = s.slots[0];
    const t = slot.start + slot.study.dur * 0.3;
    const later = poseAt(s, 2, t + 2 * slot.stagger, linear);
    const first = poseAt(s, 0, t, linear);
    for (const k of Object.keys(REST) as (keyof typeof REST)[]) expect(later[k]).toBeCloseTo(first[k], 9);
    expect(first.y).not.toBe(0);
  });

  it("puts keyframe diamonds inside their study and prints timecode at 24 fps", () => {
    const s = schedule(8);
    for (const k of keyTimes(s)) {
      const slot = s.slots[k.slot];
      expect(k.t).toBeGreaterThanOrEqual(slot.start);
      expect(k.t).toBeLessThanOrEqual(slot.start + slot.study.dur);
    }
    expect(timecode(0)).toBe("00:00:00:00");
    expect(timecode(2.5)).toBe("00:00:02:12");
  });
});
