<?php
// Plays random games of Tetris Climb with the server's rules (src/assets/php/games/climb/climb.php) and prints them as JSON
// for parity.mjs, which plays the same ones with the browser's (src/assets/js/climbRules.js). Run both with parity.sh.
// A game is {pieces, limit, ops: [[what, ...], ...], checks: [a line for every op]}. The ops: ["i", input], ["t", ticks] and
// ["g", rows, hole, seat], and ["b", board, piece] to set up a stack to clear. Half the pieces go where a bot would put them, so lines are cleared, and the rest anywhere;
// pieces are also turned a lot just before they land, for the wall kicks and spins.
require __DIR__ . '/../../src/assets/php/games/climb/bot.php';

$games = [];
$seen = ['b2b' => 0, 'combo' => 0, 'rubble' => 0, 'blocked' => 0, 'lines' => 0, 'time' => 0, 'top' => 0, 'slip' => 0];
mt_srand((int) ($argv[2] ?? 1));
for ($n = 0; $n < (int) ($argv[1] ?? 60); $n++) {
    $secret = 'parity' . mt_rand();
    $limit = mt_rand(0, 3) === 0 ? 3000 : 60000;
    $g = hbHubClimbFresh($secret, $limit);
    $ops = [];
    $checks = [];
    $do = static function (array $op) use (&$g, &$ops, &$checks, &$seen, $secret): void {
        $height = $g['height'];
        match ($op[0]) {
            'i' => hbHubClimbInput($g, $op[1], $secret),
            'b' => (static function () use (&$g, $op): void {
                $g['board'] = str_repeat('.', 220 - strlen($op[1])) . $op[1];
                $g['piece'] = $op[2];
                [$g['rot'], $g['x'], $g['y'], $g['lowest']] = [0, HBHUB_BLOCKFALL_SPAWN_X, HBHUB_BLOCKFALL_SPAWN_Y, HBHUB_BLOCKFALL_SPAWN_Y];
            })(),
            'g' => hbHubClimbReceive($g, $op[1], $op[2], $op[3]),
            't' => (static function () use (&$g, $op, $secret): void {
                for ($i = 0; $i < $op[1]; $i++) {
                    hbHubClimbTick($g, $secret);
                }
            })(),
        };
        $seen['b2b'] += $g['b2b'] > 1 ? 1 : 0;
        $seen['combo'] = max($seen['combo'], $g['combo']);
        $seen['slip'] += $g['height'] < $height ? 1 : 0;
        $ops[] = $op;
        $checks[] = hbHubClimbCheck($g) . '|' . $g['board'] . '|' . implode(',', [$g['piece'], $g['rot'], $g['x'], $g['y'], $g['hold'],
            $g['ticks'], $g['lock'], $g['resets'], $g['b2b'], $g['combo'], $g['sent'], $g['blocked'], $g['by'], array_sum($g['out'])])
            . '|' . json_encode($g['queue']);
    };
    $mess = mt_rand(0, 60); // how many in 100 pieces go anywhere
    $attacks = [0, 5, 10, 18][mt_rand(0, 3)];
    for ($piece = 0; $piece < 400 && $g['over'] === ''; $piece++) {
        if ($g['over'] === '' && mt_rand(0, 11) === 0) { // a quad or a T-spin double all set up, sometimes emptying the well
            $quad = mt_rand(0, 1) === 0;
            $extra = mt_rand(0, 1) ? 'X.XXXXXXXX' : '';
            $do(['b', $quad ? $extra . str_repeat('XXXXXXXXX.', 4) : 'XXXX..XXXX' . 'XXX...XXXX' . 'XXXX.XXXXX' . $extra, $quad ? 'I' : 'T']);
            foreach (str_split($quad ? '+RRRRRRRF' : '+DDDDDDDDDDDDDDDDDDDD+F') as $input) {
                $do(['i', $input]);
            }
        }
        if (mt_rand(0, 99) < $attacks) {
            $do(['g', mt_rand(1, 6), mt_rand(0, 9), mt_rand(2, 6)]);
        }
        if (mt_rand(0, 9) === 0) {
            $do(['i', 'H']);
        }
        if (mt_rand(0, 99) >= $mess) {
            $inputs = hbHubClimbBotChoose($g, $secret, 0);
            if (mt_rand(0, 1) === 0) {
                $inputs = substr($inputs, 0, -1) . 'DDDDDDDDDDDDDDDDDDDD' . ['+-', '-+', '++++', '', ''][mt_rand(0, 4)] . 'F';
            }
        } else {
            $inputs = '';
            for ($i = mt_rand(1, 40); $i > 0; $i--) {
                $inputs .= 'LRD+-D'[mt_rand(0, 5)];
            }
            $inputs .= mt_rand(0, 2) ? 'F' : '';
        }
        foreach (str_split($inputs) as $input) {
            $do(['i', $input]);
            if (mt_rand(0, 4) === 0) {
                $do(['t', mt_rand(1, 25)]);
            }
        }
    }
    if ($g['over'] === '' && $limit === 3000) {
        $do(['t', 3000]); // until the time is up, or it tops out by itself
    }
    foreach (['blocked', 'rubble', 'lines'] as $key) {
        $seen[$key] += $g[$key];
    }
    if ($g['over'] !== '') {
        $seen[$g['over']]++;
    }
    $games[] = ['pieces' => hbHubBlockfallPieces($secret, 0, 1000)['pieces'], 'limit' => $limit, 'ops' => $ops, 'checks' => $checks];
}
fwrite(STDERR, 'PHP played ' . count($games) . ' games: ' . json_encode($seen) . "\n");
echo json_encode($games);
