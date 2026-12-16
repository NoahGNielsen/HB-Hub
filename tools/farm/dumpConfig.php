<?php
// Prints Unit 01's hbHubFarmConfig() as JSON (the same CONFIG the page gets in data-config), for the tests and sims in
// tools/farm/. Run it with run.sh or php tools/farm/dumpConfig.php. Nothing here touches the database.
declare(strict_types=1);

require __DIR__ . '/../../src/assets/php/games/farm/farm.php';

echo json_encode(hbHubFarmConfig(), JSON_THROW_ON_ERROR);
