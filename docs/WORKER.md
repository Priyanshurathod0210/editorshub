# Running the worker

The worker (`npm run worker`, `backend/worker/worker.ts`) is one process that does all the
background work: watermarked previews, portfolio video web copies, the retainer queue and the
daily upload cleanup. Dailie needs **one** of it running. Several can run at once (jobs are
claimed with `FOR UPDATE SKIP LOCKED`), which only makes renders finish sooner.

It can't run on Vercel. It runs anywhere from `worker.Dockerfile`.

## On Render's free tier

Render's free instances are for web services only, and a free web service sleeps after 15 minutes
without an incoming request. The worker works around both: when Render sets `PORT`, it answers
`GET /` with a short status (`{"ok":true,"busy":false,...}`), so it counts as a web service, and
a free uptime pinger hitting that URL every 5 minutes keeps it awake.

One account is enough. A workspace gets 750 free instance hours a month and one service running
all month uses at most 744. Don't spread the worker over extra accounts to get more hours:
there's nothing to gain with one worker, and Render can suspend accounts at its discretion.

**What to expect.** A free instance has 0.1 CPU and 512 MB of memory. Renders run, but slowly:
roughly 25 times slower than the video's own length for a 1080p source (an estimate from timing
the renders on one full core and scaling to 0.1). A 5 minute cut can take around two hours. The
instance also restarts at Render's discretion; a job interrupted that way is picked up again
after 60 minutes. Fine for testing with a few videos, not for real editors' client deliveries.

### Steps (Priyanshu)

1. **Render** → **New** → **Web Service** → connect GitHub and pick `editorshub`.
2. Settings:
   - Branch: `main`. Root directory: empty.
   - Language: **Docker**. Dockerfile path: `./worker.Dockerfile`.
   - Region: **Frankfurt (EU Central)**, next to the B2 bucket (`eu-central-003`).
   - Instance type: **Free**.
3. **Environment variables**, copied from your `.env.local`:
   `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `EMAIL_FROM`,
   `APP_ENCRYPTION_KEY`, `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`.
   Then these with live values (not your laptop's localhost ones):
   `NEXT_PUBLIC_APP_URL=https://dailie.si`, `NEXT_PUBLIC_ROOT_DOMAIN=dailie.si`.
   And `FFMPEG_THREADS=1`, which stops ffmpeg from running out of the 512 MB of memory.
   The image sets `NODE_ENV=production`, so the worker emails real clients (no dev allowlist).
4. **Advanced** → Health Check Path: `/`. Then **Deploy Web Service**.
5. The **Logs** tab should show `worker up` and `health on :10000`. Opening
   `https://<your-service>.onrender.com/` should show `{"ok":true,...}`.
6. **UptimeRobot** (uptimerobot.com, free): **New monitor** → HTTP(s), URL
   `https://<your-service>.onrender.com/`, interval **5 minutes**. This keeps it awake, and it
   emails you if the worker stops answering.
7. Your laptop worker can keep running alongside it or be stopped. Both are safe.

Every push to `main` redeploys it, like Vercel.

## When real editors use it

Pick one of these, in order of preference:

- **Oracle Cloud Always Free**: an ARM VM with up to 4 CPUs and 24 GB of memory, free with no
  time limit, with about 40 times the CPU of Render's free instance. It needs a card
  for identity checks at sign-up, sometimes has no free capacity in a region, and is set up as a
  plain Linux server (Docker, then `docker run` with the env vars above).
- **Render Starter background worker** (about $7 a month, 0.5 CPU, no pinger needed): same
  steps, but **New → Background Worker** and no health check.
- **Your laptop**, as now, while it's on.

## Variables

| Var | What |
|---|---|
| `PORT` | Set by the host. When present, the worker answers `GET /` with its status. |
| `FFMPEG_THREADS` | Optional. Caps ffmpeg's encoder threads; `1` on small instances. |
| `WORKER_POLL_MS` | Optional. How often an idle worker checks for jobs (default 3000). |
