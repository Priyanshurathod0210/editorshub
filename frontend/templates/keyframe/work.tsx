"use client";

import Link from "next/link";
import { Fragment, ViewTransition, startTransition, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { clamp, follower, reducedMotion } from "../motion-utils";
import { FINE, saveData } from "./media";
import { claim, onClaim, playing, release } from "./playback";
import { frames } from "./ease";
import { caption, categories, pad, type WorkItem } from "./data";
import { place, type Placement } from "./layout";
import { Rail } from "./rail";

/* ---------- Remembered view ---------- */

type View = "grid" | "index";
const VIEW_KEY = "kf-view";
const storedView = (): View => {
  try {
    return localStorage.getItem(VIEW_KEY) === "index" ? "index" : "grid";
  } catch {
    return "grid";
  }
};

const slug = (key: string) => key.replace(/\s+/g, "-");

/** The grid placement for every screen class, as the custom properties keyframe.css reads. */
function placeVars(p: Placement): CSSProperties {
  const v: Record<string, string | number> = {};
  (
    [
      ["desk", "d"],
      ["tab", "t"],
      ["phone", "p"],
    ] as const
  ).forEach(([mode, k]) => {
    const x = p[mode];
    v[`--${k}r`] = x.row;
    v[`--${k}c`] = x.col;
    v[`--${k}s`] = x.span;
    v[`--${k}d`] = x.drop;
    v[`--${k}a`] = x.align;
  });
  return v as CSSProperties;
}

/** The tile's media and the project page's player share this name, so one morphs into the other. */
export function MediaMorph({ id, children }: { id: string; children: ReactNode }) {
  return (
    <ViewTransition name={`kf-media-${id}`} share="kf-morph" default="none">
      {children}
    </ViewTransition>
  );
}

/** A title that travels: from a tile's caption to its Index row, or into the project page's title. */
export function TitleMorph({ id, children }: { id: string; children: ReactNode }) {
  return (
    <ViewTransition name={`kf-title-${id}`} share="kf-morph" default="none">
      {children}
    </ViewTransition>
  );
}

/**
 * The work section: the filter sentence, the Grid and Index views and the
 * pieces. The grid's layout comes from the row composer (layout.ts), so the
 * server sends the final layout and filtering re-composes it for the pieces
 * left. Filtering and switching views run as view transitions on the site's
 * curve: tiles glide to their new places in 12 frames, and each title
 * travels from its caption to its row. Browsers without view transitions
 * swap instantly.
 */
export function KfWork({ items, opener, title = "Work", filters = true }: { items: WorkItem[]; opener: boolean; title?: string; filters?: boolean }) {
  const cats = useMemo(() => (filters ? categories(items) : []), [items, filters]);
  // A shared link opens on its filter (?work=3d). The server reads it too, so the page doesn't move on load.
  const want = useSearchParams().get("work")?.toLowerCase();
  const [filter, setFilter] = useState<string | null>(() => cats.find((x) => slug(x.key) === want)?.key ?? null);
  const sec = useRef<HTMLElement>(null);
  const [view, setView] = useState<View>("grid");
  const [said, setSaid] = useState("");

  // The remembered view comes from this browser, so the server sends the grid. It is swapped in only
  // while the section is still below the fold: in view, or above a visitor who landed further down,
  // the swap would move the page under them.
  useEffect(() => {
    if (storedView() === "index" && sec.current!.getBoundingClientRect().top >= innerHeight) setView("index");
  }, []);

  const shown = useMemo(() => (filter ? items.filter((i) => i.category?.toLowerCase() === filter) : items), [items, filter]);
  const placed = useMemo(() => place(shown, { opener }), [shown, opener]);

  const choose = (key: string | null) => {
    if (key === filter) return;
    startTransition(() => setFilter(key));
    const n = key ? items.filter((i) => i.category?.toLowerCase() === key).length : items.length;
    const label = key ? cats.find((c) => c.key === key)?.label : null;
    setSaid(label ? `Showing ${n} of ${items.length}: ${label}` : `Showing all ${items.length} pieces`);
    const url = new URL(location.href);
    if (key) url.searchParams.set("work", slug(key));
    else url.searchParams.delete("work");
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
  };
  // React state, not a store: only a state update inside a transition runs the view transition.
  const switchTo = (v: View) => {
    if (v === view) return;
    try {
      localStorage.setItem(VIEW_KEY, v);
    } catch {}
    startTransition(() => setView(v));
  };

  return (
    <section ref={sec} id="work" className="kf-sec kf-g">
      <Rail title={title} meta={`${items.length} ${items.length === 1 ? "piece" : "pieces"}`} />
      <div className="kf-body">
        {(cats.length > 0 || items.length > 2) && (
          <div className="kf-tools">
            {cats.length > 0 && (
              <p className="kf-filter" role="group" aria-label="Filter the work">
                {[{ key: null as string | null, label: "All", count: items.length }, ...cats].map((c, i) => (
                  <Fragment key={c.key ?? "all"}>
                    {i > 0 && ", "}
                    <button type="button" className="kf-f" aria-pressed={filter === c.key} onClick={() => choose(c.key)}>
                      {c.label}
                      <sup>{c.count}</sup>
                    </button>
                  </Fragment>
                ))}
              </p>
            )}
            {items.length > 2 && (
              <div className="kf-views" role="group" aria-label="Show the work as">
                <button type="button" aria-pressed={view === "grid"} onClick={() => switchTo("grid")}>
                  Grid
                </button>
                <button type="button" aria-pressed={view === "index"} onClick={() => switchTo("index")}>
                  Index
                </button>
              </div>
            )}
            <p className="kf-sr" aria-live="polite">
              {said}
            </p>
          </div>
        )}
        {view === "grid" ? (
          <ViewTransition key="grid" enter="kf-in" exit="kf-out" default="none">
            <ol className="kf-grid">
              {shown.map((it, i) => (
                <Tile key={it.id} item={it} style={placeVars(placed[i])} />
              ))}
            </ol>
          </ViewTransition>
        ) : (
          <ViewTransition key="index" enter="kf-in" exit="kf-out" default="none">
            <Index items={shown} />
          </ViewTransition>
        )}
      </div>
    </section>
  );
}

/* ---------- Grid ---------- */

/**
 * Hover and centre playback for one piece. With a mouse, its video plays
 * muted on hover or keyboard focus and the still fades back over 6 frames
 * when you leave, then rewinds so the still matches next time. On touch
 * (`centre`), the piece crossing the middle of the screen plays. One video
 * plays at a time (playback.ts), and Save-Data or reduced motion plays
 * nothing: the still stays.
 */
function usePlayback(item: WorkItem, centre: boolean) {
  const ref = useRef<HTMLElement>(null);
  const vid = useRef<HTMLVideoElement>(null);
  const [hot, setHot] = useState(false);
  const [on, setOn] = useState(false);
  const [live, setLive] = useState(false);
  const can = !!item.video;

  const start = () => {
    if (!can || saveData() || reducedMotion()) return;
    setHot(true);
    setOn(true);
    claim(item.id);
  };
  // Stopping fades the still back at once; the effect below pauses the video after the fade.
  const stop = () => {
    setOn(false);
    setLive(false);
    release(item.id);
  };

  // Another piece started: this one stops.
  useEffect(
    () =>
      onClaim(() => {
        if (playing() === item.id) return;
        setOn(false);
        setLive(false);
      }),
    [item.id],
  );

  useEffect(() => {
    if (!centre || !can || matchMedia(FINE).matches || reducedMotion() || saveData()) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setHot(true);
          setOn(true);
          claim(item.id);
        } else {
          setOn(false);
          setLive(false);
          release(item.id);
        }
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    io.observe(ref.current!);
    return () => io.disconnect();
  }, [centre, can, item.id]);

  useEffect(() => {
    const v = vid.current;
    if (!v) return;
    if (on) {
      v.play().catch(() => {});
      return;
    }
    const t = setTimeout(() => {
      v.pause();
      if (v.readyState >= 1) v.currentTime = 0;
    }, frames(6));
    return () => clearTimeout(t);
  }, [on, hot]);

  const fine = () => matchMedia(FINE).matches;
  return {
    ref,
    live,
    handlers: { onPointerEnter: () => fine() && start(), onPointerLeave: () => fine() && stop(), onFocus: start, onBlur: stop },
    video: can && hot ? <video ref={vid} className="kf-vid" src={item.video!} muted playsInline loop preload="auto" aria-hidden="true" onPlaying={() => setLive(true)} /> : null,
  };
}

