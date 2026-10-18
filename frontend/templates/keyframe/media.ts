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
