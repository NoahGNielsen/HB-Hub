# 🌱 Farming game: draft plan

A draft from 15 Dec 2026. Nothing here is built yet, and every number is a first guess to tune with a sim later.

**Working title: Rootstock Farms** (other ideas: *Furrow & Co.*, *Greenacre Inc.*). It's an incremental/idle farming
game for HB Hub, built like Ore Mining Inc.: the game runs in the browser, the save lives on the server, and the
server replays the actions so the leaderboard can't be cheated.

---

## 1. The idea in one paragraph

You start with a 3×3 patch of dirt and your own two hands: you click to till, plant, water and harvest. Every coin
goes into making that work go away. First come **small tools and machines** (a sprinkler, a seed bag), then
**workers** who do the clicking for you, then **big machines** (tractors, combines) that do a whole field at once but
need a worker to drive them, then **better workers** (operators, foremen, managers) who run whole fields, then
**automation** (greenhouses, drones, robot harvesters). New **crops**, **fertilisers** and **processing** (mill,
press, bakery) open up along the way. At the end you **sell the farm** for Heirloom Seeds and start again in a new
region with permanent bonuses.

## 2. Why it should be addictive (the design pillars)

1. **Something to do or unlock every 30 seconds early on.** The first crops grow in 15-30 s, and the first upgrades
   cost a minute of work. The gaps get longer, but there's always a next goal on screen ("Next: Sprinkler, 72%").
2. **Each layer automates the one before, and the old layer stays useful.** Machines need operators, operators are
   workers, foremen boost workers, managers run fields. Nothing you bought turns into junk, it gets promoted.
3. **Zooming out.** The camera literally zooms out as you grow: one patch → a farm of fields → a county map of farms.
   You stop clicking tiles and start making decisions about fields. That "look how big it got" feeling is the hook.
4. **Short loops inside long loops.** Seconds: click ripe crops, catch golden crops. Minutes: orders, fertiliser,
   replanting. Hours: next machine, next crop, next field. Days: prestige.
5. **Small surprises.** Golden crops, weather, crows, a giant pumpkin, a worker levelling up and getting a trait.
6. **A reason to come back.** Crops keep growing while you're away, but the **silo** only holds so much, so a full silo
   says "come sell me". Orders and the daily market change too.

## 3. The core loop

```text
  plant ──► grow (real time) ──► harvest ──► sell / fill orders / process ──► coins
    ▲                                                                           │
    └──────────── buy seeds, fertiliser, land, machines, workers ◄─────────────┘
```

