import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { Character, characterCss } from "@/components/characters";
import type { SiteData } from "../types";
import { DISPLAY_VAR } from "../fonts";
import { ContactForm } from "../site-forms";
import { ProjectPlayer, meta, seeded } from "../shared";
import { Scrub } from "../motion";
import { FitText } from "../fit-text";
import { reader } from "../settings";
import { FilmStrip } from "./film-strip";
import { SheetGrid } from "./sheet-grid";
import "./contact-sheet.css";

/**
 * CONTACT SHEET: the site as a darkroom proof.
 * Warm paper, ink-black type, one grease-pencil colour. Asymmetric,
 * editorial columns; the film strip and loupe are the motion signature.
 */

function vars(site: SiteData): CSSProperties {
  const p = site.palette;
  return {
    ["--paper" as string]: p.bg,
    ["--ink" as string]: p.fg,
    ["--pencil" as string]: p.accent,
    ["--muted" as string]: p.muted,
    ["--rule" as string]: p.line,
    ["--display" as string]: DISPLAY_VAR[site.display.key] ?? DISPLAY_VAR.fraunces,
  };
}

const frameNo = (i: number) => `${Math.floor(i / 2) + 12}${i % 2 ? "A" : ""}`;

function Shell({ site, children }: { site: SiteData; children: ReactNode }) {
  const e = site.editor;
  const s = reader(site.settings);
  return (
    <div className={`tpl-cs ${site.display.key === "syne" ? "cs-wide" : ""}`} style={vars(site)}>
      <style>{characterCss}</style>
      <div className="cs-grain" aria-hidden="true" />
      <header className="cs-bar">
        <Link href={site.base || "/"} className="cs-logo">
          {e.display_name}
        </Link>
        <nav>
          {s.text("nav_work") && <Link href={`${site.base}/#work`}>{s.text("nav_work")}</Link>}
          {s.on("show_about") && s.text("nav_about") && <Link href={`${site.base}/#about`}>{s.text("nav_about")}</Link>}
          {e.shop_enabled && site.products.length > 0 && <Link href={`${site.base}/shop`}>Shop</Link>}
          {s.text("nav_cta") && (
            <Link href={`${site.base}/#contact`} className="cs-bar-cta">
              {s.text("nav_cta")}
            </Link>
          )}
        </nav>
      </header>
      {children}
      <footer className="cs-foot">
        <span>
          {e.display_name} · {e.location ?? "Editor"}
        </span>
        <span className="cs-foot-links">
          {(e.content.socials ?? []).map((s) => (
            <a key={s.url} href={s.url} target="_blank" rel="noreferrer">
              {s.label}
            </a>
          ))}
        </span>
        <span>{[s.text("footer_text"), new Date().getFullYear()].filter(Boolean).join(" ")}</span>
      </footer>
    </div>
  );
}

