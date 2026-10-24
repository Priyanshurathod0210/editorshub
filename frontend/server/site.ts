import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { createAdminClient } from "@backend/db/admin";
import { classifyHost } from "@backend/domain/tenant";
import { planFor } from "@/server/auth";
import { resolveTheme } from "@/templates/registry";
import type { SiteData } from "@/templates/types";
import type { Editor, PortfolioProject, Product, Testimonial } from "@backend/db/types";
import { SHOP_ENABLED } from "@backend/config/features";
import { clampEditor, clampProject, clampTestimonial } from "@backend/portfolio/limits";

/** Resolve an editor site by slug or custom domain and load its public content. */
export const loadSite = cache(async (siteParam: string, opts: { preview?: boolean; templateOverride?: string } = {}): Promise<SiteData | { paused: true; name: string } | null> => {
  const site = decodeURIComponent(siteParam).toLowerCase();
  const admin = createAdminClient();
  const q = admin.from("editors").select("*");
  const { data: editor } = await (site.includes(".") ? q.eq("custom_domain", site) : q.eq("slug", site)).maybeSingle<Editor>();
  if (!editor || editor.suspended) return null;
  if (!opts.preview) {
    if (!editor.published) return null;
    const plan = await planFor(editor.id);
    if (!plan.active) return { paused: true, name: editor.display_name };
  }

  const [{ data: projects }, { data: testimonials }, { data: products }] = await Promise.all([
    admin.from("portfolio_projects").select("*").eq("editor_id", editor.id).eq("published", true).order("sort_order").order("created_at"),
    admin.from("testimonials").select("*").eq("editor_id", editor.id).eq("published", true).order("sort_order"),
    // No products while the shop is switched off: templates then hide the
    // shop link and /shop is a 404, whatever the editor's own toggle says.
    SHOP_ENABLED && editor.shop_enabled
      ? admin.from("products").select("*").eq("editor_id", editor.id).eq("published", true).not("file_path", "is", null).order("sort_order")
      : Promise.resolve({ data: [] as Product[] }),
  ]);

  const key = opts.templateOverride ?? editor.template_key;
  const { template, palette, display, settings } = resolveTheme(key, key === editor.template_key ? editor.theme : null, editor.content?.templates?.[key]);
  const h = await headers();
  const host = classifyHost(h.get("host"), process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "localhost:3000");
  // Text saved before the length limits existed is shortened gracefully here,
  // so every template can rely on LIMITS (backend/src/portfolio/limits.ts).
  return {
    editor: clampEditor(editor),
    projects: ((projects ?? []) as PortfolioProject[]).map(clampProject),
    testimonials: ((testimonials ?? []) as Testimonial[]).map(clampTestimonial),
    products: (products ?? []) as Product[],
    template,
    palette,
    display,
    settings,
    base: host.kind === "platform" && !opts.preview ? `/s/${editor.slug}` : "",
    preview: opts.preview,
  };
});
