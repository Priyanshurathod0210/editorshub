import { requireEditor } from "@/server/auth";
import { loadReviewQueue } from "@/server/reviews";
import { ReviewsView } from "./reviews-view";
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
  return <ReviewsView queue={queue} clientName={clientName} projectName={projectName} />;
}
