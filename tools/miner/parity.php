<?php
// The PHP half of Ore Mining Inc.'s parity test (tools/miner/parity.sh). For each fixture in tools/miner/fixtures/
// ({start: a save, or part of one; saves: [{actions: [...], now}]}) it plays the saves one after the other the way
// save.php does (the save comes out of the database as JSON, hbHubMinerNormalize(), then hbHubMinerReplay() without
// giving to the Engine), and prints, per save, the game it started from and the game it ended with. parity.mjs plays
// the same saves through the page's rules (spaceOreMiner.js) from the same starts, and compares the ends exactly.
// Prints one JSON object: {fixtureName: [{start, end, offline, recovered}, ...]}.
declare(strict_types=1);

$_SERVER['DOCUMENT_ROOT'] = __DIR__ . '/../../src';
$_SERVER['HTTP_HOST'] = 'localhost';
require __DIR__ . '/../../src/assets/php/games/spaceOreMiner/miner.php';

$only = $argv[1] ?? null;
$out = [];
foreach (glob(__DIR__ . '/fixtures/*.json') as $file) {
    $name = basename($file, '.json');
    if ($only !== null && $only !== $name) {
        continue;
    }
    $fixture = json_decode((string) file_get_contents($file), true, 512, JSON_THROW_ON_ERROR);
    $saved = $fixture['start'];
    $rows = [];
    foreach ($fixture['saves'] as $save) {
        // Through JSON, as the database keeps it
        $saved = json_decode(is_string($saved) ? $saved : json_encode($saved, JSON_THROW_ON_ERROR), true, 512, JSON_THROW_ON_ERROR);
        $state = hbHubMinerNormalize($saved, (int) $save['now']);
        $start = $state;
        $replay = hbHubMinerReplay($state, $save['actions'], $save['recovered'] ?? [], (int) $save['now']);
        $rows[] = ['start' => hbHubMinerView($start), 'end' => hbHubMinerView($state), 'offline' => $replay['offline'], 'recovered' => $replay['recovered']];
        $saved = hbHubMinerEncode($state); // as the database keeps it
    }
    $out[$name] = $rows;
}
echo json_encode($out, JSON_THROW_ON_ERROR);
