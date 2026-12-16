# 🚜 Unit 01: how we build it

The build plan for [farming-game.md](farming-game.md) (the draft), written 16 Dec 2026. The draft says what the game is;
this says what gets built in which order, in which files, and when a phase is done. Phases 0 and 1 are planned task by
task. Phases 2-6 are planned in less detail on purpose, because the playtest after each phase will change the next one.

**Today:** `/games/unit-01/` is an empty page with an empty tile. Everything is built on the `farming-game` branch and
tested on dev2.

---

## 1. Decisions

The draft's open questions (§12), with what this plan assumes until the owner says otherwise. None of them block phase 1.

| Question | Assumed | Needed by |
|---|---|---|
| Name | Unit 01 on the page. The code says `farm` everywhere, so a new name never means renaming files or tables (Tetris is still `blockfall` inside) | Phase 1 |
| Pace | First prestige after 3-5 calendar days for someone playing 3 hours a day in 2 sessions (the player the Ore Mining Inc. sims use) | Phase 1's sim |
| Seasons | A bonus only, as written | Phase 4 |
| Chips | Only the casino's 3-hour tasks. Coins never turn into chips | Phase 6 |
| Animals | Left out until phase 6 is live | After phase 6 |
| Guest version | After prestige works. The replay is kept free of the database from the start, so it can be added without a rewrite | After phase 5 |
| The android | Only the look. Own upgrades are decided after the phase 3 playtest | Phase 4 |

## 2. Changes to the draft

Found while checking the draft against the code and its own numbers.

| In the draft | Problem | What we do |
|---|---|---|
| Server replay hardening in phase 5 | The replay decides the shape of the save and every rule. Adding it late means rewriting phases 1-4 | Replay and parity test from phase 1 |
| Balance sim before phase 5 | Every phase adds prices that need checking | A sim from phase 1, extended in each phase |
| Compost Bin in Era 2, clover in the first 6 crops | Both only matter with soil health, which comes in phase 2. Clover earns exactly 0 | Both move to phase 2. Tomato takes clover's place in phase 1 |
| Golden crops in phase 3 | They are the "small surprise" of the first ten minutes | Phase 1 |
| Time in whole seconds | The harvest combo needs 1.5 s, and several clicks can land in one second | Unix milliseconds, like Ore Mining Inc. |
| Growth from `plantedAt` + modifiers | Soil, weather and season change while a crop grows, so every harvest could mean recalculating a whole field | A tile's speed is fixed when it's planted. Only water changes it afterwards (dry = half speed) |
| Workers and machines replayed while away | One worker at an action every 3 s makes 28,800 actions a day, and the hosting only runs about 10 PHP requests at once | Time away uses a formula per field: the slowest of growing, planting, watering and picking, times the time, capped by the silo. It only exists in PHP |
| "A reduced-motion/low-power mode from the start" | The site already has one | Use `hbHubEffects` (`effects.js`): `reducedMotion`, `canvasRatio()`, `shadows` |

**The prices need a new pass before phase 3.** Coins per tile per minute from the draft's table, watered and without
bonuses:

| Crop | Coins | Crop | Coins |
|---|---|---|---|
| Radish | 8 | Sunflower | 5 |
| Wheat | 10 | Pumpkin | 42 |
| Carrot | 12 | Coffee | **−10** (seed 2,000, sells 1,800) |
| Potato | 17 | Cacao | **−17** (seed 5,000, sells 4,500) |
| Corn | 17.5 | Vanilla | 83 |
| Tomato | 24 | Saffron | 250 |

- Coffee and cacao lose money unless they're processed or come out in a better quality. If that's the idea, the game has to say so.
- A billion coins in 5 days is about 139,000 a minute, day and night. A full 10×10 field of pumpkins makes about 4,200.
  So either prices and field bonuses grow a lot faster from Era 4, or the prestige goal comes down. The sim decides.

## 3. How it's built

### Files

