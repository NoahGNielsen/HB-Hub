<?php
// The 3-hour tasks: every 3 hours (a "round", from midnight Danish time: 0-3, 3-6, ... 21-24) everyone gets the same 4
// tasks, one of each kind: something in the casino, a game to play alone, a game to play with others, and something in
// the chat. Each one done gives chips (collected by hand, with Collect), and collecting all of a round's tasks adds
// HBHUB_TASKS_BONUS_CHIPS on top. A task only counts what was done during its round, and has to be collected before the
// round ends: the next round brings new tasks, and what wasn't collected is gone.
//
// Nothing is tracked for the tasks: a task's progress is counted from what the site stores anyway (the casino's rounds
// and spins, the games' results, the chat's messages and reactions) since the round started, so no game needs to know
// about them. Only collecting is stored, one row per task in HBHub-TaskClaims (and one, HBHUB_TASKS_BONUS_KEY, for the
// bonus), which also stops a task being collected twice. The chips go through hbHubCasinoChange() like every other
// change (transactionReason HBHUB_TASKS_REASON / HBHUB_TASKS_REASON_BONUS, no transactionGame, so they never count on
// the leaderboards).
//
// Which tasks a round has isn't stored either: it's worked out from the round's number (hbHubTasksPick()), so every
// page and every request agrees, and the next round can be shown before it starts. Each kind goes through its whole
// pool, in an order shuffled from the round number, before a task comes back.
//
// Like the daily chips, the chips are per person, not per account (personAccounts.php): once one of someone's accounts
// has collected a task in a round, their other accounts only get HBHUB_CASINO_DAILY_ALT_PERCENT of it.
//
// They're part of the casino, as they give chips: only for people who can use it (casino/access.php). The game tasks
// are left out for someone the Games section isn't open to (games_access in the config), and the bonus is then for
// the tasks they have.
//
// Used by casino/tasks.php (the page), casino/index.php (the box at the top), casino/task-chips.php (collecting),
// navPanel.php and navUpdates.php (the number on Tasks in the side bar, "tasks" in the nav polling: just the number,
// hbHubTasksReadyCount(), unless the page shows the tasks). tasks.js shows it.
require_once __DIR__ . '/access.php';
require_once __DIR__ . '/wallet.php';
require_once __DIR__ . '/../games/access.php';
require_once __DIR__ . '/../personAccounts.php';

const HBHUB_TASKS_ROUND_HOURS = 3; // how long a round is; 24 must divide by it
const HBHUB_TASKS_BONUS_CHIPS = 750; // for collecting every task of a round
const HBHUB_TASKS_BONUS_KEY = 'allDone'; // claimTask of the bonus in HBHub-TaskClaims
const HBHUB_TASKS_REASON = 'task'; // transactionReason in HBHub-CasinoTransactions, transactionReference is the claimId
const HBHUB_TASKS_REASON_BONUS = 'taskBonus';
const HBHUB_TASKS_PAGE = '/casino/tasks';

// The kinds, in the order a round shows them, with the word on each task
const HBHUB_TASKS_KINDS = [
    'casino' => 'Casino',
    'solo' => 'Solo',
    'multi' => 'Multiplayer',
    'chat' => 'Chat',
];

