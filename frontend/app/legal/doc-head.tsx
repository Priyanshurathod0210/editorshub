import type { ReactNode } from "react";
import { LEGAL } from "@/lib/legal";

/** A policy's title, its date and a one-paragraph summary of what it covers. */
export function DocHead({ kicker, title, children }: { kicker: string; title: string; children: ReactNode }) {
  return (
    <header className="lg-head">
      <p className="lg-kicker">{kicker}</p>
      <h1>{title}</h1>
      <p className="lg-date">
        Last updated <time dateTime={LEGAL.updated}>{LEGAL.updatedLabel}</time>
      </p>
      <div className="lg-lede">{children}</div>
    </header>
  );
}

/** A mail link that reads as the address itself. */
export function Mail({ to }: { to: string }) {
  return <a href={`mailto:${to}`}>{to}</a>;
}

const two = (n: number) => String(n).padStart(2, "0");

/** The sections of a long policy, as links. `items` is [id, title] in order. */
export function Toc({ items }: { items: [string, string][] }) {
  return (
    <nav className="lg-toc" aria-label="On this page">
      <p>On this page</p>
      <ol>
        {items.map(([id, title], i) => (
          <li key={id}>
            <a href={`#${id}`}>
              <span className="lg-nav-n tabular" aria-hidden="true">
                {two(i + 1)}
              </span>{" "}
              {title}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Headings for a page's sections: `h(i)` renders the i-th of `items`, numbered to match the contents. */
export function headings(items: [string, string][]) {
  return function h(i: number) {
    const [id, title] = items[i];
    return (
      <H2 n={i + 1} id={id}>
        {title}
      </H2>
    );
  };
}

/** A numbered section heading; the number matches the contents. */
export function H2({ n, id, children }: { n: number; id: string; children: ReactNode }) {
  return (
    <h2 id={id}>
      <span className="lg-n tabular" aria-hidden="true">
        {two(n)}
      </span>
      {children}
    </h2>
  );
}