| File | What it is |
|---|---|
| `src/games/unit-01/index.php` | The page (exists, empty) |
| `src/games/unit-01/save.php` | The JSON the page saves to (`action=sync`) |
| `src/games/unit-01/leaderboard.php` | Phase 5 |
| `src/assets/php/games/farm/farm.php` | All data (crops, machines, prices), the rules, the replay and the saving. Functions `hbHubFarm*`, constants `HBHUB_FARM_*` |
| `src/assets/php/games/farm/rules.php` | How to play, in Danish, for the game's help popup and the docs |
| `src/assets/js/farmRules.js` | The same rules as `farm.php`, nothing about the page. Its own file, so the parity test and sim can load it as it is |
| `src/assets/js/farmScene.js` | The canvas: tiles, crops, android, camera. Only draws, never changes the game |
| `src/assets/js/farm.js` | The page: input, buttons, popups, saving |
| `src/assets/css/farm.css` | Its styles, classes `farm-*` |
| `tools/farm/` | Parity test, sim, fixtures and local preview, modelled on `tools/miner/` |

The data is only written in `farm.php` and goes to the page as `data-config`, like `hbHubMinerConfig()`.

### The save

Two new tables with the same columns, `HBHub-FarmSaves` and `HBHub-FarmDevSaves`. dev and dev2 only ever use the second one
(`hbHubFarmSavesTable()`, through `hbHubIsDevSite()`), so test games never reach the real leaderboard.

| Column | What |
|---|---|
| `userId` | Primary key, foreign key to `HBHub-Users` with `ON DELETE CASCADE` |
| `saveState` | JSON, the whole game, with a `version` number |
| `saveTab` | The tab that has the game. Any other tab's saves are turned away |
| `saveCoinsAllTime`, `saveHeirlooms` | `double` and `int`, for the leaderboard |
| `saveStartTimestamp`, `saveUpdatedTimestamp` | UTC |
| `saveRateCount`, `saveRateTimestamp` | The limit on saves per 10 seconds |

### The rules that keep PHP and JS the same

- Time is whole milliseconds. Growth is whole numbers: a crop is ripe at `growMs × 100` points and gets its speed in
  percent every ms (100 plain, half when dry). Speed bonuses are added together, never multiplied.
- Coins are whole numbers stored as floats on both sides, rounded down after each calculation. Roots are checked with
  whole numbers, never trusted from `**`.
- Luck comes from a copy of `hbHubMinerRandom()`: the save's seed, a counter and a salt per kind of luck.
- The page sends what the player did, each with its time. Anything that couldn't have happened doesn't count, and the page
  carries on from the save it gets back. At most 20 taps a second count.
- When two saves are more than 90 s apart, the rest is time away. The page never works that out itself: it waits for the server's answer.
- The page copies Ore Mining Inc.'s saving as it is today: every 30 s and when hidden or closed, unsaved actions kept in
  `localStorage`, and the growing wait after a failed save that was added after the 429 errors on 16 Dec.

## 4. Phase 0: tools

| # | Task | Done when |
|---|---|---|
| 0.1 | **Somewhere to run PHP and Node.** Neither, nor Docker, is on this PC, but WSL has Ubuntu. The owner runs `sudo apt install docker.io` in it, and the scripts are started through `wsl` | `docker run --rm php:8.4-cli php -v` answers in WSL |
| 0.2 | **The same check on GitHub.** A `check` job in `ftp-upload-farming-game.yml`: `php -l` on the farm files and, from 1.3, the parity test. The deploy job gets `needs: check` | A broken PHP file stops the deploy to dev2 |

If 0.1 has to wait, 0.2 is enough to start, only slower: every check then takes a push.

## 5. Phase 1: by hand and small machines

**The question it answers:** is going from your own hands to the first sprinkler fun?

**In it:** Era 1 and 2 without the Compost Bin, six crops (radish, wheat, carrot, potato, corn, tomato), market prices that
drop and recover, the silo, golden crops, both views, saving and time away.
**Not in it:** workers, soil, fertiliser, quality, orders, weather, crows, sound, leaderboard, guests.

