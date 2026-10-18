import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { Character, characterCss } from "@/components/characters";
import type { SiteData } from "../types";
import { DISPLAY_VAR } from "../fonts";
import { ContactForm } from "../site-forms";
import { ProjectPlayer, embedFor, isTall, ratioOf } from "../shared";
import { KeyframeHero } from "./hero";
import { KfCursor, KfHeader } from "./chrome";
import { KfMontage, KfReel } from "./reel";
import { KfWork, MediaMorph, type WorkItem } from "./work";
import { KfKinetic, KfProcess, KfStat } from "./bits";
import { DEFAULT_CURVE, cssCurve } from "./ease";
import "./keyframe.css";

/**
 * KEYFRAME: the site as a composition, for motion designers.
 *
 * Motion is the product here, so the template speaks the craft's own
 * language: the name is a live comp of kinetic type, every animation runs on
 * one easing curve the visitor can bend in a working graph editor, work
 * plays as silent loops at its real aspect ratios, and the process is drawn
 * as keyframes on a value graph. Type is a variable display face whose width
 * and weight axes do the squash and stretch.
 */

const ASPECT_LABEL: Record<string, string> = { "16:9": "16:9", "9:16": "9:16", "1:1": "1:1", "4:5": "4:5", "2.39:1": "2.39:1" };

function vars(site: SiteData): CSSProperties {
  const p = site.palette;
  return {
    ["--bg" as string]: p.bg,
    ["--fg" as string]: p.fg,
    ["--accent" as string]: p.accent,
    ["--muted" as string]: p.muted,
    ["--line" as string]: p.line,
    ["--display" as string]: DISPLAY_VAR[site.display.key] ?? DISPLAY_VAR.gothic,
    ["--kf-ease" as string]: cssCurve(DEFAULT_CURVE),
  };
}

function workItems(site: SiteData): WorkItem[] {
  return site.projects.map((p) => {
    const em = embedFor(p.video_url);
    return {
      id: p.id,
      href: `${site.base}/work/${p.id}`,
      title: p.title,
      client: p.client_name,
      category: p.category,
      year: p.year,
      role: p.role,
      ratio: ratioOf(p),
      aspect: ASPECT_LABEL[p.aspect] ?? "16:9",
      thumb: p.thumbnail_url,
      video: em?.kind === "video" ? em.src : null,
    };
  });
}

/**
 * What the reel slot shows: the showreel link when it plays here; otherwise
 * the editor's own work cut into an auto reel (two pieces or more); otherwise
 * the featured piece when it has a playable video; otherwise nothing.
 */
function reelFor(site: SiteData, items: WorkItem[]) {
  const e = site.editor;
  const c = e.content ?? {};
  const year = new Date().getFullYear();
  const own = embedFor(c.showreel_url);
  if (own) return { kind: "reel" as const, source: own, poster: null, title: `${e.display_name} showreel`, label: `Reel ${year}`, ratio: 16 / 9 };
  const cut = items.filter((i) => i.thumb || i.video).slice(0, 8);
  if (cut.length >= 2) return { kind: "auto" as const, items: cut, title: `${e.display_name} · ${cut.length} pieces`, label: `Reel ${year}` };
  const f = site.projects.find((p) => p.featured);
  const fs = f ? embedFor(f.video_url) : null;
  if (f && fs) return { kind: "reel" as const, source: fs, poster: f.thumbnail_url, title: f.title, label: "Featured", ratio: ratioOf(f) };
  return null;
}

function Shell({ site, children }: { site: SiteData; children: ReactNode }) {
  const e = site.editor;
  const c = e.content ?? {};
  const b = site.base;
  const hasReel = !!reelFor(site, workItems(site));
  const links = [
    { href: `${b}/#work`, label: "Work" },
    ...(hasReel ? [{ href: `${b}/#reel`, label: "Reel" }] : []),
    { href: `${b}/#about`, label: "About" },
    ...(e.shop_enabled && site.products.length > 0 ? [{ href: `${b}/shop`, label: "Shop" }] : []),
    { href: `${b}/#contact`, label: "Contact" },
  ];
  return (
    <div className={`tpl-kf kf-d-${site.display.key}`} style={vars(site)} id="top">
      <style>{characterCss}</style>
      <KfCursor />
      <KfHeader name={e.display_name} home={b || "/"} links={links} email={e.contact_email} availability={c.availability} />
      {children}
      <footer className="kf-foot">
        <span>
          © {new Date().getFullYear()} {e.display_name}
        </span>
        <span className="kf-foot-links">
          {(c.socials ?? []).map((s) => (
            <a key={s.url} href={s.url} target="_blank" rel="noreferrer" data-cursor="Visit">
              {s.label}
            </a>
          ))}
        </span>
        <a href="#top" className="kf-foot-top" data-cursor="Top">
          Back to frame 0
        </a>
      </footer>
    </div>
  );
}

function SectionHead({ title, meta, display }: { title: string; meta?: string; display: string }) {
  return (
    <header className="kf-sh">
      <KfKinetic text={title} className="kf-sh-t" display={display} />
      {meta && <span className="kf-sh-meta">{meta}</span>}
    </header>
  );
}

