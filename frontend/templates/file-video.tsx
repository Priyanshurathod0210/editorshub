"use client";

import { useEffect, useRef, type CSSProperties } from "react";

/**
 * A video file (an uploaded portfolio video, or a direct .mp4 link). The
 * editor's aspect choice sizes the frame on first paint; once the file's
 * metadata arrives its real shape wins, so a vertical upload saved as 16:9
 * is not shown as a sliver inside a huge black box. The real ratio is also
 * handed to the nearest [data-pp-shape] ancestor, letting a template lay a
 * portrait film out differently from a landscape one.
 */
export function FileVideo({ src, poster, title, className, style }: { src: string; poster?: string; title: string; className?: string; style: CSSProperties }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const apply = () => {
      if (!v.videoWidth || !v.videoHeight) return;
      const r = String(Math.round((v.videoWidth / v.videoHeight) * 10000) / 10000);
      v.style.setProperty("--pp-r", r);
      const host = v.closest<HTMLElement>("[data-pp-shape]");
      if (host) {
        host.style.setProperty("--pp-r", r);
        host.dataset.ppShape = v.videoWidth < v.videoHeight ? "tall" : "wide";
      }
    };
    if (v.readyState >= 1) apply();
    v.addEventListener("loadedmetadata", apply);
    return () => v.removeEventListener("loadedmetadata", apply);
  }, [src]);
  return <video ref={ref} src={src} poster={poster} title={title} controls playsInline preload="metadata" className={className} style={style} />;
}
