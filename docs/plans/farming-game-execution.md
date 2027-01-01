# 🚜 Growth out of hand: how we build it

The build plan for [farming-game.md](farming-game.md), written 16 Dec 2026. The draft says what the game is. This says what
gets built in which order, where it goes, and how we know a step is done.

**Today (1 Jan 2027):** the game has grown past this plan, and is described in [features/games.md](../features/games.md). It has 10 chapters
with Niels, drones, the DNA Lab, the market, contracts, goods, the vines, greenhouses with power, farms to buy, trading, chat and
Free play, and it saves in `HBHub-FarmDevSaves` on the test sites. It has a
leaderboard too, since 1 Jan 2027. What comes after the last chapter (the ending, prestige and seasons) isn't built. The prices have been through sims with bots (the last ones on 26 Dec 2026, see the table in §5), but not a playtest with
real players.
Phones are left out on purpose. The rest of this file is the plan as it was, for why things are like they are.

**As it was on 16 Dec 2026:** phase 0 and steps 1.1, 1.4 and 1.5 are done. 1.2 is on dev2: `/games/growth-out-of-hand/`, still the version
that saves nothing. **Gate A (1.3) is still open:** nobody has playtested yet, and the owner chose to build part B anyway, so
what the playtest finds now has to be changed in both PHP and JS. 1.6 (saving) is built and tested, but waits for the owner to
run the migration. 1.7-1.9 (part C) are built, see §5 for what still has to be tried. Work happens on the `dev2` branch and is tested on dev2.

**The short version:**

1. Build a rough, playable version that saves nothing, and find out whether the first ten minutes are fun.
2. Then make it real: the server's copy of the rules, saving, proper drawings, and the rest of the site.
3. Add workers, machines, management and prestige, one release at a time. Each is tested on dev2 before the next one starts.

Phase 1 is planned step by step. Later phases are shorter on purpose, because each playtest will change the next one.

---

## 1. Decisions

The draft's open questions (§12). The plan uses the middle column until the owner says otherwise. Only the first two matter
before phase 1 is done.

