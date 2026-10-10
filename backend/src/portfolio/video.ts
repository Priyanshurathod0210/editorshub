import "server-only";
import { rpc } from "../db/admin";
import { portfolioSourcePrefix, portfolioVideoPrefix, storage } from "../storage";

/**
 * Uploaded portfolio videos. The editor uploads an original (private,
 * masters/<editor>/portfolio/…); the worker turns it into a web copy the
 * site plays (public-assets/<editor>/work-video/<project>/…). These helpers
 * run inside server actions, after the action has checked (through RLS)
 * that the editor owns the project.
 */

/** Paths inside this project's video folder that a stored URL points at. */
export function pathsReferenced(urls: (string | null | undefined)[], editorId: string, projectId: string) {
  const prefix = portfolioVideoPrefix(editorId, projectId);
  const out = new Set<string>();
  for (const u of urls) {
    if (!u) continue;
    const i = u.indexOf(prefix);
    if (i < 0) continue;
    try {
      out.add(decodeURIComponent(u.slice(i).split(/[?#]/)[0]));
    } catch {}
  }
  return out;
}

/** True when a URL is this project's own converted video. */
export function isOwnWebCopy(url: string | null | undefined, editorId: string, projectId: string) {
  return !!url && pathsReferenced([url], editorId, projectId).size > 0 && /\.mp4$/i.test(url.split(/[?#]/)[0]);
}

/**
 * Queues the conversion of a just-uploaded original. Refuses paths outside
 * the editor's portfolio folder and files that never arrived; the size is
 * what storage reports, never what the browser said.
 */
export async function queueProjectVideo(editorId: string, projectId: string, path: string) {
  if (!path.startsWith(portfolioSourcePrefix(editorId)) || path.includes("..")) throw new Error("Unexpected upload path.");
  const stored = await storage().head("masters", path);
  if (!stored) throw new Error("The video didn't finish uploading. Try uploading it again.");
  const replaced = await rpc<string | null>("queue_media_job", { p_project: projectId, p_path: path, p_bytes: stored.size, p_name: null });
  if (replaced) await storage().remove("masters", [replaced]).catch((e) => console.error("[portfolio.video] remove old original", e));
}

/**
 * The editor removed the uploaded video or switched to a link: stop any
 * conversion, delete the original and the web copies. Files still used
 * (a converted poster that became the thumbnail) are kept.
 */
export async function discardProjectVideo(editorId: string, projectId: string, keepUrls: (string | null | undefined)[]) {
  const source = await rpc<string | null>("cancel_media_job", { p_project: projectId });
  const store = storage();
  if (source) await store.remove("masters", [source]).catch((e) => console.error("[portfolio.video] remove original", e));
  const keep = pathsReferenced(keepUrls, editorId, projectId);
  const files = await store.list("public-assets", portfolioVideoPrefix(editorId, projectId));
  const stale = files.map((f) => f.path).filter((p) => !keep.has(p));
  if (stale.length) await store.remove("public-assets", stale);
}

/** Everything a deleted project leaves behind. */
export async function deleteProjectFiles(editorId: string, projectId: string, sourcePath: string | null) {
  const store = storage();
  await Promise.all([
    sourcePath && sourcePath.startsWith(portfolioSourcePrefix(editorId)) ? store.remove("masters", [sourcePath]) : null,
    store.removePrefix("public-assets", portfolioVideoPrefix(editorId, projectId)),
  ]).catch((e) => console.error("[portfolio.video] delete project files", e));
}
