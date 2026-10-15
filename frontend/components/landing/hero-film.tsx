"use client";

/**
 * The landing page's opening: one continuous, scroll-driven shot.
 *
 *   1. Hero. "Send the cut. Get paid." with the record dot as the full stop.
 *      A liquid glass lens rides the cursor over the headline.
 *   2. Scroll, and the record dot opens into the review player (a clip-path
 *      morph from the dot's exact box to the player's).
 *   3. The scroll becomes the playhead. Six chapters play out on one clip:
 *      watermarked preview → notes on the frame → v2 → approval issues the
 *      invoice → payment → the master unlocks.
 *
 * Everything is a pure function of scroll progress (no timers, so it scrubs
 * backwards perfectly). Layout is measured on resize only; each frame is
 * arithmetic plus a handful of style writes. The footage is a WebGL shader
 * (footage.ts). Reduced motion gets the same content, stacked and still.
 */
import Link from "next/link";
import { useRef, type CSSProperties } from "react";
import { getScroll } from "@/lib/motion/scroll";
import { ticker } from "@/lib/motion/ticker";
import { ease, lerp, range } from "@/lib/motion/math";
import { addScene } from "@/lib/motion/scenes";
import { Footage } from "./footage";
import { HeroLens } from "./hero-lens";
import { Glass } from "@/components/glass/glass";
import { DepthIcon } from "@/components/icons/depth-icon";
import { useIsoLayoutEffect, useReducedMotion } from "@/components/motion/hooks";

/** Scroll length of the pinned shot, in viewport heights. */
const SCREENS = 6.4;

const CHAPTERS = [
  { key: "preview", n: "01", label: "Preview", a: 1.15, b: 2.15, title: "Every preview is burned in.", body: "Your client's name drifts across every frame, rendered into the pixels on our servers at 720p. There is no overlay to delete and no file to right-click." },
  { key: "notes", n: "02", label: "Notes", a: 2.15, b: 3.1, title: "Notes land on the frame.", body: "Clients click the moment they mean. You get 00:00:14:08 and a sentence, instead of “the bit near the end” in a voice note." },
  { key: "versions", n: "03", label: "Versions", a: 3.1, b: 3.95, title: "v2 on the same link.", body: "Upload the next cut to the same review link. Every version is kept, and you resolve notes as you fix them." },
  { key: "approve", n: "04", label: "Approval", a: 3.95, b: 4.8, title: "Approval sends the invoice.", body: "The moment a one-time client approves, the invoice is issued. No awkward follow-up message, no spreadsheet." },
  { key: "paid", n: "05", label: "Payment", a: 4.8, b: 5.6, title: "Paid into your own account.", body: "Clients pay through your Razorpay. Every payment is verified on the server against the invoice, and we never hold your money." },
  { key: "unlock", n: "06", label: "Unlock", a: 5.6, b: SCREENS, title: "The master unlocks itself.", body: "Full quality, no watermark, the moment the payment clears. Retainer clients unlock on approval, inside a paid month." },
] as const;

const CLIP_SECONDS = 42;
const FPS = 24;

function timecode(sec: number) {
  const f = Math.floor((sec % 1) * FPS);
  const s = Math.floor(sec) % 60, m = Math.floor(sec / 60) % 60, h = Math.floor(sec / 3600);
  return [h, m, s, f].map((n) => String(n).padStart(2, "0")).join(":");
}

type Geo = {
  vw: number;
  vh: number;
  wide: boolean;
  dot: { x: number; y: number; s: number };
  film: { x: number; y: number; w: number; h: number };
};

type Status = "review" | "changes" | "review2" | "approved" | "paid" | "unlocked";

function statusAt(S: number): Status {
  if (S < 2.45) return "review";
  if (S < 3.35) return "changes";
  if (S < 4.2) return "review2";
  if (S < 5.0) return "approved";
  if (S < 5.75) return "paid";
  return "unlocked";
}

