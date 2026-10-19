import { useCallback, useSyncExternalStore } from "react";

/**
 * A media query as React state. It reads false on the server and while
 * hydrating, so the markup always matches, then the real answer; it updates
 * if the setting changes while the page is open.
 */
export function useMedia(query: string) {
  const subscribe = useCallback(
    (cb: () => void) => {
      const m = matchMedia(query);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => matchMedia(query).matches,
    () => false,
  );
}

/** The visitor asked their browser to save data: nothing plays or preloads by itself. */
export const saveData = () => typeof navigator !== "undefined" && !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;

/** A real mouse or trackpad: hover features switch on only for these, so tablets get the touch behaviour. */
export const FINE = "(hover: hover) and (pointer: fine)";
