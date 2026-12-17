<?php
// Unit 01 (games/unit-01/, the farming game; "farm" in the code and tables): the numbers, the rules and the saving.
//
// 1. The numbers: the crops, what the shop sells and everything else in the rules. This is the only place they're
//    written. The page gets them all in data-config (hbHubFarmConfig()). The prices are the ones in
//    docs/plans/farming-game.md.
// 2. The rules: the same as assets/games/unit-01/farmRules.js, function for function (its top says what the parts of a game are).
//    The page plays by those and sends its moves, and the server plays them again here on the saved game, so a made-up
//    move changes nothing. A change to the rules goes in both, and tools/farm/parity.mjs checks that both end with
//    exactly the same game. So everything is a whole number: times in ms, coins in whole coins, prices and bonuses in
//    thousandths or percent.
// 3. Saving: each user has one save, a row in HBHub-FarmSaves with the whole game as JSON in saveState. dev and dev2 have
//    their own in HBHub-FarmDevSaves (hbHubFarmSavesTable()). hbHubFarmSync() is called by games/unit-01/save.php.
declare(strict_types=1);

require_once __DIR__ . '/../../devSite.php';

const HBHUB_FARM_VERSION = 1; // of the save's shape (version in it)

// A tile's number is row * HBHUB_FARM_STRIDE + column, also while the patch is smaller, so a tile keeps its number when
// the patch grows. 10x10 is the biggest a field gets.
const HBHUB_FARM_STRIDE = 10;
const HBHUB_FARM_SIZES = [[3, 3], [4, 3], [4, 4], [5, 4], [5, 5], [6, 5], [6, 6]]; // [columns, rows] after 0, 1, 2... expansions

// id => unlock: coins earned in all before it can be planted. seed: what one costs. grow: ms to ripe while wet (dry
// crops grow at half speed). sells: coins each at the full price. count: [fewest, most] from one harvest. drop: how many
// thousandths of its price one sold takes off. regrow and times: ripe again after that long, that many times. noWater:
// always grows at full speed. The order is the one they're shown in, and the hot crop is picked from it, so a new crop
// changes which one is hot.
const HBHUB_FARM_CROPS = [
    'wheat' => ['name' => 'Wheat', 'unlock' => 0, 'seed' => 0, 'grow' => 15000, 'sells' => 2, 'count' => [1, 1], 'drop' => 1],
    'radish' => ['name' => 'Radish', 'unlock' => 20, 'seed' => 3, 'grow' => 30000, 'sells' => 8, 'count' => [1, 1], 'drop' => 2],
    'carrot' => ['name' => 'Carrot', 'unlock' => 100, 'seed' => 5, 'grow' => 45000, 'sells' => 14, 'count' => [1, 1], 'drop' => 2],
    'potato' => ['name' => 'Potato', 'unlock' => 1500, 'seed' => 10, 'grow' => 60000, 'sells' => 9, 'count' => [2, 4], 'drop' => 1],
    'squash' => ['name' => 'Winter Squash', 'unlock' => 2500, 'seed' => 50, 'grow' => 28800000, 'sells' => 400, 'count' => [1, 1], 'drop' => 2, 'noWater' => true],
    'corn' => ['name' => 'Corn', 'unlock' => 6000, 'seed' => 25, 'grow' => 120000, 'sells' => 60, 'count' => [1, 1], 'drop' => 2],
    'tomato' => ['name' => 'Tomato', 'unlock' => 15000, 'seed' => 40, 'grow' => 120000, 'sells' => 35, 'count' => [1, 1], 'drop' => 2, 'regrow' => 60000, 'times' => 5],
];

// What the shop sells, in the order the player is guided through it. costs: the price of the 1st, 2nd, 3rd... one, and
// there are no more after the last. The sprinkler's go up 15% each. tools/farm/sim.mjs says how long it takes to buy it all.
const HBHUB_FARM_SHOP = [
    'land' => ['name' => 'More Land', 'text' => 'One more row or column for your farm', 'costs' => [100, 300, 900, 2700, 8100, 20000]],
    'hoe' => ['name' => 'Better Hoe', 'text' => 'Tills two tiles at a time', 'costs' => [150]],
    'sprinkler' => ['name' => 'Sprinkler', 'text' => 'Keeps the 8 tiles around it wet. Takes up a tile', 'costs' => [300, 345, 397, 456, 525, 603, 694, 798]],
    'can' => ['name' => 'Big Watering Can', 'text' => 'Waters three tiles in a row', 'costs' => [400]],
    'gloves' => ['name' => 'Gloves', 'text' => 'Your harvest combo grows twice as fast', 'costs' => [600]],
    'silo' => ['name' => 'Bigger Silo', 'text' => 'Holds 250 crops instead of 100', 'costs' => [1500]],
    'seedBag' => ['name' => 'Seed Bag', 'text' => 'Plant by dragging over the tiles', 'costs' => [2000]],
    'wheelbarrow' => ['name' => 'Wheelbarrow', 'text' => 'Harvest by dragging over the tiles', 'costs' => [4000]],
    'tiller' => ['name' => 'Hand Tiller', 'text' => 'Tiles are tilled again by themselves after a harvest', 'costs' => [15000]],
];

// The order the goal on the page goes through the shop: [what, which one of them]
const HBHUB_FARM_GOALS = [
    ['land', 1], ['sprinkler', 1], ['hoe', 1], ['land', 2], ['can', 1], ['gloves', 1], ['land', 3], ['silo', 1], ['sprinkler', 2],
    ['seedBag', 1], ['land', 4], ['wheelbarrow', 1], ['sprinkler', 3], ['land', 5], ['sprinkler', 4], ['tiller', 1], ['land', 6],
];

