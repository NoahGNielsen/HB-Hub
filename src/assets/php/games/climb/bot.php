<?php
// The bots in Tetris Climb, for practising and for trying the game out alone: they play on the server with the same rules
// as everyone else (climb.php), and only when a request comes by (there's nothing running in between), so they catch up to
// the round's clock from game.php's hbHubClimbAdvance().
//
// A bot looks at every way its piece can be turned and slid at the top and dropped, takes the one that leaves the best
// stack (few holes, low and even, lines cleared) and makes it with ordinary inputs. The level is how long it takes for a
// piece and how often it misjudges. It never holds, slides under anything or spins.
require_once __DIR__ . '/climb.php';

// The bot's level (bot in the room's players; 0 is a person) => its name in the menu, the ticks between its pieces, and
// how far off it can judge a place (in hbHubClimbBotJudge()'s points)
const HBHUB_CLIMB_BOTS = [
    1 => ['name' => 'Easy', 'ticks' => 240, 'noise' => 2500],
    2 => ['name' => 'Medium', 'ticks' => 140, 'noise' => 600],
    3 => ['name' => 'Hard', 'ticks' => 85, 'noise' => 0],
];
const HBHUB_CLIMB_BOT_NAMES = ['Klods', 'Murbrokken', 'Stablemester', 'Kranfører', 'Skarv', 'Betonbent'];
const HBHUB_CLIMB_BOT_PIECES = 30; // at most this many pieces in one request; the rest wait for the next one

/**
 * How good the well is to be left with, higher is better (in thousandths). The weights are the widely used ones for
 * this: the heights of the columns added up, lines cleared, holes and how uneven it is.
 */
function hbHubClimbBotJudge(array $g, int $linesBefore): int
{
    $heights = array_fill(0, HBHUB_BLOCKFALL_COLS, 0);
    $holes = 0;
    for ($col = 0; $col < HBHUB_BLOCKFALL_COLS; $col++) {
        for ($row = 0; $row < HBHUB_BLOCKFALL_ROWS; $row++) {
            $isEmpty = $g['board'][$row * HBHUB_BLOCKFALL_COLS + $col] === '.';
            if (!$isEmpty && $heights[$col] === 0) {
                $heights[$col] = HBHUB_BLOCKFALL_ROWS - $row;
            } elseif ($isEmpty && $heights[$col] > 0) {
                $holes++;
            }
        }
    }
    $uneven = 0;
    for ($col = 1; $col < HBHUB_BLOCKFALL_COLS; $col++) {
        $uneven += abs($heights[$col] - $heights[$col - 1]);
    }
    return 760 * ($g['lines'] - $linesBefore) - 510 * array_sum($heights) - 360 * $holes - 184 * $uneven
        - ($g['over'] === 'top' ? 1000000 : 0);
}

/**
 * The inputs for the best place for the piece in play, like "+LLF".
 */
function hbHubClimbBotChoose(array $g, string $secret, int $noise): string
{
    $g['queue'] = []; // judged without the rubble that's on its way
    $turns = ['O' => 1, 'I' => 2, 'S' => 2, 'Z' => 2][$g['piece']] ?? 4;
    $best = 'F';
    $bestScore = PHP_INT_MIN;
    for ($rot = 0; $rot < $turns; $rot++) {
        $turned = $g;
        for ($i = 0; $i < $rot; $i++) {
            hbHubClimbInput($turned, '+', $secret);
        }
        if ($turned['rot'] !== $rot) {
            continue; // no room to turn
        }
        foreach (['L', 'R'] as $way) {
            $slid = $turned;
            $path = str_repeat('+', $rot);
            while (true) {
                $dropped = $slid;
                hbHubClimbInput($dropped, 'F', $secret);
                $score = hbHubClimbBotJudge($dropped, $g['lines']) + ($noise > 0 ? random_int(0, $noise) : 0);
                if ($score > $bestScore) {
                    $bestScore = $score;
                    $best = $path . 'F';
                }
                $x = $slid['x'];
                hbHubClimbInput($slid, $way, $secret);
                if ($slid['x'] === $x) {
                    break; // the wall, or the stack
                }
                $path .= $way;
            }
        }
    }
    return $best;
}

/**
 * Plays the bot $player (one of the round's players, game.php) up to tick $to.
 */
function hbHubClimbBotPlay(array &$player, int $to, string $secret): void
{
    $level = HBHUB_CLIMB_BOTS[$player['bot']];
    $g = &$player['g'];
    $to = min($to, $g['limit']);
    for ($pieces = 0; $g['over'] === '' && $player['next'] <= $to; $pieces++) {
        if ($pieces >= HBHUB_CLIMB_BOT_PIECES) {
            return;
        }
        $g['ticks'] = $player['next'];
        foreach ($player['inbox'] as $attack) {
            hbHubClimbReceive($g, $attack['rows'], $attack['hole'], $attack['from']);
        }
        $player['inbox'] = [];
        foreach (str_split(hbHubClimbBotChoose($g, $secret, $level['noise'])) as $input) {
            hbHubClimbInput($g, $input, $secret);
        }
        $player['next'] += intdiv($level['ticks'] * random_int(80, 120), 100);
    }
    if ($g['over'] === '') {
        $g['ticks'] = max($g['ticks'], $to);
        if ($g['ticks'] >= $g['limit']) {
            $g['over'] = 'time';
        }
    }
}
