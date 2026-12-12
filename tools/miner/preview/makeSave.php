<?php
// Writes save.json for the preview: a fresh save with the Milky Way bought, Geology to spend and a few drills and
// skill tree nodes, so the drill cards and the trees have something to show. Run by preview.sh.
$_SERVER['DOCUMENT_ROOT'] = __DIR__ . '/www';
require __DIR__ . '/www/assets/php/games/spaceOreMiner/miner.php';
$now = hbHubMinerNow();
$state = hbHubMinerNewState($now);
$state['strangeEarned'] = 1000;
$state['darkEarned'] = 1000;
$state['warps'] = 3;
$state['crunches'] = 1; // so the Strange Matter view and its skill tree are open
$state['milkyWay'] = ['planets' => ['earth' => ['depth' => 40, 'currency' => 5e6, 'earned' => 1e7, 'clicks' => 500,
    'drills' => ['auger' => 30, 'rig' => 12], 'unlocked' => ['auger', 'rig'],
    'tree' => ['auger' => ['cap1', 'speed1', 'click1', 'cheap1', 'speed2', 'click2', 'ability'], 'rig' => ['cap1']]]],
    'electrons' => [], 'abilities' => []];
$state = hbHubMinerNormalize($state, $now);
file_put_contents(__DIR__ . '/save.json', hbHubMinerEncode($state));
echo "save.json written\n";
