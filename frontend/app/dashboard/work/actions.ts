"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { requireEditor } from "@/server/auth";
import { attempt, check, optStr, str } from "@/server/actions";
import type { ActionResult } from "@/components/action-form";
import type { PortfolioProject } from "@backend/db/types";
import { deleteProjectFiles, discardProjectVideo, isOwnWebCopy, queueProjectVideo } from "@backend/portfolio/video";
import { kickWorker } from "@backend/delivery/worker-kick";
import { LIMITS, within } from "@backend/portfolio/limits";

const ASPECTS = ["16:9", "9:16", "1:1", "4:5", "2.39:1"];

function fields(fd: FormData) {
  const url = optStr(fd, "video_url", 500);
  if (url && !/^https?:\/\//.test(url)) throw new Error("Video link must start with http(s)://");
  const year = Number(str(fd, "year", 4));
  const aspect = str(fd, "aspect");
  // Read past the limits so an over-long value is reported, never silently cut.
  const L = LIMITS.project;
  const opt = (key: keyof typeof L, label: string) => {
    const v = optStr(fd, key, L[key] * 10);
    return v === null ? null : within(v, L[key], label);
  };
  return {
    title: opt("title", "The title") || "Untitled",
    client_name: opt("client_name", "Client"),
    category: opt("category", "Category"),
    role: opt("role", "Your role"),
    year: year >= 1950 && year <= 2100 ? year : null,
    description: opt("description", "The description"),
    video_url: url,
    thumbnail_url: optStr(fd, "thumbnail_url", 500),
    aspect: ASPECTS.includes(aspect) ? aspect : "16:9",
    featured: fd.get("featured") === "on",
    published: fd.get("published") === "on",
  };
}

/** Path of a video file uploaded with the form (see FileUpload purpose "work-video"). */
function uploadedVideo(fd: FormData) {
  return optStr(fd, "video_upload", 300);
}

export async function createProject(_: ActionResult, fd: FormData): Promise<ActionResult> {
  return attempt(async () => {
    const { supabase, editor } = await requireEditor();
    const upload = uploadedVideo(fd);
    const f = fields(fd);
    // An uploaded file wins over a pasted link; the site plays it once it's converted.
    if (upload) f.video_url = null;
    const { count } = await supabase.from("portfolio_projects").select("id", { count: "exact", head: true });
    const { data, error } = await supabase.from("portfolio_projects").insert({ ...f, editor_id: editor.id, sort_order: count ?? 0 }).select("id").single<{ id: string }>();
    check(error);
    if (upload && data) {
      await queueProjectVideo(editor.id, data.id, upload);
      after(kickWorker);
    }
    revalidatePath("/dashboard/work");
    revalidatePath("/", "layout");
    return upload ? "Project added. Your video is being prepared for the web and appears on your site when it's ready." : "Project added.";
  });
}

export async function updateProject(id: string, _: ActionResult, fd: FormData): Promise<ActionResult> {
  return attempt(async () => {
    const { supabase, editor } = await requireEditor();
    // RLS: a row comes back only for the editor's own project.
    const { data: before } = await supabase.from("portfolio_projects").select("video_url,thumbnail_url").eq("id", id).maybeSingle<Pick<PortfolioProject, "video_url" | "thumbnail_url">>();
    if (!before) throw new Error("Project not found.");
    const { data: job } = await supabase.from("media_jobs").select("status").eq("project_id", id).maybeSingle<{ status: string }>();
    const upload = uploadedVideo(fd);
    const f = fields(fd);

    if (upload) {
      // Keep whatever plays now until the new upload is converted.
      const { video_url: _skip, ...rest } = f;
      const { error } = await supabase.from("portfolio_projects").update(rest).eq("id", id);
      check(error);
      await queueProjectVideo(editor.id, id, upload);
      after(kickWorker);
      revalidatePath(`/dashboard/work/${id}`);
      revalidatePath("/", "layout");
      return "Saved. Your new video is being prepared for the web and replaces the current one when it's ready.";
    }

    const { error } = await supabase.from("portfolio_projects").update(f).eq("id", id);
    check(error);
    // Switched from the uploaded video to a link (or removed it): stop and clean up.
    const hadUpload = !!job || isOwnWebCopy(before.video_url, editor.id, id);
    const keptUpload = isOwnWebCopy(f.video_url, editor.id, id) || (!!job && job.status !== "ready" && f.video_url === before.video_url);
    if (hadUpload && !keptUpload) await discardProjectVideo(editor.id, id, [f.video_url, f.thumbnail_url]);
    revalidatePath(`/dashboard/work/${id}`);
    revalidatePath("/", "layout");
    return "Saved.";
  });
}

export async function deleteProject(id: string) {
  const { supabase, editor } = await requireEditor();
  const { data: job } = await supabase.from("media_jobs").select("source_path").eq("project_id", id).maybeSingle<{ source_path: string }>();
  const { data: gone } = await supabase.from("portfolio_projects").delete().eq("id", id).select("id");
  if (gone?.length) await deleteProjectFiles(editor.id, id, job?.source_path ?? null);
  revalidatePath("/", "layout");
  redirect("/dashboard/work");
}

export async function moveProject(id: string, dir: -1 | 1) {
  const { supabase } = await requireEditor();
  const { data } = await supabase.from("portfolio_projects").select("id,sort_order").order("sort_order").order("created_at");
  const list = data ?? [];
  const i = list.findIndex((p) => p.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  await Promise.all(list.map((p, idx) => supabase.from("portfolio_projects").update({ sort_order: idx }).eq("id", p.id)));
  revalidatePath("/dashboard/work");
  revalidatePath("/", "layout");
}

export async function addTestimonial(_: ActionResult, fd: FormData): Promise<ActionResult> {
  return attempt(async () => {
    const { supabase, editor } = await requireEditor();
    const L = LIMITS.testimonial;
    const quote = within(str(fd, "quote", L.quote * 10), L.quote, "The quote");
    const author = within(str(fd, "author", L.author * 10), L.author, "Who said it");
    const role = optStr(fd, "role", L.role * 10);
    if (role) within(role, L.role, "Role or company");
    if (!quote || !author) throw new Error("Add the quote and who said it.");
    const { count } = await supabase.from("testimonials").select("id", { count: "exact", head: true });
    const { error } = await supabase.from("testimonials").insert({ editor_id: editor.id, quote, author, role, sort_order: count ?? 0 });
    check(error);
    revalidatePath("/dashboard/work");
    revalidatePath("/", "layout");
    return "Added.";
  });
}

export async function toggleTestimonial(id: string, published: boolean) {
  const { supabase } = await requireEditor();
  await supabase.from("testimonials").update({ published }).eq("id", id);
  revalidatePath("/dashboard/work");
  revalidatePath("/", "layout");
}

export async function deleteTestimonial(id: string) {
  const { supabase } = await requireEditor();
  await supabase.from("testimonials").delete().eq("id", id);
  revalidatePath("/dashboard/work");
  revalidatePath("/", "layout");
}
