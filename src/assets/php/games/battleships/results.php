<?php
require_once __DIR__ . '/../../userSettings.php';

function fleetResultsAvailable(PDO $db): bool
{
    $sql = $db->getAttribute(PDO::ATTR_DRIVER_NAME) === 'sqlite'
        ? "SELECT 1 FROM sqlite_master WHERE type='table' AND name='HBHub-BattleshipsResults'"
        : "SELECT 1 FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'HBHub-BattleshipsResults'";
    return (bool) $db->query($sql)->fetchColumn();
}

// Called while the room is locked, only on the transition to a finished game.
function fleetRecord(PDO $db, array $room, array $state, bool $conceded): void
{
    if ((int) $room['roomType'] === 3 || !$state['shots'][0] || !$state['shots'][1] || !fleetResultsAvailable($db)) {
        return;
    }
    $players = $db->prepare('SELECT s.userId, s.seatNumber, u.userSettings FROM `HBHub-BattleshipsSeats` s
        JOIN `HBHub-Users` u ON u.userId = s.userId WHERE roomId = ?');
    $players->execute([$room['roomId']]);
    $record = $db->prepare('INSERT INTO `HBHub-BattleshipsResults` (roomId,userId,roomView,playerWon,shots)
        VALUES (?, ?, ?, ?, ?)');
    foreach ($players->fetchAll() as $player) {
        if (hbHubLeaderboardsOn(hbHubUserSettings($player['userSettings']))) {
            $seat = (int) $player['seatNumber'];
            $record->execute([$room['roomId'], $player['userId'], $room['roomView'], (int) ($seat === $state['winner']),
                $conceded ? null : count($state['shots'][$seat])]);
        }
    }
}
