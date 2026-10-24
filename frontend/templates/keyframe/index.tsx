import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import type { SiteData } from "../types";
import { DISPLAY_VAR } from "../fonts";
import { ContactForm } from "../site-forms";
import { embedFor, ratioOf } from "../shared";
import { NAME_MAX, fitName } from "./ident";
import { textEm } from "./metrics";
import { clientsOf, pad, reelPlan, workItems, youtubePoster } from "./data";
import { shapeOf } from "./layout";
import { KfHeader, KfTiming } from "./chrome";
import { KfName } from "./name";
import { KfReel } from "./reel";
import { KfNext, KfWork, MediaMorph, TitleMorph } from "./work";
import { KfPlayer } from "./player";
import { KfCopy, KfQuotes } from "./bits";
import { Rail } from "./rail";
import { reader } from "../settings";
import "./keyframe.css";

/**
 * KEYFRAME, for motion designers: the page holds still so the work can move.
 *
 * A keyframe is a still that defines all the motion around it, and the
 * template is built the same way. The page is quiet: a paper ground, one
 * type family, one twelve column grid with a label rail, five type sizes.
 * The only things that move are the work and whatever the visitor touches,
 * and all of it runs on one frame clock (24 fps) and one curve the visitor
 * can change from the footer. The one gesture nobody asked for: the name
 * resolves once, at a constant width, then docks into the header as the
 * page scrolls. Design notes: docs/DECISIONS.md D-39.
 */

/** Title-size letter spacing in em per character for each face, shared by the CSS and the email fit. */
const TITLE_TRACK: Record<string, number> = { archivo: -0.025, bodoni: -0.01 };

function vars(site: SiteData): CSSProperties {
  const p = site.palette;
  return {
    ["--bg" as string]: p.bg,
    ["--fg" as string]: p.fg,
    ["--accent" as string]: p.accent,
    ["--muted" as string]: p.muted,
    ["--line" as string]: p.line,
    ["--display" as string]: DISPLAY_VAR[site.display.key] ?? DISPLAY_VAR.archivo,
  };
}

function Shell({ site, home = false, children }: { site: SiteData; home?: boolean; children: ReactNode }) {
  const e = site.editor;
  const c = e.content ?? {};
  const s = reader(site.settings);
  const b = site.base;
  const links = [
    ...(site.projects.length > 0 ? [{ href: `${b}/#work`, label: s.text("nav_work") }] : []),
    ...(hasAbout(site) ? [{ href: `${b}/#about`, label: s.text("nav_about") }] : []),
    { href: `${b}/#contact`, label: s.text("nav_contact") },
    ...(e.shop_enabled && site.products.length > 0 ? [{ href: `${b}/shop`, label: "Shop" }] : []),
  ].filter((l) => l.label);
  const socials = (c.socials ?? []).filter((s) => s.url);
  return (
    <div className={`tpl-kf kf-d-${site.display.key}${home ? " kf-home" : ""}`} style={vars(site)} id="top">
      <KfHeader name={e.display_name} home={b || "/"} location={e.location} availability={c.availability} links={links} email={e.contact_email} socials={socials} />
      <main className="kf-main">{children}</main>
      <footer className="kf-foot kf-g">
        <span className="kf-foot-c">
          © {new Date().getFullYear()} {e.display_name}
        </span>
        {s.on("show_timing") && <KfTiming />}
        {s.text("top_label") && (
          <a href="#top" className="kf-foot-top">
            {s.text("top_label")}
          </a>
        )}
      </footer>
    </div>
  );
}

/** The About section's credit columns, each left out when empty. Clients are read from the projects. */
function credits(site: SiteData) {
  const c = site.editor.content ?? {};
  const r = reader(site.settings);
  const cols: { label: string; items: string[] }[] = [
    { label: r.text("services_label"), items: (c.services ?? []).map((s) => s.title.trim()).filter(Boolean) },
    { label: r.text("clients_label"), items: r.on("show_clients") ? clientsOf(site.projects) : [] },
    { label: r.text("tools_label"), items: (c.tools ?? []).map((t) => t.trim()).filter(Boolean) },
    { label: r.text("stats_label"), items: (c.stats ?? []).filter((s) => s.value || s.label).map((s) => [s.value, s.label].filter(Boolean).join(" ")) },
  ];
  return cols.filter((col) => col.items.length > 0);
}

