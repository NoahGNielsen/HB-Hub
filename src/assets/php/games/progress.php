<?php
// What each game has saved about a player, and resetting it: the Games card on a user's admin panel (admin/user.php),
// one game at a time or all of them. The admin log (admin/log.php) gets the games' names from here too.
//
// EVERY GAME THAT SAVES SOMETHING ABOUT ONE PLAYER HAS TO BE HERE. A new game, or a new table for one that's here, goes
// in both HBHUB_GAME_PROGRESS (what the card says) and hbHubGameProgressRows() (the rows that are deleted).
//
// Not in here, as there's nothing of the player's own to reset on the server:
// - Solitaire and Doom, which only save in the player's browser.
// - The results of games against others (chess, Matador, UNO, Battleships, Doodle Chain): they're what happened in a
//   game other people were in too. Chips are changed under Casino on the same page.
//
// A game that's open while it's reset has to cope with its row being gone, and not save the old game over the new one:
// - Ore Mining Inc.'s next save makes a new game, which the page carries on from (hbHubMinerSync()).
// - Growth out of hand stops, as if it was opened in another tab (hbHubFarmSync()).
// - Pengeby is turned away when it saves a character that isn't the account's any more, and loads the page again
//   (hbHubPengebySave()).
// - Matador's game goes on without being saved (hbHubMatadorAutosave()).
// - The rest answer notFound for a game that's gone, like for one that was never theirs. A game of Snake or Tetris that's
//   made but not started yet has nothing in it, so it's left alone and the page can still play it.
require_once __DIR__ . '/../devSite.php';

// Key (the form's `game` field, and what the admin log keeps, so never change one) => its name, what a reset deletes,
// and 'isSave' when there's one saved game to show instead of how many games they've played
const HBHUB_GAME_PROGRESS = [
    'oreMiningInc' => ['name' => 'Ore Mining Inc.', 'isSave' => true,
        'deletes' => 'Their whole game and their Anomaly times. The parts they gave Project Starbound stay in it.'],
    'farm' => ['name' => 'Growth out of hand', 'isSave' => true, 'deletes' => 'Their whole farm, their save slots, their Global Collection, the offers they have up for others to take, with what\'s in them, and how far they\'ve read in its chat. The messages they wrote there stay.'],
    'pengeby' => ['name' => 'Pengeby', 'isSave' => true, 'deletes' => 'Their character, with its coins, things and house.'],
    'matador' => ['name' => 'Matador', 'isSave' => true,
        'deletes' => 'The game saved for them to continue. If it\'s being played right now, it goes on without being saved.'],
    'wordle' => ['name' => 'Wordle', 'isSave' => false,
        'deletes' => 'Their daily games, with their stats and streak, and their random words. Today\'s word stays, so they can\'t guess it twice.'],
    'minesweeper' => ['name' => 'Minesweeper', 'isSave' => false, 'deletes' => 'Every game, with their times.'],
    'sudoku' => ['name' => 'Sudoku', 'isSave' => false, 'deletes' => 'Every game, with their times.'],
    'colorConnect' => ['name' => 'Color Connect', 'isSave' => false, 'deletes' => 'Every game, with their times.'],
    'snake' => ['name' => 'Snake', 'isSave' => false, 'deletes' => 'Every game, with their scores.'],
    'tetris' => ['name' => 'Tetris', 'isSave' => false, 'deletes' => 'Every game, with their scores.'],
    'slope' => ['name' => 'Slope', 'isSave' => false,
        'deletes' => 'Every game, with their scores. The best score Slope itself shows is in their browser and stays.'],
];

/**
 * The user's rows for a game (a key of HBHUB_GAME_PROGRESS): a list of [the table and WHERE as SQL, its parameters,
 * which of them count as progress (SQL, or left out when they all do)]. A reset deletes them all, but the card only
 * shows the ones that count: some are made before anything has been played.
 *
 * The test sites (dev and dev2) have their own Ore Mining Inc. and Growth out of hand saves and only reset those, so trying this
 * out there never touches a real one. The live site resets both. Every other game is the same one everywhere.
 *
 * @return list<array{0: string, 1: list<int|string>, 2?: string}>
 */
