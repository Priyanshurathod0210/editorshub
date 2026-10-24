"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { CONTACT_SKY, MAILBOX, PAPER_PLANE, SLING, SLINGSHOT } from "./scene";

type Sky = keyof typeof CONTACT_SKY;
type Phase = "idle" | "pull" | "fly" | "landed" | "missed";
type V = { x: number; y: number };

const SKY_W = 1536, SKY_H = 1024;
const MAX_PULL = 120;

const noop = () => () => {};

/** The visitor's own time of day picks the sky when the editor leaves it on auto. */
const skyNow = (): Sky => {
  const h = new Date().getHours();
  return h >= 6 && h < 16 ? "day" : h >= 16 && h < 19 ? "dusk" : "night";
};

/**
 * Contact, in the sky. The heading and the email come first; under them,
 * a slingshot holds a paper plane. Pull it back, aim and let go: land it in
 * the mailbox and the editor's email is copied. Enter on the plane throws a
 * perfect one, so the game never blocks anything.
 */
export function DdContact({
  title,
  intro,
  email,
  sky,
  game,
  form,
  children,
}: {
  title: string;
  intro: ReactNode;
  email: string | null;
  sky: Sky | "auto";
  game: { label: string; landed: string } | null;
  form: ReactNode;
  children: ReactNode;
}) {
  // The server can't know the visitor's hour, so it draws dusk and the browser corrects it.
  const local = useSyncExternalStore(noop, skyNow, () => "dusk" as Sky);
  const time = sky === "auto" ? local : sky;

  return (
    <section id="contact" className={`dd-contact dd-sky-${time}`} aria-labelledby="dd-contact-h">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="dd-contact-sky" src={CONTACT_SKY[time]} alt="" loading="lazy" decoding="async" />
      <div className="dd-contact-t">
        <h2 id="dd-contact-h">{title}</h2>
        <p>{intro}</p>
        {game && <Steps />}
        {form && <div className="dd-form">{form}</div>}
      </div>
      {game && <Game time={time} email={email} label={game.label} landed={game.landed} />}
      <div className="dd-contact-foot">{children}</div>
    </section>
  );
}

/** The three steps, lit by the game through a data attribute on the section. */
function Steps() {
  return (
    <ol className="dd-steps">
      <li>Pull back</li>
      <li>Aim at the mailbox</li>
      <li>Let go</li>
    </ol>
  );
}