// Every task. kind is which pool it's in; goal how much is needed (minutes for the ones counted in time); chips what it
// gives; link where to do it. sql counts the progress: a number, from rows of the user (the first ?) since the round
// started (the second ?, how many seconds ago that was), repeated in that order for each pair of ? in it. The tables
// in UTC compare with UTC_TIMESTAMP(), the chat's (stored in the database's own time) with NOW().
// A new task only needs adding here. Keep the keys: they're stored in HBHub-TaskClaims.
const HBHUB_TASKS = [
    // The casino
    'blackjackHands' => [
        'kind' => 'casino', 'title' => 'Play 10 hands of Blackjack', 'goal' => 10, 'chips' => 400, 'link' => '/casino/blackjack/',
        'sql' => 'SELECT COUNT(*) FROM `HBHub-BlackjackPlayerRounds` WHERE userId = ? AND playerTimestamp >= UTC_TIMESTAMP() - INTERVAL ? SECOND',
    ],
    'blackjackWins' => [
        'kind' => 'casino', 'title' => 'Win 4 hands of Blackjack', 'goal' => 4, 'chips' => 500, 'link' => '/casino/blackjack/',
        'sql' => "SELECT COUNT(*) FROM `HBHub-BlackjackPlayerRounds` WHERE userId = ? AND playerTimestamp >= UTC_TIMESTAMP() - INTERVAL ? SECOND
            AND playerResult IN ('win', 'blackjack')",
    ],
    'baccaratRounds' => [
        'kind' => 'casino', 'title' => 'Play 8 rounds of Baccarat', 'goal' => 8, 'chips' => 400, 'link' => '/casino/baccarat/',
        'sql' => 'SELECT COUNT(*) FROM `HBHub-BaccaratPlayerRounds` WHERE userId = ? AND playerTimestamp >= UTC_TIMESTAMP() - INTERVAL ? SECOND',
    ],
    'rouletteSpins' => [
        'kind' => 'casino', 'title' => 'Bet on 6 Roulette spins', 'goal' => 6, 'chips' => 400, 'link' => '/casino/roulette/',
        'sql' => 'SELECT COUNT(*) FROM `HBHub-RouletteSpins` WHERE userId = ? AND spinTimestamp >= UTC_TIMESTAMP() - INTERVAL ? SECOND',
    ],
    'rouletteWins' => [
        'kind' => 'casino', 'title' => 'Win 3 Roulette spins', 'goal' => 3, 'chips' => 500, 'link' => '/casino/roulette/',
        'sql' => 'SELECT COUNT(*) FROM `HBHub-RouletteSpins` WHERE userId = ? AND spinTimestamp >= UTC_TIMESTAMP() - INTERVAL ? SECOND AND spinNet > 0',
    ],
    'slotsSpins' => [
        'kind' => 'casino', 'title' => 'Spin the slots 30 times', 'goal' => 30, 'chips' => 400, 'link' => '/casino/slots/',
        'sql' => 'SELECT COUNT(*) FROM `HBHub-SlotSpins` WHERE userId = ? AND spinTimestamp >= UTC_TIMESTAMP() - INTERVAL ? SECOND',
    ],
    'casinoMix' => [
        'kind' => 'casino', 'title' => 'Play 3 different casino games', 'goal' => 3, 'chips' => 600, 'link' => '/casino/',
        'sql' => 'SELECT
            EXISTS (SELECT 1 FROM `HBHub-BlackjackPlayerRounds` WHERE userId = ? AND playerTimestamp >= UTC_TIMESTAMP() - INTERVAL ? SECOND)
            + EXISTS (SELECT 1 FROM `HBHub-BaccaratPlayerRounds` WHERE userId = ? AND playerTimestamp >= UTC_TIMESTAMP() - INTERVAL ? SECOND)
            + EXISTS (SELECT 1 FROM `HBHub-RouletteSpins` WHERE userId = ? AND spinTimestamp >= UTC_TIMESTAMP() - INTERVAL ? SECOND)
            + EXISTS (SELECT 1 FROM `HBHub-SlotSpins` WHERE userId = ? AND spinTimestamp >= UTC_TIMESTAMP() - INTERVAL ? SECOND)',
    ],

    // Games to play alone. Only games that were finished properly count (not left, too fast or scripted).
    'wordleWin' => [
        'kind' => 'solo', 'title' => 'Win a Wordle (daily or random)', 'goal' => 1, 'chips' => 400, 'link' => '/games/wordle/',
        'sql' => 'SELECT
            (SELECT COUNT(*) FROM `HBHub-WordleGames` WHERE userId = ? AND gameEndTimestamp >= UTC_TIMESTAMP() - INTERVAL ? SECOND AND gameResult = 1)
            + (SELECT COUNT(*) FROM `HBHub-WordleRandomGames` WHERE userId = ? AND gameEndTimestamp >= UTC_TIMESTAMP() - INTERVAL ? SECOND AND gameResult = 1)',
    ],
    'minesweeperWins' => [
        'kind' => 'solo', 'title' => 'Win 3 games of Minesweeper', 'goal' => 3, 'chips' => 500, 'link' => '/games/minesweeper/',
        'sql' => 'SELECT COUNT(*) FROM `HBHub-MinesweeperGames` WHERE userId = ? AND gameEndTimestamp >= UTC_TIMESTAMP() - INTERVAL ? SECOND AND gameResult = 1',
    ],
    'sudokuSolve' => [
        'kind' => 'solo', 'title' => 'Solve a Sudoku', 'goal' => 1, 'chips' => 500, 'link' => '/games/sudoku/',
        'sql' => 'SELECT COUNT(*) FROM `HBHub-SudokuGames` WHERE userId = ? AND gameEndTimestamp >= UTC_TIMESTAMP() - INTERVAL ? SECOND AND gameResult IN (1, 2)',
    ],
    'colorConnectSolve' => [
        'kind' => 'solo', 'title' => 'Solve 3 Color Connect puzzles', 'goal' => 3, 'chips' => 400, 'link' => '/games/color-connect/',
        'sql' => 'SELECT COUNT(*) FROM `HBHub-ColorConnectGames` WHERE userId = ? AND gameEndTimestamp >= UTC_TIMESTAMP() - INTERVAL ? SECOND AND gameResult IN (1, 2)',
    ],
    'snakeApples' => [
        'kind' => 'solo', 'title' => 'Eat 60 apples in Snake', 'goal' => 60, 'chips' => 400, 'link' => '/games/snake/',
        'sql' => 'SELECT COALESCE(SUM(gameScore), 0) FROM `HBHub-SnakeGames` WHERE userId = ? AND gameEndTimestamp >= UTC_TIMESTAMP() - INTERVAL ? SECOND AND gameResult = 1',
    ],
    'tetrisMinutes' => [
        'kind' => 'solo', 'title' => 'Play Tetris for 8 minutes', 'goal' => 8, 'chips' => 500, 'link' => '/games/tetris/',
        'sql' => 'SELECT FLOOR(COALESCE(SUM(gameMs), 0) / 60000) FROM `HBHub-BlockfallGames` WHERE userId = ? AND gameEndTimestamp >= UTC_TIMESTAMP() - INTERVAL ? SECOND AND gameResult = 1',
    ],
    'slopeGames' => [
        'kind' => 'solo', 'title' => 'Play 5 rounds of Slope', 'goal' => 5, 'chips' => 300, 'link' => '/games/slope/',
        'sql' => 'SELECT COUNT(*) FROM `HBHub-SlopeGames` WHERE userId = ? AND gameEndTimestamp >= UTC_TIMESTAMP() - INTERVAL ? SECOND AND gameResult = 1',
    ],

    // Games to play with others. A chess game needs 10 moves, so one resigned straight away doesn't count. (Matador
    // isn't here: its results are only stored when a game ends, and one rarely ends inside 3 hours.)
    'chessGame' => [
        'kind' => 'multi', 'title' => 'Play a game of chess (10+ moves)', 'goal' => 1, 'chips' => 600, 'link' => '/games/chess/',
        'sql' => 'SELECT COUNT(*) FROM `HBHub-ChessResults` WHERE userId = ? AND resultTimestamp >= UTC_TIMESTAMP() - INTERVAL ? SECOND AND gameMoves >= 10',
    ],
    'chessWin' => [
        'kind' => 'multi', 'title' => 'Win a game of chess', 'goal' => 1, 'chips' => 800, 'link' => '/games/chess/',
        'sql' => 'SELECT COUNT(*) FROM `HBHub-ChessResults` WHERE userId = ? AND resultTimestamp >= UTC_TIMESTAMP() - INTERVAL ? SECOND AND playerResult = 2',
    ],
    'unoGames' => [
        'kind' => 'multi', 'title' => 'Play 2 games of UNO to the end', 'goal' => 2, 'chips' => 600, 'link' => '/games/uno/',
        'sql' => 'SELECT COUNT(*) FROM `HBHub-UnoResults` WHERE userId = ? AND resultTimestamp >= UTC_TIMESTAMP() - INTERVAL ? SECOND AND playerResult IN (0, 1)',
    ],
    'unoWin' => [
        'kind' => 'multi', 'title' => 'Win a game of UNO', 'goal' => 1, 'chips' => 800, 'link' => '/games/uno/',
        'sql' => 'SELECT COUNT(*) FROM `HBHub-UnoResults` WHERE userId = ? AND resultTimestamp >= UTC_TIMESTAMP() - INTERVAL ? SECOND AND playerResult = 1',
    ],
    'doodleGame' => [
        'kind' => 'multi', 'title' => 'Play a game of Doodle Chain', 'goal' => 1, 'chips' => 600, 'link' => '/games/doodle/',
        'sql' => 'SELECT COUNT(*) FROM `HBHub-DoodleResults` WHERE userId = ? AND resultTimestamp >= UTC_TIMESTAMP() - INTERVAL ? SECOND AND playerLeft = 0',
    ],
    'blackjackTable' => [
        'kind' => 'multi', 'title' => 'Play 5 hands of Blackjack with others at the table', 'goal' => 5, 'chips' => 500, 'link' => '/casino/blackjack/',
        'sql' => 'SELECT COUNT(*) FROM `HBHub-BlackjackPlayerRounds` WHERE userId = ? AND playerTimestamp >= UTC_TIMESTAMP() - INTERVAL ? SECOND AND playersInRound >= 2',
    ],
    'baccaratTable' => [
        'kind' => 'multi', 'title' => 'Play 5 rounds of Baccarat with others at the table', 'goal' => 5, 'chips' => 500, 'link' => '/casino/baccarat/',
        'sql' => 'SELECT COUNT(*) FROM `HBHub-BaccaratPlayerRounds` WHERE userId = ? AND playerTimestamp >= UTC_TIMESTAMP() - INTERVAL ? SECOND AND playersInRound >= 2',
    ],

    // The chat. Messages deleted again don't count, notices (renamed the group, ...) aren't messages. Messages sent
    // while ghost banned count like any other, or the tasks would give the ban away.
    'chatMessages' => [
        'kind' => 'chat', 'title' => 'Send 15 messages', 'goal' => 15, 'chips' => 300, 'link' => '/chat/',
        'sql' => 'SELECT COUNT(*) FROM `HBHub-Messages` WHERE userId = ? AND messageSentTimestamp >= NOW() - INTERVAL ? SECOND
            AND messageEvent = 0 AND messageDeletedTimestamp IS NULL',
    ],
    'chatChats' => [
        'kind' => 'chat', 'title' => 'Send messages in 3 different chats', 'goal' => 3, 'chips' => 400, 'link' => '/chat/',
        'sql' => 'SELECT COUNT(DISTINCT chatId) FROM `HBHub-Messages` WHERE userId = ? AND messageSentTimestamp >= NOW() - INTERVAL ? SECOND
            AND messageEvent = 0 AND messageDeletedTimestamp IS NULL',
    ],
    'chatReplies' => [
        'kind' => 'chat', 'title' => 'Reply to 3 messages', 'goal' => 3, 'chips' => 300, 'link' => '/chat/',
        'sql' => 'SELECT COUNT(*) FROM `HBHub-Messages` WHERE userId = ? AND messageSentTimestamp >= NOW() - INTERVAL ? SECOND
            AND messageEvent = 0 AND messageDeletedTimestamp IS NULL AND messageReplyToId IS NOT NULL',
    ],
    'chatReactions' => [
        'kind' => 'chat', 'title' => 'React to 5 messages', 'goal' => 5, 'chips' => 300, 'link' => '/chat/',
        'sql' => 'SELECT COUNT(DISTINCT messageId) FROM `HBHub-MessageReactions` WHERE userId = ? AND reactionTimestamp >= NOW() - INTERVAL ? SECOND',
    ],
    'chatGroup' => [
        'kind' => 'chat', 'title' => 'Send 5 messages in a group chat', 'goal' => 5, 'chips' => 300, 'link' => '/chat/',
        'sql' => 'SELECT COUNT(*) FROM `HBHub-Messages` m JOIN `HBHub-Chats` c ON c.chatId = m.chatId
            WHERE m.userId = ? AND m.messageSentTimestamp >= NOW() - INTERVAL ? SECOND
            AND m.messageEvent = 0 AND m.messageDeletedTimestamp IS NULL AND c.chatType = 2',
    ],
];

