# Ore Mining Inc. tools

Not uploaded (outside `src/`). Needs Node and Docker Desktop (for `php:8.4-cli`, since PHP isn't installed here).

- `config.sh`: writes `config.json`, the real `hbHubMinerConfig()` from `miner.php` (the page's `data-config`).
- `rules.mjs`: loads the real rules part of `spaceOreMiner.js` (from the top of the IIFE to `// ----- Numbers and
  words`) into Node with that config. New `CONFIG` keys and `SALT_*` constants need nothing here.
- `parity.sh [fixture]`: plays the saves in `fixtures/` (made by `node makeFixtures.mjs`) through `miner.php` and through
  `spaceOreMiner.js`, and checks that both end with exactly the same game. Run it after every rule change.
- `sim/`: balance sims on the real rules. They write every line to their log as they go.

## The Milky Way's sims (sim/)

- `node sim/milky.mjs <name> '{"ore":125,"days":120}'` plays the Milky Way with the real rules (a greedy buyer, 3 hours a
  day in 2 sessions, 3 clicks a second) and logs every unlock, landmark and day to `sim/<name>.log` as it goes.
  `"set": {"drill.rig.unlock": 500, "treeCost": 300}` tries other numbers without changing the game.
- `node sim/tune.mjs <name> <rounds> '{"km":0.005,...}'` searches for the drill and tree prices that hit the pacing
  targets (written at its top), logging every point tried to `sim/tune-<name>.log`. `sim/search.mjs` is a cruder random
  search over the same knobs.

## Looking at the page (preview/)

`sh preview/preview.sh` starts the real game page at http://localhost:8099/games/ore-mining-inc/?view=milkyWay in
Docker, with a made-up user, a database that has no rows and a save in `preview/save.json` (made by `makeSave.php`;
delete it for a fresh one). Saves go through the real replay. Nothing touches the real site. Stop it with
`docker stop miner-preview`, and run it again after changing `src/`.
