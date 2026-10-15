import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { Character, characterCss } from "@/components/characters";
import type { SiteData } from "../types";
import { DISPLAY_VAR } from "../fonts";
import { ContactForm } from "../site-forms";
import { ProjectPlayer, isTall, meta, ratioOf } from "../shared";
import { FitText } from "../fit-text";
import { Scrub } from "../motion";
import { TimelineHero } from "./timeline-hero";
import { CursorReel } from "./cursor-reel";
import "./timecode.css";

/**
 * TIMECODE: the site as an edit bay.
 * Dark, one accent, a display face against running mono timecode.
 * Sections are "markers" on a sequence; the hero is a live canvas timeline.
 */

const FPS = 24;
function stamp(i: number) {
  const f = i * 97 * FPS + 11;
  return `00:${String(Math.floor(f / (FPS * 60)) % 60).padStart(2, "0")}:${String(Math.floor(f / FPS) % 60).padStart(2, "0")}:${String(f % FPS).padStart(2, "0")}`;
}

function vars(site: SiteData): CSSProperties {
  const p = site.palette;
  return {
    ["--bg" as string]: p.bg,
    ["--fg" as string]: p.fg,
    ["--accent" as string]: p.accent,
    ["--muted" as string]: p.muted,
    ["--line" as string]: p.line,
    ["--display" as string]: DISPLAY_VAR[site.display.key] ?? DISPLAY_VAR.serif,
  };
}

function Shell({ site, children }: { site: SiteData; children: ReactNode }) {
  const e = site.editor;
  return (
    <div className={`tpl-tc ${site.display.key === "condensed" ? "tc-condensed" : ""}`} style={vars(site)}>
      <style>{characterCss}</style>
      <header className="tc-bar">
        <Link href={site.base || "/"} className="tc-mark">
          <span className="tc-dot" />
          <span className="tc-mark-name">{e.display_name}</span>
        </Link>
        <nav>
          <Link href={`${site.base}/#work`}>Work</Link>
          <Link href={`${site.base}/#about`}>About</Link>
          {e.shop_enabled && site.products.length > 0 && <Link href={`${site.base}/shop`}>Shop</Link>}
          <Link href={`${site.base}/#contact`} className="tc-cta">
            Book an edit
          </Link>
        </nav>
      </header>
      {children}
      <footer className="tc-foot">
        <span>END OF SEQUENCE</span>
        <span>
          © {new Date().getFullYear()} {e.display_name}
        </span>
        <span className="tc-foot-socials">
          {(e.content.socials ?? []).map((s) => (
            <a key={s.url} href={s.url} target="_blank" rel="noreferrer">
              {s.label}
            </a>
          ))}
        </span>
      </footer>
    </div>
  );
}

function Marker({ n, label }: { n: number; label: string }) {
  return (
    <p className="tc-marker">
      <span>{stamp(n)}</span>
      <span className="tc-marker-line" />
      <span>{label}</span>
    </p>
  );
}

