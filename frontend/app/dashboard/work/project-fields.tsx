import { Field } from "@/components/ui";
import { FileUpload } from "@/components/file-upload";
import type { MediaJob, PortfolioProject } from "@backend/db/types";
import { LIMITS } from "@backend/portfolio/limits";
import { LimitedInput, LimitedText } from "@/components/limited-field";

/** Where an uploaded video stands, in the editor's words. */
function videoStatus(job: Pick<MediaJob, "status" | "last_error"> | null | undefined, hasVideo: boolean) {
  if (!job) return null;
  if (job.status === "pending" || job.status === "processing") {
    return { tone: "", text: `Preparing your uploaded video for the web. ${hasVideo ? "The current video keeps playing until it's ready." : "It appears on your site when it's ready."}` };
  }
  if (job.status === "failed") return { tone: "note-error", text: job.last_error || "We couldn't prepare this video. Try uploading it again." };
  return null;
}

export function ProjectFields({ p, job }: { p?: Partial<PortfolioProject>; job?: Pick<MediaJob, "status" | "last_error"> | null }) {
  const status = videoStatus(job, !!p?.video_url);
  return (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
      <Field label="Title" name="title">
        <LimitedInput name="title" defaultValue={p?.title} max={LIMITS.project.title} required />
      </Field>
      <Field label="Client" name="client_name">
        <LimitedInput name="client_name" defaultValue={p?.client_name} max={LIMITS.project.client_name} />
      </Field>
      <Field label="Category" name="category">
        <LimitedInput name="category" defaultValue={p?.category} max={LIMITS.project.category} placeholder="Documentary, Commercial, Music video…" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Year" name="year">
          <input id="year" name="year" type="number" defaultValue={p?.year ?? new Date().getFullYear()} className="input tabular" />
        </Field>
        <Field label="Aspect" name="aspect">
          <select id="aspect" name="aspect" defaultValue={p?.aspect ?? "16:9"} className="input">
            {["16:9", "9:16", "1:1", "4:5", "2.39:1"].map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Your role" name="role">
        <LimitedInput name="role" defaultValue={p?.role} max={LIMITS.project.role} placeholder="Editor, colourist" />
      </Field>
      <Field label="Video link" name="video_url" hint="YouTube, Vimeo, or a direct .mp4 link.">
        <input id="video_url" name="video_url" defaultValue={p?.video_url ?? ""} className="input" placeholder="https://" />
      </Field>
      <div className="md:col-span-2">
        <Field label="Or upload the video" hint="MP4 or MOV, up to 10 GB. We make a copy that plays smoothly on phones and replaces the link above. It counts toward your plan's storage.">
          <FileUpload
            purpose="work-video"
            name="video_upload"
            usePath
            accept="video/mp4,video/quicktime,video/webm,video/x-m4v,.mp4,.mov,.m4v,.webm"
            label="Upload video"
            emptyHint="Drop a video here, or choose one"
          />
        </Field>
        {status && (
          <p role="status" className={`note ${status.tone} mt-3`}>
            {status.text}
          </p>
        )}
      </div>
      <div className="md:col-span-2">
        <Field label="Description" name="description">
          <LimitedText name="description" rows={3} defaultValue={p?.description} max={LIMITS.project.description} />
        </Field>
      </div>
      <Field label="Still / thumbnail">
        <FileUpload purpose="thumbnail" name="thumbnail_url" defaultValue={p?.thumbnail_url} accept="image/*" />
      </Field>
      <div className="grid content-end gap-1">
        <label className="toggle">
          <input type="checkbox" name="featured" defaultChecked={p?.featured ?? false} className="switch" />
          <span>Featured in hero</span>
        </label>
        <label className="toggle">
          <input type="checkbox" name="published" defaultChecked={p?.published ?? true} className="switch" />
          <span>Visible on site</span>
        </label>
      </div>
    </div>
  );
}
