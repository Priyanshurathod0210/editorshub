import type { CSSProperties } from "react";
import type { PortfolioProject } from "@backend/db/types";
import { FileVideo } from "./file-video";

/** YouTube / Vimeo / direct file → something we can embed. */
export function embedFor(url: string | null | undefined): { kind: "iframe" | "video"; src: string } | null {
  if (!url) return null;
  try {
    // A root-relative path (a file shipped with the app, like the sample sites' videos) resolves against a dummy origin.
    const u = new URL(url, "https://local.invalid");
    const host = u.hostname.replace(/^www\./, "");
    if (host === "youtu.be") return { kind: "iframe", src: `https://www.youtube-nocookie.com/embed/${u.pathname.slice(1)}?rel=0&modestbranding=1` };
    if (host.endsWith("youtube.com")) {
      const id = u.searchParams.get("v") ?? u.pathname.split("/").filter(Boolean).pop();
      if (id) return { kind: "iframe", src: `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1` };
    }
    if (host.endsWith("vimeo.com")) {
      const id = u.pathname.split("/").filter(Boolean).find((s) => /^\d+$/.test(s));
      if (id) return { kind: "iframe", src: `https://player.vimeo.com/video/${id}?dnt=1&title=0&byline=0` };
    }
    if (/\.(mp4|webm|mov)(\?|$)/i.test(u.pathname)) return { kind: "video", src: url };
  } catch {}
  return null;
}

const RATIOS: Record<PortfolioProject["aspect"], number> = { "16:9": 16 / 9, "9:16": 9 / 16, "1:1": 1, "4:5": 4 / 5, "2.39:1": 2.39 };

/** Width over height of the project's frame, from the aspect the editor chose. */
export function ratioOf(project: Pick<PortfolioProject, "aspect">) {
  return RATIOS[project.aspect] ?? 16 / 9;
}

/** Portrait frames (9:16, 4:5) get their own layout in templates that care. */
export const isTall = (r: number) => r < 1;

/**
 * The player's box. Its width follows the column but its HEIGHT is capped
 * (--pp-max-h, default 80svh), so a vertical or wide film is always framed
 * whole inside the screen instead of growing with the page width. Templates
 * tune it with two custom properties on any ancestor:
 *   --pp-max-h  tallest the frame may be (default 80svh)
 *   --pp-align  inline margin: auto centres it (default), 0 pins it left
 * --pp-r carries the ratio; an uploaded file replaces it with its real one.
 */
export function playerStyle(r: number): CSSProperties {
  return {
    ["--pp-r" as string]: r,
    display: "block",
    aspectRatio: "var(--pp-r)",
    width: "min(100%, calc(var(--pp-max-h, 80svh) * var(--pp-r)))",
    height: "auto",
    marginInline: "var(--pp-align, auto)",
    objectFit: "contain",
    background: "#000",
    border: 0,
  };
}

export function ProjectPlayer({ project, className = "" }: { project: PortfolioProject; className?: string }) {
  const e = embedFor(project.video_url);
  const style = playerStyle(ratioOf(project));
  if (!e) {
    return project.thumbnail_url ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={project.thumbnail_url} alt={project.title} className={className} style={{ ...style, objectFit: "cover" }} />
    ) : null;
  }
  return e.kind === "iframe" ? (
    <iframe src={e.src} title={project.title} allow="autoplay; fullscreen; picture-in-picture" allowFullScreen className={className} style={style} />
  ) : (
    <FileVideo src={e.src} poster={project.thumbnail_url ?? undefined} title={project.title} className={className} style={style} />
  );
}

export function meta(p: PortfolioProject) {
  return [p.client_name, p.category, p.year].filter(Boolean).join(" · ");
}

export { seeded } from "./motion-utils";
