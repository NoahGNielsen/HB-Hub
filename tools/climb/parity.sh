#!/bin/sh
# Checks that Tetris Climb's rules are the same in PHP and JavaScript, on random games. Needs Docker (PHP and Node aren't
# installed here). Usage: tools/climb/parity.sh [games] [seed]
cd "$(dirname "$0")/../.."
HERE="$(pwd -W 2>/dev/null || pwd)"
export MSYS_NO_PATHCONV=1
docker run --rm -v "$HERE:/r:ro" -w /r php:8.4-cli php -d memory_limit=1G tools/climb/parity.php "${1:-60}" "${2:-1}" \
  | docker run --rm -i -v "$HERE:/r:ro" -w /r node:22-alpine node tools/climb/parity.mjs
