/**
 * Small drawings in characters, the platform's illustration language since
 * the sign-in lens (lib/ascii). Used where a screen has nothing to show yet.
 *
 * In the art, [text] is drawn in ink, {text} in the record red, and the rest
 * in the muted grey. Decorative only: the words next to a drawing say what it
 * means.
 */
import type { ReactNode } from "react";

const ART = {
  // A clapperboard with nothing written on it yet.
  slate: String.raw`
  [__________________________]
 [|/ / / / / / / / / / / / / |]
 [|__________________________|]
 |                          |
 |  PROD   ................ |
 |  SCENE  01     TAKE  01  |
 |  ROLL   A      {o} REC     |
 |__________________________|`,
  // A frame with nothing in it, held between two sprocket strips.
  frame: String.raw`
 +----+--------------------+----+
 | [::] |                    | [::] |
 | [::] |     no  signal     | [::] |
 | [::] |         {.}          | [::] |
 | [::] |                    | [::] |
 +----+--------------------+----+`,
} as const;

export type AsciiArt = keyof typeof ART;

function inked(line: string, key: number): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\[([^\]]*)\]|\{([^}]*)\}/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(line))) {
    if (m.index > last) out.push(line.slice(last, m.index));
    out.push(m[1] !== undefined ? <b key={`${key}-${i++}`}>{m[1]}</b> : <i key={`${key}-${i++}`}>{m[2]}</i>);
    last = re.lastIndex;
  }
  if (last < line.length) out.push(line.slice(last));
  return out;
}

export function Ascii({ art, className = "" }: { art: AsciiArt; className?: string }) {
  const lines = ART[art].replace(/^\n/, "").split("\n");
  return (
    <pre className={`ascii ${className}`} aria-hidden="true">
      {lines.map((l, n) => (
        <span key={n}>
          {inked(l, n)}
          {n < lines.length - 1 ? "\n" : null}
        </span>
      ))}
    </pre>
  );
}

/** An empty screen: a drawing, a line that says what belongs here, and the one way to start. */
export function Blank({ art, title, body, action }: { art: AsciiArt; title: string; body: ReactNode; action?: ReactNode }) {
  return (
    <div className="blank">
      <Ascii art={art} />
      <p className="blank-h">{title}</p>
      <p className="blank-b">{body}</p>
      {action}
    </div>
  );
}
