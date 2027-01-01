<?php
// Growth out of hand (games/growth-out-of-hand/, the farming game; "farm" in the code and tables): the numbers, the rules and the saving.
//
// 1. The numbers: the crops, what the shop sells and everything else in the rules. This is the only place they're
//    written. The page gets them all in data-config (hbHubFarmConfig()). The prices are the ones in
//    docs/plans/farming-game.md.
// 2. The rules: the same as assets/games/unit-01/farmRules.js, function for function (its top says what the parts of a game are).
//    The page plays by those and sends its moves, and the server plays them again here on the saved game, so a made-up
//    move changes nothing. A change to the rules goes in both, and tools/farm/parity.py checks that both end with
//    exactly the same game. So everything is a whole number: times in ms, coins in whole coins, prices and bonuses in
//    thousandths or percent.
// 3. Saving: each user has one save, a row in HBHub-FarmSaves with the whole game as JSON in saveState. dev and dev2 have
//    their own in HBHub-FarmDevSaves (hbHubFarmSavesTable()). hbHubFarmSync() is called by games/growth-out-of-hand/save.php, and
//    by trade.php there when the player trades with another one (trade.php here), and slots.php there when they save in a slot. The slots are
//    copies of the game in HBHub-FarmSlots (slots.php here), and the one the player is playing in gets a new copy about once a minute.
//    Every save also puts the farm's stickers in the player's Global Collection, which all their farms share (collection.php here).
declare(strict_types=1);

require_once __DIR__ . '/../../devSite.php';
require_once __DIR__ . '/trade.php'; // every save looks for trades that are done
require_once __DIR__ . '/slots.php'; // and keeps the farm's own slot up to date
require_once __DIR__ . '/collection.php'; // and the Global Collection

const HBHUB_FARM_VERSION = 2; // of the save's shape (version in it). 2: tiles numbered with a stride of 60, not 10 (hbHubFarmRenumber())

// A tile's number is row * HBHUB_FARM_STRIDE + column, also while the patch is smaller, so a tile keeps its number when
// the patch grows. 60x60 is the biggest the farm gets, so HBHUB_FARM_SIZES can't go past it without numbering every saved
// tile again, as hbHubFarmRenumber() does for the saves from when it was 10x10 (before version 2).
const HBHUB_FARM_STRIDE = 60;
const HBHUB_FARM_OLD_STRIDE = 10; // in the saves from before version 2
const HBHUB_FARM_SIZES = [ // [columns, rows] after 0, 1, 2... expansions: one for each of More Land's costs
    [3, 3], [4, 3], [4, 4], [5, 4], [5, 5], [6, 5], [6, 6],
    [7, 6], [7, 7], [8, 7], [8, 8], [9, 8], [9, 9], [10, 9], [10, 10],
    [11, 10], [11, 11], [12, 11], [12, 12], [13, 12], [13, 13], [14, 13], [14, 14], [15, 14], [15, 15],
    [16, 15], [16, 16], [17, 16], [17, 17], [18, 17], [18, 18], [19, 18], [19, 19], [20, 19], [20, 20],
    [21, 20], [21, 21], [22, 21], [22, 22], [23, 22], [23, 23], [24, 23], [24, 24], [25, 24], [25, 25],
    [26, 25], [26, 26], [27, 26], [27, 27], [28, 27], [28, 28], [29, 28], [29, 29], [30, 29], [30, 30],
    [31, 30], [31, 31], [32, 31], [32, 32], [33, 32], [33, 33], [34, 33], [34, 34], [35, 34], [35, 35],
    [36, 35], [36, 36], [37, 36], [37, 37], [38, 37], [38, 38], [39, 38], [39, 39], [40, 39], [40, 40],
    [41, 40], [41, 41], [42, 41], [42, 42], [43, 42], [43, 43], [44, 43], [44, 44], [45, 44], [45, 45],
    [46, 45], [46, 46], [47, 46], [47, 47], [48, 47], [48, 48], [49, 48], [49, 49], [50, 49], [50, 50],
    [51, 50], [51, 51], [52, 51], [52, 52], [53, 52], [53, 53], [54, 53], [54, 54], [55, 54], [55, 55],
    [56, 55], [56, 56], [57, 56], [57, 57], [58, 57], [58, 58], [59, 58], [59, 59], [60, 59], [60, 60],
];

// id => seed: what one seed costs in the Shop
// (0 is free, but they're still taken there before planting). grow: ms to ripe while wet (dry crops grow at half speed). sells: coins each at the usual price. count: [fewest, most] from one harvest. fills: how many
// thousandths of a factory's storage one of them takes up in a new game, and fewer as the market grows (HBHUB_FARM_MARKET_GROWS). regrow and times: ripe again after that long, that many times.
// noWater: always grows at full speed. night: it only grows while the sun is down (see "Growing" in farmRules.js), so grow is
// ms of darkness. giant: nine of them in a 3x3 square grow into one giant, which is harvested all at
// once and gives this many times as many on each tile (see "Giant pumpkins" in farmRules.js). stump: it isn't unlocked under Progress, but opens when the
// heart of the vines has fallen, which leaves that many seeds of it. spreads: how many times one that's planted can spread, each new one once less than the one it came from (HBHUB_FARM_BERRY_MS). fibre: how much vine fibre a harvest gives too. glass: it can only be planted in a
// greenhouse, and only grows in one with power (see "Greenhouses" in farmRules.js). The order is the one they're shown in, and the hot crop is picked from it, so a new
// crop changes which one is hot. All but wheat and the one with `stump` are unlocked under Progress (HBHUB_FARM_TREE), and they're listed in the order
// they usually are. The id is also the name of its icon in icons.svg.
const HBHUB_FARM_CROPS = [
    'wheat' => ['name' => 'Wheat', 'seed' => 0, 'grow' => 15000, 'sells' => 2, 'count' => [1, 1], 'fills' => 5],
    'radish' => ['name' => 'Radish', 'seed' => 3, 'grow' => 30000, 'sells' => 8, 'count' => [1, 1], 'fills' => 10],
    'carrot' => ['name' => 'Carrot', 'seed' => 5, 'grow' => 45000, 'sells' => 14, 'count' => [1, 1], 'fills' => 10],
    'lettuce' => ['name' => 'Lettuce', 'seed' => 6, 'grow' => 60000, 'sells' => 8, 'count' => [1, 1], 'fills' => 10, 'regrow' => 20000, 'times' => 3],
    'potato' => ['name' => 'Potato', 'seed' => 10, 'grow' => 60000, 'sells' => 9, 'count' => [2, 4], 'fills' => 5],
    'squash' => ['name' => 'Winter Squash', 'seed' => 50, 'grow' => 28800000, 'sells' => 400, 'count' => [1, 1], 'fills' => 10, 'noWater' => true],
    'onion' => ['name' => 'Onion', 'seed' => 15, 'grow' => 180000, 'sells' => 50, 'count' => [1, 1], 'fills' => 10, 'noWater' => true],
    'corn' => ['name' => 'Corn', 'seed' => 25, 'grow' => 120000, 'sells' => 60, 'count' => [1, 1], 'fills' => 10],
    'cabbage' => ['name' => 'Cabbage', 'seed' => 60, 'grow' => 2700000, 'sells' => 250, 'count' => [1, 1], 'fills' => 10],
    'tomato' => ['name' => 'Tomato', 'seed' => 40, 'grow' => 120000, 'sells' => 35, 'count' => [1, 1], 'fills' => 10, 'regrow' => 60000, 'times' => 5],
    'peanut' => ['name' => 'Peanut', 'seed' => 60, 'grow' => 180000, 'sells' => 25, 'count' => [1, 9], 'fills' => 5],
    'chili' => ['name' => 'Chili', 'seed' => 120, 'grow' => 240000, 'sells' => 52, 'count' => [1, 1], 'fills' => 10, 'regrow' => 45000, 'times' => 10],
    'pumpkin' => ['name' => 'Pumpkin', 'seed' => 150, 'grow' => 360000, 'sells' => 300, 'count' => [1, 1], 'fills' => 20, 'giant' => 2],
    // The owner's idea, that it takes about 3 hours of darkness too: the shortest night in Denmark is about 6 and a half. It lives on
    // the dew, so it needs no water. The seed and the price are untuned first picks: it fills so much of a storage that a full one
    // of it is worth what one of winter squash is, and the more expensive crop doesn't make more of the market
    'moonmelon' => ['name' => 'Moonmelon', 'seed' => 400, 'grow' => 10800000, 'sells' => 1500, 'count' => [1, 1], 'fills' => 40, 'noWater' => true, 'night' => true],
    // Only in a greenhouse, where it's always wet and sunny, so there they're ripe in two thirds of this time. Tried with a sim
    // (docs/plans/farming-game-execution.md): a tile of them is worth about twice what one of giant pumpkins is, but there are only as many as there is glass
    'strawberry' => ['name' => 'Strawberry', 'seed' => 300, 'grow' => 240000, 'sells' => 70, 'count' => [3, 5], 'fills' => 5, 'regrow' => 90000, 'times' => 6, 'noWater' => true, 'glass' => true],
    'vanilla' => ['name' => 'Vanilla', 'seed' => 1500, 'grow' => 2700000, 'sells' => 2400, 'count' => [4, 6], 'fills' => 60, 'noWater' => true, 'glass' => true],
    // From the stump of the vines' heart (chapter 9). The numbers are untuned first picks: a tile of it earns about a third more than one of
    // pumpkins, and the fibre comes on top, but it has to be harvested in time
    'vineBerry' => ['name' => 'Vine Berry', 'seed' => 200, 'grow' => 480000, 'sells' => 480, 'count' => [1, 1], 'fills' => 20, 'stump' => 12, 'spreads' => 3, 'fibre' => 1],
];

// The Vine Berry spreads (see "The Vine Berry" in farmRules.js): every BERRY_MS each one that's ripe has waited one turn more, and when it has
// waited more than BERRY_LATE of them it goes on to a free tilled tile next to it. It stands still BERRY_AWAY_MS after the last move.
const HBHUB_FARM_BERRY_MS = 60000;
const HBHUB_FARM_BERRY_LATE = 2;
const HBHUB_FARM_BERRY_AWAY_MS = 300000;

// The fertilizer the Shop sells, once it's unlocked under Progress (HBHUB_FARM_TREE). id => price: what one costs. One goes on a tile, in tilled soil or on a crop that isn't ripe yet, and works until that tile's next
// harvest, also for a crop that ripens again. Then there's room for a new one. The rest is what it does:
// speed: how much more the crop grows each ms, where a wet crop grows by 2 and a dry one by 1 (so 1 is 50% faster when wet).
// wet: the tile stays wet. more: how many more crops the harvest gives. tasty: they sell for TASTY_BONUS more.
// again: after the crop's last harvest it grows back once, so this one waits for the last harvest. The id is also the name
// of its icon in icons.svg, and its colour on the farm is in farmScene.js (SACK and FERTILISER).
// needs: the upgrade (HBHUB_FARM_SHOP) that opens it instead, as it isn't in the tree itself.
// HBHUB_FARM_PURGE is another sort: it's never put on a tile to work there, by hand or in the drone plan. The Fertilizer
// Drones spread it on sick tiles by themselves, before anything else, and it kills all that grows on the tile and the 8
// around it, and the sickness with it (see "Sickness" in farmRules.js), but not through the glass of a greenhouse, from either
// side (the owner's idea). The crops take PURGE_MS to die, and then they've
// wilted and have to be cleared by a Tiller Drone (or the shovel). That's the owner's idea, the prices are untuned.
// Some of it stays in the soil, so the next crop there takes RESIDUE_SLOW longer to grow and is low quality, which is tasty the
// other way round: it sells for POOR_LOSS less. That's the owner's idea too, how much slower is an untuned first pick.
// The prices are fixed, so each one only pays on some crops: a fast, cheap crop isn't worth much of any of them.
const HBHUB_FARM_FERTILISERS = [
    'waterGel' => ['name' => 'Water Gel', 'text' => 'Keeps the tile wet until the harvest', 'price' => 3, 'wet' => true],
    'quickGrow' => ['name' => 'Quick Grow', 'text' => 'The crop grows 50% faster', 'price' => 10, 'speed' => 1],
    'flavourFeed' => ['name' => 'Flavour Feed', 'text' => 'The harvest is tasty: it sells for 50% more', 'price' => 20, 'tasty' => true],
    'boneMeal' => ['name' => 'Bone Meal', 'text' => 'One more crop from the harvest', 'price' => 50, 'more' => 1],
    'rootBooster' => ['name' => 'Root Booster', 'text' => 'The plant grows back once after its last harvest', 'price' => 20, 'again' => true],
    'purge' => ['name' => 'Purge Powder', 'text' => 'Fertilizer Drones put it on sick tiles. Everything there and on the 8 tiles around wilts, and a Tiller Drone can clear it. The next crop there grows 50% slower and is low quality: it sells for 50% less', 'price' => 40, 'needs' => 'purgeTank'],
];
const HBHUB_FARM_PURGE = 'purge';
const HBHUB_FARM_PURGE_MS = 10000; // the owner's number
const HBHUB_FARM_TASTY_BONUS = 500; // thousandths on top of what the factory pays for each tasty crop
const HBHUB_FARM_POOR_LOSS = 500; // and thousandths off it for each low quality one
const HBHUB_FARM_RESIDUE_SLOW = 500; // thousandths more growing time with Purge Powder left in the soil

// What there's one or a few of. The ones in HBHUB_FARM_TREE without a cost there are upgrades, which are bought under Progress
// (the move "unlock"). The rest is bought in the Shop (the move "b"): More Land, and what's put down on the farm
// (HBHUB_FARM_PLACED), once that's unlocked. costs: the price of the 1st, 2nd, 3rd... one, and
// there are no more after the last. The sprinkler's go up 15% each, after the first one, which is free. A sim on these rules said how long it takes to buy it all (docs/plans/farming-game-execution.md, 1.4).
// More Land has one cost for each size after the first in HBHUB_FARM_SIZES: up to 6x6 by 20,000, from there to 10x10
// about 30% more each to 170,000, then 210,000 to 342,000 over the next four, and from there up to 60x60 4.5% more each (to 3 figures), so the last is
// 23.4 million and all of them together about 538 million. The ones up to 295,000 are tuned with a sim of whole games (26 Dec 2026), the rest are first picks.
// The id is also the name of its icon in icons.svg, unless it has an icon.
const HBHUB_FARM_SHOP = [
    'land' => ['name' => 'More Land', 'text' => 'One more row or column for your farm', 'costs' => [
        100, 300, 900, 2700, 8100, 20000, 25000, 32000, 42000, 55000, 75000, 100000, 130000, 170000,
        210000, 250000, 295000, 342000, 358000, 374000, 391000, 408000, 427000, 446000, 466000, 487000, 509000, 532000,
        556000, 581000, 607000, 634000, 663000, 692000, 724000, 756000, 790000, 826000, 863000, 902000, 942000, 985000,
        1030000, 1080000, 1120000, 1170000, 1230000, 1280000, 1340000, 1400000, 1460000, 1530000, 1600000, 1670000, 1740000, 1820000,
        1910000, 1990000, 2080000, 2170000, 2270000, 2370000, 2480000, 2590000, 2710000, 2830000, 2960000, 3090000, 3230000, 3380000,
        3530000, 3690000, 3850000, 4030000, 4210000, 4400000, 4600000, 4800000, 5020000, 5240000, 5480000, 5730000, 5980000, 6250000,
        6540000, 6830000, 7140000, 7460000, 7790000, 8140000, 8510000, 8890000, 9290000, 9710000, 10100000, 10600000, 11100000, 11600000,
        12100000, 12600000, 13200000, 13800000, 14400000, 15100000, 15800000, 16500000, 17200000, 18000000, 18800000, 19600000, 20500000, 21400000,
        22400000, 23400000,
    ]],
    'hoe' => ['name' => 'Better Hoe', 'text' => 'Tills two tiles at a time', 'costs' => [150]],
    // 99 of them, each round(300 * 1.15^n), so the last ones cost far more than anyone earns: the price is the real cap. The first
    // one is free (the owner's idea), but still has to be got in the Shop once it's unlocked
    'sprinkler' => ['name' => 'Sprinkler', 'text' => 'Keeps the 8 tiles around it wet. Takes up a tile', 'costs' => [
        0, 345, 397, 456, 525, 603, 694, 798, 918, 1055, 1214, 1396, 1605, 1846, 2123, 2441, 2807, 3228, 3713, 4270,
        4910, 5646, 6493, 7467, 8588, 9876, 11357, 13061, 15020, 17273, 19864, 22843, 26270, 30210, 34741, 39953, 45946,
        52837, 60763, 69877, 80359, 92413, 106275, 122216, 140549, 161631, 185875, 213757, 245820, 282693, 325097, 373862,
        429941, 494432, 568597, 653887, 751970, 864765, 994480, 1143652, 1315200, 1512480, 1739352, 2000254, 2300292,
        2645336, 3042137, 3498457, 4023226, 4626710, 5320716, 6118823, 7036647, 8092144, 9305966, 10701860, 12307139,
        14153210, 16276192, 18717621, 21525264, 24754053, 28467161, 32737236, 37647821, 43294994, 49789243, 57257630,
        65846274, 75723215, 87081698, 100143952, 115165545, 132440377, 152306433, 175152398, 201425258, 231639047, 266384904,
    ]],
    // Only once the owner has told about it (see "What a new player is shown"), so it isn't in the tree. Untuned: a few minutes' worth of wheat
    'weeder' => ['name' => 'Weeder', 'text' => 'Pulls weeds out and leaves the crop standing', 'costs' => [10]],
    'can' => ['name' => 'Big Watering Can', 'text' => 'Waters three tiles in a row', 'costs' => [400]],
    'gloves' => ['name' => 'Gloves', 'text' => 'Your harvest combo grows twice as fast', 'costs' => [600]],
    // Only the page uses it (REACH in farmScene.js), as the server isn't told where the android stands
    'arms' => ['name' => 'Long Arms', 'text' => 'Reach the tiles two steps away, not just the ones next to you', 'costs' => [1000]],
    // 36 of them, as many as it takes to have all of a 60x60 farm in the range of one (HBHUB_FARM_SCARECROW_RANGE), each
    // round(1200 * 1.15^n)
    'scarecrow' => ['name' => 'Scarecrow', 'text' => 'Half as many crows come to the tiles up to 5 away from it. Takes up a tile', 'costs' => [
        1200, 1380, 1587, 1825, 2099, 2414, 2776, 3192, 3671, 4221, 4855, 5583, 6420, 7383, 8491, 9764, 11229,
        12914, 14851, 17078, 19640, 22586, 25974, 29870, 34350, 39503, 45428, 52242, 60079, 69091, 79454, 91372,
        105078, 120840, 138966, 159811,
    ]],
    'silo' => ['name' => 'Bigger Silo', 'text' => 'Holds 200 crops instead of 100, then 800, 2,000, 6,000, 15,000, 35,000, 65,000 and 100,000 with the next ones', 'costs' => [1500, 15000, 40000, 120000, 400000, 1000000, 2000000, 4000000]],
    'seedBag' => ['name' => 'Seed Bag', 'text' => 'Plant and spread fertilizer by dragging over the tiles', 'costs' => [2000]],
    // Only the page uses this one too (see "Walking" in farm.js): each tile is an ordinary move. It needs a
    // keyboard, so nothing in the tree needs it
    'grip' => ['name' => 'Steady Grip', 'text' => 'Hold Space while you walk to use your tool on every tile you step on', 'costs' => [2500]],
    'wheelbarrow' => ['name' => 'Wheelbarrow', 'text' => 'Harvest by dragging over the tiles', 'costs' => [4000]],
    'barn' => ['name' => 'Bigger Barn', 'icon' => 'redBarn', 'text' => 'Holds 1,000 seeds, fertilizer, sprinklers and scarecrows instead of 300, then 5,000 with the next one', 'costs' => [3000, 50000]],
    'truck' => ['name' => 'Truck', 'text' => 'Opens Contracts, where the factories order crops from you and pay extra for them. You can also trade with other players in the Chat', 'costs' => [5000]],
    'trader' => ['name' => 'Auto Trader', 'text' => 'Sells crops and buys seeds and fertilizer by itself, every time the market moves', 'costs' => [8000]],
    'tiller' => ['name' => 'Hand Tiller', 'text' => 'Tiles are tilled again by themselves after a harvest', 'costs' => [15000]],
    // Only the page uses the boots, as with Long Arms: the server isn't told where the android is. The backpack is one more
    // charger for the drones (HBHUB_FARM_BACKPACK_CHARGE_MS). Untuned first picks, also what they cost
    'boots' => ['name' => 'Jump Boots', 'text' => 'You walk 50% faster, with a hop in every step', 'costs' => [25000]],
    'backpack' => ['name' => 'Battery Backpack', 'text' => 'One drone at a time can charge at your back, twice as fast as at a Charging Station', 'costs' => [80000]],
    // 64 of them, about as many as it takes to water a 60x60 farm, each round(20000 * 1.15^n). First picks, not tuned
    // with the sim: from the 12th sprinkler on, seven more of those cost less and water as many tiles, but take up seven, not four
    'giantSprinkler' => ['name' => 'Giant Sprinkler', 'text' => 'Keeps 56 tiles wet: 3 out on each side, but not the corners. Takes up 2×2 tiles', 'costs' => [
        20000, 23000, 26450, 30417, 34980, 40227, 46261, 53200, 61180, 70358, 80911, 93048, 107005, 123056, 141514,
        162741, 187152, 215225, 247509, 284635, 327331, 376430, 432895, 497829, 572504, 658379, 757136, 870706,
        1001312, 1151509, 1324235, 1522871, 1751301, 2013997, 2316096, 2663510, 3063037, 3522493, 4050866, 4658496,
        5357271, 6160862, 7084991, 8147739, 9369900, 10775385, 12391693, 14250447, 16388014, 18846216, 21673149,
        24924121, 28662739, 32962150, 37906473, 43592444, 50131310, 57651007, 66298658, 76243456, 87679975, 100831971,
        115956767, 133350282,
    ]],
    // Opens HBHUB_FARM_PURGE
    'purgeTank' => ['name' => 'Purge Tank', 'text' => 'Your Fertilizer Drones can stop a sickness with Purge Powder, which the Shop then sells', 'costs' => [10000]],
    // The machines and the pantry (HBHUB_FARM_GOODS below). Each level of a machine has its speed and queue in HBHUB_FARM_MACHINE_SPEED
    // and HBHUB_FARM_MACHINE_QUEUE, and each pantry its room in HBHUB_FARM_PANTRY
    'mill' => ['name' => 'Mill', 'text' => 'Grinds wheat into flour and corn into cornmeal. The next levels are faster and have a longer queue', 'costs' => [60000, 150000, 400000]],
    'press' => ['name' => 'Press', 'text' => 'Presses peanuts into oil and tomatoes into juice. The next levels are faster and have a longer queue', 'costs' => [120000, 240000, 500000]],
    'kitchen' => ['name' => 'Kitchen', 'text' => 'Cooks dishes from your crops and goods, bread first. The next levels are faster and have a longer queue', 'costs' => [180000, 350000, 700000]],
    'pantry' => ['name' => 'Bigger Pantry', 'text' => 'Holds 900 goods instead of 300, then 2,500 and 6,000 with the next ones', 'costs' => [75000, 200000, 500000]],
    // The DNA Lab below
    'lab' => ['name' => 'DNA Lab', 'text' => 'Research genes and modify your crops with them, so they grow faster, give more or stay well, but can also fail', 'costs' => [20000]],
    // Against the vines (HBHUB_FARM_VINE_CHAPTER below)
    'shears' => ['name' => 'Shears', 'text' => 'Every cut also takes the vines on the 8 tiles around it. The next pair cuts thick stems at once', 'costs' => [100000, 250000]],
    'vineBlades' => ['name' => 'Vine Blades', 'text' => 'Your Weeder Drones cut thick stems at once, not in three goes', 'costs' => [75000]],
    // The greenhouses and their power (HBHUB_FARM_GREENHOUSE_SIZE below). A greenhouse is paid for when it's built (the move "glass"), not
    // bought first. The panels go up 10% each and the turbines 35%
    'greenhouse' => ['name' => 'Greenhouse', 'text' => 'Stands over 4×4 tiles. With power it is always sunny and wet in there', 'costs' => [250000, 500000, 900000, 1500000, 2500000]],
    'panel' => ['name' => 'Solar Panel', 'text' => 'Makes up to 4 kW while the sun is up. Takes up a tile', 'costs' => [
        12000, 13200, 14500, 16000, 17600, 19300, 21300, 23400, 25700, 28300, 31100, 34200,
        37700, 41400, 45600, 50100, 55100, 60700, 66700, 73400, 80700, 88800, 97700, 107500,
        118200, 130000, 143000, 157300, 173100, 190400, 209400, 230300, 253400, 278700, 306600, 337200,
        371000, 408000, 448900, 493700,
    ]],
    'turbine' => ['name' => 'Wind Turbine', 'text' => 'Makes 4 to 16 kW, day and night. Takes up 2×2 tiles', 'costs' => [120000, 162000, 219000, 295000, 399000, 538000, 726000, 981000]],
    'powerHouse' => ['name' => 'Power House', 'text' => 'Its batteries keep 60 kWh for when it is needed, then 150, 400 and 1,000 with the next ones. New ones come charged', 'costs' => [250000, 500000, 1000000, 2000000]],
];

// The DNA Lab (see "The DNA Lab" in farmRules.js), where the player makes strains: a crop with some of these genes, each in
// levels. id => most: the highest level. points: how many points each level uses, of the GENE_POINTS there are for one
// strain. risk: what each level adds to the chance that a seed fails, in percent (Stabiliser takes some away). gives: what
// each level does:
// speed: percent less growing time, also for growing back. yield: percent more crops from each harvest. weather: ms the crop
// goes on growing as a wet one after the soil has dried, so a drought does less to it (a crop that never needs water can't
// have it). health: percent less chance that it gets sick, of a bad fertilizer, a sick neighbour or by failing. weeds:
// percent less chance of weeds. crows: percent of the crows that turn back from it, on top of a scarecrow's. taste: the
// chance in percent that a harvest is tasty, like with Flavour Feed. titan: the chance in percent that a seed grows into a
// giant (see HBHUB_FARM_TITAN_HARVEST). wildRoots: the chance in percent that it grows back once more. stable: nothing but its risk.
// rare: it takes more than coins to research it.
// research: what it costs to research each level, one after the other, before a strain can have it (the owner's idea, also
// that it takes crops and a fertilizer that has to do with the gene, when there is one): coins, crops from the silo and
// fertilizers from the barn. There's one for each level up to most. Nobody has the coins for a level before its crops are
// open, and the crops for the first levels fit in the smallest silo. Disease Resistance takes Purge Powder, so it needs
// the Purge Tank too.
// A seed's risk is RISK_BASE and its genes', and never under RISK_LEAST: no strain is quite safe.
// The owner's idea is that every gene costs, that the strong ones make the crop unstable, that health only costs, and that
// there's a most for the points. All the numbers here are untuned first picks. The id is also what the page's texts go by.
const HBHUB_FARM_GENES = [
    'speed' => ['name' => 'Fast Growth', 'text' => 'Grows {n}% faster', 'most' => 5, 'points' => 1, 'risk' => 2, 'gives' => 10, 'research' => [
        ['coins' => 3000, 'crops' => ['wheat' => 40, 'radish' => 20], 'fertilisers' => ['quickGrow' => 10]],
        ['coins' => 8000, 'crops' => ['radish' => 60, 'carrot' => 40], 'fertilisers' => ['quickGrow' => 20]],
        ['coins' => 20000, 'crops' => ['carrot' => 100, 'lettuce' => 100], 'fertilisers' => ['quickGrow' => 40]],
        ['coins' => 50000, 'crops' => ['lettuce' => 200, 'corn' => 100], 'fertilisers' => ['quickGrow' => 70]],
        ['coins' => 125000, 'crops' => ['corn' => 300, 'chili' => 100], 'fertilisers' => ['quickGrow' => 100]],
    ]],
    'yield' => ['name' => 'Big Harvest', 'text' => '{n}% more crops from each tile', 'most' => 5, 'points' => 2, 'risk' => 5, 'gives' => 20, 'research' => [
        ['coins' => 5000, 'crops' => ['potato' => 60], 'fertilisers' => ['boneMeal' => 10]],
        ['coins' => 15000, 'crops' => ['potato' => 150], 'fertilisers' => ['boneMeal' => 20]],
        ['coins' => 40000, 'crops' => ['potato' => 150, 'peanut' => 50], 'fertilisers' => ['boneMeal' => 40]],
        ['coins' => 100000, 'crops' => ['peanut' => 300], 'fertilisers' => ['boneMeal' => 70]],
        ['coins' => 250000, 'crops' => ['peanut' => 400, 'pumpkin' => 100], 'fertilisers' => ['boneMeal' => 100]],
    ]],
    'weather' => ['name' => 'Weatherproof', 'text' => 'Grows on for {n} min after the soil has dried, also in a drought', 'most' => 3, 'points' => 1, 'risk' => 1, 'gives' => 60000, 'research' => [
        ['coins' => 3000, 'crops' => ['onion' => 40], 'fertilisers' => ['waterGel' => 10]],
        ['coins' => 8000, 'crops' => ['onion' => 100], 'fertilisers' => ['waterGel' => 30]],
        ['coins' => 20000, 'crops' => ['onion' => 150, 'squash' => 10], 'fertilisers' => ['waterGel' => 60]],
    ]],
    'health' => ['name' => 'Disease Resistance', 'text' => '{n}% less likely to get sick', 'most' => 4, 'points' => 1, 'risk' => 0, 'gives' => 25, 'research' => [
        ['coins' => 3000, 'crops' => ['carrot' => 50], 'fertilisers' => ['purge' => 5]],
        ['coins' => 8000, 'crops' => ['corn' => 100], 'fertilisers' => ['purge' => 10]],
        ['coins' => 20000, 'crops' => ['tomato' => 100, 'cabbage' => 30], 'fertilisers' => ['purge' => 20]],
        ['coins' => 50000, 'crops' => ['chili' => 100, 'cabbage' => 60], 'fertilisers' => ['purge' => 40]],
    ]],
    'weeds' => ['name' => 'Weed Resistance', 'text' => '{n}% less likely to get weeds', 'most' => 3, 'points' => 1, 'risk' => 0, 'gives' => 30, 'research' => [
        ['coins' => 2000, 'crops' => ['lettuce' => 50]],
        ['coins' => 6000, 'crops' => ['lettuce' => 120]],
        ['coins' => 15000, 'crops' => ['lettuce' => 200, 'cabbage' => 40]],
    ]],
    'crows' => ['name' => 'Bitter Leaves', 'text' => '{n}% of the crows leave it alone', 'most' => 2, 'points' => 1, 'risk' => 0, 'gives' => 50, 'research' => [
        ['coins' => 5000, 'crops' => ['radish' => 80]],
        ['coins' => 25000, 'crops' => ['radish' => 200, 'chili' => 50]],
    ]],
    'taste' => ['name' => 'Sweet Taste', 'text' => '{n}% chance of a tasty harvest, which sells for 50% more', 'most' => 4, 'points' => 1, 'risk' => 2, 'gives' => 25, 'research' => [
        ['coins' => 4000, 'crops' => ['carrot' => 50], 'fertilisers' => ['flavourFeed' => 10]],
        ['coins' => 10000, 'crops' => ['corn' => 80], 'fertilisers' => ['flavourFeed' => 20]],
        ['coins' => 25000, 'crops' => ['tomato' => 150], 'fertilisers' => ['flavourFeed' => 40]],
        ['coins' => 60000, 'crops' => ['tomato' => 250, 'pumpkin' => 50], 'fertilisers' => ['flavourFeed' => 80]],
    ]],
    'titan' => ['name' => 'Giant Growth', 'text' => '{n}% of the seeds that do well grow into giants, with 5 times the harvest', 'most' => 3, 'points' => 2, 'risk' => 7, 'gives' => 7, 'research' => [
        ['coins' => 40000, 'crops' => ['pumpkin' => 50], 'fertilisers' => ['boneMeal' => 20]],
        ['coins' => 100000, 'crops' => ['pumpkin' => 125], 'fertilisers' => ['boneMeal' => 40]],
        ['coins' => 250000, 'crops' => ['pumpkin' => 250], 'fertilisers' => ['boneMeal' => 80]],
    ]],
    // The rare one: it can only be researched once the heart of the vines has fallen (see hbHubFarmMoveResearch()). A plant only
    // grows back like this once (dna.regrown, see hbHubFarmHarvested()). It takes HBHUB_FARM_WILD_ROOTS_GROW of the time, and is best on crops with one harvest
    'wildRoots' => ['name' => 'Wild Roots', 'rare' => true, 'text' => '{n}% chance that it grows back once more after its last harvest, in half the time', 'most' => 3, 'points' => 2, 'risk' => 3, 'gives' => 33, 'research' => [
        ['coins' => 150000, 'crops' => ['pumpkin' => 100], 'fertilisers' => ['rootBooster' => 20]],
        ['coins' => 300000, 'crops' => ['pumpkin' => 200, 'chili' => 100], 'fertilisers' => ['rootBooster' => 40]],
        ['coins' => 600000, 'crops' => ['pumpkin' => 300, 'chili' => 200], 'fertilisers' => ['rootBooster' => 80]],
    ]],
    'stable' => ['name' => 'Stabiliser', 'text' => 'Takes {n}% off the risk that a seed fails', 'most' => 5, 'points' => 1, 'risk' => -4, 'gives' => 0, 'research' => [
        ['coins' => 5000, 'crops' => ['potato' => 50], 'fertilisers' => ['rootBooster' => 5]],
        ['coins' => 12000, 'crops' => ['corn' => 100], 'fertilisers' => ['rootBooster' => 10]],
        ['coins' => 30000, 'crops' => ['corn' => 150, 'cabbage' => 30], 'fertilisers' => ['rootBooster' => 20]],
        ['coins' => 70000, 'crops' => ['cabbage' => 50, 'pumpkin' => 100], 'fertilisers' => ['rootBooster' => 40]],
        ['coins' => 150000, 'crops' => ['squash' => 20, 'pumpkin' => 200], 'fertilisers' => ['rootBooster' => 80]],
    ]],
];
// How long each level takes to research, from the first: 2, 5, 10, 20 and 30 min (the owner's idea that it takes time). The DNA
// Lab researches one level at a time, beside the strain it's making, also while the game is closed. There has to be one for
// each level of the genes with the most. Untuned first picks
const HBHUB_FARM_RESEARCH_MS = [120000, 300000, 600000, 1200000, 1800000];
const HBHUB_FARM_GENE_POINTS = 10;
const HBHUB_FARM_RISK_BASE = 1;
const HBHUB_FARM_RISK_LEAST = 1;
// What the points add to the price of a seed: with p of them it's [0] * p + [1] * p * p thousandths of what the plain crop
// sells for in all its harvests, so each point costs more than the one before, and 10 of them 35%.
// Each point is at least a coin, so more points always cost more, also on the cheap crops
const HBHUB_FARM_GENE_PRICE = [5, 3];
// Making a strain costs coins and takes time, and both grow with how advanced it is (the owner's idea): with p points it's
// [0] + [1] * p * p, so 2,500 coins and 1 min 15 s with 1 point, 14,500 and 7 min 15 s with 5, and 52,000 and 26 min with
// 10. The DNA Lab makes one at a time, also while the game is closed. Untuned first picks
const HBHUB_FARM_MAKE_COST = [2000, 500]; // coins
const HBHUB_FARM_MAKE_MS = [60000, 15000];
// A seed that fails does it [soonest, latest] thousandths into the time the crop needs when it's wet, in one of these ways
// (in percent, 100 in all): wilted: dead, and has to be dug up or tilled by a Tiller Drone. stunted: gives STUNTED_HARVEST thousandths of the harvest.
// wild: weeds come up around it and the crops around it. sick: the tile gets sick, and that spreads.
const HBHUB_FARM_FAIL_WHEN = [200, 600];
const HBHUB_FARM_FAIL_KINDS = ['wilted' => 35, 'stunted' => 30, 'wild' => 20, 'sick' => 15];
const HBHUB_FARM_STUNTED_HARVEST = 500;

// The harvest of a giant of Giant Growth ("titan" in the code, as "giant" is the pumpkins' 3x3), in percent of a plain
// one: 5 times as much. What that is over a plain one is added to Big Harvest's percent, not multiplied with it, so for the
// same points it's worth more on average than Big Harvest (7% x 400% = 28% a level against 20%), but takes more risk, and a failed plant
// costs most on a crop with many harvests. Tuned with a sim of single things (26 Dec 2026).
const HBHUB_FARM_TITAN_HARVEST = 500;
const HBHUB_FARM_WILD_ROOTS_GROW = 500; // thousandths of the usual growing time that a plant Wild Roots has brought back takes. A crop that always grows back does it as fast as it always does
const HBHUB_FARM_STRAINS_MOST = 8; // the most strains one player can have at a time

// What the shop sells that's put down on a tile (the move "s"), and has its id on that tile. The ones not put down are in the barn. WIDE:
// it stands on 2x2 tiles. OUTDOORS: it can't stand in a greenhouse
const HBHUB_FARM_PLACED = ['sprinkler', 'giantSprinkler', 'scarecrow', 'panel', 'turbine'];
const HBHUB_FARM_WIDE = ['giantSprinkler', 'turbine'];
const HBHUB_FARM_OUTDOORS = ['giantSprinkler', 'panel', 'turbine'];

// The drones the Shop sells, each kind once it's unlocked under Progress (HBHUB_FARM_TREE). Drones work by themselves, on their own, every `every` ms: from the
// tile they're on, through the tiles in order, each does the first of its jobs a tile needs. jobs: h harvests a ripe crop
// (not a golden one, and only with room in the silo), t tills grass, p plants tilled soil with the crop the player
// planned for it, or else last planted there and didn't dig up (with the player's seeds), x pulls weeds, f puts the
// fertilizer the player planned for a tile, or else last put there, on it once it has none (with the player's fertilizer, on
// tilled soil or a crop that isn't ripe), w waters a growing crop that's dry, and v cuts a vine (see "The vines" in farmRules.js). None of them works on a tile where the plan
// keeps its kind away (see "The drone plan" in farmRules.js). It flies to the tile first and then works on it, half of `every`
// each, and only at the end of that is the job done (hbHubFarmDroneTurn()). The Farm Drone does h, t, p and w;
// the others only one, but twice as fast, and when both are free they go before it (hbHubFarmSpecialistsFirst()). A player taps a lot faster than any of them. Each job uses one charge of the
// drone's battery (HBHUB_FARM_DRONE_CHARGE below).
// costs: the price of the 1st, 2nd... one of that kind, and there are no
// more after the last. The id is also the name of its icon in icons.svg, and its colour on the farm is in farmScene.js
// (DRONE). clears: it also tills where a crop has wilted (not a sick one), which takes the crop away as the shovel would and
// is one t job, so the tile can be planted again. freeText: its text in Free play, which has no vines. The prices and speeds are first picks, not tuned with the sim yet.
const HBHUB_FARM_DRONES = [
    'drone' => ['name' => 'Farm Drone', 'text' => 'Harvests, tills, plants and waters, whatever a tile needs next', 'jobs' => ['h', 't', 'p', 'w'], 'every' => 3000, 'costs' => [3000, 4500, 6750, 10000, 15000, 22500]],
    'harvestDrone' => ['name' => 'Harvester Drone', 'text' => 'Only harvests, twice as fast as a Farm Drone', 'jobs' => ['h'], 'every' => 1500, 'costs' => [6000, 9000, 13500, 20250, 30000]],
    'plantDrone' => ['name' => 'Planter Drone', 'text' => 'Only plants, twice as fast as a Farm Drone', 'jobs' => ['p'], 'every' => 1500, 'costs' => [5000, 7500, 11250, 17000, 25000]],
    'tillDrone' => ['name' => 'Tiller Drone', 'text' => 'Only tills, also where a crop has wilted, twice as fast as a Farm Drone', 'jobs' => ['t'], 'clears' => true, 'every' => 1500, 'costs' => [4000, 6000, 9000, 13500, 20250]],
    'waterDrone' => ['name' => 'Water Drone', 'text' => 'Only waters, twice as fast as a Farm Drone', 'jobs' => ['w'], 'every' => 1500, 'costs' => [4000, 6000, 9000, 13500, 20250]],
    'weedDrone' => ['name' => 'Weeder Drone', 'text' => 'Pulls the weeds as soon as they come up, and cuts vines', 'freeText' => 'Pulls the weeds as soon as they come up', 'jobs' => ['x', 'v'], 'every' => 1500, 'costs' => [4000, 6000, 9000, 13500, 20250]],
    'feedDrone' => ['name' => 'Fertilizer Drone', 'text' => 'On each tile, puts the fertilizer you planned there, or last put there yourself, and tiles with a crop go first. With a Purge Tank it also stops sickness', 'jobs' => ['f', 'k'], 'every' => 1500, 'costs' => [5000, 7500, 11250, 17000, 25000]],
];
// The drones' shift: how long they go on after the player's last move, also with the game closed. Then they wait until the
// next move. Like the draft's 2-hour shifts: a night away isn't worth more than an evening of playing, and it's never more
// than this to play again (the silo filling up stops most of it sooner).
const HBHUB_FARM_DRONE_SHIFT_MS = 7200000;

// Electricity (see "Drones" in farmRules.js): a full battery does DRONE_CHARGE jobs. A drone whose battery is flat goes to
// the charger that has it full again soonest and waits its turn there, as each charges one drone at a time: the barn's own
// plug, which everyone has and which takes BARN_CHARGE_MS for a full battery, or a charging station from the Shop.
// HBHUB_FARM_CHARGERS is sold like the drones: costs as there, and chargeMs: how long it takes for a full
// battery. The id is also the name of its icon in icons.svg. The numbers are first picks, not tuned with the sim yet.
const HBHUB_FARM_DRONE_CHARGE = 300;
const HBHUB_FARM_BARN_CHARGE_MS = 1200000;
// The Battery Backpack (the shop's 'backpack') is one too, on the android's back. Where the android stands doesn't matter, as
// the server doesn't know: a drone goes to it as to any other. A drone's `plug` is BACKPACK_PLUG there, a number the
// charging stations never get to, so the save doesn't change when more of those are bought
const HBHUB_FARM_BACKPACK_CHARGE_MS = 240000;
const HBHUB_FARM_BACKPACK_PLUG = 99;
const HBHUB_FARM_CHARGED = ['charge' => HBHUB_FARM_DRONE_CHARGE, 'plug' => -1, 'chargeFrom' => 0, 'chargedAt' => 0]; // a new drone's battery
const HBHUB_FARM_CHARGERS = [
    'charger' => ['name' => 'Charging Station', 'text' => 'Charges one drone at a time, faster than the plug in the barn', 'chargeMs' => 480000, 'costs' => [1500, 2250, 3375, 5000]],
    'fastCharger' => ['name' => 'Fast Charging Station', 'text' => 'Charges one drone at a time, four times as fast as a Charging Station', 'chargeMs' => 120000, 'costs' => [8000, 12000, 18000]],
];

// What can be done with one drone in the Drones popup (see "One drone" in farmRules.js). The numbers are first picks, not
// tuned with the sim yet.
// Upgrades: each is bought one level at a time for that drone only. levels: percent of what a new drone has at level 0, 1,
// 2...: battery is how many jobs a full one does, blades how long it flies for a job and tools how long it works on it,
// which are half of its `every` each. costs: what each level costs, in percent of the first price of that kind of drone.
// The id is also the name of its icon in icons.svg.
const HBHUB_FARM_DRONE_UPGRADES = [
    'battery' => ['name' => 'Better Battery', 'levels' => [100, 150, 200, 300], 'costs' => [30, 60, 120]],
    'blades' => ['name' => 'Faster Blades', 'levels' => [100, 80, 65, 50], 'costs' => [50, 100, 200]],
    'tools' => ['name' => 'Better Tools', 'levels' => [100, 80, 65, 50], 'costs' => [50, 100, 200]],
];
// Selling: a drone is worth START percent of what was paid for it and its upgrades, 1 percent less for each STEP_MS the
// player has played since it was bought, and never less than LEAST percent. Time away doesn't count. It's always less than
// was paid, so buying and selling can't make coins.
const HBHUB_FARM_DRONE_VALUE_START = 80;
const HBHUB_FARM_DRONE_VALUE_LEAST = 20;
const HBHUB_FARM_DRONE_VALUE_STEP_MS = 300000;
// Skins: only how it looks. cost: each time a drone is painted in it (its own colour again is free). body: its colour, and
// pattern and mark what's painted on it and in which colour: 'stripes' or 'spots', as drawn by farmScene.js and in
// icons.svg ("droneStripes").
const HBHUB_FARM_DRONE_SKINS = [
    'snow' => ['name' => 'Snow', 'cost' => 500, 'body' => '#f1f4f8'],
    'midnight' => ['name' => 'Midnight', 'cost' => 500, 'body' => '#4a5aa0'],
    'bubblegum' => ['name' => 'Bubblegum', 'cost' => 500, 'body' => '#f58ac0'],
    'mint' => ['name' => 'Mint', 'cost' => 500, 'body' => '#7fe0c0'],
    'bumblebee' => ['name' => 'Bumblebee', 'cost' => 2000, 'body' => '#ffc93c', 'pattern' => 'stripes', 'mark' => '#1b2530'],
    'ladybird' => ['name' => 'Ladybird', 'cost' => 2000, 'body' => '#e0342b', 'pattern' => 'spots', 'mark' => '#1b2530'],
    'candyCane' => ['name' => 'Candy Cane', 'cost' => 2000, 'body' => '#f1f4f8', 'pattern' => 'stripes', 'mark' => '#e0342b'],
    'gold' => ['name' => 'Solid Gold', 'cost' => 25000, 'body' => '#ffd84a', 'pattern' => 'spots', 'mark' => '#fffbe0'],
];

// The android's paint jobs, sold in the Android popup once 'paintShop' is unlocked (the move "paint"). Only how it looks. Unlike a
// drone's, one that's been bought is the player's for good (`skins` in the save), as there's only one android. cost: the first time.
// body, shade and dark: the metal in the light, in the shade, and the legs, arms and neck. number: the 01 on its back, which has to
// be easy to read on the body. band: the one on its hat. pattern and mark: as a drone's, on the body, with a plain plate under the 01.
// The prices are untuned first picks
const HBHUB_FARM_ANDROID_SKINS = [
    'sky' => ['name' => 'Summer Sky', 'cost' => 5000, 'body' => '#9ccdf0', 'shade' => '#74a9d2', 'dark' => '#46779c', 'number' => '#12324a', 'band' => '#3d7fab'],
    'field' => ['name' => 'Field Green', 'cost' => 5000, 'body' => '#3f8f45', 'shade' => '#2f7036', 'dark' => '#234f28', 'number' => '#ffe066', 'band' => '#ffe066'],
    'lilac' => ['name' => 'Lilac', 'cost' => 5000, 'body' => '#c3b0ee', 'shade' => '#9d86d0', 'dark' => '#6c56a0', 'number' => '#3a1d7a', 'band' => '#6c56a0'],
    'barnRed' => ['name' => 'Barn Red', 'cost' => 5000, 'body' => '#d9342b', 'shade' => '#ab2620', 'dark' => '#7d1b17', 'number' => '#ffffff', 'band' => '#f1f4f8'],
    'nightShift' => ['name' => 'Night Shift', 'cost' => 20000, 'body' => '#46536a', 'shade' => '#323d50', 'dark' => '#262f3f', 'number' => '#ffb36b', 'band' => '#8fd3ff'],
    'bumblebee' => ['name' => 'Bumblebee', 'cost' => 20000, 'body' => '#ffc93c', 'shade' => '#dba11d', 'dark' => '#3b3222', 'number' => '#1b2530', 'band' => '#1b2530', 'pattern' => 'stripes', 'mark' => '#1b2530'],
    'dairyCow' => ['name' => 'Dairy Cow', 'cost' => 20000, 'body' => '#fbfaf6', 'shade' => '#d3cfc6', 'dark' => '#8a8178', 'number' => '#b32318', 'band' => '#f0a3ad', 'pattern' => 'patches', 'mark' => '#2b2a2e'],
    'moonlight' => ['name' => 'Moonlight', 'cost' => 50000, 'body' => '#cfe6fb', 'shade' => '#93b8dd', 'dark' => '#4c74b4', 'number' => '#1f3f78', 'band' => '#4c74b4', 'pattern' => 'spots', 'mark' => '#86b2dc'],
    'gold' => ['name' => 'Solid Gold', 'cost' => 250000, 'body' => '#ffd84a', 'shade' => '#e0a81f', 'dark' => '#a87712', 'number' => '#7a1d12', 'band' => '#fffbe0', 'pattern' => 'spots', 'mark' => '#fffbe0'],
];

// What the android can have on or off (the move "wear"), once the Android popup is there: its light in the dark, which everyone has, and the
// two from the shop. `off` in the save has the ones that are off
const HBHUB_FARM_ANDROID_WEAR = ['light', 'boots', 'backpack'];

// The android's hats, sold in the same popup (the move "hat"). As with the paint, it's only how it looks, and one that's been bought is the
// player's for good (`hats` in the save). null is the straw hat it comes with. How each is drawn is HATS in farmScene.js. cost: the first
// time. body, shade and band: its colours. The prices are untuned first picks
const HBHUB_FARM_ANDROID_HATS = [
    'cap' => ['name' => 'Baseball Cap', 'cost' => 5000, 'body' => '#3d7fc4', 'shade' => '#2b5f98', 'band' => '#f1f4f8'],
    'beanie' => ['name' => 'Bobble Hat', 'cost' => 5000, 'body' => '#8358bd', 'shade' => '#63409a', 'band' => '#f0c9e4'],
    'cowboy' => ['name' => 'Cowboy Hat', 'cost' => 10000, 'body' => '#9b6a3e', 'shade' => '#70492a', 'band' => '#2b2a2e'],
    'flowers' => ['name' => 'Flower Crown', 'cost' => 10000, 'body' => '#f58ac0', 'shade' => '#3f9138', 'band' => '#fbfaf6'],
    'hardHat' => ['name' => 'Hard Hat', 'cost' => 20000, 'body' => '#ffc93c', 'shade' => '#dba11d', 'band' => '#fffbe0'],
    'santa' => ['name' => 'Santa Hat', 'cost' => 20000, 'body' => '#d9342b', 'shade' => '#ab2620', 'band' => '#fbfaf6'],
    'topHat' => ['name' => 'Top Hat', 'cost' => 50000, 'body' => '#3a4152', 'shade' => '#262b38', 'band' => '#d9342b'],
    'crown' => ['name' => 'Crown', 'cost' => 250000, 'body' => '#ffd84a', 'shade' => '#e0a81f', 'band' => '#e0342b'],
];

// The Collection Book: a row of stickers for each crop, a page for the genes that are researched to the top, and one for the night
// life. name and text: what the page shows, {n} being how many it takes.
// STICKERS: a crop's row. only: it's just for the crops that have that in HBHUB_FARM_CROPS, as a sticker nobody can get would be
// in the way of a full row. harvested and lots are counted from `picked` in the save, and the rest are kept in `stickers` ("The
// Collection Book" in farmRules.js says when each is given).
// A full row makes that crop sell for STICKER_BONUS more, in thousandths of the market's price and added to the hot crop's, for good
// and wherever the player sells it. The other farms and the contracts don't get it.
// STICKER_LOTS: how many have to be harvested for the "lots" one, fewer of the slow ones.
// The bonus and that some are for crops are the owner's ideas. All the numbers are untuned first picks
const HBHUB_FARM_STICKERS = [
    'harvested' => ['name' => 'First harvest', 'text' => 'Harvest one'],
    'lots' => ['name' => 'A whole load', 'text' => 'Harvest {n} in all'],
    'tasty' => ['name' => 'Tasty', 'text' => 'Harvest a tasty one, with Flavour Feed on it or Sweet Taste from the DNA Lab'],
    'golden' => ['name' => 'Golden', 'text' => 'Catch one while it is golden'],
    'strain' => ['name' => 'Home-made', 'text' => 'Harvest one grown from a strain you made in the DNA Lab'],
    'titan' => ['name' => 'Giant', 'text' => 'Harvest one that has grown into a giant, from a strain with Giant Growth'],
    'patch' => ['name' => 'Nine in one', 'text' => 'Harvest the giant that 3 by 3 ripe ones next to each other become', 'only' => 'giant'],
];
const HBHUB_FARM_STICKER_LOTS = [
    'wheat' => 1000, 'radish' => 750, 'carrot' => 750, 'lettuce' => 750, 'potato' => 750, 'squash' => 50, 'onion' => 400, 'corn' => 500,
    'cabbage' => 100, 'tomato' => 500, 'peanut' => 1000, 'chili' => 750, 'pumpkin' => 1000, 'moonmelon' => 100, 'strawberry' => 1500, 'vanilla' => 250, 'vineBerry' => 200,
];
const HBHUB_FARM_STICKER_BONUS = 50;
// what: the number in the save that it's counted from, or none for one that's kept in `stickers` as "night.<id>". icon: what's on it
const HBHUB_FARM_NIGHT_STICKERS = [
    'mole' => ['name' => 'Peekaboo', 'text' => 'Chase a mole away', 'what' => 'chased', 'count' => 1, 'icon' => 'mole'],
    'moles' => ['name' => 'Night guard', 'text' => 'Chase {n} moles away', 'what' => 'chased', 'count' => 25, 'icon' => 'moles'],
    'dugUp' => ['name' => 'The one that got away', 'text' => 'Let a mole dig up a crop', 'what' => 'dugUp', 'count' => 1, 'icon' => 'moleHill'],
    'firefly' => ['name' => 'Follow the light', 'text' => 'Let the fireflies lead you to a golden crop at night, and catch it', 'what' => 'nightCaught', 'count' => 1, 'icon' => 'firefly'],
    'fireflies' => ['name' => 'Lit up', 'text' => 'Catch {n} golden crops at night', 'what' => 'nightCaught', 'count' => 10, 'icon' => 'fireflies'],
    'moonmelon' => ['name' => 'Midnight snack', 'text' => 'Harvest a Moonmelon before the sun is up', 'icon' => 'moonmelon'],
];

// The same for the page about the plant that got out in chapter 9: what, id and count are as in the chapters' tasks
const HBHUB_FARM_VINE_STICKERS = [
    'vines' => ['name' => 'Green fingers', 'text' => 'Clear {n} vines', 'what' => 'vines', 'count' => 500, 'icon' => 'vines'],
    'roots' => ['name' => 'Root of the problem', 'text' => 'Pull out a root', 'what' => 'roots', 'count' => 1, 'icon' => 'vineRoot'],
    'heart' => ['name' => 'Heartbreaker', 'text' => 'Bring down the heart', 'what' => 'heart', 'count' => 1, 'icon' => 'vineHeart'],
    'gene' => ['name' => 'Something wild', 'text' => 'Research Wild Roots', 'what' => 'gene', 'id' => 'wildRoots', 'count' => 1, 'icon' => 'wildRoots'],
];

// And for the page about the greenhouses of chapter 10
const HBHUB_FARM_GLASS_STICKERS = [
    'greenhouse' => ['name' => 'People in glass houses', 'text' => 'Build a greenhouse', 'what' => 'greenhouses', 'id' => 'greenhouse', 'count' => 1, 'icon' => 'greenhouse'],
    'greenhouses' => ['name' => 'Crystal palace', 'text' => 'Have {n} greenhouses', 'what' => 'greenhouses', 'id' => 'greenhouse', 'count' => 5, 'icon' => 'greenhouses'],
    'power' => ['name' => 'Live wire', 'text' => 'Make {n} kWh of power', 'what' => 'power', 'count' => 1000, 'icon' => 'power'],
    'turbine' => ['name' => 'Second wind', 'text' => 'Have {n} wind turbines', 'what' => 'bought', 'id' => 'turbine', 'count' => 4, 'icon' => 'turbine'],
    'cake' => ['name' => 'Piece of cake', 'text' => 'Bake {n} strawberry cakes', 'what' => 'made', 'id' => 'cake', 'count' => 200, 'icon' => 'cake'],
];

// The Auto Trader (the shop's 'trader'; see "The Auto Trader" in farmRules.js). Right after each round of the market it
// sells what's in the silo of every crop that pays at least the player's sellAt percent of its usual price (the hot crop
// and a golden crop's better prices count, tasty and low quality don't), one at a time, so it stops once its own selling has taken the
// price under that. Then it buys what's missing of each seed and fertilizer the player wants kept (keep), as many as
// the coins and the room in the barn go to. So it works as long as the market moves: until HBHUB_FARM_MARKET_AWAY_MS after the last move.
// The price and these two are first picks, not tuned with the sim.
const HBHUB_FARM_TRADER_KEEP_MOST = 1000; // the most of one seed or fertilizer it can keep
const HBHUB_FARM_TRADER_PERCENT_MOST = 1000; // the highest sellAt
const HBHUB_FARM_RESERVE_MOST = 100000; // the most of one crop or good that can be kept back from it: as many as the biggest silo holds

// Goods (chapter 8; see "Goods" in farmRules.js): what the player's own machines make from the crops. id => machine: which one makes it
// (HBHUB_FARM_MACHINES, bought under Progress). needs: what one batch takes, crops from the silo and goods from the pantry.
// makes: how many come out of it. ms: how long it takes on a machine's first level. sells: coins each at the usual price.
// fills: how many thousandths of what the shops want of it one takes up. dish: it's cooked, for the tasks. The ones in
// HBHUB_FARM_TREE have a recipe that's unlocked there, and the rest come with their machine. The order is the one they're shown and sold in.
// At the usual prices a good is worth about 75-100% more than what goes in it, and a dish a bit over twice all the crops behind it. That
// sounds like a lot, but the market pays 25% over its usual prices on average and the shops less and less, so
// it's the machines' time that decides how much there is to earn. Wheat is worth nothing by itself this late in the game, but
// bread and pies can't be made without it. None of them are in HBHUB_FARM_CROPS, as the hot crop, the seeds, the other farms and
// the factories' storages all come from that list. A new one goes at the end, as its luck goes by its place. The id is also
// the name of its icon in icons.svg. First picks, tried with a sim (docs/plans/farming-game-execution.md).
const HBHUB_FARM_GOODS = [
    'flour' => ['name' => 'Flour', 'machine' => 'mill', 'needs' => ['wheat' => 80], 'makes' => 40, 'ms' => 60000, 'sells' => 8, 'fills' => 2],
    'cornmeal' => ['name' => 'Cornmeal', 'machine' => 'mill', 'needs' => ['corn' => 20], 'makes' => 20, 'ms' => 90000, 'sells' => 105, 'fills' => 6],
    'oil' => ['name' => 'Peanut Oil', 'machine' => 'press', 'needs' => ['peanut' => 40], 'makes' => 10, 'ms' => 90000, 'sells' => 175, 'fills' => 8],
    'juice' => ['name' => 'Tomato Juice', 'machine' => 'press', 'needs' => ['tomato' => 40], 'makes' => 20, 'ms' => 90000, 'sells' => 125, 'fills' => 8],
    'bread' => ['name' => 'Bread', 'machine' => 'kitchen', 'needs' => ['flour' => 40, 'cornmeal' => 20], 'makes' => 40, 'ms' => 120000, 'sells' => 75, 'fills' => 3, 'dish' => true],
    'crisps' => ['name' => 'Crisps', 'machine' => 'kitchen', 'needs' => ['potato' => 120, 'oil' => 10], 'makes' => 40, 'ms' => 120000, 'sells' => 115, 'fills' => 3, 'dish' => true],
    'soup' => ['name' => 'Vegetable Soup', 'machine' => 'kitchen', 'needs' => ['carrot' => 30, 'onion' => 30, 'tomato' => 30], 'makes' => 30, 'ms' => 180000, 'sells' => 260, 'fills' => 4, 'dish' => true],
    'pie' => ['name' => 'Pumpkin Pie', 'machine' => 'kitchen', 'needs' => ['pumpkin' => 30, 'flour' => 30], 'makes' => 30, 'ms' => 240000, 'sells' => 650, 'fills' => 5, 'dish' => true],
    'jam' => ['name' => 'Strawberry Jam', 'machine' => 'kitchen', 'needs' => ['strawberry' => 60], 'makes' => 20, 'ms' => 180000, 'sells' => 450, 'fills' => 6, 'dish' => true],
    'cake' => ['name' => 'Strawberry Cake', 'machine' => 'kitchen', 'needs' => ['flour' => 20, 'strawberry' => 40, 'vanilla' => 4], 'makes' => 20, 'ms' => 240000, 'sells' => 1300, 'fills' => 7, 'dish' => true],
    // Chapter 9: what the vines are good for, and what's good against them (HBHUB_FARM_VINE_SPRAY). No dish, as nobody should eat it
    'rope' => ['name' => 'Rope', 'machine' => 'press', 'needs' => ['fibre' => 20], 'makes' => 10, 'ms' => 120000, 'sells' => 550, 'fills' => 8],
    'weedkiller' => ['name' => 'Weedkiller', 'machine' => 'kitchen', 'needs' => ['chili' => 40, 'onion' => 40], 'makes' => 10, 'ms' => 120000, 'sells' => 750, 'fills' => 10],
];
// What's neither in the silo nor in the pantry, but has a counter of its own, so it can't take up the machines' room. sells: coins each,
// always the same. fibre is what's left of a vine that's cut (HBHUB_FARM_FIBRE)
const HBHUB_FARM_LOOSE = [
    'fibre' => ['name' => 'Vine Fibre', 'sells' => 200],
];
const HBHUB_FARM_MACHINES = ['mill', 'press', 'kitchen']; // their names, texts and prices are in HBHUB_FARM_SHOP
const HBHUB_FARM_MACHINE_SPEED = [100, 75, 50]; // percent of a batch's time, on each level
const HBHUB_FARM_MACHINE_QUEUE = [5, 10, 20]; // how many batches there's room for, with the one it's making
const HBHUB_FARM_PANTRY = [300, 900, 2500, 6000]; // goods it holds, before the bigger pantry and after each one bought
// What the shops pay for goods is simpler than the factories' market: they want each good from 0 to a full 1,000 thousandths. It pays
// GOODS_LEAST thousandths of its usual price, and up to GOODS_WANTED more the more they want of it. Each one sold takes its fills off, and
// every round of the market they want between GOODS_BACK ([fewest, most]) more of it again. So one good sold all the time
// ends under what its crops would have sold for, and making a bit of everything pays the most. The hot crop and the golden crops
// don't count: on those days it's better to sell the crop as it is.
const HBHUB_FARM_GOODS_LEAST = 250;
const HBHUB_FARM_GOODS_WANTED = 1000;
const HBHUB_FARM_GOODS_START = 750; // in a new game, where every price is the usual one
const HBHUB_FARM_GOODS_FULL = 1000;
const HBHUB_FARM_GOODS_BACK = [20, 40];

// Contracts (the shop's 'truck'; see "Contracts" in farmRules.js). The factories offer CONTRACT_OFFERS different contracts
// at a time, and the player takes one of them: there's only ever one going, and no new offers until one is taken. A
// contract asks for 1 to CONTRACT_KINDS of the crops that factory uses, only ones the player can plant and that are ripe
// within CONTRACT_GROW_MOST, and of each as many as CONTRACT_TILES thousandths of the farm's tiles give ([least, most], a
// crop's middle count for each tile). For a crop that only grows in a greenhouse it's of the tiles in those. It pays CONTRACT_PAY thousandths of their usual price, and the market's price
// doesn't count: CONTRACT_UPFRONT thousandths of that when it's taken, and the rest once all of it is in. What's in the
// silo for it and what's harvested for it goes in by itself (the owner's idea). Breaking
// it costs a fine of CONTRACT_FINE thousandths of what it pays in all, and the upfront part is kept. It lasts
// CONTRACT_ROUNDS rounds of the market, and one that runs out costs no fine, but the upfront part is paid back. The next
// offers come CONTRACT_WAIT ([fewest, most]) rounds after it's done, missed or broken. While there are offers, the player
// can also swap all of them for new ones, once every CONTRACT_FRESH rounds. Counted in rounds, it all stands
// still with the market. The offers, the upfront part, the fine and CONTRACT_FRESH are the owner's numbers, the rest are first picks, not
// tuned with the sim.
const HBHUB_FARM_CONTRACT_OFFERS = 9;
const HBHUB_FARM_CONTRACT_KINDS = 3;
const HBHUB_FARM_CONTRACT_GROW_MOST = 1800000;
const HBHUB_FARM_CONTRACT_TILES = [250, 750];
const HBHUB_FARM_CONTRACT_PAY = 2200;
const HBHUB_FARM_CONTRACT_UPFRONT = 150;
const HBHUB_FARM_CONTRACT_FINE = 450;
const HBHUB_FARM_CONTRACT_ROUNDS = 45;
const HBHUB_FARM_CONTRACT_WAIT = [2, 6];
const HBHUB_FARM_CONTRACT_FRESH = 20; // minutes, as a round is one (HBHUB_FARM_MARKET_MS)
// Contracts for goods, once the player can make some of what a factory orders (goods in HBHUB_FARM_FACTORIES): the first of the offers always is one, and
// CONTRACT_GOODS thousandths of the others. They ask for 1 to CONTRACT_GOODS_KINDS goods, CONTRACT_BATCHES ([fewest, most])
// batches of them in all, and pay CONTRACT_GOODS_PAY thousandths of their usual price. The rest is as for the crops.
const HBHUB_FARM_CONTRACT_GOODS = 350;
const HBHUB_FARM_CONTRACT_GOODS_KINDS = 2;
const HBHUB_FARM_CONTRACT_BATCHES = [3, 8];
const HBHUB_FARM_CONTRACT_GOODS_PAY = 1500;
// Reputation: each factory has its own, in thousandths of a full one, and its contracts grow with it (see "Reputation" in
// farmRules.js). Each contract done for a factory adds REPUTATION_STEP, and breaking one or letting it run out takes off
// REPUTATION_LOSS. After REPUTATION_WAIT_MS of playing time without a contract done for it (8 hours), it falls by a full
// one in REPUTATION_FALL_MS more (12 hours), so half full is empty in 6. Playing time is 'played', so time away doesn't count
// (a break between two moves counts as HBHUB_FARM_PLAYED_GAP_MS at most). At full, its
// contracts ask for REPUTATION_SIZE thousandths more of each crop and last that much longer, and pay REPUTATION_PAY
// thousandths of the usual price more, in between as far as it's full. The 8 and 12 hours are the owner's, the rest are
// first picks, not tuned with the sim.
const HBHUB_FARM_REPUTATION_STEP = 100;
const HBHUB_FARM_REPUTATION_LOSS = 200;
const HBHUB_FARM_REPUTATION_WAIT_MS = 28800000;
const HBHUB_FARM_REPUTATION_FALL_MS = 43200000;
const HBHUB_FARM_REPUTATION_SIZE = 1000;
const HBHUB_FARM_REPUTATION_PAY = 700;

// Outbreaks (see "Outbreaks" in farmRules.js): from wave OUTBREAK_WAVE of the vines on, also after the heart has fallen, one of the other farms has vines too now and then,
// and asks for help with a burst of OUTBREAK_JOBS ([fewest, most]) small contracts at once. They run out OUTBREAK_ROUNDS rounds of the market later, and
// then it's quiet for OUTBREAK_WAIT ([fewest, most]) rounds: long, so it never becomes a stream of them. OUTBREAK_FIRST: how many rounds after that
// wave the first one is. OUTBREAK_ASKS: what they can ask for, as far as the player can make it: id => [fewest, most, times what], so
// [1, 3, 10] is 10, 20 or 30. OUTBREAK_PAY: what a job pays, in thousandths of what the things in it sell for, or a fence costs to build.
// The fences in a job are only built with fibre, VINE_FENCE_FIBRE for each. Contracts pay CONTRACT_PAY, and up to REPUTATION_PAY more.
// OUTBREAK_BONUS: what doing all of them pays on top, in thousandths of the jobs' pay together. All of it is untuned first picks.
const HBHUB_FARM_OUTBREAK_WAVE = 3;
const HBHUB_FARM_OUTBREAK_FIRST = 3;
const HBHUB_FARM_OUTBREAK_JOBS = [3, 5];
const HBHUB_FARM_OUTBREAK_ROUNDS = 20;
const HBHUB_FARM_OUTBREAK_WAIT = [45, 75];
const HBHUB_FARM_OUTBREAK_ASKS = ['fibre' => [4, 8, 5], 'rope' => [1, 3, 10], 'weedkiller' => [1, 2, 10], 'fence' => [2, 5, 1]];
const HBHUB_FARM_OUTBREAK_PAY = 3000;
const HBHUB_FARM_OUTBREAK_BONUS = 500;

// Progress (see "Progress" in farmRules.js, and the popup of that name). The game is in chapters, one after the other: a
// chapter's tasks have to be done before the player can start the next one, and each chapter opens more of the tree below.
// A save has the number of the chapter it's in, from 1, so a new one goes at the end: whoever had done all of them is in it
// right away. name and text: what the page calls it and says about it, in a line or two. The list of
// chapters shows the text from the start, so it can't give away how the chapter before it ends. tasks: each has a text, how many it takes (count) and what's counted (what, see
// hbHubFarmTaskCount()): picked is how many of the crop id have been harvested, by hand or by drones, and bought how many
// of id from the shop the player has. Only what's done after the chapter began counts for its tasks (hbHubFarmChapterCount()), so count is what it takes
// from there: four pieces of land are four more, however many they had. The rest is of everything: caught (golden crops), drones (bought), jobs (that drones have
// done), contracts (done), traded (crops the Auto Trader sold), research (gene levels), strains (made), farms (bought), dishes (cooked) and
// goodsContracts (contracts for goods done), sprout (the first root), vines, roots and heart (what's gone of the plant in
// chapter 9), gene (levels researched of the gene id), power (kWh made, what's lost when the batteries are full doesn't count). made is how many of the good id have been made.
// help: what the farm's owner says about how to do it, when the player asks (HBHUB_FARM_OWNER below).
// reward: the coins for finishing the chapter, which the player gets when they start the next one. It's about what the first
// thing to unlock there costs, so there's something new to get right away.
// A task that counts something new also needs a line in hbHubFarmSkipTask() (skip.php), which does it for a player an admin moves forward.
// The chapters, tasks and prices are first picks: a sim that plays through it is in docs/plans/farming-game-execution.md.
const HBHUB_FARM_CHAPTERS = [
    ['name' => 'A patch of dirt', 'text' => 'A small patch, a bag of wheat and your own two hands. See what grows here.', 'reward' => 100, 'tasks' => [
        ['text' => 'Harvest wheat', 'what' => 'picked', 'id' => 'wheat', 'count' => 10,
            'help' => 'Wheat is the easy one. Till a tile, plant the wheat, water it, and harvest it when it sparkles. The seeds are free in the Shop.'],
        ['text' => 'Harvest radishes', 'what' => 'picked', 'id' => 'radish', 'count' => 10,
            'help' => 'You can unlock radishes under Progress, and then the Shop has the seeds. You plant and water them just like the wheat, so you know how already.'],
        ['text' => 'Buy More Land in the Shop', 'what' => 'bought', 'id' => 'land', 'count' => 1,
            'help' => 'It\'s in the Shop, under Farm, and the first piece costs 100 coins. Sell everything you have. It adds up faster than you think.'],
    ]],
    ['name' => 'Running water', 'text' => 'Dry soil slows everything down. It is time the water came by itself.', 'reward' => 300, 'tasks' => [
        ['text' => 'Harvest carrots', 'what' => 'picked', 'id' => 'carrot', 'count' => 25,
            'help' => 'Carrots come after radishes under Progress. They take a while, so plant a lot of them at once, keep the soil wet, and be patient with them.'],
        ['text' => 'Buy a Sprinkler', 'what' => 'bought', 'id' => 'sprinkler', 'count' => 1,
            'help' => 'Unlock the Sprinkler under Progress, and get one in the Shop. The first one is free. Then choose it under Build, and put it where you need it the most.'],
        ['text' => 'Buy More Land', 'what' => 'bought', 'id' => 'land', 'count' => 1,
            'help' => 'Another piece of land from the Shop, under Farm. It costs more than the last one, it always does. But it\'s worth saving up for.'],
    ]],
    ['name' => 'Full hands', 'text' => 'The patch is a field now. Better tools let one android keep up with it.', 'reward' => 1000, 'tasks' => [
        ['text' => 'Harvest potatoes', 'what' => 'picked', 'id' => 'potato', 'count' => 60,
            'help' => 'You can unlock potatoes under Progress. Each tile gives a few of them, so sell now and then. The silo fills up fast. It surprised me every year.'],
        ['text' => 'Catch golden crops', 'what' => 'caught', 'count' => 2,
            'help' => 'You can\'t plant a golden one, only wait for it. Keep some ripe crops standing, and sooner or later one turns golden. Harvest it before it fades.'],
        ['text' => 'Buy More Land', 'what' => 'bought', 'id' => 'land', 'count' => 2,
            'help' => 'Two more pieces. It sounds like a lot, but potatoes pay for land better than carrots do. Plant those, and we\'ll get there one piece at a time.'],
    ]],
    ['name' => 'Help from above', 'text' => 'Two hands are not enough any more. The first drones are ready to fly, and the factories have heard of you.', 'reward' => 3000, 'tasks' => [
        ['text' => 'Buy a drone', 'what' => 'drones', 'count' => 1,
            'help' => 'Unlock the Farm Drone under Progress, and buy it in the Shop, under Drones. After that it finds its own work, and you have some company out there.'],
        ['text' => 'Let your drones do jobs', 'what' => 'jobs', 'count' => 100,
            'help' => 'They\'ll manage this one for you. A drone only needs seeds in the barn and room in the silo, and then it keeps going by itself.'],
        ['text' => 'Harvest corn', 'what' => 'picked', 'id' => 'corn', 'count' => 50,
            'help' => 'Unlock corn under Progress and fill the field with it. You don\'t have to do it alone: what the drone harvests counts too.'],
        ['text' => 'Finish a contract', 'what' => 'contracts', 'count' => 1,
            'help' => 'You need the Truck from Progress. Then open Contracts and take an order for something you can grow. Start with an easy one, so you can deliver it in time.'],
    ]],
    ['name' => 'Machines', 'text' => 'A drone for every job, and someone to sell what they bring in.', 'reward' => 8000, 'tasks' => [
        ['text' => 'Buy drones', 'what' => 'drones', 'count' => 3,
            'help' => 'Three more of them, and any kind will do, so get the ones that help you the most. You unlock the special ones under Progress, one after the other.'],
        ['text' => 'Harvest tomatoes', 'what' => 'picked', 'id' => 'tomato', 'count' => 150,
            'help' => 'Tomatoes are kind to you: they grow back five times from one seed. Plant them once, water them well, and keep picking.'],
        ['text' => 'Let the Auto Trader sell crops', 'what' => 'traded', 'count' => 100,
            'help' => 'Unlock the Auto Trader under Progress. Then open the Silo and choose how good a price has to be before it sells. You can leave the rest to it.'],
        ['text' => 'Buy More Land', 'what' => 'bought', 'id' => 'land', 'count' => 2,
            'help' => 'Two more pieces. Let the drones work, and put the money in the ground. That\'s what my father did, and he was wrong about everything else.'],
    ]],
    ['name' => 'Better by design', 'text' => 'Why settle for the crops you have? In the DNA Lab you make your own, for better or worse.', 'reward' => 50000, 'tasks' => [
        ['text' => 'Research gene levels', 'what' => 'research', 'count' => 3,
            'help' => 'Open the DNA Lab and find Research. Each level costs coins and crops, and then takes a few minutes. Start one, and go and water. You don\'t have to wait for it.'],
        ['text' => 'Make a strain in the DNA Lab', 'what' => 'strains', 'count' => 1,
            'help' => 'In the DNA Lab, choose a crop and give it a gene you\'ve researched. Start small: the more you give it, the more of the seeds fail. We can always try again.'],
        ['text' => 'Harvest peanuts', 'what' => 'picked', 'id' => 'peanut', 'count' => 300,
            'help' => 'Peanuts are a gamble. Some tiles give one, some give nine. Plant a whole field, and it evens out.'],
        ['text' => 'Buy More Land', 'what' => 'bought', 'id' => 'land', 'count' => 4,
            'help' => 'Four more pieces. I know, it\'s a lot. But the more you have, the more it earns, and the faster the next one comes.'],
    ]],
    ['name' => 'Out of hand', 'text' => 'The neighbours are looking over the fence. Soon it may be your fence.', 'reward' => 100000, 'tasks' => [
        ['text' => 'Harvest pumpkins', 'what' => 'picked', 'id' => 'pumpkin', 'count' => 500,
            'help' => 'Here\'s something I learned late: plant pumpkins on nine tiles in a square, three by three. They grow into one giant, and that gives twice as many.'],
        ['text' => 'Buy one of the other farms', 'what' => 'farms', 'count' => 1,
            'help' => 'Unlock Other farms under Progress, and save up. The first one is the cheapest, and good contracts bring in the money fastest. I can wait.'],
        ['text' => 'Buy More Land', 'what' => 'bought', 'id' => 'land', 'count' => 4,
            'help' => 'Four more pieces. I never had that much myself, so you\'ll have to work out the rest.'],
    ]],
    ['name' => 'Something\'s cooking', 'plant' => 'onion', 'text' => 'All day the factories turn your crops into something better, and keep the difference. You have a mill to build, and a kitchen to try.', 'reward' => 250000, 'tasks' => [
        ['text' => 'Make flour', 'what' => 'made', 'id' => 'flour', 'count' => 800,
            'help' => 'Build the Mill, open Goods and put wheat in its queue. It grinds by itself, also while you\'re away, so you can get on with other things.'],
        ['text' => 'Cook dishes', 'what' => 'dishes', 'count' => 800,
            'help' => 'Once you have the Kitchen, start with bread. It\'s the easiest: flour from the Mill, and cornmeal. Keep the queue full, and it bakes by itself.'],
        ['text' => 'Finish a contract for goods', 'what' => 'goodsContracts', 'count' => 1,
            'help' => 'Some of the contracts ask for goods instead of crops, and they pay well. Look for one with something you make already, and you\'re halfway there.'],
        ['text' => 'Bake pumpkin pies', 'what' => 'made', 'id' => 'pie', 'count' => 300,
            'help' => 'The recipe is under Progress, after the soup. It takes as many pumpkins as flour, so keep the Mill going. And save me a slice.'],
    ]],
    ['name' => 'It got out', 'plant' => 'vine', 'text' => 'The crop you made in the lab has escaped, and it is growing at the edge of the farm.', 'reward' => 500000, 'tasks' => [
        ['text' => 'Pull out the strange sprout', 'what' => 'sprout', 'count' => 1,
            'help' => 'Cut the vines that grow right out of it first. Then hit the sprout itself, whenever it opens. Take it calmly. You can do this.'],
        ['text' => 'Clear vines', 'what' => 'vines', 'count' => 400,
            'help' => 'Cut close to the root. When you get through a thick stem, everything that grew from it dries up. I\'ve stood there and watched it. It\'s lovely.'],
        ['text' => 'Pull out roots', 'what' => 'roots', 'count' => 17,
            'help' => 'They come in waves, so catch your breath in between. Cut the vines around a root, and hit it when it opens. The Show me button finds the next one for you.'],
        ['text' => 'Bring down the heart', 'what' => 'heart', 'count' => 1,
            'help' => 'It comes when the last root is out. Pull out the roots it calls for, and hit it when it opens. Weedkiller works on it too. You\'ve come this far, Unit 01.'],
    ]],
    ['name' => 'Under glass', 'plant' => 'strawberry', 'text' => 'It is always summer in a house made of glass. Time to build one of your own.', 'reward' => 1000000, 'tasks' => [
        ['text' => 'Build a greenhouse', 'what' => 'greenhouses', 'id' => 'greenhouse', 'count' => 1,
            'help' => 'Unlock the Greenhouse under Progress. It takes four by four tiles, and you choose it under Build. You can always move it, so don\'t worry about the spot.'],
        ['text' => 'Harvest strawberries', 'what' => 'picked', 'id' => 'strawberry', 'count' => 1000,
            'help' => 'They only grow under glass, and only with power. They take a while, but one seed gives seven harvests, so they\'re worth waiting for.'],
        ['text' => 'Make power (kWh)', 'what' => 'power', 'count' => 100,
            'help' => 'Solar panels work by day, and a wind turbine day and night. Put them outside, and look under Power to see what they make. The weather does the rest.'],
        ['text' => 'Harvest vanilla', 'what' => 'picked', 'id' => 'vanilla', 'count' => 400,
            'help' => 'It\'s worth more than anything else we grow, but it takes its time. Plant it under glass, make sure the lamps have power all night, and don\'t stand there staring at it.'],
    ]],
];
const HBHUB_FARM_CHAPTERS_BEFORE = 7; // how many there were when the save didn't say which one the player has been told about (chapterSeen)

// Free play (the owner's idea): the other way to play, chosen when a new game is started ("mode" in the save, 'story' or 'free'). There are no chapters, no story,
// nothing under Progress and no vines. Everything in the tree below is unlocked from the start (hbHubFarmFreePlay()), but for what's in the vines' chapter, and
// the upgrades are bought in the Shop, whatever they need in the tree. FREE_AFTER: the chapter that has to be finished on some farm in story mode
// before it can be started. Not the last one, as there will be more. FREE_START: the upgrades the farm has from the start, the first level of each. The Truck, the
// DNA Lab and the machines aren't there until they're bought (the owner's idea), and the Truck is what brings the contracts.
const HBHUB_FARM_MODES = ['story', 'free'];
const HBHUB_FARM_FREE_AFTER = 10;
const HBHUB_FARM_FREE_START = ['purgeTank'];

// The story: Niels, who owns the farm the android was bought to run. He comes walking to the android and tells the player something, a
// line at a time in a box with his face (see "Niels" in farm.js), and teaches someone new how to play. He's old, dry and kind, and he can't
// work any more because of his back. He says so when they meet (hello or late), and that's enough: no more reasons for it, and no new aches with every
// tool (the jokes at the first harvest, the Weeder and the backpack in chapter 7 are the ones the owner kept). Each talk is id => chapter: the one it belongs to, as he only says what's about the chapter the player is in.
// when: he waits with it until that is reached, counted with hbHubFarmTaskCount(), so also what was done in the chapters before, or for the first chapters by STORY_COUNTS
// in farm.js, which has a few more. A chapter's first talk has none and comes right away. unless: too late to say it by then, in the same way. after: the id of
// a talk that has to be said first. stays: he stands by the field after it, and doesn't go home, which is only for the first lessons in chapter 1. isLesson: from the first two chapters, so not for someone who had
// got past it before there were talks. One that waits for something only farm.js counts has to be one. lines: [his face (FACES in farmScene.js), what he says],
// where {strain} is the player's newest strain. A finished talk is in the save (told), so a new talk can go anywhere in here, but an id is never used again.
// more: only while there's something in the tree the player can get but doesn't have to, which is {left} in the lines ({bonus} is what a full row of stickers gives).
// opens: what the player gets, or what can happen, once he has said it (see "What a new player is shown"). Such a talk can't have an `unless`, or the player never
// gets it, except for something that can't happen before it's opened (as with shine). anytime: it isn't only for its own chapter, but also for the ones after it.
// hello is for a new game, and late for someone who has played for a while without meeting him. The pages under the vines (HBHUB_FARM_VINE_NOTES) aren't his.
const HBHUB_FARM_OWNER = ['name' => 'Niels'];
const HBHUB_FARM_STORY = [
    'hello' => ['chapter' => 1, 'stays' => true, 'isLesson' => true, 'lines' => [
        ['happy', 'Oh, you\'re here! I\'m Niels, and this is my farm.'],
        ['sad', 'It used to be a lot bigger. But after 41 years my back can\'t take the work any more, so I had to sell most of the land.'],
        ['happy', 'This little field and the barn are all that\'s left. I\'d love to see the farm grow again, and I was hoping you\'d help me.'],
        ['happy', 'I know how it\'s done, and you\'ve got the hands for it. We\'ll take it one thing at a time, and there\'s no rush.'],
        ['happy', 'See that thing in your hand? That\'s the Omni-tool. It tills, it plants and it harvests: one tool for nearly everything out here in the field.'],
        ['happy', 'We start with the soil. See the arrow? Tap the tile under it to till it.'],
    ]],
    'late' => ['chapter' => 1, 'lines' => [
        ['surprised', 'Unit 01! So that\'s what you look like up close.'],
        ['happy', 'I\'m Niels. I own this farm. I\'ve been in bed with my back, and I\'ve watched you from the window the whole time.'],
        ['proud', 'You\'ve done more with it than I did in 41 years. I\'m trying not to take it personally.'],
        ['happy', 'I\'m up again now, so I\'ll come by and keep you company. If you get stuck, open Progress and press Ask Niels. I\'m happy to help.'],
    ]],
    'tilled' => ['chapter' => 1, 'when' => ['what' => 'tilled', 'count' => 1], 'unless' => ['what' => 'planted', 'count' => 1], 'stays' => true, 'isLesson' => true, 'lines' => [
        ['proud', 'Look at that. Neater than I ever managed.'],
        ['happy', 'Now it needs a seed. Wheat is free in the Shop, and don\'t ask me how they make money on that. Get some when you\'re ready.'],
        ['happy', 'Then press the Omni-tool and choose the wheat. It\'s a clever thing, but it can\'t guess what you\'d like to plant. After that, just tap the soil.'],
    ]],
    'planted' => ['chapter' => 1, 'when' => ['what' => 'planted', 'count' => 1], 'opens' => ['can'], 'stays' => true, 'isLesson' => true, 'lines' => [
        ['worried', 'Poor thing, it\'s thirsty. It\'s struggling to grow.'],
        ['happy', 'Here, take my watering can. Select it and tap the crop to give it a drink, or just use the right mouse button.'],
    ]],
    // Before the arrow goes on to the other tiles (isNielsFirst() in farm.js), so nobody wonders why it does
    'rest' => ['chapter' => 1, 'when' => ['what' => 'room', 'count' => 1], 'unless' => ['what' => 'harvested', 'count' => 1], 'stays' => true, 'isLesson' => true, 'lines' => [
        ['proud', 'That\'s better. A crop only grows at half speed when it doesn\'t have water.'],
        ['happy', 'But one crop doesn\'t make a farm. While it grows, till the rest of the field and plant wheat there too. You can get more seeds in the Shop.'],
    ]],
    'ripe' => ['chapter' => 1, 'when' => ['what' => 'ripe', 'count' => 1], 'unless' => ['what' => 'harvested', 'count' => 1], 'stays' => true, 'isLesson' => true, 'lines' => [
        ['surprised', 'It sparkles! That means it\'s ripe. Go on, tap it with the Omni-tool to harvest it.'],
    ]],
    'harvested' => ['chapter' => 1, 'when' => ['what' => 'harvested', 'count' => 1], 'unless' => ['what' => 'sold', 'count' => 1], 'stays' => true, 'isLesson' => true, 'lines' => [
        ['proud', 'Your first harvest! I\'d clap, but my shoulder won\'t have it.'],
        ['happy', 'It\'s in the silo now. When you want coins for it, open the Market and press Sell all. You can see what they pay for it there too.'],
    ]],
    'sold' => ['chapter' => 1, 'when' => ['what' => 'sold', 'count' => 1], 'opens' => ['progress'], 'stays' => true, 'isLesson' => true, 'lines' => [
        ['happy', 'Money! It\'s been a while since any of that came in instead of going out.'],
        ['happy', 'See the new button by the Shop? That\'s Progress. It shows you what to do next, and it\'s where you unlock new things.'],
        ['happy', 'Open it and have a look. I\'ll wait here.'],
    ]],
    'weeds' => ['chapter' => 1, 'when' => ['what' => 'weeds', 'count' => 1], 'opens' => ['shovel'], 'stays' => true, 'isLesson' => true, 'lines' => [
        ['worried', 'Stop! See what\'s coming up around that crop? Weeds. They drink its water and take half the harvest.'],
        ['happy', 'Here, you can have my shovel. I\'m afraid the crop has to come up with them this time. Then plant a new seed, and we\'ll try again.'],
    ]],
    'weeder' => ['chapter' => 1, 'when' => ['what' => 'weedsGone', 'count' => 1], 'opens' => ['weeder'], 'stays' => true, 'isLesson' => true, 'lines' => [
        ['happy', 'Gone! And so is the crop. That\'s the trouble with a shovel.'],
        ['happy', 'But they sell a Weeder in the Shop. Buy one, and you don\'t have to dig the whole tile up any more. It pulls the weeds out, and the crop stays where it is.'],
    ]],
    'weederBought' => ['chapter' => 1, 'when' => ['what' => 'bought', 'id' => 'weeder', 'count' => 1], 'stays' => true, 'isLesson' => true, 'lines' => [
        ['proud', 'That\'s the one. The next time weeds come up, choose the Weeder and tap them. It\'s faster than the shovel, and the crop gets to stay.'],
    ]],
    // The chapter's list, one thing at a time, once the player has looked at it under Progress (LOOKS in farm.js). They may be done with the wheat before their
    // first look, and then he goes straight to the radishes, or have unlocked those before the wheat is done
    'wheat' => ['chapter' => 1, 'when' => ['what' => 'wants', 'id' => 'wheat', 'count' => 1], 'stays' => true, 'isLesson' => true, 'lines' => [
        ['happy', 'So, that\'s our list. Looks like we need to grow some more wheat, 10 in all.'],
        ['happy', 'Let\'s till the soil again where you\'ve harvested, and fill the whole field with wheat. The seeds are still free in the Shop, so it won\'t cost us anything.'],
    ]],
    'wheatDone' => ['chapter' => 1, 'after' => 'wheat', 'when' => ['what' => 'finished', 'id' => 'wheat', 'count' => 1], 'unless' => ['what' => 'isNext', 'id' => 'radish', 'count' => 1], 'stays' => true, 'isLesson' => true, 'lines' => [
        ['proud', 'That\'s all the wheat we needed. Well done!'],
        ['happy', 'Let\'s take a look at what we need to do next. Open Progress, by the Shop.'],
    ]],
    'wheatKnown' => ['chapter' => 1, 'after' => 'wheat', 'when' => ['what' => 'isNext', 'id' => 'radish', 'count' => 1], 'unless' => ['what' => 'told', 'id' => 'wheatDone', 'count' => 1], 'stays' => true, 'isLesson' => true, 'lines' => [
        ['proud', 'That\'s all the wheat we needed. Next on the list is 10 radishes, and you\'ve unlocked them already.'],
        ['happy', 'The seeds are in the Shop. Let\'s fill the field with them. They need water just like the wheat did, and you know how to do that now.'],
    ]],
    'radishes' => ['chapter' => 1, 'when' => ['what' => 'wants', 'id' => 'radish', 'count' => 1], 'unless' => ['what' => 'opened', 'id' => 'radish', 'count' => 1], 'stays' => true, 'isLesson' => true, 'lines' => [
        ['happy', 'Radishes! That\'s what we need now, 10 of them. They take a bit longer than wheat, but they sell for a lot more.'],
        ['happy', 'You can unlock them under Progress. If you don\'t have enough coins yet, that\'s all right. Then we sell some more wheat first.'],
    ]],
    'radish' => ['chapter' => 1, 'when' => ['what' => 'opened', 'id' => 'radish', 'count' => 1], 'stays' => true, 'isLesson' => true, 'lines' => [
        ['happy', 'There we go. My grandmother ate radishes on rye bread, with far too much salt.'],
        ['happy', 'The seeds are in the Shop now. You plant them just like the wheat, and they need water too. You\'re getting good at that.'],
        ['happy', 'If you forget what comes next, look at the goal at the top right. Ten of each, and then a bit more land. I have to look at it too.'],
    ]],
    // The pests: the one for the time of day it is once the player knows about weeds, and the other the first time they play in the other half of the day
    'crow' => ['chapter' => 1, 'anytime' => true, 'when' => ['what' => 'day', 'count' => 1], 'opens' => ['crow'], 'isLesson' => true, 'lines' => [
        ['worried', 'Look up. There\'s a crow, and it\'s looking at your ripe crops the way I look at cake.'],
        ['worried', 'When it lands, tap it, and it flies off. It works from anywhere, with any tool. If you\'re too late it eats the crop, but that happens to everyone.'],
    ]],
    'mole' => ['chapter' => 1, 'anytime' => true, 'when' => ['what' => 'night', 'count' => 1], 'opens' => ['mole'], 'isLesson' => true, 'lines' => [
        ['worried', 'Quiet. Did you hear that? A mole. They come when it\'s dark.'],
        ['worried', 'They dig up anything that grows, ripe or not. Tap the mole before it\'s done, and it goes away, from anywhere and with any tool. I\'ll listen for them too.'],
    ]],
    'book' => ['chapter' => 1, 'when' => ['what' => 'picked', 'id' => 'radish', 'count' => 1], 'opens' => ['book'], 'isLesson' => true, 'lines' => [
        ['proud', 'Your first radish! That one goes in the book.'],
        ['happy', 'The Collection Book, on the left. You get stickers in it for what you grow, and when a crop has its whole row, it sells for more.'],
        ['happy', 'I\'ll go in and sit down. If you get stuck, open Progress and press Ask Niels. It\'s not as if I\'m busy.'],
    ]],
    'land' => ['chapter' => 1, 'when' => ['what' => 'bought', 'id' => 'land', 'count' => 1], 'lines' => [
        ['surprised', 'You bought some of it back? I sold that corner in 2009. To a man with a very small dog.'],
        ['proud', 'Hello again, corner.'],
    ]],
    // At the end of a chapter: there's more to get than what was on the list (more), before they go on
    'more1' => ['chapter' => 1, 'when' => ['what' => 'done', 'count' => 1], 'more' => true, 'lines' => [
        ['happy', 'That\'s everything on the list for this chapter. But the list only has what you need to do, not everything that\'s worth doing.'],
        ['happy', 'There\'s still something under Progress that wasn\'t on it: {left}. I\'d get that before you press Go on. It\'ll make things easier for you.'],
    ]],

    'water' => ['chapter' => 2, 'opens' => ['weather'], 'isLesson' => true, 'lines' => [
        ['happy', 'There you are! I\'ve got used to seeing you out here. The last machine I bought drove straight into the lake.'],
        ['happy', 'I used to carry all the water out here myself. Two buckets at a time, all summer.'],
        ['happy', 'Some days the rain does it for you, and in a drought the soil dries much faster. You can see the weather at the top, and what\'s on its way.'],
        ['happy', 'But first, let\'s see what this chapter has for us. Open Progress, by the Shop, and have a good look. Then I\'ll come back, and we\'ll take it from there.'],
    ]],
    // Then one thing on the chapter's list at a time, once the player has seen it (LOOKS in farm.js). They may have unlocked the carrots in chapter 1
    'carrots' => ['chapter' => 2, 'when' => ['what' => 'wants', 'id' => 'carrot', 'count' => 1], 'unless' => ['what' => 'opened', 'id' => 'carrot', 'count' => 1], 'isLesson' => true, 'lines' => [
        ['happy', 'So, did you see the list? Looks like we need to farm some carrots. 25 of them.'],
        ['happy', 'You can unlock them under Progress, right after the radishes. And if we have to save up a little first, that\'s fine.'],
    ]],
    'carrotsKnown' => ['chapter' => 2, 'when' => ['what' => 'wants', 'id' => 'carrot', 'count' => 1], 'unless' => ['what' => 'told', 'id' => 'carrots', 'count' => 1], 'isLesson' => true, 'lines' => [
        ['happy', 'So, did you see the list? Looks like we need to farm some carrots. 25 of them.'],
        ['proud', 'And you\'ve unlocked them already. You\'re quicker than I ever was.'],
        ['happy', 'The seeds are in the Shop. Let\'s fill the field with them and keep them wet. A carrot takes its time, and so can we.'],
    ]],
    'carrotSeeds' => ['chapter' => 2, 'after' => 'carrots', 'when' => ['what' => 'opened', 'id' => 'carrot', 'count' => 1], 'unless' => ['what' => 'picked', 'id' => 'carrot', 'count' => 1], 'isLesson' => true, 'lines' => [
        ['happy', 'Carrots. They\'re supposed to be good for your eyes. I\'ve eaten them all my life, and I still can\'t find my glasses.'],
        ['happy', 'The seeds are in the Shop now. Let\'s fill the field with them and keep them wet. A carrot takes its time, and so can we.'],
    ]],
    'sprinklerNext' => ['chapter' => 2, 'when' => ['what' => 'isOn', 'id' => 'carrot', 'count' => 1], 'unless' => ['what' => 'opened', 'id' => 'sprinkler', 'count' => 1], 'isLesson' => true, 'lines' => [
        ['happy', 'Good, the carrots are taken care of. But look at you, running back and forth with that can all day.'],
        ['happy', 'So let\'s get you a sprinkler next. Then the water comes by itself, and you can rest your arms. Save up, and unlock it under Progress.'],
    ]],
    'build' => ['chapter' => 2, 'when' => ['what' => 'opened', 'id' => 'sprinkler', 'count' => 1], 'opens' => ['build'], 'isLesson' => true, 'lines' => [
        ['happy', 'There we go. Now the Shop has sprinklers, under Farm. The first one is free.'],
        ['happy', 'And you have a new tool: Build. What you buy for the farm is in there. Choose the sprinkler, and tap a tile in the middle of your crops to put it down.'],
        ['happy', 'If it ends up in the wrong place, the shovel takes it up again.'],
    ]],
    'sprinkler' => ['chapter' => 2, 'when' => ['what' => 'bought', 'id' => 'sprinkler', 'count' => 1], 'lines' => [
        ['happy', 'There it is. It keeps the eight tiles around it wet, all day and all night, and it never asks for a break.'],
        ['happy', 'That\'s one job less for you. The goal at the top right says what\'s left on our list.'],
    ]],
    'carrotsDone' => ['chapter' => 2, 'when' => ['what' => 'finished', 'id' => 'carrot', 'count' => 1], 'unless' => ['what' => 'finished', 'id' => 'land', 'count' => 1], 'isLesson' => true, 'lines' => [
        ['proud', '25 carrots! I haven\'t seen that many in one place since my brother had a horse.'],
        ['happy', 'You could use some more room out here, so let\'s get a bit more land. It\'s in the Shop, under Farm. Sell what you have, and save up a little at a time.'],
    ]],
    'runningMore' => ['chapter' => 2, 'when' => ['what' => 'done', 'count' => 1], 'more' => true, 'unless' => ['what' => 'told', 'id' => 'running', 'count' => 1], 'lines' => [
        ['proud', 'Carrots, running water and more land. That\'s the whole list, Unit 01.'],
        ['happy', 'There\'s no need to rush on, though. There\'s still something under Progress that isn\'t on the list, and I think you\'d be glad to have it: {left}.'],
        ['happy', 'It lasts for good, so the sooner you get it, the more use you\'ll get out of it. When you\'re ready, press Go on at the top. I\'ll be there too.'],
    ]],
    'running' => ['chapter' => 2, 'when' => ['what' => 'done', 'count' => 1], 'unless' => ['what' => 'told', 'id' => 'runningMore', 'count' => 1], 'lines' => [
        ['proud', 'Carrots, running water and more land. That\'s the whole list, Unit 01.'],
        ['happy', 'Press Go on at the top when you\'re ready. There are better tools waiting in the next chapter, and you\'ve earned them.'],
    ]],

    'hands' => ['chapter' => 3, 'lines' => [
        ['happy', 'The neighbours asked who I\'ve hired. I said it was family.'],
        ['happy', 'There are better tools under Progress now, for planting and for reaching further. Start with the ones that would save you the most work.'],
        ['worried', 'And keep an eye on the silo for me. When it\'s full you can\'t harvest, and that\'s no fun with a whole field ready.'],
    ]],
    // The first golden crop, which comes as soon as he has said this, so there has to be something ripe
    'shine' => ['chapter' => 3, 'when' => ['what' => 'ripe', 'id' => 'potato', 'count' => 1], 'unless' => ['what' => 'caught', 'count' => 1], 'opens' => ['golden'], 'isLesson' => true, 'lines' => [
        ['surprised', 'Wait, look at your crops. One of them is starting to shine!'],
        ['happy', 'That\'s a golden crop. A ripe one turns golden now and then, and nobody knows why.'],
        ['happy', 'Harvest it while it\'s golden, and you get something extra: a pile of coins, or faster growth or better prices for a little while.'],
        ['worried', 'But it fades again in seconds. So when you see one, drop everything and get over there. Go!'],
    ]],
    'golden' => ['chapter' => 3, 'when' => ['what' => 'caught', 'count' => 1], 'lines' => [
        ['proud', 'You got it! In 41 years I never once made it in time.'],
        ['happy', 'There will be more of them, so don\'t be sad if you miss one. Leave a few ripe crops standing, and there\'s always one that can turn golden.'],
    ]],
    'more3' => ['chapter' => 3, 'when' => ['what' => 'done', 'count' => 1], 'more' => true, 'lines' => [
        ['proud', 'Potatoes, golden crops and land. You\'ve done all of it. I hope you\'re as pleased with it as I am.'],
        ['happy', 'Before you go on, there\'s something under Progress that would help you, even if it wasn\'t on the list: {left}.'],
        ['happy', 'And keep growing a little of everything. Each crop has a row of stickers in the book, and with a full row it sells for {bonus}% more, for good.'],
    ]],

    'sky' => ['chapter' => 4, 'lines' => [
        ['happy', 'There was a catalogue in the mail. Farm machines that fly. I laughed, and then I read it twice.'],
        ['happy', 'I think you\'ve earned some help. Unlock the Farm Drone under Progress and buy one. It does whatever a tile needs, as long as there are seeds in the barn.'],
        ['happy', 'And the factories have started to call. Get the Truck, and we can take their orders under Contracts. They even pay some of the money before you start.'],
    ]],
    'drone' => ['chapter' => 4, 'when' => ['what' => 'drones', 'count' => 1], 'lines' => [
        ['surprised', 'It looked at me. Did you see that? It looked right at me.'],
        ['happy', 'Don\'t give them names, Unit 01. You only get attached. That one is called Kirsten.'],
    ]],
    'contract' => ['chapter' => 4, 'when' => ['what' => 'contracts', 'count' => 1], 'lines' => [
        ['proud', 'The man from the factory said thank you. On the phone. To me.'],
        ['happy', 'In 41 years, nobody from a factory has ever said thank you.'],
    ]],
    'more4' => ['chapter' => 4, 'when' => ['what' => 'done', 'count' => 1], 'more' => true, 'lines' => [
        ['happy', 'That\'s the list done. You could press Go on now. I\'d wait a little.'],
        ['happy', 'Everything costs more in the next chapter, and I\'d like you to have good tools by then. We don\'t have this yet: {left}.'],
    ]],

    'machines' => ['chapter' => 5, 'lines' => [
        ['happy', 'There\'s a drone for everything now. One that plants, one that weeds, one that only waters. I used to be all of them.'],
        ['happy', 'Start with the one that takes the job you\'re most tired of. And look at the Auto Trader: it sells the crops while you work.'],
        ['worried', 'They all need to rest and charge, though. If they start lining up by the barn, another charging station will help them.'],
    ]],
    'traded' => ['chapter' => 5, 'when' => ['what' => 'traded', 'count' => 1], 'lines' => [
        ['surprised', 'It sold something. All by itself, and for a better price than I ever got.'],
        ['sad', 'I\'m a little hurt, to be honest.'],
    ]],
    'more5' => ['chapter' => 5, 'when' => ['what' => 'done', 'count' => 1], 'more' => true, 'lines' => [
        ['happy', 'When I was young, I stopped working when the list was done. The neighbour didn\'t. Guess who got the big tractor.'],
        ['happy', 'So have a look under Progress before you go on. This is still there, and I think it would do you good: {left}.'],
    ]],

    'lab' => ['chapter' => 6, 'lines' => [
        ['happy', 'I met a man who sells laboratories. Whole ones. I told him my android would call him back.'],
        ['happy', 'It\'s under Progress. In there you research a gene first, and then you put it in a crop. What it grows into is up to you, and I can\'t wait to see it.'],
        ['worried', 'My father would have called it cheating. But he also said the tractor was a fad.'],
        ['worried', 'Just take it slowly, and don\'t be upset if some of the seeds fail. The more you change one, the more can go wrong. It won\'t be your fault.'],
    ]],
    'strain' => ['chapter' => 6, 'when' => ['what' => 'strains', 'count' => 1], 'lines' => [
        ['surprised', '{strain}. Nobody has ever grown that before, and now there\'s a tray of it right here on my farm.'],
        ['worried', 'I\'ll count the seeds every evening, just to be sure. It gives me something to do.'],
    ]],
    'more6' => ['chapter' => 6, 'when' => ['what' => 'done', 'count' => 1], 'more' => true, 'lines' => [
        ['proud', 'A plant of your own, and a whole field of peanuts. There\'s nothing left on the list.'],
        ['happy', 'But there\'s more that will help you in every chapter after this one, and I\'d like you to have it before you go on: {left}.'],
    ]],

    'fence' => ['chapter' => 7, 'lines' => [
        ['sad', 'See the farms over there? Some of that land was mine. I sold it to people who said I\'d be glad to be rid of it.'],
        ['happy', 'Now they stand at the fence and look at you. I pretend I don\'t see them. It\'s the best part of my day.'],
        ['happy', 'Let\'s grow some pumpkins, big ones. And when we can afford it, I\'d like to get one of those farms back. Just one would do me.'],
    ]],
    'bought' => ['chapter' => 7, 'when' => ['what' => 'farms', 'count' => 1], 'lines' => [
        ['sad', 'You really did it. Give me a moment.'],
        ['sad', 'I signed the papers on a Tuesday. It rained, and nobody said anything on the way home.'],
        ['proud', 'Thank you, Unit 01.'],
    ]],
    'more7' => ['chapter' => 7, 'when' => ['what' => 'done', 'count' => 1], 'more' => true, 'lines' => [
        ['happy', 'The list is empty. I turned it over to be sure, and there\'s nothing on the back either.'],
        ['happy', 'So whatever you do now, you do because you want to. And there\'s still something worth having under Progress: {left}.'],
    ]],

    'kitchen' => ['chapter' => 8, 'lines' => [
        ['sad', 'There used to be a kitchen here. It belonged to Ulla, my wife. People drove a long way for her pumpkin pie.'],
        ['happy', 'I haven\'t baked since. But I still have the recipe, and now I have you.'],
        ['happy', 'Let\'s build the Mill first, because everything starts with flour. Then the Press, and then the Kitchen. I\'ll go and find the recipe.'],
    ]],
    'pie' => ['chapter' => 8, 'when' => ['what' => 'made', 'id' => 'pie', 'count' => 1], 'lines' => [
        ['surprised', 'Is that the pie? Let me taste it.'],
        ['sad', '...'],
        ['proud', 'It\'s hers. It\'s exactly hers. Make some more, Unit 01. Make a lot more.'],
    ]],
    'more8' => ['chapter' => 8, 'when' => ['what' => 'done', 'count' => 1], 'more' => true, 'lines' => [
        ['happy', 'That\'s all they asked us for. Ulla never stopped there. She made what was on the list, and then she made one more thing.'],
        ['happy', 'There\'s still something under Progress: {left}. I think she would have said yes to that.'],
    ]],

    'gone' => ['chapter' => 9, 'unless' => ['what' => 'sprout', 'count' => 1], 'lines' => [
        ['worried', 'Unit 01, we have to talk. Something is missing from the lab, and I should have told you sooner.'],
        ['sad', 'I kept hoping it would turn up again. This morning something moved in the grass, and it wasn\'t the wind.'],
        ['worried', 'Stay close to the edge of the field, and keep your tools ready. But look after yourself out there. I can plant a new crop. I can\'t plant a new you.'],
    ]],
    'notes' => ['chapter' => 9, 'when' => ['what' => 'sprout', 'count' => 1], 'lines' => [
        ['surprised', 'There was a page under that root? Let me see. No, I didn\'t write this. But I think I\'m the old man in it.'],
        ['worried', 'So somebody has been standing out there at night, looking in at us. I\'d like to know who it is. And I\'d like some curtains.'],
        ['worried', 'There are more roots out there, so there may be more pages too. You can read them in the DNA Lab, under Found pages. Tell me if I come out of it well.'],
    ]],
    'floor' => ['chapter' => 9, 'when' => ['what' => 'roots', 'count' => 9], 'lines' => [
        ['worried', 'My house has started making sounds at night. It never used to. I\'ve checked the pipes twice.'],
        ['surprised', 'And I put a cup of coffee out by the fence, for whoever is writing those pages. This morning it was cold, and still full. Who says no to coffee?'],
        ['happy', 'But you\'re winning. I can tell, because last night I slept for two whole hours.'],
    ]],
    'fallen' => ['chapter' => 9, 'when' => ['what' => 'heart', 'count' => 1], 'lines' => [
        ['surprised', 'Is it over? Is it really over?'],
        ['happy', 'So it was Unit 02 at the fence. All those nights, out there with a notebook.'],
        ['sad', '212 pages, and all of it about how you take care of this place. I\'ve never been able to say it that well myself.'],
        ['proud', 'So I\'ll just say that I agree with it.'],
    ]],

    'light' => ['chapter' => 10, 'lines' => [
        ['surprised', 'Have you seen it? Next door? There\'s a light on all night. It\'s summer in there!'],
        ['happy', 'Your friend with the notebook has built a house of glass. I\'ll admit I\'m a little jealous. I think we should have one too.'],
        ['happy', 'A house like that needs power, so get some solar panels or a wind turbine to go with it. And then we\'ll have summer all year.'],
    ]],
    'strawberry' => ['chapter' => 10, 'when' => ['what' => 'picked', 'id' => 'strawberry', 'count' => 1], 'lines' => [
        ['happy', 'Strawberries, whatever the weather. Ulla always said they should last all year.'],
        ['proud', 'I ate four on the way over here. Take it out of my pay.'],
    ]],
    'keys' => ['chapter' => 10, 'when' => ['what' => 'done', 'count' => 1], 'lines' => [
        ['happy', 'Stop for a moment, Unit 01. The vanilla can wait.'],
        ['happy', 'When you came, there were nine tiles and a barn. Look at it now.'],
        ['sad', 'I\'ve had the key to that barn in my pocket for 41 years. Here. It\'s yours.'],
        ['proud', 'The rest of it too. I\'ve been to the lawyer, and under "owner" it says Unit 01 now.'],
        ['happy', 'I\'ll still come by and talk, of course. Somebody has to.'],
    ]],
];

// What he says each time the player harvests a crop with the weeds still around it, in the first chapters (see "Niels" in farm.js).
// until: the last chapter he does it in. lines: one each time, from the top and then over again. noWeeder: for someone who hasn't bought the Weeder yet.
const HBHUB_FARM_WEEDY_TALK = [
    'until' => 3,
    'lines' => [
        ['worried', 'Ah, that one still had weeds around it, and they take half the harvest. It happens. Next time, pull them with the Weeder before you harvest.'],
        ['sad', 'Some weeds came in with that one too. I know how it is, there\'s a lot to look after. Pull them with the Weeder first, and you get the whole harvest.'],
        ['worried', 'There were weeds around that one. They\'re easy to miss, I\'ve done it often enough. A tap with the Weeder before you harvest, and they\'re gone.'],
    ],
    'noWeeder' => ['worried', 'That one had weeds around it, and they take half the harvest. There\'s a Weeder in the Shop, under Farm. With that you can pull them before you harvest.'],
];

// The tree under Progress: everything that's unlocked there, once the player is in its chapter and has what it needs.
// id => chapter: its number in HBHUB_FARM_CHAPTERS, from 1. needs: the ids that have to be unlocked first. cost: what
// unlocking it costs, for what's then bought in the Shop as often as the player likes: a crop's seeds, a fertilizer, a kind of
// drone or charging station, something to put down on the farm, or the other farms (buyout). What has no cost here is an upgrade in
// HBHUB_FARM_SHOP, with a price for each of its levels there: unlocking it buys the first, and then the next ones. A good
// is its recipe (HBHUB_FARM_GOODS), and its text here is what the page says about it.
// place: where the page draws it, [column, row], with the rows counted from the top of its chapter. The columns are the
// crops (1 and 2), the fertilizer (3), tools (4 and 5), sprinklers (6), storage and trade (7) and drones (8 to 10). A thing
// goes under the one it needs or beside it, with nothing in between, as a line is drawn from one to the other.
// about: a small description of it, shown under what it does when it's chosen in the tree. It says what it's good for or what to look
// out for, so keep it true when the rules or numbers change, and to a line or two.
// says: [his face, what he says], the owner's comment when the player gets it, but not for an upgrade's next levels (see "Niels" in farm.js). It can
// be bought long after its chapter began, so it has to be true then too. A talk in HBHUB_FARM_STORY that waits for the same thing (opened) is said instead of it.
// tempts: the same for why they should get it, when no chapter's tasks ask for it (what a task needs has none). He comes by with it once, when they can easily
// afford it. So it has to say what's in it for them, and that has to be true: keep it so when a number changes.
// What isn't here is open from the start (wheat and More Land), or with something else (Purge Powder with its tank).
const HBHUB_FARM_TREE = [
    'radish' => ['chapter' => 1, 'needs' => [], 'cost' => 15, 'place' => [1, 1], 'about' => 'The first step up from wheat: it takes a little longer, but sells for a lot more.', 'says' => ['happy', 'Radishes. My grandmother ate them on rye bread, with far too much salt.']],
    'carrot' => ['chapter' => 1, 'needs' => ['radish'], 'cost' => 40, 'place' => [1, 2], 'about' => 'A bit slower than radishes, and worth the wait.', 'says' => ['happy', 'Carrots. They\'re supposed to be good for your eyes. I\'ve eaten them all my life, and I still can\'t find my glasses.'], 'tempts' => ['happy', 'Have you thought about carrots? One of them usually sells for almost twice what a radish does. That would make it easier for you to save up.']],
    'hoe' => ['chapter' => 1, 'needs' => [], 'place' => [4, 1], 'about' => 'Half the work when you turn grass into soil you can plant in.', 'says' => ['proud', 'Two tiles in one go! With my old hoe it was one tile, and then a rest.'], 'tempts' => ['happy', 'There\'s a Better Hoe under Progress that I\'d like you to have. It tills two tiles at a time, so that\'s half the work, for good.']],

    'lettuce' => ['chapter' => 2, 'needs' => ['carrot'], 'cost' => 100, 'place' => [1, 1], 'about' => 'One seed gives four harvests, as it grows back three times.', 'says' => ['happy', 'Lettuce. You cut it, and it grows back. My hair used to do that.'], 'tempts' => ['happy', 'If you\'d like something new to grow, try lettuce. You pay for one seed and harvest four times. That\'s the kind of maths I like.']],
    'waterGel' => ['chapter' => 2, 'needs' => [], 'cost' => 80, 'place' => [3, 1], 'about' => 'Good where no sprinkler reaches. Not even a drought dries it out.', 'says' => ['surprised', 'Water that stays where you put it? I could have used that back when I carried all those buckets.'], 'tempts' => ['happy', 'Have you looked at Water Gel? You can do without it. But a crop only grows at half speed when it\'s dry, and with the gel it stays wet until you harvest it.']],
    'gloves' => ['chapter' => 2, 'needs' => ['hoe'], 'place' => [4, 1], 'about' => 'Harvest one crop right after the other, and the bonus coins reach their top in half the time.', 'says' => ['happy', 'Good gloves. I had one pair for 20 years. By the end they were mostly holes.'], 'tempts' => ['happy', 'I think you\'d be happy with the Gloves. Your combo grows twice as fast with them, and a full combo doubles what a harvest pays.']],
    'can' => ['chapter' => 2, 'needs' => ['hoe'], 'place' => [5, 1], 'about' => 'Soil dries out quickly, so this saves you a lot of watering.', 'says' => ['happy', 'Three tiles from one can! Mine was empty after one, and the tap was always at the other end.'], 'tempts' => ['happy', 'That old can of mine is slow going, I know. There\'s a Big Watering Can under Progress that waters three tiles at once. I think it would make your days easier.']],
    'sprinkler' => ['chapter' => 2, 'needs' => [], 'cost' => 100, 'place' => [6, 1], 'about' => 'Put it down in the middle of your crops and forget the watering can, also in a drought.', 'says' => ['happy', 'Water that comes by itself. Now we just need one for coffee.']],

    'potato' => ['chapter' => 3, 'needs' => ['lettuce'], 'cost' => 300, 'place' => [1, 1], 'about' => 'Each tile gives two to four of them, so keep an eye on the room in your silo.', 'says' => ['proud', 'Potatoes! Now we\'re talking. Boiled, with brown gravy. You don\'t know what you\'re missing.']],
    'squash' => ['chapter' => 3, 'needs' => ['lettuce'], 'cost' => 400, 'place' => [2, 1], 'about' => 'Plant it before you go to bed and harvest it in the morning. It never needs water.', 'says' => ['happy', 'You plant it, you go to bed, and it does the rest. The only crop that ever let me sleep in.'], 'tempts' => ['happy', 'Plant some Winter Squash before you go to bed, and there\'s something to look forward to. In the morning each one usually sells for more than 40 potatoes.']],
    'quickGrow' => ['chapter' => 3, 'needs' => ['waterGel'], 'cost' => 300, 'place' => [3, 1], 'about' => 'Does most for the slow crops. Weeds like fertilizer too, so look out for them.', 'says' => ['worried', 'It makes everything grow faster, it says on the bag. Don\'t get any on your feet.'], 'tempts' => ['happy', 'If the waiting feels long, have a look at Quick Grow. It makes a crop grow 50% faster, and then you can plant the next one sooner.']],
    'arms' => ['chapter' => 3, 'needs' => ['gloves'], 'place' => [4, 1], 'about' => 'Get more done from where you stand, before you have to take a step.', 'says' => ['surprised', 'Your arms got longer. I\'m not saying anything. But I did take a small step back.'], 'tempts' => ['happy', 'You do a lot of walking out there. With Long Arms you reach the tiles two steps away, and that saves you a good many trips.']],
    'seedBag' => ['chapter' => 3, 'needs' => ['arms'], 'place' => [4, 2], 'about' => 'Walk along while you drag, and you can plant a whole row in one go.', 'says' => ['proud', 'You just drag it along, and the row is planted. I did it on my knees, one seed at a time. I\'m glad you don\'t have to.'], 'tempts' => ['happy', 'I see you out there, planting one tile at a time. With the Seed Bag you can plant a whole row in one go. It\'s under Progress.']],
    'grip' => ['chapter' => 3, 'needs' => ['arms'], 'place' => [5, 1], 'about' => 'Made for the keyboard: walk down a row, and the work is done as you go.', 'says' => ['happy', 'Hold on tight and keep walking. That\'s how I got through most of the eighties.'], 'tempts' => ['happy', 'Steady Grip might be something for you. You hold Space and walk, and the work is done on every tile you step on. It\'s a nice way to get through a row.']],
    'scarecrow' => ['chapter' => 3, 'needs' => ['sprinkler'], 'cost' => 200, 'place' => [6, 1], 'about' => 'Crows eat ripe crops if nobody chases them away. Spread these out, as two by the same tile help no more than one.', 'says' => ['happy', 'A scarecrow! The last one I made looked like my brother. It kept the crows away, and him too.'], 'tempts' => ['worried', 'I don\'t like to see a crow take what you\'ve grown. Put up a scarecrow, and less crows will apear. You can unlock it under Progress.']],
    'silo' => ['chapter' => 3, 'needs' => [], 'place' => [7, 1], 'about' => 'You cannot harvest into a full silo. With more room, you can also wait for a better price.', 'says' => ['happy', 'More room in the silo! I used to keep what was left over in the bathtub. I don\'t recommend it.'], 'tempts' => ['happy', 'You shouldn\'t have to sell just because the silo is full. With a bigger one, you can wait until the price is good. It\'s under Progress.']],
    'barn' => ['chapter' => 3, 'needs' => ['silo'], 'place' => [7, 2], 'about' => 'What you have bought but not used yet is kept here, so now you can stock up.', 'says' => ['happy', 'A bigger barn. Now there\'s room for everything you might need one day. I never threw anything out either.'], 'tempts' => ['happy', 'With a bigger barn there\'s room for more seeds. That\'s fewer trips to the Shop, and more time in the field. I think you like it best out there.']],

    'corn' => ['chapter' => 4, 'needs' => ['potato'], 'cost' => 1200, 'place' => [1, 1], 'about' => 'A good price for a short wait, so it is a fine crop for a big field.', 'says' => ['happy', 'Corn. They say you can hear it grow on a warm night. I stood and listened once, but it was only my knee.']],
    'onion' => ['chapter' => 4, 'needs' => ['squash'], 'cost' => 800, 'place' => [2, 1], 'about' => 'It never needs water, so plant it where your sprinklers do not reach.', 'says' => ['sad', 'Onions. If my eyes are wet, that\'s why. There\'s no other reason.'], 'tempts' => ['happy', 'There are always some corners no sprinkler reaches. Onions never need water, so you could plant them there and earn a bit more.']],
    'flavourFeed' => ['chapter' => 4, 'needs' => ['quickGrow'], 'cost' => 800, 'place' => [3, 1], 'about' => 'The more a crop sells for, the more you get out of it, so save it for the expensive ones.', 'says' => ['surprised', 'I tasted a carrot that had been given some of that. I had to go and sit down.'], 'tempts' => ['happy', 'You take good care of those crops, so they should pay you well. With Flavour Feed a tasty one sells for 50% more, and there\'s a sticker for it too.']],
    'wheelbarrow' => ['chapter' => 4, 'needs' => ['seedBag'], 'place' => [4, 1], 'about' => 'Sweep over a ripe row to bring it all in, and get a good combo on the way.', 'says' => ['happy', 'A wheelbarrow! Mine had a flat tyre from 1994 until the day I sold it.'], 'tempts' => ['happy', 'That\'s a lot to carry in by hand. Drag a Wheelbarrow over a ripe row, and the whole row comes in at once, with a good combo on top.']],
    'truck' => ['chapter' => 4, 'needs' => ['barn'], 'place' => [7, 1], 'about' => 'Contracts pay well over the usual price, whatever the market does, but you have to deliver in time.', 'says' => ['worried', 'That\'s a big truck. Do you have a licence for it? No, don\'t tell me.']],
    'drone' => ['chapter' => 4, 'needs' => [], 'cost' => 1000, 'place' => [8, 1], 'about' => 'Your first helper. It uses your seeds, and works for up to two hours after you have left.', 'says' => ['happy', 'That\'s the one from page 12 in the catalogue! They have it in the Shop now. I\'ll stand over here while you unpack it.']],
    'charger' => ['chapter' => 4, 'needs' => ['drone'], 'cost' => 500, 'place' => [10, 1], 'about' => 'Drones wait in line to charge, so one more plug gets them back to work sooner.', 'says' => ['happy', 'One more plug, and less standing in line. I wish they\'d do that at the post office.'], 'tempts' => ['happy', 'The drones have to take turns at the plug in the barn. A Charging Station fills them up in less than half the time, and then they can help you again.']],

    'tomato' => ['chapter' => 5, 'needs' => ['corn'], 'cost' => 3000, 'place' => [1, 1], 'about' => 'It grows back five times, so one seed lasts for a long while.', 'says' => ['happy', 'Tomatoes. You should eat one while it\'s still warm from the sun. I\'ll do it for you.']],
    'cabbage' => ['chapter' => 5, 'needs' => ['onion'], 'cost' => 2000, 'place' => [2, 1], 'about' => 'Slow but valuable: plant it when you are going to be away for a while.', 'says' => ['happy', 'Cabbage. It\'s slow, it\'s heavy, and it keeps well in the cold. We have a lot in common.'], 'tempts' => ['happy', 'How about some cabbage? It takes 45 minutes, and it usually sells for four times what corn does. Plant it, and go and have your dinner.']],
    'boneMeal' => ['chapter' => 5, 'needs' => ['flavourFeed'], 'cost' => 2000, 'place' => [3, 1], 'about' => 'Best on crops that only give one from each tile, as it doubles their harvest.', 'says' => ['worried', 'Bone meal. I\'m not asking whose, and I don\'t think you should either.'], 'tempts' => ['happy', 'If you grow something expensive that only gives one, try Bone Meal on it. Then you get two. It\'s a nice surprise, even when you know it\'s coming.']],
    'tiller' => ['chapter' => 5, 'needs' => ['wheelbarrow'], 'place' => [4, 1], 'about' => 'Plant again right after you harvest, without getting the hoe out.', 'says' => ['surprised', 'So the soil is ready again as soon as you\'ve harvested? That used to take me all of April.'], 'tempts' => ['happy', 'You till the same soil again after every harvest. Get the Hand Tiller, and it\'s done for you from now on. You have enough to do.']],
    'trader' => ['chapter' => 5, 'needs' => ['truck'], 'place' => [7, 1], 'about' => 'You choose the lowest price to sell at and how many of each seed to keep, and it does the rest.', 'says' => ['happy', 'You\'re letting a machine handle the money? It can\'t do worse than me. I once swapped a cow for a boat with a hole in it.']],
    'harvestDrone' => ['chapter' => 5, 'needs' => ['drone'], 'cost' => 2000, 'place' => [8, 1], 'about' => 'It brings the ripe crops to your silo, and has to stop when that is full.', 'says' => ['happy', 'One that only harvests? But that\'s the fun part! I\'d have kept that one for myself.'], 'tempts' => ['happy', 'When the whole field is ripe at once, it\'s hard to keep up. A Harvester Drone brings the crops in twice as fast as a Farm Drone, so you can take it easy.']],
    'plantDrone' => ['chapter' => 5, 'needs' => ['harvestDrone'], 'cost' => 2000, 'place' => [8, 2], 'about' => 'It plants what you planned or last planted there, with seeds from your barn, so keep some in stock.', 'says' => ['happy', 'One that plants! I hope it keeps its rows straight. I\'ll be checking from the window.'], 'tempts' => ['happy', 'It makes me a little sad to see a tile stand empty. A Planter Drone fills them twice as fast as a Farm Drone, as long as there are seeds in the barn.']],
    'tillDrone' => ['chapter' => 5, 'needs' => ['plantDrone'], 'cost' => 2000, 'place' => [8, 3], 'about' => 'It gets the soil ready, so your other drones have somewhere to plant.', 'says' => ['proud', 'It tills all day and never stops to look at the view. More view for me, then.'], 'tempts' => ['happy', 'A Tiller Drone would take some of the heavy work. It tills twice as fast as a Farm Drone, and it clears what has wilted too.']],
    'waterDrone' => ['chapter' => 5, 'needs' => ['drone'], 'cost' => 2000, 'place' => [9, 1], 'about' => 'It looks after the crops your sprinklers do not reach.', 'says' => ['worried', 'A watering can that flies. If it starts watering me, I\'m going inside.'], 'tempts' => ['happy', 'Dry crops only grow at half speed. Nobody says you need a Water Drone, but your harvests will come sooner with one.']],
    'weedDrone' => ['chapter' => 5, 'needs' => ['waterDrone'], 'cost' => 2000, 'place' => [9, 2], 'about' => 'Weeds drink the water and take half the harvest, so it is good to be rid of them early.', 'says' => ['happy', 'It takes the weeds while they\'re small. I used to wait until they were taller than me. That was a mistake.'], 'tempts' => ['happy', 'Weeds take half the harvest, and it\'s hard to spot them all. A Weeder Drone pulls them as soon as they come up, so you can think about something else.']],
    'feedDrone' => ['chapter' => 5, 'needs' => ['weedDrone'], 'cost' => 3000, 'place' => [9, 3], 'about' => 'It takes the fertilizer from your barn, so keep some in stock.', 'says' => ['worried', 'It drops the fertilizer from up there? Good to know. I\'m moving my chair.'], 'tempts' => ['happy', 'You don\'t have to spread all that fertilizer yourself. A Fertilizer Drone knows what you put on each tile, and does it again for the next crop.']],
    'fastCharger' => ['chapter' => 5, 'needs' => ['charger'], 'cost' => 3000, 'place' => [10, 1], 'about' => 'For when you have so many drones that most of them are waiting for a plug.', 'says' => ['surprised', 'Full again already? I need two hours for a nap, and I\'m still tired afterwards.'], 'tempts' => ['happy', 'With many drones, the line for a plug gets long. A Fast Charging Station fills a battery in two minutes, and then they\'re off again.']],

    'peanut' => ['chapter' => 6, 'needs' => ['tomato'], 'cost' => 6000, 'place' => [1, 1], 'about' => 'A bit of a gamble: a tile gives anything from one to nine.', 'says' => ['happy', 'Peanuts! You never know how many you get until you pull them up. My father called that gambling. He loved it.']],
    'rootBooster' => ['chapter' => 6, 'needs' => ['boneMeal'], 'cost' => 6000, 'place' => [3, 1], 'about' => 'You get one more harvest from the same seed, so use it where the seeds are expensive.', 'says' => ['happy', 'One last harvest after the last harvest. I said that every autumn for 41 years.'], 'tempts' => ['happy', 'Root Booster gives you one more harvest from a seed you\'ve already paid for. It may be a bit greedy, but I won\'t tell anybody.']],
    'lab' => ['chapter' => 6, 'needs' => [], 'place' => [5, 1], 'about' => 'Research takes time, coins and crops, and the stronger you make a strain, the more of its seeds fail.', 'says' => ['worried', 'That\'s a lot of glass for one room. I haven\'t touched anything. Well, one thing. It was like that when I got here.']],
    'boots' => ['chapter' => 6, 'needs' => ['tiller'], 'place' => [4, 1], 'about' => 'A big farm is a long walk. With Steady Grip, a row is done before you know it.', 'says' => ['surprised', 'Did you just hop? You did. You hop now. No, no, don\'t stop, it suits you.'], 'tempts' => ['happy', 'Nobody has to have Jump Boots. But you walk 50% faster in them, and the time you save, you can spend on something that pays.']],
    'giantSprinkler' => ['chapter' => 6, 'needs' => ['scarecrow'], 'cost' => 8000, 'place' => [6, 1], 'about' => 'It waters as many tiles as seven small ones, and takes up less of your land.', 'says' => ['surprised', 'That\'s not a sprinkler, that\'s a fountain! I\'ll go and find my swimming trunks.'], 'tempts' => ['happy', 'If you\'d like more room to plant, have a look at the Giant Sprinkler. It waters 56 tiles and only takes up four, so you need fewer of the small ones.']],
    'purgeTank' => ['chapter' => 6, 'needs' => ['feedDrone'], 'place' => [9, 1], 'about' => 'The powder also kills the healthy crops next to a sick tile, but that is better than losing the field.', 'says' => ['worried', 'That powder kills the sickness, and everything next to it. Let\'s read the label twice, you and I, before we open the bag.'], 'tempts' => ['worried', 'I\'d sleep better if we had the Purge Tank before we need it. With it, your Fertilizer Drones can stop a sickness before it takes the field.']],

    'pumpkin' => ['chapter' => 7, 'needs' => ['peanut'], 'cost' => 20000, 'place' => [1, 1], 'about' => 'Plant nine in a square of 3×3, and they grow into a giant one that gives twice as many.', 'says' => ['proud', 'Pumpkins! I won first prize with one in 1987. It had its own chair in the car on the way home.']],
    'moonmelon' => ['chapter' => 7, 'needs' => ['pumpkin'], 'cost' => 60000, 'place' => [1, 2], 'about' => 'It sleeps all day and grows in the dark, so plant it before you go to bed. It never needs water.', 'says' => ['happy', 'It only grows when it\'s dark. So do my worries, but nobody pays me for those.'], 'tempts' => ['happy', 'Here\'s one that grows while you rest. A Moonmelon only needs the night, and one of them usually sells for as much as four pumpkins.']],
    'chili' => ['chapter' => 7, 'needs' => ['cabbage'], 'cost' => 12000, 'place' => [2, 1], 'about' => 'The seeds are expensive, but each one grows back ten times.', 'says' => ['worried', 'Chili. I put a whole one in my soup once. I don\'t remember the rest of that week.'], 'tempts' => ['happy', 'Don\'t let the price of chili seeds scare you. You only pay once, and then you harvest eleven times. After that, the rest is profit.']],
    'backpack' => ['chapter' => 7, 'needs' => ['boots'], 'place' => [4, 1], 'about' => 'One more plug for when your drones stand in line. They find you wherever you are, also when you are away.', 'says' => ['surprised', 'So now they come and charge on your back? Mine complains if I carry the newspaper.'], 'tempts' => ['happy', 'With the Battery Backpack, a tired drone can come to you. It\'s full again in four minutes on your back, and you\'ll never be short of company.']],
    'paintShop' => ['chapter' => 7, 'needs' => ['backpack'], 'cost' => 10000, 'place' => [5, 1], 'name' => 'Paint jobs', 'text' => 'Paint your android in new colours, and give it a new hat', 'icon' => 'paintShop', 'about' => 'Only for the looks. A colour or a hat you have bought is yours, so you can change back and forth.', 'says' => ['happy', 'So you want to look nice? Good for you. I\'ve had this shirt since 1998, and it still has most of its buttons.'], 'tempts' => ['happy', 'This one won\'t earn us anything, so I\'ll be honest: it\'s paint and hats. But you\'ve worked hard, and you should have something just because it\'s nice.']],
    'buyout' => ['chapter' => 7, 'needs' => ['trader'], 'cost' => 30000, 'place' => [7, 1], 'name' => 'Other farms', 'text' => 'Buy out the farms around you, and get a share of all they sell', 'icon' => 'greenAcres', 'about' => 'They go on farming as before, and you get coins each time one of them sells a load. You can visit them, and ask them to leave a crop or two to you.', 'says' => ['surprised', 'You can buy the neighbours now? Their farms, I mean. Don\'t tell them I got excited.']],

    'mill' => ['chapter' => 8, 'needs' => [], 'place' => [1, 1], 'about' => 'Wheat and corn are worth more as flour and cornmeal, and the kitchen bakes with both.', 'says' => ['proud', 'Look at it turn! I could stand here and watch it all day. I think I will.']],
    'press' => ['chapter' => 8, 'needs' => ['mill'], 'place' => [3, 1], 'about' => 'Presses oil out of peanuts and juice out of tomatoes. The kitchen fries in the oil.', 'says' => ['happy', 'Oil from peanuts, and juice from tomatoes! I\'ve only ever pressed flowers. They were for Ulla.']],
    'pantry' => ['chapter' => 8, 'needs' => ['mill'], 'place' => [1, 2], 'about' => 'When the pantry is full, the machines wait with what they have made until there is room.', 'says' => ['happy', 'More shelves. Ulla always said you can\'t have too many. She was right about most things.'], 'tempts' => ['happy', 'The machines have to stop when the pantry is full. With more shelves they can go on for a lot longer, and you don\'t have to keep an eye on them.']],
    'kitchen' => ['chapter' => 8, 'needs' => ['press'], 'place' => [3, 2], 'about' => 'Bakes bread from flour and cornmeal as soon as it stands. The other recipes are unlocked here.', 'says' => ['sad', 'There\'s a kitchen here again. I\'d forgotten what it\'s like to hear somebody in there.']],
    'crisps' => ['chapter' => 8, 'needs' => ['kitchen'], 'cost' => 100000, 'place' => [5, 2], 'text' => 'A recipe for the kitchen: potatoes fried in peanut oil', 'about' => 'They take a lot of potatoes, so give a few drones a field of them.', 'says' => ['happy', 'Crisps! My doctor says I can\'t have any. So put a bowl by the door, and we won\'t talk about it.'], 'tempts' => ['happy', 'If you feel like trying something new in the kitchen, make crisps. They usually sell for about 50% more than bread, and you get 40 from every batch.']],
    'soup' => ['chapter' => 8, 'needs' => ['kitchen'], 'cost' => 130000, 'place' => [3, 3], 'text' => 'A recipe for the kitchen: carrots, onions and tomatoes', 'about' => 'All three crops go into the same pot, so keep some of each back in the silo.', 'says' => ['happy', 'Soup! Ulla made that when I was ill. Sometimes I was only a little bit ill.']],
    'pie' => ['chapter' => 8, 'needs' => ['soup'], 'cost' => 190000, 'place' => [5, 3], 'text' => 'A recipe for the kitchen: pumpkins and flour', 'about' => 'The dish that sells for the most. It takes as many pumpkins as flour, so keep the mill going.', 'says' => ['sad', 'That\'s Ulla\'s recipe. See the stain in the corner? It\'s from the first one she ever made me.']],

    'fence' => ['chapter' => 9, 'needs' => [], 'cost' => 50000, 'place' => [1, 1], 'name' => 'Vine fence', 'text' => 'Put a fence around a root, and it holds back the next vines the root sends out', 'icon' => 'vineFence', 'about' => 'Put it up before you hit the root, as each hit makes it send out more. It goes around the heart too.', 'says' => ['worried', 'I\'ve built fences all my life, but only to keep cows in. A cow has never tried to climb one.'], 'tempts' => ['worried', 'I don\'t like how close those vines get to you. Put a Vine fence around a root before you hit it, and it holds back the next ones that come out.']],
    'shears' => ['chapter' => 9, 'needs' => [], 'place' => [3, 1], 'about' => 'Cut a vine close to its root, and all that has grown from it withers.', 'says' => ['worried', 'Those are sharp! Cut close to the root, and stay away from my trousers.'], 'tempts' => ['happy', 'That\'s a lot of vines to cut one at a time. Get the Shears, and every cut takes the ones around it too. Then you can rest a lot sooner.']],
    'vineBlades' => ['chapter' => 9, 'needs' => ['shears'], 'place' => [5, 1], 'about' => 'Your Weeder Drones cut vines already, but the thick stems take them a while. Roots are up to you.', 'says' => ['worried', 'You\'ve put knives on the ones that fly? I\'m sure it\'s fine. I\'ll watch it from indoors.'], 'tempts' => ['happy', 'You shouldn\'t have to do all this alone. With Vine Blades, your Weeder Drones cut a thick stem in one go instead of three.']],
    'rope' => ['chapter' => 9, 'needs' => ['fence'], 'cost' => 75000, 'place' => [1, 2], 'text' => 'A recipe for the press: the fibre from the vines you cut', 'about' => 'Worth more than the fibre that goes in it. Keep some of that for your fences.', 'says' => ['proud', 'You can make rope out of that stuff? Good. It owes us something.'], 'tempts' => ['happy', 'The fibre from the vines just lies there. Nobody is asking for rope, but the Press can make it, and it sells for good money. Let the vines pay for the trouble.']],
    'weedkiller' => ['chapter' => 9, 'needs' => [], 'cost' => 100000, 'place' => [7, 1], 'text' => 'A recipe for the kitchen: chili and onion. Use it on a root, and it opens again sooner after a hit', 'about' => 'It also works on what the roots grow from. Not for eating.', 'says' => ['surprised', 'Chili and onion? That\'s my brother\'s stew! Nothing survived that either.'], 'tempts' => ['worried', 'You can do it without Weedkiller. But a root that has been soaked in it opens again in half the time, and I\'d like this to be over.']],

    'greenhouse' => ['chapter' => 10, 'needs' => [], 'cost' => 200000, 'place' => [3, 1], 'about' => 'No rain, no drought, no crows and no moles. Move it when you like: what grows there stays where it is.', 'says' => ['happy', 'A house made of glass! I\'ll have to stop walking around in my nightshirt.']],
    'turbine' => ['chapter' => 10, 'needs' => ['greenhouse'], 'cost' => 150000, 'place' => [1, 1], 'about' => 'It blows the most in the rain and the least under a clear sky, and always a bit more at night.', 'says' => ['happy', 'The wind has blown my cap off every day for 41 years. It\'s about time it did some work.'], 'tempts' => ['happy', 'When the sun goes down, the solar panels stop. A wind turbine makes power day and night, so you don\'t have to worry about the plants in the dark.']],
    'panel' => ['chapter' => 10, 'needs' => ['greenhouse'], 'cost' => 80000, 'place' => [3, 2], 'about' => 'Cheap, and at its best in the sun. In summer it makes more than twice as much in a day as in winter.', 'says' => ['happy', 'So it lies in the sun all day, and that counts as work? I was born too early.']],
    'powerHouse' => ['chapter' => 10, 'needs' => ['panel'], 'place' => [1, 2], 'about' => 'The batteries charge while you are away, and the lamps rest when you have been gone for two hours.', 'says' => ['surprised', 'Batteries as big as a cow! And I can never find two for the remote.'], 'tempts' => ['happy', 'The power we don\'t use right away is gone for good, and that\'s a shame. With a Power House we can keep it for the night.']],
    'strawberry' => ['chapter' => 10, 'needs' => ['greenhouse'], 'cost' => 200000, 'place' => [5, 1], 'about' => 'It only grows in a greenhouse with power, and gives seven harvests from one seed.', 'says' => ['happy', 'Strawberries! You take care of the berries, and I\'ll take care of the cream.']],
    'jam' => ['chapter' => 10, 'needs' => ['strawberry'], 'cost' => 350000, 'place' => [7, 1], 'text' => 'A recipe for the kitchen: strawberries, and nothing else', 'about' => 'A good home for all the berries when the factories have had enough of them.', 'says' => ['happy', 'Jam! One jar for the factory, and one for me. That\'s a good system. Let\'s not change it.'], 'tempts' => ['happy', 'I can\'t eat all those strawberries, and I have tried. Three of them make a jar of jam, and that usually sells for about 50% more than the berries do.']],
    'vanilla' => ['chapter' => 10, 'needs' => ['strawberry'], 'cost' => 600000, 'place' => [5, 2], 'about' => 'The most valuable crop there is, and one of the slowest. It only grows in a greenhouse with power.', 'says' => ['worried', 'One pod of that costs more than my first tractor did. Whatever you do, don\'t sneeze.']],
    'cake' => ['chapter' => 10, 'needs' => ['vanilla', 'jam'], 'cost' => 650000, 'place' => [7, 2], 'text' => 'A recipe for the kitchen: flour, strawberries and a little vanilla', 'about' => 'The finest thing your kitchen can make. A few pods of vanilla go a long way.', 'says' => ['proud', 'A cake with everything in it! It isn\'t my birthday. But it could be, if anybody asks.'], 'tempts' => ['happy', 'You don\'t have to bake a cake. Nobody has to bake a cake. But it sells for more than anything else from your kitchen, and I\'m right here.']],
    'customGreenhouse' => ['chapter' => 10, 'needs' => ['panel'], 'cost' => 1000000, 'place' => [3, 3], 'name' => 'Custom Greenhouse', 'text' => 'Draw a greenhouse of your own on the farm, in any shape and size', 'icon' => 'customGreenhouse', 'about' => 'Make it an L, a circle or as big as the farm. It costs more than a normal one, and a big one takes a lot of power.', 'says' => ['proud', 'So now you draw the houses yourself? Make one that\'s round. I\'ve always wanted to see somebody try to put a cupboard in one.'], 'tempts' => ['happy', 'You\'ve built so much here. If you\'d like to draw a greenhouse of your own, you can: long, round or as big as the whole field. It isn\'t cheap, though.']],
];

// Until 24 Dec 2026 these opened by themselves once that many coins had been earned in all. Only for the saves from then:
// hbHubFarmOldProgress()
const HBHUB_FARM_OLD_UNLOCKS = [
    'radish' => 20, 'carrot' => 100, 'lettuce' => 500, 'potato' => 1500, 'squash' => 2500, 'onion' => 4000, 'corn' => 6000,
    'cabbage' => 10000, 'tomato' => 15000, 'peanut' => 25000, 'chili' => 40000, 'pumpkin' => 60000,
    'waterGel' => 300, 'quickGrow' => 1500, 'flavourFeed' => 4000, 'boneMeal' => 10000, 'rootBooster' => 25000,
    'drone' => 2500, 'harvestDrone' => 8000, 'plantDrone' => 8000, 'tillDrone' => 8000, 'waterDrone' => 8000,
    'weedDrone' => 8000, 'feedDrone' => 10000, 'charger' => 2500, 'fastCharger' => 10000, 'buyout' => 250000,
];

const HBHUB_FARM_SEEDS_AT_ONCE = 100; // the most seeds one purchase gives, as the free ones have no price to stop it
const HBHUB_FARM_WATER_MS = 60000; // how long watered soil stays wet

// Weather (see "Weather" in farmRules.js), the same for everyone, like the hot crop. The time is cut into WEATHER_MS pieces,
// and each one draws its weather from the chances below (in 100, in this order), or keeps the one of the piece before it
// WEATHER_STAY times in 100, up to WEATHER_SPELL pieces back. So it comes in spells of about an hour, and the page shows what
// the next FORECAST_MS bring (text: what it does, on the page). Rain keeps every tile wet until it's over, and then they dry as if they were watered right then.
// In a drought watered soil dries DROUGHT_DRY times as fast. In the sun crops grow SUN_SPEED more each ms, where a wet one grows
// by 2 (so 1 is 50% faster when wet, as Quick Grow). Sprinklers and Water Gel keep a tile wet in a drought too. Rain and sun
// stop WEATHER_AWAY_MS after the last move, as the server would play every piece when someone comes back after months,
// and go on with the next move. The id is also the name of its icon in icons.svg, and its look on the farm is in
// farmScene.js. The chances follow the draft (docs/plans/farming-game.md, "Events and weather": rain a few times a day, sun
// often, drought sometimes), and the sun is +50% instead of its +25%, as growing is in whole numbers. The rest are my
// first picks, not tuned with the sim.
// panel and turbine: how many kW a solar panel and a wind turbine make in it (see HBHUB_FARM_GREENHOUSE_USES).
// atNight: what it is instead while the sun is down (see HBHUB_FARM_SUN), so there's no sun or drought then, and a sunny
// evening goes on as a clear night. Rain is the same day and night. The night's own kinds are never drawn, so their chance is 0.
const HBHUB_FARM_WEATHER = [
    'clear' => ['name' => 'Cloudy', 'text' => 'The crops grow as usual', 'chance' => 55, 'panel' => 2, 'turbine' => 8, 'atNight' => 'cloudyNight'],
    'sun' => ['name' => 'Sunny', 'text' => 'The crops grow 50% faster', 'chance' => 25, 'panel' => 4, 'turbine' => 4, 'atNight' => 'clearNight'],
    'rain' => ['name' => 'Rain', 'text' => 'Every tile is watered', 'chance' => 10, 'panel' => 1, 'turbine' => 12],
    'drought' => ['name' => 'Drought', 'text' => 'Watered soil dries twice as fast', 'chance' => 10, 'panel' => 4, 'turbine' => 4, 'atNight' => 'clearNight'],
    'cloudyNight' => ['name' => 'Cloudy night', 'text' => 'The crops grow as usual', 'chance' => 0, 'panel' => 0, 'turbine' => 8],
    'clearNight' => ['name' => 'Clear night', 'text' => 'The crops grow as usual', 'chance' => 0, 'panel' => 0, 'turbine' => 4],
];
const HBHUB_FARM_WEATHER_MS = 1800000;
const HBHUB_FARM_WEATHER_STAY = 50;
const HBHUB_FARM_WEATHER_SPELL = 3;
const HBHUB_FARM_WEATHER_SEED = 1;
const HBHUB_FARM_WEATHER_AWAY_MS = 43200000;
const HBHUB_FARM_FORECAST_MS = 14400000; // only for the page
const HBHUB_FARM_DROUGHT_DRY = 2;

// Greenhouses and power (chapter 10; see "Greenhouses" and "Power" in farmRules.js). A greenhouse stands over GREENHOUSE_SIZE x GREENHOUSE_SIZE tiles,
// and uses GREENHOUSE_USES kW while its lamps are on. What the solar panels and wind turbines (HBHUB_FARM_SHOP) make goes by the weather
// (HBHUB_FARM_WEATHER): panels only while the sun is up, and turbines NIGHT_WIND kW more each while it's down. So one of each kind of power
// makes about this much in a day, with the weather there usually is: a panel 18 kWh in December and 44 in June, a turbine 235 and 195.
// BATTERY: how many kWh the batteries hold, without the power house and with each of its levels. Power is counted in kW times ms, so in
// whole numbers, and KWH of those is a kWh. A greenhouse that isn't first in line goes dark while there's POWER_RESERVE kWh left for each one before it, and
// gets its light back with one more than that: 15 minutes of its lamps (also for a custom one, which uses more: hbHubFarmReserveOf()).
// The lamps go out LAMPS_AWAY_MS after the last move, the same as the drones (HBHUB_FARM_DRONE_SHIFT_MS): otherwise the
// batteries would always be empty when someone who only plays in the evening comes back. They go on charging until they're
// full, or for POWER_AWAY_MS after the last move, so the server doesn't play a year of weather when someone comes back after one.
// The owner's ideas are the greenhouses, the panels, the wind and the batteries; the numbers are picked with a sim (docs/plans/farming-game-execution.md).
const HBHUB_FARM_GREENHOUSE_SIZE = 4;
const HBHUB_FARM_GREENHOUSE_USES = 12;
// The custom greenhouses, which the player draws ('customGreenhouse' in HBHUB_FARM_TREE; the owner's idea, also that they have to be more expensive than a
// normal one). most: how many of them one player can have. One costs `cost` coins, as much as the dearest normal greenhouse, and `tile` more for each tile, so any
// of them is more expensive than any normal one. 30x30 is 38.5 million, a circle that's 12 across 7 million. perKw: for that many tiles more than a normal one
// it uses 1 kW more. With 12 kW for each 16 tiles, as a normal one, a 30x30 would use 675 kW, and all the panels and turbines there are only make 110 to 140 on
// average. With this it's 86, so it can be lit, but takes nearly all of them. A first pick: not tried with a sim.
const HBHUB_FARM_CUSTOM_GLASS = ['most' => 5, 'cost' => 2500000, 'tile' => 40000, 'perKw' => 12];
// How many percent of its price a greenhouse gives back when it's taken down (the move "raze"), and a custom one for the tiles it loses when it's changed
// ("redraw"). The owner asked for both; half is a first pick, so a mistake isn't lost altogether but building one isn't free to try either.
const HBHUB_FARM_GREENHOUSE_BACK = 50;
const HBHUB_FARM_NIGHT_WIND = 4;
const HBHUB_FARM_BATTERY = [0, 60, 150, 400, 1000];
const HBHUB_FARM_KWH = 3600000;
const HBHUB_FARM_POWER_RESERVE = 3;
const HBHUB_FARM_LAMPS_AWAY_MS = 7200000;
const HBHUB_FARM_POWER_AWAY_MS = 604800000;

// Day and night, the same for everyone: the real sunrise and sunset in Denmark (Odense, in the middle of it), in minutes after
// midnight UTC, so summer time makes no difference. The year (YEAR_MS, the real one's length, counted from 1 January 1970)
// is cut into as many equal parts as there are rows, each row is the start of one, and the days between are worked out from
// the two around them (hbHubFarmSunTimes()). That's within 3 minutes of the real ones. Made with PHP's date_sun_info().
const HBHUB_FARM_SUN = [
    [466, 897], [456, 920], [433, 950], [402, 983], [366, 1015], [327, 1046], [288, 1076], [250, 1106],
    [214, 1136], [185, 1165], [164, 1189], [156, 1203], [162, 1203], [180, 1189], [206, 1164], [234, 1131],
    [263, 1094], [292, 1054], [321, 1015], [351, 977], [382, 942], [414, 913], [441, 893], [460, 888],
];
const HBHUB_FARM_YEAR_MS = 31556952000;
const HBHUB_FARM_SUN_SPEED = 1;

// Weeds (see "Weeds" in farmRules.js): the chance in percent that they come up around a crop, [without fertilizer on its
// tile, with]. They come up WEEDS_AFTER thousandths of the crop's growing time after it started, drink its water so it
// grows as if it was dry, and leave WEEDY_HARVEST thousandths of its harvest, until the Weeder pulls them.
const HBHUB_FARM_WEEDS = [5, 49];
const HBHUB_FARM_WEEDS_AFTER = 250;
const HBHUB_FARM_WEEDY_HARVEST = 500;
const HBHUB_FARM_WEEDS_FIRST = 3; // how many harvests someone new has before the first weeds come up (hbHubFarmWeedsRoll())

// What isn't there in a new game, and comes one thing at a time as the owner tells about it (see "What a new player is shown" in farmRules.js): the
// tools, what can go wrong, and some of the page's buttons. `opens` in HBHUB_FARM_STORY says which talk each comes with, but for weeds, which
// come by themselves once the first ones have been pulled. A save from before there was such a thing has all of it (hbHubFarmNormalize())
const HBHUB_FARM_SHOWN = ['can', 'progress', 'shovel', 'weeder', 'weeds', 'crow', 'mole', 'book', 'weather', 'build', 'golden'];
const HBHUB_FARM_SILO = [100, 200, 800, 2000, 6000, 15000, 35000, 65000, 100000]; // crops it holds, before the bigger silo and after each one bought (the 3rd and 4th prices are tuned with a sim of whole games, the ones after them are first picks)
// What the barn holds before the Bigger Barn and after each one bought: seeds, fertilizer and the sprinklers and scarecrows not put down, all
// counted together (see "The barn" in farmRules.js). First picks, not tuned with the sim.
const HBHUB_FARM_BARN = [300, 1000, 5000];

// The harvest combo: each harvest within COMBO_MS of the last adds that many percent to what the next ones pay on top,
// up to COMBO_MAX
const HBHUB_FARM_COMBO_MS = 1500;
const HBHUB_FARM_COMBO_STEP = [5, 10]; // percent, without and with the gloves
const HBHUB_FARM_COMBO_MAX = 100;

// The market: each game has its own, with the factories and the other farms below in it. Each factory has its own storage,
// demand and price for each crop it uses, and they move in a round every MARKET_MS (hbHubFarmMarketRound()): the factories
// use some of what they have, the farms with a harvest each bring it to the factory that pays the most for it, and then
// the factories look at each other's prices. Storage is in thousandths of a full one (STOCK_FULL), and so is demand:
// - Demand is what's missing in the storage, plus or minus the two below, so the two follow each other but don't add up to
//   a full one.
// - Waiting: each round the storage is under STOCK_LOW, WAIT_STEP is added (up to WAIT_MAX), and each round it isn't, the
//   same comes off. So a factory that has had too little for a long time still wants a lot after the first loads.
// - Drift: how much more or less than that the factory wants just now. Each round it moves up to DRIFT_STEP up or down, and
//   about once every RUSH_ROUNDS rounds it jumps by RUSH: up for a big order, when a factory with a lot in storage still
//   wants a lot, or just as often down for a quiet time, when one with little doesn't care. DRIFT_BACK thousandths of it
//   comes off each round, so half a jump is gone after 7. What there's no room for in the storage goes to the big order
//   and takes the drift down, so a crop can't be sold at a high price for as long as the order lasts.
// - A price is in thousandths of the crop's usual one (sells). A factory pays as little as it can: PRICE_LEAST, plus up to
//   PRICE_DEMAND the higher its demand is. Only when its demand is at least DEMAND_HIGH and another factory pays more does
//   it go PRICE_OUTBID over that one, so two that both need a crop badly go on outbidding each other, up to PRICE_MOST.
//   Once its demand is lower again, half of what it went up comes off each round.
// What the player sells fills the storages in the same way, so it lowers the price with each one. The market stands still
// once nothing has been done for MARKET_AWAY_MS, for the same reason as GOLDEN_AWAY_MS below, and goes on after the first
// move when the player is back.
// The market grows the longer the game goes on, so the factories need more and more of the same crops: each round every
// storage gets MARKET_GROWS thousandths of its first size bigger, up to MARKET_MOST thousandths of it. A storage is still
// counted in thousandths of a full one, so what a factory uses grows with it, one crop from the player fills less of it,
// and the other farms' loads are as much bigger. That way the prices stay as they were, only it takes more to lower them.
const HBHUB_FARM_MARKET_GROWS = 5; // so 30% an hour, and 5 times as big after 13 hours and 20 minutes
const HBHUB_FARM_MARKET_MOST = 5000;
const HBHUB_FARM_MARKET_MS = 60000;
const HBHUB_FARM_MARKET_AWAY_MS = 3600000;
const HBHUB_FARM_PRICES_KEPT = 120; // rounds: how far back the save remembers every crop's best price, for the graph in the Market popup. Nothing in the game depends on it
const HBHUB_FARM_STOCK_FULL = 1000;
const HBHUB_FARM_STOCK_START = 375; // in a new game, where every price is 1000
const HBHUB_FARM_STOCK_LOW = 300;
const HBHUB_FARM_WAIT_STEP = 30;
const HBHUB_FARM_WAIT_MAX = 300;
const HBHUB_FARM_DRIFT_STEP = 120;
const HBHUB_FARM_DRIFT_BACK = 100;
const HBHUB_FARM_RUSH = 800;
const HBHUB_FARM_RUSH_ROUNDS = 40;
const HBHUB_FARM_DEMAND_HIGH = 750;
const HBHUB_FARM_PRICE_LEAST = 500;
const HBHUB_FARM_PRICE_DEMAND = 800;
const HBHUB_FARM_PRICE_OUTBID = 20;
const HBHUB_FARM_PRICE_MOST = 1800;

// The factories. Each one always makes something with FACTORY_NEEDS of the crops it uses, and changes one of them about once
// every FACTORY_ROUNDS rounds. FACTORY_USES: how many thousandths of what it has of a crop it uses up in a round, [of the
// others, of those]. Every crop is in as many factories as the others (4), so none of them pays better in the long run:
// keep it that way with a new crop, and keep FACTORY_NEEDS at about half of what a factory uses (they use 8, and 9 where the
// Vine Berry goes). There can be MARKET_STRIDE storages in all (crops times 4). A bigger stride changes the luck in every game. Their number is what the save knows them by, so
// new ones go at the end. icon: its name in icons.svg, like the farms' below. goods: the player's goods it can order in a contract (HBHUB_FARM_GOODS).
const HBHUB_FARM_FACTORIES = [
    ['name' => 'Bakery', 'icon' => 'bakery', 'uses' => ['wheat', 'corn', 'carrot', 'squash', 'onion', 'peanut', 'pumpkin', 'vanilla', 'vineBerry'], 'goods' => ['flour', 'cornmeal', 'pie', 'jam', 'cake']],
    ['name' => 'Soup Factory', 'icon' => 'soupFactory', 'uses' => ['carrot', 'potato', 'tomato', 'squash', 'onion', 'cabbage', 'pumpkin', 'strawberry', 'vineBerry'], 'goods' => ['juice', 'soup']],
    ['name' => 'Pizza Factory', 'icon' => 'pizzaFactory', 'uses' => ['wheat', 'tomato', 'corn', 'potato', 'lettuce', 'chili', 'moonmelon', 'vanilla'], 'goods' => ['flour', 'juice', 'oil']],
    ['name' => 'Crisp Factory', 'icon' => 'crispFactory', 'uses' => ['potato', 'radish', 'carrot', 'corn', 'peanut', 'chili', 'moonmelon', 'vanilla'], 'goods' => ['oil', 'crisps']],
    ['name' => 'Salad Bar', 'icon' => 'saladBar', 'uses' => ['radish', 'tomato', 'carrot', 'lettuce', 'onion', 'cabbage', 'moonmelon', 'strawberry'], 'goods' => ['oil', 'bread', 'juice']],
    ['name' => 'Animal Feed', 'icon' => 'animalFeed', 'uses' => ['corn', 'potato', 'radish', 'squash', 'cabbage', 'peanut', 'pumpkin', 'strawberry', 'vineBerry'], 'goods' => ['flour', 'cornmeal']],
    ['name' => 'Ready Meals', 'icon' => 'readyMeals', 'uses' => ['wheat', 'squash', 'radish', 'lettuce', 'peanut', 'chili', 'pumpkin', 'vanilla', 'vineBerry'], 'goods' => ['soup', 'bread', 'pie', 'jam', 'cake']],
    ['name' => 'Kebab Shop', 'icon' => 'kebabShop', 'uses' => ['wheat', 'tomato', 'lettuce', 'onion', 'cabbage', 'chili', 'moonmelon', 'strawberry'], 'goods' => ['bread', 'crisps', 'oil']],
];
const HBHUB_FARM_FACTORY_NEEDS = 3;
const HBHUB_FARM_FACTORY_ROUNDS = 8;
const HBHUB_FARM_FACTORY_USES = [50, 200];

// The other farms, played by the game. Each one sells one crop: every FARM_HARVEST rounds it has a load of FARM_LOAD
// thousandths of a storage, so big that one load is felt. It picks a crop again about once every FARM_ROUNDS rounds. The better a crop pays, the more likely it is: its chance is how far its best
// price is over FARM_LEAST, times itself. So they go after a good price until it's gone, and leave a crop the player sells
// a lot of, but never all at once. Only the market's price counts for them, not the hot crop or the golden crops: those are the player's. New ones go at the end, as above.
const HBHUB_FARM_FARMS = [
    ['name' => 'Green Acres', 'icon' => 'greenAcres'],
    ['name' => 'Sunny Side', 'icon' => 'sunnySide'],
    ['name' => 'Old Mill', 'icon' => 'oldMill'],
    ['name' => 'Windy Hill', 'icon' => 'windyHill'],
    ['name' => 'Red Barn', 'icon' => 'redBarn'],
    ['name' => 'Maple Farm', 'icon' => 'mapleFarm'],
    ['name' => 'Riverside', 'icon' => 'riverside'],
    ['name' => 'Stony Field', 'icon' => 'stonyField'],
    ['name' => 'Oak Hollow', 'icon' => 'oakHollow'],
    ['name' => 'Fox Run', 'icon' => 'foxRun'],
    ['name' => 'Long Meadow', 'icon' => 'longMeadow'],
    ['name' => 'Clover Farm', 'icon' => 'cloverFarm'],
    ['name' => 'North Field', 'icon' => 'northField'],
    ['name' => 'Crow Creek', 'icon' => 'crowCreek'],
    ['name' => 'Unit 02', 'icon' => 'unit02', 'isCalm' => true], // no vines there, ever: it knows what it's doing
];
const HBHUB_FARM_FARM_HARVEST = 3; // with 16 crops (the Vine Berry isn't traded before the heart has fallen) and the load below, about as much comes in of each as the factories use: raise the load when there are more
const HBHUB_FARM_FARM_LOAD = 600; // 545 with 14 crops. This one gives the same prices as then, 1,254 thousandths on average against 1,253 (20 games of 10 hours)
const HBHUB_FARM_FARM_ROUNDS = 5;
const HBHUB_FARM_FARM_LEAST = 400;

// Buying out the other farms (see "Buying farms" in farmRules.js). Once that's unlocked under Progress ('buyout' in HBHUB_FARM_TREE), each of
// the farms above can be bought, and visited (farmVisit.js). BUYOUT_COSTS: the price of the 1st, 2nd, 3rd... one bought, whichever farm it is, one for
// each farm, so every one costs more than the last. A bought farm goes on as before, picking its own crop and bringing it
// to the factory that pays the most, and pays the player COMMISSION ten-thousandths of what each of its loads sells for: as
// many of the crop as FARM_LOAD fills (more as the market grows), at what that factory pays right before the load lowers its price. Like for the farms
// themselves, only the market's price counts, not the hot crop or the golden crops. As it comes with the market's rounds,
// it stands still with the market. In a new market, a load is worth about 4,000 coins at the usual prices (from 208 for wheat to 20,800 for
// winter squash), and a bought farm pays about 90,000 an hour of play after 200 rounds of the market, 125,000 after 350 and
// 175,000 once it's full grown (sim, 26 Dec 2026), so the first one pays for itself in about 3 hours, the 7th in about 32 and the last in over 800. The 17.25% and that buying one is very
// expensive are the owner's. The first price is tuned with a sim of whole games (26 Dec 2026), so it's by far the most expensive thing in its chapter, but
// a slow player usually goes at most 35-40 minutes there without buying anything (52 in the worst game). The rest are first picks.
const HBHUB_FARM_BUYOUT_COSTS = [
    400000, 600000, 950000, 1500000, 2400000, 3700000, 5700000, 8500000, 13000000, 19000000, 29000000, 43000000, 65000000,
    97000000, 146000000,
];
const HBHUB_FARM_COMMISSION = 1725; // ten-thousandths of what a load sells for, so 17.25%
const HBHUB_FARM_AVOIDS_MOST = 2; // how many crops the player can ask a bought farm to stay out of, so nobody but the player and the farms that aren't theirs sells those

// Running a bought farm (see "Running a bought farm" in farmRules.js). The player chooses what grows on each of the FIELD_PARTS parts of its field, or leaves it to
// the farmer. A part the farmer has brings its part of FARM_LOAD, as before. A chosen one brings that at most, but no more than FIELD_TILES tiles of
// the crop could really have given since the last load: a load takes the same room in the market whatever is in it, so without that one farm with
// the dearest crops made 241,000 an hour for free, against 87,000 (sim, 29 Dec 2026). HOUSE_COSTS: its 1st and 2nd greenhouse, each on one part, for what
// only grows under glass. DRONE_COSTS: its 1st, 2nd and 3rd drone, and each makes everything it brings FARM_DRONE_MORE percent more. With a lowest price (up to
// FARM_LEAST_MOST percent of the usual one) it keeps up to FARM_KEEPS loads until something pays that. That doesn't earn more, but it leaves the market to what
// the player sells. The owner OK'd all of these on 30 Dec 2026.
const HBHUB_FARM_FIELD_PARTS = 4;
const HBHUB_FARM_FIELD_TILES = 30;
const HBHUB_FARM_FARM_HOUSE_COSTS = [300000, 600000];
const HBHUB_FARM_FARM_DRONE_COSTS = [100000, 200000, 400000];
const HBHUB_FARM_FARM_DRONE_MORE = 10;
const HBHUB_FARM_FARM_KEEPS = 3;
const HBHUB_FARM_FARM_LEAST_MOST = 180; // no factory ever pays more (PRICE_MOST), so the farm would never sell anything

// The hot crop of the day sells for twice as much, whichever factory buys it; it changes at midnight UTC, the same for
// everyone.
const HBHUB_FARM_HOT_SEED = 1;
const HBHUB_FARM_HOT_BONUS = 1000; // thousandths on top of the price, so twice as much

// Golden crops: GOLDEN_WAIT ms ([shortest, longest]) after the last one, a ripe tile turns golden for GOLDEN_MS. It pays
// what the player earns in GOLDEN_WORTH_MS, going by the last INCOME_MS (see hbHubFarmIncome()), or makes everything grow 7
// times as fast for GROWTH_MS, or sell for twice as much for PRICE_MS. When the crops in the field are worth more than that in the same
// time, it pays that instead, so one is worth catching before anything is sold too, and never less than GOLDEN_LEAST.
// KINDS: how many in 100 are each.
const HBHUB_FARM_GOLDEN_WAIT = [90000, 180000];
const HBHUB_FARM_GOLDEN_MS = 10000;
const HBHUB_FARM_GOLDEN_WORTH_MS = 45000;
const HBHUB_FARM_INCOME_MS = 600000; // long enough that selling a full silo now and then counts as what it is an hour, not as a lot at once
const HBHUB_FARM_GOLDEN_LEAST = 10;
const HBHUB_FARM_GOLDEN_KINDS = ['coins' => 60, 'growth' => 20, 'price' => 20];
const HBHUB_FARM_GOLDEN_GROWTH = 7; // times the speed of a wet crop
const HBHUB_FARM_GOLDEN_GROWTH_MS = 30000;
const HBHUB_FARM_GOLDEN_PRICE_BONUS = 1000; // thousandths on top of the price, added to the hot crop's
const HBHUB_FARM_GOLDEN_PRICE_MS = 60000;
// No golden crops once nothing has been done for this long: the next one is due GOLDEN_WAIT after the first move when the
// player is back. Otherwise the server would play every missed one when someone comes back after months.
// One that comes while the sun is down stays golden for GOLDEN_NIGHT_MS, as fireflies gather around it and show the way to it
// (the owner's idea, how much longer is an untuned first pick)
const HBHUB_FARM_GOLDEN_NIGHT_MS = 20000;
const HBHUB_FARM_GOLDEN_AWAY_MS = 600000;

// Crows (see "Crows" in farmRules.js): CROW_WAIT ms ([shortest, longest]) after the last one left, a crow lands on a ripe
// tile, and eats its crop after CROW_MS unless it's shooed away first. Shooing pays CROW_SHARE thousandths of what the crop
// sells for, at least CROW_LEAST. The first one is due CROW_FIRST_MS after the game starts, so someone new isn't bothered
// while they learn, and none come once nothing has been done for CROW_AWAY_MS, like the golden crops. Of the crows that would
// land up to SCARECROW_RANGE tiles from a scarecrow (so in the 11x11 around it, as a sprinkler's 3x3), SCARECROW_STOPS in 100
// turn back, and a drone that flies within CROW_SCARE tiles of a crow scares it off. The 50 and the 1 are the owner's, the
// others untuned first picks. The scarecrow's text in HBHUB_FARM_SHOP says the 5 too.
const HBHUB_FARM_CROW_WAIT = [120000, 240000];
const HBHUB_FARM_CROW_MS = 8000;
const HBHUB_FARM_CROW_SHARE = 250;
const HBHUB_FARM_CROW_LEAST = 1;
const HBHUB_FARM_CROW_FIRST_MS = 300000;
const HBHUB_FARM_CROW_AWAY_MS = 600000;
const HBHUB_FARM_CROW_SCARE = 1;
const HBHUB_FARM_SCARECROW_RANGE = 5;
const HBHUB_FARM_SCARECROW_STOPS = 50;

// Moles (see "Moles" in farmRules.js) come instead of the crows while the sun is down, so there's only ever one pest at a time.
// The next one is due MOLE_WAIT ms ([shortest, longest]) after the last one left, which is longer than a crow's, as nothing
// keeps them away and the nights are long in winter (it was the same as a crow's at first, and the owner found that a little
// too often). One comes up at any crop, ripe or not, and digs it up after MOLE_MS unless it's chased away, which pays what
// shooing a crow does. The owner's idea; the ms are an untuned first pick, a bit more than a crow's, as it's harder to see in
// the dark.
const HBHUB_FARM_MOLE_WAIT = [180000, 360000];
const HBHUB_FARM_MOLE_MS = 10000;

// Sickness (see "Sickness" in farmRules.js): the chance in thousandths that a fertilizer put on a tile, by hand or by a
// drone, is bad and makes the tile sick. Every SICK_SPREAD_MS each sick tile makes each crop right next to it (not
// diagonally) sick too, SICK_SPREAD times in a thousand, and SICK_JUMP times in a thousand one random tile anywhere on the
// farm, with a crop or only tilled soil, gets sick as well (one chance for the whole field, not one for each sick tile).
// Only the shovel and Purge Powder (HBHUB_FARM_PURGE) take it away. It stops spreading once nothing has been done for SICK_AWAY_MS, like the crows, so nobody
// comes back to a farm that's all sick: by then it has got about 4 tiles away from where it started, and from where it
// jumped to. SICK_JUMP is the owner's number, the others are untuned first picks.
const HBHUB_FARM_SICK_CHANCE = 10;
const HBHUB_FARM_SICK_SPREAD_MS = 60000;
const HBHUB_FARM_SICK_SPREAD = 250;
const HBHUB_FARM_SICK_JUMP = 50;
const HBHUB_FARM_SICK_AWAY_MS = 600000;

// The vines (chapter 9; see "The vines" in farmRules.js). They start with the first move in VINE_CHAPTER, and the first root
// comes VINE_FIRST_MS after it. VINE_WAVES: [how many roots, how many hits each takes] of every wave, 17 roots in all as the chapter's
// task says, with VINE_CALM_MS between one wave's last root and the next. Each root sends out new vines every VINE_MS: one, or
// more on a big farm, so that all of them together have covered what they can in about VINE_PACE times. When a wave comes up, it
// breaks out over a VINE_BURST part of that at once (2 is a half). All they can cover is a VINE_PART of the
// farm (4 is a quarter), but at least VINE_LEAST tiles and never more than VINE_MOST, as each one is a tile in the save.
// A root shuts for VINE_SHUT_MS after a hit, and roots come up VINE_APART tiles from each other when there's room. A stem
// takes VINE_STEM hits.
// The heart takes VINE_HEART_HITS, and shuts for VINE_HEART_SHUT_MS. Each hit makes it send out VINE_HEART_LASH vines (a root VINE_LASH), and with
// VINE_CALLS hits left it calls VINE_CALLED new roots ([how many, hits]), and can't be hit before they're gone.
// They stand still VINE_AWAY_MS after the last move, and go on VINE_BACK_MS after the next, so nobody comes back to much
// more than they left, and a new wave only comes up to VINE_BACK_MS after the last move. A fence costs VINE_FENCE_COST each time one is put
// around a root or the heart, and holds back the next VINE_FENCE_HOLDS vines it sends out. The owner's idea; the numbers are picked with a sim of the fight (docs/plans/farming-game-execution.md).
const HBHUB_FARM_VINE_CHAPTER = 9;
const HBHUB_FARM_VINE_FIRST_MS = 30000;
const HBHUB_FARM_VINE_WAVES = [[1, 8], [2, 12], [3, 12], [3, 14], [4, 14], [4, 16]];
const HBHUB_FARM_VINE_CALM_MS = 240000;
const HBHUB_FARM_VINE_MS = 20000;
const HBHUB_FARM_VINE_PACE = 36;
const HBHUB_FARM_VINE_BURST = 2;
const HBHUB_FARM_VINE_PART = 4;
const HBHUB_FARM_VINE_LEAST = 5;
const HBHUB_FARM_VINE_MOST = 240;
const HBHUB_FARM_VINE_SHUT_MS = 54000;
const HBHUB_FARM_VINE_APART = 4;
const HBHUB_FARM_VINE_STEM = 3;
const HBHUB_FARM_VINE_HEART_HITS = 40;
const HBHUB_FARM_VINE_HEART_SHUT_MS = 40000;
const HBHUB_FARM_VINE_LASH = 2;
const HBHUB_FARM_VINE_HEART_LASH = 6;
const HBHUB_FARM_VINE_CALLS = [30, 20, 10];
const HBHUB_FARM_VINE_CALLED = [2, 6];
const HBHUB_FARM_VINE_AWAY_MS = 300000;
const HBHUB_FARM_VINE_BACK_MS = 60000;
const HBHUB_FARM_VINE_FENCE_COST = 2500;
const HBHUB_FARM_VINE_FENCE_HOLDS = 5;
// What's left of a vine that's cut, by hand or by a drone: FIBRE is [from a tip, from a thick stem]. What withers, burns or falls with its root gives none, so a
// stem close to the root is the quick way and the tips are the ones that pay. A fence can be paid for with VINE_FENCE_FIBRE of it.
const HBHUB_FARM_FIBRE = [1, 3];
const HBHUB_FARM_VINE_FENCE_FIBRE = 10;
// A Weedkiller on a root or the heart: after each of the next VINE_SPRAY hits it's only shut for VINE_SPRAY_SHUT thousandths of the time
const HBHUB_FARM_VINE_SPRAY = 4;
const HBHUB_FARM_VINE_SPRAY_SHUT = 500;
// The trick of each wave, null for the simple ones (the heart has none either; see "Tricks" in farmRules.js):
// greedy: a root's vines go for the most valuable crop they can reach. night: they spread VINE_NIGHT percent faster while the sun is down.
// linked: one that's pulled out comes back with VINE_AGAIN hits when another of the wave's own is still up VINE_LINK_MS later.
// armoured: it can't be hit until the thick stem that feeds it is cut, which comes up between the two numbers in VINE_FEEDER tiles away.
const HBHUB_FARM_VINE_TRICKS = [null, null, 'greedy', 'night', 'linked', 'armoured'];
const HBHUB_FARM_VINE_NIGHT = 50;
const HBHUB_FARM_VINE_LINK_MS = 240000;
const HBHUB_FARM_VINE_AGAIN = 4;
const HBHUB_FARM_VINE_FEEDER = [3, 5];
// The weather: rain makes them spread VINE_RAIN percent faster, and in a drought every stem takes one hit. All the percents of
// speed (the night's, the rain's and the genes') are added together
const HBHUB_FARM_VINE_RAIN = 25;
// How the genes of the strain that got out fight: gene => what it does, how much on each of its levels, and what the page says about it, with
// {n} for how much. fast: percent faster. rain: percent more on top of VINE_RAIN. stem: how many of 4 thick stems take one hit more. thick: percent more hits for the roots and
// the heart. shut: percent longer that those are shut. fence: how many vines fewer a new fence holds. fibre: more of it from a thick stem. thick and shut are what makes the fight longer, so together they never add more
// than VINE_GENES_MOST percent (shut gives way). The other genes do nothing here. Tried with the sim: the toughest strain takes at most 25% longer than one with no genes.
const HBHUB_FARM_VINE_GENES = [
    'speed' => ['does' => 'fast', 'gives' => [2, 4, 6, 8, 10], 'text' => 'The vines spread {n}% faster'],
    'yield' => ['does' => 'fibre', 'gives' => [1, 1, 2, 2, 3], 'text' => 'A thick stem leaves {n} more fibre'],
    'weather' => ['does' => 'rain', 'gives' => [4, 7, 10], 'text' => 'Rain makes them spread another {n}% faster'],
    'health' => ['does' => 'shut', 'gives' => [2, 4, 6, 8], 'text' => 'Roots stay shut {n}% longer after a hit'],
    'weeds' => ['does' => 'stem', 'gives' => [1, 1, 2], 'text' => '{n} in 4 thick stems take one more cut'],
    'crows' => ['does' => 'fence', 'gives' => [1, 2], 'text' => 'Its bitter sap eats at your fences: a new one holds {n} fewer'],
    'titan' => ['does' => 'thick', 'gives' => [4, 7, 10], 'text' => 'The roots are {n}% thicker'],
];
const HBHUB_FARM_VINE_GENES_MOST = 10;
// What the page tells about it when each wave comes, the heart last, and then when that has fallen. {name} is what the strain is
// called, {crop} what it was made from. trick: what's new about the wave (HBHUB_FARM_VINE_TRICKS), with {night}, {link} and {again} for its numbers
const HBHUB_FARM_VINE_STORY = [
    ['name' => 'A strange sprout', 'text' => 'Something has come up at the edge of the farm, and nobody planted it. It has the leaves of your {name}, but it is far too big, and it moves when you look away. Cut the vines around it, and pull it out before it spreads.'],
    ['name' => 'It has roots', 'text' => 'Pulling out the sprout only woke it up. The {name} has spread under the ground, and now it comes up in two places. Cut a vine close to the root, and everything that grew from it withers.'],
    ['name' => 'It is learning', 'text' => 'Three roots this time, and they come up where you are not looking. What the vines cover stands still, but it is still there under them.', 'trick' => 'The vines go for the crop next to them that is worth the most now. Something cheap in between leads them astray, and a fence around a root holds them back.'],
    ['name' => 'Nights are the worst', 'text' => 'You can hear it creak in the dark. Three more roots of the {name} are up, tougher than the last ones. What are they all growing from?', 'trick' => 'These vines spread {night}% faster while the sun is down. In the dark, fireflies gather over a root that is open.'],
    ['name' => 'All at once', 'text' => 'Four roots this time. It is as if something down there is getting nervous.', 'trick' => 'The roots hold on to each other. Pull all four out within {link} of the first, or the ones that are out come back once, with only {again} hits in them.'],
    ['name' => 'Something big', 'text' => 'These four are the thickest yet, and they all point the same way: down. Pull them out, and there is only one thing left for them to have come from.', 'trick' => 'Each root is armoured, and gets its strength from a thick stem somewhere out on the farm. Cut that stem, and the armour falls off.'],
    ['name' => 'The heart', 'text' => 'The ground opens, and there it is: the first {name} that got away, as tall as your barn. It hits back when you hit it, and calls for new roots when it gets weak. Bring it down.'],
    ['name' => 'Quiet again', 'text' => 'The heart has fallen, and every vine on the farm has let go. In the stump you find a gene that nobody made, Wild Roots, and a handful of seeds that are still warm. When you look up, an android stands at the fence of the farm next door. It has written down everything. The sign on its chest says Unit 02.'],
];

// The pages under the vines ("Found pages" in the DNA Lab): one for each of VINE_WAVES, found under the last root of that wave, and one in the heart's stump (see
// strike() in farmRules.js). They're from a notebook: somebody stood at the fence at night, looked in through the lab's window and wrote down how the player's strain got
// out. It's exact and a bit cold, never uses short forms (it is, do not), and slowly begins to care. {name} is as in VINE_STORY. Who it was is only said on the
// last page (`by`) and at the end of the story: Unit 02. So the ones before it may only hint (it doesn't drink coffee), and call Niels the old man and the player the android.
// The ones with a title are typed, and the one without is written by hand. What they tell is theirs to tell: Niels's talks in chapter 9 may only talk about
// a page the player has found by then, and otherwise only hint (the sounds in his house).
const HBHUB_FARM_VINE_NOTES = [
    ['title' => 'Night 1', 'text' => 'There was a light on in the laboratory, so I stopped at the fence. An old man was counting seeds. He counted to 40, and then he started again. The label on the tray says {name}. I do not know why he counts them twice. I will come back tomorrow.'],
    ['title' => 'Night 4', 'text' => 'The old man counted to 39 tonight. He looked under the table, and then in his pockets. He did not look at the plant in the pot. When I came, it was facing the lamp. When I left, it was facing the window. I am absolutely sure of this. I looked away and looked back four times, and I am not going crazy. Plants turn towards the light, but there was no light outside the window. There was only me.'],
    ['title' => 'Night 9', 'text' => '38 seeds. The lid of the tray moves when nobody is in the room. The old man put a heavy book on it, and said good night to the plant. I stayed to see what would happen. At 03:12 the book was on the floor. He came back, picked it up and went to find a heavier one.'],
    ['title' => 'Night 12', 'text' => 'The lamps went out at 02:10. At 02:31 the window opened. The old man had gone to bed, and it was opened from the inside. Something climbed out. It went past me, so close that I could have touched it, through the grass and towards the field. I did not move. The old man\'s door was not far away, and he would have woken up if I had knocked. But I did not knock. I only stood there and wrote down what I saw. I think that was a mistake.'],
    ['title' => 'Night 19', 'text' => 'It is under the old man\'s house now. I can hear it when I put my hand on the ground. It grows around the stones, and always towards the field. At 03:00 he got up to check the pipes. It is not the pipes. I was at the door this time, but I did not know what to say.'],
    ['title' => 'Night 23', 'text' => 'The old man put a cup of coffee by the fence tonight. There was nobody else out there, so I think it was for me. I do not drink coffee, but I stayed with it until it was cold. All the roots go down to the same place, and something down there is awake. The android pulls them out, one after the other, and has not rested for four nights. My first pages were about the seeds and the roots. Now I mostly write about the android. I hope it will be all right.'],
    ['text' => 'Unit 01. It was me at the fence. I came to see how your farm grew so fast, and I stayed to see if you would be all right. I thought you would give up at the third root. I put the pages under the roots because I knew you would look there, and because I did not know how to knock. You take good care of that farm, and of him. I would like to learn how.', 'by' => 'Unit 02'],
];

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
const HBHUB_FARM_SALT_MARKET_START = 6;
const HBHUB_FARM_SALT_FACTORY = 7;
const HBHUB_FARM_SALT_FACTORY_CROP = 8;
const HBHUB_FARM_SALT_FARM = 9;
const HBHUB_FARM_SALT_FARM_CROP = 10;
const HBHUB_FARM_SALT_DRIFT = 11;
const HBHUB_FARM_SALT_RUSH = 12;
const HBHUB_FARM_SALT_WEEDS = 13;
const HBHUB_FARM_SALT_WEEDY_HARVEST = 14;
const HBHUB_FARM_SALT_CONTRACT = 15;
const HBHUB_FARM_SALT_CONTRACT_KINDS = 16;
const HBHUB_FARM_SALT_CONTRACT_CROP = 17;
const HBHUB_FARM_SALT_CONTRACT_SIZE = 18;
const HBHUB_FARM_SALT_CONTRACT_WAIT = 19;
const HBHUB_FARM_SALT_WEATHER = 20;
const HBHUB_FARM_SALT_WEATHER_STAY = 21;
const HBHUB_FARM_SALT_CROW_WAIT = 22;
const HBHUB_FARM_SALT_CROW_TILE = 23;
const HBHUB_FARM_SALT_BAD_FERTILISER = 25;
const HBHUB_FARM_SALT_SPREAD = 26;
const HBHUB_FARM_SALT_SCARECROW = 24;
const HBHUB_FARM_SALT_SICK_JUMP = 27;
const HBHUB_FARM_SALT_SICK_JUMP_TILE = 28;
const HBHUB_FARM_SALT_FAILS = 29;
const HBHUB_FARM_SALT_FAIL_KIND = 30;
const HBHUB_FARM_SALT_FAIL_WHEN = 31;
const HBHUB_FARM_SALT_RESIST = 32;
const HBHUB_FARM_SALT_YIELD = 33;
const HBHUB_FARM_SALT_STUNTED = 34;
const HBHUB_FARM_SALT_TASTE = 35;
const HBHUB_FARM_SALT_CROW_GENE = 36;
const HBHUB_FARM_SALT_TITAN = 37;
const HBHUB_FARM_SALT_MOLE_TILE = 38;
const HBHUB_FARM_SALT_FOR_GOODS = 39;
const HBHUB_FARM_SALT_GOODS_FACTORY = 40;
const HBHUB_FARM_SALT_GOODS_KINDS = 41;
const HBHUB_FARM_SALT_GOODS_WHICH = 42;
const HBHUB_FARM_SALT_GOODS_BATCHES = 43;
const HBHUB_FARM_SALT_GOODS_BACK = 44;
const HBHUB_FARM_SALT_VINE_GROW = 45;
const HBHUB_FARM_SALT_VINE_RESIST = 46;
const HBHUB_FARM_SALT_VINE_ROOT = 47;
const HBHUB_FARM_SALT_VINE_HEART = 48;
const HBHUB_FARM_SALT_WILD_ROOTS = 49;
const HBHUB_FARM_SALT_VINE_FEEDER = 50;
const HBHUB_FARM_SALT_BERRY = 51;
const HBHUB_FARM_SALT_OUTBREAK = 52;
const HBHUB_FARM_SALT_OUTBREAK_JOBS = 53;
const HBHUB_FARM_SALT_OUTBREAK_ASK = 54;
const HBHUB_FARM_SALT_OUTBREAK_SIZE = 55;
const HBHUB_FARM_SALT_OUTBREAK_WAIT = 56;
const HBHUB_FARM_NO_WEEDS = 100; // a tile's weeds when they're pulled or nothing grows there: more than any roll
const HBHUB_FARM_SURE_WEEDS = -1; // and when they come up whatever the chance is, around a crop that has run wild
const HBHUB_FARM_OPEN = 0; // what's over a tile (hbHubFarmRoofOf()): the sky, a greenhouse without power, or one with
const HBHUB_FARM_GLASS = 1;
const HBHUB_FARM_LAMPS = 2;
const HBHUB_FARM_MARKET_STRIDE = 128; // the luck of round r for factory, farm or storage n is number r * this + n, so there can be this many of each

/**
 * Where the game's icons are (one <symbol> per icon, see the file), with a hash of the file on the end so a new icon isn't
 * hidden by the 90-day cache. Not its last change like the other files: a page opened in the middle of a deploy can get the
 * file empty or cut off, with the same time as the finished one, and then the browser keeps showing no icons.
 * Same-site and without the domain, as <use> only takes icons from the page's own site.
 */
function hbHubFarmIconsUrl(): string
{
    $path = '/assets/games/unit-01/icons.svg';
    return $path . '?v=' . md5_file($_SERVER['DOCUMENT_ROOT'] . $path);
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
 * The scanner in the middle of the DNA Lab, one for each of its tabs ($part: "research", "new" or "strains"): a trough of soil, with an arch over it
 * and a ring around what grows there. Only decoration. farm.js puts the crop (-plant) or the strand (-shoot) in the soil, and lets it work.
 * The little heap of soil (-mound) is in front of the strand but behind the crop, except for the crops farm.js moves it in front of (PLANT_STEMS).
 */
function hbHubFarmScanner(string $part): string
{
    return <<<SVG
        <svg class="farm-scanner" viewBox="0 0 340 400" preserveAspectRatio="xMidYMax meet" aria-hidden="true" data-farm-lab-{$part}-scanner>
            <path d="M104 52H236L292 326H48Z" fill="#7ff0d2" opacity=".15"/>
            <path d="M12 392H52M288 392H328" stroke="#c3ccd6" stroke-width="14" stroke-linecap="round"/>
            <path d="M32 388V74Q32 30 76 30H264Q308 30 308 74V388" fill="none" stroke="#c3ccd6" stroke-width="20"/>
            <path d="M28 388V72Q28 28 72 28H260Q304 28 304 72V388" fill="none" stroke="#f1f4f8" stroke-width="12"/>
            <ellipse cx="170" cy="318" rx="120" ry="27" fill="#a5754b"/>
            <path d="M82 306Q170 288 258 306M60 318Q170 298 280 318M84 332Q170 312 256 332" fill="none" stroke="#85592f" stroke-width="5" stroke-linecap="round"/>
            <g class="farm-scan-ring"><path d="M34 222A136 24 0 0 1 306 222" fill="none" stroke="#4fae97" stroke-width="7"/></g>
            <ellipse cx="170" cy="324" rx="44" ry="10" fill="#6f4a2c"/>
            <g transform="translate(170 308)" data-farm-lab-{$part}-shoot></g>
            <g data-farm-lab-{$part}-mound>
                <path d="M128 330Q140 315 156 320Q170 309 185 320Q202 316 212 330Q170 342 128 330Z" fill="#8a5c38"/>
                <path d="M142 325Q150 319 157 323M178 322Q188 319 196 325" fill="none" stroke="#b98659" stroke-width="4" stroke-linecap="round"/>
            </g>
            <g data-farm-lab-{$part}-plant></g>
            <path d="M50 318A120 27 0 0 0 290 318V366Q290 392 260 392H80Q50 392 50 366Z" fill="#5b3d28"/>
            <path d="M50 356Q110 344 170 357T290 354V366Q290 392 260 392H80Q50 392 50 366Z" fill="#432c1d"/>
            <g class="farm-scan-roots" fill="none" stroke="#e0c49a" stroke-width="3.500" stroke-linecap="round"><path d="M170 341Q168 356 172 376M168 350Q150 354 142 370M171 354Q190 356 200 371M147 361Q136 360 128 366M194 361Q206 360 212 364"/></g>
            <g fill="#8a6a4c"><circle cx="76" cy="362" r="5"/><circle cx="262" cy="371" r="6"/><circle cx="104" cy="380" r="4"/><circle cx="238" cy="352" r="3.500"/></g>
            <path d="M50 318A120 27 0 0 0 290 318V366Q290 392 260 392H80Q50 392 50 366Z" fill="#d8fff4" opacity=".1"/>
            <path d="M50 318A120 27 0 0 0 290 318V366Q290 392 260 392H80Q50 392 50 366Z" fill="none" stroke="#e8fffc" stroke-width="6" stroke-linejoin="round"/>
            <path d="M68 350V364" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".7"/>
            <g class="farm-scan-ring">
                <path d="M34 222A136 24 0 0 0 306 222" fill="none" stroke="#7ff0d2" stroke-width="7"/>
                <rect x="16" y="206" width="26" height="32" rx="7" fill="#f0701f"/><rect x="298" y="206" width="26" height="32" rx="7" fill="#f0701f"/>
            </g>
            <path d="M88 10H252Q268 10 264 28L256 50H84L76 28Q72 10 88 10Z" fill="#f1f4f8"/>
            <rect x="98" y="44" width="144" height="10" rx="5" fill="#7ff0d2"/>
            <circle class="farm-scan-lamp" cx="170" cy="28" r="7"/>
        </svg>
        SVG;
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
        'fertilisers' => HBHUB_FARM_FERTILISERS,
        'purge' => HBHUB_FARM_PURGE,
        'purgeMs' => HBHUB_FARM_PURGE_MS,
        'tastyBonus' => HBHUB_FARM_TASTY_BONUS,
        'poorLoss' => HBHUB_FARM_POOR_LOSS,
        'residueSlow' => HBHUB_FARM_RESIDUE_SLOW,
        'wildRootsGrow' => HBHUB_FARM_WILD_ROOTS_GROW,
        'shop' => HBHUB_FARM_SHOP,
        'chapters' => HBHUB_FARM_CHAPTERS,
        'owner' => HBHUB_FARM_OWNER,
        'story' => HBHUB_FARM_STORY,
        'weedyTalk' => HBHUB_FARM_WEEDY_TALK,
        'tree' => HBHUB_FARM_TREE,
        'freeAfter' => HBHUB_FARM_FREE_AFTER,
        'freeStart' => HBHUB_FARM_FREE_START,
        'shown' => HBHUB_FARM_SHOWN,
        'drones' => HBHUB_FARM_DRONES,
        'genes' => HBHUB_FARM_GENES,
        'researchMs' => HBHUB_FARM_RESEARCH_MS,
        'genePoints' => HBHUB_FARM_GENE_POINTS,
        'riskBase' => HBHUB_FARM_RISK_BASE,
        'riskLeast' => HBHUB_FARM_RISK_LEAST,
        'genePrice' => HBHUB_FARM_GENE_PRICE,
        'makeCost' => HBHUB_FARM_MAKE_COST,
        'makeMs' => HBHUB_FARM_MAKE_MS,
        'failWhen' => HBHUB_FARM_FAIL_WHEN,
        'failKinds' => HBHUB_FARM_FAIL_KINDS,
        'stuntedHarvest' => HBHUB_FARM_STUNTED_HARVEST,
        'titanHarvest' => HBHUB_FARM_TITAN_HARVEST,
        'strainsMost' => HBHUB_FARM_STRAINS_MOST,
        'droneShiftMs' => HBHUB_FARM_DRONE_SHIFT_MS,
        'droneCharge' => HBHUB_FARM_DRONE_CHARGE,
        'barnChargeMs' => HBHUB_FARM_BARN_CHARGE_MS,
        'backpackChargeMs' => HBHUB_FARM_BACKPACK_CHARGE_MS,
        'backpackPlug' => HBHUB_FARM_BACKPACK_PLUG,
        'chargers' => HBHUB_FARM_CHARGERS,
        'droneUpgrades' => HBHUB_FARM_DRONE_UPGRADES,
        'droneValueStart' => HBHUB_FARM_DRONE_VALUE_START,
        'droneValueLeast' => HBHUB_FARM_DRONE_VALUE_LEAST,
        'droneValueStepMs' => HBHUB_FARM_DRONE_VALUE_STEP_MS,
        'droneSkins' => HBHUB_FARM_DRONE_SKINS,
        'androidSkins' => HBHUB_FARM_ANDROID_SKINS,
        'androidWear' => HBHUB_FARM_ANDROID_WEAR,
        'androidHats' => HBHUB_FARM_ANDROID_HATS,
        'stickers' => HBHUB_FARM_STICKERS,
        'stickerLots' => HBHUB_FARM_STICKER_LOTS,
        'stickerBonus' => HBHUB_FARM_STICKER_BONUS,
        'nightStickers' => HBHUB_FARM_NIGHT_STICKERS,
        'vineStickers' => HBHUB_FARM_VINE_STICKERS,
        'glassStickers' => HBHUB_FARM_GLASS_STICKERS,
        'traderKeepMost' => HBHUB_FARM_TRADER_KEEP_MOST,
        'traderPercentMost' => HBHUB_FARM_TRADER_PERCENT_MOST,
        'reserveMost' => HBHUB_FARM_RESERVE_MOST,
        'goods' => HBHUB_FARM_GOODS,
        'loose' => HBHUB_FARM_LOOSE,
        'machines' => HBHUB_FARM_MACHINES,
        'machineSpeed' => HBHUB_FARM_MACHINE_SPEED,
        'machineQueue' => HBHUB_FARM_MACHINE_QUEUE,
        'pantry' => HBHUB_FARM_PANTRY,
        'goodsLeast' => HBHUB_FARM_GOODS_LEAST,
        'goodsWanted' => HBHUB_FARM_GOODS_WANTED,
        'goodsStart' => HBHUB_FARM_GOODS_START,
        'goodsFull' => HBHUB_FARM_GOODS_FULL,
        'goodsBack' => HBHUB_FARM_GOODS_BACK,
        'contractGoods' => HBHUB_FARM_CONTRACT_GOODS,
        'contractGoodsKinds' => HBHUB_FARM_CONTRACT_GOODS_KINDS,
        'contractBatches' => HBHUB_FARM_CONTRACT_BATCHES,
        'contractGoodsPay' => HBHUB_FARM_CONTRACT_GOODS_PAY,
        'contractOffers' => HBHUB_FARM_CONTRACT_OFFERS,
        'contractKinds' => HBHUB_FARM_CONTRACT_KINDS,
        'contractGrowMost' => HBHUB_FARM_CONTRACT_GROW_MOST,
        'contractTiles' => HBHUB_FARM_CONTRACT_TILES,
        'contractPay' => HBHUB_FARM_CONTRACT_PAY,
        'contractUpfront' => HBHUB_FARM_CONTRACT_UPFRONT,
        'contractFine' => HBHUB_FARM_CONTRACT_FINE,
        'contractRounds' => HBHUB_FARM_CONTRACT_ROUNDS,
        'contractWait' => HBHUB_FARM_CONTRACT_WAIT,
        'contractFresh' => HBHUB_FARM_CONTRACT_FRESH,
        'reputationStep' => HBHUB_FARM_REPUTATION_STEP,
        'reputationLoss' => HBHUB_FARM_REPUTATION_LOSS,
        'reputationWaitMs' => HBHUB_FARM_REPUTATION_WAIT_MS,
        'reputationFallMs' => HBHUB_FARM_REPUTATION_FALL_MS,
        'reputationSize' => HBHUB_FARM_REPUTATION_SIZE,
        'reputationPay' => HBHUB_FARM_REPUTATION_PAY,
        'seedsAtOnce' => HBHUB_FARM_SEEDS_AT_ONCE,
        'waterMs' => HBHUB_FARM_WATER_MS,
        'weather' => HBHUB_FARM_WEATHER,
        'weatherMs' => HBHUB_FARM_WEATHER_MS,
        'weatherStay' => HBHUB_FARM_WEATHER_STAY,
        'weatherSpell' => HBHUB_FARM_WEATHER_SPELL,
        'weatherSeed' => HBHUB_FARM_WEATHER_SEED,
        'weatherAwayMs' => HBHUB_FARM_WEATHER_AWAY_MS,
        'forecastMs' => HBHUB_FARM_FORECAST_MS,
        'droughtDry' => HBHUB_FARM_DROUGHT_DRY,
        'greenhouseSize' => HBHUB_FARM_GREENHOUSE_SIZE,
        'greenhouseUses' => HBHUB_FARM_GREENHOUSE_USES,
        'customGlass' => HBHUB_FARM_CUSTOM_GLASS,
        'greenhouseBack' => HBHUB_FARM_GREENHOUSE_BACK,
        'nightWind' => HBHUB_FARM_NIGHT_WIND,
        'battery' => HBHUB_FARM_BATTERY,
        'kwh' => HBHUB_FARM_KWH,
        'powerReserve' => HBHUB_FARM_POWER_RESERVE,
        'lampsAwayMs' => HBHUB_FARM_LAMPS_AWAY_MS,
        'powerAwayMs' => HBHUB_FARM_POWER_AWAY_MS,
        'sun' => HBHUB_FARM_SUN,
        'yearMs' => HBHUB_FARM_YEAR_MS,
        'sunSpeed' => HBHUB_FARM_SUN_SPEED,
        'weeds' => HBHUB_FARM_WEEDS,
        'weedsAfter' => HBHUB_FARM_WEEDS_AFTER,
        'firstWeeds' => HBHUB_FARM_WEEDS_FIRST,
        'weedyHarvest' => HBHUB_FARM_WEEDY_HARVEST,
        'silo' => HBHUB_FARM_SILO,
        'barn' => HBHUB_FARM_BARN,
        'comboMs' => HBHUB_FARM_COMBO_MS,
        'comboStep' => HBHUB_FARM_COMBO_STEP,
        'comboMax' => HBHUB_FARM_COMBO_MAX,
        'marketMs' => HBHUB_FARM_MARKET_MS,
        'marketAwayMs' => HBHUB_FARM_MARKET_AWAY_MS,
        'pricesKept' => HBHUB_FARM_PRICES_KEPT,
        'marketStride' => HBHUB_FARM_MARKET_STRIDE,
        'berryMs' => HBHUB_FARM_BERRY_MS,
        'outbreakWave' => HBHUB_FARM_OUTBREAK_WAVE,
        'outbreakFirst' => HBHUB_FARM_OUTBREAK_FIRST,
        'outbreakJobs' => HBHUB_FARM_OUTBREAK_JOBS,
        'outbreakRounds' => HBHUB_FARM_OUTBREAK_ROUNDS,
        'outbreakWait' => HBHUB_FARM_OUTBREAK_WAIT,
        'outbreakAsks' => HBHUB_FARM_OUTBREAK_ASKS,
        'outbreakPay' => HBHUB_FARM_OUTBREAK_PAY,
        'outbreakBonus' => HBHUB_FARM_OUTBREAK_BONUS,
        'berryLate' => HBHUB_FARM_BERRY_LATE,
        'berryAwayMs' => HBHUB_FARM_BERRY_AWAY_MS,
        'marketGrows' => HBHUB_FARM_MARKET_GROWS,
        'marketMost' => HBHUB_FARM_MARKET_MOST,
        'stockFull' => HBHUB_FARM_STOCK_FULL,
        'stockStart' => HBHUB_FARM_STOCK_START,
        'stockLow' => HBHUB_FARM_STOCK_LOW,
        'waitStep' => HBHUB_FARM_WAIT_STEP,
        'waitMax' => HBHUB_FARM_WAIT_MAX,
        'driftStep' => HBHUB_FARM_DRIFT_STEP,
        'driftBack' => HBHUB_FARM_DRIFT_BACK,
        'rush' => HBHUB_FARM_RUSH,
        'rushRounds' => HBHUB_FARM_RUSH_ROUNDS,
        'demandHigh' => HBHUB_FARM_DEMAND_HIGH,
        'priceLeast' => HBHUB_FARM_PRICE_LEAST,
        'priceDemand' => HBHUB_FARM_PRICE_DEMAND,
        'priceOutbid' => HBHUB_FARM_PRICE_OUTBID,
        'priceMost' => HBHUB_FARM_PRICE_MOST,
        'factories' => HBHUB_FARM_FACTORIES,
        'factoryNeeds' => HBHUB_FARM_FACTORY_NEEDS,
        'factoryRounds' => HBHUB_FARM_FACTORY_ROUNDS,
        'factoryUses' => HBHUB_FARM_FACTORY_USES,
        'farms' => HBHUB_FARM_FARMS,
        'farmHarvest' => HBHUB_FARM_FARM_HARVEST,
        'farmLoad' => HBHUB_FARM_FARM_LOAD,
        'farmRounds' => HBHUB_FARM_FARM_ROUNDS,
        'farmLeast' => HBHUB_FARM_FARM_LEAST,
        'buyoutCosts' => HBHUB_FARM_BUYOUT_COSTS,
        'commission' => HBHUB_FARM_COMMISSION,
        'avoidsMost' => HBHUB_FARM_AVOIDS_MOST,
        'fieldParts' => HBHUB_FARM_FIELD_PARTS,
        'fieldTiles' => HBHUB_FARM_FIELD_TILES,
        'farmHouseCosts' => HBHUB_FARM_FARM_HOUSE_COSTS,
        'farmDroneCosts' => HBHUB_FARM_FARM_DRONE_COSTS,
        'farmDroneMore' => HBHUB_FARM_FARM_DRONE_MORE,
        'farmKeeps' => HBHUB_FARM_FARM_KEEPS,
        'farmLeastMost' => HBHUB_FARM_FARM_LEAST_MOST,
        'hotSeed' => HBHUB_FARM_HOT_SEED,
        'hotBonus' => HBHUB_FARM_HOT_BONUS,
        'goldenWait' => HBHUB_FARM_GOLDEN_WAIT,
        'goldenMs' => HBHUB_FARM_GOLDEN_MS,
        'goldenNightMs' => HBHUB_FARM_GOLDEN_NIGHT_MS,
        'goldenWorthMs' => HBHUB_FARM_GOLDEN_WORTH_MS,
        'incomeMs' => HBHUB_FARM_INCOME_MS,
        'goldenLeast' => HBHUB_FARM_GOLDEN_LEAST,
        'goldenKinds' => HBHUB_FARM_GOLDEN_KINDS,
        'goldenGrowth' => HBHUB_FARM_GOLDEN_GROWTH,
        'goldenGrowthMs' => HBHUB_FARM_GOLDEN_GROWTH_MS,
        'goldenPriceBonus' => HBHUB_FARM_GOLDEN_PRICE_BONUS,
        'goldenPriceMs' => HBHUB_FARM_GOLDEN_PRICE_MS,
        'goldenAwayMs' => HBHUB_FARM_GOLDEN_AWAY_MS,
        'crowWait' => HBHUB_FARM_CROW_WAIT,
        'crowMs' => HBHUB_FARM_CROW_MS,
        'moleWait' => HBHUB_FARM_MOLE_WAIT,
        'moleMs' => HBHUB_FARM_MOLE_MS,
        'crowShare' => HBHUB_FARM_CROW_SHARE,
        'crowLeast' => HBHUB_FARM_CROW_LEAST,
        'crowFirstMs' => HBHUB_FARM_CROW_FIRST_MS,
        'crowAwayMs' => HBHUB_FARM_CROW_AWAY_MS,
        'sickChance' => HBHUB_FARM_SICK_CHANCE,
        'sickSpreadMs' => HBHUB_FARM_SICK_SPREAD_MS,
        'sickSpread' => HBHUB_FARM_SICK_SPREAD,
        'sickJump' => HBHUB_FARM_SICK_JUMP,
        'sickAwayMs' => HBHUB_FARM_SICK_AWAY_MS,
        'vineChapter' => HBHUB_FARM_VINE_CHAPTER,
        'vineFirstMs' => HBHUB_FARM_VINE_FIRST_MS,
        'vineWaves' => HBHUB_FARM_VINE_WAVES,
        'vineCalmMs' => HBHUB_FARM_VINE_CALM_MS,
        'vineMs' => HBHUB_FARM_VINE_MS,
        'vinePace' => HBHUB_FARM_VINE_PACE,
        'vinePart' => HBHUB_FARM_VINE_PART,
        'vineLeast' => HBHUB_FARM_VINE_LEAST,
        'vineMost' => HBHUB_FARM_VINE_MOST,
        'vineShutMs' => HBHUB_FARM_VINE_SHUT_MS,
        'vineApart' => HBHUB_FARM_VINE_APART,
        'vineStem' => HBHUB_FARM_VINE_STEM,
        'vineHeartHits' => HBHUB_FARM_VINE_HEART_HITS,
        'vineHeartShutMs' => HBHUB_FARM_VINE_HEART_SHUT_MS,
        'vineLash' => HBHUB_FARM_VINE_LASH,
        'vineHeartLash' => HBHUB_FARM_VINE_HEART_LASH,
        'vineBurst' => HBHUB_FARM_VINE_BURST,
        'vineCalls' => HBHUB_FARM_VINE_CALLS,
        'vineCalled' => HBHUB_FARM_VINE_CALLED,
        'vineAwayMs' => HBHUB_FARM_VINE_AWAY_MS,
        'vineBackMs' => HBHUB_FARM_VINE_BACK_MS,
        'vineFenceCost' => HBHUB_FARM_VINE_FENCE_COST,
        'vineFenceHolds' => HBHUB_FARM_VINE_FENCE_HOLDS,
        'fibre' => HBHUB_FARM_FIBRE,
        'vineFenceFibre' => HBHUB_FARM_VINE_FENCE_FIBRE,
        'vineSpray' => HBHUB_FARM_VINE_SPRAY,
        'vineSprayShut' => HBHUB_FARM_VINE_SPRAY_SHUT,
        'vineTricks' => HBHUB_FARM_VINE_TRICKS,
        'vineNight' => HBHUB_FARM_VINE_NIGHT,
        'vineLinkMs' => HBHUB_FARM_VINE_LINK_MS,
        'vineAgain' => HBHUB_FARM_VINE_AGAIN,
        'vineFeeder' => HBHUB_FARM_VINE_FEEDER,
        'vineRain' => HBHUB_FARM_VINE_RAIN,
        'vineGenes' => HBHUB_FARM_VINE_GENES,
        'vineGenesMost' => HBHUB_FARM_VINE_GENES_MOST,
        'vineStory' => HBHUB_FARM_VINE_STORY,
        'vineNotes' => HBHUB_FARM_VINE_NOTES,
        'crowScare' => HBHUB_FARM_CROW_SCARE,
        'scarecrowRange' => HBHUB_FARM_SCARECROW_RANGE,
        'scarecrowStops' => HBHUB_FARM_SCARECROW_STOPS,
        'placed' => HBHUB_FARM_PLACED,
        'wide' => HBHUB_FARM_WIDE,
        'outdoors' => HBHUB_FARM_OUTDOORS,
        'tapMs' => HBHUB_FARM_TAP_MS,
        'dragMs' => HBHUB_FARM_DRAG_MS,
        'tapBurstMs' => HBHUB_FARM_TAP_BURST_MS,
        'playedGapMs' => HBHUB_FARM_PLAYED_GAP_MS,
        'saveSeconds' => HBHUB_FARM_SAVE_SECONDS,
        'maxMoves' => HBHUB_FARM_MAX_MOVES,
    ];
}

/**
 * Which rules the game has right now: another text whenever its numbers or farmRules.js change. The page has the one from
 * when it was opened, and save.php answers with the one now, so a page that's still open from before an update finds out
 * and loads again (farm.js) instead of going on with a game its old rules can't read.
 */
function hbHubFarmRulesId(): string
{
    return md5(json_encode(hbHubFarmConfig()) . filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/games/unit-01/farmRules.js'));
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
    return ['tilled' => false, 'sprinkler' => false, 'giantSprinkler' => 0, 'scarecrow' => false, 'panel' => false, 'turbine' => 0, 'wetUntil' => 0, 'crop' => null, 'grown' => 0, 'at' => 0, 'left' => 0, 'fed' => null, 'replant' => null, 'refeed' => null, 'planCrop' => null, 'planFed' => null, 'avoid' => [], 'weeds' => HBHUB_FARM_NO_WEEDS, 'weedsAt' => 0, 'sick' => false, 'dying' => 0, 'residue' => false, 'dna' => null, 'spreads' => 0, 'late' => 0];
}

/**
 * How many of that thing in the shop have been bought.
 */
function hbHubFarmHas(array $state, string $id): int
{
    return $state['bought'][$id] ?? 0;
}

/**
 * Whether the android has that on: one of HBHUB_FARM_ANDROID_WEAR.
 */
function hbHubFarmWears(array $state, string $what): bool
{
    return !in_array($what, $state['off'], true) && ($what === 'light' || hbHubFarmHas($state, $what) > 0);
}

// ----- Free play (see that in farmRules.js, and HBHUB_FARM_MODES)

function hbHubFarmIsFree(array $state): bool
{
    return $state['mode'] === 'free';
}

/**
 * Whether that part of the tree isn't in the game: what's for the vines, in Free play.
 */
function hbHubFarmIsGone(array $state, string $id): bool
{
    return hbHubFarmIsFree($state) && HBHUB_FARM_TREE[$id]['chapter'] === HBHUB_FARM_VINE_CHAPTER;
}

/**
 * Gives a farm in Free play all it has from the start. Also each time it's loaded, so it gets what an update adds: it's always past the last chapter,
 * however many there are.
 */
function hbHubFarmFreePlay(array &$state): void
{
    $state['chapterSeen'] = count(HBHUB_FARM_CHAPTERS);
    $state['chapter'] = $state['chapterSeen'] + 1;
    $state['shown'] = HBHUB_FARM_SHOWN;
    foreach (HBHUB_FARM_TREE as $id => $node) {
        if (isset($node['cost']) && !hbHubFarmIsGone($state, $id)) {
            $state['opened'][$id] ??= 0;
        }
    }
    foreach (HBHUB_FARM_FREE_START as $id) {
        $state['bought'][$id] ??= 1;
    }
}

// ----- What a new player is shown (see that in farmRules.js, and HBHUB_FARM_SHOWN)

function hbHubFarmIsShown(array $state, string $what): bool
{
    return in_array($what, $state['shown'], true);
}

/**
 * From now on the player has that, and it can happen.
 */
function hbHubFarmShow(array &$state, string $what): void
{
    if (hbHubFarmIsShown($state, $what)) {
        return;
    }
    $state['shown'][] = $what;
    if (($what === 'crow' || $what === 'mole') && $state['crow'] === null && $state['mole'] === null) {
        $state['crowAt'] = $state['time']; // the first one comes right away
    } elseif ($what === 'golden') {
        $state['goldenAt'] = $state['time']; // and so does the first golden crop, as he has just said it's there
    } elseif ($what === 'weather') {
        hbHubFarmWeatherTurn($state);
    }
}

/**
 * Until when the rain that's falling now keeps a tile wet, or 0 without any (see "Weather" in farmRules.js).
 */
function hbHubFarmRainWet(array $state): int
{
    $isRain = hbHubFarmIsShown($state, 'weather') && $state['weatherAt'] > $state['time'] && hbHubFarmWeatherOf($state['time']) === 'rain';
    return $isRain ? hbHubFarmDryAt(hbHubFarmWeatherEnd($state['time']), HBHUB_FARM_WATER_MS) : 0;
}

/**
 * Makes the tiles that are part of the patch now. In the rain they're as wet as the others.
 */
function hbHubFarmOpenTiles(array &$state): void
{
    [$cols, $rows] = HBHUB_FARM_SIZES[hbHubFarmHas($state, 'land')];
    $wet = hbHubFarmRainWet($state);
    for ($row = 0; $row < $rows; $row++) {
        for ($col = 0; $col < $cols; $col++) {
            $state['tiles'][$row * HBHUB_FARM_STRIDE + $col] ??= array_replace(hbHubFarmNewTile(), ['wetUntil' => $wet]);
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
 * Whether one of the 8 tiles around tile $i has a sprinkler, or a giant one reaches it.
 */
function hbHubFarmSprinkled(array $state, int $i): bool
{
    $col = $i % HBHUB_FARM_STRIDE;
    $row = intdiv($i, HBHUB_FARM_STRIDE);
    [$left, $right, $bottom] = [max(0, $col - 1), min(HBHUB_FARM_STRIDE - 1, $col + 1), min(HBHUB_FARM_STRIDE - 1, $row + 1)];
    $tiles = $state['tiles'];
    for ($other = max(0, $row - 1); $other <= $bottom; $other++) {
        for ($n = $other * HBHUB_FARM_STRIDE + $left; $n <= $other * HBHUB_FARM_STRIDE + $right; $n++) {
            if ($n !== $i && ($tiles[$n]['sprinkler'] ?? false)) {
                return true;
            }
        }
    }
    return hbHubFarmGiantSprinkled($state, $i);
}

/**
 * Whether a giant sprinkler reaches tile $i: it waters the 8x8 tiles with itself in the middle, but not the four in the
 * corners. As it's 2x2, looking at every second tile finds each one that's close enough once. The tiles furthest out to a
 * corner only find one that has tile $i in its own corner when it's the part of it closest to tile $i.
 */
function hbHubFarmGiantSprinkled(array $state, int $i): bool
{
    if (hbHubFarmHas($state, 'giantSprinkler') === 0) {
        return false;
    }
    $col = $i % HBHUB_FARM_STRIDE;
    $row = intdiv($i, HBHUB_FARM_STRIDE);
    $tiles = $state['tiles'];
    $isCut = $state['vines']['on'] !== []; // then one of them can have a vine on some of its tiles, and doesn't work
    foreach ([-3, -1, 1, 3] as $rows) {
        foreach ([-3, -1, 1, 3] as $cols) {
            if ($col + $cols < 0 || $col + $cols >= HBHUB_FARM_STRIDE) {
                continue;
            }
            $part = $tiles[($row + $rows) * HBHUB_FARM_STRIDE + $col + $cols]['giantSprinkler'] ?? 0;
            if ($part === 0) {
                continue;
            }
            $closest = ($rows < 0 ? 3 : 1) + ($cols < 0 ? 1 : 0);
            if (($rows * $cols % 9 !== 0 || $part !== $closest) && !($isCut && hbHubFarmIsTangled($state, ($row + $rows) * HBHUB_FARM_STRIDE + $col + $cols))) {
                return true;
            }
        }
    }
    return false;
}

/**
 * Whether vines are on some of the tiles of the giant sprinkler on tile $i (see "The vines").
 */
function hbHubFarmIsTangled(array $state, int $i): bool
{
    return array_any(hbHubFarmUnder($state, hbHubFarmCornerOf($state, $i), 'giantSprinkler'), static fn (int $n): bool => isset($state['tiles'][$n]['vine']));
}

/**
 * Whether something that's put down (HBHUB_FARM_PLACED) stands on that tile, or a vine is on it.
 */
function hbHubFarmIsTaken(array $tile): bool
{
    return $tile['sprinkler'] || $tile['scarecrow'] || $tile['giantSprinkler'] > 0 || $tile['panel'] || $tile['turbine'] > 0 || isset($tile['vine']);
}

/**
 * The tiles it ($id, one of HBHUB_FARM_PLACED) stands on with tile $i as its top left one: just that one, or the
 * four of a wide one (HBHUB_FARM_WIDE). -1 for one outside the patch.
 */
function hbHubFarmUnder(array $state, int $i, string $id): array
{
    $spots = in_array($id, HBHUB_FARM_WIDE, true) ? [[0, 0], [1, 0], [0, 1], [1, 1]] : [[0, 0]];
    return array_map(static fn (array $spot): int => hbHubFarmBeside($state, $i, $spot[0], $spot[1]), $spots);
}

/**
 * Whether there's nothing in the way for it there.
 */
function hbHubFarmHasRoom(array $state, int $i, string $id): bool
{
    foreach (hbHubFarmUnder($state, $i, $id) as $n) {
        if ($n === -1 || hbHubFarmIsTaken($state['tiles'][$n]) || $state['tiles'][$n]['crop'] !== null) {
            return false;
        }
    }
    return true;
}

/**
 * The top left tile of the giant sprinkler or the wind turbine on tile $i, or tile $i itself without one.
 */
function hbHubFarmCornerOf(array $state, int $i): int
{
    $part = max(0, $state['tiles'][$i]['giantSprinkler'] - 1, $state['tiles'][$i]['turbine'] - 1);
    return $i - $part % 2 - intdiv($part, 2) * HBHUB_FARM_STRIDE;
}

/**
 * How many of that thing to put down ($id, one of HBHUB_FARM_PLACED) have been bought but not put down. The ones
 * under the vines are.
 */
function hbHubFarmSpare(array $state, string $id): int
{
    return hbHubFarmHas($state, $id) - count(array_filter($state['tiles'], static fn (?array $tile): bool => (int) ($tile[$id] ?? 0) === 1)) // true, or a wide one's first tile
        - count(array_filter($state['vines']['on'], static fn (int $i): bool => (int) $state['tiles'][$i]['vine']['under'][$id] === 1));
}

// ----- Growing (see "Growing" in farmRules.js)

/**
 * What the fertilizer on that tile does of that kind (speed, wet, more...): 0 without one, or when it does something else.
 */
function hbHubFarmFed(array $tile, string $does): int
{
    return $tile['fed'] === null ? 0 : (int) (HBHUB_FARM_FERTILISERS[$tile['fed']][$does] ?? 0);
}

/**
 * How far the crop on that tile has to grow to be ripe: further with Purge Powder left in the soil.
 */
function hbHubFarmNeeds(array $tile): int
{
    $crop = HBHUB_FARM_CROPS[$tile['crop']];
    $time = isset($crop['regrow']) && $tile['left'] < $crop['times'] ? $crop['regrow'] : $crop['grow'];
    if (isset($tile['dna']['regrown']) && !isset($crop['regrow'])) $time = intdiv($time * HBHUB_FARM_WILD_ROOTS_GROW, 1000);
    $needed = intdiv(2 * $time * (100 - hbHubFarmGene($tile, 'speed')), 100);
    return $tile['residue'] ? intdiv($needed * (1000 + HBHUB_FARM_RESIDUE_SLOW), 1000) : $needed;
}

/**
 * When the crop on tile $i isn't wet any more.
 */
function hbHubFarmWetEnd(array $state, int $i): int
{
    $tile = $state['tiles'][$i];
    return isset(HBHUB_FARM_CROPS[$tile['crop']]['noWater']) || hbHubFarmFed($tile, 'wet') || ($state['greenhouses'] !== [] && hbHubFarmRoofOf($state, $i) === HBHUB_FARM_LAMPS) || hbHubFarmSprinkled($state, $i) ? HBHUB_FARM_NEVER : $tile['wetUntil'] + hbHubFarmGene($tile, 'weather');
}

// ----- The DNA Lab (see "The DNA Lab" in farmRules.js and HBHUB_FARM_GENES)

/**
 * What the genes of the crop on that tile give of that kind: its level times what each gives, 0 for a plain crop.
 */
function hbHubFarmGene(array $tile, string $id): int
{
    return ($tile['dna']['genes'][$id] ?? 0) * HBHUB_FARM_GENES[$id]['gives'];
}

/**
 * Whether what's on that tile is dead: it's sick, or it has wilted. It doesn't grow and can't be harvested.
 */
function hbHubFarmIsDead(array $tile): bool
{
    return $tile['sick'] || hbHubFarmIsWilted($tile);
}

/**
 * Whether what's on that tile is a crop that has wilted, and isn't sick: it failed, or Purge Powder killed it, also while
 * it's still dying of that (hbHubFarmIsDying()).
 */
function hbHubFarmIsWilted(array $tile): bool
{
    return !$tile['sick'] && $tile['crop'] !== null && ($tile['dying'] > 0 || ($tile['dna']['failed'] ?? null) === 'wilted');
}

/**
 * Whether Purge Powder is still working on that tile at that time (see "Sickness"), with a crop on it or not.
 */
function hbHubFarmIsDying(array $tile, int $at): bool
{
    return $tile['dying'] > $at;
}

/**
 * What the DNA Lab is researching now, ['gene', 'doneAt'], or null.
 */
function hbHubFarmInResearch(array $state): ?array
{
    return ($state['researching']['doneAt'] ?? 0) > $state['time'] ? $state['researching'] : null;
}

/**
 * How many levels of that gene the player has researched, which is the highest a new strain can have. The one being
 * researched is in the save's number, but doesn't count yet.
 */
function hbHubFarmResearched(array $state, string $gene): int
{
    return ($state['researched'][$gene] ?? 0) - ((hbHubFarmInResearch($state)['gene'] ?? null) === $gene ? 1 : 0);
}

/**
 * How many levels the player has researched of all the genes.
 */
function hbHubFarmResearchedLevels(array $state): int
{
    return array_sum($state['researched']) - (hbHubFarmInResearch($state) === null ? 0 : 1);
}

/**
 * What the next level of that gene costs to research: ['coins', 'crops', 'fertilisers' (left out when it takes none)], or
 * null when there are no more.
 */
function hbHubFarmResearchCost(array $state, string $gene): ?array
{
    return HBHUB_FARM_GENES[$gene]['research'][hbHubFarmResearched($state, $gene)] ?? null;
}

/**
 * How long the next level of that gene takes to research, or the one being researched, in ms.
 */
function hbHubFarmResearchMs(array $state, string $gene): int
{
    return HBHUB_FARM_RESEARCH_MS[hbHubFarmResearched($state, $gene)];
}

/**
 * How many points those genes use.
 */
function hbHubFarmGenePoints(array $genes): int
{
    $points = 0;
    foreach (HBHUB_FARM_GENES as $id => $gene) {
        $points += ($genes[$id] ?? 0) * $gene['points'];
    }
    return $points;
}

/**
 * The chance in percent that a seed with those genes fails.
 */
function hbHubFarmStrainRisk(array $genes): int
{
    $risk = HBHUB_FARM_RISK_BASE;
    foreach (HBHUB_FARM_GENES as $id => $gene) {
        $risk += ($genes[$id] ?? 0) * $gene['risk'];
    }
    return max(HBHUB_FARM_RISK_LEAST, $risk);
}

/**
 * What one seed of that crop with those genes costs: more for each point than for the one before, more for a crop that's
 * worth more, and at least a coin for each.
 */
function hbHubFarmStrainPrice(string $crop, array $genes): int
{
    ['seed' => $seed, 'sells' => $sells, 'count' => [$least, $most]] = HBHUB_FARM_CROPS[$crop];
    $points = hbHubFarmGenePoints($genes);
    $worth = $sells * intdiv($least + $most, 2) * (1 + (HBHUB_FARM_CROPS[$crop]['times'] ?? 0)); // of all it gives before it's gone
    return $seed + max($points, intdiv($worth * (HBHUB_FARM_GENE_PRICE[0] * $points + HBHUB_FARM_GENE_PRICE[1] * $points * $points) + 999, 1000));
}

/**
 * What it costs to make a strain with those genes.
 */
function hbHubFarmMakeCost(array $genes): int
{
    return HBHUB_FARM_MAKE_COST[0] + HBHUB_FARM_MAKE_COST[1] * hbHubFarmGenePoints($genes) ** 2;
}

/**
 * How long it takes to make a strain with those genes, in ms.
 */
function hbHubFarmMakeMs(array $genes): int
{
    return HBHUB_FARM_MAKE_MS[0] + HBHUB_FARM_MAKE_MS[1] * hbHubFarmGenePoints($genes) ** 2;
}

/**
 * The strain the DNA Lab is making now, or null.
 */
function hbHubFarmInLab(array $state): ?array
{
    return array_find($state['strains'], static fn (array $one): bool => $one['madeAt'] > $state['time']);
}

/**
 * The player's strain with that id, or null.
 */
function hbHubFarmStrain(array $state, mixed $id): ?array
{
    return array_find($state['strains'], static fn (array $one): bool => $one['id'] === $id);
}

/**
 * What that seed is, a crop's or a strain's: ['crop', 'genes' (null for a plain one), 'price'], or null when the player
 * can't have it. Also a strain that's still being made, which has no seeds to buy yet (hbHubFarmIsMade()).
 */
function hbHubFarmSeedOf(array $state, mixed $id): ?array
{
    if (is_string($id) && isset(HBHUB_FARM_CROPS[$id])) {
        return hbHubFarmIsUnlocked($state, $id) ? ['crop' => $id, 'genes' => null, 'price' => HBHUB_FARM_CROPS[$id]['seed']] : null;
    }
    $strain = hbHubFarmStrain($state, $id);
    return $strain === null ? null : ['crop' => $strain['crop'], 'genes' => $strain['genes'], 'price' => hbHubFarmStrainPrice($strain['crop'], $strain['genes'])];
}

/**
 * Whether the DNA Lab isn't still making that seed. A plain crop's are always made.
 */
function hbHubFarmIsMade(array $state, string $id): bool
{
    return (hbHubFarmStrain($state, $id)['madeAt'] ?? 0) <= $state['time'];
}

/**
 * Plants one of the player's seeds on tile $i, and draws whether it will fail when it's a strain's.
 */
function hbHubFarmSow(array &$state, int $i, string $id): void
{
    ['crop' => $crop, 'genes' => $genes] = hbHubFarmSeedOf($state, $id);
    $luck = $state['sown'];
    $state['seeds'][$id]--;
    $state['tiles'][$i]['dna'] = $genes === null ? null : ['genes' => $genes, 'fails' => null, 'failsAt' => 0, 'failed' => null, 'titan' => false];
    hbHubFarmSetCrop($state, $i, $crop, HBHUB_FARM_CROPS[$crop]['times'] ?? 0);
    if (isset(HBHUB_FARM_CROPS[$crop]['spreads'])) {
        $state['tiles'][$i]['spreads'] = HBHUB_FARM_CROPS[$crop]['spreads'];
        $state['berryAt'] = $state['berryAt'] ?: $state['time'] + HBHUB_FARM_BERRY_MS;
    }
    if ($genes === null) {
        return;
    }
    if (hbHubFarmRoll($state['seed'], $luck, HBHUB_FARM_SALT_FAILS, 100) >= hbHubFarmStrainRisk($genes)) {
        $state['tiles'][$i]['dna']['titan'] = hbHubFarmRoll($state['seed'], $luck, HBHUB_FARM_SALT_TITAN, 100) < hbHubFarmGene($state['tiles'][$i], 'titan');
        return;
    }
    [$least, $most] = HBHUB_FARM_FAIL_WHEN;
    $roll = hbHubFarmRoll($state['seed'], $luck, HBHUB_FARM_SALT_FAIL_KIND, 100);
    foreach (HBHUB_FARM_FAIL_KINDS as $kind => $chance) {
        $roll -= $chance;
        if ($roll < 0) {
            break;
        }
    }
    $at = $state['time'] + intdiv(intdiv(hbHubFarmNeeds($state['tiles'][$i]), 2) * ($least + hbHubFarmRoll($state['seed'], $luck, HBHUB_FARM_SALT_FAIL_WHEN, $most - $least + 1)), 1000);
    $state['tiles'][$i]['dna']['fails'] = $kind;
    $state['tiles'][$i]['dna']['failsAt'] = $at;
    $state['failsAt'] = $state['failsAt'] === 0 ? $at : min($state['failsAt'], $at);
}

/**
 * At the state's failsAt: the crops that fail now do, and failsAt moves on to the next one.
 */
function hbHubFarmFailBy(array &$state): void
{
    $next = 0;
    foreach (array_keys($state['tiles']) as $i) {
        $dna = $state['tiles'][$i]['dna'] ?? null;
        if ($dna === null || $dna['fails'] === null) {
            continue;
        }
        if ($dna['failsAt'] > $state['time']) {
            $next = $next === 0 ? $dna['failsAt'] : min($next, $dna['failsAt']);
            continue;
        }
        $state['tiles'][$i]['dna']['fails'] = null;
        if (!hbHubFarmIsDead($state['tiles'][$i]) && !hbHubFarmIsRipe($state, $i, $state['time'])) {
            hbHubFarmFail($state, $i, $dna['fails']);
        }
    }
    $state['failsAt'] = $next;
}

/**
 * The crop on tile $i fails that way now.
 */
function hbHubFarmFail(array &$state, int $i, string $kind): void
{
    $resists = $kind === 'sick' && hbHubFarmRoll($state['seed'], $state['sickRolls']++, HBHUB_FARM_SALT_RESIST, 100) < hbHubFarmGene($state['tiles'][$i], 'health');
    $what = $resists ? 'wilted' : $kind;
    hbHubFarmSettle($state, $i);
    $state['tiles'][$i]['dna']['failed'] = $what;
    $state['failures'][$what]++;
    if ($what === 'sick') {
        hbHubFarmSicken($state, $i);
        hbHubFarmCallPurge($state);
    } elseif ($what === 'wilted') {
        foreach ($state['drones'] as $n => $drone) {
            if (HBHUB_FARM_DRONES[$drone['kind']]['clears'] ?? false) {
                hbHubFarmWake($state, $n, $state['time'] + 1); // it's work for them now
            }
        }
    }
    if ($what !== 'wild') {
        return;
    }
    foreach ([-1, 0, 1] as $rows) {
        foreach ([-1, 0, 1] as $cols) {
            $n = hbHubFarmBeside($state, $i, $cols, $rows);
            if ($n === -1 || $state['tiles'][$n]['crop'] === null || hbHubFarmIsDead($state['tiles'][$n]) || hbHubFarmHasWeeds($state, $n, $state['time'])) {
                continue;
            }
            hbHubFarmSettle($state, $n);
            $state['tiles'][$n]['weeds'] = HBHUB_FARM_SURE_WEEDS;
            $state['tiles'][$n]['weedsAt'] = $state['time'];
        }
    }
    foreach (array_keys($state['drones']) as $n) {
        hbHubFarmWake($state, $n, $state['time'] + 1); // there are weeds to pull now
    }
}

// ----- Weeds (see "Weeds" in farmRules.js)

/**
 * Whether weeds come up around the crop on that tile, now or later.
 */
function hbHubFarmWeedsDue(array $tile): bool
{
    return $tile['crop'] !== null && !hbHubFarmIsDead($tile)
        && $tile['weeds'] < intdiv(HBHUB_FARM_WEEDS[$tile['fed'] === null ? 0 : 1] * (100 - hbHubFarmGene($tile, 'weeds')), 100);
}

/**
 * The number that a crop that starts growing now gets for its weeds: by luck, or for someone new when it's time for the lesson.
 */
function hbHubFarmWeedsRoll(array $state): int
{
    if (hbHubFarmIsShown($state, 'weeds')) {
        return hbHubFarmRoll($state['seed'], $state['sown'], HBHUB_FARM_SALT_WEEDS, 100);
    }
    $isLesson = hbHubFarmIsShown($state, 'progress') && $state['harvests'] >= HBHUB_FARM_WEEDS_FIRST
        && (hbHubFarmHas($state, 'weeder') > 0 || !hbHubFarmIsShown($state, 'shovel'));
    return $isLesson && !array_any($state['tiles'], static fn (?array $tile): bool => $tile !== null && hbHubFarmWeedsDue($tile))
        ? HBHUB_FARM_SURE_WEEDS : HBHUB_FARM_NO_WEEDS; // on one crop at a time
}

/**
 * Whether there are weeds on tile $i at that time.
 */
function hbHubFarmHasWeeds(array $state, int $i, int $at): bool
{
    return hbHubFarmWeedsDue($state['tiles'][$i]) && $at >= $state['tiles'][$i]['weedsAt'];
}

/**
 * Until when the crop on tile $i grows as a wet one: until the soil dries, or the weeds come up.
 */
function hbHubFarmWetGrowthEnd(array $state, int $i): int
{
    $wet = hbHubFarmWetEnd($state, $i);
    return hbHubFarmWeedsDue($state['tiles'][$i]) ? min($wet, $state['tiles'][$i]['weedsAt']) : $wet;
}

/**
 * How many ms of the time from one moment to another the sun is down. It stops counting once it has got to $most.
 */
function hbHubFarmNightMs(int $from, int $to, int $most): int
{
    $ms = 0;
    for ($at = $from; $at < $to && $ms < $most; $at = $turn) {
        $turn = min($to, hbHubFarmSunTurn($at));
        $ms += hbHubFarmIsDay($at) ? 0 : $turn - $at;
    }
    return $ms;
}

/**
 * Whether a crop is asleep at that time, as it only grows at night (`night` in HBHUB_FARM_CROPS).
 */
function hbHubFarmIsAsleep(string $crop, int $at): bool
{
    return isset(HBHUB_FARM_CROPS[$crop]['night']) && hbHubFarmIsDay($at);
}

/**
 * How far the crop on tile $i is at that time, up to hbHubFarmNeeds(). A sick or wilted one has stopped, and so has one that
 * stands still in the wrong light.
 */
function hbHubFarmGrownAt(array $state, int $i, int $at): int
{
    $tile = $state['tiles'][$i];
    $roof = hbHubFarmRoofOf($state, $i);
    if (hbHubFarmIsDead($tile) || hbHubFarmStandsStill($tile['crop'], $roof)) {
        return $tile['grown'];
    }
    // How much of the time since tile.at was before the crop stopped growing as a wet one, before the growth boost ended
    // and before the sun went in. For a crop that sleeps by day only the nights count
    $long = $at - $tile['at'];
    $wet = max(0, min($at, hbHubFarmWetGrowthEnd($state, $i)) - $tile['at']);
    $boost = max(0, min($at, $state['growthUntil']) - $tile['at']);
    $sun = max(0, min($at, hbHubFarmSunFor($state, $roof)) - $tile['at']);
    if (isset(HBHUB_FARM_CROPS[$tile['crop']]['night'])) {
        $needs = hbHubFarmNeeds($tile);
        [$long, $wet, $boost, $sun] = array_map(static fn (int $ms): int => hbHubFarmNightMs($tile['at'], $tile['at'] + $ms, $needs), [$long, $wet, $boost, $sun]);
    }
    $grown = $tile['grown'] + (1 + hbHubFarmFed($tile, 'speed')) * $long + $wet + HBHUB_FARM_GROWTH_EXTRA * $boost + HBHUB_FARM_SUN_SPEED * $sun;
    return min(hbHubFarmNeeds($tile), $grown);
}

/**
 * The first ms the crop on tile $i is ripe, if nothing changes until then: never for a sick or wilted one, or one that
 * stands still before it's ripe. $wet: hbHubFarmWetGrowthEnd(), when it's known already.
 */
function hbHubFarmRipeAt(array $state, int $i, ?int $wet = null): int
{
    $tile = $state['tiles'][$i];
    if ($tile['crop'] === null || hbHubFarmIsDead($tile)) { // no crop: a giant's tile with a vine on it
        return HBHUB_FARM_NEVER;
    }
    $roof = $state['greenhouses'] === [] ? HBHUB_FARM_OPEN : hbHubFarmRoofOf($state, $i); // not even asked without any: this runs for thousands of tiles
    $left = hbHubFarmNeeds($tile) - $tile['grown'];
    if ($left > 0 && isset(HBHUB_FARM_CROPS[$tile['crop']][$roof === HBHUB_FARM_LAMPS ? 'night' : 'glass'])) { // hbHubFarmStandsStill()
        return HBHUB_FARM_NEVER;
    }
    $wet ??= hbHubFarmWetGrowthEnd($state, $i);
    $boost = $state['growthUntil'];
    $sun = $roof === HBHUB_FARM_OPEN ? $state['sunUntil'] : hbHubFarmSunFor($state, $roof);
    $at = $tile['at'];
    $base = 1 + hbHubFarmFed($tile, 'speed');
    $sleeps = isset(HBHUB_FARM_CROPS[$tile['crop']]['night']);
    while ($left > 0) {
        if ($sleeps && hbHubFarmIsDay($at)) {
            $at = hbHubFarmSunTurn($at); // nothing happens until the sun is down
        }
        $speed = $base + ($at < $wet ? 1 : 0) + ($at < $boost ? HBHUB_FARM_GROWTH_EXTRA : 0) + ($at < $sun ? HBHUB_FARM_SUN_SPEED : 0);
        $next = min($at < $wet ? $wet : HBHUB_FARM_NEVER, $at < $boost ? $boost : HBHUB_FARM_NEVER, $at < $sun ? $sun : HBHUB_FARM_NEVER, $sleeps ? hbHubFarmSunTurn($at) : HBHUB_FARM_NEVER);
        if ($left <= $speed * ($next - $at)) {
            return $at + intdiv($left + $speed - 1, $speed);
        }
        $left -= $speed * ($next - $at);
        $at = $next;
    }
    return $at;
}

/**
 * Whether tile $i is wet at that time: watered, with fertilizer that keeps it wet, in a greenhouse with power or next to a sprinkler.
 */
function hbHubFarmIsWet(array $state, int $i, int $at): bool
{
    return $state['tiles'][$i]['wetUntil'] > $at || hbHubFarmFed($state['tiles'][$i], 'wet') > 0 || hbHubFarmRoofOf($state, $i) === HBHUB_FARM_LAMPS || hbHubFarmSprinkled($state, $i);
}

function hbHubFarmIsRipe(array $state, int $i, int $at): bool
{
    return $state['tiles'][$i]['crop'] !== null && !hbHubFarmIsDead($state['tiles'][$i]) && hbHubFarmGrownAt($state, $i, $at) >= hbHubFarmNeeds($state['tiles'][$i]);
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

/**
 * A new crop on the tile, or none. A crop rolls for its weeds. One that grows back keeps its genes and how it failed, but
 * hasn't got anything to fail with any more, and isn't a giant. A mole that was digging there has nothing left to dig up, and
 * goes. hbHubFarmSow() is what plants a seed.
 */
function hbHubFarmSetCrop(array &$state, int $i, ?string $crop, int $left): void
{
    if (($state['mole']['tile'] ?? null) === $i) {
        hbHubFarmNextCrow($state, $state['time']);
    }
    $state['tiles'][$i] = ['crop' => $crop, 'left' => $left, 'grown' => 0, 'at' => $state['time'], 'weeds' => HBHUB_FARM_NO_WEEDS, 'weedsAt' => 0, 'dying' => 0, 'spreads' => 0, 'late' => 0]
        + $state['tiles'][$i];
    if ($state['tiles'][$i]['dna'] !== null) {
        $state['tiles'][$i]['dna']['fails'] = null;
        $state['tiles'][$i]['dna']['titan'] = false;
    }
    if ($crop === null) {
        $state['tiles'][$i]['dna'] = null;
        return;
    }
    $state['tiles'][$i]['weeds'] = hbHubFarmWeedsRoll($state);
    $state['tiles'][$i]['weedsAt'] = $state['time'] + intdiv(intdiv(hbHubFarmNeeds($state['tiles'][$i]), 2) * HBHUB_FARM_WEEDS_AFTER, 1000);
    $state['sown']++;
}

// ----- Sickness (see "Sickness" in farmRules.js and HBHUB_FARM_SICK_CHANCE)

/**
 * Makes tile $i sick. A golden crop on it, or on the giant it's part of, is lost.
 */
function hbHubFarmSicken(array &$state, int $i): void
{
    if ($state['golden'] !== null && in_array($state['golden']['tile'], hbHubFarmGiantOf($state, $i) ?? [$i], true)) {
        hbHubFarmNextGolden($state, $state['time']);
    }
    hbHubFarmSettle($state, $i);
    $state['tiles'][$i]['sick'] = true;
    $state['sickened']++;
    if ($state['sickAt'] === 0) {
        $state['sickAt'] = $state['time'] + HBHUB_FARM_SICK_SPREAD_MS; // the first one
    }
}

/**
 * That chance of getting sick, for what's on that tile: less when its genes resist it.
 */
function hbHubFarmSickChance(array $tile, int $chance): int
{
    return intdiv($chance * (100 - hbHubFarmGene($tile, 'health')), 100);
}

/**
 * Fertilizer was just put on tile $i: when it was bad, it makes the tile sick.
 */
function hbHubFarmSpoil(array &$state, int $i): void
{
    if (hbHubFarmRoll($state['seed'], $state['sickRolls']++, HBHUB_FARM_SALT_BAD_FERTILISER, 1000) < hbHubFarmSickChance($state['tiles'][$i], HBHUB_FARM_SICK_CHANCE)) {
        hbHubFarmSicken($state, $i);
    }
}

/**
 * At the state's sickAt: each sick tile can make the crops right next to it sick, and then a random tile can get sick too.
 * The new ones wait for the next time.
 */
function hbHubFarmSpread(array &$state): void
{
    $sick = array_keys(array_filter($state['tiles'], static fn (?array $tile): bool => $tile !== null && $tile['sick']));
    foreach ($sick as $i) {
        foreach ([[1, 0], [-1, 0], [0, 1], [0, -1]] as [$cols, $rows]) {
            $n = hbHubFarmBeside($state, $i, $cols, $rows);
            if ($n === -1 || $state['tiles'][$n]['crop'] === null || hbHubFarmIsDead($state['tiles'][$n])) {
                continue;
            }
            if (hbHubFarmRoll($state['seed'], $state['sickRolls']++, HBHUB_FARM_SALT_SPREAD, 1000) < hbHubFarmSickChance($state['tiles'][$n], HBHUB_FARM_SICK_SPREAD)) {
                hbHubFarmSicken($state, $n);
            }
        }
    }
    $luck = $state['sickRolls']++;
    $well = array_keys(array_filter($state['tiles'], static fn (?array $tile): bool => $tile !== null && $tile['tilled'] && !hbHubFarmIsDead($tile) && !hbHubFarmIsDying($tile, $state['time'])));
    if ($well !== [] && hbHubFarmRoll($state['seed'], $luck, HBHUB_FARM_SALT_SICK_JUMP, 1000) < HBHUB_FARM_SICK_JUMP) {
        $n = $well[hbHubFarmRoll($state['seed'], $luck, HBHUB_FARM_SALT_SICK_JUMP_TILE, count($well))];
        if (hbHubFarmRoll($state['seed'], $luck, HBHUB_FARM_SALT_RESIST, 100) >= hbHubFarmGene($state['tiles'][$n], 'health')) {
            hbHubFarmSicken($state, $n);
        }
    }
    $state['sickAt'] = $state['time'] + HBHUB_FARM_SICK_SPREAD_MS;
    hbHubFarmCallPurge($state);
}

/**
 * Something got sick outside a move and a drone's turn, which wake the drones themselves: the ones that can purge it look
 * for it now.
 */
function hbHubFarmCallPurge(array &$state): void
{
    if (!hbHubFarmHasPurge($state)) {
        return;
    }
    foreach ($state['drones'] as $n => $drone) {
        if (in_array('k', HBHUB_FARM_DRONES[$drone['kind']]['jobs'], true)) {
            hbHubFarmWake($state, $n, $state['time'] + 1);
        }
    }
}

/**
 * Whether the player has any Purge Powder. It can only be bought with the Purge Tank, so that's all it takes.
 */
function hbHubFarmHasPurge(array $state): bool
{
    return ($state['fertilisers'][HBHUB_FARM_PURGE] ?? 0) > 0;
}

/**
 * The tiles Purge Powder on tile $i reaches: that one and the 8 around it, but not through the glass of a greenhouse. From
 * outside it doesn't get into one, and from inside it doesn't get out, or into the greenhouse next door.
 */
function hbHubFarmPurgeArea(array $state, int $i): array
{
    $house = hbHubFarmHouseOf($state, $i);
    $area = [];
    foreach ([-1, 0, 1] as $rows) {
        foreach ([-1, 0, 1] as $cols) {
            $n = hbHubFarmBeside($state, $i, $cols, $rows);
            if ($n !== -1 && hbHubFarmHouseOf($state, $n) === $house) {
                $area[] = $n;
            }
        }
    }
    return $area;
}

/**
 * A drone puts Purge Powder on tile $i: everything on it and the 8 tiles around it (hbHubFarmPurgeArea()) starts dying, also what's healthy (see
 * "Sickness" in farmRules.js). The fertilizer and the sickness are gone at once, and so is a golden crop on one of them or
 * on a giant that reaches in. What's dying or has wilted there already stays as it is. Soil with nothing on it stays
 * tilled, and so do sprinklers and scarecrows, and once it's cleared the drones plant and fertilize there again. All
 * of the soil has some of the powder left in it for the next crop. Vines on them are gone first, so what was under them
 * gets it as well, and a root or the heart there takes a hit (see "The vines").
 */
function hbHubFarmPurge(array &$state, int $i): void
{
    hbHubFarmBurn($state, $i);
    $area = array_values(array_filter(hbHubFarmPurgeArea($state, $i), static fn (int $n): bool => $state['tiles'][$n]['tilled']));
    $state['fertilisers'][HBHUB_FARM_PURGE]--;
    if ($state['golden'] !== null && array_intersect(hbHubFarmGiantOf($state, $state['golden']['tile']) ?? [$state['golden']['tile']], $area) !== []) {
        hbHubFarmNextGolden($state, $state['time']);
    }
    foreach ($area as $n) {
        hbHubFarmSettle($state, $n); // before the fertilizer goes, which changes how fast it grew
        $state['tiles'][$n]['fed'] = null;
        $state['tiles'][$n]['sick'] = false;
        if (!hbHubFarmIsWilted($state['tiles'][$n]) && !hbHubFarmIsDying($state['tiles'][$n], $state['time'])) {
            $state['tiles'][$n]['dying'] = $state['time'] + HBHUB_FARM_PURGE_MS;
        }
        if (!$state['tiles'][$n]['residue'] && $state['tiles'][$n]['crop'] !== null) {
            $state['tiles'][$n]['grown'] = intdiv($state['tiles'][$n]['grown'] * (1000 + HBHUB_FARM_RESIDUE_SLOW), 1000); // hbHubFarmNeeds() goes up as much, so what's dying looks as big as it was
        }
        $state['tiles'][$n]['residue'] = true;
    }
    if (!in_array(true, array_column($state['tiles'], 'sick'), true)) {
        $state['sickAt'] = 0; // that was the last of it
    }
}

// ----- The vines (see "The vines" in farmRules.js and HBHUB_FARM_VINE_CHAPTER)

/**
 * The most tiles the vines can cover: a quarter of the farm, with roots and all.
 */
function hbHubFarmVinesMost(array $state): int
{
    [$cols, $rows] = HBHUB_FARM_SIZES[hbHubFarmHas($state, 'land')];
    return min(HBHUB_FARM_VINE_MOST, max(HBHUB_FARM_VINE_LEAST, intdiv($cols * $rows, HBHUB_FARM_VINE_PART)));
}

/**
 * The tiles with a root on them, and the heart's first one.
 */
function hbHubFarmVineHeads(array $state): array
{
    return array_values(array_filter($state['vines']['on'], static fn (int $i): bool => $state['tiles'][$i]['vine']['root'] === $i));
}

/**
 * Whether other vines grow from the one on tile $i, or it feeds an armoured root, which makes it a stem.
 */
function hbHubFarmIsStem(array $state, int $i): bool
{
    return $state['tiles'][$i]['vine']['feeds'] || array_any($state['vines']['on'], static fn (int $n): bool => $state['tiles'][$n]['vine']['from'] === $i);
}

/**
 * The trick of the wave there is now (in HBHUB_FARM_VINE_TRICKS), or null when it has none.
 */
function hbHubFarmVineTrick(array $state): ?string
{
    return HBHUB_FARM_VINE_TRICKS[$state['vines']['wave'] - 1] ?? null;
}

/**
 * How much the genes of what got out give of that ('does' in HBHUB_FARM_VINE_GENES).
 */
function hbHubFarmVineGene(array $state, string $does): int
{
    $sums = ['thick' => 0, 'shut' => 0, $does => 0];
    foreach (HBHUB_FARM_VINE_GENES as $id => $gene) {
        $level = $state['vines']['plant']['genes'][$id] ?? 0;
        if ($level > 0 && isset($sums[$gene['does']])) {
            $sums[$gene['does']] += $gene['gives'][min($level, count($gene['gives'])) - 1];
        }
    }
    $sums['thick'] = min($sums['thick'], HBHUB_FARM_VINE_GENES_MOST);
    $sums['shut'] = min($sums['shut'], HBHUB_FARM_VINE_GENES_MOST - $sums['thick']);
    return $sums[$does];
}

/**
 * Whether that's the weather now. None is while the player is away for so long that it stands still.
 */
function hbHubFarmIsWeather(array $state, string $kind): bool
{
    return $state['weatherAt'] > $state['time'] && hbHubFarmWeatherOf($state['time']) === $kind;
}

/**
 * How many percent faster the vines spread now.
 */
function hbHubFarmVineSpeed(array $state): int
{
    return (hbHubFarmVineTrick($state) === 'night' && !hbHubFarmIsDay($state['time']) ? HBHUB_FARM_VINE_NIGHT : 0)
        + (hbHubFarmIsWeather($state, 'rain') ? HBHUB_FARM_VINE_RAIN + hbHubFarmVineGene($state, 'rain') : 0) + hbHubFarmVineGene($state, 'fast');
}

/**
 * How many hits a thick stem on tile $i takes now. Which ones are tougher goes by the tile, so it doesn't change.
 */
function hbHubFarmStemHits(array $state, int $i): int
{
    if (hbHubFarmIsWeather($state, 'drought')) {
        return 1;
    }
    [$col, $row] = hbHubFarmSpotOf($i);
    return HBHUB_FARM_VINE_STEM + (int) (($col + 2 * $row) % 4 < hbHubFarmVineGene($state, 'stem'));
}

/**
 * How many hits a root or the heart takes, when it takes that many from a plant with no genes.
 */
function hbHubFarmRootHits(array $state, int $needs): int
{
    return $needs + intdiv($needs * hbHubFarmVineGene($state, 'thick'), 100);
}

/**
 * What got out: ['id', 'crop', 'genes'] of the player's strain with the most points, or the crop they've harvested most of
 * when they have none.
 */
function hbHubFarmEscaped(array $state): array
{
    $best = null;
    foreach ($state['strains'] as $one) {
        if ($one['madeAt'] <= $state['time'] && ($best === null || hbHubFarmGenePoints($one['genes']) > hbHubFarmGenePoints($best['genes']))) {
            $best = $one;
        }
    }
    if ($best !== null) {
        return ['id' => $best['id'], 'crop' => $best['crop'], 'genes' => $best['genes']];
    }
    $crop = array_key_first(HBHUB_FARM_CROPS);
    foreach (array_keys(HBHUB_FARM_CROPS) as $id) {
        if (($state['picked'][$id] ?? 0) > ($state['picked'][$crop] ?? 0)) {
            $crop = $id;
        }
    }
    return ['id' => null, 'crop' => $crop, 'genes' => null];
}

/**
 * The first move in the chapter: something is on its way.
 */
function hbHubFarmStartVines(array &$state): void
{
    $state['vines']['plant'] = hbHubFarmEscaped($state);
    $state['vines']['next'] = $state['time'] + HBHUB_FARM_VINE_FIRST_MS;
}

/**
 * Puts a vine, a root or a part of the heart on tile $i. What was there stays under it, and stands still.
 */
function hbHubFarmCover(array &$state, int $i, array $vine): void
{
    if ($state['tiles'][$i]['sprinkler'] || $state['tiles'][$i]['giantSprinkler'] > 0) {
        hbHubFarmSettleAll($state); // it stops watering
    }
    hbHubFarmSettle($state, $i);
    if (($state['crow']['tile'] ?? null) === $i || ($state['mole']['tile'] ?? null) === $i) {
        hbHubFarmNextCrow($state, $state['time']);
    }
    $tile = $state['tiles'][$i];
    $state['tiles'][$i] = array_intersect_key($tile, ['wetUntil' => 0, 'planCrop' => 0, 'planFed' => 0, 'avoid' => 0]) + hbHubFarmNewTile()
        + ['vine' => $vine + ['hits' => 0, 'needs' => 0, 'shut' => 0, 'spray' => 0, 'fence' => 0, 'again' => false, 'feeds' => false, 'at' => $state['time'], 'under' => $tile]];
    $state['vines']['on'][] = $i;
    if ($tile['sick'] && !in_array(true, array_column($state['tiles'], 'sick'), true)) {
        $state['sickAt'] = 0; // nothing spreads until it's back
    }
}

/**
 * Takes what's on tile $i away, and puts the tile back as it was, with its times moved on by how long it was covered.
 */
function hbHubFarmUncover(array &$state, int $i): void
{
    $cover = $state['tiles'][$i];
    ['at' => $at, 'under' => $tile] = $cover['vine'];
    $ms = $state['time'] - $at;
    if ($tile['sprinkler'] || $tile['giantSprinkler'] > 0) {
        hbHubFarmSettleAll($state); // it waters again
    }
    $tile = ['wetUntil' => max($tile['wetUntil'], $cover['wetUntil']), 'planCrop' => $cover['planCrop'], 'planFed' => $cover['planFed'], 'avoid' => $cover['avoid']] + $tile; // it can have rained
    if ($tile['crop'] !== null) {
        $tile['at'] = $state['time'];
        if ($tile['weedsAt'] > $at) {
            $tile['weedsAt'] += $ms;
        }
    }
    if (($tile['dna']['fails'] ?? null) !== null) {
        $tile['dna']['failsAt'] += $ms;
        $state['failsAt'] = $state['failsAt'] === 0 ? $tile['dna']['failsAt'] : min($state['failsAt'], $tile['dna']['failsAt']);
    }
    if ($tile['sick'] && $state['sickAt'] === 0) {
        $state['sickAt'] = $state['time'] + HBHUB_FARM_SICK_SPREAD_MS;
    }
    $state['tiles'][$i] = $tile;
    array_splice($state['vines']['on'], array_search($i, $state['vines']['on'], true), 1);
}

/**
 * Takes what's on those tiles away, and all that grew from it withers. Gives back how many tiles are free now.
 */
function hbHubFarmStrip(array &$state, array $tiles): int
{
    $gone = array_fill_keys($tiles, true);
    $free = [];
    foreach ($state['vines']['on'] as $i) { // each comes after the one it grows from
        if (isset($gone[$i]) || isset($gone[$state['tiles'][$i]['vine']['from']])) {
            $gone[$i] = true;
            $free[] = $i;
        }
    }
    foreach ($free as $i) {
        if ($state['tiles'][$i]['vine']['kind'] === 'vine') {
            $state['vines']['cut']++;
        }
        hbHubFarmUncover($state, $i);
    }
    return count($free);
}

/**
 * Hits the vines on those tiles, and gives back how many tiles are free after it: see hbHubFarmStrip(). The ones that are
 * cut leave their fibre.
 */
function hbHubFarmChop(array &$state, array $tiles, int $hits): int
{
    $cut = array_values(array_filter($tiles, static fn (int $i): bool => $state['tiles'][$i]['vine']['hits'] + $hits >= (hbHubFarmIsStem($state, $i) ? hbHubFarmStemHits($state, $i) : 1)));
    foreach ($cut as $i) {
        $state['loose']['fibre'] += hbHubFarmIsStem($state, $i) ? HBHUB_FARM_FIBRE[1] + hbHubFarmVineGene($state, 'fibre') : HBHUB_FARM_FIBRE[0];
    }
    foreach ($tiles as $i) {
        $state['tiles'][$i]['vine']['hits'] += $hits;
    }
    return hbHubFarmStrip($state, $cut);
}

/**
 * The tiles nothing may cover now: the one with the golden crop, with the rest of its giant.
 */
function hbHubFarmGoldenTiles(array $state): array
{
    return $state['golden'] === null ? [] : hbHubFarmGiantOf($state, $state['golden']['tile']) ?? [$state['golden']['tile']];
}

/**
 * What the crop on that tile is worth to the vines of a greedy root: 0 for none, or a dead one.
 */
function hbHubFarmLure(array $tile): int
{
    if ($tile['crop'] === null || hbHubFarmIsDead($tile)) {
        return 0;
    }
    ['sells' => $sells, 'count' => [$least, $most]] = HBHUB_FARM_CROPS[$tile['crop']];
    return $sells * ($least + $most);
}

/**
 * The root on tile $r (or the heart) sends out that many vines, as long as there's room for them.
 */
function hbHubFarmSprawl(array &$state, int $r, int $count): void
{
    $golden = hbHubFarmGoldenTiles($state);
    $isGreedy = hbHubFarmVineTrick($state) === 'greedy';
    $sides = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for ($n = 0; $n < $count && count($state['vines']['on']) < hbHubFarmVinesMost($state); $n++) {
        $all = [];
        $alone = []; // where it would touch no other vine than the one it grows from
        foreach ($state['vines']['on'] as $from) {
            if ($state['tiles'][$from]['vine']['root'] !== $r) {
                continue;
            }
            foreach ($sides as [$cols, $rows]) {
                $i = hbHubFarmBeside($state, $from, $cols, $rows);
                if ($i === -1 || isset($state['tiles'][$i]['vine']) || in_array($i, $golden, true)) {
                    continue;
                }
                $all[] = [$from, $i];
                $touches = 0;
                foreach ($sides as [$x, $y]) {
                    $other = hbHubFarmBeside($state, $i, $x, $y);
                    $touches += $other !== -1 && isset($state['tiles'][$other]['vine']) ? 1 : 0;
                }
                if ($touches === 1) {
                    $alone[] = [$from, $i];
                }
            }
        }
        if ($isGreedy && $all !== []) {
            $best = max(array_map(static fn (array $spot): int => hbHubFarmLure($state['tiles'][$spot[1]]), $all));
            $isBest = static fn (array $spot): bool => hbHubFarmLure($state['tiles'][$spot[1]]) === $best;
            $all = array_values(array_filter($all, $isBest));
            $alone = array_values(array_filter($alone, $isBest));
        }
        $spots = $alone !== [] ? $alone : $all;
        if ($spots === []) {
            return;
        }
        if ($state['tiles'][$r]['vine']['fence'] > 0) {
            $state['tiles'][$r]['vine']['fence']--;
            continue;
        }
        $luck = $state['vines']['luck']++;
        [$from, $i] = $spots[hbHubFarmRoll($state['seed'], $luck, HBHUB_FARM_SALT_VINE_GROW, count($spots))];
        if (hbHubFarmRoll($state['seed'], $luck, HBHUB_FARM_SALT_VINE_RESIST, 100) < hbHubFarmGene($state['tiles'][$i], 'weeds')) {
            continue;
        }
        hbHubFarmCover($state, $i, ['kind' => 'vine', 'root' => $r, 'from' => $from]);
    }
}

/**
 * That many new roots come up at the edge of the patch, each taking so many hits, and HBHUB_FARM_VINE_APART tiles from the
 * others when there's room for that.
 */
function hbHubFarmPutRoots(array &$state, int $count, int $needs): void
{
    [$cols, $rows] = HBHUB_FARM_SIZES[hbHubFarmHas($state, 'land')];
    $golden = hbHubFarmGoldenTiles($state);
    for ($n = 0; $n < $count && count($state['vines']['on']) < hbHubFarmVinesMost($state); $n++) {
        $heads = array_map(hbHubFarmSpotOf(...), hbHubFarmVineHeads($state));
        $free = [];
        $apart = [];
        foreach ($state['tiles'] as $i => $tile) {
            [$col, $row] = hbHubFarmSpotOf($i);
            if ($tile === null || isset($tile['vine']) || in_array($i, $golden, true) || ($col !== 0 && $row !== 0 && $col !== $cols - 1 && $row !== $rows - 1)) {
                continue;
            }
            $free[] = $i;
            if (array_all($heads, static fn (array $spot): bool => max(abs($spot[0] - $col), abs($spot[1] - $row)) >= HBHUB_FARM_VINE_APART)) {
                $apart[] = $i;
            }
        }
        $spots = $apart !== [] ? $apart : $free;
        if ($spots === []) {
            return;
        }
        $i = $spots[hbHubFarmRoll($state['seed'], $state['vines']['luck']++, HBHUB_FARM_SALT_VINE_ROOT, count($spots))];
        hbHubFarmCover($state, $i, ['kind' => 'root', 'root' => $i, 'from' => -1, 'needs' => hbHubFarmRootHits($state, $needs)]);
    }
}

/**
 * The thick stem that feeds the root on tile $r comes up, as far from it as HBHUB_FARM_VINE_FEEDER says when there's room for that.
 * Without any room it has none, and no armour.
 */
function hbHubFarmPutFeeder(array &$state, int $r): void
{
    if (count($state['vines']['on']) >= hbHubFarmVinesMost($state)) {
        return;
    }
    [$least, $most] = HBHUB_FARM_VINE_FEEDER;
    [$col, $row] = hbHubFarmSpotOf($r);
    $golden = hbHubFarmGoldenTiles($state);
    $free = [];
    $good = [];
    foreach ($state['tiles'] as $i => $tile) {
        if ($tile === null || isset($tile['vine']) || in_array($i, $golden, true)) {
            continue;
        }
        [$x, $y] = hbHubFarmSpotOf($i);
        $far = max(abs($x - $col), abs($y - $row));
        if ($far >= 2) {
            $free[] = $i;
        }
        if ($far >= $least && $far <= $most) {
            $good[] = $i;
        }
    }
    $spots = $good !== [] ? $good : $free;
    if ($spots === []) {
        return;
    }
    $i = $spots[hbHubFarmRoll($state['seed'], $state['vines']['luck']++, HBHUB_FARM_SALT_VINE_FEEDER, count($spots))];
    hbHubFarmCover($state, $i, ['kind' => 'vine', 'root' => $r, 'from' => -1, 'feeds' => true]);
}

/**
 * The linked roots that were pulled out while the others weren't come back, once their time is up and when there's room on their tile.
 */
function hbHubFarmComeBack(array &$state): void
{
    $golden = hbHubFarmGoldenTiles($state);
    foreach ($state['vines']['back'] as $n => ['tile' => $i, 'at' => $at]) {
        if ($at > $state['time'] || isset($state['tiles'][$i]['vine']) || in_array($i, $golden, true) || count($state['vines']['on']) >= hbHubFarmVinesMost($state)) {
            continue;
        }
        unset($state['vines']['back'][$n]);
        hbHubFarmCover($state, $i, ['kind' => 'root', 'root' => $i, 'from' => -1, 'needs' => HBHUB_FARM_VINE_AGAIN, 'again' => true]);
        hbHubFarmSprawl($state, $i, HBHUB_FARM_VINE_LASH);
    }
    $state['vines']['back'] = array_values($state['vines']['back']);
}

/**
 * The heart comes up, on four tiles somewhere on the farm.
 */
function hbHubFarmPutHeart(array &$state): void
{
    $golden = hbHubFarmGoldenTiles($state);
    $spots = [];
    foreach ($state['tiles'] as $i => $tile) {
        if ($tile !== null && array_all(hbHubFarmUnder($state, $i, 'giantSprinkler'), static fn (int $n): bool => $n !== -1 && !isset($state['tiles'][$n]['vine']) && !in_array($n, $golden, true))) {
            $spots[] = $i;
        }
    }
    $corner = $spots[hbHubFarmRoll($state['seed'], $state['vines']['luck']++, HBHUB_FARM_SALT_VINE_HEART, count($spots))];
    foreach (hbHubFarmUnder($state, $corner, 'giantSprinkler') as $n) {
        hbHubFarmCover($state, $n, ['kind' => 'heart', 'root' => $corner, 'from' => -1, 'needs' => hbHubFarmRootHits($state, HBHUB_FARM_VINE_HEART_HITS)]);
    }
}

/**
 * At the vines' next: the next wave comes, or the roots there are send out new vines.
 */
function hbHubFarmVineTurn(array &$state): void
{
    $heads = hbHubFarmVineHeads($state);
    if ($heads === []) {
        $isReady = array_all(HBHUB_FARM_CHAPTERS[HBHUB_FARM_VINE_CHAPTER - 1]['tasks'], static fn (array $task): bool => $task['what'] === 'heart' || hbHubFarmTaskCount($state, $task) >= $task['count']);
        if ($state['vines']['wave'] >= count(HBHUB_FARM_VINE_WAVES) && $isReady) {
            $state['vines']['wave'] = count(HBHUB_FARM_VINE_WAVES) + 1;
            hbHubFarmPutHeart($state);
        } else { // the last wave comes again when that wasn't enough
            $state['vines']['wave'] = min($state['vines']['wave'] + 1, count(HBHUB_FARM_VINE_WAVES));
            hbHubFarmPutRoots($state, ...HBHUB_FARM_VINE_WAVES[$state['vines']['wave'] - 1]);
        }
        $fresh = hbHubFarmVineHeads($state);
        foreach (hbHubFarmVineTrick($state) === 'armoured' ? $fresh : [] as $r) {
            hbHubFarmPutFeeder($state, $r);
        }
        foreach ($fresh as $r) {
            hbHubFarmSprawl($state, $r, intdiv(hbHubFarmVinesMost($state), HBHUB_FARM_VINE_BURST * count($fresh))); // they break out with some vines already
        }
    } else {
        hbHubFarmComeBack($state);
        $heads = hbHubFarmVineHeads($state);
        $each = max(1, intdiv(hbHubFarmVinesMost($state), HBHUB_FARM_VINE_PACE * count($heads)));
        foreach ($heads as $r) {
            hbHubFarmSprawl($state, $r, $each);
        }
    }
    $state['vines']['next'] = $state['time'] + intdiv(HBHUB_FARM_VINE_MS * 100, 100 + hbHubFarmVineSpeed($state));
    foreach ($state['drones'] as $n => $drone) {
        if (array_intersect(['v', 'k'], HBHUB_FARM_DRONES[$drone['kind']]['jobs']) !== []) {
            hbHubFarmWake($state, $n, $state['time'] + 1); // it's work for them now
        }
    }
}

/**
 * At $state['berryAt']: the ripe Vine Berries have waited one turn more, and the ones that have waited too long spread to a free tile.
 * With none left that can, it stops until the next one is planted.
 */
function hbHubFarmBerryTurn(array &$state): void
{
    $state['berryAt'] = 0;
    foreach ($state['tiles'] as $i => $tile) { // as they were before this turn, so a new one waits for the next
        if ($tile === null || $tile['spreads'] === 0) {
            continue;
        }
        $state['berryAt'] = $state['time'] + HBHUB_FARM_BERRY_MS;
        if ($tile['sick'] || $tile['dying'] > 0 || !hbHubFarmIsRipe($state, $i, $state['time'])) {
            continue;
        }
        $state['tiles'][$i]['late']++;
        if ($state['tiles'][$i]['late'] <= HBHUB_FARM_BERRY_LATE) {
            continue;
        }
        $free = [];
        foreach ([[1, 0], [-1, 0], [0, 1], [0, -1]] as [$cols, $rows]) {
            $n = hbHubFarmBeside($state, $i, $cols, $rows);
            if ($n !== -1 && hbHubFarmCanCreep($state['tiles'][$n], $tile['crop'])) {
                $free[] = $n;
            }
        }
        if ($free === []) {
            continue;
        }
        $n = $free[hbHubFarmRoll($state['seed'], $state['sown'], HBHUB_FARM_SALT_BERRY, count($free))];
        $state['tiles'][$i]['spreads']--;
        $state['tiles'][$i]['late'] = 0;
        $state['tiles'][$n]['dna'] = null;
        hbHubFarmSetCrop($state, $n, $tile['crop'], 0);
        $state['tiles'][$n]['spreads'] = $tile['spreads'] - 1;
        $state['berries']++;
        foreach (array_keys($state['drones']) as $drone) {
            hbHubFarmWake($state, $drone, $state['time'] + 1); // there's something new to water
        }
    }
}

/**
 * Whether a Vine Berry can spread to that tile: tilled, with nothing in it or on it, and not planned for another crop.
 */
function hbHubFarmCanCreep(array $tile, string $crop): bool
{
    return $tile['tilled'] && $tile['crop'] === null && $tile['fed'] === null && !$tile['sick'] && !hbHubFarmIsTaken($tile)
        && ($tile['planCrop'] === null || $tile['planCrop'] === $crop);
}

/**
 * The stump of the heart: the first seeds of the crop that was in it, on top of what's in the barn.
 */
function hbHubFarmStumpSeeds(array &$state): void
{
    foreach (HBHUB_FARM_CROPS as $id => $crop) {
        if (isset($crop['stump'])) {
            $state['seeds'][$id] = ($state['seeds'][$id] ?? 0) + $crop['stump'];
        }
    }
}

/**
 * Whether the thick stem that feeds the root on tile $r is still there.
 */
function hbHubFarmIsArmoured(array $state, int $r): bool
{
    return array_any($state['vines']['on'], static fn (int $i): bool => $state['tiles'][$i]['vine']['feeds'] && $state['tiles'][$i]['vine']['root'] === $r);
}

/**
 * Why the root (or the heart) with its first tile at $r can't be hit now, or null when it can.
 */
function hbHubFarmCantStrike(array $state, int $r): ?string
{
    $tiles = $state['tiles'];
    if ($tiles[$r]['vine']['kind'] === 'heart' && array_any($state['vines']['on'], static fn (int $i): bool => $tiles[$i]['vine']['kind'] === 'root')) {
        return 'hasRoots';
    }
    if (hbHubFarmIsArmoured($state, $r)) {
        return 'isArmoured';
    }
    if ($tiles[$r]['vine']['shut'] > $state['time']) {
        return 'isShut';
    }
    $isShielded = array_any($state['vines']['on'], static fn (int $i): bool => $tiles[$i]['vine']['root'] === $r && $tiles[$i]['vine']['from'] !== -1 && $tiles[$tiles[$i]['vine']['from']]['vine']['kind'] !== 'vine');
    return $isShielded ? 'isShielded' : null;
}

/**
 * A hit on the root (or the heart) with its first tile at $r. The last one ends it.
 */
function hbHubFarmStrike(array &$state, int $r): void
{
    $state['tiles'][$r]['vine']['hits']++;
    ['kind' => $kind, 'hits' => $hits, 'needs' => $needs, 'spray' => $spray, 'again' => $isAgain] = $state['tiles'][$r]['vine'];
    $isHeart = $kind === 'heart';
    if ($hits < $needs) {
        $shut = $isHeart ? HBHUB_FARM_VINE_HEART_SHUT_MS : HBHUB_FARM_VINE_SHUT_MS;
        $shut += intdiv($shut * hbHubFarmVineGene($state, 'shut'), 100);
        $state['tiles'][$r]['vine']['shut'] = $state['time'] + ($spray > 0 ? intdiv($shut * HBHUB_FARM_VINE_SPRAY_SHUT, 1000) : $shut);
        $state['tiles'][$r]['vine']['spray'] = max(0, $spray - 1);
        if ($isHeart && in_array($needs - $hits, HBHUB_FARM_VINE_CALLS, true)) {
            hbHubFarmPutRoots($state, ...HBHUB_FARM_VINE_CALLED);
        }
        hbHubFarmSprawl($state, $r, $isHeart ? HBHUB_FARM_VINE_HEART_LASH : HBHUB_FARM_VINE_LASH);
        return;
    }
    if ($isHeart) {
        hbHubFarmStrip($state, array_values(array_filter($state['vines']['on'], static fn (int $i): bool => $state['tiles'][$i]['vine']['kind'] !== 'vine')));
        $state['vines'] = ['next' => 0, 'won' => $state['time'], 'notes' => count(HBHUB_FARM_VINE_NOTES)] + $state['vines'];
        hbHubFarmStumpSeeds($state);
        return;
    }
    hbHubFarmStrip($state, [$r]);
    if (!$isAgain) { // one that came back was counted the first time
        $state['vines']['pulled']++;
        $hasOthers = array_any(hbHubFarmVineHeads($state), static fn (int $i): bool => !$state['tiles'][$i]['vine']['again']);
        if (!$hasOthers) {
            $state['vines']['back'] = [];
        } elseif (hbHubFarmVineTrick($state) === 'linked') {
            $state['vines']['back'][] = ['tile' => $r, 'at' => $state['time'] + HBHUB_FARM_VINE_LINK_MS];
        }
    }
    if ($state['vines']['on'] === []) {
        $state['vines']['next'] = $state['time'] + HBHUB_FARM_VINE_CALM_MS;
        $state['vines']['notes'] = max($state['vines']['notes'], min($state['vines']['wave'], count(HBHUB_FARM_VINE_WAVES))); // there was a page under it
    }
}

/**
 * Whether powder does something to the root or the heart on that tile: it's open, and it isn't the last hit, which is the
 * player's.
 */
function hbHubFarmCanBurn(array $state, array $tile): bool
{
    if (!isset($tile['vine']) || $tile['vine']['kind'] === 'vine') {
        return false;
    }
    ['hits' => $hits, 'needs' => $needs] = $state['tiles'][$tile['vine']['root']]['vine'];
    return $hits + 1 < $needs && in_array(hbHubFarmCantStrike($state, $tile['vine']['root']), [null, 'isShielded'], true);
}

/**
 * Purge Powder on tile $i does this to the vines on it and the 8 tiles around: they're gone, and one root or the heart
 * takes a hit.
 */
function hbHubFarmBurn(array &$state, int $i): void
{
    if ($state['vines']['on'] === []) {
        return;
    }
    $head = hbHubFarmCanBurn($state, $state['tiles'][$i]) ? $state['tiles'][$i]['vine']['root'] : -1;
    hbHubFarmStrip($state, array_values(array_intersect(hbHubFarmVinesAround($state, $i), hbHubFarmPurgeArea($state, $i)))); // only on its own side of a greenhouse's glass
    if ($head !== -1) {
        hbHubFarmStrike($state, $head);
    }
}

/**
 * The tiles with a vine on them, and not a root or the heart, of tile $i and the 8 around it.
 */
function hbHubFarmVinesAround(array $state, int $i): array
{
    $around = [];
    foreach ([-1, 0, 1] as $rows) {
        foreach ([-1, 0, 1] as $cols) {
            $n = hbHubFarmBeside($state, $i, $cols, $rows);
            if ($n !== -1 && ($state['tiles'][$n]['vine']['kind'] ?? null) === 'vine') {
                $around[] = $n;
            }
        }
    }
    return $around;
}

// ----- Giant pumpkins (see "Giant pumpkins" in farmRules.js and 'giant' in HBHUB_FARM_CROPS)

/**
 * The 9 tiles of the square with that tile in its top left corner, a row at a time.
 */
function hbHubFarmGiantSquare(int $corner): array
{
    $square = [];
    for ($row = 0; $row < 3; $row++) {
        for ($col = 0; $col < 3; $col++) {
            $square[] = $corner + $row * HBHUB_FARM_STRIDE + $col;
        }
    }
    return $square;
}

/**
 * For each tile, the top left tile of the giant it's part of, or -1.
 */
function hbHubFarmGiants(array $state): array
{
    $of = array_fill(0, count($state['tiles']), -1);
    $crops = []; // tile => its crop, only the ones that can be giants
    foreach ($state['tiles'] as $i => $tile) {
        $crop = isset($tile['vine']) ? $tile['vine']['under']['crop'] : $tile['crop'] ?? null; // a vine on one of them doesn't split it up
        if ($crop !== null && isset(HBHUB_FARM_CROPS[$crop]['giant'])) {
            $crops[$i] = $crop;
        }
    }
    foreach ($crops as $corner => $crop) {
        if ($of[$corner] !== -1 || $corner % HBHUB_FARM_STRIDE > HBHUB_FARM_STRIDE - 3) {
            continue;
        }
        $square = hbHubFarmGiantSquare($corner);
        foreach ($square as $n) {
            if (($crops[$n] ?? null) !== $crop || $of[$n] !== -1) {
                continue 2;
            }
        }
        if ($state['greenhouses'] !== [] && !array_all($square, static fn (int $n): bool => hbHubFarmHouseOf($state, $n) === hbHubFarmHouseOf($state, $corner))) {
            continue; // the wall of a greenhouse does split it up
        }
        foreach ($square as $n) {
            $of[$n] = $corner;
        }
    }
    return $of;
}

/**
 * The tiles of the giant that tile $i is part of, or null. $of: hbHubFarmGiants(), when it's known already.
 */
function hbHubFarmGiantOf(array $state, int $i, ?array $of = null): ?array
{
    if ($of === null) {
        $crop = $state['tiles'][$i]['vine']['under']['crop'] ?? $state['tiles'][$i]['crop'];
        if ($crop === null || !isset(HBHUB_FARM_CROPS[$crop]['giant'])) {
            return null; // most crops can't be one, so there's no need to look for them
        }
        $of = hbHubFarmGiants($state);
    }
    return $of[$i] === -1 ? null : hbHubFarmGiantSquare($of[$i]);
}

/**
 * Whether the crop on tile $i can be harvested at that time: it's ripe, and all of its giant too.
 */
function hbHubFarmIsReady(array $state, int $i, int $at): bool
{
    foreach (hbHubFarmGiantOf($state, $i) ?? [$i] as $n) {
        if (!hbHubFarmIsRipe($state, $n, $at)) {
            return false;
        }
    }
    return true;
}

// ----- Greenhouses (see "Greenhouses" in farmRules.js and HBHUB_FARM_GREENHOUSE_SIZE)

/**
 * How many tiles that greenhouse, or anything else with a shape, stands over.
 */
function hbHubFarmGlassSize(array $house): int
{
    if ($house['shape'] === null) {
        return HBHUB_FARM_GREENHOUSE_SIZE ** 2;
    }
    $size = 0;
    foreach ($house['shape'] as $pieces) {
        foreach ($pieces as [, $count]) {
            $size += $count;
        }
    }
    return $size;
}

/**
 * The greenhouse over tile $i, its place in $state['greenhouses'], or -1 for none.
 */
function hbHubFarmHouseOf(array $state, int $i): int
{
    foreach ($state['greenhouses'] as $n => $house) {
        if ($house['shape'] !== null) {
            $col = $i % HBHUB_FARM_STRIDE - $house['at'] % HBHUB_FARM_STRIDE;
            foreach ($house['shape'][intdiv($i, HBHUB_FARM_STRIDE) - intdiv($house['at'], HBHUB_FARM_STRIDE)] ?? [] as [$from, $count]) {
                if ($col >= $from && $col < $from + $count) {
                    return $n;
                }
            }
            continue;
        }
        $past = $i - $house['at'];
        if ($past >= 0 && $past < HBHUB_FARM_GREENHOUSE_SIZE * HBHUB_FARM_STRIDE && $past % HBHUB_FARM_STRIDE < HBHUB_FARM_GREENHOUSE_SIZE) { // it never stands over the edge
            return $n;
        }
    }
    return -1;
}

/**
 * What's over tile $i: HBHUB_FARM_OPEN, HBHUB_FARM_GLASS or HBHUB_FARM_LAMPS.
 */
function hbHubFarmRoofOf(array $state, int $i): int
{
    if ($state['greenhouses'] === []) {
        return HBHUB_FARM_OPEN;
    }
    $n = hbHubFarmHouseOf($state, $i);
    return $n === -1 ? HBHUB_FARM_OPEN : ($state['greenhouses'][$n]['lit'] ? HBHUB_FARM_LAMPS : HBHUB_FARM_GLASS);
}

/**
 * The tiles a greenhouse with tile $i as its first one stands over, a row at a time. -1 for one outside the patch. $shape: null for a
 * normal one.
 */
function hbHubFarmGlassTiles(array $state, int $i, ?array $shape = null): array
{
    if ($shape === null) {
        return array_map(static fn (int $n): int => hbHubFarmBeside($state, $i, $n % HBHUB_FARM_GREENHOUSE_SIZE, intdiv($n, HBHUB_FARM_GREENHOUSE_SIZE)), range(0, HBHUB_FARM_GREENHOUSE_SIZE ** 2 - 1));
    }
    $tiles = [];
    foreach ($shape as $row => $pieces) {
        foreach ($pieces as [$from, $count]) {
            for ($n = 0; $n < $count; $n++) {
                $tiles[] = hbHubFarmBeside($state, $i, $from + $n, $row);
            }
        }
    }
    return $tiles;
}

/**
 * Whether that's a shape, written the one way it can be: whole numbers, with the pieces of a row from the left and a gap between
 * them, and the first of all at 0.
 */
function hbHubFarmIsShape(mixed $shape): bool
{
    if (!is_array($shape) || !array_is_list($shape) || count($shape) < 1 || count($shape) > HBHUB_FARM_STRIDE) {
        return false;
    }
    foreach ($shape as $row => $pieces) {
        if (!is_array($pieces) || !array_is_list($pieces) || $pieces === []) {
            return false;
        }
        $past = -HBHUB_FARM_STRIDE; // the first column a piece can start in
        foreach ($pieces as $n => $piece) {
            if (!is_array($piece) || !array_is_list($piece) || count($piece) !== 2 || !is_int($piece[0]) || !is_int($piece[1])) {
                return false;
            }
            [$from, $count] = $piece;
            if ($from < $past || $count < 1 || $from > HBHUB_FARM_STRIDE - $count || ($row === 0 && $n === 0 && $from !== 0)) {
                return false;
            }
            $past = $from + $count + 1;
        }
    }
    return true;
}

/**
 * Whether those tiles, all of them on the farm, are joined side by side to one piece.
 */
function hbHubFarmIsJoined(array $state, array $tiles): bool
{
    $left = array_fill_keys($tiles, true);
    $found = [$tiles[0]];
    unset($left[$tiles[0]]);
    while ($found !== []) {
        $i = array_pop($found);
        foreach ([[1, 0], [-1, 0], [0, 1], [0, -1]] as [$cols, $rows]) {
            $n = hbHubFarmBeside($state, $i, $cols, $rows);
            if (isset($left[$n])) {
                unset($left[$n]);
                $found[] = $n;
            }
        }
    }
    return $left === [];
}

/**
 * What a custom greenhouse with that shape costs: always more than the dearest normal one, and more for each tile.
 */
function hbHubFarmCustomCost(array $shape): int
{
    return HBHUB_FARM_CUSTOM_GLASS['cost'] + HBHUB_FARM_CUSTOM_GLASS['tile'] * hbHubFarmGlassSize(['shape' => $shape]);
}

/**
 * What the player gets for taking that greenhouse down. The normal ones are the same, so it's always the last one they bought that goes.
 */
function hbHubFarmHouseValue(array $state, array $house): int
{
    $cost = $house['shape'] !== null ? hbHubFarmCustomCost($house['shape']) : HBHUB_FARM_SHOP['greenhouse']['costs'][hbHubFarmHas($state, 'greenhouse') - 1] ?? 0;
    return intdiv($cost * HBHUB_FARM_GREENHOUSE_BACK, 100);
}

/**
 * What it costs to change a custom greenhouse to that shape: less than 0 when the player gets coins back.
 */
function hbHubFarmRedrawCost(array $house, array $shape): int
{
    $more = hbHubFarmCustomCost($shape) - hbHubFarmCustomCost($house['shape']);
    return $more > 0 ? $more : -intdiv(-$more * HBHUB_FARM_GREENHOUSE_BACK, 100);
}

/**
 * How many custom greenhouses the player has.
 */
function hbHubFarmCustomCount(array $state): int
{
    return count(array_filter($state['greenhouses'], static fn (array $house): bool => $house['shape'] !== null));
}

/**
 * How many kW a greenhouse uses while its lamps are on. A custom one that's bigger than a normal one uses 1 more for each `perKw` tiles in
 * HBHUB_FARM_CUSTOM_GLASS, or part of that.
 */
function hbHubFarmUsesOf(array $house): int
{
    ['perKw' => $per] = HBHUB_FARM_CUSTOM_GLASS;
    return HBHUB_FARM_GREENHOUSE_USES + intdiv(max(0, hbHubFarmGlassSize($house) - HBHUB_FARM_GREENHOUSE_SIZE ** 2) + $per - 1, $per);
}

/**
 * Whether that seed, a crop's or a strain's, only grows in a greenhouse.
 */
function hbHubFarmNeedsGlass(array $state, mixed $id): bool
{
    $seed = hbHubFarmSeedOf($state, $id);
    return $seed !== null && isset(HBHUB_FARM_CROPS[$seed['crop']]['glass']);
}

/**
 * Whether that good has something in it that only grows in a greenhouse.
 */
function hbHubFarmUsesGlass(string $id): bool
{
    return array_any(array_keys(HBHUB_FARM_GOODS[$id]['needs']), static fn (string $need): bool => isset(HBHUB_FARM_GOODS[$need]) ? hbHubFarmUsesGlass($need) : isset(HBHUB_FARM_CROPS[$need]['glass']));
}

/**
 * Whether that crop stands still under that roof: it needs the lamps, or it needs the dark.
 */
function hbHubFarmStandsStill(string $crop, int $roof): bool
{
    return isset(HBHUB_FARM_CROPS[$crop][$roof === HBHUB_FARM_LAMPS ? 'night' : 'glass']);
}

/**
 * Until when a crop under that roof grows as in the sun.
 */
function hbHubFarmSunFor(array $state, int $roof): int
{
    return $roof === HBHUB_FARM_LAMPS ? HBHUB_FARM_NEVER : ($roof === HBHUB_FARM_GLASS ? 0 : $state['sunUntil']);
}

/**
 * Why no greenhouse with that shape (null for a normal one) can stand with tile $i as its first one, or null when it can. $number: the
 * one that's being moved, which isn't in its own way.
 */
function hbHubFarmCantGlass(array $state, int $i, int $number = -1, ?array $shape = null): ?string
{
    $tiles = hbHubFarmGlassTiles($state, $i, $shape);
    if (in_array(-1, $tiles, true)) {
        return 'glassEdge';
    }
    if (array_any($tiles, static fn (int $n): bool => !in_array(hbHubFarmHouseOf($state, $n), [-1, $number], true))) {
        return 'glassOver';
    }
    if (array_any($tiles, static fn (int $n): bool => isset($state['tiles'][$n]['vine']))) {
        return 'inVines';
    }
    foreach ($tiles as $n) {
        foreach (HBHUB_FARM_OUTDOORS as $id) {
            if ($state['tiles'][$n][$id]) {
                return 'glassTall';
            }
        }
    }
    $of = hbHubFarmGiants($state);
    $inside = array_fill_keys($tiles, true);
    $isCut = static fn (int $corner): bool => !array_all(hbHubFarmGiantSquare($corner), static fn (int $n): bool => isset($inside[$n]));
    return array_any($tiles, static fn (int $n): bool => $of[$n] !== -1 && $isCut($of[$n])) ? 'glassGiant' : null;
}

/**
 * The same for a new custom one, before it's paid for: also when there can't be more of them, or it's in more than one piece. $number: the
 * one that's being changed to that shape, or -1.
 */
function hbHubFarmCantDraw(array $state, int $i, mixed $shape, int $number = -1): ?string
{
    if (!hbHubFarmIsOpen($state, 'customGreenhouse') || ($number === -1 && hbHubFarmCustomCount($state) >= HBHUB_FARM_CUSTOM_GLASS['most']) || !hbHubFarmIsShape($shape)) {
        return 'soldOut';
    }
    return hbHubFarmCantGlass($state, $i, $number, $shape) ?? (hbHubFarmIsJoined($state, hbHubFarmGlassTiles($state, $i, $shape)) ? null : 'glassApart');
}

/**
 * Those tiles had a greenhouse over them: where there's none now, it rains again.
 */
function hbHubFarmRainOn(array &$state, array $tiles): void
{
    foreach ($tiles as $n) {
        if (hbHubFarmHouseOf($state, $n) === -1) {
            $state['tiles'][$n]['wetUntil'] = max($state['tiles'][$n]['wetUntil'], hbHubFarmRainWet($state));
        }
    }
}

/**
 * A crow or a mole on a tile that has a greenhouse over it now leaves.
 */
function hbHubFarmShutOut(array &$state): void
{
    $pest = $state['crow'] ?? $state['mole'];
    if ($pest !== null && hbHubFarmHouseOf($state, $pest['tile']) !== -1) {
        hbHubFarmNextCrow($state, $state['time']);
    }
}

// ----- Power (see "Power" in farmRules.js and HBHUB_FARM_GREENHOUSE_USES)

/**
 * How much the batteries hold, in kW times ms.
 */
function hbHubFarmBatteryCap(array $state): int
{
    return HBHUB_FARM_BATTERY[hbHubFarmHas($state, 'powerHouse')] * HBHUB_FARM_KWH;
}

/**
 * How many kW the panels and turbines make at that time.
 */
function hbHubFarmGivesAt(array $state, int $at): int
{
    ['panel' => $panel, 'turbine' => $turbine] = $state['power'];
    if ($panel + $turbine === 0) {
        return 0;
    }
    $kind = HBHUB_FARM_WEATHER[hbHubFarmWeatherOf($at)];
    return hbHubFarmIsDay($at) ? $panel * $kind['panel'] + $turbine * $kind['turbine'] : $turbine * ($kind['turbine'] + HBHUB_FARM_NIGHT_WIND);
}

/**
 * How many kW the greenhouses with light use now.
 */
function hbHubFarmUsedNow(array $state): int
{
    $uses = 0;
    foreach ($state['greenhouses'] as $house) {
        $uses += $house['lit'] ? hbHubFarmUsesOf($house) : 0;
    }
    return $uses;
}

/**
 * What a greenhouse's lamps use in the time a normal one uses HBHUB_FARM_POWER_RESERVE in, in kW times ms.
 */
function hbHubFarmReserveOf(array $house): int
{
    return intdiv(hbHubFarmUsesOf($house) * HBHUB_FARM_POWER_RESERVE * HBHUB_FARM_KWH, HBHUB_FARM_GREENHOUSE_USES);
}

/**
 * What's in the batteries at that time and what has been made in all by then, ['stored' => , 'made' => ], if nothing changes until then.
 * What's made when they're full and nobody uses it is lost, and doesn't count. Not after power.next: from there it has stood still.
 */
function hbHubFarmPowerAt(array $state, int $at): array
{
    ['stored' => $stored, 'made' => $made, 'gives' => $gives, 'at' => $from, 'next' => $next] = $state['power'];
    $ms = max(0, ($next > 0 ? min($at, $next) : $at) - $from);
    $all = $stored + ($gives - hbHubFarmUsedNow($state)) * $ms;
    $lost = max(0, $all - hbHubFarmBatteryCap($state));
    return ['stored' => max(0, $all - $lost), 'made' => $made + $gives * $ms - $lost];
}

/**
 * Writes down what's in the batteries now, before something about the power changes.
 */
function hbHubFarmChargeUp(array &$state): void
{
    $state['power'] = [...$state['power'], ...hbHubFarmPowerAt($state, $state['time']), 'at' => $state['time']];
}

/**
 * The power's turn at the state's time: which greenhouses have light now, and when that can change next.
 */
function hbHubFarmPowerTurn(array &$state): void
{
    hbHubFarmChargeUp($state);
    $state['power']['gives'] = hbHubFarmGivesAt($state, $state['time']);
    $state['power']['resting'] = $state['time'] >= $state['lastAction'] + HBHUB_FARM_LAMPS_AWAY_MS;
    ['stored' => $stored, 'gives' => $gives, 'resting' => $isResting] = $state['power'];
    [$uses, $before] = [0, 0]; // what the ones that are switched on so far use, and their reserves
    [$used, $lastBefore, $darkAt] = [0, 0, 0]; // what the lit ones use, what's before the last of them, and what the first dark one gets its light back at
    $changed = [];
    foreach ($state['greenhouses'] as $n => $house) {
        $isLit = false;
        if ($house['on'] && !$isResting) {
            $reserve = hbHubFarmReserveOf($house);
            $uses += hbHubFarmUsesOf($house);
            $isLit = $uses <= $gives || $stored >= $before + $reserve || ($house['lit'] && $stored > $before);
            if ($isLit) {
                [$used, $lastBefore] = [$used + hbHubFarmUsesOf($house), $before];
            } elseif ($darkAt === 0) {
                $darkAt = $before + $reserve;
            }
            $before += $reserve;
            if ($house['lit'] && !$isLit) {
                $state['power']['ranOut'] = $state['time'];
            }
        }
        if ($isLit !== $house['lit']) {
            $changed[$n] = $isLit;
        }
    }
    foreach (array_keys($changed) as $n) {
        foreach (hbHubFarmGlassTiles($state, $state['greenhouses'][$n]['at'], $state['greenhouses'][$n]['shape']) as $i) {
            hbHubFarmSettle($state, $i); // before their light changes
        }
    }
    foreach ($changed as $n => $isLit) {
        $state['greenhouses'][$n]['lit'] = $isLit;
    }
    if ($changed !== []) {
        foreach (array_keys($state['drones']) as $n) {
            hbHubFarmWake($state, $n, $state['time'] + 1); // crops can be ripe sooner now, or need water
        }
    }

    $more = $gives - $used;
    $cap = hbHubFarmBatteryCap($state);
    $isIdle = $uses === 0 && $stored === $cap; // then nothing happens before the player does something
    $next = $isIdle || $state['power']['panel'] + $state['power']['turbine'] === 0 ? 0 : hbHubFarmWeatherEnd($state['time']);
    $at = 0;
    if ($more < 0) {
        $at = $state['time'] + intdiv($stored - $lastBefore - $more - 1, -$more); // the last one with light goes dark
    } elseif ($more > 0 && $darkAt > 0 && $darkAt <= $cap) {
        $at = $state['time'] + intdiv($darkAt - $stored + $more - 1, $more); // or the first one without gets it back
    }
    $state['power']['next'] = $at === 0 ? $next : ($next === 0 ? $at : min($next, $at));
}

/**
 * When the power has its next turn, by that time: at power.next, or when nobody has been there for so long that the lamps go
 * out. HBHUB_FARM_NEVER for not before that.
 */
function hbHubFarmPowerNext(array $state, int $to): int
{
    ['next' => $next, 'resting' => $isResting] = $state['power'];
    $rests = $state['lastAction'] + HBHUB_FARM_LAMPS_AWAY_MS;
    $restAt = !$isResting && $rests <= $to && array_any($state['greenhouses'], static fn (array $house): bool => $house['on']) ? $rests : HBHUB_FARM_NEVER;
    return $next > 0 && $next <= min($to, $state['lastAction'] + HBHUB_FARM_POWER_AWAY_MS) ? min($next, $restAt) : $restAt;
}

// ----- Day and night, and the weather (see "Weather" in farmRules.js)

/**
 * When the sun comes up and goes down on the day (in UTC) of that time: [rise, set], both on whole minutes.
 */
function hbHubFarmSunTimes(int $at): array
{
    static $kept = []; // each day's, as they're asked for all the time while a long time away is played
    $day = intdiv($at, HBHUB_FARM_DAY_MS) * HBHUB_FARM_DAY_MS;
    if (isset($kept[$day])) {
        return $kept[$day];
    }
    $rows = count(HBHUB_FARM_SUN);
    $part = intdiv(HBHUB_FARM_YEAR_MS, $rows);
    $into = ($day + HBHUB_FARM_DAY_MS / 2) % HBHUB_FARM_YEAR_MS; // at noon
    $row = intdiv($into, $part);
    $into %= $part;
    return $kept[$day] = array_map(static fn (int $from, int $to): int => $day + 60000 * intdiv($from * ($part - $into) + $to * $into, $part), HBHUB_FARM_SUN[$row], HBHUB_FARM_SUN[($row + 1) % $rows]);
}

/**
 * Whether the sun is up at that time.
 */
function hbHubFarmIsDay(int $at): bool
{
    [$rise, $set] = hbHubFarmSunTimes($at);
    return $at >= $rise && $at < $set;
}

/**
 * When the sun comes up or goes down next after that time.
 */
function hbHubFarmSunTurn(int $at): int
{
    [$rise, $set] = hbHubFarmSunTimes($at);
    return $at < $rise ? $rise : ($at < $set ? $set : hbHubFarmSunTimes($at + HBHUB_FARM_DAY_MS)[0]);
}

/**
 * The weather at that time: an id of HBHUB_FARM_WEATHER. A piece keeps the weather of the one before it
 * HBHUB_FARM_WEATHER_STAY times in 100, up to HBHUB_FARM_WEATHER_SPELL pieces back, and at night it's what that kind is then.
 */
function hbHubFarmWeatherOf(int $at): string
{
    $piece = intdiv($at, HBHUB_FARM_WEATHER_MS);
    for ($back = 0; $back < HBHUB_FARM_WEATHER_SPELL && hbHubFarmRoll(HBHUB_FARM_WEATHER_SEED, $piece, HBHUB_FARM_SALT_WEATHER_STAY, 100) < HBHUB_FARM_WEATHER_STAY; $back++) {
        $piece--;
    }
    $left = hbHubFarmRoll(HBHUB_FARM_WEATHER_SEED, $piece, HBHUB_FARM_SALT_WEATHER, 100);
    foreach (HBHUB_FARM_WEATHER as $id => ['chance' => $chance]) {
        $left -= $chance;
        if ($left < 0) {
            return hbHubFarmIsDay($at) ? $id : HBHUB_FARM_WEATHER[$id]['atNight'] ?? $id;
        }
    }
    return array_key_last(HBHUB_FARM_WEATHER); // the chances add up to 100, so it never gets here
}

/**
 * When the piece of weather at that time is over: the start of the next one, or sunrise or sunset when that comes first.
 */
function hbHubFarmWeatherEnd(int $at): int
{
    return min((intdiv($at, HBHUB_FARM_WEATHER_MS) + 1) * HBHUB_FARM_WEATHER_MS, hbHubFarmSunTurn($at));
}

/**
 * When soil that's wet for $ms from that time dries, with a drought taking it HBHUB_FARM_DROUGHT_DRY times as fast.
 */
function hbHubFarmDryAt(int $from, int $ms): int
{
    $at = $from;
    $left = $ms;
    while (true) {
        $end = hbHubFarmWeatherEnd($at);
        $speed = hbHubFarmWeatherOf($at) === 'drought' ? HBHUB_FARM_DROUGHT_DRY : 1;
        if ($left <= $speed * ($end - $at)) {
            return $at + intdiv($left + $speed - 1, $speed);
        }
        $left -= $speed * ($end - $at);
        $at = $end;
    }
}

/**
 * Waters tile $i now. Soil that's wetter already, from the rain, stays so, and a drought doesn't dry it in a greenhouse.
 */
function hbHubFarmWater(array &$state, int $i): void
{
    hbHubFarmSettle($state, $i);
    $state['tiles'][$i]['wetUntil'] = max($state['tiles'][$i]['wetUntil'], hbHubFarmRoofOf($state, $i) === HBHUB_FARM_OPEN && hbHubFarmIsShown($state, 'weather') ? hbHubFarmDryAt($state['time'], HBHUB_FARM_WATER_MS) : $state['time'] + HBHUB_FARM_WATER_MS);
}

/**
 * The weather's turn at the state's time: the start of a piece, or the first move after it stood still.
 */
function hbHubFarmWeatherTurn(array &$state): void
{
    $kind = hbHubFarmWeatherOf($state['time']);
    $end = hbHubFarmWeatherEnd($state['time']);
    $state['weatherAt'] = $end;
    if (!hbHubFarmIsShown($state, 'weather')) {
        return;
    }
    if ($kind !== 'rain' && $kind !== 'sun') {
        return;
    }
    hbHubFarmSettleAll($state);
    if ($kind === 'sun') {
        $state['sunUntil'] = $end;
    } else {
        $wet = hbHubFarmDryAt($end, HBHUB_FARM_WATER_MS);
        foreach ($state['tiles'] as $i => $tile) {
            if ($tile !== null && hbHubFarmRoofOf($state, $i) === HBHUB_FARM_OPEN) {
                $state['tiles'][$i]['wetUntil'] = max($tile['wetUntil'], $wet);
            }
        }
    }
    foreach (array_keys($state['drones']) as $n) {
        hbHubFarmWake($state, $n, $state['time'] + 1); // crops can be ripe sooner
    }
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
 * Turns a ripe tile golden when one is due by that time. Nothing ripe then means the first one to get ripe. A tile of a
 * giant pumpkin is ripe once the whole giant is. None come once the player has been away for HBHUB_FARM_GOLDEN_AWAY_MS
 * (hbHubFarmApply() starts them again). $look: hbHubFarmLookOf().
 */
function hbHubFarmGoldenBy(array &$state, int $time, array &$look): bool
{
    if (!hbHubFarmIsShown($state, 'golden')) {
        return false;
    }
    $to = min($time, $state['lastAction'] + HBHUB_FARM_GOLDEN_AWAY_MS);
    if ($state['goldenAt'] > $to || ($look['first'] ?? 0) > $to) {
        return false;
    }
    $ripe = []; // tile => since when
    $look['first'] = HBHUB_FARM_NEVER;
    foreach ($state['tiles'] as $i => $tile) {
        if ($tile !== null && $tile['crop'] !== null) {
            $at = hbHubFarmReadyBy($state, $i, $look);
            $look['first'] = min($look['first'], $at);
            $ripe[$i] = max($state['goldenAt'], $at);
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
        'until' => $at + (hbHubFarmIsDay($at) ? HBHUB_FARM_GOLDEN_MS : HBHUB_FARM_GOLDEN_NIGHT_MS),
    ];
    $state['goldens']++;
    return true;
}

/**
 * What a golden crop pays in coins: what the player earns in HBHUB_FARM_GOLDEN_WORTH_MS, or what the crops in the ground are
 * worth in that time when it's more.
 */
function hbHubFarmGoldenCoins(array $state): int
{
    $coins = 0;
    foreach ($state['tiles'] as $tile) {
        if ($tile === null || $tile['crop'] === null || hbHubFarmIsDead($tile)) {
            continue;
        }
        $crop = HBHUB_FARM_CROPS[$tile['crop']];
        $count = intdiv($crop['count'][0] + $crop['count'][1], 2);
        $coins += intdiv($crop['sells'] * $count * HBHUB_FARM_GOLDEN_WORTH_MS, $crop['regrow'] ?? $crop['grow']);
    }
    return max(HBHUB_FARM_GOLDEN_LEAST, $coins, hbHubFarmIncome($state, HBHUB_FARM_GOLDEN_WORTH_MS));
}

/**
 * Gives the golden crop's reward.
 */
function hbHubFarmCatchGolden(array &$state): void
{
    $state['caught']++;
    $state['nightCaught'] += hbHubFarmIsDay($state['time']) ? 0 : 1;
    hbHubFarmStick($state, $state['tiles'][$state['golden']['tile']]['crop'], 'golden');
    if ($state['golden']['kind'] === 'coins') {
        hbHubFarmGain($state, hbHubFarmGoldenCoins($state));
    } elseif ($state['golden']['kind'] === 'growth') {
        hbHubFarmSettleAll($state);
        $state['growthUntil'] = $state['time'] + HBHUB_FARM_GOLDEN_GROWTH_MS;
    } else {
        $state['priceUntil'] = $state['time'] + HBHUB_FARM_GOLDEN_PRICE_MS;
    }
    hbHubFarmNextGolden($state, $state['time']);
}

// ----- Crows (see "Crows" in farmRules.js and HBHUB_FARM_CROW_WAIT)

/**
 * Sets when the next crow is due, or the next mole when that's at night, counted from that time. The wait is a mole's when the
 * sun is down at that time.
 */
function hbHubFarmNextCrow(array &$state, int $from): void
{
    [$least, $most] = hbHubFarmIsDay($from) ? HBHUB_FARM_CROW_WAIT : HBHUB_FARM_MOLE_WAIT;
    $state['crow'] = null;
    $state['mole'] = null;
    $state['crowAt'] = $from + $least + hbHubFarmRoll($state['seed'], $state['crows'] + $state['moles'], HBHUB_FARM_SALT_CROW_WAIT, $most - $least + 1);
}

/**
 * Lands a crow on a ripe tile when one is due by that time. Nothing ripe then means the first one to get ripe. Gives back
 * whether one came, also when it was kept away.
 */
function hbHubFarmCrowBy(array &$state, int $to): bool
{
    $ripe = []; // tile => since when
    $look = [];
    foreach ($state['tiles'] as $i => $tile) {
        if ($tile !== null && $tile['crop'] !== null && !hbHubFarmIsSafe($state, $i, $look)) {
            $ripe[$i] = max($state['crowAt'], hbHubFarmRipeAt($state, $i));
        }
    }
    if ($ripe === [] || min($ripe) > $to) {
        return false;
    }
    $at = min($ripe);
    $tiles = array_keys($ripe, $at, true);
    $tile = $tiles[hbHubFarmRoll($state['seed'], $state['crows'], HBHUB_FARM_SALT_CROW_TILE, count($tiles))];
    $turnsBack = (hbHubFarmIsGuarded($state, $tile) && hbHubFarmRoll($state['seed'], $state['crows'], HBHUB_FARM_SALT_SCARECROW, 100) < HBHUB_FARM_SCARECROW_STOPS)
        || hbHubFarmRoll($state['seed'], $state['crows'], HBHUB_FARM_SALT_CROW_GENE, 100) < hbHubFarmGene($state['tiles'][$tile], 'crows');
    $state['crows']++;
    if ($turnsBack) {
        hbHubFarmNextCrow($state, $at);
    } elseif (array_any($state['drones'], static fn (array $drone): bool => $drone['plug'] === -1 && hbHubFarmPasses(hbHubFarmDroneSpot($drone), hbHubFarmDroneSpot($drone), $tile))) {
        $state['scared']++;
        hbHubFarmNextCrow($state, $at);
    } else {
        $state['crow'] = ['tile' => $tile, 'until' => $at + HBHUB_FARM_CROW_MS];
    }
    return true;
}

/**
 * Whether what's on tile $i is something a mole digs up: any crop that's alive, not too big for it and not in a greenhouse. $look: as
 * hbHubFarmIsSafe() takes it.
 */
function hbHubFarmIsDiggable(array $state, int $i, array &$look = []): bool
{
    $tile = $state['tiles'][$i];
    return $tile !== null && $tile['crop'] !== null && !hbHubFarmIsDead($tile) && !hbHubFarmIsSafe($state, $i, $look);
}

/**
 * A mole comes up at a crop, when one is due by that time and there's a crop. Gives back whether it did.
 */
function hbHubFarmMoleBy(array &$state, int $to): bool
{
    $at = max($state['crowAt'], $state['time'] + 1); // later when it had to wait for something to grow
    if ($at > $to) {
        return false;
    }
    $look = [];
    $tiles = [];
    foreach (array_keys($state['tiles']) as $i) {
        if (hbHubFarmIsDiggable($state, $i, $look)) {
            $tiles[] = $i;
        }
    }
    if ($tiles === []) {
        return false;
    }
    $state['mole'] = ['tile' => $tiles[hbHubFarmRoll($state['seed'], $state['moles'], HBHUB_FARM_SALT_MOLE_TILE, count($tiles))], 'until' => $at + HBHUB_FARM_MOLE_MS];
    $state['moles']++;
    return true;
}

/**
 * The next crow or mole comes when it's due by that time: a crow by day and a mole at night. One that finds nothing before the
 * sun goes down or comes up is the other kind from then on, and so is one the player hasn't been told about yet.
 */
function hbHubFarmPestBy(array &$state, int $time): void
{
    $to = min($time, $state['lastAction'] + HBHUB_FARM_CROW_AWAY_MS);
    while ($state['crow'] === null && $state['mole'] === null && $state['crowAt'] <= $to) { // again after one that was kept away
        $turn = hbHubFarmSunTurn($state['crowAt']);
        $by = min($to, $turn - 1);
        $isCrow = hbHubFarmIsDay($state['crowAt']);
        if (hbHubFarmIsShown($state, $isCrow ? 'crow' : 'mole') && ($isCrow ? hbHubFarmCrowBy($state, $by) : hbHubFarmMoleBy($state, $by))) {
            continue;
        }
        if ($turn > $to) {
            return;
        }
        $state['crowAt'] = $turn;
    }
}

/**
 * Whether a mole is digging at tile $i at that time.
 */
function hbHubFarmHasMole(array $state, int $i, int $at): bool
{
    return ($state['mole']['tile'] ?? null) === $i && $state['mole']['until'] > $at && hbHubFarmIsDiggable($state, $i);
}

/**
 * At the mole's until: it digs up the crop on its tile, and a golden one with it. Only the soil is left, as after the shovel.
 */
function hbHubFarmDigUp(array &$state): void
{
    $i = $state['mole']['tile'];
    hbHubFarmNextCrow($state, $state['time']);
    if (!hbHubFarmIsDiggable($state, $i)) {
        return; // sick, wilted or part of a giant by now
    }
    $state['dugUp']++;
    if (($state['golden']['tile'] ?? null) === $i) {
        hbHubFarmNextGolden($state, $state['time']);
    }
    hbHubFarmSetCrop($state, $i, null, 0);
    foreach (array_keys($state['drones']) as $n) {
        hbHubFarmWake($state, $n, $state['time'] + 1); // the tile is work for them now
    }
}

/**
 * Whether tile $i is in a scarecrow's range: up to HBHUB_FARM_SCARECROW_RANGE tiles from one, also diagonally, so in a
 * square around it.
 */
function hbHubFarmIsGuarded(array $state, int $i): bool
{
    $range = HBHUB_FARM_SCARECROW_RANGE;
    for ($rows = -$range; $rows <= $range; $rows++) {
        for ($cols = -$range; $cols <= $range; $cols++) {
            $n = hbHubFarmBeside($state, $i, $cols, $rows);
            if ($n !== -1 && $state['tiles'][$n]['scarecrow']) {
                return true;
            }
        }
    }
    return false;
}

/**
 * Where tile $i is: [column, row].
 */
function hbHubFarmSpotOf(int $i): array
{
    return [$i % HBHUB_FARM_STRIDE, intdiv($i, HBHUB_FARM_STRIDE)];
}

/**
 * The tile the drone is on, or on its way to, as hbHubFarmSpotOf().
 */
function hbHubFarmDroneSpot(array $drone): array
{
    return hbHubFarmSpotOf($drone['goal'] === -1 ? $drone['tile'] : $drone['goal']);
}

/**
 * Where the barn's door and the chargers are, about (plugPlace() in farmScene.js), as hbHubFarmSpotOf().
 */
function hbHubFarmBarnSpot(array $state): array
{
    return [-2, HBHUB_FARM_SIZES[hbHubFarmHas($state, 'land')][1] - 1];
}

/**
 * Whether the straight line between two spots comes within HBHUB_FARM_CROW_SCARE tiles of tile $i, so into the square that
 * far around it. In whole numbers: it doesn't when it's all on one side of the square, or passes outside its corners.
 */
function hbHubFarmPasses(array $from, array $to, int $i): bool
{
    $near = HBHUB_FARM_CROW_SCARE;
    [$col, $row] = hbHubFarmSpotOf($i);
    [$x, $y, $toX, $toY] = [$from[0] - $col, $from[1] - $row, $to[0] - $col, $to[1] - $row];
    if (min($x, $toX) > $near || max($x, $toX) < -$near || min($y, $toY) > $near || max($y, $toY) < -$near) {
        return false;
    }
    return abs($x * $toY - $toX * $y) <= $near * (abs($toX - $x) + abs($toY - $y));
}

/**
 * A drone flies from one spot to another now, which scares off a crow it comes close to.
 */
function hbHubFarmFlew(array &$state, array $from, array $to): void
{
    if ($state['crow'] === null || !hbHubFarmPasses($from, $to, $state['crow']['tile'])) {
        return;
    }
    if (!hbHubFarmIsRipe($state, $state['crow']['tile'], $state['time']) || hbHubFarmIsSafe($state, $state['crow']['tile'])) {
        return; // it's leaving already, see hbHubFarmPeck()
    }
    $state['scared']++;
    hbHubFarmNextCrow($state, $state['time']);
}

/**
 * Whether no crow or mole can get what's on tile $i: it's in a greenhouse, or too big for them, as a giant of Giant Growth or part
 * of a giant pumpkin. $look: ['of' =>
 * hbHubFarmGiants()] once it's needed, kept for the next tile.
 */
function hbHubFarmIsSafe(array $state, int $i, array &$look = []): bool
{
    if (hbHubFarmHouseOf($state, $i) !== -1 || ($state['tiles'][$i]['dna']['titan'] ?? false)) {
        return true;
    }
    if (!isset(HBHUB_FARM_CROPS[$state['tiles'][$i]['crop']]['giant'])) {
        return false;
    }
    $look['of'] ??= hbHubFarmGiants($state);
    return $look['of'][$i] !== -1;
}

/**
 * Whether a crow sits on tile $i at that time, on a crop it can eat.
 */
function hbHubFarmHasCrow(array $state, int $i, int $at): bool
{
    return ($state['crow']['tile'] ?? null) === $i && $state['crow']['until'] > $at && hbHubFarmIsRipe($state, $i, $at)
        && !hbHubFarmIsSafe($state, $i);
}

/**
 * What shooing the crow off tile $i pays: HBHUB_FARM_CROW_SHARE thousandths of what its crop sells for, and at least
 * HBHUB_FARM_CROW_LEAST.
 */
function hbHubFarmCrowCoins(array $state, int $i): int
{
    $crop = HBHUB_FARM_CROPS[$state['tiles'][$i]['crop']];
    return max(HBHUB_FARM_CROW_LEAST, intdiv($crop['sells'] * intdiv($crop['count'][0] + $crop['count'][1], 2) * HBHUB_FARM_CROW_SHARE, 1000));
}

/**
 * At the crow's until: it eats the crop it sits on, and a golden one with it.
 */
function hbHubFarmPeck(array &$state): void
{
    $i = $state['crow']['tile'];
    hbHubFarmNextCrow($state, $state['time']);
    if (!hbHubFarmIsRipe($state, $i, $state['time']) || hbHubFarmIsSafe($state, $i)) {
        return; // harvested, dug up or part of a giant already
    }
    $state['pecked']++;
    if (($state['golden']['tile'] ?? null) === $i) {
        hbHubFarmNextGolden($state, $state['time']);
    }
    hbHubFarmHarvested($state, $i);
    foreach (array_keys($state['drones']) as $n) {
        hbHubFarmWake($state, $n, $state['time'] + 1); // the tile can be work for them now
    }
}

// ----- Coins, the silo and selling

/**
 * Gives the player coins that aren't part of what the farm earns: a golden crop's, or they would make the next one pay more,
 * and a chapter's reward.
 */
function hbHubFarmGain(array &$state, int $coins): void
{
    $state['coins'] += $coins;
    $state['earned'] += $coins;
}

/**
 * Gives the player coins the farm earned, which count for hbHubFarmIncome().
 */
function hbHubFarmEarn(array &$state, int $coins): void
{
    hbHubFarmGain($state, $coins);
    $state['income'] = hbHubFarmIncomeNow($state);
    $state['income']['now'] += $coins;
}

/**
 * The save's income as it is at this time: the time is cut into pieces of HBHUB_FARM_INCOME_MS, and it has the number of the
 * one it is now, what has been earned in it, and what was in the one before.
 */
function hbHubFarmIncomeNow(array $state): array
{
    $income = $state['income'];
    $n = intdiv($state['time'], HBHUB_FARM_INCOME_MS);
    if ($income['n'] === $n) {
        return $income;
    }
    return ['n' => $n, 'now' => 0, 'before' => $income['n'] === $n - 1 ? $income['now'] : 0];
}

/**
 * What the player earns in $ms, going by the last HBHUB_FARM_INCOME_MS: all of the piece it is now, and as much of the one
 * before as is needed to fill it up.
 */
function hbHubFarmIncome(array $state, int $ms): int
{
    ['now' => $now, 'before' => $before] = hbHubFarmIncomeNow($state);
    $last = $now + intdiv($before * (HBHUB_FARM_INCOME_MS - $state['time'] % HBHUB_FARM_INCOME_MS), HBHUB_FARM_INCOME_MS);
    return intdiv($last * $ms, HBHUB_FARM_INCOME_MS);
}

function hbHubFarmSiloCap(array $state): int
{
    return HBHUB_FARM_SILO[hbHubFarmHas($state, 'silo')];
}

function hbHubFarmSiloCount(array $state): int
{
    return array_sum($state['silo']);
}

// The barn (see "The barn" in farmRules.js): the seeds, the fertilizer and the sprinklers and scarecrows not put
// down, up to its cap.

function hbHubFarmBarnCap(array $state): int
{
    return HBHUB_FARM_BARN[hbHubFarmHas($state, 'barn')];
}

function hbHubFarmBarnCount(array $state): int
{
    return array_sum($state['seeds']) + array_sum($state['fertilisers'])
        + array_sum(array_map(static fn (string $id): int => hbHubFarmSpare($state, $id), HBHUB_FARM_PLACED));
}

/**
 * How many more fit in the barn: never under 0, also when an old game has more in it than there's room for.
 */
function hbHubFarmBarnRoom(array $state): int
{
    return max(0, hbHubFarmBarnCap($state) - hbHubFarmBarnCount($state));
}

function hbHubFarmIsUnlocked(array $state, string $crop): bool
{
    return hbHubFarmIsOpen($state, $crop) && (!isset(HBHUB_FARM_CROPS[$crop]['stump']) || $state['vines']['won'] > 0);
}

/**
 * Whether the player has one of that crop's or strain's seeds to plant.
 */
function hbHubFarmHasSeed(array $state, string $id): bool
{
    return ($state['seeds'][$id] ?? 0) > 0;
}

/**
 * How many of the crop in the silo are tasty (Flavour Feed).
 */
function hbHubFarmTasty(array $state, string $crop): int
{
    return $state['tasty'][$crop] ?? 0;
}

/**
 * How many of the crop in the silo are low quality (grown with Purge Powder left in the soil).
 */
function hbHubFarmPoor(array $state, string $crop): int
{
    return $state['poor'][$crop] ?? 0;
}

/**
 * After $count of the crop left the silo for something that doesn't care how good they are: the low quality ones went
 * first, and the tasty ones last.
 */
function hbHubFarmTakeWorst(array &$state, string $crop, int $count): void
{
    if (hbHubFarmPoor($state, $crop) > 0) {
        $state['poor'][$crop] = max(0, $state['poor'][$crop] - $count);
    }
    if (hbHubFarmTasty($state, $crop) > $state['silo'][$crop]) {
        $state['tasty'][$crop] = $state['silo'][$crop];
    }
}

/**
 * Whether the market trades that crop: every one of them, but the one from the heart's stump only once the heart has fallen.
 */
function hbHubFarmIsTraded(array $state, string $crop): bool
{
    return !isset(HBHUB_FARM_CROPS[$crop]['stump']) || $state['vines']['won'] > 0;
}

/**
 * The crops every market has from the start: all but the one from the stump.
 */
function hbHubFarmFirstCrops(): array
{
    return array_keys(array_filter(HBHUB_FARM_CROPS, static fn (array $crop): bool => !isset($crop['stump'])));
}

/**
 * The crop that sells for more that day, the same for everyone. Only someone the market doesn't trade it with yet (hbHubFarmIsTraded())
 * has another one instead, when their game $state is given.
 */
function hbHubFarmHotCrop(int $at, ?array $state = null): string
{
    $day = intdiv($at, HBHUB_FARM_DAY_MS);
    $ids = array_keys(HBHUB_FARM_CROPS);
    $crop = $ids[hbHubFarmRoll(HBHUB_FARM_HOT_SEED, $day, HBHUB_FARM_SALT_HOT, count($ids))];
    if ($state === null || hbHubFarmIsTraded($state, $crop)) {
        return $crop;
    }
    $ids = hbHubFarmFirstCrops();
    return $ids[hbHubFarmRoll(HBHUB_FARM_HOT_SEED, $day, HBHUB_FARM_SALT_BERRY, count($ids))];
}

/**
 * What factory $n pays for the crop, in thousandths of its usual price.
 */
function hbHubFarmFactoryPrice(array $state, int $n, string $crop): int
{
    return min(HBHUB_FARM_PRICE_MOST, hbHubFarmOwnPrice($state, $n, $crop) + $state['stores'][$n][$crop][2]);
}

/**
 * The factory that pays the most for the crop, which is the one that gets it.
 */
function hbHubFarmBestFactory(array $state, string $crop): int
{
    $best = -1;
    $most = -1;
    foreach (HBHUB_FARM_FACTORIES as $n => ['uses' => $uses]) {
        $price = in_array($crop, $uses, true) ? hbHubFarmFactoryPrice($state, $n, $crop) : -1;
        if ($price > $most) {
            $best = $n;
            $most = $price;
        }
    }
    return $best;
}

/**
 * The best price for the crop on the market, in thousandths of its usual one: what the other farms look at.
 */
function hbHubFarmMarketPrice(array $state, string $crop): int
{
    return hbHubFarmFactoryPrice($state, hbHubFarmBestFactory($state, $crop), $crop);
}

// ----- The Collection Book (see "The Collection Book" in farmRules.js and HBHUB_FARM_STICKERS)

/**
 * Gives the player that crop's sticker, when it isn't in the book yet.
 */
function hbHubFarmStick(array &$state, string $crop, string $id): void
{
    $state['stickers']["$crop.$id"] = true;
}

/**
 * Whether the player has that sticker in the crop's row.
 */
function hbHubFarmHasSticker(array $state, string $crop, string $id): bool
{
    return match ($id) {
        'harvested' => ($state['picked'][$crop] ?? 0) > 0,
        'lots' => ($state['picked'][$crop] ?? 0) >= HBHUB_FARM_STICKER_LOTS[$crop],
        default => isset($state['stickers']["$crop.$id"]),
    };
}

/**
 * Whether the player has every sticker in the crop's row, so that it sells for more.
 */
function hbHubFarmIsRowFull(array $state, string $crop): bool
{
    foreach (HBHUB_FARM_STICKERS as $id => $sticker) {
        if ((!isset($sticker['only']) || isset(HBHUB_FARM_CROPS[$crop][$sticker['only']])) && !hbHubFarmHasSticker($state, $crop, $id)) {
            return false;
        }
    }
    return true;
}

/**
 * What the player gets in thousandths of the market's price: 1000, or more when the crop is hot or boosted, or its row in
 * the Collection Book is full.
 */
function hbHubFarmPriceBonus(array $state, string $crop, int $at): int
{
    return 1000 + (hbHubFarmHotCrop($at, $state) === $crop ? HBHUB_FARM_HOT_BONUS : 0) + ($state['priceUntil'] > $at ? HBHUB_FARM_GOLDEN_PRICE_BONUS : 0)
        + (hbHubFarmIsRowFull($state, $crop) ? HBHUB_FARM_STICKER_BONUS : 0);
}

/**
 * Sells up to $count of them at that time, each one to the factory that pays the most by then, and gives back [the coins,
 * how many were sold]. The tasty ones go first, while the price is best, and the low quality ones last. $least: it stops before one whose price times
 * the player's bonus (both in thousandths, hbHubFarmPriceBonus()) is under that, so 0 sells them all. The player doesn't
 * get the coins here, and nothing leaves the silo: that's hbHubFarmSold(). Once the factory that pays the most is full, one
 * more changes nothing there, so all the rest sell at that price and are counted at once: a big silo holds 100,000.
 */
function hbHubFarmSale(array &$state, string $crop, int $count, int $at, int $least = 0): array
{
    $sells = HBHUB_FARM_CROPS[$crop]['sells'];
    $bonus = hbHubFarmPriceBonus($state, $crop, $at);
    $has = $state['silo'][$crop] ?? 0;
    $good = $has - hbHubFarmPoor($state, $crop); // how many go before the low quality ones
    $thousandths = 0;
    for ($sold = 0; $sold < $count; $sold++) {
        $n = hbHubFarmBestFactory($state, $crop);
        $price = hbHubFarmFactoryPrice($state, $n, $crop);
        if ($price * $bonus < $least) {
            break;
        }
        $extra = intdiv($price * HBHUB_FARM_TASTY_BONUS, 1000); // for a tasty one
        $less = intdiv($price * HBHUB_FARM_POOR_LOSS, 1000); // and for a low quality one
        [$stock, , , $drift] = $state['stores'][$n][$crop];
        if ($stock === HBHUB_FARM_STOCK_FULL && $drift <= 0) {
            $rest = $count - $sold;
            $thousandths += $price * $rest + $extra * max(0, min($rest, hbHubFarmTasty($state, $crop) - $sold)) - $less * max(0, min($count, $has) - max($sold, $good));
            $sold = $count;
            break;
        }
        $thousandths += $price + ($sold < hbHubFarmTasty($state, $crop) ? $extra : 0) - ($sold >= $good && $sold < $has ? $less : 0);
        hbHubFarmDeliverOne($state, $n, $crop);
    }
    return [intdiv($sells * $thousandths * $bonus, 1000000), $sold];
}

/**
 * Takes $count of the crop that hbHubFarmSale() sold out of the silo, the tasty ones first and the low quality ones last, and gives
 * the player the coins.
 */
function hbHubFarmSold(array &$state, string $crop, int $count, int $coins): void
{
    $state['silo'][$crop] -= $count;
    if (hbHubFarmTasty($state, $crop) > 0) {
        $state['tasty'][$crop] = max(0, $state['tasty'][$crop] - $count);
    }
    if (hbHubFarmPoor($state, $crop) > $state['silo'][$crop]) {
        $state['poor'][$crop] = $state['silo'][$crop];
    }
    hbHubFarmEarn($state, $coins);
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

// ----- The market: the factories, the other farms and the prices (the numbers are explained at HBHUB_FARM_MARKET_MS)

/**
 * How big every storage is by now, in thousandths of its size in a new game (HBHUB_FARM_MARKET_GROWS).
 */
function hbHubFarmMarketSize(array $state): int
{
    return min(HBHUB_FARM_MARKET_MOST, 1000 + $state['rounds'] * HBHUB_FARM_MARKET_GROWS);
}

/**
 * How much factory $n wants of the crop, in thousandths: what's missing in its storage, more when it has waited long, and
 * more or less as its demand drifts.
 */
function hbHubFarmDemand(array $state, int $n, string $crop): int
{
    [$stock, $waited, , $drift] = $state['stores'][$n][$crop];
    return max(0, min(HBHUB_FARM_STOCK_FULL, HBHUB_FARM_STOCK_FULL - $stock + $waited + $drift));
}

/**
 * What factory $n would pay for the crop if it was the only one: as little as its demand lets it.
 */
function hbHubFarmOwnPrice(array $state, int $n, string $crop): int
{
    return HBHUB_FARM_PRICE_LEAST + intdiv(HBHUB_FARM_PRICE_DEMAND * hbHubFarmDemand($state, $n, $crop), HBHUB_FARM_STOCK_FULL);
}

/**
 * Puts that many thousandths of the crop in factory $n's storage. What there's no room for goes to its big order, and is
 * gone when it has none.
 */
function hbHubFarmDeliver(array &$state, int $n, string $crop, int $amount): void
{
    [$stock, , , $drift] = $state['stores'][$n][$crop];
    $over = max(0, $stock + $amount - HBHUB_FARM_STOCK_FULL);
    $state['stores'][$n][$crop][0] = $stock + $amount - $over;
    $state['stores'][$n][$crop][3] = $drift > 0 ? max(0, $drift - $over) : $drift;
}

/**
 * Puts one of the crop from the player in factory $n's storage. In a market that has grown it can fill less than a
 * thousandth, so what's left over is kept for the next one: selling one at a time fills as much as selling them all.
 */
function hbHubFarmDeliverOne(array &$state, int $n, string $crop): void
{
    $size = hbHubFarmMarketSize($state);
    $part = $state['stores'][$n][$crop][4] + HBHUB_FARM_CROPS[$crop]['fills'] * 1000;
    $state['stores'][$n][$crop][4] = $part % $size;
    hbHubFarmDeliver($state, $n, $crop, intdiv($part, $size));
}

/**
 * How many of the other farms sell the crop.
 */
function hbHubFarmSellers(array $state, string $crop): int
{
    return count(array_filter(array_keys($state['farms']), static fn (int $n): bool => in_array($crop, hbHubFarmCropsOf($state, $n), true)));
}

/**
 * The market of a new game: the farms spread evenly, and every storage as full as the others, so every price is the usual one.
 */
function hbHubFarmOpenMarket(array &$state): void
{
    $ids = array_keys(HBHUB_FARM_CROPS);
    $traded = hbHubFarmFirstCrops();
    $first = hbHubFarmRoll($state['seed'], 0, HBHUB_FARM_SALT_MARKET_START, count($traded));
    foreach (HBHUB_FARM_FARMS as $n => $farm) {
        $state['farms'][$n] = $traded[($first + $n) % count($traded)];
    }
    foreach (HBHUB_FARM_FACTORIES as $n => ['uses' => $all]) {
        $uses = array_values(array_intersect($all, $traded));
        $first = hbHubFarmRoll($state['seed'], $n + 1, HBHUB_FARM_SALT_MARKET_START, count($uses));
        $state['factories'][$n] = [];
        for ($need = 0; $need < HBHUB_FARM_FACTORY_NEEDS; $need++) {
            $state['factories'][$n][] = $uses[($first + $need) % count($uses)];
        }
        $state['stores'][$n] = array_fill_keys($all, [HBHUB_FARM_STOCK_START, 0, 0, 0, 0]);
    }
    foreach ($ids as $id) {
        $state['pricesBefore'][$id] = hbHubFarmMarketPrice($state, $id);
        $state['prices'][$id] = [];
    }
}

/**
 * Moves every factory's demand for each of its crops a bit away from what's missing in its storage, or back towards it.
 */
function hbHubFarmDrift(array &$state, int $counter): void
{
    $luck = $counter; // one number for each storage, in the order of HBHUB_FARM_FACTORIES: a save's own order can be another
    foreach (HBHUB_FARM_FACTORIES as $n => ['uses' => $uses]) {
        foreach ($uses as $id) {
            $drift = $state['stores'][$n][$id][3];
            $back = intdiv(abs($drift) * HBHUB_FARM_DRIFT_BACK, 1000);
            $drift += $drift > 0 ? -$back : $back;
            $drift += hbHubFarmRoll($state['seed'], $luck, HBHUB_FARM_SALT_DRIFT, 2 * HBHUB_FARM_DRIFT_STEP + 1) - HBHUB_FARM_DRIFT_STEP;
            $rush = hbHubFarmRoll($state['seed'], $luck, HBHUB_FARM_SALT_RUSH, 2 * HBHUB_FARM_RUSH_ROUNDS);
            $drift += [HBHUB_FARM_RUSH, -HBHUB_FARM_RUSH][$rush] ?? 0;
            $state['stores'][$n][$id][3] = max(-HBHUB_FARM_RUSH, min(HBHUB_FARM_RUSH, $drift));
            $luck++;
        }
    }
}

/**
 * The end of a round: how long each factory has waited for its crops, and what it pays over its own price to get them
 * before the others do. They all look at the prices from before any of them changes.
 */
function hbHubFarmOutbid(array &$state): void
{
    $prices = []; // crop => factory => what it pays
    foreach ($state['stores'] as $n => $store) {
        foreach (array_keys($store) as $id) {
            $prices[$id][$n] = hbHubFarmFactoryPrice($state, $n, $id);
        }
    }
    foreach ($state['stores'] as $n => $store) {
        foreach ($store as $id => [$stock, $waited, $raise]) {
            $waited += $stock < HBHUB_FARM_STOCK_LOW ? HBHUB_FARM_WAIT_STEP : -HBHUB_FARM_WAIT_STEP;
            $state['stores'][$n][$id][1] = min(HBHUB_FARM_WAIT_MAX, max(0, $waited));
            if (hbHubFarmDemand($state, $n, $id) < HBHUB_FARM_DEMAND_HIGH) {
                $state['stores'][$n][$id][2] = intdiv($raise, 2);
                continue;
            }
            $own = hbHubFarmOwnPrice($state, $n, $id);
            $others = max([0, ...array_values(array_diff_key($prices[$id], [$n => 0]))]);
            $state['stores'][$n][$id][2] = $others > $own ? $others + HBHUB_FARM_PRICE_OUTBID - $own : 0;
        }
    }
}

/**
 * One round, at $state['roundAt']. The farms pick a crop by the prices from before it, and the ones with a harvest bring it
 * one at a time, so each one sees what the last one did to the prices.
 */
function hbHubFarmMarketRound(array &$state): void
{
    $counter = $state['rounds'] * HBHUB_FARM_MARKET_STRIDE;
    $chances = [];
    foreach (HBHUB_FARM_CROPS as $id => $crop) {
        $price = hbHubFarmMarketPrice($state, $id);
        $state['pricesBefore'][$id] = $price;
        $state['prices'][$id][] = $price;
        if (count($state['prices'][$id]) > HBHUB_FARM_PRICES_KEPT) {
            array_shift($state['prices'][$id]);
        }
        $chances[$id] = hbHubFarmIsTraded($state, $id) ? max(1, $price - HBHUB_FARM_FARM_LEAST) ** 2 : 0;
    }

    foreach (HBHUB_FARM_FACTORIES as $n => ['uses' => $uses]) {
        if (hbHubFarmRoll($state['seed'], $counter + $n, HBHUB_FARM_SALT_FACTORY, HBHUB_FARM_FACTORY_ROUNDS) !== 0) {
            continue;
        }
        $needs = $state['factories'][$n];
        $others = array_values(array_filter(array_diff($uses, $needs), static fn (string $id): bool => hbHubFarmIsTraded($state, $id)));
        $new = $others[hbHubFarmRoll($state['seed'], $counter + $n, HBHUB_FARM_SALT_FACTORY_CROP, count($others))];
        $state['factories'][$n] = [...array_slice($needs, 1), $new]; // it has what it needed of the one it has needed the longest
    }

    foreach ($state['stores'] as $n => $store) {
        foreach ($store as $id => [$stock]) {
            if (!hbHubFarmIsTraded($state, $id)) {
                continue; // or its price would only go up until the market opens for it
            }
            $uses = HBHUB_FARM_FACTORY_USES[in_array($id, $state['factories'][$n], true) ? 1 : 0];
            $state['stores'][$n][$id][0] = $stock - intdiv($stock * $uses, 1000);
        }
    }

    hbHubFarmDrift($state, $counter);

    foreach (HBHUB_FARM_FARMS as $n => $farm) {
        $avoids = hbHubFarmAvoidsOf($state, $n);
        $hasToChange = in_array($state['farms'][$n], $avoids, true); // it was asked to stay out of what it grows
        if (!$hasToChange && hbHubFarmRoll($state['seed'], $counter + $n, HBHUB_FARM_SALT_FARM, HBHUB_FARM_FARM_ROUNDS) !== 0) {
            continue;
        }
        $own = array_diff_key($chances, array_flip($avoids));
        $left = hbHubFarmRoll($state['seed'], $counter + $n, HBHUB_FARM_SALT_FARM_CROP, array_sum($own));
        foreach ($own as $id => $chance) {
            $left -= $chance;
            if ($left < 0) {
                $state['farms'][$n] = $id;
                break;
            }
        }
    }

    foreach ($state['farms'] as $n => $id) {
        if (($state['rounds'] + $n) % HBHUB_FARM_FARM_HARVEST !== 0) {
            continue;
        }
        $k = hbHubFarmOwnedKey($state, $n);
        if ($k !== null && !hbHubFarmIsAsBefore($state['owned'][$k])) {
            hbHubFarmBringLoad($state, $k);
            continue;
        }
        $factory = hbHubFarmBestFactory($state, $id);
        if ($k !== null) { // the player's part, at the price from before the load lowers it
            $coins = hbHubFarmCommissionOf(hbHubFarmLoadWorth($state, $id, hbHubFarmFactoryPrice($state, $factory, $id)));
            $state['owned'][$k]['got'] += $coins;
            hbHubFarmEarn($state, $coins);
        }
        hbHubFarmDeliver($state, $factory, $id, HBHUB_FARM_FARM_LOAD);
    }

    hbHubFarmOutbid($state);
    hbHubFarmGoodsRound($state, $counter);
    $state['rounds']++;
    $state['roundAt'] += HBHUB_FARM_MARKET_MS;
}

// ----- Buying farms (see "Buying farms" in farmRules.js and HBHUB_FARM_BUYOUT_COSTS)

/**
 * Whether the player has bought farm $n (its number in HBHUB_FARM_FARMS).
 */
function hbHubFarmIsFarmOwned(array $state, int $n): bool
{
    return in_array($n, array_column($state['owned'], 'farm'), true);
}

/**
 * The crops farm $n stays out of, as the player asked it to: none for one they haven't bought.
 */
function hbHubFarmAvoidsOf(array $state, int $n): array
{
    return array_find($state['owned'], static fn (array $one): bool => $one['farm'] === $n)['avoids'] ?? [];
}

function hbHubFarmIsBuyoutOpen(array $state): bool
{
    return hbHubFarmIsOpen($state, 'buyout');
}

/**
 * The price of the next farm bought, or null when there are no more.
 */
function hbHubFarmBuyoutCost(array $state): ?int
{
    return HBHUB_FARM_BUYOUT_COSTS[count($state['owned'])] ?? null;
}

/**
 * What a load of the crop sells for at that price, in thousandths of its usual one: as many of them as HBHUB_FARM_FARM_LOAD
 * fills, which is more as the market grows.
 */
function hbHubFarmLoadWorth(array $state, string $crop, int $price): int
{
    ['sells' => $sells, 'fills' => $fills] = HBHUB_FARM_CROPS[$crop];
    return intdiv($sells * intdiv(HBHUB_FARM_FARM_LOAD * hbHubFarmMarketSize($state), $fills * 1000) * $price, 1000);
}

/**
 * The player's part of what a bought farm's load sold for.
 */
function hbHubFarmCommissionOf(int $worth): int
{
    return intdiv($worth * HBHUB_FARM_COMMISSION, 10000);
}

// ----- Running a bought farm (see "Running a bought farm" in farmRules.js and HBHUB_FARM_FIELD_PARTS)

/**
 * How it's run when the player hasn't chosen anything there: what one in $state['owned'] has when it's bought.
 */
function hbHubFarmNewRun(): array
{
    return ['field' => array_fill(0, HBHUB_FARM_FIELD_PARTS, null), 'glass' => 0, 'drones' => 0, 'sellAt' => null, 'kept' => []];
}

/**
 * Where farm $n (its number in HBHUB_FARM_FARMS) is in $state['owned'], or null when the player hasn't bought it.
 */
function hbHubFarmOwnedKey(array $state, mixed $n): ?int
{
    return array_find_key($state['owned'], static fn (array $one): bool => $one['farm'] === $n);
}

/**
 * Whether that bought farm goes on exactly as before it was bought.
 */
function hbHubFarmIsAsBefore(array $one): bool
{
    return $one['drones'] === 0 && $one['sellAt'] === null && $one['kept'] === [] && array_all($one['field'], static fn (?string $crop): bool => $crop === null);
}

/**
 * The crops farm $n sells now: the farmer's own pick, or what the player chose for a bought one.
 */
function hbHubFarmCropsOf(array $state, int $n): array
{
    $k = hbHubFarmOwnedKey($state, $n);
    $field = $k === null ? [null] : $state['owned'][$k]['field'];
    return array_values(array_unique(array_map(static fn (?string $crop): string => $crop ?? $state['farms'][$n], $field)));
}

/**
 * What a part of a farm's field brings at most each time, in millionths of a storage.
 */
function hbHubFarmPartMost(array $one): int
{
    return intdiv(intdiv(HBHUB_FARM_FARM_LOAD * 1000, HBHUB_FARM_FIELD_PARTS) * (100 + $one['drones'] * HBHUB_FARM_FARM_DRONE_MORE), 100);
}

/**
 * What that part of the bought farm brings with that crop, or with the farmer's own pick when it's null.
 */
function hbHubFarmPartLoad(array $one, ?string $crop): int
{
    $most = hbHubFarmPartMost($one);
    if ($crop === null) {
        return $most;
    }
    ['grow' => $grow, 'count' => [$least, $highest], 'fills' => $fills] = HBHUB_FARM_CROPS[$crop];
    $regrow = HBHUB_FARM_CROPS[$crop]['regrow'] ?? 0;
    $times = HBHUB_FARM_CROPS[$crop]['times'] ?? 1;
    $grown = intdiv(HBHUB_FARM_FIELD_TILES * ($least + $highest) * $times * HBHUB_FARM_FARM_HARVEST * HBHUB_FARM_MARKET_MS * $fills * 1000, 2 * ($grow + ($times - 1) * $regrow));
    return min($most, intdiv($grown * (100 + $one['drones'] * HBHUB_FARM_FARM_DRONE_MORE), 100));
}

/**
 * What the bought farm harvests for its next load: [[crop, how much], ...], with the parts that have the same crop as one.
 */
function hbHubFarmFieldLoad(array $state, array $one): array
{
    $load = [];
    foreach ($one['field'] as $crop) {
        $id = $crop ?? $state['farms'][$one['farm']];
        $same = array_find_key($load, static fn (array $lot): bool => $lot[0] === $id);
        if ($same === null) {
            $load[] = [$id, hbHubFarmPartLoad($one, $crop)];
        } else {
            $load[$same][1] += hbHubFarmPartLoad($one, $crop);
        }
    }
    return $load;
}

/**
 * What that much of the crop sells for at that price, in thousandths of its usual one.
 */
function hbHubFarmAmountWorth(array $state, string $crop, int $amount, int $price): int
{
    ['sells' => $sells, 'fills' => $fills] = HBHUB_FARM_CROPS[$crop];
    return intdiv(intdiv(intdiv($sells * $amount, $fills) * hbHubFarmMarketSize($state), 1000) * $price, 1000000);
}

/**
 * The bought farm's turn to bring a load ($k: where it is in $state['owned']): it sells what pays enough, both the new
 * harvest and what it kept, and keeps the rest.
 */
function hbHubFarmBringLoad(array &$state, int $k): void
{
    $one = $state['owned'][$k];
    $partMost = hbHubFarmPartMost($one);
    $lots = array_map(static fn (array $lot): array => [$lot[0], $lot[1], $lot[1], 0], $one['kept']); // [crop, how much, how much of it that can be kept, how much is new]
    foreach (hbHubFarmFieldLoad($state, $one) as [$crop, $amount]) {
        $at = array_find_key($lots, static fn (array $lot): bool => $lot[0] === $crop);
        if ($at === null) {
            $at = count($lots);
            $lots[] = [$crop, 0, 0, 0];
        }
        $lots[$at][1] += $amount;
        $lots[$at][2] = max($lots[$at][2], $amount * HBHUB_FARM_FARM_KEEPS);
        $lots[$at][3] = $amount;
    }
    $coins = 0;
    foreach ($lots as $at => [$crop, $left, , $fresh]) {
        $load = max($fresh, $partMost);
        while ($left > 0) {
            $factory = hbHubFarmBestFactory($state, $crop);
            $price = hbHubFarmFactoryPrice($state, $factory, $crop);
            if ($one['sellAt'] !== null && $price < $one['sellAt'] * 10) {
                break;
            }
            $amount = min($load, $left);
            $coins += hbHubFarmCommissionOf(hbHubFarmAmountWorth($state, $crop, $amount, $price));
            hbHubFarmDeliver($state, $factory, $crop, intdiv($amount, 1000));
            $left -= $amount;
        }
        $lots[$at][1] = $left;
    }
    $state['owned'][$k]['got'] += $coins;
    hbHubFarmEarn($state, $coins);
    $room = $partMost * HBHUB_FARM_FIELD_PARTS * HBHUB_FARM_FARM_KEEPS;
    $kept = [];
    foreach ($lots as [$crop, $left, $most]) {
        $amount = min($left, $most, $room);
        if ($amount > 0) {
            $kept[] = [$crop, $amount];
        }
        $room -= $amount;
    }
    $state['owned'][$k]['kept'] = $kept;
}

/**
 * Whether a bought farm can have greenhouses: once the player has unlocked something that only grows in one.
 */
function hbHubFarmIsHouseOnSale(array $state): bool
{
    return array_any(HBHUB_FARM_CROPS, static fn (array $crop, string $id): bool => isset($crop['glass']) && hbHubFarmIsOpen($state, $id));
}

/**
 * Why that crop can't be on that part of the bought farm's field, or null when it can.
 */
function hbHubFarmCantSow(array $state, array $one, mixed $part, mixed $crop): ?string
{
    if (!is_int($part) || $part < 0 || $part >= HBHUB_FARM_FIELD_PARTS) {
        return 'cantSow';
    }
    if ($crop === null) {
        return null;
    }
    $isGlass = is_string($crop) && isset(HBHUB_FARM_CROPS[$crop]['glass']);
    if (!is_string($crop) || !isset(HBHUB_FARM_CROPS[$crop]) || !hbHubFarmIsTraded($state, $crop) || ($isGlass && !hbHubFarmIsOpen($state, $crop))) {
        return 'cantSow';
    }
    return $isGlass && $part >= $one['glass'] ? 'needsHouse' : null;
}

// ----- The Auto Trader (see "The Auto Trader" in farmRules.js and HBHUB_FARM_TRADER_KEEP_MOST)

/**
 * Whether the Shop sells that fertilizer now: it has been unlocked, or the upgrade it needs has been bought.
 */
function hbHubFarmIsOnSale(array $state, string $id): bool
{
    $needs = HBHUB_FARM_FERTILISERS[$id]['needs'] ?? null;
    return hbHubFarmIsOpen($state, $id) && ($needs === null || hbHubFarmHas($state, $needs) > 0);
}

/**
 * Whether that seed or fertilizer can be bought now, and so kept by the Auto Trader.
 */
function hbHubFarmCanKeep(array $state, string $id): bool
{
    return isset(HBHUB_FARM_FERTILISERS[$id]) ? hbHubFarmIsOnSale($state, $id) : hbHubFarmSeedOf($state, $id) !== null && hbHubFarmIsMade($state, $id);
}

/**
 * The Auto Trader's turn, right after a round of the market, at $state['time']: sell, then buy. When it did anything,
 * the drones wake, as a silo with room or new seeds or fertilizer can be work for them.
 */
function hbHubFarmTrade(array &$state): void
{
    if (hbHubFarmHas($state, 'trader') === 0) {
        return;
    }
    $did = false;
    if ($state['sellAt'] !== null) {
        foreach (array_keys(HBHUB_FARM_CROPS) as $id) {
            if (hbHubFarmForSale($state, $id) < 1) {
                continue;
            }
            [$coins, $count] = hbHubFarmSale($state, $id, hbHubFarmForSale($state, $id), $state['time'], $state['sellAt'] * 10000);
            if ($count > 0) {
                hbHubFarmSold($state, $id, $count, $coins);
                $state['traded']['sold'] += $count;
                $state['traded']['got'] += $coins;
                $did = true;
            }
        }
    }
    if ($state['sellGoodsAt'] !== null) {
        foreach (array_keys(HBHUB_FARM_GOODS) as $id) {
            if (hbHubFarmForSale($state, $id) < 1) {
                continue;
            }
            [$coins, $count] = hbHubFarmGoodsSale($state, $id, hbHubFarmForSale($state, $id), $state['sellGoodsAt'] * 10);
            if ($count > 0) {
                hbHubFarmGoodsSold($state, $id, $count, $coins);
                $state['traded']['goods'] += $count;
                $state['traded']['got'] += $coins;
            }
        }
        hbHubFarmUnload($state); // there may be room in the pantry now
    }
    foreach ([...array_keys(HBHUB_FARM_CROPS), ...array_column($state['strains'], 'id'), ...array_keys(HBHUB_FARM_FERTILISERS)] as $id) {
        $isSeed = !isset(HBHUB_FARM_FERTILISERS[$id]);
        $list = $isSeed ? 'seeds' : 'fertilisers';
        $missing = ($state['keep'][$id] ?? 0) - ($state[$list][$id] ?? 0);
        if ($missing < 1 || !hbHubFarmCanKeep($state, $id)) {
            continue;
        }
        $price = $isSeed ? hbHubFarmSeedOf($state, $id)['price'] : HBHUB_FARM_FERTILISERS[$id]['price'];
        $count = min($price > 0 ? min($missing, intdiv($state['coins'], $price)) : $missing, hbHubFarmBarnRoom($state));
        if ($count > 0) {
            $state['coins'] -= $price * $count;
            $state[$list][$id] = ($state[$list][$id] ?? 0) + $count;
            $state['traded']['spent'] += $price * $count;
            $did = true;
        }
    }
    if ($did) {
        foreach (array_keys($state['drones']) as $n) {
            hbHubFarmWake($state, $n, $state['time'] + 1);
        }
    }
}

// ----- Goods: the mill, the press and the kitchen, and the pantry (see "Goods" in farmRules.js and HBHUB_FARM_GOODS)

/**
 * The list in the game that a crop, a good or something with a counter of its own (HBHUB_FARM_LOOSE) is kept in.
 */
function hbHubFarmKeptIn(string $id): string
{
    return isset(HBHUB_FARM_GOODS[$id]) ? 'goods' : (isset(HBHUB_FARM_LOOSE[$id]) ? 'loose' : 'silo');
}

/**
 * Takes $count of that crop or good out for something that doesn't care how good they are, and gives back [how many of
 * them were low quality, how many were tasty].
 */
function hbHubFarmTakeOut(array &$state, string $id, int $count): array
{
    $state[hbHubFarmKeptIn($id)][$id] -= $count;
    if (!isset(HBHUB_FARM_CROPS[$id])) {
        return [0, 0];
    }
    $before = [hbHubFarmPoor($state, $id), hbHubFarmTasty($state, $id)];
    hbHubFarmTakeWorst($state, $id, $count);
    return [$before[0] - hbHubFarmPoor($state, $id), $before[1] - hbHubFarmTasty($state, $id)];
}

function hbHubFarmPantryCap(array $state): int
{
    return HBHUB_FARM_PANTRY[hbHubFarmHas($state, 'pantry')];
}

function hbHubFarmGoodsCount(array $state): int
{
    return array_sum($state['goods']);
}

/**
 * Whether there's somewhere to put a batch of the good: room for the first of it in the pantry, or a contract that still needs it.
 */
function hbHubFarmCanShelve(array $state, string $id): bool
{
    return hbHubFarmGoodsCount($state) < hbHubFarmPantryCap($state) || hbHubFarmContractNeeds($state, $id) > 0;
}

/**
 * Whether the player can make that good: they have the machine and the recipe, and can grow, make or cut all that goes in it.
 */
function hbHubFarmCanMake(array $state, string $id): bool
{
    $good = HBHUB_FARM_GOODS[$id];
    return hbHubFarmHas($state, $good['machine']) > 0 && hbHubFarmIsOpen($state, $id)
        && array_all($good['needs'], static fn (int $count, string $need): bool => isset(HBHUB_FARM_GOODS[$need]) ? hbHubFarmCanMake($state, $need) : (isset(HBHUB_FARM_LOOSE[$need]) ? $state['vines']['plant'] !== null : hbHubFarmIsUnlocked($state, $need)));
}

/**
 * Whether the player has any of the machines.
 */
function hbHubFarmHasMachine(array $state): bool
{
    return array_any(HBHUB_FARM_MACHINES, static fn (string $id): bool => hbHubFarmHas($state, $id) > 0);
}

/**
 * How many batches there's room for in that machine's queue, with the one it's making. 0 without the machine.
 */
function hbHubFarmQueueMost(array $state, string $machine): int
{
    return HBHUB_FARM_MACHINE_QUEUE[hbHubFarmHas($state, $machine) - 1] ?? 0;
}

/**
 * How long a batch of the good takes now, in ms.
 */
function hbHubFarmBatchMs(array $state, string $id): int
{
    $level = max(1, hbHubFarmHas($state, HBHUB_FARM_GOODS[$id]['machine']));
    return intdiv(HBHUB_FARM_GOODS[$id]['ms'] * HBHUB_FARM_MACHINE_SPEED[$level - 1], 100);
}

/**
 * The machine starts on the first batch in its queue, when it has nothing to do and there is one.
 */
function hbHubFarmStartBatch(array &$state, string $machine): void
{
    $it = &$state['machines'][$machine];
    if ($it['doneAt'] !== 0 || $it['queue'] === []) {
        return;
    }
    $it['from'] = $state['time'];
    $it['doneAt'] = $state['time'] + hbHubFarmBatchMs($state, $it['queue'][0]['id']);
}

/**
 * The batch that machine made is done: it goes on the shelf in the pantry, or into the contract, and the next one starts.
 * Without room for it, it waits in the machine (waits), until hbHubFarmUnload() finds some.
 */
function hbHubFarmFinishBatch(array &$state, string $machine): void
{
    $id = $state['machines'][$machine]['queue'][0]['id'];
    if (!hbHubFarmCanShelve($state, $id)) {
        $state['machines'][$machine]['waits'] = true;
        return;
    }
    array_shift($state['machines'][$machine]['queue']);
    $state['machines'][$machine] = ['from' => 0, 'doneAt' => 0, 'waits' => false] + $state['machines'][$machine];
    $makes = HBHUB_FARM_GOODS[$id]['makes'];
    $state['goods'][$id] = ($state['goods'][$id] ?? 0) + $makes; // the last batch always fits, as the last harvest in the silo
    $state['made'][$id] = ($state['made'][$id] ?? 0) + $makes;
    if (hbHubFarmContractNeeds($state, $id) > 0) {
        hbHubFarmFillContract($state);
    }
    hbHubFarmStartBatch($state, $machine);
}

/**
 * The machines with a finished batch in them put it on the shelf, as far as there's room now.
 */
function hbHubFarmUnload(array &$state): void
{
    foreach (HBHUB_FARM_MACHINES as $machine) {
        if ($state['machines'][$machine]['waits']) {
            hbHubFarmFinishBatch($state, $machine);
        }
    }
}

/**
 * The machine whose batch is done first, by that time, or null. One that waits for room isn't looked at here. At the same
 * moment the first in the list goes first.
 */
function hbHubFarmNextMachine(array $state, int $to): ?string
{
    $first = null;
    $at = $to + 1;
    foreach (HBHUB_FARM_MACHINES as $machine) {
        ['doneAt' => $doneAt, 'waits' => $waits] = $state['machines'][$machine];
        if ($doneAt !== 0 && !$waits && $doneAt < $at) {
            $first = $machine;
            $at = $doneAt;
        }
    }
    return $first;
}

/**
 * What the shops pay for the good now, in thousandths of its usual price.
 */
function hbHubFarmGoodPrice(array $state, string $id): int
{
    return HBHUB_FARM_GOODS_LEAST + intdiv(HBHUB_FARM_GOODS_WANTED * $state['goodsWant'][$id], HBHUB_FARM_GOODS_FULL);
}

/**
 * Sells up to $count of the good, each one for what it pays by then, and gives back [the coins, how many were sold].
 * $least: it stops before the price (in thousandths) is under that, so 0 sells them all. As hbHubFarmSale(), it only changes
 * what the shops want: the rest is hbHubFarmGoodsSold(). Once they want no more, the rest sell at the lowest price.
 */
function hbHubFarmGoodsSale(array &$state, string $id, int $count, int $least = 0): array
{
    ['sells' => $sells, 'fills' => $fills] = HBHUB_FARM_GOODS[$id];
    $thousandths = 0;
    for ($sold = 0; $sold < $count; $sold++) {
        $price = hbHubFarmGoodPrice($state, $id);
        if ($price < $least) {
            break;
        }
        if ($state['goodsWant'][$id] === 0) {
            $thousandths += $price * ($count - $sold);
            $sold = $count;
            break;
        }
        $thousandths += $price;
        $state['goodsWant'][$id] = max(0, $state['goodsWant'][$id] - $fills);
    }
    return [intdiv($sells * $thousandths, 1000), $sold];
}

/**
 * Takes $count of the good that hbHubFarmGoodsSale() sold out of the pantry, and gives the player the coins.
 */
function hbHubFarmGoodsSold(array &$state, string $id, int $count, int $coins): void
{
    $state['goods'][$id] -= $count;
    $state['goodsSold']['count'] += $count;
    $state['goodsSold']['got'] += $coins;
    hbHubFarmEarn($state, $coins);
}

/**
 * A round of the market: the shops want a bit more of every good again. $counter is the round's luck.
 */
function hbHubFarmGoodsRound(array &$state, int $counter): void
{
    [$least, $most] = HBHUB_FARM_GOODS_BACK;
    foreach (array_keys(HBHUB_FARM_GOODS) as $n => $id) {
        $state['goodsWant'][$id] = min(HBHUB_FARM_GOODS_FULL, $state['goodsWant'][$id] + $least + hbHubFarmRoll($state['seed'], $counter + $n, HBHUB_FARM_SALT_GOODS_BACK, $most - $least + 1));
    }
}

/**
 * How many of that crop or good the Auto Trader and Sell all may sell: what there is, less what the player keeps back.
 */
function hbHubFarmForSale(array $state, string $id): int
{
    return max(0, ($state[hbHubFarmKeptIn($id)][$id] ?? 0) - ($state['reserve'][$id] ?? 0));
}

// ----- Contracts (see "Contracts" in farmRules.js and HBHUB_FARM_CONTRACT_OFFERS)

/**
 * The crops a contract from factory $n can ask for now, in the order it uses them: the ones the player can plant that
 * aren't too slow. The ones that only grow in a greenhouse take one.
 */
function hbHubFarmContractCrops(array $state, int $n): array
{
    return array_values(array_filter(HBHUB_FARM_FACTORIES[$n]['uses'],
        static fn (string $id): bool => hbHubFarmIsUnlocked($state, $id) && HBHUB_FARM_CROPS[$id]['grow'] <= HBHUB_FARM_CONTRACT_GROW_MOST
            && (!isset(HBHUB_FARM_CROPS[$id]['glass']) || $state['greenhouses'] !== [])));
}

/**
 * Draws a contract: from a factory that has crops to ask for (wheat is always open, so there is one), with 1 to
 * HBHUB_FARM_CONTRACT_KINDS of them, as big, as long and as well paid as that factory's reputation makes it. How many it asks for of a
 * crop that only grows in a greenhouse goes by the tiles in those, and of the others by the whole farm.
 */
function hbHubFarmNewOffer(array &$state): array
{
    $made = $state['contracted']['made']++;
    $factories = array_values(array_filter(array_keys(HBHUB_FARM_FACTORIES), static fn (int $n): bool => hbHubFarmContractCrops($state, $n) !== []));
    $n = $factories[hbHubFarmRoll($state['seed'], $made, HBHUB_FARM_SALT_CONTRACT, count($factories))];
    $crops = hbHubFarmContractCrops($state, $n);
    $kinds = 1 + hbHubFarmRoll($state['seed'], $made, HBHUB_FARM_SALT_CONTRACT_KINDS, min(HBHUB_FARM_CONTRACT_KINDS, count($crops)));
    [$cols, $rows] = HBHUB_FARM_SIZES[hbHubFarmHas($state, 'land')];
    [$least, $most] = HBHUB_FARM_CONTRACT_TILES;
    $known = hbHubFarmReputation($state, $n);
    $big = 1000 + intdiv($known * HBHUB_FARM_REPUTATION_SIZE, 1000); // thousandths of a contract with no reputation
    $wants = [];
    $worth = 0;
    for ($k = 0; $k < $kinds; $k++) {
        $luck = $made * HBHUB_FARM_CONTRACT_KINDS + $k;
        $id = array_splice($crops, hbHubFarmRoll($state['seed'], $luck, HBHUB_FARM_SALT_CONTRACT_CROP, count($crops)), 1)[0];
        $field = isset(HBHUB_FARM_CROPS[$id]['glass']) ? array_sum(array_map(hbHubFarmGlassSize(...), $state['greenhouses'])) : $cols * $rows;
        $tiles = max(1, intdiv($field * ($least + hbHubFarmRoll($state['seed'], $luck, HBHUB_FARM_SALT_CONTRACT_SIZE, $most - $least + 1)) * $big, 1000000));
        ['count' => [$fewest, $mostCount], 'sells' => $sells] = HBHUB_FARM_CROPS[$id];
        $wants[$id] = $tiles * intdiv($fewest + $mostCount, 2);
        $worth += $sells * $wants[$id];
    }
    $pay = HBHUB_FARM_CONTRACT_PAY + intdiv($known * HBHUB_FARM_REPUTATION_PAY, 1000);
    return ['factory' => $n, 'wants' => $wants, 'pays' => intdiv($worth * $pay, 1000), 'rounds' => intdiv(HBHUB_FARM_CONTRACT_ROUNDS * $big, 1000)];
}

/**
 * The goods a contract from factory $n can ask for now: the ones it orders that the player can make. What's made from a greenhouse's
 * crops takes one.
 */
function hbHubFarmContractGoods(array $state, int $n): array
{
    return array_values(array_filter(HBHUB_FARM_FACTORIES[$n]['goods'], static fn (string $id): bool => hbHubFarmCanMake($state, $id) && ($state['greenhouses'] !== [] || !hbHubFarmUsesGlass($id))));
}

/**
 * Draws a contract for goods, from a factory in $factories (the numbers of the ones with goods to ask for), as big, as
 * long and as well paid as that one's reputation makes it. The batches are shared between the goods it asks for, as one
 * kitchen may have to make all of them.
 */
function hbHubFarmNewGoodsOffer(array &$state, array $factories): array
{
    $made = $state['contracted']['made']++;
    $n = $factories[hbHubFarmRoll($state['seed'], $made, HBHUB_FARM_SALT_GOODS_FACTORY, count($factories))];
    $goods = hbHubFarmContractGoods($state, $n);
    $kinds = 1 + hbHubFarmRoll($state['seed'], $made, HBHUB_FARM_SALT_GOODS_KINDS, min(HBHUB_FARM_CONTRACT_GOODS_KINDS, count($goods)));
    [$least, $most] = HBHUB_FARM_CONTRACT_BATCHES;
    $known = hbHubFarmReputation($state, $n);
    $big = 1000 + intdiv($known * HBHUB_FARM_REPUTATION_SIZE, 1000);
    $wants = [];
    $worth = 0;
    for ($k = 0; $k < $kinds; $k++) {
        $luck = $made * HBHUB_FARM_CONTRACT_GOODS_KINDS + $k;
        $id = array_splice($goods, hbHubFarmRoll($state['seed'], $luck, HBHUB_FARM_SALT_GOODS_WHICH, count($goods)), 1)[0];
        $batches = max(1, intdiv(($least + hbHubFarmRoll($state['seed'], $luck, HBHUB_FARM_SALT_GOODS_BATCHES, $most - $least + 1)) * $big, 1000 * $kinds));
        $wants[$id] = $batches * HBHUB_FARM_GOODS[$id]['makes'];
        $worth += HBHUB_FARM_GOODS[$id]['sells'] * $wants[$id];
    }
    $pay = HBHUB_FARM_CONTRACT_GOODS_PAY + intdiv($known * HBHUB_FARM_REPUTATION_PAY, 1000);
    return ['factory' => $n, 'wants' => $wants, 'pays' => intdiv($worth * $pay, 1000), 'rounds' => intdiv(HBHUB_FARM_CONTRACT_ROUNDS * $big, 1000)];
}

/**
 * The next contracts to choose from. One that asks for the same as another is drawn again, up to 10 times for each
 * in all: with only a few crops open there aren't that many different ones. Once the player can make goods that a factory
 * orders, the first one is for goods, and some of the others.
 */
function hbHubFarmNewOffers(array &$state): void
{
    $state['offers'] = [];
    $asked = [];
    $forGoods = array_values(array_filter(array_keys(HBHUB_FARM_FACTORIES), static fn (int $n): bool => hbHubFarmContractGoods($state, $n) !== []));
    for ($tries = 1; count($state['offers']) < HBHUB_FARM_CONTRACT_OFFERS; $tries++) {
        $isForGoods = $forGoods !== [] && ($state['offers'] === []
            || hbHubFarmRoll($state['seed'], $state['contracted']['made'], HBHUB_FARM_SALT_FOR_GOODS, 1000) < HBHUB_FARM_CONTRACT_GOODS);
        $offer = $isForGoods ? hbHubFarmNewGoodsOffer($state, $forGoods) : hbHubFarmNewOffer($state);
        $crops = array_keys($offer['wants']);
        sort($crops);
        if (in_array($crops, $asked, true) && $tries <= HBHUB_FARM_CONTRACT_OFFERS * 10) {
            continue;
        }
        $asked[] = $crops;
        $state['offers'][] = $offer;
    }
}

/**
 * What a contract pays when it's taken, which is paid back if it runs out.
 */
function hbHubFarmContractUpfront(array $contract): int
{
    return intdiv($contract['pays'] * HBHUB_FARM_CONTRACT_UPFRONT, 1000);
}

/**
 * What it costs to break a contract.
 */
function hbHubFarmContractFine(array $contract): int
{
    return intdiv($contract['pays'] * HBHUB_FARM_CONTRACT_FINE, 1000);
}

/**
 * The contract is over: new offers come HBHUB_FARM_CONTRACT_WAIT rounds from now.
 */
function hbHubFarmContractOver(array &$state): void
{
    [$least, $most] = HBHUB_FARM_CONTRACT_WAIT;
    $state['contract'] = null;
    $state['offersAt'] = $state['rounds'] + $least + hbHubFarmRoll($state['seed'], $state['contracted']['made'], HBHUB_FARM_SALT_CONTRACT_WAIT, $most - $least + 1);
}

/**
 * After a round of the market: a contract that ran out is missed and its upfront part is paid back, as far as the coins
 * go, or new offers come when the wait for them is over.
 */
function hbHubFarmContractRound(array &$state): void
{
    if (hbHubFarmHas($state, 'truck') === 0) {
        return;
    }
    if ($state['contract'] !== null) {
        if ($state['contract']['until'] <= $state['rounds']) {
            $state['coins'] = max(0, $state['coins'] - hbHubFarmContractUpfront($state['contract']));
            $state['contracted']['missed']++;
            hbHubFarmReputationAdd($state, $state['contract']['factory'], -HBHUB_FARM_REPUTATION_LOSS);
            hbHubFarmContractOver($state);
        }
    } elseif ($state['offers'] === [] && $state['offersAt'] <= $state['rounds']) {
        hbHubFarmNewOffers($state);
    }
}

/**
 * What an outbreak can ask for now, as far as the player can make it. Fibre comes from the vines, and from Vine Berries once they're gone.
 */
function hbHubFarmOutbreakAsks(array $state): array
{
    return array_values(array_filter(array_keys(HBHUB_FARM_OUTBREAK_ASKS), static fn (string $id): bool => match (true) {
        isset(HBHUB_FARM_LOOSE[$id]) => true,
        isset(HBHUB_FARM_GOODS[$id]) => hbHubFarmCanMake($state, $id),
        default => hbHubFarmIsReached($state, $id),
    }));
}

/**
 * What one of the things an outbreak asks for is worth: what it sells for, or what a fence costs to build on the player's own farm.
 */
function hbHubFarmOutbreakWorth(string $id): int
{
    return HBHUB_FARM_LOOSE[$id]['sells'] ?? HBHUB_FARM_GOODS[$id]['sells'] ?? HBHUB_FARM_VINE_FENCE_COST;
}

/**
 * One of the other farms has an outbreak: one the player hasn't bought, unless they have them all. Each job is for something else until
 * everything has been asked for.
 */
function hbHubFarmNewOutbreak(array &$state): void
{
    $made = $state['outbreaks']['made']++;
    $all = array_keys(array_filter(HBHUB_FARM_FARMS, static fn (array $farm): bool => !isset($farm['isCalm'])));
    $farms = array_values(array_filter($all, static fn (int $n): bool => !hbHubFarmIsFarmOwned($state, $n))) ?: $all;
    [$fewest, $most] = HBHUB_FARM_OUTBREAK_JOBS;
    $count = $fewest + hbHubFarmRoll($state['seed'], $made, HBHUB_FARM_SALT_OUTBREAK_JOBS, $most - $fewest + 1);
    $jobs = [];
    $left = [];
    for ($k = 0; $k < $count; $k++) {
        $luck = $made * $most + $k;
        $left = $left ?: hbHubFarmOutbreakAsks($state);
        [$id] = array_splice($left, hbHubFarmRoll($state['seed'], $luck, HBHUB_FARM_SALT_OUTBREAK_ASK, count($left)), 1);
        [$small, $big, $times] = HBHUB_FARM_OUTBREAK_ASKS[$id];
        $many = ($small + hbHubFarmRoll($state['seed'], $luck, HBHUB_FARM_SALT_OUTBREAK_SIZE, $big - $small + 1)) * $times;
        $jobs[] = ['id' => $id, 'count' => $many, 'pays' => intdiv($many * hbHubFarmOutbreakWorth($id) * HBHUB_FARM_OUTBREAK_PAY, 1000), 'done' => false];
    }
    $state['outbreak'] = [
        'farm' => $farms[hbHubFarmRoll($state['seed'], $made, HBHUB_FARM_SALT_OUTBREAK, count($farms))],
        'jobs' => $jobs,
        'bonus' => intdiv(array_sum(array_column($jobs, 'pays')) * HBHUB_FARM_OUTBREAK_BONUS, 1000),
        'until' => $state['rounds'] + HBHUB_FARM_OUTBREAK_ROUNDS,
    ];
}

/**
 * The outbreak is over, with all of its jobs done or not: it's quiet for a good while from now.
 */
function hbHubFarmOutbreakOver(array &$state): void
{
    [$least, $most] = HBHUB_FARM_OUTBREAK_WAIT;
    $state['outbreak'] = null;
    $state['outbreakAt'] = $state['rounds'] + $least + hbHubFarmRoll($state['seed'], $state['outbreaks']['made'], HBHUB_FARM_SALT_OUTBREAK_WAIT, $most - $least + 1);
}

/**
 * After a round of the market: an outbreak that ran out is over, which costs nothing, or the next one comes when it's time for it.
 */
function hbHubFarmOutbreakRound(array &$state): void
{
    if ($state['outbreak'] !== null) {
        if ($state['outbreak']['until'] <= $state['rounds']) {
            hbHubFarmOutbreakOver($state);
        }
        return;
    }
    if ($state['vines']['wave'] < HBHUB_FARM_OUTBREAK_WAVE || hbHubFarmHas($state, 'truck') === 0) {
        return;
    }
    if ($state['outbreakAt'] === 0) {
        $state['outbreakAt'] = $state['rounds'] + HBHUB_FARM_OUTBREAK_FIRST;
    } elseif ($state['outbreakAt'] <= $state['rounds']) {
        hbHubFarmNewOutbreak($state);
    }
}

/**
 * How full factory $n's reputation is now, in thousandths of a full one: what it was from the playing time at on (when it
 * starts falling, or the last time it changed), less what it has fallen in the playing time since.
 */
function hbHubFarmReputation(array $state, int $n): int
{
    [$was, $at] = $state['reputation'][$n];
    return max(0, $was - intdiv(max(0, $state['played'] - $at) * 1000, HBHUB_FARM_REPUTATION_FALL_MS));
}

/**
 * Adds $by to factory $n's reputation (under 0 takes it off), from what it is now. Going up is a contract done for it, so
 * it waits HBHUB_FARM_REPUTATION_WAIT_MS of playing time again before it falls. Going down keeps what's left of that wait, or it
 * falls on from the new number.
 */
function hbHubFarmReputationAdd(array &$state, int $n, int $by): void
{
    $now = hbHubFarmReputation($state, $n);
    $at = $state['reputation'][$n][1];
    $state['reputation'][$n] = $by > 0
        ? [min(1000, $now + $by), $state['played'] + HBHUB_FARM_REPUTATION_WAIT_MS]
        : [max(0, $now + $by), max($at, $state['played'])];
}

/**
 * How many of the crop or good the contract still needs.
 */
function hbHubFarmContractNeeds(array $state, string $crop): int
{
    return ($state['contract']['wants'][$crop] ?? 0) - ($state['contract']['got'][$crop] ?? 0);
}

/**
 * Moves what the silo and the pantry have of what the contract still needs into it, the low quality crops first and the
 * tasty ones last. When that was the last of it, the contract pays the rest and is over.
 */
function hbHubFarmFillContract(array &$state): void
{
    foreach (array_keys($state['contract']['wants']) as $id) {
        $count = min(hbHubFarmContractNeeds($state, $id), $state[hbHubFarmKeptIn($id)][$id] ?? 0);
        if ($count < 1) {
            continue;
        }
        hbHubFarmTakeOut($state, $id, $count);
        $state['contract']['got'][$id] += $count;
    }
    $contract = $state['contract'];
    if ($contract['got'] == $contract['wants']) { // in any order
        hbHubFarmEarn($state, $contract['pays']);
        $state['coins'] -= hbHubFarmContractUpfront($contract); // paid when it was taken
        $state['contracted']['done']++;
        $state['contracted']['goods'] += (int) array_any(array_keys($contract['wants']), static fn (string $id): bool => isset(HBHUB_FARM_GOODS[$id]));
        $state['contracted']['got'] += $contract['pays'];
        hbHubFarmReputationAdd($state, $contract['factory'], HBHUB_FARM_REPUTATION_STEP);
        hbHubFarmContractOver($state);
    }
}

/**
 * Whether there's somewhere to put a harvest of the crop: room in the silo ($room, worked out here when it's null), or a
 * contract that still needs it.
 */
function hbHubFarmCanStore(array $state, string $crop, ?bool $room = null): bool
{
    return ($room ?? hbHubFarmSiloCount($state) < hbHubFarmSiloCap($state)) || hbHubFarmContractNeeds($state, $crop) > 0;
}

/**
 * Takes the crop on ripe tile $i into the contract, as far as that needs it, and the rest into the silo, and gives back
 * how many it gave. $times: how many times as many it gives (a giant pumpkin's tiles), before its genes add to it (see
 * "The DNA Lab"), and being stunted and the weeds take their part. A giant of Giant Growth has its own bonus instead of $times.
 * The combo is the player's, so it's in hbHubFarmMoveHarvest().
 */
function hbHubFarmReap(array &$state, int $i, int $times = 1): int
{
    $id = $state['tiles'][$i]['crop'];
    [$least, $most] = HBHUB_FARM_CROPS[$id]['count'];
    $isTitan = $state['tiles'][$i]['dna']['titan'] ?? false;
    $count = ($least + hbHubFarmRoll($state['seed'], $state['harvests'], HBHUB_FARM_SALT_COUNT, $most - $least + 1) + hbHubFarmFed($state['tiles'][$i], 'more')) * ($isTitan ? 1 : $times);
    $percent = ($isTitan ? HBHUB_FARM_TITAN_HARVEST : 100) + hbHubFarmGene($state['tiles'][$i], 'yield');
    $count = intdiv($count * $percent + hbHubFarmRoll($state['seed'], $state['harvests'], HBHUB_FARM_SALT_YIELD, 100), 100);
    if (($state['tiles'][$i]['dna']['failed'] ?? null) === 'stunted') {
        $count = intdiv($count * HBHUB_FARM_STUNTED_HARVEST + hbHubFarmRoll($state['seed'], $state['harvests'], HBHUB_FARM_SALT_STUNTED, 1000), 1000);
    }
    if (hbHubFarmHasWeeds($state, $i, $state['time'])) {
        $count = intdiv($count * HBHUB_FARM_WEEDY_HARVEST + hbHubFarmRoll($state['seed'], $state['harvests'], HBHUB_FARM_SALT_WEEDY_HARVEST, 1000), 1000);
    }
    $isTasty = hbHubFarmFed($state['tiles'][$i], 'tasty') > 0
        || hbHubFarmRoll($state['seed'], $state['harvests'], HBHUB_FARM_SALT_TASTE, 100) < hbHubFarmGene($state['tiles'][$i], 'taste');
    $state['harvests']++;
    $state['titans'] += $isTitan ? 1 : 0;
    $state['picked'][$id] = ($state['picked'][$id] ?? 0) + $count;
    $state['silo'][$id] = ($state['silo'][$id] ?? 0) + $count; // the last harvest always fits, also when it's a bit more than there's room for
    $state['loose']['fibre'] += HBHUB_FARM_CROPS[$id]['fibre'] ?? 0;
    $hasResidue = $state['tiles'][$i]['residue'];
    if ($isTasty && !$hasResidue) {
        $state['tasty'][$id] = hbHubFarmTasty($state, $id) + $count;
    }
    if ($hasResidue && !$isTasty) { // both is an ordinary harvest
        $state['poor'][$id] = hbHubFarmPoor($state, $id) + $count;
    }
    if ($count > 0) { // the weeds can take all of it, and then there's nothing to put in the book
        if ($isTasty && !$hasResidue) {
            hbHubFarmStick($state, $id, 'tasty');
        }
        if (isset($state['tiles'][$i]['dna'])) {
            hbHubFarmStick($state, $id, 'strain');
        }
        if ($isTitan) {
            hbHubFarmStick($state, $id, 'titan');
        }
        if (isset(HBHUB_FARM_CROPS[$id]['night']) && !hbHubFarmIsDay($state['time'])) {
            hbHubFarmStick($state, 'night', $id);
        }
    }
    if (hbHubFarmContractNeeds($state, $id) > 0) {
        hbHubFarmFillContract($state);
    }
    hbHubFarmHarvested($state, $i);
    return $count;
}

/**
 * Tile $i once its crop has been taken, by a harvest or a crow: it grows back when it can, or else the tile is empty, and
 * tilled again with the Hand Tiller. What was left of Purge Powder in the soil is gone. A plant with the gene Wild Roots can
 * grow back once more after its last harvest, by luck, but only once (dna.regrown), and not when Root Booster did it.
 */
function hbHubFarmHarvested(array &$state, int $i): void
{
    ['crop' => $id, 'left' => $left] = $state['tiles'][$i];
    $again = hbHubFarmFed($state['tiles'][$i], 'again') > 0;
    $state['tiles'][$i]['residue'] = false; // this crop took the last of the powder with it
    if ($left === 0 || !$again) {
        $state['tiles'][$i]['fed'] = null; // used up, but the one that makes it grow back waits for the last harvest
    }
    if ($left > 0 || $again) {
        hbHubFarmSetCrop($state, $i, $id, max(0, $left - 1));
    } elseif ($state['tiles'][$i]['dna'] !== null && !isset($state['tiles'][$i]['dna']['regrown'])
        && hbHubFarmRoll($state['seed'], $state['harvests'], HBHUB_FARM_SALT_WILD_ROOTS, 100) < hbHubFarmGene($state['tiles'][$i], 'wildRoots')) {
        $state['tiles'][$i]['dna']['regrown'] = true;
        hbHubFarmSetCrop($state, $i, $id, 0);
    } else {
        hbHubFarmSetCrop($state, $i, null, 0);
        $state['tiles'][$i]['tilled'] = hbHubFarmHas($state, 'tiller') > 0;
    }
}

/**
 * Harvests tile $i, which can be harvested (hbHubFarmIsReady()), and with it the rest of its giant pumpkin: gives back how
 * many they gave in all.
 */
function hbHubFarmGather(array &$state, int $i): int
{
    $giant = hbHubFarmGiantOf($state, $i);
    $count = 0;
    if ($giant !== null) {
        hbHubFarmStick($state, $state['tiles'][$i]['crop'], 'patch');
    }
    foreach ($giant ?? [$i] as $n) {
        $count += hbHubFarmReap($state, $n, $giant === null ? 1 : HBHUB_FARM_CROPS[$state['tiles'][$n]['crop']]['giant']);
    }
    return $count;
}

// ----- Drones (see "Drones" in farmRules.js and HBHUB_FARM_DRONES)

/**
 * $a divided by $b, rounded down also below 0 (Math.floor() in farmRules.js; intdiv() rounds towards 0).
 */
function hbHubFarmFloorDiv(int $a, int $b): int
{
    $quotient = intdiv($a, $b);
    return $a % $b !== 0 && ($a < 0) !== ($b < 0) ? $quotient - 1 : $quotient;
}

/**
 * The seed the drones plant on that tile, a crop's or a strain's: the one in the plan (see "The drone plan" in
 * farmRules.js), or else the one the player last planted there, or null.
 */
function hbHubFarmCropFor(array $tile): ?string
{
    return $tile['planCrop'] ?? $tile['replant'];
}

/**
 * What the Fertilizer Drone puts on that tile: as hbHubFarmCropFor(), but the fertilizer.
 */
function hbHubFarmFertiliserFor(array $tile): ?string
{
    return $tile['planFed'] ?? $tile['refeed'];
}

/**
 * Whether the Fertilizer Drone can put its fertilizer (hbHubFarmFertiliserFor()) on that tile, but for a ripe crop: it has
 * none now, and the player has one of it.
 */
function hbHubFarmCanRefeed(array $state, array $tile): bool
{
    $id = hbHubFarmFertiliserFor($tile);
    return $tile['tilled'] && $tile['fed'] === null && $id !== null && ($state['fertilisers'][$id] ?? 0) > 0;
}

/**
 * Whether a drone of that kind can purge that tile: it's sick, or an open root or heart, and the player has powder for it.
 */
function hbHubFarmCanPurge(array $state, array $tile, string $kind): bool
{
    return ($tile['sick'] || hbHubFarmCanBurn($state, $tile)) && hbHubFarmHasPurge($state) && in_array('k', HBHUB_FARM_DRONES[$kind]['jobs'], true) && !in_array($kind, $tile['avoid'], true);
}

/**
 * What's known about the tiles, so it's only worked out once while hbHubFarmAdvance() plays a long time: thousands of drone
 * jobs that each look through the whole farm. of: hbHubFarmGiants(), ready: when each giant can be harvested, by its top left
 * tile, soil: hbHubFarmWetEnd() and ripe: hbHubFarmRipeAt() by tile, and first: the first time any crop can be harvested.
 * Each is filled in when it's asked for, so a farm without giants doesn't look for them. None of it goes by what time it is,
 * only by what's on the farm: a drone's job on a tile forgets that tile (hbHubFarmForget()), and everything else that
 * happens, and a job that changes other tiles too, starts a new one.
 * none: by kind of drone, the first moment each tile that has nothing for it could have something (what hbHubFarmDroneLook()
 * gave), and till: until when that's so. That's the same moment, or sooner for a drone that waters: a crop that's ripe
 * before it's dry doesn't need water any more. It passes them by until then. Both go by what the player has, so they're only
 * for the same supplies (hbHubFarmSupplies()).
 * idle: by kind of drone, once one has looked through all of the farm and found nothing: [the first moment there could be
 * something on it, until when that's so, the tiles to look at before that as its keys (the ones other drones were at, and
 * what changed since)].
 */
function hbHubFarmLookOf(): array
{
    return ['of' => null, 'ready' => [], 'soil' => [], 'ripe' => [], 'first' => null, 'none' => [], 'till' => [], 'idle' => [], 'supplies' => null];
}

/**
 * What the drones' work goes by that isn't on the tiles, as one text: the seeds they can plant, the fertilizer they can
 * use, whether there's room for a harvest (or else what the contract still needs) and the golden crop.
 */
function hbHubFarmSupplies(array $state, bool $room): string
{
    $text = ($room ? 'room' : json_encode($state['contract'])) . ',' . ($state['golden']['tile'] ?? '') . ',' . ($state['golden']['until'] ?? '');
    foreach ($state['seeds'] as $id => $count) {
        if ($count > 0 && hbHubFarmHasSeed($state, (string) $id)) {
            $text .= ',' . $id;
        }
    }
    foreach ($state['fertilisers'] as $id => $count) {
        if ($count > 0) {
            $text .= ',' . $id;
        }
    }
    return $text;
}

/**
 * Something changed on tile $i, or on the giant it's part of, and on no other one. $isGiant: a crop that can be a giant came
 * or went there, so other tiles can be giants now, and only the drones that harvest go by those.
 */
function hbHubFarmForget(array &$look, int $i, bool $isGiant): void
{
    $corner = $look['of'][$i] ?? -1;
    foreach ($corner === -1 ? [$i] : hbHubFarmGiantSquare($corner) as $n) {
        unset($look['soil'][$n], $look['ripe'][$n]);
        foreach ($look['till'] as $kind => $_) {
            if (isset($look['idle'][$kind])) {
                $least = $look['idle'][$kind][0];
                if ($least !== HBHUB_FARM_NEVER && ($look['none'][$kind][$n] ?? 0) === $least) {
                    unset($look['idle'][$kind]); // the first moment was this tile's
                } else {
                    $look['idle'][$kind][2][$n] = true;
                }
            }
            unset($look['till'][$kind][$n]);
        }
    }
    $look['ready'] = [];
    $look['first'] = null;
    if (!$isGiant) {
        return;
    }
    $look['of'] = null;
    foreach ($look['till'] as $kind => $_) {
        if (in_array('h', HBHUB_FARM_DRONES[$kind]['jobs'], true)) {
            unset($look['till'][$kind], $look['idle'][$kind]);
        }
    }
}

/**
 * hbHubFarmRipeAt() for tile $i, kept in $look (hbHubFarmLookOf()).
 */
function hbHubFarmRipeBy(array $state, int $i, array &$look): int
{
    if (isset($look['ripe'][$i])) {
        return $look['ripe'][$i];
    }
    $tile = $state['tiles'][$i];
    if ($tile['crop'] === null) {
        return HBHUB_FARM_NEVER; // a giant's tile with a vine on it
    }
    $soil = $look['soil'][$i] ??= hbHubFarmWetEnd($state, $i);
    return $look['ripe'][$i] = hbHubFarmRipeAt($state, $i, hbHubFarmWeedsDue($tile) ? min($soil, $tile['weedsAt']) : $soil);
}

/**
 * The first ms the crop on tile $i can be harvested, if nothing changes until then: a giant is ready when the last of its
 * tiles is ripe. $look: hbHubFarmLookOf().
 */
function hbHubFarmReadyBy(array $state, int $i, array &$look): int
{
    if (!isset(HBHUB_FARM_CROPS[$state['tiles'][$i]['crop']]['giant'])) {
        return hbHubFarmRipeBy($state, $i, $look);
    }
    $corner = ($look['of'] ??= hbHubFarmGiants($state))[$i];
    if ($corner === -1) {
        return hbHubFarmRipeBy($state, $i, $look);
    }
    if (!isset($look['ready'][$corner])) {
        $ready = 0;
        foreach (hbHubFarmGiantSquare($corner) as $n) {
            $ready = max($ready, hbHubFarmRipeBy($state, $n, $look));
        }
        $look['ready'][$corner] = $ready;
    }
    return $look['ready'][$corner];
}

/**
 * Whether the drones can plant their seed (hbHubFarmCropFor()) on tile $i, but for what's there already: the player has one of
 * it, and it can grow there.
 */
function hbHubFarmCanReplant(array $state, int $i): bool
{
    $id = hbHubFarmCropFor($state['tiles'][$i]);
    return $id !== null && hbHubFarmHasSeed($state, $id) && (hbHubFarmHouseOf($state, $i) !== -1 || !hbHubFarmNeedsGlass($state, $id));
}

/**
 * What tile $i has for a drone of that kind now: the job it would do there ('h', 't', 'p', 'x', 'f', 'w', 'k' or 'v'), or else
 * the first moment it could have one there if nothing else changes (its crop getting ripe or dry, weeds coming up, the
 * golden crop on it or its giant fading, Purge Powder being done), HBHUB_FARM_NEVER for never. $room: whether the silo has room for a harvest (hbHubFarmCanStore()).
 * $look: hbHubFarmLookOf(). On a crop the jobs come in the order h, x, f, w, and on empty soil t, p, f. A wilted crop is
 * only work for the drones that clear them ('clears' in HBHUB_FARM_DRONES), and a sick tile only for the ones that can
 * purge it (k).
 */
function hbHubFarmDroneLook(array $state, string $kind, int $i, bool $room, array &$look): string|int
{
    $tile = $state['tiles'][$i];
    if ($tile === null || in_array($kind, $tile['avoid'], true)) {
        return HBHUB_FARM_NEVER;
    }
    if (isset($tile['vine'])) {
        $jobs = HBHUB_FARM_DRONES[$kind]['jobs'];
        if ($tile['vine']['kind'] === 'vine') {
            return in_array('v', $jobs, true) ? 'v' : HBHUB_FARM_NEVER;
        }
        if (hbHubFarmCanPurge($state, $tile, $kind)) {
            return 'k';
        }
        ['hits' => $hits, 'needs' => $needs, 'shut' => $shut] = $state['tiles'][$tile['vine']['root']]['vine'];
        return in_array('k', $jobs, true) && hbHubFarmHasPurge($state) && $hits + 1 < $needs && $shut > $state['time'] ? $shut : HBHUB_FARM_NEVER; // when it opens
    }
    if (hbHubFarmIsTaken($tile)) {
        return HBHUB_FARM_NEVER;
    }
    if ($tile['sick'] && hbHubFarmCanPurge($state, $tile, $kind)) {
        return 'k';
    }
    if (hbHubFarmIsDying($tile, $state['time'])) {
        return $tile['crop'] === null || (HBHUB_FARM_DRONES[$kind]['clears'] ?? false) ? $tile['dying'] : HBHUB_FARM_NEVER;
    }
    if (hbHubFarmIsDead($tile)) {
        return hbHubFarmIsWilted($tile) && (HBHUB_FARM_DRONES[$kind]['clears'] ?? false) ? 't' : HBHUB_FARM_NEVER;
    }
    $jobs = HBHUB_FARM_DRONES[$kind]['jobs'];
    if ($tile['crop'] === null) {
        foreach ($jobs as $job) {
            if ($job === 't' ? !$tile['tilled'] : ($job === 'p' ? $tile['tilled'] && hbHubFarmCanReplant($state, $i) : $job === 'f' && hbHubFarmCanRefeed($state, $tile))) {
                return $job;
            }
        }
        return HBHUB_FARM_NEVER;
    }
    $picks = in_array('h', $jobs, true) && hbHubFarmCanStore($state, $tile['crop'], $room);
    $feeds = in_array('f', $jobs, true) && hbHubFarmCanRefeed($state, $tile);
    $waters = in_array('w', $jobs, true);
    $weeds = hbHubFarmWeedsDue($tile);
    $next = HBHUB_FARM_NEVER;
    if ($picks || $feeds || $waters) { // the rest only need to know about the weeds
        $ripe = $look['ripe'][$i] ?? hbHubFarmRipeBy($state, $i, $look); // ripe now when that's not later (the same as hbHubFarmIsRipe(), and quicker)
        $soil = $look['soil'][$i];
        if ($picks) {
            $ready = hbHubFarmReadyBy($state, $i, $look);
            $goldenTile = $state['golden']['tile'] ?? null;
            if ($ready > $state['time']) {
                $next = $ready;
            } elseif ($goldenTile !== null && ($goldenTile === $i || (isset(HBHUB_FARM_CROPS[$tile['crop']]['giant']) && $look['of'][$i] !== -1 && $look['of'][$goldenTile] === $look['of'][$i]))) {
                $next = $state['golden']['until'];
            } else {
                return 'h';
            }
        }
    }
    if ($weeds && in_array('x', $jobs, true)) {
        if ($tile['weedsAt'] <= $state['time']) {
            return 'x';
        }
        $next = min($next, $tile['weedsAt']);
    }
    if (!($feeds || $waters) || $ripe <= $state['time']) { // a ripe crop needs nothing more until it's harvested
        return $next;
    }
    if ($feeds) {
        return 'f';
    }
    return $soil <= $state['time'] ? 'w' : min($next, $soil); // never for a crop that needs no water
}

/**
 * Whether a drone that does only that job can pass tile $i by without hbHubFarmDroneLook(): only when it would find
 * nothing there, now or later. It's the same, only much quicker on a big farm, where a Weeder or Fertilizer Drone goes
 * through thousands of tiles for each job.
 */
function hbHubFarmDroneSkips(array $state, int $i, string $job, bool $room): bool
{
    $tile = $state['tiles'][$i];
    return match ($job) {
        'h' => $tile['crop'] === null || !hbHubFarmCanStore($state, $tile['crop'], $room),
        't' => $tile['tilled'] && !hbHubFarmIsWilted($tile),
        'p' => $tile['crop'] !== null || !$tile['tilled'] || !hbHubFarmCanReplant($state, $i),
        'x' => !hbHubFarmWeedsDue($tile) && !isset($tile['vine']), // the Weeder Drone cuts vines too
        'f' => !hbHubFarmCanRefeed($state, $tile) && ($tile['vine']['kind'] ?? 'vine') === 'vine', // and the one that purges waits for a root to open
        'w' => $tile['crop'] === null,
    };
}

/**
 * What the drone's level of that upgrade gives, in percent of what a new one has.
 */
function hbHubFarmDroneLevel(array $drone, string $upgrade): int
{
    return HBHUB_FARM_DRONE_UPGRADES[$upgrade]['levels'][$drone['upgrades'][$upgrade]];
}

/**
 * How long a job takes the drone: half of it is the flying, which the blades make shorter, and half the work, which the
 * tools do.
 */
function hbHubFarmDroneEvery(array $drone): int
{
    $flying = intdiv(HBHUB_FARM_DRONES[$drone['kind']]['every'], 2);
    $working = HBHUB_FARM_DRONES[$drone['kind']]['every'] - $flying;
    return intdiv($flying * hbHubFarmDroneLevel($drone, 'blades') + $working * hbHubFarmDroneLevel($drone, 'tools'), 100);
}

/**
 * How much of that is the flying.
 */
function hbHubFarmDroneFlying(array $drone): int
{
    return intdiv(intdiv(HBHUB_FARM_DRONES[$drone['kind']]['every'], 2) * hbHubFarmDroneLevel($drone, 'blades'), 100);
}

/**
 * How many jobs its battery does when it's full.
 */
function hbHubFarmDroneBattery(array $drone): int
{
    return intdiv(HBHUB_FARM_DRONE_CHARGE * hbHubFarmDroneLevel($drone, 'battery'), 100);
}

/**
 * Moves when drone $n looks for work again to the first time on its beat at or after that time, sooner or later. A drone
 * at a charger isn't woken before its battery is full, and one with a job finishes that first.
 */
function hbHubFarmWake(array &$state, int $n, int $time): void
{
    $drone = $state['drones'][$n];
    if ($drone['goal'] !== -1) {
        return;
    }
    $every = hbHubFarmDroneEvery($drone);
    $at = $drone['plug'] === -1 ? $time : max($time, $drone['chargedAt']);
    $state['drones'][$n]['next'] -= $every * hbHubFarmFloorDiv($drone['next'] - $at, $every);
}

/**
 * How long charger $p takes to fill a flat battery: 0 is the barn's plug, 1, 2... the charging stations in the order
 * they were bought, and HBHUB_FARM_BACKPACK_PLUG the Battery Backpack.
 */
function hbHubFarmChargeMs(array $state, int $p): int
{
    if ($p === HBHUB_FARM_BACKPACK_PLUG) {
        return HBHUB_FARM_BACKPACK_CHARGE_MS;
    }
    return $p === 0 ? HBHUB_FARM_BARN_CHARGE_MS : HBHUB_FARM_CHARGERS[$state['chargers'][$p - 1]]['chargeMs'];
}

/**
 * Sends drone $n, whose battery is flat, to the charger that has it full again soonest: once the drones already there or
 * in line for it are done. The first charger wins a tie, with the backpack after the others.
 */
function hbHubFarmPlugIn(array &$state, int $n): void
{
    [$best, $from, $done] = [-1, 0, HBHUB_FARM_NEVER];
    $plugs = [...range(0, count($state['chargers'])), ...(hbHubFarmWears($state, 'backpack') ? [HBHUB_FARM_BACKPACK_PLUG] : [])];
    foreach ($plugs as $p) {
        $free = $state['time'];
        foreach ($state['drones'] as $m => $other) {
            if ($m !== $n && $other['plug'] === $p) {
                $free = max($free, $other['chargedAt']);
            }
        }
        $end = $free + hbHubFarmChargeMs($state, $p);
        if ($end < $done) {
            [$best, $from, $done] = [$p, $free, $end];
        }
    }
    $state['drones'][$n] = ['plug' => $best, 'chargeFrom' => $from, 'chargedAt' => $done] + $state['drones'][$n];
    hbHubFarmWake($state, $n, $done);
}

/**
 * The Battery Backpack is taken off: the drone that charges there goes out again with what its battery has got so far, or in
 * line for another charger when that's nothing yet, as the ones that waited for the backpack do.
 */
function hbHubFarmUnplug(array &$state): void
{
    foreach ($state['drones'] as $n => $drone) {
        if ($drone['plug'] !== HBHUB_FARM_BACKPACK_PLUG || $drone['chargeFrom'] > $state['time']) {
            continue;
        }
        $charged = min($state['time'], $drone['chargedAt']) - $drone['chargeFrom'];
        $got = intdiv(hbHubFarmDroneBattery($drone) * $charged, $drone['chargedAt'] - $drone['chargeFrom']);
        $state['drones'][$n] = ($got > 0 ? ['plug' => -1, 'charge' => $got] : ['chargeFrom' => $state['time'] + 1]) + $drone;
    }
    hbHubFarmReplug($state);
}

/**
 * After there's a new charger or one less, or a drone is sold: the drones still in line for a charger choose again, in the order
 * they'd have started.
 */
function hbHubFarmReplug(array &$state): void
{
    $waiting = array_keys(array_filter($state['drones'], static fn (array $drone): bool => $drone['plug'] !== -1 && $drone['chargeFrom'] > $state['time']));
    usort($waiting, static fn (int $a, int $b): int => [$state['drones'][$a]['chargeFrom'], $a] <=> [$state['drones'][$b]['chargeFrom'], $b]);
    foreach ($waiting as $n) {
        $state['drones'][$n]['plug'] = -1;
    }
    foreach ($waiting as $n) {
        hbHubFarmPlugIn($state, $n);
    }
}

/**
 * The tiles the other drones than $n are flying to or working on, which it leaves to them, as the keys of the array: with
 * the rest of the giant for one that harvests it, and all the tiles a purge reaches (hbHubFarmPurgeArea()). $look: hbHubFarmLookOf().
 */
function hbHubFarmAimedAt(array $state, int $n, bool $room, array &$look): array
{
    $tiles = [];
    foreach ($state['drones'] as $m => $other) {
        $i = $other['goal'];
        if ($m === $n || $i === -1) {
            continue;
        }
        $tile = $state['tiles'][$i];
        $tiles[$i] = true;
        if (hbHubFarmCanPurge($state, $tile, $other['kind'])) {
            foreach (hbHubFarmPurgeArea($state, $i) as $one) {
                $tiles[$one] = true;
            }
        } elseif ($tile['crop'] !== null && isset(HBHUB_FARM_CROPS[$tile['crop']]['giant']) && hbHubFarmDroneLook($state, $other['kind'], $i, $room, $look) === 'h') {
            $corner = ($look['of'] ??= hbHubFarmGiants($state))[$i];
            foreach ($corner === -1 ? [] : hbHubFarmGiantSquare($corner) as $one) {
                $tiles[$one] = true;
            }
        }
    }
    return $tiles;
}

/**
 * Whether that kind of drone only does one of the jobs a Farm Drone does.
 */
function hbHubFarmIsSpecialist(string $kind): bool
{
    return $kind !== 'drone' && array_intersect(HBHUB_FARM_DRONES[$kind]['jobs'], HBHUB_FARM_DRONES['drone']['jobs']) !== [];
}

/**
 * The specialists that are free look for work before a Farm Drone does, also the ones asleep, so it only gets what they
 * leave. When one finds nothing, neither will the others of its kind, so they aren't asked. $look: hbHubFarmLookOf().
 */
function hbHubFarmSpecialistsFirst(array &$state, array &$look): void
{
    if ($state['time'] > $state['lastAction'] + HBHUB_FARM_DRONE_SHIFT_MS) {
        return; // the shift is over, so nobody sets off
    }
    $idle = []; // the kinds with nothing to do
    foreach ($state['drones'] as $m => $other) {
        if (isset($idle[$other['kind']]) || !hbHubFarmIsSpecialist($other['kind']) || $other['goal'] !== -1) {
            continue;
        }
        if ($other['plug'] !== -1 && $other['chargedAt'] > $state['time']) {
            continue; // still charging
        }
        $state['drones'][$m]['next'] = $state['time'];
        hbHubFarmDroneSeek($state, $m, $look);
        if ($state['drones'][$m]['goal'] === -1) {
            $idle[$other['kind']] = true;
        }
    }
}

/**
 * Drone $n's turn, at its time ($state['time']): it does the job it flew out for, if it has one, and looks for the next.
 * $look: hbHubFarmLookOf(), kept from the turn before when nothing else happened since.
 */
function hbHubFarmDroneTurn(array &$state, int $n, array &$look): void
{
    $i = $state['drones'][$n]['goal'];
    $isAll = $i !== -1 && hbHubFarmDroneWork($state, $n, $look);
    if ($i === -1 || $state['drones'][$n]['plug'] === -1) {
        if ($state['drones'][$n]['kind'] === 'drone') {
            hbHubFarmSpecialistsFirst($state, $look);
        }
        hbHubFarmDroneSeek($state, $n, $look);
    }
    if ($i === -1 || (!$isAll && in_array($i, array_column($state['drones'], 'goal'), true))) {
        return; // nothing changed, or it stays there for the next job, or a specialist took that
    }
    $room = hbHubFarmSiloCount($state) < hbHubFarmSiloCap($state);
    $looks = []; // the same for every drone of a kind, and never once one was woken for it
    foreach ($state['drones'] as $m => $other) { // the first of each kind this tile has work for now, or sooner than it'd look: one tile is work for one drone
        if ($m === $n || $other['plug'] !== -1 || $other['goal'] !== -1) {
            continue;
        }
        $found = $isAll ? $state['time'] + 1 : ($looks[$other['kind']] ??= hbHubFarmDroneLook($state, $other['kind'], $i, $room, $look));
        $at = is_int($found) ? $found : $state['time'] + 1;
        if ($at < $other['next']) {
            hbHubFarmWake($state, $m, $at);
        }
        if (!$isAll && $state['drones'][$m]['next'] < $other['next']) {
            $looks[$other['kind']] = HBHUB_FARM_NEVER; // one that's up already may be for another tile
        }
    }
}

/**
 * Drone $n is done with the job on its goal: this is when it happens. It uses one charge, and the last one sends the drone
 * to a charger. When the tile needs nothing any more, as the player or a crow was there first, nothing happens and no
 * charge is used. Gives back whether other tiles can have work now too: after a giant's and a purge, which change them, a cut vine,
 * as what grew from it is gone too, and after nothing, as the others also stayed away from the tiles around it (hbHubFarmAimedAt()).
 * What it changed is forgotten in $look (hbHubFarmLookOf()).
 */
function hbHubFarmDroneWork(array &$state, int $n, array &$look): bool
{
    $i = $state['drones'][$n]['goal'];
    $state['drones'][$n] = ['tile' => $i, 'goal' => -1, 'there' => 0] + $state['drones'][$n];
    $job = hbHubFarmDroneLook($state, $state['drones'][$n]['kind'], $i, hbHubFarmSiloCount($state) < hbHubFarmSiloCap($state), $look);
    if (is_int($job)) {
        return true;
    }
    // A giant pumpkin's crop planted, harvested or cleared can change which tiles are giants and when they're ready, also on other tiles
    $isFree = false; // whether a vine it cut freed any tiles
    $crop = match ($job) {
        'h', 't' => $state['tiles'][$i]['crop'],
        'p' => hbHubFarmSeedOf($state, hbHubFarmCropFor($state['tiles'][$i]))['crop'],
        default => null,
    };
    if ($job === 'h') {
        hbHubFarmGather($state, $i);
    } elseif ($job === 't') {
        if ($crop !== null) { // a wilted one: its fertilizer stays in the soil, and it's planted again, as after the shovel
            hbHubFarmSetCrop($state, $i, null, 0);
        }
        $state['tiles'][$i]['tilled'] = true;
    } elseif ($job === 'p') {
        hbHubFarmSow($state, $i, hbHubFarmCropFor($state['tiles'][$i]));
    } elseif ($job === 'x') {
        hbHubFarmSettle($state, $i);
        $state['tiles'][$i]['weeds'] = HBHUB_FARM_NO_WEEDS;
    } elseif ($job === 'f') {
        $id = hbHubFarmFertiliserFor($state['tiles'][$i]);
        hbHubFarmSettle($state, $i);
        $state['fertilisers'][$id]--;
        $state['tiles'][$i]['fed'] = $id;
        hbHubFarmSpoil($state, $i);
    } elseif ($job === 'k') {
        hbHubFarmPurge($state, $i);
    } elseif ($job === 'v') {
        $isFree = hbHubFarmChop($state, [$i], hbHubFarmHas($state, 'vineBlades') > 0 ? HBHUB_FARM_VINE_STEM + 1 : 1) > 0;
    } else {
        hbHubFarmWater($state, $i);
    }
    $state['drones'][$n]['job'] = $job;
    $state['drones'][$n]['done'] = $state['time'];
    $state['drones'][$n]['did'][$job]++;
    $state['droneDone'][$job]++;
    $state['drones'][$n]['charge']--;
    if ($state['drones'][$n]['charge'] === 0) { // that was the last of it
        hbHubFarmPlugIn($state, $n);
        hbHubFarmFlew($state, hbHubFarmSpotOf($i), hbHubFarmBarnSpot($state));
    }
    $isGiant = $crop !== null && isset(HBHUB_FARM_CROPS[$crop]['giant']);
    if ($job === 'k' || $job === 'v') {
        $look = hbHubFarmLookOf();
    } else {
        hbHubFarmForget($look, $i, $isGiant);
    }
    return $job === 'k' || $isFree || $isGiant;
}

/**
 * Drone $n looks for work, at its time ($state['time']), and sets off for the first tile that has some. Fertilizer goes to a
 * crop before it goes to soil with nothing in it, however far away that crop is. $look: hbHubFarmLookOf().
 */
function hbHubFarmDroneSeek(array &$state, int $n, array &$look): void
{
    $isBack = $state['drones'][$n]['plug'] !== -1;
    if ($isBack) { // back from a charger: hbHubFarmWake() doesn't wake it before it's full
        $state['drones'][$n] = ['plug' => -1, 'charge' => hbHubFarmDroneBattery($state['drones'][$n])] + $state['drones'][$n];
    }
    $drone = $state['drones'][$n];
    $from = $isBack ? hbHubFarmBarnSpot($state) : hbHubFarmSpotOf($drone['tile']);
    $every = hbHubFarmDroneEvery($drone);
    $until = $state['lastAction'] + HBHUB_FARM_DRONE_SHIFT_MS + 1; // after that it's asleep anyway
    if ($state['time'] >= $until) { // it only finished its last job
        $state['drones'][$n]['next'] += $every;
        return;
    }
    $room = hbHubFarmSiloCount($state) < hbHubFarmSiloCap($state);
    // Through the patch a row at a time, from the drone's tile (or the first one after it), and round again from the top:
    // the tiles in the order of their numbers, but without going past the ones that aren't part of it
    [$cols, $rows] = HBHUB_FARM_SIZES[hbHubFarmHas($state, 'land')];
    $open = $cols * $rows;
    [$col, $row] = [$drone['tile'] % HBHUB_FARM_STRIDE, intdiv($drone['tile'], HBHUB_FARM_STRIDE)];
    $start = $row >= $rows ? 0 : ($row * $cols + min($col, $cols)) % $open;
    $jobs = HBHUB_FARM_DRONES[$drone['kind']]['jobs'];
    $usual = array_values(array_diff($jobs, ['k', 'v']));
    $only = count($usual) === 1 ? $usual[0] : null; // a drone with one job passes most tiles by (hbHubFarmDroneSkips())
    $aimed = hbHubFarmAimedAt($state, $n, $room, $look);
    $isUrgent = in_array('k', $jobs, true) && hbHubFarmHasPurge($state)
        && (array_any($state['vines']['on'], static fn (int $i): bool => !isset($aimed[$i]) && hbHubFarmCanPurge($state, $state['tiles'][$i], $drone['kind']))
            || ($state['sickAt'] > 0 && array_any($state['tiles'], static fn (?array $tile, int $i): bool => $tile !== null && !isset($aimed[$i]) && hbHubFarmCanPurge($state, $tile, $drone['kind'])))); // then it passes all the others by
    $passes = $only === 'x' && $state['vines']['on'] !== [] ? 'v' : $only; // a Weeder Drone also stops at the vines
    $supplies = hbHubFarmSupplies($state, $room);
    if ($look['supplies'] !== $supplies) {
        $look['till'] = [];
        $look['idle'] = [];
        $look['supplies'] = $supplies;
    }
    $none = $look['none'][$drone['kind']] ?? [];
    $till = $look['till'][$drone['kind']] ?? [];
    unset($look['none'][$drone['kind']], $look['till'][$drone['kind']]); // or PHP copies all of them the first time they change
    $waters = in_array('w', $jobs, true);
    $now = $state['time'];
    $goal = -1;
    [$least, $end, $changed] = $isUrgent ? [0, 0, []] : $look['idle'][$drone['kind']] ?? [0, 0, []];
    if ($end > $now && $least !== HBHUB_FARM_NEVER) {
        foreach ($aimed as $i => $_) {
            if (($none[$i] ?? 0) === $least) {
                $end = 0; // the first moment is on a tile this one leaves to another drone, so it has to look for the next one
                break;
            }
        }
    }
    $isQuick = $end > $now;
    if ($isQuick) { // the last one of its kind found nothing, so only what changed since can have work: the first of those from here
        $far = 2 * $open;
        foreach ($changed as $i => $_) {
            if (isset($aimed[$i])) {
                continue;
            }
            $job = $only !== null && hbHubFarmDroneSkips($state, $i, $only, $room) ? HBHUB_FARM_NEVER : hbHubFarmDroneLook($state, $drone['kind'], $i, $room, $look);
            if (is_int($job)) {
                $none[$i] = $job;
                $till[$i] = $waters && ($look['ripe'][$i] ?? 0) > $now ? min($job, $look['ripe'][$i]) : $job;
                $least = min($least, $job);
                $end = min($end, $till[$i]);
                unset($changed[$i]);
                continue;
            }
            $past = (intdiv($i, HBHUB_FARM_STRIDE) * $cols + $i % HBHUB_FARM_STRIDE - $start + $open) % $open;
            if ($job === 'f' && $state['tiles'][$i]['crop'] === null) {
                $past += $open; // nothing planted there yet, so it can wait for the crops
            }
            if ($past < $far) {
                [$far, $goal] = [$past, $i];
            }
        }
    } else {
        $least = HBHUB_FARM_NEVER;
        $end = HBHUB_FARM_NEVER;
        $changed = array_diff_key($aimed, [-1 => true]);
    }
    for ($k = 0; !$isQuick && $k < $open; $k++) {
        $spot = ($start + $k) % $open;
        $i = intdiv($spot, $cols) * HBHUB_FARM_STRIDE + $spot % $cols;
        if ($goal !== -1 && $state['tiles'][$i]['crop'] === null) {
            continue; // it has soil to go to already, so only a crop is better: this is what keeps a big bare farm quick
        }
        if (isset($aimed[$i])) {
            continue; // that drone wakes the others when it's done there
        }
        if (!$isUrgent && ($till[$i] ?? 0) > $now) {
            if ($none[$i] < $least) {
                $least = $none[$i];
            }
            if ($till[$i] < $end) {
                $end = $till[$i];
            }
            continue;
        }
        $tile = $state['tiles'][$i];
        // Most of the tiles hbHubFarmDroneSkips() passes by, without calling it: this loop is most of the work of a long time away
        if (!$isUrgent && match ($passes) {
            null => false,
            'p' => $tile['crop'] !== null,
            't' => $tile['tilled'] && ($tile['crop'] === null || ($tile['dying'] === 0 && $tile['dna'] === null)),
            'x' => $tile['crop'] === null || $tile['weeds'] >= HBHUB_FARM_WEEDS[1],
            'v' => ($tile['crop'] === null || $tile['weeds'] >= HBHUB_FARM_WEEDS[1]) && !isset($tile['vine']),
            'f' => $tile['fed'] !== null,
            default => $tile['crop'] === null, // h and w
        }) {
            $none[$i] = $till[$i] = HBHUB_FARM_NEVER;
            continue;
        }
        if ($isUrgent) {
            if (!hbHubFarmCanPurge($state, $tile, $drone['kind'])) {
                continue;
            }
        } elseif ($only !== null && hbHubFarmDroneSkips($state, $i, $only, $room)) {
            $none[$i] = $till[$i] = HBHUB_FARM_NEVER;
            continue;
        }
        $job = hbHubFarmDroneLook($state, $drone['kind'], $i, $room, $look);
        if (is_int($job)) {
            $none[$i] = $job;
            $till[$i] = $waters && ($look['ripe'][$i] ?? 0) > $now ? min($job, $look['ripe'][$i]) : $job;
            $least = min($least, $job);
            $end = min($end, $till[$i]);
            continue;
        }
        if ($job === 'f' && $tile['crop'] === null) { // nothing planted there yet, so it can wait for the crops
            if ($goal === -1) {
                $goal = $i; // the first of them, if no crop further on needs it
            }
            continue;
        }
        $goal = $i;
        break;
    }
    $until = min($until, $least);
    $look['none'][$drone['kind']] = $none;
    $look['till'][$drone['kind']] = $till;
    if ($isQuick || ($goal === -1 && !$isUrgent)) {
        $look['idle'][$drone['kind']] = [$least, $end, $changed];
    }
    if ($goal !== -1) {
        $i = $goal;
        hbHubFarmFlew($state, $from, hbHubFarmSpotOf($i));
        $there = $state['time'] + ($isBack || $drone['job'] === null || $i !== $drone['tile'] ? hbHubFarmDroneFlying($drone) : 0); // over it already (a new one comes from the barn): all of the time is work
        $state['drones'][$n] = ['goal' => $i, 'there' => $there, 'next' => $drone['next'] + $every] + $drone;
        return;
    }
    if ($isBack) {
        hbHubFarmFlew($state, $from, hbHubFarmSpotOf($drone['tile'])); // nothing to do, so it's back over its last tile
    }
    $state['drones'][$n]['next'] += $every * max(1, intdiv(max(0, $until - $drone['next']) + $every - 1, $every));
}

/**
 * The drone whose turn is first, by that time and in their shift (or later, to finish its job), or -1. At the same time a
 * Farm Drone goes last, and else the first bought first.
 */
function hbHubFarmNextDrone(array $state, int $to): int
{
    $end = min($to, $state['lastAction'] + HBHUB_FARM_DRONE_SHIFT_MS);
    $first = -1;
    foreach ($state['drones'] as $n => $drone) {
        if ($drone['next'] > ($drone['goal'] === -1 ? $end : $to)) {
            continue;
        }
        $than = $first === -1 ? null : $state['drones'][$first];
        if ($than === null || $drone['next'] < $than['next'] || ($drone['next'] === $than['next'] && $than['kind'] === 'drone' && $drone['kind'] !== 'drone')) {
            $first = $n;
        }
    }
    return $first;
}

/**
 * How many drones of that kind the player has.
 */
function hbHubFarmDroneCount(array $state, string $kind): int
{
    return count(array_filter($state['drones'], static fn (array $drone): bool => $drone['kind'] === $kind));
}

/**
 * How many charging stations of that kind have been bought.
 */
function hbHubFarmChargerCount(array $state, string $kind): int
{
    return count(array_keys($state['chargers'], $kind, true));
}

// ----- The moves (MOVES in farmRules.js). Each gives back null when it's done, or why it can't be: the same word as there.
// $i is any whole number and $id and $count anything at all, since they come from the browser

/**
 * ["t", tile]: till it, and with the Better Hoe also the first one next to it that needs it.
 */
function hbHubFarmMoveTill(array &$state, int $i): ?string
{
    $tile = $state['tiles'][$i] ?? null;
    if ($tile === null || $tile['tilled'] || hbHubFarmIsTaken($tile)) {
        return 'cantTill';
    }
    $state['tiles'][$i]['tilled'] = true;
    if (hbHubFarmHas($state, 'hoe') > 0) {
        foreach ([[1, 0], [-1, 0], [0, 1], [0, -1]] as [$cols, $rows]) {
            $other = hbHubFarmBeside($state, $i, $cols, $rows);
            if ($other !== -1 && !$state['tiles'][$other]['tilled'] && !hbHubFarmIsTaken($state['tiles'][$other])) {
                $state['tiles'][$other]['tilled'] = true;
                break;
            }
        }
    }
    return null;
}

/**
 * ["p", tile, seed]: plant one of that crop's or strain's seeds. Some crops only grow in a greenhouse.
 */
function hbHubFarmMovePlant(array &$state, int $i, mixed $id): ?string
{
    $tile = $state['tiles'][$i] ?? null;
    if ($tile === null || !$tile['tilled'] || $tile['crop'] !== null || hbHubFarmSeedOf($state, $id) === null) {
        return 'cantPlant';
    }
    if ($tile['sick']) {
        return 'isSick';
    }
    if (hbHubFarmIsDying($tile, $state['time'])) {
        return 'isDying';
    }
    if (hbHubFarmNeedsGlass($state, $id) && hbHubFarmHouseOf($state, $i) === -1) {
        return 'needsGlass';
    }
    if (!hbHubFarmHasSeed($state, $id)) {
        return 'seeds';
    }
    hbHubFarmSow($state, $i, $id);
    $state['tiles'][$i]['replant'] = $id;
    return null;
}

/**
 * ["w", tile]: water it, and with the big can also the ones left and right of it.
 */
function hbHubFarmMoveWater(array &$state, int $i): ?string
{
    if (!hbHubFarmIsShown($state, 'can')) {
        return 'noTool';
    }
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
        hbHubFarmWater($state, $n);
    }
    return null;
}

/**
 * ["h", tile]: harvest it, or all of its giant pumpkin, and catch the golden crop if it's there. A full silo stops the
 * harvest, but not the catch, or a crop the contract needs. A giant is one harvest for the combo.
 */
function hbHubFarmMoveHarvest(array &$state, int $i): ?string
{
    if (!isset($state['tiles'][$i]) || !hbHubFarmIsReady($state, $i, $state['time'])) {
        return 'notRipe';
    }
    $isGolden = $state['golden'] !== null && in_array($state['golden']['tile'], hbHubFarmGiantOf($state, $i) ?? [$i], true);
    if ($isGolden) {
        hbHubFarmCatchGolden($state);
    }
    if (!hbHubFarmCanStore($state, $state['tiles'][$i]['crop'])) {
        return $isGolden ? null : 'siloFull';
    }

    $sells = HBHUB_FARM_CROPS[$state['tiles'][$i]['crop']]['sells'];
    $count = hbHubFarmGather($state, $i);

    $state['combo']['count'] = $state['time'] < $state['combo']['until'] ? $state['combo']['count'] + 1 : 0;
    $state['combo']['until'] = $state['time'] + HBHUB_FARM_COMBO_MS;
    $owed = $state['rest'] + $sells * $count * hbHubFarmComboPercent($state);
    $state['rest'] = $owed % 100;
    hbHubFarmEarn($state, intdiv($owed, 100));
    return null;
}

/**
 * ["d", tile]: dig up the crop, or take the sprinkler, scarecrow, solar panel or wind turbine back to put somewhere else (it goes in the barn, also a full one).
 * Fertilizer stays in the soil, and the drones don't plant or fertilize there again without a plan for it. It's also what
 * takes a sickness away, from a crop or bare soil, and then the fertilizer goes with it. Digging up a wilted crop is only
 * clearing up, so there the drones do go on. One that's still dying has to wilt first.
 */
function hbHubFarmMoveDig(array &$state, int $i): ?string
{
    if (!hbHubFarmIsShown($state, 'shovel')) {
        return 'noTool';
    }
    $tile = $state['tiles'][$i] ?? null;
    foreach (HBHUB_FARM_PLACED as $id) {
        if ($tile[$id] ?? false) {
            $tiles = hbHubFarmUnder($state, hbHubFarmCornerOf($state, $i), $id);
            if (array_any($tiles, static fn (int $n): bool => isset($state['tiles'][$n]['vine']))) {
                return 'inVines';
            }
            hbHubFarmSettleAll($state);
            foreach ($tiles as $n) {
                $state['tiles'][$n][$id] = hbHubFarmNewTile()[$id];
            }
            if ($id === 'panel' || $id === 'turbine') {
                $state['power'][$id]--;
                hbHubFarmPowerTurn($state);
            }
            return null;
        }
    }
    if ($tile === null || ($tile['crop'] === null && !$tile['sick'])) {
        return 'cantDig';
    }
    if (hbHubFarmIsDying($tile, $state['time'])) {
        return 'isDying';
    }
    if (($state['golden']['tile'] ?? null) === $i) {
        hbHubFarmNextGolden($state, $state['time']);
    }
    hbHubFarmSetCrop($state, $i, null, 0);
    if (!hbHubFarmIsWilted($tile)) {
        $state['tiles'][$i]['replant'] = null;
        $state['tiles'][$i]['refeed'] = null;
    }
    if ($tile['sick']) {
        $state['tiles'][$i]['sick'] = false;
        $state['tiles'][$i]['fed'] = null;
        if (!in_array(true, array_column($state['tiles'], 'sick'), true)) {
            $state['sickAt'] = 0; // that was the last of it
        }
    }
    return null;
}

/**
 * ["cut", tile]: hit the vine, the root or the heart on it (see "The vines" in farmRules.js).
 */
function hbHubFarmMoveCut(array &$state, int $i): ?string
{
    $vine = $state['tiles'][$i]['vine'] ?? null;
    if ($vine === null) {
        return 'noVines';
    }
    if ($vine['kind'] === 'vine') {
        $level = hbHubFarmHas($state, 'shears');
        hbHubFarmChop($state, $level === 0 ? [$i] : hbHubFarmVinesAround($state, $i), $level > 1 ? HBHUB_FARM_VINE_STEM + 1 : 1);
        return null;
    }
    $why = hbHubFarmCantStrike($state, $vine['root']);
    if ($why === null) {
        hbHubFarmStrike($state, $vine['root']);
    }
    return $why;
}

/**
 * ["fence", tile, "fibre" or nothing]: put a fence around the root or the heart there, which holds back the next vines it sends out. It's
 * paid for when it's put up, with coins or with fibre. It can be shut, or have vines in front of it.
 */
function hbHubFarmMoveFence(array &$state, int $i, mixed $with): ?string
{
    $vines = $state['vines'];
    if (!hbHubFarmIsOpen($state, 'fence') || $vines['plant'] === null || $vines['won'] > 0) {
        return 'noVines';
    }
    $vine = $state['tiles'][$i]['vine'] ?? null;
    if ($vine === null || $vine['kind'] === 'vine') {
        return 'fenceNoRoot';
    }
    if ($state['tiles'][$vine['root']]['vine']['fence'] > 0) {
        return 'cantFence';
    }
    $why = hbHubFarmPayFence($state, $with === 'fibre', 1);
    if ($why === null) {
        $state['tiles'][$vine['root']]['vine']['fence'] = HBHUB_FARM_VINE_FENCE_HOLDS - hbHubFarmVineGene($state, 'fence');
    }
    return $why;
}

/**
 * Pays for that many fences, with fibre or with coins, or gives back what there's too little of.
 */
function hbHubFarmPayFence(array &$state, bool $withFibre, int $count): ?string
{
    if ($withFibre) {
        if ($state['loose']['fibre'] < HBHUB_FARM_VINE_FENCE_FIBRE * $count) {
            return 'noFibre';
        }
        $state['loose']['fibre'] -= HBHUB_FARM_VINE_FENCE_FIBRE * $count;
        return null;
    }
    if ($state['coins'] < HBHUB_FARM_VINE_FENCE_COST * $count) {
        return 'coins';
    }
    $state['coins'] -= HBHUB_FARM_VINE_FENCE_COST * $count;
    return null;
}

/**
 * ["spray", tile]: a Weedkiller from the pantry on the root or the heart there, so it isn't shut for as long after the next hits. It
 * can be shut already, or have vines in front of it.
 */
function hbHubFarmMoveSpray(array &$state, int $i): ?string
{
    $vine = $state['tiles'][$i]['vine'] ?? null;
    if ($vine === null || $vine['kind'] === 'vine') {
        return 'noRoot';
    }
    if (($state['goods']['weedkiller'] ?? 0) < 1) {
        return 'noWeedkiller';
    }
    if ($state['tiles'][$vine['root']]['vine']['spray'] > 0) {
        return 'isSprayed';
    }
    $state['goods']['weedkiller']--;
    $state['tiles'][$vine['root']]['vine']['spray'] = HBHUB_FARM_VINE_SPRAY;
    return null;
}

/**
 * ["glass", tile]: build a greenhouse with that tile as its top left one, or ["glass", tile, shape] a custom one with that tile as its first
 * (see "Greenhouses" in farmRules.js). It's paid for when it's built, and switched on.
 */
function hbHubFarmMoveGlass(array &$state, int $i, mixed $shape = null): ?string
{
    if ($shape === null) {
        $price = hbHubFarmIsOpen($state, 'greenhouse') ? hbHubFarmCost($state, 'greenhouse') : null;
        $why = $price === null ? 'soldOut' : hbHubFarmCantGlass($state, $i);
    } else {
        $why = hbHubFarmCantDraw($state, $i, $shape);
        $price = $why === null ? hbHubFarmCustomCost($shape) : 0;
    }
    if ($why !== null) {
        return $why;
    }
    if ($state['coins'] < $price) {
        return 'coins';
    }
    $state['coins'] -= $price;
    if ($shape === null) {
        hbHubFarmGet($state, 'greenhouse');
    }
    foreach (hbHubFarmGlassTiles($state, $i, $shape) as $n) {
        hbHubFarmSettle($state, $n);
    }
    $state['greenhouses'][] = ['at' => $i, 'on' => true, 'lit' => false, 'shape' => $shape];
    hbHubFarmShutOut($state);
    hbHubFarmPowerTurn($state);
    return null;
}

/**
 * ["shift", tile, number]: move that greenhouse (its place in $state['greenhouses']) to stand with that tile as its first one, for free.
 * What grows in it stays where it is.
 */
function hbHubFarmMoveShift(array &$state, int $i, mixed $number): ?string
{
    $house = is_int($number) ? $state['greenhouses'][$number] ?? null : null;
    if ($house === null || $house['at'] === $i) {
        return 'cantShift';
    }
    $why = hbHubFarmCantGlass($state, $i, $number, $house['shape']);
    if ($why !== null) {
        return $why;
    }
    $before = hbHubFarmGlassTiles($state, $house['at'], $house['shape']);
    foreach ([...$before, ...hbHubFarmGlassTiles($state, $i, $house['shape'])] as $n) {
        hbHubFarmSettle($state, $n);
    }
    $state['greenhouses'][$number]['at'] = $i;
    hbHubFarmRainOn($state, $before);
    hbHubFarmShutOut($state);
    return null;
}

/**
 * ["redraw", tile, number, shape]: change that custom greenhouse to that shape, with that tile as its first one. What grows there stays, and so do
 * its place in $state['greenhouses'] and its switch. New tiles are paid for, and for the ones that are gone some of the coins come back.
 */
function hbHubFarmMoveRedraw(array &$state, int $i, mixed $number, mixed $shape): ?string
{
    $house = is_int($number) ? $state['greenhouses'][$number] ?? null : null;
    if (($house['shape'] ?? null) === null) {
        return 'noHouse';
    }
    $why = hbHubFarmCantDraw($state, $i, $shape, $number);
    if ($why !== null) {
        return $why;
    }
    if ($house['at'] === $i && $house['shape'] === $shape) {
        return 'cantRedraw';
    }
    $price = hbHubFarmRedrawCost($house, $shape);
    if ($state['coins'] < $price) {
        return 'coins';
    }
    $state['coins'] -= $price;
    $before = hbHubFarmGlassTiles($state, $house['at'], $house['shape']);
    foreach ([...$before, ...hbHubFarmGlassTiles($state, $i, $shape)] as $n) {
        hbHubFarmSettle($state, $n);
    }
    hbHubFarmChargeUp($state); // it has used what the old shape uses until now
    $state['greenhouses'][$number]['at'] = $i;
    $state['greenhouses'][$number]['shape'] = $shape;
    hbHubFarmRainOn($state, $before);
    hbHubFarmShutOut($state);
    hbHubFarmPowerTurn($state);
    return null;
}

/**
 * ["raze", number]: take that greenhouse down, for some of the coins it cost. What grows there stays.
 */
function hbHubFarmMoveRaze(array &$state, mixed $number): ?string
{
    $house = is_int($number) ? $state['greenhouses'][$number] ?? null : null;
    if ($house === null) {
        return 'noHouse';
    }
    $coins = hbHubFarmHouseValue($state, $house);
    $before = hbHubFarmGlassTiles($state, $house['at'], $house['shape']);
    foreach ($before as $n) {
        hbHubFarmSettle($state, $n);
    }
    hbHubFarmChargeUp($state); // as in hbHubFarmMoveRedraw()
    $state['housesMost'] = max($state['housesMost'], count($state['greenhouses']));
    array_splice($state['greenhouses'], $number, 1);
    if ($house['shape'] === null) {
        $state['bought']['greenhouse'] = max(0, hbHubFarmHas($state, 'greenhouse') - 1); // so the next one costs what this one did
    }
    $state['coins'] += $coins;
    hbHubFarmRainOn($state, $before);
    hbHubFarmPowerTurn($state);
    return null;
}

/**
 * ["lamps", number, true or false]: switch that greenhouse (its place in $state['greenhouses']) on or off.
 */
function hbHubFarmMoveLamps(array &$state, mixed $number, mixed $isOn): ?string
{
    if (!is_int($number) || !isset($state['greenhouses'][$number]) || !is_bool($isOn) || $state['greenhouses'][$number]['on'] === $isOn) {
        return 'cantSwitch';
    }
    $state['greenhouses'][$number]['on'] = $isOn;
    hbHubFarmPowerTurn($state);
    return null;
}

/**
 * ["rank", number]: that greenhouse goes one place up the list, before the one that kept its light longer than it.
 */
function hbHubFarmMoveRank(array &$state, mixed $number): ?string
{
    if (!is_int($number) || $number < 1 || !isset($state['greenhouses'][$number])) {
        return 'cantSwitch';
    }
    array_splice($state['greenhouses'], $number - 1, 2, [$state['greenhouses'][$number], $state['greenhouses'][$number - 1]]);
    hbHubFarmPowerTurn($state);
    return null;
}

/**
 * ["back"]: the player is back after so long that the lamps had gone out. Any move lights them again (hbHubFarmApply()), and this
 * is one that does nothing else, for the page to send as soon as somebody is there.
 */
function hbHubFarmMoveBack(array $state): ?string
{
    return $state['power']['resting'] && $state['greenhouses'] !== [] ? null : 'nothingNew';
}

/**
 * ["m", tile]: shoo the crow away from it, or the mole, for a few coins (see "Crows" in farmRules.js).
 */
function hbHubFarmMoveShoo(array &$state, int $i): ?string
{
    $isMole = hbHubFarmHasMole($state, $i, $state['time']);
    if (!$isMole && !hbHubFarmHasCrow($state, $i, $state['time'])) {
        return 'noCrow';
    }
    hbHubFarmEarn($state, hbHubFarmCrowCoins($state, $i));
    $state[$isMole ? 'chased' : 'shooed']++;
    hbHubFarmNextCrow($state, $state['time']);
    return null;
}

/**
 * ["x", tile]: pull the weeds with the Weeder, which has to be bought first. After the first ones they come by luck.
 */
function hbHubFarmMovePullWeeds(array &$state, int $i): ?string
{
    if (hbHubFarmHas($state, 'weeder') === 0) {
        return 'noTool';
    }
    if (!isset($state['tiles'][$i]) || !hbHubFarmHasWeeds($state, $i, $state['time'])) {
        return 'noWeeds';
    }
    hbHubFarmSettle($state, $i);
    $state['tiles'][$i]['weeds'] = HBHUB_FARM_NO_WEEDS;
    hbHubFarmShow($state, 'weeds');
    return null;
}

/**
 * ["s", tile, "scarecrow", "giantSprinkler", "panel" or "turbine"]: put one there, or a sprinkler without a name. One of 2x2 tiles gets that
 * tile as its top left one. Fertilizer in the soil is lost.
 */
function hbHubFarmMovePlace(array &$state, int $i, mixed $id): ?string
{
    $what = $id ?? 'sprinkler';
    if (!in_array($what, HBHUB_FARM_PLACED, true) || hbHubFarmSpare($state, $what) < 1) {
        return 'cantPlace';
    }
    if (!hbHubFarmHasRoom($state, $i, $what)) {
        return in_array($what, HBHUB_FARM_WIDE, true) ? 'noRoom' : 'cantPlace';
    }
    $tiles = hbHubFarmUnder($state, $i, $what);
    if (in_array($what, HBHUB_FARM_OUTDOORS, true) && array_any($tiles, static fn (int $n): bool => hbHubFarmHouseOf($state, $n) !== -1)) {
        return 'underGlass';
    }
    foreach ($tiles as $n) {
        if ($state['tiles'][$n]['sick']) {
            return 'isSick';
        }
    }
    foreach ($tiles as $n) {
        if (hbHubFarmIsDying($state['tiles'][$n], $state['time'])) {
            return 'isDying';
        }
    }
    hbHubFarmSettleAll($state);
    foreach ($tiles as $part => $n) {
        $state['tiles'][$n][$what] = in_array($what, HBHUB_FARM_WIDE, true) ? $part + 1 : true;
        $state['tiles'][$n]['tilled'] = false;
        $state['tiles'][$n]['fed'] = null;
        $state['tiles'][$n]['replant'] = null;
        $state['tiles'][$n]['refeed'] = null;
    }
    if ($what === 'panel' || $what === 'turbine') {
        $state['power'][$what]++;
        hbHubFarmPowerTurn($state);
    }
    return null;
}

/**
 * ["f", tile, fertilizer]: put one on it, which can make it sick. The Fertilizer Drone puts the same one there again after
 * the harvest. Purge Powder is only for the drones.
 */
function hbHubFarmMoveFertilise(array &$state, int $i, mixed $id): ?string
{
    if ($id === HBHUB_FARM_PURGE) {
        return 'onlyDrones';
    }
    $tile = $state['tiles'][$i] ?? null;
    if ($tile === null || !$tile['tilled'] || !is_string($id) || !isset(HBHUB_FARM_FERTILISERS[$id])) {
        return 'cantFertilise';
    }
    if ($tile['sick']) {
        return 'isSick';
    }
    if (hbHubFarmIsDying($tile, $state['time'])) {
        return 'isDying';
    }
    if (hbHubFarmIsDead($tile)) {
        return 'isWilted';
    }
    if ($tile['fed'] !== null) {
        return 'isFed';
    }
    if (hbHubFarmIsRipe($state, $i, $state['time'])) {
        return 'isRipe';
    }
    if (($state['fertilisers'][$id] ?? 0) < 1) {
        return 'fertilisers';
    }
    hbHubFarmSettle($state, $i);
    $state['fertilisers'][$id]--;
    $state['tiles'][$i]['fed'] = $id;
    $state['tiles'][$i]['refeed'] = $id;
    hbHubFarmSpoil($state, $i);
    return null;
}

/**
 * ["v", crop, good or "fibre", how many]: sell them from the silo, the pantry or the counter.
 */
function hbHubFarmMoveSell(array &$state, mixed $id, mixed $count): ?string
{
    if (is_string($id) && isset(HBHUB_FARM_LOOSE[$id])) {
        if (!is_int($count) || $count < 1 || $count > $state['loose'][$id]) {
            return 'cantSell';
        }
        $state['loose'][$id] -= $count;
        hbHubFarmEarn($state, HBHUB_FARM_LOOSE[$id]['sells'] * $count);
        return null;
    }
    if (is_string($id) && isset(HBHUB_FARM_GOODS[$id])) {
        if (!is_int($count) || $count < 1 || $count > ($state['goods'][$id] ?? 0)) {
            return 'cantSell';
        }
        [$coins] = hbHubFarmGoodsSale($state, $id, $count);
        hbHubFarmGoodsSold($state, $id, $count, $coins);
        return null;
    }
    if (!is_string($id) || !isset(HBHUB_FARM_CROPS[$id]) || !is_int($count) || $count < 1 || $count > ($state['silo'][$id] ?? 0)) {
        return 'cantSell';
    }
    [$coins] = hbHubFarmSale($state, $id, $count, $state['time']);
    hbHubFarmSold($state, $id, $count, $coins);
    return null;
}

/**
 * ["g", crop or strain, how many]: get that many of its seeds, in the Shop or the DNA Lab, also the free ones.
 */
function hbHubFarmMoveGetSeeds(array &$state, mixed $id, mixed $count): ?string
{
    $price = hbHubFarmSeedOf($state, $id)['price'] ?? null;
    if ($price === null || !is_int($count) || $count < 1 || $count > HBHUB_FARM_SEEDS_AT_ONCE) {
        return 'cantBuy';
    }
    if (!hbHubFarmIsMade($state, $id)) {
        return 'notMade';
    }
    if ($state['coins'] < $price * $count) {
        return 'coins';
    }
    if ($count > hbHubFarmBarnRoom($state)) {
        return 'barnFull';
    }
    $state['coins'] -= $price * $count;
    $state['seeds'][$id] = ($state['seeds'][$id] ?? 0) + $count;
    return null;
}

/**
 * ["c", fertilizer, how many]: get that many of it in the Shop.
 */
function hbHubFarmMoveGetFertiliser(array &$state, mixed $id, mixed $count): ?string
{
    $one = is_string($id) ? HBHUB_FARM_FERTILISERS[$id] ?? null : null;
    if ($one === null || !hbHubFarmIsOnSale($state, $id) || !is_int($count) || $count < 1) {
        return 'cantBuy';
    }
    if ($state['coins'] < $one['price'] * $count) {
        return 'coins';
    }
    if ($count > hbHubFarmBarnRoom($state)) {
        return 'barnFull';
    }
    $state['coins'] -= $one['price'] * $count;
    $state['fertilisers'][$id] = ($state['fertilisers'][$id] ?? 0) + $count;
    return null;
}

/**
 * ["j", seed, fertilizer, "sprinkler", "giantSprinkler" or "scarecrow", how many]: throw that many of it out of the barn, to make room.
 * Nothing comes back for it. Only sprinklers and scarecrows not put down can go, and they count as never bought, so the
 * next one costs what they did.
 */
function hbHubFarmMoveThrowOut(array &$state, mixed $id, mixed $count): ?string
{
    if (in_array($id, HBHUB_FARM_PLACED, true)) {
        if (!is_int($count) || $count < 1 || $count > hbHubFarmSpare($state, $id)) {
            return 'cantThrow';
        }
        $state['bought'][$id] -= $count;
        return null;
    }
    $list = !is_string($id) ? null : (isset(HBHUB_FARM_FERTILISERS[$id]) ? 'fertilisers' : (hbHubFarmSeedOf($state, $id) !== null ? 'seeds' : null));
    if ($list === null || !is_int($count) || $count < 1 || $count > ($state[$list][$id] ?? 0)) {
        return 'cantThrow';
    }
    $state[$list][$id] -= $count;
    return null;
}

/**
 * ["r", kind]: buy the next drone of that kind in the Shop. It looks for work right away, from the first tile, and
 * then on its own beat.
 */
function hbHubFarmMoveBuyDrone(array &$state, mixed $id): ?string
{
    $drone = is_string($id) ? HBHUB_FARM_DRONES[$id] ?? null : null;
    $price = $drone !== null && hbHubFarmIsOpen($state, $id) ? $drone['costs'][hbHubFarmDroneCount($state, $id)] ?? null : null;
    if ($price === null) {
        return 'soldOut';
    }
    if ($state['coins'] < $price) {
        return 'coins';
    }
    $state['coins'] -= $price;
    $state['drones'][] = ['kind' => $id, 'next' => $state['time'] + 1, 'tile' => 0, 'job' => null, 'done' => 0]
        + hbHubFarmNewDrone($id, ++$state['dronesMade'], $price, $state['played']);
    hbHubFarmFlew($state, hbHubFarmBarnSpot($state), hbHubFarmSpotOf(0));
    $state['milestones'][$id . hbHubFarmDroneCount($state, $id)] ??= $state['played']; // not again after one was sold
    return null;
}

/**
 * What's new about a drone: no is its own number, paid what it cost and since the playing time it was bought at.
 */
function hbHubFarmNewDrone(string $kind, int $no, int $paid, int $since): array
{
    return [
        'no' => $no, 'paid' => $paid, 'since' => $since, 'skin' => null, 'goal' => -1, 'there' => 0,
        'did' => array_fill_keys(HBHUB_FARM_DRONES[$kind]['jobs'], 0),
        'upgrades' => array_fill_keys(array_keys(HBHUB_FARM_DRONE_UPGRADES), 0),
    ] + HBHUB_FARM_CHARGED;
}

/**
 * Where in the list the drone with that number is, or null.
 */
function hbHubFarmFindDrone(array $state, mixed $no): ?int
{
    $n = is_int($no) ? array_search($no, array_column($state['drones'], 'no'), true) : false;
    return $n === false ? null : $n;
}

/**
 * How many percent of what was paid for the drone it's worth now.
 */
function hbHubFarmDroneWorth(array $state, array $drone): int
{
    return max(HBHUB_FARM_DRONE_VALUE_LEAST, HBHUB_FARM_DRONE_VALUE_START - intdiv($state['played'] - $drone['since'], HBHUB_FARM_DRONE_VALUE_STEP_MS));
}

/**
 * What selling the drone gives now.
 */
function hbHubFarmDroneValue(array $state, array $drone): int
{
    return intdiv($drone['paid'] * hbHubFarmDroneWorth($state, $drone), 100);
}

/**
 * What the drone's next level of that upgrade costs, or null when there are no more.
 */
function hbHubFarmUpgradeCost(array $drone, string $upgrade): ?int
{
    $percent = HBHUB_FARM_DRONE_UPGRADES[$upgrade]['costs'][$drone['upgrades'][$upgrade]] ?? null;
    return $percent === null ? null : intdiv(HBHUB_FARM_DRONES[$drone['kind']]['costs'][0] * $percent, 100);
}

/**
 * ["z", number]: sell that drone. The drones in line for a charger choose again, as it may have been before them.
 */
function hbHubFarmMoveSellDrone(array &$state, mixed $no): ?string
{
    $n = hbHubFarmFindDrone($state, $no);
    if ($n === null) {
        return 'noDrone';
    }
    $state['coins'] += hbHubFarmDroneValue($state, $state['drones'][$n]);
    array_splice($state['drones'], $n, 1);
    hbHubFarmReplug($state);
    return null;
}

/**
 * ["u", number, upgrade]: give that drone the next level of it. A better battery comes with the extra jobs charged, but a
 * drone at a charger gets them once it's full.
 */
function hbHubFarmMoveUpgradeDrone(array &$state, mixed $no, mixed $upgrade): ?string
{
    $n = hbHubFarmFindDrone($state, $no);
    if ($n === null) {
        return 'noDrone';
    }
    $drone = $state['drones'][$n];
    $price = is_string($upgrade) && isset(HBHUB_FARM_DRONE_UPGRADES[$upgrade]) ? hbHubFarmUpgradeCost($drone, $upgrade) : null;
    if ($price === null) {
        return 'soldOut';
    }
    if ($state['coins'] < $price) {
        return 'coins';
    }
    $state['coins'] -= $price;
    $before = hbHubFarmDroneBattery($drone);
    $drone['upgrades'][$upgrade]++;
    $drone['paid'] += $price;
    if ($drone['plug'] === -1) {
        $drone['charge'] += hbHubFarmDroneBattery($drone) - $before;
    }
    $state['drones'][$n] = $drone;
    return null;
}

/**
 * ["i", number, skin]: paint that drone, or back in its own colour with null.
 */
function hbHubFarmMovePaintDrone(array &$state, mixed $no, mixed $skin): ?string
{
    $n = hbHubFarmFindDrone($state, $no);
    if ($n === null) {
        return 'noDrone';
    }
    if (($skin !== null && (!is_string($skin) || !isset(HBHUB_FARM_DRONE_SKINS[$skin]))) || $skin === $state['drones'][$n]['skin']) {
        return 'cantPaint';
    }
    $price = $skin === null ? 0 : HBHUB_FARM_DRONE_SKINS[$skin]['cost'];
    if ($state['coins'] < $price) {
        return 'coins';
    }
    $state['coins'] -= $price;
    $state['drones'][$n]['skin'] = $skin;
    return null;
}

/**
 * ["paint", skin]: paint the android, or back in its own colour with null. A skin costs something the first time only.
 */
function hbHubFarmMovePaint(array &$state, mixed $skin): ?string
{
    if (!hbHubFarmIsOpen($state, 'paintShop') || ($skin !== null && (!is_string($skin) || !isset(HBHUB_FARM_ANDROID_SKINS[$skin]))) || $skin === $state['skin']) {
        return 'cantPaint';
    }
    if ($skin !== null && !in_array($skin, $state['skins'], true)) {
        $price = HBHUB_FARM_ANDROID_SKINS[$skin]['cost'];
        if ($state['coins'] < $price) {
            return 'coins';
        }
        $state['coins'] -= $price;
        $state['skins'][] = $skin;
    }
    $state['skin'] = $skin;
    return null;
}

/**
 * ["wear", what, true or false]: put that on the android, or take it off (HBHUB_FARM_ANDROID_WEAR). The Battery Backpack is only a
 * charger while it's on.
 */
function hbHubFarmMoveWear(array &$state, mixed $what, mixed $isOn): ?string
{
    if (!hbHubFarmIsOpen($state, 'paintShop') || !in_array($what, HBHUB_FARM_ANDROID_WEAR, true) || !is_bool($isOn)
        || ($what !== 'light' && hbHubFarmHas($state, $what) === 0) || hbHubFarmWears($state, $what) === $isOn) {
        return 'cantWear';
    }
    $state['off'] = $isOn ? array_values(array_diff($state['off'], [$what])) : [...$state['off'], $what];
    if ($what === 'backpack') {
        $isOn ? hbHubFarmReplug($state) : hbHubFarmUnplug($state);
    }
    return null;
}

/**
 * ["hat", hat]: give the android that hat, or its straw hat again with null. A hat costs something the first time only.
 */
function hbHubFarmMoveHat(array &$state, mixed $hat): ?string
{
    if (!hbHubFarmIsOpen($state, 'paintShop') || ($hat !== null && (!is_string($hat) || !isset(HBHUB_FARM_ANDROID_HATS[$hat]))) || $hat === $state['hat']) {
        return 'cantWear';
    }
    if ($hat !== null && !in_array($hat, $state['hats'], true)) {
        $price = HBHUB_FARM_ANDROID_HATS[$hat]['cost'];
        if ($state['coins'] < $price) {
            return 'coins';
        }
        $state['coins'] -= $price;
        $state['hats'][] = $hat;
    }
    $state['hat'] = $hat;
    return null;
}

/**
 * ["l", tiles, what, value]: plan those tiles for the drones (see "The drone plan" in farmRules.js). $what: 'planCrop' with
 * a crop that's open or a strain (only in greenhouses for one that needs it), 'planFed' with a fertilizer that's on sale (not Purge Powder), or 'avoid' with a list of the kinds of drones that don't
 * work there. null, or [] for avoid, takes that part of the plan away, and null also what was last planted or put there by
 * hand (also under a vine), or else the drones would just go on with that.
 */
function hbHubFarmMovePlan(array &$state, mixed $tiles, mixed $what, mixed $value): ?string
{
    if (!$state['drones']) {
        return 'noDrones';
    }
    if (!is_array($tiles) || !array_is_list($tiles) || !$tiles || count($tiles) > HBHUB_FARM_STRIDE * HBHUB_FARM_STRIDE
        || !array_all($tiles, static fn (mixed $i): bool => is_int($i) && isset($state['tiles'][$i]))) {
        return 'cantPlan';
    }
    if ($what === 'planCrop') {
        if ($value !== null && hbHubFarmSeedOf($state, $value) === null) {
            return 'cantPlan';
        }
        if ($value !== null && hbHubFarmNeedsGlass($state, $value) && array_any($tiles, static fn (int $i): bool => hbHubFarmHouseOf($state, $i) === -1)) {
            return 'needsGlass';
        }
    } elseif ($what === 'planFed') {
        if ($value !== null && !(is_string($value) && isset(HBHUB_FARM_FERTILISERS[$value]) && $value !== HBHUB_FARM_PURGE && hbHubFarmIsOnSale($state, $value))) {
            return 'cantPlan';
        }
    } elseif ($what === 'avoid' && is_array($value) && array_is_list($value)) {
        $kinds = array_values(array_filter(array_keys(HBHUB_FARM_DRONES), static fn (string $kind): bool => in_array($kind, $value, true))); // always in the same order
        if (count($kinds) !== count($value)) {
            return 'cantPlan';
        }
        $value = $kinds;
    } else {
        return 'cantPlan';
    }
    foreach ($tiles as $i) {
        $state['tiles'][$i][$what] = $value;
        if ($value === null) {
            $byHand = ['planCrop' => 'replant', 'planFed' => 'refeed'][$what];
            $state['tiles'][$i][$byHand] = null;
            if (isset($state['tiles'][$i]['vine'])) {
                $state['tiles'][$i]['vine']['under'][$byHand] = null;
            }
        }
    }
    return null;
}

/**
 * ["e", kind]: buy the next charging station of that kind in the Shop. The drones in line for a charger choose again.
 */
function hbHubFarmMoveBuyCharger(array &$state, mixed $id): ?string
{
    $charger = is_string($id) ? HBHUB_FARM_CHARGERS[$id] ?? null : null;
    $price = $charger !== null && hbHubFarmIsOpen($state, $id) ? $charger['costs'][hbHubFarmChargerCount($state, $id)] ?? null : null;
    if ($price === null) {
        return 'soldOut';
    }
    if ($state['coins'] < $price) {
        return 'coins';
    }
    $state['coins'] -= $price;
    $state['chargers'][] = $id;
    $state['milestones'][$id . hbHubFarmChargerCount($state, $id)] = $state['played'];
    hbHubFarmReplug($state);
    return null;
}

/**
 * ["q", farm]: buy that one of the other farms (its number in HBHUB_FARM_FARMS). It goes on as before, and pays a commission
 * on each of its loads from now on.
 */
function hbHubFarmMoveBuyFarm(array &$state, mixed $n): ?string
{
    if (!is_int($n) || !isset(HBHUB_FARM_FARMS[$n]) || hbHubFarmIsFarmOwned($state, $n)) {
        return 'cantBuyFarm';
    }
    $price = hbHubFarmIsBuyoutOpen($state) ? hbHubFarmBuyoutCost($state) : null;
    if ($price === null) {
        return 'soldOut';
    }
    if ($state['coins'] < $price) {
        return 'coins';
    }
    $state['coins'] -= $price;
    $state['owned'][] = ['farm' => $n, 'paid' => $price, 'got' => 0, 'avoids' => []] + hbHubFarmNewRun();
    $state['milestones']['buyout' . count($state['owned'])] = $state['played'];
    return null;
}

/**
 * ["avoid", farm, crops]: ask that bought farm to stay out of those crops from now on, at most HBHUB_FARM_AVOIDS_MOST of them and none with [].
 * If it grows one of them, it picks another in the market's next round, before its next load.
 */
function hbHubFarmMoveAvoid(array &$state, mixed $n, mixed $crops): ?string
{
    if (!is_int($n) || !hbHubFarmIsFarmOwned($state, $n)) {
        return 'notYours';
    }
    if (!is_array($crops) || !array_is_list($crops) || count($crops) > HBHUB_FARM_AVOIDS_MOST
        || array_any($crops, static fn (mixed $id): bool => !is_string($id) || !isset(HBHUB_FARM_CROPS[$id]) || !hbHubFarmIsTraded($state, $id))) {
        return 'cantAvoid';
    }
    $avoids = array_values(array_intersect(array_keys(HBHUB_FARM_CROPS), $crops)); // always in the same order, and each of them once
    if ($avoids === hbHubFarmAvoidsOf($state, $n)) {
        return 'cantAvoid';
    }
    $state['owned'][array_find_key($state['owned'], static fn (array $one): bool => $one['farm'] === $n)]['avoids'] = $avoids;
    return null;
}

/**
 * ["field", farm, part, crop]: that part of the bought farm's field has that crop from now on, or the farmer's own pick with null.
 */
function hbHubFarmMoveField(array &$state, mixed $n, mixed $part, mixed $crop): ?string
{
    $k = hbHubFarmOwnedKey($state, $n);
    if ($k === null) {
        return 'notYours';
    }
    $why = hbHubFarmCantSow($state, $state['owned'][$k], $part, $crop);
    if ($why !== null) {
        return $why;
    }
    if ($state['owned'][$k]['field'][$part] === $crop) {
        return 'cantSow';
    }
    $state['owned'][$k]['field'][$part] = $crop;
    return null;
}

/**
 * ["house", farm]: build a greenhouse there, on the first part without one. ["crew", farm]: buy a drone for that farm. $what: 'glass' or 'drones'.
 */
function hbHubFarmMoveFit(array &$state, mixed $n, string $what): ?string
{
    $k = hbHubFarmOwnedKey($state, $n);
    if ($k === null) {
        return 'notYours';
    }
    $costs = $what === 'drones' ? HBHUB_FARM_FARM_DRONE_COSTS : (hbHubFarmIsHouseOnSale($state) ? HBHUB_FARM_FARM_HOUSE_COSTS : []);
    $price = $costs[$state['owned'][$k][$what]] ?? null;
    if ($price === null) {
        return 'soldOut';
    }
    if ($state['coins'] < $price) {
        return 'coins';
    }
    $state['coins'] -= $price;
    $state['owned'][$k]['paid'] += $price;
    $state['owned'][$k][$what]++;
    return null;
}

/**
 * ["least", farm, percent]: that farm only sells what pays at least that many percent of its usual price, or at any price with null.
 */
function hbHubFarmMoveLeast(array &$state, mixed $n, mixed $percent): ?string
{
    $k = hbHubFarmOwnedKey($state, $n);
    if ($k === null) {
        return 'notYours';
    }
    if ($percent !== null && (!is_int($percent) || $percent < 1 || $percent > HBHUB_FARM_FARM_LEAST_MOST)) {
        return 'cantSellAt';
    }
    $state['owned'][$k]['sellAt'] = $percent;
    return null;
}

/**
 * ["k", seed or fertilizer, how many]: the Auto Trader keeps that many of it from now on, and none with 0.
 */
function hbHubFarmMoveKeep(array &$state, mixed $id, mixed $count): ?string
{
    if (hbHubFarmHas($state, 'trader') === 0) {
        return 'noTrader';
    }
    if (!is_string($id) || !hbHubFarmCanKeep($state, $id) || !is_int($count) || $count < 0 || $count > HBHUB_FARM_TRADER_KEEP_MOST) {
        return 'cantKeep';
    }
    if ($count === 0) {
        unset($state['keep'][$id]);
    } else {
        $state['keep'][$id] = $count;
    }
    return null;
}

/**
 * ["o", percent, "goods"]: the Auto Trader sells every good that pays at least that many percent of its usual price, or every crop
 * without "goods", and none with null.
 */
function hbHubFarmMoveSellAt(array &$state, mixed $percent, mixed $what): ?string
{
    if (hbHubFarmHas($state, 'trader') === 0) {
        return 'noTrader';
    }
    if ($percent !== null && (!is_int($percent) || $percent < 0 || $percent > HBHUB_FARM_TRADER_PERCENT_MOST)) {
        return 'cantSellAt';
    }
    if ($what !== null && $what !== 'goods') {
        return 'cantSellAt';
    }
    $state[$what === null ? 'sellAt' : 'sellGoodsAt'] = $percent;
    return null;
}

/**
 * ["reserve", crop or good, how many]: keep that many of it back, so the Auto Trader (and the page's Sell all) leaves them, and
 * none with 0.
 */
function hbHubFarmMoveReserve(array &$state, mixed $id, mixed $count): ?string
{
    if (hbHubFarmHas($state, 'trader') === 0 && !hbHubFarmHasMachine($state)) {
        return 'cantReserve';
    }
    if (!is_string($id) || !(isset(HBHUB_FARM_CROPS[$id]) || isset(HBHUB_FARM_GOODS[$id])) || !is_int($count) || $count < 0 || $count > HBHUB_FARM_RESERVE_MOST) {
        return 'cantReserve';
    }
    if ($count === 0) {
        unset($state['reserve'][$id]);
    } else {
        $state['reserve'][$id] = $count;
    }
    return null;
}

/**
 * ["make", good, batches]: put that many batches of it in its machine's queue. What they need leaves the silo and the
 * pantry now, the low quality crops first.
 */
function hbHubFarmMoveMake(array &$state, mixed $id, mixed $times): ?string
{
    if (!is_string($id) || !isset(HBHUB_FARM_GOODS[$id]) || !hbHubFarmCanMake($state, $id) || !is_int($times) || $times < 1) {
        return 'cantMake';
    }
    ['machine' => $machine, 'needs' => $needs] = HBHUB_FARM_GOODS[$id];
    if (count($state['machines'][$machine]['queue']) + $times > hbHubFarmQueueMost($state, $machine)) {
        return 'queueFull';
    }
    if (array_any($needs, static fn (int $count, string $need): bool => ($state[hbHubFarmKeptIn($need)][$need] ?? 0) < $count * $times)) {
        return 'makeNeeds';
    }
    for ($n = 0; $n < $times; $n++) {
        $batch = ['no' => ++$state['batches'], 'id' => $id, 'poor' => [], 'tasty' => []];
        foreach ($needs as $need => $count) {
            [$batch['poor'][], $batch['tasty'][]] = hbHubFarmTakeOut($state, $need, $count);
        }
        $state['machines'][$machine]['queue'][] = $batch;
    }
    hbHubFarmStartBatch($state, $machine);
    return null;
}

/**
 * ["cancel", number]: take that batch out of its queue, when it hasn't been started. All that went in it comes back as it
 * was, also when the silo or the pantry is full by now: they can be over-full, and then nothing more fits until some of it is gone.
 */
function hbHubFarmMoveCancel(array &$state, mixed $no): ?string
{
    foreach (HBHUB_FARM_MACHINES as $machine) {
        foreach ($state['machines'][$machine]['queue'] as $n => $batch) {
            if ($batch['no'] !== $no) {
                continue;
            }
            if ($n === 0) {
                return 'isStarted';
            }
            array_splice($state['machines'][$machine]['queue'], $n, 1);
            $place = 0;
            foreach (HBHUB_FARM_GOODS[$batch['id']]['needs'] as $need => $count) {
                $list = hbHubFarmKeptIn($need);
                $state[$list][$need] = ($state[$list][$need] ?? 0) + $count;
                if ($batch['poor'][$place] > 0) {
                    $state['poor'][$need] = hbHubFarmPoor($state, $need) + $batch['poor'][$place];
                }
                if ($batch['tasty'][$place] > 0) {
                    $state['tasty'][$need] = hbHubFarmTasty($state, $need) + $batch['tasty'][$place];
                }
                $place++;
            }
            if ($state['contract'] !== null) {
                hbHubFarmFillContract($state); // a contract taken since may need some of it
            }
            return null;
        }
    }
    return 'noBatch';
}

/**
 * ["seen"]: the player has been told about the chapter they're in. Only needed for one that was added after they had finished all the
 * others, as they get there without a move (hbHubFarmMoveChapter()).
 */
function hbHubFarmMoveSeen(array &$state): ?string
{
    $chapter = min($state['chapter'], count(HBHUB_FARM_CHAPTERS));
    if ($state['chapterSeen'] >= $chapter) {
        return 'nothingNew';
    }
    $state['chapterSeen'] = $chapter;
    return null;
}

/**
 * ["told", id]: the owner has said that talk (HBHUB_FARM_STORY) to the end, so he doesn't say it again, and the player has what
 * it opens. What it takes for him to come is only checked in the browser.
 */
function hbHubFarmMoveTold(array &$state, mixed $id): ?string
{
    $talk = is_string($id) ? HBHUB_FARM_STORY[$id] ?? null : null;
    if ($talk === null || $talk['chapter'] > $state['chapter'] || hbHubFarmIsFree($state)) {
        return 'noTalk';
    }
    if (in_array($id, $state['told'], true)) {
        return 'nothingNew';
    }
    $state['told'][] = $id;
    foreach ($talk['opens'] ?? [] as $what) {
        hbHubFarmShow($state, $what);
    }
    return null;
}

/**
 * ["a", number]: take that one of the offers. The upfront part is paid now, but only counts as earned once the contract is
 * done. What the silo has for it goes in right away, which can be all of it. The other offers are gone.
 */
function hbHubFarmMoveTakeContract(array &$state, mixed $n): ?string
{
    $offer = is_int($n) ? $state['offers'][$n] ?? null : null;
    if ($offer === null) {
        return 'noOffer';
    }
    $state['contract'] = $offer + ['got' => array_fill_keys(array_keys($offer['wants']), 0), 'until' => $state['rounds'] + $offer['rounds']];
    $state['offers'] = [];
    $state['coins'] += hbHubFarmContractUpfront($offer);
    hbHubFarmFillContract($state);
    return null;
}

/**
 * ["n"]: break the contract, for the fine. What was delivered for it is gone.
 */
function hbHubFarmMoveBreakContract(array &$state): ?string
{
    if ($state['contract'] === null) {
        return 'noContract';
    }
    $fine = hbHubFarmContractFine($state['contract']);
    if ($state['coins'] < $fine) {
        return 'coins';
    }
    $state['coins'] -= $fine;
    $state['contracted']['broken']++;
    $state['contracted']['fines'] += $fine;
    hbHubFarmReputationAdd($state, $state['contract']['factory'], -HBHUB_FARM_REPUTATION_LOSS);
    hbHubFarmContractOver($state);
    return null;
}

/**
 * ["fresh"]: swap all the offers for new ones, once every HBHUB_FARM_CONTRACT_FRESH rounds. Not while the next ones are on their way.
 */
function hbHubFarmMoveFreshOffers(array &$state): ?string
{
    if ($state['offers'] === []) {
        return 'noOffers';
    }
    if ($state['freshAt'] > $state['rounds']) {
        return 'tooFresh';
    }
    $state['freshAt'] = $state['rounds'] + HBHUB_FARM_CONTRACT_FRESH;
    hbHubFarmNewOffers($state);
    return null;
}

/**
 * ["help", n, "fibre"]: deliver job n of the outbreak, all of it at once. Fences are only built with fibre, never paid for with coins, and the move has
 * to say so. The last job also pays the bonus, and then it's over.
 */
function hbHubFarmMoveHelp(array &$state, mixed $n, mixed $pay): ?string
{
    if ($state['outbreak'] === null) {
        return 'noOutbreak';
    }
    $job = is_int($n) ? $state['outbreak']['jobs'][$n] ?? null : null;
    if ($job === null || !in_array($pay, [null, 'fibre'], true)) {
        return 'unknown';
    }
    ['id' => $id, 'count' => $count, 'pays' => $pays] = $job;
    if ($job['done']) {
        return 'isDelivered';
    }
    if (isset(HBHUB_FARM_GOODS[$id]) || isset(HBHUB_FARM_LOOSE[$id])) {
        if (($state[hbHubFarmKeptIn($id)][$id] ?? 0) < $count) {
            return 'tooFew';
        }
        hbHubFarmTakeOut($state, $id, $count);
    } else {
        $why = $pay === 'fibre' ? hbHubFarmPayFence($state, true, $count) : 'onlyFibre';
        if ($why !== null) {
            return $why;
        }
    }
    $state['outbreak']['jobs'][$n]['done'] = true;
    $state['outbreaks']['jobs']++;
    if (array_all($state['outbreak']['jobs'], static fn (array $job): bool => $job['done'])) {
        $pays += $state['outbreak']['bonus'];
        $state['outbreaks']['whole']++;
        hbHubFarmOutbreakOver($state);
    }
    hbHubFarmEarn($state, $pays);
    $state['outbreaks']['got'] += $pays;
    return null;
}

/**
 * ["b", id]: buy the next one of it in the shop: More Land, or something to put down, once that's unlocked. A sprinkler or
 * scarecrow goes in the barn until it's put down.
 */
function hbHubFarmMoveBuy(array &$state, mixed $id): ?string
{
    $price = is_string($id) && isset(HBHUB_FARM_SHOP[$id]) && hbHubFarmIsOpen($state, $id) && $id !== 'greenhouse' ? hbHubFarmCost($state, $id) : null; // that's bought where it's built (the move "glass")
    if ($price === null) {
        return 'soldOut';
    }
    if ($state['coins'] < $price) {
        return 'coins';
    }
    if (in_array($id, HBHUB_FARM_PLACED, true) && hbHubFarmBarnRoom($state) < 1) {
        return 'barnFull';
    }
    $state['coins'] -= $price;
    hbHubFarmGet($state, $id);
    if ($id === 'land') {
        hbHubFarmOpenTiles($state);
    }
    return null;
}

/**
 * The player has one more of that thing in the shop.
 */
function hbHubFarmGet(array &$state, string $id): void
{
    $state['bought'][$id] = hbHubFarmHas($state, $id) + 1;
    $state['milestones'][$id . $state['bought'][$id]] ??= $state['played']; // not again after one was thrown out
}

// ----- Progress (see "Progress" in farmRules.js, and HBHUB_FARM_CHAPTERS and HBHUB_FARM_TREE)

/**
 * Whether the player can have that thing in the shop, crop, fertilizer, kind of drone...: it has been unlocked, or it isn't
 * in the tree. Not for an upgrade, which isn't opened but bought (hbHubFarmHas()). The Weeder comes when the player has been told about it.
 */
function hbHubFarmIsOpen(array $state, string $id): bool
{
    if ($id === 'weeder') {
        return hbHubFarmIsShown($state, 'weeder');
    }
    return isset($state['opened'][$id]) || !isset(HBHUB_FARM_TREE[$id]);
}

/**
 * Whether that part of the tree has been unlocked, an upgrade by buying its first level.
 */
function hbHubFarmIsReached(array $state, string $id): bool
{
    return isset(HBHUB_FARM_TREE[$id]['cost']) ? isset($state['opened'][$id]) : hbHubFarmHas($state, $id) > 0;
}

/**
 * What unlocking that part of the tree costs, or an upgrade's next level. null when there's nothing more to get.
 */
function hbHubFarmUnlockCost(array $state, string $id): ?int
{
    if (!isset(HBHUB_FARM_TREE[$id]['cost'])) {
        return hbHubFarmCost($state, $id);
    }
    return isset($state['opened'][$id]) ? null : HBHUB_FARM_TREE[$id]['cost'];
}

/**
 * How much the player has ever done of what a task, a sticker or a talk counts. For a chapter's tasks it's hbHubFarmChapterCount().
 */
function hbHubFarmTaskCount(array $state, array $task): int
{
    return match ($task['what']) {
        'picked' => $state['picked'][$task['id']] ?? 0,
        'bought' => hbHubFarmHas($state, $task['id']),
        'caught' => $state['caught'],
        'drones' => $state['dronesMade'],
        'jobs' => array_sum($state['droneDone']),
        'contracts' => $state['contracted']['done'],
        'traded' => $state['traded']['sold'],
        'research' => hbHubFarmResearchedLevels($state),
        'strains' => $state['strainsMade'],
        'farms' => count($state['owned']),
        'made' => $state['made'][$task['id']] ?? 0,
        'dishes' => array_sum(array_intersect_key($state['made'], array_filter(HBHUB_FARM_GOODS, static fn (array $good): bool => isset($good['dish'])))),
        'goodsContracts' => $state['contracted']['goods'],
        'sprout' => min(1, $state['vines']['pulled']),
        'vines' => $state['vines']['cut'],
        'roots' => $state['vines']['pulled'],
        'heart' => $state['vines']['won'] > 0 ? 1 : 0,
        'gene' => hbHubFarmResearched($state, $task['id']),
        'greenhouses' => max(count($state['greenhouses']), $state['housesMost']), // one that's taken down still counts
        'power' => intdiv(hbHubFarmPowerAt($state, $state['time'])['made'], HBHUB_FARM_KWH),
    };
}

/**
 * What the save calls a task in `since`: what it counts, and of what.
 */
function hbHubFarmTaskKey(array $task): string
{
    return $task['what'] . (isset($task['id']) ? '.' . $task['id'] : '');
}

/**
 * How far the player is with a task of the chapter they're in: what they've done since it began, which can be more than it takes.
 */
function hbHubFarmChapterCount(array $state, array $task): int
{
    return max(0, hbHubFarmTaskCount($state, $task) - ($state['since'][hbHubFarmTaskKey($task)] ?? 0));
}

/**
 * The chapter the player is in begins: remembers what they had done of its tasks before it, which doesn't count.
 */
function hbHubFarmBeginChapter(array &$state): void
{
    $state['since'] = [];
    foreach (HBHUB_FARM_CHAPTERS[$state['chapter'] - 1]['tasks'] ?? [] as $task) {
        $count = hbHubFarmTaskCount($state, $task);
        if ($count > 0) {
            $state['since'][hbHubFarmTaskKey($task)] = $count;
        }
    }
}

/**
 * Whether every task of the chapter the player is in is done. Never after the last chapter, where there are none.
 */
function hbHubFarmIsChapterDone(array $state): bool
{
    $chapter = HBHUB_FARM_CHAPTERS[$state['chapter'] - 1] ?? null;
    return $chapter !== null && array_all($chapter['tasks'], static fn (array $task): bool => hbHubFarmChapterCount($state, $task) >= $task['count']);
}

/**
 * ["chapter"]: start the next chapter, once this one's tasks are done. After the last one, the chapter is one more than
 * there are. It pays the finished one's reward.
 */
function hbHubFarmMoveChapter(array &$state): ?string
{
    if (!hbHubFarmIsChapterDone($state)) {
        return 'chapterNotDone';
    }
    hbHubFarmGain($state, HBHUB_FARM_CHAPTERS[$state['chapter'] - 1]['reward']);
    $state['chapter']++;
    hbHubFarmBeginChapter($state);
    $state['chapterSeen'] = min($state['chapter'], count(HBHUB_FARM_CHAPTERS));
    $state['milestones']['chapter' . $state['chapter']] = $state['played'];
    hbHubFarmShow($state, 'weeds');
    foreach (HBHUB_FARM_STORY as $talk) { // all that the talks before it open, but for a pest they haven't met
        if ($talk['chapter'] < $state['chapter'] && !isset($talk['anytime'])) {
            foreach ($talk['opens'] ?? [] as $what) {
                hbHubFarmShow($state, $what);
            }
        }
    }
    return null;
}

/**
 * ["unlock", id]: unlock that part of the tree, or get an upgrade's next level, which is also how the Shop sells them in Free play. The truck brings the first contracts to
 * choose from.
 */
function hbHubFarmMoveUnlock(array &$state, mixed $id): ?string
{
    $node = is_string($id) ? HBHUB_FARM_TREE[$id] ?? null : null;
    $price = $node !== null && !hbHubFarmIsGone($state, $id) ? hbHubFarmUnlockCost($state, $id) : null;
    if ($price === null) {
        return 'soldOut';
    }
    if ($node['chapter'] > $state['chapter']) {
        return 'laterChapter';
    }
    if (!hbHubFarmIsFree($state) && !array_all($node['needs'], static fn (string $other): bool => hbHubFarmIsReached($state, $other))) {
        return 'needsOther';
    }
    if ($state['coins'] < $price) {
        return 'coins';
    }
    $room = hbHubFarmBatteryCap($state);
    hbHubFarmChargeUp($state); // as far as the batteries there were could hold
    $state['coins'] -= $price;
    if (isset($node['cost'])) {
        $state['opened'][$id] = $state['played'];
    } else {
        hbHubFarmGet($state, $id);
    }
    if ($id === 'truck') {
        hbHubFarmNewOffers($state);
    } elseif ($id === 'backpack') {
        hbHubFarmReplug($state); // a new charger
    } elseif ($id === 'powerHouse') {
        $state['power']['stored'] += hbHubFarmBatteryCap($state) - $room; // new batteries come charged
        hbHubFarmPowerTurn($state);
    }
    return null;
}

/**
 * ["research", gene]: start researching the next level of that gene in the DNA Lab. It takes the coins, the crops out of the
 * silo (the low quality ones first and the tasty ones last) and the fertilizer out of the barn right away, and then a while,
 * one level at a time.
 */
function hbHubFarmMoveResearch(array &$state, mixed $gene): ?string
{
    if (hbHubFarmHas($state, 'lab') === 0) {
        return 'noLab';
    }
    $cost = is_string($gene) && isset(HBHUB_FARM_GENES[$gene]) ? hbHubFarmResearchCost($state, $gene) : null;
    if ($cost === null) {
        return 'cantResearch';
    }
    if (isset(HBHUB_FARM_GENES[$gene]['rare']) && $state['vines']['won'] === 0) {
        return 'isRare';
    }
    if (hbHubFarmInResearch($state) !== null) {
        return 'researchBusy';
    }
    if ($state['coins'] < $cost['coins']) {
        return 'coins';
    }
    $fertilisers = $cost['fertilisers'] ?? [];
    if (array_any($cost['crops'], static fn (int $count, string $id): bool => ($state['silo'][$id] ?? 0) < $count)
        || array_any($fertilisers, static fn (int $count, string $id): bool => ($state['fertilisers'][$id] ?? 0) < $count)) {
        return 'researchNeeds';
    }
    $state['coins'] -= $cost['coins'];
    foreach ($cost['crops'] as $id => $count) {
        $state['silo'][$id] -= $count;
        hbHubFarmTakeWorst($state, $id, $count);
    }
    foreach ($fertilisers as $id => $count) {
        $state['fertilisers'][$id] -= $count;
    }
    $doneAt = $state['time'] + hbHubFarmResearchMs($state, $gene);
    $state['researched'][$gene] = hbHubFarmResearched($state, $gene) + 1;
    $state['researching'] = ['gene' => $gene, 'doneAt' => $doneAt];
    return null;
}

/**
 * ["lab", crop, genes]: make a strain of that crop in the DNA Lab, with those genes ({gene: level}, none of them 0), which
 * all have to be researched that far. It costs coins and takes a while, one strain at a time, and then its seeds are bought
 * with "g".
 */
function hbHubFarmMoveSplice(array &$state, mixed $crop, mixed $genes): ?string
{
    if (hbHubFarmHas($state, 'lab') === 0) {
        return 'noLab';
    }
    if (!is_string($crop) || !isset(HBHUB_FARM_CROPS[$crop]) || !hbHubFarmIsUnlocked($state, $crop) || !is_array($genes)) {
        return 'cantSplice';
    }
    foreach ($genes as $id => $level) {
        if (!isset(HBHUB_FARM_GENES[$id]) || !is_int($level) || $level < 1 || $level > HBHUB_FARM_GENES[$id]['most']
            || ($id === 'weather' && isset(HBHUB_FARM_CROPS[$crop]['noWater']))) { // it would do nothing for one that needs no water
            return 'cantSplice';
        }
    }
    $points = hbHubFarmGenePoints($genes);
    if ($points < 1 || $points > HBHUB_FARM_GENE_POINTS) {
        return 'cantSplice';
    }
    if (array_any($genes, static fn (int $level, string $id): bool => $level > hbHubFarmResearched($state, $id))) {
        return 'notResearched';
    }
    if (array_any($state['strains'], static fn (array $one): bool => $one['crop'] === $crop && $one['genes'] == $genes)) { // == is the same levels in any order
        return 'sameStrain';
    }
    if (count($state['strains']) >= HBHUB_FARM_STRAINS_MOST) {
        return 'labFull';
    }
    if (hbHubFarmInLab($state) !== null) {
        return 'labBusy';
    }
    $cost = hbHubFarmMakeCost($genes);
    if ($state['coins'] < $cost) {
        return 'coins';
    }
    $state['coins'] -= $cost;
    $state['strainsMade']++;
    $state['strains'][] = ['id' => 'x' . $state['strainsMade'], 'crop' => $crop, 'genes' => $genes, 'madeAt' => $state['time'] + hbHubFarmMakeMs($genes)];
    return null;
}

/**
 * ["bin", strain]: throw out a strain with all of its seeds, for no coins, also one that's still being made. The ones
 * growing go on, and where the drones would have planted it, they plant the plain crop.
 */
function hbHubFarmMoveBin(array &$state, mixed $id): ?string
{
    $strain = hbHubFarmStrain($state, $id);
    if ($strain === null) {
        return 'noStrain';
    }
    $state['strains'] = array_values(array_filter($state['strains'], static fn (array $one): bool => $one['id'] !== $id));
    unset($state['seeds'][$id], $state['keep'][$id]);
    foreach ($state['tiles'] as $i => $tile) {
        foreach (['replant', 'planCrop'] as $what) {
            if ($tile !== null && $tile[$what] === $id) {
                $state['tiles'][$i][$what] = $strain['crop'];
            }
        }
        if (($tile['vine']['under']['replant'] ?? null) === $id) {
            $state['tiles'][$i]['vine']['under']['replant'] = $strain['crop'];
        }
    }
    return null;
}

// ----- The game

/**
 * A new game, in one of HBHUB_FARM_MODES. What its parts are is at the top of farmRules.js.
 */
function hbHubFarmNewState(int $seed, int $now, string $mode = 'story'): array
{
    $state = [
        'version' => HBHUB_FARM_VERSION, 'mode' => $mode, 'seed' => $seed, 'time' => $now,
        'coins' => 0, 'earned' => 0, 'rest' => 0, 'income' => ['n' => 0, 'now' => 0, 'before' => 0],
        'chapter' => 1, 'chapterSeen' => 1, 'since' => [], 'told' => [], 'shown' => [], 'opened' => [], 'picked' => [],
        'bought' => [], 'seeds' => [], 'fertilisers' => [], 'silo' => [], 'tasty' => [], 'poor' => [],
        'tiles' => array_fill(0, HBHUB_FARM_STRIDE * HBHUB_FARM_STRIDE, null),
        'combo' => ['count' => 0, 'until' => 0],
        'golden' => null, 'goldenAt' => 0, 'goldens' => 0, 'caught' => 0, 'harvests' => 0, 'titans' => 0, 'sown' => 0,
        'growthUntil' => 0, 'priceUntil' => 0, 'weatherAt' => 0, 'sunUntil' => 0,
        'crow' => null, 'crowAt' => 0, 'crows' => 0, 'shooed' => 0, 'scared' => 0, 'pecked' => 0,
        'mole' => null, 'moles' => 0, 'chased' => 0, 'dugUp' => 0,
        'skin' => null, 'skins' => [], 'off' => [], 'hat' => null, 'hats' => [],
        'stickers' => [], 'nightCaught' => 0,
        'sickAt' => 0, 'sickRolls' => 0, 'sickened' => 0,
        'researched' => [], 'researching' => null, 'strains' => [], 'strainsMade' => 0, 'failsAt' => 0, 'failures' => ['wilted' => 0, 'stunted' => 0, 'wild' => 0, 'sick' => 0],
        'farms' => [], 'factories' => [], 'stores' => [], 'pricesBefore' => [], 'prices' => [], 'rounds' => 0, 'roundAt' => $now + HBHUB_FARM_MARKET_MS,
        'drones' => [], 'dronesMade' => 0, 'droneDone' => ['h' => 0, 't' => 0, 'p' => 0, 'x' => 0, 'f' => 0, 'w' => 0, 'k' => 0, 'v' => 0],
        'keep' => [], 'sellAt' => null, 'traded' => ['sold' => 0, 'goods' => 0, 'got' => 0, 'spent' => 0], 'chargers' => [],
        'loose' => array_fill_keys(array_keys(HBHUB_FARM_LOOSE), 0),
        'goods' => [], 'made' => [], 'goodsWant' => array_fill_keys(array_keys(HBHUB_FARM_GOODS), HBHUB_FARM_GOODS_START), 'goodsSold' => ['count' => 0, 'got' => 0],
        'machines' => array_fill_keys(HBHUB_FARM_MACHINES, ['queue' => [], 'from' => 0, 'doneAt' => 0, 'waits' => false]), 'batches' => 0, 'reserve' => [], 'sellGoodsAt' => null,
        'vines' => ['plant' => null, 'wave' => 0, 'next' => 0, 'on' => [], 'back' => [], 'luck' => 0, 'cut' => 0, 'pulled' => 0, 'won' => 0, 'notes' => 0],
        'berryAt' => 0, 'berries' => 0,
        'greenhouses' => [], 'housesMost' => 0, 'power' => ['stored' => 0, 'made' => 0, 'gives' => 0, 'at' => $now, 'next' => 0, 'resting' => false, 'ranOut' => 0, 'panel' => 0, 'turbine' => 0],
        'offers' => [], 'offersAt' => 0, 'freshAt' => 0, 'contract' => null, 'contracted' => ['made' => 0, 'done' => 0, 'goods' => 0, 'missed' => 0, 'broken' => 0, 'got' => 0, 'fines' => 0],
        'outbreak' => null, 'outbreakAt' => 0, 'outbreaks' => ['made' => 0, 'jobs' => 0, 'whole' => 0, 'got' => 0],
        'reputation' => array_fill(0, count(HBHUB_FARM_FACTORIES), [0, 0]), 'owned' => [],
        'tapTime' => 0, 'played' => 0, 'lastAction' => $now, 'milestones' => [], 'loadedAt' => 0, 'slot' => 0,
    ];
    if ($mode === 'free') {
        hbHubFarmFreePlay($state);
    }
    hbHubFarmOpenTiles($state);
    hbHubFarmOpenMarket($state);
    hbHubFarmNextGolden($state, $now);
    hbHubFarmNextCrow($state, $now + HBHUB_FARM_CROW_FIRST_MS);
    hbHubFarmWeatherTurn($state);
    return $state;
}

/**
 * Golden crops come and fade up to that time. $look: hbHubFarmLookOf().
 */
function hbHubFarmGoldensBy(array &$state, int $to, array &$look): void
{
    while ($state['golden'] !== null ? $state['golden']['until'] <= $to : hbHubFarmGoldenBy($state, $to, $look)) {
        if ($state['golden']['until'] <= $to) {
            hbHubFarmNextGolden($state, $state['golden']['until']); // nobody caught it
        }
    }
}

/**
 * Plays the game forward to that time. Crops need nothing for it, only the golden ones, the crows, the drones, the market
 * (with the Auto Trader after each round), the weather, a sickness that spreads, modified crops that fail, the vines, the power and the machines (one time for each batch) do. The drones,
 * the crows, the sickness, the failures and the golden crops change the same tiles, the Auto Trader the silo, seeds and fertilizer the drones use, and the weather how fast the crops grow, so they
 * all take turns in the order they happen. A crow lands (or a mole comes up) before anything else happens (that only says where it is, or that
 * it was kept away), and eats the crop at its time like the others. At the same moment the drones go first, then the crow,
 * the market, the weather, the sickness, the failures, the vines, the power and the machines.
 */
function hbHubFarmAdvance(array &$state, int $to): void
{
    $look = hbHubFarmLookOf(); // kept from one drone's turn to the next
    while (true) {
        $n = hbHubFarmNextDrone($state, $to);
        $droneAt = $n === -1 ? HBHUB_FARM_NEVER : $state['drones'][$n]['next'];
        $roundAt = $state['roundAt'] <= min($to, $state['lastAction'] + HBHUB_FARM_MARKET_AWAY_MS) ? $state['roundAt'] : HBHUB_FARM_NEVER;
        $weatherAt = $state['weatherAt'] <= min($to, $state['lastAction'] + HBHUB_FARM_WEATHER_AWAY_MS) ? $state['weatherAt'] : HBHUB_FARM_NEVER;
        $sickAt = $state['sickAt'] > 0 && $state['sickAt'] <= min($to, $state['lastAction'] + HBHUB_FARM_SICK_AWAY_MS) ? $state['sickAt'] : HBHUB_FARM_NEVER;
        $failsAt = $state['failsAt'] > 0 && $state['failsAt'] <= $to ? $state['failsAt'] : HBHUB_FARM_NEVER; // also away, as there's only one for each seed planted
        $machine = hbHubFarmNextMachine($state, $to);
        $madeAt = $machine === null ? HBHUB_FARM_NEVER : $state['machines'][$machine]['doneAt'];
        $vinesAt = $state['vines']['next'] > 0 && $state['vines']['next'] <= min($to, $state['lastAction'] + ($state['vines']['on'] !== [] ? HBHUB_FARM_VINE_AWAY_MS : HBHUB_FARM_VINE_BACK_MS)) ? $state['vines']['next'] : HBHUB_FARM_NEVER;
        $berryAt = $state['berryAt'] > 0 && $state['berryAt'] <= min($to, $state['lastAction'] + HBHUB_FARM_BERRY_AWAY_MS) ? $state['berryAt'] : HBHUB_FARM_NEVER;
        $powerTime = hbHubFarmPowerNext($state, $to);
        $next = min($droneAt, $roundAt, $weatherAt, $sickAt, $failsAt, $vinesAt, $berryAt, $powerTime, $madeAt);
        hbHubFarmPestBy($state, $next === HBHUB_FARM_NEVER ? $to : $next);
        $pest = $state['crow'] ?? $state['mole'];
        $pestAt = $pest !== null && $pest['until'] <= $to ? $pest['until'] : HBHUB_FARM_NEVER;
        $at = min($next, $pestAt);
        hbHubFarmGoldensBy($state, $at === HBHUB_FARM_NEVER ? $to : $at, $look);
        if ($at === HBHUB_FARM_NEVER) {
            break;
        }
        $state['time'] = $at;
        if ($droneAt === $at) {
            hbHubFarmDroneTurn($state, $n, $look);
            continue;
        }
        $look = hbHubFarmLookOf(); // anything else can change any tile, and how fast all of them grow
        if ($pestAt === $at) {
            $state['crow'] !== null ? hbHubFarmPeck($state) : hbHubFarmDigUp($state);
        } elseif ($roundAt === $at) {
            hbHubFarmMarketRound($state);
            hbHubFarmContractRound($state);
            hbHubFarmOutbreakRound($state);
            hbHubFarmTrade($state);
        } elseif ($weatherAt === $at) {
            hbHubFarmWeatherTurn($state);
        } elseif ($sickAt === $at) {
            hbHubFarmSpread($state);
        } elseif ($failsAt === $at) {
            hbHubFarmFailBy($state);
        } elseif ($vinesAt === $at) {
            hbHubFarmVineTurn($state);
        } elseif ($berryAt === $at) {
            hbHubFarmBerryTurn($state);
        } elseif ($powerTime === $at) {
            hbHubFarmPowerTurn($state);
        } else {
            hbHubFarmFinishBatch($state, $machine);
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
    if (!in_array($kind, ['t', 'p', 'w', 'h', 'm', 'x', 'd', 's', 'f', 'v', 'g', 'c', 'j', 'b', 'r', 'z', 'u', 'i', 'k', 'o', 'e', 'a', 'n', 'fresh', 'l', 'q', 'avoid', 'field', 'house', 'crew', 'least', 'paint', 'wear', 'hat', 'research', 'lab', 'bin', 'unlock', 'chapter', 'make', 'cancel', 'reserve', 'seen', 'told', 'cut', 'fence', 'spray', 'help', 'glass', 'shift', 'redraw', 'raze', 'lamps', 'rank', 'back'], true)) {
        return 'unknown';
    }
    $isTap = !in_array($kind, ['v', 'g', 'c', 'j', 'b', 'r', 'z', 'u', 'i', 'k', 'o', 'e', 'a', 'n', 'fresh', 'l', 'q', 'avoid', 'field', 'house', 'crew', 'least', 'paint', 'wear', 'hat', 'research', 'lab', 'bin', 'unlock', 'chapter', 'make', 'cancel', 'reserve', 'seen', 'told', 'help', 'lamps', 'rank', 'raze', 'back'], true); // on a tile, so a tile's number comes first
    $first = $move[1] ?? null;
    if ($isTap && !is_int($first)) {
        return 'unknown';
    }

    // The tap limit: tapTime is when all the taps so far have been worked off
    $isDrag = (($kind === 'p' || $kind === 'f') && hbHubFarmHas($state, 'seedBag') > 0) || ($kind === 'h' && hbHubFarmHas($state, 'wheelbarrow') > 0);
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
        'm' => hbHubFarmMoveShoo($state, $first),
        'x' => hbHubFarmMovePullWeeds($state, $first),
        'd' => hbHubFarmMoveDig($state, $first),
        's' => hbHubFarmMovePlace($state, $first, $move[2] ?? null),
        'f' => hbHubFarmMoveFertilise($state, $first, $move[2] ?? null),
        'v' => hbHubFarmMoveSell($state, $first, $move[2] ?? null),
        'g' => hbHubFarmMoveGetSeeds($state, $first, $move[2] ?? null),
        'c' => hbHubFarmMoveGetFertiliser($state, $first, $move[2] ?? null),
        'j' => hbHubFarmMoveThrowOut($state, $first, $move[2] ?? null),
        'b' => hbHubFarmMoveBuy($state, $first),
        'r' => hbHubFarmMoveBuyDrone($state, $first),
        'z' => hbHubFarmMoveSellDrone($state, $first),
        'u' => hbHubFarmMoveUpgradeDrone($state, $first, $move[2] ?? null),
        'i' => hbHubFarmMovePaintDrone($state, $first, $move[2] ?? null),
        'e' => hbHubFarmMoveBuyCharger($state, $first),
        'k' => hbHubFarmMoveKeep($state, $first, $move[2] ?? null),
        'o' => hbHubFarmMoveSellAt($state, $first, $move[2] ?? null),
        'a' => hbHubFarmMoveTakeContract($state, $first),
        'n' => hbHubFarmMoveBreakContract($state),
        'fresh' => hbHubFarmMoveFreshOffers($state),
        'l' => hbHubFarmMovePlan($state, $first, $move[2] ?? null, $move[3] ?? null),
        'q' => hbHubFarmMoveBuyFarm($state, $first),
        'avoid' => hbHubFarmMoveAvoid($state, $first, $move[2] ?? null),
        'field' => hbHubFarmMoveField($state, $first, $move[2] ?? null, $move[3] ?? null),
        'house' => hbHubFarmMoveFit($state, $first, 'glass'),
        'crew' => hbHubFarmMoveFit($state, $first, 'drones'),
        'least' => hbHubFarmMoveLeast($state, $first, $move[2] ?? null),
        'paint' => hbHubFarmMovePaint($state, $first),
        'wear' => hbHubFarmMoveWear($state, $first, $move[2] ?? null),
        'hat' => hbHubFarmMoveHat($state, $first),
        'research' => hbHubFarmMoveResearch($state, $first),
        'lab' => hbHubFarmMoveSplice($state, $first, $move[2] ?? null),
        'bin' => hbHubFarmMoveBin($state, $first),
        'unlock' => hbHubFarmMoveUnlock($state, $first),
        'chapter' => hbHubFarmMoveChapter($state),
        'make' => hbHubFarmMoveMake($state, $first, $move[2] ?? null),
        'cancel' => hbHubFarmMoveCancel($state, $first),
        'reserve' => hbHubFarmMoveReserve($state, $first, $move[2] ?? null),
        'seen' => hbHubFarmMoveSeen($state),
        'told' => hbHubFarmMoveTold($state, $first),
        'cut' => hbHubFarmMoveCut($state, $first),
        'fence' => hbHubFarmMoveFence($state, $first, $move[2] ?? null),
        'spray' => hbHubFarmMoveSpray($state, $first),
        'help' => hbHubFarmMoveHelp($state, $first, $move[2] ?? null),
        'glass' => hbHubFarmMoveGlass($state, $first, $move[2] ?? null),
        'shift' => hbHubFarmMoveShift($state, $first, $move[2] ?? null),
        'redraw' => hbHubFarmMoveRedraw($state, $first, $move[2] ?? null, $move[3] ?? null),
        'raze' => hbHubFarmMoveRaze($state, $first),
        'lamps' => hbHubFarmMoveLamps($state, $first, $move[2] ?? null),
        'rank' => hbHubFarmMoveRank($state, $first),
        'back' => hbHubFarmMoveBack($state),
    };
    if ($why !== null) {
        $state['played'] = $before;
        return $why;
    }
    if ($state['time'] - $state['lastAction'] > HBHUB_FARM_GOLDEN_AWAY_MS && $state['golden'] === null && $state['goldenAt'] <= $state['time']) {
        hbHubFarmNextGolden($state, $state['time']); // back again
    }
    if ($state['time'] - $state['lastAction'] > HBHUB_FARM_CROW_AWAY_MS && $state['crow'] === null && $state['mole'] === null && $state['crowAt'] <= $state['time']) {
        hbHubFarmNextCrow($state, $state['time']); // and so are the crows and the moles
    }
    if ($state['roundAt'] <= $state['time']) {
        $state['roundAt'] = $state['time'] + HBHUB_FARM_MARKET_MS; // the market stood still, and goes on from here
    }
    if ($state['weatherAt'] <= $state['time']) {
        hbHubFarmWeatherTurn($state); // and so did the weather
    }
    if ($state['sickAt'] > 0 && $state['sickAt'] <= $state['time']) {
        $state['sickAt'] = $state['time'] + HBHUB_FARM_SICK_SPREAD_MS; // and a sickness
    }
    if ($state['berryAt'] > 0 && $state['berryAt'] <= $state['time']) {
        $state['berryAt'] = $state['time'] + HBHUB_FARM_BERRY_MS; // and the Vine Berries
    }
    if ($state['vines']['next'] > 0 && $state['vines']['next'] <= $state['time']) {
        $later = $state['time'] + HBHUB_FARM_VINE_BACK_MS - $state['vines']['next'];
        $state['vines']['next'] += $later; // and the vines, with the roots that come back
        foreach ($state['vines']['back'] as $n => $one) {
            $state['vines']['back'][$n]['at'] = $one['at'] + $later;
        }
    }
    if ($state['vines']['plant'] === null && $state['chapter'] >= HBHUB_FARM_VINE_CHAPTER && !hbHubFarmIsFree($state)) {
        hbHubFarmStartVines($state);
    }
    foreach (array_keys($state['drones']) as $n) {
        hbHubFarmWake($state, $n, $state['time'] + 1); // something changed, and a new shift starts
    }
    hbHubFarmUnload($state); // a sale, a contract or a batch in the queue may have made room in the pantry
    $state['lastAction'] = $state['time'];
    if ($state['power']['resting'] || ($state['power']['next'] > 0 && $state['power']['next'] <= $state['time'])) {
        hbHubFarmPowerTurn($state); // the lamps come on again, and the power goes on from here
    }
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
 * A save from before version 2, when the farm was at most 10x10, with its tiles numbered as now: row * HBHUB_FARM_STRIDE
 * + column, not row * HBHUB_FARM_OLD_STRIDE + column. So are the tile each drone is on and the golden crop's. The tiles
 * keep their order, so the drones and the golden crops go through them as before.
 */
function hbHubFarmRenumber(array $saved): array
{
    $to = static fn (int $i): int => intdiv($i, HBHUB_FARM_OLD_STRIDE) * HBHUB_FARM_STRIDE + $i % HBHUB_FARM_OLD_STRIDE;
    $tiles = array_fill(0, HBHUB_FARM_STRIDE * HBHUB_FARM_STRIDE, null);
    foreach ($saved['tiles'] ?? [] as $i => $tile) {
        $tiles[$to($i)] = $tile;
    }
    $saved['tiles'] = $tiles;
    foreach ($saved['drones'] ?? [] as $n => $drone) {
        $saved['drones'][$n]['tile'] = $to($drone['tile'] ?? 0);
    }
    if (isset($saved['golden']['tile'])) {
        $saved['golden']['tile'] = $to($saved['golden']['tile']);
    }
    return $saved;
}

/**
 * A save from before there were chapters: what had opened by itself by then (HBHUB_FARM_OLD_UNLOCKS) is unlocked, and the
 * player is in the last chapter that anything they have is from. What the shop just sold then, to put down on the farm, is
 * unlocked up to that chapter.
 */
function hbHubFarmOldProgress(array $state): array
{
    foreach (HBHUB_FARM_OLD_UNLOCKS as $id => $earned) {
        if ($state['earned'] >= $earned) {
            $state['opened'][$id] = $state['played'];
        }
    }
    foreach (HBHUB_FARM_TREE as $id => $node) {
        if (isset($state['opened'][$id]) || hbHubFarmHas($state, $id) > 0) {
            $state['chapter'] = max($state['chapter'], $node['chapter']);
        }
    }
    foreach (HBHUB_FARM_PLACED as $id) {
        if (HBHUB_FARM_TREE[$id]['chapter'] <= $state['chapter']) {
            $state['opened'][$id] = $state['played'];
        }
    }
    return $state;
}

/**
 * `since` for a save from when a chapter's tasks counted everything ever done. The land and drones the tasks of the chapters before asked for are
 * left out, as those tasks asked for all the player had by then and now ask for that many more, so it takes as many as it did. The rest they've done still counts.
 */
function hbHubFarmOldSince(array $state): array
{
    $since = [];
    foreach (HBHUB_FARM_CHAPTERS[$state['chapter'] - 1]['tasks'] ?? [] as $task) {
        $asked = 0;
        foreach (array_slice(HBHUB_FARM_CHAPTERS, 0, $state['chapter'] - 1) as ['tasks' => $tasks]) {
            foreach ($tasks as $one) {
                $asked += hbHubFarmTaskKey($one) === hbHubFarmTaskKey($task) ? $one['count'] : 0;
            }
        }
        $before = min($asked, hbHubFarmTaskCount($state, $task));
        if ($before > 0) {
            $since[hbHubFarmTaskKey($task)] = $before;
        }
    }
    return $since;
}

/**
 * For a save from before the owner was there: the talks in the chapter the player is in that are about something they've done already, so
 * he only tells them what the chapter is about when they meet, and not everything at once. The chapter's end is still to be told.
 */
function hbHubFarmOldTalks(array $state): array
{
    return array_keys(array_filter(HBHUB_FARM_STORY, static function (array $talk) use ($state): bool {
        if ($talk['chapter'] !== $state['chapter'] || !isset($talk['when']) || $talk['when']['what'] === 'done') {
            return false;
        }
        return isset($talk['isLesson']) ? $state['harvests'] > 0 : hbHubFarmTaskCount($state, $talk['when']) >= $talk['when']['count'];
    }));
}

/**
 * A game as it came out of the database, with what a save from before an update doesn't have yet.
 */
function hbHubFarmNormalize(array $saved): array
{
    if (($saved['version'] ?? 1) < 2) {
        $saved = hbHubFarmRenumber($saved);
    }
    $new = hbHubFarmNewState((int) $saved['seed'], (int) $saved['time'], $saved['mode'] ?? 'story'); // from before there was Free play it's story mode
    $state = ['version' => HBHUB_FARM_VERSION] + array_intersect_key($saved, $new) + $new;
    if (hbHubFarmIsFree($state)) {
        hbHubFarmFreePlay($state);
    }
    foreach (['farms', 'factories', 'stores', 'pricesBefore', 'prices'] as $key) {
        $state[$key] += $new[$key]; // ones that are new in the market
    }
    $state['droneDone'] += $new['droneDone']; // and jobs that are new for the drones
    if (!isset($saved['weatherAt'])) {
        $state['sunUntil'] = 0; // from before the weather: its crops weren't settled when this sun came out, so it starts with the next piece
    }
    $state['dronesMade'] = max([$state['dronesMade'], ...array_column($state['drones'], 'no')]);
    $counts = [];
    foreach ($state['drones'] as $n => $drone) { // and what's new about each drone. Before they could be sold, the first one of a kind had its first price
        $kind = $drone['kind'];
        $nth = $counts[$kind] = ($counts[$kind] ?? 0) + 1;
        $costs = HBHUB_FARM_DRONES[$kind]['costs'];
        $fresh = hbHubFarmNewDrone($kind, $drone['no'] ?? ++$state['dronesMade'], $costs[$nth - 1] ?? $costs[0], $state['milestones'][$kind . $nth] ?? $state['played']);
        $drone += $fresh;
        $drone['did'] += $fresh['did'];
        $drone['upgrades'] += $fresh['upgrades'];
        $state['drones'][$n] = $drone;
    }
    $state['failures'] += $new['failures']; // and ways to fail that are new
    $state['strains'] = array_map(static fn (array $one): array => $one + ['madeAt' => 0], $state['strains']); // from before making one took time
    if (!isset($saved['researched'])) { // from before research: what the player's strains have counts as researched
        foreach ($state['strains'] as ['genes' => $genes]) {
            foreach ($genes as $id => $level) {
                $state['researched'][$id] = max(hbHubFarmResearched($state, $id), $level);
            }
        }
    }
    $state['traded'] += $new['traded']; // and what's new that the Auto Trader counts
    if (!isset($saved['chapter'])) {
        $state = hbHubFarmOldProgress($state);
    }
    if (!isset($saved['chapterSeen'])) { // from before chapter 8: whoever had finished the ones there were is in it now, and is told so
        $state['chapterSeen'] = min($state['chapter'], HBHUB_FARM_CHAPTERS_BEFORE);
    }
    if (!isset($saved['told'])) {
        $state['told'] = hbHubFarmOldTalks($state);
    }
    if (!isset($saved['shown']) && ($state['chapter'] > 1 || $state['sown'] > 0)) { // from before everything came one thing at a time: they have it all, and need no lessons
        $state['shown'] = HBHUB_FARM_SHOWN;
        $state['bought']['weeder'] = 1;
        $lessons = array_keys(array_filter(HBHUB_FARM_STORY, static fn (array $talk): bool => isset($talk['isLesson'], $talk['when'])));
        $state['told'] = array_values(array_unique([...$lessons, ...$state['told']]));
    }
    $state['goodsWant'] += $new['goodsWant']; // and goods and machines that are new
    $state['machines'] += $new['machines'];
    $state['loose'] += $new['loose'];
    $state['contracted'] = array_intersect_key($state['contracted'], $new['contracted']) + $new['contracted']; // and the contracts
    $state['owned'] = array_map(static fn (array $one): array => $one + ['avoids' => []] + hbHubFarmNewRun(), $state['owned']); // bought before they could be asked to stay out of a crop, or the player could run them
    $state['offers'] = array_map(static fn (array $offer): array => $offer + ['rounds' => HBHUB_FARM_CONTRACT_ROUNDS], $state['offers']); // drawn before reputation
    $state['reputation'] += $new['reputation']; // and factories that are new
    foreach ($new['stores'] as $n => $store) { // and the crops each factory uses now
        $state['stores'][$n] = array_intersect_key($state['stores'][$n], $store) + $store;
        foreach ($store as $id => $one) { // and what's new about each
            $state['stores'][$n][$id] += $one;
        }
    }
    foreach (HBHUB_FARM_FACTORIES as $n => ['uses' => $uses]) { // and what it makes something with, when that's another number of crops now
        $needs = array_values(array_intersect($state['factories'][$n], $uses));
        $state['factories'][$n] = array_slice([...$needs, ...array_values(array_diff($uses, $needs))], 0, HBHUB_FARM_FACTORY_NEEDS);
    }
    $tile = hbHubFarmNewTile();
    $state['tiles'] = array_map(static fn (?array $one): ?array => $one === null ? null : array_intersect_key($one, $tile + ['vine' => 0]) + $tile, $state['tiles']); // vine: only on the ones that are covered
    $state['vines'] += $new['vines'];
    if (isset($state['vines']['fences'])) { // from when a fence went around any tile: they're gone, and paid back in fibre
        $state['loose']['fibre'] += HBHUB_FARM_VINE_FENCE_FIBRE * count($state['vines']['fences']);
        unset($state['vines']['fences']);
    }
    $state['power'] += $new['power'];
    $state['greenhouses'] = array_map(static fn (array $house): array => $house + ['shape' => null], $state['greenhouses']); // from before there were custom ones
    if (!isset($saved['vines']['notes'])) { // from before there were pages under the vines: the ones of the waves that are over
        $isUp = hbHubFarmVineHeads($state) !== [];
        $state['vines']['notes'] = $state['vines']['won'] > 0 ? count(HBHUB_FARM_VINE_NOTES) : max(0, $state['vines']['wave'] - (int) $isUp);
    }
    if (!isset($saved['berryAt']) && $state['vines']['won'] > 0) { // from before the Vine Berry, by someone who had won already
        hbHubFarmStumpSeeds($state);
    }
    foreach ($state['vines']['on'] as $i) { // and what's new about each vine, and the tiles under them
        $state['tiles'][$i]['vine'] += ['spray' => 0, 'fence' => 0, 'again' => false, 'feeds' => false];
        $state['tiles'][$i]['vine']['under'] = array_intersect_key($state['tiles'][$i]['vine']['under'], $tile) + $tile;
    }
    foreach ($state['tiles'] as $i => $one) {
        if (($one['dna'] ?? null) !== null) {
            $state['tiles'][$i]['dna'] += ['titan' => false]; // planted before there was a gene for it
        }
    }
    hbHubFarmOpenTiles($state); // a patch that got bigger
    if (!isset($saved['since'])) {
        $state['since'] = hbHubFarmOldSince($state);
    }
    if ($state['contract'] !== null) {
        hbHubFarmFillContract($state); // from before the crops went in by themselves
    }
    return $state;
}

/**
 * The game as the page gets it (all of it: nothing in it is secret): the same, but the lists with names stay JSON objects
 * when they're empty.
 */
function hbHubFarmView(array $state): array
{
    foreach (['bought', 'seeds', 'fertilisers', 'silo', 'tasty', 'poor', 'milestones', 'keep', 'researched', 'opened', 'picked', 'stickers', 'goods', 'made', 'reserve', 'since'] as $key) {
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
 *
 * $trade is something to do with another player after the moves (trade.php), or to put the game in a slot (slots.php), at the time $tradeAt. It takes the game by reference, and gives
 * back null or why it couldn't be done, which is then in 'error'. Without one the save looks for the player's own offers that are over,
 * puts what came of them in the game and has them in 'trades' (hbHubFarmTradesDone()), and with moves it also keeps the farm's own slot up to
 * date (hbHubFarmAutosave()).
 *
 * @param ?callable(array): ?string $trade
 */
function hbHubFarmSync(PDO $db, int $userId, string $tab, bool $claim, int $from, array $moves, int $tradeAt = 0, ?callable $trade = null): array|string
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
        if ($from > $state['loadedAt']) { // or else they were done on the farm that was there before this one was loaded, and left unsaved in a browser
            hbHubFarmReplay($state, $from, $moves, hbHubFarmNow());
        }
        hbHubFarmCollect($db, $userId, $state); // before a slot is saved over, as what's in it may not be in the collection yet
        $more = [];
        if ($trade === null) {
            $more['trades'] = hbHubFarmTradesDone($db, $userId, $state);
            if ($moves !== []) {
                hbHubFarmAutosave($db, $userId, $state);
            }
        } else {
            hbHubFarmAdvance($state, max($state['time'], min($tradeAt, hbHubFarmNow()))); // to what the player saw when they pressed the button
            $error = $trade($state);
            $more += $error === null ? [] : ['error' => $error];
        }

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
    return ['state' => hbHubFarmView($state), 'now' => hbHubFarmNow()] + $more;
}
