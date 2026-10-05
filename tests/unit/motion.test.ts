import { describe, expect, it } from "vitest";
import { Spring, angleDelta, clamp, cubicBezier, damp, ease, lambdaFromLerp, normalizeWheel, range } from "@/lib/motion/math";
import { sceneRange } from "@/lib/motion/scenes";
import { shadeGlass, shadeIcon } from "@/lib/motion/pointer";
import { bevelHeight, displacementMap, refractionProfile, roundRectSdf } from "@/lib/glass/displacement";

describe("motion math", () => {
  it("range maps a sub-interval of progress and clamps", () => {
    expect(range(0.5, 0.25, 0.75)).toBe(0.5);
    expect(range(0.1, 0.25, 0.75)).toBe(0);
    expect(range(0.9, 0.25, 0.75)).toBe(1);
  });

  it("damp is frame-rate independent", () => {
    // One second at 60 Hz and at 144 Hz must land in the same place.
    let a = 0, b = 0;
    for (let i = 0; i < 60; i++) a = damp(a, 100, 6, 1 / 60);
    for (let i = 0; i < 144; i++) b = damp(b, 100, 6, 1 / 144);
    expect(a).toBeCloseTo(b, 6);
    expect(a).toBeCloseTo(100 * (1 - Math.exp(-6)), 6);
  });

  it("lambdaFromLerp matches a per-frame lerp at 60 Hz", () => {
    const l = lambdaFromLerp(0.1);
    expect(damp(0, 1, l, 1 / 60)).toBeCloseTo(0.1, 6);
  });

  it("cubicBezier matches the CSS keyword curves", () => {
    const linear = cubicBezier(0, 0, 1, 1);
    for (const x of [0.1, 0.33, 0.5, 0.9]) expect(linear(x)).toBeCloseTo(x, 4);
    const easeCss = cubicBezier(0.25, 0.1, 0.25, 1);
    // Reference values from the WebKit UnitBezier implementation.
    expect(easeCss(0.5)).toBeCloseTo(0.8024, 3);
    expect(easeCss(0)).toBe(0);
    expect(easeCss(1)).toBe(1);
    // Monotonic for a monotonic curve.
    let prev = -1;
    for (let x = 0; x <= 1; x += 0.01) {
      const y = ease.out(x);
      expect(y).toBeGreaterThanOrEqual(prev - 1e-9);
      prev = y;
    }
  });

  it("critically damped spring settles without overshoot, at any frame rate", () => {
    for (const hz of [30, 60, 144]) {
      const s = new Spring(0, { stiffness: 200, ratio: 1 });
      s.set(100);
      let max = 0;
      for (let i = 0; i < hz * 3; i++) {
        s.step(1 / hz);
        max = Math.max(max, s.value);
      }
      expect(max).toBeLessThanOrEqual(100.0001);
      expect(s.value).toBeCloseTo(100, 2);
      expect(s.settled).toBe(true);
    }
  });

  it("underdamped spring overshoots and stays stable through a long frame", () => {
    const s = new Spring(0, { stiffness: 300, ratio: 0.4 });
    s.set(1);
    let max = 0;
    for (let i = 0; i < 120; i++) max = Math.max(max, (s.step(i === 30 ? 0.5 : 1 / 60), s.value));
    expect(max).toBeGreaterThan(1.05);
    expect(Number.isFinite(s.value)).toBe(true);
  });

  it("normalises wheel deltas", () => {
    expect(normalizeWheel(3, 1, 800)).toBeCloseTo(50, 5);
    expect(normalizeWheel(1, 2, 800)).toBe(800);
    expect(normalizeWheel(120, 0, 800)).toBe(120);
  });

  it("angleDelta takes the short way round", () => {
    expect(angleDelta(350, 10)).toBe(20);
    expect(angleDelta(10, 350)).toBe(-20);
    expect(clamp(5, 0, 1)).toBe(1);
  });
});