/**
 * The round $time is in: its number (counted from 1 January 1970, HBHUB_TASKS_ROUND_HOURS at a time, by the Danish
 * date and hour, so a summer time change only makes one round an hour longer or shorter) and when it starts and ends
 * as Unix times.
 *
 * @return array{id: int, start: int, end: int}
 */
function hbHubTasksRound(int $time): array
{
    $local = hbHubCasinoLocalTime($time);
    $perDay = intdiv(24, HBHUB_TASKS_ROUND_HOURS);
    $index = intdiv((int) $local->format('G'), HBHUB_TASKS_ROUND_HOURS);
    $date = $local->format('Y-m-d');
    $noon = new DateTimeImmutable($date . ' 12:00', new DateTimeZone(HBHUB_CASINO_TIME_ZONE)); // set from noon, so the date can't slip

    $end = $index + 1 === $perDay
        ? $noon->modify('+1 day')->setTime(0, 0)
        : $noon->setTime(($index + 1) * HBHUB_TASKS_ROUND_HOURS, 0);
    return [
        'id' => intdiv((new DateTimeImmutable($date, new DateTimeZone('UTC')))->getTimestamp(), 86400) * $perDay + $index,
        'start' => $noon->setTime($index * HBHUB_TASKS_ROUND_HOURS, 0)->getTimestamp(),
        'end' => $end->getTimestamp(),
    ];
}

