/**
 * State as a word and a dot (desk.css .st), for every status the desk shows.
 * The red dot is kept for what needs the editor; everything else is quiet.
 */
type Tone = "rec" | "ink" | "ok" | "review" | "wait" | "quiet" | "";

const STATES: Record<string, [string, Tone]> = {
  // a cut
  draft: ["Draft", "quiet"],
  in_review: ["In review", "review"],
  changes_requested: ["Changes asked", "rec"],
  approved: ["Approved", "ink"],
  // a project
  active: ["Active", "ok"],
  paused: ["Paused", "wait"],
  completed: ["Completed", "ink"],
  cancelled: ["Cancelled", "quiet"],
  // an invoice
  issued: ["Open", "wait"],
  overdue: ["Overdue", "rec"],
  paid: ["Paid", "ok"],
  void: ["Void", "quiet"],
  // a client link
  live: ["Live", "ok"],
  expired: ["Expired", "wait"],
  none: ["No link", "quiet"],
};

export function State({ status, label, className = "" }: { status: string; label?: string; className?: string }) {
  const [word, tone] = STATES[status] ?? [status.replace(/_/g, " "), ""];
  return <span className={`st ${tone ? `is-${tone}` : ""} ${className}`}>{label ?? word}</span>;
}

export type ReelCut = { id: string; status: string };

const TICK: Record<string, string> = { approved: "is-done", in_review: "is-review", changes_requested: "is-rec", draft: "is-draft" };

/**
 * A strip of cuts, one tick each, coloured by state, with a count after it.
 * Screen readers get the tally in words instead of the picture.
 */
export function Reel({ cuts, max = 14 }: { cuts: ReelCut[]; max?: number }) {
  if (cuts.length === 0) return <span className="st is-quiet is-bare">No cuts yet</span>;
  const n = (s: string) => cuts.filter((c) => c.status === s).length;
  const words = [
    n("changes_requested") && `${n("changes_requested")} with changes asked`,
    n("in_review") && `${n("in_review")} in review`,
    n("approved") && `${n("approved")} approved`,
    n("draft") && `${n("draft")} draft`,
  ].filter(Boolean);
  return (
    <span className="reel">
      {cuts.slice(0, max).map((c) => (
        <i key={c.id} className={TICK[c.status] ?? ""} aria-hidden="true" />
      ))}
      <span aria-hidden="true">{cuts.length > max ? `+${cuts.length - max}` : cuts.length}</span>
      <span className="sr-only">
        {cuts.length} {cuts.length === 1 ? "cut" : "cuts"}: {words.join(", ")}
      </span>
    </span>
  );
}