/**
 * The still, or a video's first frame when there is no still, with the
 * playing video over it. The first frame is fetched only once the piece is
 * near the screen, and never with Save-Data: until then the frame's ground
 * holds its place.
 */
function Media({ item, live, video }: { item: WorkItem; live: boolean; video: ReactNode }) {
  const box = useRef<HTMLSpanElement>(null);
  const [still, setStill] = useState(item.thumb);
  const [near, setNear] = useState(false);
  const first = !still && !!item.video;
  useEffect(() => {
    if (!first || saveData()) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "600px 0px" });
    io.observe(box.current!);
    return () => io.disconnect();
  }, [first]);
  return (
    <span ref={box} className={`kf-frame${live ? " is-live" : ""}`} style={{ ["--r" as string]: item.ratio }}>
      {still ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="kf-still" src={still} alt="" loading="lazy" decoding="async" onError={() => setStill((s) => (s?.includes("maxresdefault") ? s.replace("maxresdefault", "hqdefault") : null))} />
      ) : (
        first && near && <video className="kf-still" src={`${item.video}#t=0.1`} muted playsInline preload="metadata" aria-hidden="true" />
      )}
      {video}
    </span>
  );
}

/** A tile: the media at its true ratio, then two caption lines on the same column. No zoom, no overlay. */
function Tile({ item, style }: { item: WorkItem; style: CSSProperties }) {
  const { ref, live, handlers, video } = usePlayback(item, true);
  return (
    <ViewTransition name={`kf-tile-${item.id}`} update="kf-move" enter="kf-in" exit="kf-out" default="none">
      <li ref={ref as React.RefObject<HTMLLIElement>} className="kf-tile" style={style}>
        <Link href={item.href} className="kf-tile-a" {...handlers}>
          <MediaMorph id={item.id}>
            <Media item={item} live={live} video={video} />
          </MediaMorph>
          <span className="kf-cap">
            <span className="kf-cap-t">
              <span className="kf-mu kf-num">{pad(item.n)}</span>
              <TitleMorph id={item.id}>
                <span className="kf-cap-title">{item.title}</span>
              </TitleMorph>
            </span>
            {caption(item) && <span className="kf-cap-m">{caption(item)}</span>}
          </span>
        </Link>
      </li>
    </ViewTransition>
  );
}