const HBHUB_FARM_WATER_MS = 60000; // how long watered soil stays wet
const HBHUB_FARM_SILO = [100, 250]; // crops it holds, before and after the bigger silo

// The harvest combo: each harvest within COMBO_MS of the last adds that many percent to what the next ones pay on top,
// up to COMBO_MAX
const HBHUB_FARM_COMBO_MS = 1500;
const HBHUB_FARM_COMBO_STEP = [5, 10]; // percent, without and with the gloves
const HBHUB_FARM_COMBO_MAX = 100;

// The market: a crop's price never drops by more than PRICE_MAX_DROP thousandths, and comes back by one thousandth every
// PRICE_BACK_MS. The hot crop of the day sells for twice as much; it changes at midnight UTC, the same for everyone.
const HBHUB_FARM_PRICE_MAX_DROP = 500;
const HBHUB_FARM_PRICE_BACK_MS = 1000;
const HBHUB_FARM_HOT_SEED = 1;
const HBHUB_FARM_HOT_BONUS = 1000; // thousandths on top of the price, so twice as much

// Golden crops: GOLDEN_WAIT ms ([shortest, longest]) after the last one, a ripe tile turns golden for GOLDEN_MS. It pays
// what the field's crops are worth in GOLDEN_WORTH_MS (and at least GOLDEN_LEAST), or makes everything grow 7 times as
// fast for GROWTH_MS, or sell for twice as much for PRICE_MS. KINDS: how many in 100 are each.
const HBHUB_FARM_GOLDEN_WAIT = [90000, 180000];
const HBHUB_FARM_GOLDEN_MS = 10000;
const HBHUB_FARM_GOLDEN_WORTH_MS = 45000;
const HBHUB_FARM_GOLDEN_LEAST = 10;
const HBHUB_FARM_GOLDEN_KINDS = ['coins' => 60, 'growth' => 20, 'price' => 20];
const HBHUB_FARM_GOLDEN_GROWTH = 7; // times the speed of a wet crop
const HBHUB_FARM_GOLDEN_GROWTH_MS = 30000;
const HBHUB_FARM_GOLDEN_PRICE_BONUS = 1000; // thousandths on top of the price, added to the hot crop's
const HBHUB_FARM_GOLDEN_PRICE_MS = 60000;
// No golden crops once nothing has been done for this long: the next one is due GOLDEN_WAIT after the first move when the
// player is back. Otherwise the server would play every missed one when someone comes back after months
const HBHUB_FARM_GOLDEN_AWAY_MS = 600000;

// The tap limit: a tap counts as TAP_MS and a tile in a drag as DRAG_MS, so 20 taps a second can go on forever, with
// TAP_BURST_MS of them saved up at most. A fast player gets to about 10.
const HBHUB_FARM_TAP_MS = 50;
const HBHUB_FARM_DRAG_MS = 10;
const HBHUB_FARM_TAP_BURST_MS = 1000;

const HBHUB_FARM_PLAYED_GAP_MS = 60000; // a break longer than this between two actions only counts as this much playing time

// Saving. The page saves every SAVE_SECONDS while there's something to save, and when it's hidden or closed.
const HBHUB_FARM_SAVE_SECONDS = 30;
const HBHUB_FARM_MAX_MOVES = 2000; // in one save: the page sends the rest with the next one
// The most saves in SAVES_SECONDS (saveRateCount in HBHub-FarmSaves), as in Ore Mining Inc.: the page is nowhere near, only
// a script sending saves by hand gets there
const HBHUB_FARM_SAVES_MAX = 50;
const HBHUB_FARM_SAVES_SECONDS = 10;
const HBHUB_FARM_TAB_PATTERN = '/^[0-9a-f]{32}$/';

// Only for the rules below
const HBHUB_FARM_DAY_MS = 86400000;
const HBHUB_FARM_NEVER = 9007199254740991; // a time that never comes, where farmRules.js has Infinity (its biggest whole number)
const HBHUB_FARM_GROWTH_EXTRA = (HBHUB_FARM_GOLDEN_GROWTH - 1) * 2;
const HBHUB_FARM_SALT_HOT = 1; // what each bit of luck is for, so they don't follow each other
const HBHUB_FARM_SALT_GOLDEN_WAIT = 2;
const HBHUB_FARM_SALT_GOLDEN_TILE = 3;
const HBHUB_FARM_SALT_GOLDEN_KIND = 4;
const HBHUB_FARM_SALT_COUNT = 5;

/**
 * Where the game's icons are (one <symbol> per icon, see the file), with its last change on the end so a new icon isn't
 * hidden by the 90-day cache. Same-site and without the domain, as <use> only takes icons from the page's own site.
 */
function hbHubFarmIconsUrl(): string
{
    $path = '/assets/games/unit-01/icons.svg';
    return $path . '?v=' . filemtime($_SERVER['DOCUMENT_ROOT'] . $path);
}

/**
 * One of the game's icons as HTML, for the page (farm.js has its own icon() for the ones it draws). Only decoration: the
 * text next to it says what it is.
 */
function hbHubFarmIcon(string $name): string
{
    return '<svg class="farm-icon" aria-hidden="true"><use href="' . htmlspecialchars(hbHubFarmIconsUrl() . '#' . $name) . '"></use></svg>';
}

/**
 * Everything above, for the page's data-config and the tools: what farmRules.js calls CONFIG.
 */
