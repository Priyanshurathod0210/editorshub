import { redirect } from "next/navigation";
import { getUser } from "@/server/auth";
import { ActionForm, Submit } from "@/components/action-form";
import { Field } from "@/components/ui";
import { Wordmark } from "@/components/wordmark";
import { TEMPLATES } from "@/templates/registry";
import { CHARACTERS, Character, characterCss } from "@/components/characters";
import { createEditor } from "./actions";

export const metadata = { title: "Set up your site" };

export default async function Onboarding() {
  const { supabase, user } = await getUser();
  if (!user) redirect("/login");
  const { data: existing } = await supabase.from("editors").select("id").eq("owner_id", user.id).maybeSingle();
  if (existing) redirect("/dashboard");
  const root = process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "localhost:3000";
  const name = (user.user_metadata?.full_name as string | undefined) ?? "";

  return (
    <div className="min-h-screen bg-canvas-soft">
      <style>{characterCss}</style>
      <header className="flex h-16 items-center px-6">
        <Wordmark />
      </header>
      <main className="mx-auto max-w-3xl px-4 pb-24 pt-6">
        <p className="caption-upper text-body">Step 1 of 1</p>
        <h1 className="display-lg mt-2">Set up your site</h1>
        <p className="mt-2 text-[15px] text-body">You can change every one of these later from the dashboard.</p>

        <ActionForm action={createEditor} className="mt-8 space-y-6">
          <div className="card space-y-5 p-6">
            <Field label="Name on your site" name="display_name">
              <input id="display_name" name="display_name" defaultValue={name} required maxLength={60} className="input" />
            </Field>
            <Field label="Your address" name="slug" hint="Lowercase letters, numbers and dashes. This is the link you send clients.">
              <div className="flex items-center overflow-hidden rounded-[8px] border border-hairline-strong focus-within:border-ink">
                <input id="slug" name="slug" required pattern="[a-z0-9][a-z0-9-]{1,30}[a-z0-9]" className="h-11 flex-1 px-4 text-[15px] outline-none" placeholder="yourname" />
                <span className="h-11 border-l border-hairline bg-canvas-soft px-3 font-mono text-[13px] leading-[44px] text-body">.{root}</span>
              </div>
            </Field>
            <Field label="One line about your work" name="headline">
              <input id="headline" name="headline" maxLength={120} className="input" placeholder="Documentary and commercial editor in Mumbai" />
            </Field>
          </div>

          <fieldset className="card p-6">
            <legend className="sr-only">Template</legend>
            <p className="text-[16px] font-semibold">Pick a starting template</p>
            <div className="mt-4 grid gap-3 md:grid-cols-3">
              {TEMPLATES.map((t, i) => (
                <label key={t.key} className="relative cursor-pointer rounded-[12px] border border-hairline-strong p-4 has-[:checked]:border-ink has-[:checked]:shadow-[0_0_0_1px_#171717]">
                  <input type="radio" name="template_key" value={t.key} defaultChecked={i === 0} className="sr-only" />
                  <div className="mb-3 flex h-20 overflow-hidden rounded-[8px]">
                    {t.palettes[0] && (
                      <div className="flex flex-1 items-end p-2" style={{ background: t.palettes[0].bg, color: t.palettes[0].fg }}>
                        <span className="text-[20px] leading-none" style={{ color: t.palettes[0].accent }}>
                          ■
                        </span>
                        <span className="ml-1 text-[12px]">{t.name}</span>
                      </div>
                    )}
                  </div>
                  <p className="text-[14px] font-semibold">{t.name}</p>
                  <p className="mt-1 text-[13px] text-body">{t.tagline}</p>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="card p-6">
            <legend className="sr-only">Character</legend>
            <p className="text-[16px] font-semibold">Pick a character</p>
            <p className="mt-1 text-[14px] text-body">It stands in for your photo until you upload one.</p>
            <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
              {CHARACTERS.map((c, i) => (
                <label key={c.key} className="flex cursor-pointer flex-col items-center rounded-[12px] border border-hairline-strong p-4 text-ink has-[:checked]:border-ink has-[:checked]:shadow-[0_0_0_1px_#171717]">
                  <input type="radio" name="character_key" value={c.key} defaultChecked={i === 0} className="sr-only" />
                  <Character k={c.key} size={72} />
                  <span className="mt-2 text-[13px]">{c.name}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <Submit className="w-full md:w-auto">Create my site</Submit>
        </ActionForm>
      </main>
    </div>
  );
}
