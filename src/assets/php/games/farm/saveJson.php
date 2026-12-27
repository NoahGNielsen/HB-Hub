<?php
// What games/growth-out-of-hand/save.php, trade.php and slots.php have in common: they are sent the moves the player has done since the last save, and
// answer with the game. A trade is a save with something more to do in it, so it always works on what the player has right now.
declare(strict_types=1);

require_once __DIR__ . '/farm.php';

/**
 * Saves the moves in the POST (tab, claim, from and moves, see save.php) for the user and answers with JSON: {"state", "now", "rules", "trades"}, or the
 * error. $trade is what a trade does to the game after them, at $at (Unix ms), and gives back null or why it couldn't: then the answer has that in "error".
 *
 * @param ?callable(array): ?string $trade takes the game by reference
 */
function hbHubFarmSaveJson(PDO $db, int $userId, int $at = 0, ?callable $trade = null): void
{
    $tab = $_POST['tab'] ?? null;
    $from = $_POST['from'] ?? null;
    $moves = json_decode(is_string($_POST['moves'] ?? null) ? $_POST['moves'] : '[]', true, 8);
    if (!is_string($tab) || !preg_match(HBHUB_FARM_TAB_PATTERN, $tab)
        || !is_string($from) || !preg_match('/^\d{1,15}$/', $from) || !is_array($moves) || !array_is_list($moves)) {
        http_response_code(400);
        echo json_encode(['error' => 'badRequest']);
        return;
    }

    // Playing 2 hours of a big farm with every drone can take longer than PHP's usual 30 seconds, and a save that's stopped
    // halfway would be tried again and stopped every time
    set_time_limit(120);
    $claim = $trade === null && ($_POST['claim'] ?? null) === '1';
    $result = hbHubFarmSync($db, $userId, $tab, $claim, (int) $from, $moves, $at, $trade);
    if ($result === 'otherTab') {
        http_response_code(409);
        echo json_encode(['error' => 'otherTab']);
        return;
    }
    if ($result === 'tooFast') {
        http_response_code(429);
        header('Retry-After: ' . HBHUB_FARM_SAVES_SECONDS);
        echo json_encode(['error' => 'tooFast']);
        return;
    }

    echo json_encode($result + ['rules' => hbHubFarmRulesId()]);
}
