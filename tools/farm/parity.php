<?php
// The server's half of Growth out of hand's parity test (parity.py starts it). Nothing here touches the database or a player's save.
//   php parity.php starts    prints {config, starts: {name: a game to start from}}: a farm in each chapter as they'd be there, with
//                            plenty of everything and with its tasks done, Free play, and one right before each wave of the vines
//   php parity.php           reads one game on each line of the standard input, {start, saves: [{from, moves, now, state}]}, plays every save the way
//                            hbHubFarmSync() does, and prints for each {"ms": how long the slowest save took} or the first save that isn't the
//                            game the page has (state): {"save": number, "ms": ..., "different": [[where, the page's, the server's], ...]}
declare(strict_types=1);

require __DIR__ . '/../../src/assets/php/games/farm/farm.php';
require __DIR__ . '/../../src/assets/php/games/farm/skip.php';
ini_set('memory_limit', '1G');

/** A game the way it's written in the database: MySQL's JSON columns keep the names in another order, the shortest first. */
function parityStored(array $state): array
{
    $sort = static function (mixed $value) use (&$sort): mixed {
        if (!is_array($value)) {
            return $value;
        }
        if (!array_is_list($value)) {
            uksort($value, static fn (int|string $a, int|string $b): int => [strlen((string) $a), (string) $a] <=> [strlen((string) $b), (string) $b]);
        }
        return array_map($sort, $value);
    };
    return hbHubFarmNormalize($sort(json_decode(json_encode(hbHubFarmView($state), JSON_THROW_ON_ERROR), true, 16, JSON_THROW_ON_ERROR)));
}

/** Where the two aren't the same, as [[where, the page's, the server's], ...]. Both are decoded with objects, so {} isn't []. */
function parityDifferent(mixed $page, mixed $server, string $where = ''): array
{
    if (is_object($page) && is_object($server) || is_array($page) && is_array($server)) {
        [$page, $server] = [(array) $page, (array) $server];
        $found = [];
        foreach (array_keys($page + $server) as $key) {
            array_push($found, ...match (true) {
                !array_key_exists($key, $page) => [["$where.$key", 'nothing', $server[$key]]],
                !array_key_exists($key, $server) => [["$where.$key", $page[$key], 'nothing']],
                default => parityDifferent($page[$key], $server[$key], "$where.$key"),
            });
        }
        return $found;
    }
    return $page === $server ? [] : [[ltrim($where, '.'), $page, $server]];
}

/** That farm with plenty of everything, and a lot bigger. */
function parityRich(array &$state): void
{
    $state['coins'] = 50_000_000_000;
    foreach (['land' => 14, 'silo' => 4] as $id => $most) {
        for ($n = hbHubFarmHas($state, $id); $n < min($most, count((HBHUB_FARM_SHOP[$id] ?? HBHUB_FARM_TREE[$id])['costs'])); $n++) {
            hbHubFarmGet($state, $id);
        }
    }
    hbHubFarmOpenTiles($state);
    foreach (array_keys(HBHUB_FARM_CROPS) as $id) {
        if (hbHubFarmIsUnlocked($state, $id)) {
            $state['silo'][$id] = intdiv(hbHubFarmSiloCap($state), 2 * count(HBHUB_FARM_CROPS)); // room for more
            $state['seeds'][$id] = 20;
        }
    }
    foreach (array_keys(HBHUB_FARM_FERTILISERS) as $id) {
        $state['fertilisers'][$id] = 60;
    }
    if (hbHubFarmHas($state, 'lab') > 0) {
        $state['researched'] = array_map(static fn (array $gene): int => max(1, $gene['most'] - 1), HBHUB_FARM_GENES);
    }
    if (hbHubFarmPantryCap($state) > 0) {
        $state['goods'] = array_map(static fn (): int => 6, HBHUB_FARM_GOODS);
    }
    if ($state['chapter'] >= HBHUB_FARM_VINE_CHAPTER) {
        $state['loose'] = array_map(static fn (int $count): int => $count + 300, $state['loose']);
    }
}

