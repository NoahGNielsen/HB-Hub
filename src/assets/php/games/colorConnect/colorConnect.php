<?php
// Color Connect's games, kept on the server so the leaderboard can trust them: the server makes the puzzle and keeps
// the answer it was made from, and the browser only ever gets the dots (like Sudoku never sends its answer). The page
// (games/color-connect/, assets/js/colorConnect.js) asks games/color-connect/move for a new game, a hint, a pause, and
// to check the board once every pair is joined and every square filled; the lines you draw stay in the browser until
// then.
//
// A board is size x size squares, row by row (index = row * size + column). A puzzle is kept as one character per
// square: '.' for an empty square, or 'a', 'b', 'c', ... for a dot of the first, second, third colour. Every colour
// has exactly two dots. A line ("path") is the list of squares it goes through, from one of its dots to the other, each
// next to the one before (up, down, left or right). The answer is every colour's path, kept as text: the squares of a
// path joined by ',' and the paths (in colour order) by ';', like "0,1,6;2,3,8,7".
//
// A new puzzle starts from one random line through every square of the board (a Hamiltonian path: a snake going up and
// down the rows, then scrambled with "backbite" moves, hbHubColorConnectWalk()), which is then cut into
// HBHUB_COLOR_CONNECT_LEVELS[...]['colors'] pieces of at least HBHUB_COLOR_CONNECT_MIN_LENGTH squares. The two ends
// of each piece are its dots. A cut that puts a colour's two dots right next to each other is thrown away and made
// again. That makes sure every puzzle can be solved and fills the board, but not that the answer is the only one, so
// the server doesn't compare the board with its answer: any board where every pair is joined and every square is
// filled counts (hbHubColorConnectCheck()). The answer is only used for hints. Making one takes the server a few ms.
//
// Each game is one row in HBHub-ColorConnectGames, made when it starts. Starting a game ends the user's game that's
// still being played (as left), so there's only ever one. gamePuzzle and gameSolution are emptied once it's over, when
// only the result and the time are needed.
//
// The time is the server's own: from the start to the board being checked, minus the time it was paused. The page
// pauses it (action=pause) when you press Pause or leave the page (another tab, the phone's lock screen, closing it),
// and carries on (action=resume) when you come back, so it matches the clock on the page. A pause that never arrives
// (no connection) just means the clock kept running.
//
// What counts on the leaderboard (games/color-connect/leaderboard) is a solve without a hint
// (HBHUB_COLOR_CONNECT_SOLVED). A solve with hints is HBHUB_COLOR_CONNECT_HINTED: played and solved, but not ranked.
// Anticheat: like Sudoku, what's left to cheat with is a solver drawing the lines faster than any person, so a solve
// faster than HBHUB_COLOR_CONNECT_MIN_MS_PER_SQUARE for every square on the board ends as "too fast" instead, which
// doesn't count either.
//
// Used by games/color-connect/move (the JSON), games/color-connect/index (the game being played, and the best times)
// and games/color-connect/leaderboard.
require_once __DIR__ . '/../../database.php';
require_once __DIR__ . '/../../userSettings.php'; // whether a new game counts on the leaderboard

const HBHUB_COLOR_CONNECT_LEVELS = [ // gameLevel in HBHub-ColorConnectGames => the level, as LEVELS in colorConnect.js
    // size: squares on each side. colors: [fewest, most] pairs of dots. Fewer colours on a board means longer lines
    // that wind around more, so the counts stay near the size.
    1 => ['key' => 'easy', 'name' => 'Easy', 'size' => 5, 'colors' => [4, 5]],
    2 => ['key' => 'medium', 'name' => 'Medium', 'size' => 7, 'colors' => [6, 7]],
    3 => ['key' => 'hard', 'name' => 'Hard', 'size' => 9, 'colors' => [8, 10]],
    4 => ['key' => 'expert', 'name' => 'Expert', 'size' => 12, 'colors' => [11, 14]],
];
const HBHUB_COLOR_CONNECT_MAX_COLORS = 14; // the most colours any level has, as COLOR_NAMES in colorConnect.js
const HBHUB_COLOR_CONNECT_MIN_LENGTH = 3; // the fewest squares in a line, both dots included
const HBHUB_COLOR_CONNECT_TRIES = 200; // how many cuts to try before starting again from a new line

