<?php
// Slope's JSON, for the page (assets/js/slope.js). POST only, with action= (and game=, the id, for finish). What's
// checked and why is in assets/php/games/slope/slope.php.
//   new: the next game, for when the page's own is gone (another tab opened Slope): {"game": id}
//   finish, score (the points the game saved when the ball died): {"game": id, "result": 1 or 2, "score": points,
//     "next": {"game": id}}. Result 2 is "too fast", which only counts as played.
// Errors:
// - 400 {"error": "badRequest"}: no such action, no game id, or no score.
// - 404 {"error": "notFound"}: not one of the user's games (or deleted, as another tab opened Slope).
// - 409 {"error": "gameOver"}: reported already.
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/session.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/access.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/slope/slope.php';
hbHubGamesJson($hbHubUser); // the JSON headers, and blocked in settings or not open yet

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    header('Allow: POST');
    echo json_encode(['error' => 'methodNotAllowed']);
    exit;
}

$db = hbHubDatabase();
$userId = (int) $hbHubUser['userId'];
$action = $_POST['action'] ?? null;
$gameId = filter_var($_POST['game'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);

if ($action === 'new') {
    $view = hbHubSlopeNew($db, $userId, false); // the other tab's game stays
} elseif ($action === 'finish' && $gameId !== false) {
    $view = hbHubSlopeFinish($db, $userId, $gameId, $_POST['score'] ?? null);
} else {
    $view = 'badRequest';
}

if (is_string($view)) {
    http_response_code(match ($view) {
        'notFound' => 404,
        'gameOver' => 409,
        default => 400,
    });
    echo json_encode(['error' => $view]);
    exit;
}
echo json_encode($view);
