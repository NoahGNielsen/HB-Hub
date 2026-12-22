<?php
// The rules of Tetris Climb: one player's well and how far up they are. Multiplayer Tetris where clearing lines climbs
// a tower, and big clears send rubble (rows with one hole) to the others. Pure: no database and no clock. The round
// around it (who sends to whom, bots, who is out) is in game.php, and the rooms in room.php.
//
// Everything about moving a piece is Tetris's own (../blockfall/blockfall.php: the well, the pieces, the bags, turning,
// wall kicks, hold), so only what's different is here: locking, gravity, and the climb.
//
// THE RULES ARE ALSO IN assets/js/climbRules.js, function by function, and have to give exactly the same numbers: the
// game is played in the browser, and the server plays every input along on its own copy (hbHubClimbReport() in
// game.php). Only whole numbers. tools/climb/parity.sh plays the same random games through both and compares them, so run
// it after every change to either.
//
// The rules:
// - Heights are in centimetres. A clear climbs HBHUB_CLIMB_LINE_CM (or HBHUB_CLIMB_SPIN_CM for a spin), half as much
//   again for a back-to-back, plus HBHUB_CLIMB_COMBO_CM for each clear in a row before it, plus HBHUB_CLIMB_FULL_CM for
//   emptying the well.
// - HBHUB_CLIMB_FLOORS are the checkpoints. Once one is reached you never fall below it.
// - A clear also makes rubble: HBHUB_CLIMB_LINE_RUBBLE / HBHUB_CLIMB_SPIN_RUBBLE rows, 1 more for a back-to-back, 1 more
//   for every second clear of a combo (at most HBHUB_CLIMB_COMBO_RUBBLE_MAX), HBHUB_CLIMB_FULL_RUBBLE for a full clear.
//   It first cancels what's in your own queue, row for row, and only what's left is sent ('out').
// - Rubble sent to you waits in 'queue' for HBHUB_CLIMB_WARN_TICKS, and then comes up under your stack the next time a
//   piece locks without clearing anything, at most HBHUB_CLIMB_RISE_MAX rows a piece. Each row takes you
//   HBHUB_CLIMB_SLIP_CM down (not below the checkpoint).
// - The speed follows the checkpoint and the minutes played (hbHubClimbLevel()).
// - It's over ('over') when a piece doesn't fit at the top or rubble pushes the stack out of it ('top'), or when the time
//   is up ('time'). What counts is the highest you've been ('top').
//
// The state is Tetris's (hbHubBlockfallFresh()) with these on top: limit (ticks in the round), height and top (cm), floor
// (index in HBHUB_CLIMB_FLOORS), combo (clears in a row so far), queue (list of [rows, hole column, tick it's ready on,
// seat it came from]), got (how many attacks have been put in it, ever), sent, blocked and rubble (rows sent, cancelled
// and taken, for the stats), by (whose rubble came up last: who gets the KO) and out (rows sent and not handed on yet).
require_once __DIR__ . '/../blockfall/blockfall.php';

const HBHUB_CLIMB_FLOORS = [0, 2500, 6000, 10000, 15000, 21000, 28000, 36000, 45000, 55000, 70000]; // cm
const HBHUB_CLIMB_FLOOR_NAMES = ['Ground floor', 'The Canteen', 'The Rooftop', 'Treetops', 'The Crane', 'Cloud Line',
    'The Summit', 'Thin Air', 'Jet Stream', 'Northern Lights', 'Orbit'];
const HBHUB_CLIMB_LINE_CM = [0, 200, 500, 900, 1400]; // for 0-4 lines
const HBHUB_CLIMB_SPIN_CM = [100, 500, 1000, 1600, 2200];
const HBHUB_CLIMB_COMBO_CM = 100;
const HBHUB_CLIMB_FULL_CM = 2000;
const HBHUB_CLIMB_SLIP_CM = 100;
const HBHUB_CLIMB_LINE_RUBBLE = [0, 0, 1, 2, 4];
const HBHUB_CLIMB_SPIN_RUBBLE = [0, 2, 4, 6, 8];
const HBHUB_CLIMB_COMBO_RUBBLE_MAX = 4;
const HBHUB_CLIMB_FULL_RUBBLE = 6;
const HBHUB_CLIMB_WARN_TICKS = 150; // 1.5 seconds
const HBHUB_CLIMB_RISE_MAX = 8;
const HBHUB_CLIMB_MINUTE_TICKS = 6000;
const HBHUB_CLIMB_LEVEL_MAX = 20;

