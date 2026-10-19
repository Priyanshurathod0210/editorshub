"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { clamp } from "../motion-utils";
import type { Embed } from "./data";

const fmt = (s: number) => {
  if (!Number.isFinite(s) || s < 0) s = 0;
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
};

/**
 * The project page's player. YouTube and Vimeo show their still until
 * they're played, then load with sound. An uploaded file gets a small control
 * bar set in the template's own type: play, time, a scrub line, sound and
 * full screen, with space or K, the arrow keys, M and F once it has focus.
 */
export function KfPlayer({ embed, poster, title, ratio }: { embed: Embed | null; poster: string | null; title: string; ratio: number }) {
  const style = { ["--r" as string]: ratio } as CSSProperties;
  if (embed?.kind === "video") return <FilePlayer src={embed.src} poster={poster} title={title} style={style} />;
  if (embed?.kind === "iframe") return <Facade src={embed.src} poster={poster} title={title} style={style} />;
  if (!poster) return null;
  return (
    <div className="kf-player" style={style}>
      <span className="kf-frame">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="kf-still" src={poster} alt={title} />
      </span>
    </div>
  );
}

function Facade({ src, poster, title, style }: { src: string; poster: string | null; title: string; style: CSSProperties }) {
  const [on, setOn] = useState(false);
  const [img, setImg] = useState(poster);
  return (
    <div className="kf-player" style={style}>
      <span className="kf-frame">
        {on ? (
          // The film takes the focus the Play button had, so its own keys work without another Tab.
          <iframe ref={(el) => el?.focus()} className="kf-embed" src={`${src}${src.includes("?") ? "&" : "?"}autoplay=1`} title={title} allow="autoplay; fullscreen; picture-in-picture" allowFullScreen />
        ) : (
          <button type="button" className="kf-facade" onClick={() => setOn(true)} aria-label={`Play ${title}`}>
            {img && (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="kf-still" src={img} alt="" onError={() => setImg((c) => (c?.includes("maxresdefault") ? c.replace("maxresdefault", "hqdefault") : null))} />
            )}
            <span className="kf-chip">Play</span>
          </button>
        )}
      </span>
    </div>
  );
}

