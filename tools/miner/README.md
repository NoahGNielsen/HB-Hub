# Ore Mining Inc. tools

Not uploaded (outside `src/`). Needs Docker Desktop (for `php:8.4-cli`, since PHP isn't installed here). Node too, but
`./node.sh <script> ...` runs it in `node:22-alpine` when it isn't installed, and `parity.sh` uses that.

- `config.sh`: writes `config.json`, the real `hbHubMinerConfig()` from `miner.php` (the page's `data-config`).
- `rules.mjs`: loads the real rules part of `spaceOreMiner.js` (from the top of the IIFE to `// ----- Numbers and
  words`) into Node with that config. New `CONFIG` keys and `SALT_*` constants need nothing here.
- `parity.sh [fixture]`: plays the saves in `fixtures/` (made by `node makeFixtures.mjs`) through `miner.php` and through
  `spaceOreMiner.js`, and checks that both end with exactly the same game. Run it after every rule change.
- `sim/`: balance sims on the real rules. They write every line to their log as they go.

## The Milky Way's sims (sim/)

- `node sim/milky.mjs <name> '{"ore":125,"days":120}'` plays the Milky Way with the real rules (a greedy buyer, 3 hours a
  day in 2 sessions, 3 clicks a second) and logs every unlock, landmark and day to `sim/<name>.log` as it goes.
  `"set": {"drill.rig.unlock": 500, "treeCost": 300}` tries other numbers without changing the game. `KNOW base b
  level n` lines say when Human Knowledge passed each power of 10, 5, 3 and 2 (the Knowledge Levels' pacing; the
  game's own base is `knowledgeBase`, which `set` can change too, like `knowledgeDig`). `"crunches"` and `"warps"` set
  the main game's all-time counts for their Milky Way bonuses (`milkyCrunchStep`, `milkyCrunchCapAt`, `milkyWarpStep`,
  `milkyWarpCapAt` through `set`).
- `node sim/tune.mjs <name> <rounds> '{"km":0.005,...}'` searches for the drill and tree prices that hit the pacing
  targets (written at its top), logging every point tried to `sim/tune-<name>.log`. `sim/search.mjs` is a cruder random
  search over the same knobs.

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
  `RESULT` line). 12 Dec 2026: Iron Universe's 2e23 came from the run calibrated at Engine stage 14 with a Warp Jump
  at every Dark Matter (2.3 h a day): 205 h, and 1e21 took 60 h.
- `ironRuns.sql` is a read-only query for phpMyAdmin: every Iron Universe run on the live database (finished, in
  progress or saved), with its hours, runOre, goal, Engine stage, clicks and comets. The sim's day lines carry clicks
  and comets too, so a real run can be matched. 12 Dec 2026: the three real runs were 4-40 times slower than the
  Gauntlet-calibrated players. Fitted on their ore, they're online 6-14 minutes a day (`"hours":0.095-0.23`).
- `"prestige":true` makes the Anomaly sim's player Warp Jump once a jump gives `warpRatio` (1) times the Dark Matter
  earned, Big Crunch on the same rule (`crunchRatio`, only where the goal counts Antimatter) and buy Dark Matter and
  Antimatter upgrades cheapest first, for Hands Only and Naked Singularity. `sim/grid.sh` plays the three Tier III
  Anomalies at 0.1-2 hours a day with the fitted player (the sim's online time 0.79 of the real one, 0.77 clicks a
  second, Engine 14; Hands Only at 3 clicks a second too) into `sim/grid-*.log`.

## Looking at the page (preview/)

`sh preview/preview.sh` starts the real game page at http://localhost:8099/games/ore-mining-inc/?view=milkyWay in
Docker, with a made-up user, a database that has no rows and a save in `preview/save.json` (made by `makeSave.php`;
delete it for a fresh one). Saves go through the real replay. Nothing touches the real site. Stop it with
`docker stop miner-preview`, and run it again after changing `src/`.