| # | Task | Files | Done when |
|---|---|---|---|
| 1.1 | Tables: `schema.sql` (table, index and foreign key blocks) and a migration with only the two `CREATE TABLE`s | `database/` | The owner has run the migration. It only adds tables, so main isn't affected |
| 1.2 | Rules in PHP: data, new save, `hbHubFarmNormalize()` for older saves, advance, apply, time away, replay without the database | `farm.php` | `php -l` passes and a scripted 10-minute game ends with the coins worked out by hand |
| 1.3 | The same rules in JS, and the parity test with fixtures: each crop, dry and watered, combo, full silo, price recovery, golden crop caught and missed, sprinkler edges, 8 hours away | `farmRules.js`, `tools/farm/` | Every fixture ends exactly the same on both sides |
| 1.4 | Sim of Era 1-2 for a fast and a slow player, logged line by line to a file. Prices tuned from it | `tools/farm/sim/` | First sprinkler after 2-10 min and the last Era 2 machine after 30-60 min, for both players |
| 1.5 | Saving: `hbHubFarmSync()` in a transaction with the row locked, tab claim, limit on saves | `farm.php`, `save.php` | Two tabs: the old one stops. A save with made-up actions changes nothing. 30 days away replays in under 100 ms |
| 1.6 | The page around the game (see §6) | `index.php`, `farm.js`, `farm.css` | Passes the check in §6 |
| 1.7 | The canvas: angled tiles, six crops in four growth steps each, the android, zoom by wheel, pinch and buttons. Simpler drawings when zoomed out | `farmScene.js` | A 10×10 test field runs at 30+ frames a second on a school PC, and taps hit the right tile at every zoom level |
| 1.8 | Playing it: tap and drag tools, shop, placing machines, selling, the next goal with its progress, golden crops, welcome back message | `farm.js` | A new player gets from bare dirt to a sprinkler without opening the help |
| 1.9 | The rest of the site (below) | several | Every line of the list is done |
| 1.10 | Push to dev2 and playtest | | The gate below |

**1.9, the rest of the site:**

- `account.php`: delete from both tables when an account is deleted.
- `admin/user.php`: the save in the user's data export. `admin/overview.php`: players this week and ever.
- `privacy.php`: what's saved, who sees it and when it's deleted, plus every new `localStorage` key. `terms.php`: one tab at a time and the tap limit. New dates
  in `legalUpdated.php`.
- `games/home.php` and `games.css`: the tile's words, drawing and colours (`games-skin-unit01`).
- Help page `src/docs/games/unit-01.php` (Danish), with `docs/pages.php`, `docs/games/index.php`, `sitemap.xml` (and `lastmod`) and `llms.txt`.
- `docs/features/games.md`, and the rules-in-two-places note in `CLAUDE.md`.

**Gate to phase 2** (proposed): at least 5 people have played on dev2, most of them reach the sprinkler, and at least 3 come back the
next day without being asked. If not, we change phase 1 instead of building workers on top of it.

## 6. The page (task 1.6)

Reference: `src/games/spaceOreMiner/index.php`, because the draft says the game is built like it. Counted over the 11
finished solo games: Color Connect, Doom, Minesweeper, Pengeby, Slope, Snake, Solitaire, Ore Mining Inc., Sudoku, Tetris and Wordle.

| Part | How it's written | Why |
|---|---|---|
| Page | `<main class="casino games farm" data-farm>`, with `casino.css`, `games.css` and then `farm.css` | 11 of 11 |
| Back link | `<a class="casino-back" href="/games/">&larr; Games</a>` | 11 of 11 |
| Title | `casino-title-row` with the `<h1>` and the buttons after it | 11 of 11 |
| Title buttons | `casino-btn`, with `aria-haspopup="dialog"` on those that open a popup. Stats, Settings and Help in phase 1 | The reference |
| Popups | `<dialog class="games-dialog">` with `aria-labelledby` | Every one of the 5 solo games with a dialog |
| Canvas | `role="img"` and an `aria-label`, inside a frame with the numbers above it. Sized with `hbHubEffects.canvasRatio()` | Snake and Tetris |
| Coins, silo, shop, goal | Normal HTML beside the canvas, under it on phones. Never drawn on the canvas | The reference's store |
| Loading and save errors | One `role="status"` line, empty when all is well | The reference. 7 of 11 have a status line |
| How to play | `rules.php` in the Help popup | The reference. Snake and Tetris have it in a card under the board, but this page has to fit the screen |
| Colours | `--text`, `--background`, `--secondary`, `--accent` and `--radius` from `mainStyle.css`. The scene's own colours are constants at the top of `farmScene.js` | The site's theme |
| Test site banner | One line while `hbHubIsDevSite()`: this is a test game and won't follow you to the real site | The reference |

