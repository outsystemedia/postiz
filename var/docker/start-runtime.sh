#!/bin/sh
# DesignerPRO addition — not upstream Postiz code.
# The Prisma CLI is copied by trace-runtime.mjs, so startup does not need pnpm
# or the original workspace's full dependency tree.
set -eu

PRISMA="node /app/node_modules/prisma/build/index.js"
SCHEMA=/app/libraries/nestjs-libraries/src/database/prisma/schema.prisma

# No blanket --accept-data-loss (upstream dropped it too): a schema change that
# would drop Postiz data stops the start instead of silently applying it.
#
# Exception: Mastra creates its own mastra_* tables at runtime, and an older
# Mastra may have left them in a shape the current schema changes (v2.26.1:
# mastra_experiment_results gained a unique constraint). Those are agent
# memory/eval tables. When every data-loss warning names only mastra_* tables,
# apply the push with --accept-data-loss; anything else still fails closed.
if output=$($PRISMA db push --schema "$SCHEMA" 2>&1); then
  printf '%s\n' "$output"
else
  printf '%s\n' "$output"
  warnings=$(printf '%s\n' "$output" | grep -F '•' || true)
  if printf '%s\n' "$output" | grep -qF -- '--accept-data-loss' \
    && [ -n "$warnings" ] \
    && ! printf '%s\n' "$warnings" | grep -vqF '`mastra_'; then
    echo "[postiz-runtime] Data-loss warnings only touch mastra_* tables; applying with --accept-data-loss."
    $PRISMA db push --schema "$SCHEMA" --accept-data-loss
  elif [ -n "$warnings" ]; then
    echo "[postiz-runtime] prisma db push refused a change outside mastra_* tables; not starting." >&2
    exit 1
  else
    echo "[postiz-runtime] prisma db push failed (see output above); not starting." >&2
    exit 1
  fi
fi

# PM2 7 recognizes ecosystem declarations by the `.config.cjs` suffix.
exec pm2-runtime /app/var/docker/runtime-processes.config.cjs
