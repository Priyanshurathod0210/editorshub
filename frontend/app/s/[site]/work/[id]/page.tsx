import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { loadSite } from "@/server/site";
import { templateModule } from "@/templates";
import { Paused } from "../../paused";

export async function generateMetadata({ params }: PageProps<"/s/[site]/work/[id]">): Promise<Metadata> {
  const { site, id } = await params;
  const s = await loadSite(site);
  if (!s || "paused" in s) return {};
  const p = s.projects.find((x) => x.id === id);
  return p ? { title: { absolute: `${p.title} — ${s.editor.display_name}` }, openGraph: { images: p.thumbnail_url ? [p.thumbnail_url] : undefined } } : {};
}

export default async function ProjectPage({ params }: PageProps<"/s/[site]/work/[id]">) {
  const { site, id } = await params;
  const s = await loadSite(site);
  if (!s) notFound();
  if ("paused" in s) return <Paused name={s.name} />;
  const i = s.projects.findIndex((p) => p.id === id);
  if (i < 0) notFound();
  const T = templateModule(s.template.key);
  return <T.Project site={s} project={s.projects[i]} next={s.projects[(i + 1) % s.projects.length] ?? null} />;
}
