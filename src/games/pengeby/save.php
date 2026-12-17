<?php
// Pengeby's save, for assets/js/pengebyFrame.js (in the game's frame, games/pengeby/play). POST only:
//   action=save, user (the game's whole `user` object as JSON, exactly what it wrote to localStorage on pengeby.dk),
//   had=1 when the page already had a saved character (it came with the page, or was saved since).
// Puts it in place of the saved one (assets/php/games/pengeby/pengeby.php says more) and answers {"saved": true}.
// Errors:
// - 400 {"error": "badRequest"}: no such action, or user isn't a JSON object, or is bigger than
//   HBHUB_PENGEBY_SAVE_MAX_BYTES. Nothing is saved.
// - 409 {"error": "reset"}: had=1, but there's no character any more, as a site admin reset it. Nothing is saved.
// - 403 {"error": "blocked"} / {"error": "closed"}: Games is blocked for the user or not open (hbHubGamesJson()).
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/session.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/access.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/pengeby/pengeby.php';
hbHubGamesJson($hbHubUser); // blocked in settings, or not open yet

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    header('Allow: POST');
    echo json_encode(['error' => 'methodNotAllowed']);
    exit;
}

$save = $_POST['user'] ?? null;
if (($_POST['action'] ?? null) !== 'save' || !is_string($save) || !hbHubPengebyIsSave($save)) {
    http_response_code(400);
    echo json_encode(['error' => 'badRequest']);
    exit;
}

if (!hbHubPengebySave(hbHubDatabase(), (int) $hbHubUser['userId'], $save, ($_POST['had'] ?? null) === '1')) {
    http_response_code(409);
    echo json_encode(['error' => 'reset']);
    exit;
}
echo json_encode(['saved' => true]);
