#!/bin/sh
# Render start command (deploy/free-tier/render.yaml dockerCommand). Render passes a quoted "sh -c ..."
# command to the shell with its quotes intact, so the sequence lives here. Runs in /app/apps/api.
set -e
npx prisma migrate deploy --schema prisma/schema.prisma
exec node dist/server.js