/** What's left of the tasks in the chapter they're in, as the admin panel's skip does them, without going on to the next one. */
function parityTasks(array &$state): void
{
    hbHubFarmSkipTree($state);
    foreach (HBHUB_FARM_CHAPTERS[$state['chapter'] - 1]['tasks'] as $task) {
        if ($task['what'] !== 'heart' || $state['chapter'] !== HBHUB_FARM_VINE_CHAPTER) { // that one is for the vines' own starts
            hbHubFarmSkipTask($state, $task);
        }
    }
}

/** The farms to start from. Each is moved to its chapter like the admin panel does it (skip.php), so it's one that can be there. */
function parityStarts(): array
{
    $starts = [];
    $add = static function (string $name, string $mode, int $chapter, callable $more) use (&$starts): void {
        $number = count($starts) + 1;
        $at = gmmktime(0, 0, 0, 1, 1, 2027) + $number * 41 * 3600; // another time of the day and another day for each
        $state = hbHubFarmNewState($number * 7919, $at * 1000, $mode);
        if ($mode === 'story') {
            hbHubFarmSkipTo($state, $chapter);
        }
        $more($state);
        $starts[$name] = hbHubFarmView(parityStored($state));
    };
    $nothing = static function (array &$state): void {};
    $rich = static function (array &$state): void { parityRich($state); };
    foreach (range(1, count(HBHUB_FARM_CHAPTERS) + 1) as $chapter) {
        $add("chapter $chapter", 'story', $chapter, $nothing);
        $add("chapter $chapter, rich", 'story', $chapter, $rich);
        if ($chapter <= count(HBHUB_FARM_CHAPTERS)) {
            $add("chapter $chapter, tasks done", 'story', $chapter, static function (array &$state): void { parityTasks($state); });
        }
    }
    $add('free play', 'free', 0, $nothing);
    $add('free play, rich', 'free', 0, $rich);
    foreach (range(0, count(HBHUB_FARM_VINE_WAVES)) as $wave) { // right before the next wave comes, and the last one is the heart
        $add('vines ' . ($wave + 1), 'story', HBHUB_FARM_VINE_CHAPTER, static function (array &$state) use ($wave): void {
            parityTasks($state);
            parityRich($state);
            $state['vines']['plant'] ??= hbHubFarmEscaped($state);
            $state['vines']['wave'] = $wave;
            $state['vines']['next'] = $state['time'] + 5000;
        });
    }
    $add('vines, the heart almost beaten', 'story', HBHUB_FARM_VINE_CHAPTER, static function (array &$state): void {
        parityTasks($state);
        parityRich($state);
        $state['vines']['plant'] ??= hbHubFarmEscaped($state);
        $state['vines'] = ['wave' => count(HBHUB_FARM_VINE_WAVES), 'next' => $state['time'] + 1] + $state['vines'];
        hbHubFarmAdvance($state, $state['time'] + 1);
        foreach (hbHubFarmVineHeads($state) as $i) {
            $state['tiles'][$i]['vine']['hits'] = $state['tiles'][$i]['vine']['needs'] - 2;
        }
    });
    return $starts;
}

if (($argv[1] ?? null) === 'starts') {
    echo json_encode(['config' => hbHubFarmConfig(), 'starts' => parityStarts()], JSON_THROW_ON_ERROR);
    exit;
}

while (($line = fgets(STDIN)) !== false) {
    $game = json_decode($line, true, 64, JSON_THROW_ON_ERROR);
    $pages = json_decode($line, false, 64, JSON_THROW_ON_ERROR)->saves; // again, for {} and [] in the page's games
    $state = parityStored($game['start']);
    $answer = ['ms' => 0];
    foreach ($game['saves'] as $n => ['from' => $from, 'moves' => $moves, 'now' => $now]) {
        $started = hrtime(true);
        hbHubFarmReplay($state, $from, $moves, $now);
        $answer['ms'] = max($answer['ms'], intdiv(hrtime(true) - $started, 1_000_000));
        $state = parityStored($state);
        $different = parityDifferent($pages[$n]->state, json_decode(json_encode(hbHubFarmView($state), JSON_THROW_ON_ERROR), false, 64, JSON_THROW_ON_ERROR));
        if ($different !== []) {
            $answer += ['save' => $n, 'different' => array_slice($different, 0, 12), 'count' => count($different)];
            break;
        }
    }
    echo json_encode($answer, JSON_THROW_ON_ERROR), "\n";
    flush();
}