export function Home({ site }: { site: SiteData }) {
  const e = site.editor;
  const c = e.content ?? {};
  const s = reader(site.settings);
  const [first, ...rest] = e.display_name.trim().split(/\s+/);
  const photo = s.link("about_photo") ?? e.avatar_url;
  const kicker = [`${s.text("kicker")} ${String(site.projects.length || 1).padStart(2, "0")}`.trim(), s.on("show_location") ? (e.location ?? "Studio") : ""].filter(Boolean).join(" · ");

  return (
    <Shell site={site}>
      <section className="cs-hero">
        <div className="cs-hero-top">
          <p className="cs-kicker">{kicker}</p>
          <FitText className="cs-name" min={40} style={{ ["--chars" as string]: Math.max(first.length, rest.join(" ").length + 4) }}>
            <span>{first}</span>
            {rest.length > 0 && <em>{rest.join(" ")}</em>}
          </FitText>
        </div>
        {s.on("show_strip") && <FilmStrip frames={site.projects.map((p) => ({ thumb: p.thumbnail_url, label: p.title }))} />}
        <div className="cs-hero-foot">
          <p className="cs-lede">{e.headline ?? "Film editor. Stories cut with patience and a very sharp pencil."}</p>
          {s.on("show_availability") && c.availability && <p className="cs-stamp">{c.availability}</p>}
        </div>
      </section>

      <section id="work" className="cs-work">
        <div className="cs-sec-head">
          {s.text("work_title") && <h2>{s.text("work_title")}</h2>}
          {s.text("work_note") && <p>{s.text("work_note")}</p>}
        </div>
        {site.projects.length === 0 ? (
          <p className="cs-empty">The sheet is still in the developer.</p>
        ) : (
          <SheetGrid items={site.projects.map((p, i) => ({ id: p.id, href: `${site.base}/work/${p.id}`, title: p.title, meta: meta(p), thumb: p.thumbnail_url, featured: p.featured, n: frameNo(i) }))} />
        )}
      </section>

      {s.on("show_about") && (
        <section id="about" className="cs-about">
          <div className="cs-about-side">
            <div className="cs-portrait">
              {photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={photo} alt={e.display_name} />
              ) : (
                <Character k={e.character_key} size={180} />
              )}
            </div>
            {(c.tools ?? []).length > 0 && <p className="cs-tools">{[s.text("tools_prefix"), (c.tools ?? []).join(", ")].filter(Boolean).join(" ")}.</p>}
          </div>
          <Scrub className="cs-about-body">
            <p className="cs-dropcap">{e.bio ?? `${e.display_name} is an editor who believes the best cut is the one nobody notices.`}</p>
          </Scrub>
          {s.on("show_stats") && (c.stats ?? []).length > 0 && (
            <ul className="cs-stats">
              {(c.stats ?? []).map((s) => (
                <li key={s.label}>
                  <strong>{s.value}</strong>
                  <span>{s.label}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {s.on("show_services") && (c.services ?? []).length > 0 && (
        <section className="cs-services">
          <div className="cs-sec-head">{s.text("services_title") && <h2>{s.text("services_title")}</h2>}</div>
          <div className="cs-services-cols">
            {(c.services ?? []).map((s, i) => (
              <Scrub key={s.title} as="figure" className="cs-service" style={{ ["--r" as string]: `${(seeded(s.title)() - 0.5) * 2.4}deg`, ["--i" as string]: i }}>
                <span className="cs-service-n">{String.fromCharCode(65 + i)}</span>
                <h3>{s.title}</h3>
                <p>{s.body}</p>
              </Scrub>
            ))}
          </div>
        </section>
      )}

      {s.on("show_process") && (c.process ?? []).length > 0 && (
        <section className="cs-process">
          <div className="cs-sec-head">{s.text("process_title") && <h2>{s.text("process_title")}</h2>}</div>
          <ol>
            {(c.process ?? []).map((s, i) => (
              <li key={s.title}>
                <span className="cs-timer">{["0:30", "1:00", "5:00", "10:00", "2:00", "0:45"][i % 6]}</span>
                <strong>{s.title}</strong>
                <p>{s.body}</p>
              </li>
            ))}
          </ol>
        </section>
      )}

      {s.on("show_quotes") && site.testimonials.length > 0 && (
        <section className="cs-notes">
          {site.testimonials.map((t) => {
            const r = seeded(t.id);
            return (
              <figure key={t.id} className="cs-note" style={{ ["--r" as string]: `${(r() - 0.5) * 5}deg`, ["--x" as string]: `${r() * 10}%` }}>
                <blockquote>“{t.quote}”</blockquote>
                <figcaption>
                  {t.author}
                  {t.role && <span>, {t.role}</span>}
                </figcaption>
              </figure>
            );
          })}
        </section>
      )}

      <section id="contact" className="cs-contact">
        {(s.text("contact_line1") || s.text("contact_line2")) && (
          <h2 className="cs-contact-h">
            {s.text("contact_line1")}
            {s.text("contact_line1") && s.text("contact_line2") && <br />}
            {s.text("contact_line2") && <em>{s.text("contact_line2")}</em>}
          </h2>
        )}
        <div className="cs-contact-body">
          <ContactForm editorId={e.id} submitLabel={s.text("contact_button") || undefined} />
          {e.contact_email && (
            <p className="cs-contact-alt">
              {s.text("contact_alt") && `${s.text("contact_alt")} `}
              <a href={`mailto:${e.contact_email}`}>{e.contact_email}</a>
            </p>
          )}
        </div>
      </section>
    </Shell>
  );
}

export function Project({ site, project, next }: { site: SiteData; project: SiteData["projects"][number]; next: SiteData["projects"][number] | null }) {
  const s = reader(site.settings);
  return (
    <Shell site={site}>
      <article className="cs-project">
        {s.text("back_label") && (
          <Link href={`${site.base}/#work`} className="cs-back">
            {s.text("back_label")}
          </Link>
        )}
        <header className="cs-project-head">
          <h1>{project.title}</h1>
          <dl>
            {project.client_name && (
              <>
                <dt>Client</dt>
                <dd>{project.client_name}</dd>
              </>
            )}
            {project.role && (
              <>
                <dt>Role</dt>
                <dd>{project.role}</dd>
              </>
            )}
            {project.year && (
              <>
                <dt>Year</dt>
                <dd>{project.year}</dd>
              </>
            )}
            {project.category && (
              <>
                <dt>Type</dt>
                <dd>{project.category}</dd>
              </>
            )}
          </dl>
        </header>
        <div className="cs-project-media">
          <ProjectPlayer project={project} />
        </div>
        {project.description && <p className="cs-project-body cs-dropcap">{project.description}</p>}
        {next && (
          <Link href={`${site.base}/work/${next.id}`} className="cs-next">
            {s.text("next_label")} <em>{next.title}</em>
          </Link>
        )}
      </article>
    </Shell>
  );
}

export function Frame({ site, children, title }: { site: SiteData; children: ReactNode; title?: string }) {
  return (
    <Shell site={site}>
      <div className="cs-project">
        {title && (
          <header className="cs-project-head">
            <h1>{title}</h1>
          </header>
        )}
        {children}
      </div>
    </Shell>
  );
}
