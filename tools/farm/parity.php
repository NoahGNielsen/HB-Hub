<?php
// The server's half of Unit 01's parity test (parity.mjs starts it). Reads the games from the standard input as JSON,
// {cases: [{name, start: a game, saves: [{from, moves, now}]}], numbers, days, old, start}, plays every save the way
// hbHubFarmSync() does, and prints for each case, after each save, the game and everything the rules can say about it.
// Between the saves the game goes through JSON with its names in another order, as MySQL's JSON columns keep it.
// times is how long the heaviest saves take. Nothing here touches the database.
declare(strict_types=1);

require __DIR__ . '/../../src/assets/php/games/farm/farm.php';

/** A game as it comes back out of the database. */
function parityStored(array $state): array
{
    $sort = static function (mixed $value) use (&$sort): mixed {
        if (!is_array($value)) {
            return $value;
        }
        if (!array_is_list($value)) { // MySQL: shortest name first, then by letter
            uksort($value, static fn (string $a, string $b): int => [strlen($a), $a] <=> [strlen($b), $b]);
        }
        return array_map($sort, $value);
    };
    return hbHubFarmNormalize($sort(json_decode(json_encode(hbHubFarmView($state), JSON_THROW_ON_ERROR), true, 16, JSON_THROW_ON_ERROR)));
}

/** The same as ask() in parity.mjs. */
function parityAsk(array $state, int $at): array
{
    $crops = array_keys(HBHUB_FARM_CROPS);
    $planted = array_keys(array_filter($state['tiles'], static fn (?array $tile): bool => ($tile['crop'] ?? null) !== null));
    return [
        'tiles' => array_map(static fn (int $i): array => [$i, hbHubFarmRipeAt($state, $i), hbHubFarmGrownAt($state, $i, $at), hbHubFarmIsRipe($state, $i, $at)], $planted),
        'hot' => hbHubFarmHotCrop($at),
        'crops' => array_map(static fn (string $id): array => [
            hbHubFarmIsUnlocked($state, $id), hbHubFarmPriceDrop($state, $id, $at), hbHubFarmPriceBonus($state, $id, $at),
            ...array_map(static fn (int $count): int => hbHubFarmSaleValue($state, $id, $count, $at), [1, 50, 300]),
        ], $crops),
        'costs' => array_map(static fn (string $id): ?int => hbHubFarmCost($state, $id), array_keys(HBHUB_FARM_SHOP)),
        'numbers' => [hbHubFarmSiloCap($state), hbHubFarmSiloCount($state), hbHubFarmComboPercent($state), hbHubFarmGoldenCoins($state), hbHubFarmSprinklersSpare($state)],
    ];
}

/** [what, ms] for a save that's made and timed. */
function parityTime(string $what, array $state, int $from, array $moves, int $now): array
{
    $started = hrtime(true);
    hbHubFarmReplay($state, $from, $moves, $now);
    return [$what, round((hrtime(true) - $started) / 1e6, 1)];
}

$in = json_decode(stream_get_contents(STDIN), true, 64, JSON_THROW_ON_ERROR);
$out = ['cases' => []];
foreach ($in['cases'] as $case) {
    $state = parityStored($case['start']);
    $saves = [];
    foreach ($case['saves'] as ['from' => $from, 'moves' => $moves, 'now' => $now]) {
        hbHubFarmReplay($state, $from, $moves, $now);
        $state = parityStored($state);
        // The last move's time, less the 50 ms parity.mjs puts before $now
        $at = $now - 50;
        $saves[] = ['state' => hbHubFarmView($state), 'answers' => array_map(static fn (int $more): array => parityAsk($state, $at + $more), [0, 25000, HBHUB_FARM_DAY_MS])];
    }
    $out['cases'][] = $saves;
}

$out['numbers'] = array_map(static fn (array $one): float => hbHubFarmRandom(...$one), $in['numbers']);
$out['days'] = array_map(hbHubFarmHotCrop(...), $in['days']);
$out['newState'] = hbHubFarmView(hbHubFarmNewState(...$in['start']));
$out['old'] = hbHubFarmView(hbHubFarmNormalize($in['old']));

// The biggest patch full of tomatoes with every tool, played as fast as the tap limit allows, and a farm nobody has been to
// for a year
$start = $in['start'][1];
$state = hbHubFarmNewState(1, $start);
$state['earned'] = 1000000;
$state['coins'] = 1000000;
foreach (HBHUB_FARM_SHOP as $id => $item) {
    $state['bought'][$id] = $id === 'sprinkler' ? 4 : count($item['costs']);
}
hbHubFarmOpenTiles($state);
foreach ([11, 14, 41, 44] as $i) {
    $state['tiles'][$i]['sprinkler'] = true;
}
foreach ($state['tiles'] as $i => $tile) {
    if ($tile !== null && !$tile['sprinkler']) {
        $state['tiles'][$i] = ['tilled' => true, 'crop' => 'tomato', 'left' => 5, 'at' => $start] + $tile;
    }
}
$moves = [];
for ($n = 0; $n < HBHUB_FARM_MAX_MOVES; $n++) {
    $i = intdiv($n % 36, 6) * 10 + $n % 6;
    $moves[] = [['h', $i, 15], ['p', $i, 'radish', 15], ['w', $i, 50]][intdiv($n, 36) % 3];
}
$out['times'] = [
    parityTime(HBHUB_FARM_MAX_MOVES . ' moves', $state, $start + 200000, $moves, $start + 400000),
    parityTime('a year away', $state, $start + 365 * HBHUB_FARM_DAY_MS, [['h', 0, 0]], $start + 366 * HBHUB_FARM_DAY_MS),
];

echo json_encode($out, JSON_THROW_ON_ERROR);