/**
 * The end of a project page: the next piece's title in Title size beside its
 * still, which plays on hover. Its title and media carry the same names as
 * the next page's, so following it morphs one into the other.
 */
export function KfNext({ item }: { item: WorkItem }) {
  const { ref, live, handlers, video } = usePlayback(item, false);
  return (
    <section className="kf-sec kf-g kf-next-sec" ref={ref as React.RefObject<HTMLElement>}>
      <div className="kf-rail">
        <span className="kf-rail-t">Next piece</span>
        <span className="kf-mu">{pad(item.n)}</span>
      </div>
      <Link href={item.href} className="kf-body kf-next" {...handlers}>
        <TitleMorph id={item.id}>
          <span className="kf-title kf-next-t">{item.title}</span>
        </TitleMorph>
        <span className="kf-next-m">
          <MediaMorph id={item.id}>
            <Media item={item} live={live} video={video} />
          </MediaMorph>
        </span>
      </Link>
    </section>
  );
}

/* ---------- Index ---------- */

/**
 * The same pieces as a list, like an editor's bin: number, title, client,
 * year. With a mouse, a monitor beside the list glides on a spring to sit
 * level with the row under the pointer and shows that piece, and moving
 * across the row scrubs its video. On touch, each row carries a small still
 * instead.
 */
