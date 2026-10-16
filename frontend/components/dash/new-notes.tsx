"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/icons/icon";

/**
 * Watches a video for new client notes or a new decision while its review page
 * is open. It never refreshes on its own (that would reload the player mid-
 * playback); it offers a one-click "Show" instead. Polls only while the tab
 * is visible.
 */
export function NewNotesWatcher({ stamp, check, seconds = 20 }: { stamp: string; check: () => Promise<string>; seconds?: number }) {
  const router = useRouter();
  const [fresh, setFresh] = useState(false);
  const [pending, start] = useTransition();

  useEffect(() => {
    setFresh(false);
    let stop = false;
    const tick = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const now = await check();
        if (!stop && now !== stamp) setFresh(true);
      } catch {
        // Offline or signed out: the next tick tries again; the page itself re-checks auth.
      }
    };
    const t = setInterval(tick, seconds * 1000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      stop = true;
      clearInterval(t);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [stamp, check, seconds]);

  if (!fresh) return null;
  return (
    <p role="status" className="note note-info cl-fresh">
      <span>Your client has new feedback on this video.</span>
      <button type="button" className="qbtn" disabled={pending} onClick={() => start(() => router.refresh())}>
        <Icon name="retainer" size={13} /> {pending ? "Loading…" : "Show"}
      </button>
    </p>
  );
}
