<?php
// Minesweeper's games, kept on the server so the leaderboard can trust them: the browser never knows where the mines
// are, like Wordle never knows the word. The game in the frame (assets/games/minesweeper/js/main.js) sends each square it
// opens to games/minesweeper/move, and gets back the squares that opened (with their numbers). Flags stay in the
// browser, they don't change anything here.
// The mines are placed on the first click, away from the square clicked and the 8 around it, so the first click always
// opens an area. Each game is one row in HBHub-MinesweeperGames, made by that first click: gameCells has one character
// per square, row by row ('0' hidden, '1' opened, '2' mine), and is emptied once the game is over, when only the
// result and the time are needed. The time is the server's own, from the first click to the one that won.
// Starting a game ends the user's game that's still being played (as left), so there's only ever one, and a game you
// walk away from counts as played but not won.
// Anticheat: as the mines never leave the server, the only way left to cheat is a bot that solves the board and clicks
// for you, faster than any person can. So a win is checked once, when it happens: the fewest clicks the board can be
// won in (its "3BV", gameClicksNeeded) against the time. Faster than HBHUB_MINESWEEPER_MAX_CLICKS_PER_SECOND and it
// ends as "too fast" instead of won, which counts as played but not won, so it never goes on the leaderboard. It's one
// pass over the board per win, so it costs the server (and the player) next to nothing.
// The game in the frame also checks that every click on the board came from a real mouse, finger or key (a click made
// by code, like one typed into the console, isn't "trusted" in the browser), and if one didn't, it stops the game and
// says so here (hbHubMinesweeperScripted()), which ends it as "scripted": played, but not won. Its functions are
// hidden from the console too. Code could still skip the board and ask for squares itself, but then the speed check
// above is what's left.
// Used by games/minesweeper/move (the JSON) and games/minesweeper/leaderboard, and by guestGames/minesweeper/move for
// the free Minesweeper without an account (hbHubMinesweeperGuestOpen(), whose game is a sealed token instead of a row).
require_once __DIR__ . '/../../database.php';
require_once __DIR__ . '/../../userSettings.php'; // whether a new game counts on the leaderboard

const HBHUB_MINESWEEPER_SIZES = [ // gameSize in HBHub-MinesweeperGames (squares on each side) => its difficulty
    9 => ['key' => 'easy', 'name' => 'Easy', 'mines' => 10],
    16 => ['key' => 'medium', 'name' => 'Medium', 'mines' => 40],
    30 => ['key' => 'hard', 'name' => 'Hard', 'mines' => 160],
];

const HBHUB_MINESWEEPER_PLAYING = 0; // gameResult in HBHub-MinesweeperGames
const HBHUB_MINESWEEPER_WON = 1;
const HBHUB_MINESWEEPER_LOST = 2;
const HBHUB_MINESWEEPER_LEFT = 3;
const HBHUB_MINESWEEPER_TOO_FAST = 4; // won, but faster than a person can click (see the anticheat above)
const HBHUB_MINESWEEPER_SCRIPTED = 5; // stopped by the game: a click on the board was made by code, not a person

// The anticheat's limit: clicks a second, kept up over a whole win. There's no chording here (opening the squares around
// a number in one go), so each of the board's clicks needed is a real click, sent after the answer to the one before it
// came back. The world's best players manage around 6-8 a second, with chording, so 10 without is well past any person
// and leaves room for a quick burst on a tiny Easy board.
const HBHUB_MINESWEEPER_MAX_CLICKS_PER_SECOND = 10;

const HBHUB_MINESWEEPER_HIDDEN = '0'; // a square in gameCells
const HBHUB_MINESWEEPER_OPENED = '1';
const HBHUB_MINESWEEPER_MINE = '2';

/**
 * The indexes (row * size + column) of the up to 8 squares around a square.
 *
 * @return int[]
 */
