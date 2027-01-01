<?php
// The JSON of the Global Collection on Growth out of hand's start screen, for farm.js. GET only: {"stickers": ["corn.tasty", ...], "parts": ["genes", ...]},
// the stickers of all the player's farms, also the ones that are gone, and the parts of the book they know about besides the crops
// (hbHubFarmCollection() in assets/php/games/farm/collection.php). Nothing can be put in it from here: the saves do that.
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/session.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/access.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/farm/farm.php';
hbHubGamesJson($hbHubUser); // blocked in settings, or not open yet

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    http_response_code(405);
    header('Allow: GET');
    echo json_encode(['error' => 'methodNotAllowed']);
    exit;
}

echo json_encode(hbHubFarmCollection(hbHubDatabase(), (int) $hbHubUser['userId']));
