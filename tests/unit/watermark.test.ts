import { describe, it, expect } from "vitest";
import { mkdtempSync, statSync, rmSync } from "node:fs";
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
