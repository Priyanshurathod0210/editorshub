import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { reviewQueue, type QueueDeliverable, type QueueNote, type QueueVersion } from "@/lib/review-queue";

async function rows(supabase: SupabaseClient) {
  const [{ data: delivs }, { data: notes }] = await Promise.all([
    supabase.from("deliverables").select("id,title,status,client_id,engagement_id,current_version_id"),
    supabase.from("comments").select("deliverable_id,version_id,author_type,parent_id,resolved,created_at").eq("author_type", "client").is("parent_id", null),
  ]);
  return { ds: (delivs ?? []) as QueueDeliverable[], ns: (notes ?? []) as QueueNote[] };
}

/** How many videos have something for the editor to do (the sidebar's count). */
export async function countNeedsYou(supabase: SupabaseClient) {
  const { ds, ns } = await rows(supabase);
  return reviewQueue(ds, [], ns).filter((i) => i.needsYou).length;
}

/** The signed-in editor's review queue (RLS client: only their own rows). */
export async function loadReviewQueue(supabase: SupabaseClient) {
  const { ds, ns } = await rows(supabase);
  // Version numbers only for what the queue links to (keeps the query small).
  const draft = reviewQueue(ds, [], ns);
  const vids = [...new Set(draft.map((i) => i.versionId).filter((v): v is string => !!v))];
  const { data: versions } = vids.length ? await supabase.from("deliverable_versions").select("id,deliverable_id,version_number").in("id", vids) : { data: [] };
  return reviewQueue(ds, (versions ?? []) as QueueVersion[], ns);
}
