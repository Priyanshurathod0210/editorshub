#!/usr/bin/env bash
# One-time setup of the Dailie worker on an Ubuntu server (Oracle Cloud Always
# Free, or any VM). Run it as the default user, more than once if it asks:
#
#   bash install-worker.sh
#
# Each run picks up where the last one stopped. It installs Docker and git,
# makes a read-only GitHub deploy key, clones the repo to /opt/dailie, builds
# worker.Dockerfile, starts the worker (restarts on crash and reboot), and
# installs a timer that deploys new commits on main every 5 minutes.
# Guide: docs/WORKER.md.
set -euo pipefail

REPO="git@github.com:Priyanshurathod0210/editorshub.git"
DIR=/opt/dailie
ENV_FILE=/etc/dailie/worker.env
KEY="$HOME/.ssh/dailie_deploy"

say() { printf '\n== %s\n' "$*"; }

say "Installing Docker, git and curl"
sudo apt-get update -qq
sudo DEBIAN_FRONTEND=noninteractive NEEDRESTART_MODE=a apt-get install -y -qq docker.io git curl nano >/dev/null
sudo systemctl enable --now docker >/dev/null
sudo usermod -aG docker "$USER"

say "GitHub access"
mkdir -p "$HOME/.ssh" && chmod 700 "$HOME/.ssh"
if [ ! -f "$KEY" ]; then
  ssh-keygen -q -t ed25519 -N "" -C "dailie-worker@$(hostname)" -f "$KEY"
fi
grep -q "dailie_deploy" "$HOME/.ssh/config" 2>/dev/null || cat >>"$HOME/.ssh/config" <<CONF
Host github.com
  IdentityFile $KEY
  IdentitiesOnly yes
CONF
chmod 600 "$HOME/.ssh/config"
ssh-keyscan -t ed25519 github.com 2>/dev/null >>"$HOME/.ssh/known_hosts"
sort -u -o "$HOME/.ssh/known_hosts" "$HOME/.ssh/known_hosts"
if ! git ls-remote "$REPO" HEAD >/dev/null 2>&1; then
  cat <<MSG

GitHub doesn't know this server yet. Add this key to the repo:
  GitHub -> editorshub -> Settings -> Deploy keys -> Add deploy key
  Title: dailie-worker. Leave "Allow write access" OFF. Key:

$(cat "$KEY.pub")

Then run this script again.
MSG
  exit 1
fi

say "Getting the code"
if [ ! -d "$DIR/.git" ]; then
  sudo mkdir -p "$DIR" && sudo chown "$USER:$USER" "$DIR"
  git clone -q "$REPO" "$DIR"
fi
git -C "$DIR" fetch -q origin main
git -C "$DIR" reset -q --hard origin/main

say "Settings"
if [ ! -f "$ENV_FILE" ]; then
  sudo mkdir -p /etc/dailie
  sudo tee "$ENV_FILE" >/dev/null <<'TPL'
# Dailie worker settings. One NAME=value per line, no quotes around values.
NEXT_PUBLIC_SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
RESEND_API_KEY=
EMAIL_FROM=Dailie <hello@dailie.si>
APP_ENCRYPTION_KEY=
NEXT_PUBLIC_APP_URL=https://dailie.si
NEXT_PUBLIC_ROOT_DOMAIN=dailie.si
S3_ENDPOINT=
S3_BUCKET=
S3_ACCESS_KEY_ID=
S3_SECRET_ACCESS_KEY=
TPL
fi
sudo chown "$USER:$USER" "$ENV_FILE" && chmod 600 "$ENV_FILE"
# Docker reads values literally, so strip quotes copied from .env.local.
sed -i -E 's/^([A-Z0-9_]+)="(.*)"$/\1=\2/' "$ENV_FILE"
missing=$(grep -E '^[A-Z0-9_]+=$' "$ENV_FILE" | cut -d= -f1 | tr '\n' ' ')
if [ -n "$missing" ]; then
  cat <<MSG

Fill in these values from your .env.local: $missing
  nano $ENV_FILE
(paste with right-click, save with Ctrl+O then Enter, exit with Ctrl+X)

Then run this script again.
MSG
  exit 1
fi

say "Building and starting the worker (the first build takes a few minutes)"
sudo install -m 755 "$DIR/scripts/server/update-worker.sh" /usr/local/bin/dailie-worker-update
# sg: this shell isn't in the docker group yet; new logins and the timer are.
sg docker -c "/usr/local/bin/dailie-worker-update --force"

say "Automatic updates"
sudo tee /etc/systemd/system/dailie-worker-update.service >/dev/null <<UNIT
[Unit]
Description=Deploy new Dailie worker code from GitHub
After=docker.service network-online.target

[Service]
Type=oneshot
User=$USER
ExecStart=/usr/local/bin/dailie-worker-update
UNIT
sudo tee /etc/systemd/system/dailie-worker-update.timer >/dev/null <<'UNIT'
[Unit]
Description=Check for new Dailie worker code every 5 minutes

[Timer]
OnBootSec=2min
OnUnitActiveSec=5min

[Install]
WantedBy=timers.target
UNIT
sudo systemctl daemon-reload
sudo systemctl enable --now dailie-worker-update.timer >/dev/null

sleep 5
say "Done"
sg docker -c "docker ps --filter name=dailie-worker --format '{{.Names}}: {{.Status}}'"
curl -fsS http://127.0.0.1:8080/ && echo
echo "Logs: sudo docker logs -f dailie-worker"
