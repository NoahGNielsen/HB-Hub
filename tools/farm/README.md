# Unit 01 tools

Not uploaded (outside `src/`). They need PHP and Node. On the owner's PC those are in WSL's Ubuntu (installed 16 Dec 2026
with `apt install php-cli php-mbstring nodejs`), and `run.sh` runs a command there, or with the ones on the computer when
it has them. From the repo's folder, in Git Bash:

- `tools/farm/run.sh node tools/farm/test.mjs`: the rules' tests, on the real `farmRules.js` with the real numbers from
  `farm.php`. The first is a scripted 10-minute game with every coin worked out by hand in the comments: when a price or a
  rule changes on purpose, work its sums out again.
- `tools/farm/run.sh bash tools/farm/check.sh`: those tests and a check of the game's PHP files. A push to `farming-game` runs
  it before the deploy, with PHP 8.4 for the PHP files, and stops when it fails.
- `tools/farm/run.sh bash tools/farm/preview/preview.sh`: the page at http://localhost:8098/games/unit-01/, with no login and
  no database. It copies `src/`, so start it again after a change.
- `rules.mjs` loads the rules into Node for new tests and sims, and `dumpConfig.php` prints the numbers.
- `python tools/farm/draftEconomy.py`: the draft's rough economy model, until step 1.4's sim replaces it.
