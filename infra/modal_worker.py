"""
Dailie's background worker on Modal, until the Oracle server is set up
(docs/WORKER.md). Nothing runs while there's no work:

  run    processes every waiting job, then stops (worker.ts --once).
  check  every 5 minutes: drains retainer queues, sweeps abandoned uploads
         once a day, and starts `run` only when a job is waiting.
  kick   a web address the app calls right after it queues a job
         (WORKER_KICK_URL), so a preview starts in seconds, not minutes.

Deploy: `modal deploy infra/modal_worker.py`, or let the "Deploy worker to
Modal" GitHub workflow do it on every push to main. Settings come from the
Modal secret "dailie-worker" (the worker's env vars plus WORKER_KICK_SECRET).
"""

from __future__ import annotations

import hmac
import json
import os
import subprocess
from pathlib import Path

import modal

ROOT = Path(__file__).resolve().parent.parent
WORKER = ["node_modules/.bin/tsx", "--conditions=react-server", "backend/worker/worker.ts"]

app = modal.App("dailie-worker")
secrets = [modal.Secret.from_name("dailie-worker")]

# Same contents as worker.Dockerfile, plus the Python Modal needs to run functions.
image = (
    modal.Image.from_registry("node:22-slim", add_python="3.12")
    .apt_install("ffmpeg", "fonts-dejavu-core", "ca-certificates")
    .add_local_file(ROOT / "package.json", "/app/package.json", copy=True)
    .add_local_file(ROOT / "package-lock.json", "/app/package-lock.json", copy=True)
    # tsx, which runs the worker, is a dev dependency: install before NODE_ENV=production, which would skip it.
    .run_commands("cd /app && npm ci --include=dev --ignore-scripts --no-audit --no-fund")
    # Modal containers can see more cores than they're given; cap ffmpeg to the 2 cores (4 vCPU) below.
    .env({"NODE_ENV": "production", "FFMPEG_PATH": "/usr/bin/ffmpeg", "FFMPEG_THREADS": "4"})
    .add_local_file(ROOT / "tsconfig.json", "/app/tsconfig.json")
    .add_local_dir(ROOT / "backend", "/app/backend", ignore=["supabase/**"])
)

web_image = modal.Image.debian_slim(python_version="3.12").pip_install("fastapi[standard]")
with web_image.imports():
    from fastapi import HTTPException, Request


# 2 physical cores (4 vCPU) and 4 GiB: a 5-minute 1080p video takes about 2 to 7 minutes.
@app.function(image=image, secrets=secrets, cpu=2.0, memory=4096, timeout=6 * 60 * 60, max_containers=3)
def run():
    subprocess.run([*WORKER, "--once"], cwd="/app", check=True)


@app.function(image=image, secrets=secrets, cpu=0.25, memory=1024, timeout=5 * 60, schedule=modal.Cron("*/5 * * * *"))
def check():
    out = subprocess.run([*WORKER, "--check"], cwd="/app", check=True, capture_output=True, text=True)
    print(out.stdout, out.stderr, sep="", end="")
    pending = json.loads(out.stdout.strip().splitlines()[-1])["pending"]
    if pending:
        run.spawn()


@app.function(image=web_image, secrets=secrets, cpu=0.125, memory=256)
@modal.fastapi_endpoint(method="POST")
def kick(request: Request):
    expected = os.environ.get("WORKER_KICK_SECRET", "")
    given = request.headers.get("authorization", "")
    if not expected or not hmac.compare_digest(given.encode(), f"Bearer {expected}".encode()):
        raise HTTPException(status_code=401)
    run.spawn()
    return {"ok": True}
