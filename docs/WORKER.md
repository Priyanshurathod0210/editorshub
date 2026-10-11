# Running the worker

The worker (`npm run worker`, `backend/worker/worker.ts`) is one process that does all the
background work: watermarked previews, portfolio video web copies, the retainer queue and the
daily upload cleanup. Dailie needs **one** of it running. Several can run at once (jobs are
claimed with `FOR UPDATE SKIP LOCKED`), which only makes renders finish sooner.

It can't run on Vercel. Two ways to run it:

- **On demand on Modal** (now, decision D-31): nothing runs while there's no work. Modal starts a
  worker when a job is queued, it processes everything waiting, then stops. Free up to $30 of
  compute a month.
- **Always on, on a server** (`worker.Dockerfile`): an Oracle Cloud Always Free server (D-30) once
  Priyanshu's credit card arrives, or the laptop.

Both can run at the same time while moving from one to the other.

## Modal (on demand)

`infra/modal_worker.py` defines three Modal functions:

- `run`: `worker.ts --once` on 2 cores and 4 GiB. Processes every waiting job, then exits.
- `check`: every 5 minutes, `worker.ts --check` on a quarter core. Drains retainer queues, sweeps
  abandoned uploads once a day (03:00 UTC), and starts `run` only if a job is waiting.
- `kick`: a web address. The app calls it right after it queues a job (`WORKER_KICK_URL`, sent
  after the response so the editor never waits), so a preview starts in seconds. Without it, the
  5-minute check still picks the job up.

While a job renders, the worker refreshes its lock every 5 minutes, so a long render isn't taken
for a crashed one and started again.

**Cost.** Timed on our own render code with a 60-second 1080p clip (clean, and with heavy grain
as the worst case), scaled to a 5-minute video on 2 cores: a client preview takes 2 to 3 minutes
(about $0.005 to $0.008), a portfolio web copy 3 to 7 minutes (about $0.006 to $0.015). The
5-minute check costs about $0.20 a month. So the $30 monthly credit covers roughly 2,000
five-minute videos in the worst case and 4,000 to 6,000 normally. Choosing a region on the
Starter plan multiplies prices by 1.15 to 1.75, so the region is left on Modal's default.

The "Deploy worker to Modal" GitHub workflow redeploys it on every push to `main` that changes
the worker, once the Modal token is in the repo's secrets.

### Steps (Priyanshu)

