/**
 * One-time setup and health check for S3 storage (Backblaze B2).
 *
 *   npm run storage:setup
 *
 * Reads the S3_* variables from .env.local, then on Backblaze B2:
 *   1. creates the bucket if it doesn't exist yet (private),
 *   2. sets its CORS rule so the dashboard can upload straight from the
 *      browser (dailie.si and localhost:3000),
 *   3. sets its lifecycle to keep only the latest version of each file, so
 *      deleted and replaced files stop counting as stored data,
 * and on any S3 store, checks that uploads, signed links and deletes work.
 * Safe to run again at any time; it changes nothing that's already right.
 */
import { randomBytes } from "node:crypto";
import { readStorageConfig, type S3Config } from "../backend/src/storage/config";

const config: S3Config = (() => {
  const c = readStorageConfig();
  if (c.driver === "s3") return c;
  console.error("Storage isn't set to S3. Add S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY to .env.local (see docs/STORAGE.md).");
  process.exit(1);
})();
const appUrl = (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/+$/, "");
// The live site is always allowed, so running this with a localhost .env.local still sets up production.
const origins = [...new Set([appUrl, "https://dailie.si", "http://localhost:3000", ...(process.env.STORAGE_CORS_ORIGINS ?? "").split(",").map((s) => s.trim()).filter(Boolean)])];

const ok = (s: string) => console.log(`  ok    ${s}`);
const fail = (s: string) => console.log(`  FAIL  ${s}`);

type B2Auth = { apiUrl: string; token: string; accountId: string; capabilities: string[]; s3ApiUrl?: string; restrictedTo?: string | null };

async function b2Authorize(): Promise<B2Auth> {
  const res = await fetch("https://api.backblazeb2.com/b2api/v3/b2_authorize_account", {
    headers: { Authorization: `Basic ${Buffer.from(`${config.accessKeyId}:${config.secretAccessKey}`).toString("base64")}` },
  });
  const j = await res.json();
  if (!res.ok) throw new Error(`Backblaze didn't accept the key (${j.code ?? res.status}: ${j.message ?? ""}). Check S3_ACCESS_KEY_ID (the keyID) and S3_SECRET_ACCESS_KEY (the applicationKey).`);
  const s = j.apiInfo?.storageApi ?? {};
  const allowed = s.allowed ?? s;
  const buckets: { name?: string }[] = allowed.buckets ?? (allowed.bucketName ? [{ name: allowed.bucketName }] : []);
  return {
    apiUrl: s.apiUrl,
    token: j.authorizationToken,
    accountId: j.accountId,
    capabilities: allowed.capabilities ?? [],
    s3ApiUrl: s.s3ApiUrl,
    restrictedTo: buckets.length ? buckets.map((b) => b.name).join(", ") : null,
  };
}

