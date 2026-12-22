<?php
// The Tetris Climb lobby's list, for climbLobby.js, which asks every few seconds: /games/tetris/climb/lobby is {"rooms":
// the public games that can be joined, "seat": the room id of the user's own game or null, "watch": the public games
// being played that can be watched, for lobbyWatch.js}. Every visit also tidies up a few games nobody has open anymore.
// About every 15 seconds navUpdates.js sends the nav bar's request along (?nav=), answered in "nav" too.
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/session.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/navUpdates.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/access.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/climb/room.php';
hbHubGamesJson($hbHubUser); // blocked in settings, or not open yet

$db = hbHubDatabase();
hbHubClimbSweep($db);

echo json_encode([
    'rooms' => hbHubClimbPublicRooms($db),
    'watch' => hbHubClimbWatchRooms($db),
    'seat' => hbHubClimbUserSeat($db, (int) $hbHubUser['userId'])['roomId'] ?? null,
] + array_filter(['nav' => hbHubNavRide($db, $hbHubUser)]), JSON_INVALID_UTF8_SUBSTITUTE);