function hbHubFarmConfig(): array
{
    return [
        'version' => HBHUB_FARM_VERSION,
        'stride' => HBHUB_FARM_STRIDE,
        'sizes' => HBHUB_FARM_SIZES,
        'crops' => HBHUB_FARM_CROPS,
        'shop' => HBHUB_FARM_SHOP,
        'goals' => HBHUB_FARM_GOALS,
        'waterMs' => HBHUB_FARM_WATER_MS,
        'silo' => HBHUB_FARM_SILO,
        'comboMs' => HBHUB_FARM_COMBO_MS,
        'comboStep' => HBHUB_FARM_COMBO_STEP,
        'comboMax' => HBHUB_FARM_COMBO_MAX,
        'priceMaxDrop' => HBHUB_FARM_PRICE_MAX_DROP,
        'priceBackMs' => HBHUB_FARM_PRICE_BACK_MS,
        'hotSeed' => HBHUB_FARM_HOT_SEED,
        'hotBonus' => HBHUB_FARM_HOT_BONUS,
        'goldenWait' => HBHUB_FARM_GOLDEN_WAIT,
        'goldenMs' => HBHUB_FARM_GOLDEN_MS,
        'goldenWorthMs' => HBHUB_FARM_GOLDEN_WORTH_MS,
        'goldenLeast' => HBHUB_FARM_GOLDEN_LEAST,
        'goldenKinds' => HBHUB_FARM_GOLDEN_KINDS,
        'goldenGrowth' => HBHUB_FARM_GOLDEN_GROWTH,
        'goldenGrowthMs' => HBHUB_FARM_GOLDEN_GROWTH_MS,
        'goldenPriceBonus' => HBHUB_FARM_GOLDEN_PRICE_BONUS,
        'goldenPriceMs' => HBHUB_FARM_GOLDEN_PRICE_MS,
        'goldenAwayMs' => HBHUB_FARM_GOLDEN_AWAY_MS,
        'tapMs' => HBHUB_FARM_TAP_MS,
        'dragMs' => HBHUB_FARM_DRAG_MS,
        'tapBurstMs' => HBHUB_FARM_TAP_BURST_MS,
        'playedGapMs' => HBHUB_FARM_PLAYED_GAP_MS,
        'saveSeconds' => HBHUB_FARM_SAVE_SECONDS,
        'maxMoves' => HBHUB_FARM_MAX_MOVES,
    ];
}

// ----- Luck

/**
 * $a times $b, keeping the lowest 32 bits (JavaScript's Math.imul, unsigned; the same as hbHubMinerImul()).
 */
function hbHubFarmImul(int $a, int $b): int
{
    $a &= 0xFFFFFFFF;
    $b &= 0xFFFFFFFF;
    return (($a * ($b & 0xFFFF)) + ((($a * ($b >> 16)) & 0xFFFF) << 16)) & 0xFFFFFFFF;
}

/**
 * A number from 0 up to (not including) 1, always the same for the same seed, counter and salt.
 */
function hbHubFarmRandom(int $seed, int $counter, int $salt): float
{
    $hash = ($seed ^ hbHubFarmImul($counter, 0x9E3779B1) ^ hbHubFarmImul($salt, 0x85EBCA77)) & 0xFFFFFFFF;
    $hash ^= $hash >> 16;
    $hash = hbHubFarmImul($hash, 0x7FEB352D);
    $hash ^= $hash >> 15;
    $hash = hbHubFarmImul($hash, 0x846CA68B);
    $hash ^= $hash >> 16;
    return $hash / 4294967296;
}

/**
 * A whole number from 0 up to (not including) $below.
 */
function hbHubFarmRoll(int $seed, int $counter, int $salt, int $below): int
{
    return (int) floor(hbHubFarmRandom($seed, $counter, $salt) * $below);
}

// ----- The patch

function hbHubFarmNewTile(): array
{
    return ['tilled' => false, 'sprinkler' => false, 'wetUntil' => 0, 'crop' => null, 'grown' => 0, 'at' => 0, 'left' => 0];
}

/**
 * How many of that thing in the shop have been bought.
 */
function hbHubFarmHas(array $state, string $id): int
{
    return $state['bought'][$id] ?? 0;
}

/**
 * Makes the tiles that are part of the patch now.
 */
function hbHubFarmOpenTiles(array &$state): void
{
    [$cols, $rows] = HBHUB_FARM_SIZES[hbHubFarmHas($state, 'land')];
    for ($row = 0; $row < $rows; $row++) {
        for ($col = 0; $col < $cols; $col++) {
            $state['tiles'][$row * HBHUB_FARM_STRIDE + $col] ??= hbHubFarmNewTile();
        }
    }
}

/**
 * The tile that many columns and rows away from tile $i, or -1 when that's outside the patch.
 */
function hbHubFarmBeside(array $state, int $i, int $cols, int $rows): int
{
    $col = $i % HBHUB_FARM_STRIDE + $cols;
    $row = intdiv($i, HBHUB_FARM_STRIDE) + $rows;
    if ($col < 0 || $row < 0 || $col >= HBHUB_FARM_STRIDE || $row >= HBHUB_FARM_STRIDE) {
        return -1;
    }
    $other = $row * HBHUB_FARM_STRIDE + $col;
    return isset($state['tiles'][$other]) ? $other : -1;
}

/**
 * Whether one of the 8 tiles around tile $i has a sprinkler.
 */
