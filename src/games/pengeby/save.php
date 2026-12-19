<?php
// Pengeby's save, for assets/js/pengebyFrame.js (in the game's frame, games/pengeby/play). POST only:
//   action=save, user (the game's whole `user` object as JSON, exactly what it wrote to localStorage on pengeby.dk),
//   made (which saved character the page has: data-made from the page, or "made" from its last save; empty for none).
// Puts it in place of the saved one (assets/php/games/pengeby/pengeby.php says more) and answers
// {"saved": true, "made": "..."}.
// Errors:
// - 400 {"error": "badRequest"}: no such action, or user isn't a JSON object, or is bigger than
//   HBHUB_PENGEBY_SAVE_MAX_BYTES. Nothing is saved.
// - 409 {"error": "reset"}: the account's character isn't the page's any more, as a site admin reset it. Nothing is saved.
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

$made = hbHubPengebySave(hbHubDatabase(), (int) $hbHubUser['userId'], $save, is_string($_POST['made'] ?? null) ? $_POST['made'] : '');
if ($made === null) {
    http_response_code(409);
    echo json_encode(['error' => 'reset']);
    exit;
}
echo json_encode(['saved' => true, 'made' => $made]);