function FilePlayer({ src, poster, title, style }: { src: string; poster: string | null; title: string; style: CSSProperties }) {
  const box = useRef<HTMLDivElement>(null);
  const ref = useRef<HTMLVideoElement>(null);
  const fill = useRef<HTMLSpanElement>(null);
  const playBtn = useRef<HTMLButtonElement>(null);
  const [paused, setPaused] = useState(true);
  const [begun, setBegun] = useState(false);
  const [muted, setMuted] = useState(false);
  const [t, setT] = useState(0);
  const [d, setD] = useState(0);
  const [full, setFull] = useState(false);

  // The scrub line follows every frame while playing, not timeupdate's four a second.
  useEffect(() => {
    if (paused) return;
    let raf = 0;
    const tick = () => {
      const v = ref.current;
      if (v && fill.current && v.duration) fill.current.style.transform = `scaleX(${(v.currentTime / v.duration).toFixed(4)})`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [paused]);

  useEffect(() => {
    const on = () => setFull(document.fullscreenElement === box.current);
    document.addEventListener("fullscreenchange", on);
    return () => document.removeEventListener("fullscreenchange", on);
  }, []);

  const v = () => ref.current!;
  const toggle = () => {
    const el = v();
    if (el.paused) el.play().catch(() => {});
    else el.pause();
  };
  const seek = (s: number) => {
    const el = v();
    if (!Number.isFinite(el.duration)) return;
    el.currentTime = clamp(s, 0, el.duration);
    setT(el.currentTime);
    if (fill.current) fill.current.style.transform = `scaleX(${(el.currentTime / el.duration).toFixed(4)})`;
  };
  // The chip goes once the film starts; focus moves to the bar's Pause so the keys keep working.
  const start = () => {
    toggle();
    playBtn.current?.focus({ preventScroll: true });
  };
  const mute = () => {
    v().muted = !v().muted;
    setMuted(v().muted);
  };
  const fullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else if (box.current?.requestFullscreen) box.current.requestFullscreen().catch(() => {});
    // iPhone Safari: only the video itself can go full screen.
    else (v() as HTMLVideoElement & { webkitEnterFullscreen?: () => void }).webkitEnterFullscreen?.();
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const k = e.key.toLowerCase();
    const step = e.shiftKey ? 1 / 24 : 5;
    if (k === " " || k === "k") {
      if ((e.target as HTMLElement).tagName === "BUTTON" && k === " ") return;
      if ((e.target as HTMLElement).classList.contains("kf-facade")) start();
      else toggle();
    } else if (k === "arrowleft") seek(v().currentTime - step);
    else if (k === "arrowright") seek(v().currentTime + step);
    else if (k === "home") seek(0);
    else if (k === "end") seek(v().duration);
    else if (k === "m") mute();
    else if (k === "f") fullscreen();
    else return;
    e.preventDefault();
  };

  // Dragging along the line scrubs.
  const drag = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    const at = (x: number) => {
      const b = el.getBoundingClientRect();
      seek(clamp((x - b.left) / b.width) * v().duration);
    };
    el.setPointerCapture(e.pointerId);
    at(e.clientX);
    const move = (m: PointerEvent) => at(m.clientX);
    const up = () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
  };

  return (
    // tabIndex -1: a click on the picture keeps focus in the player, so the keys work after it.
    <div ref={box} className={`kf-player kf-file${full ? " is-full" : ""}`} style={style} onKeyDown={onKey} tabIndex={-1}>
      <span className="kf-frame">
        <video
          ref={ref}
          className="kf-vid-main"
          src={src}
          poster={poster ?? undefined}
          title={title}
          playsInline
          preload="metadata"
          onClick={toggle}
          onPlay={() => {
            setPaused(false);
            setBegun(true);
          }}
          onPause={() => setPaused(true)}
          onTimeUpdate={(e) => setT(e.currentTarget.currentTime)}
          // The box keeps the saved aspect, so the page never moves; a file of another shape sits inside it uncropped.
          onLoadedMetadata={(e) => setD(e.currentTarget.duration)}
          onDurationChange={(e) => setD(e.currentTarget.duration)}
        />
        {!begun && (
          <button type="button" className="kf-facade" onClick={start} aria-label={`Play ${title}`}>
            <span className="kf-chip">Play</span>
          </button>
        )}
      </span>
      <div className="kf-bar">
        <button ref={playBtn} type="button" className="kf-link" onClick={toggle} aria-label={paused ? `Play ${title}` : `Pause ${title}`}>
          {paused ? "Play" : "Pause"}
        </button>
        <span className="kf-time">
          {fmt(t)} <span className="kf-mu">/ {fmt(d)}</span>
        </span>
        <div
          className="kf-scrub"
          role="slider"
          tabIndex={0}
          aria-label="Seek"
          aria-valuemin={0}
          aria-valuemax={Math.round(d) || 0}
          aria-valuenow={Math.round(t)}
          aria-valuetext={`${fmt(t)} of ${fmt(d)}`}
          onPointerDown={drag}
        >
          <span className="kf-scrub-line">
            <span ref={fill} />
          </span>
        </div>
        {/* A toggle keeps one name: "Sound", pressed while it's on. The on or off is for the eye. */}
        <button type="button" className="kf-link" onClick={mute} aria-pressed={!muted}>
          Sound <span aria-hidden="true">{muted ? "off" : "on"}</span>
        </button>
        <button type="button" className="kf-link" onClick={fullscreen}>
          {full ? "Exit full screen" : "Full screen"}
        </button>
      </div>
    </div>
  );
}