function hbHubFarmSprinkled(array $state, int $i): bool
{
    for ($rows = -1; $rows <= 1; $rows++) {
        for ($cols = -1; $cols <= 1; $cols++) {
            $other = hbHubFarmBeside($state, $i, $cols, $rows);
            if ($other !== -1 && $other !== $i && $state['tiles'][$other]['sprinkler']) {
                return true;
            }
        }
    }
    return false;
}

/**
 * How many sprinklers have been bought but not put down.
 */
function hbHubFarmSprinklersSpare(array $state): int
{
    return hbHubFarmHas($state, 'sprinkler') - count(array_filter($state['tiles'], static fn (?array $tile): bool => $tile['sprinkler'] ?? false));
}

// ----- Growing (see "Growing" in farmRules.js)

/**
 * How far the crop on that tile has to grow to be ripe.
 */
function hbHubFarmNeeds(array $tile): int
{
    $crop = HBHUB_FARM_CROPS[$tile['crop']];
    return 2 * (isset($crop['regrow']) && $tile['left'] < $crop['times'] ? $crop['regrow'] : $crop['grow']);
}

/**
 * When the crop on tile $i isn't wet any more.
 */
function hbHubFarmWetEnd(array $state, int $i): int
{
    $tile = $state['tiles'][$i];
    return isset(HBHUB_FARM_CROPS[$tile['crop']]['noWater']) || hbHubFarmSprinkled($state, $i) ? HBHUB_FARM_NEVER : $tile['wetUntil'];
}

/**
 * How far the crop on tile $i is at that time, up to hbHubFarmNeeds().
 */
function hbHubFarmGrownAt(array $state, int $i, int $at): int
{
    $tile = $state['tiles'][$i];
    $during = static fn (int $until): int => max(0, min($at, $until) - $tile['at']); // how much of the time since tile.at was before $until
    $grown = $tile['grown'] + ($at - $tile['at']) + $during(hbHubFarmWetEnd($state, $i)) + HBHUB_FARM_GROWTH_EXTRA * $during($state['growthUntil']);
    return min(hbHubFarmNeeds($tile), $grown);
}

/**
 * The first ms the crop on tile $i is ripe, if nothing changes until then.
 */
function hbHubFarmRipeAt(array $state, int $i): int
{
    $tile = $state['tiles'][$i];
    $wet = hbHubFarmWetEnd($state, $i);
    $boost = $state['growthUntil'];
    $left = hbHubFarmNeeds($tile) - $tile['grown'];
    $at = $tile['at'];
    while ($left > 0) {
        $speed = 1 + ($at < $wet ? 1 : 0) + ($at < $boost ? HBHUB_FARM_GROWTH_EXTRA : 0);
        $next = min($at < $wet ? $wet : HBHUB_FARM_NEVER, $at < $boost ? $boost : HBHUB_FARM_NEVER);
        if ($left <= $speed * ($next - $at)) {
            return $at + intdiv($left + $speed - 1, $speed);
        }
        $left -= $speed * ($next - $at);
        $at = $next;
    }
    return $at;
}

function hbHubFarmIsRipe(array $state, int $i, int $at): bool
{
    return $state['tiles'][$i]['crop'] !== null && hbHubFarmGrownAt($state, $i, $at) >= hbHubFarmNeeds($state['tiles'][$i]);
}

/**
 * Writes down how far the crop on tile $i is now, before something changes how fast it grows.
 */
function hbHubFarmSettle(array &$state, int $i): void
{
    if (($state['tiles'][$i]['crop'] ?? null) === null) {
        return;
    }
    $state['tiles'][$i]['grown'] = hbHubFarmGrownAt($state, $i, $state['time']);
    $state['tiles'][$i]['at'] = $state['time'];
}

function hbHubFarmSettleAll(array &$state): void
{
    foreach (array_keys($state['tiles']) as $i) {
        hbHubFarmSettle($state, $i);
    }
}

function hbHubFarmSetCrop(array &$state, int $i, ?string $crop, int $left): void
{
    $state['tiles'][$i] = ['crop' => $crop, 'left' => $left, 'grown' => 0, 'at' => $state['time']] + $state['tiles'][$i];
}

// ----- Golden crops

/**
 * Sets when the next one is due, counted from that time.
 */
function hbHubFarmNextGolden(array &$state, int $from): void
{
    [$least, $most] = HBHUB_FARM_GOLDEN_WAIT;
    $state['golden'] = null;
    $state['goldenAt'] = $from + $least + hbHubFarmRoll($state['seed'], $state['goldens'], HBHUB_FARM_SALT_GOLDEN_WAIT, $most - $least + 1);
}

/**
 * Turns a ripe tile golden when one is due by that time. Nothing ripe then means the first one to get ripe. None come
 * once the player has been away for HBHUB_FARM_GOLDEN_AWAY_MS (hbHubFarmApply() starts them again).
 */
function hbHubFarmGoldenBy(array &$state, int $time): bool
{
    $to = min($time, $state['lastAction'] + HBHUB_FARM_GOLDEN_AWAY_MS);
    if ($state['goldenAt'] > $to) {
        return false;
    }
    $ripe = []; // tile => since when
    foreach ($state['tiles'] as $i => $tile) {
        if ($tile !== null && $tile['crop'] !== null) {
            $ripe[$i] = max($state['goldenAt'], hbHubFarmRipeAt($state, $i));
        }
    }
    if ($ripe === [] || min($ripe) > $to) {
        return false;
    }
    $at = min($ripe);
    $tiles = array_keys($ripe, $at, true);
    $left = hbHubFarmRoll($state['seed'], $state['goldens'], HBHUB_FARM_SALT_GOLDEN_KIND, 100);
    $kind = null;
    foreach (HBHUB_FARM_GOLDEN_KINDS as $id => $share) {
        $left -= $share;
        if ($left < 0) {
            $kind = $id;
            break;
        }
    }
    $state['golden'] = [
        'tile' => $tiles[hbHubFarmRoll($state['seed'], $state['goldens'], HBHUB_FARM_SALT_GOLDEN_TILE, count($tiles))],
        'kind' => $kind,
        'until' => $at + HBHUB_FARM_GOLDEN_MS,
    ];
    $state['goldens']++;
    return true;
}

