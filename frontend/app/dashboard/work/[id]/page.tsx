import { notFound } from "next/navigation";
import { requireEditor } from "@/server/auth";
import { ActionForm, Submit } from "@/components/action-form";
import { PageHeader, Section } from "@/components/ui";
import type { PortfolioProject } from "@backend/db/types";
import { deleteProject, updateProject } from "../actions";
import { ProjectFields } from "../project-fields";

export default async function EditProject({ params }: PageProps<"/dashboard/work/[id]">) {
  const { id } = await params;
  const { supabase } = await requireEditor();
  const { data } = await supabase.from("portfolio_projects").select("*").eq("id", id).maybeSingle<PortfolioProject>();
  if (!data) notFound();
  return (
    <>
      <PageHeader title={data.title} back={{ href: "/dashboard/work", label: "Work" }} />
      <Section title="Details">
        <ActionForm action={updateProject.bind(null, id)}>
          <ProjectFields p={data} />
          <div className="mt-5">
            <Submit>Save</Submit>
          </div>
        </ActionForm>
      </Section>
      <form action={deleteProject.bind(null, id)}>
        <button className="btn btn-danger">Delete project</button>
      </form>
    </>
  );
}
