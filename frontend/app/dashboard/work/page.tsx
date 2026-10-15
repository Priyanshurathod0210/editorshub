import Link from "next/link";
import { requireEditor } from "@/server/auth";
import { ActionForm, Submit } from "@/components/action-form";
import { Disclose, EmptyState, Field, PageHeader, Section } from "@/components/ui";
import { Icon } from "@/components/icons/icon";
import type { PortfolioProject, Testimonial } from "@backend/db/types";
import { addTestimonial, createProject, deleteTestimonial, moveProject, toggleTestimonial } from "./actions";
import { ProjectFields } from "./project-fields";
import { LIMITS } from "@backend/portfolio/limits";
import { LimitedInput, LimitedText } from "@/components/limited-field";
import "../site/site.css";

export const metadata = { title: "Work" };

export default async function WorkPage() {
  const { supabase } = await requireEditor();
  const [{ data }, { data: tdata }] = await Promise.all([
    supabase.from("portfolio_projects").select("*").order("sort_order").order("created_at"),
    supabase.from("testimonials").select("*").order("sort_order").order("created_at"),
  ]);
  const projects = (data ?? []) as PortfolioProject[];
  const testimonials = (tdata ?? []) as Testimonial[];
  const visible = projects.filter((p) => p.published).length;

  return (
    <>
      <PageHeader
        title="Work"
        description="The projects on your portfolio, in the order they appear."
        actions={
          <a href="#add-project" className="btn btn-primary">
            <Icon name="plus" size={16} weight={2} /> Add project
          </a>
        }
      />
      <Section title="Projects" icon="work" description={projects.length ? `${visible} of ${projects.length} visible on your site. The first featured project leads your hero.` : undefined}>
        {projects.length === 0 ? (
          <EmptyState icon="work" title="No projects yet" body="Add the three pieces you'd want a new client to see first. You can reorder them any time." />
        ) : (
          <ol className="dash-rows st-work">
            {projects.map((p, i) => (
              <li key={p.id}>
                <span className="st-n tabular" aria-hidden="true">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="st-thumb" aria-hidden="true">
                  {p.thumbnail_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.thumbnail_url} alt="" />
                  ) : (
                    <Icon name="work" size={18} />
                  )}
                </span>
                <span className="min-w-0">
                  <Link href={`/dashboard/work/${p.id}`} className="dash-stretch st-w-t">
                    {p.title}
                  </Link>
                  <span className="st-w-m">{[p.client_name, p.category, p.year].filter(Boolean).join(" · ") || "No details yet"}</span>
                </span>
                <span className="st-flags">
                  <span className="st-aspect">{p.aspect}</span>
                  {p.featured && <span className="badge badge-preview">Featured</span>}
                  {!p.published && <span className="badge">Hidden</span>}
                </span>
                <span className="st-move">
                  <form action={moveProject.bind(null, p.id, -1)}>
                    <button className="is-up" disabled={i === 0} aria-label={`Move ${p.title} up`} title="Move up">
                      <Icon name="arrow" size={15} />
                    </button>
                  </form>
                  <form action={moveProject.bind(null, p.id, 1)}>
                    <button className="is-down" disabled={i === projects.length - 1} aria-label={`Move ${p.title} down`} title="Move down">
                      <Icon name="arrow" size={15} />
                    </button>
                  </form>
                </span>
              </li>
            ))}
          </ol>
        )}
        <div className="mt-5">
          <Disclose id="add-project" title="Add a project" open={projects.length === 0}>
            <ActionForm action={createProject} resetOnSuccess>
              <ProjectFields />
              <div className="mt-5">
                <Submit>Add project</Submit>
              </div>
            </ActionForm>
          </Disclose>
        </div>
      </Section>
      <Section title="What clients said" icon="messages" description="Real quotes only, with permission. Your template shows them in its own style.">
        {testimonials.length > 0 && (
          <ul className="st-quotes">
            {testimonials.map((t) => (
              <li key={t.id}>
                <figure className={`st-quote ${t.published ? "" : "is-off"}`}>
                  <div>
                    <blockquote>&ldquo;{t.quote}&rdquo;</blockquote>
                    <figcaption>
                      {t.author}
                      {t.role && `, ${t.role}`}
                      {!t.published && " · hidden"}
                    </figcaption>
                  </div>
                  <div className="st-quote-acts">
                    <form action={toggleTestimonial.bind(null, t.id, !t.published)}>
                      <button className="btn btn-secondary btn-sm">{t.published ? "Hide" : "Show"}</button>
                    </form>
                    <form action={deleteTestimonial.bind(null, t.id)}>
                      <button className="btn btn-danger btn-sm" aria-label={`Delete quote from ${t.author}`}>
                        Delete
                      </button>
                    </form>
                  </div>
                </figure>
              </li>
            ))}
          </ul>
        )}
        <Disclose title="Add a quote" open={testimonials.length === 0}>
          <ActionForm action={addTestimonial} resetOnSuccess className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="md:col-span-2">
              <Field label="Quote" name="quote">
                <LimitedText name="quote" rows={2} max={LIMITS.testimonial.quote} required />
              </Field>
            </div>
            <Field label="Who said it" name="author">
              <LimitedInput name="author" max={LIMITS.testimonial.author} required />
            </Field>
            <Field label="Role or company" name="role">
              <LimitedInput name="role" max={LIMITS.testimonial.role} />
            </Field>
            <div>
              <Submit variant="secondary">Add quote</Submit>
            </div>
          </ActionForm>
        </Disclose>
      </Section>
    </>
  );
}
