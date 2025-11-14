#!/usr/bin/env sh
set -e

echo "[entrypoint] Starting server with Prisma setup..."

if [ -n "$DATABASE_URL" ]; then
  echo "[entrypoint] DATABASE_URL detected: $DATABASE_URL"
  case "$DATABASE_URL" in
    postgresql*)
      echo "[entrypoint] Using Postgres schema (prisma_pg)"
      npm run prisma:pg:migrate:deploy || echo "[entrypoint] prisma pg migrate deploy failed (continuing)"
      npm run prisma:pg:generate || true
      if [ "$RUN_SEED" = "true" ]; then
        echo "[entrypoint] Seeding database (Postgres)..."
        npx prisma db seed --schema prisma_pg/schema.prisma || echo "[entrypoint] prisma db seed (pg) failed"
      fi
      ;;
    *)
      echo "[entrypoint] ERROR: Non-Postgres DATABASE_URL is unsupported. Please set Supabase Postgres DSN."
      exit 1
      ;;
  esac
else
  echo "[entrypoint] ERROR: DATABASE_URL is not set. Please configure Supabase Postgres DSN."
  exit 1
fi

echo "[entrypoint] Launching server"
node dist/index.js