function hbHubMinesweeperNeighbours(int $size, int $index): array
{
    $row = intdiv($index, $size);
    $col = $index % $size;
    $neighbours = [];
    for ($r = max(0, $row - 1); $r <= min($size - 1, $row + 1); $r++) {
        for ($c = max(0, $col - 1); $c <= min($size - 1, $col + 1); $c++) {
            if ($r !== $row || $c !== $col) {
                $neighbours[] = $r * $size + $c;
            }
        }
    }
    return $neighbours;
}

/**
 * How many mines are around a square, or -1 when it's a mine itself.
 */
function hbHubMinesweeperNumber(string $cells, int $size, int $index): int
{
    if ($cells[$index] === HBHUB_MINESWEEPER_MINE) {
        return -1;
    }
    $mines = 0;
    foreach (hbHubMinesweeperNeighbours($size, $index) as $neighbour) {
        $mines += $cells[$neighbour] === HBHUB_MINESWEEPER_MINE ? 1 : 0;
    }
    return $mines;
}

/**
 * A new board with every square hidden and the mines placed at random, but not on $first or around it.
 */
function hbHubMinesweeperNewBoard(int $size, int $first): string
{
    $safe = array_flip([$first, ...hbHubMinesweeperNeighbours($size, $first)]);
    $spots = array_values(array_filter(range(0, $size * $size - 1), static fn (int $index): bool => !isset($safe[$index])));
    $spots = (new Random\Randomizer())->shuffleArray($spots); // the default engine is the secure one
    $cells = str_repeat(HBHUB_MINESWEEPER_HIDDEN, $size * $size);
    foreach (array_slice($spots, 0, HBHUB_MINESWEEPER_SIZES[$size]['mines']) as $index) {
        $cells[$index] = HBHUB_MINESWEEPER_MINE;
    }
    return $cells;
}

/**
 * Opens a square in $cells, and when no mine is around it, the squares around it too (and so on). Opening a mine
 * leaves $cells as it is. Returns the squares that opened, or null when it was a mine.
 *
 * @return int[]|null
 */
function hbHubMinesweeperOpenSquare(string &$cells, int $size, int $index): ?array
{
    if ($cells[$index] === HBHUB_MINESWEEPER_MINE) {
        return null;
    }
    $opened = [];
    $todo = [$index];
    while ($todo !== []) {
        $square = array_pop($todo);
        if ($cells[$square] !== HBHUB_MINESWEEPER_HIDDEN) {
            continue; // opened already (or a mine, which an empty square never has next to it)
        }
        $cells[$square] = HBHUB_MINESWEEPER_OPENED;
        $opened[] = $square;
        if (hbHubMinesweeperNumber($cells, $size, $square) === 0) {
            array_push($todo, ...hbHubMinesweeperNeighbours($size, $square));
        }
    }
    return $opened;
}

/**
 * The fewest clicks a board can be won in (known as its 3BV): one for each area of squares with no mines around them
 * (one click opens the whole area and its edge), plus one for each numbered square that isn't on the edge of such an
 * area. Works on any $cells with the mines in them, opened or not.
 */
function hbHubMinesweeperClicksNeeded(string $cells, int $size): int
{
    $squares = $size * $size;
    $numbers = [];
    for ($index = 0; $index < $squares; $index++) {
        $numbers[$index] = hbHubMinesweeperNumber($cells, $size, $index);
    }
    $done = []; // index => true for the squares an area's click opens
    $clicks = 0;
    for ($index = 0; $index < $squares; $index++) {
        if ($numbers[$index] !== 0 || isset($done[$index])) {
            continue;
        }
        $clicks++; // a new area: flood it like a click would
        $done[$index] = true;
        $todo = [$index];
        while ($todo !== []) {
            foreach (hbHubMinesweeperNeighbours($size, array_pop($todo)) as $neighbour) {
                if (!isset($done[$neighbour])) {
                    $done[$neighbour] = true; // never a mine: an empty square has none next to it
                    if ($numbers[$neighbour] === 0) {
                        $todo[] = $neighbour;
                    }
                }
            }
        }
    }
    for ($index = 0; $index < $squares; $index++) {
        $clicks += $numbers[$index] > 0 && !isset($done[$index]) ? 1 : 0;
    }
    return $clicks;
}

