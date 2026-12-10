<?php
// Prints Ore Mining Inc.'s hbHubMinerConfig() as JSON (the same CONFIG the page gets in data-config), for the parity
// test and the balance sims in tools/miner/. Run it through Docker, since PHP isn't installed here: see config.sh.
// Nothing here touches the database (miner.php only connects inside hbHubDatabase(), which this never calls).
declare(strict_types=1);

$_SERVER['DOCUMENT_ROOT'] = __DIR__ . '/../../src';
$_SERVER['HTTP_HOST'] = 'localhost';
require __DIR__ . '/../../src/assets/php/games/spaceOreMiner/miner.php';

echo json_encode(hbHubMinerConfig(), JSON_THROW_ON_ERROR | JSON_PRESERVE_ZERO_FRACTION);