/**
 * What a golden crop pays in coins: what the crops in the ground are worth in HBHUB_FARM_GOLDEN_WORTH_MS.
 */
function hbHubFarmGoldenCoins(array $state): int
{
    $coins = 0;
    foreach ($state['tiles'] as $tile) {
        if ($tile === null || $tile['crop'] === null) {
            continue;
        }
        $crop = HBHUB_FARM_CROPS[$tile['crop']];
        $count = intdiv($crop['count'][0] + $crop['count'][1], 2);
        $coins += intdiv($crop['sells'] * $count * HBHUB_FARM_GOLDEN_WORTH_MS, $crop['regrow'] ?? $crop['grow']);
    }
    return max(HBHUB_FARM_GOLDEN_LEAST, $coins);
}

/**
 * Gives the golden crop's reward.
 */
function hbHubFarmCatchGolden(array &$state): void
{
    $state['caught']++;
    if ($state['golden']['kind'] === 'coins') {
        hbHubFarmEarn($state, hbHubFarmGoldenCoins($state));
    } elseif ($state['golden']['kind'] === 'growth') {
        hbHubFarmSettleAll($state);
        $state['growthUntil'] = $state['time'] + HBHUB_FARM_GOLDEN_GROWTH_MS;
    } else {
        $state['priceUntil'] = $state['time'] + HBHUB_FARM_GOLDEN_PRICE_MS;
    }
    hbHubFarmNextGolden($state, $state['time']);
}

// ----- Coins, the silo and the market

function hbHubFarmEarn(array &$state, int $coins): void
{
    $state['coins'] += $coins;
    $state['earned'] += $coins;
}

function hbHubFarmSiloCap(array $state): int
{
    return HBHUB_FARM_SILO[hbHubFarmHas($state, 'silo')];
}

function hbHubFarmSiloCount(array $state): int
{
    return array_sum($state['silo']);
}

function hbHubFarmIsUnlocked(array $state, string $crop): bool
{
    return $state['earned'] >= HBHUB_FARM_CROPS[$crop]['unlock'];
}

/**
 * The crop that sells for more that day, the same for everyone.
 */
function hbHubFarmHotCrop(int $at): string
{
    $ids = array_keys(HBHUB_FARM_CROPS);
    return $ids[hbHubFarmRoll(HBHUB_FARM_HOT_SEED, intdiv($at, HBHUB_FARM_DAY_MS), HBHUB_FARM_SALT_HOT, count($ids))];
}

/**
 * How many thousandths the crop's price is down by at that time.
 */
function hbHubFarmPriceDrop(array $state, string $crop, int $at): int
{
    [$drop, $since] = $state['market'][$crop] ?? [0, 0];
    return max(0, $drop - intdiv($at - $since, HBHUB_FARM_PRICE_BACK_MS));
}

/**
 * What the crop sells for in thousandths of its usual price, before the drop: 1000, or more when it's hot or boosted.
 */
function hbHubFarmPriceBonus(array $state, string $crop, int $at): int
{
    return 1000 + (hbHubFarmHotCrop($at) === $crop ? HBHUB_FARM_HOT_BONUS : 0) + ($state['priceUntil'] > $at ? HBHUB_FARM_GOLDEN_PRICE_BONUS : 0);
}

/**
 * What $count of them sell for at that time, the price dropping a bit with each one.
 */
function hbHubFarmSaleValue(array $state, string $crop, int $count, int $at): int
{
    ['sells' => $sells, 'drop' => $drop] = HBHUB_FARM_CROPS[$crop];
    $down = hbHubFarmPriceDrop($state, $crop, $at);
    $falling = min($count, intdiv(HBHUB_FARM_PRICE_MAX_DROP - $down + $drop - 1, $drop)); // the ones sold before it's as low as it goes
    $thousandths = $falling * (1000 - $down) - $drop * intdiv($falling * ($falling - 1), 2) + ($count - $falling) * (1000 - HBHUB_FARM_PRICE_MAX_DROP);
    return intdiv($sells * $thousandths * hbHubFarmPriceBonus($state, $crop, $at), 1000000);
}

/**
 * The price of the next one of that thing in the shop, or null when there are no more.
 */
function hbHubFarmCost(array $state, string $id): ?int
{
    return HBHUB_FARM_SHOP[$id]['costs'][hbHubFarmHas($state, $id)] ?? null;
}

/**
 * How many percent extra the combo pays now.
 */
function hbHubFarmComboPercent(array $state): int
{
    return min(HBHUB_FARM_COMBO_MAX, $state['combo']['count'] * HBHUB_FARM_COMBO_STEP[hbHubFarmHas($state, 'gloves')]);
}

// ----- The moves (MOVES in farmRules.js). Each gives back null when it's done, or why it can't be: the same word as there.
// $i is any whole number and $id and $count anything at all, since they come from the browser

/**
 * ["t", tile]: till it, and with the Better Hoe also the first one next to it that needs it.
 */
