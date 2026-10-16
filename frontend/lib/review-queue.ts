/**
 * The review queue: every video with client feedback the editor hasn't
 * closed, or a cut the client is still looking at. Pure, so the Reviews
 * screen, the Overview panel and the sidebar count all agree.
 *
 * "Open" means a client's top-level note that isn't marked done. There is no
 * per-note read receipt in the data model, so the queue counts open notes,
 * not "unread" ones.
 */

export type QueueDeliverable = { id: string; title: string; status: string; client_id: string; engagement_id: string; current_version_id: string | null };
export type QueueVersion = { id: string; deliverable_id: string; version_number: number };
export type QueueNote = { deliverable_id: string; version_id: string | null; author_type: string; parent_id: string | null; resolved: boolean; created_at: string };

export type ReviewItem = {
  deliverableId: string;
  title: string;
  status: string;
  clientId: string;
  engagementId: string;
  /** The version to open: the one with the latest client feedback, else the current cut. */
  versionId: string | null;
  versionNumber: number | null;
  openNotes: number;
  /** Latest client note on this video, any version. */
  lastFeedbackAt: string | null;
  /** Changes asked, or open client notes: the editor has something to do. */
  needsYou: boolean;
};

export function reviewQueue(delivs: QueueDeliverable[], versions: QueueVersion[], notes: QueueNote[]): ReviewItem[] {
  const vNum = new Map(versions.map((v) => [v.id, v.version_number]));
  const out: ReviewItem[] = [];
  for (const d of delivs) {
    const mine = notes.filter((n) => n.deliverable_id === d.id && n.author_type === "client" && !n.parent_id);
    const open = mine.filter((n) => !n.resolved);
    const latest = mine.reduce<QueueNote | null>((a, n) => (!a || n.created_at > a.created_at ? n : a), null);
    const latestOpen = open.reduce<QueueNote | null>((a, n) => (!a || n.created_at > a.created_at ? n : a), null);
    const needsYou = d.status === "changes_requested" || open.length > 0;
    if (!needsYou && d.status !== "in_review") continue;
    const versionId = (latestOpen ?? latest)?.version_id ?? d.current_version_id;
    out.push({
      deliverableId: d.id,
      title: d.title,
      status: d.status,
      clientId: d.client_id,
      engagementId: d.engagement_id,
      versionId,
      versionNumber: versionId ? (vNum.get(versionId) ?? null) : null,
      openNotes: open.length,
      lastFeedbackAt: latest?.created_at ?? null,
      needsYou,
    });
  }
  // Needs you first (newest feedback first), then cuts waiting on the client.
  return out.sort((a, b) => Number(b.needsYou) - Number(a.needsYou) || (b.lastFeedbackAt ?? "").localeCompare(a.lastFeedbackAt ?? ""));
}

/** Deep link to the exact version a queue item is about. */
export function reviewHref(i: Pick<ReviewItem, "deliverableId" | "versionId">) {
  return `/dashboard/deliverables/${i.deliverableId}${i.versionId ? `?v=${i.versionId}` : ""}`;
}