export function Home({ site }: { site: SiteData }) {
  const e = site.editor;
  const c = e.content ?? {};
  const projects = site.projects;
  const featured = projects.find((p) => p.featured) ?? projects[0];
  const words = e.display_name.trim().split(/\s+/);
  // Markers run in order down the page: featured, work, each clip, then the rest.
  const N = projects.length;

  return (
    <Shell site={site}>
      <section className="tc-hero">
        <TimelineHero labels={projects.map((p) => p.title)} accent={site.palette.accent} fg={site.palette.fg} muted={site.palette.muted} line={site.palette.line} bg={site.palette.bg} />
        <div className="tc-hero-type">
          <FitText className="tc-name" min={40} style={{ ["--chars" as string]: e.display_name.length }}>
            {words.map((w, i) => (
              <span key={i} style={{ ["--i" as string]: i }}>
                {w}
              </span>
            ))}
          </FitText>
          <div className="tc-hero-meta">
            <p className="tc-headline">{e.headline ?? "Film and video editor"}</p>
            <p className="tc-sub">
              {e.location && <span>{e.location}</span>}
              {c.availability && <span className="tc-avail">● {c.availability}</span>}
            </p>
          </div>
        </div>
      </section>

      {featured && (
        <section className="tc-feature" data-pp-shape={isTall(ratioOf(featured)) ? "tall" : "wide"} style={{ ["--pp-r" as string]: ratioOf(featured) }}>
          <Marker n={1} label="FEATURED" />
          <div className="tc-feature-body">
            <Scrub className="tc-feature-frame">
              <ProjectPlayer project={featured} className="tc-feature-media" />
            </Scrub>
            <div className="tc-feature-cap">
              <Link href={`${site.base}/work/${featured.id}`} className="tc-feature-title">
                {featured.title}
              </Link>
              <span>{meta(featured)}</span>
            </div>
          </div>
        </section>
      )}

      <section id="work" className="tc-work">
        <Marker n={2} label={`WORK · ${projects.length} CLIPS`} />
        {projects.length === 0 ? (
          <p className="tc-empty">Projects appear here as soon as they&apos;re added.</p>
        ) : (
          <CursorReel
            items={projects.map((p, i) => ({ id: p.id, href: `${site.base}/work/${p.id}`, title: p.title, meta: meta(p), thumb: p.thumbnail_url, tc: stamp(i + 3), role: p.role }))}
          />
        )}
      </section>

      <section id="about" className="tc-about">
        <Marker n={N + 3} label="ABOUT" />
        <div className="tc-about-grid">
          <figure className="tc-monitor">
            {e.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={e.avatar_url} alt={e.display_name} />
            ) : (
              <Character k={e.character_key} size={220} className="tc-char" />
            )}
            <figcaption>
              <span>CAM A</span>
              <span>{e.location ?? "ON LOCATION"}</span>
            </figcaption>
          </figure>
          <Scrub className="tc-bio">
            <p>{e.bio ?? `${e.display_name} cuts films, ads and stories that hold attention from the first frame to the last.`}</p>
            {(c.tools ?? []).length > 0 && (
              <ul className="tc-tools">
                {(c.tools ?? []).map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            )}
          </Scrub>
        </div>
        {(c.stats ?? []).length > 0 && (
          <dl className="tc-stats">
            {(c.stats ?? []).map((s) => (
              <div key={s.label}>
                <dt>{s.label}</dt>
                <dd>{s.value}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>

      {(c.services ?? []).length > 0 && (
        <section className="tc-services">
          <Marker n={N + 4} label="WHAT I CUT" />
          <div className="tc-tracks">
            {(c.services ?? []).map((s, i) => (
              <Scrub key={s.title} className="tc-track" style={{ ["--d" as string]: i }}>
                <span className="tc-track-id">V{(c.services ?? []).length - i}</span>
                <h3>{s.title}</h3>
                <p>{s.body}</p>
              </Scrub>
            ))}
          </div>
        </section>
      )}

      {(c.process ?? []).length > 0 && (
        <section className="tc-process">
          <Marker n={N + 5} label="HOW IT RUNS" />
          <ol>
            {(c.process ?? []).map((s, i) => (
              <li key={s.title}>
                <span className="tc-step">{String(i + 1).padStart(2, "0")}</span>
                <strong>{s.title}</strong>
                <span>{s.body}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {site.testimonials.length > 0 && (
        <section className="tc-subs">
          <Marker n={N + 6} label="SUBTITLES" />
          {site.testimonials.map((t) => (
            <Scrub key={t.id} as="figure" className="tc-sub-line">
              <blockquote>{t.quote}</blockquote>
              <figcaption>
                [{t.author}
                {t.role ? `, ${t.role}` : ""}]
              </figcaption>
            </Scrub>
          ))}
        </section>
      )}

      <section id="contact" className="tc-contact">
        <Marker n={N + 7} label="EXPORT" />
        <h2 className="tc-contact-h">
          Got footage?
          <br />
          <em>Let&apos;s cut it.</em>
        </h2>
        <div className="tc-contact-grid">
          <ContactForm editorId={e.id} submitLabel="Render & send ▸" />
          <div className="tc-contact-side">
            {e.contact_email && (
              <a href={`mailto:${e.contact_email}`} className="tc-mail">
                {e.contact_email}
              </a>
            )}
            <p>Replies within a day. Every project gets a private review link with frame-accurate notes.</p>
          </div>
        </div>
      </section>
    </Shell>
  );
}

export function Project({ site, project, next }: { site: SiteData; project: SiteData["projects"][number]; next: SiteData["projects"][number] | null }) {
  return (
    <Shell site={site}>
      <article className="tc-project">
        <Link href={`${site.base}/#work`} className="tc-back">
          ◂ Back to timeline
        </Link>
        <h1 className="tc-project-title">{project.title}</h1>
        <p className="tc-project-meta">
          {meta(project)}
          {project.role && ` · ${project.role}`}
        </p>
        <div className="tc-project-media">
          <ProjectPlayer project={project} />
        </div>
        {project.description && <p className="tc-project-body">{project.description}</p>}
        {next && (
          <Link href={`${site.base}/work/${next.id}`} className="tc-next">
            <span>NEXT CLIP</span>
            <strong>{next.title}</strong>
          </Link>
        )}
      </article>
    </Shell>
  );
}

export function Frame({ site, children, title }: { site: SiteData; children: ReactNode; title?: string }) {
  return (
    <Shell site={site}>
      <div className="tc-page">
        {title && <h1 className="tc-project-title">{title}</h1>}
        {children}
      </div>
    </Shell>
  );
}

