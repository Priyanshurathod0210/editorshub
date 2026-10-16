import Link from "next/link";
import { notFound } from "next/navigation";
import { requireEditor } from "@/server/auth";
import { ActionForm, Submit } from "@/components/action-form";
import { EmptyState, Field, PageHeader, Section, StatusBadge, fmtDate } from "@/components/ui";
import { Segmented } from "@/components/dash/segmented";
import { DepthIcon } from "@/components/icons/depth-icon";
import { Icon } from "@/components/icons/icon";
import { ReviewPlayer } from "@/components/review-player";
import { PREVIEW_TTL, signedUrl } from "@backend/delivery/storage";
import { formatINR } from "@backend/domain/money";
import type { Comment, Deliverable, DeliverableVersion, Engagement } from "@backend/db/types";
import { addEditorComment, deleteDeliverable, registerVersion, resolveComment, reviewStamp, updateDeliverable } from "../actions";
import { NewNotesWatcher } from "@/components/dash/new-notes";
import { VersionUpload } from "./version-upload";
import { InvoicePanel, type VideoInvoice } from "./invoice-panel";
import { AutoRefresh } from "@/components/auto-refresh";
import "../../clients/clients.css";

export default async function DeliverablePage({ params, searchParams }: PageProps<"/dashboard/deliverables/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const { supabase } = await requireEditor();
  const { data: d } = await supabase.from("deliverables").select("*").eq("id", id).maybeSingle<Deliverable>();
  if (!d) notFound();
  const [{ data: g }, { data: versions }, { data: comments }, { data: client }, { data: billed }] = await Promise.all([
    supabase.from("engagements").select("*").eq("id", d.engagement_id).single<Engagement>(),
    supabase.from("deliverable_versions").select("*").eq("deliverable_id", id).order("version_number", { ascending: false }),
    supabase.from("comments").select("*").eq("deliverable_id", id).order("created_at"),
    supabase.from("clients").select("name").eq("id", d.client_id).single(),
    supabase.from("invoice_items").select("amount_paise, invoices(*)").eq("deliverable_id", id),
  ]);
  const vs = (versions ?? []) as DeliverableVersion[];
  const selected = vs.find((v) => v.id === sp.v) ?? vs[0];
  const [preview, poster, master] = await Promise.all([
    selected?.processing === "ready" ? signedUrl("previews", selected.preview_path, PREVIEW_TTL) : null,
    selected?.poster_path ? signedUrl("previews", selected.poster_path, PREVIEW_TTL) : null,
    selected ? signedUrl("masters", selected.master_path, 60 * 30) : null,
  ]);
  const all = (comments ?? []) as Comment[];
  const vComments = all.filter((c) => !selected || c.version_id === selected.id || c.version_id === null);
  // Open client notes per version: shown on the version tabs, and used to point
  // at feedback that sits on another version than the one on screen.
  const openByVersion = new Map<string, number>();
  for (const c of all) if (c.author_type === "client" && !c.parent_id && !c.resolved && c.version_id) openByVersion.set(c.version_id, (openByVersion.get(c.version_id) ?? 0) + 1);
  const elsewhere = selected ? vs.filter((v) => v.id !== selected.id && (openByVersion.get(v.id) ?? 0) > 0) : [];
  const stamp = `${d.status}:${all.length}:${all.filter((c) => c.resolved).length}`;
  const busy = vs.some((v) => v.processing === "pending" || v.processing === "processing");
  const base = `/dashboard/deliverables/${d.id}`;

  return (
    <>
      {busy ? <AutoRefresh seconds={5} /> : <NewNotesWatcher stamp={stamp} check={reviewStamp.bind(null, d.id)} />}
      <PageHeader
        title={d.title}
        description={
          <>
            <Link href={`/dashboard/clients/${d.client_id}`} className="link">
              {client?.name}
            </Link>
            {" · "}
            <Link href={`/dashboard/engagements/${d.engagement_id}`} className="link">
              {g?.title}
            </Link>
            {" · "}
            {g?.billing_type === "retainer" && !d.price_paise ? "Included in retainer" : <span className="tabular">{formatINR(d.price_paise)}</span>}
          </>
        }
        back={{ href: `/dashboard/engagements/${d.engagement_id}`, label: g?.title ?? "Project" }}
        actions={
          <>
            <StatusBadge status={d.status} />
            {d.unlocked_at ? <StatusBadge status="unlocked" /> : d.awaiting_cycle ? <StatusBadge status="waiting" label="Waiting for paid month" /> : <StatusBadge status="locked" label="Locked" />}
          </>
        }
      />

      {selected ? (
        <>
          <div className="cl-tools">
            <Segmented
              label="Versions"
              active={`${base}?v=${selected.id}`}
              items={vs.map((v) => ({
                href: `${base}?v=${v.id}`,
                title: v.id === d.approved_version_id ? `Version ${v.version_number}, approved` : `Version ${v.version_number}`,
                label: (
                  <>
                    <span className="font-mono">v{v.version_number}</span>
                    {v.id === d.approved_version_id && <Icon name="check" size={13} weight={2.6} className="text-success" />}
                    {(openByVersion.get(v.id) ?? 0) > 0 && (
                      <span className="cl-vcount tabular" aria-label={`${openByVersion.get(v.id)} open client notes`}>
                        {openByVersion.get(v.id)}
                      </span>
                    )}
                    {v.processing !== "ready" && <span className="sr-only"> (processing)</span>}
                  </>
                ),
              }))}
            />
            {master && (
              <a href={master} target="_blank" rel="noreferrer" className="cl-master">
                Play the master <span className="text-muted">(only you)</span> <Icon name="external" size={13} />
              </a>
            )}
          </div>
          {elsewhere.length > 0 && (
            <p className="note note-info cl-elsewhere">
              <span>
                Open client notes on{" "}
                {elsewhere.map((v, i) => (
                  <span key={v.id}>
                    {i > 0 && ", "}
                    <Link href={`${base}?v=${v.id}`} className="link">
                      v{v.version_number} ({openByVersion.get(v.id)})
                    </Link>
                  </span>
                ))}
                . Each version keeps its own notes.
              </span>
            </p>
          )}
          <ReviewPlayer
            src={preview}
            poster={poster}
            duration={selected.duration_seconds}
            comments={vComments}
            canComment
            viewer="editor"
            onComment={addEditorComment.bind(null, d.id, selected.id)}
            onResolve={resolveComment.bind(null, d.id)}
            processing={
              selected.processing === "failed"
                ? `Preview failed: ${selected.processing_error ?? "unknown error"}. Try re-uploading.`
                : "Burning in the watermark. This page refreshes on its own."
            }
          />
          {selected.notes && (
            <p className="cl-vnote">
              <b>v{selected.version_number}</b> {selected.notes}
            </p>
          )}
        </>
      ) : (
        <div className="card">
          <EmptyState icon="versions" title="No versions yet" body="Upload your first cut below. Your client sees a watermarked preview and can start leaving notes on the frame." />
        </div>
      )}

      <InvoicePanel d={d} g={g ?? null} links={(billed ?? []) as unknown as VideoInvoice[]} />

      <div className="cl-work">
        {d.status !== "approved" ? (
          <VersionUpload deliverableId={d.id} register={registerVersion} nextVersion={(vs[0]?.version_number ?? 0) + 1} />
        ) : (
          <div className="card cl-approved">
            <DepthIcon name="approve" size={22} plate />
            <div>
              <p className="cl-approved-h">Approved {fmtDate(d.approved_at, true)}</p>
              <p className="cl-approved-b">Approved cuts are final. For further changes, add a new video to the project.</p>
            </div>
          </div>
        )}
        <Section title="Details">
          <ActionForm action={updateDeliverable.bind(null, d.id)} className="space-y-4">
            <Field label="Title" name="title">
              <input id="title" name="title" defaultValue={d.title} className="input" />
            </Field>
            <Field label="Price (₹)" name="price" hint={d.unlocked_at ? "Unlocked videos keep the price they were paid at." : undefined}>
              <input id="price" name="price" defaultValue={d.price_paise / 100} className="input tabular" disabled={!!d.unlocked_at} />
            </Field>
            <Field label="Notes for the client" name="description">
              <textarea id="description" name="description" defaultValue={d.description ?? ""} className="input" />
            </Field>
            <Submit variant="secondary">Save</Submit>
          </ActionForm>
        </Section>
      </div>

      {!d.unlocked_at && (
        <div className="dash-danger">
          <div>
            <p className="dash-danger-h">Delete this video</p>
            <p className="dash-danger-b">Removes every version, note and preview. Your client loses it from their link.</p>
          </div>
          <form action={deleteDeliverable.bind(null, d.id)}>
            <button className="btn btn-danger">
              <Icon name="trash" size={15} /> Delete video
            </button>
          </form>
        </div>
      )}
    </>
  );
}