| Question | The plan assumes | Needed by |
|---|---|---|
| Name | Decided 17 Dec 2026: Growth out of hand (it was Unit 01, which is still the android's name). `farm` in the code and tables, and its JS, CSS and icons are still in `assets/games/unit-01/` | Done |
| Pace | First prestige after 3-5 days, for someone who plays 3 hours a day in 2 sessions | Step 1.4 |
| Seasons | A bonus only | Phase 4 |
| The android | Only the look. Upgrades for it are decided after phase 3 | Phase 4 |
| Guest version | After phase 5 | After phase 5 |
| Chips | Only the casino's 3-hour tasks. Coins never become chips | Phase 6 |
| Animals | Not in this plan | After phase 6 |

## 2. What was fixed in the draft

Checking the draft against its own numbers and against how Ore Mining Inc. works turned up the problems below. They're fixed in
[farming-game.md](farming-game.md), so it and this plan now say the same.

| Problem | Fix |
|---|---|
| Everything in Era 1-2 was bought after 10-20 minutes | Higher prices, and higher again after step 1.4's sim. The last Era 2 machine now comes after about an hour |
| Prestige was out of reach: it needed about 139,000 coins a minute, and a full field of pumpkins made 4,200 | Later crops sell for more, and fields, farms and Era 6-7 have prices. Prestige is still 1 billion and comes on day 5 |
| Coffee and cacao lost money | They sell for 3,600 and 9,000. Every crop earns more than its seed costs |
| With 0 coins and nothing planted, a player was stuck | The first crop's seeds are free (wheat, radishes until 17 Dec 2026) |
| Nothing to come back for before there are workers | Winter Squash, which grows in 8 hours, and the hot crop of the day, both in phase 1 |
| A night away with a Farm Manager earned almost 20 times as much as an evening of playing | Shifts: workers stop after 2 hours, later 4 and 6 |
| Era 4's machines needed an operator, who first came in Era 5 | Any farmhand can drive. An operator is faster |
| Watering, the combo and growth while away had gaps or didn't fit together | Water lasts 60 s, the combo is paid in coins at once, and crops always grow at full speed |
| The server replay and the sim came last, though they shape the save and every price | Both are in from phase 1 |
| The Compost Bin and clover came before soil health | They're built in phase 2 |

**Where the prices come from:** `draftEconomy.py`, a rough model that plays from the first crop to the first prestige. It's deleted
now, but still in git (`git show cf7a022a^:tools/farm/draftEconomy.py`).

| Player | Last Era 2 machine | Tractor | Foreman | Prestige |
|---|---|---|---|---|
| 3 hours a day, 1.5-3 taps a second | 1.5 hours played | Day 2 | Day 3 | Day 5 |
| 1 hour a day, 1 tap a second | 1.5 hours played | Day 3 | Day 5 | Day 7 |

It works with averages, not single tiles, and leaves out orders, weather and the hot crop. If crops end up selling for
about 30% more or less, prestige moves to day 4 or day 7 for the 3-hour player. So trust the order of things, not the exact times.
For Era 1-2, step 1.4's sim on the real rules is the one to trust: it's done after about an hour, where this model says 1.5.
Phase 3 starts by checking the rest the same way.

## 3. How it's put together

### Files

| File | What it does |
|---|---|
| `src/assets/php/games/farm/farm.php` | Crops, machines and prices, the server's rules, the replay and the saving (`hbHubFarm*`, `HBHUB_FARM_*`) |
| `src/assets/php/games/farm/rules.php` | The rules, in Danish, for the docs (not shown in the game) |
| `src/assets/games/unit-01/farmRules.js` | The same rules for the browser, with nothing about the page, so the tests can load it as it is |
| `src/assets/games/unit-01/farmScene.js` | The canvas: tiles, crops, android and camera. It only draws |
| `src/assets/games/unit-01/farmVisit.js` | What the 15 other farms look like when the player visits one they've bought, with what the player chose for it |
| `src/assets/games/unit-01/farm.js` | Input, shop, popups and saving |
| `src/assets/games/unit-01/farm.css` | The page's styles (`farm-*`) |
| `src/games/growth-out-of-hand/index.php`, `save.php` | The page and the address it saves to |
| `tools/farm/` | The parity test (`parity.py`, with `play.js` and `parity.php`). The first tests, the sim and the economy model were for the rules of 16 Dec, and are only in git |

Numbers are only written in `farm.php`. The page gets them as `data-config`, like Ore Mining Inc.

### The save

Two new tables, `HBHub-FarmSaves` and `HBHub-FarmDevSaves`, with the same columns. dev and dev2 only use the second one, so
test games never reach the real site. They start empty: there's no real save to copy yet.

| Column | What |
|---|---|
| `userId` | Primary key, with a foreign key to `HBHub-Users` (`ON DELETE CASCADE`) |
| `saveState` | The whole game as JSON, with a `version` |
| `saveTab` | The tab that's playing. Saves from any other tab are turned away |
| `saveCoinsAllTime`, `saveHeirlooms` | For the leaderboard in phase 5 |
| `saveStartTimestamp`, `saveUpdatedTimestamp` | UTC |
| `saveRateCount`, `saveRateTimestamp` | The limit on saves per 10 seconds |

`saveState` also keeps **milestones**: how much playing time had passed at the first sprinkler, the last Era 2 machine, the
first worker and so on. They tell us whether a phase worked without having to ask everyone.

### Rules for the rules

PHP and JS have to end with exactly the same game, so:

- Time, growth and tile numbers are whole numbers. Coins are rounded down after every calculation.
- Speed bonuses are added together, never multiplied.
- Luck comes from the save's seed, with a copy of `hbHubMinerRandom()`.
- Actions are sent in a short form, `["h", 12, 1234]` (harvest, tile 12, 1,234 ms after the last one). Farm taps can't be
  added up like clicks on an asteroid, and 30 s of fast tapping written out in full comes close to the 64 KB a browser may
  send while a page closes.
- The saving itself is copied from Ore Mining Inc. as it is now, including the longer wait after each failed save from 16 Dec.

## 4. Phase 0: tools

| # | Step | Done when |
|---|---|---|
| 0.1 ✅ | Install PHP and Node in the Ubuntu that's already in WSL (`apt`). Docker isn't on this PC, so `tools/miner/`'s scripts can't be reused as they are | `php -v` and `node -v` answer in WSL |
| 0.2 ✅ | A check before the deploy in `ftp-upload-dev2.yml`: `php -l` on the farm files in `php:8.4-cli`, and the parity test from step 1.5. Ubuntu's own PHP is 8.5 and the site runs 8.4, so this is the one that counts (taken out again on 17 December 2026, so the deploy checks nothing now) | A PHP file with an error in it stops the deploy |
| 0.3 ✅ | Merge `main` into `dev2`. Do it again at the start of every phase, because `main` changes daily | No conflicts left |

## 5. Phase 1: by hand and small machines

**The question:** is it fun to go from your own hands to the first sprinkler?

**In it:** Era 1 and 2 without the Compost Bin, seven crops (wheat, radish, carrot, potato, corn, tomato and Winter Squash; 12 since 17 Dec 2026, with lettuce, onion, cabbage, peanut and chili), the
moving market, the hot crop of the day, the silo, golden crops, android view and drone view.
**Not in it:** workers, soil, fertilizer, quality, orders, weather, crows, sound, leaderboard.

### Part A: find out if it's fun

| # | Step | Done when |
|---|---|---|
| 1.1 ✅ | The data in `farm.php` and the rules in `farmRules.js`: till, plant, water, grow, harvest, combo, sell, buy, golden crops | A scripted 10-minute game in Node ends with the coins worked out by hand |
| 1.2 (on dev2, not tried on a real phone) | A plain version of the page and the canvas: coloured tiles, zoom, taps and a simple shop. Nothing is saved, and the page says so | It can be played on dev2 on a PC and a phone |
| 1.3 | The owner and 2-3 others play it for 15 minutes | **Gate A:** they want to keep going after the first sprinkler. If not, change the rules here, where it's cheap |

For the playtest: **Stats** on the page shows the playing time. When each thing was bought is only in the save (`milestones`) since 30 Dec 2026,
so look there to compare with the sim's times under part B.

**What the draft left open, and how it's built.** Change any of it at gate A:

| Rule | As built |
|---|---|
| Tools | The Omni-tool (called Hand until 22 Dec 2026) tills, plants and harvests, whichever the tile needs next. The can waters (so does a right click), and a shovel digs up a crop or a sprinkler, so 8-hour squash everywhere isn't a trap |
| Walking (17 Dec 2026) | The player walks the android, 4 tiles a second, and hand work reaches 1.75 tiles (1.25 at first, which was annoying to play with): the one it stands on and the eight around it. Only `farm.js` and `farmScene.js` know about it. The save and the server don't, so a changed page could reach further. The sim's times below are from before this, so real players are slower |
| Seed shop (17 Dec 2026) | Seeds are bought ahead, 1, 10 or 100 at a time, and planting uses one. Before, planting took the coins itself. The prices are the same. Wheat is bought there too, but for 0 coins (at first it never ran out). One purchase gives at most 100 seeds, a crop's seeds can be bought once it's open, and they can't be sold back. The move is `["g", crop, how many]` |
| Fertilizer (17 Dec 2026) | Moved up from phase 2b, without soil health or compost. Five kinds in a Fertilizer shop (`HBHUB_FARM_FERTILISERS` in `farm.php`), bought ahead like the seeds. One on each tile, in tilled soil or on a crop that isn't ripe, and it's used up by the next harvest (Root Booster waits for the crop's last one). Digging leaves it in the soil, a sprinkler on top loses it. Tasty crops (Flavour Feed) are counted in the silo, sold first and pay 50% more. The moves are `["c", fertilizer, how many]` to buy and `["f", tile, fertilizer]` to use. In the sim, players who use it well finish Era 2 at most 3 minutes sooner (the middle of 60 games) |
| Combo | +5% for each harvest (+10% with the gloves), up to +100%, of the crop's usual price |
| Market growth (24 Dec 2026) | The owner wants the market to need more of the same crops over time. Every storage grows by `HBHUB_FARM_MARKET_GROWS` (5) thousandths of its first size a round, up to `HBHUB_FARM_MARKET_MOST` (5 times), worked out from `rounds` (`marketSize()`), so old saves have it at once. Stock is still in thousandths of a full storage; what one crop fills under a whole thousandth is kept as the 5th number of each store (`deliverOne()`). The other farms' loads grow the same, so prices don't move. The rate and the most are first picks: in the sim the first 4 chapters take as long as before, and all 7 about 12% less |
| Market | Each one sold takes up 0.5-1% of a factory's storage in a new game, so the price falls until the factories have used it again. The hot crop changes at midnight UTC |
| Drones (18 Dec 2026) | Stand in for the draft's Era 3 farmhands, with no wages and no Bunkhouse. Seven kinds in a Drone shop (`HBHUB_FARM_DRONES` in `farm.php`): a Farm Drone that harvests, tills, plants and waters every 3 s (4 of them, 6 since 23 Dec 2026, unlocked at 2,500 earned) and a Harvester, Planter, Tiller, Water and Weeder Drone that do one job every 1.5 s (3 of each, 5 since 23 Dec 2026, at 8,000), and a Fertilizer Drone that puts the fertilizer last put on a tile by hand (`refeed`) there again (3, 5 since 23 Dec 2026, at 10,000; added later on 18 Dec 2026). Each looks from the tile it's on through the tiles in order and does the first job it finds. Since 26 Dec 2026 (the owner's idea) a Fertilizer Drone takes the tiles with a crop first, wherever they are, and bare soil only when no crop needs any (`droneSeek()`); a sick tile still goes before both. Since 1 Jan 2027 (the owner's idea) a free Harvester, Planter, Tiller or Water Drone sets off before a Farm Drone looks for work, so the Farm Drone only takes what they leave (`specialistsFirst()`). They replant the crop last planted by hand on a tile (`replant`), with the player's seeds, and digging or a sprinkler clears that. No golden crops, nothing into a full silo, no combo. They work until 2 hours after the last move (`HBHUB_FARM_DRONE_BATTERY_MS`), also away, so the server replays them: a drone with nothing to do sleeps until a crop gets ripe or dry, and a job only wakes the drones that tile has work for, so 3 hours away with all 16 takes about 50-70 ms with weeds in (220-280 ms when every job woke them all). The move is `["r", kind]`. The prices and speeds are untuned first picks, not run through the sim |
| Electricity (18 Dec 2026) | The drones' 2-hour limit after the last move is now called their shift (`HBHUB_FARM_DRONE_SHIFT_MS`, was `..._BATTERY_MS`), and the battery is a real one: each job uses one charge of `HBHUB_FARM_DRONE_CHARGE` (300), and after the last one the drone goes to the charger that has it full soonest (`plugIn()`): the barn's own plug (20 min) or a station bought in the Drone shop with `["e", kind]` (`HBHUB_FARM_CHARGERS`: Charging Station, 4, at 2,500 earned, from 1,500 coins, 8 min; Fast Charging Station, 3, at 10,000, from 8,000 coins, 2 min). Each charges one drone at a time, and the line is kept as each drone's `plug`, `chargeFrom` and `chargedAt`, so the replay needs no queue of its own; a new station lets the ones still waiting choose again. `wake()` never wakes a drone before its battery is full, so anything that wakes the drones (a move, the Auto Trader) is safe. 3 hours away with all 22 drones and every charger replays in about 55 ms. All the numbers are untuned first picks |
| One drone (20 Dec 2026) | The **Drones** popup: how each drone is doing, with upgrades, skins and selling. Each drone in the save has its own number (`no`, from `dronesMade`), which its moves say, so selling one never moves a double click on to the next: `["u", no, upgrade]`, `["i", no, skin or null]` and `["z", no]`. It also has `paid` and `since` (what it cost with its upgrades, and the playing time it was bought at), `did` (its jobs), `upgrades` and `skin`; `hbHubFarmNormalize()` fills them in on older saves, with the price and time each was really bought at, but jobs from before aren't known, so they start at 0. Half of a drone's `every` is flying (blades) and half is work (tools): `droneEvery()`. Since 24 Dec 2026 that's really how it goes (the owner's wish): a drone sets off for a tile (`droneSeek()`: `goal`, and `there`, when it arrives), works on it, and the job happens at the end (`droneWork()`), where it used to happen the moment the drone found it. The time of a flight doesn't depend on how far it is, so drones do as many jobs as before. `aimedAt()` keeps the others away from a tile one is on its way to. The value is worked out from `played`, not the clock, so a night away costs nothing, and it's always less than was paid, so buying and selling can't make coins. Upgrades were first 2.5 times as fast at the top, but the replay of 3 hours away with everything took 1.8 s, so it's twice as fast (about 1.3 s). The popup was redone 30 Dec 2026, chosen by the owner from eight pictures ("Pick your drone"): all of them as squares under the chosen one, and a colour is tried on before it's paid for. `HBHUB_FARM_DRONE_UPGRADES`, `..._VALUE_*` and `..._SKINS` have the numbers, all untuned first picks |
| Drone plan (20 Dec 2026) | A view where the player drags over tiles to plan the drones. Each tile has `planCrop` and `planFed` (an id or null), which go before `replant` and `refeed` (`cropFor()` and `fertiliserFor()`), and `avoid`, the drone kinds that stay away from it (`droneLook()` skips it for them). They aren't cleared by digging or planting by hand. The move is `["l", tiles, "planCrop", "planFed" or "avoid", value]`, one for a whole drag, and it's refused without a drone (`noDrones`). It doesn't count as taps. Zones are per kind and not per job, so a Farm Drone still waters in a zone for Water Drones only. An older save gets empty plans when it's loaded. Since 24 Dec 2026 (the owner's choice) its button is the **Drone controller**, the last of the tools (key 6, as the fertilizer is on F now), and not one by the Market called Drone plan. Since 1 Jan 2027 (the owner's choice) clearing `planCrop` or `planFed` also clears `replant` or `refeed` on those tiles, so the drones don't go on with what was last put there by hand |
| Auto Trader (18 Dec 2026) | A shop upgrade (`trader`, 8,000 coins, an untuned pick) that trades right after each round of the market, in the rules on both sides: it sells every crop in the silo that pays at least `sellAt` percent of its usual price (one for all crops, as the silo holds many kinds; hot and golden price count, tasty doesn't), one at a time so it stops when its own selling takes the price under that, then buys what's missing of each seed and fertilizer in `keep` (up to 1,000 each), as far as the coins go. The moves are `["o", percent or null]` and `["k", id, how many]`. `advance()` now takes the drones' turns and the market's rounds in time order (drones first on a tie), as the trader changes the silo, seeds and fertilizer the drones use, and it wakes the drones when it did something. It stops with the market, an hour after the last move. With it, the drones work the whole hour instead of stopping at a full silo: 3 hours away with 22 drones replays in about 1.1 s (50-70 ms without) |
| Contracts (18 Dec 2026) | A shop upgrade, the **Truck** (`truck`, 5,000 coins), opens a Contracts popup by the Market with `HBHUB_FARM_CONTRACT_OFFERS` (9) different contracts to choose from (`offers` in the save, no two with the same crops), and the player takes one of them (`contract`): one at a time, and no new ones until one is taken. Each is from one factory for 1-3 of its crops (open ones, ripe within 30 min), as many as 25-75% of the patch's tiles give, paying 180% of their usual price: 15% of it upfront (only counted in `earned` once it's done) and the rest when it's all delivered. It lasts 45 rounds of the market, so it stands still with the market. Breaking it costs a fine of 45% of what it pays in all; running out only takes the upfront part back, so that nobody can keep it by waiting. What was delivered is gone either way, and the next 9 come 2-6 rounds later (`offersAt`). The moves are `["a", number]` to take an offer and `["n"]` to break it. Since 1 Jan 2027 `["fresh"]` (**New contracts**) swaps all the offers for new ones, once every `HBHUB_FARM_CONTRACT_FRESH` (20, the owner's number) rounds, so its wait stands still with the market too (`freshAt`). It can't be used while a contract is going or the next offers are on their way. The crops go in by themselves (23 Dec 2026, the owner's idea; before that a Deliver button, the move `["y"]`, took them from the silo): what the silo has towards it as it's taken (plain before tasty), and then every harvest of what it still needs, by hand or by a drone, also with a full silo (`canStore()`). So the silo never has a crop the contract still needs. It moves right after each round, before the Auto Trader. On the farm, trucks are filled at the loading station with what's delivered, 250 crops in each before the next one comes (24 Dec 2026, the owner's idea and number); that's only drawn (`driveTrucks()` in `farmScene.js`), so it costs nothing and never holds a contract up. The 9, 15% and 45% are the owner's, the other numbers untuned first picks. Reputation (20 Dec 2026): each factory has its own (`reputation` in the save, `[thousandths, the playing time it falls from]` per factory), +10% for each contract done for it, -20% for a broken or missed one, and offers are drawn bigger, longer and better paid with it (`rounds` in each offer; at full 2× as big and long, 250%). After 8 hours of playing time (`played`) without a contract done for it, it falls from full to empty in 12 more (the owner's numbers: hours spent playing, so time away doesn't count). The popup is the loading station since 24 Dec 2026 (`.farm-contracts` in `farm.css`): the offers are delivery notes, the taken one is on a truck, and reputation has a tab of its own. Only the look changed, not the rules |
| Chapter 8 (24 Dec 2026) | *Something's cooking*: the player's own mill, press, kitchen and pantry (see **Goods** in [the feature list](../features/games.md)). A batch is one event for each machine in `advance()`, so it costs nothing to replay: 3 hours away with 34 drones took as long as before, also with 60 batches in the queues. New salts 39-44. An old save gets the new fields when it loads, and no migration is needed. In the sim (400 ms a tap for the quick player and 1 s for the slow one), the chapter took a quick player 143-168 minutes and a slow one 265-272, with at most 19-36 and 35-46 minutes between two new things (run again with the moles, Giant Growth and the Moonmelon in the game). After it, an hour paid 849,000-992,000 when choosing by the price, 749,000-896,000 when always selling raw and 496,000-687,000 when always cooking. Not tried by real players yet |
| Chapter 9 (24 Dec 2026) | *It got out*: the owner's idea of a strain that comes back as vines (see **The vines** in [the feature list](../features/games.md)). `vines` in the save has `plant` (what escaped), `wave`, `next` (an event in `advance()`), `on` (the covered tiles, each after the one it grew from) and what's been cut, pulled and won. The covered tile itself is replaced by one with `vine`, which has the real one in `under`, so none of the other rules can find anything on it, and nothing new is on the other tiles. The moves are `["cut", tile]` and `["fence", tile]`, the new job for the Weeder Drones is `v`, and the salts are 45-49. An old save gets the new fields when it loads, and no migration is needed. In the sim (a tap every 400 ms for the quick player and every second for the slow one, who has no drones) the quick one won after 103 minutes on 10×10 and 105 on 20×20, with 3.2% and 0.9% of the farm covered on average, and the slow one after 166 and 270-286, with 10.3% and 3.8%. One who never fights has a quarter covered, goes on harvesting, and doesn't win. 15 minutes on a 60×60 farm with 36 drones and 240 vines replays in 6.6 s, against 4.9 s without vines (as before the chapter). Not tried by real players yet |
| Chapter 9, more of it (25 Dec 2026) | The owner's list, as every wave felt the same and the vines gave nothing: fibre and rope, a trick for each wave, the strain's genes and the weather in the fight, Weedkiller, the Vine Berry, emergency contracts, lab notes (since 30 Dec 2026 pages from Unit 02's notebook, under **Found pages**: the owner agreed to that, the words are picks) and someone at the fence (all described under **The vines** in [the feature list](../features/games.md)). `vines` in the save also has `back` (linked roots that will come back) and `notes`; each vine has `spray`, `again` and `feeds`; `loose` holds the fibre, tiles have `spreads` and `late`, `berryAt` is one more event in `advance()`, and `outbreak`, `outbreakAt` and `outbreaks` are the emergencies, which are drawn with the market's rounds. The moves are `["spray", tile]` and `["help", number]`, with `"fibre"` as the last part when a fence is paid with that (since 30 Dec 2026 always for a fence in an emergency: `help` without it is refused with `onlyFibre`), and the salts are 50-56 (50-69 are kept for this chapter). An old save gets the new fields when it loads, also in the middle of a wave or at the heart: roots that are up already aren't armoured or linked in the past, the notes of the waves that are over are there, and those who had won get the 12 seeds and all 7 notes. No migration is needed. `MARKET_STRIDE` went from 64 to 128, as the Vine Berry is one more crop than there was room for. The Vine Berry isn't traded in a game where it isn't open yet, or the prices there would have changed. Because of the tricks the quick player would have been done sooner than wanted, so a root now stays shut for 54 seconds (it was 40) and the heart for 40 (30). In the sim (4 seeds, 12 for the slow player on 20×20, half of the games by day and half by night) the quick player won after 129 minutes on 10×10 and 131 on 20×20, and after 136 and 139 with a strain with every gene at its most, which nobody can make. The slow one, who has no drones and buys nothing for the fight, won after 182-187 on 10×10 (213-221 with that strain) and 302-323 on 20×20 (370-396). All the numbers are untuned first picks, apart from the shut times and the 10% the genes can do together, which come from the sim. Not tried by real players yet |
| Chapter 10 (25 Dec 2026) | *Under glass*: the owner's idea of greenhouses that run on electricity (see **The greenhouses** in [the feature list](../features/games.md)). `greenhouses` in the save is a list of `{at, on, lit}`, in the order they keep their light, and nothing about them is on the tiles: with 5 at most, `houseOf()` just looks through the list. `power` has what's in the batteries at a time, and `powerTurn()` is one event in `advance()`: when the weather or day and night changes, when the batteries reach where a greenhouse goes dark or gets its light back, when the lamps go to rest, and right after the player builds or switches something. The moves are `["glass", tile]`, `["shift", tile, number]`, `["lamps", number, on]`, `["rank", number]` and `["back"]`, which the page sends when the player comes back so the lamps go on; panels and turbines are bought and put down like sprinklers. There's no luck in it, so no new salts. An old save gets the new fields when it loads, and no migration is needed. The two new crops use up the last room `MARKET_STRIDE` has, so one more crop needs a bigger one; the other farms' loads were made 10% bigger (`HBHUB_FARM_FARM_LOAD` 600), which gives the same prices as before. 15 minutes on a 60×60 farm with 36 drones replays in 3.6 s, against 3.4 s before, and with a week or a year away the power stops 7 days after the last move. In the sim, from the end of chapter 9, the chapter took 201-240 minutes for a quick and a slow player, playing by day or only in the evening, in December and in June. With the greenhouses an hour paid 1.1-1.8 million, against 0.5-0.8 million for one who built none. Making 40 kWh is often the last task, after the first night. My picks, besides the numbers: a greenhouse is paid for as it's built, the lamps rest 2 hours after the last move, new batteries come charged, the last greenhouse goes dark first, and the first ones have the last of the battery to themselves. Not tried by real players yet |
| Vine fences go on the root (25 Dec 2026) | The owner's change: a fence used to go around any tile and stop 5 vines from growing onto it. Now it goes around a root, or the heart as with Weedkiller (that part is a pick), and holds back the next 5 vines that sends out, wherever they would have grown. It's `fence` on the root's `vine`, so it goes when the root does, and `fences` in `vines` and the limit of 40 are gone. The price and the 5 are the same as before. In an old save the fences are gone and paid back with 10 fibre each when it loads. In the sim (2 seeds, by day) a quick player who fences every root before each hit wins at about the same time as one without fences (130-141 minutes against 129-139), as the time a root stays shut decides that, but with 35-45% fewer taps. A slow one on 20×20 is done after 224-236 minutes instead of 305-319. Vines that are held back can't be cut, so on 10×10 the slow one with fences had to wait for *Clear vines* before the heart came, and took 255 minutes instead of 180-183. Not tried by real players yet |
| Price history (24 Dec 2026) | The owner wanted the Market popup to show what the player needs, with a graph of the price history. Each round puts every crop's best price from right before it in `prices`, up to `HBHUB_FARM_PRICES_KEPT` (120, so 2 hours) for each, in the rules on both sides. Nothing in the game depends on it. A save from before it starts with an empty graph, and the time the market stood still isn't in it |
| Supply and demand (17 Dec 2026) | Each game has 8 factories and 15 other farms that each sell one crop. Each factory has its own supply, demand and price for each of its 6 crops. It pays 50% plus up to 80% for its demand, and bids 2% over the others when its demand is 75% or more (180% at most). Once a minute it uses 20% of the 3 crops it makes something with and 5% of the others, and 5 of the farms bring half a storage each to whoever pays the most. Demand is what's missing in the storage plus a drift of its own: up to 12% up or down a minute, and about every 40 minutes a jump of 80% up (a big order) or down (a quiet time), with 10% of the drift gone each minute. All of it is explained at `HBHUB_FARM_MARKET_MS` in `farm.php`. It stands still after an hour without a move |
| One Shop (22 Dec 2026) | The Shop, the Seed shop, the Fertilizer shop and the Drone shop are one popup now, with a tab for each (Seeds, Fertilizer, Upgrades, Drones); older rows here still use the old names. The rules and moves are the same. It's the first popup with the new look (`.farm-window` in `farm.css`), as the owner wants the old one reworked. Since 30 Dec 2026 it's a village shop with shelves and a counter, which the owner chose from four pictures (a market stall, seed packets and a show garden were the others), and the texts over what's on sale are gone. The same day the crops got a sticker for each special ability, on the shelf and with words on the counter (`traitsOf()` in `farm.js`), as lettuce looked worse than carrots when nothing said that one seed gives 4 harvests; also chosen from four pictures |
| Progress (24 Dec 2026) | The owner's idea: a progress system of its own instead of everything being in the shop, with chapters, as a story comes later, and an upgrade tree. All upgrades and everything that used to open at a number of coins earned are unlocked there; the Shop only sells what's open. The chapters are `HBHUB_FARM_CHAPTERS` (name, text and tasks), the tree is `HBHUB_FARM_TREE` (chapter, what it needs, cost and place), and older rows here still talk about the shop, goals and coins earned. The moves are `["unlock", id]`, also for an upgrade's next levels, and `["chapter"]`, which is refused until the tasks are done (`chapterNotDone`) and pays the finished chapter's `reward` (added later on 24 Dec 2026: 100, 300, 1,000, 3,000, 8,000, 20,000 and 100,000 coins, untuned first picks that hardly change the chapter times in the sim); `b` only buys More Land and what's put down on the farm. The save has `chapter` (8 once all are done), `opened` (`{id: played}`) and `picked` (`{crop: harvested}`, only counted from this update on). A task is counted from what the save already has (`hbHubFarmTaskCount()`). Since 30 Dec 2026 only what's done after the chapter began counts, at the owner's ask (`since` in the save, `hbHubFarmChapterCount()`), so More Land and drones ask for that many more instead of a total, which adds up to the same. A save from before it keeps what it had done, and needs as many as it did (`hbHubFarmOldSince()`). A save without `chapter` goes through `hbHubFarmOldProgress()`, so nobody loses anything. Which chapter each thing is in, the tasks, the prices and the texts are untuned first picks. A sim bot that plays without a break starts them at (4 seeds each; quick is a move every 0.4 s, slow every 1 s): chapter 2 after 2-5 minutes, 3 after 5-12, 4 after 16-44, 5 after 35-87 minutes, 6 after 2-3 hours, 7 after 4.5-7 hours, and all done after 9-10.5 hours (quick) or 14-16 (slow). A real player walks and takes breaks, so it's longer. The popup got its own look later the same day, when the owner asked for one like the Shop and the DNA Lab have: the ground under the farm, with the tree as roots through a layer of soil for each chapter. That it's the ground, and everything in it, are my picks |
| The owner's story (25 Dec 2026) | The owner's idea: a story mode that's also the tutorial, with a human who owns the farm, Unit 01 put in to run it, and him coming by through the chapters as a physical person with talk boxes. The names, Niels and his wife Ulla, are the owner's too. The rest are picks: how he looks, everything he says (`HBHUB_FARM_STORY`, 31 talks), that he gives Unit 01 the farm at the end of chapter 10, **Ask Niels** under Progress (`help` on each task), and that he can be turned off under Settings. The tips from before stay, and are his in the first lessons. The rules only keep which talks are over (`told` in the save, the move `told`), without checking what they wait for, as they give nothing. A tap on him does nothing, or he'd be in the way of the tiles |
| One thing at a time (25 Dec 2026) | The owner's idea: a new player starts with only the Omni-tool, and the story brings the rest: first weeds and the shovel, then the Weeder bought in the Shop, Build with the sprinkler, crows or moles depending on the time of day, and the other kind the first time they play at the other time, and Niels showing Progress and the Collection Book. What someone has been shown is `shown` in the save; a talk's `opens` adds to it with the move `told`, so the server knows it too, and `isShown()` is asked where the weeds, the pests, the golden crops and the weather are worked out. Picks: the watering can comes with the first seed, the Weeder costs 10 coins, the first weeds come after 3 harvests (`HBHUB_FARM_WEEDS_FIRST`), pests only once weeds have been pulled, the goal is hidden with Progress, the weather is cloudy until chapter 2, golden crops wait for the first ripe potato in chapter 3 (the talk `shine`; at first they began with the chapter, and he only explained them once one was caught), and all the texts. Saves from before it have everything, the Weeder too |
| Niels on what you buy (25 Dec 2026) | The owner's idea: he comments on everything that's bought under Progress, except an upgrade's next levels. Picks: what he says (`says` in `HBHUB_FARM_TREE`), one line for each, that he says it when the popup is closed, that several things bought at once are one talk, and that the radish and the sprinkler keep the talks the story already had about them. It isn't in the save, so a comment is lost if the page is closed before he gets there |
| First sprinkler free (26 Dec 2026) | The owner's idea: once the Sprinkler is unlocked the first one costs nothing, but the player still gets it from the Shop. The rest cost what they did (345 for the second), so only the first number in its `costs` changed, from 300 to 0. Someone who throws out their only one can get it for free again |
| Custom greenhouses (26 Dec 2026) | The owner's idea: greenhouses in any size and shape (an L, 30×30, "round" as a circle in Minecraft), which cost more than a normal one. Picks: that they're drawn on the farm as the drone plan is, with a rectangle, a circle and an eraser; that they're unlocked in chapter 10 after the solar panels for 1,000,000 coins, 5 at most; the price (2,500,000, as the dearest normal one, and 40,000 a tile: a 30×30 is 38.5 million); the power (12 kW and 1 more for each 12 tiles over 16, as 12 kW for each 16 tiles would be 675 kW for a 30×30, when all the panels and turbines there are make 110-140 on average); that every part has to be joined side by side; that they can be moved but not changed or taken down, as the normal ones; and the roof, which is flat from two tiles in. They count for the chapter's greenhouse task and the sticker too. The prices and the power aren't tried with a sim |
| Greenhouses: Edit and Take down (26 Dec 2026) | The owner's ask: edit the custom ones, and delete any of them. Picks: half the coins back (`HBHUB_FARM_GREENHOUSE_BACK`), also for tiles that are erased, so building and taking down again always costs something; new tiles at the usual 40,000; a new shape with as many tiles is free, as moving is; the browser's own question before one is taken down, as when a drone is sold; and that tasks and stickers don't go back (`housesMost` in the save, so an old save needs no migration). The moves are `["redraw", tile, number, shape]` and `["raze", number]` |
| Greenhouses only under Build (29 Dec 2026) | The owner's ask: no "Build a greenhouse" and "Draw a custom greenhouse" in Power, only under Build, where both already had a square. Power still has the list, with Move, Edit and Take down. Picks: the line over the tools says how many coins are missing when a greenhouse is chosen without enough of them, as the greyed-out button in Power did, and the ring for the first one goes on to its square once Build is open |
| Balance sims (26 Dec 2026) | The owner asked for four sims with changes in between. A bot played whole games from an empty patch through chapter 10 in a visible Brave window, on the real `farmRules.js` with the numbers from `farm.php`: a quick, a steady and a slow player (0.4, 0.7 and 1.1 s a tap), 6 seeds each, 3 hours a day in two sessions. **Before:** chapter 7 was the longest (about 3 hours for the quick player, 4.6 for the steady one and 4 for the slow one) with up to 58 minutes between two purchases, and then chapters 8 (1.3-1.8 hours) and 10 (under an hour for the quick one) were over too soon. **Changed:** More Land 7 to 17, the 3rd and 4th Bigger Silo, the first six farms, unlocking Other farms (30,000), the soup, pie and cake recipes, the reward for chapter 6 (50,000), and more of the tasks in chapters 8 (800 flour, 800 dishes, 300 pies) and 10 (1,000 strawberries, 400 vanilla, 100 kWh). **After:** from chapter 6 on a chapter takes about 1.5-3.75 hours, and the longest wait in it is usually 15-30 minutes (35-40 for the slow one in chapter 7, 52 at most, as they save up for the first farm, which the owner wants very expensive). 6 new seeds gave the same. Chapters 1-5 weren't changed. The bots never stop to look around, so real players take longer, and it's not tried by them yet |
| Balance of single things (26 Dec 2026) | After the sims of whole games nearly every single thing was tried on its own (not the strawberry cake, rope or the Auto Trader): the same farm, weather and luck for 1.5-3 hours with and without it, at the chapter it opens in, 2-4 seeds each, without the hot crop, in a visible Brave window. **Clearly wrong, and changed:** chili earned less than peanuts, which come before it (sells for 52, was 36); pumpkins earned 2.5 times as much as any other crop, so nothing after them was worth planting (300, was 360: now +51% when they open, not +176%); goods were worth no more than their crops (all but rope sell for 12-67% more); contracts paid less than the market with a good combo (220% of the usual price, was 180%: now 4-25% more an hour up to chapter 7 for someone who picks well); Wild Roots, from the end of chapter 9, lost money at every level (33% a level, 3% risk, and the plant is back in half the time); Giant Growth was worse than Big Harvest in every way (7% a level, 7% risk); a strain's own risk (1%, was 2%), and that of Fast Growth (2%, was 3%), Weatherproof (1%, was 2%), Weed Resistance and Bitter Leaves (none, was 1%); Water Gel (3 coins, was 6), Root Booster (20, was 30) and Vine Blades (75,000, was 150,000). **Fine as they were:** the other crops, Quick Grow, Flavour Feed and Bone Meal (each on the crops it's for), the drones, chargers and drone upgrades, the hand tools, greenhouses, panels against turbines (about the same for the money), shears, Weedkiller and the machines' levels. **Not worth it, and left:** a scarecrow and Bitter Leaves save less than they cost, as crows eat so little; Weatherproof, Weed Resistance and Disease Resistance cost a little more than they save for someone who looks after the farm; soup only pays when there's land to spare. A bought farm pays 80,000-180,000 an hour (more as the market grows), so the first one is paid back in about 3 hours. 18 whole games with the new numbers took about as long as before: usually 2-3.8 hours a chapter from chapter 6 on, and at most 43 minutes between two purchases. Long Arms, Jump Boots and Steady Grip can't be judged this way, as the bots don't walk |
| Niels on the rest of the field (26 Dec 2026) | From players: once the first crop was watered, the arrow went on to the other tiles without Niels having asked for it, which was confusing. Now he asks them to till and plant the rest first (the talk `rest`), and the arrow waits for him, there and while he hands over the watering can (`isNielsFirst()` in `farm.js`). Picks: what he says, and that he skips it when the whole field is planted already or something has been harvested |
| Niels through chapter 1's list (26 Dec 2026) | The owner's idea: after Niels has shown Progress, he says it looks like they need to grow some more wheat. When the wheat is done, he says they should look at what to do next and points at Progress, and then he has the player unlock the radish and plant it. Built as in chapter 2: he waits until Progress has been opened (`LOOKS` in `farm.js`), and the tips and the ring only ask for what he does. Picks: what he says (the talks `wheat`, `wheatDone`, `wheatKnown`, `radishes` and `radish`), that he goes straight to the radishes when the wheat was done before the first look, that someone who unlocked them early is told to plant them instead of looking again, and that the tips don't suggest carrots or a better hoe before the radishes are done |
| Niels through chapter 2 (25 Dec 2026) | The owner's idea: in chapter 2 Niels stays and says what to do. He asks the player to look at Progress, and then says it looks like they need to farm some carrots. Picks: that he waits until Progress has been opened (`chapter2` in the browser's `seen`), the talks after it (carrot seeds, the sprinkler, 25 carrots and more land, the chapter's end), that the carrots are the chapter's first task now, so the goal and **Ask Niels** say the same as him, and that the tips go on to the end of the chapter and only suggest what its tasks need. Since 30 Dec 2026 (the owner's idea) he no longer stands by the field all through the chapter: he comes over for each talk and goes home after it |
| Niels on more than the list (26 Dec 2026) | The owner's idea: Niels gives the player a reason to do more than a chapter requires, and to unlock what isn't required. Picks: that the reason is what the thing does for them and not a new reward, what he says (`tempts` in `HBHUB_FARM_TREE`, and the talks `more1`, `runningMore` and `more3` to `more8`), that he comes by once for each thing, after 3 quiet minutes and with twice its price in coins, that he names what's left when a chapter's tasks are done, that **Ask Niels** does so too then, and that he doesn't do it before his lessons in chapters 1 and 2 are over. Which things are optional is worked out from the tasks that aren't done (`neededNow()` in `farm.js`). Only the chapter-end talks are in the save (`told`); what he has suggested is in the browser's `seen` |
| Niels on weeds (25 Dec 2026) | The owner's idea: in the first 3 chapters he comments when the player harvests a crop without removing the weeds, and asks them to remember the Weeder. Picks: what he says (`HBHUB_FARM_WEEDY_TALK`: three lines in turn, and one for someone without a Weeder), that he says it every time, that a row harvested while he's on his way or saying it is one comment, and that he doesn't before he has told what weeds are. It isn't in the save |
| Niels' house (26 Dec 2026) | The owner's idea: a house where Niels lives, on the other side of the road, old and broken at the start, which he slowly fixes up during the first chapters. Picks: how it looks (yellow walls and red tiles), where it is, what he does in each chapter and that it's finished in chapter 6, that it's only a picture that follows the chapter (`homeStage()` in `farmScene.js`), so the rules and the save don't know about it, that he comes out of its door and goes home to it, that there's light in its windows at night, and that he says nothing about it. The path to it was redone the same day (the owner's idea): straight out from the door, round one corner and into the road without an edge between them (`paintHomePath()`). Picks: that it's worn earth until chapter 6 and flat stones after, that grass grows on it in the ruin's chapter, and that Niels walks along it (`homePath()`). Later the same day a tap on the house got him out of it (the owner's idea): when he's in there he comes out and asks if you need help, and says to press **Ask Niels** under Progress. Picks: that he stops on the path in front of the house and doesn't walk all the way over (`ownerOpens()`), that the camera moves down to him when the talk box would cover him, the two lines he takes turns with (`AT_HOME` in `farm.js`), that he comes over when you press **Ask Niels** while he's still saying it, and that the house can't be tapped before you have Progress or with him turned off |
| Visiting farms (27 Dec 2026) | The owner's idea: a bought farm can be visited, and there it can be asked to stay out of 2 crops. Picks: that it's free and can be changed any time, that a farm growing the crop changes at the next market round, that it still pays the same, and how each of the 15 farms and its farmer looks and what they say (`LOOKS` in `farmVisit.js`). The crops are in `avoids` for each farm in `owned` in the save, the move is `["avoid", farm, [crops]]`, and the visit itself is only in the page: nothing about it is saved. A sim of the market (8 seeds of 5 hours, pumpkins and corn, 20 sold a minute) gave 123% of the usual price with no farm asked, 122% with 1, 124% with 3, 130% with 6, 142% with 10 and 173% with 15, and with 60 a minute 84% up to 93%, so prices weren't changed for it |
| Running bought farms (30 Dec 2026) | The owner's idea: to work on the farms you've bought, as choosing how the field is made up, adding greenhouses, buying drones and setting sell prices. Agreed with the owner first: it's done with settings on a visit, not by hand, a farm that isn't changed earns exactly as before (`isAsBefore()` keeps the old calculation), and what's chosen is what a visit shows. Picks: four parts of the field, up to 2 greenhouses and 3 drones, 10% a drone, 3 loads in the silo, and the prices (`HBHUB_FARM_FARM_*`). Settings are free. In the save each farm in `owned` has `field`, `glass`, `drones`, `sellAt` and `kept` (3.2 KB for all 15 at most, and older saves get them in `hbHubFarmNormalize()`), and the moves are `["field", farm, part, crop]`, `["house", farm]`, `["crew", farm]` and `["least", farm, percent]`. What a farm earns an hour, with 1, 5 and 15 farms run the same way (market sim): 87,000, 92,000 and 92,000 as before, 82,000, 47,000 and 43,000 with pumpkins on all four parts, 161,000, 110,000 and 104,000 with vanilla in two greenhouses, and 201,000, 139,000 and 131,000 with 3 drones as well. So the farmer's own pick is hard to beat without greenhouses, and the same crop everywhere pays badly. A lowest price doesn't earn more: it leaves the market to what the player sells. In twelve whole games played by the bot (six with it and six without) chapters 6-9 took as long either way, and chapter 10, which waits for the wind, 94-194 minutes with it and 90-230 without. In the six hours after chapter 10, 3-4 farms with everything gave 19-31% of the income, against 10-18% as they were. The whole income wasn't higher (6.2 million an hour against 6.5 on average), probably because their greenhouses grow vanilla and strawberries for the same market as the player's own, and the coins for them aren't spent on the player's own farm |
| Fixing the barn (26 Dec 2026) | The owner's idea: the barn isn't shiny in the first chapters but a bit broken, and Niels fixes it, as his house. Picks: what he does in each chapter and that it's finished in chapter 4 (`BARN_STAGES` in `farmScene.js`), as the truck in that chapter needs the Bigger Barn, that a Bigger Barn is always new since the player has paid for it, that there's no light from its window at night while it's boarded up, and that Niels says nothing about it. It's only the picture on the farm that follows the chapter (`barnStage()`), so the rules, the save and the **Barn** popup don't know about it. |
| Fixing the silo (29 Dec 2026) | The owner's idea: the silo is just a bit broken at the start, as Niels' house and the barn, and completely fixed already in chapter 3. Picks: what's wrong with it (rust, a loose plate, a hole in the roof and weeds), that chapter 2 has new plates over the holes with a ladder against it, and that only the first silo is ever broken, as the player has paid for the others. It's only the picture on the farm that follows the chapter (`siloStage()` in `farmScene.js`, which `farm.js` can ask for as `hbHubFarmScene.siloStage(s)`), so the rules, the save, how much it holds and the **Silo** popup don't know about it. |
| Sickness (22 Dec 2026) | The owner's idea: fertilizer can make a tile sick, the sickness spreads, and only the shovel stops it. Each tile has `sick`, and the save has `sickAt` (when it spreads next, 0 while nothing is sick), `sickRolls` (what the luck is worked out from) and `sickened` (how many tiles so far). Every use of fertilizer rolls for it, also a drone's and also on bare soil, or fertilizing before planting would be a way around it. The spreading is an event in `advance()` like the weather's, and stands still 10 minutes after the last move like the crows, so a night away doesn't cost the farm. There's no new move: `["d", tile]` also digs up sick soil. The numbers (`HBHUB_FARM_SICK_*` in `farm.php`: 1%, every 60 s, 25% for each crop next to it) and that the crop can't be harvested are untuned first picks. The owner then added `HBHUB_FARM_SICK_JUMP`: while anything is sick, a 5% chance that a random tile goes bad too. It's rolled once each time the sickness spreads (not once for each sick tile), and can hit any tilled tile, also bare soil. The rules are under "Sickness" in `farmRules.js` |
| Purge Powder (22 Dec 2026) | The owner's idea: a fertilizer that kills a sick plant and the 8 tiles around it, spread by the Fertilizer Drones before anything else, after buying an upgrade. The upgrade is the **Purge Tank** (`purgeTank`, 10,000 coins), and the powder is `purge` in `HBHUB_FARM_FERTILISERS` (40 coins, `needs` the tank, `HBHUB_FARM_PURGE`), so it's in the barn, the Shop and the Auto Trader like the others, but `f` refuses it (`onlyDrones`) and so does the plan. It's the drone job `k` (`purge()`): a Fertilizer Drone whose player has powder passes everything else by while a tile it may work on is sick (`isUrgent` in `droneTurn()`). A spread or a modified crop that gets sick wakes those drones (`callPurge()`). Since later that day (the owner's idea too) it doesn't clear the tiles itself: each gets `dying`, the time `HBHUB_FARM_PURGE_MS` (10 s) later. Until then nothing can be done there (`isDying`), and after it the crop has wilted (`isWilted()`), so only a Tiller Drone (`clears`) or the shovel frees the tile. Nothing happens at that moment in `advance()`: the drones with work there sleep until `dying`, which `droneLook()` gives them. A wilted crop keeps `replant` and `refeed`, so the drones plant again once it's cleared. Saved are `dying` on each tile and `k` in `droneDone` and the drones' `did`. The prices, the names and that the drones plant again are untuned first picks. Since 24 Dec 2026 (the owner's idea) the next crop on each of those tiles is worse: `purge()` sets `residue` on them, which makes the crop need `HBHUB_FARM_RESIDUE_SLOW` (50%, an untuned pick) more growing (`needs()`) and its harvest low quality, tasty the other way round: counted in the silo (`poor`), sold last and paying `HBHUB_FARM_POOR_LOSS` (50%) less. A harvest that's tasty too is an ordinary one, and contracts and research take the low quality ones first (`takeWorst()`). `harvested()` clears it, so a crop that grows back is fine from the second harvest on, but digging the crop up doesn't. Since 27 Dec 2026 (the owner's idea) it doesn't go through the glass of a greenhouse, from either side: `purgeArea()` is the tiles it reaches |
| Making a strain (23 Dec 2026) | The owner's idea: each new strain costs coins, a base price and more the more advanced it is, and takes longer to make the more advanced it is. Both go by its points: `HBHUB_FARM_MAKE_COST` and `HBHUB_FARM_MAKE_MS` are a base and what's added times the points squared. A strain has `madeAt` in the save, 0 in one from before this. Until then `g` refuses it (`notMade`) and the Auto Trader can't keep it, but it can be planned for the drones. Nothing happens at `madeAt` itself, so it's no event in `advance()`. One at a time (`labBusy`), and throwing it out frees the lab but gives no coins back. That, and all the numbers, are untuned first picks |
| Gene research (22 Dec 2026) | The owner's idea: a Research page in the DNA Lab, where every gene, and every higher level of it, has to be researched before a strain can have it, for coins, crops and a fertilizer when one makes sense. The move is `["research", gene]` for its next level, the save has `researched` (`{gene: levels}`), and the costs are `research` on each gene in `HBHUB_FARM_GENES`, one for each level. `lab` refuses a level that isn't researched (`notResearched`). In a save from before it, the levels the player's strains have count as researched (`hbHubFarmNormalize()`), and strains already made always keep working. The costs are untuned first picks: together about 1.15 million coins. Since 25 Dec 2026 it takes time (the owner's idea): 2, 5, 10, 20 and 30 min for the 1st to 5th level (`HBHUB_FARM_RESEARCH_MS`, untuned), one level at a time, beside the strain being made. `researching` in the save is `{gene, doneAt}`, and the level is in `researched` from the start but doesn't count before `doneAt`, so always ask `researched()` or `researchedLevels()` (PHP `hbHubFarmResearched()`, `hbHubFarmResearchedLevels()`). Nothing happens at that moment, so it's no event in `advance()` |
| Giant Growth (24 Dec 2026) | The owner's idea: a gene that can make a seed grow into a giant, for the surprise. `titan` in the code, as `giant` is the pumpkins' 3×3 and `giantOf()` and `gather()` know nothing of it. `sow()` draws it with its own salt after the seed didn't fail, and it's `dna.titan` on the tile until `setCrop()`. What it gives extra (400%) is added to Big Harvest's percent in `reap()`: for the same points it's worth the same on average before its higher risk, so it never beats Big Harvest, also mixed (measured over 40,000 seeds, with failing counted as nothing: 1.18 against 1.33 times a plain harvest for 6 points). `inGiant()` keeps the crows away from it. The levels, chances, risk and prices are untuned first picks |
| DNA Lab (22 Dec 2026) | The owner's idea: modify the crops with points, for good effects but also a risk that a seed fails in different ways, and dearer seeds for each point. A shop upgrade (`lab`, 20,000 coins), and since 24 Dec 2026 a building on the farm once it's bought (`paintLab()` and `LAB` in `farmScene.js`), behind the fence's back corner, where nothing hides it and land never reaches: built like the android and the giant sprinkler, a round white house with orange edges, with a DNA strand in a glass tower and a plant under a dome on its roof. `fit()` makes room for it, as for the loading station. The popup is a scanner since 30 Dec 2026 (the owner chose it from pictures, with the crop growing in real soil inside it): `hbHubFarmScanner()` in `farm.php` draws it, `plantInScanner()` and `drawStrand()` in `farm.js` put the crop or the gene's strand in the soil, and the genes' colours are in `farm.css`, shared with the Collection Book. Before that it was a white-tiled lab with jars, petri dishes, test tubes and flasks. A strain is `{id: "x3", crop, genes: {speed: 2}}` in the save's `strains`, and its id is used wherever a seed's is (`seeds`, `keep`, `planCrop`, `replant`); `seedOf()` (PHP `hbHubFarmSeedOf()`) gives the crop and the genes of either. The moves are `["lab", crop, genes]` and `["bin", strain]`. When it's planted, the tile gets the plain crop and `dna` with its own copy of the genes, so throwing a strain out changes nothing that's growing. Whether, how and when a seed fails is rolled as it's planted, and `failsAt` is the next one, an event in `advance()` like the sickness. The wilted ones stand there until the shovel or a Tiller Drone (`clears` in `HBHUB_FARM_DRONES`, the owner's idea) takes them, and the other drones leave them alone. The harvest is the plain crop, so the silo, the market and the contracts know nothing of strains. The numbers (`HBHUB_FARM_GENES` and below in `farm.php`) are untuned first picks. Better weather resistance only helps against dry soil and drought today, as no weather hurts the crops yet |
| A place for each building (27 Dec 2026) | The owner's idea: every building except Niels's house, the barn and the silos got its own place, in `farmScene.js` only. The first version had slabs and straight tracks, which the owner found too stiff, so now nothing on the ground has a straight edge. Two dirt roads start at the big one (`ROADS`, `roadsOf()`): one behind the silos and along the fence to the DNA Lab, and one past the power house (on a farm too small for it beside the big road, it's on the other side of this one, `isPowerAside()`) and the charging stations (in lines of four along the field's front left side, `DOCK.first`; with 3 columns the fourth is before the first one instead of on the big road, `DOCK.small`) to the barn's door, which has been there from chapter 2 since 1 Jan 2027 (the owner's idea; before that it came with the first charging station). From the lab on it's a cobbled street in front of the mill, the press and the kitchen, with a small square, street lamps that are lit at night, flags, benches and flowers (`TOWN`, `TOWN_THINGS`). On a farm with fewer than 10 rows, where the barn would cover them, the lab and all of the street are further up in the picture, at the end of a longer cobbled way (`BACK_UP`, 1 Jan 2027). The picnic table is on mown grass that fades into the meadow, under a tree down from Niels's house (`PICNIC`). `fit()` makes room for the ones that go further down than the field |
| Free play (30 Dec 2026) | The owner's idea: a new game without the story, with everything unlocked, and the upgrades in the Shop under Farm, once one story game has been finished up to chapter 10. The Story mode setting is gone. Suggested and OKed by the owner: it takes finishing chapter 10; the Truck, the lab, the Purge Tank and the three machines' first level are there from the start, and Bigger Pantry, the Power House and the machines' next levels are in the Shop too; everything that depends on the vines is gone; the same small field and no coins; the stickers count in the Global Collection; whoever had Story mode off gets Niels back without what they missed. Picks: the words (**Which mode?** and what's under each), the order on the shelf (the tree's), and no tips for someone new. The prices are the story's and aren't tuned for it. Changed 1 Jan 2027 (the owner's idea): Niels' house is gone, and the Truck (with Contracts), the lab and the three machines are bought in the Shop too. Only the Purge Tank is there from the start. Farms that had them keep them |
| Giant pumpkins (21 Dec 2026) | A 13th crop, the pumpkin (60,000 earned, 150 a seed, 6 minutes, sells for 360, fills 20), with `giant` in `HBHUB_FARM_CROPS`. Nine of them in a 3×3 square always grow into one giant (the owner's choice, instead of the draft's 5% chance of ×15): it's ripe once all nine are, any of its tiles harvests all nine as one harvest for the combo, and each gives twice as many. Squares are found from tile 0 a row at a time and a tile is only in the first one, so a bigger field is cut into whole giants. It's worked out from what's planted (`giants()`), so nothing is saved, and drones and golden crops use the giant's ripeness (`readyAt()`). A drone's job that plants or harvests a pumpkin wakes all drones, as it can change other tiles' giants. The Bakery, Soup Factory, Animal Feed and Ready Meals buy pumpkins, so those four use 7 crops with 3 needed at a time. The unlock and fills are untuned picks, not run through the sim |
| Golden crops | 1.5-3 minutes apart. 60% give coins, 20% faster growth and 20% better prices. Since 25 Dec 2026 the coins follow what the player really earns (the owner's idea): 45 seconds of the last 10 minutes' earnings (`HBHUB_FARM_INCOME_MS`, `income` in the save), so contracts, goods, strains and bought farms count too, but not golden crops or chapter rewards. What the field's crops are worth in 45 seconds, which was all it went by before, is the least it pays. In a sim of chapter 10 that's usually 2-3 times as much as before. After 10 minutes without a move they stop, and the next one comes 1.5-3 minutes after the first move back (added in 1.5, or months away would be slow to replay) |
| Silo | The last harvest always fits, also when it's a potato too many. The Bigger Silo has a second level since 18 Dec 2026: 1,000 crops for 15,000 coins (the draft's Era 3 silo), a goal after the Hand Tiller. It has had seven since 23 Dec 2026, up to 100,000 crops for 2 million, and eight since 27 Dec 2026 (the owner's idea): the last one still holds 100,000, now for 4 million, and the ones before it hold a bit less than they did (200, 800, 2,000, 6,000, 15,000, 35,000 and 65,000 instead of 250, 1,000, 2,500, 8,000, 20,000, 50,000 and 100,000) for the same prices. A farm that had some of them keeps its level, so it holds less now; what's over the limit stays until it's sold. In the picture every three of them are one giant silo instead of three small ones (`SILOS` in `farmScene.js`), and the eighth makes the last small one a giant too (27 Dec 2026, the owner's idea) |
| Barn (18 Dec 2026) | The seeds, the fertilizer and the sprinklers and scarecrows not put down share one storage, the barn: 300, or 1,000 with the Bigger Barn (`barn` in the shop, 3,000 coins, a goal after the Wheelbarrow; `HBHUB_FARM_BARN`). It's counted from what the save already has, so nothing new is saved. Buying seeds, fertilizer, a sprinkler or a scarecrow is refused (`barnFull`) when it doesn't fit, and the Auto Trader buys only as much as fits. A sprinkler picked up again always fits, and an older game with more than there's room for keeps it but can't buy more until it's used or thrown out. Seeds, fertilizer and (since 22 Dec 2026) spare sprinklers can be thrown out to make room (move `["j", id, count]`, **Throw out** in the Barn popup, under the chosen crate, nothing back for them). A sprinkler thrown out is taken off `bought`, so the next one costs what it did. The Bigger Barn is also drawn a lot bigger on the farm (`BARNS` in farmScene.js, since 24 Dec 2026 about twice as wide, long and high as the first one). Since 26 Dec 2026 it has a second level: room for 5,000 for 50,000 coins, so there's room to plant all 3,600 tiles of the biggest farm, and an open shed with hay and sacks on the barn's side (`wing` in `BARNS`). The numbers are untuned first picks |
| Giant Sprinkler (23 Dec 2026) | The owner's idea, with its size and reach: 2×2 tiles, and it waters the 8×8 around it without the four corners. `giantSprinkler` in the shop, 20,000 coins and 15% more each, 64 of them, a goal after the sixth More Land (untuned first picks). It's one of `HBHUB_FARM_PLACED`, so buying, the barn, throwing out, the Build tool, the shovel and the drones treat it like a sprinkler. The move is `["s", tile, "giantSprinkler"]` with its top left tile (`noRoom` when something is in the way). Each of its tiles has `giantSprinkler` 1-4, which of the four it is, and 0 without one, also in saves from before it. `giantSprinkled()` finds one that reaches a tile by looking at 16 others. In the picture it's an old farm machine (`RIG` in `farmScene.js`, since 24 Dec 2026): a red steel tank with a gauge on four wooden legs, three turning pipes with brass nozzles, and a hose to a standpipe beside it. The owner wants it realistic enough to fit in, but still part of the game, turned down a giant watering can, and found a white machine built like the android too futuristic |
| Drone view | Removed 27 Dec 2026 (the owner's ask): zoomed out it's the same farm, only smaller, with shortcuts in the drawing to keep it smooth. Everything by hand is within reach of the android at every zoom, but crows and moles are shooed from anywhere |
| Light over the whole picture | Since 27 Dec 2026 the night, the sun's and the moon's light, and the glow of the Moonmelons are drawn on a small canvas and stretched over the farm in one go (`drawNight()`, `skyLight()`): without a graphics card a clear night took 42 ms a frame and now takes 24. New light that fades over a big part of the picture belongs on there too |
| Tap limit | 20 a second, and up to 100 when dragging with the Seed Bag or the Wheelbarrow |

### Part B: make it real

| # | Step | Done when |
|---|---|---|
| 1.4 ✅ | A sim with a slow and a fast player, logging line by line. Tune the draft's prices with it | First sprinkler after 3-8 minutes and the last Era 2 machine after 45-75, for both players |
| 1.5 ✅ | The same rules in PHP, and the parity test. Cases: every crop, dry and wet, combo, full silo, market recovery, golden crop caught and missed, sprinkler edges, 8 hours away | Every case ends the same in PHP and JS |
| 1.6 (built, waits for the migration) | Both tables in `schema.sql` and a migration, then `hbHubFarmSync()` and `save.php` | The owner has run the migration. A second tab stops the first. Made-up actions change nothing |

**1.4, the sim** (`sim.mjs`, deleted since, 150 games for each player, the middle one is the one that counts):

| Player | First sprinkler | Last Era 2 purchase | Before the new prices |
|---|---|---|---|
| Slow, about 1 tap a second | 5.1 min (3.5-7.1) | 64.8 min (50-84) | 47.6 min |
| Fast, about 3 taps a second | 3.3 min (2.0-4.2) | 48.2 min (32-68) | 36.0 min |

The middle game is inside for both, but about 1 game in 4 isn't. Most of that is luck with the hot crop, so no price fixes it. The
fast player is close to the lower edge of both. Changed: land (the last one is now 20,000), sprinkler 300, bigger silo 1,500, Seed Bag
2,000, Wheelbarrow 4,000 and Hand Tiller 15,000. The players in it are guesses until real ones have played (gate A).

**17 Dec 2026:** you now start with radishes only. Wheat opens at 20 coins earned and carrots at 100. The sim (60 games each) still
fits: first sprinkler after 5.1 min (slow) and 3.4 (fast), last Era 2 purchase after 66.0 and 48.2.
Later the same day wheat and radishes swapped places, with everything that goes with them (price, seed, time to grow and when they
open): you start with wheat, and radishes open at 20. The sim gives the same times.
Then came supply and demand. Over time every crop pays 98-99% of its usual price, nine times in ten between 79% and 119%, and the
best one at any moment about 116%, for about 5 minutes. When the player sells 60 corn a minute, the farms that sell corn go
from 2.1 to 0.5. The sim (60 games each): first sprinkler after 5.2 min (slow) and 3.4 (fast), last Era 2 purchase after 66.1 and 49.9.
Then each factory got its own supply, demand and prices. Over time a factory pays 100% of the usual price, nine times in ten
between 66% and 143%, and the best of the four that buy a crop pays 115% (86-150%). A factory bids over the others for about 1 in 3
of its crops. When the player sells 60 corn a minute, they get 58%, and the farms that sell corn go from 2.2 to 0.1. The sim (60
games each): first sprinkler after 5.1 min (slow) and 3.3 (fast), last Era 2 purchase after 66.6 and 50.5.
Then demand got a drift of its own, since supply and demand always added up to about 100%. Now they add up to between 62% and 140%
nine times in ten, and still follow each other (correlation -0.64, it was -0.97). At any moment 0.6 of the 28 storages are at 65%
or more in both, for 2 minutes on average and 9 at most, and as many are at 35% or less in both. A factory pays 103% over time
(58-160%) and the best of the four 122% (85-168%). 60 corn a minute gets 60%. The sim (60 games each): first sprinkler after 4.8
min (slow) and 3.3 (fast), last Era 2 purchase after 60.9 and 48.3.
Then came five more crops (lettuce, onion, cabbage, peanut and chili), and the Kebab Shop. With 12 crops, each factory uses 6 and needs 3
at a time, and the farms harvest every 3 minutes instead of every 5. A factory pays 104% over time (55-168%) and the best of the four 123%
(81-176%), the same for every crop, and 60 corn a minute gets 62%. The new crops were too good at first (the fast player was done in
42.9 min), so onions, peanuts and chilies sell for a bit less than planned. The sim (120 games each): first sprinkler after 5.1 min
(slow) and 3.3 (fast), last Era 2 purchase after 59.9 and 47.2. It doesn't plant cabbage.

**1.5, the parity test** (a new one since 1 Jan 2027, `tools/farm/parity.py`, which plays random games from every chapter. This was the first): 115 games in 1,759 saves end the same
in PHP and JS. Ten rules were broken on purpose in a copy of the PHP, and it found all ten. A save with the most moves allowed
(2,000) replays in under 10 ms, and a year away in under 1.

**1.6, saving:** tried on a local MySQL 8.4 and in a browser, also with lost answers, a slow server, no connection and two
tabs. What's missing is the migration on the real database, and a look at it on dev2 afterwards.

Nothing in phase 1 harvests by itself, so being away only means that the crops in the ground get ripe, the Winter Squash
most of all. No separate rules are needed for that yet.

### Part C: make it good

| # | Step | Done when |
|---|---|---|
| 1.7 (built, second check not back yet) | The finished page, from the checklist in §6 | It passes the check in §6 |
| 1.8 (built, not tried on a school PC) | The finished scene: each crop in four stages, the android, simpler drawings in drone view, and the site's Effects setting | A 10×10 test field runs at 30+ frames a second on a school PC, and taps hit the right tile at every zoom |
| 1.9 (built, not tried by a new player) | Guidance: the next goal with its progress, a first-time hint for each tool, and a welcome back message | Someone new buys a sprinkler without opening the help |

**Part C so far (16 Dec 2026):** 1.7-1.9 are built, but none of them is marked done yet:

- **1.7:** the first page check had 12 findings. They are fixed, except the game's own colour names, which stay. The second
  check isn't back, so the boxes in §6 aren't ticked.
- **1.8:** a test checks that taps hit the right tile at every zoom. A 10×10 field in headless Brave without a graphics card
  ran at 59-60 fps (53 while zooming), at 49-51 with the processor slowed 4 times (12 while zooming), and at 22-37 slowed 6
  times (8 while zooming). Still to do: a real school PC and a real phone.
- **1.9:** a bot that only follows the hints bought More Land, but hadn't reached the sprinkler after 5 minutes. Still to do:
  someone who hasn't seen the game.
- **60×60 (21 Dec 2026):** More Land goes on 100 more times, from 10×10 to 60×60 (3,600 tiles; prices untuned). The tiles are
  numbered 60 to a row now (`HBHUB_FARM_STRIDE`), and old saves are numbered again when they load. Drones only go through
  the open tiles, and one-job drones pass tiles they have nothing for without a closer look, but a full 60×60 farm is
  still heavy for the server: 3 hours away with every drone, upgrade and charger and the Auto Trader replays in about
  17 s (1.3 s at 10×10), and the save is about 800 KB. Still to do: the real frame rate of a full 60×60 farm on a
  school PC.
- **Quicker drones (25 Dec 2026):** `advance()` keeps what the drones found out about the tiles (`lookOf()`) from one drone's
  turn to the next, and a finished job only forgets its own tile (`forget()`). Everything else that happens on the farm
  starts a new look, so **a new drone job that changes other tiles than its own has to start one too**, like `k` and `v`.
  The results are the same as before, number for number. 3 hours away on a full 60×60 farm went from 11.1 s to 1.3 s on
  the server. A page that comes back from the background carries on from its own game, and not from the last saved move.

### Part D: the rest of the site

| # | Step | Where |
|---|---|---|
| 1.10 | Delete the saves with the account (done with 1.6) | `assets/php/account.php`, `docs/account.php` |
| | The save in the data export, and the player count (done 17 Dec 2026. On dev2 the count is the test players, so it can be used for the gate below) | `admin/user.php`, `admin/overview.php` |
| | What's stored, for how long, and each new `localStorage` key. One tab at a time and the tap limit (done with 1.6, look at them again before going live) | `legal/privacy.php`, `legal/terms.php`, `legalUpdated.php` |
| | The tile's words, drawing and colours | `assets/php/games/home.php`, `games.css` |
| | The Danish help page | `docs/games/growth-out-of-hand.php`, `docs/games/index.php`, `assets/php/docs/pages.php`, `sitemap.xml`, `llms.txt` |
| | Our own docs | `docs/features/games.md`, `CLAUDE.md` |
| 1.11 | About a week on dev2 | The gate below |

The account and privacy lines go in **the same push as 1.6**, because that's when the game starts storing something.

**Gate to phase 2** (proposed): at least 5 people have played, at least 4 of them got the sprinkler, at least 3 got every Era 2
machine, and at least 3 came back the next day. If they don't come back, the overnight crop isn't enough, and that has to be
solved before workers.

## 6. The page (step 1.7)

The checklist for `src/games/growth-out-of-hand/index.php`. The reference is `src/games/spaceOreMiner/index.php`, because the draft says
the game is built like it. Counted on 16 Dec 2026 over the 11 finished single-player games, out of 17 folders in
`src/games/`. If the code has changed since, the code is right.

- [ ] **Page:** `<main class="casino games farm" data-farm>`, with `casino.css`, `games.css`, then `farm.css` (the class: 11 of 11)
- [ ] **Back link:** `<a class="casino-back" href="/games/">&larr; Games</a>` (11 of 11)
- [ ] **Title:** `casino-title-row` with the `<h1>` first and the buttons after it (11 of 11)
- [ ] **Title buttons:** `casino-btn`, with `aria-haspopup="dialog"` on Stats and Settings (the reference)
- **No test site line**, unlike the reference: the owner had it removed (16 Dec 2026)
- [ ] **Scene:** a canvas with `role="img"` and an `aria-label`, sized with `hbHubEffects.canvasRatio()` (Snake, Tetris)
- [ ] **Coins, silo, goal and shop:** normal HTML in `casino-card`s, beside the scene on a PC and under it on a phone, never drawn on the canvas (the reference's store)
- [ ] **Saving and errors:** one `role="status"` line, empty when all is well (the reference, and 7 of 11 have a status line)
- [ ] **Popups:** `<dialog class="games-dialog">` with `aria-labelledby` and an `<h2>` (5 of the 5 that have popups), including "Playing somewhere else" for a second tab
- **No How to play popup**, unlike the reference: the owner had it removed (27 Dec 2026)
- [ ] **Messages:** the site's `.toast` from `mainStyle.css`, not a copy of `miner-toast`
- [ ] **Colours:** the variables in `mainStyle.css` and `casino.css`. The scene's own colours are constants at the top of `farmScene.js`
- [ ] **Not copied from the reference:** the ten-view menu, news ticker, crash reports, guest parts and every `miner-*` class

How it's done:

1. Test the check first: give a separate agent a copy of the reference with one part changed on purpose. If it doesn't find the change, the
   check is no use.
2. Read the list again, then build the page.
3. Another agent, not the one that built it, checks the page with `ui-consistency:verifying`. Fix what it finds and mark 1.7
   done.

**Keyboard:** a canvas can't be tabbed through, so the arrow keys (or WASD) walk, and Enter uses the chosen tool on the tile the
android stands on. What's on it is said when it stops.

## 7. Phases 2-6

Every release goes the same way: rules in JS and PHP, parity cases, sim, page, legal and docs, dev2, playtest. It isn't done
until the parity test passes and saves from the release before still load.

### Phase 2: workers

| Release | Contents |
|---|---|
| 2a | Farmhands, the Bunkhouse, wages, the second field, strawberry and pumpkin |
| 2b | Soil health, clover, compost and the first fertilizers, quality, the orders board and crates |

- A worker is "one action every N ms on field X, lowest tile first". The walking is only drawn.
- **Time away uses the same rules, only slower.** It stays cheap because everyone stops when their shift ends or the silo is
  full. Measure it: 30 days away has to replay in under 100 ms, since the hosting only runs about 10 PHP requests at once.
- **Gate:** hiring the first worker feels like a big moment, and at least half the testers come back the next day.

### Phase 3: machines

| Release | Contents |
|---|---|
| 3a | A check of the prices all the way to prestige with the real rules, then tractor, combine, pivot, sprayer, the big silo, the driver rule, Bunk Beds and 10×10 fields |
| 3b | Processing, pests and storms (weather, crows and a crop sickness came early) |

- **Weather was built early, in Dec 2026**, before phase 2: rain waters every tile, drought dries watered soil twice as fast and
  sun makes watered crops grow 50% faster (the draft says 25%, but growing is in whole numbers). It's the same for everyone (the draft has it per save), and the corner of
  the farm shows the forecast for the next 4 hours. The rules are under "Weather" in
  [farmRules.js](../../src/assets/games/unit-01/farmRules.js) and `HBHUB_FARM_WEATHER` in
  [farm.php](../../src/assets/php/games/farm/farm.php).
- **Day and night (24 Dec 2026)**, the owner's idea: they match the real world, and the weather matches them, so it's never sunny
  at night. The times are Denmark's real sunrise and sunset (`HBHUB_FARM_SUN`, a table for the year, so the page and the server get
  the same whole minutes), and they're the same for everyone, as the weather is. A piece of weather is cut in two at sunrise and
  sunset, and at night each kind is its `atNight`: sun and drought are a clear night, and cloudy is a cloudy night, which both
  do nothing. So a winter day has less sun and drought to play in than a summer day.
- **Crows were built early too, in Dec 2026**, as the draft has them (every few minutes in the hand era, click to shoo for a
  little reward): one at a time lands on a ripe crop every 2-4 minutes and eats it after 8 seconds, shooing gives 25% of the
  harvest's worth, and they stop 10 minutes after the last move. The draft has no way to stop them, so the **Scarecrow**
  (from 1,200 coins, a goal after Long Arms) is new. Since 22 Dec 2026 it's put on a tile like a sprinkler and halves the crows
  up to 5 tiles from it (before that it kept them all away), and drones scare off a crow they fly within 1 tile of. The 50%
  and the 1 tile are the owner's, the rest untuned first picks. The rules are under
  "Crows" in [farmRules.js](../../src/assets/games/unit-01/farmRules.js) and `HBHUB_FARM_CROW_*` in
  [farm.php](../../src/assets/php/games/farm/farm.php).
- **Moles, fireflies and the Moonmelon (24 Dec 2026)**, the owner's ideas for the night. A mole takes the crow's turn when the
  sun is down (`pestBy()`: `crowAt` is when the next one of either is due), so nothing new happens at the same time as a crow.
  It digs up any living crop, as at night there may be nothing ripe, and it isn't kept away by anything: that's what the
  player is there for, and they stop 10 minutes after the last move like the crows. They came as often as the crows at first,
  which the owner found a little too often, so they have a longer wait of their own now (`HBHUB_FARM_MOLE_WAIT`). The
  Moonmelon's growth is worked out from the sun's times (`nightMs()`, `ripeAt()`), so it costs nothing while it's asleep and
  is the same after days away. Its weeds come by the clock, also by day. It isn't asked for in contracts, as it takes longer
  than `HBHUB_FARM_CONTRACT_GROW_MOST`.
- **The android's upgrades (24 Dec 2026)**, the owner's idea: Jump Boots (chapter 6; page only, like Long Arms), the Battery
  Backpack (chapter 7) and paint jobs (chapter 7). The backpack is a charger like the others with its own number for `plug`
  (99), so a station bought later doesn't move it. Prices, the 4 minutes and the 50% are untuned first picks.
- **Equipment and hats in the Android popup (25 Dec 2026)**, the owner's idea: its light at night on or off, the Jump Boots and the
  Battery Backpack on or off, and hats to buy. What's off is `off` in the save (not a setting in the browser), as the backpack is a
  charger the server has to know about: it only counts in `plugIn()` while it's on (`wears()`), and `unplug()` sends the drone on it
  out with what it has charged so far, so taking it off and on gains nothing. Which hats and what they cost are untuned first picks.
  The popup still comes with Paint jobs, in chapter 7 until 2 Jan 2027. The owner wanted it earlier, so they're in chapter 3 now (the owner's choice),
  after the Seed Bag and for 2,500 coins instead of 10,000 (what it needs and the price are picks). Since 27 Dec 2026 it's a workshop, and a hat or a paint job is tried on before it's
  bought: that's only in the page (`isTrying` in `farm.js`), so the moves and the save are the same.
