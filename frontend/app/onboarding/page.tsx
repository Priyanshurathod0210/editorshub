import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser } from "@/server/auth";
import { ActionForm, Submit } from "@/components/action-form";
import { Field } from "@/components/ui";
import { Wordmark } from "@/components/wordmark";
import { TemplateSketch } from "@/components/template-sketch";
import { TEMPLATES } from "@/templates/registry";
import { CHARACTERS, Character, characterCss } from "@/components/characters";
import { LIMITS } from "@backend/portfolio/limits";
import { createEditor } from "./actions";
import { SlugField } from "./slug-field";
import "../(auth)/auth.css";

export const metadata = { title: "Set up your site" };

export default async function Onboarding() {
  const { supabase, user } = await getUser();
  if (!user) redirect("/login");
  const { data: existing } = await supabase.from("editors").select("id").eq("owner_id", user.id).maybeSingle();
  if (existing) redirect("/dashboard");
  const root = process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "localhost:3000";
  const name = ((user.user_metadata?.full_name as string | undefined) ?? "").slice(0, LIMITS.profile.display_name);

  return (
    <div className="au-ob">
      <style>{characterCss}</style>
      <header className="au-head">
        <Link href="/" aria-label="Dailie home">
          <Wordmark />
        </Link>
      </header>
      <main className="au-ob-main" id="main">
        <p className="au-ob-k">One step, then you&apos;re in</p>
        <h1 className="au-ob-h">Set up your site</h1>
        <p className="au-ob-sub">Your name, your address and a starting look. You can change every one of these later from the dashboard.</p>

        <ActionForm action={createEditor} className="au-ob-form">
          <section className="card au-ob-card" aria-labelledby="ob-you">
            <h2 id="ob-you">Your site</h2>
            <p>The name and address clients will see.</p>
            <div className="au-ob-fields mt-5">
              <Field label="Name on your site" name="display_name">
                <input id="display_name" name="display_name" defaultValue={name} required maxLength={LIMITS.profile.display_name} className="input" />
              </Field>
              <SlugField root={root} />
              <Field label="One line about your work" name="headline">
                <input id="headline" name="headline" maxLength={LIMITS.profile.headline} className="input" placeholder="Documentary and commercial editor in Mumbai" />
              </Field>
            </div>
          </section>

          <fieldset className="card au-ob-card">
            <legend className="sr-only">Template</legend>
            <h2>Pick a starting template</h2>
            <p>Each one is its own design. Palettes and type are yours to change later.</p>
            <div className="au-tpls">
              {TEMPLATES.map((t, i) => (
                <label key={t.key} className="pick">
                  <input type="radio" name="template_key" value={t.key} defaultChecked={i === 0} className="sr-only" />
                  <span className="au-tpl-prev">
                    <TemplateSketch template={t.key} p={t.palettes[0]} />
                  </span>
                  <span className="au-tpl-t">{t.name}</span>
                  <span className="au-tpl-b">{t.tagline}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="card au-ob-card">
            <legend className="sr-only">Character</legend>
            <h2>Pick a character</h2>
            <p>It stands in for your photo until you upload one.</p>
            <div className="au-chars">
              {CHARACTERS.map((c, i) => (
                <label key={c.key} className="pick">
                  <input type="radio" name="character_key" value={c.key} defaultChecked={i === 0} className="sr-only" />
                  <Character k={c.key} size={64} />
                  <span>{c.name}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="au-ob-go">
            <Submit pendingLabel="Creating…">Create my site</Submit>
            <p>It starts as a draft. Nothing is public until you publish.</p>
          </div>
        </ActionForm>
      </main>
    </div>
  );
}
