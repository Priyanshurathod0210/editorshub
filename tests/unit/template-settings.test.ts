import { describe, expect, it } from "vitest";
import { COLOR_GROUP, applyColors, contrast, defaults, reader, resolveSettings, safeLink, sanitize, type Group } from "@/templates/settings";
import { TEMPLATES, resolveTheme, settingsFor } from "@/templates/registry";

const G: Group[] = [
  {
    key: "a",
    title: "A",
    fields: [
      { kind: "text", key: "title", label: "Title", default: "Hello", max: 10 },
      { kind: "text", key: "body", label: "Body", default: "", max: 40, lines: 3 },
      { kind: "toggle", key: "show", label: "Show", default: true },
      { kind: "select", key: "mode", label: "Mode", default: "day", options: [{ value: "day", label: "Day" }, { value: "night", label: "Night" }] },
      { kind: "image", key: "photo", label: "Photo", default: "/templates/x.webp" },
      { kind: "images", key: "gallery", label: "Gallery", default: [], max: 2 },
      { kind: "video", key: "clip", label: "Clip", default: null },
      {
        kind: "list",
        key: "quotes",
        label: "Quotes",
        item: "Quote",
        max: 2,
        default: [],
        fields: [
          { kind: "text", key: "q", label: "Quote", default: "", max: 20 },
          { kind: "image", key: "face", label: "Face", default: null },
        ],
      },
    ],
  },
  COLOR_GROUP,
];

describe("template settings", () => {
  it("fills every field with its default", () => {
    const d = defaults(G);
    expect(d.title).toBe("Hello");
    expect(d.show).toBe(true);
    expect(d.color_bg).toBeNull();
    expect(d.quotes).toEqual([]);
  });

  it("keeps only what the schema allows", () => {
    const s = sanitize(G, { title: "Hi", nope: "x", __proto__: { evil: 1 }, show: "yes", mode: "noon", color_fg: "#AABBCC", color_bg: "red" });
    expect(s).toEqual({ title: "Hi", color_fg: "#aabbcc" });
    expect(sanitize(G, null)).toEqual({});
    expect(sanitize(G, ["title"])).toEqual({});
  });

  it("cuts text to its limit by characters and keeps newlines only where allowed", () => {
    const s = sanitize(G, { title: "  🎬🎬🎬🎬🎬🎬🎬🎬🎬🎬🎬🎬 ", body: "one\r\n\ntwo\u0007" });
    expect([...(s.title as string)]).toHaveLength(10);
    expect(s.body).toBe("one\n\ntwo");
    expect(sanitize(G, { title: "a\nb" }).title).toBe("a b");
  });

  it("accepts http(s) and the app's own files, nothing else", () => {
    expect(safeLink("https://cdn.example.com/a.jpg")).toBe("https://cdn.example.com/a.jpg");
    expect(safeLink("/templates/a.webp")).toBe("/templates/a.webp");
    for (const bad of ["javascript:alert(1)", "data:image/png;base64,AA", "//evil.com/a.png", "/\\evil.com", "/a b.png", "/a\".png"]) expect(safeLink(bad)).toBeNull();
    const s = sanitize(G, { photo: "javascript:alert(1)", gallery: ["https://x.io/1.jpg", "nope", "https://x.io/2.jpg", "https://x.io/3.jpg"], clip: "" });
    expect(s.photo).toBeUndefined();
    expect(s.gallery).toEqual(["https://x.io/1.jpg", "https://x.io/2.jpg"]);
    expect(s.clip).toBeNull();
  });

  it("an emptied picture stays empty instead of falling back to the default", () => {
    expect(resolveSettings(G, { photo: null }).photo).toBeNull();
    expect(resolveSettings(G, {}).photo).toBe("/templates/x.webp");
  });

  it("cleans each list item and caps the list", () => {
    const s = sanitize(G, { quotes: [{ q: "Great cut", face: "ftp://x" }, "junk", { q: 3 }, { q: "too many" }] });
    expect(s.quotes).toEqual([
      { q: "Great cut", face: null },
      { q: "", face: null },
    ]);
  });

  it("reads values safely whatever was stored", () => {
    const r = reader({ a: "x", b: true, c: ["u", 3 as unknown as string], d: [{ k: "v" }, "z" as unknown as never] });
    expect(r.text("a")).toBe("x");
    expect(r.text("b")).toBe("");
    expect(r.on("b")).toBe(true);
    expect(r.on("a")).toBe(false);
    expect(r.links("c")).toEqual(["u"]);
    expect(r.list("d")).toEqual([{ k: "v" }]);
    expect(r.link("missing")).toBeNull();
  });
});

describe("custom colours", () => {
  const p = { key: "p", name: "P", bg: "#000000", fg: "#ffffff", accent: "#ff0000", muted: "#808080", line: "#ffffff" };

  it("leaves the palette alone when nothing is set", () => {
    expect(applyColors(p, {})).toBe(p);
  });

  it("keeps muted and line in the same place between background and text", () => {
    const out = applyColors(p, { color_bg: "#ffffff", color_fg: "#000000" });
    expect(out.bg).toBe("#ffffff");
    expect(out.muted).toBe("#7f7f7f");
    // A palette that draws its rules in the text colour still does.
    expect(out.line).toBe("#000000");
    expect(applyColors(p, { color_accent: "#00ff00" })).toMatchObject({ accent: "#00ff00", muted: "#808080" });
  });

  it("measures contrast", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 0);
    expect(contrast("#777777", "#777777")).toBe(1);
  });
});

describe("every template's schema", () => {
  for (const t of TEMPLATES) {
    it(`${t.key} has unique keys and defaults its own sanitizer keeps`, () => {
      const groups = settingsFor(t);
      const keys = groups.flatMap((g) => g.fields.map((f) => f.key));
      expect(new Set(keys).size).toBe(keys.length);
      const d = defaults(groups);
      expect(sanitize(groups, d)).toEqual(d);
      for (const g of groups) for (const f of g.fields) if (f.kind === "text") expect([...f.default].length).toBeLessThanOrEqual(f.max);
    });
  }

  it("resolveTheme hands templates their settings and recoloured palette", () => {
    const { settings, palette } = resolveTheme("timecode", { palette: "ember" }, { nav_cta: "Hire me", color_accent: "#123456" });
    expect(settings.nav_cta).toBe("Hire me");
    expect(settings.nav_work).toBe("Work");
    expect(palette.accent).toBe("#123456");
  });
});
