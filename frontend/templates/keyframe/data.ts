import type { PortfolioProject } from "@backend/db/types";
import type { SiteData } from "../types";
import { embedFor, ratioOf } from "../shared";
import { shapeOf, type Shape } from "./layout";

/** A project as the work grid, the index and the reel see it. */
export type WorkItem = {
  id: string;
  href: string;
  /** Position in the editor's own order, from 1; it stays the same when the grid is filtered. */
  n: number;
  title: string;
  client: string | null;
  category: string | null;
  year: number | null;
  role: string | null;
  ratio: number;
  shape: Shape;
  featured: boolean;
  thumb: string | null;
  /** A direct video file (an upload or an .mp4 link): it can play silently in the grid, the index and the reel. */
  video: string | null;
};

export function workItems(site: SiteData): WorkItem[] {
  return site.projects.map((p, i) => {
    const em = embedFor(p.video_url);
    const ratio = ratioOf(p);
    return {
      id: p.id,
      href: `${site.base}/work/${p.id}`,
      n: i + 1,
      title: p.title,
      client: p.client_name?.trim() || null,
      category: p.category?.trim() || null,
      year: p.year,
      role: p.role,
      ratio,
      shape: shapeOf(ratio),
      featured: p.featured,
      // No still of its own: YouTube's poster, so a linked piece never shows an empty frame.
      thumb: p.thumbnail_url ?? (em?.kind === "iframe" ? youtubePoster(em.src) : null),
      video: em?.kind === "video" ? em.src : null,
    };
  });
}

export const pad = (n: number) => String(n).padStart(2, "0");

/** "Nike · Motion design, 2026", leaving out what's missing. */
export function caption(i: Pick<WorkItem, "client" | "category" | "year">) {
  const tail = [i.category, i.year].filter(Boolean).join(", ");
  return [i.client, tail].filter(Boolean).join(" · ");
}

/** The categories for the filter sentence, most used first; none unless there are at least two. */
export function categories(items: WorkItem[]) {
  const seen = new Map<string, { key: string; label: string; count: number; first: number }>();
  items.forEach((it, i) => {
    if (!it.category) return;
    const key = it.category.toLowerCase();
    const c = seen.get(key);
    if (c) c.count++;
    else seen.set(key, { key, label: it.category, count: 1, first: i });
  });
  const list = [...seen.values()].sort((a, b) => b.count - a.count || a.first - b.first);
  return list.length > 1 ? list.map(({ key, label, count }) => ({ key, label, count })) : [];
}

/** Clients read from the projects, newest work first, each named once. */
export function clientsOf(projects: Pick<PortfolioProject, "client_name" | "year">[], max = 12) {
  const order = projects.map((p, i) => ({ p, i })).sort((a, b) => (b.p.year ?? -Infinity) - (a.p.year ?? -Infinity) || a.i - b.i);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const { p } of order) {
    const name = p.client_name?.trim();
    if (!name || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    out.push(name);
    if (out.length === max) break;
  }
  return out;
}

/** YouTube's own poster for an embed, when the reel is on YouTube. */
export function youtubePoster(src: string) {
  const id = src.match(/\/embed\/([\w-]{6,})/)?.[1];
  return id ? `https://i.ytimg.com/vi/${id}/maxresdefault.jpg` : null;
}

export type Embed = { kind: "iframe" | "video"; src: string };
export type ReelPlan =
  /** The editor's own videos cut together, muted; `full` is the showreel to swap in with sound. */
  | { kind: "cut"; shots: WorkItem[]; full: Embed | null }
  /** Only a showreel link: its poster until the visitor presses play. */
  | { kind: "poster"; full: Embed; poster: string | null };

/**
 * What the reel shows. A showreel link plus uploaded videos: a muted cut of
 * the uploads, with the showreel one click away. A link alone: its poster.
 * Two or more uploads and no link: the cut. Otherwise no reel at all.
 */
export function reelPlan(showreel: string | null | undefined, items: WorkItem[]): ReelPlan | null {
  const full = embedFor(showreel);
  const files = items.filter((i) => i.video).slice(0, 8);
  if (full && files.length >= 1) return { kind: "cut", shots: files, full };
  if (full) {
    const still = items.find((i) => i.featured && i.thumb) ?? items.find((i) => i.thumb);
    return { kind: "poster", full, poster: (full.kind === "iframe" ? youtubePoster(full.src) : null) ?? still?.thumb ?? null };
  }
  if (files.length >= 2) return { kind: "cut", shots: files, full: null };
  return null;
}
