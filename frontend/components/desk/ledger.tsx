"use client";

/**
 * A ledger: a real <table> whose body rows each open one thing.
 *
 * Rows that open something carry `data-href` and one link (the row's name),
 * which stays the only thing to tab to and to read out. A click anywhere else
 * on the row follows it; a modified or middle click opens a new tab, as a
 * link would. Controls inside a row (buttons, inputs, other links) keep their
 * own clicks.
 *
 * The cue is one band of light behind the rows. With a mouse it follows the
 * pointer from row to row on a spring, stretching a little in flight like the
 * sidebar's lens, and the light inside it tracks the pointer along the row.
 * From the keyboard, j and k move focus down and up the rows (Tab works
 * too); the cue follows focus and shows a playhead mark at its edge, and
 * Enter opens the row, because focus is on its link.
 */
import { useEffect, useRef, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Spring, clamp } from "@/lib/motion/math";
import { ticker } from "@/lib/motion/ticker";

const INTERACTIVE = "a, button, input, select, textarea, label, summary, [role=button]";

function typing(el: Element | null) {
  return !!el && (el.matches("input, textarea, select") || (el as HTMLElement).isContentEditable);
}

export function Ledger({ label, keys = false, className = "", children }: { label: string; keys?: boolean; className?: string; children: ReactNode }) {
  const wrap = useRef<HTMLDivElement>(null);
  const cue = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    const w = wrap.current, c = cue.current;
    if (!w || !c) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const y = new Spring(0, { stiffness: 420, ratio: 0.78, precision: 0.2 });
    const h = new Spring(0, { stiffness: 420, ratio: 0.9, precision: 0.2 });
    let placed = false;
    let stop: (() => void) | null = null;
    let hovered: HTMLElement | null = null;
    let mx = -1;

    w.classList.add("has-cue");
    const rows = () => [...w.querySelectorAll<HTMLTableRowElement>("tbody tr[data-href]")];
    const mainLink = (tr: Element) => tr.querySelector<HTMLAnchorElement>("a[data-row]") ?? tr.querySelector<HTMLAnchorElement>("a");
    const focusedRow = () => {
      const a = document.activeElement;
      return a && w.contains(a) ? (a.closest("tbody tr[data-href]") as HTMLElement | null) : null;
    };

    const draw = () => {
      const v = Math.abs(y.velocity);
      const stretch = 1 + clamp(v / 2600, 0, 0.28);
      c.style.transform = `translate3d(0, ${y.value.toFixed(2)}px, 0) scaleY(${stretch.toFixed(4)})`;
      c.style.height = `${h.value.toFixed(2)}px`;
    };

    // Seat the cue on a row (or hide it), springing there if it is already showing.
    const seat = (tr: HTMLElement | null, mode: "pointer" | "key") => {
      if (!tr || getComputedStyle(c).display === "none") {
        c.classList.remove("is-on", "is-key");
        placed = false;
        return;
      }
      const top = tr.getBoundingClientRect().top - w.getBoundingClientRect().top;
      const height = tr.getBoundingClientRect().height;
      c.classList.add("is-on");
      c.classList.toggle("is-key", mode === "key");
      if (!placed || reduced) {
        y.jump(top);
        h.jump(height);
        placed = true;
        stop?.();
        stop = null;
        draw();
        return;
      }
      y.set(top);
      h.set(height);
      if (stop) return;
      stop = ticker.add((_t, dt) => {
        const a = y.step(dt);
        const b = h.step(dt);
        draw();
        if (!a && !b) {
          stop?.();
          stop = null;
          c.style.transform = `translate3d(0, ${y.target}px, 0)`;
        }
      }, "write");
    };

    const writeLight = () => {
      if (mx >= 0) c.style.setProperty("--mx", `${mx.toFixed(0)}px`);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const tr = (e.target as Element).closest<HTMLElement>("tbody tr[data-href]");
      mx = e.clientX - w.getBoundingClientRect().left;
      ticker.once(writeLight, "write");
      if (tr === hovered) return;
      hovered = tr;
      seat(tr ?? focusedRow(), tr ? "pointer" : "key");
    };
    const onLeave = () => {
      hovered = null;
      seat(focusedRow(), "key");
    };
    const onFocus = () => {
      if (!hovered) seat(focusedRow(), "key");
    };
    const onBlur = () => {
      // Focus leaving the ledger: let the next focus settle before deciding.
      requestAnimationFrame(() => {
        if (!hovered) seat(focusedRow(), "key");
      });
    };

    const onClick = (e: MouseEvent) => {
      const tr = (e.target as Element).closest<HTMLElement>("tbody tr[data-href]");
      if (!tr || e.defaultPrevented) return;
      const hit = (e.target as Element).closest(INTERACTIVE);
      if (hit && tr.contains(hit)) return;
      if (window.getSelection()?.toString()) return;
      const href = tr.dataset.href!;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) window.open(href, "_blank", "noopener");
      else router.push(href);
    };
    const onAux = (e: MouseEvent) => {
      if (e.button === 1) onClick(e);
    };

    const onKey = (e: KeyboardEvent) => {
      if (!keys || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key !== "j" && e.key !== "k") return;
      if (typing(document.activeElement) || document.querySelector(".cmdk")) return;
      const list = rows();
      if (!list.length) return;
      const cur = focusedRow();
      const i = cur ? list.indexOf(cur as HTMLTableRowElement) : -1;
      const next = e.key === "j" ? Math.min(list.length - 1, i + 1) : i < 0 ? 0 : Math.max(0, i - 1);
      const link = mainLink(list[next]);
      if (!link) return;
      e.preventDefault();
      link.focus({ preventScroll: true });
      list[next].scrollIntoView({ block: "nearest", behavior: reduced ? "auto" : "smooth" });
    };

    const ro = new ResizeObserver(() => {
      placed = false;
      seat(hovered ?? focusedRow(), hovered ? "pointer" : "key");
    });
    ro.observe(w);
    w.addEventListener("pointermove", onMove);
    w.addEventListener("pointerleave", onLeave);
    w.addEventListener("focusin", onFocus);
    w.addEventListener("focusout", onBlur);
    w.addEventListener("click", onClick);
    w.addEventListener("auxclick", onAux);
    document.addEventListener("keydown", onKey);
    return () => {
      stop?.();
      w.classList.remove("has-cue");
      ro.disconnect();
      w.removeEventListener("pointermove", onMove);
      w.removeEventListener("pointerleave", onLeave);
      w.removeEventListener("focusin", onFocus);
      w.removeEventListener("focusout", onBlur);
      w.removeEventListener("click", onClick);
      w.removeEventListener("auxclick", onAux);
      document.removeEventListener("keydown", onKey);
    };
  }, [keys, router]);

  return (
    <div ref={wrap} className={`ledger-wrap ${className}`} role="region" aria-label={label}>
      <div ref={cue} className="cue" aria-hidden="true" />
      {children}
    </div>
  );
}