- **Plant**: choose a crop, pay its seed cost, put it on a tilled tile.
- **Grow**: real time, worked out from `plantedAt` timestamps (no ticking on the server, which suits our hosting:
  growth is computed lazily, like the other games' timers). Watering and fertiliser speed it up.
- **Harvest**: by hand at first, with a **combo**: harvesting ripe tiles quickly one after another builds up to ×2 coins
  (stops after 1.5 s without a harvest). It keeps the hand era fun and gives fast clickers a reward.
- **Sell**: to the market at today's price, or into an **order** for a bonus, or into a **processing** building for
  more value.

## 4. Progression: from hands to a farming empire

Every era is unlocked by the previous one and keeps its things working. Rough times are for an active player.

| Era | Rough time | What you get | What it automates |
|---|---|---|---|
| **1. By hand** | 0-10 min | 3×3 patch, hoe, watering can, the first 3 crops | Nothing, you do everything |
| **2. Small machines** | 10-45 min | Sprinklers, seed bag, wheelbarrow, compost bin, patch up to 6×6 | Watering, then planting a row at once |
| **3. Workers** | 45 min-3 h | Farmhands (each one a job: plant, water or pick), a bunkhouse, a second field | The clicking, one worker per job |
| **4. Big machines** | 3-8 h | Tractor, combine, irrigation pivot, crop sprayer; fields of 10×10 | Whole fields in one pass, **if** a worker drives |
| **5. Better workers** | 8-24 h | Operators, foremen, specialists, farm managers, worker levels and traits | Running a field without you: replant, fertilise, sell |
| **6. Automation** | 1-3 days | Greenhouses, drone fleet, robot harvesters, hydroponics, the county map | Machines without drivers, crops without seasons |
| **7. Agri-empire** | 3+ days | Vertical farms, a weather station, a research lab, exports | Whole farms; you set the plan, it runs |
| **Prestige: Sell the Farm** | ~3-5 days the first time | Heirloom Seeds, a new region | Everything resets except prestige stuff |

### Era 1: By hand

- Click a tile to **till**, again to **plant** (your chosen seed), click with the can to **water** (dry crops grow at
  half speed), click to **harvest** when it sparkles.
- Tool upgrades: **Better Hoe** (tills 2 tiles), **Big Watering Can** (waters a row of 3), **Gloves** (harvest
  combo grows faster).
- Goal on screen: "Earn 250 coins to buy your first Sprinkler".

### Era 2: Small machines

| Machine | Cost (first) | Does |
|---|---|---|
| Sprinkler | 250 | Waters the 3×3 around it every 20 s. Takes a tile |
| Seed Bag | 600 | Click-and-drag to plant a whole row |
| Wheelbarrow | 900 | Harvest a whole row by dragging |
| Compost Bin | 1,200 | Turns crop scraps (free, from every harvest) into Compost (see §6) |
| Hand Tiller | 2,000 | Tiles re-till themselves after a harvest |
| Patch expansion | 100 → ×1.6 each | +1 row/column, up to 6×6 |

Each machine can be bought several times, costing 15% more each (like Ore Mining Inc.'s buildings).

### Era 3: Workers

- **Farmhands** are hired at the **Bunkhouse** (it holds 3, more with upgrades). Each one gets a job on a field:
  **Planter**, **Waterer** or **Picker**, and does that job about once every 3 s.
- They have **wages**: a few coins a minute, paid from earnings. It's the game's first money sink and makes "is this
  worker worth it?" a real question. If you can't pay, they slow down (they never leave or go into debt).
- Workers are little characters that walk between tiles. **The walking is only for show**: the rules treat a worker
  as "N actions a minute on field X", which keeps the server replay simple (see §10).
- A second field opens (buy land for 10,000), so you can't hand-farm everything anymore: workers become a must.

### Era 4: Big machines

| Machine | Cost | Does | Needs |
|---|---|---|---|
| Tractor | 50,000 | Tills and plants a whole field in one pass (30 s) | An operator |
| Irrigation Pivot | 80,000 | Keeps a whole field watered | Nothing |
| Combine Harvester | 150,000 | Harvests a whole **grain** field (wheat, corn, beans) in one pass | An operator |
| Crop Sprayer | 200,000 | Spreads fertiliser on a whole field | An operator |
| Grain Silo | 100,000 | More storage, so offline growth doesn't stop | Nothing |

- **The operator rule** is the key twist: a big machine stands still without a worker on it. So hiring stays
  important even when machines take over, and the two layers lean on each other.
- **Some crops can't be machine-harvested** (strawberries, grapes, saffron, vanilla): they always need pickers. That
  gives a reason to keep a field run by people next to the machine fields.
- Fields grow to 10×10; the view zooms out and tiles get smaller. Clicking still works, but it's no longer the point.

### Era 5: Better workers

Workers earn **XP** from working and level up (1-10). Every few levels they roll a **trait**. This is where players
get attached to "their" workers.

| Worker | Unlocks | Does |
|---|---|---|
| Seasoned Hand | Level 5 farmhand | 1.5× speed |
| Operator | Training (5,000) | Drives machines 25% faster and never stalls them |
| Specialist | Training (20,000) | Picks hand-only crops 2× faster |
| Foreman | 500,000 | +25% speed to every worker on their field |
| Farm Manager | 2 million | Runs a field alone: replants the chosen crop, uses fertiliser, sells by your rule ("sell when price ≥ 90%") |
| Agronomist | 10 million | Plans crop rotation and soil care on all fields |

**Traits** (examples): *Green Thumb* (+10% gold-quality chance), *Early Bird* (works at full speed while you're
offline instead of half), *Strong Back* (+1 crop per harvest), *Mechanic* (machines they drive work 20% faster),
*Chatty* (−10% speed, +10% to everyone next to them).

### Era 6: Automation

- **Greenhouse** (a field type): no seasons, +30% growth, hand-only crops can be machine-picked in it.
- **Drone Fleet**: waters and sprays every field, no operator.
- **Robot Harvester**: a combine that drives itself and picks anything.
- **Hydroponics**: no soil, so no soil health to worry about, but it costs power (a new resource from solar panels).
- **County map**: you now own several **farms**, each with its own fields and a Farm Manager. The view is a map.

### Era 7: Agri-empire

- **Vertical Farm Tower** (stacked greenhouse floors), **Weather Station** (pick tomorrow's weather), **Research Lab**
  (a tech tree paid with Research Points from processed goods), **Export Dock** (big long contracts).
- This era is mostly about planning and optimising, plus the countdown to prestige.

## 5. Crops

Crops unlock by **total coins earned** or by era. Values are per crop; most tiles give 1, some more.

| Crop | Unlock | Seed | Grows | Sells | Special |
|---|---|---|---|---|---|
| Radish | Start | 1 | 15 s | 3 | Fastest crop, great for combos |
| Wheat | Start | 3 | 30 s | 8 | Grain (combine); millable into flour |
| Carrot | Start | 5 | 45 s | 14 | |
| Potato | 500 earned | 10 | 1 min | 9 ×(2-4) | Several per tile |
| Clover | 1,000 earned | 2 | 40 s | 2 | Restores soil health (+20) |
| Corn | 2,500 earned | 25 | 2 min | 60 | Grain; popcorn later |
| Tomato | 5,000 earned | 40 | 2 min | 35 | **Regrows** every 1 min, 5 times |
| Sunflower | 10,000 earned | 100 | 4 min | 120 | +10% growth to the 8 tiles around it (bees) |
| Strawberry | Era 3 | 80 | 3 min | 70 | Regrows every 90 s; **hand-only** |
| Pumpkin | Era 3 | 150 | 6 min | 400 | A full 3×3 of pumpkins can merge into a **Giant Pumpkin** (5% chance, ×15) |
| Beans | Era 4 | 30 | 2 min | 50 | Grain; restores soil (+10) |
| Grapes | Era 4 | 500 | 10 min | 300 | Regrows; **hand-only**; pressed into juice |
| Coffee | Era 5 | 2,000 | 20 min | 1,800 | Roasted later |
| Cacao | Era 5 | 5,000 | 30 min | 4,500 | Chocolate later |
| Vanilla | Era 6 | 20,000 | 1 h | 25,000 | **Hand-only**, greenhouse only |
| Saffron | Era 6 | 50,000 | 2 h | 80,000 | **Hand-only**, very hungry for soil |
| Moonmelon | Prestige shop | 1 Heirloom | 3 h | huge | Only grows at night (real clock) |
| Crystal Corn | Prestige shop | 3 Heirloom | 4 h | huge | Can't be sold raw, only processed |

Extra crop mechanics:

- **Quality**: every harvest rolls **Normal / Silver (×1.25) / Gold (×1.5) / Prize (×3)**. Fertiliser, worker
  traits and soil health raise the odds.
- **Seasons** (a real-time cycle, each season 30 min): each crop has a home season and grows +50% faster in it. It's
  a bonus, never a ban, so nobody is ever stuck. Greenhouses ignore seasons.
- **Golden crops**: now and then a ripe tile turns golden. Click it within 10 s for ×25 that crop, or a short buff
  (×7 growth for 30 s, ×2 sell price for a minute). The Ore Mining Inc. Golden Comet idea, in a field.
- **Crop collection book**: every crop at every quality is a sticker to collect, with small permanent bonuses for a
  full row.

## 6. Soil and fertiliser

**Soil health** (0-100%, per field) is the resource that makes fertiliser matter:

- Every harvest takes some soil health (hungry crops take more). Below 50%, growth and yield drop.
- Planting the **same crop again and again** takes more. **Crop rotation** (a different crop than last time) takes
  less and gives +10% yield. Clover and beans give soil back. A field left empty recovers slowly.

**Fertilisers** (one per tile per planting, put on by hand, then by the Crop Sprayer, then by the Agronomist):

| Fertiliser | Unlock | How you get it | Effect |
|---|---|---|---|
| Compost | Compost Bin | Free from crop scraps, slow | +15 soil health |
| Basic Fertiliser | Era 2 | Shop | −20% grow time |
| Bone Meal | Era 3 | Shop | +1 crop per harvest |
| Quality Feed | Era 4 | Shop | Double the chance of Gold and Prize |
| Growth Serum | Era 5 | Research Lab | −50% grow time |
| Pest Guard | Era 4 | Shop | No pest events on that tile |
| Super-Gro | Era 6 | Research Lab | All of the above at once, pricey |

Fertiliser is the second money sink, and choosing which one to use on which crop is a real decision. Later, managers
make it for you once you've set their rules.

## 7. Selling, orders and processing

- **Market prices move.** Every crop has a price that drops a little each time you sell a lot of it (saturation) and
  climbs back over a few minutes. That pushes players to grow several crops instead of spamming the best one.
- **Hot crop of the day**: one crop sells at ×2 today (same for everyone on the site, from the date).
- **Orders board** (Era 2+): 3 orders at a time, e.g. "40 carrots and 20 potatoes in 10 min → 1.8× + 50 coins".
  Finishing one fills a bar toward a **crate** (a random reward: fertiliser, a rare seed, a worker with a trait).
- **Processing** (Era 4+): buildings that turn crops into goods worth more, with a timer:
  Mill (wheat → flour), Press (grapes → juice, apples later), Bakery (flour → bread), Jam Kitchen (strawberries → jam),
  Popper (corn → popcorn), Roaster (coffee), Chocolatier (cacao). Goods give **Research Points** for the lab.
- **Silo**: everything harvested goes into the silo first. A full silo stops harvests (and offline growth) until you
  sell, which is the soft reason to come back.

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

**Sell the Farm** (after earning, say, 1 billion coins): start over for **Heirloom Seeds** = ∛(coins earned ÷ 1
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
  - Time is whole seconds, money is whole numbers (or fixed-point), no `**` for roots.
  - Growth is computed from `plantedAt` + speed modifiers, never ticked.
  - Workers and machines are **rates** ("picks a ripe tile every 3 s on field X, lowest tile index first"), not
    pathfinding; the walking characters are drawn on top and don't matter to the rules.
  - One seeded random stream in the save for golden crops, quality rolls, traits and events.
- **Save**: JSON in a new `HBHub-FarmSaves` table (userId, save JSON, coins earned for the leaderboard, updatedAt),
  plus a `HBHub-FarmDevSaves` copy table from day one, since the dev site shares the live database.
- **Offline**: on load, the server fast-forwards from `updatedAt` at reduced speed (50%, more with *Early Bird*
  workers and upgrades), capped by silo space. No cron needed.
- **Drawing**: a canvas for the fields (thousands of tiles in Era 4+ would be too many DOM nodes for the school PCs
  that struggled with Ore Mining Inc.), with a reduced-motion/low-power mode from the start.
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
| **1. MVP** | Era 1-2, the first 6 crops, market selling, the silo, saving, offline growth | Is the hand → sprinkler loop fun? |
| **2. Workers** | Era 3, wages, orders board and crates, soil health + the first fertilisers, quality | Does hiring feel like a big moment? |
| **3. Machines** | Era 4, the operator rule, hand-only crops, processing, events/weather, golden crops | Do workers and machines lean on each other? |
| **4. Management** | Era 5-6, levels and traits, managers, greenhouses, seasons, the county map, achievements | Can a farm run itself in a satisfying way? |
| **5. Prestige** | Sell the Farm, Heirloom shop, regions, leaderboard, server replay hardening | Is the second run faster and different? |
| **6. Social** | Harvest Festival, Biggest Pumpkin, farm visits, 3-hour task hooks | |

Before phase 5, a **balance sim** (headless, logging line by line like the Ore Mining Inc. one) should check the
era timings in §4.

## 12. Open questions for the owner

1. **Name**: Rootstock Farms, or something else?
2. **Pace**: is ~3-5 days to the first prestige right for the school crowd, or should the first one come in a day?
3. **Seasons**: a bonus only (as written), or real limits like "no strawberries in winter"?
4. **Chips**: should it touch the casino at all (3-hour tasks only, or never)? This plan keeps coins separate.
5. **Animals** (chickens for eggs and manure, cows for milk): a later expansion, or leave them out?
6. **Guest version**: a cut-down Era 1-2 at `/play` for people without an account?
