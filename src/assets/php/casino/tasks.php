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
// page and every request agrees. Each kind goes through its whole
// pool, in an order shuffled from the round number, before a task comes back.
//
// The kinds are only for picking: the players aren't shown them (no kind on a task, nothing in the help docs), and a
// round's tasks come in a shuffled order, so the tasks look like a random handful rather than one of each.
//
// Like the daily chips, the chips are per person, not per account (personAccounts.php): once one of someone's accounts
// has collected a task in a round, their other accounts only get HBHUB_CASINO_DAILY_ALT_PERCENT of it.
//
// They're part of the casino, as they give chips: only for people who can use it (casino/access.php). The game tasks
// are left out for someone the Games section isn't open to (games_access in the config), and the bonus is then for
// the tasks they have.
//
// Used by casino/index.php (the box at the top), casino/task-chips.php (collecting),
// navPanel.php (Tasks in the top bar, and its panel) and navUpdates.php ("tasks" in the nav polling: just the number and
// the ring on Tasks, hbHubTasksSummary(), unless the tasks are being shown). The view itself is hbHubTasksViewHtml(), the
// same everywhere, and tasks.js keeps it up to date.
require_once __DIR__ . '/access.php';
require_once __DIR__ . '/wallet.php';
require_once __DIR__ . '/../games/access.php';
require_once __DIR__ . '/../personAccounts.php';

const HBHUB_TASKS_ROUND_HOURS = 3; // how long a round is; 24 must divide by it
const HBHUB_TASKS_BONUS_CHIPS = 750; // for collecting every task of a round
const HBHUB_TASKS_BONUS_KEY = 'allDone'; // claimTask of the bonus in HBHub-TaskClaims
const HBHUB_TASKS_REASON = 'task'; // transactionReason in HBHub-CasinoTransactions, transactionReference is the claimId
const HBHUB_TASKS_REASON_BONUS = 'taskBonus';
const HBHUB_TASKS_HELP = '/docs/casino/#tasks'; // how the tasks work, in the help docs (linked from the panel and the casino home)
const HBHUB_TASKS_STREAK_MAX_DAYS = 400; // how far back hbHubTasksStreak() looks

