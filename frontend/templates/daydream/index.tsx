import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import type { PortfolioProject } from "@backend/db/types";
import type { SiteData } from "../types";
import { DISPLAY_VAR } from "../fonts";
import { ContactForm } from "../site-forms";
import { ProjectPlayer } from "../shared";
import { reader, type Reader } from "../settings";
import { DdCopy, DdCursor, DdHeader, DdHire, DdSmooth, type NavLink } from "./chrome";
import { DdStage, type Card, type DeskNote } from "./stage";
import { DdCareer, type Milestone } from "./career";
import { DdAbout, type Note } from "./about";
import { DdContact } from "./contact";
import { DdActs } from "./acts";
import { csv, paragraphs, rich, story } from "./rich";
import { PROPS, type DeskObject } from "./scene";
import "./daydream.css";

/**
 * DAYDREAM: an editor's desk floating in a peach sky (Template 1, made
 * ours). Every object on the desk says something; scrolling dives into the
 * laptop, whose screen turns out to be the selected work. Then the path so
 * far, an About with a drawn editor who watches the cursor and a little
 * note-catching game, and a contact section where you throw a paper plane
 * into a mailbox. The case pages tell each project in acts. Design notes:
 * docs/DECISIONS.md D-41.
 */

function vars(site: SiteData): CSSProperties {
  const p = site.palette;
  return {
    ["--bg" as string]: p.bg,
    ["--fg" as string]: p.fg,
    ["--accent" as string]: p.accent,
    ["--muted" as string]: p.muted,
    ["--line" as string]: p.line,
    ["--display" as string]: DISPLAY_VAR[site.display.key] ?? DISPLAY_VAR.instrument,
  };
}

const DESK_NAMES: Record<DeskObject, string> = {
  laptop: "Laptop",
  plane: "Paper plane",
  coffee: "Coffee",
  plant: "Plant",
  notebook: "Notebook",
  keyboard: "Keyboard",
  headphones: "Headphones",
  reel: "Film reel",
};

/** Featured first, then the editor's order. */
const ordered = (ps: PortfolioProject[]) => [...ps].sort((a, b) => Number(b.featured) - Number(a.featured) || a.sort_order - b.sort_order);

const href = (site: SiteData, p: PortfolioProject) => `${site.base}/work/${p.id}`;

const milestonesOf = (s: Reader): Milestone[] =>
  s.list("milestones").map((m) => ({
    year: String(m.year ?? ""),
    when: String(m.when ?? ""),
    title: String(m.title ?? ""),
    org: String(m.org ?? ""),
    text: String(m.text ?? ""),
    tags: csv(String(m.tags ?? ""), 3),
    image: typeof m.image === "string" && m.image ? m.image : null,
  }));

function navOf(site: SiteData, home: boolean) {
  const s = reader(site.settings);
  const b = home ? "" : site.base || "/";
  const at = (id: string) => (home ? `#${id}` : `${b === "/" ? "" : b}/#${id}`);
  const cv = s.link("cv_url");
  const links: NavLink[] = [
    ...(site.projects.length ? [{ href: at("work"), label: s.text("nav_work") }] : []),
    ...(s.on("show_path") && milestonesOf(s).length ? [{ href: at("path"), label: s.text("nav_path") }] : []),
    { href: at("about"), label: s.text("nav_about") },
    { href: at("contact"), label: s.text("nav_contact") },
    ...(cv ? [{ href: cv, label: s.text("nav_cv"), external: true }] : []),
    ...(site.editor.shop_enabled && site.products.length ? [{ href: `${site.base}/shop`, label: "Shop" }] : []),
  ].filter((l) => l.label);
  return { links, contact: links.find((l) => l.href.endsWith("#contact")) ?? null };
}

function Shell({ site, home = false, back, children }: { site: SiteData; home?: boolean; back?: { href: string; label: string }; children: ReactNode }) {
  const e = site.editor;
  const c = e.content ?? {};
  const s = reader(site.settings);
  const { links, contact } = navOf(site, home);
  const email = e.contact_email?.trim();
  const cv = s.link("cv_url");
  const summary = {
    name: e.display_name,
    line: [s.text("role"), e.location, c.availability].filter(Boolean).join(" · "),
    stats: (c.stats ?? []).filter((x) => x.value).slice(0, 3).map((x) => [x.value, x.label] as [string, string]),
    links: [
      ...(email ? [{ href: `mailto:${email}`, label: "Email me" }] : []),
      ...(cv ? [{ href: cv, label: s.text("nav_cv") || "CV", external: true }] : []),
      ...(c.socials ?? []).filter((x) => x.url).slice(0, 3).map((x) => ({ href: x.url, label: x.label, external: true })),
    ],
  };
  return (
    <div className={`tpl-dd dd-d-${site.display.key}${home ? " dd-home" : ""}`} style={vars(site)}>
      <DdCursor />
      <DdSmooth />
      <DdHeader name={e.display_name} role={s.text("role")} avatar={e.avatar_url} home={site.base || "/"} back={back} links={links} contact={contact} />
      <main>{children}</main>
      {!home && <footer className="dd-foot">{footPill(site)}</footer>}
      {s.on("show_hire") && <DdHire summary={summary} />}
    </div>
  );
}

