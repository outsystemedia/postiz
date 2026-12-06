#!/bin/sh
# DesignerPRO addition — not upstream Postiz code.
# The Prisma CLI is copied by trace-runtime.mjs, so startup does not need pnpm
# or the original workspace's full dependency tree.
set -eu

# No --accept-data-loss (upstream dropped it too): a schema change that would
# drop data stops the start instead of silently applying it.
node /app/node_modules/prisma/build/index.js db push \
  --schema /app/libraries/nestjs-libraries/src/database/prisma/schema.prisma

# PM2 7 recognizes ecosystem declarations by the `.config.cjs` suffix.
exec pm2-runtime /app/var/docker/runtime-processes.config.cjs
