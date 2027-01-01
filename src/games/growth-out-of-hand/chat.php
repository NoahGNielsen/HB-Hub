<?php
// The JSON of Growth out of hand's chat, for farmChat.js (the panel is in index.php, and what's saved and who sees what is
// in assets/php/games/farm/chat.php):
// - GET ?v=version is the chat: {"v": version, "messages": [...], "mentions": [...], "offers": [...]} (hbHubFarmChat(), and the trade offers
//   that are up now, which are shown among the messages: hbHubFarmTradeOffers()). When it's still that version it's just {"v": version, "same": true}. The page asks every 3 seconds while the chat is open, or every 10 when nobody writes. About every 15
//   seconds navUpdates.js sends the nav bar's request along (?nav=), and then either answer has "nav" too (hbHubNavRide()).
//   With read=1 (the chat is in view) its newest message is remembered as read (hbHubFarmChatMarkRead()), also when it's the same.
// - POST action=read (message: an id, or 0) is sent when the game is opened by someone with nothing remembered yet, who then starts at the
//   newest message, or at the one their browser remembered from before the server did. It answers {"ok": true}.
// - POST action=say (text) writes in it, and action=delete (message: its id) deletes a message. Both answer with the chat, and
//   with "error" (a message to show) when it couldn't be done. Any other action is a 400 {"error": "badRequest"}.
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/session.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/navUpdates.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/access.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/farm/chat.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/farm/trade.php';
hbHubGamesJson($hbHubUser); // blocked in settings, or not open yet

$isPost = $_SERVER['REQUEST_METHOD'] === 'POST';
if (!$isPost && $_SERVER['REQUEST_METHOD'] !== 'GET') {
    http_response_code(405);
    header('Allow: GET, POST');
    echo json_encode(['error' => 'methodNotAllowed']);
    exit;
}

$db = hbHubDatabase();
$error = null;
if ($isPost) {
    $action = $_POST['action'] ?? null;
    if ($action === 'say') {
        $error = hbHubFarmSay($db, $hbHubUser, $_POST['text'] ?? null);
    } elseif ($action === 'delete') {
        $error = hbHubFarmChatDelete($db, $hbHubUser, $_POST['message'] ?? null);
    } elseif ($action === 'read' && is_string($_POST['message'] ?? null) && preg_match('/^\d{1,10}$/', $_POST['message'])) {
        hbHubFarmChatMarkRead($db, (int) $hbHubUser['userId'], (int) $_POST['message']);
        echo json_encode(['ok' => true]);
        exit;
    } else {
        http_response_code(400);
        echo json_encode(['error' => 'badRequest']);
        exit;
    }
}

$chat = hbHubFarmChat($db, $hbHubUser) + ['offers' => hbHubFarmTradeOffers($db, $hbHubUser)];
if (($_REQUEST['read'] ?? null) === '1') {
    hbHubFarmChatMarkRead($db, (int) $hbHubUser['userId'], max([0, ...array_column($chat['messages'], 'id')]));
}
$version = md5(json_encode($chat, JSON_INVALID_UTF8_SUBSTITUTE));
$response = !$isPost && ($_GET['v'] ?? null) === $version ? ['v' => $version, 'same' => true] : ['v' => $version] + $chat;
if ($error !== null) {
    $response['error'] = $error;
}
$nav = hbHubNavRide($db, $hbHubUser);
if ($nav !== null) {
    $response['nav'] = $nav;
}
echo json_encode($response, JSON_INVALID_UTF8_SUBSTITUTE);