/**
 * A new player's well, with the first piece in it.
 */
function hbHubClimbFresh(string $secret, int $limit): array
{
    return hbHubBlockfallFresh($secret) + [
        'limit' => $limit, 'height' => 0, 'top' => 0, 'floor' => 0, 'combo' => 0, 'queue' => [], 'got' => 0,
        'sent' => 0, 'blocked' => 0, 'rubble' => 0, 'by' => 0, 'out' => [],
    ];
}

// The level sets the speed: one up for every checkpoint and every minute
function hbHubClimbLevel(array $g): int
{
    return min(HBHUB_CLIMB_LEVEL_MAX, 1 + $g['floor'] + intdiv($g['ticks'], HBHUB_CLIMB_MINUTE_TICKS));
}

/**
 * Goes $cm up, past any checkpoints on the way.
 */
function hbHubClimbUp(array &$g, int $cm): void
{
    $g['height'] += $cm;
    $g['top'] = max($g['top'], $g['height']);
    while (isset(HBHUB_CLIMB_FLOORS[$g['floor'] + 1]) && $g['height'] >= HBHUB_CLIMB_FLOORS[$g['floor'] + 1]) {
        $g['floor']++;
    }
}

/**
 * An attack arrives: $rows rows with a hole in column $hole, from the player in seat $from.
 */
function hbHubClimbReceive(array &$g, int $rows, int $hole, int $from): void
{
    $g['queue'][] = [$rows, $hole, $g['ticks'] + HBHUB_CLIMB_WARN_TICKS, $from];
    $g['got']++;
}

/**
 * The rubble that's ready comes up under the stack.
 */
function hbHubClimbRise(array &$g): void
{
    $room = HBHUB_CLIMB_RISE_MAX;
    while ($room > 0 && $g['queue'] !== [] && $g['queue'][0][2] <= $g['ticks']) {
        [$rows, $hole, , $from] = $g['queue'][0];
        $take = min($room, $rows);
        $room -= $take;
        $g['queue'][0][0] -= $take;
        if ($g['queue'][0][0] === 0) {
            array_shift($g['queue']);
        }

        $cells = $take * HBHUB_BLOCKFALL_COLS;
        if (strspn($g['board'], '.') < $cells) {
            $g['over'] = 'top'; // pushed out of the top
        }
        $row = str_repeat('X', $hole) . '.' . str_repeat('X', HBHUB_BLOCKFALL_COLS - 1 - $hole);
        $g['board'] = substr($g['board'], $cells) . str_repeat($row, $take);
        $g['rubble'] += $take;
        $g['by'] = $from;
        $g['height'] = max(HBHUB_CLIMB_FLOORS[$g['floor']], $g['height'] - HBHUB_CLIMB_SLIP_CM * $take);
    }
}

/**
 * The piece locks where it is: full lines climb and make rubble, a piece without any lets the queue in, and the next
 * piece comes in.
 */
