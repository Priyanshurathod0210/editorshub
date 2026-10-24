import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { Character, characterCss } from "@/components/characters";
import type { SiteData } from "../types";
import { DISPLAY_VAR } from "../fonts";
import { ContactForm } from "../site-forms";
import { ProjectPlayer, isTall, meta, ratioOf } from "../shared";
import { FitText } from "../fit-text";
import { reader } from "../settings";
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
  const s = reader(site.settings);
  return (
    <div className={`tpl-tc ${site.display.key === "condensed" ? "tc-condensed" : ""}`} style={vars(site)}>
      <style>{characterCss}</style>
      <header className="tc-bar">
        <Link href={site.base || "/"} className="tc-mark">
          <span className="tc-dot" />
          <span className="tc-mark-name">{e.display_name}</span>
        </Link>
        <nav>
          {s.text("nav_work") && <Link href={`${site.base}/#work`}>{s.text("nav_work")}</Link>}
          {s.on("show_about") && s.text("nav_about") && <Link href={`${site.base}/#about`}>{s.text("nav_about")}</Link>}
          {e.shop_enabled && site.products.length > 0 && <Link href={`${site.base}/shop`}>Shop</Link>}
          {s.text("nav_cta") && (
            <Link href={`${site.base}/#contact`} className="tc-cta">
              {s.text("nav_cta")}
            </Link>
          )}
        </nav>
      </header>
      {children}
      <footer className="tc-foot">
        <span>{s.text("footer_text")}</span>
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
  const s = reader(site.settings);
  const projects = site.projects;
  const featured = s.on("show_featured") ? (projects.find((p) => p.featured) ?? projects[0]) : undefined;
  const photo = s.link("about_photo") ?? e.avatar_url;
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
              {s.on("show_location") && e.location && <span>{e.location}</span>}
              {s.on("show_availability") && c.availability && <span className="tc-avail">● {c.availability}</span>}
            </p>
          </div>
        </div>
      </section>

      {featured && (
        <section className="tc-feature" data-pp-shape={isTall(ratioOf(featured)) ? "tall" : "wide"} style={{ ["--pp-r" as string]: ratioOf(featured) }}>
          <Marker n={1} label={s.text("featured_label")} />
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
        <Marker n={2} label={[s.text("work_label"), s.on("show_count") ? `${projects.length} CLIPS` : ""].filter(Boolean).join(" · ")} />
        {projects.length === 0 ? (
          <p className="tc-empty">Projects appear here as soon as they&apos;re added.</p>
        ) : (
          <CursorReel
            items={projects.map((p, i) => ({ id: p.id, href: `${site.base}/work/${p.id}`, title: p.title, meta: meta(p), thumb: p.thumbnail_url, tc: stamp(i + 3), role: p.role }))}
          />
        )}
      </section>

      {s.on("show_about") && (
        <section id="about" className="tc-about">
          <Marker n={N + 3} label={s.text("about_label")} />
          <div className="tc-about-grid">
            <figure className="tc-monitor">
              {photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={photo} alt={e.display_name} />
              ) : (
                <Character k={e.character_key} size={220} className="tc-char" />
              )}
              <figcaption>
                <span>{s.text("camera_label")}</span>
                <span>{e.location ?? "ON LOCATION"}</span>
              </figcaption>
            </figure>
            <Scrub className="tc-bio">
              <p>{e.bio ?? `${e.display_name} cuts films, ads and stories that hold attention from the first frame to the last.`}</p>
              {s.on("show_tools") && (c.tools ?? []).length > 0 && (
                <ul className="tc-tools">
                  {(c.tools ?? []).map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              )}
            </Scrub>
          </div>
          {s.on("show_stats") && (c.stats ?? []).length > 0 && (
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
      )}

      {s.on("show_services") && (c.services ?? []).length > 0 && (
        <section className="tc-services">
          <Marker n={N + 4} label={s.text("services_label")} />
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

      {s.on("show_process") && (c.process ?? []).length > 0 && (
        <section className="tc-process">
          <Marker n={N + 5} label={s.text("process_label")} />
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

      {s.on("show_quotes") && site.testimonials.length > 0 && (
        <section className="tc-subs">
          <Marker n={N + 6} label={s.text("quotes_label")} />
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
        <Marker n={N + 7} label={s.text("contact_label")} />
        {(s.text("contact_line1") || s.text("contact_line2")) && (
          <h2 className="tc-contact-h">
            {s.text("contact_line1")}
            {s.text("contact_line1") && s.text("contact_line2") && <br />}
            {s.text("contact_line2") && <em>{s.text("contact_line2")}</em>}
          </h2>
        )}
        <div className="tc-contact-grid">
          <ContactForm editorId={e.id} submitLabel={s.text("contact_button") || undefined} />
          <div className="tc-contact-side">
            {s.on("show_email") && e.contact_email && (
              <a href={`mailto:${e.contact_email}`} className="tc-mail">
                {e.contact_email}
              </a>
            )}
            {s.text("contact_note") && <p>{s.text("contact_note")}</p>}
          </div>
        </div>
      </section>
    </Shell>
  );
}

export function Project({ site, project, next }: { site: SiteData; project: SiteData["projects"][number]; next: SiteData["projects"][number] | null }) {
  const s = reader(site.settings);
  return (
    <Shell site={site}>
      <article className="tc-project">
        {s.text("back_label") && (
          <Link href={`${site.base}/#work`} className="tc-back">
            {s.text("back_label")}
          </Link>
        )}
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
            <span>{s.text("next_label")}</span>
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

