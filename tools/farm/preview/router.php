<?php
// The preview's router for PHP's own web server (started by preview.sh): draws the real Unit 01 page from www/ (a copy of
// src/ with the login and database swapped for stand-ins) and serves everything else as files. Nothing reaches the real
// site or its database. The saves are played by the real rules and kept in save.json (made the first time, delete it to
// start over), the way hbHubFarmSync() does it, so the game can also be closed, opened again and opened in two tabs.
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
$_SERVER['DOCUMENT_ROOT'] = __DIR__ . '/www';

if (rtrim($path, '/') === '/games/unit-01') {
    require __DIR__ . '/www/games/unit-01/index.php';
    return true;
}
if ($path === '/games/unit-01/save') {
    require __DIR__ . '/www/assets/php/games/farm/farm.php';
    header('Content-Type: application/json');
    $file = __DIR__ . '/save.json';
    $save = is_file($file) ? json_decode(file_get_contents($file), true) : ['state' => hbHubFarmView(hbHubFarmNewState(random_int(0, 0xFFFFFFFF), hbHubFarmNow()))];
    if (($_POST['claim'] ?? null) !== '1' && ($save['tab'] ?? null) !== $_POST['tab']) {
        http_response_code(409);
        echo json_encode(['error' => 'otherTab']);
        return true;
    }
    $state = hbHubFarmNormalize(json_decode(json_encode($save['state']), true));
    hbHubFarmReplay($state, (int) $_POST['from'], json_decode($_POST['moves'], true), hbHubFarmNow());
    file_put_contents($file, json_encode(['tab' => $_POST['tab'], 'state' => hbHubFarmView($state)]));
    echo json_encode(['state' => hbHubFarmView($state), 'now' => hbHubFarmNow()]);
    return true;
}
if (is_file(__DIR__ . '/www' . $path) && !str_ends_with($path, '.php')) {
    return false; // the file itself
}
header('Content-Type: application/json');
echo '{}'; // the nav bar's polling and the like
return true;
