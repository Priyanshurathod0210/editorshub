import Link from "next/link";
import { notFound } from "next/navigation";
import { portalDeliverable, requirePortal } from "@backend/delivery/portal";
import { createAdminClient } from "@backend/db/admin";
import { PREVIEW_TTL, signedUrl } from "@backend/delivery/storage";
import { formatINR } from "@backend/domain/money";
import { ReviewPlayer } from "@/components/review-player";
import { ActionForm, Submit } from "@/components/action-form";
import { StatusBadge } from "@/components/ui";
import { Icon } from "@/components/icons/icon";
import type { Comment, Deliverable, DeliverableVersion, Engagement, Invoice } from "@backend/db/types";
import { addClientComment, approveDeliverable, requestChanges } from "../../actions";

export default async function ReviewPage({ params }: PageProps<"/c/[token]/d/[id]">) {
  const { token, id } = await params;
  const s = await requirePortal(token);
  const d = (await portalDeliverable(s, id)) as Deliverable | null;
  if (!d) notFound();
  const admin = createAdminClient();
  const [{ data: g }, { data: versions }, { data: comments }, { data: items }] = await Promise.all([
    admin.from("engagements").select("*").eq("id", d.engagement_id).single<Engagement>(),
    admin.from("deliverable_versions").select("*").eq("deliverable_id", d.id).eq("processing", "ready").order("version_number", { ascending: false }),
    admin.from("comments").select("*").eq("deliverable_id", d.id).order("created_at"),
    admin.from("invoice_items").select("invoice_id, invoices(id, number, status, total_paise)").eq("deliverable_id", d.id),
  ]);
  if (!g || (g.billing_type === "open_tab" && !g.consent_accepted_at)) notFound();
  const vs = (versions ?? []) as DeliverableVersion[];
  const latest = vs[0];
  if (!latest) notFound();
  const [src, poster] = await Promise.all([signedUrl("previews", latest.preview_path, PREVIEW_TTL), signedUrl("previews", latest.poster_path, PREVIEW_TTL)]);
  const openInv = ((items ?? []) as unknown as { invoices: Pick<Invoice, "id" | "number" | "status" | "total_paise"> }[]).map((x) => x.invoices).find((i) => i && i.status === "issued");
  const canAct = d.status === "in_review" && d.current_version_id === latest.id;
  const vComments = ((comments ?? []) as Comment[]).filter((c) => c.version_id === latest.id);
  const openNotes = vComments.filter((c) => c.author_type === "client" && !c.parent_id && !c.resolved).length;
  const price = g.billing_type === "retainer" && !d.price_paise ? "Included in retainer" : formatINR(d.price_paise);

  return (
    <>
      <Link href={`/c/${token}`} className="pt-back">
        <Icon name="arrow" size={15} /> All projects
      </Link>
      <div className="pt-rv-head">
        <div className="min-w-0">
          <h1 className="pt-rv-h">{d.title}</h1>
          <p className="pt-rv-m">
            <span>{g.title}</span>
            <span className="pt-v">v{latest.version_number}</span>
            <span className="tabular">{price}</span>
            {d.status === "approved" && <StatusBadge status="approved" />}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {d.unlocked_at ? (
            <a href={`/c/${token}/download/${d.id}`} className="btn btn-primary">
              <Icon name="download" size={15} /> Download full quality
            </a>
          ) : openInv ? (
            <Link href={`/c/${token}/invoices/${openInv.id}`} className="btn btn-primary">
              <Icon name="lock" size={15} /> Pay {formatINR(openInv.total_paise)} to unlock
            </Link>
          ) : d.status === "approved" ? (
            <StatusBadge status="waiting" label={d.awaiting_cycle ? "Unlocks when this month is paid" : "Unlocks when invoiced and paid"} />
          ) : null}
        </div>
      </div>

      {d.description && <p className="pt-rv-desc">{d.description}</p>}
      {latest.notes && (
        <p className="note pt-rv-notes">
          <span>
            <b className="font-medium text-ink">What changed in v{latest.version_number}:</b> {latest.notes}
          </span>
        </p>
      )}

      <ReviewPlayer
        src={src}
        poster={poster}
        duration={latest.duration_seconds}
        comments={vComments}
        canComment={canAct}
        viewer="client"
        onComment={addClientComment.bind(null, token, d.id, latest.id)}
      />

      {canAct && (
        <section className="card pt-decide" aria-labelledby="pt-decide-h">
          <div>
            <h2 id="pt-decide-h" className="pt-decide-h">
              Happy with this cut?
            </h2>
            <p className="pt-decide-b">
              {g.billing_type === "one_time" && d.price_paise > 0 && `Approving issues an invoice for ${formatINR(d.price_paise)}. The full-quality file unlocks when it's paid.`}
              {g.billing_type === "one_time" && d.price_paise === 0 && "Approving unlocks the full-quality file."}
              {g.billing_type === "retainer" && "Approving unlocks the full-quality file straight away if this month's retainer is paid."}
              {g.billing_type === "open_tab" && `Approving marks it final at ${formatINR(d.price_paise)}. It unlocks when your editor's invoice for it is paid.`}
            </p>
          </div>
          <div className="pt-decide-acts">
            <ActionForm action={approveDeliverable.bind(null, token, d.id, latest.id)} confirm="Approve this version as final?">
              <Submit>
                <Icon name="check" size={15} weight={2.4} /> Approve v{latest.version_number}
              </Submit>
            </ActionForm>
          </div>
        </section>
      )}
      {canAct && (
        <section className="card pt-decide pt-changes" aria-labelledby="pt-changes-h">
          <ActionForm action={requestChanges.bind(null, token, d.id, latest.id)} className="pt-changes-f">
            <div>
              <h2 id="pt-changes-h" className="pt-decide-h">
                Need changes?
              </h2>
              <p className="pt-decide-b">
                {openNotes > 0
                  ? `Your ${openNotes === 1 ? "note" : `${openNotes} notes`} on the frames above go to your editor with this. Add anything else here.`
                  : "Write what should change, or pin notes on the frames above first. Your editor gets every note with this request."}
              </p>
            </div>
            <label htmlFor="changes-body" className="sr-only">
              What should change
            </label>
            <textarea id="changes-body" name="body" rows={3} maxLength={4000} required={openNotes === 0} placeholder="What should change overall?" className="input" />
            <div className="pt-decide-acts">
              <Submit variant="secondary" pendingLabel="Sending…">
                Request changes
              </Submit>
            </div>
          </ActionForm>
        </section>
      )}
      {d.status === "changes_requested" && <p className="note note-info pt-after">You asked for changes. You&apos;ll get an email when the next version is ready.</p>}
    </>
  );
}
