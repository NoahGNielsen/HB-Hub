#!/bin/bash
# Ore Mining Inc.'s parity test: plays the same saves (tools/miner/fixtures/, made by makeFixtures.mjs) through the
# server's rules (miner.php, in php:8.4-cli through Docker) and the page's (spaceOreMiner.js, in Node), and checks that
# both end with exactly the same game. Use: tools/miner/parity.sh [fixture name]
cd "$(dirname "$0")" || exit 1
./config.sh > /dev/null || exit 1
REPO="$(cd ../.. && (pwd -W 2>/dev/null || pwd))"
MSYS_NO_PATHCONV=1 docker run --rm -v "$REPO:/app" -w /app php:8.4-cli php tools/miner/parity.php "$@" > parity-php.json || { echo "PHP failed"; cat parity-php.json | head -20; exit 1; }
./node.sh parity.mjs parity-php.json