function hbHubFarmMoveTill(array &$state, int $i): ?string
{
    $tile = $state['tiles'][$i] ?? null;
    if ($tile === null || $tile['tilled'] || $tile['sprinkler']) {
        return 'cantTill';
    }
    $state['tiles'][$i]['tilled'] = true;
    if (hbHubFarmHas($state, 'hoe') > 0) {
        foreach ([[1, 0], [-1, 0], [0, 1], [0, -1]] as [$cols, $rows]) {
            $other = hbHubFarmBeside($state, $i, $cols, $rows);
            if ($other !== -1 && !$state['tiles'][$other]['tilled'] && !$state['tiles'][$other]['sprinkler']) {
                $state['tiles'][$other]['tilled'] = true;
                break;
            }
        }
    }
    return null;
}

/**
 * ["p", tile, crop]: plant it.
 */
function hbHubFarmMovePlant(array &$state, int $i, mixed $id): ?string
{
    $tile = $state['tiles'][$i] ?? null;
    $crop = is_string($id) ? HBHUB_FARM_CROPS[$id] ?? null : null;
    if ($tile === null || !$tile['tilled'] || $tile['crop'] !== null || $crop === null || !hbHubFarmIsUnlocked($state, $id)) {
        return 'cantPlant';
    }
    if ($state['coins'] < $crop['seed']) {
        return 'coins';
    }
    $state['coins'] -= $crop['seed'];
    hbHubFarmSetCrop($state, $i, $id, $crop['times'] ?? 0);
    return null;
}

/**
 * ["w", tile]: water it, and with the big can also the ones left and right of it.
 */
function hbHubFarmMoveWater(array &$state, int $i): ?string
{
    if (!($state['tiles'][$i]['tilled'] ?? false)) {
        return 'cantWater';
    }
    $tiles = [$i];
    if (hbHubFarmHas($state, 'can') > 0) {
        foreach ([hbHubFarmBeside($state, $i, -1, 0), hbHubFarmBeside($state, $i, 1, 0)] as $other) {
            if ($other !== -1 && $state['tiles'][$other]['tilled']) {
                $tiles[] = $other;
            }
        }
    }
    foreach ($tiles as $n) {
        hbHubFarmSettle($state, $n);
        $state['tiles'][$n]['wetUntil'] = $state['time'] + HBHUB_FARM_WATER_MS;
    }
    return null;
}

/**
 * ["h", tile]: harvest it, and catch the golden crop if it's there. A full silo stops the harvest, not the catch.
 */
function hbHubFarmMoveHarvest(array &$state, int $i): ?string
{
    if (!isset($state['tiles'][$i]) || !hbHubFarmIsRipe($state, $i, $state['time'])) {
        return 'notRipe';
    }
    $isGolden = ($state['golden']['tile'] ?? null) === $i;
    if ($isGolden) {
        hbHubFarmCatchGolden($state);
    }
    if (hbHubFarmSiloCount($state) >= hbHubFarmSiloCap($state)) {
        return $isGolden ? null : 'siloFull';
    }

    ['crop' => $id, 'left' => $left] = $state['tiles'][$i];
    ['sells' => $sells, 'count' => [$least, $most]] = HBHUB_FARM_CROPS[$id];
    $count = $least + hbHubFarmRoll($state['seed'], $state['harvests'], HBHUB_FARM_SALT_COUNT, $most - $least + 1);
    $state['harvests']++;
    $state['silo'][$id] = ($state['silo'][$id] ?? 0) + $count; // the last harvest always fits, also when it's a bit more than there's room for

    $state['combo']['count'] = $state['time'] < $state['combo']['until'] ? $state['combo']['count'] + 1 : 0;
    $state['combo']['until'] = $state['time'] + HBHUB_FARM_COMBO_MS;
    $owed = $state['rest'] + $sells * $count * hbHubFarmComboPercent($state);
    $state['rest'] = $owed % 100;
    hbHubFarmEarn($state, intdiv($owed, 100));

    if ($left > 0) {
        hbHubFarmSetCrop($state, $i, $id, $left - 1);
    } else {
        hbHubFarmSetCrop($state, $i, null, 0);
        $state['tiles'][$i]['tilled'] = hbHubFarmHas($state, 'tiller') > 0;
    }
    return null;
}

/**
 * ["d", tile]: dig up the crop, or take the sprinkler back to put somewhere else.
 */
function hbHubFarmMoveDig(array &$state, int $i): ?string
{
    $tile = $state['tiles'][$i] ?? null;
    if ($tile['sprinkler'] ?? false) {
        hbHubFarmSettleAll($state);
        $state['tiles'][$i]['sprinkler'] = false;
        return null;
    }
    if ($tile === null || $tile['crop'] === null) {
        return 'cantDig';
    }
    if (($state['golden']['tile'] ?? null) === $i) {
        hbHubFarmNextGolden($state, $state['time']);
    }
    hbHubFarmSetCrop($state, $i, null, 0);
    return null;
}

/**
 * ["s", tile]: put a sprinkler there.
 */
function hbHubFarmMoveSprinkler(array &$state, int $i): ?string
{
    $tile = $state['tiles'][$i] ?? null;
    if ($tile === null || $tile['sprinkler'] || $tile['crop'] !== null || hbHubFarmSprinklersSpare($state) < 1) {
        return 'cantPlace';
    }
    hbHubFarmSettleAll($state);
    $state['tiles'][$i]['sprinkler'] = true;
    $state['tiles'][$i]['tilled'] = false;
    return null;
}

/**
 * ["v", crop, how many]: sell them from the silo.
 */
