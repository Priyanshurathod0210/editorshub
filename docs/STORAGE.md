# File storage

Dailie keeps uploaded files on **Backblaze B2** through its S3-compatible API (decision D-29).
Supabase Storage still works as a fallback: the app uses it whenever the `S3_*` variables are
not set, so deploying this code changes nothing until B2 is configured.

## What lives where

One **private** bucket holds four top-level folders, one per kind of file. The path inside each
folder is the same one the database already stores, so nothing in the database changes when
files move between stores.

| Folder | What | Who can get it |
|---|---|---|
| `masters/<editor>/<deliverable>/…` | Full-quality client deliveries | The client, after unlock, through a 60-second link from `/c/<token>/download/<id>` |
| `masters/<editor>/portfolio/…` | Originals of uploaded portfolio videos, until the worker converts them (then deleted) | Nobody but the worker |
| `masters/<editor>/payout/…` | The editor's own UPI QR image (optional) | The editor, and clients on an open invoice, through 1-hour links minted after the portal token resolves |
| `previews/<editor>/<deliverable>/<version>/…` | Watermarked 1080p previews and posters | The client and the editor, through 2-hour links |
| `public-assets/<editor>/{avatar,thumbnail,cover}/…` | Images on editor sites and the shop | Anyone, through `/api/media/…` |
| `public-assets/<editor>/work-video/<project>/…` | Web copies of uploaded portfolio videos, with their posters | Anyone, through `/api/media/…` |
| `shop-files/<editor>/…` | Digital products | Buyers, through `/o/<token>` |

`/api/media/<path>` answers only for the public folders above. It redirects to a signed B2 link
that lasts 6 hours, and Vercel's CDN caches the redirect for 50 minutes, so most views never run
the function. Because the stored URL points at Dailie (`https://dailie.si/api/media/…`), the store
behind it can change later without touching the database.

## Uploads

The browser always uploads straight to B2. The server never sees the bytes.

1. `POST /api/uploads/sign` checks who is signed in, the plan, the file type and size, and the
   storage quota, then picks the path.
2. Files up to 32 MB go up in **one PUT** to a link signed for that exact size and type.
3. Bigger files go up **in parts** (16 MB or more each, three at a time). The browser asks
   `/api/uploads/multipart` for part links a batch at a time. Each link is signed for its part's
   exact size. Failed parts are retried with backoff. If the upload is interrupted (closed tab,
   lost connection), choosing the same file again resumes it: the server lists which parts
   already arrived and only the rest are sent. When all parts are in, the server checks every
   part against the size it approved and completes the upload.
4. The worker cancels multipart uploads nobody finished after 8 days, so their parts stop being
   billed.

## Portfolio videos

In **Work → a project**, an editor can upload an MP4 or MOV (up to 10 GB) instead of pasting a
YouTube or Vimeo link. The worker converts it into a web copy: H.264 MP4, at most 1920 pixels on
the long side (1080p landscape, 1080×1920 vertical, never upscaled), with the index at the front
so playback starts at once. It also makes a poster, which becomes the project's thumbnail if the
editor hasn't chosen one. The original is deleted once the copy is ready. Until then, the project
keeps playing whatever it played before. Uploads count toward the plan's storage, and this
feature needs B2: on Supabase Storage the upload button explains that it isn't on yet.

## Setting up Backblaze B2 (Priyanshu)

You need about 10 minutes. Everything happens in the Backblaze dashboard, `.env.local` on your
laptop, and Vercel.

**1. Create an application key.** Backblaze → **Application Keys** → **Add a New Application
Key**:

- Name: `dailie-app`
- Allow access to bucket(s): **All**. The setup script needs this to create the bucket and set
  its upload rule. A key limited to one bucket can't change bucket settings.
- Type of access: **Read and Write**
- Leave the other fields empty.

Backblaze shows a `keyID` (25 characters, starting with `00`) and an `applicationKey`, and shows
the second one **only once**. Don't use the Master Application Key at the top of that page: its
ID is your 12-character account ID, and B2's S3 API refuses it.
Copy both somewhere safe. Never paste them into chat.