**1. Sign up** at [modal.com](https://modal.com) with your GitHub account. The Starter plan
includes $30 of compute a month.

**2. Make a kick password.** On your laptop:
`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. Copy the output;
it's `WORKER_KICK_SECRET` below.

**3. Add the settings as a Modal secret.** Modal → **Secrets** → **Create new secret** →
**Custom**. Name it exactly `dailie-worker`, and add these keys, values from your `.env.local`:
`NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `EMAIL_FROM`,
`APP_ENCRYPTION_KEY`, `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`.
Then `NEXT_PUBLIC_APP_URL` = `https://dailie.si`, `NEXT_PUBLIC_ROOT_DOMAIN` = `dailie.si`, and
`WORKER_KICK_SECRET` = the password from step 2. No quotes around values.

**4. Let GitHub deploy it.** Modal → **Settings** → **API Tokens** → **New Token**; copy the
token ID and secret. GitHub → `editorshub` → **Settings** → **Secrets and variables** →
**Actions** → **New repository secret**, twice: `MODAL_TOKEN_ID` and `MODAL_TOKEN_SECRET`.
Then GitHub → **Actions** → **Deploy worker to Modal** → **Run workflow**. The first deploy
builds the image and takes a few minutes; it should end green.

**5. Connect the app.** Modal → **Apps** → `dailie-worker` shows `run`, `check` and `kick`.
Copy `kick`'s address (it ends in `-kick.modal.run`). In Vercel → editorshub → **Settings** →
**Environment Variables**, add `WORKER_KICK_URL` = that address and `WORKER_KICK_SECRET` = the
password from step 2 (mark it Sensitive). Then redeploy.

**6. Try it.** Upload a cut to a client project. The preview should be ready within a few
minutes; `dailie-worker` → `run` in Modal shows its logs. Your laptop worker can keep running or
be stopped.

If Modal asked for a card, set a spending limit under its billing settings so nothing is ever
charged past the free credit.

## Oracle Cloud Always Free (always on, once the credit card arrives)

An ARM server with 4 CPUs and 24 GB of memory, free with no time limit. Two scripts in
`scripts/server/` do the server side:

- `install-worker.sh` (run once): installs Docker and git, makes a read-only GitHub deploy key,
  clones the repo to `/opt/dailie`, builds the worker image, starts it (it restarts by itself
  after a crash or a reboot), and turns on automatic updates.
- `update-worker.sh` (run every 5 minutes by a timer): when `main` has new commits, it builds
  the new image while the old worker keeps running, waits until no render is in progress, then
  swaps them. Pushing to `main` is all a deploy takes, like Vercel.

The worker's status is at `http://127.0.0.1:8080/` on the server only; nothing is open to the
internet except SSH.

### The catches

- **Idle servers get reclaimed.** On a free account Oracle stops a server whose CPU, network and
  memory all stay under 20% for 7 days, and the worker is idle most of the time. Upgrading the
  account to **Pay As You Go** stops that, and it still costs nothing inside the free limits.
- **Sign-up checks a card.** Some Indian debit cards are refused; a credit card is more reliable.
- **The free ARM servers are often "out of capacity"** in busy regions. The home region can't be
  changed after sign-up.
- **The server is ours to look after.** The scripts handle deploys and restarts; Ubuntu installs
  security updates by itself.

### Steps (Priyanshu)

**1. Sign up** at [oracle.com/cloud/free](https://www.oracle.com/cloud/free/). Home region:
**India West (Mumbai)** or **India South (Hyderabad)**. Oracle checks the card with a small
temporary charge that it refunds.

**2. Upgrade to Pay As You Go.** Menu → **Billing & Cost Management** → **Upgrade and Manage
Payment** → **Pay As You Go**. It can take a few minutes to an hour to go through. Then
**Billing & Cost Management** → **Budgets** → **Create Budget**: amount ₹100 (or $1), alert at
1% of actual spend to your email. Anything above zero means something outside the free tier.

**3. Create the server.** Menu → **Compute** → **Instances** → **Create instance**:

- Name: `dailie-worker`.
- Image: **Change image** → **Canonical Ubuntu** → **24.04** (not "Minimal").
- Shape: **Change shape** → **Ampere** → `VM.Standard.A1.Flex`, **4 OCPUs**, **24 GB** memory.
- Networking: keep the defaults (a new virtual cloud network with a public subnet) and keep
  **Automatically assign public IPv4 address** on.
- SSH keys: **Generate a key pair for me** → **Save private key**. Keep this file safe; it's the
  only way into the server.
- Boot volume: the default size is fine.

Click **Create**. If it says **Out of capacity**, pick another availability domain at the top of
the form and try again, or try again later; capacity frees up through the day. 2 OCPUs and 12 GB
also works if 4 won't fit.

When it shows **Running**, copy its **Public IP address**.

**4. Copy the setup script to the server.** In PowerShell on your laptop, after `git pull` in
`C:\hub` (replace the key path and IP with yours):

```
icacls "C:\Users\<you>\Downloads\ssh-key.key" /inheritance:r /grant:r "$($env:USERNAME):(R)"
scp -i "C:\Users\<you>\Downloads\ssh-key.key" C:\hub\scripts\server\install-worker.sh ubuntu@<IP>:
ssh -i "C:\Users\<you>\Downloads\ssh-key.key" ubuntu@<IP>
```

The first line stops Windows refusing a key that other accounts could read. Answer `yes` the
first time `scp` asks about the server's fingerprint. The last line logs you in to the server.

**5. Run the script** on the server: `bash install-worker.sh`. It stops twice to ask for things:

- **A deploy key.** It prints a key starting with `ssh-ed25519`. GitHub → `editorshub` →
  **Settings** → **Deploy keys** → **Add deploy key**: title `dailie-worker`, paste the key,
  leave **Allow write access** off. Run `bash install-worker.sh` again.
- **Settings.** Run `nano /etc/dailie/worker.env` and fill in the empty values from your
  `.env.local` (same names). Paste with a right-click, save with Ctrl+O then Enter, exit with
  Ctrl+X. No quotes needed. `NEXT_PUBLIC_APP_URL` and `NEXT_PUBLIC_ROOT_DOMAIN` are already set
  to the live site; keep them. Run `bash install-worker.sh` again.

The last run builds the worker (a few minutes the first time) and ends with
`{"ok":true,"busy":false,...}`. That's it running.

**6. Your laptop worker** can keep running or be stopped. Both are safe together.

### Looking after it

```
ssh -i "<key>" ubuntu@<IP>                  # log in
sudo docker logs -f dailie-worker           # watch what it's doing (Ctrl+C to stop watching)
curl http://127.0.0.1:8080/                 # status
journalctl -u dailie-worker-update -n 20    # recent deploys
/usr/local/bin/dailie-worker-update --force # rebuild and restart now
nano /etc/dailie/worker.env                 # change settings, then the line above
```

## Render's free tier (fallback)

Render's free instances are for web services only, and a free web service sleeps after 15 minutes
without an incoming request. The worker supports it anyway: when `PORT` is set it answers
`GET /` with its status, and a free uptime pinger hitting that every 5 minutes keeps it awake.
One account is enough (750 free hours a month; running all month uses at most 744).

A free instance has 0.1 CPU and 512 MB of memory, so renders take roughly 25 times the video's
length at 1080p (an estimate from timing renders on one full core and scaling to 0.1): a 5
minute cut can take around two hours. Set `FFMPEG_THREADS=1` there, or ffmpeg runs out of memory.

Steps: Render → **New** → **Web Service** → `editorshub`, Language **Docker**, Dockerfile path
`./worker.Dockerfile`, instance **Free**, the env vars from the Oracle settings file above plus
`FFMPEG_THREADS=1`, Health Check Path `/`. Then an UptimeRobot HTTP monitor on
`https://<service>.onrender.com/` every 5 minutes. A Render **Background Worker** on Starter
(about $7 a month) needs no pinger and no port.

## Variables

| Var | What |
|---|---|
| `PORT` | Set by the host (or by `update-worker.sh` as 8080). When present, the worker answers `GET /` with its status. |
| `FFMPEG_THREADS` | Optional. Caps ffmpeg's encoder threads; `1` on small instances. |
| `WORKER_POLL_MS` | Optional. How often an idle worker checks for jobs (default 3000). |
| `WORKER_KICK_URL` | App only (Vercel). Modal's `kick` address; the app calls it after queuing a job. |
| `WORKER_KICK_SECRET` | App and the Modal secret. The password `kick` checks. |
