# Unit 01 tools

Not uploaded (outside `src/`). They need PHP and Node. On the owner's PC those are in WSL's Ubuntu (installed 16 Dec 2026
with `apt install php-cli php-mbstring nodejs`), and `run.sh` runs a command there, or with the ones on the computer when
it has them. From the repo's folder, in Git Bash:

- `tools/farm/run.sh node tools/farm/test.mjs`: the rules' tests, on the real `farmRules.js` with the real numbers from
  `farm.php`, and one on `farmScene.js` that a tap hits the right tile at every zoom. The first is a scripted 10-minute game with every coin worked out by hand in the comments: when a price or a
  rule changes on purpose, work its sums out again.
- `tools/farm/run.sh node tools/farm/parity.mjs`: plays the same games with `farmRules.js` and with the server's rules in
  `farm.php` (through `parity.php`), and fails when one ends differently. A rule change goes in both.
- `tools/farm/run.sh node tools/farm/sim.mjs 150 > sim.txt`: a slow and a fast player buy everything in Era 1 and 2, and it
  says whether the prices fit step 1.4's times. Add `buys` to see every purchase. Run it after a price or rule change, and
  put new prices in `docs/plans/farming-game.md` and `draftEconomy.py` too.
- `tools/farm/run.sh bash tools/farm/check.sh`: the tests, the parity test and a check of the game's PHP files. A push to `farming-game` runs
  it before the deploy, with PHP 8.4 for the PHP files, and stops when it fails.
- `tools/farm/run.sh bash tools/farm/preview/preview.sh`: the page at http://localhost:8098/games/unit-01/, with no login and
  no database. The game is saved in `preview/save.json` (delete it to start over). It copies `src/`, so start it again after a
  change.
- `rules.mjs` loads the rules (and the scene, on a canvas that draws nothing) into Node for new tests and sims, and `dumpConfig.php` prints the numbers.
- `python tools/farm/draftEconomy.py`: the draft's rough economy model, all the way to prestige. For Era 1 and 2, trust `sim.mjs`.
