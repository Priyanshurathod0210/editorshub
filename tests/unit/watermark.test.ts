import { describe, it, expect } from "vitest";
import { mkdtempSync, statSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { FFMPEG, run, renderPreview, renderPoster, parseDuration } from "@backend/delivery/watermark";

describe("burned-in watermark render", () => {
  it("renders a 720p watermarked preview and a poster from a 1080p source", async () => {
    const dir = mkdtempSync(join(tmpdir(), "wm-test-"));
    try {
      const src = join(dir, "src.mp4");
      // 4s 1080p test pattern with a tone, stands in for an editor's export.
      await run(["-hide_banner", "-y", "-f", "lavfi", "-i", "testsrc2=size=1920x1080:rate=24:duration=4", "-f", "lavfi", "-i", "sine=frequency=440:duration=4",
        "-c:v", "libx264", "-preset", "ultrafast", "-c:a", "aac", "-shortest", src]);
      const out = join(dir, "preview.mp4");
      const { duration } = await renderPreview({ input: src, output: out, workDir: dir, clientLabel: "ACME: \"QUOTES\" & 100%", editorLabel: "O'NEIL EDITS" });
      expect(duration).toBeCloseTo(4, 0);
      expect(statSync(out).size).toBeGreaterThan(10_000);
      const probe = await run(["-hide_banner", "-i", out, "-f", "null", "-"]).catch((e) => String(e));
      expect(probe).toMatch(/1280x720/);
      expect(parseDuration(probe)).toBeCloseTo(4, 0);
      const poster = join(dir, "poster.jpg");
      await renderPoster(out, poster, 1);
      expect(statSync(poster).size).toBeGreaterThan(2_000);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 120_000);

  it("uses the bundled ffmpeg", () => {
    expect(FFMPEG).toBeTruthy();
  });
});

describe("portfolio video web copy", async () => {
  const { renderWebCopy, renderWebPoster } = await import("@backend/delivery/web-video");

  async function source(dir: string, size: string, name: string, withAudio = true) {
    const out = join(dir, name);
    await run([
      "-hide_banner", "-y", "-f", "lavfi", "-i", `testsrc2=size=${size}:rate=30:duration=2`,
      ...(withAudio ? ["-f", "lavfi", "-i", "sine=frequency=440:duration=2", "-c:a", "aac", "-shortest"] : []),
      "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv444p", out,
    ]);
    return out;
  }

  it("scales a 4K landscape export to 1080p, keeps a vertical one vertical, never upscales, and works without audio", async () => {
    const dir = mkdtempSync(join(tmpdir(), "web-test-"));
    try {
      const cases: [string, RegExp, boolean][] = [
        ["3840x2160", /1920x1080/, true],
        ["1080x1920", /1080x1920/, true],
        ["2160x3840", /1080x1920/, false],
        ["640x360", /640x360/, true],
      ];
      for (const [size, expected, audio] of cases) {
        const src = await source(dir, size, `src-${size}.mp4`, audio);
        const out = join(dir, `web-${size}.mp4`);
        const { duration } = await renderWebCopy(src, out);
        expect(duration).toBeCloseTo(2, 0);
        const probe = await run(["-hide_banner", "-i", out, "-f", "null", "-"]).catch((e) => String(e));
        expect(probe).toMatch(expected);
        expect(probe).toMatch(/h264 \(High\).*yuv420p/);
        expect(/Audio: aac/.test(probe)).toBe(audio);
        const poster = join(dir, `poster-${size}.jpg`);
        await renderWebPoster(out, poster, duration);
        expect(statSync(poster).size).toBeGreaterThan(2_000);
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 240_000);

  it("fails clearly on a file that isn't a video", async () => {
    const dir = mkdtempSync(join(tmpdir(), "web-bad-"));
    try {
      const bad = join(dir, "bad.mp4");
      writeFileSync(bad, "not a video");
      await expect(renderWebCopy(bad, join(dir, "out.mp4"))).rejects.toThrow(/Invalid data found|moov atom not found/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
