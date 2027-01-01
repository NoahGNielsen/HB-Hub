<?php
// Growth out of hand's JSON, for farm.js (the page around it is index.php). POST only:
//   action=sync, tab (the page's own random id, 32 hex characters), claim=1 on the page's first save (it takes the game
//   over from any other tab, and makes a new game for someone who has none), from (when the first of the moves was, Unix
//   ms) and moves (a JSON list of what the player did since the last save, each as a short list with the ms since the one
//   before at its end, like ["h", 12, 1234]; see pack() in farmRules.js and hbHubFarmReplay() in
//   assets/php/games/farm/farm.php).
// Plays the moves on the saved game and answers with {"state": the game, "now": the server's time in Unix ms, "rules":
// hbHubFarmRulesId(), so a page from before an update knows it has to load again, "trades": the player's own offers that are over now,
// with what came of them put in the game (hbHubFarmTradesDone() in assets/php/games/farm/trade.php)}. Moves that
// couldn't have happened, or are already saved, just don't count: the page carries on from the game it gets back. Errors:
// - 409 {"error": "otherTab"}: the game has been opened in another tab since. Nothing is saved.
// - 429 {"error": "tooFast"}: more saves than HBHUB_FARM_SAVES_MAX in HBHUB_FARM_SAVES_SECONDS, far more than the page ever
//   sends. Nothing is saved; the page keeps the moves and sends them again with its next save.
// - 400 {"error": "badRequest"}: no such action, a bad tab id or time, or moves that aren't a JSON list.
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/session.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/access.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/farm/saveJson.php';
hbHubGamesJson($hbHubUser); // blocked in settings, or not open yet

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    header('Allow: POST');
    echo json_encode(['error' => 'methodNotAllowed']);
    exit;
}

if (($_POST['action'] ?? null) !== 'sync') {
    http_response_code(400);
    echo json_encode(['error' => 'badRequest']);
    exit;
}
hbHubFarmSaveJson(hbHubDatabase(), (int) $hbHubUser['userId']);
