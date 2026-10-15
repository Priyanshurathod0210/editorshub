import { describe, expect, it } from "vitest";
import { LIMITS, LimitError, charCount, clampEditor, clampProject, clip, pairsMaxLength, parsePairs, within } from "@backend/portfolio/limits";
import { demoSite } from "@/templates/demo-data";

describe("portfolio text limits", () => {
  it("counts characters the way people do", () => {
    expect(charCount("Priyanshu Rathod")).toBe(16);
    expect(charCount("🎬 cut")).toBe(5);
  });

  it("passes text within the limit and explains text over it", () => {
    expect(within("Priyanshu Rathod", LIMITS.profile.display_name, "Your name")).toBe("Priyanshu Rathod");
    const long = "x".repeat(LIMITS.profile.display_name + 3);
    expect(() => within(long, LIMITS.profile.display_name, "Your name")).toThrow(LimitError);
    expect(() => within(long, LIMITS.profile.display_name, "Your name")).toThrow("Your name can be up to 40 characters. It's 43 now, so trim 3.");
  });

  it("parses Title | text lines and names the line that is too long", () => {
    const l = LIMITS.content.services;
    expect(parsePairs("Docs | From rushes to a story\n\nAds|Cutdowns | and more", l, { list: "Services", title: "title", body: "description" })).toEqual([
      { a: "Docs", b: "From rushes to a story" },
      { a: "Ads", b: "Cutdowns | and more" },
    ]);
    const tooLong = `A | ok\nB | ${"y".repeat(l.body + 1)}`;
    expect(() => parsePairs(tooLong, l, { list: "Services", title: "title", body: "description" })).toThrow(`Services, line 2: the description can be up to ${l.body} characters (it's ${l.body + 1}).`);
    const tooMany = Array.from({ length: l.items + 1 }, (_, i) => `S${i}`).join("\n");
    expect(() => parsePairs(tooMany, l, { list: "Services", title: "title", body: "description" })).toThrow(`up to ${l.items} lines`);
    // The form's maxLength always leaves room for a full, valid list.
    const full = Array.from({ length: l.items }, () => `${"t".repeat(l.title)} | ${"b".repeat(l.body)}`).join("\n");
    expect(full.length).toBeLessThanOrEqual(pairsMaxLength(l));
  });

  it("clips old, longer text at a word with an ellipsis", () => {
    expect(clip("short", 10)).toBe("short");
    expect(clip(null, 10)).toBeNull();
    const c = clip("Documentary and commercial editor cutting stories that breathe", 30);
    expect(c).toBe("Documentary and commercial…");
    expect(charCount(c)).toBeLessThanOrEqual(30);
    expect(charCount(clip("Supercalifragilisticexpialidocious", 12))).toBe(12);
  });

  it("clamps a whole editor and project for the site, leaving short text alone", () => {
    const site = demoSite("timecode");
    expect(clampEditor(site.editor)).toEqual(site.editor);
    const e = clampEditor({
      ...site.editor,
      display_name: "A very long studio name that someone typed in full",
      bio: "word ".repeat(400),
      content: { ...site.editor.content, services: Array.from({ length: 9 }, (_, i) => ({ title: `Service ${i}`, body: "z ".repeat(200) })) },
    });
    expect(charCount(e.display_name)).toBeLessThanOrEqual(LIMITS.profile.display_name);
    expect(charCount(e.bio!)).toBeLessThanOrEqual(LIMITS.profile.bio);
    expect(e.content.services).toHaveLength(LIMITS.content.services.items);
    expect(e.content.services!.every((s) => charCount(s.body) <= LIMITS.content.services.body)).toBe(true);
    const p = clampProject({ ...site.projects[0], description: "d ".repeat(1000) });
    expect(charCount(p.description!)).toBeLessThanOrEqual(LIMITS.project.description);
  });
});