function Index({ items }: { items: WorkItem[] }) {
  const list = useRef<HTMLOListElement>(null);
  const mon = useRef<HTMLDivElement>(null);
  const vid = useRef<HTMLVideoElement>(null);
  const rowEl = useRef<HTMLElement | null>(null);
  const spring = useRef(follower(0, 170));
  const goal = useRef(0);
  const raf = useRef(0);
  const fresh = useRef(true);
  const [cur, setCur] = useState<WorkItem | null>(null);
  const [scrubbed, setScrubbed] = useState(false);

  const paint = (y: number) => {
    if (mon.current) mon.current.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0)`;
  };
  // The monitor's glide: a critically damped spring, stepped only from a new target until it settles.
  const glide = (y: number) => {
    goal.current = y;
    spring.current.set(y);
    if (raf.current) return;
    let last = 0;
    const tick = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      const was = spring.current.get();
      const x = spring.current.step(dt);
      const done = dt > 0 && Math.abs(x - goal.current) < 0.1 && Math.abs(x - was) < 0.05;
      if (done) spring.current.jump(goal.current);
      paint(done ? goal.current : x);
      raf.current = done ? 0 : requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  };
  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  // Level with the row: measured after the new piece's ratio has sized the monitor.
  useLayoutEffect(() => {
    const m = mon.current, r = rowEl.current, l = list.current;
    if (!m || !r || !l || !cur) return;
    const y = clamp(r.offsetTop + r.offsetHeight / 2 - m.offsetHeight / 2, 0, Math.max(0, l.offsetHeight - m.offsetHeight));
    if (fresh.current || reducedMotion()) {
      cancelAnimationFrame(raf.current);
      raf.current = 0;
      spring.current.jump(y);
      paint(y);
      fresh.current = false;
    } else glide(y);
    // glide and paint only touch refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cur]);

  const enter = (it: WorkItem, el: HTMLElement) => {
    if (!matchMedia(FINE).matches) return;
    rowEl.current = el;
    if (cur?.id !== it.id) {
      setScrubbed(false);
      setCur(it);
    } else {
      // Same piece, re-measure (the row may have moved).
      const m = mon.current!;
      glide(clamp(el.offsetTop + el.offsetHeight / 2 - m.offsetHeight / 2, 0, Math.max(0, list.current!.offsetHeight - m.offsetHeight)));
    }
  };

  // Scrubbing: the pointer's place across the row is the place in the video. Not with reduced motion.
  const pending = useRef<number | null>(null);
  const scrub = (e: React.PointerEvent<HTMLElement>, it: WorkItem) => {
    const v = vid.current;
    if (!v || cur?.id !== it.id || !it.video || saveData() || reducedMotion()) return;
    const b = e.currentTarget.getBoundingClientRect();
    const f = clamp((e.clientX - b.left) / b.width);
    if (pending.current === null)
      requestAnimationFrame(() => {
        const at = pending.current!;
        pending.current = null;
        if (!Number.isFinite(v.duration)) return;
        const t = at * Math.max(0, v.duration - 0.05);
        if ("fastSeek" in v && typeof v.fastSeek === "function") v.fastSeek(t);
        else v.currentTime = t;
      });
    pending.current = f;
  };

  return (
    <div className="kf-index" onPointerLeave={() => setCur(null)}>
      <ol ref={list} className="kf-rows">
        {items.map((it) => (
          <ViewTransition key={it.id} name={`kf-row-${it.id}`} update="kf-move" enter="kf-in" exit="kf-out" default="none">
            <li>
              <Link
                href={it.href}
                className={`kf-row${cur?.id === it.id ? " is-on" : ""}`}
                onPointerEnter={(e) => enter(it, e.currentTarget)}
                onPointerMove={(e) => scrub(e, it)}
                onFocus={(e) => enter(it, e.currentTarget)}
              >
                {it.thumb && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img className="kf-row-still" src={it.thumb} alt="" loading="lazy" decoding="async" />
                )}
                <span className="kf-num">{pad(it.n)}</span>
                <TitleMorph id={it.id}>
                  <span className="kf-row-t">{it.title}</span>
                </TitleMorph>
                <span className="kf-row-c">{it.client ?? it.category ?? ""}</span>
                <span className="kf-row-y">{it.year ?? ""}</span>
              </Link>
            </li>
          </ViewTransition>
        ))}
      </ol>
      <div ref={mon} className={`kf-monitor${cur ? " is-on" : ""}`} aria-hidden="true" style={{ ["--r" as string]: cur?.ratio ?? 16 / 9 }}>
        {cur && (
          <span className={`kf-frame${scrubbed ? " is-live" : ""}`}>
            {cur.thumb && (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={`s${cur.id}`} className="kf-still" src={cur.thumb} alt="" decoding="async" />
            )}
            {cur.video && !saveData() && !reducedMotion() && <video key={`v${cur.id}`} ref={vid} className="kf-vid" src={cur.video} muted playsInline preload="auto" onSeeked={() => setScrubbed(true)} />}
          </span>
        )}
      </div>
    </div>
  );
}