function hbHubGameProgressRows(string $game, int $userId): array
{
    $isDev = hbHubIsDevSite();
    switch ($game) {
        case 'oreMiningInc':
            // The test copy first, like hbHubMinerSync() locks them, so the two never wait on each other
            // (saveTab is '' on the new game a reset on a test site leaves, until it's opened)
            $rows = [['`HBHub-MinerDevSaves` WHERE userId = ?', [$userId], "saveTab <> ''"]];
            return $isDev ? $rows : [...$rows,
                ['`HBHub-MinerSaves` WHERE userId = ?', [$userId]],
                ['`HBHub-MinerAnomalyTimes` WHERE timeUserId = ?', [$userId]]];
        case 'farm':
            // The farm first, as a trade locks it before it looks at the offers (hbHubFarmSync())
            $rows = [
                ['`HBHub-FarmDevSaves` WHERE userId = ?', [$userId]],
                ['`HBHub-FarmTrades` WHERE userId = ? AND tradeIsTest = 1', [$userId]],
                ['`HBHub-FarmSlots` WHERE userId = ? AND slotIsTest = 1', [$userId]],
                ['`HBHub-FarmCollections` WHERE userId = ? AND collectionIsTest = 1', [$userId]]];
            return $isDev ? $rows : [...$rows,
                ['`HBHub-FarmSaves` WHERE userId = ?', [$userId]],
                ['`HBHub-FarmTrades` WHERE userId = ? AND tradeIsTest = 0', [$userId]],
                ['`HBHub-FarmSlots` WHERE userId = ? AND slotIsTest = 0', [$userId]],
                ['`HBHub-FarmCollections` WHERE userId = ? AND collectionIsTest = 0', [$userId]],
                // The chat is the same one everywhere, so only the live site resets it. They start at its newest message the next time. Never
                // counted: everyone who has only opened the game has one
                ['`HBHub-FarmChatReads` WHERE userId = ?', [$userId], '0 = 1']];
        case 'pengeby':
            return [['`HBHub-PengebySaves` WHERE userId = ?', [$userId]]];
        case 'matador':
            return [['`HBHub-MatadorSaves` WHERE userId = ?', [$userId]]];
        case 'wordle':
            require_once __DIR__ . '/wordle/wordle.php'; // which day it is in Wordle
            return [
                ['`HBHub-WordleGames` WHERE userId = ? AND gameDate < ?', [$userId, hbHubWordleToday()]],
                ['`HBHub-WordleRandomGames` WHERE userId = ?', [$userId], "gameGuesses <> ''"], // made by opening the page
            ];
        case 'minesweeper':
            return [['`HBHub-MinesweeperGames` WHERE userId = ?', [$userId]]];
        case 'sudoku':
            return [['`HBHub-SudokuGames` WHERE userId = ?', [$userId]]];
        case 'colorConnect':
            return [['`HBHub-ColorConnectGames` WHERE userId = ?', [$userId]]];
        case 'snake':
            return [['`HBHub-SnakeGames` WHERE userId = ? AND gameStartTimestamp IS NOT NULL', [$userId]]];
        case 'tetris':
            return [['`HBHub-BlockfallGames` WHERE userId = ? AND gameStartTimestamp IS NOT NULL', [$userId]]]; // Tetris's old name
        case 'slope':
            // 0 is the next game, made by opening the page. It's deleted too, as it may be the one being played.
            return [['`HBHub-SlopeGames` WHERE userId = ?', [$userId], 'gameResult <> 0']]; // HBHUB_SLOPE_PLAYING
    }
    throw new InvalidArgumentException('No such game: ' . $game);
}

/**
 * How much a game (a key of HBHUB_GAME_PROGRESS) has saved about the user. 0 is nothing to reset.
 */
function hbHubGameProgressCount(PDO $db, string $game, int $userId): int
{
    $rows = hbHubGameProgressRows($game, $userId);
    // A player who hasn't opened Ore Mining Inc. on the test sites yet has no save there, but gets a copy of their real
    // one when they do (hbHubMinerSync()), so that's the progress they have. Only counted, never deleted from there.
    if ($game === 'oreMiningInc' && hbHubIsDevSite()) {
        $rows[] = ['`HBHub-MinerSaves` WHERE userId = ? AND NOT EXISTS (SELECT 1 FROM `HBHub-MinerDevSaves` WHERE userId = ?)', [$userId, $userId]];
    }
    $count = 0;
    foreach ($rows as $row) {
        $statement = $db->prepare('SELECT COUNT(*) FROM ' . $row[0] . (isset($row[2]) ? ' AND ' . $row[2] : ''));
        $statement->execute($row[1]);
        $count += (int) $statement->fetchColumn();
    }
    return $count;
}

/**
 * How much each game has saved about the user (hbHubGameProgressCount()), for every key of HBHUB_GAME_PROGRESS.
 *
 * @return array<string, int>
 */
function hbHubGameProgress(PDO $db, int $userId): array
{
    $saved = [];
    foreach (array_keys(HBHUB_GAME_PROGRESS) as $game) {
        $saved[$game] = hbHubGameProgressCount($db, $game, $userId);
    }
    return $saved;
}

/**
 * Resets the user's progress in $games (keys of HBHUB_GAME_PROGRESS), so each starts from nothing the next time they
 * play it. It can't be undone. Call it in a transaction, so they're all reset or none of them.
 *
 * @param list<string> $games
 * @return list<string> the ones that had something to reset
 */
function hbHubGameProgressReset(PDO $db, int $userId, array $games): array
{
    $reset = [];
    foreach ($games as $game) {
        if (hbHubGameProgressCount($db, $game, $userId) === 0) {
            continue;
        }
        foreach (hbHubGameProgressRows($game, $userId) as [$from, $params]) {
            $db->prepare('DELETE FROM ' . $from)->execute($params);
        }
        $reset[] = $game;

        // With no row, a test site copies the real save the next time the game is opened there (hbHubMinerSync()), so a
        // new game is put in its place. No tab has the id '', so a page that has the old one open stops.
        if ($game === 'oreMiningInc' && hbHubIsDevSite()) {
            require_once __DIR__ . '/spaceOreMiner/miner.php';
            $db->prepare('INSERT INTO `HBHub-MinerDevSaves` (userId, saveState, saveTab, saveStartTimestamp, saveUpdatedTimestamp)
                VALUES (?, ?, \'\', UTC_TIMESTAMP(), UTC_TIMESTAMP())')
                ->execute([$userId, hbHubMinerEncode(hbHubMinerNewState(hbHubMinerNow()))]);
        }
    }
    return $reset;
}