const HBHUB_COLOR_CONNECT_PLAYING = 0; // gameResult in HBHub-ColorConnectGames
const HBHUB_COLOR_CONNECT_SOLVED = 1;
const HBHUB_COLOR_CONNECT_HINTED = 2; // solved, but with a hint, so it isn't ranked
const HBHUB_COLOR_CONNECT_LEFT = 3;
const HBHUB_COLOR_CONNECT_TOO_FAST = 4; // solved faster than a person can draw it (see the anticheat above)

// The anticheat's floor: ms for each square on the board. Drawing a line is one long drag, so a fast player covers a
// square in a few hundred ms, and has to work out where the lines go first. 75 ms a square (under 2 s for all of Easy,
// 11 s for Expert) is past anyone who's looking at the board.
const HBHUB_COLOR_CONNECT_MIN_MS_PER_SQUARE = 75;

/**
 * The squares next to square $i (up, down, left, right) on a board $size squares wide.
 *
 * @return int[]
 */
function hbHubColorConnectNeighbours(int $i, int $size): array
{
    $row = intdiv($i, $size);
    $col = $i % $size;
    $next = [];
    if ($row > 0) {
        $next[] = $i - $size;
    }
    if ($row < $size - 1) {
        $next[] = $i + $size;
    }
    if ($col > 0) {
        $next[] = $i - 1;
    }
    if ($col < $size - 1) {
        $next[] = $i + 1;
    }
    return $next;
}

/**
 * Whether squares $a and $b are next to each other (up, down, left or right) on a board $size squares wide.
 */
function hbHubColorConnectTouching(int $a, int $b, int $size): bool
{
    $rowA = intdiv($a, $size);
    $rowB = intdiv($b, $size);
    return ($rowA === $rowB && abs($a - $b) === 1) || abs($a - $b) === $size;
}

/**
 * A random line through every square of a $size x $size board, once each: a snake up and down the rows, scrambled by
 * backbite moves. A backbite joins one end of the line to a square next to it that's further along the line, and cuts
 * the line just after that square, turning the bit in between round, so it's still one line through every square, with
 * a new end. Returns the squares in order.
 *
 * @return int[]
 */
function hbHubColorConnectWalk(int $size): array
{
    $length = $size * $size;
    $path = [];
    for ($row = 0; $row < $size; $row++) {
        for ($k = 0; $k < $size; $k++) {
            $path[] = $row * $size + ($row % 2 ? $size - 1 - $k : $k);
        }
    }
    $pos = array_flip($path); // square => where it is on the line

    $reverse = static function (int $from, int $to) use (&$path, &$pos): void {
        while ($from < $to) {
            [$path[$from], $path[$to]] = [$path[$to], $path[$from]];
            $pos[$path[$from]] = $from;
            $pos[$path[$to]] = $to;
            $from++;
            $to--;
        }
    };

    $moves = $length * 30;
    for ($move = 0; $move < $moves; $move++) {
        if (random_int(0, 1)) { // from the end of the line
            $next = hbHubColorConnectNeighbours($path[$length - 1], $size);
            $k = $pos[$next[random_int(0, count($next) - 1)]];
            if ($k < $length - 2) {
                $reverse($k + 1, $length - 1);
            }
        } else { // from the start
            $next = hbHubColorConnectNeighbours($path[0], $size);
            $k = $pos[$next[random_int(0, count($next) - 1)]];
            if ($k > 1) {
                $reverse(0, $k - 1);
            }
        }
    }
    return $path;
}

/**
 * $count random lengths of at least HBHUB_COLOR_CONNECT_MIN_LENGTH that add up to $total, any split as likely as any
 * other (the squares left over are shared out by $count - 1 random cuts).
 *
 * @return int[]
 */
function hbHubColorConnectLengths(int $total, int $count): array
{
    $spare = $total - $count * HBHUB_COLOR_CONNECT_MIN_LENGTH;
    $cuts = [0, $spare];
    for ($k = 1; $k < $count; $k++) {
        $cuts[] = random_int(0, $spare);
    }
    sort($cuts);
    $lengths = [];
    for ($k = 1; $k <= $count; $k++) {
        $lengths[] = HBHUB_COLOR_CONNECT_MIN_LENGTH + $cuts[$k] - $cuts[$k - 1];
    }
    return $lengths;
}

/**
 * A new puzzle for a level (a key of HBHUB_COLOR_CONNECT_LEVELS):
 * ['puzzle' => one character per square, 'solution' => the paths as text, 'colors' => how many].
 */
