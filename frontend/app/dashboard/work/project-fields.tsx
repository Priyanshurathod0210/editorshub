import { Field } from "@/components/ui";
import { FileUpload } from "@/components/file-upload";
import type { PortfolioProject } from "@backend/db/types";

export function ProjectFields({ p }: { p?: Partial<PortfolioProject> }) {
  return (
    <div className="grid gap-5 md:grid-cols-2">
      <Field label="Title" name="title">
        <input id="title" name="title" defaultValue={p?.title ?? ""} required className="input" />
      </Field>
      <Field label="Client" name="client_name">
        <input id="client_name" name="client_name" defaultValue={p?.client_name ?? ""} className="input" />
      </Field>
      <Field label="Category" name="category">
        <input id="category" name="category" defaultValue={p?.category ?? ""} className="input" placeholder="Documentary, Commercial, Music video…" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Year" name="year">
          <input id="year" name="year" type="number" defaultValue={p?.year ?? new Date().getFullYear()} className="input" />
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
        <input id="role" name="role" defaultValue={p?.role ?? ""} className="input" placeholder="Editor, colourist" />
      </Field>
      <Field label="Video link" name="video_url" hint="YouTube, Vimeo, or a direct .mp4.">
        <input id="video_url" name="video_url" defaultValue={p?.video_url ?? ""} className="input" />
      </Field>
      <div className="md:col-span-2">
        <Field label="Description" name="description">
          <textarea id="description" name="description" rows={3} defaultValue={p?.description ?? ""} className="input" />
        </Field>
      </div>
      <Field label="Still / thumbnail">
        <FileUpload purpose="thumbnail" name="thumbnail_url" defaultValue={p?.thumbnail_url} accept="image/*" />
      </Field>
      <div className="flex flex-col justify-end gap-2 text-[14px]">
        <label className="flex items-center gap-2">
          <input type="checkbox" name="featured" defaultChecked={p?.featured ?? false} className="h-4 w-4 accent-black" /> Featured in hero
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" name="published" defaultChecked={p?.published ?? true} className="h-4 w-4 accent-black" /> Visible on site
        </label>
      </div>
    </div>
  );
}
