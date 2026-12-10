#!/bin/sh
# Starts a local preview of Ore Mining Inc. at http://localhost:8099/games/ore-mining-inc/?view=milkyWay, with no login
# and no database: copies src/ to www/, swaps session.php's login for a made-up user and database.php for
# fakeDatabase.php, writes a save to play with (makeSave.php, unless save.json is there) and runs PHP's own web server
# in Docker. Run it again after changing src/. Stop it with: docker stop miner-preview
cd "$(dirname "$0")"
rm -rf www && cp -r ../../../src www
sed -i 's/^\$hbHubUser = hbHubSessionUser();/$hbHubUser = ["userId" => 1, "userName" => "Preview", "userRole" => 0, "userStatus" => 1, "userSettings" => "{}", "userClass" => null, "userAvatarAttachmentId" => null, "userEmail" => "", "userCreated" => "2026-01-01 00:00:00"];/' www/assets/php/session.php
cp fakeDatabase.php www/assets/php/database.php
cp ../../../config-examples/hbHubSiteConfig.example.php hbHubSiteConfig.php
docker stop miner-preview >/dev/null 2>&1
[ -f save.json ] || MSYS_NO_PATHCONV=1 docker run --rm -v "$(pwd -W 2>/dev/null || pwd):/p" -w /p php:8.4-cli php makeSave.php
MSYS_NO_PATHCONV=1 docker run -d --rm --name miner-preview -p 8099:8099 -v "$(pwd -W 2>/dev/null || pwd):/p" -w /p php:8.4-cli php -S 0.0.0.0:8099 -t www router.php