/** The pill at the very bottom: email, copy, socials, CV. Then the small print. */
function footPill(site: SiteData) {
  const e = site.editor;
  const s = reader(site.settings);
  const email = e.contact_email?.trim();
  const cv = s.link("cv_url");
  const socials = (e.content?.socials ?? []).filter((x) => x.url);
  const line = [e.display_name, s.text("role"), s.text("footer_line")].filter(Boolean).join(" · ");
  return (
    <>
      {(email || socials.length > 0 || cv) && (
        <div className="dd-pill dd-foot-pill">
          {email && (
            <a href={`mailto:${email}`} className="dd-foot-mail">
              {email}
            </a>
          )}
          {email && <DdCopy text={email} />}
          {socials.map((x) => (
            <a key={x.url} href={x.url} target="_blank" rel="noreferrer">
              {x.label}
            </a>
          ))}
          {cv && (
            <a href={cv} target="_blank" rel="noreferrer">
              {s.text("nav_cv") || "CV"}
            </a>
          )}
        </div>
      )}
      {line && <p className="dd-small">{line}</p>}
    </>
  );
}

function cardOf(site: SiteData, p: PortfolioProject, read: string): Card {
  const { lede } = story(p.description);
  return {
    id: p.id,
    href: href(site, p),
    title: p.title,
    blurb: lede[0] ?? "",
    chip: p.category?.trim() ?? "",
    year: p.year ? String(p.year) : "",
    stat: p.aspect,
    statLabel: p.role?.trim() || "frame",
    meta: p.client_name?.trim() ?? "",
    thumb: p.thumbnail_url,
    read,
  };
}

