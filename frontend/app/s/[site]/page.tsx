import { notFound } from "next/navigation";
import { loadSite } from "@/server/site";
import { templateModule } from "@/templates";
import { Paused } from "./paused";

export default async function EditorSite({ params }: PageProps<"/s/[site]">) {
  const { site } = await params;
  const s = await loadSite(site);
  if (!s) notFound();
  if ("paused" in s) return <Paused name={s.name} />;
  const T = templateModule(s.template.key);
  return <T.Home site={s} />;
}
