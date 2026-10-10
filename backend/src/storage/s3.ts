import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectVersionsCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
  S3ServiceException,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { S3Config } from "./config";
import type { StorageDriver } from "./driver";
import { attachmentDisposition, objectKey, type Bucket } from "./keys";

/** Longest a presigned link may live (SigV4 limit). */
const MAX_TTL = 7 * 24 * 60 * 60;

export function s3Client(c: S3Config) {
  return new S3Client({
    endpoint: c.endpoint,
    region: c.region,
    credentials: { accessKeyId: c.accessKeyId, secretAccessKey: c.secretAccessKey },
    // Path-style keeps every request on the one endpoint host, which is what
    // the CSP and the bucket's CORS rule allow.
    forcePathStyle: true,
    // The SDK otherwise adds CRC32 checksums to every upload, including
    // presigned browser uploads, which B2 and R2 don't all accept.
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
}

export function isNotFound(e: unknown) {
  if (e instanceof S3ServiceException) return e.$metadata?.httpStatusCode === 404 || e.name === "NotFound" || e.name === "NoSuchKey";
  return false;
}

/** Runs fn over items, a few at a time. */
async function eachLimit<T>(items: T[], limit: number, fn: (t: T) => Promise<unknown>) {
  let i = 0;
  const lanes = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) await fn(items[i++]);
  });
  await Promise.all(lanes);
}

export class S3Driver implements StorageDriver {
  readonly kind = "s3" as const;
  readonly client: S3Client;

  constructor(
    readonly config: S3Config,
    private readonly appUrl: string,
  ) {
    this.client = s3Client(config);
  }

  async signedGetUrl(bucket: Bucket, path: string | null, ttlSeconds: number, downloadName?: string) {
    if (!path) return null;
    try {
      return await getSignedUrl(
        this.client,
        new GetObjectCommand({
          Bucket: this.config.bucket,
          Key: objectKey(bucket, path),
          ResponseContentDisposition: downloadName ? attachmentDisposition(downloadName) : undefined,
        }),
        { expiresIn: Math.max(1, Math.min(MAX_TTL, Math.floor(ttlSeconds))) },
      );
    } catch (e) {
      console.error("[storage.sign]", bucket, (e as Error).message);
      return null;
    }
  }

  async put(bucket: Bucket, path: string, body: Uint8Array, contentType: string, cacheControl?: string) {
    await this.client.send(
      new PutObjectCommand({ Bucket: this.config.bucket, Key: objectKey(bucket, path), Body: body, ContentType: contentType, CacheControl: cacheControl }),
    );
  }

  async head(bucket: Bucket, path: string) {
    try {
      const r = await this.client.send(new HeadObjectCommand({ Bucket: this.config.bucket, Key: objectKey(bucket, path) }));
      return { size: Number(r.ContentLength ?? 0) };
    } catch (e) {
      if (isNotFound(e)) return null;
      throw e;
    }
  }

  async list(bucket: Bucket, prefix: string) {
    const out: { path: string; size: number }[] = [];
    const strip = bucket.length + 1;
    let token: string | undefined;
    do {
      const r = await this.client.send(
        new ListObjectsV2Command({ Bucket: this.config.bucket, Prefix: objectKey(bucket, folder(prefix)), ContinuationToken: token }),
      );
      for (const o of r.Contents ?? []) if (o.Key) out.push({ path: o.Key.slice(strip), size: Number(o.Size ?? 0) });
      token = r.IsTruncated ? r.NextContinuationToken : undefined;
    } while (token);
    return out;
  }

  async prefixBytes(bucket: Bucket, prefix: string) {
    return (await this.list(bucket, prefix)).reduce((a, o) => a + o.size, 0);
  }

  async remove(bucket: Bucket, paths: string[]) {
    const keys = new Set(paths.filter(Boolean).map((p) => objectKey(bucket, p)));
    if (!keys.size) return;
    const versions: Version[] = [];
    for (const key of keys) versions.push(...(await this.versionsUnder(key)).filter((v) => v.Key === key));
    await this.deleteVersions(versions);
  }

  async removePrefix(bucket: Bucket, prefix: string) {
    const versions = await this.versionsUnder(objectKey(bucket, folder(prefix)));
    await this.deleteVersions(versions);
    return new Set(versions.map((v) => v.Key)).size;
  }

  publicUrl(path: string) {
    return `${this.appUrl.replace(/\/+$/, "")}/api/media/${path.split("/").map(encodeURIComponent).join("/")}`;
  }

  /**
   * Every stored version under a key prefix. B2 keeps old versions of a file
   * when it's overwritten or deleted (unless the bucket's lifecycle says
   * otherwise), and they still count as stored data, so deleting means
   * deleting each version. Stores without versioning (R2) fall back to a
   * plain listing.
   */
  private async versionsUnder(prefix: string): Promise<Version[]> {
    const out: Version[] = [];
    try {
      let keyMarker: string | undefined;
      let versionMarker: string | undefined;
      do {
        const r = await this.client.send(
          new ListObjectVersionsCommand({ Bucket: this.config.bucket, Prefix: prefix, KeyMarker: keyMarker, VersionIdMarker: versionMarker }),
        );
        for (const v of [...(r.Versions ?? []), ...(r.DeleteMarkers ?? [])]) if (v.Key) out.push({ Key: v.Key, VersionId: v.VersionId });
        keyMarker = r.IsTruncated ? r.NextKeyMarker : undefined;
        versionMarker = r.IsTruncated ? r.NextVersionIdMarker : undefined;
      } while (keyMarker);
      return out;
    } catch (e) {
      const status = e instanceof S3ServiceException ? e.$metadata?.httpStatusCode : 0;
      if (status !== 501 && !(e instanceof S3ServiceException && e.name === "NotImplemented")) throw e;
    }
    let token: string | undefined;
    do {
      const r = await this.client.send(new ListObjectsV2Command({ Bucket: this.config.bucket, Prefix: prefix, ContinuationToken: token }));
      for (const o of r.Contents ?? []) if (o.Key) out.push({ Key: o.Key });
      token = r.IsTruncated ? r.NextContinuationToken : undefined;
    } while (token);
    return out;
  }

  /** One DeleteObject per version: no batch checksum headers for stores to disagree on. */
  private async deleteVersions(versions: Version[]) {
    await eachLimit(versions, 8, (v) =>
      this.client.send(new DeleteObjectCommand({ Bucket: this.config.bucket, Key: v.Key, VersionId: v.VersionId })).catch((e) => {
        if (!isNotFound(e)) throw e;
      }),
    );
  }
}

type Version = { Key: string; VersionId?: string };

/** "a/b" and "a/b/" both mean the folder a/b/, never a sibling like a/bc. */
function folder(prefix: string) {
  return prefix.endsWith("/") ? prefix : `${prefix}/`;
}
