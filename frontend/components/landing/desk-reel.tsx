"use client";

import { useEffect, useRef, useState } from "react";
import { clamp, follower, reducedMotion, visibleLoop } from "@/templates/motion-utils";

export const STEPS = [
  { t: "Upload", b: "Drop your export. We burn a moving watermark into a 720p preview on our servers; the master never leaves storage." },
  { t: "Review", b: "Your client pauses on a frame and types the note right there. It lands pinned to that exact timecode." },
  { t: "Revise", b: "Upload v2. Every note stays pinned to the version it was about, so nobody argues over which cut." },
  { t: "Approve", b: "One click from the client marks the cut final. What was approved is exactly what gets paid for." },
  { t: "Get paid", b: "The invoice goes out on its own. UPI, cards or netbanking, straight into your own Razorpay." },
  { t: "Unlock", b: "The second the payment clears, the watermark is gone and the full-quality master is theirs." },
];

const tc = (sec: number) => {
  const f = Math.floor(sec * 24);
  return [Math.floor(f / 86400), Math.floor(f / 1440) % 60, Math.floor(f / 24) % 60, f % 24].map((n) => String(n).padStart(2, "0")).join(":");
};

/**
 * "From first cut to paid master": a pinned stage that plays the whole
 * delivery loop as you scroll. Scroll position is the playhead; each sixth of
 * the section is one step, and `--q` is the progress inside the current step.
 */
