import { notFound } from "next/navigation";
import { requireEditor } from "@/server/auth";
import { ActionForm, Submit } from "@/components/action-form";
import { PageHeader, Section } from "@/components/ui";
import { Icon } from "@/components/icons/icon";
import type { MediaJob, PortfolioProject } from "@backend/db/types";
import { deleteProject, updateProject } from "../actions";
import { ProjectFields } from "../project-fields";
import "../../site/site.css";

export default async function EditProject({ params }: PageProps<"/dashboard/work/[id]">) {
  const { id } = await params;
  const { supabase } = await requireEditor();
  const { data } = await supabase.from("portfolio_projects").select("*").eq("id", id).maybeSingle<PortfolioProject>();
  if (!data) notFound();
  const { data: job } = await supabase.from("media_jobs").select("status,last_error").eq("project_id", id).maybeSingle<Pick<MediaJob, "status" | "last_error">>();
  const ratio = data.aspect.replace(":", " / ");
  return (
    <>
      <PageHeader
        title={data.title}
        description={[data.client_name, data.category, data.year].filter(Boolean).join(" · ") || undefined}
        back={{ href: "/dashboard/work", label: "Work" }}
        actions={
          <>
            {data.featured && <span className="badge badge-preview">Featured</span>}
            <span className={`badge ${data.published ? "badge-success" : ""} badge-dot`}>{data.published ? "Visible" : "Hidden"}</span>
          </>
        }
      />
      <div className="st-proj">
        <Section title="Details">
          <ActionForm action={updateProject.bind(null, id)}>
            <ProjectFields p={data} job={job} />
            <div className="mt-5">
              <Submit>Save</Submit>
            </div>
          </ActionForm>
        </Section>
        <aside className="card st-card-prev" aria-label="How it appears">
          <span className="st-thumb" style={{ ["--ar" as string]: ratio }}>
            {data.thumbnail_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={data.thumbnail_url} alt="" />
            ) : (
              <Icon name="work" size={22} />
            )}
          </span>
          <div className="st-card-prev-t">
            <p>{data.title}</p>
            <p>
              {data.aspect} · {data.role || "Role not set"}
            </p>
          </div>
        </aside>
      </div>
      <div className="dash-danger mt-6">
        <div>
          <p className="dash-danger-h">Delete this project</p>
          <p className="dash-danger-b">Removes it from your portfolio, along with any video you uploaded for it. Videos linked from YouTube or Vimeo stay there.</p>
        </div>
        <form action={deleteProject.bind(null, id)}>
          <button className="btn btn-danger">
            <Icon name="trash" size={15} /> Delete project
          </button>
        </form>
      </div>
    </>
  );
}
