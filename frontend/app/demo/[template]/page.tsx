import { notFound } from "next/navigation";
import Link from "next/link";
import { templateModule } from "@/templates";
import { TEMPLATES } from "@/templates/registry";
import { allFontVars } from "@/templates/fonts";
import { demoSite } from "@/templates/demo-data";
import { SiteBar } from "@/components/site-bar";
import { env } from "@backend/config/env";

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
  const palette = typeof sp.palette === "string" ? sp.palette : undefined;
  const display = typeof sp.display === "string" ? sp.display : undefined;
  const site = demoSite(template, palette, display);
  const T = templateModule(template);
  // ?embed=1: the landing page shows the sample live inside its film strip, without the gallery bar.
  const embed = sp.embed === "1";
  return (
    <div data-site className={allFontVars}>
      {!embed && (
        <SiteBar label="Sample site">
          <span className="ad-bar-k">Sample site</span>
          <strong>{meta.name}</strong>
          <span className="ad-bar-sep" aria-hidden="true" />
          <span className="ad-sws">
            {meta.palettes.map((p) => {
              const on = (palette ?? meta.palettes[0].key) === p.key;
              return (
                <Link key={p.key} href={`?palette=${p.key}${display ? `&display=${display}` : ""}`} title={p.name} aria-label={`${p.name} palette`} aria-current={on ? "true" : undefined} className={`ad-sw ${on ? "is-on" : ""}`}>
                  <i style={{ background: p.accent }} />
                </Link>
              );
            })}
          </span>
          <span className="ad-faces">
            {meta.displays.map((d) => {
              const on = (display ?? meta.displays[0].key) === d.key;
              return (
                <Link key={d.key} href={`?display=${d.key}${palette ? `&palette=${palette}` : ""}`} aria-current={on ? "true" : undefined} className={`ad-face ${on ? "is-on" : ""}`}>
                  {d.name}
                </Link>
              );
            })}
          </span>
          <Link href={env.earlyAccess() ? "/#early-access" : "/signup"} className="ad-bar-go">
            Use this
          </Link>
        </SiteBar>
      )}
      <T.Home site={site} />
    </div>
  );
}
