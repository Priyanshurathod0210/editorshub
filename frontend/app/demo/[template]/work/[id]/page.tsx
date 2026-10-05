import { notFound } from "next/navigation";
import { templateModule } from "@/templates";
import { TEMPLATES } from "@/templates/registry";
import { allFontVars } from "@/templates/fonts";
import { demoSite } from "@/templates/demo-data";

export const metadata = { robots: { index: false } };

export default async function DemoProject({ params }: PageProps<"/demo/[template]/work/[id]">) {
  const { template, id } = await params;
  if (!TEMPLATES.some((t) => t.key === template)) notFound();
  const site = demoSite(template);
  const i = site.projects.findIndex((p) => p.id === id);
  if (i < 0) notFound();
  const T = templateModule(template);
  return (
    <div data-site className={allFontVars}>
      <T.Project site={site} project={site.projects[i]} next={site.projects[(i + 1) % site.projects.length]} />
    </div>
  );
}