async function b2(auth: B2Auth, op: string, body: Record<string, unknown>) {
  const res = await fetch(`${auth.apiUrl}/b2api/v3/${op}`, { method: "POST", headers: { Authorization: auth.token, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await res.json();
  if (!res.ok) throw new Error(`${op}: ${j.code ?? res.status} ${j.message ?? ""}`);
  return j;
}

const corsRules = [
  {
    corsRuleName: "dailie-browser-uploads",
    allowedOrigins: origins,
    allowedOperations: ["s3_put", "s3_get", "s3_head"],
    allowedHeaders: ["content-type"],
    exposeHeaders: ["ETag"],
    maxAgeSeconds: 86400,
  },
];
const lifecycleRules = [{ fileNamePrefix: "", daysFromHidingToDeleting: 1, daysFromUploadingToHiding: null }];

async function setupB2() {
  console.log("\nBackblaze B2");
  const auth = await b2Authorize();
  // The master key's ID is the account ID. B2's S3 API refuses it ("Malformed Access Key Id").
  if (config.accessKeyId === auth.accountId) {
    throw new Error("S3_ACCESS_KEY_ID is the Master Application Key, which Backblaze's S3 API refuses. Create an application key (Application Keys, Add a New Application Key, All buckets, Read and Write) and use its keyID and applicationKey.");
  }
  ok(`key accepted (account ${auth.accountId})`);
  if (auth.s3ApiUrl && auth.s3ApiUrl.replace(/\/+$/, "") !== config.endpoint) {
    fail(`S3_ENDPOINT is ${config.endpoint} but this account's endpoint is ${auth.s3ApiUrl}. Set S3_ENDPOINT=${auth.s3ApiUrl}`);
    process.exitCode = 1;
  }
  if (auth.restrictedTo && !auth.restrictedTo.split(", ").includes(config.bucket)) {
    throw new Error(`This key only works for bucket "${auth.restrictedTo}", not "${config.bucket}". Fix S3_BUCKET or the key.`);
  }
  const canWriteBuckets = auth.capabilities.includes("writeBuckets");

  const { buckets } = await b2(auth, "b2_list_buckets", { accountId: auth.accountId, bucketName: config.bucket });
  let bucket = buckets?.[0];
  if (!bucket) {
    if (!canWriteBuckets) throw new Error(`Bucket "${config.bucket}" doesn't exist and this key can't create it. Create a key with access to All buckets (Read and Write), or create the bucket in the Backblaze dashboard.`);
    bucket = await b2(auth, "b2_create_bucket", { accountId: auth.accountId, bucketName: config.bucket, bucketType: "allPrivate", corsRules, lifecycleRules });
    ok(`created private bucket "${config.bucket}" with upload CORS and keep-latest-version lifecycle`);
    return;
  }
  ok(`bucket "${config.bucket}" exists (${bucket.bucketType})`);
  if (bucket.bucketType !== "allPrivate") {
    fail(`the bucket is ${bucket.bucketType}. Dailie expects it private (files go out through signed links). Change it to Private in the Backblaze dashboard.`);
    process.exitCode = 1;
  }

  const wantCors = JSON.stringify(corsRules);
  const haveCors = JSON.stringify((bucket.corsRules ?? []).map((r: Record<string, unknown>) => ({
    corsRuleName: r.corsRuleName, allowedOrigins: r.allowedOrigins, allowedOperations: r.allowedOperations,
    allowedHeaders: r.allowedHeaders, exposeHeaders: r.exposeHeaders, maxAgeSeconds: r.maxAgeSeconds,
  })));
  const lifecycleOk = (bucket.lifecycleRules ?? []).some((r: { fileNamePrefix: string; daysFromHidingToDeleting: number | null }) => r.fileNamePrefix === "" && r.daysFromHidingToDeleting === 1);
  if (wantCors === haveCors && lifecycleOk) {
    ok(`CORS allows uploads from ${origins.join(", ")}`);
    ok("lifecycle keeps only the latest version of each file");
    return;
  }
  if (!canWriteBuckets) {
    fail("this key can't change bucket settings (it has no writeBuckets capability).");
    console.log("        Create an Application Key with access to All buckets, type Read and Write, use it");
    console.log("        for S3_ACCESS_KEY_ID / S3_SECRET_ACCESS_KEY, and run this again.");
    process.exitCode = 1;
    return;
  }
  const rules = lifecycleOk ? bucket.lifecycleRules : [...(bucket.lifecycleRules ?? []).filter((r: { fileNamePrefix: string }) => r.fileNamePrefix !== ""), ...lifecycleRules];
  await b2(auth, "b2_update_bucket", { accountId: auth.accountId, bucketId: bucket.bucketId, corsRules, lifecycleRules: rules });
  ok(`CORS set: uploads allowed from ${origins.join(", ")}`);
  ok("lifecycle set: keep only the latest version of each file");
}

async function smokeTest() {
  console.log("\nStorage check");
  // Imported here so a bad config above fails with the clearer message.
  const { S3Driver } = await import("../backend/src/storage/s3");
  const { beginUpload } = await import("../backend/src/storage/uploads");
  const store = new S3Driver(config, appUrl);
  const path = `_setup-check/${Date.now()}.txt`;
  const body = randomBytes(1024);

  await store.put("previews", path, body, "text/plain");
  ok("upload from the server");
  const head = await store.head("previews", path);
  if (head?.size !== body.length) throw new Error(`size check failed (${head?.size})`);
  ok("read the file's size");
  const link = await store.signedGetUrl("previews", path, 60);
  const got = await fetch(link!);
  if (!got.ok || Buffer.compare(Buffer.from(await got.arrayBuffer()), body) !== 0) throw new Error(`signed download failed (${got.status})`);
  ok("signed download link");

  process.env.APP_ENCRYPTION_KEY ||= randomBytes(32).toString("base64");
  const plan = await beginUpload({ bucket: "previews", path: `${path}.put`, contentType: "text/plain", size: body.length, editorId: "setup" });
  if (plan.driver !== "s3" || plan.mode !== "single") throw new Error("unexpected upload plan");
  const pre = await fetch(plan.url, { method: "OPTIONS", headers: { Origin: appUrl, "Access-Control-Request-Method": "PUT", "Access-Control-Request-Headers": "content-type" } });
  const allowOrigin = pre.headers.get("access-control-allow-origin");
  if (pre.ok && (allowOrigin === appUrl || allowOrigin === "*")) ok(`browser uploads allowed from ${appUrl}`);
  else {
    fail(`the bucket doesn't allow browser uploads from ${appUrl} yet (CORS preflight ${pre.status}). Changes can take a minute; run this again.`);
    process.exitCode = 1;
  }
  const put = await fetch(plan.url, { method: "PUT", headers: plan.headers, body });
  if (!put.ok) throw new Error(`presigned upload failed (${put.status}): ${(await put.text()).slice(0, 300)}`);
  ok("presigned upload (what the browser does)");
  const wrong = await fetch(plan.url, { method: "PUT", headers: plan.headers, body: Buffer.concat([body, body]) });
  if (wrong.ok) {
    fail("a presigned upload accepted a different size than it was signed for");
    process.exitCode = 1;
  } else ok("presigned upload refuses a different size");

  await store.removePrefix("previews", "_setup-check");
  if (await store.head("previews", path)) throw new Error("delete didn't remove the file");
  ok("delete (every version)");
}

async function main() {
  console.log(`Storage: ${config.endpoint}, bucket "${config.bucket}"`);
  if (/backblazeb2\.com$/.test(new URL(config.endpoint).hostname)) await setupB2();
  else console.log("\nNot Backblaze B2: set the bucket private, allow PUT/GET/HEAD from your app's origin in its CORS settings, then rely on the check below.");
  await smokeTest();
  console.log(process.exitCode ? "\nSome checks failed; see above." : "\nAll good. Storage is ready.");
}

main().catch((e) => {
  console.error(`\n  FAIL  ${e instanceof Error ? e.message : e}`);
  process.exit(1);
});
