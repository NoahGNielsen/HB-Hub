#!/bin/bash
# Writes tools/miner/config.json from the real miner.php (php:8.4-cli in Docker, the repo mounted at /app).
cd "$(dirname "$0")/../.." || exit 1
MSYS_NO_PATHCONV=1 docker run --rm -v "$(pwd -W 2>/dev/null || pwd):/app" -w /app php:8.4-cli php tools/miner/dumpConfig.php > tools/miner/config.json || exit 1
echo "config.json: $(wc -c < tools/miner/config.json) bytes"
