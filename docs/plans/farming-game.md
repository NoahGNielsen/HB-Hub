# 🌱 Farming game: draft plan

A draft from 15 Dec 2026, with the prices and rules reworked on 16 Dec. Era 1 and 2 are being built now. Their prices are
checked by a sim on the real rules, and the later ones come from a rough model of the economy (both are deleted now, but still
in git: `git show cf7a022a^:tools/farm/sim.mjs` and `draftEconomy.py`). How it gets built, and how far it is, is in [farming-game-execution.md](farming-game-execution.md).

**Name: Growth out of hand** (called Unit 01 until 17 Dec 2026, which is still the android's name). It's an incremental/idle farming
game in **2.5D** for HB Hub, where you play a **farm android**. It's built like Ore Mining Inc.: the game runs in the browser, the save lives on the server, and the
server replays the actions so the leaderboard can't be cheated.

---

## 1. The idea in one paragraph

You are a farm android. You start with a 3×3 patch of dirt and your own two hands: you click to till, plant, water and harvest. Every coin
goes into making that work go away. First come **small tools and machines** (a sprinkler, a seed bag), then
**workers** who do the clicking for you, then **big machines** (tractors, combines) that do a whole field at once but
need a worker to drive them, then **better workers** (operators, foremen, managers) who run whole fields, then
**automation** (greenhouses, drones, robot harvesters). New **crops**, **fertilizers** and **processing** (mill,
press, bakery) open up along the way. At the end you **sell the farm** for Heirloom Seeds and start again in a new
region with permanent bonuses. Up close you see your android at work; zoom out and you switch to **drone view**.

## 2. Why it should be addictive (the design pillars)

1. **Something to do or unlock every 30 seconds early on.** The first crops grow in 15-30 s, and the first upgrades
   cost a minute of work. The gaps get longer, but there's always a next goal on screen ("Next: Sprinkler, 72%").
2. **Each layer automates the one before, and the old layer stays useful.** Machines need operators, operators are
   workers, foremen boost workers, managers run fields. Nothing you bought turns into junk, it gets promoted.
3. **Zooming out.** Zoom in and you are the android; zoom out and the camera lifts into **drone view**. As you grow,
   there is more to see from up there: one patch → a farm of fields → a county map of farms. You stop clicking tiles and
   start making decisions about fields. That "look how big it got" feeling is the hook.
4. **Short loops inside long loops.** Seconds: click ripe crops, catch golden crops. Minutes: orders, fertilizer,
   replanting. Hours: next machine, next crop, next field. Days: prestige.
5. **Small surprises.** Golden crops, weather, crows, a giant pumpkin, a worker levelling up and getting a trait.
6. **A reason to come back.** From the first day: a slow **overnight crop** to plant before you leave, and a new **hot
   crop** every day. Later, workers carry on for a few hours without you, until their shift ends or the **silo** is full.

## 3. The core loop

```text
  plant ──► grow (real time) ──► harvest ──► sell / fill orders / process ──► coins
    ▲                                                                           │
    └──────────── buy seeds, fertilizer, land, machines, workers ◄─────────────┘
```

- **Plant**: buy seeds in the Shop, choose a crop, put a seed on a tilled tile.
- **Grow**: real time, worked out from `plantedAt` timestamps (no ticking on the server, which suits our hosting:
  growth is computed lazily, like the other games' timers). Crops grow at full speed while you're away too. A crop's
  speed is set when it's planted (fertilizer, soil, season), and only water changes it afterwards.
- **Harvest**: by hand at first, with a **combo**: harvesting ripe tiles quickly one after another builds up to ×2
  (stops after 1.5 s without a harvest). The crop goes in the silo as usual, and the combo's extra is paid in coins on the
  spot. It keeps the hand era fun and gives fast clickers a reward.
- **Sell**: to the market at today's price, or into an **order** for a bonus, or into a **processing** building for
  more value.

## 4. Progression: from hands to a farming empire

Every era is unlocked by the previous one and keeps its things working. The times are from the model, for someone who plays
3 hours a day in 2 sessions. With 1 hour a day, prestige comes on about day 7.

| Era | Rough time | What you get | What it automates |
|---|---|---|---|
| **1. By hand** | 0-5 min | 3×3 patch, hoe, watering can, wheat, then radishes and carrots | Nothing, you do everything |
| **2. Small machines** | 5 min-1.5 h | Sprinklers, seed bag, wheelbarrow, compost bin, patch up to 6×6 | Watering, then planting a row at once |
| **3. Workers** | 1.5-3 h played (day 1) | Farmhands (each one a job: plant, water or pick), a bunkhouse, a second field | The clicking, one worker per job |
| **4. Big machines** | 3-7.5 h played (day 2-3) | Tractor, combine, irrigation pivot, crop sprayer; fields of 10×10 | Whole fields in one pass, **if** a worker drives |
| **5. Better workers** | 7.5-9 h played (day 3) | Operators, foremen, specialists, farm managers, worker levels and traits | Running a field without you: replant, fertilize, sell |
| **6. Automation** | 9-11 h played (day 3-4) | Greenhouses, drone fleet, robot harvesters, hydroponics, the county map | Machines without drivers, crops without seasons |
| **7. Agri-empire** | 11-12 h played (day 4-5) | Vertical farms, a weather station, a research lab, exports | Whole farms; you set the plan, it runs |
| **Prestige: Sell the Farm** | Day 5 the first time | Heirloom Seeds, a new region | Everything resets except prestige stuff |

### The android and the two views

The game is drawn in 2.5D. You can scroll between the two views at any time, from the first minute.

| | Android view (zoomed in) | Drone view (zoomed out) |
|---|---|---|
| You see | Your android, single tiles and crops up close | Whole fields, later the whole farm |
| You do | Till, plant, water, harvest, shoo crows | Place machines, assign workers, choose crops per field |
| Good for | Harvest combos | Spotting dry soil, idle machines and full fields |

- Golden crops can be clicked in both views, so zooming out never costs you one.
- **You walk the android yourself** (changed 17 Dec 2026, it used to walk to the tile on its own, only for show): WASD, the
  arrow keys, or a stick on touch screens. Hand work only reaches the tiles close to it, and counts at once. From drone
  view, golden crops and sprinklers can be reached anywhere.
- Hand work stays in android view, which gives a reason to zoom back in.

### Era 1: By hand

- Click a tile to **till**, again to **plant** (your chosen seed), click with the can to **water** (it lasts 60 s, and
  dry crops grow at half speed), click to **harvest** when it sparkles.
- **You can't get stuck:** wheat seeds are free, so there's always something to plant with 0 coins.
- Tool upgrades: **Better Hoe** (150, tills 2 tiles), **Big Watering Can** (400, waters a row of 3), **Gloves** (600,
  harvest combo grows faster), **Long Arms** (1,000, reach the tiles two steps away; added 18 Dec 2026), **Steady Grip**
  (2,500, hold Space while walking to use the chosen tool on every tile you step on; added 20 Dec 2026).
- Goal on screen: "Earn 300 coins to buy your first Sprinkler".

### Era 2: Small machines

| Machine | Cost (first) | Does |
|---|---|---|
| Sprinkler | 300 | Keeps the 3×3 around it wet all the time. Takes a tile |
| Giant Sprinkler | 20,000 | Keeps the 8×8 around it wet, except the four corners. Takes 2×2 tiles (23 Dec 2026) |
| Seed Bag | 2,000 | Click-and-drag to plant a whole row |
| Wheelbarrow | 4,000 | Harvest a whole row by dragging |
| Compost Bin | 4,000 | Turns crop scraps (free, from every harvest) into Compost (see §6) |
| Hand Tiller | 15,000 | Tiles re-till themselves after a harvest |
| Patch expansion | 100 → ×3 each to 20,000 (6×6), then 25,000 → about ×1.3 each to 170,000 (10×10), then 210,000 to 342,000 for four more, and ×1.045 each to 23.4 million (26 Dec 2026: was 30,000 to 240,000, then from 300,000) | +1 row or column, 114 times, up to 60×60 (21 Dec 2026: was 14 times, up to 10×10; 18 Dec 2026: was 6 times, up to 6×6) |
| Bigger silo | 1,500, then 15,000 | Holds 250 crops instead of 100, then 1,000 (18 Dec 2026: the second one moved here from Era 3). Five more later, up to 100,000 crops for 2 million (23 Dec 2026). Since 27 Dec 2026 there are eight, the first two hold 200 and 800, and the last one 100,000 for 4 million |

Sprinklers and Giant Sprinklers can be bought several times, costing 15% more each (like Ore Mining Inc.'s buildings). The rest are bought once.

### Era 3: Workers

- **Farmhands** are hired at the **Bunkhouse** (10,000, room for 3 for each field). The first costs 5,000, and each one
  after that 50% more. Each one gets a job on a field:
  **Planter**, **Waterer** or **Picker**, and does that job about once every 3 s.
- They have **wages**: 15 coins for each minute they work, and never more than a fifth of what the farm earns. Nothing to do
  means nothing to pay, so nobody comes back to an empty wallet. It's the game's first money sink and makes "is this worker
  worth it?" a real question.
- **Shifts:** when you leave, everyone works on at half speed for **2 hours**, or until the silo is full. Bunk Beds (Era 4)
  make it 4 hours and a Farm Manager (Era 5) 6. Without a limit, one night away earned almost 20 times as much as an
  evening of playing.
- Workers are little characters that walk between tiles. **The walking is only for show**: the rules treat a worker
  as "N actions a minute on field X", which keeps the server replay simple (see §10).
- A second field opens (25,000), so you can't hand-farm everything anymore: workers become a must.

### Era 4: Big machines

| Machine | Cost | Does | Needs |
|---|---|---|---|
| Tractor | 100,000 | Tills and plants a whole field in one pass (30 s) | A driver |
| Irrigation Pivot | 120,000 | Keeps a whole field watered | Nothing |
| Combine Harvester | 200,000 | Harvests a whole **grain** field (wheat, corn, beans) in one pass | A driver |
| Crop Sprayer | 300,000 | Spreads fertilizer on a whole field | A driver |
| Grain Silo | 200,000 | Holds 20,000 crops | Nothing |
| Fields 3 and 4 | 200,000 and 800,000 | More land | Nothing |
| Bigger fields | 400,000, then 1 million | Every field 8×8, then 10×10 (the first field can already grow to 10×10 by itself with Patch expansion) | Nothing |
| Processing | 500,000 | The first processing buildings (§7) | Nothing |
| Bunk Beds | 600,000 | Shifts last 4 hours | Nothing |

- **The driver rule** is the key twist: a big machine stands still without a worker on it. Any farmhand can drive. So hiring stays
  important even when machines take over, and the two layers lean on each other.
- **Some crops can't be machine-harvested** (strawberries, grapes, saffron, vanilla): they always need pickers. That
  gives a reason to keep a field run by people next to the machine fields.
- Fields grow to 10×10, and drone view becomes the natural place to play. Clicking up close still works, but it's no longer the point.

### Era 5: Better workers

Workers earn **XP** from working and level up (1-10). Every few levels they roll a **trait**. This is where players
get attached to "their" workers.

| Worker | Unlocks | Does |
|---|---|---|
| Seasoned Hand | Level 5 farmhand | 1.5× speed |
| Operator | Training (50,000) | Drives machines 25% faster than a farmhand |
| Specialist | Training (200,000) | Picks hand-only crops 2× faster |
| Foreman | 2 million | +25% speed to every worker on their field |
| Farm Manager | 4 million | Runs the farm alone: replants the chosen crop, uses fertilizer, sells by your rule ("sell when price ≥ 90%"). Shifts last 6 hours |
| Agronomist | 10 million | Plans crop rotation and soil care on all fields |

**Traits** (examples): *Green Thumb* (+10% gold-quality chance), *Early Bird* (works at full speed while you're
offline instead of half), *Strong Back* (+1 crop per harvest), *Mechanic* (machines they drive work 20% faster),
*Chatty* (−10% speed, +10% to everyone next to them).

### Era 6: Automation

- **Greenhouses** (30 million, a field type): no seasons, +30% growth, hand-only crops can be machine-picked in it.
- **Drone Fleet** (50 million): waters and sprays every field, no operator.
- **Robot Harvester** (120 million): a combine that drives itself and picks anything.
- **Hydroponics**: no soil, so no soil health to worry about, but it costs power (a new resource from solar panels).
- **County map**: you now own several **farms** (the second 80 million, the third 200 million), each with its own fields and a Farm Manager. Zoom all the way out in drone view to see the map.

### Era 7: Agri-empire

- **Vertical Farm Tower** (400 million, stacked greenhouse floors), **Weather Station** (pick tomorrow's weather), **Research Lab**
  (250 million, a tech tree paid with Research Points from processed goods), **Export Dock** (big long contracts).
- This era is mostly about planning and optimising, plus the countdown to prestige. Most players sell the farm before they can
  afford the tower, so it's something to aim for on the second run.

## 5. Crops

Crops unlock by **total coins earned** or by era. Values are per crop; most tiles give 1, some more. Every crop earns more than
its seed costs when it's sold raw, so nobody loses money by planting the wrong thing.

| Crop | Unlock | Seed | Grows | Sells | Special |
|---|---|---|---|---|---|
| Wheat | Start | Free | 15 s | 2 | Fastest crop, great for combos. Grain (combine); millable into flour |
| Radish | 20 earned | 3 | 30 s | 8 | |
| Carrot | 100 earned | 5 | 45 s | 14 | |
| Lettuce | 500 earned | 6 | 1 min | 8 | **Regrows** every 20 s, 3 times: a cheap first one that does |
| Potato | 1,500 earned | 10 | 1 min | 9 ×(2-4) | Several per tile |
| Clover | 1,000 earned | 2 | 40 s | 3 | Restores soil health (+20) |
| Winter Squash | 2,500 earned | 50 | 8 h | 400 | The **overnight crop**: needs no water, so plant it before you leave |
| Onion | 4,000 earned | 15 | 3 min | 50 | Needs no water, so it's for the tiles the sprinklers don't reach |
| Corn | 6,000 earned | 25 | 2 min | 60 | Grain; popcorn later |
| Cabbage | 10,000 earned | 60 | 45 min | 250 | Ripe after a lesson under a sprinkler, 90 min dry |
| Tomato | 15,000 earned | 40 | 2 min | 35 | **Regrows** every 1 min, 5 times |
| Sunflower | 25,000 earned | 100 | 4 min | 120 | +10% growth to the 8 tiles around it (bees) |
| Peanut | 25,000 earned | 60 | 3 min | 25 ×(1-9) | A gamble, and it fills the silo |
| Chili | 40,000 earned | 120 | 4 min | 52 (36 before 26 Dec 2026) | **Regrows** every 45 s, 10 times: good for combos |
| Strawberry | Era 3 | 80 | 3 min | 70 | Regrows every 90 s, 5 times; **hand-only** |
| Pumpkin | 60,000 earned | 150 | 6 min | 300 (360 before 26 Dec 2026) | A full 3×3 of pumpkins always grows into a **Giant Pumpkin**: harvested at once, ×2 on each tile (built 21 Dec 2026; the draft had a 5% chance of ×15) |
| Beans | Era 4 | 30 | 2 min | 50 | Grain; restores soil (+10) |
| Grapes | Era 4 | 500 | 10 min | 350 | Regrows every 5 min, 8 times; **hand-only**; pressed into juice |
| Coffee | Era 5 | 2,000 | 20 min | 3,600 | Worth more roasted |
| Cacao | Era 5 | 5,000 | 30 min | 9,000 | Worth more as chocolate |
| Vanilla | Era 6 | 20,000 | 1 h | 38,000 | **Hand-only**, greenhouse only |
| Saffron | Era 6 | 50,000 | 2 h | 110,000 | **Hand-only**, very hungry for soil |
| Moonmelon | Prestige shop | 1 Heirloom | 3 h | huge | Only grows at night (real clock) |
| Crystal Corn | Prestige shop | 3 Heirloom | 4 h | huge | Can't be sold raw, only processed |

Ideas from 17 Dec 2026 that aren't built (the prices are worked out by hand): **Rice** (12,000 earned, doesn't grow at all when dry),
**Sugar Beet** (18,000, its price swings twice as much), **Mint** (20,000, spreads to an empty tilled tile next to it when it's
harvested), **Watermelon** (30,000, one more for every 3 minutes it waits, up to 3) and **Pineapple** (100,000, 15 min, sells for 950).

Extra crop mechanics:

- **Quality**: every harvest rolls **Normal / Silver (×1.25) / Gold (×1.5) / Prize (×3)**. Fertilizer, worker
  traits and soil health raise the odds.
- **Seasons** (a real-time cycle, each season 30 min): each crop has a home season and grows +50% faster in it. It's
  a bonus, never a ban, so nobody is ever stuck. Greenhouses ignore seasons.
- **Golden crops**: now and then a ripe tile turns golden. Click it within 10 s for what the farm earns in 45
  seconds (so it's worth catching at every size), or a short buff (×7 growth for
  30 s, ×2 sell price for a minute). The Ore Mining Inc. Golden Comet idea, in a field. They stop after 10 minutes without
  a move, and the next one comes a few minutes after you're back.
- **Crop collection book**: every crop at every quality is a sticker to collect, with small permanent bonuses for a
  full row.

## 6. Soil and fertilizer

**Soil health** (0-100%, per field) is the resource that makes fertilizer matter:

- Every harvest takes some soil health (hungry crops take more). Below 50%, growth and yield drop.
- Planting the **same crop again and again** takes more. **Crop rotation** (a different crop than last time) takes
  less and gives +10% yield. Clover and beans give soil back. A field left empty recovers slowly.

**Built 17 Dec 2026, before soil health:** Water Gel, Quick Grow, Flavour Feed, Bone Meal and Root Booster, from a Fertilizer shop
in Era 2. Each one works for one harvest. Their numbers are in `farm.php` (`HBHUB_FARM_FERTILISERS`). Quick Grow took Basic
Fertilizer's place in the table below, and the other rows but Bone Meal are still to come.

**Fertilizers** (one per tile per harvest, put on by hand, then by the Crop Sprayer, then by the Agronomist):

| Fertilizer | Unlock | How you get it | Effect |
|---|---|---|---|
| Compost | Compost Bin | Free from crop scraps, slow | +15 soil health |
| Quick Grow | Era 2 | Shop | Grows 50% faster |
| Bone Meal | Era 2 | Shop | +1 crop per harvest |
| Quality Feed | Era 4 | Shop | Double the chance of Gold and Prize |
| Growth Serum | Era 5 | Research Lab | −50% grow time |
| Pest Guard | Era 4 | Shop | No pest events on that tile |
| Super-Gro | Era 6 | Research Lab | All of the above at once, pricey |

Fertilizer is the second money sink, and choosing which one to use on which crop is a real decision. Later, managers
make it for you once you've set their rules.

## 7. Selling, orders and processing

- **Market prices move.** Every crop has a price that drops a little each time you sell a lot of it (saturation) and
  climbs back over a few minutes. That pushes players to grow several crops instead of spamming the best one.
- **Supply and demand** (built 17 Dec 2026): 8 factories need crops and 15 other farms, played by the game, sell them.
  Each factory has its own supply, demand and price for each crop it uses: the less it has, the more it pays, and when it
  needs a crop badly it outbids the others. Demand also drifts by itself, so a factory can want a lot for a few minutes
  with a full storage (a big order), or little with an empty one. A delivery takes the price down again. The farms go after what pays well. A
  new crop has to go into some of the factories too (`HBHUB_FARM_FACTORIES`).
- **Hot crop of the day**: one crop sells at ×2 today (same for everyone on the site, from the date).
- **Orders board** (Era 2+): 3 orders at a time, e.g. "40 carrots and 20 potatoes in 10 min → 1.8× + 50 coins".
  Finishing one fills a bar toward a **crate** (a random reward: fertilizer, a rare seed, a worker with a trait).
- **Processing** (Era 4+): buildings that turn crops into goods worth 40-60% more, with a timer:
  Mill (wheat → flour), Press (grapes → juice, apples later), Bakery (flour → bread), Jam Kitchen (strawberries → jam),
  Popper (corn → popcorn), Roaster (coffee), Chocolatier (cacao). Goods give **Research Points** for the lab.
- **Silo**: everything harvested goes into the silo first. A full silo stops harvests until you sell.
  Crops still grow, and wait on the field.

## 8. Events and weather

| Event | How often | Effect | What you do |
|---|---|---|---|
| Rain | A few times a day | Everything watered for 5 min | Nothing, enjoy |
| Sunny spell | Often | +25% growth | Plant now |
| Drought | Sometimes | Water dries 2× faster | Sprinklers/pivot earn their keep |
| Crows | Every few minutes, hand era | They peck a ripe tile | Click to shoo (a little coin reward) |
| Pests | Era 4+ | A field grows 30% slower | Pest Guard, or a sprayer pass |
| Storm | Rare | Unharvested ripe crops lose quality | Harvest fast; machines help |
| Harvest Festival | Weekly, site-wide | ×2 order rewards for a day | See §9 |

Events come from the save's seeded random numbers (like Ore Mining Inc.'s comets), so the server gets the same ones
when it replays.

## 9. Prestige, regions and the site-wide bits

**Sell the Farm** (after earning 1 billion coins): start over for **Heirloom Seeds** = ∛(coins earned ÷ 1
billion), the same shape as the Warp Jump. Every Heirloom Seed is +5% to everything, and they buy permanent things in
the **Heirloom shop**: start with workers, keep a machine, extra field, the prestige-only crops, better trait odds.

Every new farm is in a **region** you pick, each with one twist:

| Region | Twist |
|---|---|
| Green Valley | None (the first farm) |
| Dry Plains | Water dries 2× faster, grains sell ×1.5 |
| Rainy Coast | Rain all the time, but more pests |
| Cold North | Short growing season, greenhouses ×2 |
| Island Chain | Fields are small and scattered, fruit ×2 |
| Mars Colony | Late joke region: only greenhouses and hydroponics, everything ×10 |

A second, bigger prestige later (**Found a Co-op**?) can come once people reach it, like Big Crunch came after Warp
Jump.

**Site-wide** (optional, like Project Starbound):

- **Harvest Festival**: once a week everyone's orders fill a shared bar; reaching tiers gives everyone a reward.
- **Biggest Pumpkin** leaderboard for the week, next to the main one (coins earned / Heirloom Seeds).
- **Visit a friend's farm** (read-only view) and leave a "watered your crops" like that gives them a small boost once
  a day.

## 10. How it fits HB Hub (technical sketch)

- **Pages**: `src/games/<slug>/index.php` (English UI), `assets/js/<name>.js` + `assets/css/<name>.css`, rules in
  `assets/php/games/<name>/` and a Danish `rules.php` for the help docs.
- **Rules in two places, same numbers**: like Ore Mining Inc. and Tetris, the rules live in both the JS and the PHP,
  and the server replays the batched actions (every 30 s and on leave). To keep that sane:
  - Time is Unix milliseconds (the combo needs less than a second), money is whole numbers (or fixed-point), no `**` for roots.
  - Growth is computed from `plantedAt` + speed modifiers, never ticked.
  - Workers and machines are **rates** ("picks a ripe tile every 3 s on field X, lowest tile index first"), not
    pathfinding; the walking characters are drawn on top and don't matter to the rules.
  - One seeded random stream in the save for golden crops, quality rolls, traits and events.
- **Save**: JSON in a new `HBHub-FarmSaves` table (userId, save JSON, coins earned for the leaderboard, updatedAt),
  plus a `HBHub-FarmDevSaves` copy table from day one, since the dev site shares the live database.
- **Offline**: on load, the server fast-forwards from `updatedAt`. Crops grow at full speed. Workers and machines run at half
  (more with *Early Bird* workers) until their shift ends or the silo is full, so there's never more than 6 hours of work
  to replay. No cron needed.
- **Drawing**: a canvas for the fields (thousands of tiles in Era 4+ would be too many DOM nodes for the school PCs
  that struggled with Ore Mining Inc.), with a reduced-motion/low-power mode from the start.
- **2.5D and zoom**: angled (isometric) tiles and sprites on the same 2D canvas, so no 3D engine is needed. Drone view
  is the same scene zoomed out with simpler sprites. The view is client-only and doesn't affect the rules or the server
  replay.
- **Art**: drawn by us (CSS/SVG/canvas shapes, or emoji to begin with), so nothing to credit; anything third-party
  goes in `credits.php`.
- **Polling**: none needed except the site-wide festival bar, which can ride the existing nav poll.

**When it's built, these need updating** (CLAUDE.md rules): `schema.sql` + a migration, `privacy.php` (the new save
table: what's kept and for how long), `terms.php` (the game in the games list), a help page in `src/docs/` (Danish,
plus `pages.php`, `sitemap-pages.xml`, `llms.txt`), the games home tile, `docs/features/games.md`, and maybe the casino's
3-hour tasks ("harvest 300 crops").

## 11. Build order

Each phase is playable on its own, so it can go live on dev early and get feedback.

| Phase | Contents | Goal |
|---|---|---|
| **1. MVP** | Era 1-2 in 2.5D with the android and drone view, 12 crops with the overnight crop, golden crops, market selling, the hot crop of the day, the silo, saving and the server replay | Is the hand → sprinkler loop fun? |
| **2. Workers** | Era 3, wages and shifts, orders board and crates, soil health + the first fertilizers, quality | Does hiring feel like a big moment? |
| **3. Machines** | Era 4, the driver rule, hand-only crops, processing, events/weather | Do workers and machines lean on each other? |
| **4. Management** | Era 5-6, levels and traits, managers, greenhouses, seasons, the county map, achievements | Can a farm run itself in a satisfying way? |
| **5. Prestige** | Sell the Farm, Heirloom shop, regions, leaderboard | Is the second run faster and different? |
| **6. Social** | Harvest Festival, Biggest Pumpkin, farm visits, 3-hour task hooks | |

From phase 1, a **balance sim** (headless, logging line by line like the Ore Mining Inc. one) checks the era timings in §4,
and it's extended in every phase.

## 12. Open questions for the owner

1. **Name**: decided 17 Dec 2026, Growth out of hand.
2. **Pace**: is ~3-5 days to the first prestige right for the school crowd, or should the first one come in a day?
3. **Seasons**: a bonus only (as written), or real limits like "no strawberries in winter"?
4. **Chips**: should it touch the casino at all (3-hour tasks only, or never)? This plan keeps coins separate.
5. **Animals** (chickens for eggs and manure, cows for milk): a later expansion, or leave them out?
6. **Guest version**: a cut-down Era 1-2 at `/play` for people without an account?
7. **Android**: just the look and theme, or should it have its own upgrades (arms, battery, drone range)?
