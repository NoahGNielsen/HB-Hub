<?php
// Tetris Climb's JSON, for climbGame.js (the page around it is game.php). Only for the user's own game:
// - GET ?room=id is the game as the user sees it (hbHubClimbView() in assets/php/games/climb/game.php). With copy=1 it
//   has the server's copy of their own well too, which a page that has just been opened carries on from.
// - POST room=id&action=... does something, and answers with the game the same way, plus "error" (a message to show) when
//   it couldn't be done. The actions:
//     report (round, ticks, first, inputs, check): how far the user's own game has got (hbHubClimbReport()). The answer
//       has their next pieces, the rubble on its way to them, and the server's copy when the page has to take that
//     start, addBot (level: 1-3), removeBot (seat) and settings (minutes), for the host between rounds
//     spectators (on or off), for the host at any time (assets/php/games/spectators.php)
//     leave: answers {"left": true}
//   Between rounds the answer also has "records" (hbHubClimbRecords()), and always when copy=1 or a round has just begun.
// - GET ?watch=code is the game for someone watching. Answers 404 with {"error": "notWatchable"} when it can't be.
// About every 15 seconds navUpdates.js sends the nav bar's request along (?nav=), answered in "nav".
// Errors: 404 {"error": "notSeated"} when it isn't (or no longer) the user's game, 400 {"error": "unknownAction"}.
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/session.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/navUpdates.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/access.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/climb/room.php';
hbHubGamesJson($hbHubUser); // blocked in settings, or not open yet

$isPost = $_SERVER['REQUEST_METHOD'] === 'POST';
if (!$isPost && $_SERVER['REQUEST_METHOD'] !== 'GET') {
    http_response_code(405);
    header('Allow: GET, POST');
    echo json_encode(['error' => 'methodNotAllowed']);
    exit;
}
$db = hbHubDatabase();
$userId = (int) $hbHubUser['userId'];
$input = $isPost ? $_POST : $_GET;

$seat = hbHubClimbUserSeat($db, $userId);
$isWatching = !$isPost && isset($input['watch']);
if ($isWatching) {
    $watched = $seat === null ? hbHubClimbWatchedRoom($db, $input['watch']) : null;
    if ($watched === null) {
        hbHubGamesNotWatchable();
    }
    $roomId = $watched['roomId'];
} elseif ($seat === null || ($input['room'] ?? null) !== (string) $seat['roomId']) {
    http_response_code(404);
    echo json_encode(['error' => 'notSeated']);
    exit;
} else {
    $roomId = $seat['roomId'];
    hbHubClimbTouchSeat($db, $userId);
}
$viewerId = $isWatching ? HBHUB_GAMES_SPECTATOR_ID : $userId;

$action = $isPost ? ($input['action'] ?? '') : null;
if ($action === 'leave') {
    hbHubClimbLeave($db, $userId);
    echo json_encode(['left' => true]);
    exit;
}

$needsCopy = ($input['copy'] ?? null) === '1';
$host = static fn(callable $do): callable => static fn(array &$room, array &$seats, int $now): ?string
    => $do($room['state'], $room['roomHostUserId'] === $userId, $now);
$do = match ($action) {
    null => null,
    'report' => static function (array &$room, array &$seats, int $now) use ($input, $userId, &$needsCopy): ?string {
        // A report from an earlier round says nothing about this one: the page is only told where this one is
        if (($input['round'] ?? null) !== (string) ($room['state']['game']['id'] ?? 0)) {
            $needsCopy = true;
        } elseif (hbHubClimbReport($room['state'], $userId, $input['ticks'] ?? null, $input['first'] ?? null,
            $input['inputs'] ?? null, $input['check'] ?? null, $now)) {
            $needsCopy = true;
        }
        return null;
    },
    'start' => $host(static fn(array &$state, bool $isHost, int $now): ?string => hbHubClimbStart($state, $isHost, $now)),
    'addBot' => $host(static fn(array &$state, bool $isHost): ?string => hbHubClimbAddBot($state, $isHost, $input['level'] ?? null)),
    'removeBot' => $host(static fn(array &$state, bool $isHost): ?string => hbHubClimbRemoveBot($state, $isHost, $input['seat'] ?? null)),
    'settings' => $host(static fn(array &$state, bool $isHost): ?string => hbHubClimbChangeSettings($state, $isHost, $input['minutes'] ?? null)),
    'spectators' => $host(static fn(array &$state, bool $isHost): ?string => hbHubGamesSetSpectators($state, $isHost, $input['spectators'] ?? null)),
    default => false,
};
if ($do === false) {
    http_response_code(400);
    echo json_encode(['error' => 'unknownAction']);
    exit;
}

$view = static function (array &$room, array $seats, mixed $error, int $now) use ($db, $viewerId, &$needsCopy): array {
    $state = &$room['state'];
    $people = hbHubClimbPeople($db, [...array_column($state['players'], 'userId'), ...array_column($state['game']['players'] ?? [], 'userId')]);
    $away = array_column(array_filter($seats, static fn(array $seat): bool => $seat['idleSeconds'] >= HBHUB_CLIMB_AWAY_SECONDS), 'userId');
    $answer = ['room' => ['id' => $room['roomId'], 'name' => $room['roomName'], 'code' => $room['roomCode']]]
        + hbHubClimbView($state, $people, $away, $viewerId, $room['roomHostUserId'], $needsCopy, $now);
    if ($needsCopy || $state['phase'] !== 'playing') {
        $answer['records'] = hbHubClimbRecords($db, $viewerId, $state['settings']['minutes']);
    }
    return is_string($error) ? $answer + ['error' => $error] : $answer;
};

// Just looking only locks the room when there's something to move on, or when the user is in the round themselves (an
// attack they're told about is counted, see hbHubClimbView())
$answer = null;
if ($do === null) {
    $room = hbHubClimbRoom($db, $roomId);
    $seats = $room !== null ? hbHubClimbSeats($db, $roomId) : [];
    if ($room !== null && !hbHubClimbNeedsPlay($room, $seats)
        && ($isWatching || $room['state']['phase'] !== 'playing' || hbHubClimbIndexOfUser($room['state'], $userId) === null)) {
        $answer = $view($room, $seats, null, hbHubClimbNowMs());
    }
}
if ($answer === null) {
    $played = hbHubClimbPlay($db, $roomId, $do, $view);
    $room = $played[0] ?? null;
    $seats = $played[1] ?? [];
    $answer = $played[3] ?? null;
}
if ($isWatching && ($room === null || !hbHubGamesSpectatorsOn($room['state']))) {
    hbHubGamesNotWatchable(); // the game is gone, or the host has just turned spectators off
}
if (!$isWatching && ($room === null || !in_array($userId, array_column($seats, 'userId'), true))) {
    http_response_code(404);
    echo json_encode(['error' => 'notSeated']);
    exit;
}

$nav = hbHubNavRide($db, $hbHubUser);
echo json_encode($answer + ($nav !== null ? ['nav' => $nav] : []), JSON_INVALID_UTF8_SUBSTITUTE);
