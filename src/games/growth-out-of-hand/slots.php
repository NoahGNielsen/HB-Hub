<?php
// The JSON of the menu in Growth out of hand, for farm.js: the save slots, and a new game (what they do is in assets/php/games/farm/slots.php):
// - GET is what's in the slots, and whether they can start a new game in Free play: {"slots": [...], "isFreeOpen": bool} (hbHubFarmSlots() and
//   hbHubFarmIsFreeUnlocked()).
// - POST action=save puts the game in a slot, which is the one it saves itself in from then on. It's a save too (save.php): it takes the same tab, from and moves, and at, when the player pressed the
//   button (Unix ms), and does the moves first. Answers as a save does.
// - POST action=load (slot) and action=new (mode: story or free), with tab, put the slot's game or a new one in place of the one the player has. Answers with {"ok": true},
//   and the page has to be loaded again to get it.
// slot is 1 to HBHUB_FARM_SLOTS. Errors: 400 {"error": "badRequest"}, 404 {"error": "emptySlot"} for a load, 403 {"error": "freeLocked"} for a new game in
// Free play before it's unlocked, and 409 otherTab and 429 tooFast as in save.php.
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/session.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/access.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/farm/saveJson.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/farm/slots.php';
hbHubGamesJson($hbHubUser); // blocked in settings, or not open yet

$db = hbHubDatabase();
$userId = (int) $hbHubUser['userId'];
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    echo json_encode(['slots' => hbHubFarmSlots($db, $userId), 'isFreeOpen' => hbHubFarmIsFreeUnlocked($db, $userId)]);
    exit;
}
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    header('Allow: GET, POST');
    echo json_encode(['error' => 'methodNotAllowed']);
    exit;
}

$action = $_POST['action'] ?? null;
$slot = hbHubFarmSlotNumber($_POST['slot'] ?? null);
$tab = $_POST['tab'] ?? null;
$at = $_POST['at'] ?? null;
$mode = $_POST['mode'] ?? 'story'; // a page from before there was Free play doesn't say
$isRight = match ($action) {
    'save' => $slot !== null && is_string($at) && preg_match('/^\d{1,15}$/', $at) === 1,
    'load' => $slot !== null,
    'new' => in_array($mode, HBHUB_FARM_MODES, true),
    default => false,
};
if (!$isRight || !is_string($tab) || !preg_match(HBHUB_FARM_TAB_PATTERN, $tab)) {
    http_response_code(400);
    echo json_encode(['error' => 'badRequest']);
    exit;
}

if ($action === 'save') {
    hbHubFarmSaveJson($db, $userId, (int) $at, static function (array &$state) use ($db, $userId, $slot): ?string {
        $state['slot'] = $slot;
        hbHubFarmSlotSave($db, $userId, $state, $slot);
        return null;
    });
    exit;
}

$error = hbHubFarmReplace($db, $userId, $tab, $action === 'load' ? $slot : null, $action === 'new' ? $mode : 'story');
if ($error !== null) {
    http_response_code(['emptySlot' => 404, 'freeLocked' => 403][$error] ?? 409);
    echo json_encode(['error' => $error]);
    exit;
}
echo json_encode(['ok' => true]);