function hbHubColorConnectMakePuzzle(int $level): array
{
    ['size' => $size, 'colors' => [$fewest, $most]] = HBHUB_COLOR_CONNECT_LEVELS[$level];
    while (true) {
        $walk = hbHubColorConnectWalk($size);
        for ($try = 0; $try < HBHUB_COLOR_CONNECT_TRIES; $try++) {
            $paths = [];
            $at = 0;
            foreach (hbHubColorConnectLengths($size * $size, random_int($fewest, $most)) as $length) {
                $paths[] = array_slice($walk, $at, $length);
                $at += $length;
            }
            foreach ($paths as $path) {
                if (hbHubColorConnectTouching($path[0], $path[count($path) - 1], $size)) {
                    continue 2; // two dots side by side make that colour nothing to solve
                }
            }
            shuffle($paths); // so the colours aren't in order along the line
            $puzzle = str_repeat('.', $size * $size);
            $texts = [];
            foreach ($paths as $color => $path) {
                $letter = chr(ord('a') + $color);
                $puzzle[$path[0]] = $letter;
                $puzzle[$path[count($path) - 1]] = $letter;
                $texts[] = implode(',', $path);
            }
            return ['puzzle' => $puzzle, 'solution' => implode(';', $texts), 'colors' => count($paths)];
        }
    }
}

/**
 * The dots of a puzzle: [colour => [square, square]].
 *
 * @return array<int, int[]>
 */
function hbHubColorConnectDots(string $puzzle): array
{
    $dots = [];
    for ($i = 0, $n = strlen($puzzle); $i < $n; $i++) {
        if ($puzzle[$i] !== '.') {
            $dots[ord($puzzle[$i]) - ord('a')][] = $i;
        }
    }
    ksort($dots);
    return $dots;
}

/**
 * Reads paths sent by the page (or kept as the answer): one per colour, in colour order, joined by ';', each a list of
 * squares joined by ','. An empty path (a colour with no line yet) is fine. Returns [colour => int[]], or null when it
 * isn't that: the wrong number of paths, or a square that isn't a number on the board. Whether the paths make sense is
 * up to hbHubColorConnectCheck().
 *
 * @return array<int, int[]>|null
 */
function hbHubColorConnectPaths(mixed $text, int $colors, int $size): ?array
{
    if (!is_string($text) || strlen($text) > 2000 || !preg_match('/^[0-9,;]*$/', $text)) {
        return null;
    }
    $parts = explode(';', $text);
    if (count($parts) !== $colors) {
        return null;
    }
    $paths = [];
    foreach ($parts as $part) {
        $path = [];
        if ($part !== '') {
            foreach (explode(',', $part) as $square) {
                if (!preg_match('/^[0-9]{1,3}$/', $square) || (int) $square >= $size * $size) {
                    return null;
                }
                $path[] = (int) $square;
            }
        }
        $paths[] = $path;
    }
    return $paths;
}

/**
 * Whether $paths (from hbHubColorConnectPaths()) solve the puzzle: every colour's path goes from one of its dots to
 * the other, one square to the next, without crossing another colour's dot, no square is used twice, and every square
 * on the board is used.
 */
function hbHubColorConnectCheck(string $puzzle, array $paths): bool
{
    $size = (int) round(sqrt(strlen($puzzle)));
    $dots = hbHubColorConnectDots($puzzle);
    if (count($paths) !== count($dots)) {
        return false;
    }
    $used = [];
    foreach ($paths as $color => $path) {
        $last = count($path) - 1;
        if ($last < 1 || !isset($dots[$color])) {
            return false;
        }
        [$a, $b] = $dots[$color];
        if (!(($path[0] === $a && $path[$last] === $b) || ($path[0] === $b && $path[$last] === $a))) {
            return false;
        }
        foreach ($path as $k => $square) {
            if (isset($used[$square])) {
                return false;
            }
            $used[$square] = true;
            if ($k > 0 && !hbHubColorConnectTouching($path[$k - 1], $square, $size)) {
                return false;
            }
            if ($k > 0 && $k < $last && $puzzle[$square] !== '.') {
                return false; // through a dot (its own colour's dots can only be the ends, checked above)
            }
        }
    }
    return count($used) === strlen($puzzle);
}

/**
 * A time as the page shows it: 0:45, 4:05, or 1:02:05 from an hour.
 */
