import "server-only";
import { resolveTxt } from "node:dns/promises";
import { hmacSha256Hex } from "../security/crypto";
import { env } from "../config/env";

/**
 * Custom-domain ownership proof: before a domain is attached to a site, the
 * editor publishes a TXT record `_dailies.<domain>` = `dailies-verify=<token>`.
 * The token is derived from the editor id, so nothing new is stored.
 */
export function domainToken(editorId: string) {
  return hmacSha256Hex(env.encryptionKey(), `custom-domain:${editorId}`).slice(0, 32);
}

export function verificationRecord(editorId: string, domain: string) {
  return { name: `_dailies.${domain}`, value: `dailies-verify=${domainToken(editorId)}` };
}

export async function verifyDomainOwnership(editorId: string, domain: string): Promise<boolean> {
  const { name, value } = verificationRecord(editorId, domain);
  try {
    const records = await resolveTxt(name);
    return records.some((chunks) => chunks.join("") === value);
  } catch {
    return false;
  }
}