// The kinds: a round picks one task from each (in hbHubTasksPick(), then shuffles them). Never shown to the players.
const HBHUB_TASKS_KINDS = ['casino', 'solo', 'multi', 'chat'];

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
 * The keys of round $roundId's tasks, one of each kind, in an order shuffled from the round's number (so the kinds
 * don't always come in the same places). Each kind's pool is shuffled once per pass through it (by the pass's number),
 * and round after round takes the next one, so every task in a pool comes once before any comes again.
 *
 * @return list<string>
 */
function hbHubTasksPick(int $roundId): array
{
    $keys = [];
    foreach (HBHUB_TASKS_KINDS as $kind) {
        $pool = array_keys(array_filter(HBHUB_TASKS, fn (array $task): bool => $task['kind'] === $kind));
        $pass = intdiv($roundId, count($pool));
        $keys[] = hbHubTasksShuffle($pool, $kind . ':' . $pass)[$roundId % count($pool)];
    }
    return hbHubTasksShuffle($keys, 'order:' . $roundId);
}

/**
 * $items shuffled (Fisher-Yates) with "random" numbers from crc32() of $seed, so the same seed always gives the same
 * order.
 *
 * @param list<string> $items
 * @return list<string>
 */
function hbHubTasksShuffle(array $items, string $seed): array
{
    for ($i = count($items) - 1; $i > 0; $i--) {
        $j = crc32($seed . ':' . $i) % ($i + 1);
        [$items[$i], $items[$j]] = [$items[$j], $items[$i]];
    }
    return $items;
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
 * - ready: how many are done but not collected, the number on Tasks in the top bar
 * - bonus: what collecting every task adds, and whether it has been
 * - streak: days in a row with a whole round collected (hbHubTasksStreak())
 *
 * @param array $user $hbHubUser from session.php
 * @return array{round: int, seconds: int, tasks: list<array>, ready: int, bonus: array{chips: int, collected: bool},
 *     streak: array{days: int, today: bool}}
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
            'key' => $key, // not the kind: that stays on the server (see the top)
            'title' => $task['title'],
            'link' => $task['link'],
            'goal' => $task['goal'],
            'progress' => $progress,
            'chips' => hbHubTasksChips($task['chips'], isset($sharedClaimed[$key])),
            'done' => $isDone,
            'collected' => $isCollected,
        ];
    }

    return [
        'round' => $round['id'],
        'seconds' => max(1, $round['end'] - $now),
        'tasks' => $tasks,
        'ready' => $ready,
        'bonus' => [
            'chips' => hbHubTasksChips(HBHUB_TASKS_BONUS_CHIPS, isset($sharedClaimed[HBHUB_TASKS_BONUS_KEY])),
            'collected' => isset($claimed[HBHUB_TASKS_BONUS_KEY]),
        ],
        'streak' => hbHubTasksStreak($db, $userId, $round['id']),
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
 * What Tasks in the top bar shows on every page: the red number (ready: tasks done but not collected), the ring around
 * its icon (progress: how far along the round's tasks are together, 0 to 1, a collected task counting as all the way)
 * and whether the whole round is collected (complete: the ring turns gold). Null when the user doesn't get tasks (they
 * can't use the casino), so the top bar leaves Tasks out. Lighter than hbHubTasksState(), as it's on every page and in
 * every nav poll: the tasks already collected aren't counted, and the person's other accounts aren't looked up.
 *
 * @return ?array{ready: int, progress: float, complete: bool}
 */
function hbHubTasksSummary(PDO $db, array $user, ?int $now = null): ?array
{
    if (hbHubCasinoDenied($user) !== null) {
        return null;
    }
    $now ??= time();
    $userId = (int) $user['userId'];
    $round = hbHubTasksRound($now);
    $claimed = hbHubTasksClaimed($db, [$userId], $round['id']);

    $tasks = [];
    foreach (hbHubTasksFor($user, $round['id']) as $key) {
        $goal = HBHUB_TASKS[$key]['goal'];
        $isCollected = isset($claimed[$key]);
        $tasks[] = [
            'goal' => $goal,
            'progress' => $isCollected ? $goal : hbHubTasksProgress($db, $userId, $key, $round['start'], $now),
            'collected' => $isCollected,
        ];
    }
    return hbHubTasksSummaryOf($tasks, isset($claimed[HBHUB_TASKS_BONUS_KEY]));
}

/**
 * hbHubTasksSummary() from tasks the page already has (hbHubTasksState()'s "tasks" and whether the bonus is collected),
 * so the casino home and the tasks page don't count them twice. tasks.js works it out the same way from the full state.
 *
 * @param list<array{goal: int, progress: int, collected: bool}> $tasks
 * @return array{ready: int, progress: float, complete: bool}
 */
function hbHubTasksSummaryOf(array $tasks, bool $bonusCollected): array
{
    $ready = 0;
    $share = 0.0;
    foreach ($tasks as $task) {
        if (!$task['collected'] && $task['progress'] >= $task['goal']) {
            $ready++;
        }
        $share += $task['collected'] ? 1 : min(1, $task['progress'] / $task['goal']);
    }
    return [
        'ready' => $ready,
        'progress' => $tasks === [] ? 0.0 : round($share / count($tasks), 3),
        'complete' => $bonusCollected,
    ];
}

/**
 * The user's streak: days in a row (Danish dates, like the rounds) on which they collected every task of at least one
 * round, counted back from today, or from yesterday while today has none yet (so it isn't lost until the day is). Worked
 * out from the bonus rows in HBHub-TaskClaims (claimSlot divided by the rounds in a day is the day), so nothing more is
 * stored. Days, not rounds, on purpose: a streak of rounds would break every night, or ask people to play through it.
 *
 * @return array{days: int, today: bool} today: whether today already counts
 */
function hbHubTasksStreak(PDO $db, int $userId, int $roundId): array
{
    $perDay = intdiv(24, HBHUB_TASKS_ROUND_HOURS);
    $today = intdiv($roundId, $perDay);
    $statement = $db->prepare('SELECT DISTINCT claimSlot DIV ? FROM `HBHub-TaskClaims`
        WHERE userId = ? AND claimTask = ? AND claimSlot >= ? ORDER BY 1 DESC');
    $statement->execute([$perDay, $userId, HBHUB_TASKS_BONUS_KEY, ($today - HBHUB_TASKS_STREAK_MAX_DAYS) * $perDay]);
    $days = array_map('intval', $statement->fetchAll(PDO::FETCH_COLUMN));

    $isToday = ($days[0] ?? null) === $today;
    $expect = $isToday ? $today : $today - 1;
    $streak = 0;
    foreach ($days as $day) {
        if ($day !== $expect) {
            break;
        }
        $streak++;
        $expect--;
    }
    return ['days' => $streak, 'today' => $isToday];
}

/**
 * The words next to the round's meter, which get more eager the closer the bonus is. The same as tasks.js writes them.
 *
 * @param array $state hbHubTasksState()
 */
function hbHubTasksGoalText(array $state): string
{
    $total = count($state['tasks']);
    $left = $total - count(array_filter($state['tasks'], fn (array $task): bool => $task['collected']));
    $bonus = '+' . number_format($state['bonus']['chips']) . ' extra chips';
    return match (true) {
        $state['bonus']['collected'] => 'All done! You got the ' . $bonus . '.',
        $left === 1 => 'Just 1 more to collect for ' . $bonus . '!',
        $left === $total => 'Collect all ' . $total . ' for ' . $bonus . '.',
        default => $left . ' more to collect for ' . $bonus . '.',
    };
}

/**
 * The streak's words. The same as tasks.js writes them.
 *
 * @param array{days: int, today: bool} $streak
 */
function hbHubTasksStreakText(array $streak): string
{
    if ($streak['days'] === 0) {
        return 'Finish a round to start a streak';
    }
    $days = $streak['days'] === 1 ? '1-day streak' : $streak['days'] . '-day streak';
    return $streak['today'] ? $days : $days . ' · finish a round today to keep it';
}

/**
 * The small line over a task's title: how far along it is ("3 / 10 · 7 to go"), "Done!" or "Collected".
 * The same as tasks.js writes it.
 */
function hbHubTasksCountText(array $task): string
{
    if ($task['collected']) {
        return 'Collected';
    }
    if ($task['done']) {
        return 'Done!';
    }
    return number_format($task['progress']) . ' / ' . number_format($task['goal']) . ' · ' . number_format($task['goal'] - $task['progress']) . ' to go';
}

/**
 * A ring of progress as SVG, for the tasks and the round's meter: a faint track and a fill drawn $share (0 to 1) of the
 * way round from the top. stroke-dasharray is an attribute, as the CSP allows no inline styles; tasks.js changes it.
 */
function hbHubTasksRingSvg(float $share, string $class, string $data): string
{
    $dash = round(max(0, min(1, $share)) * 100, 1);
    return '<svg class="' . $class . '" viewBox="0 0 36 36" aria-hidden="true">'
        . '<circle class="tasks-ring-track" cx="18" cy="18" r="15"/>'
        . '<circle class="tasks-ring-fill" cx="18" cy="18" r="15" pathLength="100" stroke-dasharray="' . $dash . ' 100" ' . $data . '/>'
        . '</svg>';
}

/**
 * A task as a row of the tasks (hbHubTasksViewHtml()): a ring for how far along it is (its colour comes from the row's
 * place in the list, navPanel.css), with a tick once it's done; the count over the title, which links to where it's
 * done; and the button with what it gives, which says Collect and lights up once it can be. tasks.js fills the same row in from the state
 * (hbHubTasksState()) whenever it changes, and makes new ones from a copy of an empty one ($task null) when the round
 * changes, so this is the only place the row is written.
 */
function hbHubTasksRowHtml(?array $task): string
{
    $task ??= ['key' => '', 'title' => '', 'link' => '/casino/', 'goal' => 1, 'progress' => 0, 'chips' => 0,
        'done' => false, 'collected' => false];
    $classes = 'tasks-task' . ($task['done'] ? ' is-done' : '') . ($task['collected'] ? ' is-collected' : '');

    return '<li class="' . $classes . '" data-task="' . htmlspecialchars($task['key']) . '">'
        . '<span class="tasks-task-ring">'
        . hbHubTasksRingSvg($task['progress'] / $task['goal'], 'tasks-ring', 'data-task-ring')
        . '<svg class="tasks-task-tick" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'
        . '</span>'
        . '<span class="tasks-task-text">'
        . '<span class="tasks-task-meta" data-task-count>' . hbHubTasksCountText($task) . '</span>'
        . '<a class="tasks-task-title" href="' . htmlspecialchars($task['link']) . '" data-task-title>' . htmlspecialchars($task['title']) . '</a>'
        . '</span>'
        . '<button type="button" class="tasks-collect" data-task-collect' . ($task['done'] && !$task['collected'] ? '' : ' disabled') . '>'
        . '<span class="tasks-collect-label" data-task-collect-label>' . ($task['collected'] ? 'Collected' : 'Collect') . '</span> '
        . '+<span data-task-chips>' . number_format($task['chips']) . '</span><span class="tasks-sr-only"> chips</span>'
        . '</button>'
        . '</li>';
}

/**
 * The tasks as one view, the same wherever they're shown: in the panel under Tasks in the top bar (navPanel.php) and
 * at the top of the casino home (casino/tasksSection.php). From the top:
 * - the countdown to the next round and the streak (hbHubTasksStreak()) side by side, or with $titleHtml (the casino
 *   home's card) the title with the streak in the corner across from it, and the countdown under them
 * - the round's meter: as many steps as tasks, filled from the left (lit for each one collected, then glowing for each
 *   one ready to be) leading to the bonus's chip at the end, and the words under it (hbHubTasksGoalText())
 * - a row for each task (hbHubTasksRowHtml()), and an empty one in a <template> for tasks.js to copy for a new round
 * - a line for what Collect did
 * With $state null (the panel, which loads the tasks when it's opened, like the bell does) it's empty and says
 * "Loading…", and has data-tasks-lazy, so the nav polling only asks for every task while it's open.
 *
 * @param ?array $state hbHubTasksState(), or null
 * @param string $titleHtml a heading to put first, with the streak across from it (already escaped), or '' for none
 */
function hbHubTasksViewHtml(?array $state, string $titleHtml = ''): string
{
    // The steps fill from the left whichever tasks they are: first the collected ones, then the ones ready to be
    $tasks = $state['tasks'] ?? [];
    $collected = count(array_filter($tasks, fn(array $task): bool => $task['collected']));
    $ready = count(array_filter($tasks, fn(array $task): bool => $task['done'] && !$task['collected']));
    $steps = '';
    for ($i = 0; $i < count($tasks); $i++) {
        $steps .= '<li class="tasks-step' . ($i < $collected ? ' is-collected' : ($i < $collected + $ready ? ' is-done' : '')) . '"></li>';
    }
    $bonusCollected = $state['bonus']['collected'] ?? false;

    $timer = '<p class="tasks-timer" role="timer" data-tasks-timer>' . ($state === null ? 'Loading…' : 'New tasks in ' . hbHubTasksCountdown($state['seconds'])) . '</p>';
    $streak = '<p class="tasks-streak' . (($state['streak']['days'] ?? 0) > 0 ? ' is-on' : '') . (($state['streak']['today'] ?? false) ? ' is-today' : '') . '" data-tasks-streak>'
        . '<svg class="tasks-streak-flame" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5c.6 3.2-1.6 5-3.2 7A7 7 0 0 0 12 21.5a7 7 0 0 0 6.6-9.3c-.6 1.6-1.8 2.6-3.1 2.8 1-3.8-.5-8.6-3.5-12.5z"/></svg>'
        . '<span data-tasks-streak-text>' . ($state === null ? '' : hbHubTasksStreakText($state['streak'])) . '</span></p>';
    $top = $titleHtml === ''
        ? '<div class="tasks-top">' . $timer . $streak . '</div>'
        : '<div class="tasks-top tasks-head">' . $titleHtml . $streak . '</div>' . $timer;

    return '<div class="tasks' . ($state === null ? ' is-loading' : '') . '" data-tasks' . ($state === null
            ? ' data-tasks-lazy'
            : ' data-round="' . $state['round'] . '" data-seconds="' . $state['seconds'] . '"') . '>'
        . $top
        . '<div class="tasks-meter' . ($bonusCollected ? ' is-complete' : '') . '" data-tasks-meter>'
        . '<ol class="tasks-steps" aria-hidden="true" data-tasks-steps>' . $steps . '</ol>'
        . '<span class="tasks-meter-bonus" data-tasks-bonus>'
        . '<img class="tasks-meter-chip" src="/assets/images/icons/chip.svg" alt="">'
        . '+<span data-tasks-bonus-chips>' . number_format($state['bonus']['chips'] ?? HBHUB_TASKS_BONUS_CHIPS) . '</span>'
        . '</span>'
        . '</div>'
        . '<p class="tasks-goal" data-tasks-goal>' . ($state === null ? '' : htmlspecialchars(hbHubTasksGoalText($state))) . '</p>'
        . '<ol class="tasks-list" data-tasks-list>' . implode('', array_map('hbHubTasksRowHtml', $state['tasks'] ?? [])) . '</ol>'
        . '<template data-tasks-template>' . hbHubTasksRowHtml(null) . '</template>'
        . '<p class="tasks-message" role="status" data-tasks-message></p>'
        . '</div>';
}

/**
 * Seconds as "H:MM:SS", the same as tasks.js (and casino.js for the daily chips) shows a countdown.
 */
function hbHubTasksCountdown(int $seconds): string
{
    return sprintf('%d:%02d:%02d', intdiv($seconds, 3600), intdiv($seconds, 60) % 60, $seconds % 60);
}
