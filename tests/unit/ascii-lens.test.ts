import { describe, expect, it } from "vitest";
import { BLADES, OPEN, RAMP, SHUT, fNumber, glyph, hash2, polygonSdf, radialChar, seamDistance, shadeLens, stopLabel, tangentChar } from "@/lib/ascii/lens";

describe("ascii lens: iris geometry", () => {
  const r = 0.5;
  const half = Math.PI / BLADES;

  it("puts the polygon's corners where the seams start", () => {
    // A corner on +x is on the outline; so is every corner at 2πk/n.
    expect(polygonSdf(r, 0, BLADES, r)).toBeCloseTo(0, 9);
    for (let k = 0; k < BLADES; k++) {
      const a = (2 * Math.PI * k) / BLADES;
      expect(polygonSdf(r * Math.cos(a), r * Math.sin(a), BLADES, r)).toBeCloseTo(0, 9);
    }
    // The middle of an edge, at the inradius, is on the outline too.
    expect(polygonSdf(r * Math.cos(half) * Math.cos(half), r * Math.cos(half) * Math.sin(half), BLADES, r)).toBeCloseTo(0, 9);
  });

  it("is negative inside, positive outside", () => {
    expect(polygonSdf(0, 0, BLADES, r)).toBeCloseTo(-r * Math.cos(half), 9);
    expect(polygonSdf(0.9, 0.1, BLADES, r)).toBeGreaterThan(0);
  });

  it("runs the seams on from each corner, outside the opening only", () => {
    // Continue edge 0 (corner 0 to corner 1) past corner 1.
    const c0 = { x: r, y: 0 };
    const c1 = { x: r * Math.cos(2 * half), y: r * Math.sin(2 * half) };
    const beyond = { x: c1.x + (c1.x - c0.x) * 0.6, y: c1.y + (c1.y - c0.y) * 0.6 };
    expect(seamDistance(beyond.x, beyond.y, BLADES, r)).toBeCloseTo(0, 9);
    // Inside the opening there is no seam to be near.
    expect(seamDistance(0, 0, BLADES, r)).toBeGreaterThan(0.1);
  });
});

describe("ascii lens: exposure", () => {
  it("spans f/1.4 wide open to f/16 stopped down, and darkens as it closes", () => {
    expect(fNumber(OPEN)).toBeCloseTo(1.4, 6);
    expect(fNumber(SHUT)).toBeCloseTo(16, 6);
    let last = 0;
    for (let a = OPEN; a >= SHUT; a -= 0.01) {
      const f = fNumber(a);
      expect(f).toBeGreaterThanOrEqual(last);
      last = f;
    }
  });

  it("labels the nearest full stop, measured in stops", () => {
    expect(stopLabel(1.5)).toBe("f/1.4");
    expect(stopLabel(3.3)).toBe("f/2.8");
    expect(stopLabel(3.5)).toBe("f/4");
    expect(stopLabel(15)).toBe("f/16");
  });
});

describe("ascii lens: characters", () => {
  it("maps brightness onto the ramp", () => {
    expect(glyph(0)).toBe(" ");
    expect(glyph(1)).toBe("@");
    expect(glyph(2)).toBe("@");
    expect(RAMP.includes(glyph(0.5))).toBe(true);
  });

  it("points focus-ring grooves at the centre and outlines along the circle", () => {
    expect(radialChar(-Math.PI / 2)).toBe("|"); // top
    expect(radialChar(0)).toBe("-"); // right
    expect(radialChar(Math.PI / 4)).toBe("\\"); // down and right, y down
    expect(radialChar((3 * Math.PI) / 4)).toBe("/");
    expect(tangentChar(-Math.PI / 2)).toBe("-");
    expect(tangentChar(0)).toBe("|");
  });

  it("hashes cells stably into 0..1", () => {
    expect(hash2(3, 4)).toBe(hash2(3, 4));
    expect(hash2(3, 4)).not.toBe(hash2(4, 3));
    for (let i = 0; i < 200; i++) {
      const h = hash2(i, i * 7 + 1);
      expect(h).toBeGreaterThanOrEqual(0);
      expect(h).toBeLessThan(1);
    }
  });
});

describe("ascii lens: shading", () => {
  const frame = { R: 200, aperture: 0.5, iris: 0, ring: 0, light: { x: 0, y: 0 } };

  it("draws nothing outside the lens", () => {
    expect(shadeLens(201, 0, frame, 15)).toEqual({ bright: 0, dim: 0, red: 0 });
  });

  it("puts the highlight in the middle when the light is head-on, and moves it toward the light", () => {
    expect(shadeLens(0, 0, frame, 15).bright).toBeGreaterThan(0.9);
    const lit = { ...frame, light: { x: -1.5, y: 0 } };
    const toward = shadeLens(-0.48 * 0.68 * 200, 0, lit, 15).bright;
    const away = shadeLens(0.48 * 0.68 * 200, 0, lit, 15).bright;
    expect(toward).toBeGreaterThan(away);
  });

  it("lights the focus ring on the side that faces the light", () => {
    const lit = { ...frame, light: { x: 0, y: -1.5 } };
    // Sample around the grip near the top and the bottom and compare the ink.
    const ink = (y: number) => {
      let total = 0;
      for (let x = -40; x <= 40; x += 2) {
        const k = shadeLens(x, y, lit, 15);
        total += k.bright + k.dim;
      }
      return total;
    };
    expect(ink(-194)).toBeGreaterThan(ink(194));
  });
});
