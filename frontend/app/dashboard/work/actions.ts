"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireEditor } from "@/server/auth";
import { attempt, check, optStr, str } from "@/server/actions";
import type { ActionResult } from "@/components/action-form";

const ASPECTS = ["16:9", "9:16", "1:1", "4:5", "2.39:1"];

function fields(fd: FormData) {
  const url = optStr(fd, "video_url", 500);
  if (url && !/^https?:\/\//.test(url)) throw new Error("Video link must start with http(s)://");
  const year = Number(str(fd, "year", 4));
  const aspect = str(fd, "aspect");
  return {
    title: str(fd, "title", 120) || "Untitled",
    client_name: optStr(fd, "client_name", 120),
    category: optStr(fd, "category", 60),
    role: optStr(fd, "role", 80),
    year: year >= 1950 && year <= 2100 ? year : null,
    description: optStr(fd, "description", 2000),
    video_url: url,
    thumbnail_url: optStr(fd, "thumbnail_url", 500),
    aspect: ASPECTS.includes(aspect) ? aspect : "16:9",
    featured: fd.get("featured") === "on",
    published: fd.get("published") === "on",
  };
}

export async function createProject(_: ActionResult, fd: FormData): Promise<ActionResult> {
  return attempt(async () => {
    const { supabase, editor } = await requireEditor();
    const { count } = await supabase.from("portfolio_projects").select("id", { count: "exact", head: true });
    const { error } = await supabase.from("portfolio_projects").insert({ ...fields(fd), editor_id: editor.id, sort_order: count ?? 0 });
    check(error);
    revalidatePath("/dashboard/work");
    revalidatePath("/", "layout");
    return "Project added.";
  });
}

export async function updateProject(id: string, _: ActionResult, fd: FormData): Promise<ActionResult> {
  return attempt(async () => {
    const { supabase } = await requireEditor();
    const { error } = await supabase.from("portfolio_projects").update(fields(fd)).eq("id", id);
    check(error);
    revalidatePath("/", "layout");
    return "Saved.";
  });
}

export async function deleteProject(id: string) {
  const { supabase } = await requireEditor();
  await supabase.from("portfolio_projects").delete().eq("id", id);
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
    const quote = str(fd, "quote", 600);
    const author = str(fd, "author", 100);
    if (!quote || !author) throw new Error("Add the quote and who said it.");
    const { count } = await supabase.from("testimonials").select("id", { count: "exact", head: true });
    const { error } = await supabase.from("testimonials").insert({ editor_id: editor.id, quote, author, role: optStr(fd, "role", 100), sort_order: count ?? 0 });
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
