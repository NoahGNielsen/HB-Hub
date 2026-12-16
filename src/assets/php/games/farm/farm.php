<?php
// Unit 01's data (games/unit-01/, the farming game; "farm" in the code and tables): the crops, what the shop sells and
// every number in the rules. This is the only place they're written. The page gets them all in data-config
// (hbHubFarmConfig()), and assets/js/farmRules.js plays by them.
//
// Phase 1 of docs/plans/farming-game-execution.md, part A: a rough version to find out if it's fun. It only runs in the
// browser and saves nothing, so there are no rules or saving here yet. They come in steps 1.5 and 1.6, as a copy of
// farmRules.js, function for function. The prices are the ones in docs/plans/farming-game.md; tools/farm/ has the tests.
//
// Both sides have to end with exactly the same numbers, so everything here is a whole number: times in ms, coins in whole
// coins, prices and bonuses in thousandths or percent.
declare(strict_types=1);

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
    'radish' => ['name' => 'Radish', 'unlock' => 0, 'seed' => 0, 'grow' => 15000, 'sells' => 2, 'count' => [1, 1], 'drop' => 1],
    'wheat' => ['name' => 'Wheat', 'unlock' => 0, 'seed' => 3, 'grow' => 30000, 'sells' => 8, 'count' => [1, 1], 'drop' => 2],
    'carrot' => ['name' => 'Carrot', 'unlock' => 0, 'seed' => 5, 'grow' => 45000, 'sells' => 14, 'count' => [1, 1], 'drop' => 2],
    'potato' => ['name' => 'Potato', 'unlock' => 1500, 'seed' => 10, 'grow' => 60000, 'sells' => 9, 'count' => [2, 4], 'drop' => 1],
    'squash' => ['name' => 'Winter Squash', 'unlock' => 2500, 'seed' => 50, 'grow' => 28800000, 'sells' => 400, 'count' => [1, 1], 'drop' => 2, 'noWater' => true],
    'corn' => ['name' => 'Corn', 'unlock' => 6000, 'seed' => 25, 'grow' => 120000, 'sells' => 60, 'count' => [1, 1], 'drop' => 2],
    'tomato' => ['name' => 'Tomato', 'unlock' => 15000, 'seed' => 40, 'grow' => 120000, 'sells' => 35, 'count' => [1, 1], 'drop' => 2, 'regrow' => 60000, 'times' => 5],
];

// What the shop sells, in the order the player is guided through it. costs: the price of the 1st, 2nd, 3rd... one, and
// there are no more after the last. The sprinkler's go up 15% each.
const HBHUB_FARM_SHOP = [
    'land' => ['name' => 'More land', 'text' => 'One more row or column for your patch', 'costs' => [100, 250, 625, 1560, 3900, 9750]],
    'hoe' => ['name' => 'Better Hoe', 'text' => 'Tills two tiles at a time', 'costs' => [150]],
    'sprinkler' => ['name' => 'Sprinkler', 'text' => 'Keeps the 8 tiles around it wet. Takes up a tile', 'costs' => [250, 287, 330, 379, 435, 500, 575, 661]],
    'can' => ['name' => 'Big Watering Can', 'text' => 'Waters three tiles in a row', 'costs' => [400]],
    'gloves' => ['name' => 'Gloves', 'text' => 'Your harvest combo grows twice as fast', 'costs' => [600]],
    'silo' => ['name' => 'Bigger silo', 'text' => 'Holds 250 crops instead of 100', 'costs' => [1000]],
    'seedBag' => ['name' => 'Seed Bag', 'text' => 'Plant by dragging over the tiles', 'costs' => [1500]],
    'wheelbarrow' => ['name' => 'Wheelbarrow', 'text' => 'Harvest by dragging over the tiles', 'costs' => [3000]],
    'tiller' => ['name' => 'Hand Tiller', 'text' => 'Tiles are tilled again by themselves after a harvest', 'costs' => [8000]],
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

// The tap limit: a tap counts as TAP_MS and a tile in a drag as DRAG_MS, so 20 taps a second can go on forever, with
// TAP_BURST_MS of them saved up at most. A fast player gets to about 10.
const HBHUB_FARM_TAP_MS = 50;
const HBHUB_FARM_DRAG_MS = 10;
const HBHUB_FARM_TAP_BURST_MS = 1000;

const HBHUB_FARM_PLAYED_GAP_MS = 60000; // a break longer than this between two actions only counts as this much playing time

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
        'tapMs' => HBHUB_FARM_TAP_MS,
        'dragMs' => HBHUB_FARM_DRAG_MS,
        'tapBurstMs' => HBHUB_FARM_TAP_BURST_MS,
        'playedGapMs' => HBHUB_FARM_PLAYED_GAP_MS,
    ];
}
