#!/bin/sh
# Container entrypoint: apply pending migrations, optionally seed, then start the API.
set -e

echo "[entrypoint] Applying database migrations..."
npx prisma migrate deploy

if [ "$SEED_ON_START" = "true" ]; then
  echo "[entrypoint] Seeding demo data (skipped automatically if data exists)..."
  node dist/database/seed/seed.js
fi

echo "[entrypoint] Starting Itinera API..."
exec node dist/server.js
