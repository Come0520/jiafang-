#!/usr/bin/env bash
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/app}"
COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.prod.yml}"
PROJECT_NAME="${PROJECT_NAME:-app_prod}"
DOMAIN="${DOMAIN:-luolai-sd.xin}"

cd "$APP_DIR"

echo "[1/6] Fix Nginx server_name to $DOMAIN"
if [ -f "deploy/nginx/nginx.conf" ]; then
  sed -i "s/server_name .*;/server_name ${DOMAIN};/" deploy/nginx/nginx.conf
else
  echo "nginx.conf not found at deploy/nginx/nginx.conf" >&2
  exit 1
fi

echo "[2/6] Verify TLS certs exist"
if [ ! -f "deploy/nginx/certs/fullchain.pem" ] || [ ! -f "deploy/nginx/certs/privkey.pem" ]; then
  echo "Missing TLS certs in deploy/nginx/certs/ (fullchain.pem, privkey.pem)" >&2
  exit 2
fi

echo "[3/6] Build backend image jiafang-server:latest"
docker build -t jiafang-server:latest ./server

echo "[4/6] Start stack via docker compose"
docker compose -p "$PROJECT_NAME" -f "$COMPOSE_FILE" up -d
docker compose -p "$PROJECT_NAME" -f "$COMPOSE_FILE" ps

echo "[5/6] Wait for health endpoint"
ATTEMPTS=30
SLEEP=5
for i in $(seq 1 "$ATTEMPTS"); do
  CODE=$(curl -s -o /dev/null -w "%{http_code}" "https://${DOMAIN}/health" || true)
  if [ "$CODE" = "200" ]; then
    echo "Health OK (200) after $i attempts"
    break
  fi
  echo "Attempt $i/$ATTEMPTS: /health -> $CODE"
  sleep "$SLEEP"
done

echo "[6/6] Show health headers, body and last 200 logs"
echo "--- Response Headers ---"
curl -sI "https://${DOMAIN}/health" || true
echo "--- Response Body ---"
curl -s "https://${DOMAIN}/health" || true
echo "--- Server Logs (tail -200) ---"
docker compose -p "$PROJECT_NAME" -f "$COMPOSE_FILE" logs --tail=200 server || true
echo "--- Nginx Logs (tail -200) ---"
docker compose -p "$PROJECT_NAME" -f "$COMPOSE_FILE" logs --tail=200 nginx || true

echo "DONE: Startup & health check completed"