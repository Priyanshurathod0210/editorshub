import { notFound, redirect } from "next/navigation";
import { getUser } from "@/server/auth";
import { loadSite } from "@/server/site";
import { templateModule } from "@/templates";
import { TEMPLATES } from "@/templates/registry";
import { allFontVars } from "@/templates/fonts";
import { SiteBar } from "@/components/site-bar";

export const metadata = { robots: { index: false } };

/** Signed-in editor previews any template with their own content, published or not. */
export default async function Preview({ params }: PageProps<"/preview/[template]">) {
  const { template } = await params;
  if (!TEMPLATES.some((t) => t.key === template)) notFound();
  const { supabase, user } = await getUser();
  if (!user) redirect("/login");
  const { data: editor } = await supabase.from("editors").select("slug").eq("owner_id", user.id).maybeSingle();
  if (!editor) redirect("/onboarding");
  const s = await loadSite(editor.slug, { preview: true, templateOverride: template });
  if (!s || "paused" in s) notFound();
  const T = templateModule(template);
  return (
    <div data-site className={allFontVars}>
      <SiteBar label="Preview">
        <span className="pa-bar-k">Previewing</span>
        <strong>{s.template.name}</strong>
        <span className="pa-bar-k">with your content</span>
        <span className="pa-bar-sep" aria-hidden="true" />
        <a href="/dashboard/site" className="pa-bar-go">
          Back to dashboard
        </a>
      </SiteBar>
      <T.Home site={s} />
    </div>
  );
}
