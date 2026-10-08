import "server-only";
import { resolveTxt } from "node:dns/promises";
import { hmacSha256Hex } from "../security/crypto";
import { env } from "../config/env";

/**
 * Custom-domain ownership proof: before a domain is attached to a site, the
 * editor publishes a TXT record `_dailie.<domain>` = `dailie-verify=<token>`.
 * The token is derived from the editor id, so nothing new is stored.
 *
 * Before the platform was renamed Dailie (DECISIONS D-27) the record was
 * `_dailies.<domain>` = `dailies-verify=<token>`. That one still counts, so an
 * editor who added it before the rename isn't asked to do it again.
 */
export function domainToken(editorId: string) {
  return hmacSha256Hex(env.encryptionKey(), `custom-domain:${editorId}`).slice(0, 32);
}

export function verificationRecord(editorId: string, domain: string) {
  return { name: `_dailie.${domain}`, value: `dailie-verify=${domainToken(editorId)}` };
}

function legacyRecord(editorId: string, domain: string) {
  return { name: `_dailies.${domain}`, value: `dailies-verify=${domainToken(editorId)}` };
}

async function published({ name, value }: { name: string; value: string }) {
  try {
    const records = await resolveTxt(name);
    return records.some((chunks) => chunks.join("") === value);
  } catch {
    return false;
  }
}

export async function verifyDomainOwnership(editorId: string, domain: string): Promise<boolean> {
  return (await published(verificationRecord(editorId, domain))) || (await published(legacyRecord(editorId, domain)));
}