/**
 * Whether every square without a mine is open.
 */
function hbHubMinesweeperIsWon(string $cells): bool
{
    return !str_contains($cells, HBHUB_MINESWEEPER_HIDDEN);
}

/**
 * The user's fastest win on a size, in ms, or null before their first.
 */
function hbHubMinesweeperBest(PDO $db, int $userId, int $size): ?int
{
    $statement = $db->prepare('SELECT MIN(gameMs) FROM `HBHub-MinesweeperGames` WHERE userId = ? AND gameSize = ? AND gameResult = ?');
    $statement->execute([$userId, $size, HBHUB_MINESWEEPER_WON]);
    $best = $statement->fetchColumn();
    return $best !== null && $best !== false ? (int) $best : null;
}

/**
 * Opens a square: in the game $gameId, or, when it's null, in a new game on a board of $size (the first click, which
 * places the mines). Returns what the page needs, or an error code:
 * ['game' => id, 'result' => HBHUB_MINESWEEPER_*, 'cells' => [[row, col, number], ...]]. 'cells' has the squares
 * that opened, and once the game is over, every square on the board (number -1 for a mine). A won game also has
 * 'ms' (its time), 'best' (the user's fastest on the size, this one included) and 'isBest'. So does a win that was too
 * fast (HBHUB_MINESWEEPER_TOO_FAST), but its time doesn't count for 'best' (null without another win), and 'isBest' is
 * false.
 * Errors: 'badRequest' (no such size or square), 'notFound' (not the user's game) and 'gameOver' (the game is won,
 * lost or left already, like when another tab started a new one). Opening a square that's open already does nothing,
 * so a double click is fine.
 */