export function DeskReel() {
  const root = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const tcRef = useRef<HTMLSpanElement>(null);
  const [step, setStep] = useState(0);

  useEffect(() => {
    const el = root.current!;
    if (reducedMotion()) {
      // Still readable: the stage shows the final, unlocked state and the
      // step list becomes plain content.
      el.dataset.still = "1";
      el.style.setProperty("--q", "1");
      el.dataset.step = String(STEPS.length - 1); // the finished, unlocked frame
      return;
    }
    const head = follower(0, 120);
    let lastStep = -1;
    let last = performance.now();
    return visibleLoop(el, (ts) => {
      const dt = Math.min(0.05, (ts - last) / 1000);
      last = ts;
      const r = el.getBoundingClientRect();
      const span = r.height - window.innerHeight;
      head.set(clamp(-r.top / Math.max(1, span)));
      const p = head.step(dt);
      const s = Math.min(STEPS.length - 1, Math.floor(p * STEPS.length));
      const q = clamp(p * STEPS.length - s);
      el.style.setProperty("--p", p.toFixed(4));
      el.style.setProperty("--q", q.toFixed(4));
      if (s !== lastStep) {
        lastStep = s;
        setStep(s);
      }
      if (tcRef.current) tcRef.current.textContent = tc(12 + p * 96);
    });
  }, []);

  const jump = (i: number) => {
    const el = root.current!;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const span = el.offsetHeight - window.innerHeight;
    window.scrollTo({ top: top + span * ((i + 0.5) / STEPS.length), behavior: reducedMotion() ? "auto" : "smooth" });
  };

  return (
    <section ref={root} id="delivery" className="lp-desk" data-step={step} style={{ ["--steps" as string]: STEPS.length, ["--s" as string]: step }}>
      <div className="lp-desk-pin">
        <div className="lp-desk-copy">
          <p className="lp-eyebrow">
            <span>02</span> Client delivery
          </p>
          <h2 className="lp-h2">
            From first cut to <em>paid master</em>, in one link.
          </h2>
          <div className="lp-desk-now" aria-live="polite">
            <span className="lp-desk-num">{String(step + 1).padStart(2, "0")}</span>
            <div key={step} className="lp-desk-text">
              <p className="lp-desk-title">{STEPS[step].t}</p>
              <p className="lp-desk-body">{STEPS[step].b}</p>
            </div>
          </div>
          <ol className="lp-desk-steps">
            {STEPS.map((s, i) => (
              <li key={s.t} className={i === step ? "is-on" : i < step ? "is-done" : ""}>
                <button type="button" onClick={() => jump(i)}>
                  <span className="lp-desk-k">{String(i + 1).padStart(2, "0")}</span>
                  {s.t}
                </button>
              </li>
            ))}
          </ol>
          <ol className="lp-desk-all">
            {STEPS.map((s, i) => (
              <li key={s.t}>
                <strong>
                  {String(i + 1).padStart(2, "0")} {s.t}.
                </strong>{" "}
                {s.b}
              </li>
            ))}
          </ol>
        </div>

        <div ref={stage} className="lp-stage" aria-hidden="true">
          <div className="lp-stage-bar">
            <span>review link · private · for Acme Films</span>
            <span className="lp-ver">
              <b>v1</b>
              <b>v2</b>
            </span>
          </div>
          <div className="lp-frame">
            <Scene />
            <div className="lp-upload">
              <span>Salt_Monsoon_FINAL_v1.mov</span>
              <i />
              <span className="lp-upload-n">4.2 GB · burning preview</span>
            </div>
            <div className="lp-wm">
              <span className="lp-wm-big">PREVIEW</span>
              <span className="lp-wm-line">ACME FILMS · PREVIEW · NOT FOR DISTRIBUTION</span>
              <span className="lp-wm-line lp-wm-line-2">ACME FILMS · PREVIEW · NOT FOR DISTRIBUTION</span>
              <span className="lp-wm-tc" ref={tcRef}>
                00:00:12:00
              </span>
            </div>
            <div className="lp-note">
              <b>Meera · 00:00:42:11</b>
              Hold on her face six frames longer before the cut to the boats.
            </div>
            <div className="lp-stamp">Approved</div>
            <div className="lp-invoice">
              <span>INV-0042</span>
              <strong>₹24,000</strong>
              <span className="lp-paid">Paid · UPI</span>
            </div>
            <div className="lp-master">
              <span>MASTER · 4K · ProRes 422 HQ</span>
              <b>Download ↓</b>
            </div>
          </div>
          <div className="lp-scrub">
            <i className="lp-scrub-fill" />
            {[22, 47, 74].map((l, i) => (
              <span key={l} className="lp-pin" style={{ left: `${l}%`, ["--d" as string]: i }} />
            ))}
          </div>
          <div className="lp-stage-foot">
            <span>720p · 2.5 Mbps · watermark burned in</span>
            <span className="lp-state">
              <b>Uploading</b>
              <b>In review</b>
              <b>Changes made</b>
              <b>Approved</b>
              <b>Paid</b>
              <b>Unlocked</b>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

/** A procedural "still": monsoon light over water, drawn in SVG. */
export function Scene({ id = "s" }: { id?: string }) {
  return (
    <svg className="lp-scene" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1c2a33" />
          <stop offset=".55" stopColor="#7d5a48" />
          <stop offset="1" stopColor="#f0b27a" />
        </linearGradient>
        <linearGradient id={`${id}-sea`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3b2f2c" />
          <stop offset="1" stopColor="#0f1416" />
        </linearGradient>
        <radialGradient id={`${id}-sun`} cx=".62" cy=".6" r=".35">
          <stop offset="0" stopColor="#ffd9a0" stopOpacity=".95" />
          <stop offset="1" stopColor="#ffd9a0" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="1600" height="560" fill={`url(#${id}-sky)`} />
      <rect width="1600" height="900" fill={`url(#${id}-sun)`} />
      <path d="M0 470 L180 420 L320 452 L520 380 L700 440 L860 410 L1040 455 L1240 400 L1420 446 L1600 420 L1600 560 L0 560 Z" fill="#2b2626" opacity=".85" />
      <rect y="560" width="1600" height="340" fill={`url(#${id}-sea)`} />
      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
        <rect key={i} x={990 - 260 / (i + 1)} y={580 + i * i * 6 + i * 14} width={520 / (i + 1) + 40} height={4 + i} rx={3} fill="#ffcf91" opacity={0.75 - i * 0.09} />
      ))}
      <g fill="#0b0d0e">
        <path d="M420 640 q60 -14 120 0 l-14 18 h-92 z" />
        <rect x="474" y="580" width="3" height="60" />
        <path d="M1180 700 q80 -18 160 0 l-18 22 h-124 z" />
        <rect x="1250" y="620" width="4" height="80" />
      </g>
    </svg>
  );
}