- **The Collection Book (25 Dec 2026)**, the owner's idea (what's in it is in [the feature list](../features/games.md)). What
  can be counted from the rest of the save is (`picked`, the researched genes, `chased`, `dugUp`, chapter 9's tasks), so an
  old save has those stickers at once. The rest are `stickers` in the save (`"<crop>.<sticker>": true`), given in `reap()`,
  `gather()` and `catchGolden()`, and `nightCaught` counts the golden crops caught at night. There's no move for it, and
  no migration is needed. A harvest that the weeds have eaten all of gives no sticker. The 5% goes on top of the hot crop's
  bonus in `priceBonus()`. Which stickers are new is only known by the page (`settings.stickers` in `farm.js`). An old
  save that's opened for the first time in a browser shows none of them as new. Since 26 Dec 2026 **Night life** and **Genes**
  are hidden until they matter too, as the vines and **Under glass** were (the owner's idea): the genes until the DNA Lab's
  chapter, and the night life until Niels has told about the moles, as it has no chapter of its own (`HAS_PAGE` in `farm.js`).
- A field sown by a tractor is saved as one batch, not as 100 tiles. That keeps the save small and the replay fast.
- **Gate:** players keep hiring after they buy a tractor.

### Phase 4: management

| Release | Contents |
|---|---|
| 4a | Worker levels and traits, operators, specialists, foremen, farm managers and agronomists |
| 4b | Greenhouses, drones, robot harvesters, hydroponics, seasons, the county map and achievements |

- **The hardest part:** a manager sells by itself, so a full silo no longer stops the farm, and a 6-hour shift on up to three farms is
  a lot to replay. Every field then has to count as one batch, also the ones run by people. If that isn't under 100 ms, time away gets
  a formula per field.
- A late save stays under 100 KB, and 30 s of play replays in under 100 ms. If it doesn't, use fewer and bigger fields.
- **Gate:** it's satisfying to leave the farm for a night and come back.

### Phase 5: prestige

- Era 7, Sell the Farm, Heirloom Seeds and their shop, the two prestige crops, and three regions to begin with.
- The leaderboard. It leaves out anyone who turned off **Count my games on the leaderboards**, and banned and deleted accounts. It
  gets its own checklist, made from the other games' leaderboard pages.
- A sim from the first click to the second prestige, for three kinds of player.
- **Gate:** the second run is clearly faster, and feels different to the testers.

### Going live

After phase 5, or after phase 3 with a Beta badge on the tile if the owner wants it out sooner.

1. Merge `main` in and run every check again.
2. Check that `HBHub-FarmSaves` exists and is empty. Everyone starts from zero, and test saves stay on the test sites.
3. Set the legal pages' dates to that day.
4. Merge to `main`, then watch the error reports and PHP errors for a day.

### Phase 6: social

- Harvest Festival (on the nav bar's existing poll), Biggest Pumpkin, farm visits and the 3-hour tasks.
- Farm visits show one player's farm to others. They need a setting to turn them off, a view without the hidden parts of the save,
  and a change to `privacy.php` first.

## 8. What the owner does

| When | What |
|---|---|
| Now | Say yes to the plan, or change something in §1 or in the draft's new rules (§2) |
| 0.1 | Say yes to installing PHP and Node in WSL |
| 1.3 | Play the rough version and decide gate A |
| Before 1.6 is pushed | Run the migration. It only adds tables, so the main site isn't affected |
| After each release | Find testers and decide whether the gate is passed |
| After phase 3 | Decide on the android's upgrades, and whether to go live early |