describe("scroll scenes", () => {
  it("pinned track runs exactly while the stage is stuck", () => {
    // Track at y=1000, 3000px tall, 800px viewport.
    const { a, b } = sceneRange(1000, 3000, 800, { el: 0, vp: 0 }, { el: 1, vp: 1 });
    expect(a).toBe(1000);
    expect(b).toBe(1000 + 3000 - 800);
  });

  it("through-the-viewport range starts at entry and ends at exit", () => {
    const { a, b } = sceneRange(2000, 400, 800, { el: 0, vp: 1 }, { el: 1, vp: 0 });
    expect(a).toBe(1200);
    expect(b).toBe(2400);
  });

  it("never produces an empty range", () => {
    const { a, b } = sceneRange(0, 0, 800, { el: 0, vp: 0 }, { el: 0, vp: 0 });
    expect(b).toBeGreaterThan(a);
  });
});

describe("light shading", () => {
  it("an icon directly under the light faces it head-on", () => {
    const s = shadeIcon(100, 100, 100, 100, 4);
    expect(Math.abs(s.rx)).toBeLessThan(1e-6);
    expect(Math.abs(s.ry)).toBeLessThan(1e-6);
    expect(s.hx).toBe(50);
    expect(s.li).toBeCloseTo(1, 6);
  });

  it("tilts toward the light, glints on the near side and casts the shadow away", () => {
    const s = shadeIcon(100, 100, 460, 100, 4); // light to the right, one radius away
    expect(s.ry).toBeGreaterThan(20); // peak tilt at the radius
    expect(s.hx).toBeGreaterThan(50);
    expect(s.sx).toBeLessThan(0);
  });

  it("far icons relax instead of all snapping to maximum tilt", () => {
    const near = shadeIcon(0, 0, 360, 0, 4).ry;
    const far = shadeIcon(0, 0, 3600, 0, 4).ry;
    expect(far).toBeLessThan(near / 3);
  });

  it("glass rim angle points at the light (0 = up, clockwise)", () => {
    const rect = { left: 0, top: 0, width: 100, height: 100 };
    expect(shadeGlass(rect, 50, -500).angle).toBeCloseTo(0, 3);
    expect(shadeGlass(rect, 600, 50).angle).toBeCloseTo(90, 3);
    expect(shadeGlass(rect, 50, 600).angle).toBeCloseTo(180, 3);
  });
});

describe("liquid glass optics", () => {
  it("bevel rises from the rim to a flat top", () => {
    expect(bevelHeight(0)).toBe(0);
    expect(bevelHeight(1)).toBe(1);
    expect(bevelHeight(0.2)).toBeGreaterThan(0.5); // steep near the rim
  });

  it("refraction is zero at the rim and on the flat top, peaking in between", () => {
    const p = refractionProfile(96);
    expect(p[0]).toBeCloseTo(0, 3);
    expect(p[p.length - 1]).toBeCloseTo(0, 3);
    const peak = Math.max(...p);
    expect(peak).toBeCloseTo(1, 6);
    expect(p.indexOf(peak)).toBeLessThan(p.length / 2);
  });

  it("rounded-rect SDF is negative inside and normals point outward", () => {
    const c = roundRectSdf(50, 25, 100, 50, 10);
    expect(c.d).toBeLessThan(0);
    const right = roundRectSdf(99, 25, 100, 50, 10);
    expect(right.nx).toBe(1);
    expect(right.d).toBeCloseTo(-1, 6);
    const corner = roundRectSdf(99, 49, 100, 50, 10);
    expect(corner.nx).toBeGreaterThan(0);
    expect(corner.ny).toBeGreaterThan(0);
  });

  it("displacement map pulls inward at the rim and is neutral in the middle", () => {
    const m = displacementMap({ width: 80, height: 40, radius: 20, bezel: 12 });
    const px = (x: number, y: number) => {
      const i = (y * m.width + x) * 4;
      return [m.data[i], m.data[i + 1], m.data[i + 2], m.data[i + 3]];
    };
    expect(px(40, 20)).toEqual([128, 128, 128, 255]); // flat top
    const [r] = px(77, 20); // near the right rim: sample from the left (R < 128)
    expect(r).toBeLessThan(128);
    const [r2] = px(2, 20); // near the left rim: sample from the right
    expect(r2).toBeGreaterThan(128);
    const [, g] = px(40, 1); // top rim: sample from below
    expect(g).toBeGreaterThan(128);
  });

  it("downsampled maps keep their aspect", () => {
    const m = displacementMap({ width: 800, height: 400, radius: 24, bezel: 20, resolution: 0.5 });
    expect(m.width).toBe(400);
    expect(m.height).toBe(200);
    expect(m.data.length).toBe(400 * 200 * 4);
  });
});