/**
 * The keys of round $roundId's tasks, one of each kind in HBHUB_TASKS_KINDS' order. Each kind's pool is shuffled once
 * per pass through it (by the pass's number), and round after round takes the next one, so every task in a pool comes
 * once before any comes again.
 *
 * @return list<string>
 */
function hbHubTasksPick(int $roundId): array
{
    $keys = [];
    foreach (array_keys(HBHUB_TASKS_KINDS) as $kind) {
        $pool = array_keys(array_filter(HBHUB_TASKS, fn (array $task): bool => $task['kind'] === $kind));
        $pass = intdiv($roundId, count($pool));
        for ($i = count($pool) - 1; $i > 0; $i--) { // Fisher-Yates, its "random" numbers from crc32() of the pass
            $j = crc32($kind . ':' . $pass . ':' . $i) % ($i + 1);
            [$pool[$i], $pool[$j]] = [$pool[$j], $pool[$i]];
        }
        $keys[] = $pool[$roundId % count($pool)];
    }
    return $keys;
}

/**
 * The keys of round $roundId's tasks the user gets: all of them, but the game tasks only when the Games section is open
 * to them (the casino has to be, to get this far).
 *
 * @return list<string>
 */
function hbHubTasksFor(array $user, int $roundId): array
{
    $hasGames = hbHubGamesIsOpenTo($user);
    return array_values(array_filter(hbHubTasksPick($roundId),
        fn (string $key): bool => $hasGames || !in_array(HBHUB_TASKS[$key]['kind'], ['solo', 'multi'], true)));
}