function hbHubFarmMoveSell(array &$state, mixed $id, mixed $count): ?string
{
    if (!is_string($id) || !isset(HBHUB_FARM_CROPS[$id]) || !is_int($count) || $count < 1 || $count > ($state['silo'][$id] ?? 0)) {
        return 'cantSell';
    }
    $coins = hbHubFarmSaleValue($state, $id, $count, $state['time']);
    $drop = hbHubFarmPriceDrop($state, $id, $state['time']) + $count * HBHUB_FARM_CROPS[$id]['drop'];
    $state['market'][$id] = [min(HBHUB_FARM_PRICE_MAX_DROP, $drop), $state['time']];
    $state['silo'][$id] -= $count;
    hbHubFarmEarn($state, $coins);
    return null;
}

/**
 * ["b", id]: buy the next one of it in the shop.
 */
function hbHubFarmMoveBuy(array &$state, mixed $id): ?string
{
    $price = is_string($id) && isset(HBHUB_FARM_SHOP[$id]) ? hbHubFarmCost($state, $id) : null;
    if ($price === null) {
        return 'soldOut';
    }
    if ($state['coins'] < $price) {
        return 'coins';
    }
    $state['coins'] -= $price;
    $state['bought'][$id] = hbHubFarmHas($state, $id) + 1;
    $state['milestones'][$id . $state['bought'][$id]] = $state['played'];
    if ($id === 'land') {
        hbHubFarmOpenTiles($state);
    }
    return null;
}

// ----- The game

/**
 * A new game. What its parts are is at the top of farmRules.js.
 */
function hbHubFarmNewState(int $seed, int $now): array
{
    $state = [
        'version' => HBHUB_FARM_VERSION, 'seed' => $seed, 'time' => $now,
        'coins' => 0, 'earned' => 0, 'rest' => 0,
        'bought' => [], 'silo' => [], 'market' => [],
        'tiles' => array_fill(0, HBHUB_FARM_STRIDE * HBHUB_FARM_STRIDE, null),
        'combo' => ['count' => 0, 'until' => 0],
        'golden' => null, 'goldenAt' => 0, 'goldens' => 0, 'caught' => 0, 'harvests' => 0,
        'growthUntil' => 0, 'priceUntil' => 0,
        'tapTime' => 0, 'played' => 0, 'lastAction' => $now, 'milestones' => [],
    ];
    hbHubFarmOpenTiles($state);
    hbHubFarmNextGolden($state, $now);
    return $state;
}

/**
 * Plays the game forward to that time. Crops need nothing for it, only the golden ones do.
 */
function hbHubFarmAdvance(array &$state, int $to): void
{
    while ($state['golden'] !== null ? $state['golden']['until'] <= $to : hbHubFarmGoldenBy($state, $to)) {
        if ($state['golden']['until'] <= $to) {
            hbHubFarmNextGolden($state, $state['golden']['until']); // nobody caught it
        }
    }
    $state['time'] = max($state['time'], $to);
}

/**
 * Does a move at that time. Gives back null when it's done, or why it can't be. Then nothing but the time has moved on.
 */
function hbHubFarmApply(array &$state, array $move, int $at): ?string
{
    hbHubFarmAdvance($state, $at);
    $kind = $move[0] ?? null;
    if (!in_array($kind, ['t', 'p', 'w', 'h', 'd', 's', 'v', 'b'], true)) {
        return 'unknown';
    }
    $isTap = $kind !== 'v' && $kind !== 'b'; // on a tile, so a tile's number comes first
    $first = $move[1] ?? null;
    if ($isTap && !is_int($first)) {
        return 'unknown';
    }

    // The tap limit: tapTime is when all the taps so far have been worked off
    $isDrag = ($kind === 'p' && hbHubFarmHas($state, 'seedBag') > 0) || ($kind === 'h' && hbHubFarmHas($state, 'wheelbarrow') > 0);
    $tapTime = max($state['tapTime'], $state['time']) + ($isDrag ? HBHUB_FARM_DRAG_MS : HBHUB_FARM_TAP_MS);
    if ($isTap && $tapTime - $state['time'] > HBHUB_FARM_TAP_BURST_MS) {
        return 'tooFast';
    }

    $before = $state['played'];
    $state['played'] += min($state['time'] - $state['lastAction'], HBHUB_FARM_PLAYED_GAP_MS);
    $why = match ($kind) {
        't' => hbHubFarmMoveTill($state, $first),
        'p' => hbHubFarmMovePlant($state, $first, $move[2] ?? null),
        'w' => hbHubFarmMoveWater($state, $first),
        'h' => hbHubFarmMoveHarvest($state, $first),
        'd' => hbHubFarmMoveDig($state, $first),
        's' => hbHubFarmMoveSprinkler($state, $first),
        'v' => hbHubFarmMoveSell($state, $first, $move[2] ?? null),
        'b' => hbHubFarmMoveBuy($state, $first),
    };
    if ($why !== null) {
        $state['played'] = $before;
        return $why;
    }
    if ($state['time'] - $state['lastAction'] > HBHUB_FARM_GOLDEN_AWAY_MS && $state['golden'] === null && $state['goldenAt'] <= $state['time']) {
        hbHubFarmNextGolden($state, $state['time']); // back again
    }
    $state['lastAction'] = $state['time'];
    if ($isTap) {
        $state['tapTime'] = $tapTime;
    }
    return null;
}

/**
 * Does the moves the page sent, no later than $now. $from is when the first one was, and each move has the ms since the
 * one before at its end: ["h", 12, 1234]. A move that isn't newer than the game was already saved, so it's left out (a
 * save whose answer never got back is sent again). The game's time is the last move's, not $now, since
 * hbHubFarmAdvance() gives the same game whenever it's called, and then moves still on their way aren't too old.
 */
