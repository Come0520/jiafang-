#!/usr/bin/env bash
set -euo pipefail

APP_DIR="/opt/app"

echo "[1/5] Ensure curl is available"
if ! command -v curl >/dev/null 2>&1; then
  if command -v apt-get >/dev/null 2>&1; then
    apt-get update && apt-get install -y curl
  elif command -v yum >/dev/null 2>&1; then
    yum install -y curl
  elif command -v zypper >/dev/null 2>&1; then
    zypper install -y curl
  else
    echo "Package manager not found; please install curl manually" >&2
  fi
fi

echo "[2/5] Install Docker"
curl -fsSL https://get.docker.com -o /tmp/get-docker.sh
sh /tmp/get-docker.sh

echo "[3/5] Start Docker daemon"
if command -v systemctl >/dev/null 2>&1; then
  systemctl enable --now docker || true
fi
if ! docker info >/dev/null 2>&1; then
  nohup dockerd >/var/log/dockerd.log 2>&1 &
  sleep 3
fi

docker version || true
docker info || true

echo "[4/5] Install Docker Compose v2 plugin"
ARCH="$(uname -m)"
case "$ARCH" in
  x86_64) COMPOSE_URL="https://github.com/docker/compose/releases/download/v2.27.0/docker-compose-linux-x86_64" ;;
  aarch64|arm64) COMPOSE_URL="https://github.com/docker/compose/releases/download/v2.27.0/docker-compose-linux-aarch64" ;;
  *) COMPOSE_URL="https://github.com/docker/compose/releases/download/v2.27.0/docker-compose-linux-x86_64" ;;
esac
mkdir -p /usr/local/lib/docker/cli-plugins
curl -L "$COMPOSE_URL" -o /usr/local/lib/docker/cli-plugins/docker-compose
chmod +x /usr/local/lib/docker/cli-plugins/docker-compose

docker compose version || true

echo "[5/5] Prepare app directories"
mkdir -p "$APP_DIR/deploy/nginx/certs"
chmod 755 "$APP_DIR" || true

echo "READY: Upload project into $APP_DIR and put certs:"
echo "  $APP_DIR/deploy/nginx/certs/fullchain.pem"
echo "  $APP_DIR/deploy/nginx/certs/privkey.pem"
echo "DONE: Install & prepare completed"