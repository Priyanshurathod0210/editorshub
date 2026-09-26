"use server";

import { revalidatePath } from "next/cache";
import { requireEditor, planFor } from "@/server/auth";
import { attempt, check, optStr, str } from "@/server/actions";
import { getTemplate } from "@/templates/registry";
import { CHARACTERS } from "@/components/characters";
import { SLUG_RE } from "@backend/domain/tenant";
import type { ActionResult } from "@/components/action-form";
import type { EditorContent } from "@backend/db/types";
import { verificationRecord, verifyDomainOwnership } from "@backend/domain/custom-domain";

function pairs(text: string, max = 8) {
  return text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, max)
    .map((l) => {
      const [a, ...rest] = l.split("|");
      return { a: a.trim().slice(0, 80), b: rest.join("|").trim().slice(0, 400) };
    });
}

function safeUrl(u: string) {
  try {
    const url = new URL(u);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export async function saveProfile(_: ActionResult, fd: FormData): Promise<ActionResult> {
  return attempt(async () => {
    const { supabase, editor } = await requireEditor();
    const character = str(fd, "character_key");
    const avatar = optStr(fd, "avatar_url", 500);
    const { error } = await supabase
      .from("editors")
      .update({
        display_name: str(fd, "display_name", 60) || editor.display_name,
        headline: optStr(fd, "headline", 140),
        bio: optStr(fd, "bio", 2000),
        location: optStr(fd, "location", 80),
        contact_email: optStr(fd, "contact_email", 200),
        avatar_url: avatar && safeUrl(avatar) ? avatar : null,
        character_key: CHARACTERS.some((c) => c.key === character) ? character : editor.character_key,
      })
      .eq("id", editor.id);
    check(error);
    revalidatePath("/", "layout");
    return "Profile saved.";
  });
}

export async function saveDesign(_: ActionResult, fd: FormData): Promise<ActionResult> {
  return attempt(async () => {
    const { supabase, editor } = await requireEditor();
    const t = getTemplate(str(fd, "template_key"));
    const palette = str(fd, `palette_${t.key}`);
    const display = str(fd, `display_${t.key}`);
    const { error } = await supabase
      .from("editors")
      .update({
        template_key: t.key,
        theme: {
          palette: t.palettes.some((p) => p.key === palette) ? palette : t.palettes[0].key,
          display: t.displays.some((d) => d.key === display) ? display : t.displays[0].key,
        },
      })
      .eq("id", editor.id);
    check(error);
    revalidatePath("/", "layout");
    return `Now using ${t.name}.`;
  });
}

export async function saveContent(_: ActionResult, fd: FormData): Promise<ActionResult> {
  return attempt(async () => {
    const { supabase, editor } = await requireEditor();
    const content: EditorContent = {
      ...editor.content,
      services: pairs(str(fd, "services", 4000)).map((p) => ({ title: p.a, body: p.b })),
      process: pairs(str(fd, "process", 4000)).map((p) => ({ title: p.a, body: p.b })),
      stats: pairs(str(fd, "stats", 1000), 4).map((p) => ({ value: p.a, label: p.b })),
      socials: pairs(str(fd, "socials", 2000))
        .map((p) => ({ label: p.a, url: safeUrl(p.b) ?? "" }))
        .filter((s) => s.url),
      tools: str(fd, "tools", 500).split(",").map((s) => s.trim()).filter(Boolean).slice(0, 12),
      showreel_url: safeUrl(str(fd, "showreel_url", 500)) ?? undefined,
      availability: optStr(fd, "availability", 120) ?? undefined,
    };
    const { error } = await supabase.from("editors").update({ content }).eq("id", editor.id);
    check(error);
    revalidatePath("/", "layout");
    return "Content saved.";
  });
}

export async function savePublishing(_: ActionResult, fd: FormData): Promise<ActionResult> {
  return attempt(async () => {
    const { supabase, editor } = await requireEditor();
    const slug = str(fd, "slug", 32).toLowerCase();
    if (!SLUG_RE.test(slug)) throw new Error("Address must be 3-32 lowercase letters, numbers or dashes.");
    const published = fd.get("published") === "on";
    let custom = optStr(fd, "custom_domain", 253)?.toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "") ?? null;
    const plan = await planFor(editor.id);
    if (published && !plan.active) throw new Error("Your plan has lapsed. Renew it in Settings to publish.");
    if (custom) {
      if (!plan.features.custom_domain) throw new Error("Custom domains need the Studio plan or higher.");
      if (!/^(?=.{4,253}$)([a-z0-9-]+\.)+[a-z]{2,}$/.test(custom)) throw new Error("That doesn't look like a domain.");
      if (custom !== editor.custom_domain && !(await verifyDomainOwnership(editor.id, custom))) {
        const r = verificationRecord(editor.id, custom);
        throw new Error(`Prove you own ${custom}: add a TXT record named ${r.name} with the value ${r.value}, wait a few minutes, then save again.`);
      }
    } else custom = null;
    const { error } = await supabase.from("editors").update({ slug, published, custom_domain: custom }).eq("id", editor.id);
    if (error?.code === "23505") throw new Error("That address or domain is already in use.");
    if (error?.message.includes("reserved")) throw new Error("That address is reserved.");
    check(error);
    revalidatePath("/", "layout");
    return published ? "Your site is live." : "Saved. Your site is hidden.";
  });
}
