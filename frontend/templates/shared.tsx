import type { PortfolioProject } from "@backend/db/types";

/** YouTube / Vimeo / direct file → something we can embed. */
export function embedFor(url: string | null | undefined): { kind: "iframe" | "video"; src: string } | null {
  if (!url) return null;
  try {
    const u = new URL(url);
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

export function ProjectPlayer({ project, className = "" }: { project: PortfolioProject; className?: string }) {
  const e = embedFor(project.video_url);
  const ratio = project.aspect === "9:16" ? "9/16" : project.aspect === "1:1" ? "1/1" : project.aspect === "4:5" ? "4/5" : project.aspect === "2.39:1" ? "2.39/1" : "16/9";
  if (!e) {
    return project.thumbnail_url ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={project.thumbnail_url} alt={project.title} className={className} style={{ aspectRatio: ratio, objectFit: "cover", width: "100%" }} />
    ) : null;
  }
  return e.kind === "iframe" ? (
    <iframe src={e.src} title={project.title} allow="autoplay; fullscreen; picture-in-picture" allowFullScreen className={className} style={{ aspectRatio: ratio, width: "100%", border: 0 }} />
  ) : (
    <video src={e.src} poster={project.thumbnail_url ?? undefined} controls playsInline className={className} style={{ aspectRatio: ratio, width: "100%" }} />
  );
}

export function meta(p: PortfolioProject) {
  return [p.client_name, p.category, p.year].filter(Boolean).join(" · ");
}

export { seeded } from "./motion-utils";
