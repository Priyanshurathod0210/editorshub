import Link from "next/link";
import { notFound } from "next/navigation";
import { requireEditor } from "@/server/auth";
import { ActionForm, Submit } from "@/components/action-form";
import { Field, PageHeader, Section, StatusBadge, fmtDate } from "@/components/ui";
import { ReviewPlayer } from "@/components/review-player";
import { PREVIEW_TTL, signedUrl } from "@backend/delivery/storage";
import { formatINR } from "@backend/domain/money";
import type { Comment, Deliverable, DeliverableVersion, Engagement } from "@backend/db/types";
import { addEditorComment, deleteDeliverable, registerVersion, resolveComment, updateDeliverable } from "../actions";
import { VersionUpload } from "./version-upload";
import { AutoRefresh } from "@/components/auto-refresh";

export default async function DeliverablePage({ params, searchParams }: PageProps<"/dashboard/deliverables/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const { supabase } = await requireEditor();
  const { data: d } = await supabase.from("deliverables").select("*").eq("id", id).maybeSingle<Deliverable>();
  if (!d) notFound();
  const [{ data: g }, { data: versions }, { data: comments }, { data: client }] = await Promise.all([
    supabase.from("engagements").select("*").eq("id", d.engagement_id).single<Engagement>(),
    supabase.from("deliverable_versions").select("*").eq("deliverable_id", id).order("version_number", { ascending: false }),
    supabase.from("comments").select("*").eq("deliverable_id", id).order("created_at"),
    supabase.from("clients").select("name").eq("id", d.client_id).single(),
  ]);
  const vs = (versions ?? []) as DeliverableVersion[];
  const selected = vs.find((v) => v.id === sp.v) ?? vs[0];
  const [preview, poster, master] = await Promise.all([
    selected?.processing === "ready" ? signedUrl("previews", selected.preview_path, PREVIEW_TTL) : null,
    selected?.poster_path ? signedUrl("previews", selected.poster_path, PREVIEW_TTL) : null,
    selected ? signedUrl("masters", selected.master_path, 60 * 30) : null,
  ]);
  const vComments = ((comments ?? []) as Comment[]).filter((c) => !selected || c.version_id === selected.id || c.version_id === null);
  const busy = vs.some((v) => v.processing === "pending" || v.processing === "processing");

  return (
    <>
      {busy && <AutoRefresh seconds={5} />}
      <PageHeader
        title={d.title}
        description={
          <>
            {client?.name} ·{" "}
            <Link href={`/dashboard/engagements/${d.engagement_id}`} className="link">
              {g?.title}
            </Link>
            {" · "}
            {g?.billing_type === "retainer" && !d.price_paise ? "Included in retainer" : formatINR(d.price_paise)}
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
          <div className="mb-4 flex flex-wrap items-center gap-2">
            {vs.map((v) => (
              <Link key={v.id} href={`?v=${v.id}`} className={`rounded-[6px] px-3 py-1.5 text-[13px] font-medium ${v.id === selected.id ? "bg-ink text-white" : "bg-surface-strong text-ink"}`}>
                v{v.version_number}
                {v.id === d.approved_version_id && " ✓"}
              </Link>
            ))}
            {master && (
              <a href={master} target="_blank" rel="noreferrer" className="ml-auto text-[13px] text-body hover:text-ink">
                Play master (only you) ↗
              </a>
            )}
          </div>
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
            <p className="mt-4 text-[14px] text-body">
              <span className="font-medium text-ink">v{selected.version_number} notes:</span> {selected.notes}
            </p>
          )}
        </>
      ) : (
        <div className="card mb-6 p-6">
          <p className="text-[14px] text-body">No versions yet. Upload your first cut below and your client can start reviewing.</p>
        </div>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        {d.status !== "approved" ? (
          <VersionUpload deliverableId={d.id} register={registerVersion} nextVersion={(vs[0]?.version_number ?? 0) + 1} />
        ) : (
          <div className="card p-5">
            <p className="text-[14px] font-semibold">Approved {fmtDate(d.approved_at, true)}</p>
            <p className="mt-1 text-[13px] text-body">Approved cuts are final. For further changes, add a new video to the project.</p>
          </div>
        )}
        <Section title="Details">
          <ActionForm action={updateDeliverable.bind(null, d.id)} className="space-y-4">
            <Field label="Title" name="title">
              <input id="title" name="title" defaultValue={d.title} className="input" />
            </Field>
            <Field label="Price (₹)" name="price">
              <input id="price" name="price" defaultValue={d.price_paise / 100} className="input" disabled={!!d.unlocked_at} />
            </Field>
            <Field label="Notes for the client" name="description">
              <textarea id="description" name="description" defaultValue={d.description ?? ""} className="input" />
            </Field>
            <Submit variant="secondary">Save</Submit>
          </ActionForm>
        </Section>
      </div>

      {!d.unlocked_at && (
        <form action={deleteDeliverable.bind(null, d.id)} className="mt-6">
          <button className="btn btn-danger">Delete video</button>
        </form>
      )}
    </>
  );
}