function Game({ time, email, label, landed }: { time: Sky; email: string | null; label: string; landed: string }) {
  const box = useRef<HTMLDivElement>(null);
  const sling = useRef<HTMLDivElement>(null);
  const plane = useRef<HTMLButtonElement>(null);
  const bands = useRef<SVGPolylineElement>(null);
  const aim = useRef<SVGGElement>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [geo, setGeo] = useState<{ W: number; H: number; f: V; a: V; b: V; m: V; r: number } | null>(null);
  const live = useRef({ p: { x: 0, y: 0 }, v: { x: 0, y: 0 }, raf: 0 });

  // Where the rings, the rest point and the mailbox are, in the game box's pixels. The sky is
  // drawn with object-fit: cover, so the mailbox moves with the crop.
  useEffect(() => {
    const el = box.current!;
    const measure = () => {
      const r = el.getBoundingClientRect();
      const sr = sling.current!.getBoundingClientRect();
      const at = (q: V): V => ({ x: sr.left - r.left + q.x * sr.width, y: sr.top - r.top + q.y * sr.height });
      const mb = MAILBOX[time];
      const k = Math.max(r.width / SKY_W, r.height / SKY_H);
      // The crop follows the picture's object-position (phones shift it to keep the mailbox in).
      const img = el.parentElement?.querySelector<HTMLImageElement>(".dd-contact-sky");
      const [px, py] = (img ? getComputedStyle(img).objectPosition : "50% 50%").split(" ").map((v) => (v.endsWith("%") ? parseFloat(v) / 100 : 0.5));
      const ox = (r.width - SKY_W * k) * px, oy = (r.height - SKY_H * k) * (py ?? 0.5);
      setGeo({ W: r.width, H: r.height, f: at(SLING.rest), a: at(SLING.l), b: at(SLING.r), m: { x: ox + mb.x * SKY_W * k, y: oy + mb.y * SKY_H * k }, r: mb.r * SKY_W * k });
    };
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    measure();
    const l = live.current;
    return () => {
      ro.disconnect();
      cancelAnimationFrame(l.raf);
    };
  }, [time]);

  useEffect(() => {
    box.current?.closest(".dd-contact")?.setAttribute("data-step", phase === "idle" ? "1" : phase === "pull" ? "2" : "3");
  }, [phase]);

  const speed = (g: NonNullable<typeof geo>) => Math.max(g.W, g.H) * 1.15;
  const gravity = (g: NonNullable<typeof geo>) => g.H * 1.2;

  const place = (p: V, angle: number) => {
    if (!geo || !plane.current) return;
    plane.current.style.transform = `translate3d(${p.x}px,${p.y}px,0) rotate(${angle}deg)`;
    const { a, b } = geo;
    bands.current?.setAttribute("points", `${a.x},${a.y} ${p.x},${p.y} ${b.x},${b.y}`);
  };

  const drawAim = (v: V | null) => {
    const g = aim.current;
    if (!g || !geo) return;
    g.replaceChildren();
    if (!v) return;
    const G = gravity(geo);
    for (let i = 1; i < 16; i++) {
      const t = i * 0.055;
      const c = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      c.setAttribute("cx", String(geo.f.x + v.x * t));
      c.setAttribute("cy", String(geo.f.y + v.y * t + 0.5 * G * t * t));
      c.setAttribute("r", String(Math.max(1.2, 3.4 - i * 0.14)));
      g.appendChild(c);
    }
  };

  const reset = () => {
    if (!geo) return;
    setPhase("idle");
    place(geo.f, 0);
  };

  useEffect(() => {
    if (geo && (phase === "idle" || phase === "missed")) place(geo.f, 0);
    // place reads geo; it only needs a repaint when the box changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geo]);

  const fly = (v0: V) => {
    if (!geo) return;
    const l = live.current;
    const G = gravity(geo);
    l.p = { ...geo.f };
    l.v = { ...v0 };
    setPhase("fly");
    drawAim(null);
    bands.current?.setAttribute("points", `${geo.a.x},${geo.a.y} ${geo.f.x},${geo.f.y + 6} ${geo.b.x},${geo.b.y}`);
    let last = performance.now();
    const step = (t: number) => {
      const dt = Math.min(0.033, (t - last) / 1000);
      last = t;
      l.v.y += G * dt;
      l.p.x += l.v.x * dt;
      l.p.y += l.v.y * dt;
      plane.current!.style.transform = `translate3d(${l.p.x}px,${l.p.y}px,0) rotate(${(Math.atan2(l.v.y, l.v.x) * 180) / Math.PI}deg)`;
      if (Math.hypot(l.p.x - geo.m.x, l.p.y - geo.m.y) < geo.r) {
        plane.current!.style.transform = `translate3d(${geo.m.x}px,${geo.m.y}px,0) scale(0.2)`;
        setPhase("landed");
        if (email) navigator.clipboard?.writeText(email).catch(() => {});
        l.raf = 0;
        setTimeout(reset, 3200);
        return;
      }
      if (l.p.x > geo.W + 60 || l.p.y > geo.H + 60 || l.p.x < -60) {
        setPhase("missed");
        l.raf = 0;
        setTimeout(reset, 1400);
        return;
      }
      l.raf = requestAnimationFrame(step);
    };
    l.raf = requestAnimationFrame(step);
  };

  const pullOf = (e: React.PointerEvent): V => {
    const r = box.current!.getBoundingClientRect();
    const d = { x: e.clientX - r.left - geo!.f.x, y: e.clientY - r.top - geo!.f.y };
    const n = Math.hypot(d.x, d.y);
    return n > MAX_PULL ? { x: (d.x / n) * MAX_PULL, y: (d.y / n) * MAX_PULL } : d;
  };
  const launchOf = (d: V): V => {
    const k = speed(geo!) / MAX_PULL;
    return { x: -d.x * k, y: -d.y * k };
  };

  const down = (e: React.PointerEvent) => {
    if (!geo || (phase !== "idle" && phase !== "missed")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setPhase("pull");
  };
  const move = (e: React.PointerEvent) => {
    if (phase !== "pull") return;
    const d = pullOf(e);
    place({ x: geo!.f.x + d.x, y: geo!.f.y + d.y }, (Math.atan2(-d.y, -d.x) * 180) / Math.PI);
    drawAim(launchOf(d));
  };
  const up = (e: React.PointerEvent) => {
    if (phase !== "pull") return;
    const d = pullOf(e);
    if (Math.hypot(d.x, d.y) < 14) {
      drawAim(null);
      return reset();
    }
    fly(launchOf(d));
  };
  // A perfect throw for the keyboard: the launch that reaches the mailbox in about a second.
  const key = (e: React.KeyboardEvent) => {
    if (!geo || (e.key !== "Enter" && e.key !== " ") || (phase !== "idle" && phase !== "missed")) return;
    e.preventDefault();
    const T = 1.05, G = gravity(geo);
    fly({ x: (geo.m.x - geo.f.x) / T, y: (geo.m.y - geo.f.y - 0.5 * G * T * T) / T });
  };

  const hint = geo && `M ${geo.f.x} ${geo.f.y} Q ${(geo.f.x + geo.m.x) / 2} ${Math.min(geo.f.y, geo.m.y) - geo.H * 0.32} ${geo.m.x} ${geo.m.y}`;

  return (
    <div ref={box} className={`dd-game is-${phase}`}>
      <svg className="dd-game-svg" aria-hidden="true">
        {hint && phase === "idle" && <path d={hint} className="dd-game-hint" />}
        <g ref={aim} className="dd-game-aim" />
        <polyline ref={bands} className="dd-game-band" />
      </svg>
      {geo && (
        <span className="dd-mailbox" style={{ left: geo.m.x, top: geo.m.y, width: geo.r * 2.6, height: geo.r * 2.6 }} aria-hidden="true">
          <b>{label}</b>
        </span>
      )}
      <div ref={sling} className="dd-sling" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={SLINGSHOT} alt="" />
        {phase === "idle" && <b className="dd-drag">Drag me back</b>}
      </div>
      <button
        ref={plane}
        type="button"
        className="dd-plane"
        aria-label={`Throw the paper plane at the mailbox${email ? ` (copies ${email})` : ""}`}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={reset}
        onKeyDown={key}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={PAPER_PLANE} alt="" draggable={false} />
      </button>
      <p className="dd-game-say" role="status">
        {phase === "landed" ? landed : phase === "missed" ? "So close. Pull it back again." : ""}
      </p>
    </div>
  );
}
