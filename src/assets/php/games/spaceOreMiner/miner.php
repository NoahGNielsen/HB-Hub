<?php
// Ore Mining Inc., the clicker game: click the asteroid for ore, buy machines that mine for you, and grow from one
// miner on a rock into a galaxy-wide mining company. Warp Jump (prestige) starts over in a new galaxy for Dark Matter,
// which makes everything mine faster for good. Big Crunch (the prestige after that) collapses the whole universe, Dark
// Matter and all, for Antimatter, which makes everything mine faster and Warp Jumps give more Dark Matter. Big Rip (the
// last one) tears the whole multiverse apart, Antimatter and all, for Strange Matter, which makes everything mine
// faster for good and is spent in the skill tree (HBHUB_MINER_SKILLS).
//
// Each user has one save: a row in HBHub-MinerSaves with the whole game as JSON in saveState (the shape is in
// hbHubMinerNewState()), plus a few of its numbers in their own columns for the leaderboard.
//
// The game runs in the browser (spaceOreMiner.js) so it's smooth, but the server has the last word: every 30 seconds
// (and when the tab is hidden or closed) the page sends what the player did since the last save - clicks, buildings and
// upgrades bought, comets caught, Warp Jumps - each with the time it happened, and hbHubMinerSync() plays them again on
// the saved game with the same rules as the script. Something that couldn't have happened (buying without the ore,
// catching a comet that wasn't there, more than HBHUB_MINER_CLICKS_PER_SECOND clicks a second) just doesn't count, and
// the page carries on from the game the server sends back. Clicks the page found to look like an auto-clicker's (it
// sees the mouse, which the server can't, see looksAuto() in the script) come with 'auto' and only mine
// HBHUB_MINER_AUTO_VALUE of what they would. So the script and this file must work the same: the rules
// below are copied in spaceOreMiner.js, and the data (buildings, upgrades, achievements and the numbers) goes to the
// page as JSON from hbHubMinerConfig(), so it's only written here.
// Luck (critical clicks, when comets come and what they do) comes from hbHubMinerRandom(): the same numbers here and in
// the script for the same save, so both agree on which click was critical.
//
// Time is Unix milliseconds throughout. A gap between two saves of up to HBHUB_MINER_ONLINE_MS counts as playing;
// anything after that is time away, which mines at HBHUB_MINER_OFFLINE_RATE.
//
// The Cosmic Engine (HBHUB_MINER_ENGINE_STAGES) is the one thing in the game that isn't the player's own: a machine the
// whole site builds together out of Engine Parts, which players give from their game (the 'donate' action, and the
// daily Engine Shifts, HBHUB_MINER_SHIFTS). The rules for giving them are here like the rest; where they go (the
// HBHub-MinerEngines and HBHub-MinerContributions tables) is in engine.php, which hbHubMinerSync() calls.
//
// Anomalies (HBHUB_MINER_ANOMALIES) are challenge runs: a universe of their own with a twist in the rules, kept inside
// the save ('anomaly', see hbHubMinerNewState()). While the player is in one, everything they do happens in there, and
// their own game waits and mines as if they were away; finishing one gives the Engine parts.
//
// The Milky Way (HBHUB_MINER_PLANETS and the rest of its block) is a world of its own, bought once with Dark Matter and
// kept in the save ('milkyWay'): digging into Earth for Geology, with clicks ('dig', counted with the asteroid's) and
// drills (which dig in hbHubMinerAdvance(), in the player's own game only), the layers' perks and the atom's electrons.
// None of it multiplies production.
//
// The test site (dev.noahgajnielsen.dk) shares the live database, so there the game plays a copy of each save in
// HBHub-MinerDevSaves (hbHubMinerSavesTable()), and gives no parts to the Engine.
// Used by games/spaceOreMiner/ (the page), games/spaceOreMiner/save (the JSON the page saves to) and its leaderboard.
require_once __DIR__ . '/../../database.php';
require_once __DIR__ . '/engine.php';
require_once __DIR__ . '/starbound.php';

const HBHUB_MINER_SAVE_SECONDS = 30; // how often the page saves while it's open
const HBHUB_MINER_ONLINE_MS = 90000; // a gap between saves up to this long counts as playing, the rest as away
const HBHUB_MINER_OFFLINE_RATE = 0.05; // of the normal ore per second, while away
const HBHUB_MINER_CLICKS_PER_SECOND = 20; // the most clicks that count, so auto-clickers don't pay
const HBHUB_MINER_AUTO_VALUE = 0.2; // the share of what a click is worth that an auto-clicker's click mines
const HBHUB_MINER_MAX_ACTIONS = 2000; // in one save
// The most saves in HBHUB_MINER_SAVES_SECONDS (saveRateCount in HBHub-MinerSaves). The page saves every 30 seconds,
// plus half a second after a Warp Jump or Big Crunch and when it's hidden or closed, so even at its busiest it's
// nowhere near; only a script sending saves by hand gets there. Each save replays up to HBHUB_MINER_MAX_ACTIONS.
const HBHUB_MINER_SAVES_MAX = 50;
const HBHUB_MINER_SAVES_SECONDS = 10;
const HBHUB_MINER_COST_GROWTH = 1.15; // each building costs this much more than the one before (unless it has its own 'growth')
const HBHUB_MINER_COST_GROWTH_PHYSICS = 0.01; // taken off that with Cheaper Physics
const HBHUB_MINER_WARP_ORE = 1e9; // ore to mine in a run before a Warp Jump
const HBHUB_MINER_OLD_FLIGHTS = 100; // the most Warp Jumps a save from before 'flights' (hbHubMinerNewState()) keeps as them
const HBHUB_MINER_DARK_UNIT = 1e9; // all-time ore for the first Dark Matter, see hbHubMinerDarkTotal()
const HBHUB_MINER_DARK_BONUS = 0.05; // production per Dark Matter earned in this universe
const HBHUB_MINER_DARK_BONUS_REACTOR = 0.075; // with Dark Matter Reactor
const HBHUB_MINER_CRUNCH_DARK = 2000; // Dark Matter to earn in a universe before a Big Crunch
const HBHUB_MINER_ANTI_UNIT = 100; // Dark Matter for the first Antimatter, see hbHubMinerAntiTotal()
const HBHUB_MINER_ANTI_BONUS = 0.1; // production per Antimatter earned in this multiverse (and the square root of it to Dark Matter)
const HBHUB_MINER_ANTI_BONUS_REACTOR = 0.15; // with Antimatter Reactor
const HBHUB_MINER_RIP_ANTI = 10000; // Antimatter to earn in a multiverse before a Big Rip
const HBHUB_MINER_STRANGE_UNIT = 1000; // Antimatter for the first Strange Matter, see hbHubMinerStrangeTotal()
const HBHUB_MINER_STRANGE_STEPS = [1, 1.12, 1.25, 1.4, 1.6, 1.8, 2, 2.24, 2.5, 2.8, 3.15, 3.55, 4, 4.5, 5, 5.6, 6.3, 7.1, 8, 9]; // a Strange Matter at each of these times a power of ten (times the unit), 20 for every ten times as much
// Production is multiplied by this to the power of the Strange Matter ever earned (hbHubMinerStrangeMultiplier()), so
// each one adds 0.5% to all the ones before it. It used to be + 100% each, added up (1 + Strange Matter).
const HBHUB_MINER_STRANGE_BASE = 1.005;
// Past this much Strange Matter earned the multiplier only grows linearly: base^cap x (1 + (Strange Matter - cap) /
// cap), so twice the cap is x2 of what the cap gives (hbHubMinerStrangeMultiplier()). Without it the bonus fed itself:
// more Strange Matter, faster Antimatter, bigger rips, until the top save hit the largest float (19,652 Strange Matter
// on 14 Dec 2026, everyone else had 3,100-4,650).
const HBHUB_MINER_STRANGE_SOFTCAP = 5000;
// The Big Bounce (December 2026), the fourth prestige after Warp Jump, Big Crunch and Big Rip: once a run has mined
// its goal (HBHUB_MINER_BOUNCE_GOALS), everything a Big Rip starts over starts over, and the Strange Matter, Dark
// Matter, Antimatter and the skills with it (what the Bounce tree keeps aside), for Bounce Points to spend on the tree
// (HBHUB_MINER_BOUNCE_NODES). Each bounce multiplies production by HBHUB_MINER_BOUNCE_BONUS, for the first
// HBHUB_MINER_BOUNCE_BONUS_MAX only (a hard cap, so it can't feed itself like Strange Matter did), raises the softcap
// by HBHUB_MINER_BOUNCE_SOFTCAP (HBHUB_MINER_BOUNCE_SOFTCAP_WIDE with Wider Cap) and adds a lump of Human Knowledge,
// HBHUB_MINER_BOUNCE_KNOWLEDGE times its number. All of it is the player's own game's only, never an Anomaly's
// (hbHubMinerBounces(), hbHubMinerBounceNode()). Tuned with the balance sim (tools/miner/sim/bounce.mjs): with the goals
// below a top player's second bounce takes about 3 days and a mid player's about 12, and later ones level out at 1-2
// days (30 bounces simmed, no spiral).
// The ore to mine in one run (runOre) for bounce 1, 2 and 3; every later one has the last. Lower at first, so the first
// bounce comes sooner for a player starting out (hbHubMinerBounceGoal()); 1.8e308 can't be reached since the softcap.
const HBHUB_MINER_BOUNCE_GOALS = [1e110, 1e120, 1e130];
const HBHUB_MINER_BOUNCE_BONUS = 1e5;
const HBHUB_MINER_BOUNCE_BONUS_MAX = 5;
const HBHUB_MINER_BOUNCE_SOFTCAP = 500;
const HBHUB_MINER_BOUNCE_SOFTCAP_WIDE = 750;
// Bounce Points: the first bounce gives HBHUB_MINER_BOUNCE_POINTS, every later one that many for a bounce in
// HBHUB_MINER_BOUNCE_REFERENCE_MS, more when faster (up to HBHUB_MINER_BOUNCE_FASTEST_MS, which gives twice as many)
// and fewer when slower, never 0 (hbHubMinerBounceGain())
const HBHUB_MINER_BOUNCE_POINTS = 100;
const HBHUB_MINER_BOUNCE_REFERENCE_MS = 14 * 86400000;
const HBHUB_MINER_BOUNCE_FASTEST_MS = 7 * 86400000;
const HBHUB_MINER_BOUNCE_KEEP = 10; // Strange Memory keeps this % of the Strange Matter earned...
// ...and Deep Memory 1% more for each of its levels (up to HBHUB_MINER_BOUNCE_DEEP_MAX), the next level costing
// HBHUB_MINER_BOUNCE_DEEP_BASE + HBHUB_MINER_BOUNCE_DEEP_STEP x the levels bought (60, 75, ... 645: 14,100 for all 40)
const HBHUB_MINER_BOUNCE_DEEP_MAX = 40;
const HBHUB_MINER_BOUNCE_DEEP_BASE = 60;
const HBHUB_MINER_BOUNCE_DEEP_STEP = 15;
const HBHUB_MINER_BOUNCE_KNOWLEDGE = 1e12; // Human Knowledge for bounce n: this times n (twice with Archivist)
const HBHUB_MINER_BOUNCE_HEAD_START = 25; // Head Start Plus: each run starts with this many of each of the first...
const HBHUB_MINER_BOUNCE_HEAD_START_KINDS = 8; // ...this many buildings
const HBHUB_MINER_BOUNCE_COMET_WAIT = 0.8; // Comet Season: comets wait this much as long (25% more of them)
const HBHUB_MINER_BOUNCE_LEARNER = 3; // Quick Learner: Bounce Points times this, divided by 2 (x1.5)
// Strange Matter earned above the softcap (hbHubMinerStrangeSoftcap()) at a bounce: one more Bounce Point for each this
// many, on top of the others and not times Quick Learner (hbHubMinerBounceExcess())
const HBHUB_MINER_BOUNCE_EXCESS_RATE = 100;
const HBHUB_MINER_BOUNCE_FREE = ['strangeMemory', 'muscleMemory']; // given at the first bounce
// The Bounce tree: id => name, icon, cost in Bounce Points, text. None multiplies production: they keep things, automate or
// add fixed amounts. Auto Rip is a switch on the page (like Autopilot), and Auto Buyer lets Auto Buy work without its Dark
// Matter upgrade (its 10s and 100s, hbHubMinerApply()); the server replays what they do.
const HBHUB_MINER_BOUNCE_NODES = [
    'strangeMemory' => ['name' => 'Strange Memory', 'icon' => 'strangelet', 'cost' => 0, 'text' => 'Keep 10% of the Strange Matter earned through a Big Bounce.'],
    'muscleMemory' => ['name' => 'Muscle Memory', 'icon' => 'dna', 'cost' => 0, 'text' => 'Keep the skill tree through a Big Bounce.'],
    'autoRip' => ['name' => 'Auto Rip', 'icon' => 'bigRip', 'cost' => 25, 'text' => 'A switch that does a Big Rip by itself once it would add the share of Strange Matter you pick.'],
    'cometSeason' => ['name' => 'Comet Season', 'icon' => 'comet', 'cost' => 25, 'text' => 'Comets come 25% more often.'],
    'headStartPlus' => ['name' => 'Head Start Plus', 'icon' => 'headStart', 'cost' => 40, 'text' => 'Every run starts with 25 of each of the first 8 buildings.'],
    'darkMemory' => ['name' => 'Dark Memory', 'icon' => 'darkEngine', 'cost' => 50, 'text' => 'Keep the Dark Matter upgrades through Big Crunches, Big Rips and Big Bounces.'],
    'antiMemory' => ['name' => 'Anti Memory', 'icon' => 'annihilation', 'cost' => 50, 'text' => 'Keep the Antimatter upgrades through Big Rips and Big Bounces.'],
    'quickLearner' => ['name' => 'Quick Learner', 'icon' => 'gradCap', 'cost' => 60, 'text' => '50% more Bounce Points.'],
    'archivist' => ['name' => 'Archivist', 'icon' => 'books', 'cost' => 60, 'text' => 'Twice the Human Knowledge from each Big Bounce.'],
    'autoBuyer' => ['name' => 'Auto Buyer', 'icon' => 'autoBuy', 'cost' => 70, 'text' => 'Auto Buy works without its Dark Matter upgrade, from the start of every run.'],
    'widerCap' => ['name' => 'Wider Cap', 'icon' => 'strangeStar', 'cost' => 70, 'text' => 'Each Big Bounce raises the Strange Matter softcap by 750 instead of 500.'],
    'echoes' => ['name' => 'Echoes', 'icon' => 'cycle', 'cost' => 120, 'text' => 'Opens the Echoes: three Tier IV Anomalies from nothing, each worth +250 on the softcap and 100 Bounce Points.'],
    // Bought again and again (bounceDeep, hbHubMinerBounceDeepCost()) after Strange Memory, not kept in bounceTree
    'deepMemory' => ['name' => 'Deep Memory', 'icon' => 'books', 'cost' => HBHUB_MINER_BOUNCE_DEEP_BASE, 'levels' => HBHUB_MINER_BOUNCE_DEEP_MAX,
        'text' => 'Strange Memory keeps 1% more of the Strange Matter earned for each level, up to 50%.'],
];
const HBHUB_MINER_LEFTOVER_ORE = 1e7; // ore every run starts with, with Big Bang Leftovers
const HBHUB_MINER_COMET_WAIT_MS = [60000, 180000]; // between two comets, halved with Comet Radar
const HBHUB_MINER_COMET_STAY_MS = 12000; // on screen, doubled with Comet Magnet
const HBHUB_MINER_DIAMOND_CHANCE = 0.05; // with Lucky Stars
// Diamond Comet pity: each comet that isn't a Diamond raises the Diamond chance by this (only when there is a chance at
// all, with Lucky Stars or Strange Diamonds), up to a chance of HBHUB_MINER_DIAMOND_PITY_MAX in all. Counted in the save's
// diamondPity, back to 0 when a Diamond Comet shows up (see hbHubMinerCometKind() and hbHubMinerCometGone()).
const HBHUB_MINER_DIAMOND_PITY_STEP = 0.005;
const HBHUB_MINER_DIAMOND_PITY_MAX = 0.25;

// What finishing the long Anomalies gives for good, from the player's finished ones (hbHubMinerClearedList(), the save's
// 'cleared'): the Tier III ones each, and every Anomaly of a tier ('tier1' to 'tier4'). None of it is main production.
const HBHUB_MINER_CLEARED_STRANGE_IRON = 0.001; // Iron Universe: Strange Matter's base +this (1.005 -> 1.006)
const HBHUB_MINER_CLEARED_STRANGE_TIER3 = 0.002; // every Tier III one: +this more (1.008 with Iron Universe)
const HBHUB_MINER_CLEARED_GOAL = 0.85; // The Gauntlet: every Anomaly's goal times this, the weekly one's too
const HBHUB_MINER_CLEARED_DIG_CLICKS = 2; // Hands Only: clicks on the planets dig this many times as far
const HBHUB_MINER_CLEARED_EXCITE = 5; // Naked Singularity: the electrons' highest energy level +this
const HBHUB_MINER_CLEARED_CURRENCY = 0.1; // every Tier I one: +10% Geology (each planet's currency)
const HBHUB_MINER_CLEARED_PITY_MAX = 0.3; // every Tier II one: the Diamond Comet pity goes up to this instead
const HBHUB_MINER_ECHO_SOFTCAP = 250; // each Echo (Tier IV) finished: the Strange Matter softcap +this (hbHubMinerStrangeSoftcap())
const HBHUB_MINER_ECHO_POINTS = 100; // and this many Bounce Points the first time (hbHubMinerAnomalyCheck())
// Echo of Ages: production starts at 1 / HBHUB_MINER_ECHO_SLOW_FLOOR and grows evenly, a whole hour at a time, to all of
// it HBHUB_MINER_ECHO_SLOW_HOURS after going in (hbHubMinerSlowEcho())
const HBHUB_MINER_ECHO_SLOW_FLOOR = 100;
const HBHUB_MINER_ECHO_SLOW_HOURS = 168;
// Echo of Hands: every building costs this many times more for each Warp Jump made since the last Big Crunch (echoWarps,
// hbHubMinerBuildingCost()); a Big Crunch starts the count over
const HBHUB_MINER_ECHO_RECOIL = 1.05;
const HBHUB_MINER_CRIT_CHANCE = 0.05;
const HBHUB_MINER_CRIT_MULTIPLIER = 10;
const HBHUB_MINER_HEAD_START = 10; // Mining Drones with Head Start
const HBHUB_MINER_DARK_PICKAXE = 3; // clicks mine this many times as much with Dark Pickaxe
const HBHUB_MINER_ANTI_CLICK_SHARE = 0.05; // of the ore per second each click also mines with Antimatter Knuckles
const HBHUB_MINER_NEGATIVE_PRICES = 0.75; // buildings cost this much of their price with Negative Prices
const HBHUB_MINER_TAB_PATTERN = '/^[0-9a-f]{32}$/';

// What a comet does when it's caught: production or clicks times 'multiplier' for 'ms' (doubled with Tail Collector),
// or ore right away (lucky: 30 to 90 seconds of production, plus 13, doubled with Stardust Trail). Antimatter Comets doubles
// all of them (the multiplier, or the lucky ore). 'frenzy' is shown as Supernova, the key stays so old saves still work.
// Different comets' effects stack (a Diamond Rush during a Supernova is 7 × 777); the same comet again starts its over.
const HBHUB_MINER_COMETS = [
    'frenzy' => ['name' => 'Supernova', 'buff' => 'production', 'multiplier' => 7, 'ms' => 30000],
    'lucky' => ['name' => 'Lucky', 'buff' => null, 'multiplier' => 1, 'ms' => 0],
    'storm' => ['name' => 'Click Storm', 'buff' => 'click', 'multiplier' => 77, 'ms' => 13000],
    'diamond' => ['name' => 'Diamond Rush', 'buff' => 'production', 'multiplier' => 777, 'ms' => 7000],
];
const HBHUB_MINER_LUCKY_SECONDS = [30, 90]; // a lucky comet's ore, in seconds of production (random in between)

// The salts for hbHubMinerRandom(), one per kind of luck
const HBHUB_MINER_SALT_CRIT = 1;
const HBHUB_MINER_SALT_COMET_WAIT = 2;
const HBHUB_MINER_SALT_COMET_KIND = 3;
const HBHUB_MINER_SALT_DIAMOND = 4;
const HBHUB_MINER_SALT_LUCKY = 5;
const HBHUB_MINER_SALT_SHIFT = 6; // not the save's luck: the seed is 0, so everyone gets the same Shifts (hbHubMinerShiftTasks())
const HBHUB_MINER_SALT_ANOMALY = 7; // an Anomaly's own seed, from the save's and when it started (hbHubMinerAnomalyStart())
const HBHUB_MINER_SALT_WEEKLY = 8; // not the save's luck either: the week's Anomaly is the same for everyone (hbHubMinerWeeklyMods())
const HBHUB_MINER_SALT_SHIFT_SPARE = 9; // the day's spare Shift, the same for everyone too (hbHubMinerShiftSpare())
const HBHUB_MINER_SALT_SHARD = 10; // when in its slot each Star Shard flies past (hbHubMinerShardAt())
const HBHUB_MINER_SALT_DIG_SHARD = 11; // whether a click on Earth in diamond country finds a Star Shard (hbHubMinerDigShards())
const HBHUB_MINER_SALT_STORM = 12; // when in its window each dust storm on Mars starts (hbHubMinerStormAt())

// Every 'icon' below (and in the upgrades after it) is the name of a drawn icon in assets/images/spaceOreMiner/icons.svg.
// Every upgrade's 'text' says what it does first, then a joke.
// The buildings, cheapest first. 'rate' is ore per second for each one before upgrades, 'upgrades' their six
// upgrades (see HBHUB_MINER_BUILDING_UPGRADE_AT), 'jokes' a funny line for each of those (put after what it does, see
// hbHubMinerUpgrades()), and 'growth', when it's there, how much more each one costs than the
// one before instead of HBHUB_MINER_COST_GROWTH (Space Pickaxe Guys go up slower, so having lots of them stays cheap)
const HBHUB_MINER_BUILDINGS = [
    'pickaxe' => ['name' => 'Space Pickaxe Guy', 'plural' => 'Space Pickaxe Guys', 'icon' => 'pickaxeGuy', 'cost' => 15, 'rate' => 0.1, 'growth' => 1.12,
        'text' => 'Swings a pickaxe at the rock. In zero gravity, that\'s harder than it sounds.',
        'upgrades' => ['Energy Drinks', 'Hard Hats', 'Union Contract', 'Jetpack Commute', 'Diamond Pickaxes', 'Employee of the Month'],
        'jokes' => ['Nobody has blinked since Tuesday.', 'Mostly for the asteroids that hit back.',
            'Comes with a dental plan and one free spacesuit a year.', 'Traffic is terrible at the speed of sound.',
            'They keep mining the handles by mistake.', 'Every one of them, every month. HR has given up.']],
    'drone' => ['name' => 'Mining Drone', 'plural' => 'Mining Drones', 'icon' => 'drone', 'cost' => 100, 'rate' => 1,
        'text' => 'A little robot that nibbles ore off the asteroid all day long.',
        'upgrades' => ['Longer Batteries', 'Drone Swarm AI', 'Self-Repair Nanites', 'Magnetic Grabbers', 'Hive Mind', 'Drone Factories'],
        'jokes' => ['Now they only nap twice a day.', 'It has opinions about your music.',
            'Tiny robots fixing slightly bigger robots.', 'Mind your fillings.',
            'They all agree you should buy more drones.', 'Drones making drones. What could go wrong?']],
    'laser' => ['name' => 'Laser Drill', 'plural' => 'Laser Drills', 'icon' => 'laserDrill', 'cost' => 1100, 'rate' => 8,
        'text' => 'Melts through rock like butter. Don\'t look straight into it.',
        'upgrades' => ['Focused Lens', 'Overclocked Lasers', 'Diamond Tips', 'Mirror Arrays', 'Gamma Beams', 'Planet-Sized Lens'],
        'jokes' => ['Somebody finally wiped the fingerprints off.', 'The warranty is void, and so is the asteroid.',
            'Diamonds cutting rocks to find more diamonds.',
            'Bounce the beam around a bit. Try not to hit the break room.',
            'Turns rocks into gravel and the crew slightly green.',
            'You can see it from three galaxies away. They have complained.']],
    'rig' => ['name' => 'Mining Rig', 'plural' => 'Mining Rigs', 'icon' => 'rig', 'cost' => 12000, 'rate' => 47,
        'text' => 'A walking factory bolted onto the rock.',
        'upgrades' => ['Heavy Treads', 'Double Shifts', 'Autonomous Rigs', 'Bigger Buckets', 'Rig Convoys', 'Mega Rigs'],
        'jokes' => ['Leaves tracks you can see from orbit.', 'The rigs never get tired. The drivers do.',
            'No drivers needed. The drivers have been told.', 'The bucket is now bigger than the rig.',
            'They honk at each other the whole way.', 'Parking is now a real problem.']],
    'base' => ['name' => 'Asteroid Base', 'plural' => 'Asteroid Bases', 'icon' => 'base', 'cost' => 130000, 'rate' => 260,
        'text' => 'A whole crew living on site. Shifts never end in space.',
        'upgrades' => ['Hydroponics', 'Ore Refinery', 'Artificial Gravity', 'Space Cafeteria', 'Crew Quarters', 'Base Network'],
        'jokes' => ['Space lettuce. Nobody eats it, but it looks nice.', 'Shinier ore sells better.',
            'The coffee stays in the cup now.', 'Tuesday is freeze-dried taco day.',
            'A bed each, and a window full of asteroid.', 'Every base has the Wi-Fi password now.']],
    'freighter' => ['name' => 'Ore Freighter', 'plural' => 'Ore Freighters', 'icon' => 'freighter', 'cost' => 1.4e6, 'rate' => 1400,
        'text' => 'Hauls in ore from asteroids you haven\'t even seen yet.',
        'upgrades' => ['Bigger Cargo Holds', 'Hyperspace Lanes', 'Fleet Command', 'Tractor Beams', 'Cargo Drones', 'Armada'],
        'jokes' => ['Somebody finally threw out the old sofa.', 'No speed cameras out there. Yet.',
            'Someone in a very big hat tells them where to go.',
            'Pulls in the ore and, now and then, a confused tourist.', 'Little boxes carrying slightly smaller boxes.',
            'Other mining companies are starting to get nervous.']],
    'station' => ['name' => 'Space Station', 'plural' => 'Space Stations', 'icon' => 'station', 'cost' => 2e7, 'rate' => 7800,
        'text' => 'Runs mining all over the solar system from orbit.',
        'upgrades' => ['Solar Arrays', 'Fusion Core', 'Ring Habitat', 'Docking Ring', 'Orbital Elevator', 'Station Cities'],
        'jokes' => ['The Sun has not sent a bill yet.', 'Runs on the same stuff as a star, just smaller.',
            'It spins, so everyone walks on the walls.', 'Parking in space is easier than it looks. Barely.',
            'The music is just as bad as on Earth.', 'They have their own mayors now, and their own traffic jams.']],
    'excavator' => ['name' => 'Moon Excavator', 'plural' => 'Moon Excavators', 'icon' => 'moonExcavator', 'cost' => 3.3e8, 'rate' => 44000,
        'text' => 'Digs up whole moons. The moons have stopped complaining.',
        'upgrades' => ['Moon Treads', 'Crater Scoops', 'Core Tap', 'Lunar Conveyors', 'Moon Magnets', 'Moon Factory'],
        'jokes' => ['Built for low gravity and high hopes.', 'The Moon had holes in it anyway.',
            'The Moon is made of cheese after all. Ore-flavoured cheese.',
            'The longest conveyor belt ever made, and it still squeaks.', 'The tides on Earth have noticed.',
            'Moons go in, ore comes out, and a few craters are left over.']],
    'cracker' => ['name' => 'Planet Cracker', 'plural' => 'Planet Crackers', 'icon' => 'planetCracker', 'cost' => 5.1e9, 'rate' => 260000,
        'text' => 'Cracks planets open like eggs to get at the ore inside.',
        'upgrades' => ['Seismic Charges', 'Tectonic Splitter', 'Planet Shredder', 'Core Drills', 'Magma Pumps', 'Planet Juicer'],
        'jokes' => ['The planet felt that one.', 'Continents are more of a suggestion now.',
            'Planets in, confetti out.', 'Right down to the soft, gooey middle.', 'Hot, spicy ore.',
            'Freshly squeezed, with bits.']],
    'siphon' => ['name' => 'Black Hole Siphon', 'plural' => 'Black Hole Siphons', 'icon' => 'blackHole', 'cost' => 7.5e10, 'rate' => 1.6e6,
        'text' => 'Pulls ore out of a black hole. Nobody knows how. Nobody asks.',
        'upgrades' => ['Event Horizon Net', 'Hawking Pump', 'Singularity Engine', 'Spaghetti Filters', 'Gravity Lens', 'Pocket Black Holes'],
        'jokes' => ['Catches the ore just before it is gone for good.',
            'Black holes leak a little. Now it all leaks into buckets.', 'Infinite density, very little paperwork.',
            'Everything that falls in comes out as noodles. This sorts them.',
            'Bends the light so you can see the ore round the back.',
            'Do not keep one in the same pocket as your keys.']],
    'forge' => ['name' => 'Star Forge', 'plural' => 'Star Forges', 'icon' => 'starForge', 'cost' => 1e12, 'rate' => 1e7,
        'text' => 'Squeezes stars until ore comes out. The stars are fine, mostly.',
        'upgrades' => ['Stellar Bellows', 'Fusion Hammers', 'Neutron Anvil', 'Star Tongs', 'Supernova Furnace', 'Galactic Smithy'],
        'jokes' => ['Huff, puff, and the star gets hotter.', 'Every swing is a small sunrise.',
            'A teaspoon of it weighs a billion tonnes. Do not drop it.', 'Oven gloves were not enough.',
            'Set a timer, or the whole sector goes.', 'Now taking orders from three galaxies.']],
    'nebula' => ['name' => 'Nebula Harvester', 'plural' => 'Nebula Harvesters', 'icon' => 'nebula', 'cost' => 1.4e13, 'rate' => 6.5e7,
        'text' => 'Sweeps up whole nebulas with a really, really big net.',
        'upgrades' => ['Finer Nets', 'Gas Compressors', 'Cosmic Vacuum', 'Nebula Maps', 'Stardust Filters', 'Cloud Factory'],
        'jokes' => ['Fewer holes, more ore.', 'Squashes clouds into rocks. The clouds are not happy.',
            'Space is already a vacuum. This one is just better at it.', 'Turns out the pretty bits are the ore.',
            'Keeps the glitter out of the gears.', 'Makes new nebulas, so there is always something left to harvest.']],
    'dyson' => ['name' => 'Dyson Swarm', 'plural' => 'Dyson Swarms', 'icon' => 'dysonSwarm', 'cost' => 1.7e14, 'rate' => 4.3e8,
        'text' => 'A billion mirrors around a star, all of them pointed at the ore.',
        'upgrades' => ['Mirror Polish', 'Swarm Logic', 'Full Sphere', 'Shell Layers', 'Photon Collectors', 'Star Lifting'],
        'jokes' => ['A billion mirrors, one cloth.', 'The mirrors have stopped bumping into each other.',
            'The star is now fully gift wrapped.', 'Like an onion, but with sunlight.',
            'Every bit of sunlight goes in the jar.',
            'Lifts bits of the star straight off the top. It does not seem to mind.']],
    'wormhole' => ['name' => 'Wormhole Gate', 'plural' => 'Wormhole Gates', 'icon' => 'wormhole', 'cost' => 2.1e15, 'rate' => 2.9e9,
        'text' => 'Opens a door to a part of space that\'s nothing but ore. Mind the gap.',
        'upgrades' => ['Stable Throats', 'Exotic Matter Struts', 'Wormhole Network', 'Toll Booths', 'Time Shortcuts', 'Pocket Dimensions'],
        'jokes' => ['The wormhole no longer coughs the ore back up.', 'Holds the door open from the inside.',
            'Any gate to any gate. There are still delays.', 'The ore pays to come through. Nobody knows with what.',
            'The ore gets here before you send for it.', 'A whole extra dimension, folded up in a drawer.']],
    'multiverse' => ['name' => 'Multiverse Drill', 'plural' => 'Multiverse Drills', 'icon' => 'multiverse', 'cost' => 2.6e16, 'rate' => 2.1e10,
        'text' => 'Drills into the universe next door and takes their ore too. They have a drill as well.',
        'upgrades' => ['Dimensional Bits', 'Parallel Shifts', 'Infinite Drill', 'Mirror Universe Miners', 'Quantum Foam Bits', 'The Everything Drill'],
        'jokes' => ['Drill bits that are sharp in more than three directions.', 'Your other selves are working too.',
            'The tip is somewhere else entirely.', 'They look just like you, but with little beards.',
            'Each bit is both blunt and sharp until you look at it.',
            'It drills through everything, including the instructions.']],
    // The five after the Multiverse Drill go up gentler: each mines about 3.7 times the one before instead of about 7,
    // so the late game (where everyone has hundreds of every building) only gets a few hundred times faster with all
    // of them, not thousands, and the Big Rip and Anomaly balance mostly holds
    'timeQuarry' => ['name' => 'Time Quarry', 'plural' => 'Time Quarries', 'icon' => 'timeQuarry', 'cost' => 3.3e17, 'rate' => 7.8e10,
        'text' => 'Mines yesterday\'s ore before anyone else gets to it. Tomorrow\'s too, when nobody\'s looking.',
        'upgrades' => ['Sturdier Hourglasses', 'Leap Seconds', 'Paradox Insurance', 'Grandfather Clauses', 'Deja Vu Shifts', 'End of Time Shaft'],
        'jokes' => ['They no longer break when you turn them over.', 'One extra second of mining, every now and then.',
            'Covers you for meeting yourself at the coffee machine.',
            'The ore was already ours before the rules changed.', 'The shift you are about to work again. Again.',
            'Dug all the way to the end. It is quieter than you would think.']],
    'stringLoom' => ['name' => 'Loom of Time', 'plural' => 'Looms of Time', 'icon' => 'stringLoom', 'cost' => 4.2e18, 'rate' => 2.9e11,
        'text' => 'Weaves the threads of time into ore. Last Tuesday came out a bit thin.',
        'upgrades' => ['Second-Hand Thread', 'Spools of Centuries', 'Unpicked Mondays', 'Leftover Weekends', 'A Stitch in Time', 'The Fabric of Time'],
        'jokes' => ['Ticks along nicely.', 'Each spool holds about a hundred years. The 1800s are a bit lumpy.',
            'Nobody has missed them.', 'Sewn into the cloth. They still feel too short.',
            'Saves nine. Mines a lot more than that.', 'Machine washable at 30 degrees, before it was made.']],
    'bigBangReactor' => ['name' => 'Big Bang Reactor', 'plural' => 'Big Bang Reactors', 'icon' => 'bigBangReactor', 'cost' => 5.4e19, 'rate' => 1.1e12,
        'text' => 'Sets off a tiny Big Bang in a box and keeps all the ore that comes out. Mind your eyebrows.',
        'upgrades' => ['Thicker Walls', 'Inflation Valves', 'Hotter Starts', 'Primordial Soup Kitchen', 'Chain Bangs', 'Bang Factory'],
        'jokes' => ['Keeps the universe in and the eyebrows on.', 'Lets the universe out slowly, like a balloon.',
            'A few billion degrees more, just to be sure.', 'The soup of the day is the first day.',
            'One bang sets off the next. Earplugs provided.', 'Bangs made to order, while you wait.']],
    'realityPrinter' => ['name' => 'Reality Printer', 'plural' => 'Reality Printers', 'icon' => 'realityPrinter', 'cost' => 7e20, 'rate' => 4e12,
        'text' => 'Prints brand new universes made of nothing but ore. However, the ink costs more than the universe.',
        'upgrades' => ['Ink Refills', 'Double-Sided Printing', 'Higher Resolution', 'Paper Jam Fixer', 'Universes in Colour', 'Print Shop of Everything'],
        'jokes' => ['Still costs more than the universe.', 'Two universes on every sheet.',
            'You can see the ore in every atom now.', 'No more half-printed galaxies stuck in the tray.',
            'Black and white was getting boring.', 'Opens early, closes never.']],
    'infinityMine' => ['name' => 'Infinity Mine', 'plural' => 'Infinity Mines', 'icon' => 'infinityMine', 'cost' => 9e21, 'rate' => 1.5e13,
        'text' => 'A mine with no bottom. Somebody still goes down to check every Friday, just in case.',
        'upgrades' => ['Longer Ladders', 'Bottomless Buckets', 'Endless Rails', 'Infinite Shifts', 'Forever Lamps', 'Infinity Plus One'],
        'jokes' => ['Still not long enough. Never will be.', 'For a bottomless mine. It only makes sense.',
            'The mine carts have stopped asking how much further.', 'The Friday check never ends now.',
            'The bulbs outlast the stars.', 'Mathematicians say this is not allowed. The ore disagrees.']],
];
const HBHUB_MINER_BUILDING_UPGRADE_AT = [10, 25, 50, 100, 150, 200]; // owned, for each building's six upgrades
// What each costs, in how many of the building it is at the price the next one has when the upgrade shows up (rounded to
// two digits, see hbHubMinerUpgrades()): a few more of it, for twice as much from all of them
const HBHUB_MINER_BUILDING_UPGRADE_COST = [2.5, 3, 5, 8, 8, 8];

// The upgrades that aren't a building's own (those are made from HBHUB_MINER_BUILDINGS in hbHubMinerUpgrades()).
// 'type' says what it does:
// - click: clicks mine 'value' times as much. clickPct: each click also mines 'value' of the ore per second.
// - crit: a click can be critical (HBHUB_MINER_CRIT_CHANCE, HBHUB_MINER_CRIT_MULTIPLIER). auto: 'value' more clicks a second.
// - global: every building mines 'value' more (0.1 = +10%), all of them multiplied together. bulk: the x10 and x100 buttons
//   (and the Max button, for Max Buying).
// - synergy: 'building' mines 'per' more for every 'every' of 'source' owned.
// - crew: each of 'building' mines another 'value' ore per second (before its other upgrades) for every other building
//   owned, so Space Pickaxe Guys keep up with the rest.
// - comet: 'effect' often, longer, tail, diamond, lucky or key (the C key catches comets, only in spaceOreMiner.js).
// - keys: the U, B, 1-9 and 0 hot keys work (only in spaceOreMiner.js).
// 'need' is when it shows up in the store: ore (mined this run), owned (building => how many), comets (caught ever) and
// upgrades (the ids of upgrades that must be bought first). Without one, it's ore mined this run of half its cost.
const HBHUB_MINER_OTHER_UPGRADES = [
    'titanium' => ['name' => 'Titanium Pickaxe', 'icon' => 'pickaxe', 'cost' => 100, 'type' => 'click', 'value' => 2, 'text' => 'Clicks mine twice as much. Lighter, sharper, shinier.'],
    'gloves' => ['name' => 'Reinforced Gloves', 'icon' => 'glove', 'cost' => 500, 'type' => 'click', 'value' => 2, 'text' => 'Clicks mine twice as much. Fewer blisters, more ore.'],
    'plasma' => ['name' => 'Plasma Gloves', 'icon' => 'plasmaGlove', 'cost' => 5000, 'type' => 'click', 'value' => 2, 'text' => 'Clicks mine twice as much. Hot to the touch. Very hot.'],
    'quickKeys' => ['name' => 'Hot Key Panel', 'icon' => 'keyboard', 'cost' => 5000, 'type' => 'keys',
        'text' => 'Unlocks the hot keys that buy: U for the cheapest upgrade, B for the best building and 1-9 and 0 for the buildings in the store. For when moving the mouse is too much work.'],
    'fuel' => ['name' => 'Better Fuel', 'icon' => 'fuelCan', 'cost' => 10000, 'type' => 'global', 'value' => 0.1, 'text' => 'All buildings mine 10% more. Smells like money.'],
    'buddySystem' => ['name' => 'Buddy System', 'icon' => 'buddies', 'cost' => 2000, 'type' => 'crew', 'building' => 'pickaxe', 'value' => 0.005,
        'need' => ['owned' => ['pickaxe' => 10]], 'text' => 'Each Space Pickaxe Guy mines 0.005 more ore per second for every other building you own. Nobody mines alone, and nobody gets lost in space.'],
    'shiftBosses' => ['name' => 'Shift Bosses', 'icon' => 'clipboard', 'cost' => 2e5, 'type' => 'crew', 'building' => 'pickaxe', 'value' => 0.02,
        'need' => ['owned' => ['pickaxe' => 25]], 'text' => 'Each Space Pickaxe Guy mines another 0.02 ore per second for every other building you own. Somebody has to hold the clipboard.'],
    'pickaxeAcademy' => ['name' => 'Pickaxe Academy', 'icon' => 'gradCap', 'cost' => 2e7, 'type' => 'crew', 'building' => 'pickaxe', 'value' => 0.05,
        'need' => ['owned' => ['pickaxe' => 50]], 'text' => 'Each Space Pickaxe Guy mines another 0.05 ore per second for every other building you own. Four years of swinging, with a test at the end.'],
    'pickaxeGuild' => ['name' => 'Pickaxe Guild', 'icon' => 'crossedPickaxes', 'cost' => 2e9, 'type' => 'crew', 'building' => 'pickaxe', 'value' => 0.5,
        'need' => ['owned' => ['pickaxe' => 75]], 'text' => 'Each Space Pickaxe Guy mines another 0.5 ore per second for every other building you own. Secret handshake included.'],
    'pickaxeClones' => ['name' => 'Pickaxe Guy Clones', 'icon' => 'dna', 'cost' => 2e11, 'type' => 'crew', 'building' => 'pickaxe', 'value' => 5,
        'need' => ['owned' => ['pickaxe' => 100]], 'text' => 'Each Space Pickaxe Guy mines another 5 ore per second for every other building you own. They argue about which one is the real one.'],
    'pickaxeLegends' => ['name' => 'Living Legends', 'icon' => 'medal', 'cost' => 2e13, 'type' => 'crew', 'building' => 'pickaxe', 'value' => 50,
        'need' => ['owned' => ['pickaxe' => 150]], 'text' => 'Each Space Pickaxe Guy mines another 50 ore per second for every other building you own. Kids have posters of them on their walls.'],
    'pickaxeGalaxy' => ['name' => 'Galaxy of Pickaxes', 'icon' => 'galaxy', 'cost' => 2e15, 'type' => 'crew', 'building' => 'pickaxe', 'value' => 500,
        'need' => ['owned' => ['pickaxe' => 200]], 'text' => 'Each Space Pickaxe Guy mines another 500 ore per second for every other building you own. A whole galaxy of them, and they all still say hi to each other.'],
    'autoAim' => ['name' => 'Auto-Aim Laser', 'icon' => 'target', 'cost' => 50000, 'type' => 'clickPct', 'value' => 0.01, 'text' => 'Each click also mines 1% of your ore per second. It never misses. You still might.'],
    'bulk' => ['name' => 'Bulk Buying', 'icon' => 'crates', 'cost' => 50000, 'type' => 'bulk', 'text' => 'Unlocks the ×10 and ×100 buttons, to buy buildings ten or a hundred at a time. Press A to switch between them. Why buy one when you can buy a hundred?'],
    'bulkMax' => ['name' => 'Max Buying', 'icon' => 'cartFull', 'cost' => 5e6, 'type' => 'bulk', 'need' => ['ore' => 2.5e6, 'upgrades' => ['bulk']],
        'text' => 'Unlocks the Max button next to ×100, to buy as many of a building as you can afford at once. Your wallet has been warned.'],
    'quantum' => ['name' => 'Quantum Hammer', 'icon' => 'quantumHammer', 'cost' => 500000, 'type' => 'clickPct', 'value' => 0.02, 'text' => 'Each click mines another 2% of your ore per second. It hits the asteroid and misses it at the same time.'],
    'cometKey' => ['name' => 'Comet Hot Key', 'icon' => 'keyC', 'cost' => 333333, 'type' => 'comet', 'effect' => 'key', 'need' => ['comets' => 1, 'upgrades' => ['quickKeys']], 'text' => 'Press C to catch a comet, without having to hit it. C is for comet.'],
    'radar' => ['name' => 'Comet Radar', 'icon' => 'radar', 'cost' => 777777, 'type' => 'comet', 'effect' => 'often', 'need' => ['comets' => 3], 'text' => 'Comets show up twice as often. Beep. Beep. Comet.'],
    'zeroG' => ['name' => 'Zero-G Logistics', 'icon' => 'zeroG', 'cost' => 1e6, 'type' => 'global', 'value' => 0.25, 'text' => 'All buildings mine 25% more. Things float where they need to go. Mostly.'],
    'dockingBays' => ['name' => 'Drone Docking Bays', 'icon' => 'link', 'cost' => 1.3e6, 'type' => 'synergy', 'building' => 'drone', 'source' => 'base', 'per' => 0.01, 'every' => 1,
        'need' => ['owned' => ['drone' => 1, 'base' => 1]], 'text' => 'Mining Drones mine 1% more for every Asteroid Base you own. Somewhere for the drones to charge up and gossip.'],
    'crit' => ['name' => 'Critical Strike Module', 'icon' => 'crit', 'cost' => 2e6, 'type' => 'crit', 'text' => 'Clicks have a 5% chance to mine 10 times as much. Right where it hurts the rock.'],
    'magnet' => ['name' => 'Comet Magnet', 'icon' => 'magnet', 'cost' => 7.77e6, 'type' => 'comet', 'effect' => 'longer', 'need' => ['comets' => 7], 'text' => 'Comets stay on screen twice as long. Comets find you very attractive.'],
    'mapping' => ['name' => 'Asteroid Mapping', 'icon' => 'map', 'cost' => 1e7, 'type' => 'global', 'value' => 0.5, 'text' => 'All buildings mine 50% more. X marks the ore.'],
    'guidedFreighters' => ['name' => 'Laser-Guided Freighters', 'icon' => 'link', 'cost' => 1.4e7, 'type' => 'synergy', 'building' => 'freighter', 'source' => 'laser', 'per' => 0.02, 'every' => 1,
        'need' => ['owned' => ['freighter' => 1, 'laser' => 1]], 'text' => 'Ore Freighters mine 2% more for every Laser Drill you own. They follow the red dot, like cats.'],
    'gauntlet' => ['name' => 'Gravity Gauntlet', 'icon' => 'gauntlet', 'cost' => 2.5e7, 'type' => 'click', 'value' => 2, 'text' => 'Clicks mine twice as much. Every punch has its own gravity.'],
    'tail' => ['name' => 'Tail Collector', 'icon' => 'cometTail', 'cost' => 7.77e7, 'type' => 'comet', 'effect' => 'tail', 'need' => ['comets' => 15], 'text' => 'Comet effects last twice as long. The tail is where the good stuff is.'],
    'hangars' => ['name' => 'Station Hangars', 'icon' => 'link', 'cost' => 2e8, 'type' => 'synergy', 'building' => 'station', 'source' => 'drone', 'per' => 0.05, 'every' => 10,
        'need' => ['owned' => ['station' => 1, 'drone' => 10]], 'text' => 'Space Stations mine 5% more for every 10 Mining Drones you own. Where drones park when they are not working. They are always working.'],
    'supernova' => ['name' => 'Supernova Punch', 'icon' => 'supernovaFist', 'cost' => 5e8, 'type' => 'clickPct', 'value' => 0.03, 'text' => 'Each click mines another 3% of your ore per second. A whole exploding star, in one fist.'],
    'autoClicker' => ['name' => 'Auto-Clicker Bot', 'icon' => 'robot', 'cost' => 1e9, 'type' => 'auto', 'value' => 2, 'text' => 'Clicks the asteroid 2 times a second for you. Keeps clicking while you go get a snack.'],
    'warpTech' => ['name' => 'Warp Drive Tech', 'icon' => 'warp', 'cost' => 1e9, 'type' => 'global', 'value' => 1, 'text' => 'All buildings mine twice as much. Faster than light, and faster than your boss.'],
    'outposts' => ['name' => 'Moon Outposts', 'icon' => 'link', 'cost' => 3.3e9, 'type' => 'synergy', 'building' => 'base', 'source' => 'excavator', 'per' => 0.01, 'every' => 1,
        'need' => ['owned' => ['base' => 1, 'excavator' => 1]], 'text' => 'Asteroid Bases mine 1% more for every Moon Excavator you own. The bases had a view of the Moon. Now they have bits of it.'],
    'luckyStars' => ['name' => 'Lucky Stars', 'icon' => 'diamond', 'cost' => 7.77e9, 'type' => 'comet', 'effect' => 'diamond', 'need' => ['comets' => 27], 'text' => 'Now and then a Diamond Comet shows up instead: 777 times the production for 7 seconds. Make a wish. It is probably diamonds.'],
    'slingshot' => ['name' => 'Gravity Slingshot', 'icon' => 'link', 'cost' => 7.5e11, 'type' => 'synergy', 'building' => 'cracker', 'source' => 'siphon', 'per' => 0.01, 'every' => 1,
        'need' => ['owned' => ['cracker' => 1, 'siphon' => 1]], 'text' => 'Planet Crackers mine 1% more for every Black Hole Siphon you own. Throw the black hole at the planet. Science!'],
    'monopoly' => ['name' => 'Galactic Monopoly', 'icon' => 'crown', 'cost' => 1e12, 'type' => 'global', 'value' => 1, 'text' => 'All buildings mine twice as much. Every other ore company is now just a logo on your wall.'],
    'neutronGloves' => ['name' => 'Neutron Star Gloves', 'icon' => 'neutronFist', 'cost' => 1e10, 'type' => 'click', 'value' => 2, 'text' => 'Clicks mine twice as much. Heavier than they look, and they look very heavy.'],
    'botSwarm' => ['name' => 'Auto-Clicker Swarm', 'icon' => 'robots', 'cost' => 5e12, 'type' => 'auto', 'value' => 3, 'text' => 'Clicks the asteroid another 3 times a second for you. The asteroid has started to flinch.'],
    'orbitalForges' => ['name' => 'Orbital Forges', 'icon' => 'link', 'cost' => 5e12, 'type' => 'synergy', 'building' => 'forge', 'source' => 'station', 'per' => 0.01, 'every' => 1,
        'need' => ['owned' => ['forge' => 1, 'station' => 1]], 'text' => 'Star Forges mine 1% more for every Space Station you own. Forging in orbit keeps the smoke off the planets.'],
    'stardust' => ['name' => 'Stardust Trail', 'icon' => 'sparkles', 'cost' => 7.77e12, 'type' => 'comet', 'effect' => 'lucky', 'need' => ['comets' => 50], 'text' => 'Lucky comets give twice as much ore. It sparkles, and it pays.'],
    'bigBangPunch' => ['name' => 'Big Bang Punch', 'icon' => 'bigBang', 'cost' => 1e13, 'type' => 'clickPct', 'value' => 0.03, 'text' => 'Each click mines another 3% of your ore per second. Every click starts a small universe.'],
    'nebulaScoops' => ['name' => 'Nebula Scoops', 'icon' => 'link', 'cost' => 7e13, 'type' => 'synergy', 'building' => 'nebula', 'source' => 'freighter', 'per' => 0.01, 'every' => 1,
        'need' => ['owned' => ['nebula' => 1, 'freighter' => 1]], 'text' => 'Nebula Harvesters mine 1% more for every Ore Freighter you own. The freighters bring the clouds home, the harvesters do the rest.'],
    'starCharts' => ['name' => 'Star Charts', 'icon' => 'starChart', 'cost' => 1e14, 'type' => 'global', 'value' => 1, 'text' => 'All buildings mine twice as much. Now you know where all the ore is. And where the toilets are.'],
    'shatteredPlanets' => ['name' => 'Shattered Planets', 'icon' => 'link', 'cost' => 8.5e14, 'type' => 'synergy', 'building' => 'dyson', 'source' => 'cracker', 'per' => 0.01, 'every' => 1,
        'need' => ['owned' => ['dyson' => 1, 'cracker' => 1]], 'text' => 'Dyson Swarms mine 1% more for every Planet Cracker you own. The bits make great mirrors.'],
    'blackHoleBridges' => ['name' => 'Black Hole Bridges', 'icon' => 'link', 'cost' => 1e16, 'type' => 'synergy', 'building' => 'wormhole', 'source' => 'siphon', 'per' => 0.01, 'every' => 1,
        'need' => ['owned' => ['wormhole' => 1, 'siphon' => 1]], 'text' => 'Wormhole Gates mine 1% more for every Black Hole Siphon you own. Shortcuts through places nothing comes back from. Mind your step.'],
    'oreLaw' => ['name' => 'Universal Ore Law', 'icon' => 'scales', 'cost' => 1e17, 'type' => 'global', 'value' => 1, 'text' => 'All buildings mine twice as much. It is the law. Ore must be mined.'],
    'pickaxesEverywhere' => ['name' => 'Pickaxe Guys Everywhere', 'icon' => 'link', 'cost' => 1.3e17, 'type' => 'synergy', 'building' => 'multiverse', 'source' => 'pickaxe', 'per' => 0.01, 'every' => 10,
        'need' => ['owned' => ['multiverse' => 1, 'pickaxe' => 10]], 'text' => 'Multiverse Drills mine 1% more for every 10 Space Pickaxe Guys you own. In every universe, there is a guy with a pickaxe.'],
    'timeTunnels' => ['name' => 'Time Tunnels', 'icon' => 'link', 'cost' => 1.65e18, 'type' => 'synergy', 'building' => 'timeQuarry', 'source' => 'wormhole', 'per' => 0.01, 'every' => 1,
        'need' => ['owned' => ['timeQuarry' => 1, 'wormhole' => 1]], 'text' => 'Time Quarries mine 1% more for every Wormhole Gate you own. Holes through space, and through Tuesday.'],
    'nebulaThread' => ['name' => 'Nebula Thread', 'icon' => 'link', 'cost' => 2.1e19, 'type' => 'synergy', 'building' => 'stringLoom', 'source' => 'nebula', 'per' => 0.01, 'every' => 1,
        'need' => ['owned' => ['stringLoom' => 1, 'nebula' => 1]], 'text' => 'Looms of Time mine 1% more for every Nebula Harvester you own. The softest thread in the universe, and a bit sparkly.'],
    'cosmicAccounting' => ['name' => 'Cosmic Accounting', 'icon' => 'abacus', 'cost' => 1e20, 'type' => 'global', 'value' => 1, 'text' => 'All buildings mine twice as much. The numbers add up. They are very big numbers.'],
    'starSeeds' => ['name' => 'Star Seeds', 'icon' => 'link', 'cost' => 2.7e20, 'type' => 'synergy', 'building' => 'bigBangReactor', 'source' => 'forge', 'per' => 0.01, 'every' => 1,
        'need' => ['owned' => ['bigBangReactor' => 1, 'forge' => 1]], 'text' => 'Big Bang Reactors mine 1% more for every Star Forge you own. Plant a star, grow a universe.'],
    'copiesOfCopies' => ['name' => 'Copies of Copies', 'icon' => 'link', 'cost' => 3.5e21, 'type' => 'synergy', 'building' => 'realityPrinter', 'source' => 'multiverse', 'per' => 0.01, 'every' => 1,
        'need' => ['owned' => ['realityPrinter' => 1, 'multiverse' => 1]], 'text' => 'Reality Printers mine 1% more for every Multiverse Drill you own. They only get a little blurrier each time.'],
    'dronesAllTheWayDown' => ['name' => 'Drones All the Way Down', 'icon' => 'link', 'cost' => 4.5e22, 'type' => 'synergy', 'building' => 'infinityMine', 'source' => 'drone', 'per' => 0.01, 'every' => 10,
        'need' => ['owned' => ['infinityMine' => 1, 'drone' => 10]], 'text' => 'Infinity Mines mine 1% more for every 10 Mining Drones you own. Nobody has found the last drone. Nobody has found the bottom either.'],
    'bigOreTheory' => ['name' => 'Big Ore Theory', 'icon' => 'books', 'cost' => 1e23, 'type' => 'global', 'value' => 1, 'text' => 'All buildings mine twice as much. Checked and approved by a very big rock.'],
];
const HBHUB_MINER_CLICK_TYPES = ['click', 'clickPct', 'crit', 'auto']; // kept by Persistent Memory
const HBHUB_MINER_ETERNAL_TYPES = ['bulk', 'comet']; // kept by Eternal Blueprints

// Bought with Dark Matter, kept until a Big Crunch (or after it too, with Dark Echo). Long-Range Hot Keys doesn't change
// the game, only which buildings the 1-9 and 0 keys buy, and Auto Buy only buys in the page like a player would (its
// purchases come here as normal buy and upgrade actions), so both are only in spaceOreMiner.js. The one thing Auto Buy
// changes here: its buys ('auto' => true) can be 10 or 100 at once without Bulk Buying (see hbHubMinerApply()).
const HBHUB_MINER_DARK_UPGRADES = [
    'headStart' => ['name' => 'Head Start', 'icon' => 'headStart', 'cost' => 5, 'text' => 'Start every run with ' . HBHUB_MINER_HEAD_START . ' Mining Drones. They were already waiting for you in the new galaxy.'],
    'memory' => ['name' => 'Persistent Memory', 'icon' => 'chip', 'cost' => 40, 'text' => 'Keep your click upgrades when you Warp Jump. Your hands remember, even if the universe does not.'],
    'darkEngines' => ['name' => 'Dark Engines', 'icon' => 'darkEngine', 'cost' => 100, 'text' => 'All buildings mine 50% more. Nobody can see them working. They are working.'],
    'timeDilation' => ['name' => 'Time Dilation', 'icon' => 'hourglass', 'cost' => 250, 'text' => 'Earn twice as much while you\'re away. Five minutes for you, a lot longer for the drills.'],
    'darkPickaxe' => ['name' => 'Dark Pickaxe', 'icon' => 'darkPickaxe', 'cost' => 15, 'text' => 'Clicks mine ' . HBHUB_MINER_DARK_PICKAXE . ' times as much. Nobody can see it, but the rock can feel it.'],
    'lateKeys' => ['name' => 'Long-Range Hot Keys', 'icon' => 'hotKeys', 'cost' => 2, 'text' => 'Adds a switch to the store (or press K) that makes the 1-9 and 0 keys buy your last ten buildings instead of your first ten. For when your first ten buildings are old news.'],
    'autoBuy' => ['name' => 'Auto Buy', 'icon' => 'autoBuy', 'cost' => 30, 'text' => 'Adds a switch to the store that buys buildings and upgrades for you, whatever pays for itself soonest, and saves up for an upgrade when it\'s worth the wait. Shopping, without having to look.'],
    'physics' => ['name' => 'Cheaper Physics', 'icon' => 'chartDown', 'cost' => 750, 'text' => 'Each building costs 14% more than the one before instead of 15% (11% instead of 12% for Space Pickaxe Guys). Somebody found the receipt for the universe.'],
    'reactor' => ['name' => 'Dark Matter Reactor', 'icon' => 'radiation', 'cost' => 2500, 'text' => 'Every Dark Matter you\'ve earned makes everything mine '
        . HBHUB_MINER_DARK_BONUS_REACTOR * 100 . '% faster, instead of ' . HBHUB_MINER_DARK_BONUS * 100 . '%. Do not ask what is in it. Nobody can see it anyway.'],
    'darkClockwork' => ['name' => 'Dark Clockwork', 'icon' => 'robot', 'cost' => 150, 'text' => 'The Auto-Clicker Bot and Swarm click twice as often. Wound up with a key nobody can see.'],
    'shadowCrews' => ['name' => 'Shadow Crews', 'icon' => 'buddies', 'cost' => 500, 'text' => 'The crew upgrades (Buddy System and the rest) are twice as strong. A second Space Pickaxe Guy behind every Space Pickaxe Guy. He doesn\'t talk much.'],
    'darkTethers' => ['name' => 'Dark Tethers', 'icon' => 'link', 'cost' => 1000, 'text' => 'The upgrades that link two buildings are twice as strong. Invisible string, and a lot of it.'],
    'darkTurbines' => ['name' => 'Dark Turbines', 'icon' => 'darkEngine', 'cost' => 10000, 'text' => 'All buildings mine twice as much. The Dark Engines got a bigger brother. Nobody has seen him either.'],
];

// Bought with Antimatter, kept forever. Comet Catcher, like Auto Buy, only catches in the page like a player would (its
// catches come here as normal comet actions), so it's only in spaceOreMiner.js.
const HBHUB_MINER_ANTI_UPGRADES = [
    'echo' => ['name' => 'Dark Echo', 'icon' => 'cycle', 'cost' => 1, 'text' => 'Keep your Dark Matter upgrades when you Big Crunch. The universe ends. Your shopping list does not.'],
    'converter' => ['name' => 'Matter Converter', 'icon' => 'flask', 'cost' => 3, 'text' => 'Warp Jumps give twice as much Dark Matter. Put matter in, get more matter out. Physics is confused.'],
    'leftovers' => ['name' => 'Big Bang Leftovers', 'icon' => 'orePile', 'cost' => 5, 'text' => 'Start every run with 10 million ore. Somebody forgot to clean up after the last universe.'],
    'eternal' => ['name' => 'Eternal Blueprints', 'icon' => 'blueprint', 'cost' => 10, 'text' => 'Keep Bulk Buying, Max Buying and your comet upgrades when you Warp Jump. Printed on paper that outlives the universe.'],
    'cometCatcher' => ['name' => 'Comet Catcher', 'icon' => 'cometCatcher', 'cost' => 15, 'text' => 'Catches every Golden Comet for you while the game is open. Diamond Comets are still yours to catch. Golden ones only. It knows its place.'],
    'annihilation' => ['name' => 'Annihilation Engines', 'icon' => 'annihilation', 'cost' => 25, 'text' => 'All buildings mine twice as much. Matter meets antimatter, and the bill is paid in ore.'],
    'antiComets' => ['name' => 'Antimatter Comets', 'icon' => 'antiComet', 'cost' => 50, 'text' => 'Comet effects are twice as strong. The same comets, just the other way round.'],
    'antiKnuckles' => ['name' => 'Antimatter Knuckles', 'icon' => 'neutronFist', 'cost' => 75, 'text' => 'Each click also mines another '
        . HBHUB_MINER_ANTI_CLICK_SHARE * 100 . '% of your ore per second. Do not high-five anyone made of matter.'],
    'negativePrices' => ['name' => 'Negative Prices', 'icon' => 'chartDown', 'cost' => 100, 'text' => 'Buildings cost '
        . (1 - HBHUB_MINER_NEGATIVE_PRICES) * 100 . '% less. In the antiverse, the shop pays you a little bit to take them away.'],
    'antiReactor' => ['name' => 'Antimatter Reactor', 'icon' => 'bigCrunch', 'cost' => 500, 'text' => 'Every Antimatter you\'ve earned adds '
        . HBHUB_MINER_ANTI_BONUS_REACTOR * 100 . '% to production, instead of ' . HBHUB_MINER_ANTI_BONUS * 100 . '% (and so more Dark Matter from Warp Jumps). It runs backwards. So does the warning label.'],
    'mirrorUniverse' => ['name' => 'Mirror Universe', 'icon' => 'galaxy', 'cost' => 1000, 'text' => 'Big Crunches give twice as much Antimatter. Every universe you crunch has a twin, and the twin crunches too.'],
];

// The skill tree, bought with Strange Matter and kept forever. A skill can be learned once every skill in its 'after' is
// learned (the lines going left from it in the tree), so it grows to the right from the Strangelet on the left. 'at' is
// where it is in the tree: [column, row 0-4], one row per branch, and 'branch' its colour there: industry (buildings,
// at the top), hands (clicks), core (the trunk across the middle), sky (comets) and cosmos (the prestiges and the
// automatic switches, at the bottom). Each skill needs the one before it in its row, and some also need one from the
// row next to them (the strings between the branches), so the branches are tied together instead of running side by
// side: Industry and Cosmos start from Hands and Sky, and the Core needs both its neighbours twice on the way.
// 'type' says what it does, with 'times' (multiplied by it), 'value' (added) or nothing (switched on); see
// HBHUB_MINER_SKILL_NEUTRAL for the full list and hbHubMinerSkillEffects() for how they add up. The text is made from
// the numbers (hbHubMinerSkillText()), unless the skill has its own 'text'.
// - production: everything mines 'times' as much. buildings: the 'buildings' listed do. perSkill, perWarp, perCrunch,
//   owned: everything mines 'value' more for every skill learned, Warp Jump ever made that counted ('flights', see
//   hbHubMinerNewState()), Big Crunch ever made, building owned.
// - buildingUpgrade: a building's own upgrades are 'times' as strong (2 becomes 2 × times). crew: the crew upgrades are.
// - cost, upgradeCost: buildings, upgrades cost 'times' as much. start: every run starts with 'count' of each of the
//   'buildings'. startOre: with this much ore. keep: the ore upgrades of these 'types' are kept on a Warp Jump.
// - click: a click's own ore is 'times' as much (not the share of production). clickShare: like the clickPct upgrades.
//   crit: clicks can be critical without the Critical Strike Module, and 'value' more often. critPower: a critical
//   click's multiplier is 'times' as big. auto: 'value' more clicks a second.
// - cometWait, cometStay, cometPower, cometLength, luckyOre: comets' wait, time on screen, effect, how long the effect
//   lasts, a lucky comet's ore, times 'times'. diamond: Diamond Comets can come without Lucky Stars, 'value' more often.
// - darkGain, antiGain, strangeGain: what a Warp Jump, Big Crunch, Big Rip gives, times 'times'. darkBonus, antiBonus:
//   added to what each Dark Matter or Antimatter earned does. crunchDark: what a Big Crunch needs,
//   times 'times'. offline: the ore while away. keepAnti: the Antimatter upgrades are kept on a Big Rip.
// - autoWarp, autoCrunch: a switch that Warp Jumps or Big Crunches by itself (only in spaceOreMiner.js, which sends
//   them as normal warp and crunch actions, like Auto Buy).
const HBHUB_MINER_SKILLS = [
    // The trunk, across the middle (row 2), every other column
    'strangelet' => ['name' => 'Strangelet', 'icon' => 'strangelet', 'branch' => 'core', 'cost' => 1, 'at' => [0, 2], 'after' => [],
        'type' => 'production', 'times' => 3],
    'strangeCore' => ['name' => 'Strange Core', 'icon' => 'strangeCore', 'branch' => 'core', 'cost' => 3, 'at' => [3, 2], 'after' => ['strangelet'],
        'type' => 'production', 'times' => 3],
    'skillSynergy' => ['name' => 'Skill Synergy', 'icon' => 'books', 'branch' => 'core', 'cost' => 5, 'at' => [5, 2],
        'after' => ['strangeCore', 'ghostHands', 'cometFuel'], 'type' => 'perSkill', 'value' => 0.1],
    'strangeHeart' => ['name' => 'Heart of Strangeness', 'icon' => 'strangeHeart', 'branch' => 'core', 'cost' => 10, 'at' => [7, 2], 'after' => ['skillSynergy'],
        'type' => 'production', 'times' => 5],
    'frequentFlyer' => ['name' => 'Frequent Flyer Miles', 'icon' => 'medal', 'branch' => 'core', 'cost' => 15, 'at' => [9, 2], 'after' => ['strangeHeart'],
        'type' => 'perWarp', 'value' => 0.01,
        'text' => 'Everything mines 1% more for every Warp Jump you\'ve made that at least doubled the Dark Matter you\'d earned in that universe.'],
    'strangeStar' => ['name' => 'Strange Star', 'icon' => 'strangeStar', 'branch' => 'core', 'cost' => 30, 'at' => [11, 2],
        'after' => ['frequentFlyer', 'poltergeist', 'strangeFortune'], 'type' => 'production', 'times' => 10],
    'thinFabric' => ['name' => 'Thin Fabric', 'icon' => 'bigRip', 'branch' => 'core', 'cost' => 40, 'at' => [13, 2], 'after' => ['strangeStar'],
        'type' => 'strangeGain', 'times' => 1.5],
    'theory' => ['name' => 'Theory of Everything', 'icon' => 'theory', 'branch' => 'core', 'cost' => 400, 'at' => [15, 2],
        'after' => ['cosmicFactory', 'multiverseHand', 'thinFabric', 'cometKingdom', 'strangeUniverse'], 'type' => 'production', 'times' => 100],

    // Industry: the buildings (row 0), starting from Strange Touch
    'oddMachines' => ['name' => 'Odd Machines', 'icon' => 'rig', 'branch' => 'industry', 'cost' => 1, 'at' => [1, 0], 'after' => ['strangeTouch'],
        'type' => 'buildings', 'buildings' => ['pickaxe', 'drone', 'laser', 'rig', 'base'], 'times' => 10],
    'discount' => ['name' => 'Strange Discounts', 'icon' => 'chartDown', 'branch' => 'industry', 'cost' => 2, 'at' => [2, 0], 'after' => ['oddMachines'],
        'type' => 'cost', 'times' => 0.9],
    'middleMachines' => ['name' => 'Stranger Machines', 'icon' => 'station', 'branch' => 'industry', 'cost' => 2, 'at' => [3, 0], 'after' => ['discount'],
        'type' => 'buildings', 'buildings' => ['freighter', 'station', 'excavator', 'cracker', 'siphon'], 'times' => 5],
    'prefab' => ['name' => 'Prefab Colonies', 'icon' => 'base', 'branch' => 'industry', 'cost' => 3, 'at' => [4, 0], 'after' => ['middleMachines'],
        'type' => 'start', 'buildings' => ['pickaxe', 'drone', 'laser', 'rig', 'base'], 'count' => 25],
    'farMachines' => ['name' => 'Strangest Machines', 'icon' => 'dysonSwarm', 'branch' => 'industry', 'cost' => 4, 'at' => [5, 0], 'after' => ['prefab'],
        'type' => 'buildings', 'buildings' => ['forge', 'nebula', 'dyson', 'wormhole', 'multiverse'], 'times' => 3],
    'bargain' => ['name' => 'Bargain Hunter', 'icon' => 'scales', 'branch' => 'industry', 'cost' => 6, 'at' => [6, 0], 'after' => ['farMachines'],
        'type' => 'upgradeCost', 'times' => 0.5],
    'bonds' => ['name' => 'Strange Bonds', 'icon' => 'link', 'branch' => 'industry', 'cost' => 6, 'at' => [7, 0], 'after' => ['bargain', 'strangePull'],
        'type' => 'owned', 'value' => 0.001],
    'strangeMemory' => ['name' => 'Strange Memory', 'icon' => 'chip', 'branch' => 'industry', 'cost' => 10, 'at' => [8, 0], 'after' => ['bonds'],
        'type' => 'keep', 'types' => ['global', 'synergy'],
        'text' => 'Keep the upgrades that make all buildings mine more, and the ones that link two buildings, when you Warp Jump.'],
    'overclock' => ['name' => 'Overclocked Upgrades', 'icon' => 'starChart', 'branch' => 'industry', 'cost' => 10, 'at' => [9, 0], 'after' => ['strangeMemory'],
        'type' => 'buildingUpgrade', 'times' => 1.25],
    'selfReplicating' => ['name' => 'Self-Replicating Machines', 'icon' => 'dna', 'branch' => 'industry', 'cost' => 15, 'at' => [10, 0], 'after' => ['overclock'],
        'type' => 'start', 'buildings' => ['pickaxe', 'drone', 'laser', 'rig', 'base', 'freighter', 'station', 'excavator', 'cracker', 'siphon',
            'forge', 'nebula', 'dyson', 'wormhole', 'multiverse'], 'count' => 10],
    'crewSpirit' => ['name' => 'Crew Spirit', 'icon' => 'buddies', 'branch' => 'industry', 'cost' => 15, 'at' => [11, 0], 'after' => ['selfReplicating'],
        'type' => 'crew', 'times' => 10],
    'perfectMemory' => ['name' => 'Perfect Memory', 'icon' => 'blueprint', 'branch' => 'industry', 'cost' => 25, 'at' => [12, 0], 'after' => ['crewSpirit'],
        'type' => 'keep', 'types' => ['building', 'crew'],
        'text' => 'Keep every building\'s own upgrades, and the Space Pickaxe Guys\' crew upgrades, when you Warp Jump.'],
    'massProduction' => ['name' => 'Mass Production', 'icon' => 'crates', 'branch' => 'industry', 'cost' => 25, 'at' => [13, 0],
        'after' => ['perfectMemory', 'strangeGravity'], 'type' => 'cost', 'times' => 0.8],
    'cosmicFactory' => ['name' => 'Cosmic Factory', 'icon' => 'starForge', 'branch' => 'industry', 'cost' => 60, 'at' => [14, 0], 'after' => ['massProduction'],
        'type' => 'production', 'times' => 10],

    // Hands: clicking (row 1)
    'strangeTouch' => ['name' => 'Strange Touch', 'icon' => 'neutronFist', 'branch' => 'hands', 'cost' => 1, 'at' => [1, 1], 'after' => ['strangelet'],
        'type' => 'click', 'times' => 10],
    'quarkKnuckles' => ['name' => 'Quark Knuckles', 'icon' => 'crit', 'branch' => 'hands', 'cost' => 2, 'at' => [2, 1], 'after' => ['strangeTouch'],
        'type' => 'crit', 'value' => 0.05,
        'text' => 'Clicks can be critical from the start of a run, even without the Critical Strike Module, and are 5% more likely to be.'],
    'ghostHands' => ['name' => 'Ghost Hands', 'icon' => 'robot', 'branch' => 'hands', 'cost' => 4, 'at' => [4, 1], 'after' => ['quarkKnuckles'],
        'type' => 'auto', 'value' => 5],
    'strangePull' => ['name' => 'Strange Pull', 'icon' => 'quantumHammer', 'branch' => 'hands', 'cost' => 6, 'at' => [6, 1], 'after' => ['ghostHands'],
        'type' => 'clickShare', 'value' => 0.05],
    'strangeCrits' => ['name' => 'Strange Crits', 'icon' => 'supernovaFist', 'branch' => 'hands', 'cost' => 10, 'at' => [8, 1], 'after' => ['strangePull'],
        'type' => 'critPower', 'times' => 2.5],
    'poltergeist' => ['name' => 'Poltergeist', 'icon' => 'robots', 'branch' => 'hands', 'cost' => 15, 'at' => [10, 1], 'after' => ['strangeCrits'],
        'type' => 'auto', 'value' => 10],
    'strangeGravity' => ['name' => 'Strange Gravity', 'icon' => 'gauntlet', 'branch' => 'hands', 'cost' => 25, 'at' => [12, 1], 'after' => ['poltergeist'],
        'type' => 'clickShare', 'value' => 0.1],
    'multiverseHand' => ['name' => 'Hand of the Multiverse', 'icon' => 'bigBang', 'branch' => 'hands', 'cost' => 50, 'at' => [14, 1], 'after' => ['strangeGravity'],
        'type' => 'clickShare', 'value' => 0.25],

    // Sky: comets (row 3), in the same columns as Hands
    'strangeSkies' => ['name' => 'Strange Skies', 'icon' => 'radar', 'branch' => 'sky', 'cost' => 1, 'at' => [1, 3], 'after' => ['strangelet'],
        'type' => 'cometWait', 'times' => 0.75],
    'slowComets' => ['name' => 'Slow Comets', 'icon' => 'magnet', 'branch' => 'sky', 'cost' => 2, 'at' => [2, 3], 'after' => ['strangeSkies'],
        'type' => 'cometStay', 'times' => 2],
    'cometFuel' => ['name' => 'Comet Fuel', 'icon' => 'antiComet', 'branch' => 'sky', 'cost' => 3, 'at' => [4, 3], 'after' => ['slowComets'],
        'type' => 'cometPower', 'times' => 2],
    'strangeDiamonds' => ['name' => 'Strange Diamonds', 'icon' => 'diamond', 'branch' => 'sky', 'cost' => 6, 'at' => [6, 3], 'after' => ['cometFuel'],
        'type' => 'diamond', 'value' => 0.05,
        'text' => 'Diamond Comets can show up even without Lucky Stars, and 5% more often.'],
    'lingering' => ['name' => 'Lingering Comets', 'icon' => 'cometTail', 'branch' => 'sky', 'cost' => 10, 'at' => [8, 3], 'after' => ['strangeDiamonds'],
        'type' => 'cometLength', 'times' => 2],
    'strangeFortune' => ['name' => 'Strange Fortune', 'icon' => 'sparkles', 'branch' => 'sky', 'cost' => 15, 'at' => [10, 3], 'after' => ['lingering'],
        'type' => 'luckyOre', 'times' => 5],
    'cometStorm' => ['name' => 'Comet Storm', 'icon' => 'comet', 'branch' => 'sky', 'cost' => 25, 'at' => [12, 3], 'after' => ['strangeFortune'],
        'type' => 'cometWait', 'times' => 0.5],
    'cometKingdom' => ['name' => 'Comet Kingdom', 'icon' => 'crown', 'branch' => 'sky', 'cost' => 50, 'at' => [14, 3], 'after' => ['cometStorm'],
        'type' => 'cometPower', 'times' => 3],

    // Cosmos: Warp Jumps, Big Crunches and Big Rips (row 4), starting from Strange Skies
    'darkCatalyst' => ['name' => 'Dark Catalyst', 'icon' => 'darkEngine', 'branch' => 'cosmos', 'cost' => 1, 'at' => [1, 4], 'after' => ['strangeSkies'],
        'type' => 'darkGain', 'times' => 2],
    'antiEcho' => ['name' => 'Antimatter Echo', 'icon' => 'cycle', 'branch' => 'cosmos', 'cost' => 2, 'at' => [2, 4], 'after' => ['darkCatalyst'],
        'type' => 'keepAnti', 'text' => 'Keep your Antimatter upgrades when you Big Rip. With Dark Echo, your Dark Matter upgrades are kept too.'],
    'timeLoop' => ['name' => 'Time Loop', 'icon' => 'hourglass', 'branch' => 'cosmos', 'cost' => 2, 'at' => [3, 4], 'after' => ['antiEcho'],
        'type' => 'offline', 'times' => 4],
    'denseDark' => ['name' => 'Dense Dark Matter', 'icon' => 'radiation', 'branch' => 'cosmos', 'cost' => 3, 'at' => [4, 4], 'after' => ['timeLoop'],
        'type' => 'darkBonus', 'value' => 0.025],
    'antiCatalyst' => ['name' => 'Antimatter Catalyst', 'icon' => 'flask', 'branch' => 'cosmos', 'cost' => 4, 'at' => [5, 4], 'after' => ['denseDark'],
        'type' => 'antiGain', 'times' => 2],
    'universeCollector' => ['name' => 'Universe Collector', 'icon' => 'abacus', 'branch' => 'cosmos', 'cost' => 5, 'at' => [6, 4], 'after' => ['antiCatalyst'],
        'type' => 'perCrunch', 'value' => 0.05],
    'shallowUniverse' => ['name' => 'Shallow Universe', 'icon' => 'bigCrunch', 'branch' => 'cosmos', 'cost' => 6, 'at' => [7, 4],
        'after' => ['universeCollector', 'strangeDiamonds'], 'type' => 'crunchDark', 'times' => 0.5],
    'strangeLeftovers' => ['name' => 'Strange Leftovers', 'icon' => 'orePile', 'branch' => 'cosmos', 'cost' => 8, 'at' => [8, 4], 'after' => ['shallowUniverse'],
        'type' => 'startOre', 'value' => 1e12],
    'autoWarp' => ['name' => 'Autopilot', 'icon' => 'autoWarp', 'branch' => 'cosmos', 'cost' => 10, 'at' => [9, 4], 'after' => ['strangeLeftovers'],
        'type' => 'autoWarp',
        'text' => 'Adds a switch to the Dark Matter view that Warp Jumps by itself whenever a jump would multiply the Dark Matter you\'ve earned by at least the number you pick (4 to start with).'],
    'denseAnti' => ['name' => 'Dense Antimatter', 'icon' => 'annihilation', 'branch' => 'cosmos', 'cost' => 10, 'at' => [10, 4], 'after' => ['autoWarp'],
        'type' => 'antiBonus', 'value' => 0.05],
    'strangeCatalyst' => ['name' => 'Strange Catalyst', 'icon' => 'strangeFlask', 'branch' => 'cosmos', 'cost' => 15, 'at' => [11, 4], 'after' => ['denseAnti'],
        'type' => 'strangeGain', 'times' => 2],
    'autoCrunch' => ['name' => 'Auto Crunch', 'icon' => 'autoCrunch', 'branch' => 'cosmos', 'cost' => 20, 'at' => [12, 4], 'after' => ['strangeCatalyst'],
        'type' => 'autoCrunch',
        'text' => 'Adds a switch to the Antimatter view that Big Crunches by itself whenever a crunch would multiply the Antimatter you\'ve earned by at least the number you pick (4 to start with).'],
    'antimatterFlood' => ['name' => 'Antimatter Flood', 'icon' => 'antiFlood', 'branch' => 'cosmos', 'cost' => 25, 'at' => [13, 4],
        'after' => ['autoCrunch', 'cometStorm'], 'type' => 'antiGain', 'times' => 3],
    'strangeUniverse' => ['name' => 'Strange Universe', 'icon' => 'galaxy', 'branch' => 'cosmos', 'cost' => 60, 'at' => [14, 4], 'after' => ['antimatterFlood'],
        'type' => 'strangeGain', 'times' => 3],
];

// What each kind of skill does with none of it learned, which hbHubMinerSkillEffects() starts from: 1 for 'times'
// (multiplied together), 0 for 'value' (added together), false for the switches, and buildings (id => times), start
// (id => how many) and keep (upgrade types) for the three with more to them. The keys are every 'type' there is.
const HBHUB_MINER_SKILL_NEUTRAL = [
    'production' => 1, 'perSkill' => 0, 'perWarp' => 0, 'perCrunch' => 0, 'owned' => 0, 'buildingUpgrade' => 1, 'crew' => 1,
    'cost' => 1, 'upgradeCost' => 1, 'startOre' => 0,
    'click' => 1, 'clickShare' => 0, 'crit' => 0, 'critPower' => 1, 'auto' => 0,
    'cometWait' => 1, 'cometStay' => 1, 'cometPower' => 1, 'cometLength' => 1, 'luckyOre' => 1, 'diamond' => 0,
    'darkGain' => 1, 'antiGain' => 1, 'strangeGain' => 1, 'darkBonus' => 0, 'antiBonus' => 0,
    'crunchDark' => 1, 'offline' => 1,
    'keepAnti' => false, 'autoWarp' => false, 'autoCrunch' => false,
    'buildings' => [], 'start' => [], 'keep' => [],
];

// Achievements: done once 'stat' reaches 'at'. The stats are in hbHubMinerStat().
const HBHUB_MINER_ACHIEVEMENTS = [
    'click1' => ['name' => 'Rock Bottom', 'text' => 'Click the asteroid for the first time.', 'stat' => 'clicks', 'at' => 1],
    'click100' => ['name' => 'Tapping Away', 'text' => 'Click the asteroid 100 times.', 'stat' => 'clicks', 'at' => 100],
    'click1000' => ['name' => 'Click 1,000 Times', 'text' => 'Click the asteroid 1,000 times.', 'stat' => 'clicks', 'at' => 1000],
    'click10000' => ['name' => 'Finger of Steel', 'text' => 'Click the asteroid 10,000 times.', 'stat' => 'clicks', 'at' => 10000],
    'click50000' => ['name' => 'Unstoppable Finger', 'text' => 'Click the asteroid 50,000 times.', 'stat' => 'clicks', 'at' => 50000],
    'crit1' => ['name' => 'Critical Hit', 'text' => 'Land a critical click.', 'stat' => 'crits', 'at' => 1],
    'ore1k' => ['name' => 'Pocket Change', 'text' => 'Mine 1,000 ore in total.', 'stat' => 'allOre', 'at' => 1e3],
    'ore1m' => ['name' => '1 Million Ore', 'text' => 'Mine 1 million ore in total.', 'stat' => 'allOre', 'at' => 1e6],
    'ore1b' => ['name' => 'Rock Star', 'text' => 'Mine 1 billion ore in total.', 'stat' => 'allOre', 'at' => 1e9],
    'ore1t' => ['name' => 'Trillion Tonnes', 'text' => 'Mine 1 trillion ore in total.', 'stat' => 'allOre', 'at' => 1e12],
    'ore1qa' => ['name' => 'Galactic Hoarder', 'text' => 'Mine 1 quadrillion ore in total.', 'stat' => 'allOre', 'at' => 1e15],
    'ore1qi' => ['name' => 'Out of This World', 'text' => 'Mine 1 quintillion ore in total.', 'stat' => 'allOre', 'at' => 1e18],
    'ore1sx' => ['name' => 'Ore-some', 'text' => 'Mine 1 sextillion ore in total.', 'stat' => 'allOre', 'at' => 1e21],
    'rate10' => ['name' => 'Side Hustle', 'text' => 'Mine 10 ore per second.', 'stat' => 'rate', 'at' => 10],
    'rate1k' => ['name' => 'Small Business', 'text' => 'Mine 1,000 ore per second.', 'stat' => 'rate', 'at' => 1e3],
    'rate1m' => ['name' => 'Mega Corp', 'text' => 'Mine 1 million ore per second.', 'stat' => 'rate', 'at' => 1e6],
    'rate1b' => ['name' => 'Ore Tsunami', 'text' => 'Mine 1 billion ore per second.', 'stat' => 'rate', 'at' => 1e9],
    'rate1t' => ['name' => 'Ore Supernova', 'text' => 'Mine 1 trillion ore per second.', 'stat' => 'rate', 'at' => 1e12],
    'pickaxe1' => ['name' => 'Hired Help', 'text' => 'Hire a Space Pickaxe Guy.', 'stat' => 'owned:pickaxe', 'at' => 1],
    'drone1' => ['name' => 'First Drone', 'text' => 'Buy a Mining Drone.', 'stat' => 'owned:drone', 'at' => 1],
    'pickaxe100' => ['name' => 'Pickaxe Army', 'text' => 'Have 100 Space Pickaxe Guys.', 'stat' => 'owned:pickaxe', 'at' => 100],
    'drone100' => ['name' => 'The Swarm', 'text' => 'Have 100 Mining Drones.', 'stat' => 'owned:drone', 'at' => 100],
    'siphon1' => ['name' => 'Own a Black Hole', 'text' => 'Buy a Black Hole Siphon.', 'stat' => 'owned:siphon', 'at' => 1],
    'forge1' => ['name' => 'Star Power', 'text' => 'Buy a Star Forge.', 'stat' => 'owned:forge', 'at' => 1],
    'multiverse1' => ['name' => 'Next Door Neighbours', 'text' => 'Buy a Multiverse Drill.', 'stat' => 'owned:multiverse', 'at' => 1],
    'timeQuarry1' => ['name' => 'Ahead of Time', 'text' => 'Buy a Time Quarry.', 'stat' => 'owned:timeQuarry', 'at' => 1],
    'infinityMine1' => ['name' => 'To Infinity', 'text' => 'Buy an Infinity Mine.', 'stat' => 'owned:infinityMine', 'at' => 1],
    'all1' => ['name' => 'Full House', 'text' => 'Have one of every building.', 'stat' => 'ownedAll', 'at' => 1],
    'all25' => ['name' => 'Collector', 'text' => 'Have 25 of every building.', 'stat' => 'ownedAll', 'at' => 25],
    'buildings100' => ['name' => 'Industrial Revolution', 'text' => 'Have 100 buildings.', 'stat' => 'buildings', 'at' => 100],
    'buildings500' => ['name' => 'Megastructure', 'text' => 'Have 500 buildings.', 'stat' => 'buildings', 'at' => 500],
    'buildings1000' => ['name' => 'Planet-Sized Factory', 'text' => 'Have 1,000 buildings.', 'stat' => 'buildings', 'at' => 1000],
    'upgrades10' => ['name' => 'Tinkerer', 'text' => 'Have 10 upgrades.', 'stat' => 'upgrades', 'at' => 10],
    'upgrades40' => ['name' => 'Mad Scientist', 'text' => 'Have 40 upgrades.', 'stat' => 'upgrades', 'at' => 40],
    'upgrades75' => ['name' => 'Gadget Galaxy', 'text' => 'Have 75 upgrades.', 'stat' => 'upgrades', 'at' => 75],
    'comet1' => ['name' => 'Shooting Star', 'text' => 'Catch a Golden Comet.', 'stat' => 'comets', 'at' => 1],
    'comet10' => ['name' => 'Comet Chaser', 'text' => 'Catch 10 comets.', 'stat' => 'comets', 'at' => 10],
    'comet50' => ['name' => 'Halley\'s Hero', 'text' => 'Catch 50 comets.', 'stat' => 'comets', 'at' => 50],
    'comet100' => ['name' => 'Comet Collector', 'text' => 'Catch 100 comets.', 'stat' => 'comets', 'at' => 100],
    'diamond1' => ['name' => 'Shine Bright', 'text' => 'Catch a Diamond Comet.', 'stat' => 'diamonds', 'at' => 1],
    'shard1' => ['name' => 'Shiny!', 'text' => 'Catch a Star Shard.', 'stat' => 'shardsCaught', 'at' => 1],
    'shard25' => ['name' => 'Shard Collector', 'text' => 'Catch 25 Star Shards.', 'stat' => 'shardsCaught', 'at' => 25],
    'shard100' => ['name' => 'Starlight Hoarder', 'text' => 'Catch 100 Star Shards.', 'stat' => 'shardsCaught', 'at' => 100],
    'warp1' => ['name' => 'Warp Speed', 'text' => 'Warp Jump to a new galaxy.', 'stat' => 'warps', 'at' => 1],
    'warp5' => ['name' => 'Frequent Flyer', 'text' => 'Warp Jump 5 times.', 'stat' => 'warps', 'at' => 5],
    'warp25' => ['name' => 'Galaxy Hopper', 'text' => 'Warp Jump 25 times.', 'stat' => 'warps', 'at' => 25],
    'warp100' => ['name' => 'Lost Count', 'text' => 'Warp Jump 100 times.', 'stat' => 'warps', 'at' => 100],
    'crunch1' => ['name' => 'Big Crunch', 'text' => 'Collapse the universe with a Big Crunch.', 'stat' => 'crunches', 'at' => 1],
    'crunch5' => ['name' => 'Universe Recycler', 'text' => 'Big Crunch 5 times.', 'stat' => 'crunches', 'at' => 5],
    'crunch25' => ['name' => 'Universe Factory', 'text' => 'Big Crunch 25 times.', 'stat' => 'crunches', 'at' => 25],
    'rip1' => ['name' => 'Torn Apart', 'text' => 'Tear the multiverse apart with a Big Rip.', 'stat' => 'rips', 'at' => 1],
    'rip5' => ['name' => 'Fabric Softener', 'text' => 'Big Rip 5 times.', 'stat' => 'rips', 'at' => 5],
    'rip25' => ['name' => 'Reality Shredder', 'text' => 'Big Rip 25 times.', 'stat' => 'rips', 'at' => 25],
    'skill1' => ['name' => 'Strange Student', 'text' => 'Learn a skill in the skill tree.', 'stat' => 'skills', 'at' => 1],
    'skill25' => ['name' => 'Halfway Strange', 'text' => 'Learn 25 skills.', 'stat' => 'skills', 'at' => 25],
    'skillAll' => ['name' => 'Know-It-All', 'text' => 'Learn every skill in the skill tree.', 'stat' => 'allSkills', 'at' => 1],
    // The endgame: Anomalies (alone or in a stack counts, see hbHubMinerAnomalyDone()) and the Cosmic Engine
    'anomaly1' => ['name' => 'Something\'s Off', 'text' => 'Finish an Anomaly.', 'stat' => 'anomalies', 'at' => 1],
    'tier1All' => ['name' => 'Ripple Effect', 'text' => 'Finish every Tier I Anomaly. +10% Geology for good.', 'stat' => 'tier:1', 'at' => 4],
    'tier2All' => ['name' => 'Torn to Pieces', 'text' => 'Finish every Tier II Anomaly. The Diamond Comet pity goes up to 30%.', 'stat' => 'tier:2', 'at' => 5],
    'nakedSingularity' => ['name' => 'Nothing to Hide', 'text' => 'Finish Naked Singularity. Electrons go 5 energy levels higher.', 'stat' => 'anomaly:nakedSingularity', 'at' => 1],
    'ironUniverse' => ['name' => 'Iron Will', 'text' => 'Finish Iron Universe. Strange Matter\'s base +0.001.', 'stat' => 'anomaly:ironUniverse', 'at' => 1],
    'handsOnly' => ['name' => 'Hands Down', 'text' => 'Finish Hands Only. Clicks on the planets dig twice as far.', 'stat' => 'anomaly:handsOnly', 'at' => 1],
    'gauntlet' => ['name' => 'Gauntlet Runner', 'text' => 'Finish The Gauntlet. Every Anomaly\'s goal is 15% lower.', 'stat' => 'anomaly:gauntlet', 'at' => 1],
    'tier3All' => ['name' => 'Singular', 'text' => 'Finish every Tier III Anomaly. Strange Matter\'s base +0.002 and the title Tamer of Rifts.', 'stat' => 'tier:3', 'at' => 4],
    'stack2' => ['name' => 'Double Trouble', 'text' => 'Finish a stack of 2 Anomalies.', 'stat' => 'stack', 'at' => 2],
    'stack4' => ['name' => 'Four of a Kind', 'text' => 'Finish a stack of 4 Anomalies.', 'stat' => 'stack', 'at' => 4],
    // (id from when it was 6: no stack of 6 can be done any more, see HBHUB_MINER_ANOMALY_CLASHES)
    'stack6' => ['name' => 'Stacked Deck', 'text' => 'Finish a stack of 5 Anomalies.', 'stat' => 'stack', 'at' => 5],
    'weekly1' => ['name' => 'Weekly Worker', 'text' => 'Finish the weekly Anomaly.', 'stat' => 'weeklies', 'at' => 1],
    'lightHour' => ['name' => 'Faster Than Light', 'text' => 'Finish Speed of Light in under an hour.', 'stat' => 'lightHour', 'at' => 1],
    'engine1' => ['name' => 'Crew Member', 'text' => 'Give a Starbound Part.', 'stat' => 'engineGiven', 'at' => 1],
    'engine1000' => ['name' => 'Chief Engineer', 'text' => 'Give 1,000 Starbound Parts.', 'stat' => 'engineGiven', 'at' => 1000],
    'shiftDay' => ['name' => 'Full Shift', 'text' => 'Do all of a day\'s Starbound Shifts.', 'stat' => 'shiftDays', 'at' => 1],
    // The Milky Way (depth:<planet> is how deep that planet is dug, in km: the layers' tops, then its centre)
    'milkyWay' => ['name' => 'Close to Home', 'text' => 'Unlock the Milky Way.', 'stat' => 'milkyWay', 'at' => 1],
    'earthKola' => ['name' => 'Deeper Than Anyone', 'text' => 'Dig past the Kola Superdeep Borehole, 12.262 km down.', 'stat' => 'depth:earth', 'at' => 12.262],
    'earthMantle' => ['name' => 'Through the Crust', 'text' => 'Dig through Earth\'s crust into the mantle.', 'stat' => 'depth:earth', 'at' => 35],
    'earthDiamonds' => ['name' => 'Diamond Country', 'text' => 'Dig down to 150 km, where diamonds form.', 'stat' => 'depth:earth', 'at' => 150],
    'earthTransition' => ['name' => 'The Transition Zone', 'text' => 'Dig down to the transition zone, 410 km down.', 'stat' => 'depth:earth', 'at' => 410],
    'earthLowerMantle' => ['name' => 'The Lower Mantle', 'text' => 'Dig down to the lower mantle, 660 km down.', 'stat' => 'depth:earth', 'at' => 660],
    'earthDLayer' => ['name' => 'The Bottom of the Mantle', 'text' => 'Dig down to the D″ layer, 2,700 km down.', 'stat' => 'depth:earth', 'at' => 2700],
    'earthOuterCore' => ['name' => 'Liquid Iron', 'text' => 'Dig down to Earth\'s outer core.', 'stat' => 'depth:earth', 'at' => 2890],
    'earthFLayer' => ['name' => 'Almost Solid', 'text' => 'Dig down to the F layer, 5,000 km down.', 'stat' => 'depth:earth', 'at' => 5000],
    'earthInnerCore' => ['name' => 'Heart of Iron', 'text' => 'Dig down to Earth\'s inner core.', 'stat' => 'depth:earth', 'at' => 5150],
    'earthInnermost' => ['name' => 'The Heart of the Heart', 'text' => 'Dig down to the innermost inner core, 5,800 km down.', 'stat' => 'depth:earth', 'at' => 5800],
    'earthCentre' => ['name' => 'Journey to the Centre', 'text' => 'Dig to the centre of the Earth.', 'stat' => 'depth:earth', 'at' => 6371],
    'drill1' => ['name' => 'Power Tools', 'text' => 'Buy a drill.', 'stat' => 'drills', 'at' => 1],
    'drill50' => ['name' => 'Drill Sergeant', 'text' => 'Have 50 drills.', 'stat' => 'drills', 'at' => 50],
    'electron1' => ['name' => 'Quantum Leap', 'text' => 'Learn an electron in the atom.', 'stat' => 'electrons', 'at' => 1],
    'excite5' => ['name' => 'Excited State', 'text' => 'Excite an electron to energy level 5.', 'stat' => 'excited', 'at' => 5],
    'knowledge1' => ['name' => 'Well Read', 'text' => 'Have 100,000 Human Knowledge.', 'stat' => 'knowledge', 'at' => 1e5],
    // Knowledge Levels (hbHubMinerKnowledgeLevel()): the sim has a top player at 6 on day 2, 7 on day 5 and 8 on day 13
    // of the Milky Way, a new one on days 4.5, 10.5 and 27
    'knowledgeLevel6' => ['name' => 'Scholar', 'text' => 'Reach Knowledge Level 6.', 'stat' => 'knowledgeLevel', 'at' => 6],
    'knowledgeLevel7' => ['name' => 'Professor', 'text' => 'Reach Knowledge Level 7.', 'stat' => 'knowledgeLevel', 'at' => 7],
    'knowledgeLevel8' => ['name' => 'Encyclopedic', 'text' => 'Reach Knowledge Level 8.', 'stat' => 'knowledgeLevel', 'at' => 8],
    // A planet opened by its Knowledge Level (HBHUB_MINER_PLANET_UNLOCKS): one for each planet in it
    'openMoon' => ['name' => 'One Small Step', 'text' => 'Open the Moon (Knowledge Level 9).', 'stat' => 'open:moon', 'at' => 1],
    // Boreholes finished on all planets together (the first one, to a centre, counts too; HBHUB_MINER_BOREHOLE_DIG)
    'boreholes1' => ['name' => 'Hole in One', 'text' => 'Finish a borehole to the centre of a planet.', 'stat' => 'boreholes', 'at' => 1],
    'boreholes3' => ['name' => 'Swiss Cheese', 'text' => 'Finish 3 boreholes.', 'stat' => 'boreholes', 'at' => 3],
    'boreholes10' => ['name' => 'Pincushion', 'text' => 'Finish 10 boreholes.', 'stat' => 'boreholes', 'at' => 10],
    'boreholes25' => ['name' => 'Hollow Earth', 'text' => 'Finish 25 boreholes, on any planets. The ground is getting nervous.', 'stat' => 'boreholes', 'at' => 25],
    // The Moon: its landmarks (HBHUB_MINER_LANDMARKS), a drill there and its own ability
    'moonApollo' => ['name' => 'Beyond Apollo', 'text' => 'Dig past the Apollo core drills, 3 metres into the Moon.', 'stat' => 'depth:moon', 'at' => 0.003],
    'moonMantle' => ['name' => 'Thick-Skinned', 'text' => 'Dig through the Moon\'s crust.', 'stat' => 'depth:moon', 'at' => 40],
    'moonQuakes' => ['name' => 'Good Vibrations', 'text' => 'Dig down to the deep moonquakes, 700 km into the Moon.', 'stat' => 'depth:moon', 'at' => 700],
    'moonMelt' => ['name' => 'Partly Molten', 'text' => 'Dig down to the Moon\'s partial melt.', 'stat' => 'depth:moon', 'at' => 1250],
    'moonOuterCore' => ['name' => 'Small but Iron', 'text' => 'Dig down to the Moon\'s outer core.', 'stat' => 'depth:moon', 'at' => 1400],
    'moonInnerCore' => ['name' => 'Lunar Heart', 'text' => 'Dig down to the Moon\'s inner core.', 'stat' => 'depth:moon', 'at' => 1500],
    'moonCentre' => ['name' => 'Over the Moon', 'text' => 'Dig to the centre of the Moon.', 'stat' => 'depth:moon', 'at' => 1737],
    'moonDrill' => ['name' => 'Lunar Lander', 'text' => 'Buy a drill on the Moon.', 'stat' => 'drills:moon', 'at' => 1],
    'moonLeap' => ['name' => 'Giant Leap', 'text' => 'Use Low Gravity Leap.', 'stat' => 'used:lowGravityLeap', 'at' => 1],
    // Mars: opening it, its landmarks, a drill there and a dust storm under the Dust Shield
    'openMars' => ['name' => 'The Red Planet', 'text' => 'Open Mars (Knowledge Level 12).', 'stat' => 'open:mars', 'at' => 1],
    'marsInsight' => ['name' => 'Unstuck', 'text' => 'Dig past InSight\'s mole, 40 cm into Mars.', 'stat' => 'depth:mars', 'at' => 0.0004],
    'marsValles' => ['name' => 'Canyon Floor', 'text' => 'Dig as deep as Valles Marineris, 7 km into Mars.', 'stat' => 'depth:mars', 'at' => 7],
    'marsWater' => ['name' => 'Water on Mars', 'text' => 'Dig down to the hidden water, 11.5 km into Mars.', 'stat' => 'depth:mars', 'at' => 11.5],
    'marsMantle' => ['name' => 'Red Mantle', 'text' => 'Dig through Mars\'s crust.', 'stat' => 'depth:mars', 'at' => 50],
    'marsMolten' => ['name' => 'Molten Underneath', 'text' => 'Dig down to Mars\'s molten layer.', 'stat' => 'depth:mars', 'at' => 1550],
    'marsCore' => ['name' => 'Rusty Heart', 'text' => 'Dig down to Mars\'s core.', 'stat' => 'depth:mars', 'at' => 1700],
    'marsInner' => ['name' => 'Settled Science', 'text' => 'Dig down to where Mars might have a solid inner core, 2,780 km down.', 'stat' => 'depth:mars', 'at' => 2780],
    'marsCentre' => ['name' => 'Red to the Core', 'text' => 'Dig to the centre of Mars.', 'stat' => 'depth:mars', 'at' => 3390],
    'marsDrill' => ['name' => 'Boots on Mars', 'text' => 'Buy a drill on Mars.', 'stat' => 'drills:mars', 'at' => 1],
    'marsShield' => ['name' => 'Weather the Storm', 'text' => 'Have Dust Shield up during a dust storm on Mars.', 'stat' => 'stormShield', 'at' => 1],
];

// ----- The Cosmic Engine. Anyone with a Warp Jump can give Engine Parts: ore from their run (HBHUB_MINER_ENGINE_ORE_PARTS
// a day at most, the first for HBHUB_MINER_ENGINE_ORE_PART and each next one that day ten times the one before, so
// giving ore is a small daily thing however much a player has), unspent Strange Matter
// (HBHUB_MINER_ENGINE_STRANGE_PART for a part, as many as they like: it costs nothing to production, as the bonus counts
// Strange Matter earned, not what's left) and Engine Shifts. The parts go into the stage being built; once it has its
// cost and its lock is met, it's done, and its perk works for everyone for good. Each stage's 'perk' is a 'type' (the
// keys of HBHUB_MINER_ENGINE_NEUTRAL, plus badge, skin, news, title and ignition, which aren't numbers in the rules)
// with 'value' (offline: the share mined while away, the highest counts; cometStay: ms added; diamond: added to the
// Diamond Comet chance) or 'times' (multiplied together). 'lock' is null, or (engine.php checks them,
// hbHubMinerEngineLock()):
// - contributors: 'count' different players have given parts to this Engine. section: to this stage's section. Parts
//   keep coming while either waits, and go on to the next stages once it's met, as it needs more players, not fewer
//   parts. With
//   'rising': only players who haven't learned every skill yet count (saveSkills).
// - source: 'count' different players have each given 'parts' parts from 'source' (HBHUB_MINER_ENGINE_SOURCE_*) to this
//   stage's section. Parts keep coming while it waits, like the two above.
// - anomalies: someone has finished each of the 'count' Anomalies of 'tier' (HBHUB_MINER_ANOMALIES). players: 'count'
//   different players have each finished all of 'anomalies'. each: each Anomaly of 'tier' has been finished by 'count'
//   players. stack: someone has finished a stack of 'count' Anomalies. weekly: 'count' players finished the weekly
//   Anomaly in the same week. time: 'count' players have finished 'anomaly' on its own in under 'ms'. An Anomaly
//   finished in a stack counts as finished (not for time). Once one of these is full, the stage
//   waits and takes no more parts from ore, Strange Matter or Shifts (the Engine is "waiting", engineOpen in the save),
//   so they don't pile up for the stages after it; parts from Anomalies always go in (they're what opens it), and
//   what's over goes on to the next stage once it's done.
// Every lock only counts what was done for the Engine being built, so each Engine has to earn them again.
// 'cost' is in parts, and the admin panel can change it (admin/engine.php, kept in engineStageCosts). Ore counts less
// in the later sections (HBHUB_MINER_ENGINE_ORE_SHARE). The last stage, Ignition, has to be full within
// HBHUB_MINER_ENGINE_COUNTDOWN_MS of the one before it being done, or half its parts are lost and the time starts over
// (engine.php, hbHubMinerEngineDrain()); once it's done, everything mines HBHUB_MINER_IGNITION_TIMES as much for
// HBHUB_MINER_IGNITION_MS (hbHubMinerIgnition()).
//
// There's more than one Engine (HBHUB_MINER_ENGINES): once one is ignited, the next starts straight away (engine.php,
// hbHubMinerEngineFinish()), with its own name and sections. Every Engine has HBHUB_MINER_ENGINE_STAGE_TOTAL stages,
// and hbHubMinerEngineStageList() has all of them in a row (Engine #1's first, then #2's, both written out in
// HBHUB_MINER_ENGINE_STAGES, then those of Build #3 on, made in starbound.php; see hbHubMinerEngineStages()),
// so a save's engineStage counts the stages done of every Engine so far, and the perks of all of them work together.
// The Engines after the first have perks that are mostly for looks or ease, and only a little more production, so
// power doesn't keep stacking up. Perk types that aren't numbers in the rules (the script and pages use them):
// badge (the profile badge 'badge' with 'icon' for who gave parts to that Engine), skin, news (ticker lines, and
// 'sounds' for the parts: engine or forge), title, ignition, hall (finished Engines in the Engine view), again (a
// button to go into the last Anomaly again), cometBell (a sound and a glow when a comet comes), weeklyPreview (next
// week's weekly Anomaly), cometTrail (comets take the skin's colour), sparks (clicking throws sparks), backdrops
// (HBHUB_MINER_BACKDROPS), medals (weekly Anomaly medals on profiles), pace (the best time in the Anomaly banner) and
// none (nothing, for the stages of Build #3 on that only take the build further).
// Ones that are: shiftSwap (Shifts that can be swapped a day, hbHubMinerShiftSwap()), oreParts (more parts from ore a
// day) and oreFloor (the fewest quarter parts a part from ore is worth).
const HBHUB_MINER_ENGINE_SOURCE_ORE = 1; // contributionSource in HBHub-MinerContributions
const HBHUB_MINER_ENGINE_SOURCE_STRANGE = 2;
const HBHUB_MINER_ENGINE_SOURCE_SHIFT = 3;
const HBHUB_MINER_ENGINE_SOURCE_ANOMALY = 4; // with the Anomaly in contributionAnomaly
const HBHUB_MINER_ENGINE_ORE_PART = 1e13; // ore for the day's first part from ore
const HBHUB_MINER_ENGINE_ORE_PARTS = 5; // parts from ore a day
const HBHUB_MINER_ENGINE_STRANGE_PART = 10; // Strange Matter for a part
const HBHUB_MINER_ENGINE_STRANGE = 250; // Strange Matter earned before a player can give parts (the view is locked until then)
const HBHUB_MINER_ENGINE_STAGE_TOTAL = 25; // stages in each build
const HBHUB_MINER_DAY_MS = 86400000; // the daily limit and the Shifts go by UTC days: Math.floor(tick / this)
// The Engines, by engineNumber in HBHub-MinerEngines: what each is called (with 'the' in front in sentences), its
// sections (each stage's 'section') and the badge for whoever gave parts to its last stage before it was done ('crew',
// see hbHubMinerEngineCrews(); from Build #3 on only every 10th has one). One that isn't here never starts: the last
// one waits, done, until another is added.
const HBHUB_MINER_ENGINES = [
    1 => ['name' => 'Cosmic Engine', 'sections' => ['A' => 'Foundation', 'B' => 'Power', 'C' => 'Drive', 'D' => 'Navigation', 'E' => 'Ignition'],
        'crew' => ['name' => 'Ignition', 'icon' => '🚀']],
    2 => ['name' => 'Starforge', 'sections' => ['A' => 'Anvil', 'B' => 'Bellows', 'C' => 'Crucible', 'D' => 'Hammer', 'E' => 'Quench'],
        'crew' => ['name' => 'First Light', 'icon' => '🌟']],
] + HBHUB_MINER_BUILDS; // Build #3 to #100 (starbound.php), whose stages are made from one plan
// What a part given from ore is worth in each section, in quarter parts: a whole one at first, half in Drive and a
// quarter from Navigation on. What's left of a part is kept in the save (engineOreRest) until it makes a whole one.
const HBHUB_MINER_ENGINE_ORE_SHARE = ['A' => 4, 'B' => 4, 'C' => 2, 'D' => 1, 'E' => 1];
const HBHUB_MINER_ENGINE_ORE_QUARTERS = 4;
const HBHUB_MINER_ENGINE_COUNTDOWN_MS = 604800000; // 7 days, to fill Ignition in
const HBHUB_MINER_ENGINE_DRAIN = 0.5; // of Ignition's parts kept when its time runs out
const HBHUB_MINER_IGNITION_MS = 259200000; // 72 hours of HBHUB_MINER_IGNITION_TIMES once Project Starbound is ignited
const HBHUB_MINER_IGNITION_TIMES = 67;
const HBHUB_MINER_ENGINE_STAGES = [ // stage 1 first
    ['name' => 'Scaffolding', 'section' => 'A', 'cost' => 500, 'lock' => null,
        'perk' => ['type' => 'offline', 'value' => 0.075, 'text' => 'While you\'re away, your machines mine 7.5% of what they would, instead of 5%.']],
    ['name' => 'Cargo Bay', 'section' => 'A', 'cost' => 1000, 'lock' => null,
        'perk' => ['type' => 'cometStay', 'value' => 2000, 'text' => 'Comets stay on screen 2 seconds longer.']],
    ['name' => 'Fuel Lines', 'section' => 'A', 'cost' => 1750, 'lock' => null,
        'perk' => ['type' => 'cometWait', 'times' => 0.9, 'text' => 'The wait between comets is 10% shorter.']],
    ['name' => 'Crew Deck', 'section' => 'A', 'cost' => 2500, 'lock' => null,
        'perk' => ['type' => 'badge', 'badge' => 'Engine Crew', 'icon' => '⚙️', 'text' => 'Everyone who has given parts to Project Starbound gets the Engine Crew badge on their profile.']],
    ['name' => 'Foundation Seal', 'section' => 'A', 'cost' => 3500,
        'lock' => ['type' => 'contributors', 'count' => 10, 'text' => '10 different players have given parts'],
        'perk' => ['type' => 'production', 'times' => 1.05, 'text' => 'Everything mines 5% more.']],
    ['name' => 'Reactor Ring', 'section' => 'B', 'cost' => 5000, 'lock' => null,
        'perk' => ['type' => 'darkGain', 'times' => 1.1, 'text' => 'Warp Jumps give 10% more Dark Matter.']],
    ['name' => 'Coolant Loops', 'section' => 'B', 'cost' => 6500, 'lock' => null,
        'perk' => ['type' => 'offline', 'value' => 0.1, 'text' => 'While you\'re away, your machines mine 10% of what they would, instead of 7.5%.']],
    ['name' => 'Capacitor Banks', 'section' => 'B', 'cost' => 8000,
        'lock' => ['type' => 'anomalies', 'tier' => 1, 'count' => 4, 'text' => 'Someone has finished each Tier I Anomaly'],
        'perk' => ['type' => 'cometLength', 'times' => 1.1, 'text' => 'Golden Comet effects last 10% longer.']],
    ['name' => 'Power Grid', 'section' => 'B', 'cost' => 10000, 'lock' => null,
        'perk' => ['type' => 'skin', 'text' => 'The Engine Steel asteroid skin, for everyone.']],
    ['name' => 'Power Seal', 'section' => 'B', 'cost' => 12500,
        'lock' => ['type' => 'anomalies', 'tier' => 2, 'count' => 5, 'text' => 'Someone has finished each Tier II Anomaly'],
        'perk' => ['type' => 'production', 'times' => 1.1, 'text' => 'Everything mines 10% more.']],
    ['name' => 'Thruster Mounts', 'section' => 'C', 'cost' => 15000, 'lock' => null,
        'perk' => ['type' => 'antiGain', 'times' => 1.1, 'text' => 'Big Crunches give 10% more Antimatter.']],
    ['name' => 'Fuel Injectors', 'section' => 'C', 'cost' => 18000, 'lock' => null,
        'perk' => ['type' => 'cost', 'times' => 0.95, 'text' => 'Buildings cost 5% less.']],
    ['name' => 'Plasma Chamber', 'section' => 'C', 'cost' => 22000,
        'lock' => ['type' => 'players', 'anomalies' => ['speedOfLight'], 'count' => 5, 'text' => '5 different players have finished Speed of Light'],
        'perk' => ['type' => 'diamond', 'value' => 0.005, 'text' => 'Diamond Comets come a little more often: 5.5% of comets instead of 5%.']],
    ['name' => 'Exhaust Nozzle', 'section' => 'C', 'cost' => 26000, 'lock' => null,
        'perk' => ['type' => 'news', 'sounds' => 'engine', 'text' => 'New lines in the news ticker, and Project Starbound makes sounds when it gets parts.']],
    ['name' => 'Drive Seal', 'section' => 'C', 'cost' => 30000,
        'lock' => ['type' => 'players', 'anomalies' => ['nakedSingularity'], 'count' => 1, 'text' => 'Someone has finished Naked Singularity'],
        'perk' => ['type' => 'production', 'times' => 1.1, 'text' => 'Everything mines 10% more.']],
    ['name' => 'Star Charts', 'section' => 'D', 'cost' => 35000, 'lock' => null,
        'perk' => ['type' => 'offline', 'value' => 0.125, 'text' => 'While you\'re away, your machines mine 12.5% of what they would, instead of 10%.']],
    ['name' => 'Gyroscopes', 'section' => 'D', 'cost' => 41000, 'lock' => null,
        'perk' => ['type' => 'click', 'times' => 1.25, 'text' => 'Clicks mine 25% more.']],
    ['name' => 'Navigation Computer', 'section' => 'D', 'cost' => 48000,
        'lock' => ['type' => 'stack', 'count' => 4, 'text' => 'Someone has finished a stack of 4 Anomalies'],
        'perk' => ['type' => 'anomalyParts', 'times' => 1.1, 'text' => 'Anomalies give 10% more Starbound Parts.']],
    ['name' => 'The Bridge', 'section' => 'D', 'cost' => 56000,
        'lock' => ['type' => 'players', 'anomalies' => ['ironUniverse', 'handsOnly'], 'count' => 3, 'text' => '3 different players have finished both Iron Universe and Hands Only'],
        'perk' => ['type' => 'skin', 'text' => 'The animated Engine Core asteroid skin, for everyone.']],
    ['name' => 'Navigation Seal', 'section' => 'D', 'cost' => 65000,
        'lock' => ['type' => 'players', 'anomalies' => ['gauntlet'], 'count' => 3, 'text' => '3 different players have finished The Gauntlet'],
        'perk' => ['type' => 'production', 'times' => 1.15, 'text' => 'Everything mines 15% more.']],
    ['name' => 'Spark Plugs', 'section' => 'E', 'cost' => 75000,
        'lock' => ['type' => 'section', 'count' => 20, 'text' => '20 different players have given parts to the Ignition section'],
        'perk' => ['type' => 'cometWait', 'times' => 0.9, 'text' => 'The wait between comets is another 10% shorter.']],
    ['name' => 'Ignition Coils', 'section' => 'E', 'cost' => 87000,
        // (was 6 and Strike Plate's 7: the balance sim, 30 October 2026, never finished a stack of more than 5)
        'lock' => ['type' => 'stack', 'count' => 5, 'text' => 'Someone has finished a stack of 5 Anomalies'],
        'perk' => ['type' => 'upgradeCost', 'times' => 0.9, 'text' => 'Ore upgrades cost 10% less.']],
    ['name' => 'Countdown Clock', 'section' => 'E', 'cost' => 100000,
        'lock' => ['type' => 'weekly', 'count' => 10, 'text' => '10 players have finished the weekly Anomaly in the same week'],
        'perk' => ['type' => 'title', 'text' => 'Everyone who has given parts to Project Starbound gets the title "Engineer" on the leaderboard.']],
    ['name' => 'Launch Clamps', 'section' => 'E', 'cost' => 115000,
        'lock' => ['type' => 'each', 'tier' => 3, 'count' => 3, 'text' => 'Every Tier III Anomaly has been finished by at least 3 players'],
        'perk' => ['type' => 'production', 'times' => 1.25, 'text' => 'Everything mines 25% more.']],
    ['name' => 'IGNITION', 'section' => 'E', 'cost' => 150000, 'lock' => null,
        'perk' => ['type' => 'ignition', 'text' => 'Everything mines 67 times as much for 72 hours, and everyone who gave parts to Ignition gets the Ignition badge and asteroid skin for good.']],

    // Engine #2, the Starforge: a forge for making stars. Its costs are Engine #1's times 1.25 (a first guess, as
    // Engine #1 had less than a day of real data when they were set: tune them in the admin panel).
    ['name' => 'Bedrock', 'section' => 'A', 'cost' => 625, 'lock' => null,
        'perk' => ['type' => 'news', 'sounds' => 'forge', 'text' => 'New lines in the news ticker, and the Starforge rings like an anvil when it gets parts.']],
    ['name' => 'Anvil Plate', 'section' => 'A', 'cost' => 1250, 'lock' => null,
        'perk' => ['type' => 'cometStay', 'value' => 2000, 'text' => 'Comets stay on screen another 2 seconds longer.']],
    ['name' => 'Tool Racks', 'section' => 'A', 'cost' => 2200, 'lock' => null,
        'perk' => ['type' => 'again', 'text' => 'An "Again" button in the Anomalies, to go into the last Anomaly or stack you played in one click.']],
    ['name' => 'Forge Floor', 'section' => 'A', 'cost' => 3100, 'lock' => null,
        'perk' => ['type' => 'badge', 'badge' => 'Forge Crew', 'icon' => '🔨', 'text' => 'Everyone who has given parts to the Starforge gets the Forge Crew badge on their profile.']],
    ['name' => 'Anvil Seal', 'section' => 'A', 'cost' => 4400,
        'lock' => ['type' => 'contributors', 'count' => 15, 'text' => '15 different players have given parts'],
        'perk' => ['type' => 'cometBell', 'text' => 'A bell rings and the edge of the screen glows when a comet comes.']],
    ['name' => 'Air Intakes', 'section' => 'B', 'cost' => 6250, 'lock' => null,
        'perk' => ['type' => 'oreParts', 'value' => 1, 'text' => 'You can give one more part from ore a day.']],
    ['name' => 'Bellows', 'section' => 'B', 'cost' => 8100, 'lock' => null,
        'perk' => ['type' => 'offline', 'value' => 0.15, 'text' => 'While you\'re away, your machines mine 15% of what they would, instead of 12.5%.']],
    ['name' => 'Draft Vents', 'section' => 'B', 'cost' => 10000,
        'lock' => ['type' => 'each', 'tier' => 1, 'count' => 3, 'text' => 'Every Tier I Anomaly has been finished by at least 3 players'],
        'perk' => ['type' => 'skin', 'text' => 'The Ember asteroid skin, for everyone.']],
    ['name' => 'Heat Shields', 'section' => 'B', 'cost' => 12500, 'lock' => null,
        'perk' => ['type' => 'weeklyPreview', 'text' => 'The Anomalies show next week\'s weekly Anomaly too.']],
    ['name' => 'Bellows Seal', 'section' => 'B', 'cost' => 15600,
        'lock' => ['type' => 'each', 'tier' => 2, 'count' => 2, 'text' => 'Every Tier II Anomaly has been finished by at least 2 players'],
        'perk' => ['type' => 'production', 'times' => 1.05, 'text' => 'Everything mines 5% more.']],
    ['name' => 'Crucible Shell', 'section' => 'C', 'cost' => 18750, 'lock' => null,
        'perk' => ['type' => 'shiftSwap', 'value' => 1, 'text' => 'Once a day, you can swap one of your Starbound Shifts that isn\'t done for another.']],
    ['name' => 'Slag Channels', 'section' => 'C', 'cost' => 22500,
        'lock' => ['type' => 'source', 'source' => HBHUB_MINER_ENGINE_SOURCE_SHIFT, 'parts' => 75, 'count' => 10,
            'text' => '10 different players have each given 75 parts from Starbound Shifts to the Crucible section'],
        'perk' => ['type' => 'cometTrail', 'text' => 'Golden Comets take the colour of your asteroid skin.']],
    ['name' => 'Pour Spout', 'section' => 'C', 'cost' => 27500,
        'lock' => ['type' => 'time', 'anomaly' => 'speedOfLight', 'ms' => 3600000, 'count' => 1, 'text' => 'Someone has finished Speed of Light on its own in under an hour'],
        'perk' => ['type' => 'skin', 'text' => 'The animated Molten asteroid skin, for everyone.']],
    ['name' => 'Alloy Bins', 'section' => 'C', 'cost' => 32500, 'lock' => null,
        'perk' => ['type' => 'hall', 'text' => 'The Starbound Hall: every finished build, when it was done and who built it, in the Project Starbound view.']],
    ['name' => 'Crucible Seal', 'section' => 'C', 'cost' => 37500,
        'lock' => ['type' => 'players', 'anomalies' => ['nakedSingularity', 'ironUniverse'], 'count' => 3, 'text' => '3 different players have finished both Naked Singularity and Iron Universe'],
        'perk' => ['type' => 'sparks', 'text' => 'Clicking the asteroid throws sparks (they can be turned off in the Skins view).']],
    ['name' => 'Hammer Head', 'section' => 'D', 'cost' => 43750, 'lock' => null,
        'perk' => ['type' => 'backdrops', 'text' => 'Backgrounds for the game to pick from in the Skins view.']],
    ['name' => 'Piston Arms', 'section' => 'D', 'cost' => 51250,
        'lock' => ['type' => 'section', 'count' => 10, 'rising' => true, 'text' => '10 different players who haven\'t learned every skill yet have given parts to the Hammer section'],
        'perk' => ['type' => 'oreFloor', 'value' => 2, 'text' => 'A part given from ore is always worth at least half a part.']],
    ['name' => 'Strike Plate', 'section' => 'D', 'cost' => 60000,
        'lock' => ['type' => 'stack', 'count' => 5, 'text' => 'Someone has finished a stack of 5 Anomalies'],
        'perk' => ['type' => 'title', 'text' => 'Everyone who has given parts to the Starforge gets the title "Forgemaster" on the leaderboard.']],
    ['name' => 'Shockwave Dampers', 'section' => 'D', 'cost' => 70000,
        'lock' => ['type' => 'time', 'anomaly' => 'nakedSingularity', 'ms' => 108000000, 'count' => 1, 'text' => 'Someone has finished Naked Singularity in under 30 hours'],
        'perk' => ['type' => 'skin', 'text' => 'The animated Starforged asteroid skin, for everyone.']],
    ['name' => 'Hammer Seal', 'section' => 'D', 'cost' => 81250,
        'lock' => ['type' => 'players', 'anomalies' => ['gauntlet'], 'count' => 5, 'text' => '5 different players have finished The Gauntlet'],
        'perk' => ['type' => 'production', 'times' => 1.05, 'text' => 'Everything mines 5% more.']],
    ['name' => 'Quench Tanks', 'section' => 'E', 'cost' => 93750,
        'lock' => ['type' => 'section', 'count' => 25, 'text' => '25 different players have given parts to the Quench section'],
        'perk' => ['type' => 'cometLength', 'times' => 1.1, 'text' => 'Golden Comet effects last another 10% longer.']],
    ['name' => 'Cooling Fins', 'section' => 'E', 'cost' => 108750,
        'lock' => ['type' => 'weekly', 'count' => 15, 'text' => '15 players have finished the weekly Anomaly in the same week'],
        'perk' => ['type' => 'medals', 'text' => 'The 3 fastest at each week\'s weekly Anomaly get gold, silver and bronze medals on their profile.']],
    ['name' => 'Tempering Ring', 'section' => 'E', 'cost' => 125000,
        'lock' => ['type' => 'time', 'anomaly' => 'gauntlet', 'ms' => 172800000, 'count' => 1, 'text' => 'Someone has finished The Gauntlet in under 48 hours'],
        'perk' => ['type' => 'pace', 'text' => 'In an Anomaly, the banner shows your best time to beat and whether you\'re ahead of it.']],
    ['name' => 'Master Mould', 'section' => 'E', 'cost' => 143750,
        'lock' => ['type' => 'each', 'tier' => 3, 'count' => 5, 'text' => 'Every Tier III Anomaly has been finished by at least 5 players'],
        'perk' => ['type' => 'production', 'times' => 1.05, 'text' => 'Everything mines 5% more.']],
    ['name' => 'FIRST LIGHT', 'section' => 'E', 'cost' => 187500, 'lock' => null,
        'perk' => ['type' => 'ignition', 'text' => 'The Starforge lights its first star: everything mines 67 times as much for 72 hours, and everyone who gave parts to First Light gets the First Light badge and asteroid skin for good.']],
];
// What the perks do with no stage done, which hbHubMinerEngineEffects() starts from
const HBHUB_MINER_ENGINE_NEUTRAL = ['offline' => HBHUB_MINER_OFFLINE_RATE, 'cometStay' => 0, 'cometWait' => 1, 'cometLength' => 1, 'production' => 1, 'darkGain' => 1,
    'antiGain' => 1, 'cost' => 1, 'diamond' => 0, 'click' => 1, 'anomalyParts' => 1, 'upgradeCost' => 1, 'oreParts' => 0, 'oreFloor' => 0, 'shiftSwap' => 0];

// Engine Shifts: HBHUB_MINER_SHIFT_COUNT tasks a day, the same for everyone (hbHubMinerShiftTasks()), for anyone with a
// Warp Jump while the Engine takes parts. Each is worth HBHUB_MINER_SHIFT_PARTS (HBHUB_MINER_SHIFT_PARTS_HARD for a
// 'hard' one), and the last of the day's to be done also brings HBHUB_MINER_SHIFT_BONUS. 'count' is what it counts
// (what hbHubMinerShift() is called with) and 'goal' how many of it:
// - clicks, crits (critical clicks) and stormClicks (clicks while a Click Storm runs).
// - comets (any comet caught), comets:<kind> (a key of HBHUB_MINER_COMETS).
// - warps, fastWarps and quickWarps (Warp Jumps less than HBHUB_MINER_SHIFT_FAST_MS or HBHUB_MINER_SHIFT_QUICK_MS into
//   the run), crunches and rips.
// - buildings (bought, any kind), buildings:<id> (a key of HBHUB_MINER_BUILDINGS) and upgrades (ore upgrades bought).
// - playing: ms of playing with the game open (not time away).
// - shards (Star Shards caught), oreParts and strangeParts (parts given from ore or Strange Matter).
// The players who get Shifts have earned HBHUB_MINER_ENGINE_STRANGE Strange Matter, so they all have Big Crunches and
// Big Rips; the hard ones take hours, or a lot of the game. Nothing counts that some players can't do any more (Dark
// Matter upgrades, say, which Dark Echo keeps for good). 'icon' is a drawn icon, like the upgrades' ones.
const HBHUB_MINER_SHIFTS = [
    'comets' => ['count' => 'comets', 'goal' => 5, 'icon' => 'comet', 'text' => 'Catch 5 comets'],
    'cometsMore' => ['count' => 'comets', 'goal' => 15, 'icon' => 'comet', 'text' => 'Catch 15 comets'],
    'cometsHard' => ['count' => 'comets', 'goal' => 60, 'icon' => 'comet', 'hard' => true, 'text' => 'Catch 60 comets'],
    'supernovas' => ['count' => 'comets:frenzy', 'goal' => 3, 'icon' => 'supernovaFist', 'text' => 'Catch 3 Supernova comets'],
    'luckyComets' => ['count' => 'comets:lucky', 'goal' => 3, 'icon' => 'sparkles', 'text' => 'Catch 3 Lucky comets'],
    'clickStorms' => ['count' => 'comets:storm', 'goal' => 3, 'icon' => 'cometTail', 'text' => 'Catch 3 Click Storm comets'],
    'diamondComet' => ['count' => 'comets:diamond', 'goal' => 1, 'icon' => 'diamond', 'hard' => true, 'text' => 'Catch a Diamond Comet'],
    'clicks' => ['count' => 'clicks', 'goal' => 2000, 'icon' => 'glove', 'text' => 'Click the asteroid 2,000 times'],
    'clicksMore' => ['count' => 'clicks', 'goal' => 5000, 'icon' => 'glove', 'text' => 'Click the asteroid 5,000 times'],
    'clicksHard' => ['count' => 'clicks', 'goal' => 25000, 'icon' => 'glove', 'hard' => true, 'text' => 'Click the asteroid 25,000 times'],
    'crits' => ['count' => 'crits', 'goal' => 100, 'icon' => 'crit', 'text' => 'Land 100 critical clicks'],
    'critsHard' => ['count' => 'crits', 'goal' => 1000, 'icon' => 'crit', 'hard' => true, 'text' => 'Land 1,000 critical clicks'],
    'stormClicks' => ['count' => 'stormClicks', 'goal' => 300, 'icon' => 'gauntlet', 'text' => 'Click 300 times during Click Storms'],
    'stormClicksHard' => ['count' => 'stormClicks', 'goal' => 2500, 'icon' => 'gauntlet', 'hard' => true, 'text' => 'Click 2,500 times during Click Storms'],
    'warps' => ['count' => 'warps', 'goal' => 2, 'icon' => 'warp', 'text' => 'Make 2 Warp Jumps'],
    'warpsMore' => ['count' => 'warps', 'goal' => 5, 'icon' => 'warp', 'text' => 'Make 5 Warp Jumps'],
    'warpsHard' => ['count' => 'warps', 'goal' => 20, 'icon' => 'warp', 'hard' => true, 'text' => 'Make 20 Warp Jumps'],
    'fastWarps' => ['count' => 'fastWarps', 'goal' => 3, 'icon' => 'autoWarp', 'text' => 'Make 3 Warp Jumps less than 5 minutes into a run'],
    'quickWarps' => ['count' => 'quickWarps', 'goal' => 5, 'icon' => 'autoWarp', 'hard' => true, 'text' => 'Make 5 Warp Jumps less than a minute into a run'],
    'crunch' => ['count' => 'crunches', 'goal' => 1, 'icon' => 'bigCrunch', 'text' => 'Do a Big Crunch'],
    'crunchesHard' => ['count' => 'crunches', 'goal' => 5, 'icon' => 'bigCrunch', 'hard' => true, 'text' => 'Do 5 Big Crunches'],
    'rip' => ['count' => 'rips', 'goal' => 1, 'icon' => 'bigRip', 'hard' => true, 'text' => 'Do a Big Rip'],
    'buildings' => ['count' => 'buildings', 'goal' => 100, 'icon' => 'crates', 'text' => 'Buy 100 buildings'],
    'buildingsMore' => ['count' => 'buildings', 'goal' => 500, 'icon' => 'crates', 'text' => 'Buy 500 buildings'],
    'buildingsHard' => ['count' => 'buildings', 'goal' => 3000, 'icon' => 'crates', 'hard' => true, 'text' => 'Buy 3,000 buildings'],
    'pickaxes' => ['count' => 'buildings:pickaxe', 'goal' => 100, 'icon' => 'pickaxeGuy', 'text' => 'Hire 100 Space Pickaxe Guys'],
    'drones' => ['count' => 'buildings:drone', 'goal' => 100, 'icon' => 'drone', 'text' => 'Buy 100 Mining Drones'],
    'rigs' => ['count' => 'buildings:rig', 'goal' => 50, 'icon' => 'rig', 'text' => 'Buy 50 Mining Rigs'],
    'bases' => ['count' => 'buildings:base', 'goal' => 50, 'icon' => 'base', 'text' => 'Build 50 Asteroid Bases'],
    'freighters' => ['count' => 'buildings:freighter', 'goal' => 50, 'icon' => 'freighter', 'text' => 'Buy 50 Ore Freighters'],
    'stations' => ['count' => 'buildings:station', 'goal' => 50, 'icon' => 'station', 'text' => 'Build 50 Space Stations'],
    'crackers' => ['count' => 'buildings:cracker', 'goal' => 40, 'icon' => 'planetCracker', 'text' => 'Buy 40 Planet Crackers'],
    'siphons' => ['count' => 'buildings:siphon', 'goal' => 30, 'icon' => 'blackHole', 'text' => 'Buy 30 Black Hole Siphons'],
    'forges' => ['count' => 'buildings:forge', 'goal' => 30, 'icon' => 'starForge', 'text' => 'Build 30 Star Forges'],
    'dysons' => ['count' => 'buildings:dyson', 'goal' => 25, 'icon' => 'dysonSwarm', 'text' => 'Buy 25 Dyson Swarms'],
    'wormholes' => ['count' => 'buildings:wormhole', 'goal' => 20, 'icon' => 'wormhole', 'text' => 'Open 20 Wormhole Gates'],
    'multiverseDrills' => ['count' => 'buildings:multiverse', 'goal' => 20, 'icon' => 'multiverse', 'text' => 'Buy 20 Multiverse Drills'],
    'timeQuarries' => ['count' => 'buildings:timeQuarry', 'goal' => 15, 'icon' => 'timeQuarry', 'hard' => true, 'text' => 'Dig 15 Time Quarries'],
    'bigBangReactors' => ['count' => 'buildings:bigBangReactor', 'goal' => 10, 'icon' => 'bigBangReactor', 'hard' => true, 'text' => 'Build 10 Big Bang Reactors'],
    'infinityMine' => ['count' => 'buildings:infinityMine', 'goal' => 1, 'icon' => 'infinityMine', 'hard' => true, 'text' => 'Build an Infinity Mine'],
    'upgrades' => ['count' => 'upgrades', 'goal' => 15, 'icon' => 'chip', 'text' => 'Buy 15 upgrades'],
    'upgradesMore' => ['count' => 'upgrades', 'goal' => 50, 'icon' => 'chip', 'text' => 'Buy 50 upgrades'],
    'upgradesHard' => ['count' => 'upgrades', 'goal' => 200, 'icon' => 'chip', 'hard' => true, 'text' => 'Buy 200 upgrades'],
    'playing' => ['count' => 'playing', 'goal' => 1800000, 'icon' => 'hourglass', 'text' => 'Mine for 30 minutes with the game open'],
    'playingMore' => ['count' => 'playing', 'goal' => 3600000, 'icon' => 'hourglass', 'text' => 'Mine for an hour with the game open'],
    'playingHard' => ['count' => 'playing', 'goal' => 10800000, 'icon' => 'hourglass', 'hard' => true, 'text' => 'Mine for 3 hours with the game open'],
    'shards' => ['count' => 'shards', 'goal' => 2, 'icon' => 'shard', 'text' => 'Catch 2 Star Shards'],
    'shardsHard' => ['count' => 'shards', 'goal' => 6, 'icon' => 'shard', 'hard' => true, 'text' => 'Catch 6 Star Shards'],
    'oreParts' => ['count' => 'oreParts', 'goal' => 5, 'icon' => 'orePile', 'text' => 'Give 5 parts from ore'],
    'strangeParts' => ['count' => 'strangeParts', 'goal' => 10, 'icon' => 'strangelet', 'text' => 'Give 10 parts from Strange Matter'],
];
const HBHUB_MINER_SHIFT_COUNT = 3;
const HBHUB_MINER_SHIFT_PARTS = 10;
const HBHUB_MINER_SHIFT_PARTS_HARD = 30;
const HBHUB_MINER_SHIFT_BONUS = 45; // for doing all of the day's (so 25 each when none of them is hard)
const HBHUB_MINER_SHIFT_FAST_MS = 300000; // fastWarps: a Warp Jump less than 5 minutes into the run
const HBHUB_MINER_SHIFT_QUICK_MS = 60000; // quickWarps: less than a minute

// ----- Anomalies: challenge runs, each a universe of its own inside the save with one rule changed. One starts like a
// Big Rip that gives nothing (Dark Matter, Antimatter and their upgrades start over, apart from the ones Antimatter
// Echo and Dark Echo keep), with the skill tree, the Strange Matter bonus and the counts that grow the production
// (Warp Jumps, Big Crunches, comets) kept. A Tier III one ('fresh') starts from nothing instead: everything in
// HBHUB_MINER_ANOMALY_FRESH starts over too, so no skills, no Strange Matter bonus and no upgrades at all. It's finished
// once its 'goal' is reached in it: Antimatter earned, or the 'stat' it names (runOre: ore mined in one run,
// darkEarned: Dark Matter earned in a universe). It pays its 'parts' (or its tier's) to the Cosmic Engine the first
// time, or for a new best time, and HBHUB_MINER_ANOMALY_REPEAT of them otherwise. Every time it's finished, the
// player's own game also gets an Afterglow: HBHUB_MINER_AFTERGLOW_TIMES as much production for its 'afterglow' ms (or
// its tier's), which pays back some of the time their own game spent mining as if they were away (hbHubMinerAfterglow()).
// Its 'tier' opens with 'unlock': strange
// (HBHUB_MINER_ANOMALY_STRANGE Strange Matter earned), theory (the Theory of Everything learned) or echoes (the Bounce
// tree's far node, for Tier IV: the Echoes, from nothing like Tier III, whose rewards are their own, see
// HBHUB_MINER_ECHO_SOFTCAP). Tier II ones also turn Autopilot and Auto Crunch off
// ('noAuto'), which only the page has. 'rules' are the other Anomalies whose rules it has too (The Gauntlet). While the
// player is in one, the Engine gets nothing else from them (no Shifts or donations), and their own game mines as if
// they were away. The rules each changes are in the functions that check hbHubMinerMod(); the goals were tuned with
// the balance sim: about 1-3 hours for Tier I and 3-8 for Tier II with the whole skill tree, and 15 to 60 or more for
// Tier III from nothing (retuned 30 October 2026: Dead Hands, Dark Sky, Bare Metal and One Track down, Minimalist up,
// Speed of Light down so a player who isn't clicking flat out makes it in the 2 hours. Unstable Vacuum isn't about
// time: a player runs out of buildings to lose at about 5e14-2e16 Antimatter however long they take).
// Stacks: up to every Anomaly of the tiers up to HBHUB_MINER_ANOMALY_STACK_TIER at once (hbHubMinerAnomalyMods()), with
// all their rules, the lowest of their goals, and their parts together times HBHUB_MINER_ANOMALY_STACK for each one
// after the first. The weekly Anomaly (hbHubMinerWeeklyMods()) is a stack picked from the week, the same for
// everyone, worth HBHUB_MINER_ANOMALY_WEEKLY times as much that week.
const HBHUB_MINER_ANOMALY_TIERS = [
    1 => ['name' => 'Ripples', 'reward' => '+10% Geology for good', 'parts' => 25, 'afterglow' => 3600000, 'unlock' => 'strange', 'noAuto' => false, 'fresh' => false],
    2 => ['name' => 'Tears', 'reward' => 'the Diamond Comet pity goes up to 30%', 'parts' => 100, 'afterglow' => 10800000, 'unlock' => 'theory', 'noAuto' => true, 'fresh' => false],
    3 => ['name' => 'Singularities', 'reward' => 'Strange Matter\'s base +0.002 and the title Tamer of Rifts', 'parts' => 400, 'afterglow' => 43200000, 'unlock' => 'theory', 'noAuto' => false, 'fresh' => true],
    // Echoes (the Bounce tree's far node): from nothing, like Tier III, each with the rules of earlier Anomalies or one of
    // its own (Echo of Silence: no Dark Matter or Antimatter upgrades), and the rewards are each Echo's (see below)
    4 => ['name' => 'Echoes', 'reward' => null, 'parts' => 600, 'afterglow' => 86400000, 'unlock' => 'echoes', 'noAuto' => false, 'fresh' => true],
];
const HBHUB_MINER_ANOMALIES = [
    'deadHands' => ['name' => 'Dead Hands', 'icon' => 'glove', 'tier' => 1, 'goal' => 3e20,
        'text' => 'Clicks mine nothing, and neither do auto-clickers.'],
    'darkSky' => ['name' => 'Dark Sky', 'icon' => 'comet', 'tier' => 1, 'goal' => 3e18,
        'text' => 'No comets come.'],
    'inflation' => ['name' => 'Inflation', 'icon' => 'scales', 'tier' => 1, 'goal' => 2e21,
        'text' => 'Each building costs 35% more than the one before, instead of 15% (12% for Space Pickaxe Guys).'],
    'bareMetal' => ['name' => 'Bare Metal', 'icon' => 'pickaxe', 'tier' => 1, 'goal' => 1e17,
        'text' => 'No ore upgrades at all (so no bulk buying either): only buildings.'],
    'entropy' => ['name' => 'Entropy', 'icon' => 'hourglass', 'tier' => 2, 'goal' => 5e22,
        'text' => 'Production halves every 5 minutes of a run. A Warp Jump starts the clock over.'],
    'minimalist' => ['name' => 'Minimalist', 'icon' => 'clipboard', 'tier' => 2, 'goal' => 2e17,
        'text' => 'At most 150 buildings at once, and every run starts with none.'],
    'oneTrack' => ['name' => 'One Track', 'icon' => 'link', 'tier' => 2, 'goal' => 1e17,
        'text' => 'One kind of building per run: the first one you buy is the only kind you can buy until the next Warp Jump. Every run starts with none, and Auto Buy leaves that first pick to you.'],
    'unstableVacuum' => ['name' => 'Unstable Vacuum', 'icon' => 'blackHole', 'tier' => 2, 'goal' => 1e14, 'alone' => true,
        'text' => 'Each Warp Jump destroys the building you have the most of, for the rest of the Anomaly.'],
    'speedOfLight' => ['name' => 'Speed of Light', 'icon' => 'warp', 'tier' => 2, 'goal' => 1e20,
        'text' => 'Reach the goal within 2 hours of starting, time away included, or the Anomaly is over.'],
    'nakedSingularity' => ['name' => 'Naked Singularity', 'icon' => 'strangelet', 'tier' => 3, 'goal' => 1e5, 'parts' => 800,
        'reward' => 'Electrons go 5 energy levels higher',
        'text' => 'No twist at all, just the whole game from nothing, past a Big Rip: earn ten times the Antimatter one needs.'],
    // Iron Universe's goal (14 Dec 2026, down from 1e21): the real runs on the live database (921 h and 341 h, neither
    // finished) are far past the 200-250 h aim, and 3e20 is the idle limit of the sim fitted to them (tools/miner/README.md,
    // "Iron Universe's goal"): it keeps players online 6-15 minutes a day near 500-1,000 h instead of 600-1,300. A goal can
    // be lowered later without hurting anyone, never raised: a stored goal only ever goes down
    // (hbHubMinerAnomalyLowerGoal()), so a run started at 1e21 (or at 2e23, on dev for a day) gets 3e20 at the next check,
    // and one already past it finishes then.
    'ironUniverse' => ['name' => 'Iron Universe', 'icon' => 'rig', 'tier' => 3, 'goal' => 3e20, 'stat' => 'runOre',
        'reward' => 'Strange Matter\'s base +0.001',
        'text' => 'No Warp Jumps at all: mine everything in one run.'],
    'handsOnly' => ['name' => 'Hands Only', 'icon' => 'neutronFist', 'tier' => 3, 'goal' => 1e6, 'stat' => 'darkEarned',
        'reward' => 'Clicks on the planets dig twice as far',
        'text' => 'Buildings mine nothing by themselves. Each click (and each auto-click) mines 20% of what they would in a second instead.'],
    'gauntlet' => ['name' => 'The Gauntlet', 'icon' => 'gauntlet', 'tier' => 3, 'goal' => 3, 'stat' => 'darkEarned', 'parts' => 3000,
        'reward' => 'Every Anomaly\'s goal is 15% lower, the weekly one\'s too',
        'afterglow' => 86400000, 'rules' => ['deadHands', 'darkSky', 'inflation', 'entropy'],
        'text' => 'Dead Hands, Dark Sky, Inflation and Entropy all at once, from nothing. Every run starts with one Space Pickaxe Guy, and Entropy stops after halving production twice.'],
    'echoHands' => ['name' => 'Echo of Hands', 'icon' => 'glove', 'tier' => 4, 'goal' => 1e5,
        'reward' => 'The Strange Matter softcap +250, and 100 Bounce Points the first time',
        'text' => 'Recoil, from nothing, past a Big Rip: every Warp Jump makes the buildings cost 5% more, until the next Big Crunch starts it over.'],
    'echoAges' => ['name' => 'Echo of Ages', 'icon' => 'hourglass', 'tier' => 4, 'goal' => 1e5, 'rules' => ['inflation'],
        'reward' => 'The Strange Matter softcap +250, and 100 Bounce Points the first time',
        'text' => 'Inflation, from nothing, past a Big Rip, and the Echo is slow to start: production begins at 1% and grows evenly to all of it over 7 days.'],
    'echoSilence' => ['name' => 'Echo of Silence', 'icon' => 'annihilation', 'tier' => 4, 'goal' => 1e5,
        'reward' => 'The Strange Matter softcap +250, and 100 Bounce Points the first time',
        'text' => 'No Dark Matter or Antimatter upgrades, from nothing, past a Big Rip: only what Dark Matter and Antimatter give by themselves.'],
];
const HBHUB_MINER_ANOMALY_STRANGE = 250; // Strange Matter earned before Tier I opens (the Theory of Everything alone costs more)
const HBHUB_MINER_ANOMALY_REPEAT = 0.25; // of the parts, for finishing one again without beating the best time
// A new best time only pays in full when it's at least this much faster than the old one at that level (this share of
// it), so a run of a few seconds can't be shaved by milliseconds for full parts again and again
const HBHUB_MINER_ANOMALY_BEST_MARGIN = 0.1;
// Anomaly levels (December 2026), for the tiers up to HBHUB_MINER_ANOMALY_STACK_TIER only (Tier III has none): top
// players had grown so far past the Tier I and II goals that they finished them in seconds, with nothing left to grind.
// Each Anomaly (and stack, and the weekly one) has levels: level 1 is the goal above, and finishing level L opens L+1,
// whose goal is HBHUB_MINER_ANOMALY_LEVEL_GOAL times as high (hbHubMinerAnomalyGoal()). Its parts are the base parts
// times 1 + HBHUB_MINER_ANOMALY_LEVEL_PARTS for each level after the first (hbHubMinerAnomalyParts()). The player picks
// which open level to play; the weekly one is played at the highest level finished of any Anomaly in it
// (hbHubMinerWeeklyLevel()). Tuned with the balance sim (tools/miner/README.md, "Anomaly levels").
const HBHUB_MINER_ANOMALY_LEVEL_GOAL = 1000.0;
const HBHUB_MINER_ANOMALY_LEVEL_PARTS = 0.25;
const HBHUB_MINER_ANOMALY_LEVEL_MAX = 40; // the highest level, so a goal stays far below the largest number a double holds
// How many Anomalies a player can save to carry on later (hbHubMinerAnomalySave()), at most one of each key. Each is a
// whole game kept in the save, so there's a cap.
const HBHUB_MINER_ANOMALY_SAVED_MAX = 3;
const HBHUB_MINER_ANOMALY_STACK_TIER = 2; // the highest tier that stacks
// Stacks that can't be done, so they can't be started (hbHubMinerStackClash()), and the weekly Anomaly never is one:
// the Unstable Vacuum with anything ('alone' in HBHUB_MINER_ANOMALIES: its ~20 Warp Jumps, one per kind of building,
// reach its goal on their own and with Dead Hands, Inflation, Entropy or Speed of Light, but with the others they never
// do, and when they do a stack of 5 took 20 minutes for ~1,950 parts), and these pairs, which in the balance sim got
// nowhere near their goal in 40-60 hours (under 5% of it), or in Speed of Light's 2 hours, for any kind of player (every
// pair simmed, 30 October 2026). Hard pairs that some players did finish (Speed of Light with Bare Metal, Dark Sky or
// Minimalist) are left in; the weekly Anomaly never has Speed of Light anyway.
const HBHUB_MINER_ANOMALY_CLASHES = [['darkSky', 'minimalist'], ['darkSky', 'oneTrack'], ['bareMetal', 'minimalist'], ['bareMetal', 'oneTrack'],
    ['deadHands', 'oneTrack'], ['oneTrack', 'speedOfLight']];
// The first week (hbHubMinerWeek(), Monday 2 November 2026) whose weekly Anomaly leaves those out: the weeks before
// keep the one they had, so the week it changed in didn't get a different weekly halfway through
const HBHUB_MINER_WEEKLY_CLASH_FROM = 2966;
const HBHUB_MINER_ANOMALY_STACK = 1.5; // the parts are multiplied by this for each Anomaly in a stack after the first
const HBHUB_MINER_ANOMALY_WEEKLY = 2; // the parts for the weekly Anomaly that week (and its Afterglow)
// The Afterglow after finishing one: production times this, for 1 hour (Tier I), 3 (Tier II), 12 (Tier III) or 24 (The
// Gauntlet), a stack's added up. Finishing another while one is running adds to it, up to this far ahead.
const HBHUB_MINER_AFTERGLOW_TIMES = 12;
const HBHUB_MINER_AFTERGLOW_MAX_MS = 172800000; // 48 hours
const HBHUB_MINER_WEEK_MS = 604800000; // weeks start on Monday at 00:00 UTC (hbHubMinerWeek())
const HBHUB_MINER_WEEKLY_SIZES = [2, 3]; // how many Anomalies the weekly one stacks, picked from
const HBHUB_MINER_WEEKLY_LEFT_OUT = ['speedOfLight']; // never in it: with Unstable Vacuum it can't be done in its time
// What starts over in a Tier III Anomaly on top of a Big Rip's (hbHubMinerNewMultiverse()), so it's from nothing
const HBHUB_MINER_ANOMALY_FRESH = [
    'skills' => [], 'strange' => 0, 'strangeEarned' => 0, 'rips' => 0, 'crunches' => 0, 'warps' => 0, 'flights' => 0,
    'clicks' => 0, 'crits' => 0, 'comets' => 0, 'diamonds' => 0, 'antiUpgrades' => [], 'darkUpgrades' => [], 'allOre' => 0.0, 'clickOre' => 0.0,
];
const HBHUB_MINER_HANDS_SHARE = 0.2; // of the buildings' ore per second each click mines, in Hands Only
// What every run starts with in The Gauntlet (building => how many), as clicks mine nothing there and a run could never
// start, and how often its Entropy halves production instead of HBHUB_MINER_ENTROPY_MS: from nothing, a run takes far
// longer than 5 minutes to reach a Warp Jump, and with halvings that often it never does (the balance sim)
const HBHUB_MINER_GAUNTLET_START = ['pickaxe' => 1];
const HBHUB_MINER_GAUNTLET_ENTROPY_MS = 300000;
// The most halvings in The Gauntlet, where nothing else could ever make a run worth more than its start: production
// goes down to 1 / 2^this and stays there until the next Warp Jump (instead of all the way to 0, HBHUB_MINER_ENTROPY_STEPS)
const HBHUB_MINER_GAUNTLET_ENTROPY_STEPS = 2;
const HBHUB_MINER_LIGHT_HOUR_MS = 3600000; // the Faster Than Light achievement

// Asteroid skins: how the asteroid looks instead of its usual colours (spaceOreMiner.css, data-skin), picked in the
// game's Skins view. 'unlock' is how it's earned: anomaly (that Anomaly finished, alone or in a stack), stage (that many of
// the Engines' stages done, counted over all of them like engineStage, for everyone), crew (gave parts to that
// Engine's last stage before it was done, crews in the save) or shop (bought for Star Shards in the Shard Shop, the
// item of the same id in HBHUB_MINER_SHOP) or planet (dug to the centre of that planet in the Milky Way,
// hbHubMinerPlanetReached(), so a borehole being dug doesn't take it away) or bounces (that many Big Bounces made).
// 'moving' ones are animated.
const HBHUB_MINER_SKINS = [
    'entropy' => ['name' => 'Heat Death', 'unlock' => ['anomaly' => 'entropy'], 'moving' => false],
    'minimalist' => ['name' => 'Paper White', 'unlock' => ['anomaly' => 'minimalist'], 'moving' => false],
    'oneTrack' => ['name' => 'Signal Green', 'unlock' => ['anomaly' => 'oneTrack'], 'moving' => false],
    'unstableVacuum' => ['name' => 'Void Violet', 'unlock' => ['anomaly' => 'unstableVacuum'], 'moving' => false],
    'speedOfLight' => ['name' => 'Redshift', 'unlock' => ['anomaly' => 'speedOfLight'], 'moving' => false],
    'nakedSingularity' => ['name' => 'Event Horizon', 'unlock' => ['anomaly' => 'nakedSingularity'], 'moving' => true],
    'ironUniverse' => ['name' => 'Forged Iron', 'unlock' => ['anomaly' => 'ironUniverse'], 'moving' => true],
    'handsOnly' => ['name' => 'Fingerprints', 'unlock' => ['anomaly' => 'handsOnly'], 'moving' => true],
    'gauntlet' => ['name' => 'Gauntlet Fire', 'unlock' => ['anomaly' => 'gauntlet'], 'moving' => true],
    'engineSteel' => ['name' => 'Engine Steel', 'unlock' => ['stage' => 9], 'moving' => false],
    'engineCore' => ['name' => 'Engine Core', 'unlock' => ['stage' => 19], 'moving' => true],
    'ignition' => ['name' => 'Ignition', 'unlock' => ['crew' => 1], 'moving' => true],
    'ember' => ['name' => 'Ember', 'unlock' => ['stage' => 33], 'moving' => false],
    'molten' => ['name' => 'Molten', 'unlock' => ['stage' => 38], 'moving' => true],
    'starforged' => ['name' => 'Starforged', 'unlock' => ['stage' => 44], 'moving' => true],
    'firstLight' => ['name' => 'First Light', 'unlock' => ['crew' => 2], 'moving' => true],
    'frostbite' => ['name' => 'Frostbite', 'unlock' => ['shop' => true], 'moving' => false],
    'bubblegum' => ['name' => 'Bubblegum', 'unlock' => ['shop' => true], 'moving' => false],
    'gilded' => ['name' => 'Gilded', 'unlock' => ['shop' => true], 'moving' => false],
    'prism' => ['name' => 'Prism', 'unlock' => ['shop' => true], 'moving' => true],
    'mintChip' => ['name' => 'Mint Chip', 'unlock' => ['shop' => true], 'moving' => false],
    'sunset' => ['name' => 'Sunset', 'unlock' => ['shop' => true], 'moving' => false],
    'toxic' => ['name' => 'Toxic', 'unlock' => ['shop' => true], 'moving' => false],
    'obsidian' => ['name' => 'Obsidian', 'unlock' => ['shop' => true], 'moving' => false],
    'roseGold' => ['name' => 'Rose Gold', 'unlock' => ['shop' => true], 'moving' => false],
    'lavaLamp' => ['name' => 'Lava Lamp', 'unlock' => ['shop' => true], 'moving' => true],
    'northernLights' => ['name' => 'Northern Lights', 'unlock' => ['shop' => true], 'moving' => true],
    'pocketGalaxy' => ['name' => 'Pocket Galaxy', 'unlock' => ['shop' => true], 'moving' => true],
    'disco' => ['name' => 'Disco', 'unlock' => ['shop' => true], 'moving' => true],
    // A picture instead of colours (skinNoah.png), and the game's title says Noah Clicker while it's worn (renderStage())
    'noah' => ['name' => 'Noah', 'unlock' => ['shop' => true], 'moving' => false],
    'earth' => ['name' => 'Blue Marble', 'unlock' => ['planet' => 'earth'], 'moving' => false],
    'moon' => ['name' => 'Moon Dust', 'unlock' => ['planet' => 'moon'], 'moving' => false],
    'mars' => ['name' => 'Red Dust', 'unlock' => ['planet' => 'mars'], 'moving' => false],
    'bounced' => ['name' => 'Bounced', 'unlock' => ['bounces' => 1], 'moving' => true],
];

// ----- Star Shards: the rare currency. One flies past in every HBHUB_MINER_SHARD_SLOT_MS of time (slots counted from
// 1970, so the clock is the same in the player's own game and an Anomaly's), at a time in it picked by the save's luck
// (hbHubMinerShardAt()), and stays on screen for HBHUB_MINER_SHARD_STAY_MS. Clicking it gives one ('shard' in
// hbHubMinerApply()). Each can only be caught once (shardSlot in the save), and only while the game is open:
// hbHubMinerReplay() leaves out any caught in time away, so a script can't send the catches for a whole night at once.
// They're the player's own, like the skin: Warp Jumps, Big Crunches and Big Rips don't touch them, and one caught in an
// Anomaly goes to the player's own game. They're spent in the Shard Shop (HBHUB_MINER_SHOP, hbHubMinerShopBuy()).
const HBHUB_MINER_SHARD_SLOT_MS = 900000; // 15 minutes
const HBHUB_MINER_SHARD_STAY_MS = 10000;
const HBHUB_MINER_SHOP_BOOST_MAX_MS = 86400000; // a boost bought again adds its time on, up to this far ahead
const HBHUB_MINER_SHOP_ORE_MIN = 1000; // the least ore an ore item gives, so it's worth something before any buildings

// The Shard Shop, in the order it shows, with 'cost' in Star Shards. What each 'kind' does:
// - boost: 'buff' ('production' or 'click', like a comet's) times 'multiplier' for 'ms', in the player's own game
//   (boosts in the save, see hbHubMinerBuff()). Works on top of the comets' effects, and keeps going through Warp Jumps,
//   Big Crunches and Big Rips (it's bought with Star Shards, after all).
// - ore: 'seconds' of the steady ore per second (hbHubMinerRate() without comets or boosts), right away, at least
//   HBHUB_MINER_SHOP_ORE_MIN.
// - comet: the next Golden Comet comes right now (its kind is still its own luck, so it can't be bought again for a
//   better one).
// - skin: the asteroid skin of the same id in HBHUB_MINER_SKINS (unlock 'shop'), kept for good ('bought' in the save).
// - effect: a look for clicks on the asteroid (spaceOreMiner.js, burst()), kept for good ('bought') and picked in the
//   shop ('effect' in the save).
// Boosts, ore and comets are for the player's own game, so they can't be bought in an Anomaly; skins and effects can.
// Each item but the skins has an icon of its own in icons.svg (the shop* and fx* ones); skins show as a little rock in
// their colours instead.
const HBHUB_MINER_SHOP = [
    'overdrive' => ['name' => 'Overdrive', 'icon' => 'shopOverdrive', 'kind' => 'boost', 'cost' => 5, 'buff' => 'production', 'multiplier' => 2, 'ms' => 3600000,
        'text' => 'Everything mines twice as much for an hour.'],
    'hyperdrive' => ['name' => 'Hyperdrive', 'icon' => 'shopHyperdrive', 'kind' => 'boost', 'cost' => 4, 'buff' => 'production', 'multiplier' => 5, 'ms' => 600000,
        'text' => 'Everything mines five times as much for 10 minutes. Hold on to something.'],
    'longHaul' => ['name' => 'Long Haul', 'icon' => 'shopLongHaul', 'kind' => 'boost', 'cost' => 10, 'buff' => 'production', 'multiplier' => 1.5, 'ms' => 28800000,
        'text' => 'Everything mines 50% more for 8 hours. A whole school day of it.'],
    'titanGrip' => ['name' => 'Titan Grip', 'icon' => 'shopTitanGrip', 'kind' => 'boost', 'cost' => 3, 'buff' => 'click', 'multiplier' => 10, 'ms' => 1800000,
        'text' => 'Clicks mine ten times as much for 30 minutes.'],
    'fusionFist' => ['name' => 'Fusion Fist', 'icon' => 'shopFusionFist', 'kind' => 'boost', 'cost' => 4, 'buff' => 'click', 'multiplier' => 100, 'ms' => 300000,
        'text' => 'Clicks mine a hundred times as much for 5 minutes. Click fast.'],
    'cometBeacon' => ['name' => 'Comet Beacon', 'icon' => 'shopBeacon', 'kind' => 'comet', 'cost' => 2,
        'text' => 'Calls the next Golden Comet in, right now.'],
    'oreSack' => ['name' => 'Ore Sack', 'icon' => 'shopOreSack', 'kind' => 'ore', 'cost' => 1, 'seconds' => 600,
        'text' => 'Ten minutes of ore, right now.'],
    'oreCrate' => ['name' => 'Ore Crate', 'icon' => 'shopOreCrate', 'kind' => 'ore', 'cost' => 3, 'seconds' => 3600,
        'text' => 'An hour of ore, right now.'],
    'oreCart' => ['name' => 'Ore Cart', 'icon' => 'shopOreCart', 'kind' => 'ore', 'cost' => 7, 'seconds' => 10800,
        'text' => 'Three hours of ore, right now.'],
    'oreVault' => ['name' => 'Ore Vault', 'icon' => 'shopOreVault', 'kind' => 'ore', 'cost' => 15, 'seconds' => 28800,
        'text' => 'Eight hours of ore, right now.'],
    'oreMountain' => ['name' => 'Ore Mountain', 'icon' => 'shopOreMountain', 'kind' => 'ore', 'cost' => 35, 'seconds' => 86400,
        'text' => 'A whole day of ore, right now. Someone has to carry it.'],
    'frostbite' => ['name' => 'Frostbite', 'kind' => 'skin', 'cost' => 10, 'text' => 'Ice blue, with frost on top.'],
    'bubblegum' => ['name' => 'Bubblegum', 'kind' => 'skin', 'cost' => 10, 'text' => 'Pink and sweet. Don\'t chew it.'],
    'mintChip' => ['name' => 'Mint Chip', 'kind' => 'skin', 'cost' => 10, 'text' => 'Mint green with dark chips. Still not ice cream.'],
    'sunset' => ['name' => 'Sunset', 'kind' => 'skin', 'cost' => 15, 'text' => 'Orange going purple, like the end of a long shift.'],
    'toxic' => ['name' => 'Toxic', 'kind' => 'skin', 'cost' => 15, 'text' => 'Glowing green. Please wear gloves.'],
    'gilded' => ['name' => 'Gilded', 'kind' => 'skin', 'cost' => 20, 'text' => 'A solid gold asteroid. Well, gold-plated.'],
    'obsidian' => ['name' => 'Obsidian', 'kind' => 'skin', 'cost' => 20, 'text' => 'Black volcanic glass with a cold blue shine.'],
    'roseGold' => ['name' => 'Rose Gold', 'kind' => 'skin', 'cost' => 25, 'text' => 'Gold, but make it pink.'],
    'lavaLamp' => ['name' => 'Lava Lamp', 'kind' => 'skin', 'cost' => 30, 'text' => 'Orange, pink and purple, slowly oozing into each other. Animated.'],
    'prism' => ['name' => 'Prism', 'kind' => 'skin', 'cost' => 40, 'text' => 'Every colour of a Star Shard, slowly turning. Animated.'],
    'northernLights' => ['name' => 'Northern Lights', 'kind' => 'skin', 'cost' => 40, 'text' => 'Green, teal and violet waving over the rock. Animated.'],
    'pocketGalaxy' => ['name' => 'Pocket Galaxy', 'kind' => 'skin', 'cost' => 50, 'text' => 'Deep space blue with a glow that breathes. Animated.'],
    'disco' => ['name' => 'Disco', 'kind' => 'skin', 'cost' => 60, 'text' => 'Every colour there is, and fast. The asteroid has rhythm now. Animated.'],
    'noah' => ['name' => 'Noah', 'kind' => 'skin', 'cost' => 60, 'text' => 'Mine Noah. Click Noah. Become one with Noah.'],
    'confetti' => ['name' => 'Confetti', 'icon' => 'fxConfetti', 'kind' => 'effect', 'cost' => 8, 'text' => 'Clicks throw confetti instead of rock.'],
    'twinkle' => ['name' => 'Twinkle', 'icon' => 'fxTwinkle', 'kind' => 'effect', 'cost' => 8, 'text' => 'Clicks throw glittering little stars.'],
    'bubbles' => ['name' => 'Bubbles', 'icon' => 'fxBubbles', 'kind' => 'effect', 'cost' => 8, 'text' => 'Clicks blow bubbles. Nobody knows how, in space.'],
    'pixels' => ['name' => 'Pixel Burst', 'icon' => 'fxPixels', 'kind' => 'effect', 'cost' => 8, 'text' => 'Clicks break off in chunky, colourful pixels.'],
    'snowfall' => ['name' => 'Snowfall', 'icon' => 'fxSnow', 'kind' => 'effect', 'cost' => 10, 'text' => 'Clicks shake snow off the asteroid, drifting down.'],
    'embers' => ['name' => 'Embers', 'icon' => 'fxEmbers', 'kind' => 'effect', 'cost' => 12, 'text' => 'Clicks send glowing embers floating up.'],
    'coins' => ['name' => 'Jackpot', 'icon' => 'fxCoins', 'kind' => 'effect', 'cost' => 12, 'text' => 'Clicks spill spinning gold coins. They\'re not real coins.'],
    'darts' => ['name' => 'Darts', 'icon' => 'fxDarts', 'kind' => 'effect', 'cost' => 12, 'text' => 'Every click throws a dart right where you clicked. Crits hit the bullseye.'],
    'shockwave' => ['name' => 'Shockwave', 'icon' => 'fxShockwave', 'kind' => 'effect', 'cost' => 15, 'text' => 'Every click sends a ring out from where it hit.'],
    'supernova' => ['name' => 'Supernova', 'icon' => 'fxSupernova', 'kind' => 'effect', 'cost' => 25, 'text' => 'A golden ring and a shower of stars on every click.'],
];

// Backgrounds for the game (spaceOreMiner.css, data-backdrop on the page), picked in the Skins view once the Starforge's
// backdrops perk is done (hbHubMinerEnginePerk())
const HBHUB_MINER_BACKDROPS = [
    'nebula' => ['name' => 'Nebula'],
    'deepField' => ['name' => 'Deep Field'],
    'forgeGlow' => ['name' => 'Forge Glow'],
    'aurora' => ['name' => 'Aurora'],
];

// Titles by players' names on the leaderboard, the first one a player has (games/spaceOreMiner/leaderboard.php): for
// finishing an 'anomaly' or every Anomaly of a 'tier', for giving parts to 'engine' (by its number) once its title stage is
// done, or for making that many Big Bounces ('bounces', saveBounces in the saves table)
const HBHUB_MINER_TITLES = [
    'bouncer' => ['name' => 'Perpetual Bouncer', 'bounces' => 5],
    'tamer' => ['name' => 'Tamer of Rifts', 'tier' => 3], // every Anomaly of the tier finished
    'gauntlet' => ['name' => 'Gauntlet Runner', 'anomaly' => 'gauntlet'],
    'singularity' => ['name' => 'Singularity', 'anomaly' => 'nakedSingularity'],
    'forgemaster' => ['name' => 'Forgemaster', 'engine' => 2],
    'engineer' => ['name' => 'Engineer', 'engine' => 1],
];
const HBHUB_MINER_INFLATION_GROWTH = 1.35; // each building costs this much more than the one before, in Inflation
const HBHUB_MINER_ENTROPY_MS = 300000; // production halves after each this long of a run, in Entropy
const HBHUB_MINER_ENTROPY_STEPS = 1100; // after this many halvings it's 0 (a float can't be smaller), so no more pieces
const HBHUB_MINER_MINIMALIST_MAX = 150; // buildings at once, in Minimalist
const HBHUB_MINER_LIGHT_MS = 7200000; // to reach the goal in, in Speed of Light

// ----- The Milky Way: a world of its own, bought once with Dark Matter ('milkyWay' in the save, kept for good: Big
// Crunches and Big Rips never touch it). The player digs into the planets of our own solar system (Earth for now) by
// clicking them and with drills, through their real layers, for each planet's own currency (Earth's is Geology). Each
// layer reached gives a perk (HBHUB_MINER_LAYER_PERKS) and a new drill, and the currencies buy electrons in the atom
// (HBHUB_MINER_ELECTRONS). None of it ever multiplies production. All the numbers to balance it are in this block.
// The drills are the engine: a click digs a little by itself and a second of the drills' work, so clicking matters for
// the first minutes and the drills take over after about ten. The deeper layers are harder ('hard'), so the start is
// fast and the core is the grind. Balanced with a sim (3 hours a day online in three sessions, 3 clicks a second while
// on, buying the best drill or electron by payback, drills at HBHUB_MINER_DRILL_AWAY while away). A top player (~1e125
// ore a second, digging 2.25 times as fast as with none): the first Hand Auger paid back in about 1 minute, the bottom
// of the crust in about 1 day, the outer core in 17 days, the inner core in 32 and the centre in about 46 days. A new
// player (~1e10 ore a second): about 2 minutes, 2.3 days and 95 days, so about twice as slow. Those were before the
// Knowledge Levels (12 Dec 2026, +10% digging for each power of ten of Human Knowledge): with them the sim's top player
// reaches the centre in 28.5 days and the new one in 58 (tools/miner/sim/kn-b10-*.log). With the main game's prestige
// (HBHUB_MINER_MILKY_CRUNCH_*, _WARP_*): 18 days for a top player (1M crunches, 10M warps, both capped), 28.5 for a mid
// one (1e60 ore a second, 10k crunches, 100k warps) and 53 for a new one (5 crunches, 50 warps), sim/pr-*.log.
const HBHUB_MINER_MILKY_WAY_COST = 100; // Dark Matter, to unlock it
const HBHUB_MINER_EARTH_CLICK_KM = 0.000025; // km one click on a planet digs by itself (2.5 cm), before the speed-ups (hbHubMinerDigFactor())
// The ore per second speeds digging up by 1 + log10(ore per second) / this (so a player on 1e125 ore a second digs about
// twice as fast as one on 1e10, not 1e115 times)
const HBHUB_MINER_DIG_ORE_DIVISOR = 100;
// Knowledge Levels (12 Dec 2026): Human Knowledge (all the planets' currency ever earned) gives a level for each power
// of HBHUB_MINER_KNOWLEDGE_BASE it has passed (floor(log_base(knowledge)), worked out by multiplying, never with log()),
// and each level makes all digging HBHUB_MINER_KNOWLEDGE_DIG faster (1 + level x this, in hbHubMinerDigFactor()). Only
// the Milky Way: it never touches the ore made, and nothing is dug in an Anomaly.
const HBHUB_MINER_KNOWLEDGE_BASE = 10;
const HBHUB_MINER_KNOWLEDGE_DIG = 0.1;
// The main game's prestige in the Milky Way (12 Dec 2026, testers asked for it), on a log scale so a million Big
// Crunches give a bit more than ten thousand, not a hundred times as much: Geology + STEP x log10(1 + all-time Big
// Crunches) and digging + STEP x log10(1 + all-time Warp Jumps), each up to what CAP_AT of them give (+30% at a
// million). The logs are rounded down to thousandths, as in hbHubMinerDigFactor(), so PHP and the script agree. Only
// the Milky Way: never the ore made, and nothing is dug in an Anomaly ('crunches' and 'warps' are never reset outside
// one, so they're all-time counts and players who have done many get it at once). hbHubMinerPrestigeBonus().
const HBHUB_MINER_MILKY_CRUNCH_STEP = 0.05;
const HBHUB_MINER_MILKY_CRUNCH_CAP_AT = 1000000;
const HBHUB_MINER_MILKY_WARP_STEP = 0.05;
const HBHUB_MINER_MILKY_WARP_CAP_AT = 1000000;
// The planets that open with a Knowledge Level (the only way they open: "as humans learn more, we learn to travel
// further"): planet => the level. Earth is always open. A planet is open while hbHubMinerKnowledgeLevel() is at least
// its level (hbHubMinerPlanetOpen()), worked out each time, so nothing about it is in the save. Mars and the ones after
// it go here too, and each planet's currency counts towards Human Knowledge with its 'knowledgeWeight', so a newer
// planet's bigger numbers don't open the next ones at once.
const HBHUB_MINER_PLANET_UNLOCKS = [
    'moon' => ['name' => 'the Moon', 'level' => 9],
    'mars' => ['name' => 'Mars', 'level' => 12],
];
const HBHUB_MINER_DRILL_GROWTH = 1.15; // each drill costs this much more than the one before (like the buildings)
// Diamond country: a click on Earth (not an auto-click) while the digging is between these depths (km) finds a Star Shard
// with this chance (hbHubMinerDigShards()). It's where diamonds form, from the 150 km landmark to the 410 km one.
const HBHUB_MINER_DIG_SHARD_FROM = 150;
const HBHUB_MINER_DIG_SHARD_TO = 410;
const HBHUB_MINER_DIG_SHARD_CHANCE = 0.0002; // 1 in 5,000 clicks
const HBHUB_MINER_DRILL_AWAY = 0.25; // the share of their speed the drills dig at while you're away (times awayDig perks)
const HBHUB_MINER_EXCITE_STEP = 0.2; // each energy level adds this share of an electron's base effect (added, never multiplied)
const HBHUB_MINER_EXCITE_COST = 1.5; // level n costs the electron's own price times this to the power of n
const HBHUB_MINER_EXCITE_PER_PLANET = 5; // the highest energy level, for each planet opened
// Boreholes (Dec 2026): every planet with layers can be dug again from the top once its centre is reached ('borehole'
// action; hbHubMinerHasBoreholes(), so a new planet gets them with no code; 'boreholes' => false on a planet opts it
// out). This keeps every planet's currency coming after its centre, which the atom's electrons need. The new hole's
// depth is the planet's 'hole', so 'depth' stays the first hole's (the layer perks and the landmarks' achievements
// come from it). Each finished hole ('boreholes', the first one too) makes all digging HBHUB_MINER_BOREHOLE_DIG
// faster, but only up to each planet's own cap ('boreholeCap' in its data, HBHUB_MINER_BOREHOLE_CAP when it has none):
// Earth 5, the Moon 8 and Mars 12, so the full +125% needs holes on all three. The drills dig holes while you're away
// too, so without caps the bonus would grow forever without play. Holes past a planet's cap still count for something,
// as an optional extra (hbHubMinerBoreholeBonus()): the first gives HBHUB_MINER_BOREHOLE_SOFT x (1 - ratio), each next
// one 'ratio' times the one before, a geometric series that all together never reaches HBHUB_MINER_BOREHOLE_SOFT.
const HBHUB_MINER_BOREHOLE_DIG = 0.05;
const HBHUB_MINER_BOREHOLE_CAP = 5; // a planet's cap when its data has no 'boreholeCap'
const HBHUB_MINER_BOREHOLE_SOFT = 0.25; // the most the holes past the caps can ever add, all of them together
const HBHUB_MINER_BOREHOLE_SOFT_RATIO = 0.9; // each hole past a cap gives this share of the one before (the first +2.5%)
// Every Master node ('ultimate' in HBHUB_MINER_DRILL_TREE) bought on any planet makes all digging on every planet this
// much faster (added to the 'dig' effect, hbHubMinerMilkyEffects()): what ties the planets' drill trees together.
const HBHUB_MINER_ULTIMATE_DIG = 0.05;
// Dust storms (Dec 2026), on a planet with 'storms' in HBHUB_MINER_PLANETS (Mars): time is cut into windows of
// HBHUB_MINER_STORM_EVERY ms (from the Unix epoch), and in each a storm starts at a time the save's luck picks
// (hbHubMinerStormAt()) and lasts HBHUB_MINER_STORM_MS (shorter with the 'storm' electrons, hbHubMinerStormMs()). While
// one is on, the planet's drills dig nothing, unless its Dust Shield ability ('shield') is up. Clicks still dig.
// hbHubMinerAdvance() stops at each storm's start and end, so a piece of time is all in one or all out of it.
const HBHUB_MINER_STORM_EVERY = 10800000; // 3 hours
const HBHUB_MINER_STORM_MS = 1200000; // 20 minutes

// The planets, one electron shell each ('shell' n holds 2n² electrons, as in real physics). 'currency' is what digging it
// gives. 'layers' from the top down: 'to' is how deep (km) the layer goes, 'perKm' the currency for each km dug in it,
// 'hard' how far the same work digs in it (0.5 = half as far) and 'perk' the HBHUB_MINER_LAYER_PERKS id reaching the top
// of it gives (so the first layer has none). The bottom of the last layer is the planet's centre, where digging ends: it
// gives 'centrePerk' and the asteroid skin 'skin' (HBHUB_MINER_SKINS). 'drills' dig 'km' a second each (before the
// speed-ups and the hardness), cost 'cost' of the currency for the first and HBHUB_MINER_DRILL_GROWTH times as much for
// each next one, and are unlocked for 'unlock' of it (0: from the start). Each has its own skill tree
// (HBHUB_MINER_DRILL_TREE), whose nodes cost more the higher its 'tier' (0 to 3), and whose diamond node gives its
// 'ability' (HBHUB_MINER_DRILL_ABILITIES). 'called' is how a sentence names the planet ("the Moon"). 'gravity' makes
// everything dug on it that much faster (1 if it's left out, hbHubMinerDigFactor()), and 'treeCost' is what a tree node
// costs before its price and tier (HBHUB_MINER_TREE_COST if it's left out), so a planet with bigger numbers gets dearer
// trees. 'storms': it has dust storms (HBHUB_MINER_STORM_EVERY). Each planet's drills dig only that planet, and every
// opened planet is dug at the same time, away too.
// More planets only need adding here, with their electrons in HBHUB_MINER_ELECTRONS, their abilities, landmarks and
// layer perks, and a level in HBHUB_MINER_PLANET_UNLOCKS. A planet is put in the save the first time something is done
// on it (hbHubMinerPlanetStart()).
const HBHUB_MINER_PLANETS = [
    'earth' => ['name' => 'Earth', 'called' => 'Earth', 'shell' => 1, 'currency' => 'Geology', 'skin' => 'earth', 'centrePerk' => 'coreSample', 'boreholeCap' => 5,
        'knowledgeWeight' => 1, // each Geology ever earned counts as this much Human Knowledge (hbHubMinerMilkyStat())
        'layers' => [
            'crust' => ['name' => 'Crust', 'to' => 35, 'perKm' => 20000, 'hard' => 1],
            'mantle' => ['name' => 'Mantle', 'to' => 2890, 'perKm' => 34000, 'hard' => 0.5, 'perk' => 'bedrockSurvey'],
            'outerCore' => ['name' => 'Outer Core', 'to' => 5150, 'perKm' => 36000, 'hard' => 0.1, 'perk' => 'mantleConvection'],
            'innerCore' => ['name' => 'Inner Core', 'to' => 6371, 'perKm' => 40000, 'hard' => 0.02, 'perk' => 'geomagnetic'],
        ],
        'drills' => [
            'auger' => ['name' => 'Hand Auger', 'plural' => 'Hand Augers', 'icon' => 'auger', 'cost' => 5, 'km' => 5e-9,
                'unlock' => 0, 'tier' => 0, 'ability' => 'elbowGrease',
                'text' => 'A long screw and a lot of patience. Mostly patience.'],
            'rig' => ['name' => 'Rotary Rig', 'plural' => 'Rotary Rigs', 'icon' => 'rotaryRig', 'cost' => 80, 'km' => 5e-8,
                'unlock' => 430, 'tier' => 1, 'ability' => 'nightShift',
                'text' => 'A proper drilling rig, the kind with a tower and a hard hat rule.'],
            'bore' => ['name' => 'Deep Bore', 'plural' => 'Deep Bores', 'icon' => 'deepBore', 'cost' => 380, 'km' => 1.3e-7,
                'unlock' => 1000, 'tier' => 2, 'ability' => 'seismicPulse',
                'text' => 'Bores so deep the rock comes up warm. Do not ask what it is warmed by.'],
            'lance' => ['name' => 'Plasma Lance', 'plural' => 'Plasma Lances', 'icon' => 'plasmaLance', 'cost' => 1850, 'km' => 4.3e-7,
                'unlock' => 13000, 'tier' => 3, 'ability' => 'meltdown',
                'text' => 'Melts a way through solid iron. The iron had it coming.'],
        ]],
    // The Moon (Dec 2026), from the Apollo seismometers and GRAIL: a thick crust (34-43 km), the mantle, a partly
    // molten layer from about 1,257 km, a small liquid outer core from about 1,407 km and a solid inner core from about
    // 1,497 km. Low gravity digs faster ('gravity'), but the crust is thick and hard. Selenology comes in bigger numbers
    // than Geology (about a thousand times as much a km), and so are its prices; each Selenology counts as one Human
    // Knowledge, like Geology, which is what takes a player through Knowledge Levels 10 and 11 on the way to Mars.
    'moon' => ['name' => 'Moon', 'called' => 'the Moon', 'shell' => 2, 'currency' => 'Selenology', 'skin' => 'moon',
        'centrePerk' => 'lunarCore', 'boreholeCap' => 8, 'gravity' => 1.3, 'knowledgeWeight' => 1, 'treeCost' => 310000,
        'layers' => [
            'crust' => ['name' => 'Crust', 'to' => 40, 'perKm' => 2e7, 'hard' => 0.3],
            'mantle' => ['name' => 'Mantle', 'to' => 1250, 'perKm' => 3e7, 'hard' => 0.2, 'perk' => 'lunarSurvey'],
            'partialMelt' => ['name' => 'Partial Melt', 'to' => 1400, 'perKm' => 3.5e7, 'hard' => 0.1, 'perk' => 'deepMoonquakes'],
            'outerCore' => ['name' => 'Outer Core', 'to' => 1500, 'perKm' => 4e7, 'hard' => 0.05, 'perk' => 'lowGravityHaul'],
            'innerCore' => ['name' => 'Inner Core', 'to' => 1737, 'perKm' => 5e7, 'hard' => 0.01, 'perk' => 'tidalLock'],
        ],
        'drills' => [
            'scoop' => ['name' => 'Regolith Scoop', 'plural' => 'Regolith Scoops', 'icon' => 'regolithScoop', 'cost' => 5000,
                'km' => 5e-9, 'unlock' => 0, 'tier' => 0, 'ability' => 'lowGravityLeap',
                'text' => 'A shovel for moon dust. The dust gets everywhere, mostly into the shovel.'],
            'rover' => ['name' => 'Lunar Rover Drill', 'plural' => 'Lunar Rover Drills', 'icon' => 'lunarRover', 'cost' => 80000,
                'km' => 5e-8, 'unlock' => 430000, 'tier' => 1, 'ability' => 'earthshineShift',
                'text' => 'A drill on wheels. Top speed: a brisk walk.'],
            'coreTube' => ['name' => 'Core Tube Rig', 'plural' => 'Core Tube Rigs', 'icon' => 'coreTube', 'cost' => 380000,
                'km' => 1.3e-7, 'unlock' => 1e6, 'tier' => 2, 'ability' => 'moonquake',
                'text' => 'Like the Apollo core drills, only it doesn\'t get stuck. Usually.'],
            'sinter' => ['name' => 'Sintering Laser', 'plural' => 'Sintering Lasers', 'icon' => 'sinterLaser', 'cost' => 1.85e6,
                'km' => 4.3e-7, 'unlock' => 1.3e7, 'tier' => 3, 'ability' => 'glassCut',
                'text' => 'Melts moon dust into glass, then the glass into a hole.'],
        ]],
    // Mars (Dec 2026), from NASA's InSight seismometer: a crust 24-72 km thick, the mantle to about 1,550 km, a layer
    // of molten rock about 150 km thick (2023), and a liquid iron core from about 1,700 km to the centre (a 2025 study
    // says there's a solid inner core from about 2,780 km, so that's a landmark, not a layer). Areology comes in bigger
    // numbers again (about a thousand times Selenology a km). Mars has dust storms ('storms').
    'mars' => ['name' => 'Mars', 'called' => 'Mars', 'shell' => 3, 'currency' => 'Areology', 'skin' => 'mars',
        'centrePerk' => 'marsCoreSample', 'boreholeCap' => 12, 'gravity' => 1.1, 'knowledgeWeight' => 1, 'treeCost' => 3.1e8, 'storms' => true,
        'layers' => [
            'crust' => ['name' => 'Crust', 'to' => 50, 'perKm' => 2e10, 'hard' => 0.3],
            'mantle' => ['name' => 'Mantle', 'to' => 1550, 'perKm' => 3e10, 'hard' => 0.2, 'perk' => 'areoSurvey'],
            'moltenLayer' => ['name' => 'Molten Layer', 'to' => 1700, 'perKm' => 3.5e10, 'hard' => 0.1, 'perk' => 'magmaBlanket'],
            'core' => ['name' => 'Core', 'to' => 3390, 'perKm' => 4e10, 'hard' => 0.05, 'perk' => 'ironDust'],
        ],
        'drills' => [
            'corer' => ['name' => 'Rover Corer', 'plural' => 'Rover Corers', 'icon' => 'roverCorer', 'cost' => 5e6,
                'km' => 5e-9, 'unlock' => 0, 'tier' => 0, 'ability' => 'sampleCache',
                'text' => 'Takes a core sample, then another one, then keeps going. Perseverance, they call it.'],
            'mole' => ['name' => 'Thermal Mole', 'plural' => 'Thermal Moles', 'icon' => 'thermalMole', 'cost' => 8e7,
                'km' => 5e-8, 'unlock' => 4.3e8, 'tier' => 1, 'ability' => 'dustShield',
                'text' => 'Hammers itself into the ground. InSight\'s mole got stuck at 40 cm; this one read the manual.'],
            'melter' => ['name' => 'Ice Melter', 'plural' => 'Ice Melters', 'icon' => 'iceMelter', 'cost' => 3.8e8,
                'km' => 1.3e-7, 'unlock' => 1e9, 'tier' => 2, 'ability' => 'marsquake',
                'text' => 'Melts the ice in the rock and drinks its way down.'],
            'areoBore' => ['name' => 'Areothermal Bore', 'plural' => 'Areothermal Bores', 'icon' => 'areoBore', 'cost' => 1.85e9,
                'km' => 4.3e-7, 'unlock' => 1.3e10, 'tier' => 3, 'ability' => 'meltwater',
                'text' => 'Lets the heat deep inside Mars do the digging. It just points it.'],
        ]],
];

// How many of each drill can be owned before its tree's More drills nodes ('cap' ones) raise it
const HBHUB_MINER_DRILL_CAP = 25;
// Each drill's skill tree, the same for every drill. A node costs HBHUB_MINER_TREE_COST times its 'price', times
// HBHUB_MINER_TREE_TIER to the power of the drill's 'tier', in the planet's currency. It needs the nodes in 'needs', and
// HBHUB_MINER_TREE_ROWS[row - 1] of that drill owned. 'type' says what it does, for that drill only:
// - cap: up to 'value' of it can be owned (the highest of these bought).
// - speed: it digs 'value' times as fast (each multiplies).
// - click: each click on the planet also digs 'value' more seconds of what it digs (added up).
// - cheap: it costs 'value' times as much (each multiplies).
// - synergy: it digs 'value' more (0.01 = +1%) for each drill of the planet's other kinds owned.
// - rich: what it digs gives 'value' more of the currency (0.5 = +50%), clicks' share of it too.
// - ability: the drill's HBHUB_MINER_DRILL_ABILITIES ability can be used.
// - ultimate: it digs 'value' times as fast.
// 'line' and 'row' place it in the tree (the four lines of three, and the special nodes between them).
const HBHUB_MINER_TREE_COST = 310;
const HBHUB_MINER_TREE_TIER = 3;
const HBHUB_MINER_TREE_ROWS = [10, 25, 50];
const HBHUB_MINER_DRILL_TREE = [
    'cap1' => ['name' => 'Bigger Shed', 'type' => 'cap', 'value' => 50, 'line' => 'cap', 'row' => 1, 'price' => 1, 'needs' => [],
        'text' => 'Room for up to 50 of them.'],
    'cap2' => ['name' => 'Second Shed', 'type' => 'cap', 'value' => 75, 'line' => 'cap', 'row' => 2, 'price' => 4, 'needs' => ['cap1'],
        'text' => 'Room for up to 75 of them.'],
    'cap3' => ['name' => 'Drill Yard', 'type' => 'cap', 'value' => 100, 'line' => 'cap', 'row' => 3, 'price' => 16, 'needs' => ['cap2'],
        'text' => 'Room for up to 100 of them.'],
    'speed1' => ['name' => 'Sharper Bits', 'type' => 'speed', 'value' => 2, 'line' => 'speed', 'row' => 1, 'price' => 1, 'needs' => [],
        'text' => 'They dig twice as fast.'],
    'speed2' => ['name' => 'Better Grip', 'type' => 'speed', 'value' => 2, 'line' => 'speed', 'row' => 2, 'price' => 4, 'needs' => ['speed1'],
        'text' => 'They dig twice as fast again.'],
    'speed3' => ['name' => 'Diamond Tips', 'type' => 'speed', 'value' => 2, 'line' => 'speed', 'row' => 3, 'price' => 16, 'needs' => ['speed2'],
        'text' => 'They dig twice as fast again.'],
    'click1' => ['name' => 'Hand Crank', 'type' => 'click', 'value' => 1, 'line' => 'click', 'row' => 1, 'price' => 1, 'needs' => [],
        'text' => 'Each click on the planet also digs one more second of what they dig.'],
    'click2' => ['name' => 'Two Hands', 'type' => 'click', 'value' => 1, 'line' => 'click', 'row' => 2, 'price' => 4, 'needs' => ['click1'],
        'text' => 'Each click digs one more second of what they dig.'],
    'click3' => ['name' => 'Rhythm', 'type' => 'click', 'value' => 1, 'line' => 'click', 'row' => 3, 'price' => 16, 'needs' => ['click2'],
        'text' => 'Each click digs one more second of what they dig.'],
    'cheap1' => ['name' => 'Bulk Steel', 'type' => 'cheap', 'value' => 0.9, 'line' => 'cheap', 'row' => 1, 'price' => 1, 'needs' => [],
        'text' => 'They cost 10% less.'],
    'cheap2' => ['name' => 'Spare Parts', 'type' => 'cheap', 'value' => 0.9, 'line' => 'cheap', 'row' => 2, 'price' => 4, 'needs' => ['cheap1'],
        'text' => 'They cost 10% less again.'],
    'cheap3' => ['name' => 'Own Factory', 'type' => 'cheap', 'value' => 0.9, 'line' => 'cheap', 'row' => 3, 'price' => 16, 'needs' => ['cheap2'],
        'text' => 'They cost 10% less again.'],
    'synergy' => ['name' => 'Teamwork', 'type' => 'synergy', 'value' => 0.01, 'line' => 'synergy', 'row' => 3, 'price' => 32,
        'needs' => ['cap3'], 'text' => 'They dig 1% faster for each drill of the other kinds you own.'],
    'rich' => ['name' => 'Rich Seams', 'type' => 'rich', 'value' => 0.5, 'line' => 'rich', 'row' => 3, 'price' => 32,
        'needs' => ['cheap3'], 'text' => 'What they dig gives 50% more of the planet\'s currency.'],
    'ability' => ['name' => 'Ability', 'type' => 'ability', 'line' => 'ability', 'row' => 2, 'price' => 8,
        'needs' => ['speed2', 'click2'], 'text' => 'Unlocks the drill\'s ability.'],
    'ultimate' => ['name' => 'Master', 'type' => 'ultimate', 'value' => 10, 'line' => 'ultimate', 'row' => 3, 'price' => 160,
        'needs' => ['cap3', 'speed3', 'click3', 'cheap3', 'synergy', 'rich', 'ability'],
        'text' => 'They dig 10 times as fast.'],
];
// The drills' abilities (their tree's diamond node): used with the ability action, each lasts 'ms' from then on and can
// be used again 'cooldown' ms after it was. Only for the Milky Way, never in an Anomaly. 'type':
// - clicks: clicks on the drill's planet dig 'value' times as much.
// - away: while away, the planet's drills dig at full speed instead of HBHUB_MINER_DRILL_AWAY of it.
// - drills: the planet's drills dig 'value' times as fast.
// - hardness: digging the planet ignores the layers' hardness (it digs as fast as in hardness 1).
// - leap: the planet's digging goes 'km' deeper at once, through any rock (hbHubMinerDig() with the hardness ignored),
//   as if dug: the landmarks, layers and currency of those km all count.
// - shield: dust storms don't stop the planet's drills (HBHUB_MINER_STORM_EVERY).
const HBHUB_MINER_DRILL_ABILITIES = [
    'elbowGrease' => ['name' => 'Elbow Grease', 'planet' => 'earth', 'drill' => 'auger', 'type' => 'clicks', 'value' => 5,
        'ms' => 30000, 'cooldown' => 300000, 'text' => 'Clicks on Earth dig 5 times as much for 30 seconds.'],
    'nightShift' => ['name' => 'Night Shift', 'planet' => 'earth', 'drill' => 'rig', 'type' => 'away',
        'ms' => 28800000, 'cooldown' => 86400000, 'text' => 'For 8 hours, Earth\'s drills dig at full speed while you\'re away.'],
    'seismicPulse' => ['name' => 'Seismic Pulse', 'planet' => 'earth', 'drill' => 'bore', 'type' => 'drills', 'value' => 3,
        'ms' => 60000, 'cooldown' => 1800000, 'text' => 'All of Earth\'s drills dig 3 times as fast for a minute.'],
    'meltdown' => ['name' => 'Meltdown', 'planet' => 'earth', 'drill' => 'lance', 'type' => 'hardness',
        'ms' => 30000, 'cooldown' => 7200000, 'text' => 'For 30 seconds, digging Earth ignores how hard the rock is.'],
    'lowGravityLeap' => ['name' => 'Low Gravity Leap', 'planet' => 'moon', 'drill' => 'scoop', 'type' => 'leap', 'km' => 2,
        'ms' => 1000, 'cooldown' => 3600000, 'text' => 'The digging on the Moon jumps 2 km deeper at once, through any rock. The Selenology comes along.'],
    'earthshineShift' => ['name' => 'Earthshine Shift', 'planet' => 'moon', 'drill' => 'rover', 'type' => 'away',
        'ms' => 28800000, 'cooldown' => 86400000, 'text' => 'For 8 hours, the Moon\'s drills dig at full speed while you\'re away.'],
    'moonquake' => ['name' => 'Moonquake', 'planet' => 'moon', 'drill' => 'coreTube', 'type' => 'drills', 'value' => 3,
        'ms' => 60000, 'cooldown' => 1800000, 'text' => 'All of the Moon\'s drills dig 3 times as fast for a minute.'],
    'glassCut' => ['name' => 'Glass Cut', 'planet' => 'moon', 'drill' => 'sinter', 'type' => 'hardness',
        'ms' => 30000, 'cooldown' => 7200000, 'text' => 'For 30 seconds, digging the Moon ignores how hard the rock is.'],
    'sampleCache' => ['name' => 'Sample Cache', 'planet' => 'mars', 'drill' => 'corer', 'type' => 'clicks', 'value' => 5,
        'ms' => 30000, 'cooldown' => 300000, 'text' => 'Clicks on Mars dig 5 times as much for 30 seconds.'],
    'dustShield' => ['name' => 'Dust Shield', 'planet' => 'mars', 'drill' => 'mole', 'type' => 'shield',
        'ms' => 7200000, 'cooldown' => 28800000, 'text' => 'For 2 hours, dust storms don\'t stop Mars\'s drills.'],
    'marsquake' => ['name' => 'Marsquake', 'planet' => 'mars', 'drill' => 'melter', 'type' => 'drills', 'value' => 3,
        'ms' => 60000, 'cooldown' => 1800000, 'text' => 'All of Mars\'s drills dig 3 times as fast for a minute.'],
    'meltwater' => ['name' => 'Meltwater', 'planet' => 'mars', 'drill' => 'areoBore', 'type' => 'hardness',
        'ms' => 30000, 'cooldown' => 7200000, 'text' => 'For 30 seconds, digging Mars ignores how hard the rock is.'],
];

// What reaching a layer gives, kept for good. 'type' says what (never production):
// - currency: 'value' more of every planet currency for each km dug (0.25 = +25%).
// - awayDig: the planets are dug 'times' as fast while you're away (on top of HBHUB_MINER_DRILL_AWAY).
// - cometStay: comets stay on screen 'value' ms longer.
// - strangeGain: Big Rips give 'value' more Strange Matter (0.1 = +10%), added to the electrons' (hbHubMinerRipGain()).
// The landmarks on the way down each planet, from real geology: 'depth' in km, a short 'name' and 'label' (for the depth
// gauge), and the toast's 'title' and 'text' when the digging passes it. Each has its achievement (HBHUB_MINER_ACHIEVEMENTS,
// stat depth:<planet>); the ones at a layer's top or the centre also give that layer's perk (HBHUB_MINER_LAYER_PERKS),
// whose own text the toast adds. Only shown, so the game's numbers never depend on them.
const HBHUB_MINER_LANDMARKS = [
    'earth' => [
        ['depth' => 12.262, 'name' => 'Kola Borehole', 'label' => 'Kola Borehole, 12 km', 'achievement' => 'earthKola',
            'title' => 'Deeper than anyone in history', 'text' => 'You passed the Kola Superdeep Borehole, the deepest hole people have ever dug.'],
        ['depth' => 35, 'name' => 'the Moho', 'label' => 'Moho, 35 km', 'achievement' => 'earthMantle',
            'title' => 'Through the crust', 'text' => 'The Moho is where the crust ends and the mantle begins.'],
        ['depth' => 150, 'name' => 'diamond country', 'label' => 'Diamonds form, 150 km', 'achievement' => 'earthDiamonds',
            'title' => 'Diamond country', 'text' => 'Carbon is squeezed into diamonds at this depth. Your clicks might turn up a Star Shard down here.'],
        ['depth' => 410, 'name' => 'the transition zone', 'label' => 'Transition zone, 410 km', 'achievement' => 'earthTransition',
            'title' => 'The transition zone', 'text' => 'The pressure packs the rock into new, denser crystals.'],
        ['depth' => 660, 'name' => 'the lower mantle', 'label' => 'Lower mantle, 660 km', 'achievement' => 'earthLowerMantle',
            'title' => 'The lower mantle', 'text' => 'Hot, stiff rock all the way down to the core.'],
        ['depth' => 2700, 'name' => 'the D″ layer', 'label' => 'D″ layer, 2,700 km', 'achievement' => 'earthDLayer',
            'title' => 'The bottom of the mantle', 'text' => 'The D″ layer, where the mantle piles up against the hot core like sand against a wall.'],
        ['depth' => 2890, 'name' => 'the outer core', 'label' => 'Outer core, 2,890 km', 'achievement' => 'earthOuterCore',
            'title' => 'Liquid iron', 'text' => 'You reached the outer core, an ocean of molten iron.'],
        ['depth' => 5000, 'name' => 'the F layer', 'label' => 'F layer, 5,000 km', 'achievement' => 'earthFLayer',
            'title' => 'Almost solid', 'text' => 'The F layer, where the liquid iron slowly freezes onto the inner core.'],
        ['depth' => 5150, 'name' => 'the inner core', 'label' => 'Inner core, 5,150 km', 'achievement' => 'earthInnerCore',
            'title' => 'Solid iron', 'text' => 'The inner core is about as hot as the surface of the Sun.'],
        ['depth' => 5800, 'name' => 'the innermost inner core', 'label' => 'Innermost core, 5,800 km', 'achievement' => 'earthInnermost',
            'title' => 'The heart of the heart', 'text' => 'The innermost inner core, where even the iron crystals line up differently.'],
        ['depth' => 6371, 'name' => 'the centre', 'label' => 'Centre, 6,371 km', 'achievement' => 'earthCentre',
            'title' => 'Journey to the centre', 'text' => 'You reached the centre of the Earth.'],
    ],
    'moon' => [
        ['depth' => 0.003, 'name' => 'the Apollo drills', 'label' => 'Apollo drills, 3 m', 'achievement' => 'moonApollo',
            'title' => 'Further than Apollo', 'text' => 'The Apollo astronauts drilled about 3 metres into the Moon. You just went further.'],
        ['depth' => 40, 'name' => 'the lunar mantle', 'label' => 'Mantle, 40 km', 'achievement' => 'moonMantle',
            'title' => 'Through the thick crust', 'text' => 'The Moon\'s crust is thick and hard. You are through it.'],
        ['depth' => 700, 'name' => 'the deep moonquakes', 'label' => 'Deep moonquakes, 700 km', 'achievement' => 'moonQuakes',
            'title' => 'Moonquake country', 'text' => 'Deep moonquakes start here and go down to about 1,200 km, set off by Earth\'s pull.'],
        ['depth' => 1250, 'name' => 'the partial melt', 'label' => 'Partial melt, 1,250 km', 'achievement' => 'moonMelt',
            'title' => 'Soft rock', 'text' => 'A layer of partly molten rock wraps around the Moon\'s core.'],
        ['depth' => 1400, 'name' => 'the outer core', 'label' => 'Outer core, 1,400 km', 'achievement' => 'moonOuterCore',
            'title' => 'A small iron core', 'text' => 'The Moon\'s liquid outer core is tiny, but it is iron all the same.'],
        ['depth' => 1500, 'name' => 'the inner core', 'label' => 'Inner core, 1,500 km', 'achievement' => 'moonInnerCore',
            'title' => 'Solid at last', 'text' => 'The solid inner core, less than 500 km across.'],
        ['depth' => 1737, 'name' => 'the centre', 'label' => 'Centre, 1,737 km', 'achievement' => 'moonCentre',
            'title' => 'The heart of the Moon', 'text' => 'You reached the centre of the Moon.'],
    ],
    'mars' => [
        ['depth' => 0.0004, 'name' => 'InSight\'s mole', 'label' => 'InSight\'s mole, 40 cm', 'achievement' => 'marsInsight',
            'title' => 'Deeper than InSight', 'text' => 'NASA\'s InSight lander tried to hammer a heat probe 5 metres into Mars. It got stuck at about 40 cm. You didn\'t.'],
        ['depth' => 7, 'name' => 'Valles Marineris\'s floor', 'label' => 'Valles Marineris, 7 km', 'achievement' => 'marsValles',
            'title' => 'The Grand Canyon of Mars', 'text' => 'Valles Marineris is up to 7 km deep, four times the Grand Canyon. You are as deep as its floor.'],
        ['depth' => 11.5, 'name' => 'the hidden water', 'label' => 'Hidden water, 11.5 km', 'achievement' => 'marsWater',
            'title' => 'Water, at last', 'text' => 'InSight\'s marsquakes hint at liquid water in the rock from about 11.5 to 20 km down.'],
        ['depth' => 50, 'name' => 'the Martian mantle', 'label' => 'Mantle, 50 km', 'achievement' => 'marsMantle',
            'title' => 'Through the crust', 'text' => 'Mars\'s crust is 24 to 72 km thick. Here, you are through it.'],
        ['depth' => 1550, 'name' => 'the molten layer', 'label' => 'Molten layer, 1,550 km', 'achievement' => 'marsMolten',
            'title' => 'A blanket of magma', 'text' => 'A layer of molten rock about 150 km thick wraps around Mars\'s core.'],
        ['depth' => 1700, 'name' => 'the core', 'label' => 'Core, 1,700 km', 'achievement' => 'marsCore',
            'title' => 'Liquid iron', 'text' => 'Mars\'s core is liquid iron, with a lot of sulphur and other light elements in it.'],
        ['depth' => 2780, 'name' => 'maybe a solid inner core', 'label' => 'Inner core?, 2,780 km', 'achievement' => 'marsInner',
            'title' => 'Maybe solid', 'text' => 'A 2025 study says Mars has a solid inner core about 1,200 km across. Not everyone agrees. Now you can tell them.'],
        ['depth' => 3390, 'name' => 'the centre', 'label' => 'Centre, 3,390 km', 'achievement' => 'marsCentre',
            'title' => 'The heart of Mars', 'text' => 'You reached the centre of Mars.'],
    ],
];

const HBHUB_MINER_LAYER_PERKS = [
    'bedrockSurvey' => ['name' => 'Bedrock Survey', 'type' => 'currency', 'value' => 0.25,
        'text' => 'Every km dug gives 25% more Geology. Turns out the good rock is under the bad rock.'],
    'mantleConvection' => ['name' => 'Mantle Convection', 'type' => 'awayDig', 'times' => 2,
        'text' => 'Earth is dug twice as fast while you\'re away. The mantle moves by itself, if you wait long enough.'],
    'geomagnetic' => ['name' => 'Geomagnetic Field', 'type' => 'cometStay', 'value' => 3000,
        'text' => 'Comets stay on screen 3 seconds longer. The magnetic field pulls them in a bit.'],
    // 'knowledge': Human Knowledge it adds (hbHubMinerMilkyStat()). Everyone reaches the centre with about 4.18e8 (the
    // Geology of every km, the same for all players), so 6e8 takes them past 1e9: Knowledge Level 9, where the Moon opens.
    'coreSample' => ['name' => 'Core Sample', 'type' => 'strangeGain', 'value' => 0.1, 'knowledge' => 6e8,
        'text' => 'Big Rips give 10% more Strange Matter, and you learn 600 million Human Knowledge from it. A piece of the centre of the Earth, on your desk.'],
    // The Moon's
    'lunarSurvey' => ['name' => 'Lunar Survey', 'type' => 'currency', 'value' => 0.25,
        'text' => 'Every km dug gives 25% more of every planet\'s currency. Moon rock is worth more than it looks.'],
    'deepMoonquakes' => ['name' => 'Deep Moonquakes', 'type' => 'cometStay', 'value' => 2000,
        'text' => 'Comets stay on screen 2 seconds longer. The Moon rings like a bell, and the comets stop to listen.'],
    'lowGravityHaul' => ['name' => 'Low-Gravity Haul', 'type' => 'awayDig', 'times' => 1.5,
        'text' => 'The planets are dug 50% faster while you\'re away. Everything weighs a sixth here, the rock too.'],
    'tidalLock' => ['name' => 'Tidal Lock', 'type' => 'strangeGain', 'value' => 0.1,
        'text' => 'Big Rips give 10% more Strange Matter. The Moon always shows Earth the same face, and now so do you.'],
    // 'knowledge': like Core Sample's, sized so the Moon's centre takes a player to the next planet's level
    'lunarCore' => ['name' => 'Lunar Core Sample', 'type' => 'strangeGain', 'value' => 0.1, 'knowledge' => 9.5e11,
        'text' => 'Big Rips give 10% more Strange Matter, and you learn 950 billion Human Knowledge from it. It fits in a jam jar.'],
    // Mars's
    'areoSurvey' => ['name' => 'Areology Survey', 'type' => 'currency', 'value' => 0.25,
        'text' => 'Every km dug gives 25% more of every planet\'s currency. Red rock, rich rock.'],
    'magmaBlanket' => ['name' => 'Magma Blanket', 'type' => 'awayDig', 'times' => 1.5,
        'text' => 'The planets are dug 50% faster while you\'re away. The magma keeps the drills warm overnight.'],
    'ironDust' => ['name' => 'Iron Dust', 'type' => 'cometStay', 'value' => 2000,
        'text' => 'Comets stay on screen 2 seconds longer. Their tails pick up the rust.'],
    'marsCoreSample' => ['name' => 'Martian Core Sample', 'type' => 'strangeGain', 'value' => 0.1,
        'text' => 'Big Rips give 10% more Strange Matter. It\'s red all the way through.'],
];

// The atom: each planet opens an electron shell around the nucleus (the Milky Way), and each electron is a perk bought
// once. 'planet' is its shell's planet, 'cost' the currencies it costs (planet => amount: its own shell's and, from shell 2
// on, Geology too; every planet's currency keeps coming after its centre through its boreholes). 'type' and 'value' as HBHUB_MINER_LAYER_PERKS, plus dig (planets are dug 'value'
// faster, 0.25 = +25%; with a 'target' planet, only that planet), boreholeDig (each borehole finished makes digging
// 'value' more faster, on top of HBHUB_MINER_BOREHOLE_DIG), knowledge (Human Knowledge counts 'value' more) and storm
// (dust storms are 'value' shorter, 0.1 = 10%, hbHubMinerStormMs()). 'excite': whether it
// can be raised in energy levels (HBHUB_MINER_EXCITE_STEP each); the ones that only switch something on can't. A shell
// holds 2n² of them at most.
const HBHUB_MINER_ELECTRONS = [
    'earthStrange' => ['name' => 'Strange Electron', 'planet' => 'earth', 'type' => 'strangeGain', 'value' => 0.1, 'excite' => true,
        'cost' => ['earth' => 4000], 'text' => 'Big Rips give 10% more Strange Matter. It spins the other way, which is strange even for an electron.'],
    'earthDig' => ['name' => 'Digging Electron', 'planet' => 'earth', 'type' => 'dig', 'target' => 'earth', 'value' => 0.25, 'excite' => true,
        'cost' => ['earth' => 1500], 'text' => 'Earth is dug 25% faster. It never sits still anyway, so it might as well dig.'],
    // Shell 2, the Moon's: Selenology and Geology each
    'moonDig' => ['name' => 'Lunar Electron', 'planet' => 'moon', 'type' => 'dig', 'target' => 'moon', 'value' => 0.25, 'excite' => true,
        'cost' => ['moon' => 2e8, 'earth' => 2e6], 'text' => 'The Moon is dug 25% faster. It orbits the nucleus the way the Moon orbits Earth: smugly.'],
    'moonEarthDig' => ['name' => 'Tidal Electron', 'planet' => 'moon', 'type' => 'dig', 'target' => 'earth', 'value' => 0.25, 'excite' => true,
        'cost' => ['moon' => 5e8, 'earth' => 5e6], 'text' => 'Earth is dug 25% faster. The Moon pulls on Earth\'s tides, and now on its drills.'],
    'moonCurrency' => ['name' => 'Regolith Electron', 'planet' => 'moon', 'type' => 'currency', 'value' => 0.2, 'excite' => true,
        'cost' => ['moon' => 1e9, 'earth' => 1e7], 'text' => 'Every km dug gives 20% more of every planet\'s currency.'],
    'moonStrange' => ['name' => 'Far Side Electron', 'planet' => 'moon', 'type' => 'strangeGain', 'value' => 0.1, 'excite' => true,
        'cost' => ['moon' => 3e9, 'earth' => 2e7], 'text' => 'Big Rips give 10% more Strange Matter. Nobody has seen its other side.'],
    'moonComet' => ['name' => 'Earthshine Electron', 'planet' => 'moon', 'type' => 'cometStay', 'value' => 2000, 'excite' => false,
        'cost' => ['moon' => 5e9, 'earth' => 3e7], 'text' => 'Comets stay on screen 2 seconds longer. They like the light.'],
    'moonAway' => ['name' => 'Dark Side Electron', 'planet' => 'moon', 'type' => 'awayDig', 'value' => 0.5, 'excite' => true,
        'cost' => ['moon' => 1e10, 'earth' => 5e7], 'text' => 'While you\'re away, the drills dig an eighth more of their full speed. It does its best work unseen.'],
    'moonBorehole' => ['name' => 'Echo Electron', 'planet' => 'moon', 'type' => 'boreholeDig', 'value' => 0.01, 'excite' => true,
        'cost' => ['moon' => 2e10, 'earth' => 1e8], 'text' => 'Each borehole finished makes digging 1% faster on top of its 5%.'],
    'moonKnowledge' => ['name' => 'Library Electron', 'planet' => 'moon', 'type' => 'knowledge', 'value' => 0.1, 'excite' => true,
        'cost' => ['moon' => 5e10, 'earth' => 2e8], 'text' => 'Human Knowledge counts 10% more. It has read everything twice.'],
    // Shell 3, Mars's: Areology and Geology each
    'marsDig' => ['name' => 'Red Electron', 'planet' => 'mars', 'type' => 'dig', 'target' => 'mars', 'value' => 0.25, 'excite' => true,
        'cost' => ['mars' => 5e10, 'earth' => 3e6], 'text' => 'Mars is dug 25% faster. It glows a little rusty.'],
    'marsEarthDig' => ['name' => 'Phobos Electron', 'planet' => 'mars', 'type' => 'dig', 'target' => 'earth', 'value' => 0.25, 'excite' => true,
        'cost' => ['mars' => 7e10, 'earth' => 3.5e6], 'text' => 'Earth is dug 25% faster. It circles as close as Phobos does, and as fast.'],
    'marsCurrency' => ['name' => 'Hematite Electron', 'planet' => 'mars', 'type' => 'currency', 'value' => 0.2, 'excite' => true,
        'cost' => ['mars' => 1e11, 'earth' => 4e6], 'text' => 'Every km dug gives 20% more of every planet\'s currency. Rust, but valuable rust.'],
    'marsStorm' => ['name' => 'Calm Air Electron', 'planet' => 'mars', 'type' => 'storm', 'value' => 0.1, 'excite' => true,
        'cost' => ['mars' => 1.5e11, 'earth' => 5e6], 'text' => 'Dust storms on Mars are 10% shorter. It hums, and the wind listens.'],
    'marsStrange' => ['name' => 'Deimos Electron', 'planet' => 'mars', 'type' => 'strangeGain', 'value' => 0.1, 'excite' => true,
        'cost' => ['mars' => 2e11, 'earth' => 6e6], 'text' => 'Big Rips give 10% more Strange Matter. Deimos means dread, which is a strange name for a moon.'],
    'marsComet' => ['name' => 'Dust Devil Electron', 'planet' => 'mars', 'type' => 'cometStay', 'value' => 2000, 'excite' => false,
        'cost' => ['mars' => 3e11, 'earth' => 7e6], 'text' => 'Comets stay on screen 2 seconds longer. It spins them round a bit first.'],
    'marsAway' => ['name' => 'Night Sol Electron', 'planet' => 'mars', 'type' => 'awayDig', 'value' => 0.5, 'excite' => true,
        'cost' => ['mars' => 4.5e11, 'earth' => 8.5e6], 'text' => 'While you\'re away, the drills dig an eighth more of their full speed. A Martian night is 40 minutes longer.'],
    'marsBorehole' => ['name' => 'Tharsis Electron', 'planet' => 'mars', 'type' => 'boreholeDig', 'value' => 0.01, 'excite' => true,
        'cost' => ['mars' => 6.5e11, 'earth' => 1e7], 'text' => 'Each borehole finished makes digging 1% faster on top of its 5%. It knows a thing or two about volcanoes.'],
    'marsKnowledge' => ['name' => 'Curiosity Electron', 'planet' => 'mars', 'type' => 'knowledge', 'value' => 0.1, 'excite' => true,
        'cost' => ['mars' => 9e11, 'earth' => 1.2e7], 'text' => 'Human Knowledge counts 10% more. It sings itself happy birthday every year.'],
    'marsDig2' => ['name' => 'Olympus Electron', 'planet' => 'mars', 'type' => 'dig', 'target' => 'mars', 'value' => 0.15, 'excite' => true,
        'cost' => ['mars' => 1.3e12, 'earth' => 1.5e7], 'text' => 'Mars is dug 15% faster. It looks down on the other electrons, from 22 km up.'],
    'marsEarthDig2' => ['name' => 'Valles Electron', 'planet' => 'mars', 'type' => 'dig', 'target' => 'earth', 'value' => 0.15, 'excite' => true,
        'cost' => ['mars' => 2e12, 'earth' => 1.8e7], 'text' => 'Earth is dug 15% faster. It splits the difference.'],
    'marsCurrency2' => ['name' => 'Jezero Electron', 'planet' => 'mars', 'type' => 'currency', 'value' => 0.1, 'excite' => true,
        'cost' => ['mars' => 2.8e12, 'earth' => 2e7], 'text' => 'Every km dug gives 10% more of every planet\'s currency. Found in an old river delta.'],
    'marsStorm2' => ['name' => 'Elysium Electron', 'planet' => 'mars', 'type' => 'storm', 'value' => 0.1, 'excite' => true,
        'cost' => ['mars' => 4e12, 'earth' => 2.5e7], 'text' => 'Dust storms on Mars are 10% shorter. Paradise, as long as the wind stays down.'],
    'marsStrange2' => ['name' => 'Hellas Electron', 'planet' => 'mars', 'type' => 'strangeGain', 'value' => 0.05, 'excite' => true,
        'cost' => ['mars' => 6e12, 'earth' => 3e7], 'text' => 'Big Rips give 5% more Strange Matter. It comes from the deepest crater on Mars.'],
    'marsAway2' => ['name' => 'Utopia Electron', 'planet' => 'mars', 'type' => 'awayDig', 'value' => 0.25, 'excite' => true,
        'cost' => ['mars' => 8e12, 'earth' => 3.5e7], 'text' => 'While you\'re away, the drills dig a sixteenth more of their full speed. Utopia is a real place on Mars.'],
    'marsBorehole2' => ['name' => 'Arsia Electron', 'planet' => 'mars', 'type' => 'boreholeDig', 'value' => 0.005, 'excite' => true,
        'cost' => ['mars' => 1.2e13, 'earth' => 4e7], 'text' => 'Each borehole finished makes digging 0.5% faster again.'],
    'marsKnowledge2' => ['name' => 'Gale Electron', 'planet' => 'mars', 'type' => 'knowledge', 'value' => 0.05, 'excite' => true,
        'cost' => ['mars' => 1.7e13, 'earth' => 5e7], 'text' => 'Human Knowledge counts 5% more. It reads the layers of a crater like pages.'],
    'marsAll' => ['name' => 'Perseverance Electron', 'planet' => 'mars', 'type' => 'dig', 'value' => 0.1, 'excite' => true,
        'cost' => ['mars' => 2.5e13, 'earth' => 6e7], 'text' => 'Every planet is dug 10% faster. It never gives up, which is the point.'],
];

/**
 * Every upgrade bought with ore, by id: the buildings' own six each (type 'building', ids like drone1 to drone6),
 * then the others, sorted by cost. Each has name, icon, cost, type, text, need, and whatever its type uses.
 */
function hbHubMinerUpgrades(): array
{
    static $upgrades = null;
    if ($upgrades !== null) {
        return $upgrades;
    }

    $upgrades = [];
    foreach (HBHUB_MINER_BUILDINGS as $buildingId => $building) {
        foreach ($building['upgrades'] as $index => $name) {
            $cost = $building['cost'] * ($building['growth'] ?? HBHUB_MINER_COST_GROWTH) ** HBHUB_MINER_BUILDING_UPGRADE_AT[$index]
                * HBHUB_MINER_BUILDING_UPGRADE_COST[$index];
            $upgrades[$buildingId . ($index + 1)] = [
                'name' => $name,
                'icon' => $building['icon'],
                'cost' => (float) sprintf('%.1e', $cost), // two digits, as a number that prints neatly
                'type' => 'building',
                'building' => $buildingId,
                'need' => ['owned' => [$buildingId => HBHUB_MINER_BUILDING_UPGRADE_AT[$index]]],
                'text' => $building['plural'] . ' mine twice as much. ' . $building['jokes'][$index],
            ];
        }
    }
    foreach (HBHUB_MINER_OTHER_UPGRADES as $id => $upgrade) {
        $upgrade['need'] ??= ['ore' => $upgrade['cost'] / 2];
        $upgrades[$id] = $upgrade;
    }
    uasort($upgrades, static fn (array $a, array $b): int => $a['cost'] <=> $b['cost']);
    return $upgrades;
}

/**
 * A number for a skill's text: "twice" for 2 (with $twice), words past a million ("1 trillion"), otherwise with as few
 * decimals as it needs ("2.5", "1,000").
 */
function hbHubMinerSkillNumber(float $number, bool $twice = false): string
{
    if ($twice && $number == 2) {
        return 'twice';
    }
    foreach ([[1e12, 'trillion'], [1e9, 'billion'], [1e6, 'million']] as [$size, $word]) {
        if ($number >= $size) {
            return hbHubMinerSkillNumber($number / $size) . ' ' . $word;
        }
    }
    return rtrim(rtrim(number_format($number, 2), '0'), '.');
}

/**
 * What a skill does, in words, made from its numbers so the text can't say something else than the rules do (a skill
 * with its own 'text' has that instead).
 */
function hbHubMinerSkillText(array $skill): string
{
    if (isset($skill['text'])) {
        return $skill['text'];
    }
    $times = (float) ($skill['times'] ?? 1);
    $value = (float) ($skill['value'] ?? 0);
    $timesText = hbHubMinerSkillNumber($times, true) . ($times == 2 ? '' : ' times');
    $percent = hbHubMinerSkillNumber($value * 100) . '%';
    $less = hbHubMinerSkillNumber((1 - $times) * 100) . '%';
    $range = isset($skill['buildings']) ? HBHUB_MINER_BUILDINGS[$skill['buildings'][0]]['plural']
        . (count($skill['buildings']) > 1 ? ' to ' . HBHUB_MINER_BUILDINGS[$skill['buildings'][count($skill['buildings']) - 1]]['plural'] : '') : '';

    return match ($skill['type']) {
        'production' => 'Everything mines ' . $timesText . ' as much.',
        'buildings' => 'Everything from ' . $range . ' mines ' . $timesText . ' as much.',
        'perSkill' => 'Everything mines ' . $percent . ' more for every skill you\'ve learned.',
        'perWarp' => 'Everything mines ' . $percent . ' more for every Warp Jump you\'ve ever made.',
        'perCrunch' => 'Everything mines ' . $percent . ' more for every Big Crunch you\'ve ever made.',
        'owned' => 'Everything mines ' . $percent . ' more for every building you own.',
        'buildingUpgrade' => 'A building\'s own upgrades make it mine ' . hbHubMinerSkillNumber(2 * $times) . ' times as much instead of twice.',
        'crew' => 'The Space Pickaxe Guys\' crew upgrades are ' . $timesText . ' as strong.',
        'cost' => 'Buildings cost ' . $less . ' less.',
        'upgradeCost' => 'Upgrades cost ' . $less . ' less ore.',
        'start' => 'Start every run with ' . $skill['count'] . ' of everything from ' . $range . '.',
        'startOre' => 'Start every run with ' . hbHubMinerSkillNumber($value) . ' ore.',
        'click' => 'Clicks mine ' . $timesText . ' as much (before the share of your ore per second).',
        'clickShare' => 'Each click also mines ' . $percent . ' of your ore per second.',
        'critPower' => 'Critical clicks mine ' . hbHubMinerSkillNumber(HBHUB_MINER_CRIT_MULTIPLIER * $times) . ' times as much instead of '
            . HBHUB_MINER_CRIT_MULTIPLIER . '.',
        'auto' => 'Clicks the asteroid ' . hbHubMinerSkillNumber($value) . ' more times a second for you.',
        'cometWait' => 'The wait between comets is ' . $less . ' shorter.',
        'cometStay' => 'Comets stay on screen ' . $timesText . ' as long.',
        'cometPower' => 'Comet effects are ' . $timesText . ' as strong.',
        'cometLength' => 'Comet effects last ' . $timesText . ' as long.',
        'luckyOre' => 'Lucky comets give ' . $timesText . ' as much ore.',
        'darkGain' => 'Warp Jumps give ' . $timesText . ' as much Dark Matter.',
        'antiGain' => 'Big Crunches give ' . $timesText . ' as much Antimatter.',
        'strangeGain' => 'Big Rips give ' . $timesText . ' as much Strange Matter.',
        'darkBonus' => 'Every Dark Matter you\'ve earned makes everything mine another ' . $percent . ' faster.',
        'antiBonus' => 'Every Antimatter you\'ve earned adds another ' . $percent . ' to production (and so more Dark Matter from Warp Jumps).',
        'crunchDark' => 'Big Crunches can be done after ' . hbHubMinerSkillNumber(HBHUB_MINER_CRUNCH_DARK * $times) . ' Dark Matter instead of '
            . hbHubMinerSkillNumber(HBHUB_MINER_CRUNCH_DARK) . '.',
        'offline' => 'Earn ' . $timesText . ' as much while you\'re away.',
        default => '',
    };
}

/**
 * The skill tree (HBHUB_MINER_SKILLS), each with its 'text'.
 */
function hbHubMinerSkills(): array
{
    static $skills = null;
    if ($skills === null) {
        $skills = array_map(static fn (array $skill): array => ['text' => hbHubMinerSkillText($skill)] + $skill, HBHUB_MINER_SKILLS);
    }
    return $skills;
}

/**
 * Everything the script needs to play by the same rules: the data above and the numbers, as JSON for data-config.
 */
function hbHubMinerConfig(): array
{
    return [
        'buildings' => HBHUB_MINER_BUILDINGS,
        'upgrades' => hbHubMinerUpgrades(),
        'darkUpgrades' => HBHUB_MINER_DARK_UPGRADES,
        'antiUpgrades' => HBHUB_MINER_ANTI_UPGRADES,
        'skills' => hbHubMinerSkills(),
        'skillNeutral' => HBHUB_MINER_SKILL_NEUTRAL,
        'achievements' => HBHUB_MINER_ACHIEVEMENTS,
        'comets' => HBHUB_MINER_COMETS,
        'clickTypes' => HBHUB_MINER_CLICK_TYPES,
        'eternalTypes' => HBHUB_MINER_ETERNAL_TYPES,
        'saveSeconds' => HBHUB_MINER_SAVE_SECONDS,
        'onlineMs' => HBHUB_MINER_ONLINE_MS,
        'offlineRate' => HBHUB_MINER_OFFLINE_RATE,
        'clicksPerSecond' => HBHUB_MINER_CLICKS_PER_SECOND,
        'autoValue' => HBHUB_MINER_AUTO_VALUE,
        'maxActions' => HBHUB_MINER_MAX_ACTIONS,
        'costGrowth' => HBHUB_MINER_COST_GROWTH,
        'costGrowthPhysics' => HBHUB_MINER_COST_GROWTH_PHYSICS,
        'warpOre' => HBHUB_MINER_WARP_ORE,
        'darkUnit' => HBHUB_MINER_DARK_UNIT,
        'darkBonus' => HBHUB_MINER_DARK_BONUS,
        'darkBonusReactor' => HBHUB_MINER_DARK_BONUS_REACTOR,
        'crunchDark' => HBHUB_MINER_CRUNCH_DARK,
        'antiUnit' => HBHUB_MINER_ANTI_UNIT,
        'antiBonus' => HBHUB_MINER_ANTI_BONUS,
        'antiBonusReactor' => HBHUB_MINER_ANTI_BONUS_REACTOR,
        'antiClickShare' => HBHUB_MINER_ANTI_CLICK_SHARE,
        'negativePrices' => HBHUB_MINER_NEGATIVE_PRICES,
        'ripAnti' => HBHUB_MINER_RIP_ANTI,
        'strangeUnit' => HBHUB_MINER_STRANGE_UNIT,
        'strangeSteps' => HBHUB_MINER_STRANGE_STEPS,
        'strangeBase' => HBHUB_MINER_STRANGE_BASE,
        'strangeSoftcap' => HBHUB_MINER_STRANGE_SOFTCAP,
        'bounceGoals' => HBHUB_MINER_BOUNCE_GOALS,
        'bounceBonus' => HBHUB_MINER_BOUNCE_BONUS,
        'bounceBonusMax' => HBHUB_MINER_BOUNCE_BONUS_MAX,
        'bounceSoftcap' => HBHUB_MINER_BOUNCE_SOFTCAP,
        'bounceSoftcapWide' => HBHUB_MINER_BOUNCE_SOFTCAP_WIDE,
        'bouncePoints' => HBHUB_MINER_BOUNCE_POINTS,
        'bounceReferenceMs' => HBHUB_MINER_BOUNCE_REFERENCE_MS,
        'bounceFastestMs' => HBHUB_MINER_BOUNCE_FASTEST_MS,
        'bounceKeep' => HBHUB_MINER_BOUNCE_KEEP,
        'bounceExcessRate' => HBHUB_MINER_BOUNCE_EXCESS_RATE,
        'bounceDeepMax' => HBHUB_MINER_BOUNCE_DEEP_MAX,
        'bounceDeepBase' => HBHUB_MINER_BOUNCE_DEEP_BASE,
        'bounceDeepStep' => HBHUB_MINER_BOUNCE_DEEP_STEP,
        'bounceKnowledge' => HBHUB_MINER_BOUNCE_KNOWLEDGE,
        'bounceHeadStart' => HBHUB_MINER_BOUNCE_HEAD_START,
        'bounceHeadStartKinds' => HBHUB_MINER_BOUNCE_HEAD_START_KINDS,
        'bounceCometWait' => HBHUB_MINER_BOUNCE_COMET_WAIT,
        'bounceLearner' => HBHUB_MINER_BOUNCE_LEARNER,
        'bounceFree' => HBHUB_MINER_BOUNCE_FREE,
        'bounceNodes' => HBHUB_MINER_BOUNCE_NODES,
        'diamondPityStep' => HBHUB_MINER_DIAMOND_PITY_STEP,
        'diamondPityMax' => HBHUB_MINER_DIAMOND_PITY_MAX,
        'clearedStrangeIron' => HBHUB_MINER_CLEARED_STRANGE_IRON,
        'clearedStrangeTier3' => HBHUB_MINER_CLEARED_STRANGE_TIER3,
        'clearedGoal' => HBHUB_MINER_CLEARED_GOAL,
        'clearedDigClicks' => HBHUB_MINER_CLEARED_DIG_CLICKS,
        'clearedExcite' => HBHUB_MINER_CLEARED_EXCITE,
        'clearedCurrency' => HBHUB_MINER_CLEARED_CURRENCY,
        'clearedPityMax' => HBHUB_MINER_CLEARED_PITY_MAX,
        'echoSoftcap' => HBHUB_MINER_ECHO_SOFTCAP,
        'echoPoints' => HBHUB_MINER_ECHO_POINTS,
        'echoSlowFloor' => HBHUB_MINER_ECHO_SLOW_FLOOR,
        'echoSlowHours' => HBHUB_MINER_ECHO_SLOW_HOURS,
        'echoRecoil' => HBHUB_MINER_ECHO_RECOIL,
        'milkyWayCost' => HBHUB_MINER_MILKY_WAY_COST,
        'earthClickKm' => HBHUB_MINER_EARTH_CLICK_KM,
        'landmarks' => HBHUB_MINER_LANDMARKS,
        'digShardFrom' => HBHUB_MINER_DIG_SHARD_FROM,
        'digShardTo' => HBHUB_MINER_DIG_SHARD_TO,
        'digShardChance' => HBHUB_MINER_DIG_SHARD_CHANCE,
        'digOreDivisor' => HBHUB_MINER_DIG_ORE_DIVISOR,
        'knowledgeBase' => HBHUB_MINER_KNOWLEDGE_BASE,
        'knowledgeDig' => HBHUB_MINER_KNOWLEDGE_DIG,
        'planetUnlocks' => HBHUB_MINER_PLANET_UNLOCKS,
        'milkyCrunchStep' => HBHUB_MINER_MILKY_CRUNCH_STEP,
        'milkyCrunchCapAt' => HBHUB_MINER_MILKY_CRUNCH_CAP_AT,
        'milkyWarpStep' => HBHUB_MINER_MILKY_WARP_STEP,
        'milkyWarpCapAt' => HBHUB_MINER_MILKY_WARP_CAP_AT,
        'boreholeDig' => HBHUB_MINER_BOREHOLE_DIG,
        'boreholeCap' => HBHUB_MINER_BOREHOLE_CAP,
        'boreholeSoft' => HBHUB_MINER_BOREHOLE_SOFT,
        'boreholeSoftRatio' => HBHUB_MINER_BOREHOLE_SOFT_RATIO,
        'ultimateDig' => HBHUB_MINER_ULTIMATE_DIG,
        'stormEvery' => HBHUB_MINER_STORM_EVERY,
        'stormMs' => HBHUB_MINER_STORM_MS,
        'drillAway' => HBHUB_MINER_DRILL_AWAY,
        'planets' => HBHUB_MINER_PLANETS,
        'layerPerks' => HBHUB_MINER_LAYER_PERKS,
        'electrons' => HBHUB_MINER_ELECTRONS,
        'drillGrowth' => HBHUB_MINER_DRILL_GROWTH,
        'drillCap' => HBHUB_MINER_DRILL_CAP,
        'treeCost' => HBHUB_MINER_TREE_COST,
        'treeTier' => HBHUB_MINER_TREE_TIER,
        'treeRows' => HBHUB_MINER_TREE_ROWS,
        'drillTree' => HBHUB_MINER_DRILL_TREE,
        'drillAbilities' => HBHUB_MINER_DRILL_ABILITIES,
        'exciteStep' => HBHUB_MINER_EXCITE_STEP,
        'exciteCost' => HBHUB_MINER_EXCITE_COST,
        'excitePerPlanet' => HBHUB_MINER_EXCITE_PER_PLANET,
        'leftoverOre' => HBHUB_MINER_LEFTOVER_ORE,
        'darkPickaxe' => HBHUB_MINER_DARK_PICKAXE,
        'cometWaitMs' => HBHUB_MINER_COMET_WAIT_MS,
        'cometStayMs' => HBHUB_MINER_COMET_STAY_MS,
        'diamondChance' => HBHUB_MINER_DIAMOND_CHANCE,
        'critChance' => HBHUB_MINER_CRIT_CHANCE,
        'critMultiplier' => HBHUB_MINER_CRIT_MULTIPLIER,
        'luckySeconds' => HBHUB_MINER_LUCKY_SECONDS,
        'headStart' => HBHUB_MINER_HEAD_START,
        'buildingUpgradeAt' => HBHUB_MINER_BUILDING_UPGRADE_AT,
        'engineStages' => HBHUB_MINER_ENGINE_STAGES, // the script adds Build #3's on (allEngineStages() there)
        'engines' => HBHUB_MINER_ENGINES,
        'buildStages' => HBHUB_MINER_BUILD_STAGES,
        'buildCostFirst' => HBHUB_MINER_BUILD_COST_FIRST,
        'buildCostStep' => HBHUB_MINER_BUILD_COST_STEP,
        'engineNeutral' => HBHUB_MINER_ENGINE_NEUTRAL,
        'engineStageTotal' => HBHUB_MINER_ENGINE_STAGE_TOTAL,
        'engineOrePart' => HBHUB_MINER_ENGINE_ORE_PART,
        'engineOreParts' => HBHUB_MINER_ENGINE_ORE_PARTS,
        'engineStrangePart' => HBHUB_MINER_ENGINE_STRANGE_PART,
        'engineStrange' => HBHUB_MINER_ENGINE_STRANGE,
        'dayMs' => HBHUB_MINER_DAY_MS,
        'shifts' => HBHUB_MINER_SHIFTS,
        'shiftCount' => HBHUB_MINER_SHIFT_COUNT,
        'shiftParts' => HBHUB_MINER_SHIFT_PARTS,
        'shiftPartsHard' => HBHUB_MINER_SHIFT_PARTS_HARD,
        'shiftBonus' => HBHUB_MINER_SHIFT_BONUS,
        'shiftFastMs' => HBHUB_MINER_SHIFT_FAST_MS,
        'shiftQuickMs' => HBHUB_MINER_SHIFT_QUICK_MS,
        'sourceShift' => HBHUB_MINER_ENGINE_SOURCE_SHIFT,
        'sourceOre' => HBHUB_MINER_ENGINE_SOURCE_ORE,
        'sourceStrange' => HBHUB_MINER_ENGINE_SOURCE_STRANGE,
        'sourceAnomaly' => HBHUB_MINER_ENGINE_SOURCE_ANOMALY,
        'anomalies' => HBHUB_MINER_ANOMALIES,
        'anomalyTiers' => HBHUB_MINER_ANOMALY_TIERS,
        'anomalyStrange' => HBHUB_MINER_ANOMALY_STRANGE,
        'anomalyRepeat' => HBHUB_MINER_ANOMALY_REPEAT,
        'anomalyBestMargin' => HBHUB_MINER_ANOMALY_BEST_MARGIN,
        'anomalyLevelGoal' => HBHUB_MINER_ANOMALY_LEVEL_GOAL,
        'anomalyLevelParts' => HBHUB_MINER_ANOMALY_LEVEL_PARTS,
        'anomalyLevelMax' => HBHUB_MINER_ANOMALY_LEVEL_MAX,
        'anomalySavedMax' => HBHUB_MINER_ANOMALY_SAVED_MAX,
        'inflationGrowth' => HBHUB_MINER_INFLATION_GROWTH,
        'entropyMs' => HBHUB_MINER_ENTROPY_MS,
        'entropySteps' => HBHUB_MINER_ENTROPY_STEPS,
        'minimalistMax' => HBHUB_MINER_MINIMALIST_MAX,
        'lightMs' => HBHUB_MINER_LIGHT_MS,
        'engineOreShare' => HBHUB_MINER_ENGINE_ORE_SHARE,
        'engineOreQuarters' => HBHUB_MINER_ENGINE_ORE_QUARTERS,
        'engineCountdownMs' => HBHUB_MINER_ENGINE_COUNTDOWN_MS,
        'engineDrain' => HBHUB_MINER_ENGINE_DRAIN,
        'ignitionMs' => HBHUB_MINER_IGNITION_MS,
        'ignitionTimes' => HBHUB_MINER_IGNITION_TIMES,
        'anomalyStackTier' => HBHUB_MINER_ANOMALY_STACK_TIER,
        'anomalyClashes' => HBHUB_MINER_ANOMALY_CLASHES,
        'weeklyClashFrom' => HBHUB_MINER_WEEKLY_CLASH_FROM,
        'anomalyStack' => HBHUB_MINER_ANOMALY_STACK,
        'anomalyWeekly' => HBHUB_MINER_ANOMALY_WEEKLY,
        'afterglowTimes' => HBHUB_MINER_AFTERGLOW_TIMES,
        'afterglowMax' => HBHUB_MINER_AFTERGLOW_MAX_MS,
        'weekMs' => HBHUB_MINER_WEEK_MS,
        'weeklySizes' => HBHUB_MINER_WEEKLY_SIZES,
        'weeklyLeftOut' => HBHUB_MINER_WEEKLY_LEFT_OUT,
        'anomalyFresh' => HBHUB_MINER_ANOMALY_FRESH,
        'handsShare' => HBHUB_MINER_HANDS_SHARE,
        'gauntletStart' => HBHUB_MINER_GAUNTLET_START,
        'gauntletEntropyMs' => HBHUB_MINER_GAUNTLET_ENTROPY_MS,
        'gauntletEntropySteps' => HBHUB_MINER_GAUNTLET_ENTROPY_STEPS,
        'lightHourMs' => HBHUB_MINER_LIGHT_HOUR_MS,
        'skins' => HBHUB_MINER_SKINS,
        'backdrops' => HBHUB_MINER_BACKDROPS,
        'shardSlotMs' => HBHUB_MINER_SHARD_SLOT_MS,
        'shardStayMs' => HBHUB_MINER_SHARD_STAY_MS,
        'shop' => HBHUB_MINER_SHOP,
        'shopBoostMaxMs' => HBHUB_MINER_SHOP_BOOST_MAX_MS,
        'shopOreMin' => HBHUB_MINER_SHOP_ORE_MIN,
    ];
}

/**
 * Where the game's icons are (one <symbol> per icon, see the file), with its last change on the end so a new icon isn't
 * hidden by the 90-day cache. Same-site and without the domain, as <use> only takes icons from the page's own site.
 */
function hbHubMinerIconsUrl(): string
{
    $path = '/assets/images/spaceOreMiner/icons.svg';
    return $path . '?v=' . filemtime($_SERVER['DOCUMENT_ROOT'] . $path);
}

/**
 * One of the game's icons as HTML, for the page (spaceOreMiner.js has its own icon() for the ones it draws). $name is
 * the icon's id in icons.svg, $class is added to miner-icon.
 */
function hbHubMinerIcon(string $name, string $class = ''): string
{
    return '<svg class="miner-icon' . ($class !== '' ? ' ' . htmlspecialchars($class) : '') . '" aria-hidden="true"><use href="'
        . htmlspecialchars(hbHubMinerIconsUrl() . '#' . $name) . '"></use></svg>';
}

/**
 * Now, in Unix milliseconds.
 */
function hbHubMinerNow(): int
{
    return (int) floor(microtime(true) * 1000);
}

// ----- Luck. A small hash of the save's seed, a counter (like the click number) and a salt, so the same click always
// gets the same answer here and in the script. 32-bit maths, done in pieces so PHP's 64-bit numbers don't overflow.

/**
 * $a times $b, keeping the lowest 32 bits (JavaScript's Math.imul, unsigned).
 */
function hbHubMinerImul(int $a, int $b): int
{
    $a &= 0xFFFFFFFF;
    $b &= 0xFFFFFFFF;
    return (($a * ($b & 0xFFFF)) + ((($a * ($b >> 16)) & 0xFFFF) << 16)) & 0xFFFFFFFF;
}

/**
 * A number from 0 up to (not including) 1, always the same for the same seed, counter and salt.
 */
function hbHubMinerRandom(int $seed, int $counter, int $salt): float
{
    $hash = ($seed ^ hbHubMinerImul($counter, 0x9E3779B1) ^ hbHubMinerImul($salt, 0x85EBCA77)) & 0xFFFFFFFF;
    $hash ^= $hash >> 16;
    $hash = hbHubMinerImul($hash, 0x7FEB352D);
    $hash ^= $hash >> 15;
    $hash = hbHubMinerImul($hash, 0x846CA68B);
    $hash ^= $hash >> 16;
    return $hash / 4294967296;
}

// ----- The game

/**
 * A new save, starting now. Times are Unix ms; ore numbers are floats (they get far too big for whole numbers).
 * - ore: to spend. runOre: mined this run (since the last Warp Jump). universeOre: mined in this universe (since the
 *   last Big Crunch, what Dark Matter is worked out from). allOre: mined ever. clickOre: mined by clicking.
 * - buildings: id => how many. upgrades: the ids bought this run. dark: Dark Matter to spend. darkEarned: earned in
 *   this universe (the production bonus). darkUpgrades: bought with it. warps: Warp Jumps made ever. flights: the ones
 *   that at least doubled darkEarned, which are all Frequent Flyer Miles counts. When it counted every jump, holding
 *   W down with a macro (30+ jumps a second, each for 1 Dark Matter) was the best way to play: +1% production per
 *   jump, without end. Doubling each time, there are only so many in a universe however they're made.
 * - antimatter: to spend. antimatterEarned: earned in this multiverse (since the last Big Rip: the bonus, and what
 *   Strange Matter is worked out from). antiUpgrades: bought with it. crunches: Big Crunches made ever.
 * - strange: Strange Matter to spend. strangeEarned: ever earned (the bonus). skills: the skills learned with it, in
 *   the order they were learned. rips: Big Rips made.
 * - clicks, crits, comets (caught), diamonds (Diamond Comets caught): counted ever.
 * - comet: the next or current comet: n (its number, for its luck) and at (when it shows up).
 * - buffs: the comet effects running: the comet's kind => {kind, multiplier, until}. (Older saves keyed them by
 *   'production' or 'click' instead, so nothing goes by the key: see hbHubMinerBuff().)
 * - achievements: the ids done. tick: how far the game has run. started, runStarted: when the save and this run began.
 * - engineStage: how many of the Engines' stages are done, every Engine so far counted (an Engine has
 *   HBHUB_MINER_ENGINE_STAGE_TOTAL), so which perks work (hbHubMinerEngineEffects()) and which Engine is being built
 *   (hbHubMinerEngineNumber()).
 *   engineOpen: whether the Engine takes parts right now (false for guests, and while a stage waits for an Anomaly
 *   lock). Both are the server's to set, after each save (hbHubMinerEngineAdopt()), so the replay of the next one and
 *   the script use the same numbers.
 * - engineDay: the UTC day (tick / HBHUB_MINER_DAY_MS) the next two are for, which start over on the next one.
 *   donatedToday: parts given from ore that day. shifts: how far each of the day's Engine Shifts is. shiftSwap: the
 *   Shift swapped for the spare one that day (hbHubMinerShiftSwap()), or -1.
 * - anomaly: null, or the Anomaly the player is in: mods (the HBHUB_MINER_ANOMALIES ids whose rules it has), started
 *   (Unix ms), level (its Anomaly level, HBHUB_MINER_ANOMALY_LEVEL_GOAL; 1 for Tier III and in saves from before),
 *   goal (the Antimatter to earn in it, kept from when it started) and state (its own game, a save of this
 *   same shape, with no anomaly of its own). While it's there, every action is played in it (hbHubMinerApply()) and
 *   only its time moves on; this game's 'tick' waits where it was, and catches up as time away when it's left
 *   (hbHubMinerAnomalyLeave()). anomalies: the ones finished, by key (hbHubMinerAnomalyKey()) => {done: how many times,
 *   best: the fastest at level 1, in ms, engine: the Engine it was last finished for, as the first time for each Engine
 *   pays in full, level: the highest level finished, bests: the fastest at each level, bests[L - 1]}. Saves from before
 *   levels have every one finished at level 1 (hbHubMinerNormalize()). saved: the Anomalies saved to carry on later (hbHubMinerAnomalySave()), by key => the same shape as anomaly,
 *   at most HBHUB_MINER_ANOMALY_SAVED_MAX ({} in an Anomaly's game). Their games wait where they were saved.
 *   lastAnomaly: the key of the last one gone into, or null (the Again button). afterglow: when the Afterglow from
 *   finishing one runs out (Unix ms, 0 or in the past when there's none, always 0 in an Anomaly's game).
 * - mods: the Anomaly's ids in an Anomaly's own game (hbHubMinerMod()), with the ones in their 'rules' too, [] in the
 *   player's. destroyed: the buildings the Unstable Vacuum has destroyed in it.
 * - engineOreRest: quarter parts given from ore that don't make a whole part yet (HBHUB_MINER_ENGINE_ORE_SHARE).
 *   engineIgnited: when the last Engine done was ignited (Unix ms, 0 before), crews: the Engines (by number) whose last
 *   stage the player gave parts to before it was done, and crewsChecked: the last Engine done that crews was looked up
 *   for. All three are the server's to set, like engineStage (hbHubMinerEngineAdopt()).
 * - engineGiven: parts given ever, shiftDays: days with every Shift done, weeklies: weekly Anomalies finished (for the
 *   achievements). skin: the asteroid skin picked (a key of HBHUB_MINER_SKINS), or null for its usual look.
 *   backdrop: the background picked (a key of HBHUB_MINER_BACKDROPS), or null. sparks: whether clicking throws sparks
 *   (once that perk is done).
 * - shards: Star Shards to spend. shardsCaught: caught ever. shardSlot: the slot (time / HBHUB_MINER_SHARD_SLOT_MS) of
 *   the last one caught, so each is only caught once (-1 before the first). boosts: the Shard Shop's boosts running,
 *   id => until (Unix ms; [] in an Anomaly's game, where they don't work). bought: the Shard Shop's skins and effects
 *   bought, in the order they were. effect: the click effect picked (one of bought), or null for the usual rock bits.
 * - diamondPity: comets since the last Diamond Comet, while Diamonds could come (HBHUB_MINER_DIAMOND_PITY_STEP).
 * - milkyWay: null until it's unlocked, then {planets: planet id => {depth (km), currency (to spend), earned (ever),
 *   clicks, drills: drill id => how many}, one for each planet opened, electrons: electron id => its energy level (0 when
 *   learned and not excited)}. Kept for good (HBHUB_MINER_PLANETS). An Anomaly's game has a copy, for the perks, but
 *   nothing is dug in there.
 * - bounces: Big Bounces made. bouncePoints: Bounce Points to spend. bounceTree: the HBHUB_MINER_BOUNCE_NODES bought
 *   (and the free ones), in its order. bounceStarted: when the last bounce was made (Unix ms, 0 before the first),
 *   bounceBest: the fastest bounce in ms (0 before the second; the first counts no time), bounceDeep: the Deep Memory
 *   levels bought (0 to HBHUB_MINER_BOUNCE_DEEP_MAX). See hbHubMinerBounce().
 * - echoWarps: Warp Jumps since the last Big Crunch in Echo of Hands (HBHUB_MINER_ECHO_RECOIL), 0 everywhere else.
 */
function hbHubMinerNewState(int $now): array
{
    $state = [
        'seed' => random_int(1, 0x7FFFFFFF),
        'tick' => $now,
        'started' => $now,
        'runStarted' => $now,
        'ore' => 0.0,
        'runOre' => 0.0,
        'universeOre' => 0.0,
        'allOre' => 0.0,
        'clickOre' => 0.0,
        'buildings' => array_fill_keys(array_keys(HBHUB_MINER_BUILDINGS), 0),
        'upgrades' => [],
        'dark' => 0,
        'darkEarned' => 0,
        'darkUpgrades' => [],
        'warps' => 0,
        'flights' => 0,
        'antimatter' => 0,
        'antimatterEarned' => 0,
        'antiUpgrades' => [],
        'crunches' => 0,
        'strange' => 0,
        'strangeEarned' => 0,
        'skills' => [],
        'rips' => 0,
        'clicks' => 0,
        'crits' => 0,
        'comets' => 0,
        'diamonds' => 0,
        'comet' => ['n' => 0, 'at' => $now],
        'buffs' => [],
        'achievements' => [],
        'engineStage' => 0,
        'engineOpen' => false,
        'engineDay' => 0,
        'donatedToday' => 0,
        'shifts' => array_fill(0, HBHUB_MINER_SHIFT_COUNT, 0),
        'anomaly' => null,
        'anomalies' => [],
        'saved' => [],
        'mods' => [],
        'destroyed' => [],
        'engineOreRest' => 0,
        'engineIgnited' => 0,
        'crews' => [],
        'crewsChecked' => 0,
        'engineGiven' => 0,
        'shiftDays' => 0,
        'weeklies' => 0,
        'skin' => null,
        'shiftSwap' => -1,
        'lastAnomaly' => null,
        'afterglow' => 0,
        'backdrop' => null,
        'sparks' => true,
        'shards' => 0,
        'shardsCaught' => 0,
        'shardSlot' => -1,
        'boosts' => [],
        'bought' => [],
        'effect' => null,
        'diamondPity' => 0,
        'milkyWay' => null,
        'cleared' => [], // hbHubMinerClearedList(), worked out again on every load
        'bounces' => 0,
        'bouncePoints' => 0,
        'bounceTree' => [],
        'bounceStarted' => 0,
        'bounceBest' => 0,
        'bounceDeep' => 0,
        'echoWarps' => 0,
    ];
    $state['comet']['at'] = $now + hbHubMinerCometWait($state, 0);
    return $state;
}

/**
 * A save from the database, with anything an older version didn't have filled in, and anything unknown taken out.
 * A save from before the Big Crunch has only ever been in one universe, so all its ore was mined in this one.
 */
function hbHubMinerNormalize(array $saved, int $now): array
{
    $saved['universeOre'] ??= $saved['allOre'] ?? 0.0;
    // A save from before flights were counted: its jumps count, up to HBHUB_MINER_OLD_FLIGHTS (so a macro's thousands
    // don't stay in for good)
    $saved['flights'] ??= min((int) ($saved['warps'] ?? 0), HBHUB_MINER_OLD_FLIGHTS);
    $state = array_replace(hbHubMinerNewState($now), $saved);
    $state['buildings'] = array_replace(array_fill_keys(array_keys(HBHUB_MINER_BUILDINGS), 0),
        array_intersect_key($state['buildings'], HBHUB_MINER_BUILDINGS));
    $state['upgrades'] = array_values(array_intersect($state['upgrades'], array_keys(hbHubMinerUpgrades())));
    $state['darkUpgrades'] = array_values(array_intersect($state['darkUpgrades'], array_keys(HBHUB_MINER_DARK_UPGRADES)));
    $state['antiUpgrades'] = array_values(array_intersect($state['antiUpgrades'], array_keys(HBHUB_MINER_ANTI_UPGRADES)));
    $state['skills'] = array_values(array_intersect($state['skills'], array_keys(HBHUB_MINER_SKILLS)));
    unset($state['steady'], $state['fast']); // the old auto-clicker checks'
    $state['engineStage'] = max(0, min((int) $state['engineStage'], count(hbHubMinerEngineStageList())));
    $state['engineOpen'] = (bool) $state['engineOpen'];
    $state['engineDay'] = (int) $state['engineDay'];
    $state['donatedToday'] = (int) $state['donatedToday'];
    $state['shifts'] = is_array($state['shifts']) && count($state['shifts']) === HBHUB_MINER_SHIFT_COUNT
        ? array_map('intval', array_values($state['shifts'])) : array_fill(0, HBHUB_MINER_SHIFT_COUNT, 0);
    foreach (['engineOreRest', 'engineIgnited', 'engineGiven', 'shiftDays', 'weeklies', 'afterglow', 'shards', 'shardsCaught',
        'bounces', 'bouncePoints', 'bounceStarted', 'bounceBest', 'bounceDeep', 'echoWarps'] as $key) {
        $state[$key] = max(0, (int) $state[$key]);
    }
    $state['bounceDeep'] = min((int) $state['bounceDeep'], HBHUB_MINER_BOUNCE_DEEP_MAX);
    $state['engineOreRest'] %= HBHUB_MINER_ENGINE_ORE_QUARTERS;
    // Saves from before Engine #2 had ignitionCrew instead: whether they were the crew of Engine #1's Ignition
    if ($state['ignitionCrew'] ?? false) {
        $state['crews'] = [1];
    }
    unset($state['ignitionCrew']);
    $state['crews'] = is_array($state['crews']) ? array_values(array_unique(array_map('intval', $state['crews']))) : [];
    $state['crewsChecked'] = max(0, (int) $state['crewsChecked']);
    $state['skin'] = is_string($state['skin']) && isset(HBHUB_MINER_SKINS[$state['skin']]) ? $state['skin'] : null;
    $state['backdrop'] = is_string($state['backdrop']) && isset(HBHUB_MINER_BACKDROPS[$state['backdrop']]) ? $state['backdrop'] : null;
    $state['sparks'] = (bool) $state['sparks'];
    $state['shardSlot'] = max(-1, (int) $state['shardSlot']);
    $boosts = [];
    foreach (is_array($state['boosts']) ? $state['boosts'] : [] as $boostId => $until) {
        if ((HBHUB_MINER_SHOP[$boostId]['kind'] ?? null) === 'boost') {
            $boosts[(string) $boostId] = (int) $until;
        }
    }
    $state['boosts'] = $boosts;
    $state['bought'] = is_array($state['bought']) ? array_values(array_unique(array_filter($state['bought'], static fn (mixed $itemId): bool =>
        is_string($itemId) && in_array(HBHUB_MINER_SHOP[$itemId]['kind'] ?? null, ['skin', 'effect'], true)))) : [];
    $state['effect'] = is_string($state['effect']) && in_array($state['effect'], $state['bought'], true)
        && HBHUB_MINER_SHOP[$state['effect']]['kind'] === 'effect' ? $state['effect'] : null;
    $state['diamondPity'] = max(0, (int) $state['diamondPity']);
    $bounceTree = is_array($state['bounceTree']) ? $state['bounceTree'] : [];
    $state['bounceTree'] = array_values(array_filter(array_keys(HBHUB_MINER_BOUNCE_NODES),
        static fn (string $nodeId): bool => in_array($nodeId, $bounceTree, true)));
    $state['milkyWay'] =hbHubMinerNormalizeMilkyWay($state['milkyWay']);
    $state['shiftSwap'] = (int) $state['shiftSwap'] >= 0 && (int) $state['shiftSwap'] < HBHUB_MINER_SHIFT_COUNT ? (int) $state['shiftSwap'] : -1;
    $state['lastAnomaly'] = is_string($state['lastAnomaly']) && hbHubMinerAnomalyMods($state['lastAnomaly']) !== null ? $state['lastAnomaly'] : null;
    $state['mods'] = is_array($state['mods']) ? array_values(array_intersect($state['mods'], array_keys(HBHUB_MINER_ANOMALIES))) : [];
    $state['destroyed'] = is_array($state['destroyed']) ? array_values(array_intersect($state['destroyed'], array_keys(HBHUB_MINER_BUILDINGS))) : [];
    $anomalies = [];
    foreach (is_array($state['anomalies']) ? $state['anomalies'] : [] as $key => $record) {
        if (is_array($record) && hbHubMinerAnomalyMods((string) $key) !== null) {
            $best = (int) ($record['best'] ?? 0);
            // The fastest time at each level finished: a record from before levels was finished at level 1, in 'best'
            // (null for a level opened by finishing a weekly one above it, with no time of its own)
            $bests = is_array($record['bests'] ?? null) && array_is_list($record['bests']) && $record['bests'] !== []
                ? array_map(static fn (mixed $ms): ?int => $ms === null ? null : (int) $ms, array_slice($record['bests'], 0, HBHUB_MINER_ANOMALY_LEVEL_MAX))
                : [$best];
            $anomalies[(string) $key] = ['done' => (int) ($record['done'] ?? 0), 'best' => $best,
                'engine' => max(1, (int) ($record['engine'] ?? 1)), // the ones from before Build #2 were for Build #1
                'level' => count($bests), 'bests' => $bests];
        }
    }
    $state['anomalies'] = $anomalies;
    $state['anomaly'] = hbHubMinerNormalizeAnomaly($state['anomaly'], $now);
    $saved = [];
    foreach (is_array($state['saved']) ? $state['saved'] : [] as $key => $anomaly) {
        $anomaly = hbHubMinerNormalizeAnomaly($anomaly, $now);
        if ($anomaly !== null && hbHubMinerAnomalyKey($anomaly['mods']) === (string) $key && count($saved) < HBHUB_MINER_ANOMALY_SAVED_MAX) {
            $saved[(string) $key] = $anomaly;
        }
    }
    $state['saved'] = $saved;

    // What the finished Anomalies give: from the record of them every time (so it holds for everyone who already has
    // them), and the same in the Anomaly being played and the saved ones, whose goals can only go down with it. In an
    // Anomaly's own game (normalized above, with an empty record) it's set from here, the player's.
    $state['cleared'] = hbHubMinerClearedList($state);
    if ($state['anomaly'] !== null) {
        $state['anomaly']['state']['cleared'] = $state['cleared'];
        hbHubMinerAnomalyLowerGoal($state['anomaly'], $state['cleared']);
    }
    foreach ($state['saved'] as $key => $anomaly) {
        $state['saved'][$key]['state']['cleared'] = $state['cleared'];
        hbHubMinerAnomalyLowerGoal($state['saved'][$key], $state['cleared']);
    }

    foreach (['ore', 'runOre', 'universeOre', 'allOre', 'clickOre'] as $key) {
        $state[$key] = (float) $state[$key];
    }
    return $state;
}

/**
 * The save's 'milkyWay' from the database: null when it isn't unlocked, otherwise every planet opened with all its
 * numbers (Earth is opened with the Milky Way) and the electrons learned, levels kept within what they can be.
 */
function hbHubMinerNormalizeMilkyWay(mixed $milkyWay): ?array
{
    if (!is_array($milkyWay)) {
        return null;
    }
    $planets = [];
    $savedPlanets = is_array($milkyWay['planets'] ?? null) ? $milkyWay['planets'] : [];
    foreach (HBHUB_MINER_PLANETS as $planetId => $planet) {
        if ($planetId !== 'earth' && !is_array($savedPlanets[$planetId] ?? null)) {
            continue; // not opened
        }
        $saved = is_array($savedPlanets[$planetId] ?? null) ? $savedPlanets[$planetId] : [];
        $savedUnlocked = is_array($saved['unlocked'] ?? null) ? $saved['unlocked'] : [];
        $drills = [];
        $unlocked = [];
        $tree = [];
        foreach ($planet['drills'] as $drillId => $drill) {
            $drills[$drillId] = max(0, (int) ($saved['drills'][$drillId] ?? 0));
            // Unlocked: bought, free, or (a save from before unlocking) owned already
            if ($drill['unlock'] <= 0 || $drills[$drillId] > 0 || in_array($drillId, $savedUnlocked, true)) {
                $unlocked[] = $drillId;
            }
            $savedTree = is_array($saved['tree'][$drillId] ?? null) ? $saved['tree'][$drillId] : [];
            $tree[$drillId] = array_values(array_filter(array_keys(HBHUB_MINER_DRILL_TREE),
                static fn (string $nodeId): bool => in_array($nodeId, $savedTree, true)));
        }
        $planets[$planetId] = [
            'depth' => min(max(0.0, (float) ($saved['depth'] ?? 0)), (float) hbHubMinerPlanetEnd($planetId)),
            'currency' => max(0.0, (float) ($saved['currency'] ?? 0)),
            'earned' => max(0.0, (float) ($saved['earned'] ?? 0)),
            'clicks' => max(0, (int) ($saved['clicks'] ?? 0)),
            'drills' => $drills,
            'unlocked' => $unlocked, // drill ids, in HBHUB_MINER_PLANETS's order
            'tree' => $tree, // drill id => the HBHUB_MINER_DRILL_TREE nodes bought, in its order
        ];
        if (hbHubMinerHasBoreholes($planetId)) {
            // The holes finished (the first one counts once 'depth' is at the centre, for saves from before) and the
            // depth of the one being dug now, null when none is (HBHUB_MINER_BOREHOLE_DIG)
            $done = $planets[$planetId]['depth'] >= hbHubMinerPlanetEnd($planetId);
            $planets[$planetId]['boreholes'] = $done ? max(1, (int) ($saved['boreholes'] ?? 0)) : 0;
            $planets[$planetId]['hole'] = $done && is_numeric($saved['hole'] ?? null)
                ? min(max(0.0, (float) $saved['hole']), (float) hbHubMinerPlanetEnd($planetId)) : null;
        }
    }
    $electrons = [];
    foreach (is_array($milkyWay['electrons'] ?? null) ? $milkyWay['electrons'] : [] as $electronId => $level) {
        if (isset(HBHUB_MINER_ELECTRONS[$electronId]) && isset($planets[HBHUB_MINER_ELECTRONS[$electronId]['planet']])) {
            $electrons[(string) $electronId] = HBHUB_MINER_ELECTRONS[$electronId]['excite'] ? max(0, (int) $level) : 0;
        }
    }
    // HBHUB_MINER_DRILL_ABILITIES id => when it was last used (ms)
    $abilities = [];
    foreach (is_array($milkyWay['abilities'] ?? null) ? $milkyWay['abilities'] : [] as $abilityId => $at) {
        if (isset(HBHUB_MINER_DRILL_ABILITIES[$abilityId]) && is_numeric($at)) {
            $abilities[(string) $abilityId] = (int) $at;
        }
    }
    return ['planets' => $planets, 'electrons' => $electrons, 'abilities' => $abilities];
}

/**
 * An Anomaly from the database (the save's 'anomaly', or one of its 'saved'), with its game normalised like the
 * player's (with no Anomalies of its own), or null when it isn't one.
 */
function hbHubMinerNormalizeAnomaly(mixed $anomaly, int $now): ?array
{
    if (!is_array($anomaly) || !is_array($anomaly['state'] ?? null) || !is_array($anomaly['mods'] ?? null)
        || ($mods = hbHubMinerAnomalyMods(implode('+', $anomaly['mods']))) === null) {
        return null;
    }
    $level = hbHubMinerAnomalyHasLevels($mods) ? min(max(1, (int) ($anomaly['level'] ?? 1)), HBHUB_MINER_ANOMALY_LEVEL_MAX) : 1;
    return [
        'mods' => $mods,
        'started' => (int) ($anomaly['started'] ?? $now),
        'level' => $level, // 1 for one started before levels
        'goal' => (float) ($anomaly['goal'] ?? hbHubMinerAnomalyGoal($mods, [], $level)),
        'state' => ['mods' => hbHubMinerAnomalyRules($mods)]
            + hbHubMinerNormalize(['anomaly' => null, 'anomalies' => [], 'saved' => []] + $anomaly['state'], $now),
    ];
}

/**
 * The save as the page gets it (all of it: nothing in it is secret): the same, but buffs, boosts, anomalies, saved and
 * the Milky Way's electrons stay JSON objects when empty (an Anomaly's game too).
 */
function hbHubMinerView(array $state): array
{
    $state['buffs'] = (object) $state['buffs'];
    $state['boosts'] = (object) $state['boosts'];
    $state['anomalies'] = (object) $state['anomalies'];
    if ($state['milkyWay'] !== null) {
        $state['milkyWay']['electrons'] = (object) $state['milkyWay']['electrons'];
        $state['milkyWay']['abilities'] = (object) $state['milkyWay']['abilities'];
    }
    if ($state['anomaly'] !== null) {
        $state['anomaly']['state'] = hbHubMinerView($state['anomaly']['state']);
    }
    foreach ($state['saved'] as $key => $anomaly) {
        $state['saved'][$key]['state'] = hbHubMinerView($anomaly['state']);
    }
    $state['saved'] = (object) $state['saved'];
    return $state;
}

/**
 * The save as JSON, for the database. Ore stays a float (0.0, not 0).
 */
function hbHubMinerEncode(array $state): string
{
    return json_encode(hbHubMinerView($state), JSON_THROW_ON_ERROR | JSON_PRESERVE_ZERO_FRACTION);
}

/**
 * A number the scientific way, 3.90 × 10¹⁴¹: two decimals, a real ×, and the power in superscript digits, for players
 * who picked that in the game's Settings popup (scientific() in assets/js/spaceOreMiner.js is the same). Only used
 * from a million up, where the names (million, billion, ...) start.
 */
function hbHubMinerScientific(float $number): string
{
    [$mantissa, $power] = explode('e', sprintf('%.2e', $number));
    return $mantissa . " \u{00D7} 10" . strtr((string) (int) $power, ['0' => "\u{2070}", '1' => "\u{00B9}", '2' => "\u{00B2}",
        '3' => "\u{00B3}", '4' => "\u{2074}", '5' => "\u{2075}", '6' => "\u{2076}", '7' => "\u{2077}", '8' => "\u{2078}",
        '9' => "\u{2079}"]);
}

function hbHubMinerHas(array $state, string $upgradeId): bool
{
    return in_array($upgradeId, $state['upgrades'], true);
}

function hbHubMinerHasDark(array $state, string $upgradeId): bool
{
    return in_array($upgradeId, $state['darkUpgrades'], true);
}

function hbHubMinerHasAnti(array $state, string $upgradeId): bool
{
    return in_array($upgradeId, $state['antiUpgrades'], true);
}

function hbHubMinerHasSkill(array $state, string $skillId): bool
{
    return in_array($skillId, $state['skills'], true);
}

/**
 * Whether the game is an Anomaly's with the rules of $anomalyId (a key of HBHUB_MINER_ANOMALIES).
 */
function hbHubMinerMod(array $state, string $anomalyId): bool
{
    return in_array($anomalyId, $state['mods'], true);
}

/**
 * Whether a skill can be learned now (Strange Matter aside): it isn't learned yet, and every skill in its 'after' is.
 */
function hbHubMinerSkillOpen(array $state, string $skillId): bool
{
    if (hbHubMinerHasSkill($state, $skillId)) {
        return false;
    }
    foreach (HBHUB_MINER_SKILLS[$skillId]['after'] as $afterId) {
        if (!hbHubMinerHasSkill($state, $afterId)) {
            return false;
        }
    }
    return true;
}

/**
 * What all the skills learned do together, with the keys of HBHUB_MINER_SKILL_NEUTRAL: each 'times' multiplied in,
 * each 'value' added, the switches true, buildings (id => times) and start (id => how many) per building and keep (the
 * upgrade types kept). In the order they were learned, like the script, so both get the same numbers to the last digit.
 * Worked out once per set of skills, as the rules ask for it all the time.
 */
function hbHubMinerSkillEffects(array $state): array
{
    static $cache = [];
    $key = implode(',', $state['skills']);
    if (isset($cache[$key])) {
        return $cache[$key];
    }

    $effects = HBHUB_MINER_SKILL_NEUTRAL;
    foreach ($state['skills'] as $skillId) {
        $skill = HBHUB_MINER_SKILLS[$skillId];
        $type = $skill['type'];
        if ($type === 'buildings') {
            foreach ($skill['buildings'] as $buildingId) {
                $effects['buildings'][$buildingId] = ($effects['buildings'][$buildingId] ?? 1) * $skill['times'];
            }
        } elseif ($type === 'start') {
            foreach ($skill['buildings'] as $buildingId) {
                $effects['start'][$buildingId] = max($effects['start'][$buildingId] ?? 0, $skill['count']);
            }
        } elseif ($type === 'keep') {
            $effects['keep'] = array_merge($effects['keep'], $skill['types']);
        } elseif (isset($skill['times'])) {
            $effects[$type] *= $skill['times'];
        } elseif (isset($skill['value'])) {
            $effects[$type] += $skill['value'];
        } else {
            $effects[$type] = true;
        }
    }
    return $cache[$key] = $effects;
}

/**
 * What the perks of the Cosmic Engine's stages done so far do together ('engineStage' in the save), with the keys of
 * HBHUB_MINER_ENGINE_NEUTRAL: the highest 'offline', each 'value' added and each 'times' multiplied, in stage order.
 */
function hbHubMinerEngineEffects(array $state): array
{
    static $cache = [];
    $done = min((int) $state['engineStage'], count(hbHubMinerEngineStageList()));
    if (isset($cache[$done])) {
        return $cache[$done];
    }

    $effects = HBHUB_MINER_ENGINE_NEUTRAL;
    foreach (array_slice(hbHubMinerEngineStageList(), 0, $done) as $stage) {
        $perk = $stage['perk'];
        if ($perk['type'] === 'offline') {
            $effects['offline'] = max($effects['offline'], $perk['value']);
        } elseif (isset($perk['times'])) {
            $effects[$perk['type']] *= $perk['times'];
        } elseif (isset($perk['value'])) {
            $effects[$perk['type']] += $perk['value'];
        }
    }
    return $cache[$done] = $effects;
}

/**
 * Every stage of every Engine in HBHUB_MINER_ENGINES, stage 1 of Engine #1 first: HBHUB_MINER_ENGINE_STAGES (the ones
 * written out by hand), then the stages of each build in HBHUB_MINER_BUILDS (hbHubMinerBuildStages() in starbound.php).
 * allEngineStages() in the script makes the same list.
 */
function hbHubMinerEngineStageList(): array
{
    static $stages = null;
    if ($stages === null) {
        $stages = HBHUB_MINER_ENGINE_STAGES;
        $base = array_column(array_slice(HBHUB_MINER_ENGINE_STAGES, 0, HBHUB_MINER_ENGINE_STAGE_TOTAL), 'cost');
        foreach (array_keys(HBHUB_MINER_BUILDS) as $number) {
            array_push($stages, ...hbHubMinerBuildStages($number, $base));
        }
    }
    return $stages;
}

/**
 * The stages of Engine $number (HBHUB_MINER_ENGINES), stage 1 first: its part of hbHubMinerEngineStageList(), [] for one
 * that isn't there yet.
 */
function hbHubMinerEngineStages(int $number): array
{
    return array_slice(hbHubMinerEngineStageList(), ($number - 1) * HBHUB_MINER_ENGINE_STAGE_TOTAL, HBHUB_MINER_ENGINE_STAGE_TOTAL);
}

/**
 * The number of the Engine being built, from the save's engineStage (once one is done, the next is: one that isn't in
 * HBHUB_MINER_ENGINES yet just has no stages).
 */
function hbHubMinerEngineNumber(array $state): int
{
    return intdiv((int) $state['engineStage'], HBHUB_MINER_ENGINE_STAGE_TOTAL) + 1;
}

/**
 * Whether a stage with a perk of $type is done (for the ones that aren't numbers, like backdrops or sparks).
 */
function hbHubMinerEnginePerk(array $state, string $type): bool
{
    foreach (array_slice(hbHubMinerEngineStageList(), 0, (int) $state['engineStage']) as $stage) {
        if ($stage['perk']['type'] === $type) {
            return true;
        }
    }
    return false;
}

/**
 * What Ignition does to production at the game's time: HBHUB_MINER_IGNITION_TIMES for HBHUB_MINER_IGNITION_MS after the
 * Engine was ignited ('engineIgnited'), 1 before and after.
 */
function hbHubMinerIgnition(array $state): float
{
    $ignited = $state['engineIgnited'];
    return $ignited > 0 && $state['tick'] >= $ignited && $state['tick'] < $ignited + HBHUB_MINER_IGNITION_MS ? HBHUB_MINER_IGNITION_TIMES : 1;
}

/**
 * What an Anomaly's Afterglow does to production at the game's time: HBHUB_MINER_AFTERGLOW_TIMES until 'afterglow',
 * 1 after it (and in an Anomaly's game, which never has one).
 */
function hbHubMinerAfterglow(array $state): float
{
    return $state['tick'] < $state['afterglow'] ? HBHUB_MINER_AFTERGLOW_TIMES : 1;
}

/**
 * What a part given from ore is worth now, in quarter parts: the share of the section the stage being built is in,
 * and never less than the oreFloor perk.
 */
function hbHubMinerOreQuarters(array $state): int
{
    $index = min((int) $state['engineStage'], count(hbHubMinerEngineStageList()) - 1);
    return max(HBHUB_MINER_ENGINE_ORE_SHARE[hbHubMinerEngineStageList()[$index]['section']], (int) hbHubMinerEngineEffects($state)['oreFloor']);
}

/**
 * How many parts from ore can be given a day: HBHUB_MINER_ENGINE_ORE_PARTS and the oreParts perks.
 */
function hbHubMinerOrePartsMax(array $state): int
{
    return HBHUB_MINER_ENGINE_ORE_PARTS + (int) hbHubMinerEngineEffects($state)['oreParts'];
}

/**
 * Gives $gift ([source, parts, ...], see hbHubMinerApply()) to the Engine: into $given, and counted in 'engineGiven'.
 */
function hbHubMinerGive(array &$state, array &$given, array $gift): void
{
    $given[] = $gift;
    $state['engineGiven'] += $gift[1];
}

/**
 * Whether the player can give parts to the Engine right now: it's taking them, they've made a Warp Jump, and they've
 * earned HBHUB_MINER_ENGINE_STRANGE Strange Matter (spending it doesn't count against them).
 */
function hbHubMinerCanGive(array $state): bool
{
    return $state['engineOpen'] && $state['warps'] >= 1 && $state['strangeEarned'] >= HBHUB_MINER_ENGINE_STRANGE;
}

/**
 * Starts the daily counts (donatedToday, shifts) over when the game's time is on a new UTC day.
 */
function hbHubMinerEngineDay(array &$state): void
{
    $day = (int) floor($state['tick'] / HBHUB_MINER_DAY_MS);
    if ($day !== $state['engineDay']) {
        $state['engineDay'] = $day;
        $state['donatedToday'] = 0;
        $state['shifts'] = array_fill(0, HBHUB_MINER_SHIFT_COUNT, 0);
        $state['shiftSwap'] = -1;
    }
}

/**
 * The day's Engine Shifts (keys of HBHUB_MINER_SHIFTS), the same for everyone: picked one by one from the ones left,
 * with luck that only depends on the day.
 */
function hbHubMinerShiftTasks(int $day): array
{
    static $cache = [];
    if (isset($cache[$day])) {
        return $cache[$day];
    }
    $left = array_keys(HBHUB_MINER_SHIFTS);
    $tasks = [];
    for ($i = 0; $i < HBHUB_MINER_SHIFT_COUNT; $i++) {
        $index = (int) floor(hbHubMinerRandom(0, $day * HBHUB_MINER_SHIFT_COUNT + $i, HBHUB_MINER_SALT_SHIFT) * count($left));
        $tasks[] = $left[$index];
        array_splice($left, $index, 1);
    }
    return $cache[$day] = $tasks;
}

/**
 * The day's spare Shift, that one of the day's can be swapped for (hbHubMinerShiftSwap()): one of the ones left, the
 * same for everyone.
 */
function hbHubMinerShiftSpare(int $day): string
{
    $left = array_values(array_diff(array_keys(HBHUB_MINER_SHIFTS), hbHubMinerShiftTasks($day)));
    return $left[(int) floor(hbHubMinerRandom(0, $day, HBHUB_MINER_SALT_SHIFT_SPARE) * count($left))];
}

/**
 * The player's Shifts today: the day's, with the one they swapped (shiftSwap) as the spare one instead. Call
 * hbHubMinerEngineDay() first.
 */
function hbHubMinerPlayerShifts(array $state): array
{
    $tasks = hbHubMinerShiftTasks($state['engineDay']);
    if ($state['shiftSwap'] >= 0) {
        $tasks[$state['shiftSwap']] = hbHubMinerShiftSpare($state['engineDay']);
    }
    return $tasks;
}

/**
 * Swaps today's Shift $index for the spare one (with the shiftSwap perk, once a day, and only one that isn't done):
 * it starts from nothing. Returns false when it can't.
 */
function hbHubMinerShiftSwap(array &$state, mixed $index): bool
{
    if (!is_int($index) || $index < 0 || $index >= HBHUB_MINER_SHIFT_COUNT || !hbHubMinerCanGive($state)
        || hbHubMinerEngineEffects($state)['shiftSwap'] < 1) {
        return false;
    }
    hbHubMinerEngineDay($state);
    $task = hbHubMinerPlayerShifts($state)[$index];
    if ($state['shiftSwap'] >= 0 || $state['shifts'][$index] >= HBHUB_MINER_SHIFTS[$task]['goal']) {
        return false;
    }
    $state['shiftSwap'] = $index;
    $state['shifts'][$index] = 0;
    return true;
}

/**
 * Counts $amount of $count (a Shift's 'count', see HBHUB_MINER_SHIFTS) towards each of the player's Shifts today
 * that counts it (hbHubMinerPlayerShifts()). A Shift that's just been done goes in $given as
 * [HBHUB_MINER_ENGINE_SOURCE_SHIFT, parts], with HBHUB_MINER_SHIFT_BONUS on top for the last of the day's. $given is
 * null when the player can't give parts at all (guests), and then nothing is counted either.
 */
function hbHubMinerShift(array &$state, string $count, int $amount, ?array &$given): void
{
    if ($given === null || !hbHubMinerCanGive($state)) {
        return;
    }
    hbHubMinerEngineDay($state);
    $tasks = hbHubMinerPlayerShifts($state);
    foreach ($tasks as $index => $task) {
        $goal = HBHUB_MINER_SHIFTS[$task]['goal'];
        if (HBHUB_MINER_SHIFTS[$task]['count'] !== $count || $state['shifts'][$index] >= $goal) {
            continue;
        }
        $state['shifts'][$index] = min($goal, $state['shifts'][$index] + $amount);
        if ($state['shifts'][$index] < $goal) {
            continue;
        }
        $done = 0;
        foreach ($tasks as $i => $id) {
            $done += $state['shifts'][$i] >= HBHUB_MINER_SHIFTS[$id]['goal'] ? 1 : 0;
        }
        if ($done === HBHUB_MINER_SHIFT_COUNT) {
            $state['shiftDays']++;
        }
        hbHubMinerGive($state, $given, [HBHUB_MINER_ENGINE_SOURCE_SHIFT, hbHubMinerShiftParts($task)
            + ($done === HBHUB_MINER_SHIFT_COUNT ? HBHUB_MINER_SHIFT_BONUS : 0)]);
    }
}

/**
 * The parts Shift $task is worth, without the bonus for doing all of the day's.
 */
function hbHubMinerShiftParts(string $task): int
{
    return (HBHUB_MINER_SHIFTS[$task]['hard'] ?? false) ? HBHUB_MINER_SHIFT_PARTS_HARD : HBHUB_MINER_SHIFT_PARTS;
}

/**
 * The ore the next $parts parts from ore cost together today: the day's first HBHUB_MINER_ENGINE_ORE_PART, each next
 * one ten times the one before. Multiplied up, so the script gets exactly the same.
 */
function hbHubMinerOreDonationCost(array $state, int $parts): float
{
    $part = HBHUB_MINER_ENGINE_ORE_PART;
    for ($i = 0; $i < $state['donatedToday']; $i++) {
        $part *= 10;
    }
    $cost = 0.0;
    for ($i = 0; $i < $parts; $i++) {
        $cost += $part;
        $part *= 10;
    }
    return $cost;
}

/**
 * The production each Dark Matter earned adds (0.05 = +5%).
 */
function hbHubMinerDarkBonus(array $state): float
{
    return (hbHubMinerHasDark($state, 'reactor') ? HBHUB_MINER_DARK_BONUS_REACTOR : HBHUB_MINER_DARK_BONUS)
        + hbHubMinerSkillEffects($state)['darkBonus'];
}

/**
 * The production each Antimatter earned adds (0.1 = +10%, more with Antimatter Reactor and Dense Antimatter).
 */
function hbHubMinerAntiBonus(array $state): float
{
    return (hbHubMinerHasAnti($state, 'antiReactor') ? HBHUB_MINER_ANTI_BONUS_REACTOR : HBHUB_MINER_ANTI_BONUS)
        + hbHubMinerSkillEffects($state)['antiBonus'];
}

/**
 * What Antimatter does to production: 1 + hbHubMinerAntiBonus() for each one earned in this multiverse. A Warp Jump
 * gets the square root of it (hbHubMinerWarpGain()).
 */
function hbHubMinerAntiMultiplier(array $state): float
{
    return 1 + hbHubMinerAntiBonus($state) * $state['antimatterEarned'];
}

/**
 * $base to the power of $exponent (a whole number, 0 or more), by squaring: the same multiplications in the same order
 * as powInt() in the script. Each multiplication of two floats is rounded the same way in PHP and JavaScript, so this
 * gives the very same number on both sides, where ** and Math.pow can differ in the last digit.
 */
function hbHubMinerPowInt(float $base, int $exponent): float
{
    $result = 1.0;
    while ($exponent > 0) {
        if ($exponent % 2 === 1) {
            $result *= $base;
        }
        $exponent = intdiv($exponent, 2);
        if ($exponent > 0) {
            $base *= $base;
        }
    }
    return $result;
}

/**
 * Strange Matter's base: HBHUB_MINER_STRANGE_BASE, more with Iron Universe and every Tier III Anomaly finished.
 */
function hbHubMinerStrangeBase(array $state): float
{
    $base = HBHUB_MINER_STRANGE_BASE;
    if (hbHubMinerHasCleared($state, 'ironUniverse')) {
        $base += HBHUB_MINER_CLEARED_STRANGE_IRON;
    }
    if (hbHubMinerHasCleared($state, 'tier3')) {
        $base += HBHUB_MINER_CLEARED_STRANGE_TIER3;
    }
    return $base;
}

/**
 * The Strange Matter softcap: HBHUB_MINER_STRANGE_SOFTCAP, plus HBHUB_MINER_BOUNCE_SOFTCAP for each Big Bounce
 * (HBHUB_MINER_BOUNCE_SOFTCAP_WIDE with Wider Cap) in the player's own game, and HBHUB_MINER_ECHO_SOFTCAP for each Echo
 * (Tier IV Anomaly) finished (in 'cleared', so in an Anomaly's game too, like the other cleared rewards).
 */
function hbHubMinerStrangeSoftcap(array $state): int
{
    $step = hbHubMinerBounceNode($state, 'widerCap') ? HBHUB_MINER_BOUNCE_SOFTCAP_WIDE : HBHUB_MINER_BOUNCE_SOFTCAP;
    $echoes = 0;
    foreach (HBHUB_MINER_ANOMALIES as $anomalyId => $anomaly) {
        if ($anomaly['tier'] === 4 && hbHubMinerHasCleared($state, $anomalyId)) {
            $echoes++;
        }
    }
    return HBHUB_MINER_STRANGE_SOFTCAP + $step * hbHubMinerBounces($state) + HBHUB_MINER_ECHO_SOFTCAP * $echoes;
}

/**
 * What Strange Matter does to production: hbHubMinerStrangeBase() to the power of the Strange Matter ever earned up to
 * the softcap (hbHubMinerStrangeSoftcap()), and past it only linearly (base^cap x (1 + (Strange Matter - cap) / cap)), but never
 * less than 1 + it (what it was before the base, so nobody has less than then), and never past the biggest float, so
 * production can't become INF. The same steps in the same order as strangeMultiplier() in the script, so both get the
 * very same number.
 */
function hbHubMinerStrangeMultiplier(array $state): float
{
    $strange = (int) $state['strangeEarned'];
    $cap = hbHubMinerStrangeSoftcap($state);
    $bonus = hbHubMinerPowInt(hbHubMinerStrangeBase($state), min($strange, $cap));
    if ($strange > $cap) {
        $bonus *= 1.0 + (float) ($strange - $cap) / (float) $cap;
    }
    return min(max(1.0 + $strange, $bonus), PHP_FLOAT_MAX);
}

/**
 * The finished Anomalies that give something (HBHUB_MINER_CLEARED_*), from the save's record of them: every Anomaly
 * finished (alone or in a stack) and 'tier1' to 'tier4' for a whole tier. Kept in the save as 'cleared', worked out on
 * every load and each time one is finished; an Anomaly's own game gets the player's (its own record is empty).
 *
 * @return list<string>
 */
function hbHubMinerClearedList(array $state): array
{
    $cleared = [];
    foreach (array_keys(HBHUB_MINER_ANOMALIES) as $anomalyId) {
        if (hbHubMinerAnomalyDone($state, $anomalyId)) {
            $cleared[] = $anomalyId;
        }
    }
    foreach (array_keys(HBHUB_MINER_ANOMALY_TIERS) as $tier) {
        $all = true;
        foreach (HBHUB_MINER_ANOMALIES as $anomalyId => $anomaly) {
            if ($anomaly['tier'] === $tier && !in_array($anomalyId, $cleared, true)) {
                $all = false;
            }
        }
        if ($all) {
            $cleared[] = 'tier' . $tier;
        }
    }
    return $cleared;
}

/**
 * Whether the player has finished $id (an Anomaly, or 'tier1' to 'tier4'), for what it gives.
 */
function hbHubMinerHasCleared(array $state, string $id): bool
{
    return in_array($id, $state['cleared'] ?? [], true);
}

/**
 * How much stronger comets are: 2 with Antimatter Comets, times the comet skills.
 */
function hbHubMinerCometPower(array $state): float
{
    return (hbHubMinerHasAnti($state, 'antiComets') ? 2 : 1) * hbHubMinerSkillEffects($state)['cometPower'];
}

/**
 * What an ore upgrade costs: its price, less with Bargain Hunter and the Engine's Ignition Coils.
 */
function hbHubMinerUpgradeCost(array $state, string $upgradeId): float
{
    return hbHubMinerUpgrades()[$upgradeId]['cost'] * hbHubMinerSkillEffects($state)['upgradeCost'] * hbHubMinerEngineEffects($state)['upgradeCost'];
}

/**
 * How much more each of a building costs than the one before: its own 'growth', or HBHUB_MINER_COST_GROWTH (for
 * every building HBHUB_MINER_INFLATION_GROWTH in Inflation), less HBHUB_MINER_COST_GROWTH_PHYSICS with Cheaper Physics.
 */
function hbHubMinerCostGrowth(array $state, string $buildingId): float
{
    return (hbHubMinerMod($state, 'inflation') ? HBHUB_MINER_INFLATION_GROWTH : HBHUB_MINER_BUILDINGS[$buildingId]['growth'] ?? HBHUB_MINER_COST_GROWTH)
        - (hbHubMinerHasDark($state, 'physics') ? HBHUB_MINER_COST_GROWTH_PHYSICS : 0);
}

/**
 * Whether $amount more of a building can be bought, ore aside: not one the Unstable Vacuum destroyed, not past
 * HBHUB_MINER_MINIMALIST_MAX in all in Minimalist, and in One Track only the kind the run already has (every run
 * starts with none there, see hbHubMinerStartBuildings(), so that's the one bought first).
 */
function hbHubMinerCanBuild(array $state, string $buildingId, int $amount): bool
{
    if (in_array($buildingId, $state['destroyed'], true)) {
        return false;
    }
    if (hbHubMinerMod($state, 'minimalist') && array_sum($state['buildings']) + $amount > HBHUB_MINER_MINIMALIST_MAX) {
        return false;
    }
    if (hbHubMinerMod($state, 'oneTrack')) {
        foreach ($state['buildings'] as $id => $count) {
            if ($id !== $buildingId && $count > 0) {
                return false;
            }
        }
    }
    return true;
}

/**
 * How long a run goes before each halving in Entropy: HBHUB_MINER_ENTROPY_MS, or HBHUB_MINER_GAUNTLET_ENTROPY_MS in The
 * Gauntlet.
 */
function hbHubMinerEntropyMs(array $state): int
{
    return hbHubMinerMod($state, 'gauntlet') ? HBHUB_MINER_GAUNTLET_ENTROPY_MS : HBHUB_MINER_ENTROPY_MS;
}

/**
 * The most halvings Entropy makes in a run: HBHUB_MINER_ENTROPY_STEPS, or HBHUB_MINER_GAUNTLET_ENTROPY_STEPS in The Gauntlet.
 */
function hbHubMinerEntropySteps(array $state): int
{
    return hbHubMinerMod($state, 'gauntlet') ? HBHUB_MINER_GAUNTLET_ENTROPY_STEPS : HBHUB_MINER_ENTROPY_STEPS;
}

/**
 * What Entropy leaves of production: halved for every whole hbHubMinerEntropyMs() of the run so far (1 outside it).
 * Powers of two, which a float holds exactly, so the script gets the same to the last digit.
 */
function hbHubMinerEntropy(array $state): float
{
    if (!hbHubMinerMod($state, 'entropy')) {
        return 1.0;
    }
    return 0.5 ** min(hbHubMinerEntropySteps($state), intdiv((int) max(0, $state['tick'] - $state['runStarted']), hbHubMinerEntropyMs($state)));
}

/**
 * What Echo of Ages leaves of production: 1 / HBHUB_MINER_ECHO_SLOW_FLOOR when it starts, growing evenly a whole hour
 * at a time to all of it after HBHUB_MINER_ECHO_SLOW_HOURS (1 outside it). Its game's 'started' is when it was gone into.
 */
function hbHubMinerSlowEcho(array $state): float
{
    if (!hbHubMinerMod($state, 'echoAges')) {
        return 1.0;
    }
    $hours = min(HBHUB_MINER_ECHO_SLOW_HOURS, intdiv((int) max(0, $state['tick'] - $state['started']), 3600000));
    return (1 + (HBHUB_MINER_ECHO_SLOW_FLOOR - 1) * $hours / HBHUB_MINER_ECHO_SLOW_HOURS) / HBHUB_MINER_ECHO_SLOW_FLOOR;
}

/**
 * What the next $amount of a building cost together, rounded up: each costs hbHubMinerCostGrowth() times the one before,
 * and all of them less with the discount skills and Negative Prices.
 */
function hbHubMinerBuildingCost(array $state, string $buildingId, int $amount): float
{
    $growth = hbHubMinerCostGrowth($state, $buildingId);
    return ceil(hbHubMinerPowInt(HBHUB_MINER_ECHO_RECOIL, $state['echoWarps']) // Recoil (1 outside Echo of Hands)
        * HBHUB_MINER_BUILDINGS[$buildingId]['cost'] * hbHubMinerSkillEffects($state)['cost'] * hbHubMinerEngineEffects($state)['cost']
        * (hbHubMinerHasAnti($state, 'negativePrices') ? HBHUB_MINER_NEGATIVE_PRICES : 1) * $growth ** $state['buildings'][$buildingId]
        * ($growth ** $amount - 1) / ($growth - 1));
}

/**
 * Whether there's enough ore for something costing $cost. A tiny bit of leeway, as the script and PHP can round the
 * last digit of a big number differently.
 */
function hbHubMinerCanAfford(array $state, float $cost): bool
{
    return $cost <= $state['ore'] * (1 + 1e-9) + 1e-9;
}

/**
 * $value with INF brought down to the biggest float and NaN made 0: the guard on the production chain (and
 * finite() in the script). Every factor and every running product in hbHubMinerBuildingRates() goes through it, so INF
 * x 0 (a building owned 0 times while the rest overflows) can never make NaN, which made the whole rate NaN. For any
 * number below the biggest float it changes nothing, so no ordinary save gets a different number.
 */
function hbHubMinerFinite(float $value): float
{
    return is_nan($value) ? 0.0 : min($value, PHP_FLOAT_MAX);
}

/**
 * The factors multiplied together in order, through hbHubMinerFinite() at every step (product() in the script).
 */
function hbHubMinerProduct(float ...$factors): float
{
    $product = 1.0;
    foreach ($factors as $factor) {
        $product = hbHubMinerFinite($product * hbHubMinerFinite($factor));
    }
    return $product;
}

/**
 * All the buildings' ore per second added up, never INF or NaN (production() in the script).
 */
function hbHubMinerProduction(array $state): float
{
    return hbHubMinerFinite(array_sum(hbHubMinerBuildingRates($state)));
}

/**
 * The ore per second from each building (id => all of them together), with upgrades, Dark Matter, Antimatter, Strange
 * Matter and skills but without comets.
 */
function hbHubMinerBuildingRates(array $state): array
{
    $upgrades = hbHubMinerUpgrades();
    $effects = hbHubMinerSkillEffects($state);
    $multipliers = array_fill_keys(array_keys(HBHUB_MINER_BUILDINGS), 1.0);
    $crew = array_fill_keys(array_keys(HBHUB_MINER_BUILDINGS), 0.0);
    // Every step through hbHubMinerFinite() (hbHubMinerProduct()), in the same order as before it was there
    $global = hbHubMinerProduct(1 + hbHubMinerDarkBonus($state) * $state['darkEarned'], hbHubMinerAntiMultiplier($state), hbHubMinerStrangeMultiplier($state));
    if (hbHubMinerHasDark($state, 'darkEngines')) {
        $global = hbHubMinerFinite($global * 1.5);
    }
    if (hbHubMinerHasDark($state, 'darkTurbines')) {
        $global = hbHubMinerFinite($global * 2);
    }
    if (hbHubMinerHasAnti($state, 'annihilation')) {
        $global = hbHubMinerFinite($global * 2);
    }
    $global = hbHubMinerFinite($global * hbHubMinerProduct($effects['production'], 1 + $effects['perSkill'] * count($state['skills']), 1 + $effects['perWarp'] * $state['flights'],
        1 + $effects['perCrunch'] * $state['crunches'], hbHubMinerEngineEffects($state)['production'], hbHubMinerIgnition($state),
        hbHubMinerAfterglow($state)));
    $global = hbHubMinerProduct($global, hbHubMinerEntropy($state));
    $global = hbHubMinerProduct($global, hbHubMinerSlowEcho($state));
    if (hbHubMinerBounces($state) > 0) {
        $global = hbHubMinerFinite($global * hbHubMinerBounceBonus($state));
    }
    $synergyPower = hbHubMinerHasDark($state, 'darkTethers') ? 2 : 1;
    $crewPower = hbHubMinerHasDark($state, 'shadowCrews') ? 2 : 1;
    foreach ($state['upgrades'] as $upgradeId) {
        $upgrade = $upgrades[$upgradeId];
        if ($upgrade['type'] === 'building') {
            $multipliers[$upgrade['building']] = hbHubMinerFinite($multipliers[$upgrade['building']] * (2 * $effects['buildingUpgrade']));
        } elseif ($upgrade['type'] === 'synergy') {
            $multipliers[$upgrade['building']] = hbHubMinerFinite($multipliers[$upgrade['building']]
                * (1 + $upgrade['per'] * $synergyPower * floor($state['buildings'][$upgrade['source']] / $upgrade['every'])));
        } elseif ($upgrade['type'] === 'crew') {
            $crew[$upgrade['building']] += $upgrade['value'] * $effects['crew'] * $crewPower;
        } elseif ($upgrade['type'] === 'global') {
            $global = hbHubMinerFinite($global * (1 + $upgrade['value']));
        }
    }

    $rates = [];
    $owned = array_sum($state['buildings']);
    $global = hbHubMinerFinite($global * (1 + $effects['owned'] * $owned));
    foreach (HBHUB_MINER_BUILDINGS as $buildingId => $building) {
        $rate = $building['rate'] + $crew[$buildingId] * ($owned - $state['buildings'][$buildingId]);
        $rates[$buildingId] = hbHubMinerProduct($rate, $state['buildings'][$buildingId], $multipliers[$buildingId], $global, $effects['buildings'][$buildingId] ?? 1);
    }
    return $rates;
}

/**
 * The comet effects' multiplier on 'production' or 'click' at $time: all the ones running on it multiplied together,
 * with the Shard Shop's boosts (1 when none is). $time PHP_INT_MAX leaves comets and boosts out.
 */
function hbHubMinerBuff(array $state, string $buff, int $time): float
{
    $multiplier = 1.0;
    foreach ($state['buffs'] as $running) {
        if (HBHUB_MINER_COMETS[$running['kind']]['buff'] === $buff && $running['until'] > $time) {
            $multiplier *= $running['multiplier'];
        }
    }
    foreach ($state['boosts'] as $boostId => $until) {
        if (HBHUB_MINER_SHOP[$boostId]['buff'] === $buff && $until > $time) {
            $multiplier *= HBHUB_MINER_SHOP[$boostId]['multiplier'];
        }
    }
    return $multiplier;
}

/**
 * What one click mines at $time, before a critical click: 1 (3 with Dark Pickaxe), doubled by each click upgrade (and
 * times the click skills), plus the clickPct upgrades' (and skills') share of the buildings' production (and
 * HBHUB_MINER_HANDS_SHARE more in Hands Only, where that's all they make), all times a Click Storm and the Engine's
 * Gyroscopes. Nothing at all in Dead Hands (auto-clickers' clicks included, see hbHubMinerRate()).
 */
function hbHubMinerClickValue(array $state, int $time): float
{
    if (hbHubMinerMod($state, 'deadHands')) {
        return 0.0;
    }
    $upgrades = hbHubMinerUpgrades();
    $effects = hbHubMinerSkillEffects($state);
    $value = hbHubMinerHasDark($state, 'darkPickaxe') ? (float) HBHUB_MINER_DARK_PICKAXE : 1.0;
    $share = 0.0;
    foreach ($state['upgrades'] as $upgradeId) {
        if ($upgrades[$upgradeId]['type'] === 'click') {
            $value *= $upgrades[$upgradeId]['value'];
        } elseif ($upgrades[$upgradeId]['type'] === 'clickPct') {
            $share += $upgrades[$upgradeId]['value'];
        }
    }
    $value *= $effects['click'];
    $share += $effects['clickShare'] + (hbHubMinerMod($state, 'handsOnly') ? HBHUB_MINER_HANDS_SHARE : 0)
        + (hbHubMinerHasAnti($state, 'antiKnuckles') ? HBHUB_MINER_ANTI_CLICK_SHARE : 0);
    $production = $share > 0 ? hbHubMinerProduction($state) * hbHubMinerBuff($state, 'production', $time) : 0;
    return ($value + $share * $production) * hbHubMinerBuff($state, 'click', $time) * hbHubMinerEngineEffects($state)['click'];
}

/**
 * How many times a second the auto upgrades (Auto-Clicker Bot and Swarm) and skills click, together.
 */
function hbHubMinerAutoClicks(array $state): float
{
    $upgrades = hbHubMinerUpgrades();
    $clicks = 0.0;
    foreach ($state['upgrades'] as $upgradeId) {
        if ($upgrades[$upgradeId]['type'] === 'auto') {
            $clicks += $upgrades[$upgradeId]['value'];
        }
    }
    return $clicks * (hbHubMinerHasDark($state, 'darkClockwork') ? 2 : 1) + hbHubMinerSkillEffects($state)['auto'];
}

/**
 * All the ore per second at $time: the buildings (times a production comet, and not at all in Hands Only) and the
 * auto-clickers. $time PHP_INT_MAX gives the steady rate, without comets, as the leaderboard shows it.
 */
function hbHubMinerRate(array $state, int $time): float
{
    $rate = hbHubMinerMod($state, 'handsOnly') ? 0.0 : hbHubMinerProduction($state) * hbHubMinerBuff($state, 'production', $time);
    $autoClicks = hbHubMinerAutoClicks($state);
    if ($autoClicks > 0) {
        $rate += $autoClicks * hbHubMinerClickValue($state, $time);
    }
    return hbHubMinerFinite($rate);
}

function hbHubMinerEarn(array &$state, float $ore): void
{
    // Never past the biggest float: INF can't be saved as JSON, so the save would fail from then on. NaN ore (which
    // can't be saved either) adds nothing.
    $ore = is_nan($ore) ? 0.0 : $ore;
    foreach (['ore', 'runOre', 'universeOre', 'allOre'] as $key) {
        $state[$key] = min($state[$key] + $ore, PHP_FLOAT_MAX);
    }
}

/**
 * How long comet number $n waits after the one before, in ms.
 */
function hbHubMinerCometWait(array $state, int $n): int
{
    [$min, $max] = HBHUB_MINER_COMET_WAIT_MS;
    $wait = $min + hbHubMinerRandom($state['seed'], $n, HBHUB_MINER_SALT_COMET_WAIT) * ($max - $min);
    $wait = (hbHubMinerHas($state, 'radar') ? $wait / 2 : $wait) * hbHubMinerSkillEffects($state)['cometWait']
        * hbHubMinerEngineEffects($state)['cometWait'];
    return (int) floor(hbHubMinerBounceNode($state, 'cometSeason') ? $wait * HBHUB_MINER_BOUNCE_COMET_WAIT : $wait);
}

/**
 * How long a comet stays on screen, in ms: doubled with Comet Magnet, times the skills, plus the Engine's and the
 * Milky Way's (Geomagnetic Field).
 */
function hbHubMinerCometStay(array $state): int
{
    return (int) floor((hbHubMinerHas($state, 'magnet') ? HBHUB_MINER_COMET_STAY_MS * 2 : HBHUB_MINER_COMET_STAY_MS)
        * hbHubMinerSkillEffects($state)['cometStay']) + hbHubMinerEngineEffects($state)['cometStay']
        + (int) hbHubMinerMilkyEffects($state)['cometStay'];
}

/**
 * How long a comet's effect lasts, in ms: its own 'ms', doubled with Tail Collector, times the comet skills, and for
 * the Golden ones (not Diamond Comets) times the Engine's.
 */
function hbHubMinerCometLength(array $state, string $kind): int
{
    return (int) floor(HBHUB_MINER_COMETS[$kind]['ms'] * (hbHubMinerHas($state, 'tail') ? 2 : 1) * hbHubMinerSkillEffects($state)['cometLength']
        * ($kind === 'diamond' ? 1 : hbHubMinerEngineEffects($state)['cometLength']));
}

/**
 * The chance a comet is a Diamond Comet before the pity (0 without Lucky Stars or Strange Diamonds).
 */
function hbHubMinerDiamondChance(array $state): float
{
    $diamondChance = (hbHubMinerHas($state, 'luckyStars') ? HBHUB_MINER_DIAMOND_CHANCE : 0) + hbHubMinerSkillEffects($state)['diamond'];
    if ($diamondChance > 0) { // Project Starbound's Plasma Chamber only adds to a chance there is
        $diamondChance += hbHubMinerEngineEffects($state)['diamond'];
    }
    return $diamondChance;
}

/**
 * What the current comet does when caught (a key of HBHUB_MINER_COMETS). It can be a Diamond Comet with Lucky Stars or
 * Strange Diamonds, more likely the longer it's been since the last one (diamondPity, up to HBHUB_MINER_DIAMOND_PITY_MAX
 * unless the chance is higher than that by itself).
 */
function hbHubMinerCometKind(array $state): string
{
    $n = $state['comet']['n'];
    $diamondChance = hbHubMinerDiamondChance($state);
    if ($diamondChance > 0) {
        $pityMax = hbHubMinerHasCleared($state, 'tier2') ? HBHUB_MINER_CLEARED_PITY_MAX : HBHUB_MINER_DIAMOND_PITY_MAX;
        $diamondChance = max($diamondChance, min($pityMax, $diamondChance + $state['diamondPity'] * HBHUB_MINER_DIAMOND_PITY_STEP));
    }
    if ($diamondChance > 0 && hbHubMinerRandom($state['seed'], $n, HBHUB_MINER_SALT_DIAMOND) < $diamondChance) {
        return 'diamond';
    }
    $roll = hbHubMinerRandom($state['seed'], $n, HBHUB_MINER_SALT_COMET_KIND);
    return $roll < 0.45 ? 'frenzy' : ($roll < 0.9 ? 'lucky' : 'storm');
}

/**
 * Counts the current comet towards the Diamond pity just before the next one is lined up (caught or flown past, it's
 * the same comet that showed up): back to 0 for a Diamond Comet, one more for any other while Diamonds can come.
 */
function hbHubMinerCometGone(array &$state, string $kind): void
{
    if ($kind === 'diamond') {
        $state['diamondPity'] = 0;
    } elseif (hbHubMinerDiamondChance($state) > 0) {
        $state['diamondPity']++;
    }
}

/**
 * Lines up the comets that flew past uncaught before the game's time: each next one waits after the one before left
 * the screen, so it comes out the same however often this is called. After a long time away, the first comet is just
 * put after now.
 */
function hbHubMinerCometsPassed(array &$state): void
{
    for ($skipped = 0; $state['tick'] > $state['comet']['at'] + hbHubMinerCometStay($state); $skipped++) {
        $leftAt = $state['comet']['at'] + hbHubMinerCometStay($state);
        hbHubMinerCometGone($state, hbHubMinerCometKind($state));
        $state['comet']['n']++;
        $state['comet']['at'] = ($skipped < 10000 ? $leftAt : $state['tick']) + hbHubMinerCometWait($state, $state['comet']['n']);
    }
}

/**
 * Moves the game on to $to (Unix ms): ore mined meanwhile, comet effects running out on time, and comets flying past.
 * Time after $fullUntil is time away, mined at HBHUB_MINER_OFFLINE_RATE (or the Engine's, doubled with Time Dilation,
 * times Time Loop). Time before it counts towards the "playing" Engine Shift ($given: see hbHubMinerShift()).
 * $runOreGoal: stops early, at the first ms the ore mined this run reaches it (an Anomaly's goal that grows with time,
 * see hbHubMinerAdvanceGame()); the rate is the same all through a piece, so that ms is worked out the same here and
 * in the script. Returns the ore mined while away.
 */
function hbHubMinerAdvance(array &$state, int $to, int $fullUntil = PHP_INT_MAX, ?array &$given = null, float $runOreGoal = INF): float
{
    $offlineOre = 0.0;
    while ($state['tick'] < $to && $state['runOre'] < $runOreGoal) {
        // In pieces, so the rate is the same all through each: up to an effect or boost running out, going away, or
        // midnight (UTC, for the Shifts, which start over then)
        $next = $to;
        foreach ($state['buffs'] as $buff) {
            if ($buff['until'] > $state['tick'] && $buff['until'] < $next) {
                $next = $buff['until'];
            }
        }
        foreach ($state['boosts'] as $until) {
            if ($until > $state['tick'] && $until < $next) {
                $next = $until;
            }
        }
        if ($fullUntil > $state['tick'] && $fullUntil < $next) {
            $next = $fullUntil;
        }
        $midnight = (int) ((floor($state['tick'] / HBHUB_MINER_DAY_MS) + 1) * HBHUB_MINER_DAY_MS);
        if ($midnight < $next) {
            $next = $midnight;
        }
        // Entropy's next halving (hbHubMinerEntropy())
        $steps = intdiv((int) max(0, $state['tick'] - $state['runStarted']), hbHubMinerEntropyMs($state));
        if (hbHubMinerMod($state, 'entropy') && $steps < hbHubMinerEntropySteps($state)) {
            $halving = $state['runStarted'] + ($steps + 1) * hbHubMinerEntropyMs($state);
            if ($halving < $next) {
                $next = $halving;
            }
        }
        // Ignition starting or running out (hbHubMinerIgnition())
        foreach ([$state['engineIgnited'], $state['engineIgnited'] + HBHUB_MINER_IGNITION_MS] as $edge) {
            if ($state['engineIgnited'] > 0 && $edge > $state['tick'] && $edge < $next) {
                $next = $edge;
            }
        }
        // The Afterglow running out (hbHubMinerAfterglow())
        if ($state['afterglow'] > $state['tick'] && $state['afterglow'] < $next) {
            $next = $state['afterglow'];
        }
        // A drill's ability running out (hbHubMinerAbilityOn()), in the player's own game
        if ($state['milkyWay'] !== null && $state['mods'] === []) {
            foreach ($state['milkyWay']['abilities'] as $abilityId => $at) {
                $end = $at + HBHUB_MINER_DRILL_ABILITIES[$abilityId]['ms'];
                if ($end > $state['tick'] && $end < $next) {
                    $next = $end;
                }
            }
            $edge = hbHubMinerStormEdge($state);
            if ($edge !== null && $edge < $next) { // a dust storm starting or ending
                $next = $edge;
            }
        }

        $rate = hbHubMinerRate($state, $state['tick']);
        $share = $state['tick'] >= $fullUntil ? hbHubMinerEngineEffects($state)['offline'] * (hbHubMinerHasDark($state, 'timeDilation') ? 2 : 1)
            * hbHubMinerSkillEffects($state)['offline'] : 1.0;
        $ore = $rate * ($next - $state['tick']) / 1000 * $share;
        if ($runOreGoal < INF && $ore > 0 && $state['runOre'] + $ore >= $runOreGoal) { // the goal is reached in this piece
            $next = min($next, $state['tick'] + max(1, (int) ceil(($runOreGoal - $state['runOre']) / $ore * ($next - $state['tick']))));
            $ore = $rate * ($next - $state['tick']) / 1000 * $share;
        }
        if ($state['tick'] >= $fullUntil) {
            $offlineOre = hbHubMinerFinite($offlineOre + $ore); // never INF: the offline ore is sent as JSON
        } else {
            hbHubMinerShift($state, 'playing', $next - $state['tick'], $given);
        }
        hbHubMinerEarn($state, $ore);
        if ($state['milkyWay'] !== null) { // the Milky Way's drills: HBHUB_MINER_DRILL_AWAY while away (and its own perks)
            hbHubMinerDrillsDig($state, $next - $state['tick'], $state['tick'] >= $fullUntil);
        }
        $state['tick'] = $next;
        $state['buffs'] = array_filter($state['buffs'], static fn (array $buff): bool => $buff['until'] > $next);
        $state['boosts'] = array_filter($state['boosts'], static fn (int $until): bool => $until > $next);
    }
    hbHubMinerCometsPassed($state);
    return $offlineOre;
}

/**
 * Whether an upgrade shows up in the store (bought or not): its need (ore this run, buildings owned, comets caught,
 * upgrades bought). None ever does in Bare Metal.
 */
function hbHubMinerUpgradeUnlocked(array $state, array $upgrade): bool
{
    if (hbHubMinerMod($state, 'bareMetal')) {
        return false;
    }
    $need = $upgrade['need'];
    if (isset($need['ore']) && $state['runOre'] < $need['ore']) {
        return false;
    }
    if (isset($need['comets']) && $state['comets'] < $need['comets']) {
        return false;
    }
    foreach ($need['upgrades'] ?? [] as $upgradeId) {
        if (!hbHubMinerHas($state, $upgradeId)) {
            return false;
        }
    }
    foreach ($need['owned'] ?? [] as $buildingId => $count) {
        if ($state['buildings'][$buildingId] < $count) {
            return false;
        }
    }
    return true;
}

/**
 * The Dark Matter all the ore mined in this universe is worth together, before Antimatter and Matter Converter (see
 * hbHubMinerWarpGain()): the cube root of how many HBHUB_MINER_DARK_UNITs it is (so 1 for a billion, 10 for a
 * trillion, 100 for a quadrillion). A Warp Jump gives what that's gone up by since the last one. A square root made
 * every jump double the one before, until the numbers ran away. A float like the script's, as it can go past what an
 * int holds.
 */
function hbHubMinerDarkTotal(float $universeOre): float
{
    // ** (1 / 3) is a hair off (1000 gives 9.999...), so it's put right with whole numbers, which are exact. It's
    // never more than one off, so once each way (a loop never stopped on huge numbers, where + 1 changes nothing).
    $units = $universeOre / HBHUB_MINER_DARK_UNIT;
    $total = floor($units ** (1 / 3));
    if (($total + 1) ** 3 <= $units) {
        $total++;
    }
    if ($total > 0 && $total ** 3 > $units) {
        $total--;
    }
    return $total;
}

/**
 * The Dark Matter a Warp Jump would give now, or 0 when it can't be done yet (HBHUB_MINER_WARP_ORE not mined this run).
 * Antimatter (and Matter Converter and the skills) make the whole total bigger, which only ever goes up within a
 * universe. Antimatter only by the square root of what it does to production: with all of it, each Big Crunch gave
 * Antimatter in proportion to what you had (it speeds up the ore, the Dark Matter that ore is worth, and the Dark
 * Matter bonus to the ore), so it doubled again and again, faster each time, until it ran into Infinity and the
 * save couldn't be written any more.
 */
function hbHubMinerWarpGain(array $state): float
{
    if ($state['runOre'] < HBHUB_MINER_WARP_ORE) {
        return 0;
    }
    $total = floor(hbHubMinerDarkTotal($state['universeOre']) * sqrt(hbHubMinerAntiMultiplier($state))
        * (hbHubMinerHasAnti($state, 'converter') ? 2 : 1) * hbHubMinerSkillEffects($state)['darkGain'] * hbHubMinerEngineEffects($state)['darkGain']);
    return max(0, $total - $state['darkEarned']);
}

/**
 * The Antimatter the Dark Matter earned in a universe is worth: the square root of how many HBHUB_MINER_ANTI_UNITs it
 * is (so 4 for 2,000, 10 for 10,000, 20 for 40,000), put right with whole numbers so it's exact. (Counting up one by
 * one got slow once Dark Matter ran into the trillions.) The square root is never more than one off, so it's put right
 * once each way: a loop never stopped on huge numbers, where adding 1 no longer changes a float.
 */
function hbHubMinerAntiTotal(float $darkEarned): float
{
    $total = floor(sqrt($darkEarned / HBHUB_MINER_ANTI_UNIT));
    if (($total + 1) ** 2 * HBHUB_MINER_ANTI_UNIT <= $darkEarned) {
        $total++;
    }
    if ($total > 0 && $total ** 2 * HBHUB_MINER_ANTI_UNIT > $darkEarned) {
        $total--;
    }
    return $total;
}

/**
 * The Antimatter a Big Crunch would give now, or 0 when it can't be done yet (HBHUB_MINER_CRUNCH_DARK not earned in
 * this universe, less with Shallow Universe). Dark Matter starts over with every crunch, so each one gives what all of
 * it is worth, times the Antimatter skills (and twice that with Mirror Universe).
 */
function hbHubMinerCrunchGain(array $state): float
{
    $effects = hbHubMinerSkillEffects($state);
    return $state['darkEarned'] >= HBHUB_MINER_CRUNCH_DARK * $effects['crunchDark']
        ? floor(hbHubMinerAntiTotal((float) $state['darkEarned']) * $effects['antiGain'] * hbHubMinerEngineEffects($state)['antiGain']
            * (hbHubMinerHasAnti($state, 'mirrorUniverse') ? 2 : 1)) : 0;
}

/**
 * The Strange Matter the Antimatter earned in a multiverse is worth: one for every step it's passed, the steps being
 * HBHUB_MINER_STRANGE_UNIT times each of HBHUB_MINER_STRANGE_STEPS times a power of ten (so with 1,000 and 20 steps: 1
 * at 1,000, 21 at 10,000, 41 at 100,000). It has to grow this slowly: for a while it was a cube root, but once the
 * cheap skills were learned, the Strange Matter bonus and the skills lifted the Antimatter a multiverse reaches from
 * about 10^9 to 10^29, and the whole tree was learned within an hour of the first rip, with billions of Strange Matter
 * after it (which can't be taken back). With steps it's at most 20 for every ten times as much. Only multiplications
 * and comparisons, so the script gets exactly the same.
 */
function hbHubMinerStrangeTotal(float $antimatterEarned): int
{
    $total = 0;
    $decade = (float) HBHUB_MINER_STRANGE_UNIT;
    while ($decade * 10 <= $antimatterEarned && $decade * 10 < INF) {
        $decade *= 10;
        $total += count(HBHUB_MINER_STRANGE_STEPS);
    }
    foreach (HBHUB_MINER_STRANGE_STEPS as $step) {
        if ($decade * $step <= $antimatterEarned) {
            $total++;
        }
    }
    return $total;
}

/**
 * The Strange Matter a Big Rip would give now, or 0 when it can't be done yet (HBHUB_MINER_RIP_ANTI not earned in this
 * multiverse). Like a Warp Jump, it's only what this multiverse is worth (times the Strange Matter skills) on top of
 * all the Strange Matter ever earned, so each rip has to beat the best one before it. When every rip gave all it was
 * worth, the Strange Matter bonus made the next 10,000 Antimatter quicker each time, until rips took seconds and the
 * whole tree was learned three hours after the first one.
 */
function hbHubMinerRipGain(array $state): int
{
    if ($state['antimatterEarned'] < HBHUB_MINER_RIP_ANTI) {
        return 0;
    }
    $total = (int) floor(hbHubMinerStrangeTotal((float) $state['antimatterEarned'])
        * hbHubMinerSkillEffects($state)['strangeGain'] * (1 + hbHubMinerMilkyEffects($state)['strangeGain']));
    return max(0, $total - $state['strangeEarned']);
}

/**
 * Clicks the asteroid $count times at the game's time. $auto: the page found they look like an auto-clicker's, so each
 * only mines HBHUB_MINER_AUTO_VALUE. Returns the ore mined.
 */
function hbHubMinerClick(array &$state, int $count, bool $auto = false): float
{
    $effects = hbHubMinerSkillEffects($state);
    $value = hbHubMinerClickValue($state, $state['tick']) * ($auto ? HBHUB_MINER_AUTO_VALUE : 1);
    $canCrit = hbHubMinerHas($state, 'crit') || $effects['crit'] > 0;
    $critChance = HBHUB_MINER_CRIT_CHANCE + $effects['crit'];
    $critMultiplier = HBHUB_MINER_CRIT_MULTIPLIER * $effects['critPower'];
    $mined = 0.0;
    for ($i = 0; $i < $count; $i++) {
        $ore = $value;
        if ($canCrit && hbHubMinerRandom($state['seed'], $state['clicks'], HBHUB_MINER_SALT_CRIT) < $critChance) {
            $ore *= $critMultiplier;
            $state['crits']++;
        }
        $state['clicks']++;
        $mined += $ore;
    }
    $state['clickOre'] += $mined;
    hbHubMinerEarn($state, $mined);
    return $mined;
}

/**
 * Catches the comet at the game's time, if it's on screen. Returns its kind, or null when there wasn't one (never
 * one in Dark Sky).
 */
function hbHubMinerCatchComet(array &$state): ?string
{
    $time = $state['tick'];
    if (hbHubMinerMod($state, 'darkSky') || $time < $state['comet']['at'] || $time > $state['comet']['at'] + hbHubMinerCometStay($state)) {
        return null;
    }

    $kind = hbHubMinerCometKind($state);
    $comet = HBHUB_MINER_COMETS[$kind];
    if ($comet['buff'] !== null) {
        // The same comet's effect starts over (also one an older save keeps under 'production' or 'click'), and the
        // others keep running alongside it
        $state['buffs'] = array_filter($state['buffs'], static fn (array $buff): bool => $buff['kind'] !== $kind);
        $state['buffs'][$kind] = [
            'kind' => $kind,
            'multiplier' => $comet['multiplier'] * hbHubMinerCometPower($state),
            'until' => $time + hbHubMinerCometLength($state, $kind),
        ];
    } else {
        // In Hands Only, a click's share of the buildings' production, which is all they make there
        $production = hbHubMinerProduction($state) * hbHubMinerBuff($state, 'production', $time)
            * (hbHubMinerMod($state, 'handsOnly') ? HBHUB_MINER_HANDS_SHARE : 1);
        [$min, $max] = HBHUB_MINER_LUCKY_SECONDS;
        $seconds = $min + hbHubMinerRandom($state['seed'], $state['comet']['n'], HBHUB_MINER_SALT_LUCKY) * ($max - $min);
        hbHubMinerEarn($state, ($production * $seconds + 13)
            * (hbHubMinerHas($state, 'stardust') ? 2 : 1) * hbHubMinerCometPower($state) * hbHubMinerSkillEffects($state)['luckyOre']);
    }
    $state['comets']++;
    if ($kind === 'diamond') {
        $state['diamonds']++;
    }
    hbHubMinerCometGone($state, $kind);
    $state['comet']['n']++;
    $state['comet']['at'] = $time + hbHubMinerCometWait($state, $state['comet']['n']);
    return $kind;
}

/**
 * When the Star Shard of $slot (a time / HBHUB_MINER_SHARD_SLOT_MS) shows up, in Unix ms: somewhere in its slot, by the
 * save's luck, early enough that it's gone again before the next slot starts.
 */
function hbHubMinerShardAt(array $state, int $slot): int
{
    return $slot * HBHUB_MINER_SHARD_SLOT_MS + (int) floor(hbHubMinerRandom($state['seed'], $slot, HBHUB_MINER_SALT_SHARD)
        * (HBHUB_MINER_SHARD_SLOT_MS - HBHUB_MINER_SHARD_STAY_MS));
}

/**
 * Catches the Star Shard on screen at $time (the game being played's time: the player's own game's, or an Anomaly's),
 * if there's one that hasn't been caught yet. Returns whether there was.
 */
function hbHubMinerCatchShard(array &$state, int $time): bool
{
    $slot = intdiv($time, HBHUB_MINER_SHARD_SLOT_MS);
    $at = hbHubMinerShardAt($state, $slot);
    if ($slot <= $state['shardSlot'] || $time < $at || $time > $at + HBHUB_MINER_SHARD_STAY_MS) {
        return false;
    }
    $state['shardSlot'] = $slot;
    $state['shards']++;
    $state['shardsCaught']++;
    return true;
}

/**
 * Diamond country: each of $count clicks on $planetId (Earth only, not auto-clicks) finds a Star Shard with a chance of
 * HBHUB_MINER_DIG_SHARD_CHANCE while the digging is between HBHUB_MINER_DIG_SHARD_FROM and _TO km. Rolled before the
 * clicks dig, at the depth the digging is at then, with the planet's click count as the roll's counter, so each click
 * gets its own roll even when a second's clicks come as one action.
 */
function hbHubMinerDigShards(array &$state, string $planetId, int $count): void
{
    $planet = $state['milkyWay']['planets'][$planetId];
    $depth = hbHubMinerDigDepth($state, $planetId); // a new borehole goes through diamond country too
    if ($planetId !== 'earth' || $depth < HBHUB_MINER_DIG_SHARD_FROM || $depth >= HBHUB_MINER_DIG_SHARD_TO) {
        return;
    }
    for ($i = 0; $i < $count; $i++) {
        if (hbHubMinerRandom($state['seed'], $planet['clicks'] + $i, HBHUB_MINER_SALT_DIG_SHARD) < HBHUB_MINER_DIG_SHARD_CHANCE) {
            $state['shards']++;
            $state['shardsCaught']++;
        }
    }
}

/**
 * Buys $itemId (a key of HBHUB_MINER_SHOP) for Star Shards, at the player's own game's time (see the kinds there).
 * Returns false when it can't be: not enough Star Shards, a skin or effect bought already, a boost, ore or comet in
 * an Anomaly, a boost that's as far ahead as it goes already, or a Comet Beacon with a comet on screen.
 */
function hbHubMinerShopBuy(array &$state, mixed $itemId): bool
{
    if (!is_string($itemId) || !isset(HBHUB_MINER_SHOP[$itemId])) {
        return false;
    }
    $item = HBHUB_MINER_SHOP[$itemId];
    $isKept = in_array($item['kind'], ['skin', 'effect'], true);
    if ($state['shards'] < $item['cost'] || ($isKept ? in_array($itemId, $state['bought'], true) : $state['anomaly'] !== null)) {
        return false;
    }

    $time = $state['tick'];
    if ($item['kind'] === 'boost') {
        $until = min(max($state['boosts'][$itemId] ?? 0, $time) + $item['ms'], $time + HBHUB_MINER_SHOP_BOOST_MAX_MS);
        if ($until <= ($state['boosts'][$itemId] ?? 0)) {
            return false;
        }
        $state['boosts'][$itemId] = $until;
    } elseif ($item['kind'] === 'ore') {
        hbHubMinerEarn($state, max(hbHubMinerRate($state, PHP_INT_MAX) * $item['seconds'], (float) HBHUB_MINER_SHOP_ORE_MIN));
    } elseif ($item['kind'] === 'comet') {
        if ($time >= $state['comet']['at'] && $time <= $state['comet']['at'] + hbHubMinerCometStay($state)) {
            return false;
        }
        $state['comet']['at'] = $time;
    } else {
        $state['bought'][] = $itemId;
    }
    $state['shards'] -= $item['cost'];
    return true;
}

/**
 * The buildings a run starts with (id => how many, every building): the start skills', and Head Start's drones. None
 * in Minimalist and One Track, where they'd be past the limit or more than one kind, and none of the ones the Unstable
 * Vacuum destroyed.
 */
function hbHubMinerStartBuildings(array $state): array
{
    $start = array_fill_keys(array_keys(HBHUB_MINER_BUILDINGS), 0);
    if (hbHubMinerMod($state, 'minimalist') || hbHubMinerMod($state, 'oneTrack')) {
        return $start;
    }
    $start = array_replace($start, hbHubMinerSkillEffects($state)['start']);
    if (hbHubMinerHasDark($state, 'headStart')) {
        $start['drone'] = max($start['drone'], HBHUB_MINER_HEAD_START);
    }
    if (hbHubMinerBounceNode($state, 'headStartPlus')) {
        foreach (array_slice(array_keys(HBHUB_MINER_BUILDINGS), 0, HBHUB_MINER_BOUNCE_HEAD_START_KINDS) as $buildingId) {
            $start[$buildingId] = max($start[$buildingId], HBHUB_MINER_BOUNCE_HEAD_START);
        }
    }
    foreach ($state['destroyed'] as $buildingId) {
        $start[$buildingId] = 0;
    }
    if (hbHubMinerMod($state, 'gauntlet')) { // clicks mine nothing there, so without one a run could never start
        foreach (HBHUB_MINER_GAUNTLET_START as $buildingId => $count) {
            $start[$buildingId] = max($start[$buildingId], $count);
        }
    }
    return $start;
}

/**
 * Starts a new run, for a Warp Jump, Big Crunch or Big Rip: ore, buildings and upgrades start over, apart from the click
 * upgrades with Persistent Memory, Bulk Buying, Max Buying and the comet upgrades with Eternal Blueprints, the upgrades the keep
 * skills keep, the drones from Head Start, the buildings from the start skills and the ore from Big Bang Leftovers or
 * Strange Leftovers. In Bare Metal no upgrade is kept.
 */
function hbHubMinerNewRun(array &$state): void
{
    $upgrades = hbHubMinerUpgrades();
    $effects = hbHubMinerSkillEffects($state);
    $kept = array_merge(hbHubMinerHasDark($state, 'memory') ? HBHUB_MINER_CLICK_TYPES : [],
        hbHubMinerHasAnti($state, 'eternal') ? HBHUB_MINER_ETERNAL_TYPES : [], $effects['keep']);
    $state['upgrades'] = hbHubMinerMod($state, 'bareMetal') ? [] : array_values(array_filter($state['upgrades'], static fn (string $id): bool =>
        in_array($upgrades[$id]['type'], $kept, true)));
    $state['buildings'] = hbHubMinerStartBuildings($state);
    $state['ore'] = (float) max(hbHubMinerHasAnti($state, 'leftovers') ? HBHUB_MINER_LEFTOVER_ORE : 0, $effects['startOre']);
    $state['runOre'] = 0.0;
    $state['buffs'] = [];
    $state['runStarted'] = $state['tick'];
}

/**
 * Warp Jump: everything of this run starts over (hbHubMinerNewRun()), for the Dark Matter it's worth. In the Unstable
 * Vacuum, the building there's most of goes for good first (the dearer one when two are level). Returns false when it
 * can't be done yet, and always in Iron Universe.
 */
function hbHubMinerWarp(array &$state): bool
{
    $gain = hbHubMinerWarpGain($state);
    if ($gain < 1 || hbHubMinerMod($state, 'ironUniverse')) {
        return false;
    }

    if (hbHubMinerMod($state, 'unstableVacuum')) {
        $most = null;
        foreach ($state['buildings'] as $buildingId => $count) {
            if ($count > 0 && ($most === null || $count >= $state['buildings'][$most])) {
                $most = $buildingId;
            }
        }
        if ($most !== null) {
            $state['destroyed'][] = $most;
        }
    }
    hbHubMinerNewRun($state);
    if ($gain >= $state['darkEarned']) {
        $state['flights']++; // Frequent Flyer Miles only counts these (see hbHubMinerNewState())
    }
    $state['dark'] += $gain;
    $state['darkEarned'] += $gain;
    $state['warps']++;
    if (hbHubMinerMod($state, 'echoHands')) {
        $state['echoWarps']++; // Recoil
    }
    return true;
}

/**
 * Big Crunch: the whole universe starts over, the run (hbHubMinerNewRun()) and the Dark Matter with it, and its
 * upgrades too unless you have Dark Echo, for the Antimatter it's worth. Returns false when it can't be done yet.
 */
function hbHubMinerCrunch(array &$state): bool
{
    $gain = hbHubMinerCrunchGain($state);
    if ($gain < 1) {
        return false;
    }

    $state['dark'] = 0;
    $state['darkEarned'] = 0;
    if (!hbHubMinerHasAnti($state, 'echo') && !hbHubMinerBounceNode($state, 'darkMemory')) {
        $state['darkUpgrades'] = [];
    }
    $state['universeOre'] = 0.0;
    $state['antimatter'] += $gain;
    $state['antimatterEarned'] += $gain;
    $state['crunches']++;
    $state['echoWarps'] = 0; // Recoil starts over
    hbHubMinerNewRun($state); // after the Dark Matter upgrades are gone, so Head Start etc. only count when kept
    return true;
}

/**
 * Big Rip: the whole multiverse starts over, everything a Big Crunch starts over and the Antimatter with it, and its
 * upgrades too unless you have Antimatter Echo (and with them Dark Echo, which keeps the Dark Matter upgrades), for the
 * Strange Matter it's worth. Returns false when it can't be done yet.
 */
function hbHubMinerRip(array &$state): bool
{
    $gain = hbHubMinerRipGain($state);
    if ($gain < 1) {
        return false;
    }

    $state['strange'] += $gain;
    $state['strangeEarned'] += $gain;
    $state['rips']++;
    hbHubMinerNewMultiverse($state);
    return true;
}

/**
 * What a Big Rip starts over (an Anomaly starts the same way): Antimatter and its upgrades (unless Antimatter Echo
 * keeps them, or Anti Memory), Dark Matter and its upgrades (unless Dark Echo or Dark Memory does), the universe and
 * the run.
 */
function hbHubMinerNewMultiverse(array &$state): void
{
    if (!hbHubMinerSkillEffects($state)['keepAnti'] && !hbHubMinerBounceNode($state, 'antiMemory')) {
        $state['antiUpgrades'] = [];
    }
    $state['antimatter'] = 0;
    $state['antimatterEarned'] = 0;
    if (!hbHubMinerHasAnti($state, 'echo') && !hbHubMinerBounceNode($state, 'darkMemory')) {
        $state['darkUpgrades'] = [];
    }
    $state['dark'] = 0;
    $state['darkEarned'] = 0;
    $state['universeOre'] = 0.0;
    hbHubMinerNewRun($state);
}

// ----- The Big Bounce (HBHUB_MINER_BOUNCE_*): the player's own game's only, so in an Anomaly's game there are no
// bounces and no nodes (its copy of the save keeps the numbers, but nothing reads them there).

/**
 * The Big Bounces that count in this game: the save's, or 0 in an Anomaly's game.
 */
function hbHubMinerBounces(array $state): int
{
    return $state['mods'] === [] ? (int) $state['bounces'] : 0;
}

/**
 * Whether the player has the Bounce tree node $nodeId (HBHUB_MINER_BOUNCE_NODES) and it counts here: never in an
 * Anomaly's game.
 */
function hbHubMinerBounceNode(array $state, string $nodeId): bool
{
    return $state['mods'] === [] && in_array($nodeId, $state['bounceTree'], true);
}

/**
 * What the bounces do to production: HBHUB_MINER_BOUNCE_BONUS for each, the first HBHUB_MINER_BOUNCE_BONUS_MAX only,
 * multiplied up (hbHubMinerPowInt()) so the script gets exactly the same.
 */
function hbHubMinerBounceBonus(array $state): float
{
    return hbHubMinerPowInt(HBHUB_MINER_BOUNCE_BONUS, min(hbHubMinerBounces($state), HBHUB_MINER_BOUNCE_BONUS_MAX));
}

/**
 * The Human Knowledge the bounces have added (hbHubMinerMilkyStat()): HBHUB_MINER_BOUNCE_KNOWLEDGE times n for bounce n,
 * all of them added up, twice that with Archivist.
 */
function hbHubMinerBounceKnowledge(array $state): float
{
    $bounces = hbHubMinerBounces($state);
    $total = (float) intdiv($bounces * ($bounces + 1), 2) * HBHUB_MINER_BOUNCE_KNOWLEDGE;
    return hbHubMinerBounceNode($state, 'archivist') ? $total * 2 : $total;
}

/** The ore the next Big Bounce needs mined in one run: HBHUB_MINER_BOUNCE_GOALS by how many there have been. */
function hbHubMinerBounceGoal(array $state): float
{
    return HBHUB_MINER_BOUNCE_GOALS[min($state['bounces'], count(HBHUB_MINER_BOUNCE_GOALS) - 1)];
}

/**
 * The Bounce Points a Big Bounce would give now, or 0 when it can't be done (the goal not mined in this run, or in an
 * Anomaly). The first gives HBHUB_MINER_BOUNCE_POINTS; each later one that many times HBHUB_MINER_BOUNCE_REFERENCE_MS
 * over the time since the last, that time counted as at least HBHUB_MINER_BOUNCE_FASTEST_MS, whole numbers only, never
 * less than 1. Then x1.5 with Quick Learner, and hbHubMinerBounceExcess() on top.
 */
function hbHubMinerBounceGain(array $state): int
{
    if ($state['mods'] !== [] || $state['anomaly'] !== null || $state['runOre'] < hbHubMinerBounceGoal($state)) {
        return 0;
    }
    $points = HBHUB_MINER_BOUNCE_POINTS;
    if ($state['bounces'] > 0) {
        $ms = max($state['tick'] - $state['bounceStarted'], HBHUB_MINER_BOUNCE_FASTEST_MS);
        $points = max(1, intdiv(HBHUB_MINER_BOUNCE_POINTS * HBHUB_MINER_BOUNCE_REFERENCE_MS, $ms));
    }
    $points = hbHubMinerBounceNode($state, 'quickLearner') ? intdiv($points * HBHUB_MINER_BOUNCE_LEARNER, 2) : $points;
    return $points + hbHubMinerBounceExcess($state);
}

/**
 * The Bounce Points a bounce adds for the Strange Matter earned above the softcap now (hbHubMinerStrangeSoftcap()): one
 * for each whole HBHUB_MINER_BOUNCE_EXCESS_RATE of it, 0 when it's under. For everyone, on top of the other points.
 */
function hbHubMinerBounceExcess(array $state): int
{
    return intdiv(max(0, (int) $state['strangeEarned'] - hbHubMinerStrangeSoftcap($state)), HBHUB_MINER_BOUNCE_EXCESS_RATE);
}

/**
 * Big Bounce: everything a Big Rip starts over (hbHubMinerNewMultiverse(), where Dark Memory and Anti Memory keep their
 * upgrades), and the Strange Matter and skills too, for Bounce Points. Strange Memory keeps HBHUB_MINER_BOUNCE_KEEP %
 * of the Strange Matter earned, 1 % more for each Deep Memory level (as Strange Matter to spend, too), Muscle Memory the skills; the
 * first bounce gives both (HBHUB_MINER_BOUNCE_FREE). Counts, achievements, the Engine, Anomalies, the Milky Way and the
 * Shard Shop stay. Returns false when it can't be done.
 */
function hbHubMinerBounce(array &$state): bool
{
    $points = hbHubMinerBounceGain($state);
    if ($points < 1) {
        return false;
    }

    if ($state['bounces'] > 0) {
        $ms = $state['tick'] - $state['bounceStarted'];
        $state['bounceBest'] = $state['bounceBest'] > 0 ? min($state['bounceBest'], $ms) : $ms;
    } else {
        foreach (HBHUB_MINER_BOUNCE_FREE as $nodeId) {
            $state['bounceTree'][] = $nodeId;
        }
        $state['bounceTree'] = array_values(array_filter(array_keys(HBHUB_MINER_BOUNCE_NODES),
            static fn (string $nodeId): bool => in_array($nodeId, $state['bounceTree'], true)));
    }
    $state['bounces']++;
    $state['bouncePoints'] += $points;
    $state['bounceStarted'] = $state['tick'];

    $kept = hbHubMinerBounceNode($state, 'strangeMemory')
        ? intdiv((int) $state['strangeEarned'] * (HBHUB_MINER_BOUNCE_KEEP + $state['bounceDeep']), 100) : 0;
    $state['strange'] = $kept;
    $state['strangeEarned'] = $kept;
    if (!hbHubMinerBounceNode($state, 'muscleMemory')) {
        $state['skills'] = [];
    }
    if (!hbHubMinerBounceNode($state, 'antiMemory')) {
        $state['antiUpgrades'] = [];
    }
    if (!hbHubMinerBounceNode($state, 'darkMemory')) {
        $state['darkUpgrades'] = [];
    }
    hbHubMinerNewMultiverse($state);
    return true;
}

/**
 * What the next Deep Memory level costs in Bounce Points, or 0 when all of them are bought.
 */
function hbHubMinerBounceDeepCost(array $state): int
{
    return $state['bounceDeep'] >= HBHUB_MINER_BOUNCE_DEEP_MAX ? 0 : HBHUB_MINER_BOUNCE_DEEP_BASE + HBHUB_MINER_BOUNCE_DEEP_STEP * $state['bounceDeep'];
}

/**
 * Buys the Bounce tree node $nodeId with Bounce Points, or the next level of Deep Memory (after Strange Memory).
 * Returns false when it's not one, is had already (all its levels), or costs more than there is.
 */
function hbHubMinerBounceBuy(array &$state, mixed $nodeId): bool
{
    if ($nodeId === 'deepMemory') {
        $cost = hbHubMinerBounceDeepCost($state);
        if ($cost < 1 || $state['bouncePoints'] < $cost || !in_array('strangeMemory', $state['bounceTree'], true)) {
            return false;
        }
        $state['bouncePoints'] -= $cost;
        $state['bounceDeep']++;
        return true;
    }
    if (!is_string($nodeId) || !isset(HBHUB_MINER_BOUNCE_NODES[$nodeId]) || in_array($nodeId, $state['bounceTree'], true)
        || $state['bouncePoints'] < HBHUB_MINER_BOUNCE_NODES[$nodeId]['cost'] || HBHUB_MINER_BOUNCE_NODES[$nodeId]['cost'] < 1) {
        return false;
    }
    $state['bouncePoints'] -= HBHUB_MINER_BOUNCE_NODES[$nodeId]['cost'];
    $state['bounceTree'][] = $nodeId;
    $state['bounceTree'] = array_values(array_filter(array_keys(HBHUB_MINER_BOUNCE_NODES),
        static fn (string $id): bool => in_array($id, $state['bounceTree'], true)));
    return true;
}

// ----- The Milky Way (HBHUB_MINER_PLANETS, HBHUB_MINER_LAYER_PERKS and HBHUB_MINER_ELECTRONS). All of it is the player's
// own game's: its actions can't be done in an Anomaly, and nothing is dug in an Anomaly's game (its copy of 'milkyWay'
// only brings the perks along).

/**
 * How deep $planetId goes (km): the bottom of its last layer, its centre.
 */
function hbHubMinerPlanetEnd(string $planetId): float
{
    $layers = HBHUB_MINER_PLANETS[$planetId]['layers'];
    return (float) end($layers)['to'];
}

/**
 * Whether $planetId can be dug again from the top after its centre (HBHUB_MINER_BOREHOLE_DIG): every planet with
 * layers, unless it says 'boreholes' => false.
 */
function hbHubMinerHasBoreholes(string $planetId): bool
{
    $planet = HBHUB_MINER_PLANETS[$planetId] ?? null;
    return $planet !== null && ($planet['layers'] ?? []) !== [] && ($planet['boreholes'] ?? true) !== false;
}

/**
 * How many of $planetId's boreholes count toward the borehole bonus: its 'boreholeCap', HBHUB_MINER_BOREHOLE_CAP when it
 * has none.
 */
function hbHubMinerBoreholeCap(string $planetId): int
{
    return (int) (HBHUB_MINER_PLANETS[$planetId]['boreholeCap'] ?? HBHUB_MINER_BOREHOLE_CAP);
}

/**
 * The boreholes' part of the dig bonus: 'counted' (every planet's finished holes up to its own cap, each worth
 * HBHUB_MINER_BOREHOLE_DIG), 'extra' (the holes past the caps) and 'soft' (what those add: the geometric series of
 * HBHUB_MINER_BOREHOLE_SOFT, summed by multiplying, not with a power, so PHP and the script get the same numbers, and
 * no more than 200 terms: a hole past those would add less than a billionth, and the sum stays under the most).
 */
function hbHubMinerBoreholeBonus(array $state): array
{
    $counted = 0;
    $extra = 0;
    foreach ($state['milkyWay']['planets'] ?? [] as $planetId => $planet) {
        $holes = (int) ($planet['boreholes'] ?? 0);
        $cap = hbHubMinerBoreholeCap((string) $planetId);
        $counted += min($holes, $cap);
        $extra += max(0, $holes - $cap);
    }
    $soft = 0.0;
    $term = HBHUB_MINER_BOREHOLE_SOFT * (1 - HBHUB_MINER_BOREHOLE_SOFT_RATIO);
    for ($i = 0; $i < min($extra, 200); $i++) {
        $soft += $term;
        $term *= HBHUB_MINER_BOREHOLE_SOFT_RATIO;
    }
    return ['counted' => $counted, 'extra' => $extra, 'soft' => $soft];
}

/**
 * Whether $planetId has been dug to its centre.
 */
function hbHubMinerPlanetDone(array $state, string $planetId): bool
{
    $planet = $state['milkyWay']['planets'][$planetId] ?? null;
    return $planet !== null && $planet['depth'] >= hbHubMinerPlanetEnd($planetId) && ($planet['hole'] ?? null) === null;
}

/**
 * Whether $planetId's centre has ever been reached (its first hole, 'depth'), whatever borehole is being dug now.
 */
function hbHubMinerPlanetReached(array $state, string $planetId): bool
{
    $planet = $state['milkyWay']['planets'][$planetId] ?? null;
    return $planet !== null && $planet['depth'] >= hbHubMinerPlanetEnd($planetId);
}

/**
 * How deep the digging on $planetId is now: the borehole being dug ('hole'), otherwise the planet's 'depth'.
 */
function hbHubMinerDigDepth(array $state, string $planetId): float
{
    $planet = $state['milkyWay']['planets'][$planetId];
    return ($planet['hole'] ?? null) ?? $planet['depth'];
}

/**
 * The ids of the HBHUB_MINER_LAYER_PERKS reached so far, planet by planet and layer by layer from the top (the order
 * hbHubMinerMilkyEffects() adds them up in).
 */
function hbHubMinerLayerPerks(array $state): array
{
    $perks = [];
    foreach ($state['milkyWay']['planets'] ?? [] as $planetId => $planet) {
        $top = 0;
        foreach (HBHUB_MINER_PLANETS[$planetId]['layers'] as $layer) {
            if (isset($layer['perk']) && $planet['depth'] >= $top) {
                $perks[] = $layer['perk'];
            }
            $top = $layer['to'];
        }
        if ($planet['depth'] >= hbHubMinerPlanetEnd($planetId)) {
            $perks[] = HBHUB_MINER_PLANETS[$planetId]['centrePerk'];
        }
    }
    return $perks;
}

/**
 * What an electron at energy $level does: its 'value', plus HBHUB_MINER_EXCITE_STEP of it for each level.
 */
function hbHubMinerElectronValue(string $electronId, int $level): float
{
    return HBHUB_MINER_ELECTRONS[$electronId]['value'] * (1 + HBHUB_MINER_EXCITE_STEP * $level);
}

/**
 * What the Milky Way's layer perks and electrons do together: currency, dig, strangeGain, boreholeDig, knowledge, storm
 * (each added, 0.25 = +25%), cometStay (ms added), awayDig (multiplied by the perks, added to by the electrons) and planetDig
 * (planet id => dig added for that planet only, from the electrons with a 'target'). The perks first, then the
 * electrons in HBHUB_MINER_ELECTRONS order, like the script, so both add them up the same way.
 */
function hbHubMinerMilkyEffects(array $state): array
{
    $effects = ['currency' => 0.0, 'dig' => 0.0, 'strangeGain' => 0.0, 'cometStay' => 0.0, 'awayDig' => 1.0,
        'boreholeDig' => 0.0, 'knowledge' => 0.0, 'storm' => 0.0, 'planetDig' => []];
    if (($state['milkyWay'] ?? null) === null) {
        return $effects;
    }
    foreach (hbHubMinerLayerPerks($state) as $perkId) {
        $perk = HBHUB_MINER_LAYER_PERKS[$perkId];
        if (isset($perk['times'])) {
            $effects[$perk['type']] *= $perk['times'];
        } else {
            $effects[$perk['type']] += $perk['value'];
        }
    }
    foreach (HBHUB_MINER_ELECTRONS as $electronId => $electron) {
        if (!isset($state['milkyWay']['electrons'][$electronId])) {
            continue;
        }
        $value = hbHubMinerElectronValue($electronId, $state['milkyWay']['electrons'][$electronId]);
        if (isset($electron['target'])) { // one planet's digging
            $effects['planetDig'][$electron['target']] = ($effects['planetDig'][$electron['target']] ?? 0.0) + $value;
        } else {
            $effects[$electron['type']] += $value;
        }
    }
    if (hbHubMinerHasCleared($state, 'tier1')) {
        $effects['currency'] += HBHUB_MINER_CLEARED_CURRENCY;
    }
    // the main game's Big Crunches and Warp Jumps (all-time), on a log scale
    $effects['currency'] += hbHubMinerPrestigeBonus($state['crunches'], HBHUB_MINER_MILKY_CRUNCH_STEP, HBHUB_MINER_MILKY_CRUNCH_CAP_AT);
    $effects['dig'] += hbHubMinerPrestigeBonus($state['warps'], HBHUB_MINER_MILKY_WARP_STEP, HBHUB_MINER_MILKY_WARP_CAP_AT);
    // every Master node on any planet, then the boreholes finished (each planet's up to its cap, and the optional extra
    // from the ones past the caps)
    foreach ($state['milkyWay']['planets'] as $planet) {
        foreach ($planet['tree'] as $nodes) {
            if (in_array('ultimate', $nodes, true)) {
                $effects['dig'] += HBHUB_MINER_ULTIMATE_DIG;
            }
        }
    }
    $holes = hbHubMinerBoreholeBonus($state);
    $effects['dig'] += (HBHUB_MINER_BOREHOLE_DIG + $effects['boreholeDig']) * $holes['counted'] + $holes['soft'];
    return $effects;
}

/**
 * A prestige count's Milky Way bonus: $step x log10(1 + $count), the log rounded down to thousandths (as in
 * hbHubMinerDigFactor(), so a last-digit difference between PHP's log10 and the script's can't show), no more than
 * $capAt of them give (prestigeBonus() in spaceOreMiner.js).
 */
function hbHubMinerPrestigeBonus(int|float $count, float $step, int|float $capAt): float
{
    $log = min(floor(log10(1 + max(0, $count)) * 1000) / 1000, floor(log10($capAt) * 1000) / 1000);
    return $step * $log;
}

/**
 * How many times as fast digging $planetId goes: 1 + log10(the steady ore per second) / HBHUB_MINER_DIG_ORE_DIVISOR
 * (the log rounded down to thousandths, so a last-digit difference between PHP's log10 and the script's can't show),
 * times 1 + the dig effects (all planets', then this planet's own), times the Knowledge Level's 1 + level x
 * HBHUB_MINER_KNOWLEDGE_DIG, times the planet's 'gravity'.
 */
function hbHubMinerDigFactor(array $state, string $planetId): float
{
    $rate = min(hbHubMinerRate($state, PHP_INT_MAX), PHP_FLOAT_MAX);
    $log = $rate > 1 ? floor(log10($rate) * 1000) / 1000 : 0.0;
    $effects = hbHubMinerMilkyEffects($state);
    return (1 + $log / HBHUB_MINER_DIG_ORE_DIVISOR) * (1 + $effects['dig'] + ($effects['planetDig'][$planetId] ?? 0.0))
        * (1 + hbHubMinerKnowledgeLevel($state) * HBHUB_MINER_KNOWLEDGE_DIG) * (HBHUB_MINER_PLANETS[$planetId]['gravity'] ?? 1);
}

/**
 * The Knowledge Level: how many powers of HBHUB_MINER_KNOWLEDGE_BASE Human Knowledge has passed (floor(log_base)),
 * multiplied up instead of taken from log(), so the script gets exactly the same (knowledgeLevel() in spaceOreMiner.js).
 */
function hbHubMinerKnowledgeLevel(array $state): int
{
    $knowledge = hbHubMinerMilkyStat($state, 'knowledge');
    $level = 0;
    for ($next = (float) HBHUB_MINER_KNOWLEDGE_BASE; $knowledge >= $next; $next *= HBHUB_MINER_KNOWLEDGE_BASE) {
        $level++;
    }
    return $level;
}

/**
 * Whether $planetId is open: Earth once the Milky Way is, the others (HBHUB_MINER_PLANET_UNLOCKS) once the Knowledge
 * Level reaches theirs. Worked out each time, never stored (planetOpen() in spaceOreMiner.js).
 */
function hbHubMinerPlanetOpen(array $state, string $planetId): bool
{
    if ($state['milkyWay'] === null) {
        return false;
    }
    if (!array_key_exists($planetId, HBHUB_MINER_PLANET_UNLOCKS)) {
        return $planetId === 'earth';
    }
    return hbHubMinerKnowledgeLevel($state) >= HBHUB_MINER_PLANET_UNLOCKS[$planetId]['level'];
}

/**
 * How many of $drillId's tree nodes of $type (HBHUB_MINER_DRILL_TREE) are bought on $planetId.
 */
function hbHubMinerTreeCount(array $state, string $planetId, string $drillId, string $type): int
{
    $count = 0;
    foreach ($state['milkyWay']['planets'][$planetId]['tree'][$drillId] as $nodeId) {
        if (HBHUB_MINER_DRILL_TREE[$nodeId]['type'] === $type) {
            $count++;
        }
    }
    return $count;
}

/**
 * Whether $drillId's tree node $nodeId is bought on $planetId.
 */
function hbHubMinerHasNode(array $state, string $planetId, string $drillId, string $nodeId): bool
{
    return in_array($nodeId, $state['milkyWay']['planets'][$planetId]['tree'][$drillId], true);
}

/**
 * Whether the ability $abilityId (HBHUB_MINER_DRILL_ABILITIES) is running at the game's time: used no more than its
 * 'ms' ago. hbHubMinerAdvance() stops at the end of one, so it's the same all through each piece of time.
 */
function hbHubMinerAbilityOn(array $state, string $abilityId): bool
{
    $at = $state['milkyWay']['abilities'][$abilityId] ?? null;
    return $at !== null && $state['tick'] >= $at && $state['tick'] < $at + HBHUB_MINER_DRILL_ABILITIES[$abilityId]['ms'];
}

/**
 * Whether an ability of $type is running for $planetId (see hbHubMinerAbilityOn()).
 */
function hbHubMinerPlanetAbility(array $state, string $planetId, string $type): bool
{
    foreach (HBHUB_MINER_DRILL_ABILITIES as $abilityId => $ability) {
        if ($ability['planet'] === $planetId && $ability['type'] === $type && hbHubMinerAbilityOn($state, $abilityId)) {
            return true;
        }
    }
    return false;
}

/**
 * How many of $drillId can be owned on $planetId: HBHUB_MINER_DRILL_CAP, or its highest 'cap' node.
 */
function hbHubMinerDrillCap(array $state, string $planetId, string $drillId): int
{
    $cap = HBHUB_MINER_DRILL_CAP;
    foreach ($state['milkyWay']['planets'][$planetId]['tree'][$drillId] as $nodeId) {
        if (HBHUB_MINER_DRILL_TREE[$nodeId]['type'] === 'cap') {
            $cap = max($cap, HBHUB_MINER_DRILL_TREE[$nodeId]['value']);
        }
    }
    return $cap;
}

/**
 * The km a second all of $planetId's $drillId dig, before the speed-ups and the hardness: their 'km', times 2 for each
 * Faster node, more for each drill of the other kinds with Teamwork, times the Master node and times a Seismic Pulse.
 */
function hbHubMinerDrillOutput(array $state, string $planetId, string $drillId): float
{
    $planet = $state['milkyWay']['planets'][$planetId];
    $km = HBHUB_MINER_PLANETS[$planetId]['drills'][$drillId]['km'] * $planet['drills'][$drillId];
    foreach ($planet['tree'][$drillId] as $nodeId) {
        $node = HBHUB_MINER_DRILL_TREE[$nodeId];
        if ($node['type'] === 'speed' || $node['type'] === 'ultimate') {
            $km *= $node['value'];
        } elseif ($node['type'] === 'synergy') {
            $km *= 1 + $node['value'] * (array_sum($planet['drills']) - $planet['drills'][$drillId]);
        }
    }
    foreach (HBHUB_MINER_DRILL_ABILITIES as $abilityId => $ability) {
        if ($ability['planet'] === $planetId && $ability['type'] === 'drills' && hbHubMinerAbilityOn($state, $abilityId)) {
            $km *= $ability['value'];
        }
    }
    return $km;
}

/**
 * The km a second $planetId's drills dig together, before the speed-ups and the hardness (hbHubMinerDrillOutput()).
 */
function hbHubMinerDrillKm(array $state, string $planetId): float
{
    $km = 0.0;
    foreach (array_keys(HBHUB_MINER_PLANETS[$planetId]['drills']) as $drillId) {
        $km += hbHubMinerDrillOutput($state, $planetId, $drillId);
    }
    return $km;
}

/**
 * How much more of the currency what $drillId digs gives (1.5 with Rich Seams).
 */
function hbHubMinerDrillGeology(array $state, string $planetId, string $drillId): float
{
    return 1 + (hbHubMinerHasNode($state, $planetId, $drillId, 'rich') ? HBHUB_MINER_DRILL_TREE['rich']['value'] : 0);
}

/**
 * What the next drill of $drillId on $planetId costs, rounded up, in the planet's currency: less with its Cheaper nodes.
 */
function hbHubMinerDrillCost(array $state, string $planetId, string $drillId): float
{
    return ceil(HBHUB_MINER_PLANETS[$planetId]['drills'][$drillId]['cost']
        * hbHubMinerPowInt(HBHUB_MINER_DRILL_GROWTH, $state['milkyWay']['planets'][$planetId]['drills'][$drillId])
        * hbHubMinerPowInt(HBHUB_MINER_DRILL_TREE['cheap1']['value'], hbHubMinerTreeCount($state, $planetId, $drillId, 'cheap')));
}

/**
 * What $drillId's tree node $nodeId costs on $planetId, in the planet's currency.
 */
function hbHubMinerNodeCost(string $planetId, string $drillId, string $nodeId): float
{
    return ceil((HBHUB_MINER_PLANETS[$planetId]['treeCost'] ?? HBHUB_MINER_TREE_COST) * HBHUB_MINER_DRILL_TREE[$nodeId]['price']
        * hbHubMinerPowInt(HBHUB_MINER_TREE_TIER, HBHUB_MINER_PLANETS[$planetId]['drills'][$drillId]['tier']));
}

/**
 * Whether $drillId's tree node $nodeId can be bought on $planetId now (apart from the price): the drill unlocked, the
 * node not bought yet, its 'needs' bought, and enough of the drill owned for its row.
 */
function hbHubMinerNodeOpen(array $state, string $planetId, string $drillId, string $nodeId): bool
{
    $planet = $state['milkyWay']['planets'][$planetId];
    $node = HBHUB_MINER_DRILL_TREE[$nodeId];
    if (!in_array($drillId, $planet['unlocked'], true) || in_array($nodeId, $planet['tree'][$drillId], true)
        || $planet['drills'][$drillId] < HBHUB_MINER_TREE_ROWS[$node['row'] - 1]) {
        return false;
    }
    foreach ($node['needs'] as $needId) {
        if (!in_array($needId, $planet['tree'][$drillId], true)) {
            return false;
        }
    }
    return true;
}

/**
 * What raising an electron from energy $level to the next costs, rounded up, in its own planet's currency.
 */
function hbHubMinerExciteCost(string $electronId, int $level): float
{
    $electron = HBHUB_MINER_ELECTRONS[$electronId];
    return ceil($electron['cost'][$electron['planet']] * hbHubMinerPowInt(HBHUB_MINER_EXCITE_COST, $level + 1));
}

/**
 * The highest energy level an electron can have: HBHUB_MINER_EXCITE_PER_PLANET for each planet open
 * (hbHubMinerPlanetOpen(), dug or not), and HBHUB_MINER_CLEARED_EXCITE more with Naked Singularity finished.
 */
function hbHubMinerExciteMax(array $state): int
{
    $open = count(array_filter(array_keys(HBHUB_MINER_PLANETS), static fn (string $planetId): bool => hbHubMinerPlanetOpen($state, $planetId)));
    return HBHUB_MINER_EXCITE_PER_PLANET * $open
        + (hbHubMinerHasCleared($state, 'nakedSingularity') ? HBHUB_MINER_CLEARED_EXCITE : 0);
}

/**
 * Whether there's enough of each planet currency in $costs (planet id => amount), with hbHubMinerCanAfford()'s leeway.
 */
function hbHubMinerCanPay(array $state, array $costs): bool
{
    foreach ($costs as $planetId => $cost) {
        $planet = $state['milkyWay']['planets'][$planetId] ?? null;
        if ($planet === null || $cost > $planet['currency'] * (1 + 1e-9) + 1e-9) {
            return false;
        }
    }
    return true;
}

/**
 * Takes $costs (planet id => amount) off the planet currencies (checked with hbHubMinerCanPay() first).
 */
function hbHubMinerPay(array &$state, array $costs): void
{
    foreach ($costs as $planetId => $cost) {
        $state['milkyWay']['planets'][$planetId]['currency'] = max(0.0, $state['milkyWay']['planets'][$planetId]['currency'] - $cost);
    }
}

/**
 * Digs into $planetId with $work (km, as it would go in rock of hardness 1), layer by layer: each layer only goes its
 * 'hard' of that far (0.5 = half as far; during a Meltdown every layer goes as far as hardness 1), and each km dug gives
 * that layer's 'perKm' of the planet's currency (more with the currency perks, as they are when that layer is dug),
 * times $geology (1.5 for a drill with Rich Seams). Stops at the centre. $anyRock: every layer as hardness 1 (a leap).
 */
function hbHubMinerDig(array &$state, string $planetId, float $work, float $geology = 1.0, bool $anyRock = false): void
{
    $end = hbHubMinerPlanetEnd($planetId);
    $melting = $anyRock || hbHubMinerPlanetAbility($state, $planetId, 'hardness');
    // A borehole after the first is dug in 'hole' (HBHUB_MINER_BOREHOLE_DIG); finished, it's counted and closed
    $field = ($state['milkyWay']['planets'][$planetId]['hole'] ?? null) !== null ? 'hole' : 'depth';
    while ($work > 0 && $state['milkyWay']['planets'][$planetId][$field] < $end) {
        $depth = $state['milkyWay']['planets'][$planetId][$field];
        foreach (HBHUB_MINER_PLANETS[$planetId]['layers'] as $layer) {
            if ($layer['to'] > $depth) {
                break;
            }
        }
        $hard = $melting ? 1 : $layer['hard'];
        $left = $layer['to'] - $depth;
        $need = $left / $hard; // the work it takes to dig to the bottom of this layer
        $used = min($work, $need);
        $km = $used >= $need ? $left : $used * $hard;
        $gain = $km * $layer['perKm'] * (1 + hbHubMinerMilkyEffects($state)['currency']) * $geology;
        $state['milkyWay']['planets'][$planetId][$field] = $used >= $need ? (float) $layer['to'] : $depth + $km;
        $state['milkyWay']['planets'][$planetId]['currency'] += $gain;
        $state['milkyWay']['planets'][$planetId]['earned'] += $gain;
        $work -= $used;
    }
    if (isset($state['milkyWay']['planets'][$planetId]['boreholes'])
        && $state['milkyWay']['planets'][$planetId][$field] >= $end) {
        if ($field === 'hole') {
            $state['milkyWay']['planets'][$planetId]['boreholes']++;
            $state['milkyWay']['planets'][$planetId]['hole'] = null;
        } else {
            $state['milkyWay']['planets'][$planetId]['boreholes'] = max(1, $state['milkyWay']['planets'][$planetId]['boreholes']);
        }
    }
}

/**
 * $count clicks on $planetId: each digs HBHUB_MINER_EARTH_CLICK_KM by itself, then a second of each drill's output (one
 * more for each of its Clicks nodes), with that drill's Rich Seams, all times hbHubMinerDigFactor() and $times (the
 * auto-clicker's share, Elbow Grease, ...). In that order, so the script digs the same.
 */
function hbHubMinerDigClicks(array &$state, string $planetId, int $count, float $times): void
{
    $factor = hbHubMinerDigFactor($state, $planetId);
    hbHubMinerDig($state, $planetId, HBHUB_MINER_EARTH_CLICK_KM * $factor * $times * $count);
    foreach (array_keys(HBHUB_MINER_PLANETS[$planetId]['drills']) as $drillId) {
        $km = hbHubMinerDrillOutput($state, $planetId, $drillId);
        if ($km > 0) {
            $seconds = 1 + hbHubMinerTreeCount($state, $planetId, $drillId, 'click') * HBHUB_MINER_DRILL_TREE['click1']['value'];
            hbHubMinerDig($state, $planetId, $km * $seconds * $factor * $times * $count,
                hbHubMinerDrillGeology($state, $planetId, $drillId));
        }
    }
}

/**
 * Whether $drillId is unlocked on $planetId (bought with its 'unlock', see hbHubMinerNormalizeMilkyWay()).
 */
function hbHubMinerDrillUnlocked(array $state, string $planetId, string $drillId): bool
{
    return in_array($drillId, $state['milkyWay']['planets'][$planetId]['unlocked'], true);
}

/**
 * When the dust storm of $window (a time / HBHUB_MINER_STORM_EVERY) starts, in Unix ms: somewhere in its window, by the
 * save's luck, early enough that a full-length storm is over before the next window starts (stormAt() in the script).
 */
function hbHubMinerStormAt(array $state, int $window): int
{
    return $window * HBHUB_MINER_STORM_EVERY + (int) floor(hbHubMinerRandom($state['seed'], $window, HBHUB_MINER_SALT_STORM)
        * (HBHUB_MINER_STORM_EVERY - HBHUB_MINER_STORM_MS));
}

/**
 * How long a dust storm lasts (ms, whole): HBHUB_MINER_STORM_MS, less with the 'storm' electrons, never below 0.
 */
function hbHubMinerStormMs(array $state): int
{
    return (int) floor(HBHUB_MINER_STORM_MS * max(0.0, 1 - hbHubMinerMilkyEffects($state)['storm']));
}

/**
 * Whether a dust storm is blowing at $time (Unix ms).
 */
function hbHubMinerStormOn(array $state, int $time): bool
{
    $start = hbHubMinerStormAt($state, intdiv($time, HBHUB_MINER_STORM_EVERY));
    return $time >= $start && $time < $start + hbHubMinerStormMs($state);
}

/**
 * The next time after the game's a dust storm starts or ends, while a planet with storms is being dug (in the save, not
 * at its centre), otherwise null: where hbHubMinerAdvance() stops a piece of time.
 */
function hbHubMinerStormEdge(array $state): ?int
{
    $digging = false;
    foreach ($state['milkyWay']['planets'] as $planetId => $planet) {
        if ((HBHUB_MINER_PLANETS[$planetId]['storms'] ?? false) && !hbHubMinerPlanetDone($state, $planetId)) {
            $digging = true;
        }
    }
    if (!$digging) {
        return null;
    }
    $length = hbHubMinerStormMs($state);
    $window = intdiv($state['tick'], HBHUB_MINER_STORM_EVERY);
    foreach ([$window, $window + 1] as $at) {
        $start = hbHubMinerStormAt($state, $at);
        foreach ([$start, $start + $length] as $edge) {
            if ($edge > $state['tick']) {
                return $edge;
            }
        }
    }
    return null;
}

/**
 * The drills dig for $ms of the player's own game's time, at the speed of the start of it (hbHubMinerAdvance() moves
 * time on in pieces where nothing changes), each drill with its own Rich Seams. While $away, at HBHUB_MINER_DRILL_AWAY
 * of it (times the awayDig perks), or all of it during a Night Shift. Nothing in an Anomaly's game, and nothing on a
 * planet with storms while one blows, unless its Dust Shield is up.
 */
function hbHubMinerDrillsDig(array &$state, int $ms, bool $away): void
{
    if ($state['milkyWay'] === null || $state['mods'] !== []) {
        return;
    }
    foreach (array_keys($state['milkyWay']['planets']) as $planetId) {
        if (hbHubMinerPlanetDone($state, $planetId)) {
            continue;
        }
        if ((HBHUB_MINER_PLANETS[$planetId]['storms'] ?? false) && hbHubMinerStormOn($state, $state['tick'])
            && !hbHubMinerPlanetAbility($state, $planetId, 'shield')) {
            continue;
        }
        $factor = null; // each planet's own (hbHubMinerDigFactor()), worked out at its first drill
        $share = !$away || hbHubMinerPlanetAbility($state, $planetId, 'away') ? 1.0
            : HBHUB_MINER_DRILL_AWAY * hbHubMinerMilkyEffects($state)['awayDig'];
        foreach (array_keys(HBHUB_MINER_PLANETS[$planetId]['drills']) as $drillId) {
            $km = hbHubMinerDrillOutput($state, $planetId, $drillId);
            if ($km > 0) {
                $factor ??= hbHubMinerDigFactor($state, $planetId);
                hbHubMinerDig($state, $planetId, $km * $factor * $ms / 1000 * $share, hbHubMinerDrillGeology($state, $planetId, $drillId));
            }
        }
    }
}

/**
 * Puts $planetId in the save the first time something is done on it, once it's open (hbHubMinerPlanetOpen()): with
 * nothing dug, as hbHubMinerNormalizeMilkyWay() makes it, the planets kept in HBHUB_MINER_PLANETS's order
 * (planetStart() in spaceOreMiner.js).
 */
function hbHubMinerPlanetStart(array &$state, string $planetId): void
{
    if (isset($state['milkyWay']['planets'][$planetId]) || !isset(HBHUB_MINER_PLANETS[$planetId])
        || !hbHubMinerPlanetOpen($state, $planetId)) {
        return;
    }
    $planets = $state['milkyWay']['planets'];
    $planets[$planetId] = hbHubMinerNormalizeMilkyWay(['planets' => [$planetId => []]])['planets'][$planetId];
    $state['milkyWay']['planets'] = [];
    foreach (array_keys(HBHUB_MINER_PLANETS) as $id) {
        if (isset($planets[$id])) {
            $state['milkyWay']['planets'][$id] = $planets[$id];
        }
    }
}

/**
 * The Milky Way's actions (see hbHubMinerApply()), or null when $action isn't one of them:
 * - ['type' => 'milkyWay']: unlocks it for HBHUB_MINER_MILKY_WAY_COST Dark Matter, which opens Earth.
 * - ['type' => 'dig', 'planet' => id, 'count' => n, 'auto' => true when they look like an auto-clicker's]: n clicks on
 *   the planet (hbHubMinerDigClicks(): HBHUB_MINER_AUTO_VALUE of it for 'auto', more during Elbow Grease), through the
 *   layers' hardness (hbHubMinerDig()). They count towards the same HBHUB_MINER_CLICKS_PER_SECOND as the asteroid's
 *   (hbHubMinerReplay()).
 * - ['type' => 'unlock', 'planet' => id, 'id' => drill id]: unlocks the drill, for its 'unlock' of the planet's currency.
 * - ['type' => 'drill', 'planet' => id, 'id' => drill id]: buys one, for the planet's currency, once it's unlocked and
 *   while fewer than hbHubMinerDrillCap() are owned.
 * - ['type' => 'node', 'planet' => id, 'drill' => drill id, 'node' => HBHUB_MINER_DRILL_TREE id]: buys a node of the
 *   drill's skill tree (hbHubMinerNodeOpen()), for hbHubMinerNodeCost().
 * - ['type' => 'ability', 'id' => HBHUB_MINER_DRILL_ABILITIES id]: uses a drill's ability, once its tree's ability node
 *   is bought and its 'cooldown' since the last time has passed. A leap digs its km there and then.
 * - ['type' => 'electron', 'id' => id]: learns an electron, for its 'cost'.
 * - ['type' => 'excite', 'id' => id]: raises a learned electron one energy level, up to hbHubMinerExciteMax().
 * None of them can be done in an Anomaly, or on a planet that's dug to its centre (apart from electrons and abilities).
 * The first of dig, unlock, drill and node on an open planet puts it in the save (hbHubMinerPlanetStart()).
 */
function hbHubMinerMilkyApply(array &$state, array $action): ?bool
{
    $type = $action['type'] ?? null;
    if (!in_array($type, ['milkyWay', 'dig', 'unlock', 'drill', 'node', 'ability', 'electron', 'excite', 'borehole'], true)) {
        return null;
    }
    if ($state['anomaly'] !== null || $state['mods'] !== []) {
        return false;
    }

    if ($type === 'milkyWay') {
        if ($state['milkyWay'] !== null || $state['dark'] < HBHUB_MINER_MILKY_WAY_COST) {
            return false;
        }
        $state['dark'] -= HBHUB_MINER_MILKY_WAY_COST;
        $state['milkyWay'] = hbHubMinerNormalizeMilkyWay([]);
        return true;
    }
    if ($state['milkyWay'] === null) {
        return false;
    }

    if ($type === 'borehole') { // a new borehole from the top, once the planet's centre is reached and none is being dug
        $planetId = $action['planet'] ?? null;
        if (!is_string($planetId) || !hbHubMinerHasBoreholes($planetId)
            || !isset($state['milkyWay']['planets'][$planetId]) || !hbHubMinerPlanetDone($state, $planetId)) {
            return false;
        }
        $state['milkyWay']['planets'][$planetId]['hole'] = 0.0;
        return true;
    }

    if ($type === 'ability') {
        $abilityId = $action['id'] ?? null;
        if (!is_string($abilityId) || !isset(HBHUB_MINER_DRILL_ABILITIES[$abilityId])) {
            return false;
        }
        $ability = HBHUB_MINER_DRILL_ABILITIES[$abilityId];
        $last = $state['milkyWay']['abilities'][$abilityId] ?? null;
        if (!isset($state['milkyWay']['planets'][$ability['planet']])
            || !hbHubMinerHasNode($state, $ability['planet'], $ability['drill'], 'ability')
            || ($last !== null && $state['tick'] < $last + $ability['cooldown'])) {
            return false;
        }
        $state['milkyWay']['abilities'][$abilityId] = $state['tick'];
        if ($ability['type'] === 'leap') { // its km at once, through any rock, as if dug
            hbHubMinerDig($state, $ability['planet'], (float) $ability['km'], 1.0, true);
        }
        return true;
    }

    if (in_array($type, ['dig', 'unlock', 'drill', 'node'], true)) {
        $planetId = $action['planet'] ?? null;
        if (is_string($planetId)) {
            hbHubMinerPlanetStart($state, $planetId);
        }
        if (!is_string($planetId) || !isset($state['milkyWay']['planets'][$planetId]) || hbHubMinerPlanetDone($state, $planetId)) {
            return false;
        }
        if ($type === 'dig') {
            $count = (int) ($action['count'] ?? 0);
            if ($count < 1) {
                return false;
            }
            $times = ($action['auto'] ?? false) === true ? HBHUB_MINER_AUTO_VALUE : 1;
            if (hbHubMinerHasCleared($state, 'handsOnly')) {
                $times *= HBHUB_MINER_CLEARED_DIG_CLICKS;
            }
            foreach (HBHUB_MINER_DRILL_ABILITIES as $abilityId => $ability) { // Elbow Grease
                if ($ability['planet'] === $planetId && $ability['type'] === 'clicks' && hbHubMinerAbilityOn($state, $abilityId)) {
                    $times *= $ability['value'];
                }
            }
            if (($action['auto'] ?? false) !== true) {
                hbHubMinerDigShards($state, $planetId, $count);
            }
            $state['milkyWay']['planets'][$planetId]['clicks'] += $count;
            hbHubMinerDigClicks($state, $planetId, $count, $times);
            return true;
        }
        $drillId = $type === 'node' ? ($action['drill'] ?? null) : ($action['id'] ?? null);
        if (!is_string($drillId) || !isset(HBHUB_MINER_PLANETS[$planetId]['drills'][$drillId])) {
            return false;
        }
        $planet = $state['milkyWay']['planets'][$planetId];
        if ($type === 'unlock') {
            $cost = [$planetId => (float) HBHUB_MINER_PLANETS[$planetId]['drills'][$drillId]['unlock']];
            if (in_array($drillId, $planet['unlocked'], true) || !hbHubMinerCanPay($state, $cost)) {
                return false;
            }
            hbHubMinerPay($state, $cost);
            $unlocked = array_merge($planet['unlocked'], [$drillId]);
            $state['milkyWay']['planets'][$planetId]['unlocked'] = array_values(array_filter(
                array_keys(HBHUB_MINER_PLANETS[$planetId]['drills']), static fn (string $id): bool => in_array($id, $unlocked, true)));
            return true;
        }
        if ($type === 'node') {
            $nodeId = $action['node'] ?? null;
            if (!is_string($nodeId) || !isset(HBHUB_MINER_DRILL_TREE[$nodeId]) || !hbHubMinerNodeOpen($state, $planetId, $drillId, $nodeId)) {
                return false;
            }
            $cost = [$planetId => hbHubMinerNodeCost($planetId, $drillId, $nodeId)];
            if (!hbHubMinerCanPay($state, $cost)) {
                return false;
            }
            hbHubMinerPay($state, $cost);
            $tree = array_merge($planet['tree'][$drillId], [$nodeId]);
            $state['milkyWay']['planets'][$planetId]['tree'][$drillId] = array_values(array_filter(
                array_keys(HBHUB_MINER_DRILL_TREE), static fn (string $id): bool => in_array($id, $tree, true))); // in the tree's order
            return true;
        }
        if (!hbHubMinerDrillUnlocked($state, $planetId, $drillId)
            || $planet['drills'][$drillId] >= hbHubMinerDrillCap($state, $planetId, $drillId)) {
            return false;
        }
        $cost = [$planetId => hbHubMinerDrillCost($state, $planetId, $drillId)];
        if (!hbHubMinerCanPay($state, $cost)) {
            return false;
        }
        hbHubMinerPay($state, $cost);
        $state['milkyWay']['planets'][$planetId]['drills'][$drillId]++;
        return true;
    }

    $electronId = $action['id'] ?? null;
    if (!is_string($electronId) || !isset(HBHUB_MINER_ELECTRONS[$electronId])
        || !isset($state['milkyWay']['planets'][HBHUB_MINER_ELECTRONS[$electronId]['planet']])) {
        return false;
    }
    $electron = HBHUB_MINER_ELECTRONS[$electronId];
    $level = $state['milkyWay']['electrons'][$electronId] ?? null;
    if ($type === 'electron') {
        if ($level !== null || !hbHubMinerCanPay($state, $electron['cost'])) {
            return false;
        }
        hbHubMinerPay($state, $electron['cost']);
        $state['milkyWay']['electrons'][$electronId] = 0;
        return true;
    }
    if ($level === null || !$electron['excite'] || $level >= hbHubMinerExciteMax($state)) {
        return false;
    }
    $cost = [$electron['planet'] => hbHubMinerExciteCost($electronId, $level)];
    if (!hbHubMinerCanPay($state, $cost)) {
        return false;
    }
    hbHubMinerPay($state, $cost);
    $state['milkyWay']['electrons'][$electronId] = $level + 1;
    return true;
}

// ----- Anomalies (HBHUB_MINER_ANOMALIES)

/**
 * The Anomalies in a key of the save's 'anomalies' (their ids joined with +, in HBHUB_MINER_ANOMALIES's order, each
 * once), or null when it isn't one. More than one is a stack, which only Anomalies of the tiers up to
 * HBHUB_MINER_ANOMALY_STACK_TIER can be in.
 *
 * @return ?list<string>
 */
function hbHubMinerAnomalyMods(string $key): ?array
{
    $mods = explode('+', $key);
    $order = array_keys(HBHUB_MINER_ANOMALIES);
    $last = -1;
    foreach ($mods as $id) {
        $at = array_search($id, $order, true);
        if ($at === false || $at <= $last || (count($mods) > 1 && HBHUB_MINER_ANOMALIES[$id]['tier'] > HBHUB_MINER_ANOMALY_STACK_TIER)) {
            return null;
        }
        $last = $at;
    }
    return $mods;
}

/**
 * The key an Anomaly's record goes under in 'anomalies' and the Engine (contributionAnomaly).
 */
function hbHubMinerAnomalyKey(array $mods): string
{
    return implode('+', $mods);
}

/**
 * Whether a stack ($mods, more than one) can't be done: it has an Anomaly that only goes 'alone', or a pair in
 * HBHUB_MINER_ANOMALY_CLASHES. Such a stack can't be started (hbHubMinerAnomalyStart()), though one already started or
 * saved before that rule still counts.
 */
function hbHubMinerStackClash(array $mods): bool
{
    if (count($mods) < 2) {
        return false;
    }
    foreach ($mods as $id) {
        if (HBHUB_MINER_ANOMALIES[$id]['alone'] ?? false) {
            return true;
        }
    }
    foreach (HBHUB_MINER_ANOMALY_CLASHES as [$a, $b]) {
        if (in_array($a, $mods, true) && in_array($b, $mods, true)) {
            return true;
        }
    }
    return false;
}

/**
 * The rules an Anomaly's game has (its 'mods'): each of $mods, and the ones in its 'rules' after it.
 *
 * @return list<string>
 */
function hbHubMinerAnomalyRules(array $mods): array
{
    $rules = [];
    foreach ($mods as $id) {
        foreach ([$id, ...(HBHUB_MINER_ANOMALIES[$id]['rules'] ?? [])] as $rule) {
            if (!in_array($rule, $rules, true)) {
                $rules[] = $rule;
            }
        }
    }
    return $rules;
}

/**
 * The goal of an Anomaly with these $mods: the lowest of their goals (with the highest, a stack with the Unstable
 * Vacuum, which runs out of Warp Jumps around its own, could never be done), times HBHUB_MINER_CLEARED_GOAL once The
 * Gauntlet is in the player's $cleared (hbHubMinerClearedList()). At Anomaly level $level it's
 * HBHUB_MINER_ANOMALY_LEVEL_GOAL times as high for each level after the first, multiplied one level at a time (not
 * with **), so the script gets exactly the same number.
 *
 * @param list<string> $cleared
 */
function hbHubMinerAnomalyGoal(array $mods, array $cleared = [], int $level = 1): float
{
    $goal = (float) min(array_map(static fn (string $id): float => HBHUB_MINER_ANOMALIES[$id]['goal'], $mods));
    for ($i = 1; $i < $level; $i++) {
        $goal *= HBHUB_MINER_ANOMALY_LEVEL_GOAL;
    }
    return in_array('gauntlet', $cleared, true) ? $goal * HBHUB_MINER_CLEARED_GOAL : $goal;
}

/**
 * Whether an Anomaly with these $mods has levels: only the tiers that stack (HBHUB_MINER_ANOMALY_STACK_TIER), and a
 * stack is only ever of those.
 */
function hbHubMinerAnomalyHasLevels(array $mods): bool
{
    return HBHUB_MINER_ANOMALIES[$mods[0]]['tier'] <= HBHUB_MINER_ANOMALY_STACK_TIER;
}

/**
 * The highest Anomaly level open for the Anomaly (or stack) with these $mods: one more than the highest finished of
 * that key, up to HBHUB_MINER_ANOMALY_LEVEL_MAX, and always 1 for Tier III.
 */
function hbHubMinerAnomalyLevelOpen(array $state, array $mods): int
{
    if (!hbHubMinerAnomalyHasLevels($mods)) {
        return 1;
    }
    return min(($state['anomalies'][hbHubMinerAnomalyKey($mods)]['level'] ?? 0) + 1, HBHUB_MINER_ANOMALY_LEVEL_MAX);
}

/**
 * The level the weekly Anomaly ($mods) is played at, not picked: one below the lowest level the player has finished of
 * the Anomalies in it, each alone (0 for one never finished), at least 1. Not the highest (14 Dec 2026): a stack of
 * three is far harder than any of them alone, and in the sim (tools/miner/README.md, "Anomaly levels") the top player
 * finished no weekly one at the level of their single walls in 12 hours, but one below the lowest in about an hour.
 */
function hbHubMinerWeeklyLevel(array $state, array $mods): int
{
    $lowest = HBHUB_MINER_ANOMALY_LEVEL_MAX + 1;
    foreach ($mods as $id) {
        $lowest = min($lowest, $state['anomalies'][$id]['level'] ?? 0);
    }
    return max(1, $lowest - 1);
}

/**
 * An Anomaly started (or saved) before something lowered its goal gets the lower one: its stored goal only ever goes
 * down, to what it would be if it started now with the player's $cleared. On load, going back into a saved one and each
 * time its game goes forward; one already past the new goal finishes at the next check, its time counted from its start.
 *
 * @param list<string> $cleared
 */
function hbHubMinerAnomalyLowerGoal(array &$anomaly, array $cleared): void
{
    $anomaly['goal'] = min($anomaly['goal'], hbHubMinerAnomalyGoal($anomaly['mods'], $cleared, $anomaly['level']));
}

/**
 * What the goal counts, a number in the Anomaly's game: Antimatter earned, unless the Anomaly says otherwise ('stat').
 * Only the Tier III ones do, and they don't stack, so it's the first one's.
 */
function hbHubMinerAnomalyStat(array $mods): string
{
    return HBHUB_MINER_ANOMALIES[$mods[0]]['stat'] ?? 'antimatterEarned';
}

/**
 * The Engine Parts finishing an Anomaly with these $mods is worth, before the first-time and best-time rules: each
 * one's (or its tier's) together, times HBHUB_MINER_ANOMALY_STACK for each after the first, HBHUB_MINER_ANOMALY_WEEKLY
 * for the weekly one, and the Engine's Navigation Computer. At Anomaly level $level, the parts are 1 +
 * HBHUB_MINER_ANOMALY_LEVEL_PARTS times as many for each level after the first. In the player's game ($state, for the
 * Engine's perks).
 */
function hbHubMinerAnomalyParts(array $state, array $mods, bool $isWeekly, int $level = 1): int
{
    $parts = 0;
    foreach ($mods as $id) {
        $parts += HBHUB_MINER_ANOMALIES[$id]['parts'] ?? HBHUB_MINER_ANOMALY_TIERS[HBHUB_MINER_ANOMALIES[$id]['tier']]['parts'];
    }
    $parts *= 1 + HBHUB_MINER_ANOMALY_LEVEL_PARTS * ($level - 1);
    return (int) floor($parts * HBHUB_MINER_ANOMALY_STACK ** (count($mods) - 1) * ($isWeekly ? HBHUB_MINER_ANOMALY_WEEKLY : 1)
        * hbHubMinerEngineEffects($state)['anomalyParts']);
}

/**
 * How long the Afterglow (hbHubMinerAfterglow()) from finishing an Anomaly with these $mods lasts, in ms: each one's
 * (or its tier's) added up, HBHUB_MINER_ANOMALY_WEEKLY times as long for the weekly one that week.
 */
function hbHubMinerAnomalyAfterglowMs(array $mods, bool $isWeekly): int
{
    $ms = 0;
    foreach ($mods as $id) {
        $ms += HBHUB_MINER_ANOMALIES[$id]['afterglow'] ?? HBHUB_MINER_ANOMALY_TIERS[HBHUB_MINER_ANOMALIES[$id]['tier']]['afterglow'];
    }
    return $ms * ($isWeekly ? HBHUB_MINER_ANOMALY_WEEKLY : 1);
}

/**
 * The week a time (Unix ms) is in: weeks since the one 1 January 1970 was in, each from Monday 00:00 UTC (that day was a
 * Thursday, so three days are added).
 */
function hbHubMinerWeek(int $time): int
{
    return (int) floor(($time + 3 * HBHUB_MINER_DAY_MS) / HBHUB_MINER_WEEK_MS);
}

/**
 * The weekly Anomaly for $week, the same for everyone: a stack of one of HBHUB_MINER_WEEKLY_SIZES, picked one by one
 * from the stackable Anomalies (apart from HBHUB_MINER_WEEKLY_LEFT_OUT) with luck that only depends on the week. From
 * HBHUB_MINER_WEEKLY_CLASH_FROM on, never a stack that can't be done (hbHubMinerStackClash()).
 *
 * @return list<string>
 */
function hbHubMinerWeeklyMods(int $week): array
{
    static $cache = [];
    if (isset($cache[$week])) {
        return $cache[$week];
    }
    $clashFree = $week >= HBHUB_MINER_WEEKLY_CLASH_FROM;
    $left = array_values(array_filter(array_keys(HBHUB_MINER_ANOMALIES), static fn (string $id): bool =>
        HBHUB_MINER_ANOMALIES[$id]['tier'] <= HBHUB_MINER_ANOMALY_STACK_TIER && !in_array($id, HBHUB_MINER_WEEKLY_LEFT_OUT, true)
        && !($clashFree && (HBHUB_MINER_ANOMALIES[$id]['alone'] ?? false))));
    $size = HBHUB_MINER_WEEKLY_SIZES[(int) floor(hbHubMinerRandom(0, $week * 10, HBHUB_MINER_SALT_WEEKLY) * count(HBHUB_MINER_WEEKLY_SIZES))];
    $picked = [];
    for ($i = 0; $i < $size && $left !== []; $i++) {
        $index = (int) floor(hbHubMinerRandom(0, $week * 10 + $i + 1, HBHUB_MINER_SALT_WEEKLY) * count($left));
        $picked[] = $left[$index];
        array_splice($left, $index, 1);
        if ($clashFree) { // what clashes with the one just picked can't be picked after it
            $left = array_values(array_filter($left, static fn (string $id): bool => !hbHubMinerStackClash([$picked[$i], $id])));
        }
    }
    // In the Anomalies' own order, as a key has them
    return $cache[$week] = array_values(array_intersect(array_keys(HBHUB_MINER_ANOMALIES), $picked));
}

/**
 * Whether the player has finished $anomalyId, alone or in a stack.
 */
function hbHubMinerAnomalyDone(array $state, string $anomalyId): bool
{
    foreach ($state['anomalies'] as $key => $record) {
        if (in_array($anomalyId, explode('+', (string) $key), true)) {
            return true;
        }
    }
    return false;
}

/**
 * Whether the player's game ($state, not an Anomaly's) has opened Anomaly tier $tier.
 */
function hbHubMinerAnomalyTierOpen(array $state, int $tier): bool
{
    return match (HBHUB_MINER_ANOMALY_TIERS[$tier]['unlock']) {
        'strange' => $state['strangeEarned'] >= HBHUB_MINER_ANOMALY_STRANGE,
        'theory' => hbHubMinerHasSkill($state, 'theory'),
        'echoes' => hbHubMinerBounceNode($state, 'echoes'),
        default => false,
    };
}

/**
 * The game being played: the Anomaly's, while the player is in one, otherwise their own.
 */
function hbHubMinerGame(array $state): array
{
    return $state['anomaly']['state'] ?? $state;
}

/**
 * Goes into an Anomaly ($mods: the ids of HBHUB_MINER_ANOMALIES, in their order) at the game's time. Its game is a copy
 * of the player's, started over like a Big Rip that gives nothing (hbHubMinerNewMultiverse()), with its own luck; a
 * Tier III one ('fresh') also starts HBHUB_MINER_ANOMALY_FRESH over, so it's from nothing. Returns false when it can't
 * be done: in one already, an unknown one or stack, a stack that can't be done (hbHubMinerStackClash(), unless it's this
 * week's weekly one), a tier isn't open yet, or it's saved (it's carried on with hbHubMinerAnomalyResume() or thrown
 * away first, so hours of it are never lost by a click). $level is the Anomaly level to play (null: 1, or the weekly
 * one's): it must be open (hbHubMinerAnomalyLevelOpen()), and this week's weekly Anomaly is only played at its own
 * (hbHubMinerWeeklyLevel()).
 */
function hbHubMinerAnomalyStart(array &$state, mixed $mods, mixed $level = null): bool
{
    if ($state['anomaly'] !== null || $state['mods'] !== [] || !is_array($mods) || !array_is_list($mods) || $mods === []
        || array_filter($mods, 'is_string') !== $mods || ($mods = hbHubMinerAnomalyMods(hbHubMinerAnomalyKey($mods))) === null
        || isset($state['saved'][hbHubMinerAnomalyKey($mods)])
        || (hbHubMinerStackClash($mods) && $mods !== hbHubMinerWeeklyMods(hbHubMinerWeek($state['tick'])))) { // (an older week's weekly could be one)
        return false;
    }
    foreach ($mods as $id) {
        if (!hbHubMinerAnomalyTierOpen($state, HBHUB_MINER_ANOMALIES[$id]['tier'])) {
            return false;
        }
    }
    $weeklyMods = hbHubMinerWeeklyMods(hbHubMinerWeek($state['tick']));
    $weeklyLevel = $mods === $weeklyMods ? hbHubMinerWeeklyLevel($state, $mods) : null;
    $level ??= $weeklyLevel ?? 1;
    if (!is_int($level) || ($weeklyLevel !== null ? $level !== $weeklyLevel : $level < 1 || $level > hbHubMinerAnomalyLevelOpen($state, $mods))) {
        return false;
    }

    $game = $state;
    $game['anomaly'] = null;
    $game['anomalies'] = [];
    $game['saved'] = [];
    $game['mods'] = hbHubMinerAnomalyRules($mods);
    $game['destroyed'] = [];
    $game['afterglow'] = 0; // the player's own game's, not this one's
    $game['boosts'] = []; // the same
    $game['engineOpen'] = false; // nothing is given from in here, apart from finishing it
    $game['diamondPity'] = 0; // its comets are its own
    $game['seed'] = (int) floor(hbHubMinerRandom($state['seed'], $state['tick'], HBHUB_MINER_SALT_ANOMALY) * 0x7FFFFFFE) + 1;
    $game['started'] = $state['tick'];
    if (HBHUB_MINER_ANOMALY_TIERS[HBHUB_MINER_ANOMALIES[$mods[0]]['tier']]['fresh']) {
        $game = array_replace($game, HBHUB_MINER_ANOMALY_FRESH);
    }
    hbHubMinerNewMultiverse($game);
    $game['comet'] = ['n' => 0, 'at' => $game['tick'] + hbHubMinerCometWait($game, 0)];
    $state['anomaly'] = ['mods' => $mods, 'started' => $state['tick'], 'level' => $level, 'goal' => hbHubMinerAnomalyGoal($mods, $state['cleared'], $level),
        'state' => $game];
    $state['lastAnomaly'] = hbHubMinerAnomalyKey($mods);
    return true;
}

/**
 * Leaves the Anomaly the player is in, at its game's time: the player's own game catches up to then, all of it as
 * time away (hbHubMinerAdvance()). Returns the ore it mined meanwhile.
 */
function hbHubMinerAnomalyLeave(array &$state): float
{
    $to = $state['anomaly']['state']['tick'];
    $state['anomaly'] = null;
    return hbHubMinerAdvance($state, $to, $state['tick']);
}

/**
 * Leaves the Anomaly the player is in like hbHubMinerAnomalyLeave(), but keeps it in 'saved' to carry on later
 * (hbHubMinerAnomalyResume()). Its clock keeps running meanwhile (the time it took is from when it started, time saved
 * included), so saving doesn't make a run any faster. Returns false when it can't: not in one, Speed of Light (its
 * 2 hours run on, so it would be over anyway), or HBHUB_MINER_ANOMALY_SAVED_MAX saved already.
 */
function hbHubMinerAnomalySave(array &$state): bool
{
    $anomaly = $state['anomaly'];
    if ($anomaly === null || in_array('speedOfLight', $anomaly['mods'], true) || count($state['saved']) >= HBHUB_MINER_ANOMALY_SAVED_MAX) {
        return false;
    }
    $state['saved'][hbHubMinerAnomalyKey($anomaly['mods'])] = $anomaly;
    hbHubMinerAnomalyLeave($state);
    return true;
}

/**
 * Goes back into a saved Anomaly ($key, a key of 'saved') at the player's game's time. Its game has waited where it was
 * saved, and catches up to now as time away (with the Engine's perks as they are now), which can finish it (Iron
 * Universe's goal grows with time). Returns false when it can't: in one already, or nothing saved under $key.
 */
function hbHubMinerAnomalyResume(array &$state, mixed $key, ?array &$given): bool
{
    if ($state['anomaly'] !== null || $state['mods'] !== [] || !is_string($key) || !isset($state['saved'][$key])) {
        return false;
    }
    $anomaly = $state['saved'][$key];
    unset($state['saved'][$key]);
    $anomaly['state']['engineStage'] = $state['engineStage'];
    $anomaly['state']['engineIgnited'] = $state['engineIgnited'];
    $anomaly['state']['cleared'] = $state['cleared'];
    hbHubMinerAnomalyLowerGoal($anomaly, $state['cleared']);
    $state['anomaly'] = $anomaly;
    $state['lastAnomaly'] = $key;
    hbHubMinerAdvanceGame($state, $state['tick'], $anomaly['state']['tick'], $given);
    return true;
}

/**
 * When the Anomaly the player is in has its goal: it's done, its time goes in 'anomalies' (and its parts in $given, as
 * [HBHUB_MINER_ENGINE_SOURCE_ANOMALY, parts, key, ms it took, the week when it's that week's weekly Anomaly or null,
 * its Anomaly level], see hbHubMinerApply(): all of them the first time each level is finished, the first time for
 * each Engine (hbHubMinerEngineNumber()) and for a new best time at that level at least HBHUB_MINER_ANOMALY_BEST_MARGIN
 * faster than the old one, HBHUB_MINER_ANOMALY_REPEAT of them otherwise), and the player leaves it. Their own game then gets its
 * Afterglow (hbHubMinerAnomalyAfterglowMs()) from that time, added to any still running, up to
 * HBHUB_MINER_AFTERGLOW_MAX_MS ahead.
 */
function hbHubMinerAnomalyCheck(array &$state, ?array &$given): void
{
    if ($state['anomaly'] !== null) {
        hbHubMinerAnomalyLowerGoal($state['anomaly'], $state['cleared']);
    }
    $anomaly = $state['anomaly'];
    if ($anomaly === null || $anomaly['state'][hbHubMinerAnomalyStat($anomaly['mods'])] < $anomaly['goal']) {
        return;
    }
    $key = hbHubMinerAnomalyKey($anomaly['mods']);
    $ms = $anomaly['state']['tick'] - $anomaly['started'];
    $week = hbHubMinerWeek($anomaly['state']['tick']);
    $isWeekly = hbHubMinerAnomalyKey(hbHubMinerWeeklyMods($week)) === $key;
    $record = $state['anomalies'][$key] ?? null;
    $level = $anomaly['level'];
    $parts = hbHubMinerAnomalyParts($state, $anomaly['mods'], $isWeekly, $level);
    $engineNumber = hbHubMinerEngineNumber($state);
    $bests = $record['bests'] ?? [];
    $old = $bests[$level - 1] ?? null; // null: opened by a weekly one, with no time of its own yet
    if (array_key_exists($level - 1, $bests) && $record['engine'] >= $engineNumber
        && ($old === null || $ms > $old * (1 - HBHUB_MINER_ANOMALY_BEST_MARGIN))) {
        $parts = (int) floor($parts * HBHUB_MINER_ANOMALY_REPEAT); // this level again, and not clearly faster
    }
    $bests[$level - 1] = $old === null ? $ms : min($old, $ms);
    // A level past the next one (the weekly one's, played at the highest level of the Anomalies in it) opens the levels
    // below it too, so they stay one after the other, but with no time (null): they count as done, so playing one later
    // pays the repeat share, and only once it has a time of its own can beating it pay in full
    for ($i = $level - 2; $i >= 0; $i--) {
        if (!array_key_exists($i, $bests)) {
            $bests[$i] = null;
        }
    }
    ksort($bests);
    $bests = array_values($bests);
    $state['anomalies'][$key] = ['done' => ($record['done'] ?? 0) + 1, 'best' => $bests[0] ?? $record['best'] ?? $ms, 'engine' => $engineNumber,
        'level' => count($bests), 'bests' => $bests];
    if ($record === null && HBHUB_MINER_ANOMALIES[$anomaly['mods'][0]]['tier'] === 4) { // an Echo, the first time
        $state['bouncePoints'] += HBHUB_MINER_ECHO_POINTS;
    }
    $state['cleared'] = hbHubMinerClearedList($state); // what it gives holds from now on
    if ($isWeekly) {
        $state['weeklies']++;
    }
    if ($given !== null && $state['warps'] >= 1) {
        hbHubMinerGive($state, $given, [HBHUB_MINER_ENGINE_SOURCE_ANOMALY, $parts, $key, $ms, $isWeekly ? $week : null, $level]);
    }
    hbHubMinerAnomalyLeave($state);
    $state['afterglow'] = min(max($state['afterglow'], $state['tick']) + hbHubMinerAnomalyAfterglowMs($anomaly['mods'], $isWeekly),
        $state['tick'] + HBHUB_MINER_AFTERGLOW_MAX_MS);
}

/**
 * hbHubMinerAdvance() for the game being played: an Anomaly's, while the player is in one (and nothing counts towards
 * Shifts in there), otherwise their own. In Speed of Light, the Anomaly is over at HBHUB_MINER_LIGHT_MS from its
 * start, and the player's own game carries on from then. A goal of ore this run (Iron Universe) is checked on the way,
 * as it's reached by time going by rather than by something the player does, and the player's own game carries on
 * from the ms it was.
 */
function hbHubMinerAdvanceGame(array &$state, int $to, int $fullUntil = PHP_INT_MAX, ?array &$given = null): float
{
    if ($state['anomaly'] === null) {
        return hbHubMinerAdvance($state, $to, $fullUntil, $given);
    }
    hbHubMinerAnomalyLowerGoal($state['anomaly'], $state['cleared']);
    $limit = in_array('speedOfLight', $state['anomaly']['mods'], true) ? $state['anomaly']['started'] + HBHUB_MINER_LIGHT_MS : PHP_INT_MAX;
    $runOreGoal = hbHubMinerAnomalyStat($state['anomaly']['mods']) === 'runOre' ? $state['anomaly']['goal'] : INF;
    $nothing = null;
    $offlineOre = hbHubMinerAdvance($state['anomaly']['state'], min($to, $limit), $fullUntil, $nothing, $runOreGoal);
    if ($state['anomaly']['state']['runOre'] >= $runOreGoal) {
        hbHubMinerAnomalyCheck($state, $given); // done, and back in the player's own game
        return hbHubMinerFinite($offlineOre + hbHubMinerAdvance($state, $to, $fullUntil, $given));
    }
    if ($to < $limit) {
        return $offlineOre;
    }
    hbHubMinerAnomalyLeave($state); // out of time
    return hbHubMinerFinite($offlineOre + hbHubMinerAdvance($state, $to, $fullUntil, $given));
}

/**
 * One thing the player did, at the game's time. Returns whether it counted.
 * - ['type' => 'click', 'count' => n, 'auto' => true when they look like an auto-clicker's (left out otherwise)]: see
 *   hbHubMinerSync() for the limit.
 * - ['type' => 'buy', 'building' => id, 'amount' => 1, 10 or 100] (10 and 100 need Bulk Buying). With Max Buying any
 *   amount: the page works out how many the Max button can afford, and it's checked here like any other amount.
 *   'auto' => true when Auto Buy bought it (left out otherwise): with the Auto Buy upgrade, 10 and 100 don't need Bulk
 *   Buying, so it can buy a lot at once when there's a lot of ore (in Bare Metal too) instead of sending a buy for each.
 * - ['type' => 'upgrade', 'id' => id], ['type' => 'dark', 'id' => id] (a Dark Matter upgrade), ['type' => 'anti',
 *   'id' => id] (an Antimatter upgrade), ['type' => 'skill', 'id' => id] (learning a skill).
 * - ['type' => 'comet'], ['type' => 'warp'], ['type' => 'crunch'], ['type' => 'rip'], ['type' => 'bounce'] (a Big
 *   Bounce, hbHubMinerBounce()), ['type' => 'bounceBuy', 'id' => id] (a Bounce tree node, hbHubMinerBounceBuy()).
 * - ['type' => 'donate', 'what' => 'ore' or 'strange', 'parts' => n]: gives n parts to the Cosmic Engine, for ore
 *   (hbHubMinerOreDonationCost(), at most hbHubMinerOrePartsMax() a day) or HBHUB_MINER_ENGINE_STRANGE_PART
 *   Strange Matter each.
 * - ['type' => 'anomalyStart', 'mods' => [id, ...], 'level' => n] (hbHubMinerAnomalyStart(), more than one for a stack;
 *   level left out: 1, or the weekly one's),
 *   ['type' => 'anomalyQuit'] (the run is lost), ['type' => 'anomalySave'] (hbHubMinerAnomalySave(): left, but kept),
 *   ['type' => 'anomalyResume', 'key' => key] (hbHubMinerAnomalyResume()), ['type' => 'anomalyDrop', 'key' => key]
 *   (throws a saved one away, in an Anomaly too).
 * - ['type' => 'skin', 'id' => a key of HBHUB_MINER_SKINS the player has, or null for the asteroid's usual look].
 * - ['type' => 'backdrop', 'id' => a key of HBHUB_MINER_BACKDROPS, or null], ['type' => 'sparks',
 *   'on' => bool]: with their perks (hbHubMinerEnginePerk()). ['type' => 'shiftSwap', 'index' => n]:
 *   hbHubMinerShiftSwap(). Like skin, these are the player's own game's, in an Anomaly too.
 * - ['type' => 'shard'] (hbHubMinerCatchShard(), at the time of the game being played), ['type' => 'shopBuy', 'id' => a
 *   key of HBHUB_MINER_SHOP] (hbHubMinerShopBuy()) and ['type' => 'effect', 'id' => a click effect bought, or null for
 *   the usual rock bits]: the player's own game's too.
 * - The Milky Way's: 'milkyWay', 'dig', 'drill', 'electron' and 'excite' (hbHubMinerMilkyApply()), which don't count in
 *   an Anomaly.
 * In an Anomaly, everything else is played in its game instead (apart from learning skills, Big Rips and donating,
 * which can't be done in there), and once its goal is reached it's done (hbHubMinerAnomalyCheck()).
 * What's given to the Engine (donations, finished Engine Shifts and Anomalies) goes in $given as [source, parts], and
 * for an Anomaly its key, time and week after that, for hbHubMinerSync() to put in. $given is null when the player
 * can't give anything (guests): then donating doesn't count.
 */
function hbHubMinerApply(array &$state, array $action, ?array &$given = null): bool
{
    $type = $action['type'] ?? null;

    if ($type === 'skin') {
        $skinId = $action['id'] ?? null;
        if ($skinId !== null && (!is_string($skinId) || !hbHubMinerSkinOpen($state, $skinId))) {
            return false;
        }
        $state['skin'] = $skinId;
        return true;
    }

    if ($type === 'backdrop') {
        $backdropId = $action['id'] ?? null;
        if (!hbHubMinerEnginePerk($state, 'backdrops')
            || ($backdropId !== null && (!is_string($backdropId) || !isset(HBHUB_MINER_BACKDROPS[$backdropId])))) {
            return false;
        }
        $state['backdrop'] = $backdropId;
        return true;
    }

    if ($type === 'sparks') {
        if (!hbHubMinerEnginePerk($state, 'sparks') || !is_bool($action['on'] ?? null)) {
            return false;
        }
        $state['sparks'] = $action['on'];
        return true;
    }

    if ($type === 'shiftSwap') {
        return hbHubMinerShiftSwap($state, $action['index'] ?? null);
    }

    if ($type === 'shard') {
        if (!hbHubMinerCatchShard($state, hbHubMinerGame($state)['tick'])) {
            return false;
        }
        if ($state['anomaly'] === null) { // Shifts only count in the player's own game
            hbHubMinerShift($state, 'shards', 1, $given);
        }
        return true;
    }

    if ($type === 'shopBuy') {
        return hbHubMinerShopBuy($state, $action['id'] ?? null);
    }

    if ($type === 'effect') {
        $effectId = $action['id'] ?? null;
        if ($effectId !== null && (!is_string($effectId) || !in_array($effectId, $state['bought'], true)
            || HBHUB_MINER_SHOP[$effectId]['kind'] !== 'effect')) {
            return false;
        }
        $state['effect'] = $effectId;
        return true;
    }

    if ($type === 'anomalyStart') {
        return hbHubMinerAnomalyStart($state, $action['mods'] ?? null, $action['level'] ?? null);
    }

    if ($type === 'anomalyQuit') {
        if ($state['anomaly'] === null) {
            return false;
        }
        hbHubMinerAnomalyLeave($state);
        return true;
    }

    if ($type === 'anomalySave') {
        return hbHubMinerAnomalySave($state);
    }

    if ($type === 'anomalyResume') {
        return hbHubMinerAnomalyResume($state, $action['key'] ?? null, $given);
    }

    if ($type === 'anomalyDrop') {
        $key = $action['key'] ?? null;
        if (!is_string($key) || !isset($state['saved'][$key])) {
            return false;
        }
        unset($state['saved'][$key]);
        return true;
    }

    $milky = hbHubMinerMilkyApply($state, $action); // the Milky Way's, never played in an Anomaly
    if ($milky !== null) {
        return $milky;
    }

    if ($state['anomaly'] !== null) {
        $nothing = null;
        if (in_array($type, ['skill', 'rip', 'donate', 'bounce', 'bounceBuy'], true) || !hbHubMinerApply($state['anomaly']['state'], $action, $nothing)) {
            return false;
        }
        hbHubMinerAnomalyCheck($state, $given);
        return true;
    }

    if ($type === 'click') {
        $count = (int) ($action['count'] ?? 0);
        if ($count < 1) {
            return false;
        }
        $crits = $state['crits'];
        $isStorm = false;
        foreach ($state['buffs'] as $buff) {
            $isStorm = $isStorm || ($buff['kind'] === 'storm' && $buff['until'] > $state['tick']);
        }
        hbHubMinerClick($state, $count, ($action['auto'] ?? false) === true);
        hbHubMinerShift($state, 'clicks', $count, $given);
        hbHubMinerShift($state, 'crits', (int) ($state['crits'] - $crits), $given);
        if ($isStorm) {
            hbHubMinerShift($state, 'stormClicks', $count, $given);
        }
        return true;
    }

    if ($type === 'buy') {
        $buildingId = $action['building'] ?? null;
        $amount = (int) ($action['amount'] ?? 1);
        $isAutoBuy = ($action['auto'] ?? false) === true && (hbHubMinerHasDark($state, 'autoBuy') || hbHubMinerBounceNode($state, 'autoBuyer'));
        if (!is_string($buildingId) || !isset(HBHUB_MINER_BUILDINGS[$buildingId]) || $amount < 1
            || ($amount > 1 && !hbHubMinerHas($state, 'bulk') && !$isAutoBuy)
            || (!in_array($amount, [1, 10, 100], true) && !hbHubMinerHas($state, 'bulkMax')) || !hbHubMinerCanBuild($state, $buildingId, $amount)) {
            return false;
        }
        $cost = hbHubMinerBuildingCost($state, $buildingId, $amount);
        if (!hbHubMinerCanAfford($state, $cost)) {
            return false;
        }
        $state['ore'] = max(0.0, $state['ore'] - $cost);
        $state['buildings'][$buildingId] += $amount;
        hbHubMinerShift($state, 'buildings', $amount, $given);
        hbHubMinerShift($state, 'buildings:' . $buildingId, $amount, $given);
        return true;
    }

    if ($type === 'upgrade') {
        $upgradeId = $action['id'] ?? null;
        $upgrades = hbHubMinerUpgrades();
        if (!is_string($upgradeId) || !isset($upgrades[$upgradeId]) || hbHubMinerHas($state, $upgradeId)
            || !hbHubMinerUpgradeUnlocked($state, $upgrades[$upgradeId]) || !hbHubMinerCanAfford($state, hbHubMinerUpgradeCost($state, $upgradeId))) {
            return false;
        }
        $state['ore'] = max(0.0, $state['ore'] - hbHubMinerUpgradeCost($state, $upgradeId));
        $state['upgrades'][] = $upgradeId;
        hbHubMinerShift($state, 'upgrades', 1, $given);
        return true;
    }

    if ($type === 'dark') {
        $upgradeId = $action['id'] ?? null;
        if (hbHubMinerMod($state, 'echoSilence') // none in Echo of Silence
            || !is_string($upgradeId) || !isset(HBHUB_MINER_DARK_UPGRADES[$upgradeId]) || hbHubMinerHasDark($state, $upgradeId)
            || $state['dark'] < HBHUB_MINER_DARK_UPGRADES[$upgradeId]['cost']) {
            return false;
        }
        $state['dark'] -= HBHUB_MINER_DARK_UPGRADES[$upgradeId]['cost'];
        $state['darkUpgrades'][] = $upgradeId;
        if ($upgradeId === 'headStart') { // works right away, so it's not wasted on the run it's bought in
            $state['buildings']['drone'] = max($state['buildings']['drone'], hbHubMinerStartBuildings($state)['drone']);
        }
        return true;
    }

    if ($type === 'anti') {
        $upgradeId = $action['id'] ?? null;
        if (hbHubMinerMod($state, 'echoSilence')
            || !is_string($upgradeId) || !isset(HBHUB_MINER_ANTI_UPGRADES[$upgradeId]) || hbHubMinerHasAnti($state, $upgradeId)
            || $state['antimatter'] < HBHUB_MINER_ANTI_UPGRADES[$upgradeId]['cost']) {
            return false;
        }
        $state['antimatter'] -= HBHUB_MINER_ANTI_UPGRADES[$upgradeId]['cost'];
        $state['antiUpgrades'][] = $upgradeId;
        return true;
    }

    if ($type === 'skill') {
        $skillId = $action['id'] ?? null;
        if (!is_string($skillId) || !isset(HBHUB_MINER_SKILLS[$skillId]) || !hbHubMinerSkillOpen($state, $skillId)
            || $state['strange'] < HBHUB_MINER_SKILLS[$skillId]['cost']) {
            return false;
        }
        $state['strange'] -= HBHUB_MINER_SKILLS[$skillId]['cost'];
        $state['skills'][] = $skillId;
        // The buildings a run starts with come right away, like Head Start's, so they're not wasted on this run
        foreach (hbHubMinerSkillEffects($state)['start'] as $buildingId => $count) {
            $state['buildings'][$buildingId] = max($state['buildings'][$buildingId], $count);
        }
        return true;
    }

    if ($type === 'comet') {
        $kind = hbHubMinerCatchComet($state);
        if ($kind === null) {
            return false;
        }
        hbHubMinerShift($state, 'comets', 1, $given);
        hbHubMinerShift($state, 'comets:' . $kind, 1, $given);
        return true;
    }

    if ($type === 'warp') {
        $runMs = $state['tick'] - $state['runStarted']; // before the Warp Jump starts a new run
        if (!hbHubMinerWarp($state)) {
            return false;
        }
        hbHubMinerShift($state, 'warps', 1, $given);
        if ($runMs < HBHUB_MINER_SHIFT_FAST_MS) {
            hbHubMinerShift($state, 'fastWarps', 1, $given);
        }
        if ($runMs < HBHUB_MINER_SHIFT_QUICK_MS) {
            hbHubMinerShift($state, 'quickWarps', 1, $given);
        }
        return true;
    }

    if ($type === 'donate') {
        $parts = $action['parts'] ?? null;
        if ($given === null || !hbHubMinerCanGive($state) || !is_int($parts) || $parts < 1) {
            return false;
        }
        hbHubMinerEngineDay($state);
        if (($action['what'] ?? null) === 'ore') {
            if ($state['donatedToday'] + $parts > hbHubMinerOrePartsMax($state)
                || !hbHubMinerCanAfford($state, hbHubMinerOreDonationCost($state, $parts))) {
                return false;
            }
            $state['ore'] = max(0.0, $state['ore'] - hbHubMinerOreDonationCost($state, $parts));
            $state['donatedToday'] += $parts;
            // Worth less in the later sections: what doesn't make a whole part waits in engineOreRest for the next
            $quarters = $state['engineOreRest'] + $parts * hbHubMinerOreQuarters($state);
            $state['engineOreRest'] = $quarters % HBHUB_MINER_ENGINE_ORE_QUARTERS;
            if ($quarters >= HBHUB_MINER_ENGINE_ORE_QUARTERS) {
                hbHubMinerGive($state, $given, [HBHUB_MINER_ENGINE_SOURCE_ORE, intdiv($quarters, HBHUB_MINER_ENGINE_ORE_QUARTERS)]);
            }
            hbHubMinerShift($state, 'oreParts', $parts, $given);
            return true;
        }
        if (($action['what'] ?? null) === 'strange') {
            if ($state['strange'] < $parts * HBHUB_MINER_ENGINE_STRANGE_PART) {
                return false;
            }
            $state['strange'] -= $parts * HBHUB_MINER_ENGINE_STRANGE_PART;
            hbHubMinerGive($state, $given, [HBHUB_MINER_ENGINE_SOURCE_STRANGE, $parts]);
            hbHubMinerShift($state, 'strangeParts', $parts, $given);
            return true;
        }
        return false;
    }

    if ($type === 'crunch') {
        if (!hbHubMinerCrunch($state)) {
            return false;
        }
        hbHubMinerShift($state, 'crunches', 1, $given);
        return true;
    }

    if ($type === 'rip') {
        if (!hbHubMinerRip($state)) {
            return false;
        }
        hbHubMinerShift($state, 'rips', 1, $given);
        return true;
    }

    if ($type === 'bounce') {
        return hbHubMinerBounce($state);
    }

    if ($type === 'bounceBuy') {
        return hbHubMinerBounceBuy($state, $action['id'] ?? null);
    }

    return false;
}

/**
 * Whether the player has the asteroid skin $skinId (a key of HBHUB_MINER_SKINS, see its 'unlock').
 */
function hbHubMinerSkinOpen(array $state, string $skinId): bool
{
    $unlock = HBHUB_MINER_SKINS[$skinId]['unlock'] ?? null;
    return match (true) {
        $unlock === null => false,
        isset($unlock['anomaly']) => hbHubMinerAnomalyDone($state, $unlock['anomaly']),
        isset($unlock['stage']) => $state['engineStage'] >= $unlock['stage'],
        isset($unlock['crew']) => in_array($unlock['crew'], $state['crews'], true),
        isset($unlock['shop']) => in_array($skinId, $state['bought'], true),
        isset($unlock['planet']) => hbHubMinerPlanetReached($state, $unlock['planet']),
        isset($unlock['bounces']) => $state['bounces'] >= $unlock['bounces'],
        default => false,
    };
}

/**
 * The most Anomalies finished in one stack (1 for one on its own, 0 for none).
 */
function hbHubMinerBiggestStack(array $state): int
{
    $biggest = 0;
    foreach ($state['anomalies'] as $key => $record) {
        $biggest = max($biggest, count(explode('+', (string) $key)));
    }
    return $biggest;
}

/**
 * A number an achievement checks (its 'stat'). owned:<building> is how many of it there are, anomaly:<id> whether that
 * Anomaly is finished (alone or in a stack), tier:<n> how many of that tier's are, depth:<planet> how deep that planet
 * is dug (km). The Milky Way's: milkyWay (1 once unlocked), drills (on every planet), electrons (learned), excited (the
 * highest energy level), knowledge (Human Knowledge: every planet currency ever earned) and knowledgeLevel
 * (hbHubMinerKnowledgeLevel()).
 */
function hbHubMinerStat(array $state, string $stat): float
{
    if (str_starts_with($stat, 'depth:')) {
        return (float) ($state['milkyWay']['planets'][substr($stat, 6)]['depth'] ?? 0);
    }
    if (in_array($stat, ['milkyWay', 'drills', 'electrons', 'excited', 'knowledge'], true)) {
        return hbHubMinerMilkyStat($state, $stat);
    }
    if (str_starts_with($stat, 'drills:')) { // a planet's drills
        return (float) array_sum($state['milkyWay']['planets'][substr($stat, 7)]['drills'] ?? []);
    }
    if (str_starts_with($stat, 'used:')) { // an ability used at least once
        return isset($state['milkyWay']['abilities'][substr($stat, 5)]) ? 1 : 0;
    }
    if ($stat === 'boreholes') {
        return (float) array_sum(array_map(static fn (array $planet): int => $planet['boreholes'] ?? 0, $state['milkyWay']['planets'] ?? []));
    }
    if ($stat === 'stormShield') { // a dust storm blowing on a planet being dug, with its Dust Shield up
        foreach (array_keys($state['milkyWay']['planets'] ?? []) as $planetId) {
            if ((HBHUB_MINER_PLANETS[$planetId]['storms'] ?? false) && hbHubMinerStormOn($state, $state['tick'])
                && hbHubMinerPlanetAbility($state, $planetId, 'shield')) {
                return 1;
            }
        }
        return 0;
    }
    if (str_starts_with($stat, 'open:')) {
        return hbHubMinerPlanetOpen($state, substr($stat, 5)) ? 1 : 0;
    }
    if ($stat === 'knowledgeLevel') {
        return (float) hbHubMinerKnowledgeLevel($state);
    }
    if (str_starts_with($stat, 'anomaly:')) {
        return hbHubMinerAnomalyDone($state, substr($stat, 8)) ? 1 : 0;
    }
    if (str_starts_with($stat, 'tier:')) {
        $tier = (int) substr($stat, 5);
        return count(array_filter(array_keys(HBHUB_MINER_ANOMALIES), static fn (string $id): bool =>
            HBHUB_MINER_ANOMALIES[$id]['tier'] === $tier && hbHubMinerAnomalyDone($state, $id)));
    }
    return match ($stat) {
        'anomalies' => count($state['anomalies']),
        'stack' => hbHubMinerBiggestStack($state),
        'lightHour' => isset($state['anomalies']['speedOfLight']) && $state['anomalies']['speedOfLight']['best'] < HBHUB_MINER_LIGHT_HOUR_MS ? 1 : 0,
        'engineGiven', 'shiftDays', 'weeklies', 'shardsCaught' => (float) $state[$stat],
        'rate' => hbHubMinerRate($state, PHP_INT_MAX),
        'upgrades' => count($state['upgrades']),
        'buildings' => array_sum($state['buildings']),
        'ownedAll' => min($state['buildings']),
        'skills' => count($state['skills']),
        'allSkills' => count($state['skills']) >= count(HBHUB_MINER_SKILLS) ? 1 : 0,
        'allOre', 'clicks', 'crits', 'comets', 'diamonds', 'warps', 'crunches', 'rips' => (float) $state[$stat],
        default => (float) ($state['buildings'][substr($stat, 6)] ?? 0),
    };
}

/**
 * The Milky Way's stats for hbHubMinerStat() (0 before it's unlocked).
 */
function hbHubMinerMilkyStat(array $state, string $stat): float
{
    $milkyWay = $state['milkyWay'];
    if ($milkyWay === null) {
        return 0.0;
    }
    $total = 0.0;
    foreach ($milkyWay['planets'] as $planetId => $planet) {
        $total += match ($stat) {
            'drills' => array_sum($planet['drills']),
            // each planet's currency weighed (knowledgeWeight), so a newer planet's bigger numbers don't open the next at once
            'knowledge' => $planet['earned'] * (HBHUB_MINER_PLANETS[$planetId]['knowledgeWeight'] ?? 1),
            default => 0,
        };
    }
    if ($stat === 'knowledge') { // plus the lumps the layer perks give (Core Sample, at Earth's centre), all of it more with the electrons
        foreach (hbHubMinerLayerPerks($state) as $perkId) {
            $total += HBHUB_MINER_LAYER_PERKS[$perkId]['knowledge'] ?? 0;
        }
        if (hbHubMinerBounces($state) > 0) { // and the Big Bounces' lumps
            $total += hbHubMinerBounceKnowledge($state);
        }
        $total *= 1 + hbHubMinerMilkyEffects($state)['knowledge'];
    }
    return match ($stat) {
        'milkyWay' => 1.0,
        'electrons' => (float) count($milkyWay['electrons']),
        'excited' => (float) max([0, ...array_values($milkyWay['electrons'])]),
        default => $total,
    };
}

/**
 * Marks the achievements reached since the last check as done.
 */
function hbHubMinerCheckAchievements(array &$state): void
{
    foreach (HBHUB_MINER_ACHIEVEMENTS as $id => $achievement) {
        if (!in_array($id, $state['achievements'], true) && hbHubMinerStat($state, $achievement['stat']) >= $achievement['at']) {
            $state['achievements'][] = $id;
        }
    }
}

// ----- Saving

/**
 * Whether this is the dev site (dev.noahgajnielsen.dk, deployed from the dev branch), which shares the real database
 * with the main site. It shares the site config file too (both sites' folders are side by side, and the config is one
 * level above them), so it goes by the host, like header.php's noindex. The host routes the request to the dev site's
 * folder in the first place, so a request to the main site can't pass for one.
 */
function hbHubMinerIsDevSite(): bool
{
    return strtolower(explode(':', $_SERVER['HTTP_HOST'] ?? '')[0]) === 'dev.noahgajnielsen.dk';
}

/**
 * The table the saves are in, quoted: HBHub-MinerSaves, or on the dev site HBHub-MinerDevSaves, its own copies of them
 * (made by hbHubMinerSync() the first time a player opens the game there), so testing new rules on the dev site never
 * changes anyone's real game or the main site's leaderboard. Nothing given to the Engine counts there either.
 */
function hbHubMinerSavesTable(): string
{
    return hbHubMinerIsDevSite() ? '`HBHub-MinerDevSaves`' : '`HBHub-MinerSaves`';
}

/**
 * Plays what the player did since the last save on their saved game, saves it, and returns
 * ['state' => the save (hbHubMinerView()), 'now' => ms, 'offline' => null or ['ms' => away for, 'ore' => mined meanwhile],
 * 'recovered' => how many of $recovered counted], or 'otherTab' when the game was opened in another tab since (the
 * newest tab plays; $claim is how a page that just opened takes over), or 'tooFast' after HBHUB_MINER_SAVES_MAX saves
 * in HBHUB_MINER_SAVES_SECONDS (nothing is saved, and the turned-away ones don't count towards it). A save is made on
 * the first call.
 * $actions: what hbHubMinerApply() takes, each with 'at' (when, Unix ms), oldest first. Times are kept between the
 * last save and now and in order, and clicks beyond HBHUB_MINER_CLICKS_PER_SECOND since the last save don't count.
 * $recovered: the same, from a page of the game that crashed or was closed before it knew its last save got here
 * (the page that opens next finds them in the browser and sends them with its first save, see "Crash recovery" in
 * spaceOreMiner.js). Some of them may have been saved after all, but those all happened before the save's time, so
 * only the ones after it count, played before $actions.
 * $moreRecovered: $recovered is only the first HBHUB_MINER_MAX_ACTIONS of them and the page sends the rest next (see
 * hbHubMinerReplay()).
 * $guestState: a game played as a guest at /play/ore-mining-inc (opened from its token by the caller), to bring over
 * to the account after logging in or signing up from there. It only becomes the save when the user has none yet, so
 * it never writes over one; the answer's 'guest' then says 'imported', or 'kept' when the user's own save was kept.
 * The parts the player gave the Cosmic Engine in these actions go in with the save, and the answer's 'engine' is how
 * far it is (hbHubMinerEngineSummary(), with the top contributors and the latest parts given when $engineDetails).
 */
function hbHubMinerSync(PDO $db, int $userId, string $tab, bool $claim, array $actions, array $recovered = [], ?array $guestState = null,
    bool $engineDetails = false, bool $moreRecovered = false): array|string
{
    $table = hbHubMinerSavesTable();
    $isDev = hbHubMinerIsDevSite();
    $db->beginTransaction();
    try {
        $now = hbHubMinerNow();
        if ($isDev) { // the first time on the dev site: a copy of the real save to test on (the real one is only read)
            $db->prepare('INSERT IGNORE INTO `HBHub-MinerDevSaves` (userId, saveState, saveTab, saveOreAllTime, saveOrePerSecond,
                    saveDarkMatter, saveAntimatter, saveStrangeMatter, saveWarps, saveClicks, saveAchievements, saveSkills,
                    saveStartTimestamp, saveUpdatedTimestamp)
                SELECT userId, saveState, saveTab, saveOreAllTime, saveOrePerSecond, saveDarkMatter, saveAntimatter,
                    saveStrangeMatter, saveWarps, saveClicks, saveAchievements, saveSkills, UTC_TIMESTAMP(), UTC_TIMESTAMP()
                FROM `HBHub-MinerSaves` WHERE userId = ?')
                ->execute([$userId]);
        }
        $insert = $db->prepare('INSERT IGNORE INTO ' . $table . ' (userId, saveState, saveTab, saveStartTimestamp, saveUpdatedTimestamp)
            VALUES (?, ?, ?, UTC_TIMESTAMP(), UTC_TIMESTAMP())');
        $insert->execute([$userId, hbHubMinerEncode($guestState !== null ? hbHubMinerNormalize($guestState, $now) : hbHubMinerNewState($now)), $tab]);
        $guestResult = $guestState === null ? null : ($insert->rowCount() > 0 ? 'imported' : 'kept');
        $statement = $db->prepare('SELECT saveState, saveTab, saveRateCount,
                saveRateTimestamp > UTC_TIMESTAMP() - INTERVAL ' . HBHUB_MINER_SAVES_SECONDS . ' SECOND AS inRateWindow
            FROM ' . $table . ' WHERE userId = ? FOR UPDATE');
        $statement->execute([$userId]);
        $row = $statement->fetch();

        if (!$claim && $row['saveTab'] !== $tab) {
            $db->rollBack();
            return 'otherTab';
        }

        // Saves are counted from the first one in a window of HBHUB_MINER_SAVES_SECONDS, and the next one after it starts
        // a new window. Checked before the actions are replayed, as that's the part that costs.
        $inRateWindow = (bool) $row['inRateWindow']; // NULL before the first counted save
        if ($inRateWindow && (int) $row['saveRateCount'] >= HBHUB_MINER_SAVES_MAX) {
            $db->rollBack();
            return 'tooFast';
        }

        $state = hbHubMinerNormalize(json_decode($row['saveState'], true, 64, JSON_THROW_ON_ERROR), $now);
        // On the dev site nothing can be given to the Engine (it's the whole site's, and real), like a guest's game
        $replay = hbHubMinerReplay($state, $actions, $recovered, $now, !$isDev, $moreRecovered);

        // The parts given go into the Engine, locked so two saves can't both finish the same stage (always after the
        // save's row, so they can't wait on each other), and the save gets the perks of every stage done so far. The dev
        // site only reads it, and leaves draining and rechecking it to the real site.
        $engine = hbHubMinerEngineRow($db, $replay['given'] !== []);
        if (!$isDev && hbHubMinerEngineDrainDue($engine)) { // Ignition's time ran out: this save drains it, with the row locked
            $engine = hbHubMinerEngineRow($db, true);
            if (hbHubMinerEngineDrainDue($engine)) {
                hbHubMinerEngineDrain($db, $engine);
            }
        }
        if ($replay['given'] !== []) {
            hbHubMinerEngineGive($db, $engine, $userId, $replay['given']);
            if (!$isDev) { // never on the dev site (it gives nothing anyway): the table is the live leaderboard's
                hbHubMinerAnomalyTimesSave($db, $userId, $replay['given']);
            }
        } elseif (!$isDev && hbHubMinerEngineRecheckDue($engine)) { // a full stage nobody can give to: is its lock met by now?
            $engine = hbHubMinerEngineRow($db, true);
            if (hbHubMinerEngineRecheckDue($engine)) {
                hbHubMinerEngineRecheck($db, $engine);
            }
        }
        hbHubMinerEngineAdopt($state, $engine, !$isDev, $db, $userId);

        $db->prepare('UPDATE ' . $table . ' SET saveState = ?, saveTab = ?, saveOreAllTime = ?, saveOrePerSecond = ?,
                saveDarkMatter = ?, saveAntimatter = ?, saveStrangeMatter = ?, saveWarps = ?, saveClicks = ?, saveAchievements = ?, saveSkills = ?,
                saveBounces = ?, saveBounceBest = ?, saveUpdatedTimestamp = UTC_TIMESTAMP(), saveRateCount = ?, saveRateTimestamp = IF(?, saveRateTimestamp, UTC_TIMESTAMP())
            WHERE userId = ?')
            ->execute([hbHubMinerEncode($state), $tab, $state['allOre'], hbHubMinerRate($state, PHP_INT_MAX), $state['darkEarned'],
                $state['antimatterEarned'], $state['strangeEarned'], $state['warps'], $state['clicks'], count($state['achievements']),
                count($state['skills']), min($state['bounces'], 65535), $state['bounceBest'], $inRateWindow ? (int) $row['saveRateCount'] + 1 : 1, (int) $inRateWindow, $userId]);
        $db->commit();
    } catch (Throwable $e) {
        if ($db->inTransaction()) {
            $db->rollBack();
        }
        throw $e;
    }

    return [
        'state' => hbHubMinerView($state),
        'now' => $now,
        'offline' => $replay['offline'],
        'recovered' => $replay['recovered'],
        'engine' => hbHubMinerEngineSummary($db, $engine, $userId, $engineDetails),
    ] + ($guestResult !== null ? ['guest' => $guestResult] : []);
}

/**
 * Plays what the player did since the last save on the game, up to $now: the part of hbHubMinerSync() that doesn't
 * touch the database, also used for guests (/play/ore-mining-inc, whose game is a token in their browser instead of a
 * row). $actions and $recovered are as hbHubMinerSync() takes them. $canGive: a member, who can give parts to the
 * Engine (guests can't). Returns 'offline' (null, or ['ms' => away for, 'ore' => mined meanwhile]), 'recovered' (how
 * many of $recovered counted) and 'given' (what was given to the Engine, [source, parts] each, see hbHubMinerApply()).
 * $moreRecovered: a page that found more recovered actions than one save replays (3637 after three minutes of failed
 * saves in crash report #40, when the rest used to be thrown away) sends them HBHUB_MINER_MAX_ACTIONS at a time. Until
 * the last part, only $recovered is played ($actions waits) and the game stops at the last of them instead of going on
 * to $now, so the next part still comes after the save's time and counts.
 *
 * @return array{offline: ?array{ms: int, ore: float}, recovered: int, given: list<array{0: int, 1: int, 2?: string, 3?: int, 4?: ?int, 5?: int}>}
 */
function hbHubMinerReplay(array &$state, array $actions, array $recovered, int $now, bool $canGive = false,
    bool $moreRecovered = false): array
{
    if ($moreRecovered) {
        $actions = [];
    }
    $given = $canGive ? [] : null;
    $since = min(hbHubMinerGame($state)['tick'], $now); // in an Anomaly, its game's time is the one that moves
    $fullUntil = $since + HBHUB_MINER_ONLINE_MS;
    $clicksLeft = (int) floor(($now - $since) / 1000 * HBHUB_MINER_CLICKS_PER_SECOND) + HBHUB_MINER_CLICKS_PER_SECOND;
    $offlineOre = 0.0;

    $recovered = array_values(array_filter(array_slice($recovered, 0, HBHUB_MINER_MAX_ACTIONS),
        static fn (mixed $action): bool => is_array($action) && is_numeric($action['at'] ?? null) && (int) $action['at'] > $since));
    $recoveredCount = 0;
    foreach (array_slice(array_merge($recovered, $actions), 0, HBHUB_MINER_MAX_ACTIONS) as $index => $action) {
        if (!is_array($action)) {
            continue;
        }
        if (in_array($action['type'] ?? null, ['click', 'dig'], true)) { // clicks on the asteroid and on planets share the limit
            $action['count'] = min((int) ($action['count'] ?? 0), $clicksLeft);
            $clicksLeft -= max(0, $action['count']);
        }
        $at = is_numeric($action['at'] ?? null) ? (int) $action['at'] : $now;
        $offlineOre += hbHubMinerAdvanceGame($state, max(hbHubMinerGame($state)['tick'], min($at, $now)), $fullUntil, $given);
        // A Star Shard only counts while playing (the page never gets past $fullUntil without saving first)
        if (($action['type'] ?? null) === 'shard' && hbHubMinerGame($state)['tick'] > $fullUntil) {
            continue;
        }
        if (hbHubMinerApply($state, $action, $given)) {
            hbHubMinerCheckAchievements($state);
            if ($index < count($recovered)) {
                $recoveredCount++;
            }
        }
    }
    if (!$moreRecovered) {
        $offlineOre += hbHubMinerAdvanceGame($state, $now, $fullUntil, $given);
    }
    hbHubMinerCheckAchievements($state); // the player's own game only: what's done in an Anomaly stays in there

    return [
        'offline' => $offlineOre > 0 ? ['ms' => $now - $since, 'ore' => $offlineOre] : null,
        'recovered' => $recoveredCount,
        'given' => $given ?? [],
    ];
}
