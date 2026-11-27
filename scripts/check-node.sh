#!/usr/bin/env bash
set -euo pipefail
node -e 'const [major, minor] = process.versions.node.split(".").map(Number); if (major !== 24 || minor < 3) { console.error("Saffron requires Node 24.3+. Run nvm install && nvm use."); process.exit(1); }'
if [[ ! -d node_modules ]]; then
  echo 'Dependencies missing. Run npm install from the repository root.' >&2
  exit 1
fi
