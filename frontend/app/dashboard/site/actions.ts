"use server";

import { revalidatePath } from "next/cache";
import { requireEditor, planFor } from "@/server/auth";
import { attempt, check, optStr, str } from "@/server/actions";
import { getTemplate, settingsFor } from "@/templates/registry";
import { sanitize } from "@/templates/settings";
import { CHARACTERS } from "@/components/characters";
import { SLUG_RE } from "@backend/domain/tenant";
import type { ActionResult } from "@/components/action-form";
import type { EditorContent } from "@backend/db/types";
import { CUSTOM_DOMAINS_OPEN, verificationRecord, verifyDomainOwnership } from "@backend/domain/custom-domain";
import { LIMITS, parsePairs, within } from "@backend/portfolio/limits";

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
    // Read past the limits so an over-long value is reported, never silently cut.
    const L = LIMITS.profile;
    const name = within(str(fd, "display_name", 400), L.display_name, "Your name");
    const headline = optStr(fd, "headline", 1000);
    const bio = optStr(fd, "bio", 10000);
    const location = optStr(fd, "location", 400);
    const email = optStr(fd, "contact_email", 400);
    if (headline) within(headline, L.headline, "The headline");
    if (bio) within(bio, L.bio, "About");
    if (location) within(location, L.location, "Location");
    if (email) within(email, L.contact_email, "The contact email");
    const { error } = await supabase
      .from("editors")
      .update({
        display_name: name || editor.display_name,
        headline,
        bio,
        location,
        contact_email: email,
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

/**
 * Saves one template's own settings into content.templates[key]. The form
 * sends them as JSON; only what the template's schema allows is kept.
 */
export async function saveTemplateSettings(_: ActionResult, fd: FormData): Promise<ActionResult> {
  return attempt(async () => {
    const { supabase, editor } = await requireEditor();
    const t = getTemplate(str(fd, "template_key"));
    const raw = String(fd.get("settings") ?? "");
    if (raw.length > 200_000) throw new Error("Those settings are too long to save.");
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw || "{}");
    } catch {
      throw new Error("Those settings couldn't be read. Reload the page and try again.");
    }
    const content: EditorContent = { ...editor.content, templates: { ...editor.content?.templates, [t.key]: sanitize(settingsFor(t), parsed) } };
    const { error } = await supabase.from("editors").update({ content }).eq("id", editor.id);
    check(error);
    revalidatePath("/", "layout");
    return `${t.name} saved.`;
  });
}

export async function saveContent(_: ActionResult, fd: FormData): Promise<ActionResult> {
  return attempt(async () => {
    const { supabase, editor } = await requireEditor();
    const C = LIMITS.content;
    const tools = str(fd, "tools", 4000).split(",").map((s) => s.trim()).filter(Boolean);
    if (tools.length > C.tools.items) throw new Error(`Tools can list up to ${C.tools.items}. There are ${tools.length} now.`);
    tools.forEach((t) => within(t, C.tools.each, `The tool "${t.slice(0, 30)}"`));
    const availability = optStr(fd, "availability", 400);
    if (availability) within(availability, C.availability, "Availability");
    const content: EditorContent = {
      ...editor.content,
      services: parsePairs(str(fd, "services", 20000), C.services, { list: "Services", title: "title", body: "description" }).map((p) => ({ title: p.a, body: p.b })),
      process: parsePairs(str(fd, "process", 20000), C.process, { list: "Process", title: "step", body: "description" }).map((p) => ({ title: p.a, body: p.b })),
      stats: parsePairs(str(fd, "stats", 4000), { items: C.stats.items, title: C.stats.value, body: C.stats.label }, { list: "Numbers", title: "number", body: "label" }).map((p) => ({ value: p.a, label: p.b })),
      socials: parsePairs(str(fd, "socials", 8000), { items: C.socials.items, title: C.socials.label, body: C.socials.url }, { list: "Links", title: "label", body: "address" })
        .map((p) => ({ label: p.a, url: safeUrl(p.b) ?? "" }))
        .filter((s) => s.url),
      tools,
      showreel_url: safeUrl(str(fd, "showreel_url", C.showreel_url)) ?? undefined,
      availability: availability ?? undefined,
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
    const plan = await planFor(editor.id);
    if (published && !plan.active) throw new Error("Your plan has lapsed. Renew it in Settings to publish.");
    const update: { slug: string; published: boolean; custom_domain?: string | null } = { slug, published };
    // Custom domains are "coming soon": while CUSTOM_DOMAINS_OPEN is false the
    // form has no domain field and any custom_domain sent is ignored, so a
    // domain already saved stays exactly as it is.
    if (CUSTOM_DOMAINS_OPEN) {
      const custom = optStr(fd, "custom_domain", 253)?.toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "") ?? null;
      if (custom) {
        if (!plan.features.custom_domain) throw new Error("Custom domains need the Studio plan or higher.");
        if (!/^(?=.{4,253}$)([a-z0-9-]+\.)+[a-z]{2,}$/.test(custom)) throw new Error("That doesn't look like a domain.");
        if (custom !== editor.custom_domain && !(await verifyDomainOwnership(editor.id, custom))) {
          const r = verificationRecord(editor.id, custom);
          throw new Error(`Prove you own ${custom}: add a TXT record named ${r.name} with the value ${r.value}, wait a few minutes, then save again.`);
        }
      }
      update.custom_domain = custom;
    }
    const { error } = await supabase.from("editors").update(update).eq("id", editor.id);
    if (error?.code === "23505") throw new Error("That address or domain is already in use.");
    if (error?.message.includes("reserved")) throw new Error("That address is reserved.");
    check(error);
    revalidatePath("/", "layout");
    return published ? "Your site is live." : "Saved. Your site is hidden.";
  });
}
