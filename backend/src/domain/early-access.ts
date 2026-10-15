import { createHash, randomInt } from "node:crypto";

/**
 * Early access codes (migration 0009). A code is 10 characters from an
 * alphabet without look-alikes (no 0/O, 1/I/L), shown as XXXXX-XXXXX:
 * about 50 bits, behind per-IP and per-email rate limits. Only the SHA-256
 * of the canonical form is stored, so case, spaces and dashes typed by the
 * person don't matter.
 */
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const LENGTH = 10;

export function newEarlyAccessCode() {
  let s = "";
  for (let i = 0; i < LENGTH; i++) s += ALPHABET[randomInt(ALPHABET.length)];
  return `${s.slice(0, 5)}-${s.slice(5)}`;
}

/** Uppercase, letters and digits only. "" when it can't be a code at all. */
export function canonicalCode(input: string) {
  const s = input.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return s.length >= 6 && s.length <= 32 ? s : "";
}

export function hashEarlyAccessCode(input: string) {
  return createHash("sha256").update(canonicalCode(input)).digest("hex");
}

/** The last four characters, stored so an admin can tell codes apart. */
export function codeHint(code: string) {
  return canonicalCode(code).slice(-4);
}

/** EARLY_ACCESS: on unless set to "off" (or "false" / "0"). */
export function earlyAccessFlag(value: string | undefined) {
  return !["off", "false", "0"].includes((value ?? "").trim().toLowerCase());
}

/** Where a request came from, as stored in early_access_requests.source. */
export type EarlyAccessSource = "landing" | "sign-up attempt" | "sign-in attempt" | "code" | "open sign-up" | "admin";
export type EarlyAccessStatus = "account" | "approved" | "requested" | "declined" | "none";

/** True when this email may create an account (or already has one). */
export const mayEnter = (s: EarlyAccessStatus) => s === "account" || s === "approved";
