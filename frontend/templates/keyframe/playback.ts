/**
 * One video at a time: whichever piece last started playing holds the claim
 * and the others stop. Tiles, the next-piece link and, on phones, the reel's
 * cut all take part, so a phone only ever plays one piece.
 */
let holder: string | null = null;
const listeners = new Set<() => void>();

export const playing = () => holder;

export const claim = (id: string | null) => {
  if (holder === id) return;
  holder = id;
  listeners.forEach((l) => l());
};

/** Give the claim back if this piece still holds it, so the reel a tile paused can play again. */
export const release = (id: string) => holder === id && claim(null);

/** Called whenever the claim changes hands; returns the unsubscribe. */
export const onClaim = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
