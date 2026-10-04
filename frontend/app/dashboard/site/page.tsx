import { requireEditor } from "@/server/auth";
import { ActionForm, Submit } from "@/components/action-form";
import { Field, PageHeader, Section } from "@/components/ui";
import { FileUpload } from "@/components/file-upload";
import { CHARACTERS, Character, characterCss } from "@/components/characters";
import { TEMPLATES } from "@/templates/registry";
import { siteUrl } from "@backend/domain/tenant";
import { domainToken } from "@backend/domain/custom-domain";
import { saveContent, saveDesign, saveProfile, savePublishing } from "./actions";

export const metadata = { title: "Site" };

const lines = (xs: { a: string; b: string }[] | undefined) => (xs ?? []).map((x) => (x.b ? `${x.a} | ${x.b}` : x.a)).join("\n");

export default async function SitePage() {
  const { editor } = await requireEditor();
  const c = editor.content ?? {};
  const root = process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "localhost:3000";
  const url = siteUrl(editor.slug, root, process.env.NEXT_PUBLIC_APP_URL ?? "");

  return (
    <>
      <style>{characterCss}</style>
      <PageHeader
        title="Site"
        description="Everything visitors see on your portfolio. Changes go live as soon as you save."
        actions={
          <a href={url} target="_blank" rel="noreferrer" className="btn btn-secondary">
            View site ↗
          </a>
        }
      />

      <Section title="Publishing" description="Your address, and whether the site is visible.">
        <ActionForm action={savePublishing} className="grid gap-5 md:grid-cols-2">
          <Field label="Address" name="slug">
            <div className="flex items-center overflow-hidden rounded-[8px] border border-hairline-strong focus-within:border-ink">
              <input id="slug" name="slug" defaultValue={editor.slug} required className="h-11 flex-1 px-4 text-[15px] outline-none" />
              <span className="h-11 border-l border-hairline bg-canvas-soft px-3 font-mono text-[13px] leading-[44px] text-body">.{root}</span>
            </div>
          </Field>
          <Field label="Custom domain" name="custom_domain" hint={<>Point a CNAME at <span className="font-mono">cname.{root}</span>, and add a TXT record <span className="font-mono">_dailies.&lt;your domain&gt;</span> = <span className="font-mono">dailies-verify={domainToken(editor.id)}</span> to prove it&apos;s yours. Studio plan and up.</>}>
            <input id="custom_domain" name="custom_domain" defaultValue={editor.custom_domain ?? ""} placeholder="www.yourname.com" className="input" />
          </Field>
          <label className="flex items-center gap-3 text-[14px] md:col-span-2">
            <input type="checkbox" name="published" defaultChecked={editor.published} className="h-4 w-4 accent-black" />
            Site is public
          </label>
          <div className="md:col-span-2">
            <Submit>Save publishing</Submit>
          </div>
        </ActionForm>
      </Section>

      <Section title="Template" description="Each template is its own design, not a colour swap. You choose within its curated palettes and type.">
        <ActionForm action={saveDesign}>
          <div className="grid gap-4 lg:grid-cols-3">
            {TEMPLATES.map((t) => {
              const active = editor.template_key === t.key;
              return (
                <div key={t.key} className="rounded-[12px] border border-hairline-strong p-4 has-[input[name=template_key]:checked]:border-ink has-[input[name=template_key]:checked]:shadow-[0_0_0_1px_#171717]">
                  <label className="flex cursor-pointer items-baseline justify-between gap-2">
                    <span className="flex items-center gap-2">
                      <input type="radio" name="template_key" value={t.key} defaultChecked={active} className="h-4 w-4 accent-black" />
                      <span className="text-[16px] font-semibold">{t.name}</span>
                    </span>
                    {active && <span className="badge">Current</span>}
                  </label>
                  <p className="mt-1 text-[13px] text-body">{t.description}</p>
                  <p className="caption-upper mt-4 text-body">Palette</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {t.palettes.map((p, i) => (
                      <label key={p.key} className="flex cursor-pointer items-center gap-2 rounded-[6px] border border-hairline px-2 py-1 text-[12px] has-[:checked]:border-ink">
                        <input type="radio" name={`palette_${t.key}`} value={p.key} defaultChecked={active ? editor.theme?.palette === p.key || (!editor.theme?.palette && i === 0) : i === 0} className="sr-only" />
                        <span className="flex h-4 w-8 overflow-hidden rounded-[3px] border border-hairline">
                          <span className="flex-1" style={{ background: p.bg }} />
                          <span className="w-2" style={{ background: p.accent }} />
                        </span>
                        {p.name}
                      </label>
                    ))}
                  </div>
                  <p className="caption-upper mt-4 text-body">Display type</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {t.displays.map((d, i) => (
                      <label key={d.key} className="cursor-pointer rounded-[6px] border border-hairline px-2 py-1 text-[12px] has-[:checked]:border-ink">
                        <input type="radio" name={`display_${t.key}`} value={d.key} defaultChecked={active ? editor.theme?.display === d.key || (!editor.theme?.display && i === 0) : i === 0} className="sr-only" />
                        {d.name}
                      </label>
                    ))}
                  </div>
                  <a href={`/preview/${t.key}`} target="_blank" className="link mt-4 inline-block text-[13px]">
                    Preview with your content ↗
                  </a>
                </div>
              );
            })}
          </div>
          <div className="mt-5">
            <Submit>Use this template</Submit>
          </div>
        </ActionForm>
      </Section>

      <Section title="Profile">
        <ActionForm action={saveProfile} className="grid gap-5 md:grid-cols-2">
          <Field label="Name" name="display_name">
            <input id="display_name" name="display_name" defaultValue={editor.display_name} required className="input" />
          </Field>
          <Field label="Location" name="location">
            <input id="location" name="location" defaultValue={editor.location ?? ""} className="input" placeholder="Mumbai, India" />
          </Field>
          <div className="md:col-span-2">
            <Field label="Headline" name="headline" hint="The first thing visitors read. Make it specific.">
              <input id="headline" name="headline" defaultValue={editor.headline ?? ""} maxLength={140} className="input" />
            </Field>
          </div>
          <div className="md:col-span-2">
            <Field label="About" name="bio">
              <textarea id="bio" name="bio" defaultValue={editor.bio ?? ""} rows={5} className="input" />
            </Field>
          </div>
          <Field label="Public contact email" name="contact_email">
            <input id="contact_email" name="contact_email" type="email" defaultValue={editor.contact_email ?? ""} className="input" />
          </Field>
          <Field label="Photo" hint="Optional. Without one, your character is shown.">
            <FileUpload purpose="avatar" name="avatar_url" defaultValue={editor.avatar_url} accept="image/*" />
          </Field>
          <fieldset className="md:col-span-2">
            <p className="label">Character</p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {CHARACTERS.map((ch) => (
                <label key={ch.key} className="flex cursor-pointer flex-col items-center rounded-[12px] border border-hairline-strong p-3 has-[:checked]:border-ink has-[:checked]:shadow-[0_0_0_1px_#171717]">
                  <input type="radio" name="character_key" value={ch.key} defaultChecked={editor.character_key === ch.key} className="sr-only" />
                  <Character k={ch.key} size={56} />
                  <span className="mt-1 text-[12px]">{ch.name}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="md:col-span-2">
            <Submit>Save profile</Submit>
          </div>
        </ActionForm>
      </Section>

      <Section title="Sections" description={<>One item per line. Use <span className="font-mono">Title | description</span>.</>}>
        <ActionForm action={saveContent} className="grid gap-5 md:grid-cols-2">
          <Field label="Services" name="services">
            <textarea id="services" name="services" rows={5} className="input font-mono text-[13px]" defaultValue={lines(c.services?.map((s) => ({ a: s.title, b: s.body })))} />
          </Field>
          <Field label="Process" name="process">
            <textarea id="process" name="process" rows={5} className="input font-mono text-[13px]" defaultValue={lines(c.process?.map((s) => ({ a: s.title, b: s.body })))} />
          </Field>
          <Field label="Numbers" name="stats" hint="Up to 4, e.g. 120+ | films delivered">
            <textarea id="stats" name="stats" rows={4} className="input font-mono text-[13px]" defaultValue={lines(c.stats?.map((s) => ({ a: s.value, b: s.label })))} />
          </Field>
          <Field label="Links" name="socials" hint="e.g. Instagram | https://instagram.com/you">
            <textarea id="socials" name="socials" rows={4} className="input font-mono text-[13px]" defaultValue={lines(c.socials?.map((s) => ({ a: s.label, b: s.url })))} />
          </Field>
          <Field label="Tools" name="tools" hint="Comma separated.">
            <input id="tools" name="tools" className="input" defaultValue={(c.tools ?? []).join(", ")} />
          </Field>
          <Field label="Availability" name="availability">
            <input id="availability" name="availability" className="input" defaultValue={c.availability ?? ""} placeholder="Booking from November" />
          </Field>
          <div className="md:col-span-2">
            <Field label="Showreel URL" name="showreel_url" hint="YouTube, Vimeo or a direct .mp4 link. Plays in your hero where the template supports it.">
              <input id="showreel_url" name="showreel_url" className="input" defaultValue={c.showreel_url ?? ""} />
            </Field>
          </div>
          <div className="md:col-span-2">
            <Submit>Save sections</Submit>
          </div>
        </ActionForm>
      </Section>
    </>
  );
}
