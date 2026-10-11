#!/usr/bin/env bash
# Deploys the latest main to the Dailie worker container, if it changed.
# Run by the dailie-worker-update timer every 5 minutes (install-worker.sh).
# --force rebuilds and restarts even when nothing changed.
# The new image is built while the old worker keeps running, and the swap
# waits (up to 2 hours) until no render is in progress, so none is cut off.
set -euo pipefail

DIR=/opt/dailie
ENV_FILE=/etc/dailie/worker.env
NAME=dailie-worker
cd "$DIR"

git fetch -q origin main
running=$(docker inspect -f '{{.State.Running}}' "$NAME" 2>/dev/null || echo false)
if [ "${1:-}" != "--force" ] && [ "$running" = true ] && [ "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)" ]; then
  exit 0
fi
git reset -q --hard origin/main
echo "deploying $(git log -1 --format='%h %s')"
docker build -q -f worker.Dockerfile -t "$NAME:latest" . >/dev/null

if [ "$running" = true ]; then
  for _ in $(seq 1 240); do
    status=$(curl -fsS http://127.0.0.1:8080/ 2>/dev/null) || break # not answering: nothing to wait for
    grep -q '"busy":false' <<<"$status" && break
    sleep 30
  done
fi
docker rm -f "$NAME" >/dev/null 2>&1 || true
docker run -d --name "$NAME" --restart unless-stopped \
  --env-file "$ENV_FILE" -e PORT=8080 -p 127.0.0.1:8080:8080 \
  --log-opt max-size=20m --log-opt max-file=3 \
  "$NAME:latest" >/dev/null
docker image prune -f >/dev/null
echo "worker running $(git rev-parse --short HEAD)"
