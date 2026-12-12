<?php
// The preview's router for PHP's own web server (preview.sh starts it in Docker). It draws the real Ore Mining Inc. page
// from www/ (a copy of src/ with the login and database swapped for stand-ins, see preview.sh), answers its saves from
// save.json with the real replay (hbHubMinerReplay()), and serves everything else as files. Nothing reaches the real
// site or its database.

$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
$_SERVER['DOCUMENT_ROOT'] = __DIR__ . '/www';

if ($path === '/games/ore-mining-inc/save') {
    require __DIR__ . '/www/assets/php/games/spaceOreMiner/miner.php';
    header('Content-Type: application/json');
    $now = hbHubMinerNow();
    $file = __DIR__ . '/save.json';
    $state = hbHubMinerNormalize(json_decode(file_get_contents($file), true, 64), $now);
    $actions = json_decode($_POST['actions'] ?? '[]', true, 8) ?: [];
    $replay = hbHubMinerReplay($state, $actions, [], $now, false, false);
    file_put_contents($file, hbHubMinerEncode($state));
    echo json_encode(['state' => hbHubMinerView($state), 'now' => $now, 'offline' => $replay['offline'], 'recovered' => $replay['recovered']]);
    return true;
}
if ($path === '/games/ore-mining-inc/' || $path === '/games/ore-mining-inc') {
    require __DIR__ . '/www/games/spaceOreMiner/index.php';
    return true;
}
if (is_file(__DIR__ . '/www' . $path)) {
    return false; // the file itself
}
header('Content-Type: application/json');
echo '{}'; // the nav bar's polling, crash reports and the like
return true;