function hbHubClimbLock(array &$g, string $secret): void
{
    $spin = $g['spun'] && hbHubBlockfallImmobile($g);
    $hiddenOnly = true;
    foreach (hbHubBlockfallCells($g['piece'], $g['rot']) as [$cx, $cy]) {
        $row = $g['y'] + $cy;
        $g['board'][$row * HBHUB_BLOCKFALL_COLS + $g['x'] + $cx] = $g['piece'];
        $hiddenOnly = $hiddenOnly && $row < HBHUB_BLOCKFALL_HIDDEN;
    }
    $kept = array_filter(str_split($g['board'], HBHUB_BLOCKFALL_COLS), static fn(string $row): bool => str_contains($row, '.'));
    $cleared = HBHUB_BLOCKFALL_ROWS - count($kept);

    if ($cleared > 0) {
        $g['board'] = str_repeat('.', HBHUB_BLOCKFALL_COLS * $cleared) . implode('', $kept);
        $g['lines'] += $cleared;
        $hard = $cleared === 4 || $spin;
        $cm = ($spin ? HBHUB_CLIMB_SPIN_CM : HBHUB_CLIMB_LINE_CM)[$cleared];
        $rows = ($spin ? HBHUB_CLIMB_SPIN_RUBBLE : HBHUB_CLIMB_LINE_RUBBLE)[$cleared];
        if ($hard && $g['b2b'] > 0) {
            $cm = intdiv($cm * 3, 2);
            $rows++;
        }
        $g['b2b'] = $hard ? $g['b2b'] + 1 : 0;
        $cm += HBHUB_CLIMB_COMBO_CM * $g['combo'];
        $rows += min(HBHUB_CLIMB_COMBO_RUBBLE_MAX, intdiv($g['combo'], 2));
        $g['combo']++;
        if (strspn($g['board'], '.') === strlen($g['board'])) {
            $cm += HBHUB_CLIMB_FULL_CM;
            $rows += HBHUB_CLIMB_FULL_RUBBLE;
        }

        while ($rows > 0 && $g['queue'] !== []) {
            $take = min($rows, $g['queue'][0][0]);
            $rows -= $take;
            $g['blocked'] += $take;
            $g['queue'][0][0] -= $take;
            if ($g['queue'][0][0] === 0) {
                array_shift($g['queue']);
            }
        }
        if ($rows > 0) {
            $g['sent'] += $rows;
            $g['out'][] = $rows;
        }
        hbHubClimbUp($g, $cm);
    } else {
        $g['combo'] = 0;
        if ($spin) {
            hbHubClimbUp($g, HBHUB_CLIMB_SPIN_CM[0]);
        }
        if ($hiddenOnly) {
            $g['over'] = 'top';
        } else {
            hbHubClimbRise($g);
        }
    }
    if ($g['over'] === '') {
        hbHubBlockfallDraw($g, $secret);
    }
}

/**
 * One input on the piece in play, with Tetris's letters (L R D F + - H). G, an attack arriving, isn't one the player
 * makes: that's hbHubClimbReceive().
 */
function hbHubClimbInput(array &$g, string $input, string $secret): void
{
    if ($g['over'] !== '') {
        return;
    }
    if ($input === 'F') {
        while (hbHubBlockfallDown($g)) {
            // falls until it rests
        }
        hbHubClimbLock($g, $secret);
        return;
    }
    hbHubBlockfallInput($g, $input, $secret);
}

/**
 * One tick: gravity, the lock delay, then the clock.
 */
function hbHubClimbTick(array &$g, string $secret): void
{
    if ($g['over'] !== '') {
        return;
    }
    $g['gravity']++;
    if ($g['gravity'] >= HBHUB_BLOCKFALL_GRAVITY[hbHubClimbLevel($g) - 1]) {
        $g['gravity'] = 0;
        hbHubBlockfallDown($g);
    }
    if (hbHubBlockfallResting($g)) {
        $g['lock']++;
        if ($g['lock'] >= HBHUB_BLOCKFALL_LOCK_TICKS) {
            hbHubClimbLock($g, $secret);
        }
    } else {
        $g['lock'] = 0;
    }
    $g['ticks']++;
    if ($g['over'] === '' && $g['ticks'] >= $g['limit']) {
        $g['over'] = 'time';
    }
}

/**
 * What the page and the server compare after every report, to tell that they still play the same game.
 */
function hbHubClimbCheck(array $g): string
{
    return implode(',', [$g['drawn'], $g['lines'], $g['height'], $g['top'], $g['got'], $g['rubble'], $g['over']]);
}