export function Home({ site }: { site: SiteData }) {
  const e = site.editor;
  const c = e.content ?? {};
  const s = reader(site.settings);
  const projects = ordered(site.projects);
  const count = Number(s.text("work_count")) || 4;
  const main = projects.slice(0, count);
  const rest = s.on("show_more") ? projects.slice(count) : [];
  const bio = paragraphs(e.bio);
  const intro = s.text("hero_intro") || bio[0] || "";
  const email = e.contact_email?.trim() || null;
  const newest = [...projects].sort((a, b) => (b.year ?? 0) - (a.year ?? 0))[0];
  const notes = Object.fromEntries(
    (Object.keys(DESK_NAMES) as DeskObject[]).map((k) => [k, { name: DESK_NAMES[k], say: s.text(`desk_${k}`), pop: s.text(`pop_${k}`) }]),
  ) as Record<DeskObject, DeskNote>;
  const milestones = s.on("show_path") ? milestonesOf(s) : [];
  const caught: Note[] = !s.on("show_notes")
    ? []
    : s.text("notes_from") === "kudos"
      ? site.testimonials.slice(0, 6).map((t) => ({ quote: t.quote, title: t.author, source: t.role ?? "" }))
      : s.list("notes").map((n) => ({ quote: String(n.quote ?? ""), title: String(n.title ?? ""), source: String(n.source ?? "") })).filter((n) => n.quote);
  const stats = (c.stats ?? []).filter((x) => x.value || x.label);
  const cards = [
    ...stats.slice(0, 1),
    ...(s.text("feature_title") ? [{ value: s.text("feature_title"), label: s.text("feature_text"), feature: true }] : []),
    ...stats.slice(1, 2),
  ];
  const chips = [...new Set([...(c.services ?? []).map((x) => x.title.trim()), ...(c.tools ?? []).map((x) => x.trim())].filter(Boolean))];
  const steps = csv(s.text("hobby_steps"), 6);
  const sky = s.text("sky");

  return (
    <Shell site={site} home>
      <DdStage
        headline={e.headline?.trim() || e.display_name}
        intro={rich(intro)}
        hint={s.text("scroll_hint")}
        jump={main.length ? s.text("jump_label") : ""}
        notes={notes}
        email={email}
        firstHref={main[0] ? href(site, main[0]) : null}
        latestHref={newest ? href(site, newest) : null}
        work={{
          title: s.text("work_title"),
          note: s.text("work_note"),
          cards: main.map((p) => cardOf(site, p, s.text("read_label"))),
          rest: rest.length ? { title: s.text("rest_title"), text: s.text("rest_text"), label: s.text("rest_label"), href: "#more" } : null,
          still: main[0]?.thumbnail_url ?? null,
        }}
      />

      {rest.length > 0 && (
        <section id="more" className="dd-more" aria-labelledby="dd-more-h">
          <div className="dd-sec-h">
            <h2 id="dd-more-h">{s.text("more_title")}</h2>
            {s.text("more_note") && <p>{s.text("more_note")}</p>}
          </div>
          <ul className="dd-more-grid">
            {rest.map((p, i) => {
              const pic = s.text("more_style") === "props" ? PROPS[i % PROPS.length] : (p.thumbnail_url ?? PROPS[i % PROPS.length]);
              return (
                <li key={p.id} className="dd-mcard">
                  <Link href={href(site, p)}>
                    <span className="dd-mcard-pic">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={pic} alt="" loading="lazy" decoding="async" />
                    </span>
                    {(p.category || p.year) && <span className="dd-badge">{[p.category, p.year].filter(Boolean).join(" · ")}</span>}
                    <h3>{p.title}</h3>
                    {story(p.description).lede[0] && <p>{story(p.description).lede[0]}</p>}
                    <span className="dd-go">
                      {s.text("story_label")} <i aria-hidden="true">→</i>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {milestones.length > 0 && <DdCareer title={s.text("path_title")} note={s.text("path_note")} items={milestones} />}

      <DdAbout
        title={s.text("about_title")}
        bio={bio.map((p, i) => (
          <p key={i}>{rich(p)}</p>
        ))}
        photo={s.text("portrait") === "photo" ? e.avatar_url : null}
        tags={["tag1", "tag2", "tag3", "tag4"].map((k) => s.text(k)).filter(Boolean)}
        notes={caught}
        cards={cards}
        chips={chips}
        hobby={s.on("show_hobby") && s.text("hobby_title") ? { title: s.text("hobby_title"), text: s.text("hobby_text"), steps } : null}
      />

      <DdContact
        title={s.text("contact_title")}
        intro={
          email ? (
            <>
              Write to me at{" "}
              <a href={`mailto:${email}`}>
                <b>{email}</b>
              </a>
              . {s.text("contact_intro")}
            </>
          ) : (
            s.text("contact_intro")
          )
        }
        email={email}
        sky={sky === "day" || sky === "dusk" || sky === "night" ? sky : "auto"}
        game={s.on("show_game") ? { label: s.text("mailbox_label"), landed: s.text("landed_text") } : null}
        form={s.on("show_form") ? <ContactForm editorId={e.id} /> : null}
      >
        {footPill(site)}
      </DdContact>
    </Shell>
  );
}

/**
 * A case: the title and the opening line, the film with a few numbers
 * resting on its lower edge, the facts in short, then the story in acts
 * and the next case.
 */
export function Project({ site, project, next }: { site: SiteData; project: PortfolioProject; next: PortfolioProject | null }) {
  const s = reader(site.settings);
  const { lede, beats } = story(project.description);
  const [first, ...more] = lede;
  const nextP = next && next.id !== project.id ? next : null;
  const stats = [
    ...(beats.length ? [[String(beats.length), beats.length === 1 ? "act in the story" : "acts in the story"]] : []),
    [project.aspect, "frame"],
    ...(project.year ? [[String(project.year), "year"]] : []),
  ];
  const facts = [
    ["Client", project.client_name?.trim()],
    ["My role", project.role?.trim()],
    ["Type", project.category?.trim()],
    ["Year", project.year ? String(project.year) : null],
  ].filter(([, v]) => v) as [string, string][];

  return (
    <Shell site={site} back={{ href: `${site.base}/#work`, label: s.text("back_label") }}>
      <article className="dd-case">
        <header className="dd-case-h">
          <h1>{project.title}</h1>
          <div className="dd-case-side">
            {first && <p>{rich(first)}</p>}
            <ul className="dd-chips">
              {project.category && <li>{project.category}</li>}
              {project.year && <li>{project.year}</li>}
              {project.client_name && <li>{project.client_name}</li>}
            </ul>
          </div>
        </header>
        <div className="dd-case-media">
          <ProjectPlayer project={project} className="dd-case-player" />
          <div className="dd-case-stats">
            {stats.map(([v, l], i) => (
              <div key={i} className={i === 0 ? "is-lead" : ""}>
                <strong>{v}</strong>
                <span>{l}</span>
              </div>
            ))}
          </div>
        </div>
        {(facts.length > 0 || more.length > 0) && (
          <section className="dd-short" aria-label="In short">
            <p className="dd-kick">In short</p>
            {facts.length > 0 && (
              <dl>
                {facts.map(([k, v]) => (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
            )}
            {more.map((p, i) => (
              <p key={i}>{rich(p)}</p>
            ))}
          </section>
        )}
        {beats.length > 0 && <DdActs beats={beats} />}
        {nextP && (
          <Link href={href(site, nextP)} className="dd-next">
            <span className="dd-next-t">
              <span className="dd-kick">{s.text("next_label")}</span>
              <strong>{nextP.title}</strong>
              {nextP.category && <span>{nextP.category}</span>}
            </span>
            {nextP.thumbnail_url && (
              <span className="dd-next-pic">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={nextP.thumbnail_url} alt="" loading="lazy" decoding="async" />
              </span>
            )}
          </Link>
        )}
      </article>
    </Shell>
  );
}

/** Shop, legal and other pages: a heading and the content on a paper card. */
export function Frame({ site, children, title }: { site: SiteData; children: ReactNode; title?: string }) {
  return (
    <Shell site={site} back={{ href: site.base || "/", label: "Home" }}>
      <section className="dd-frame">
        {title && <h1>{title}</h1>}
        <div className="dd-page">{children}</div>
      </section>
    </Shell>
  );
}