export function HeroFilm({ cta = { href: "/signup", label: "Start free for 14 days" } }: { cta?: { href: string; label: string } }) {
  const reduced = useReducedMotion();
  const track = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const hero = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const dotSlot = useRef<HTMLSpanElement>(null);
  const film = useRef<HTMLDivElement>(null);
  const player = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const side = useRef<HTMLDivElement>(null);
  const tc = useRef<HTMLSpanElement>(null);
  const tcBar = useRef<HTMLSpanElement>(null);
  const amount = useRef<HTMLSpanElement>(null);

  useIsoLayoutEffect(() => {
    if (reduced) {
      // Still frame: the notes chapter, sized by CSS, painted once.
      const c = canvas.current, P = player.current;
      if (!c || !P) return;
      const f = new Footage(c);
      const paint = () => {
        f.resize(P.clientWidth, P.clientHeight);
        f.render({ play: 0.34, grade: 0.7, quality: 1, time: 3 });
      };
      paint();
      const ro = new ResizeObserver(paint);
      ro.observe(P);
      return () => {
        ro.disconnect();
        f.destroy();
      };
    }
    const T = track.current!, St = stage.current!, F = film.current!, P = player.current!, Sd = side.current!;
    const H = hero.current!, TT = title.current!;
    const caps = [...Sd.querySelectorAll<HTMLElement>("[data-cap]")];
    const idx = [...Sd.querySelectorAll<HTMLElement>("[data-idx]")];
    const lines = [...TT.querySelectorAll<HTMLElement>("[data-line]")];
    const fade = [...H.querySelectorAll<HTMLElement>("[data-fade]")];

    const geo: Geo = { vw: 0, vh: 0, wide: true, dot: { x: 0, y: 0, s: 0 }, film: { x: 0, y: 0, w: 0, h: 0 } };
    let footage: Footage | null = null;
    if (canvas.current) {
      footage = new Footage(canvas.current);
      if (!footage.ok) St.dataset.nogl = "";
    }

    const uniforms = { play: 0.05, grade: 0, quality: 0, time: 0 };
    let S = 0;
    let lastStatus = "";
    let lastCh = -1;
    let lastTc = "";

    const measure = () => {
      const sr = St.getBoundingClientRect();
      const vw = sr.width, vh = sr.height;
      const wide = vw >= 960;
      let w: number, h: number, x: number, y: number;
      if (wide) {
        w = vw * 0.58;
        h = (w * 9) / 16;
        if (h > vh * 0.7) {
          h = vh * 0.7;
          w = (h * 16) / 9;
        }
        x = vw * 0.955 - w;
        y = (vh - h) / 2 + 28;
      } else {
        w = vw - 32;
        h = (w * 9) / 16;
        x = 16;
        y = Math.max(76, vh * 0.12);
      }
      // The dot's box, ignoring our own transforms on the headline.
      const dr = dotSlot.current!.getBoundingClientRect();
      geo.vw = vw;
      geo.vh = vh;
      geo.wide = wide;
      geo.dot = { x: dr.left - sr.left, y: dr.top - sr.top, s: dr.width };
      geo.film = { x, y, w, h };
      P.style.left = `${x}px`;
      P.style.top = `${y}px`;
      P.style.width = `${w}px`;
      P.style.height = `${h}px`;
      Sd.style.setProperty("--film-y", `${y + h}px`);
      footage?.resize(w, h);
      St.toggleAttribute("data-wide", wide);
    };

    const clipFor = (m: number) => {
      const { dot, film: f, vw, vh } = geo;
      // inset(top right bottom left round r), in stage coordinates.
      const t = lerp(dot.y, f.y, m), l = lerp(dot.x, f.x, m);
      const r = lerp(vw - (dot.x + dot.s), vw - (f.x + f.w), m);
      const b = lerp(vh - (dot.y + dot.s), vh - (f.y + f.h), m);
      const rad = lerp(dot.s / 2, geo.wide ? 18 : 12, ease.outCubic(m));
      return `inset(${t.toFixed(1)}px ${r.toFixed(1)}px ${b.toFixed(1)}px ${l.toFixed(1)}px round ${rad.toFixed(1)}px)`;
    };

    const paintFootage = (time: number) => {
      if (!footage) return;
      uniforms.time = time / 1000;
      footage.render(uniforms);
    };

    const update = (p: number) => {
      S = p * SCREENS;

      // 1. hero type steps back
      const out = range(S, 0.12, 0.85);
      const base = geo.wide ? 125 : 104;
      lines.forEach((l, i) => {
        const k = ease.inOut(range(S, 0.1 + i * 0.12, 0.8 + i * 0.1));
        l.style.transform = `translate3d(${(i === 0 ? -1 : 0) * k * 6}vw, ${-k * (i === 0 ? 28 : 0)}px, 0)`;
        l.style.opacity = String(1 - k);
        // the width axis: the line narrows as it leaves
        l.style.fontVariationSettings = `"wdth" ${(base - k * 40).toFixed(1)}`;
      });
      fade.forEach((el) => {
        el.style.opacity = String(1 - out * 1.6);
        el.style.transform = `translate3d(0, ${-out * 40}px, 0)`;
      });
      H.style.visibility = out >= 1 && S > 1 ? "hidden" : "";

      // 2. the record dot opens into the player
      const m = ease.inOut(range(S, 0.32, 1.22));
      F.style.clipPath = clipFor(m);
      F.style.setProperty("--red", String(1 - range(S, 0.72, 1.25)));
      St.style.setProperty("--glow", String(1 - range(S, 0.2, 0.7)));

      // 3. the story
      const sideIn = range(S, 1.0, 1.4);
      Sd.style.opacity = String(sideIn);
      Sd.style.transform = `translate3d(0, ${(1 - ease.outCubic(sideIn)) * 30}px, 0)`;
      Sd.style.pointerEvents = sideIn > 0.5 ? "" : "none";

      let ch = 0;
      CHAPTERS.forEach((c, i) => {
        const inn = range(S, c.a - 0.05, c.a + 0.22);
        const outK = i === CHAPTERS.length - 1 ? 0 : range(S, c.b - 0.22, c.b + 0.05);
        const v = ease.outCubic(inn) * (1 - ease.inOut(outK));
        caps[i].style.setProperty("--v", v.toFixed(3));
        caps[i].style.setProperty("--y", `${((1 - inn) * 26 - outK * 26).toFixed(1)}px`);
        caps[i].style.visibility = v < 0.01 ? "hidden" : "";
        if (S >= c.a) ch = i;
        idx[i].style.setProperty("--k", range(S, c.a, c.b).toFixed(3));
      });
      if (ch !== lastCh) {
        lastCh = ch;
        idx.forEach((el, i) => el.toggleAttribute("data-on", i === ch));
        St.dataset.ch = CHAPTERS[ch].key;
      }

      // the clip's playhead, grade and quality
      uniforms.play = lerp(0.04, 0.96, range(S, 1.1, 6.1));
      uniforms.grade = ease.inOut(range(S, 3.2, 3.6));
      uniforms.quality = ease.inOut(range(S, 5.7, 6.15));
      const sec = uniforms.play * CLIP_SECONDS;
      const code = timecode(sec);
      if (code !== lastTc) {
        lastTc = code;
        if (tc.current) tc.current.textContent = code;
        if (tcBar.current) tcBar.current.textContent = code.slice(3, 8);
      }
      P.style.setProperty("--play", uniforms.play.toFixed(4));
      P.style.setProperty("--pin1", range(S, 2.3, 2.45).toFixed(3));
      P.style.setProperty("--pin2", range(S, 2.62, 2.77).toFixed(3));
      P.style.setProperty("--note1", (range(S, 2.38, 2.6) * (1 - range(S, 3.25, 3.45))).toFixed(3));
      P.style.setProperty("--note2", (range(S, 2.7, 2.92) * (1 - range(S, 3.3, 3.5))).toFixed(3));
      P.style.setProperty("--resolved", range(S, 3.2, 3.4).toFixed(3));
      P.style.setProperty("--ver", uniforms.grade.toFixed(3));
      P.style.setProperty("--press", (range(S, 4.05, 4.15) * (1 - range(S, 4.15, 4.25))).toFixed(3));
      P.style.setProperty("--inv", ease.outCubic(range(S, 4.25, 4.6)).toFixed(3));
      P.style.setProperty("--paid", ease.outCubic(range(S, 4.95, 5.2)).toFixed(3));
      P.style.setProperty("--inv-out", ease.inOut(range(S, 5.55, 5.8)).toFixed(3));
      P.style.setProperty("--u", ease.inOut(range(S, 5.65, 6.05)).toFixed(3));
      P.style.setProperty("--master", ease.outCubic(range(S, 5.95, 6.3)).toFixed(3));
      if (amount.current) {
        const k = range(S, 4.95, 5.2);
        amount.current.textContent = `₹${Math.round(45000 * (k === 0 ? 1 : ease.outCubic(k))).toLocaleString("en-IN")}`;
      }
      const st = statusAt(S);
      if (st !== lastStatus) {
        lastStatus = st;
        P.dataset.status = st;
      }
      St.style.setProperty("--S", S.toFixed(3));
      paintFootage(ticker.time || performance.now());
    };

    measure();
    St.dataset.live = "";
    const unScene = addScene(T, { start: { el: 0, vp: 0 }, end: { el: 1, vp: 1 }, update: (p) => update(p) });

    // Keep the water moving while the player is on screen and the page is
    // still; scrolling already repaints every frame.
    let visible = false;
    let frames = 0;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(St);
    const idle = ticker.add((t) => {
      if (!visible || S < 0.4 || S > SCREENS + 0.5) return;
      if (getScroll().state.velocity !== 0) return;
      if (++frames % 2) return; // 30 fps is plenty for shimmer
      paintFootage(t);
    }, "write");

    const ro = new ResizeObserver(() => {
      measure();
      update(S / SCREENS);
    });
    ro.observe(St);
    document.fonts?.ready.then(() => {
      measure();
      update(S / SCREENS);
    });

    return () => {
      unScene();
      idle();
      io.disconnect();
      ro.disconnect();
      footage?.destroy();
      delete St.dataset.live;
    };
  }, [reduced]);

  const jump = (i: number) => {
    const T = track.current;
    if (!T) return;
    const scroll = getScroll();
    const top = T.getBoundingClientRect().top + window.scrollY;
    const span = T.offsetHeight - (scroll.state.vh || window.innerHeight);
    scroll.scrollTo(top + ((CHAPTERS[i].a + 0.3) / SCREENS) * span);
  };

  return (
    <section ref={track} className="hf" data-reduced={reduced ? "" : undefined} style={{ "--screens": SCREENS } as CSSProperties} aria-label="Dailie: send the cut, get paid">
      <div ref={stage} className="hf-stage">
        <div ref={hero} className="hf-hero">
          <div className="hf-top" data-fade>
            <p className="hf-kicker">
              <span className="hf-rec" aria-hidden="true" /> Portfolio and client delivery for video editors
            </p>
            <div className="hf-cue" aria-hidden="true">
              Scroll to roll
              <i />
            </div>
          </div>
          <h1 ref={title} className="hf-title" data-cursor="none">
            <span className="hf-line" data-line>
              Send the cut.
            </span>
            <span className="hf-line hf-line-2" data-line>
              Get paid<span ref={dotSlot} className="hf-dot" aria-hidden="true" />
              <span className="sr-only">.</span>
            </span>
          </h1>
          <div className="hf-foot" data-fade>
            <p className="hf-sub">Watermarked previews, notes on the exact frame, invoices, and masters that unlock the moment you&apos;re paid. Plus a portfolio site that looks like yours.</p>
            <div className="hf-cta">
              <Link href={cta.href} className="btn btn-primary hf-btn" data-cursor="snap">
                {cta.label}
              </Link>
              <Link href="/demo/timecode" className="btn btn-secondary hf-btn" data-cursor="snap">
                See a sample site
              </Link>
            </div>
          </div>
          {!reduced && <HeroLens titleRef={title} />}
        </div>

        <div ref={film} className="hf-film">
          <div className="hf-red" aria-hidden="true" />
          <div ref={player} className="hf-player" data-status="review" role="img" aria-label="A client review player: a sunset clip with a burned-in watermark, timestamped notes, an invoice and the unlocked master">
            <canvas ref={canvas} className="hf-canvas" />
            <div className="hf-wm" aria-hidden="true">
              {Array.from({ length: 7 }, (_, r) => (
                <span key={r} style={{ "--r": r } as CSSProperties}>
                  {"ACME STUDIOS · PREVIEW · NOT FOR DISTRIBUTION · ".repeat(3)}
                </span>
              ))}
            </div>
            <span className="hf-burn" aria-hidden="true">
              <span className="hf-burn-q">PREVIEW 720p</span> <span ref={tc}>00:00:01:16</span>
            </span>

            <div className="hf-bar">
              <span className="hf-bar-title">
                <b>Acme Studios</b> <span>Brand film</span>
              </span>
              <span className="hf-ver" aria-hidden="true">
                <i className="hf-ver-thumb" />
                <span>v1</span>
                <span>v2</span>
              </span>
              <span className="hf-status" aria-hidden="true">
                <span data-s="review">In review</span>
                <span data-s="changes">Changes requested</span>
                <span data-s="review2">v2 in review</span>
                <span data-s="approved">Approved</span>
                <span data-s="paid">Paid</span>
                <span data-s="unlocked">Unlocked</span>
              </span>
            </div>

            <Glass className="hf-note hf-note-1" radius={14} strength={16}>
              <span className="hf-note-av">R</span>
              <span>
                <span className="hf-note-meta">Riya · 00:00:14:08</span>
                <span className="hf-note-t">Hold on her face 12 frames longer before the cut.</span>
              </span>
              <span className="hf-note-ok">Resolved</span>
            </Glass>
            <Glass className="hf-note hf-note-2" radius={14} strength={16}>
              <span className="hf-note-av">R</span>
              <span>
                <span className="hf-note-meta">Riya · 00:00:26:02</span>
                <span className="hf-note-t">Logo a touch smaller on the end card?</span>
              </span>
              <span className="hf-note-ok">Resolved</span>
            </Glass>

            <Glass className="hf-invoice" radius={16} strength={22}>
              <span className="hf-inv-k">Invoice INV-0042</span>
              <span className="hf-inv-row">
                <span>Brand film, v2</span>
                <span>₹45,000</span>
              </span>
              <span className="hf-inv-total">
                <span ref={amount} className="tabular">
                  ₹45,000
                </span>
                <span className="hf-inv-state">
                  <span>Due on approval</span>
                  <span>Paid by UPI</span>
                </span>
              </span>
            </Glass>

            <Glass className="hf-master" radius={18} strength={24}>
              <DepthIcon name="unlock" size={22} plate />
              <span>
                <span className="hf-master-k">Master unlocked</span>
                <span className="hf-master-v">4K ProRes 422 HQ · 2.1 GB</span>
              </span>
              <span className="hf-master-dl">Download</span>
            </Glass>

            <div className="hf-scrub">
              <span className="hf-scrub-tc tabular" ref={tcBar}>
                00:01
              </span>
              <span className="hf-track">
                <i className="hf-track-fill" />
                <i className="hf-pin hf-pin-1" />
                <i className="hf-pin hf-pin-2" />
                <i className="hf-head" />
              </span>
              <span className="hf-approve">
                <span>Approve</span>
                <span>Approved</span>
              </span>
            </div>
          </div>
        </div>

        <div ref={side} className="hf-side">
          <ol className="hf-index">
            {CHAPTERS.map((c, i) => (
              <li key={c.key} data-idx>
                <button type="button" onClick={() => jump(i)} data-cursor="snap">
                  <span className="hf-index-n">{c.n}</span>
                  <span className="hf-index-l">{c.label}</span>
                  <i />
                </button>
              </li>
            ))}
          </ol>
          <div className="hf-caps">
            {CHAPTERS.map((c) => (
              <div key={c.key} className="hf-cap" data-cap>
                <h2>{c.title}</h2>
                <p>{c.body}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