function hbHubColorConnectTime(int $ms): string
{
    $seconds = intdiv($ms, 1000);
    return $seconds >= 3600
        ? sprintf('%d:%02d:%02d', intdiv($seconds, 3600), intdiv($seconds, 60) % 60, $seconds % 60)
        : sprintf('%d:%02d', intdiv($seconds, 60), $seconds % 60);
}

/**
 * The user's fastest ranked solve on each level, in ms: [level => ms], only the levels they've solved.
 *
 * @return array<int, int>
 */
function hbHubColorConnectBest(PDO $db, int $userId): array
{
    $statement = $db->prepare('SELECT gameLevel, MIN(gameMs) FROM `HBHub-ColorConnectGames` WHERE userId = ? AND gameResult = ? GROUP BY gameLevel');
    $statement->execute([$userId, HBHUB_COLOR_CONNECT_SOLVED]);
    return array_map('intval', $statement->fetchAll(PDO::FETCH_KEY_PAIR));
}

// The ms from a game's start to now, or to the start of the pause it's in, for hbHubColorConnectPlayedMs().
// TIMESTAMPDIFF in microseconds, as datetime(3) has ms. (Taking gamePausedMs off happens in PHP: it's unsigned, so
// taking it off in MySQL would fail for a negative.)
const HBHUB_COLOR_CONNECT_ELAPSED_SQL = 'TIMESTAMPDIFF(MICROSECOND, gameStartTimestamp, COALESCE(gamePausedTimestamp, UTC_TIMESTAMP(3))) DIV 1000 AS elapsedMs';

/**
 * How long a game has been played so far, in ms: from its start to now (or to the pause it's in), minus its pauses.
 * $game is its row, with 'elapsedMs' (see HBHUB_COLOR_CONNECT_ELAPSED_SQL) and 'gamePausedMs'.
 */
function hbHubColorConnectPlayedMs(array $game): int
{
    return max(0, (int) $game['elapsedMs'] - (int) $game['gamePausedMs']);
}

/**
 * The game the user is playing now, for the page: ['game' => id, 'level' => key, 'puzzle' => one character per
 * square, 'hints' => n, 'ms' => played so far], or null when there isn't one.
 */
