<?php
// How rounds of Tetris Climb ended (HBHub-ClimbResults): one row per person per round, stored once it's over (from
// room.php, in hbHubClimbPlay()'s transaction). Bots get none, and a round with a bot in it is practice: it's stored
// with gameBots above 0, and left out of the records and the leaderboard (games/tetris/climb/leaderboard.php). Every
// length of round has its own records, as there's more time to climb in a longer one.
require_once __DIR__ . '/../../database.php';
require_once __DIR__ . '/../../userSettings.php'; // whether it counts on the leaderboard
require_once __DIR__ . '/game.php';

const HBHUB_CLIMB_RESULTS = ['top' => 0, 'time' => 1, 'gone' => 2, 'left' => 2]; // playerResult, by the player's status
const HBHUB_CLIMB_RESULT_LEFT = 2;
const HBHUB_CLIMB_STATUS_BANNED = 4; // userStatus in HBHub-Users

/**
 * Stores how the room's round ended, once (it marks the round as recorded). Accounts that are gone are left out.
 */
function hbHubClimbRecordResults(PDO $db, array &$room): void
{
    if ($room['state']['phase'] !== 'ended' || $room['state']['game'] === null || $room['state']['game']['recorded']) {
        return;
    }
    $game = &$room['state']['game'];
    $game['recorded'] = true;

    $bots = count(array_filter(array_column($game['players'], 'bot')));
    $statement = $db->prepare('INSERT INTO `HBHub-ClimbResults`
            (roomId, roomType, userId, playerResult, playerPlace, playerHeight, playerLines, playerSent, playerBlocked, playerKos,
             playerMs, gamePlayers, gameBots, gameMinutes, resultLeaderboard, resultTimestamp)
        SELECT ?, ?, userId, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ' . hbHubLeaderboardsOnSql() . ', UTC_TIMESTAMP()
        FROM `HBHub-Users` WHERE userId = ?');
    foreach ($game['players'] as $player) {
        if ($player['userId'] === null) {
            continue;
        }
        $g = $player['g'];
        $statement->execute([$room['roomId'], $room['roomType'], HBHUB_CLIMB_RESULTS[$player['status']] ?? 0, $player['place'],
            $g['top'], $g['lines'], $g['sent'], $g['blocked'], $player['kos'], $g['ticks'] * HBHUB_BLOCKFALL_TICK_MS,
            count($game['players']), $bots, intdiv($game['limit'], HBHUB_CLIMB_MINUTE_TICKS), $player['userId']]);
    }
}

/**
 * The records for a round of $minutes, in centimetres: the user's own, and the highest of everyone on the leaderboard with
 * who has it (null before the first).
 *
 * @return array{you: int, best: ?array{name: string, height: int}}
 */
function hbHubClimbRecords(PDO $db, int $userId, int $minutes): array
{
    $statement = $db->prepare('SELECT COALESCE(MAX(playerHeight), 0) FROM `HBHub-ClimbResults`
        WHERE userId = ? AND gameMinutes = ? AND gameBots = 0');
    $statement->execute([$userId, $minutes]);
    $own = (int) $statement->fetchColumn();

    $statement = $db->prepare('SELECT u.userName, r.playerHeight FROM `HBHub-ClimbResults` r
        JOIN `HBHub-Users` u ON u.userId = r.userId
        WHERE r.gameMinutes = ? AND r.gameBots = 0 AND r.resultLeaderboard = 1 AND r.playerHeight > 0
            AND u.userStatus IS NOT NULL AND u.userStatus <> ?
        ORDER BY r.playerHeight DESC, r.resultId LIMIT 1');
    $statement->execute([$minutes, HBHUB_CLIMB_STATUS_BANNED]);
    $best = $statement->fetch();
    return ['you' => $own, 'best' => $best !== false ? ['name' => $best['userName'], 'height' => (int) $best['playerHeight']] : null];
}
