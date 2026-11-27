#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
source ./scripts/check-node.sh
export NODE_ENV=development
npm run build --workspace @saffron/contracts
exec npm run dev --workspace @saffron/server -- "$@"
