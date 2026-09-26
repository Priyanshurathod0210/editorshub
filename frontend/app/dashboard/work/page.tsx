import Link from "next/link";
import { requireEditor } from "@/server/auth";
import { ActionForm, Submit } from "@/components/action-form";
import { EmptyState, Field, PageHeader, Section } from "@/components/ui";
import type { PortfolioProject, Testimonial } from "@backend/db/types";
import { addTestimonial, createProject, deleteTestimonial, moveProject, toggleTestimonial } from "./actions";
import { ProjectFields } from "./project-fields";

export const metadata = { title: "Work" };

export default async function WorkPage() {
  const { supabase } = await requireEditor();
  const [{ data }, { data: tdata }] = await Promise.all([
    supabase.from("portfolio_projects").select("*").order("sort_order").order("created_at"),
    supabase.from("testimonials").select("*").order("sort_order").order("created_at"),
  ]);
  const projects = (data ?? []) as PortfolioProject[];
  const testimonials = (tdata ?? []) as Testimonial[];

  return (
    <>
      <PageHeader title="Work" description="The projects on your portfolio, in the order they appear." />
      <Section title={`Projects (${projects.length})`}>
        {projects.length === 0 ? (
          <EmptyState title="No projects yet" body="Add the three pieces you'd want a new client to see first. You can reorder them any time." />
        ) : (
          <ul className="divide-y divide-hairline">
            {projects.map((p, i) => (
              <li key={p.id} className="flex items-center gap-4 py-3">
                <div className="h-12 w-20 shrink-0 overflow-hidden rounded-[6px] bg-surface-strong">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {p.thumbnail_url && <img src={p.thumbnail_url} alt="" className="h-full w-full object-cover" />}
                </div>
                <div className="min-w-0 flex-1">
                  <Link href={`/dashboard/work/${p.id}`} className="font-medium hover:underline">
                    {p.title}
                  </Link>
                  <p className="truncate text-[13px] text-body">{[p.client_name, p.category, p.year].filter(Boolean).join(" · ")}</p>
                </div>
                {p.featured && <span className="badge">Featured</span>}
                {!p.published && <span className="badge">Hidden</span>}
                <div className="flex gap-1">
                  <form action={moveProject.bind(null, p.id, -1)}>
                    <button className="btn btn-secondary btn-sm" disabled={i === 0} aria-label="Move up">
                      ↑
                    </button>
                  </form>
                  <form action={moveProject.bind(null, p.id, 1)}>
                    <button className="btn btn-secondary btn-sm" disabled={i === projects.length - 1} aria-label="Move down">
                      ↓
                    </button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Section title="Add a project">
        <ActionForm action={createProject} resetOnSuccess>
          <ProjectFields />
          <div className="mt-5">
            <Submit>Add project</Submit>
          </div>
        </ActionForm>
      </Section>
      <Section title="What clients said" description="Real quotes only, with permission. Your template shows them in its own style.">
        {testimonials.length > 0 && (
          <ul className="mb-6 divide-y divide-hairline">
            {testimonials.map((t) => (
              <li key={t.id} className="flex items-start justify-between gap-4 py-3">
                <div>
                  <p className="text-[15px]">&ldquo;{t.quote}&rdquo;</p>
                  <p className="mt-1 text-[13px] text-body">
                    {t.author}
                    {t.role && `, ${t.role}`}
                  </p>
                </div>
                <div className="flex shrink-0 gap-1">
                  <form action={toggleTestimonial.bind(null, t.id, !t.published)}>
                    <button className="btn btn-secondary btn-sm">{t.published ? "Hide" : "Show"}</button>
                  </form>
                  <form action={deleteTestimonial.bind(null, t.id)}>
                    <button className="btn btn-danger btn-sm">Delete</button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
        <ActionForm action={addTestimonial} resetOnSuccess className="grid gap-4 md:grid-cols-2">
          <div className="md:col-span-2">
            <Field label="Quote" name="quote">
              <textarea id="quote" name="quote" rows={2} maxLength={600} required className="input" />
            </Field>
          </div>
          <Field label="Who said it" name="author">
            <input id="author" name="author" required className="input" />
          </Field>
          <Field label="Role or company" name="role">
            <input id="role" name="role" className="input" />
          </Field>
          <div>
            <Submit variant="secondary">Add quote</Submit>
          </div>
        </ActionForm>
      </Section>
    </>
  );
}
