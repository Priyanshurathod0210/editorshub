import { describe, expect, it } from "vitest";
import { outerReach, shadowReach } from "@/lib/glass/overflow";
import { fuzzy } from "@/lib/fuzzy";

describe("glass ink overflow", () => {
  it("measures how far outer shadows reach past the left and top edges", () => {
    // Measured in Chromium: this shadow shifted a backdrop url() filter by 100px right and 60px down.
    expect(shadowReach("rgba(0, 0, 0, 0.85) 0px 40px 80px -20px")).toEqual({ left: 100, top: 60 });
    expect(shadowReach("rgba(0, 0, 0, 0.5) 0px 8px 24px 0px")).toEqual({ left: 36, top: 28 });
  });

  it("ignores inset shadows and keeps the largest outer one", () => {
    const list = "rgba(255, 255, 255, 0.07) 0px 0px 0px 1px inset, rgba(0, 0, 0, 0.35) 0px -1px 0px 0px inset, rgba(0, 0, 0, 0.75) 0px 18px 40px -18px";
    expect(shadowReach(list)).toEqual({ left: 42, top: 24 });
    expect(shadowReach("rgba(255, 255, 255, 0.07) 0px 0px 0px 1px inset")).toEqual({ left: 0, top: 0 });
    expect(shadowReach("none")).toEqual({ left: 0, top: 0 });
  });

  it("does not read numbers inside colour functions as lengths", () => {
    expect(shadowReach("color(srgb 0.5 0.2 0.1 / 0.4) 0px 0px 0px 2px")).toEqual({ left: 2, top: 2 });
    expect(shadowReach("oklab(0.5 0.1 -0.1 / 0.5) 4px 4px 0px 0px")).toEqual({ left: 0, top: 0 });
  });

  it("a shadow cast down and to the right can still reach the top-left", () => {
    expect(shadowReach("rgb(0, 0, 0) 10px 10px 20px 0px")).toEqual({ left: 20, top: 20 });
    expect(shadowReach("rgb(0, 0, 0) 40px 40px 20px 0px")).toEqual({ left: 0, top: 0 });
  });

  it("counts a visible outline", () => {
    expect(outerReach({ boxShadow: "none", outlineStyle: "solid", outlineWidth: "2px", outlineOffset: "2px" })).toEqual({ left: 4, top: 4 });
    expect(outerReach({ boxShadow: "none", outlineStyle: "none", outlineWidth: "3px", outlineOffset: "0px" })).toEqual({ left: 0, top: 0 });
    expect(outerReach({ boxShadow: "none", outlineStyle: "solid", outlineWidth: "2px", outlineOffset: "-4px" })).toEqual({ left: 0, top: 0 });
  });
});

describe("command palette matching", () => {
  it("matches subsequences in order and rejects the rest", () => {
    expect(fuzzy("acm", "Acme Films").score).toBeGreaterThan(0);
    expect(fuzzy("inv", "Invoices").hits).toEqual([0, 1, 2]);
    expect(fuzzy("xyz", "Invoices").score).toBe(-1);
    expect(fuzzy("sc", "Clients").score).toBe(-1);
  });

  it("returns highlight positions for a scattered match", () => {
    expect(fuzzy("nwd", "New delivery").hits).toEqual([0, 2, 4]);
  });

  it("ranks a prefix above a mid-word match, and a substring above a scatter", () => {
    expect(fuzzy("set", "Settings").score).toBeGreaterThan(fuzzy("set", "Reset password").score);
    expect(fuzzy("film", "Acme Films").score).toBeGreaterThan(fuzzy("film", "Final invoice for Lime Media").score);
  });

  it("an empty query matches everything equally", () => {
    expect(fuzzy("  ", "Anything")).toEqual({ score: 0, hits: [] });
  });
});
