<?php
// The JSON of trading in Growth out of hand, for farmTrade.js and farm.js (the rules and what's saved are in assets/php/games/farm/trade.php):
// - GET ?v=version is the offers: {"v": version, "offers": [...], "people": [...], "isDone": bool} (hbHubFarmTradeOffers(), hbHubFarmTradePeople(),
//   and isDone from hbHubFarmTradeNews()). When it's still that version it's just {"v": version, "same": true}. Asked every few seconds while
//   the offers are shown. With ?nav= the answer has "nav" too (hbHubNavRide()).
// - POST does something with them. It's a save too (save.php), as it changes the game: it takes the same tab, from and moves, and at, when the player
//   pressed the button (Unix ms), and does the moves first. Then action=make (gives and wants: JSON of item => how many, to: a user's id, or
//   empty for anyone), action=take or action=cancel (trade: its id). Answers with {"state", "now", "rules"} as a save does, and
//   with "error" (a message to show) when the trade couldn't be done; the moves are saved all the same. The errors a save has
//   (409 otherTab, 429 tooFast, 400 badRequest) are the same here.
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/session.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/navUpdates.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/access.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/farm/saveJson.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/farm/chat.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/farm/trade.php';
hbHubGamesJson($hbHubUser); // blocked in settings, or not open yet

$db = hbHubDatabase();
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $trades = [
        'offers' => hbHubFarmTradeOffers($db, $hbHubUser),
        'people' => hbHubFarmTradePeople($db, $hbHubUser),
        'isDone' => hbHubFarmTradeNews($db, $hbHubUser)['isDone'],
    ];
    $version = md5(json_encode($trades, JSON_INVALID_UTF8_SUBSTITUTE));
    $response = ($_GET['v'] ?? null) === $version ? ['v' => $version, 'same' => true] : ['v' => $version] + $trades;
    $nav = hbHubNavRide($db, $hbHubUser);
    if ($nav !== null) {
        $response['nav'] = $nav;
    }
    echo json_encode($response, JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    header('Allow: GET, POST');
    echo json_encode(['error' => 'methodNotAllowed']);
    exit;
}

$trade = match ($_POST['action'] ?? null) {
    'make' => static fn (array &$state): ?string => hbHubFarmTradeMake($db, $hbHubUser, $state, $_POST['gives'] ?? null, $_POST['wants'] ?? null, $_POST['to'] ?? ''),
    'take' => static fn (array &$state): ?string => hbHubFarmTradeTake($db, $hbHubUser, $state, $_POST['trade'] ?? null),
    'cancel' => static fn (array &$state): ?string => hbHubFarmTradeCancel($db, $hbHubUser, $state, $_POST['trade'] ?? null),
    default => null,
};
$at = $_POST['at'] ?? null;
if ($trade === null || !is_string($at) || !preg_match('/^\d{1,15}$/', $at)) {
    http_response_code(400);
    echo json_encode(['error' => 'badRequest']);
    exit;
}
hbHubFarmSaveJson($db, (int) $hbHubUser['userId'], (int) $at, $trade);
