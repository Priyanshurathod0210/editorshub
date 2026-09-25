import Link from "next/link";
import { requireEditor } from "@/lib/auth";
import { ActionForm, Submit } from "@/components/action-form";
import { EmptyState, PageHeader, Section } from "@/components/ui";
import type { PortfolioProject } from "@/lib/types";
import { createProject, moveProject } from "./actions";
import { ProjectFields } from "./project-fields";

export const metadata = { title: "Work" };

export default async function WorkPage() {
  const { supabase } = await requireEditor();
  const { data } = await supabase.from("portfolio_projects").select("*").order("sort_order").order("created_at");
  const projects = (data ?? []) as PortfolioProject[];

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
    </>
  );
}
