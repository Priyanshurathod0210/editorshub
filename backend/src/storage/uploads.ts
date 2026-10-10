import "server-only";
import {
  AbortMultipartUploadCommand,
  CompleteMultipartUploadCommand,
  CreateMultipartUploadCommand,
  ListMultipartUploadsCommand,
  ListPartsCommand,
  PutObjectCommand,
  UploadPartCommand,
  type Part,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { createAdminClient } from "../db/admin";
import { env } from "../config/env";
import { hmacSha256Hex, safeEqualHex } from "../security/crypto";
import type { UploadPlan } from "./driver";
import { objectKey, partLength, partSizeFor, type Bucket } from "./keys";
import { storage } from "./index";
import type { S3Driver } from "./s3";

/**
 * Browser-direct uploads. The server decides the bucket, path and exact size
 * (after its ownership, plan and quota checks) and hands the browser a
 * presigned target, so file bytes never pass through the web server.
 *
 * S3 stores get one of two shapes:
 *   - single:    one presigned PUT, signed for the exact Content-Length and
 *                Content-Type, for small files;
 *   - multipart: a signed "ticket" naming the upload. The browser asks for
 *                presigned part URLs a batch at a time, PUTs each part
 *                (each signed for its exact length), and finally asks the
 *                server to complete. The server lists the parts itself, so
 *                it never trusts the browser about what was uploaded, and a
 *                reload resumes by asking which parts already arrived.
 */

/** Files up to this size go up in one request; bigger ones in parts. */
export const SINGLE_PUT_MAX = 32 * 1024 * 1024;
/** Presigned upload links live this long; the browser asks again after. */
const PUT_TTL = 60 * 60;
/** A multipart ticket is good for this long (resume window). */
const TICKET_TTL = 7 * 24 * 60 * 60;

export type Ticket = {
  v: 1;
  /** logical bucket + path */
  b: Bucket;
  p: string;
  /** S3 upload id */
  u: string;
  /** total size, part size */
  s: number;
  ps: number;
  /** editor it was issued to */
  e: string;
  /** expiry, unix seconds */
  x: number;
};

function ticketSecret() {
  return hmacSha256Hex(env.encryptionKey(), "dailie:upload-ticket:v1");
}

export function signTicket(t: Ticket) {
  const body = Buffer.from(JSON.stringify(t)).toString("base64url");
  return `${body}.${hmacSha256Hex(ticketSecret(), body)}`;
}

/** Verifies a ticket's signature, expiry and owner. Throws a readable error. */
export function readTicket(raw: string, editorId: string, now = Date.now()): Ticket {
  const [body, mac, extra] = String(raw ?? "").split(".");
  if (!body || !mac || extra !== undefined || !safeEqualHex(mac, hmacSha256Hex(ticketSecret(), body))) throw new Error("This upload link isn't valid. Start the upload again.");
  let t: Ticket;
  try {
    t = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as Ticket;
  } catch {
    throw new Error("This upload link isn't valid. Start the upload again.");
  }
  if (t.v !== 1) throw new Error("This upload link isn't valid. Start the upload again.");
  if (t.e !== editorId) throw new Error("This upload belongs to a different account.");
  if (t.x * 1000 < now) throw new Error("This upload expired. Start it again.");
  return t;
}

function s3(): S3Driver {
  const s = storage();
  if (s.kind !== "s3") throw new Error("Uploads in parts need S3 storage.");
  return s as S3Driver;
}

/** Hands the browser a target for one upload. Call only after authorisation. */
export async function beginUpload(o: { bucket: Bucket; path: string; contentType: string; size: number; editorId: string }): Promise<UploadPlan> {
  const store = storage();
  if (store.kind === "supabase") {
    const { data, error } = await createAdminClient().storage.from(o.bucket).createSignedUploadUrl(o.path);
    if (error) throw new Error(error.message);
    return { driver: "supabase", bucket: o.bucket, path: o.path, token: data.token };
  }
  const d = store as S3Driver;
  const Key = objectKey(o.bucket, o.path);
  if (o.size <= SINGLE_PUT_MAX) {
    const url = await getSignedUrl(
      d.client,
      new PutObjectCommand({ Bucket: d.config.bucket, Key, ContentType: o.contentType, ContentLength: o.size }),
      { expiresIn: PUT_TTL, signableHeaders: new Set(["content-type", "content-length"]) },
    );
    return { driver: "s3", mode: "single", path: o.path, url, headers: { "Content-Type": o.contentType } };
  }
  const partSize = partSizeFor(o.size);
  const r = await d.client.send(new CreateMultipartUploadCommand({ Bucket: d.config.bucket, Key, ContentType: o.contentType }));
  if (!r.UploadId) throw new Error("Storage didn't start the upload. Try again.");
  const ticket = signTicket({ v: 1, b: o.bucket, p: o.path, u: r.UploadId, s: o.size, ps: partSize, e: o.editorId, x: Math.floor(Date.now() / 1000) + TICKET_TTL });
  return { driver: "s3", mode: "multipart", path: o.path, ticket, partSize, partCount: Math.ceil(o.size / partSize) };
}

/** Presigned PUT links for some parts, each signed for that part's exact length. */
export async function signParts(t: Ticket, partNumbers: number[]) {
  const d = s3();
  const unique = [...new Set(partNumbers)].slice(0, 100);
  return Promise.all(
    unique.map(async (n) => ({
      n,
      url: await getSignedUrl(
        d.client,
        new UploadPartCommand({ Bucket: d.config.bucket, Key: objectKey(t.b, t.p), UploadId: t.u, PartNumber: n, ContentLength: partLength(t.s, t.ps, n) }),
        { expiresIn: PUT_TTL, signableHeaders: new Set(["content-length"]) },
      ),
    })),
  );
}

async function listAllParts(t: Ticket) {
  const d = s3();
  const parts: Part[] = [];
  let marker: string | undefined;
  do {
    const r = await d.client.send(new ListPartsCommand({ Bucket: d.config.bucket, Key: objectKey(t.b, t.p), UploadId: t.u, PartNumberMarker: marker }));
    parts.push(...(r.Parts ?? []));
    marker = r.IsTruncated ? r.NextPartNumberMarker : undefined;
  } while (marker);
  return parts;
}

/** Parts that already arrived, so an interrupted upload skips them. */
export async function uploadedParts(t: Ticket) {
  const parts = await listAllParts(t);
  return parts
    .filter((p) => p.PartNumber && Number(p.Size) === partLength(t.s, t.ps, p.PartNumber))
    .map((p) => p.PartNumber!)
    .sort((a, b) => a - b);
}

/**
 * Finishes a multipart upload after checking, from the store's own listing,
 * that every part is there with exactly the expected size. A browser can't
 * finish an upload bigger than the size it was given (and charged quota for).
 */
export async function completeUpload(t: Ticket) {
  const d = s3();
  const count = Math.ceil(t.s / t.ps);
  const parts = await listAllParts(t);
  const byNumber = new Map(parts.map((p) => [p.PartNumber, p]));
  const missing: number[] = [];
  for (let n = 1; n <= count; n++) {
    const p = byNumber.get(n);
    if (!p || Number(p.Size) !== partLength(t.s, t.ps, n)) missing.push(n);
  }
  if (missing.length) throw new Error(`The upload isn't complete yet (${missing.length} of ${count} parts missing). Try again.`);
  if (parts.some((p) => (p.PartNumber ?? 0) > count)) throw new Error("The upload has unexpected parts. Start it again.");
  await d.client.send(
    new CompleteMultipartUploadCommand({
      Bucket: d.config.bucket,
      Key: objectKey(t.b, t.p),
      UploadId: t.u,
      MultipartUpload: { Parts: Array.from({ length: count }, (_, i) => ({ PartNumber: i + 1, ETag: byNumber.get(i + 1)!.ETag })) },
    }),
  );
  return { path: t.p, size: t.s };
}

export async function abortUpload(t: Ticket) {
  const d = s3();
  await d.client.send(new AbortMultipartUploadCommand({ Bucket: d.config.bucket, Key: objectKey(t.b, t.p), UploadId: t.u })).catch(() => undefined);
}

/**
 * Cancels multipart uploads nobody finished (closed tabs, failed uploads).
 * Their parts are stored and billed until aborted. Run by the worker daily.
 */
export async function abortStaleUploads(olderThanMs = 8 * 24 * 60 * 60 * 1000) {
  const s = storage();
  if (s.kind !== "s3") return 0;
  const d = s as S3Driver;
  const cutoff = Date.now() - olderThanMs;
  let aborted = 0;
  let keyMarker: string | undefined;
  let idMarker: string | undefined;
  do {
    const r = await d.client.send(new ListMultipartUploadsCommand({ Bucket: d.config.bucket, KeyMarker: keyMarker, UploadIdMarker: idMarker }));
    for (const u of r.Uploads ?? []) {
      if (!u.Key || !u.UploadId || !u.Initiated || u.Initiated.getTime() > cutoff) continue;
      await d.client.send(new AbortMultipartUploadCommand({ Bucket: d.config.bucket, Key: u.Key, UploadId: u.UploadId })).catch(() => undefined);
      aborted++;
    }
    keyMarker = r.IsTruncated ? r.NextKeyMarker : undefined;
    idMarker = r.IsTruncated ? r.NextUploadIdMarker : undefined;
  } while (keyMarker);
  return aborted;
}