**2. Create the bucket.** Backblaze → **Buckets** → **Create a Bucket**: a name that's unique
across Backblaze (for example `dailie-files`), Files in Bucket: **Private**, default encryption
and Object Lock left off. The new bucket's card shows its **Endpoint**, like
`s3.us-east-005.backblazeb2.com`. Copy it. `S3_BUCKET` is the bucket's **name**, not its Bucket ID.

**3. Add four lines to `.env.local`** on your laptop (in `C:\hub`):

```
S3_ENDPOINT=https://s3.<your-region>.backblazeb2.com
S3_BUCKET=dailie-files
S3_ACCESS_KEY_ID=<keyID>
S3_SECRET_ACCESS_KEY=<applicationKey>
```

**4. Run the setup check** on your laptop:

```
npm run storage:setup
```

It allows uploads from `https://dailie.si`, `http://localhost:3000` and your
`NEXT_PUBLIC_APP_URL`, sets the bucket to keep only the latest version of each file, and then
tests an upload, a signed download, a browser-style upload (and that one with the wrong size is
refused), and a delete. Every line should say `ok`. If the endpoint is wrong, it prints the
right one.

**5. Copy the existing files across:**

```
npm run storage:migrate
```

It copies everything from Supabase Storage to B2 with the same paths and skips files already
copied, so it's safe to run more than once.

**6. Switch production.** Vercel → editorshub → **Settings → Environment Variables**: add the
same four `S3_*` variables (Production and Preview). Mark the secret key **Sensitive**. Then
**Deployments → ⋯ → Redeploy**.

**7. Restart the worker** on your laptop (`npm run worker`), so it reads the new `.env.local`.

**8. Finish the move.** Run the copy once more to catch anything uploaded during the switch, and
point stored image URLs at the new store:

```
npm run storage:migrate -- --rewrite-urls
```

Add `--dry-run` first if you want to see what it would change. Nothing is deleted from Supabase.
Once the site has run on B2 for a week or two, you can empty the Supabase buckets by hand.

### The free tier

Backblaze's free tier covers the first 10 GB stored. Without a card on the account, Backblaze
also applies daily caps (storage, downloads and API calls); when one is hit, uploads or playback
fail until the next day. That's fine for testing. Before real editors upload work, add a payment
method in Backblaze (you still pay only for what's used: $6.95 per TB per month, downloads free
up to 3 times what's stored) and set caps and alerts under **Caps & Alerts** to the spend you're
comfortable with.

## Variables

| Var | What |
|---|---|
| `S3_ENDPOINT` | `https://s3.<region>.backblazeb2.com`. Any S3-compatible endpoint works (e.g. Cloudflare R2). |
| `S3_BUCKET` | The one private bucket. |
| `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | The B2 application key's `keyID` and `applicationKey`. Server only. |
| `S3_REGION` | Optional. Read from a B2 endpoint automatically. |
| `STORAGE_DRIVER` | Optional. `s3` or `supabase`. Unset: `s3` when `S3_BUCKET` is set. |
| `STORAGE_CORS_ORIGINS` | Optional, comma list. Extra origins `storage:setup` allows to upload. |

## Code

- `backend/src/storage/`: `keys.ts` (layout, pure), `config.ts`, `s3.ts` and `supabase.ts`
  (drivers), `uploads.ts` (presigned uploads, tickets, completion, cleanup).
- `frontend/app/api/uploads/{sign,multipart}`, `frontend/app/api/media/[...path]`.
- `frontend/lib/multipart-upload.ts` (browser side), `frontend/components/file-upload.tsx`.
- `backend/src/portfolio/video.ts`, `backend/src/delivery/web-video.ts`, migration `0006`,
  `backend/worker/worker.ts` (portfolio video jobs, daily cleanup).
- Tests: `tests/unit/storage-keys.test.ts`, `tests/db/media-jobs.test.ts`, the web copy cases in
  `tests/unit/watermark.test.ts`, and `tests/unit/storage-s3.test.ts`, which runs the whole S3 flow
  against a local S3 server when `S3_TEST_ENDPOINT` is set (see the file).
