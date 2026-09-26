import Link from "next/link";
import { notFound } from "next/navigation";
import { portalDeliverable, requirePortal } from "@backend/delivery/portal";
import { createAdminClient } from "@backend/db/admin";
import { PREVIEW_TTL, signedUrl } from "@backend/delivery/storage";
import { formatINR } from "@backend/domain/money";
import { ReviewPlayer } from "@/components/review-player";
import { ActionForm, Submit } from "@/components/action-form";
import { StatusBadge } from "@/components/ui";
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

  return (
    <>
      <Link href={`/c/${token}`} className="text-[13px] text-body hover:text-ink">
        ← All projects
      </Link>
      <div className="mb-6 mt-2 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="display-md">{d.title}</h1>
          <p className="mt-1 text-[14px] text-body">
            {g.title} · Version {latest.version_number} · {g.billing_type === "retainer" && !d.price_paise ? "Included in retainer" : formatINR(d.price_paise)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {d.unlocked_at ? (
            <a href={`/c/${token}/download/${d.id}`} className="btn btn-primary">
              Download full quality
            </a>
          ) : openInv ? (
            <Link href={`/c/${token}/invoices/${openInv.id}`} className="btn btn-primary">
              Pay {formatINR(openInv.total_paise)} to unlock
            </Link>
          ) : d.status === "approved" ? (
            <StatusBadge status="waiting" label={d.awaiting_cycle ? "Unlocks when this month is paid" : "Unlocks when invoiced and paid"} />
          ) : null}
        </div>
      </div>

      {d.description && <p className="mb-6 max-w-3xl text-[15px] text-body">{d.description}</p>}
      {latest.notes && (
        <p className="mb-6 max-w-3xl rounded-[8px] bg-surface-strong px-4 py-3 text-[14px]">
          <span className="font-medium">What changed in v{latest.version_number}:</span> {latest.notes}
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
        <div className="card mt-6 flex flex-wrap items-center justify-between gap-4 p-6">
          <div>
            <p className="text-[16px] font-semibold">Happy with this cut?</p>
            <p className="mt-1 text-[14px] text-body">
              {g.billing_type === "one_time" && d.price_paise > 0 && `Approving issues an invoice for ${formatINR(d.price_paise)}. The full-quality file unlocks when it's paid.`}
              {g.billing_type === "one_time" && d.price_paise === 0 && "Approving unlocks the full-quality file."}
              {g.billing_type === "retainer" && "Approving unlocks the full-quality file straight away if this month's retainer is paid."}
              {g.billing_type === "open_tab" && `Approving marks it final at ${formatINR(d.price_paise)}. It unlocks when your editor's invoice for it is paid.`}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <ActionForm action={requestChanges.bind(null, token, d.id)}>
              <Submit variant="secondary">Request changes</Submit>
            </ActionForm>
            <ActionForm action={approveDeliverable.bind(null, token, d.id, latest.id)} confirm="Approve this version as final?">
              <Submit>Approve v{latest.version_number}</Submit>
            </ActionForm>
          </div>
        </div>
      )}
      {d.status === "changes_requested" && (
        <p className="mt-6 text-[14px] text-body">You asked for changes. You&apos;ll get an email when the next version is ready.</p>
      )}
    </>
  );
}
