#!/bin/bash
# Runs Node for Ore Mining Inc.'s tools: the node on this computer when there is one, otherwise node:22-alpine in Docker
# with the repo mounted at /app (like config.sh does for PHP, which isn't installed here either). Paths are taken from
# tools/miner/, the folder parity.sh and the sims run from. Use: ./node.sh sim/anomaly.mjs name '{...}'
cd "$(dirname "$0")" || exit 1
if command -v node > /dev/null 2>&1; then
    exec node "$@"
fi
REPO="$(cd ../.. && (pwd -W 2>/dev/null || pwd))"
MSYS_NO_PATHCONV=1 exec docker run --rm -i -v "$REPO:/app" -w /app/tools/miner node:22-alpine node "$@"
