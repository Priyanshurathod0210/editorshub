import { describe, it, expect } from "vitest";
import { reviewHref, reviewQueue, type QueueDeliverable, type QueueNote } from "@/lib/review-queue";

const d = (id: string, status: string, current: string | null = `${id}-v2`): QueueDeliverable => ({ id, title: id, status, client_id: "c1", engagement_id: "g1", current_version_id: current });
const note = (deliverable_id: string, version_id: string, created_at: string, extra: Partial<QueueNote> = {}): QueueNote => ({ deliverable_id, version_id, author_type: "client", parent_id: null, resolved: false, created_at, ...extra });
const versions = [
  { id: "a-v1", deliverable_id: "a", version_number: 1 },
  { id: "a-v2", deliverable_id: "a", version_number: 2 },
  { id: "b-v2", deliverable_id: "b", version_number: 2 },
];

describe("review queue", () => {
  it("links to the version that holds the open feedback, not just the newest cut", () => {
    const [a] = reviewQueue([d("a", "changes_requested")], versions, [note("a", "a-v1", "2026-10-10"), note("a", "a-v1", "2026-10-11")]);
    expect(a).toMatchObject({ versionId: "a-v1", versionNumber: 1, openNotes: 2, needsYou: true, lastFeedbackAt: "2026-10-11" });
    expect(reviewHref(a)).toBe("/dashboard/deliverables/a?v=a-v1");
  });

  it("counts only open top-level client notes, per video", () => {
    const [a] = reviewQueue([d("a", "in_review")], versions, [
      note("a", "a-v2", "2026-10-10"),
      note("a", "a-v2", "2026-10-11", { resolved: true }),
      note("a", "a-v2", "2026-10-12", { author_type: "editor" }),
      note("a", "a-v2", "2026-10-13", { parent_id: "x" }),
      note("b", "b-v2", "2026-10-13"),
    ]);
    expect(a.openNotes).toBe(1);
    expect(a.needsYou).toBe(true);
  });

  it("puts what needs the editor first and leaves out finished, quiet videos", () => {
    const q = reviewQueue([d("a", "in_review"), d("b", "changes_requested"), d("c", "approved"), d("e", "draft")], versions, []);
    expect(q.map((i) => [i.deliverableId, i.needsYou])).toEqual([["b", true], ["a", false]]);
    expect(q[1].versionId).toBe("a-v2");
  });

  it("keeps an approved video with open notes in the queue", () => {
    const q = reviewQueue([d("c", "approved")], versions, [note("c", "c-v1", "2026-10-10")]);
    expect(q).toHaveLength(1);
    expect(q[0].versionNumber).toBeNull();
  });
});
