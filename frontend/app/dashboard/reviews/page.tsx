import Link from "next/link";
import { requireEditor } from "@/server/auth";
import { loadReviewQueue } from "@/server/reviews";
import { reviewHref, type ReviewItem } from "@/lib/review-queue";
import { PageHeader } from "@/components/ui";
import { Ledger } from "@/components/desk/ledger";
import { State } from "@/components/desk/state";
import { Blank } from "@/components/desk/ascii";
import { dayAgo } from "@/lib/time";
import "../clients/clients.css";

export const metadata = { title: "Reviews" };

/**
 * Every cut with client feedback, one row each, linking straight to the
 * version the feedback is on. The Clients → project → video path still works;
 * this is the short way in.
 */
export default async function ReviewsPage() {
  const { supabase } = await requireEditor();
  const [queue, { data: clients }, { data: engagements }] = await Promise.all([
    loadReviewQueue(supabase),
    supabase.from("clients").select("id,name"),
    supabase.from("engagements").select("id,title"),
  ]);
  const clientName = new Map((clients ?? []).map((c) => [c.id, c.name as string]));
  const projectName = new Map((engagements ?? []).map((g) => [g.id, g.title as string]));
  const needs = queue.filter((i) => i.needsYou);
  const waiting = queue.filter((i) => !i.needsYou);

  const table = (rows: ReviewItem[], label: string) => (
    <Ledger label={label} keys>
      <table className="ledger cl-rv">
        <thead>
          <tr>
            <th scope="col" className="cl-rv-t">
              Video
            </th>
            <th scope="col">Client</th>
            <th scope="col">Version</th>
            <th scope="col">State</th>
            <th scope="col" className="is-end">
              Open notes
            </th>
            <th scope="col" className="is-end">
              Last note
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((i) => {
            const href = reviewHref(i);
            return (
              <tr key={i.deliverableId} data-href={href}>
                <td>
                  <div className="ledger-main">
                    <Link href={href} data-row>
                      {i.title}
                    </Link>
                    <span>{[projectName.get(i.engagementId), clientName.get(i.clientId)].filter(Boolean).join(" · ")}</span>
                  </div>
                </td>
                <td className="is-meta cl-rv-who" data-m="hide">
                  {clientName.get(i.clientId) ?? "-"}
                </td>
                <td className="num">{i.versionNumber ? `v${i.versionNumber}` : "-"}</td>
                <td className="is-fit">
                  <State
                    status={i.status === "changes_requested" ? "changes_requested" : i.openNotes > 0 ? "changes_requested" : i.status}
                    label={i.status === "changes_requested" ? "Asked for changes" : i.openNotes > 0 ? "New notes" : i.status === "in_review" ? "With your client" : undefined}
                  />
                </td>
                <td className="is-end num">{i.openNotes || "-"}</td>
                <td className="is-end is-meta" data-m="hide">
                  {dayAgo(i.lastFeedbackAt)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Ledger>
  );

  return (
    <>
      <PageHeader
        title="Reviews"
        description="Client feedback on every cut, in one place. Each row opens the exact version the notes are on."
        slate={
          queue.length
            ? [
                needs.length > 0 && (
                  <span className="is-rec">
                    <i aria-hidden="true" />
                    {needs.length} {needs.length === 1 ? "needs" : "need"} you
                  </span>
                ),
                `${waiting.length} with clients`,
              ]
            : undefined
        }
      />
      {queue.length === 0 ? (
        <Blank art="slate" title="No cuts in review" body="When you upload a cut, it waits here while your client watches it. Their notes and change requests land at the top." />
      ) : (
        <div className="sheet">
          {needs.length > 0 && (
            <section aria-labelledby="rv-needs-h">
              <div className="sheet-k">
                <h2 id="rv-needs-h" className="cap">
                  Needs you
                </h2>
              </div>
              {table(needs, "Feedback waiting on you")}
            </section>
          )}
          {waiting.length > 0 && (
            <section aria-labelledby="rv-wait-h">
              <div className="sheet-k">
                <h2 id="rv-wait-h" className="cap">
                  With your clients
                </h2>
              </div>
              {table(waiting, "Cuts your clients are reviewing")}
            </section>
          )}
        </div>
      )}
    </>
  );
}