function hbHubMinesweeperOpen(PDO $db, int $userId, ?int $gameId, mixed $size, mixed $row, mixed $col): array|string
{
    $db->beginTransaction();
    try {
        if ($gameId === null) {
            $size = filter_var($size, FILTER_VALIDATE_INT);
            if (!isset(HBHUB_MINESWEEPER_SIZES[$size])) {
                $db->rollBack();
                return 'badRequest';
            }
        } else {
            $statement = $db->prepare('SELECT gameSize, gameCells, gameResult FROM `HBHub-MinesweeperGames` WHERE gameId = ? AND userId = ? FOR UPDATE');
            $statement->execute([$gameId, $userId]);
            $game = $statement->fetch();
            if ($game === false) {
                $db->rollBack();
                return 'notFound';
            }
            if ((int) $game['gameResult'] !== HBHUB_MINESWEEPER_PLAYING) {
                $db->rollBack();
                return 'gameOver';
            }
            $size = (int) $game['gameSize'];
            $cells = $game['gameCells'];
        }

        $row = filter_var($row, FILTER_VALIDATE_INT, ['options' => ['min_range' => 0, 'max_range' => $size - 1]]);
        $col = filter_var($col, FILTER_VALIDATE_INT, ['options' => ['min_range' => 0, 'max_range' => $size - 1]]);
        if ($row === false || $col === false) {
            $db->rollBack();
            return 'badRequest';
        }
        $index = $row * $size + $col;

        if ($gameId === null) {
            // The game still being played (another tab, or one the user walked away from) ends as left
            $db->prepare('UPDATE `HBHub-MinesweeperGames` SET gameResult = ?, gameCells = \'\', gameEndTimestamp = UTC_TIMESTAMP(3)
                WHERE userId = ? AND gameResult = ?')
                ->execute([HBHUB_MINESWEEPER_LEFT, $userId, HBHUB_MINESWEEPER_PLAYING]);
            $cells = hbHubMinesweeperNewBoard($size, $index);
            $db->prepare('INSERT INTO `HBHub-MinesweeperGames` (userId, gameSize, gameCells, gameResult, gameLeaderboard, gameStartTimestamp)
                VALUES (?, ?, ?, ?, ?, UTC_TIMESTAMP(3))')
                ->execute([$userId, $size, $cells, HBHUB_MINESWEEPER_PLAYING, hbHubLeaderboardsFlag($db, $userId)]);
            $gameId = (int) $db->lastInsertId();
        }

        $opened = hbHubMinesweeperOpenSquare($cells, $size, $index);
        $result = match (true) {
            $opened === null => HBHUB_MINESWEEPER_LOST,
            hbHubMinesweeperIsWon($cells) => HBHUB_MINESWEEPER_WON,
            default => HBHUB_MINESWEEPER_PLAYING,
        };

        $ms = null;
        $clicksNeeded = null;
        if ($result === HBHUB_MINESWEEPER_WON) {
            // The time from the first click (TIMESTAMPDIFF in microseconds, as datetime(3) has ms), and the anticheat:
            // the clicks after the first one (which started the clock) can't have come faster than the limit
            $statement = $db->prepare('SELECT TIMESTAMPDIFF(MICROSECOND, gameStartTimestamp, UTC_TIMESTAMP(3)) DIV 1000
                FROM `HBHub-MinesweeperGames` WHERE gameId = ?');
            $statement->execute([$gameId]);
            $ms = max(0, (int) $statement->fetchColumn());
            $clicksNeeded = hbHubMinesweeperClicksNeeded($cells, $size);
            if (($clicksNeeded - 1) * 1000 > HBHUB_MINESWEEPER_MAX_CLICKS_PER_SECOND * $ms) {
                $result = HBHUB_MINESWEEPER_TOO_FAST;
            }
        }

        if ($result === HBHUB_MINESWEEPER_PLAYING) {
            $db->prepare('UPDATE `HBHub-MinesweeperGames` SET gameCells = ? WHERE gameId = ?')->execute([$cells, $gameId]);
        } else {
            // Over: only the result (and a win's time and clicks needed) is kept
            $db->prepare('UPDATE `HBHub-MinesweeperGames` SET gameCells = \'\', gameResult = ?, gameEndTimestamp = UTC_TIMESTAMP(3),
                    gameMs = ?, gameClicksNeeded = ?
                WHERE gameId = ?')
                ->execute([$result, $ms, $clicksNeeded, $gameId]);
        }
        $db->commit();
    } catch (Throwable $e) {
        $db->rollBack();
        throw $e;
    }

    $squares = $result === HBHUB_MINESWEEPER_PLAYING ? $opened : range(0, $size * $size - 1);
    $view = [
        'game' => $gameId,
        'result' => $result,
        'cells' => array_map(static fn (int $square): array => [intdiv($square, $size), $square % $size,
            hbHubMinesweeperNumber($cells, $size, $square)], $squares),
    ];
    if ($ms !== null) { // won, or too fast
        $view['ms'] = $ms;
        $view['best'] = hbHubMinesweeperBest($db, $userId, $size);
        $view['isBest'] = $result === HBHUB_MINESWEEPER_WON && $view['best'] === $ms;
    }
    return $view;
}

/**
 * Ends the user's game $gameId as scripted, when the game in the frame saw a click made by code. Returns the same
 * shape as hbHubMinesweeperOpen() without cells (['game' => id, 'result' => HBHUB_MINESWEEPER_SCRIPTED]), or
 * 'notFound' / 'gameOver' like it.
 */
function hbHubMinesweeperScripted(PDO $db, int $userId, int $gameId): array|string
{
    $statement = $db->prepare('UPDATE `HBHub-MinesweeperGames` SET gameResult = ?, gameCells = \'\', gameEndTimestamp = UTC_TIMESTAMP(3)
        WHERE gameId = ? AND userId = ? AND gameResult = ?');
    $statement->execute([HBHUB_MINESWEEPER_SCRIPTED, $gameId, $userId, HBHUB_MINESWEEPER_PLAYING]);
    if ($statement->rowCount() === 0) {
        $statement = $db->prepare('SELECT 1 FROM `HBHub-MinesweeperGames` WHERE gameId = ? AND userId = ?');
        $statement->execute([$gameId, $userId]);
        return $statement->fetchColumn() === false ? 'notFound' : 'gameOver';
    }
    return ['game' => $gameId, 'result' => HBHUB_MINESWEEPER_SCRIPTED];
}

/**
 * Guests (the free Minesweeper at /play/minesweeper, guestGames/minesweeper/move): the same as hbHubMinesweeperOpen(),
 * but the game isn't a row in the database. It's $game, from the guest's sealed token (null for the first click,
 * which places the mines on a board of $size): ['size' => 9|16|30, 'cells' => like gameCells, 'start' => the first
 * click's server time in ms, 'result' => HBHUB_MINESWEEPER_*]. Guests have no leaderboard, so there's no anticheat (a
 * win is just won), no best time ('best' null, 'isBest' false), and a guest who sends an older token again can take a
 * move back, which only matters to them.
 * Returns [the game after the click, to seal again, and the view like hbHubMinesweeperOpen()'s without 'game'], or the
 * same error codes ('badRequest', 'gameOver').
 *
 * @return array{0: array, 1: array}|string
 */
function hbHubMinesweeperGuestOpen(?array $game, mixed $size, mixed $row, mixed $col): array|string
{
    if ($game === null) {
        $size = filter_var($size, FILTER_VALIDATE_INT);
        if (!isset(HBHUB_MINESWEEPER_SIZES[$size])) {
            return 'badRequest';
        }
    } else {
        $size = $game['size'] ?? null;
        $cells = $game['cells'] ?? null;
        if (!is_int($size) || !isset(HBHUB_MINESWEEPER_SIZES[$size]) || !is_string($cells) || !is_int($game['start'] ?? null)) {
            return 'badRequest';
        }
        if (($game['result'] ?? null) !== HBHUB_MINESWEEPER_PLAYING || strlen($cells) !== $size * $size) {
            return 'gameOver';
        }
    }

    $row = filter_var($row, FILTER_VALIDATE_INT, ['options' => ['min_range' => 0, 'max_range' => $size - 1]]);
    $col = filter_var($col, FILTER_VALIDATE_INT, ['options' => ['min_range' => 0, 'max_range' => $size - 1]]);
    if ($row === false || $col === false) {
        return 'badRequest';
    }
    $index = $row * $size + $col;
    $now = (int) floor(microtime(true) * 1000);
    if ($game === null) {
        $cells = hbHubMinesweeperNewBoard($size, $index);
        $game = ['size' => $size, 'start' => $now];
    }

    $opened = hbHubMinesweeperOpenSquare($cells, $size, $index);
    $result = match (true) {
        $opened === null => HBHUB_MINESWEEPER_LOST,
        hbHubMinesweeperIsWon($cells) => HBHUB_MINESWEEPER_WON,
        default => HBHUB_MINESWEEPER_PLAYING,
    };

    $squares = $result === HBHUB_MINESWEEPER_PLAYING ? $opened : range(0, $size * $size - 1);
    $view = [
        'result' => $result,
        'cells' => array_map(static fn (int $square): array => [intdiv($square, $size), $square % $size,
            hbHubMinesweeperNumber($cells, $size, $square)], $squares),
    ];
    if ($result === HBHUB_MINESWEEPER_WON) {
        $view += ['ms' => max(0, $now - $game['start']), 'best' => null, 'isBest' => false];
    }
    // Over: like for members, the board isn't needed any more
    return [['cells' => $result === HBHUB_MINESWEEPER_PLAYING ? $cells : '', 'result' => $result] + $game, $view];
}

/**
 * A time in ms as the leaderboard and the page show it, like "12.34 s" or "1:02.50".
 */
function hbHubMinesweeperTime(int $ms): string
{
    $seconds = intdiv($ms, 1000);
    $hundredths = intdiv($ms % 1000, 10);
    return $seconds >= 60
        ? sprintf('%d:%02d.%02d', intdiv($seconds, 60), $seconds % 60, $hundredths)
        : sprintf('%d.%02d s', $seconds, $hundredths);
}
