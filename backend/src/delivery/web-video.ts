import { parseDuration, run } from "./watermark";

/**
 * Web copy of a portfolio video: what an editor's site actually plays.
 * An editor's export can be a 4K ProRes file of several GB, which phones
 * can't stream. The copy is H.264 in MP4, at most 1920 pixels on its long
 * side (so 1080p landscape, 1080x1920 vertical, never upscaled), with the
 * index at the front (+faststart) so playback starts before it's all
 * downloaded. No watermark: this is the editor's own public showcase.
 */
export function webCopyArgs(input: string, output: string) {
  return [
    "-hide_banner", "-y",
    "-i", input,
    "-map", "0:v:0", "-map", "0:a:0?",
    "-vf", "scale=w='min(1920,iw)':h='min(1920,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2,format=yuv420p",
    "-fpsmax", "60",
    "-c:v", "libx264", "-preset", "faster", "-crf", "21", "-maxrate", "8M", "-bufsize", "16M", "-profile:v", "high",
    "-c:a", "aac", "-b:a", "160k", "-ac", "2",
    "-movflags", "+faststart",
    "-map_metadata", "-1",
    output,
  ];
}

export async function renderWebCopy(input: string, output: string) {
  const log = await run(webCopyArgs(input, output));
  return { duration: parseDuration(log) };
}

/** A still from the copy, a little way in (the first frame is often black). */
export async function renderWebPoster(video: string, output: string, duration: number | null) {
  const at = Math.min(1.5, Math.max(0, (duration ?? 0) / 3));
  await run(["-hide_banner", "-y", "-ss", String(at), "-i", video, "-frames:v", "1", "-q:v", "3", output]);
}
