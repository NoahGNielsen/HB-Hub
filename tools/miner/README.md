# Ore Mining Inc. tools

Not uploaded (outside `src/`). Needs Docker Desktop (for `php:8.4-cli`, since PHP isn't installed here). Node too, but
`./node.sh <script> ...` runs it in `node:22-alpine` when it isn't installed, and `parity.sh` uses that.

- `config.sh`: writes `config.json`, the real `hbHubMinerConfig()` from `miner.php` (the page's `data-config`).
- `rules.mjs`: loads the real rules part of `spaceOreMiner.js` (from the top of the IIFE to `// ----- Numbers and
  words`) into Node with that config. New `CONFIG` keys and `SALT_*` constants need nothing here.
- `parity.sh [fixture]`: plays the saves in `fixtures/` (made by `node makeFixtures.mjs`) through `miner.php` and through
  `spaceOreMiner.js`, and checks that both end with exactly the same game, and that every game read back from what
  `hbHubMinerEncode()` stores is the same game. Run it after every rule change.
- `sim/`: balance sims on the real rules. They write every line to their log as they go.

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
  hour) and `BONUS` 30 and 90 days after the centre.
- `node sim/tune.mjs <name> <rounds> '{"km":0.005,...}'` searches for the drill and tree prices that hit the pacing
  targets (written at its top), logging every point tried to `sim/tune-<name>.log`. `sim/search.mjs` is a cruder random
  search over the same knobs.

## Boreholes (13 Dec 2026)

`milky.mjs` with `"after"`, 150 days, 3 hours a day in 2 sessions; a top player is `"ore":125`, a mid one 60, a new one
10. Hours for that hole (the days after the centre):

| Player | Hole 2 | Hole 5 | Hole 10 | Cap (25) | Bonus 30 days after the centre | 90 days after |
|---|---|---|---|---|---|---|
| Top, clicking | 120 h (5) | 36 h (14) | 24 h (20) | day 32.5 | 21 holes, +105% | +125% (141 holes) |
| Mid, clicking | 156 h (6.5) | 48 h (19) | 36 h (26.5) | day 45 | 12, +60% | +125% |
| New, clicking | 239 h (10) | 71 h (28) | 59 h (40) | day 65 | 5, +25% | +125% |
| Top, drills alone | 924 h (38.5) | (106 days) | - | - | 1, +5% | 3, +15% |
| Mid, drills alone | 1,296 h (54) | - | - | - | 1, +5% | 2, +10% |
| New, drills alone | 1,883 h (78.5) | - | - | - | 1, +5% | 2, +10% |

Human Knowledge an hour from holes, 90 days after the centre: 3.6e7 for a top player clicking, 5e5 with the drills
alone. The Moon (part 2 of this update) has to beat the clicking number clearly.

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
  Matter, 2.3 h a day: 205 h), but real play turned out far slower (below), so the goal went back to 1e21.
- `ironRuns.sql` is a read-only query for phpMyAdmin: every Iron Universe run on the live database (finished, in
  progress or saved), with its hours, runOre, goal, Engine stage, clicks and comets. The sim's day lines carry clicks
  and comets too, so a real run can be matched. 12 Dec 2026: the three real runs were 4-40 times slower than the
  Gauntlet-calibrated players. Fitted on their ore, they're online 6-14 minutes a day (`"hours":0.095-0.23`).
- `"prestige":true` makes the Anomaly sim's player Warp Jump once a jump gives `warpRatio` (1) times the Dark Matter
  earned, Big Crunch on the same rule (`crunchRatio`, only where the goal counts Antimatter) and buy Dark Matter and
  Antimatter upgrades cheapest first, for Hands Only and Naked Singularity. `sim/grid.sh` plays the three Tier III
  Anomalies at 0.1-2 hours a day with the fitted player (the sim's online time 0.79 of the real one, 0.77 clicks a
  second, Engine 14; Hands Only at 3 clicks a second too) into `sim/grid-*.log`.

## Iron Universe's goal: 1e21 (12 Dec 2026)

The basis, to look at again once more runs have finished (`ironRuns.sql` for the real runs, `sim/grid.sh` for the grid).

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

| Online a day | IU 2e18 | IU 1e19 | IU 5e19 | IU 1e20 | IU 3e20 | **IU 1e21** | IU 1e22 | IU 3e22 | IU 1e23 | Hands Only (0.77 cps) | Hands Only (3 cps) | Naked Singularity |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 0.1 h | 432 | 576 | 814 | 924 | 1,045 | **1,296** | never | never | never | never | never | never |
| 0.25 h | 225 | 300 | 336 | 348 | 480 | **612** | 1,032 | 1,344 | never | never | 684 | 1,200 |
| 0.5 h | 132 | 156 | 240 | 264 | 300 | **333** | 468 | 672 | 948 | 1,104 | 468 | 792 |
| 1 h | 84 | 96 | 108 | 132 | 156 | **168** | 288 | 396 | 612 | 516 | 228 | 420 |
| 2 h | 36 | 48 | 48 | 49 | 72 | **85** | 156 | 217 | 300 | 240 | 97 | 229 |

**The choice.** The two limits can't both be met: about 3e20 keeps idle players (0.1-0.25 h a day) near 500 h, and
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
