<?php
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/session.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/access.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/battleships/room.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/notifications.php';
hbHubGamesJson($hbHubUser);
header('Cache-Control: no-store');
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    exit;
}
$db = hbHubDatabase();
try {
    $data = json_decode(file_get_contents('php://input'), true);
    $db->beginTransaction();
    $reply = fleetRequest($db, (int) $hbHubUser['userId'], $hbHubUser['userName'], is_array($data) ? $data : []);
    $db->commit();
} catch (Throwable $e) {
    if ($db->inTransaction()) {
        $db->rollBack();
    }
    if (!$e instanceof DomainException) {
        error_log('Battleships: ' . $e->getMessage());
    }
    $reply = ['error' => $e instanceof DomainException ? $e->getMessage() : 'Game unavailable. Please try again.'];
}
echo json_encode($reply, JSON_INVALID_UTF8_SUBSTITUTE);
