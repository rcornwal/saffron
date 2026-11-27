#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
source ./scripts/check-node.sh
export NODE_ENV=development
npm run build --workspace @saffron/contracts
exec ./node_modules/.bin/concurrently --kill-others --names api,expo --prefix-colors yellow,cyan \
  'npm run dev --workspace @saffron/server' \
  'npm run web --workspace @saffron/mobile' "$@"