/** The About portrait: the one set for Keyframe, else the profile photo. */
const portraitOf = (site: SiteData) => reader(site.settings).link("about_photo") ?? site.editor.avatar_url;

function hasAbout(site: SiteData) {
  const e = site.editor;
  const s = reader(site.settings);
  if (!s.on("show_about")) return false;
  return !!(e.bio?.trim() || portraitOf(site) || credits(site).length || (e.content?.process ?? []).length || (s.on("show_quotes") && site.testimonials.length));
}

const paragraphs = (t: string | null | undefined) =>
  (t ?? "")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

export function Home({ site }: { site: SiteData }) {
  const e = site.editor;
  const c = e.content ?? {};
  const s = reader(site.settings);
  const face = site.display.key;
  const items = workItems(site);
  const plan = s.on("show_reel") ? reelPlan(c.showreel_url, items) : null;
  const portrait = portraitOf(site);
  const fit = fitName(e.display_name, face);
  const cols = credits(site);
  const process = (c.process ?? []).filter((s) => s.title?.trim());
  const bio = paragraphs(e.bio);
  const email = e.contact_email?.trim() || null;
  const socials = (c.socials ?? []).filter((s) => s.url);

  return (
    <Shell site={site} home>
      <section className="kf-hero kf-g" style={{ ["--kf-n1" as string]: fit.one.toFixed(4), ...(fit.two ? { ["--kf-n2" as string]: fit.two.em.toFixed(4) } : {}) }}>
        {fit.two && fit.breakBelow && (
          // The break into two lines is a single column width, known on the server for this name. Two lines
          // are also held to 21svh, so the column must be narrow against the screen height too (the svh bound).
          <style>{`@container kf-hero (max-width: ${fit.breakBelow}px) and (max-width: ${((21 * fit.one) / (1.35 * 0.985)).toFixed(1)}svh) { .tpl-kf .kf-name.kf-2 { font-size: min(${NAME_MAX}px, 21svh, calc(100cqw * 0.985 / var(--kf-n2))); } .tpl-kf .kf-name.kf-2 .kf-l { display: block; } }`}</style>
        )}
        <KfName name={e.display_name} lines={fit.two?.lines ?? null} face={face} />
        {s.on("show_lede") && e.headline?.trim() && <p className="kf-lede">{e.headline.trim()}</p>}
      </section>

      {plan && (
        <section id="reel" className="kf-sec kf-g">
          <Rail title={s.text("reel_title")} meta={new Date().getFullYear()} />
          <div className="kf-body">
            <KfReel plan={plan} title={`${e.display_name}, showreel`} />
          </div>
        </section>
      )}

      {items.length > 0 && <KfWork items={items} opener={!plan} title={s.text("work_title")} filters={s.on("show_filters")} />}

      {hasAbout(site) && (
        <section id="about" className="kf-sec kf-g">
          <Rail title={s.text("about_title")} />
          <div className={`kf-body kf-about${portrait ? "" : " kf-no-portrait"}`}>
            {portrait && (
              <figure className="kf-portrait">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={portrait} alt={e.display_name} loading="lazy" decoding="async" />
              </figure>
            )}
            {bio.length > 0 && (
              <div className="kf-bio">
                {bio.map((p, i) => (
                  <p key={i} className={i === 0 ? "kf-lead" : undefined}>
                    {p}
                  </p>
                ))}
              </div>
            )}
            {cols.length > 0 && (
              <dl className="kf-credits">
                {cols.map((col) => (
                  <div key={col.label}>
                    <dt>{col.label}</dt>
                    {col.items.map((it) => (
                      <dd key={it}>{it}</dd>
                    ))}
                  </div>
                ))}
              </dl>
            )}
            {process.length > 0 && (
              <div className="kf-process">
                {s.text("process_label") && <h3 className="kf-micro">{s.text("process_label")}</h3>}
                <ol>
                  {process.map((s, i) => (
                    <li key={i}>
                      <span className="kf-num kf-mu">{i + 1}</span>
                      <span className="kf-process-t">{s.title}</span>
                      {s.body && <span className="kf-micro kf-mu">{s.body}</span>}
                    </li>
                  ))}
                </ol>
              </div>
            )}
            {s.on("show_quotes") && site.testimonials.length > 0 && <KfQuotes quotes={site.testimonials.map((t) => ({ id: t.id, quote: t.quote, author: t.author, role: t.role }))} />}
          </div>
        </section>
      )}

      <section id="contact" className="kf-sec kf-g">
        <Rail title={s.text("contact_title")} />
        <div className={`kf-body kf-contact${email ? "" : " kf-no-mail"}`}>
          {email && (
            <div className="kf-mail-row" style={{ ["--kf-em" as string]: textEm(email, face, TITLE_TRACK[face] ?? 0).toFixed(4) }}>
              <a href={`mailto:${email}`} className="kf-mail">
                {email}
              </a>
              <KfCopy text={email} />
            </div>
          )}
          {(c.availability || e.location || socials.length > 0) && (
            <div className="kf-facts">
              {c.availability && (
                <p>
                  <i className="kf-dot" aria-hidden="true" />
                  {c.availability}
                </p>
              )}
              {e.location && <p className="kf-mu">{e.location}</p>}
              {socials.length > 0 && (
                <ul>
                  {socials.map((s) => (
                    <li key={s.url}>
                      <a href={s.url} target="_blank" rel="noreferrer" className="kf-link">
                        {s.label}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {s.on("show_form") && (
            <div className="kf-form">
              <ContactForm editorId={e.id} />
            </div>
          )}
        </div>
      </section>
    </Shell>
  );
}

/**
 * A project page. The layout follows the piece's ratio: wide and landscape
 * work takes the full content width with the words below; square and
 * vertical work sits in four or five columns with the words held beside it.
 * Its media and title carry the same names as the tile it was opened from,
 * so the tile morphs into the page and back.
 */
export function Project({ site, project, next }: { site: SiteData; project: SiteData["projects"][number]; next: SiteData["projects"][number] | null }) {
  const items = workItems(site);
  const i = items.findIndex((p) => p.id === project.id);
  // With one project the routes hand back the page itself as next: no link to here, no second pair of morph names.
  const nextItem = next && next.id !== project.id ? items.find((p) => p.id === next.id) : null;
  const embed = embedFor(project.video_url);
  const ratio = ratioOf(project);
  const shape = shapeOf(ratio);
  const side = shape === "square" || shape === "tall";
  const poster = project.thumbnail_url ?? (embed?.kind === "iframe" ? youtubePoster(embed.src) : null);
  const line: [string, string | number | null][] = [
    ["Client", project.client_name?.trim() || null],
    ["Role", project.role?.trim() || null],
    ["Year", project.year],
    ["Type", project.category?.trim() || null],
  ];
  const [lead, ...rest] = paragraphs(project.description);
  const s = reader(site.settings);
  return (
    <Shell site={site}>
      <article className={`kf-proj kf-proj-${side ? "side" : "full"} kf-shape-${shape}`}>
        <header className="kf-sec kf-g kf-proj-head">
          <div className="kf-rail">
            <Link href={`${site.base}/#work`} className="kf-rail-t kf-link">
              {s.text("all_work_label") || "All work"}
            </Link>
            {i >= 0 && (
              <span className="kf-mu">
                {pad(i + 1)} / {pad(items.length)}
              </span>
            )}
          </div>
          <div className="kf-body">
            <TitleMorph id={project.id}>
              <h1 className="kf-title">{project.title}</h1>
            </TitleMorph>
            {line.some(([, v]) => v) && (
              <dl className="kf-line">
                {line
                  .filter(([, v]) => v)
                  .map(([k, v]) => (
                    <div key={k}>
                      <dt>{k}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
              </dl>
            )}
          </div>
        </header>
        <div className="kf-g kf-proj-main">
          <div className="kf-proj-media">
            <MediaMorph id={project.id}>
              <div className="kf-proj-frame">
                <KfPlayer embed={embed} poster={poster} title={project.title} ratio={ratio} />
              </div>
            </MediaMorph>
          </div>
          {lead && (
            <div className="kf-proj-text">
              <p className="kf-lead">{lead}</p>
              {rest.map((p, k) => (
                <p key={k}>{p}</p>
              ))}
            </div>
          )}
        </div>
        {nextItem && <KfNext item={nextItem} />}
      </article>
    </Shell>
  );
}

/** Shop, legal and other pages: the page title in the rail, the content in columns 3 to 12. */
export function Frame({ site, children, title }: { site: SiteData; children: ReactNode; title?: string }) {
  return (
    <Shell site={site}>
      <section className="kf-sec kf-g kf-frame-sec">
        <div className="kf-rail">{title && <h1 className="kf-rail-t">{title}</h1>}</div>
        <div className="kf-body kf-page">{children}</div>
      </section>
    </Shell>
  );
}
