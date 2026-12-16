#!/bin/bash
# Runs a command from the repo's folder with PHP and Node: the ones on this computer when there are any (the deploy's
# check), otherwise the ones in WSL's Ubuntu, where they're installed on the owner's PC (apt install php-cli nodejs).
# Use: tools/farm/run.sh node tools/farm/test.mjs
cd "$(dirname "$0")/../.." || exit 1
if command -v php > /dev/null 2>&1 && command -v node > /dev/null 2>&1; then
    exec "$@"
fi
MSYS_NO_PATHCONV=1 exec wsl.exe --cd "$(pwd -W)" -e "$@"
