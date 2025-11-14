#!/usr/bin/env bash
set -euo pipefail

# Defaults (can be overridden via env)
DOMAIN=${DOMAIN:-luolai-sd.xin}
APP_DIR=${APP_DIR:-/opt/app}
COMPOSE_FILE=${COMPOSE_FILE:-$APP_DIR/docker-compose.prod.yml}
PROJECT_NAME=${PROJECT_NAME:-app_prod}

log() {
  echo "[$(date '+%F %H:%M:%S')] $*"
}

log "Start certbot renew check"
if certbot renew --quiet; then
  log "Certbot renew: success or not needed"
else
  log "Certbot renew: failed"; exit 1
fi

log "Sync certs to Nginx mount"
cp "/etc/letsencrypt/live/$DOMAIN/fullchain.pem" "$APP_DIR/deploy/nginx/certs/fullchain.pem"
cp "/etc/letsencrypt/live/$DOMAIN/privkey.pem" "$APP_DIR/deploy/nginx/certs/privkey.pem"
chmod 644 "$APP_DIR/deploy/nginx/certs/fullchain.pem"
chmod 600 "$APP_DIR/deploy/nginx/certs/privkey.pem"

log "Restart nginx container to load new certs"
docker compose -p "$PROJECT_NAME" -f "$COMPOSE_FILE" restart nginx

log "Done cert renew sync"