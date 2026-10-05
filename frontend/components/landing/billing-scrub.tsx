"use client";

/**
 * "Three ways clients pay, one rule", as a month you scrub with the scroll.
 *
 * A playhead crosses four weeks. Each track holds cuts (circles) and the
 * moment money lands (₹). A cut unlocks when the playhead has passed both the
 * cut and the payment that covers it, exactly the SQL rule in
 * backend/supabase/migrations/0003_*: invoice paid, or approved inside an
 * already-paid retainer month. Unlock state is computed in CSS from --head and
 * each cut's --un, so a frame costs one style write.
 */
import { useRef, type CSSProperties } from "react";
import { useScene, useReducedMotion } from "@/components/motion/hooks";
import { ease, range } from "@/lib/motion/math";

const TRACKS = [
  { name: "One-time", body: "A single project. Approval issues the invoice; the master unlocks when it's paid.", rule: "unlock = invoice paid", cuts: [0.14, 0.33], paid: 0.5 },
  { name: "Monthly retainer", body: "Paid up front on autopay. Approved cuts unlock instantly, inside the paid month.", rule: "unlock = approved in a paid month", cuts: [0.2, 0.38, 0.56, 0.75], paid: 0.04 },
  { name: "Open tab", body: "Price each video as you share it, then bundle any of them into one invoice.", rule: "unlock = batch invoice paid", cuts: [0.1, 0.26, 0.44, 0.6], paid: 0.82 },
];

const TOTAL = TRACKS.reduce((n, t) => n + t.cuts.length, 0);

export function BillingScrub() {
  const track = useRef<HTMLElement>(null);
  const board = useRef<HTMLDivElement>(null);
  const count = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();
  const unlocks = TRACKS.flatMap((t) => t.cuts.map((c) => Math.max(c + 0.04, t.paid + 0.01))).sort((a, b) => a - b);

  useScene(
    track,
    (p) => {
      const head = ease.inOut(range(p, 0.08, 0.92));
      board.current?.style.setProperty("--head", head.toFixed(4));
      if (count.current) {
        const n = unlocks.filter((u) => head >= u).length;
        const text = String(n);
        if (count.current.textContent !== text) count.current.textContent = text;
      }
    },
    { start: { el: 0, vp: 0 }, end: { el: 1, vp: 1 }, disabled: reduced },
  );

  return (
    <section ref={track} className="bs" data-reduced={reduced ? "" : undefined}>
      <div className="bs-stage">
        <div className="lp-wrap">
          <div className="bs-head">
            <p className="lp-kicker">Billing</p>
            <h2 className="lp-h2">
              Three ways clients pay. <em>One rule.</em>
            </h2>
            <p className="lp-lede">A cut unlocks when its invoice is paid, or straight away if it falls inside a paid retainer month. Scroll through the month.</p>
          </div>
          <div ref={board} className="bs-board" style={{ "--head": reduced ? 1 : 0 } as CSSProperties}>
            <div className="bs-ruler" aria-hidden="true">
              <span />
              <div>
                {["Week 1", "Week 2", "Week 3", "Week 4"].map((w) => (
                  <span key={w}>{w}</span>
                ))}
              </div>
              <span className="bs-count">
                <span ref={count} className="tabular">
                  {reduced ? TOTAL : 0}
                </span>
                /{TOTAL} unlocked
              </span>
            </div>
            {TRACKS.map((t) => (
              <div key={t.name} className="bs-row">
                <div className="bs-copy">
                  <p className="bs-name">{t.name}</p>
                  <p className="bs-body">{t.body}</p>
                  <code className="bs-rule">{t.rule}</code>
                </div>
                <div className="bs-lane" aria-hidden="true">
                  <i className="bs-line" />
                  <span className="bs-paid" style={{ "--at": t.paid } as CSSProperties}>
                    ₹
                  </span>
                  {t.cuts.map((c, j) => (
                    <span key={c} className="bs-cut" style={{ "--at": c, "--un": Math.max(c + 0.04, t.paid + 0.01) } as CSSProperties}>
                      <b>{String(j + 1).padStart(2, "0")}</b>
                    </span>
                  ))}
                </div>
                <div className="bs-mobile-rule">{t.rule}</div>
              </div>
            ))}
            <i className="bs-playhead" aria-hidden="true" />
          </div>
        </div>
      </div>
    </section>
  );
}
