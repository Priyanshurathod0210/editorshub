import { spawn, spawnSync } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import ffmpegStatic from "ffmpeg-static";

/**
 * Burned-in watermark render (server-side ffmpeg). The marks live in the
 * pixels of the preview file itself, so there is nothing to delete in the
 * browser. Three layers make cropping and blurring impractical:
 *   1. a large, faint "PREVIEW" across the centre,
 *   2. two lines naming the client and editor that drift across the frame
 *      at different speeds and heights,
 *   3. a running timecode burn in the corner (every frame is identifiable).
 * The preview is also capped at 720p and a modest bitrate.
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
  clientLabel: string;
  editorLabel: string;
  font?: string;
};

export function buildArgs(o: WatermarkOpts) {
  const font = esc(o.font ?? findFont());
  // Text goes through files so no user-supplied string is ever parsed as filter syntax.
  const t1 = join(o.workDir, "wm1.txt");
  const t2 = join(o.workDir, "wm2.txt");
  const t3 = join(o.workDir, "wm3.txt");
  writeFileSync(t1, "PREVIEW");
  writeFileSync(t2, `${o.clientLabel} · PREVIEW · NOT FOR DISTRIBUTION`.slice(0, 120));
  writeFileSync(t3, `${o.editorLabel} · WATERMARKED REVIEW COPY`.slice(0, 120));

  const vf = [
    "scale=-2:'min(720,ih)'",
    `drawtext=fontfile='${font}':textfile='${esc(t1)}':fontcolor=white@0.2:fontsize=h/4:x=(w-text_w)/2:y=(h-text_h)/2:borderw=2:bordercolor=black@0.10`,
    `drawtext=fontfile='${font}':textfile='${esc(t2)}':fontcolor=white@0.42:fontsize=h/22:x=w-mod(t*55+w*0.65\\,w+text_w):y=h*0.22+h*0.05*sin(t/3):shadowcolor=black@0.35:shadowx=1:shadowy=1`,
    `drawtext=fontfile='${font}':textfile='${esc(t3)}':fontcolor=white@0.42:fontsize=h/24:x=mod(t*38+w*0.55\\,w+text_w)-text_w:y=h*0.72+h*0.04*cos(t/4):shadowcolor=black@0.35:shadowx=1:shadowy=1`,
    `drawtext=fontfile='${font}':text='%{pts\\:hms}':fontcolor=white@0.7:fontsize=h/30:x=w-text_w-16:y=h-text_h-16:box=1:boxcolor=black@0.35:boxborderw=6`,
  ].join(",");

  return [
    "-hide_banner", "-y",
    "-i", o.input,
    "-vf", vf,
    "-c:v", "libx264", "-preset", "veryfast", "-crf", "28", "-maxrate", "2500k", "-bufsize", "5000k",
    "-pix_fmt", "yuv420p",
    "-c:a", "aac", "-b:a", "96k", "-ac", "2",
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
