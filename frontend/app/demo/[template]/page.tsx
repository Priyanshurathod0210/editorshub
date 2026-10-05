import { notFound } from "next/navigation";
import Link from "next/link";
import { templateModule } from "@/templates";
import { TEMPLATES } from "@/templates/registry";
import { allFontVars } from "@/templates/fonts";
import { demoSite } from "@/templates/demo-data";

export const metadata = { robots: { index: false } };

export function generateStaticParams() {
  return TEMPLATES.map((t) => ({ template: t.key }));
}

/** Public template gallery with clearly labelled sample content. */
export default async function Demo({ params, searchParams }: PageProps<"/demo/[template]">) {
  const { template } = await params;
  const sp = await searchParams;
  const meta = TEMPLATES.find((t) => t.key === template);
  if (!meta) notFound();
  const site = demoSite(template, typeof sp.palette === "string" ? sp.palette : undefined, typeof sp.display === "string" ? sp.display : undefined);
  const T = templateModule(template);
  // ?embed=1: the landing page shows the sample live inside its film strip, without the gallery bar.
  const embed = sp.embed === "1";
  return (
    <div data-site className={allFontVars}>
      {!embed && (
      <div className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 flex-wrap items-center gap-3 rounded-[10px] bg-black px-4 py-2.5 text-[13px] text-white shadow-lg">
        <span className="opacity-70">Sample site ·</span>
        <strong>{meta.name}</strong>
        {meta.palettes.map((p) => (
          <Link key={p.key} href={`?palette=${p.key}${sp.display ? `&display=${sp.display}` : ""}`} title={p.name} className="h-4 w-4 rounded-full border border-white/40" style={{ background: p.accent }} />
        ))}
        {meta.displays.map((d) => (
          <Link key={d.key} href={`?display=${d.key}${sp.palette ? `&palette=${sp.palette}` : ""}`} className="opacity-80 hover:opacity-100">
            {d.name}
          </Link>
        ))}
        <Link href="/signup" className="rounded-[6px] bg-white px-2.5 py-1 font-medium text-black">
          Use this
        </Link>
      </div>
      )}
      <T.Home site={site} />
    </div>
  );
}
