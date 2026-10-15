import Link from "next/link";
import { notFound } from "next/navigation";
import { templateModule } from "@/templates";
import { TEMPLATES } from "@/templates/registry";
import { allFontVars } from "@/templates/fonts";
import { demoSite } from "@/templates/demo-data";
import { SiteBar } from "@/components/site-bar";
import { env } from "@backend/config/env";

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
      <SiteBar label="Sample site">
        <span className="pa-bar-k">Sample site</span>
        <strong>{TEMPLATES.find((t) => t.key === template)?.name}</strong>
        <span className="pa-bar-sep" aria-hidden="true" />
        <Link href={`/demo/${template}`} className="pa-bar-link">
          All work
        </Link>
        <Link href={env.earlyAccess() ? "/#early-access" : "/signup"} className="pa-bar-go">
          Use this
        </Link>
      </SiteBar>
      <T.Project site={site} project={site.projects[i]} next={site.projects[(i + 1) % site.projects.length]} />
    </div>
  );
}
