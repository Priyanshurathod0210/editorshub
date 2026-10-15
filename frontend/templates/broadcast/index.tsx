import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { Character, characterCss } from "@/components/characters";
import type { SiteData } from "../types";
import { DISPLAY_VAR } from "../fonts";
import { ContactForm } from "../site-forms";
import { ProjectPlayer, meta } from "../shared";
import { Scrub } from "../motion";
import { FitText } from "../fit-text";
import { OnAirClock, Rundown, SplitFlap, Ticker } from "./kinetic";
import "./broadcast.css";

/**
 * BROADCAST: the site as a title sequence.
 * Oversized type, hard rules, one signal colour. SMPTE bars that shear with
 * the scroll, a split-flap name, a rundown instead of a gallery.
 */

function vars(site: SiteData): CSSProperties {
  const p = site.palette;
  return {
    ["--bg" as string]: p.bg,
    ["--fg" as string]: p.fg,
    ["--sig" as string]: p.accent,
    ["--muted" as string]: p.muted,
    ["--rule" as string]: p.line,
    ["--display" as string]: DISPLAY_VAR[site.display.key] ?? DISPLAY_VAR.grotesk,
  };
}

/** Width of a name on the flap board in em: every character cell is .66em, a space .3em. */
const flapWidth = (name: string) => [...name].reduce((n, ch) => n + (ch === " " ? 0.3 : 0.66), 0);

const BARS = ["#c0c0c0", "#c0c000", "#00c0c0", "#00c000", "#c000c0", "#c00000", "#0000c0"];

function Shell({ site, children }: { site: SiteData; children: ReactNode }) {
  const e = site.editor;
  return (
    <div className={`tpl-bc ${site.display.key === "mono" ? "bc-mono" : ""}`} style={vars(site)}>
      <style>{characterCss}</style>
      <header className="bc-bar">
        <Link href={site.base || "/"} className="bc-ch">
          <span className="bc-ch-n">CH.{String((e.slug.length * 7) % 99).padStart(2, "0")}</span> <span className="bc-ch-name">{e.display_name}</span>
        </Link>
        <nav>
          <Link href={`${site.base}/#work`}>Rundown</Link>
          <Link href={`${site.base}/#about`}>Profile</Link>
          {e.shop_enabled && site.products.length > 0 && <Link href={`${site.base}/shop`}>Shop</Link>}
          <Link href={`${site.base}/#contact`} className="bc-onair">
            <span className="bc-live-dot" /> On air
          </Link>
        </nav>
      </header>
      {children}
      <footer className="bc-foot">
        <span>© {new Date().getFullYear()} {e.display_name}</span>
        <span className="bc-foot-links">
          {(e.content.socials ?? []).map((s) => (
            <a key={s.url} href={s.url} target="_blank" rel="noreferrer">
              {s.label}
            </a>
          ))}
        </span>
        <span>Signal off.</span>
      </footer>
    </div>
  );
}