function hbHubColorConnectCurrent(PDO $db, int $userId): ?array
{
    $statement = $db->prepare('SELECT gameId, gameLevel, gamePuzzle, gameHints, gamePausedMs, ' . HBHUB_COLOR_CONNECT_ELAPSED_SQL . '
        FROM `HBHub-ColorConnectGames` WHERE userId = ? AND gameResult = ? ORDER BY gameId DESC LIMIT 1');
    $statement->execute([$userId, HBHUB_COLOR_CONNECT_PLAYING]);
    $game = $statement->fetch();
    if ($game === false || !isset(HBHUB_COLOR_CONNECT_LEVELS[(int) $game['gameLevel']])) {
        return null;
    }
    return [
        'game' => (int) $game['gameId'],
        'level' => HBHUB_COLOR_CONNECT_LEVELS[(int) $game['gameLevel']]['key'],
        'puzzle' => $game['gamePuzzle'],
        'hints' => (int) $game['gameHints'],
        'ms' => hbHubColorConnectPlayedMs($game),
    ];
}

/**
 * Starts a new game on a level (its key, like 'medium'), ending the one the user was playing (as left). Returns the
 * same shape as hbHubColorConnectCurrent(), or 'badRequest' for no such level.
 */
function hbHubColorConnectNew(PDO $db, int $userId, mixed $levelKey): array|string
{
    $level = null;
    foreach (HBHUB_COLOR_CONNECT_LEVELS as $number => $info) {
        if ($info['key'] === $levelKey) {
            $level = $number;
        }
    }
    if ($level === null) {
        return 'badRequest';
    }
    $made = hbHubColorConnectMakePuzzle($level); // before the transaction, so nothing waits on it

    $db->beginTransaction();
    try {
        $db->prepare('UPDATE `HBHub-ColorConnectGames` SET gameResult = ?, gamePuzzle = \'\', gameSolution = \'\', gamePausedTimestamp = NULL,
                gameEndTimestamp = UTC_TIMESTAMP(3)
            WHERE userId = ? AND gameResult = ?')
            ->execute([HBHUB_COLOR_CONNECT_LEFT, $userId, HBHUB_COLOR_CONNECT_PLAYING]);
        $db->prepare('INSERT INTO `HBHub-ColorConnectGames` (userId, gameLevel, gamePuzzle, gameSolution, gameResult, gameLeaderboard, gameStartTimestamp)
            VALUES (?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(3))')
            ->execute([$userId, $level, $made['puzzle'], $made['solution'], HBHUB_COLOR_CONNECT_PLAYING, hbHubLeaderboardsFlag($db, $userId)]);
        $gameId = (int) $db->lastInsertId();
        $db->commit();
    } catch (Throwable $e) {
        $db->rollBack();
        throw $e;
    }
    return ['game' => $gameId, 'level' => $levelKey, 'puzzle' => $made['puzzle'], 'hints' => 0, 'ms' => 0];
}

/**
 * The user's game $gameId while it's being played, locked (FOR UPDATE, so call it in a transaction), or an error code:
 * 'notFound' (not the user's game) or 'gameOver' (solved or left already, like when another tab started a new one).
 */
function hbHubColorConnectLock(PDO $db, int $userId, int $gameId): array|string
{
    $statement = $db->prepare('SELECT gameLevel, gamePuzzle, gameSolution, gameHints, gameResult, gamePausedMs, ' . HBHUB_COLOR_CONNECT_ELAPSED_SQL . '
        FROM `HBHub-ColorConnectGames` WHERE gameId = ? AND userId = ? FOR UPDATE');
    $statement->execute([$gameId, $userId]);
    $game = $statement->fetch();
    if ($game === false) {
        return 'notFound';
    }
    return (int) $game['gameResult'] === HBHUB_COLOR_CONNECT_PLAYING ? $game : 'gameOver';
}

/**
 * Pauses ($pause true) or carries on with the user's game $gameId. Doing it twice is fine: a pause while paused does
 * nothing. Returns ['game' => id, 'ms' => played so far], or 'notFound' / 'gameOver' like hbHubColorConnectLock().
 */
function hbHubColorConnectPause(PDO $db, int $userId, int $gameId, bool $pause): array|string
{
    $db->beginTransaction();
    try {
        $game = hbHubColorConnectLock($db, $userId, $gameId);
        if (is_string($game)) {
            $db->rollBack();
            return $game;
        }
        if ($pause) {
            $db->prepare('UPDATE `HBHub-ColorConnectGames` SET gamePausedTimestamp = UTC_TIMESTAMP(3) WHERE gameId = ? AND gamePausedTimestamp IS NULL')
                ->execute([$gameId]);
        } else {
            $db->prepare('UPDATE `HBHub-ColorConnectGames`
                SET gamePausedMs = gamePausedMs + GREATEST(0, TIMESTAMPDIFF(MICROSECOND, gamePausedTimestamp, UTC_TIMESTAMP(3)) DIV 1000),
                    gamePausedTimestamp = NULL
                WHERE gameId = ? AND gamePausedTimestamp IS NOT NULL')
                ->execute([$gameId]);
        }
        $game = hbHubColorConnectLock($db, $userId, $gameId); // again, for the time after it
        $db->commit();
    } catch (Throwable $e) {
        $db->rollBack();
        throw $e;
    }
    return ['game' => $gameId, 'ms' => hbHubColorConnectPlayedMs($game)];
}

/**
 * A hint in the user's game $gameId: the whole line of one colour, as the answer has it. That's colour $color (0 up,
 * or -1 for any) unless the page's line for it ($paths, the lines as the page has them) is already that one, otherwise a
 * random colour whose line isn't. Counts as a hint, so the game won't be ranked.
 * Returns ['game' => id, 'color' => n, 'path' => int[] (from one dot to the other), 'hints' => used so far], or
 * 'badRequest' (no such colour or lines, or every line is the answer's already), 'notFound' or 'gameOver'.
 */
function hbHubColorConnectHint(PDO $db, int $userId, int $gameId, mixed $color, mixed $paths): array|string
{
    $db->beginTransaction();
    try {
        $game = hbHubColorConnectLock($db, $userId, $gameId);
        if (is_string($game)) {
            $db->rollBack();
            return $game;
        }
        $puzzle = $game['gamePuzzle'];
        $size = (int) round(sqrt(strlen($puzzle)));
        $colors = count(hbHubColorConnectDots($puzzle));
        $solution = hbHubColorConnectPaths($game['gameSolution'], $colors, $size);
        $paths = hbHubColorConnectPaths($paths, $colors, $size);
        $color = filter_var($color, FILTER_VALIDATE_INT, ['options' => ['min_range' => -1, 'max_range' => $colors - 1]]);
        if ($solution === null || $paths === null || $color === false) {
            $db->rollBack();
            return 'badRequest';
        }
        // A line is the answer's when it's the same squares, from either end
        $isDone = static fn (int $c): bool => $paths[$c] === $solution[$c] || $paths[$c] === array_reverse($solution[$c]);
        if ($color < 0 || $isDone($color)) {
            $open = array_values(array_filter(range(0, $colors - 1), static fn (int $c): bool => !$isDone($c)));
            if ($open === []) {
                $db->rollBack();
                return 'badRequest';
            }
            $color = $open[random_int(0, count($open) - 1)];
        }
        $db->prepare('UPDATE `HBHub-ColorConnectGames` SET gameHints = LEAST(gameHints + 1, 65535) WHERE gameId = ?')->execute([$gameId]);
        $db->commit();
    } catch (Throwable $e) {
        $db->rollBack();
        throw $e;
    }
    return ['game' => $gameId, 'color' => $color, 'path' => $solution[$color], 'hints' => (int) $game['gameHints'] + 1];
}

/**
 * Checks the lines $paths of the user's game $gameId, and ends it when they solve it: solved, solved with hints, or
 * too fast (the anticheat). Returns ['game' => id, 'result' => HBHUB_COLOR_CONNECT_*, 'ms' => its time,
 * 'hints' => n, 'best' => the user's fastest ranked solve on the level (this one included) or null, 'isBest',
 * 'solved' => their ranked solves on the level], or 'notSolved' (a pair isn't joined or a square is empty),
 * 'badRequest', 'notFound' or 'gameOver'.
 */
function hbHubColorConnectSolve(PDO $db, int $userId, int $gameId, mixed $paths): array|string
{
    $db->beginTransaction();
    try {
        $game = hbHubColorConnectLock($db, $userId, $gameId);
        if (is_string($game)) {
            $db->rollBack();
            return $game;
        }
        $puzzle = $game['gamePuzzle'];
        $squares = strlen($puzzle);
        $paths = hbHubColorConnectPaths($paths, count(hbHubColorConnectDots($puzzle)), (int) round(sqrt($squares)));
        if ($paths === null) {
            $db->rollBack();
            return 'badRequest';
        }
        if (!hbHubColorConnectCheck($puzzle, $paths)) {
            $db->rollBack();
            return 'notSolved';
        }

        $ms = hbHubColorConnectPlayedMs($game); // a board checked while paused ends at the start of the pause
        $hints = (int) $game['gameHints'];
        $result = match (true) {
            $hints > 0 => HBHUB_COLOR_CONNECT_HINTED,
            $ms < $squares * HBHUB_COLOR_CONNECT_MIN_MS_PER_SQUARE => HBHUB_COLOR_CONNECT_TOO_FAST,
            default => HBHUB_COLOR_CONNECT_SOLVED,
        };
        // Over: only the result and the time are kept
        $db->prepare('UPDATE `HBHub-ColorConnectGames` SET gameResult = ?, gameMs = ?, gamePuzzle = \'\', gameSolution = \'\',
                gamePausedTimestamp = NULL, gameEndTimestamp = UTC_TIMESTAMP(3)
            WHERE gameId = ?')
            ->execute([$result, $ms, $gameId]);
        $db->commit();
    } catch (Throwable $e) {
        $db->rollBack();
        throw $e;
    }

    $level = (int) $game['gameLevel'];
    $statement = $db->prepare('SELECT MIN(gameMs) AS best, COUNT(*) AS solved FROM `HBHub-ColorConnectGames`
        WHERE userId = ? AND gameLevel = ? AND gameResult = ?');
    $statement->execute([$userId, $level, HBHUB_COLOR_CONNECT_SOLVED]);
    $totals = $statement->fetch();
    $best = $totals['best'] !== null ? (int) $totals['best'] : null;
    return [
        'game' => $gameId,
        'result' => $result,
        'ms' => $ms,
        'hints' => $hints,
        'best' => $best,
        'isBest' => $result === HBHUB_COLOR_CONNECT_SOLVED && $best === $ms,
        'solved' => (int) $totals['solved'],
    ];
}
