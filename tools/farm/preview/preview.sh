#!/bin/bash
# A local preview of Unit 01 at http://localhost:8098/games/unit-01/, with no login and no database: copies src/ to www/,
# swaps session.php's login for a made-up user and database.php for fakeDatabase.php, and runs PHP's own web server until
# it's stopped (Ctrl+C). Run it again after changing src/. Use: tools/farm/run.sh bash tools/farm/preview/preview.sh
cd "$(dirname "$0")" || exit 1
rm -rf www && cp -r ../../../src www
sed -i 's/^\$hbHubUser = hbHubSessionUser();/$hbHubUser = ["userId" => 1, "userName" => "Preview", "userRole" => 2, "userStatus" => 1, "userSettings" => "{}", "userClass" => null, "userAvatarAttachmentId" => null, "userEmail" => "", "userCreated" => "2026-01-01 00:00:00"];/' www/assets/php/session.php
cp fakeDatabase.php www/assets/php/database.php
cp ../../../config-examples/hbHubSiteConfig.example.php hbHubSiteConfig.php
exec php -S 0.0.0.0:8098 -t www router.php
