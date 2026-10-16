import { spawn, spawnSync } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import ffmpegStatic from "ffmpeg-static";
export { watermarkLine } from "../domain/watermark-text";

/**
 * Burned-in watermark render (server-side ffmpeg). The marks live in the
 * pixels of the preview file itself, so there is nothing to delete in the
 * browser. Two marks, kept light so the cut still looks good:
 *   1. one line of text drifting across the lower part of the frame (the
 *      editor's own words, or "<STUDIO> · WATERMARKED REVIEW COPY"),
 *   2. a running timecode burn in the corner (every frame is identifiable).
 * The preview keeps enough quality to judge grade and sharpness: the short
 * side is capped at 1080 (a 4K landscape export becomes 1920x1080, a
 * vertical one 1080x1920), never upscaled.
 */

/**
 * Which ffmpeg to run. FFMPEG_PATH wins when set. Otherwise the bundled build,
 * unless it lacks the drawtext filter (the Linux ffmpeg-static build ships
 * without libfreetype), in which case a system ffmpeg that has it is used.
 */
function hasDrawtext(bin: string) {
  const r = spawnSync(bin, ["-hide_banner", "-filters"], { encoding: "utf8", windowsHide: true });
  return r.status === 0 && /\sdrawtext\s/.test(r.stdout);
}

function resolveFfmpeg() {
  if (process.env.FFMPEG_PATH) return process.env.FFMPEG_PATH;
  const candidates = [ffmpegStatic as unknown as string | null, "ffmpeg"].filter(Boolean) as string[];
  return candidates.find(hasDrawtext) ?? candidates[0];
}

export const FFMPEG = resolveFfmpeg();

const FONT_CANDIDATES = [
  process.env.WATERMARK_FONT,
  "C:/Windows/Fonts/arialbd.ttf",
  "C:/Windows/Fonts/segoeuib.ttf",
  "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
  "/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf",
  "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
  "/Library/Fonts/Arial Bold.ttf",
].filter(Boolean) as string[];

export function findFont() {
  const f = FONT_CANDIDATES.find((p) => existsSync(p));
  if (!f) throw new Error("No font found for the watermark. Set WATERMARK_FONT to a .ttf path.");
  return f;
}

/** ffmpeg filter-arg escaping for a path inside fontfile='…' / textfile='…'. */
function esc(p: string) {
  return p.replace(/\\/g, "/").replace(/:/g, "\\:").replace(/'/g, "\\'");
}

export type WatermarkOpts = {
  input: string;
  output: string;
  workDir: string;
  /** The moving line, exactly as it should read. See watermarkLine(). */
  text: string;
  font?: string;
};

export function buildArgs(o: WatermarkOpts) {
  const font = esc(o.font ?? findFont());
  // Text goes through a file so no user-supplied string is ever parsed as filter syntax.
  const line = join(o.workDir, "wm.txt");
  writeFileSync(line, o.text);

  // Sizes follow the short side so vertical and landscape cuts look alike.
  const vf = [
    "scale='if(gte(iw,ih),-2,min(1080,iw))':'if(gte(iw,ih),min(1080,ih),-2)':flags=lanczos",
    `drawtext=fontfile='${font}':textfile='${esc(line)}':fontcolor=white@0.42:fontsize=min(w\\,h)/24:x=mod(t*38+w*0.55\\,w+text_w)-text_w:y=h*0.72+h*0.04*cos(t/4):shadowcolor=black@0.35:shadowx=1:shadowy=1`,
    `drawtext=fontfile='${font}':text='%{pts\\:hms}':fontcolor=white@0.7:fontsize=min(w\\,h)/30:x=w-text_w-16:y=h-text_h-16:box=1:boxcolor=black@0.35:boxborderw=6`,
  ].join(",");

  return [
    "-hide_banner", "-y",
    "-i", o.input,
    "-vf", vf,
    "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-maxrate", "8000k", "-bufsize", "16000k",
    "-pix_fmt", "yuv420p",
    "-c:a", "aac", "-b:a", "160k", "-ac", "2",
    "-movflags", "+faststart",
    "-map_metadata", "-1",
    o.output,
  ];
}

/** FFMPEG_THREADS caps encoder threads (before the output path) on small hosts, where one thread per host core runs out of memory. */
function withThreadCap(args: string[]) {
  const n = Number(process.env.FFMPEG_THREADS);
  if (!Number.isInteger(n) || n < 1) return args;
  return [...args.slice(0, -1), "-threads", String(n), args[args.length - 1]];
}

export function run(args: string[], onStderr?: (s: string) => void): Promise<string> {
  return new Promise((resolve, reject) => {
    const p = spawn(FFMPEG, withThreadCap(args), { windowsHide: true });
    let err = "";
    p.stderr.on("data", (d) => {
      const s = d.toString();
      err += s;
      if (err.length > 200_000) err = err.slice(-100_000);
      onStderr?.(s);
    });
    p.on("error", reject);
    p.on("close", (code) => (code === 0 ? resolve(err) : reject(new Error(`ffmpeg exited ${code}: ${err.slice(-1500)}`))));
  });
}

export function parseDuration(stderr: string): number | null {
  const m = stderr.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
  if (!m) return null;
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
}

export async function renderPreview(o: WatermarkOpts) {
  const log = await run(buildArgs(o));
  return { duration: parseDuration(log) };
}

export async function renderPoster(input: string, output: string, atSeconds: number) {
  await run(["-hide_banner", "-y", "-ss", String(Math.max(0, atSeconds)), "-i", input, "-frames:v", "1", "-q:v", "4", output]);
}
