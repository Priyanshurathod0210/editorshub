import type { Metadata } from "next";
import { allFontVars } from "@/templates/fonts";
import { loadSite } from "@/server/site";

export async function generateMetadata({ params }: LayoutProps<"/s/[site]">): Promise<Metadata> {
  const { site } = await params;
  const s = await loadSite(site);
  if (!s || "paused" in s) return { title: "Not found", robots: { index: false } };
  const e = s.editor;
  const og = s.projects.find((p) => p.featured && p.thumbnail_url)?.thumbnail_url ?? s.projects.find((p) => p.thumbnail_url)?.thumbnail_url ?? e.avatar_url;
  return {
    title: { absolute: `${e.display_name} · ${e.headline ?? "Editor"}` },
    description: e.bio?.slice(0, 160) ?? e.headline ?? undefined,
    openGraph: { title: e.display_name, description: e.headline ?? undefined, images: og ? [og] : undefined },
  };
}

export default function SiteLayout({ children }: LayoutProps<"/s/[site]">) {
  return <div data-site className={allFontVars}>{children}</div>;
}
