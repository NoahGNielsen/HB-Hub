# Ore Mining Inc. tools

Not uploaded (outside `src/`). Needs Node and Docker Desktop (for `php:8.4-cli`, since PHP isn't installed here).

- `config.sh`: writes `config.json`, the real `hbHubMinerConfig()` from `miner.php` (the page's `data-config`).
- `rules.mjs`: loads the real rules part of `spaceOreMiner.js` (from the top of the IIFE to `// ----- Numbers and
  words`) into Node with that config. New `CONFIG` keys and `SALT_*` constants need nothing here.
- `parity.sh [fixture]`: plays the saves in `fixtures/` (made by `node makeFixtures.mjs`) through `miner.php` and through
  `spaceOreMiner.js`, and checks that both end with exactly the same game. Run it after every rule change.
- `sim/`: balance sims on the real rules. They write every line to their log as they go.
