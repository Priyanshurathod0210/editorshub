import { requireEditor } from "@/server/auth";
import { ActionForm, Submit } from "@/components/action-form";
import { Field, PageHeader, Section, StatusBadge } from "@/components/ui";
import { CopyButton } from "@/components/copy-button";
import { Icon } from "@/components/icons/icon";
import { FileUpload } from "@/components/file-upload";
import { CHARACTERS, Character, characterCss } from "@/components/characters";
import { TEMPLATES } from "@/templates/registry";
import { siteUrl } from "@backend/domain/tenant";
import { verificationRecord } from "@backend/domain/custom-domain";
import { saveContent, saveDesign, saveProfile, savePublishing } from "./actions";
import { TemplatePicker } from "./template-picker";
import "./site.css";

export const metadata = { title: "Site" };

const lines = (xs: { a: string; b: string }[] | undefined) => (xs ?? []).map((x) => (x.b ? `${x.a} | ${x.b}` : x.a)).join("\n");

export default async function SitePage() {
  const { editor } = await requireEditor();
  const c = editor.content ?? {};
  const root = process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "localhost:3000";
  const url = siteUrl(editor.slug, root, process.env.NEXT_PUBLIC_APP_URL ?? "");
  const host = url.replace(/^https?:\/\//, "");
  const txt = verificationRecord(editor.id, "your domain");

  return (
    <>
      <style>{characterCss}</style>
      <PageHeader
        title="Site"
        description="Everything visitors see on your portfolio. Changes go live as soon as you save."
        actions={
          <a href={url} target="_blank" rel="noreferrer" className="btn btn-secondary">
            View site <Icon name="external" size={14} />
          </a>
        }
      />

      <Section title="Publishing" icon="globe" description="Your address, and whether the site is visible.">
        <ActionForm action={savePublishing} className="st-pub">
          <div className="st-pub-state">
            <label className="toggle">
              <input type="checkbox" name="published" defaultChecked={editor.published} className="switch" />
              <span className="toggle-t">
                Site is public
                <small>{editor.published ? "Anyone with the address can see it." : "A draft: only you can see it."}</small>
              </span>
            </label>
            <span className={`st-host ${editor.published ? "is-live" : ""}`}>
              <i aria-hidden="true" />
              <span>{host}</span>
            </span>
          </div>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div>
              <label className="label" htmlFor="slug">
                Address
              </label>
              <div className="input-suffix">
                <input id="slug" name="slug" defaultValue={editor.slug} required autoComplete="off" spellCheck={false} aria-describedby="slug-root" />
                <span id="slug-root">.{root}</span>
              </div>
              <p className="hint">Lowercase letters, numbers and dashes. Old links stop working when you change it.</p>
            </div>
            <div>
              <label className="label" htmlFor="custom_domain">
                Custom domain <span className="font-normal text-muted">(Studio plan and up)</span>
              </label>
              <input id="custom_domain" name="custom_domain" defaultValue={editor.custom_domain ?? ""} placeholder="www.yourname.com" className="input" spellCheck={false} />
              {editor.custom_domain ? (
                <p className="st-domain-state">
                  <StatusBadge status="active" label="Connected" /> Verified and serving your site.
                </p>
              ) : (
                <p className="hint">Add these two records at your domain&apos;s DNS, then save.</p>
              )}
            </div>
          </div>
          {!editor.custom_domain && (
            <div className="st-dns" role="group" aria-label="DNS records for a custom domain">
              <p className="st-dns-h">DNS records</p>
              <div className="st-dns-row">
                <span className="st-dns-t">CNAME</span>
                <code>your domain</code>
                <code>cname.{root}</code>
                <CopyButton value={`cname.${root}`} />
              </div>
              <div className="st-dns-row">
                <span className="st-dns-t">TXT</span>
                <code>{txt.name}</code>
                <code title={txt.value}>{txt.value}</code>
                <CopyButton value={txt.value} />
              </div>
            </div>
          )}
          <div>
            <Submit>Save publishing</Submit>
          </div>
        </ActionForm>
      </Section>

      <Section title="Template" icon="templates" description="Each template is its own design, not a colour swap. You choose within its curated palettes and type.">
        <ActionForm action={saveDesign}>
          <TemplatePicker templates={TEMPLATES} current={editor.template_key} theme={editor.theme ?? {}} />
          <div className="mt-5">
            <Submit>Use this template</Submit>
          </div>
        </ActionForm>
      </Section>

      <Section title="Profile" icon="clients" description="Who you are, as your template introduces you.">
        <ActionForm action={saveProfile} className="grid grid-cols-1 gap-5 md:grid-cols-2">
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
            <legend className="label">Character</legend>
            <div className="st-chars">
              {CHARACTERS.map((ch) => (
                <label key={ch.key} className="pick">
                  <input type="radio" name="character_key" value={ch.key} defaultChecked={editor.character_key === ch.key} className="sr-only" />
                  <Character k={ch.key} size={56} />
                  <span>{ch.name}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="md:col-span-2">
            <Submit>Save profile</Submit>
          </div>
        </ActionForm>
      </Section>

      <Section
        title="Sections"
        icon="versions"
        description={
          <>
            One item per line. Use <span className="font-mono text-ink">Title | description</span>.
          </>
        }
      >
        <ActionForm action={saveContent} className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <Field label="Services" name="services">
            <textarea id="services" name="services" rows={5} className="input st-mono-area" defaultValue={lines(c.services?.map((s) => ({ a: s.title, b: s.body })))} />
          </Field>
          <Field label="Process" name="process">
            <textarea id="process" name="process" rows={5} className="input st-mono-area" defaultValue={lines(c.process?.map((s) => ({ a: s.title, b: s.body })))} />
          </Field>
          <Field label="Numbers" name="stats" hint="Up to 4, e.g. 120+ | films delivered">
            <textarea id="stats" name="stats" rows={4} className="input st-mono-area" defaultValue={lines(c.stats?.map((s) => ({ a: s.value, b: s.label })))} />
          </Field>
          <Field label="Links" name="socials" hint="e.g. Instagram | https://instagram.com/you">
            <textarea id="socials" name="socials" rows={4} className="input st-mono-area" defaultValue={lines(c.socials?.map((s) => ({ a: s.label, b: s.url })))} />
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
