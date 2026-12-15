# Ore Mining Inc. tools

Not uploaded (outside `src/`). Needs Docker Desktop (for `php:8.4-cli`, since PHP isn't installed here). Node too, but
`./node.sh <script> ...` runs it in `node:22-alpine` when it isn't installed, and `parity.sh` uses that.

- `config.sh`: writes `config.json`, the real `hbHubMinerConfig()` from `miner.php` (the page's `data-config`).
- `rules.mjs`: loads the real rules part of `spaceOreMiner.js` (from the top of the IIFE to `// ----- Numbers and
  words`) into Node with that config. New `CONFIG` keys and `SALT_*` constants need nothing here.
- `parity.sh [fixture]`: plays the saves in `fixtures/` (made by `node makeFixtures.mjs`) through `miner.php` and through
  `spaceOreMiner.js`, and checks that both end with exactly the same game, and that every game read back from what
  `hbHubMinerEncode()` stores is the same game. Run it after every rule change.
  A fixture with a `patch` (`{"HBHUB_MINER_PLANETS": {...}}`) is played on a copy of `miner.php` with those entries
  added to its constants, in a PHP process of its own, and the page's rules get that copy's config: `newPlanet` adds a
  planet that's only in the test (Testia) and shows it gets boreholes with no code for it.
- `sim/`: balance sims on the real rules. They write every line to their log as they go.

A new planet only needs its data in HBHUB_MINER_PLANETS; boreholes, the scene and the sim pick it up. (Its drawing in
`index.php`, a `data-mw-globe` group, and its `MW_INSIDE` entry in the script are the page's part of that data; the
boreholes' rigs and shafts are made by the script for every globe.)

## The Milky Way's sims (sim/)

- `node sim/milky.mjs <name> '{"ore":125,"days":120}'` plays the Milky Way with the real rules (a greedy buyer, 3 hours a
  day in 2 sessions, 3 clicks a second) and logs every unlock, landmark and day to `sim/<name>.log` as it goes.
  `"set": {"drill.rig.unlock": 500, "treeCost": 300}` tries other numbers without changing the game. `KNOW base b
  level n` lines say when Human Knowledge passed each power of 10, 5, 3 and 2 (the Knowledge Levels' pacing; the
  game's own base is `knowledgeBase`, which `set` can change too, like `knowledgeDig`). `"crunches"` and `"warps"` set
  the main game's all-time counts for their Milky Way bonuses (`milkyCrunchStep`, `milkyCrunchCapAt`, `milkyWarpStep`,
  `milkyWarpCapAt` through `set`). `"after"` is what happens at Earth's centre: `"stop"` (the default) ends the run,
  `"active"` goes on with boreholes while clicking and buying, `"background"` with the drills alone (a player who has
  moved on to the Moon). Both log `HOLE n` for each borehole, a `HOLES day` line a day (the bonus, Human Knowledge an
  hour) and `BONUS` 30 and 90 days after the centre. `"moon"` flies to the Moon: the clicks, buys and abilities go
  there (Earth's drills keep digging holes in the background), with `MOON open`, `MOON first drill`, `MOON full tree`,
  `MOON centre` and a `MOON:` line a day (depth, Selenology, drills, nodes, electrons, Low Gravity Leaps), and the run
  ends at the Moon's centre. `"dump": true` writes the game at Earth's centre to `sim/<name>.centre.json` (gitignored),
  and `"from": "<name>"` starts from that file instead of from the start, so Moon numbers can be tried in seconds.
  `sh sim/runmoon.sh <name> <ore>` does all three for one player: Earth with a dump, then the Moon and Earth's
  holes clicking from it (`sim/c3-`, `moon3-` and `holes3-<name>.log`). `"mars"` is the same for Mars (`MARS ...`
  lines), and with `"dump": true` a `"moon"` or `"mars"` run writes its dump at that planet's centre instead, for the
  next planet's run. A Mars run also logs `STORMS`: the share of the time a dust storm stopped Mars's drills, without
  and with Dust Shield, which it uses in a storm or when leaving with one due before it would run out.
  `sh sim/runmars.sh <name> <ore> ['{set}'] [until]` plays the Moon from `c3-<name>`'s dump with a dump at its centre (once:
  `sim/moonm-<name>`; delete that file after a rule change), then Mars from it with a dump at Mars's centre
  (`sim/mars-<name>.log`, the `set` only for Mars), then `"all"` from that (`sim/holes-<name>.log`, going on to day
  `until` if that's later than the atom and the caps).
  Every run that goes on past a centre starts a borehole on every planet that's done, logs each (`HOLE <planet> n`)
  and `CAP` when the holes that count (each planet's up to its `boreholeCap`) fill every planet's cap, `SOFT` at days
  30, 60 and 90 (the holes past the caps and their optional bonus), and ends with `HOLES at the end`. `"after": "all"` goes on
  from the last planet's centre with holes everywhere, clicks on the newest planet, and a player who saves each
  currency for the atom's electrons first (`ATOM ...` as each is learned; the planets whose currency an electron still
  needs buy nothing else meanwhile), with an `EARN` line a day: what each currency earned that day. It ends once the
  atom is complete and the cap reached.
  `set` takes any dotted path in `CONFIG`, e.g. `"drillAbilities.lowGravityLeap.km": 3`. The buyer takes a cap node
  only once the drill is at its cap, except on the way to Master: once a drill's tree misses only Drill Yard, Teamwork
  and the ability, those and Master are one buy, valued by what they give together (as a player would, since Drill Yard
  opens at 50 owned). Until 13 Dec 2026 it bought Drill Yard only at the cap, so Master came weeks late and every
  Milky Way number before that date was about four times too slow.
- `node sim/tune.mjs <name> <rounds> '{"km":0.005,...}'` searches for the drill and tree prices that hit the pacing
  targets (written at its top), logging every point tried to `sim/tune-<name>.log`. `sim/search.mjs` is a cruder random
  search over the same knobs.

## Earth (13 Dec 2026, the corrected buyer)

`milky.mjs` with `"dump": true` (`sim/c3-<player>.log`), 3 hours a day in 2 sessions; a top player is `"ore":125`, a
mid one 60, a new one 10. Earth's centre, where Core Sample's lump takes everyone to Knowledge Level 9 and the Moon
opens: day 6 (top), 8.5 (mid) and 12.5 (new). The old buyer said 27.5, 38.5 and 56.

## Boreholes (13 Dec 2026, the corrected buyer)

`"after": "active"` and `"background"` from those dumps, 200 days (`sim/holes3-*`, `sim/holesbg3-*`). Hours for that
hole (the days after the centre in brackets), the old buyer's numbers under the table:

| Player | Hole 2 | Hole 5 | Hole 10 | Cap (25), days after the centre | Bonus 30 days after the centre | 90 days after |
|---|---|---|---|---|---|---|
| Top, clicking | 36 h (1.5) | 35 h (5) | 24 h (10) | 19.5 | 45 holes, +125% | +125% (165 holes) |
| Mid, clicking | 36 h (1.5) | 36 h (6) | 25 h (13) | 28.5 | 26, +125% | +125% (106) |
| New, clicking | 60 h (2.5) | 59 h (9.5) | 47 h (19) | 40.5 | 17, +85% | +125% (66) |
| Top, drills alone | 252 h (10.5) | 204 h (37.5) | 168 h (75.5) | 163 | 4, +20% | 12, +60% |
| Mid, drills alone | 348 h (14.5) | 288 h (52.5) | 240 h (106) | - | 3, +15% | 8, +40% |
| New, drills alone | 505 h (21) | 420 h (76.5) | 348 h (154) | - | 2, +10% | 5, +25% |

The old buyer had: top clicking holes 2/5/10 at 120 h (5 days)/36 h (14)/24 h (20) and the cap at 32.5 days, mid 45,
new 65; drills alone 1 hole (+5%) at 30 days and 2-3 (+10-15%) at 90. Human Knowledge an hour from holes, clicking:
3.6e7 for a top player once the bonus is capped (the same as before), 2.0e7 mid and 1.3e7-1.7e7 new; drills alone 8e6
(5e5 before).

## The Moon (13 Dec 2026)

`milky.mjs` with `"dump": true` to Earth's centre, then `"after": "moon"` from that dump; 3 hours a day in 2 sessions,
a top player `"ore":125`, mid 60, new 10. Low Gravity Leap at 2 km once an hour (1 km every 10 minutes made it 30-40%
of the depth, too much):

With the corrected buyer (`sim/moon3-*`):

| Player | Earth's centre (the Moon opens) | Level 10 | Level 11 | Full Moon tree | The Moon's centre (level 12) | Leaps |
|---|---|---|---|---|---|---|
| Top | day 6 | day 11 (188 km) | day 12.5 (1,504 km) | day 12.5 | day 12.6, 157 h after Earth's | 28, 56 km (3%) |
| Mid | day 8.5 | day 15.5 (201 km) | day 17 (1,486 km) | day 17 | day 18, 216 h after | 35, 70 km (4%) |
| New | day 12.5 | day 21 (191 km) | day 23.5 (1,488 km) | day 23.5 | day 24.5, 276 h after | 46, 92 km (5%) |

The old buyer had the Moon's centre 32, 41.5 and 54.5 days after Earth's and never a full Moon tree (13 of 16 nodes:
no Drill Yard, so no Teamwork or Master). Now every tree is full 1.4 h (top) to 23 h before the centre, which is the
aim: the Moon's drills have nothing to dig after it, and nothing can be bought on a planet once its centre is reached.
The first drill is bought within a minute (the scoop costs 5,000 Selenology, and the first clicks pay it). Human
Knowledge an hour from the Moon, on average and without the centre's 950 billion: 8.0e8 (top), 5.8e8 (mid) and 4.6e8
(new), against 1.6e7, 1.2e7 and 8e6 from Earth's holes clicking over the same first 12 days (old: 6e7-2.6e8 against
3.6e7). Only the second day is close, while the Moon's first drills are bought. All three earn about 1.26e11 Selenology
and end at 1.08e12 Human Knowledge, level 12 (the centre's lump does it), where Mars opens.

## Mars (13 Dec 2026)

`sh sim/runmars.sh top 125`, `mid 60` and `new 10` (the Moon again from Earth's centre, then Mars from the Moon's):

| Player | The Moon's centre (Mars opens, level 12) | Level 13 | Level 14 | Full Mars tree | Mars's centre | Storms, without / with Dust Shield |
|---|---|---|---|---|---|---|
| Top | day 12.6 | day 17.5 (179 km) | day 18 (1,334 km) | day 18.1 | day 18.5, 6 days after the Moon's | 10.9% / 8.0% (11 shields) |
| Mid | day 18 | day 24.5 (179 km) | day 25.5 (1,366 km) | day 25.5 | day 26, 8 days after | 11.1% / 8.4% (14) |
| New | day 24.5 | day 34 (173 km) | day 35 (1,327 km) | day 35 | day 36, 11.5 days after | 11.1% / 9.3% (17) |

The same pace as the Moon, though Mars is twice as deep: Knowledge Level 12, the Moon's Masters and Earth's boreholes
make up for it. Every Mars tree is full 11 (top) to 23 hours (new) before the centre, and the first drill is bought
within a minute. Like the Moon, the crust takes the longest (3 days for a top player to 50 km, while the drills and
their trees are bought), and the rest goes in about 2. Human Knowledge an hour from Mars: 1.6e9 (new) to 5.2e9 (top) on
its first day and 1.2e12 to 2.3e12 on average, against the Moon's 4.6e8 to 8e8, so moving on clearly wins from the
first day. All three earn about 3.07e14 Areology and end at level 14. The sim only buys the digging electrons; all 18
of Mars's electrons cost about 8.2e13 Areology (a quarter of it) and 3.6e8 Geology, about what Earth's boreholes make
in the background while Mars is dug (they were first priced at more Areology than a player ever digs, as Mars's
currency, like the Moon's, stops coming at the centre).

## Boreholes on every planet (14 Dec 2026)

Each planet's currency stops at its centre unless it can be dug again, and the atom's electrons cost a planet's own
currency and Geology, so a player who reached a centre with electrons left could get stuck. Now every planet with
layers has boreholes, sharing one cap of 25. `sh sim/runmars.sh top 125`, `mid 60` and `new 10` again:

| Player | The Moon's centre | Mars's centre | The whole atom (28 electrons) | 25 holes (the cap) | Holes then: Earth / Moon / Mars |
|---|---|---|---|---|---|
| Top | day 12.6 | day 18 (was 18.5) | day 20.5 | day 22.5 | 4 / 7 / 14 |
| Mid | day 18 | day 25 (was 26) | day 28.5 | day 31 | 4 / 7 / 14 |
| New | day 24.5 | day 35.5 (was 36) | day 40 | day 43.5 | 4 / 7 / 14 |

Mars comes half a day to a day sooner, as the Moon's drills dig Moon holes (3 by Mars's centre) while Mars is dug.
Every currency earned something on every day after Mars's centre (the `EARN` lines), so every electron can always be
paid for: all 28 are learned 2.5 to 4.5 days after Mars's centre, saving for them first. The cap comes 2 to 3.5 days
after that, mostly from Mars, whose fast drills dig a hole in about 8 hours. Before, with Earth's holes alone, it would
have taken months (about one every 5 days).

## A cap per planet and the optional bonus (14 Dec 2026)

With one shared cap, a player could fill it with Mars alone (14 of the 25 holes, Earth only 4). Now each planet has its
own cap in its data (`boreholeCap`: Earth 5, the Moon 8, Mars 12; `HBHUB_MINER_BOREHOLE_CAP`, 5, for a planet without
one), so the full +125% needs holes on all three. Holes past a cap give an optional extra: the first +2.5%, each next
90% of the one before, never +25% in all (`HBHUB_MINER_BOREHOLE_SOFT`, `_SOFT_RATIO`). `sh sim/runmars.sh top 125 '{}' 90`,
`mid 60` and `new 10` the same way (Mars's centre is the same days, 18 / 25 / 35.5, and the atom 20.5 / 28.5 / 40):

| Player | 25 holes that count, before | after | Earth / Moon / Mars then, before | after (all of them) |
|---|---|---|---|---|
| Top | day 22.5 | day 24 | 4 / 7 / 14 | 5 / 9 / 22 |
| Mid | day 31 | day 32.5 | 4 / 7 / 14 | 5 / 8 / 20 |
| New | day 43.5 | day 46.5 | 4 / 7 / 14 | 5 / 9 / 20 |

Earth's fifth hole is what everyone waits for (Earth's holes take about 5 days each), 1.5 to 3 days after the shared
cap came before. The optional bonus for a top player: +17.2% at the caps (day 24, 11 holes past them), +24.96% at
day 30 (60 holes past) and a hair under +25% at days 60 (320) and 90 (580); before, there was none. Each planet reached 5 / 8 / 12 holes on the same days as before; only the bonus changed. It reaches +20%
half a day after the caps and +24.5% three days after (a mid player days 34 and 37.5, a new one 48.5 and 53), because
Mars's drills, with the whole atom, finish a hole in under an hour by then. So it's a short-lived bonus, not a goal: a
smaller step (`_SOFT_RATIO` nearer 1) would only make it last a few more days.

## The Anomalies' sims (sim/)

- `./node.sh sim/anomaly.mjs <name> '{"anomaly":"gauntlet","engineStage":14,"hours":2,"sessions":2,"cps":3,"comets":1}'`
  plays one Anomaly from `anomalyStart` with the real rules and logs every buy, Warp Jump and day to `sim/<name>.log`.
  The player comes in with what really carries into a Tier III Anomaly: the Engine's stage (`engineStage`), the Milky
  Way and the cleared rewards (`"cleared":["gauntlet"]`). It's online `hours` a day in `sessions`, away the rest (at
  the away rate), buys whatever pays back fastest, clicks `cps` times a second, catches the share `comets` of comets
  while online, and Warp Jumps when it reaches each Dark Matter in `warpAt`. `marks` logs when the run's stat passes
  each number (and 85% of it, for The Gauntlet's lower goals); `set` changes `CONFIG` by path, as in `milky.mjs`.
- `./node.sh sim/calibrate.mjs <name> '{"target":353,"calibrate":{...},"then":{...},"want":225}'` finds the hours a day
  that make the `calibrate` run take `target` hours (the owner's real Gauntlet took 353), then plays `then` (Iron
  Universe) with that player and logs the goal that takes `want` hours, the round goals between 200 and 250 h with and
  without The Gauntlet's −15%, and how long the goal in the game takes now (`sim/calibrate-<name>.log`, ending in a
  `RESULT` line). 12 Dec 2026: this gave Iron Universe 2e23 for a day (Engine stage 14, a Warp Jump at every Dark
  Matter, 2.3 h a day: 205 h), but real play turned out far slower (below), so the goal went back to 1e21, and on
  14 Dec 2026 down to 3e20.
- `ironRuns.sql` is a read-only query for phpMyAdmin: every Iron Universe run on the live database (finished, in
  progress or saved), with its hours, runOre, goal, Engine stage, clicks and comets. The sim's day lines carry clicks
  and comets too, so a real run can be matched. 12 Dec 2026: the three real runs were 4-40 times slower than the
  Gauntlet-calibrated players. Fitted on their ore, they're online 6-14 minutes a day (`"hours":0.095-0.23`).
- `"prestige":true` makes the Anomaly sim's player Warp Jump once a jump gives `warpRatio` (1) times the Dark Matter
  earned, Big Crunch on the same rule (`crunchRatio`, only where the goal counts Antimatter) and buy Dark Matter and
  Antimatter upgrades cheapest first, for Hands Only and Naked Singularity. `sim/grid.sh` plays the three Tier III
  Anomalies at 0.1-2 hours a day with the fitted player (the sim's online time 0.79 of the real one, 0.77 clicks a
  second, Engine 14; Hands Only at 3 clicks a second too) into `sim/grid-*.log`.

## Anomaly levels (14 Dec 2026)

Tier I and II Anomalies (stacks and the weekly one too) have levels: level L's goal is level 1's × 1000^(L−1)
(`HBHUB_MINER_ANOMALY_LEVEL_GOAL`), and it gives the parts × (1 + 0.25 × (L−1)). The basis, from real saves:

- `anomalySaves.sql` is a read-only query for phpMyAdmin: the saves with 250+ Strange Matter earned (Tier I open),
  with no names or user ids. Its JSON export goes in `sim/saves/` (gitignored).
- `./node.sh sim/levels.mjs <name> '{"who":"top","anomalies":["deadHands"],"step":15}'` plays each Tier I/II
  Anomaly level by level from a save (`who`: top, mid, new or a place), online the whole time at 3 clicks a second,
  until a level isn't done in `maxHours` (12), and logs each level's hours and parts an hour, the wall (the last level
  done) and the sources to compare with. `"weekly"` in `anomalies` plays the save's week's weekly Anomaly at the
  level the game gives it, from the walls in `walls` (`{"entropy":9,...}`). `set` changes `CONFIG`
  (`{"anomalyLevelGoal":100}`). Run one per Anomaly: on 12 cores 22 at once took about 5 hours. `sim/anomaly.mjs`
  takes `start` (a save), `mods`, `level` and `maxHours` for it.

**The walls at ×1000** on 14 Dec 2026 (the top save: 14,006 Strange Matter, the middle one of 27: 3,690, the newest
in Tier I: 267). Hours for the last level done; the next one wasn't done in 12 h. No level was done in under a minute
(skipped): the top player's level 1 takes about 1.5 minutes in the sim, levels 1-6 under 10 minutes each, and after
that each level takes 2-3 times as long as the one before.

| Anomaly | Top: wall | Top: hours | Top: parts/h | Mid: wall | Mid: hours | Mid: parts/h |
|---|---|---|---|---|---|---|
| Dead Hands | 10 | 9.0 (level 9: 2.0) | 9 | 4 | 3.9 | 11 |
| Dark Sky | 9 | 2.7 | 27 | 3 | 1.1 | 33 |
| Inflation | 9 | 2.0 | 38 | 4 | 4.2 | 10 |
| Bare Metal | 9 | 3.1 | 24 | 4 | 10.3 | 4 |
| Entropy | 9 | 4.2 | 71 | 3 | 2.2 | 67 |
| Minimalist | 9 | 9.5 | 32 | 3 | 2.2 | 67 |
| One Track | 8 | 3.4 | 80 | 2 | 1.6 | 78 |
| Speed of Light | 9 | 1.6 (its own 2 h ends the next) | 191 | 3 | 0.9 | 169 |
| Unstable Vacuum | 5 | 0.06 (a cliff: its buildings go) | - | 1 | 0.04 | - |
| Weekly (Entropy + Minimalist + One Track) | 7 | 1.2 | - | 2 | 2.6 | - |

The new player finishes no Tier I level 1 in 12 h, so levels don't touch them yet.

**The multiplier hardly moves the wall's hours**: the top player's Dead Hands reached a level of about 2.0 h at ×100
(level 13), ×1000 (level 9) and ×10,000 (level 7). Near the wall the game grows so fast that the goal hardly matters;
the multiplier only sets how many quick levels (and first-time parts) come before it. ×1000 is the middle.

**Parts**: at the wall 10-80 an hour (Speed of Light 170-190), less than repeating level 1 at 25% already gives today
(the top player 130-460 an hour, the mid one 25-110: worth a look of its own). Shifts give 75-95 a day, ore donations
5 a day, Strange Matter donations a part per 10 (the top player earns about 1 an hour). The new income is the
first-time parts on the way up: about 8,800 once for the top player (most in the first 10 hours of play), 1,900 for
the mid one, against Engine stages of 40,000-60,000 now.

**The weekly one's level**: first the highest level of its Anomalies (alone or in a stack); at the top player's 9 and
the mid one's 3 it wasn't done in 12 h, as a stack of three is far harder than any of them alone. Their real weekly
walls were 7 (1.2 h; 8 not in 12 h) and 2 (2.6 h), so it's now one below the lowest level of its Anomalies, each alone
(the top player: 9, 9 and 8, so 7; the mid one: 3, 3 and 2, so 1, 0.5 h).

## Big Bounce (15 Dec 2026)

- `./node.sh sim/bounce.mjs <name> '{"pick":"top","bounces":8,"days":150,"tree":true}'` plays a save from
  `sim/saves/` bounce after bounce on the real rules (4 h a day in 2 sessions, away the rest), buying the tree's nodes
  cheapest first after each bounce (`tree: false`: only the free ones). `fresh: true` starts it from nothing; `set`
  changes CONFIG keys (`{"bounceBonus": 1e6}`). BOUNCE lines as it goes, RESULT at the end. Days are calendar days.

**The goal, 1e130 runOre.** With the softcap, 30 days of play flattened at about 1e130-1e145 (the top save 5.3e144, a
mid one 1.7e129), so 1.8e308 is out of reach and the goal sits where a mid player gets in about 10 days.

**The bonus, x1e5 a bounce up to 5** (tuned on the scratch version of this sim, Strange Memory and Muscle Memory free
from the first; the top and mid saves are already past the goal, so their first bounce is at once):

| Bonus | Top, 2nd | Top, 3rd | Mid, 2nd | Mid, 3rd |
|---|---|---|---|---|
| x1e5 | 8.5-10 days | 5-5.6 days | 25.5-29.6 days | 11-12.5 days |
| x1e10 | 3.6-4 days | 2 days | 10.6-11.5 days | 3.5-4 days |
| x1e20 | 2 days | 1 h | 2.5 days | 0.5 days |

x1e5 gives the 1-2 weeks asked for the top player. The tree barely changes the times (within the bot's noise): the
bonus and Strange Memory carry them. Top's bounces 4-8 with x1e5: 2.9, 1.5, 1.9, 1.5, 1.0 days, so they get faster
after the bonus stops, not slower (the softcap's +500 and the kept Strange Matter). **Points** (100 x 14 days / time, at
least 7 days): top 100, 164, 200; mid 100, 47-54, 112-127, so two bounces buy about half the tree (570) for top and a
quarter for mid.

**30 bounces, top, x1e5** (`t30-top`): 6.6, 2.5, 2.0, 1.5, 1.5 days, then 0.6-1.5 (mostly 1.0) up to 30, so no spiral.
The Strange Matter earned settles at about 5,800 a cycle (a tenth kept, the rest earned again), under the softcap from
bounce 2 on (6,000, then +500 each), so the softcap's growth does nothing there. Bounce Points pile up (8,045 after 29
against 570 for the tree) until Echoes gives them a use. About 1 day is partly the bot's 2 sessions a day.

**Goals 1e110, 1e120, 1e130 (15 Dec 2026, `HBHUB_MINER_BOUNCE_GOALS`; `goals` in the sim tries others).** Lower at first
for players starting out. Days per bounce from the 2nd, with 1e130 for all, then with these goals:

| | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
|---|---|---|---|---|---|---|---|
| Top, 1e130 | 6.6 | 2.5 | 2.0 | 1.5 | 1.5 | 1.1 | 1.0 |
| Top, goals | 3.1 | 2.5 | 2.0 | 2.0 | 1.0 | 1.0 | 1.5 |
| Mid, 1e130 | 25.5 | 11 | 5.5 | 2.6 | 2.4 | 2.0 | 1.6 |
| Mid, goals | 12.1 | 7.5 | 4.4 | 2.5 | 1.5 | 2.0 | 2.5 |

From nothing (mid save, `fresh`) the first bounce wasn't simmed through (the runs died with the PC at day 59, at 2e24
run ore); an older run (no goals option) had a best run of 8e107 at day 149, so 1e110 comes at about day 150-160.

## Iron Universe's goal: 3e20 (14 Dec 2026; 1e21 from 12 Dec)

The basis, to look at again once more runs have finished (`ironRuns.sql` for the real runs, `sim/grid.sh` for the grid).

**14 Dec 2026: down to 3e20.** Two days on, the two longest real runs were at 921 h (the owner's, saved) and 341 h
(Player A's, active), and neither had finished: both far past the 200-250 h aim. 3e20 is the idle limit from the grid
below (the goal that keeps players online 0.1-0.25 h a day near 500 h: 1,045 h and 480 h, against 1,296 and 612 at
1e21). An active player (1-2 h a day) now takes 72-156 h, under Hands Only and Naked Singularity, which the 12 Dec choice
already didn't meet at 1e21; the idle players were the bigger problem. Goals only ever go down, so every run in progress
or saved gets 3e20 at its next check, and one already past it (the owner's, at 1.41e20 on 12 Dec, isn't) finishes then.

**The real runs** on the live database on 12 Dec 2026. None had finished. Hours are from the run's start to its last
save; a saved run's clock goes on, and it catches up as time away when it's resumed.

| Player | State | Hours | runOre | Engine stage | Clicks | Comets | Upgrades | Fitted online a day |
|---|---|---|---|---|---|---|---|---|
| Player A | active | 341 | 6.58e19 | 13 | 29,107 | 267 | 102 | 0.23 h (sim) |
| The owner | saved | 866 | 1.41e20 | 14 | 12,255 | 282 | 111 | 0.095 h (sim) |
| Player B | saved | 167 | 4.5e16 | 10 | 4,782 | 181 | 87 | 0.20 h (sim) |

Fitted: the sim's online hours a day that give the real runOre at the real hours, clicking at the real rate (0.77,
1.9 and 0.47 a second). With online time set from the comets instead, the sim's comets and clicks matched the real ones
but it made its ore 1.3-1.7 times as fast, so the sim's online time is 0.79 of a real player's (the owner and Player A both).
The four Gauntlet-calibrated players (1.2-3.7 h a day, 3 clicks a second) were 4-40 times faster than these runs.

**The grid**: hours to finish with the fitted player (the sim's online time 0.79 of the real one, 0.77 clicks a second,
Engine stage 14), without The Gauntlet's −15%. "never": not done in 75 days (1,800 h).

| Online a day | IU 2e18 | IU 1e19 | IU 5e19 | IU 1e20 | **IU 3e20** | IU 1e21 | IU 1e22 | IU 3e22 | IU 1e23 | Hands Only (0.77 cps) | Hands Only (3 cps) | Naked Singularity |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 0.1 h | 432 | 576 | 814 | 924 | **1,045** | 1,296 | never | never | never | never | never | never |
| 0.25 h | 225 | 300 | 336 | 348 | **480** | 612 | 1,032 | 1,344 | never | never | 684 | 1,200 |
| 0.5 h | 132 | 156 | 240 | 264 | **300** | 333 | 468 | 672 | 948 | 1,104 | 468 | 792 |
| 1 h | 84 | 96 | 108 | 132 | **156** | 168 | 288 | 396 | 612 | 516 | 228 | 420 |
| 2 h | 36 | 48 | 48 | 49 | **72** | 85 | 156 | 217 | 300 | 240 | 97 | 229 |

**The choice on 12 Dec** (1e21, since lowered to 3e20, above). The two limits can't both be met: about 3e20 keeps idle players (0.1-0.25 h a day) near 500 h, and
about 5e22 keeps active ones (1-2 h a day) above Hands Only and Naked Singularity. 1e21 is near the geometric middle.
At 1e21 an active player still finishes Iron Universe before Hands Only and Naked Singularity (85-168 h against
97-516 h), so that rule isn't met yet. A goal can be lowered later without hurting anyone (a stored goal only ever goes
down) but never raised for runs already started, which is why it starts high and comes down as real finishes come in.

Not checked: the Hands Only and Naked Singularity players (`prestige`) against real runs, and The Gauntlet with the
fitted player ("shorter than The Gauntlet").

## Looking at the page (preview/)

`sh preview/preview.sh` starts the real game page at http://localhost:8099/games/ore-mining-inc/?view=milkyWay in
Docker, with a made-up user, a database that has no rows and a save in `preview/save.json` (made by `makeSave.php`;
delete it for a fresh one). Saves go through the real replay. Nothing touches the real site. Stop it with
`docker stop miner-preview`, and run it again after changing `src/`.