export function Home({ site }: { site: SiteData }) {
  const e = site.editor;
  const c = e.content ?? {};
  const tickerItems = [...new Set(site.projects.flatMap((p) => [p.client_name, p.title]).filter(Boolean) as string[])].slice(0, 16);

  return (
    <Shell site={site}>
      <section className="bc-hero">
        <div className="bc-hero-meta">
          <OnAirClock />
          <span>{e.location ?? "Studio"}</span>
          {c.availability && <span className="bc-avail">{c.availability}</span>}
        </div>
        <FitText className="bc-name" min={40} style={{ ["--name-em" as string]: flapWidth(e.display_name) }}>
          <SplitFlap text={e.display_name} />
        </FitText>
        <Scrub className="bc-bars">
          {BARS.map((b, i) => (
            <span key={b} style={{ background: b, ["--i" as string]: i }} />
          ))}
        </Scrub>
        <p className="bc-headline">{e.headline ?? "Editor. Cutting for broadcast, brands and the feed."}</p>
        <Ticker items={tickerItems} />
      </section>

      <section id="work" className="bc-work">
        <h2 className="bc-h">
          <span>01</span> Rundown
        </h2>
        {site.projects.length === 0 ? (
          <p className="bc-empty">Programming starts soon.</p>
        ) : (
          <Rundown
            rows={site.projects.map((p) => ({ id: p.id, href: `${site.base}/work/${p.id}`, title: p.title, client: p.client_name ?? "-", type: p.category ?? "-", year: p.year ? String(p.year).slice(2) : "-", thumb: p.thumbnail_url }))}
          />
        )}
      </section>

      <section id="about" className="bc-about">
        <h2 className="bc-h">
          <span>02</span> Profile
        </h2>
        <div className="bc-about-grid">
          <div className="bc-lower">
            <div className="bc-lower-bar">
              <strong>{e.display_name}</strong>
              <span>{e.headline ?? "Editor"}</span>
            </div>
            <div className="bc-portrait">
              {e.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={e.avatar_url} alt={e.display_name} />
              ) : (
                <Character k={e.character_key} size={200} />
              )}
            </div>
          </div>
          <Scrub className="bc-bio">
            <p>{e.bio ?? `${e.display_name} edits work that has to land in seconds and hold for minutes.`}</p>
          </Scrub>
        </div>
        {(c.stats ?? []).length > 0 && (
          <div className="bc-stats">
            {(c.stats ?? []).map((s) => (
              <div key={s.label}>
                <strong>{s.value}</strong>
                <span>{s.label}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      {(c.services ?? []).length > 0 && (
        <section className="bc-services">
          <h2 className="bc-h">
            <span>03</span> Formats
          </h2>
          {(c.services ?? []).map((s, i) => (
            <Scrub key={s.title} className={`bc-service ${i % 2 ? "is-r" : ""}`}>
              <h3>{s.title}</h3>
              <p>{s.body}</p>
            </Scrub>
          ))}
        </section>
      )}

      {(c.process ?? []).length > 0 && (
        <section className="bc-process">
          <h2 className="bc-h">
            <span>04</span> Countdown
          </h2>
          <ol>
            {(c.process ?? []).map((s, i, all) => (
              <li key={s.title}>
                <span className="bc-count">{all.length - i}</span>
                <strong>{s.title}</strong>
                <p>{s.body}</p>
              </li>
            ))}
          </ol>
        </section>
      )}

      {site.testimonials.length > 0 && (
        <section className="bc-quotes">
          {site.testimonials.map((t) => (
            <Scrub key={t.id} as="figure" className="bc-quote">
              <blockquote>{t.quote}</blockquote>
              <figcaption>
                <strong>{t.author}</strong>
                {t.role && <span>{t.role}</span>}
              </figcaption>
            </Scrub>
          ))}
        </section>
      )}

      <section id="contact" className="bc-contact">
        <p className="bc-cue">Stand by…</p>
        <h2 className="bc-golive">Go live.</h2>
        <div className="bc-contact-grid">
          <ContactForm editorId={e.id} submitLabel="Transmit" />
          {e.contact_email && (
            <a className="bc-mail" href={`mailto:${e.contact_email}`}>
              {e.contact_email}
            </a>
          )}
        </div>
      </section>
    </Shell>
  );
}

export function Project({ site, project, next }: { site: SiteData; project: SiteData["projects"][number]; next: SiteData["projects"][number] | null }) {
  return (
    <Shell site={site}>
      <article className="bc-project">
        <Link href={`${site.base}/#work`} className="bc-back">
          ← Rundown
        </Link>
        <h1 className="bc-project-title">{project.title}</h1>
        <p className="bc-project-meta">
          {meta(project)}
          {project.role && ` / ${project.role}`}
        </p>
        <div className="bc-project-media">
          <ProjectPlayer project={project} />
        </div>
        {project.description && <p className="bc-project-body">{project.description}</p>}
        {next && (
          <Link href={`${site.base}/work/${next.id}`} className="bc-next">
            <span>Up next</span>
            {next.title} →
          </Link>
        )}
      </article>
    </Shell>
  );
}

export function Frame({ site, children, title }: { site: SiteData; children: ReactNode; title?: string }) {
  return (
    <Shell site={site}>
      <div className="bc-project">
        {title && <h1 className="bc-project-title">{title}</h1>}
        {children}
      </div>
    </Shell>
  );
}