- **Don't copy from the reference:** the ten-view menu, the news ticker, the watchdog and crash reports, the guest parts, or any `miner-*` class.
- **Toasts and the sound button** only exist inside the other games' own CSS. Phase 1 writes a `farm-toast` and has no sound. Moving
  them to `games.css` for everyone would touch live games, so that's a separate choice for the owner.
- **Steps:** re-read this table before writing, build the page, then have it checked against the table and the other pages
  (`ui-consistency:verifying`) by someone other than whoever wrote it. Fix what it finds, then mark 1.6 done.

## 7. Phases 2-6

Every phase follows the same order: rules in PHP, rules in JS, fixtures, sim, page, legal and docs, dev2, playtest. A phase
isn't done until the parity test passes and saves from the phase before still load.

### Phase 2: workers

- Farmhands with a job on a field, the Bunkhouse, wages, and the second field.
- Soil health, clover, the Compost Bin, Basic Fertiliser, Bone Meal and crop quality. Strawberry and pumpkin.
- Orders board and crates. The daily hot crop.
- A worker is "one action every N ms on field X, lowest ripe tile first". The walking figure is only drawn.
- **Biggest risk:** the time-away formula has to match real play. The sim plays the same 8 hours both ways, and they have to land within 10%.
- **Gate:** does hiring the first worker feel like a big moment?

### Phase 3: machines

- First the new price pass from §2, up to prestige, so Era 4 isn't built on prices that can't work.
- Tractor, combine, pivot, sprayer and big silo, the operator rule and hand-only crops. Fields up to 10×10.
- A field sown by a tractor is saved as one batch instead of 100 tiles, which keeps the save small and the replay fast.
- Processing buildings. Weather, crows, pests and storms. Weather only changes water and the speed of crops planted during it.
- **Gate:** do players keep hiring after they buy a tractor?

### Phase 4: management

- Worker levels and traits, operators, specialists, foremen, managers and agronomists.
- Greenhouses, drones, robot harvesters, hydroponics, seasons, the county map and achievements.
- A manager follows a few set rules (crop, fertiliser, sell price), worked out per field, so time away still uses the formula.
- **Limit:** a late-game save stays under 100 KB and replays 30 s of play in under 100 ms. If it doesn't, fewer and bigger fields.
- **Gate:** is it satisfying to leave the farm alone for a night and come back?

### Phase 5: prestige

- Era 7, Sell the Farm, Heirloom Seeds and their shop, the regions (Green Valley and two more first), moonmelon and crystal corn.
- The leaderboard, which leaves out banned and deleted accounts and anyone who turned off **Count my games on the leaderboards**.
- A full sim from the first click to the second prestige, for three kinds of player.
- **Gate:** the second run is clearly faster than the first in the sim, and feels different to the testers.

### Going live on main

After phase 5, or earlier with "beta" on the page if the owner wants it out sooner.

1. Decide that the test saves stay on dev. Everyone starts from zero on main.
2. Check that `HBHub-FarmSaves` exists on the live database and is empty.
3. Set the legal dates to the day it goes live, so everyone gets the "has been updated" box once.
4. Merge, then watch the error reports and the PHP errors for the first day.

### Phase 6: social

- Harvest Festival, where the shared bar rides on the existing nav poll. Biggest Pumpkin, farm visits, and the 3-hour tasks.
- Farm visits show a player's farm to others, so they need a setting, a per-viewer version of the save and a new part in
  `privacy.php` before they're built.

## 8. What the owner does

| When | What |
|---|---|
| Before phase 0 | Say yes to this plan, or change the decisions in §1 |
| 0.1 | Install Docker in WSL (it asks for your password) |
| Before the first push of 1.5 | Run the migration in `database/migrations/` |
| After each phase | Find testers for dev2 and decide whether the gate is passed |
| After phase 3 | Decide whether the android gets its own upgrades |
| After phase 5 | Decide when it goes live |