/**
 * How far the user has come with task $key since $since (a Unix time), capped at its goal.
 */
function hbHubTasksProgress(PDO $db, int $userId, string $key, int $since, int $now): int
{
    $sql = HBHUB_TASKS[$key]['sql'];
    $seconds = max(0, $now - $since);
    $params = [];
    for ($i = intdiv(substr_count($sql, '?'), 2); $i > 0; $i--) {
        array_push($params, $userId, $seconds);
    }
    $statement = $db->prepare($sql);
    $statement->execute($params);
    return min((int) $statement->fetchColumn(), HBHUB_TASKS[$key]['goal']);
}

/**
 * What the user has collected in round $roundId: claimTask => true.
 *
 * @return array<string, true>
 */
function hbHubTasksClaimed(PDO $db, array $userIds, int $roundId): array
{
    if ($userIds === []) {
        return [];
    }
    $statement = $db->prepare('SELECT DISTINCT claimTask FROM `HBHub-TaskClaims`
        WHERE claimSlot = ? AND userId IN (' . implode(',', array_fill(0, count($userIds), '?')) . ')');
    $statement->execute([$roundId, ...$userIds]);
    return array_fill_keys($statement->fetchAll(PDO::FETCH_COLUMN), true);
}

/**
 * What a task (or the bonus) gives the user: its chips, or HBHUB_CASINO_DAILY_ALT_PERCENT of them when another of the
 * person's accounts has already collected it this round ($isShared).
 */
function hbHubTasksChips(int $chips, bool $isShared): int
{
    return $isShared ? intdiv($chips * HBHUB_CASINO_DAILY_ALT_PERCENT, 100) : $chips;
}

/**
 * The user's tasks right now, as the pages and tasks.js show them:
 * - round: the round's number, and seconds until it ends (and new tasks come)
 * - tasks: each of them in order, with its progress, what it gives (less when shared: another of the person's accounts
 *   collected it already), whether it's done (can be collected) and collected
 * - ready: how many are done but not collected, the number on Tasks in the side bar
 * - bonus: what collecting every task adds, and whether it has been
 * - next: the next round's tasks (key, kind and title only)
 *
 * @param array $user $hbHubUser from session.php
 * @return array{round: int, seconds: int, tasks: list<array>, ready: int, bonus: array{chips: int, collected: bool},
 *     next: list<array{key: string, kind: string, kindName: string, title: string}>}
 */
function hbHubTasksState(PDO $db, array $user, ?int $now = null): array
{
    $now ??= time();
    $userId = (int) $user['userId'];
    $round = hbHubTasksRound($now);
    $claimed = hbHubTasksClaimed($db, [$userId], $round['id']);
    $otherIds = array_values(array_diff(hbHubPersonUserIds($db, $userId), [$userId]));
    $sharedClaimed = hbHubTasksClaimed($db, $otherIds, $round['id']);

    $tasks = [];
    $ready = 0;
    foreach (hbHubTasksFor($user, $round['id']) as $key) {
        $task = HBHUB_TASKS[$key];
        $isCollected = isset($claimed[$key]);
        // Once collected it stays done, even if what it counted was deleted since (a message, say)
        $progress = $isCollected ? $task['goal'] : hbHubTasksProgress($db, $userId, $key, $round['start'], $now);
        $isDone = $progress >= $task['goal'];
        if ($isDone && !$isCollected) {
            $ready++;
        }
        $tasks[] = [
            'key' => $key,
            'kind' => $task['kind'],
            'kindName' => HBHUB_TASKS_KINDS[$task['kind']],
            'title' => $task['title'],
            'link' => $task['link'],
            'goal' => $task['goal'],
            'progress' => $progress,
            'chips' => hbHubTasksChips($task['chips'], isset($sharedClaimed[$key])),
            'done' => $isDone,
            'collected' => $isCollected,
        ];
    }

    $next = hbHubTasksFor($user, hbHubTasksRound($round['end'])['id']);
    return [
        'round' => $round['id'],
        'seconds' => max(1, $round['end'] - $now),
        'tasks' => $tasks,
        'ready' => $ready,
        'bonus' => [
            'chips' => hbHubTasksChips(HBHUB_TASKS_BONUS_CHIPS, isset($sharedClaimed[HBHUB_TASKS_BONUS_KEY])),
            'collected' => isset($claimed[HBHUB_TASKS_BONUS_KEY]),
        ],
        'next' => array_map(fn (string $key): array => [
            'key' => $key,
            'kind' => HBHUB_TASKS[$key]['kind'],
            'kindName' => HBHUB_TASKS_KINDS[HBHUB_TASKS[$key]['kind']],
            'title' => HBHUB_TASKS[$key]['title'],
        ], $next),
    ];
}

/**
 * Collects task $key of the current round for the user, when it's one of theirs, done and not collected yet. When that
 * was the last of the round's tasks, the bonus comes with it. Returns the chips it gave and the bonus's (0 when there
 * was none), or null when it couldn't be collected (not done, already collected, like in another tab, or the round
 * just ended).
 *
 * @param array $user $hbHubUser from session.php
 * @return ?array{chips: int, bonus: int}
 */
function hbHubTasksCollect(PDO $db, array $user, string $key, ?int $now = null): ?array
{
    $now ??= time();
    $userId = (int) $user['userId'];
    $round = hbHubTasksRound($now);
    $keys = hbHubTasksFor($user, $round['id']);
    if (!in_array($key, $keys, true)) {
        return null;
    }
    $otherIds = array_values(array_diff(hbHubPersonUserIds($db, $userId), [$userId]));
    hbHubCasinoWallet($db, $userId); // makes their wallet first if they have none, so the lock below has a row to lock

    return hbHubCasinoTransaction($db, function () use ($db, $userId, $round, $keys, $key, $otherIds, $now): ?array {
        hbHubCasinoLockWallet($db, $userId); // one collect at a time per user, so two tabs can't both get the bonus
        $claimed = hbHubTasksClaimed($db, [$userId], $round['id']);
        if (isset($claimed[$key]) || hbHubTasksProgress($db, $userId, $key, $round['start'], $now) < HBHUB_TASKS[$key]['goal']) {
            return null;
        }
        $sharedClaimed = hbHubTasksClaimed($db, $otherIds, $round['id']);

        $chips = hbHubTasksChips(HBHUB_TASKS[$key]['chips'], isset($sharedClaimed[$key]));
        hbHubCasinoChange($db, $userId, $chips, HBHUB_TASKS_REASON, null, hbHubTasksAddClaim($db, $userId, $round['id'], $key, $chips));

        $bonus = 0;
        $claimed[$key] = true;
        if (!isset($claimed[HBHUB_TASKS_BONUS_KEY]) && array_diff($keys, array_keys($claimed)) === []) {
            $bonus = hbHubTasksChips(HBHUB_TASKS_BONUS_CHIPS, isset($sharedClaimed[HBHUB_TASKS_BONUS_KEY]));
            $claimId = hbHubTasksAddClaim($db, $userId, $round['id'], HBHUB_TASKS_BONUS_KEY, $bonus);
            hbHubCasinoChange($db, $userId, $bonus, HBHUB_TASKS_REASON_BONUS, null, $claimId);
        }
        return ['chips' => $chips, 'bonus' => $bonus];
    });
}

/**
 * Stores that the user collected $key (a task, or the bonus) in round $roundId, and returns the claim's id.
 */
function hbHubTasksAddClaim(PDO $db, int $userId, int $roundId, string $key, int $chips): int
{
    $db->prepare('INSERT INTO `HBHub-TaskClaims` (userId, claimSlot, claimTask, claimChips, claimTimestamp)
            VALUES (?, ?, ?, ?, UTC_TIMESTAMP())')
        ->execute([$userId, $roundId, $key, $chips]);
    return (int) $db->lastInsertId();
}

/**
 * The number on Tasks in the side bar: tasks done but not collected. Null when the user doesn't get tasks (they can't
 * use the casino), so the side bar leaves Tasks out. Lighter than hbHubTasksState(), as it's on every page and in every
 * nav poll: only the tasks not collected yet are counted, and the person's other accounts aren't looked up.
 */
function hbHubTasksReadyCount(PDO $db, array $user, ?int $now = null): ?int
{
    if (hbHubCasinoDenied($user) !== null) {
        return null;
    }
    $now ??= time();
    $userId = (int) $user['userId'];
    $round = hbHubTasksRound($now);
    $claimed = hbHubTasksClaimed($db, [$userId], $round['id']);

    $ready = 0;
    foreach (hbHubTasksFor($user, $round['id']) as $key) {
        if (!isset($claimed[$key]) && hbHubTasksProgress($db, $userId, $key, $round['start'], $now) >= HBHUB_TASKS[$key]['goal']) {
            $ready++;
        }
    }
    return $ready;
}

/**
 * A task as a row of the list on the tasks page and the casino home's box. tasks.js fills the same row in from the
 * state (hbHubTasksState()) whenever it changes, and makes new ones from a copy of an empty one ($task null) when the
 * round changes, so this is the only place the row is written.
 */
function hbHubTasksRowHtml(?array $task): string
{
    $task ??= ['key' => '', 'kind' => 'casino', 'kindName' => '', 'title' => '', 'link' => '/casino/', 'goal' => 1,
        'progress' => 0, 'chips' => 0, 'done' => false, 'collected' => false];
    $classes = 'casino-task is-' . $task['kind'] . ($task['done'] ? ' is-done' : '') . ($task['collected'] ? ' is-collected' : '');

    return '<li class="' . $classes . '" data-task="' . htmlspecialchars($task['key']) . '">'
        . '<span class="casino-task-kind" data-task-kind>' . htmlspecialchars($task['kindName']) . '</span>'
        . '<a class="casino-task-title" href="' . htmlspecialchars($task['link']) . '" data-task-title>' . htmlspecialchars($task['title']) . '</a>'
        . '<span class="casino-task-chips">+<span data-task-chips>' . number_format($task['chips']) . '</span> chips</span>'
        . '<progress class="casino-task-bar" max="' . $task['goal'] . '" value="' . $task['progress'] . '" aria-hidden="true" data-task-bar></progress>'
        . '<span class="casino-task-count" data-task-count>' . number_format($task['progress']) . ' / ' . number_format($task['goal']) . '</span>'
        . '<button type="button" class="casino-btn casino-btn-primary casino-task-collect" data-task-collect'
        . ($task['done'] && !$task['collected'] ? '' : ' disabled') . '>' . ($task['collected'] ? 'Collected' : 'Collect') . '</button>'
        . '</li>';
}

/**
 * Seconds as "H:MM:SS", the same as tasks.js (and casino.js for the daily chips) shows a countdown.
 */
function hbHubTasksCountdown(int $seconds): string
{
    return sprintf('%d:%02d:%02d', intdiv($seconds, 3600), intdiv($seconds, 60) % 60, $seconds % 60);
}