function hbHubFarmReplay(array &$state, int $from, array $moves, int $now): void
{
    $at = $from;
    foreach (array_slice($moves, 0, HBHUB_FARM_MAX_MOVES) as $move) {
        if (!is_array($move) || !array_is_list($move)) {
            continue;
        }
        $ms = array_pop($move);
        if (!is_int($ms) || $ms < 0 || $ms > HBHUB_FARM_NEVER) {
            continue;
        }
        $at = min($at + $ms, $now);
        if ($at > $state['time']) {
            hbHubFarmApply($state, $move, $at);
        }
    }
}

// ----- Saving

/**
 * Now, in Unix milliseconds.
 */
function hbHubFarmNow(): int
{
    return (int) floor(microtime(true) * 1000);
}

/**
 * A game as it came out of the database, with what a save from before an update doesn't have yet.
 */
function hbHubFarmNormalize(array $saved): array
{
    $new = hbHubFarmNewState((int) $saved['seed'], (int) $saved['time']);
    $state = ['version' => HBHUB_FARM_VERSION] + array_intersect_key($saved, $new) + $new;
    $tile = hbHubFarmNewTile();
    $state['tiles'] = array_map(static fn (?array $one): ?array => $one === null ? null : array_intersect_key($one, $tile) + $tile, $state['tiles']);
    hbHubFarmOpenTiles($state); // a patch that got bigger
    return $state;
}

/**
 * The game as the page gets it (all of it: nothing in it is secret): the same, but the lists with names stay JSON objects
 * when they're empty.
 */
function hbHubFarmView(array $state): array
{
    foreach (['bought', 'silo', 'market', 'milestones'] as $key) {
        $state[$key] = (object) $state[$key];
    }
    return $state;
}

/**
 * The table the saves are in, quoted. dev and dev2 share their own, so test games never reach the real site.
 */
function hbHubFarmSavesTable(): string
{
    return hbHubIsDevSite() ? '`HBHub-FarmDevSaves`' : '`HBHub-FarmSaves`';
}

/**
 * Does what the player did since the last save on their saved game, saves it, and returns ['state' => the game
 * (hbHubFarmView()), 'now' => ms], or 'otherTab' when the game was opened in another tab since (the newest tab plays;
 * $claim is how a page that just opened takes over), or 'tooFast' after HBHUB_FARM_SAVES_MAX saves in
 * HBHUB_FARM_SAVES_SECONDS (nothing is saved, and the turned-away ones don't count towards it). The first claim makes a
 * new game. $from and $moves are as hbHubFarmReplay() takes them.
 */
function hbHubFarmSync(PDO $db, int $userId, string $tab, bool $claim, int $from, array $moves): array|string
{
    $table = hbHubFarmSavesTable();
    $db->beginTransaction();
    try {
        if ($claim) {
            $new = hbHubFarmNewState(random_int(0, 0xFFFFFFFF), hbHubFarmNow());
            $db->prepare('INSERT IGNORE INTO ' . $table . ' (userId, saveState, saveTab, saveStartTimestamp, saveUpdatedTimestamp)
                VALUES (?, ?, ?, UTC_TIMESTAMP(), UTC_TIMESTAMP())')
                ->execute([$userId, json_encode(hbHubFarmView($new), JSON_THROW_ON_ERROR), $tab]);
        }
        $statement = $db->prepare('SELECT saveState, saveTab, saveRateCount,
                saveRateTimestamp > UTC_TIMESTAMP() - INTERVAL ' . HBHUB_FARM_SAVES_SECONDS . ' SECOND AS inRateWindow
            FROM ' . $table . ' WHERE userId = ? FOR UPDATE');
        $statement->execute([$userId]);
        $row = $statement->fetch();

        // No row: the account was deleted, or its game, while the page was open
        if (!$row || (!$claim && $row['saveTab'] !== $tab)) {
            $db->rollBack();
            return 'otherTab';
        }

        // Saves are counted from the first one in a window of HBHUB_FARM_SAVES_SECONDS, and the next one after it starts a
        // new window. Checked before the moves are replayed, as that's the part that costs.
        $inRateWindow = (bool) $row['inRateWindow']; // NULL before the first counted save
        if ($inRateWindow && (int) $row['saveRateCount'] >= HBHUB_FARM_SAVES_MAX) {
            $db->rollBack();
            return 'tooFast';
        }

        $state = hbHubFarmNormalize(json_decode($row['saveState'], true, 16, JSON_THROW_ON_ERROR));
        hbHubFarmReplay($state, $from, $moves, hbHubFarmNow());

        $db->prepare('UPDATE ' . $table . ' SET saveState = ?, saveTab = ?, saveCoinsAllTime = ?, saveUpdatedTimestamp = UTC_TIMESTAMP(),
                saveRateCount = ?, saveRateTimestamp = IF(?, saveRateTimestamp, UTC_TIMESTAMP())
            WHERE userId = ?')
            ->execute([json_encode(hbHubFarmView($state), JSON_THROW_ON_ERROR), $tab, $state['earned'],
                $inRateWindow ? (int) $row['saveRateCount'] + 1 : 1, (int) $inRateWindow, $userId]);
        $db->commit();
    } catch (Throwable $e) {
        if ($db->inTransaction()) {
            $db->rollBack();
        }
        throw $e;
    }
    return ['state' => hbHubFarmView($state), 'now' => hbHubFarmNow()];
}
