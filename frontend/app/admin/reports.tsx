import { Section, StatusBadge, fmtDate } from "@/components/ui";
import { setErrorResolved, setReportResolved } from "./actions";

export type ProblemRow = {
  id: string;
  editor_id: string | null;
  path: string | null;
  message: string;
  user_agent: string | null;
  status: "open" | "resolved";
  created_at: string;
  resolved_at: string | null;
};

export type ErrorRow = {
  id: string;
  source: "server" | "client" | "worker";
  message: string;
  stack: string | null;
  path: string | null;
  digest: string | null;
  editor_id: string | null;
  count: number;
  first_seen: string;
  last_seen: string;
  resolved: boolean;
};

type EditorName = { slug: string; display_name: string };

/** A short "Chrome on macOS"-ish reading of a user agent; the full string is in the title. */
function browser(ua: string | null) {
  if (!ua) return null;
  const b = /Edg\//.test(ua) ? "Edge" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Browser";
  const os = /iPhone|iPad/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Mac OS X/.test(ua) ? "macOS" : /Windows/.test(ua) ? "Windows" : /Linux/.test(ua) ? "Linux" : "";
  return os ? `${b} on ${os}` : b;
}

/** "Report a problem" notes from editors, newest first. */
export function ProblemsSection({ rows, editors }: { rows: ProblemRow[]; editors: Map<string, EditorName> }) {
  const open = rows.filter((r) => r.status === "open").length;
  return (
    <Section title="Problems" icon="note" id="problems" description={rows.length ? `${open} open, newest first. Sent from the dashboard's "Report a problem".` : undefined}>
      {rows.length === 0 ? (
        <p className="ad-quiet">No problems reported.</p>
      ) : (
        <ul className="ad-reports">
          {rows.map((r) => {
            const ed = r.editor_id ? editors.get(r.editor_id) : undefined;
            const done = r.status === "resolved";
            return (
              <li key={r.id} className={done ? "is-done" : ""}>
                <div className="ad-rep-m">
                  <StatusBadge status={done ? "ready" : "waiting"} label={done ? "Resolved" : "Open"} />
                  <span className="ad-rep-who">{ed ? ed.display_name : "Unknown editor"}</span>
                  {ed && <span className="ad-mono">{ed.slug}</span>}
                  <span>{fmtDate(r.created_at, true)}</span>
                </div>
                <form action={setReportResolved.bind(null, r.id, !done)} className="ad-rep-act">
                  <button className="btn btn-secondary btn-sm">{done ? "Reopen" : "Mark resolved"}</button>
                </form>
                <p className="ad-rep-msg">{r.message}</p>
                <p className="ad-rep-s">
                  {r.path && <span className="ad-mono">{r.path}</span>}
                  {r.user_agent && <span title={r.user_agent}>{browser(r.user_agent)}</span>}
                  {done && r.resolved_at && <span>Resolved {fmtDate(r.resolved_at, true)}</span>}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </Section>
  );
}

/** Errors people hit, grouped by fingerprint: open groups first, latest sighting first. */
export function ErrorsSection({ rows, editors }: { rows: ErrorRow[]; editors: Map<string, EditorName> }) {
  const open = rows.filter((r) => !r.resolved);
  const hits = open.reduce((a, r) => a + r.count, 0);
  return (
    <Section
      title="Errors"
      icon="shield"
      id="errors"
      description={rows.length ? `${open.length} open ${open.length === 1 ? "group" : "groups"}, ${hits} ${hits === 1 ? "sighting" : "sightings"}. A resolved group reopens if it happens again.` : undefined}
    >
      {rows.length === 0 ? (
        <p className="ad-quiet">No errors recorded.</p>
      ) : (
        <ul className="ad-errs">
          {rows.map((r) => {
            const ed = r.editor_id ? editors.get(r.editor_id) : undefined;
            return (
              <li key={r.id} className={r.resolved ? "is-done" : ""}>
                <div className="ad-err-top">
                  <span className={`ad-src is-${r.source}`}>{r.source}</span>
                  <p className="ad-err-msg">{r.message}</p>
                  <span className="ad-err-n tabular" title={`${r.count} ${r.count === 1 ? "time" : "times"}`}>
                    ×{r.count}
                  </span>
                </div>
                <p className="ad-rep-s">
                  <span>Last {fmtDate(r.last_seen, true)}</span>
                  <span>First {fmtDate(r.first_seen, true)}</span>
                  {r.path && <span className="ad-mono">{r.path}</span>}
                  {ed && <span>{ed.display_name}</span>}
                  {r.digest && <span className="ad-mono">ref {r.digest}</span>}
                </p>
                <div className="ad-err-foot">
                  {r.stack ? (
                    <details className="ad-stack">
                      <summary>Stack</summary>
                      <pre>{r.stack}</pre>
                    </details>
                  ) : (
                    <span className="ad-rep-s">No stack</span>
                  )}
                  <form action={setErrorResolved.bind(null, r.id, !r.resolved)}>
                    <button className="btn btn-secondary btn-sm">{r.resolved ? "Reopen" : "Mark resolved"}</button>
                  </form>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Section>
  );
}
