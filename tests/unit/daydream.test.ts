import { describe, expect, it } from "vitest";
import { project, quadTransform, type Quad } from "@/templates/daydream/geometry";

describe("Daydream screen geometry", () => {
  const q: Quad = [
    [100, 50],
    [420, 70],
    [400, 300],
    [130, 280],
  ];

  it("sends the element's corners to the quad's corners", () => {
    const corners: [number, number][] = [
      [0, 0],
      [1440, 0],
      [1440, 900],
      [0, 900],
    ];
    corners.forEach(([x, y], i) => {
      const [px, py] = project(1440, 900, q, x, y);
      expect(px).toBeCloseTo(q[i][0], 6);
      expect(py).toBeCloseTo(q[i][1], 6);
    });
  });

  it("is the identity for the element's own rectangle", () => {
    const m = quadTransform(1440, 900, [
      [0, 0],
      [1440, 0],
      [1440, 900],
      [0, 900],
    ]);
    expect(m).toBe("matrix3d(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1)");
  });
});

describe("daydream case stories", () => {
  it("splits an opening from the beats", async () => {
    const { story } = await import("@/templates/daydream/rich");
    const s = story("Opening line.\n\n## First beat\nOne.\nStill one.\n\nTwo.\n\n## Second beat\nThree.");
    expect(s.lede).toEqual(["Opening line."]);
    expect(s.beats).toEqual([
      { head: "First beat", body: ["One. Still one.", "Two."] },
      { head: "Second beat", body: ["Three."] },
    ]);
  });
  it("reads a description without beats as all opening", async () => {
    const { story } = await import("@/templates/daydream/rich");
    expect(story("Just words.\n\nMore words.")).toEqual({ lede: ["Just words.", "More words."], beats: [] });
    expect(story(null)).toEqual({ lede: [], beats: [] });
  });
});

describe("daydream settings", () => {
  it("fills every default and keeps the sample under the limits", async () => {
    const { resolveSettings } = await import("@/templates/settings");
    const { settingsFor, getTemplate } = await import("@/templates/registry");
    const { DAYDREAM_SETTINGS_SAMPLE } = await import("@/templates/daydream/sample");
    const t = getTemplate("daydream");
    expect(t.key).toBe("daydream");
    const s = resolveSettings(settingsFor(t), DAYDREAM_SETTINGS_SAMPLE);
    expect(s.hero_intro).toBe(DAYDREAM_SETTINGS_SAMPLE.hero_intro);
    expect(s.show_form).toBe(false);
    expect(Array.isArray(s.milestones) && s.milestones.length).toBe(5);
  });
});
