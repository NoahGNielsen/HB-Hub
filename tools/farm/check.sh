#!/bin/bash
# Checks Unit 01 before it's deployed (the check job in .github/workflows/ftp-upload-farming-game.yml) and by hand:
# every PHP file of the game has no errors in it, and the rules' tests pass. Ends with an error when one doesn't.
# Use: tools/farm/run.sh bash tools/farm/check.sh
# PHP_LINT is the command that checks a PHP file. The deploy uses php:8.4-cli's, the version the site runs; the PHP here
# is newer.
cd "$(dirname "$0")/../.." || exit 1
failed=0
for file in src/assets/php/games/farm/*.php src/games/unit-01/*.php tools/farm/*.php; do
    ${PHP_LINT:-php -l} "$file" || failed=1
done
node tools/farm/test.mjs || failed=1
exit $failed
