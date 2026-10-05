import { notFound, redirect } from "next/navigation";
import { getUser } from "@/server/auth";
import { loadSite } from "@/server/site";
import { templateModule } from "@/templates";
import { TEMPLATES } from "@/templates/registry";
import { allFontVars } from "@/templates/fonts";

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
      <div className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-[8px] bg-black px-4 py-2 text-[13px] text-white shadow-lg">
        Previewing {s.template.name} with your content · <a href="/dashboard/site" className="underline">Back to dashboard</a>
      </div>
      <T.Home site={s} />
    </div>
  );
}