export function Home({ site }: { site: SiteData }) {
  const e = site.editor;
  const c = e.content ?? {};
  const d = site.display.key;
  const projects = site.projects;
  const year = new Date().getFullYear();
  const items = workItems(site);
  const reel = reelFor(site, items);

  return (
    <Shell site={site}>
      <KeyframeHero name={e.display_name} headline={e.headline ?? "Motion designer and animator."} eyebrow={[`Comp ${year}`, ...(e.location ? [e.location] : [])]} availability={c.availability} display={d} />

      {reel && (
        <section id="reel" className="kf-reel">
          {reel.kind === "auto" ? <KfMontage items={reel.items} title={reel.title} label={reel.label} /> : <KfReel source={reel.source} poster={reel.poster} title={reel.title} label={reel.label} ratio={reel.ratio} />}
        </section>
      )}

      <section id="work" className="kf-work">
        <SectionHead title="Work" meta={`${projects.length} ${projects.length === 1 ? "piece" : "pieces"}`} display={d} />
        {projects.length === 0 ? <p className="kf-empty">Work appears here as soon as it&apos;s added.</p> : <KfWork items={items} />}
      </section>

      <section id="about" className="kf-about">
        <SectionHead title="About" display={d} />
        <div className="kf-about-grid">
          <figure className="kf-portrait">
            {e.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={e.avatar_url} alt={e.display_name} />
            ) : (
              <Character k={e.character_key} size={240} className="kf-char" />
            )}
            <figcaption>
              <span>{e.display_name}</span>
              <span>{e.location ?? "Anywhere"}</span>
            </figcaption>
          </figure>
          <div className="kf-about-text">
            <p className="kf-bio">{e.bio ?? `${e.display_name} designs and animates motion for brands, broadcast and the feed.`}</p>
            {(c.tools ?? []).length > 0 && (
              <div className="kf-fx">
                <h3>Effects stack</h3>
                <ul>
                  {(c.tools ?? []).map((t) => (
                    <li key={t}>
                      <i aria-hidden="true">fx</i>
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
        {(c.stats ?? []).length > 0 && (
          <dl className="kf-stats">
            {(c.stats ?? []).map((s) => (
              <KfStat key={s.label} value={s.value} label={s.label} />
            ))}
          </dl>
        )}
      </section>

      {(c.services ?? []).length > 0 && (
        <section className="kf-services">
          <SectionHead title="Capabilities" display={d} />
          <ul className="kf-caps">
            {(c.services ?? []).map((s, i) => (
              <li key={s.title}>
                <span className="kf-cap-n">{i + 1}</span>
                <h3>{s.title}</h3>
                <p>{s.body}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {(c.process ?? []).length > 0 && (
        <section className="kf-process">
          <SectionHead title="Process" meta={`${(c.process ?? []).length} keyframes`} display={d} />
          <KfProcess steps={c.process ?? []} />
        </section>
      )}

      {site.testimonials.length > 0 && (
        <section className="kf-notes">
          <SectionHead title="Notes" display={d} />
          <div className="kf-notes-list">
            {site.testimonials.map((t) => (
              <figure key={t.id} className="kf-note">
                <blockquote>{t.quote}</blockquote>
                <figcaption>
                  <span>{t.author}</span>
                  {t.role && <span>{t.role}</span>}
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      <section id="contact" className="kf-contact">
        <KfKinetic text="Let's make it move." className="kf-contact-h" display={d} />
        <div className="kf-contact-grid">
          <ContactForm editorId={e.id} submitLabel="Add to render queue" />
          <div className="kf-contact-side">
            {e.contact_email && (
              <a href={`mailto:${e.contact_email}`} className="kf-mail" data-cursor="Write">
                {e.contact_email}
              </a>
            )}
            {c.availability && <p className="kf-avail">{c.availability}</p>}
            <p>Replies within a day. Every project gets a private review link with frame-accurate notes.</p>
          </div>
        </div>
      </section>
    </Shell>
  );
}

export function Project({ site, project, next }: { site: SiteData; project: SiteData["projects"][number]; next: SiteData["projects"][number] | null }) {
  const d = site.display.key;
  const i = site.projects.findIndex((p) => p.id === project.id);
  const props: [string, string | number | null][] = [
    ["Client", project.client_name],
    ["Role", project.role],
    ["Type", project.category],
    ["Year", project.year],
    ["Frame", project.aspect],
  ];
  return (
    <Shell site={site}>
      <article className="kf-proj">
        <div className="kf-proj-top">
          <Link href={`${site.base}/#work`} className="kf-back" data-cursor="Back">
            ← All work
          </Link>
          {i >= 0 && (
            <span className="kf-proj-count">
              {String(i + 1).padStart(2, "0")} / {String(site.projects.length).padStart(2, "0")}
            </span>
          )}
        </div>
        <KfKinetic as="h1" text={project.title} className="kf-proj-title" display={d} />
        <dl className="kf-props">
          {props
            .filter(([, v]) => v !== null && v !== "")
            .map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
        </dl>
        <MediaMorph id={project.id}>
          <div className="kf-proj-media" data-pp-shape={isTall(ratioOf(project)) ? "tall" : "wide"} style={{ ["--pp-r" as string]: ratioOf(project) }}>
            <ProjectPlayer project={project} />
          </div>
        </MediaMorph>
        {project.description && <p className="kf-proj-body">{project.description}</p>}
        {next && (
          <Link href={`${site.base}/work/${next.id}`} className="kf-next" data-cursor="Next">
            <span className="kf-next-k">Next piece</span>
            <KfKinetic as="span" text={next.title} className="kf-next-t" display={d} />
            {next.thumbnail_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={next.thumbnail_url} alt="" className="kf-next-img" loading="lazy" />
            )}
          </Link>
        )}
      </article>
    </Shell>
  );
}

export function Frame({ site, children, title }: { site: SiteData; children: ReactNode; title?: string }) {
  return (
    <Shell site={site}>
      <div className="kf-page">
        {title && <KfKinetic as="h1" text={title} className="kf-proj-title" display={site.display.key} />}
        {children}
      </div>
    </Shell>
  );
}
