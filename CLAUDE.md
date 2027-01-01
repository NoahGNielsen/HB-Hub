Last updated 01/01-27
# CLAUDE.md

## Rules (from the project owner)

- **Every change to `database/schema.sql` also goes in its own `.sql` file in `database/migrations/`.** Name it after the
  date and what changed, e.g. `26-11-01 - Added a new colum with titles.sql` (YY-MM-DD). It must hold only the
  statements needed to bring an existing database up to date (`ALTER TABLE ...` etc.). `schema.sql` itself always holds
  the full, current schema.
- **You HAVE to update the legal pages in `src/legal/` whenever a change touches what they describe.** This is not
  optional and goes in the same commit as the change. Before finishing any task, check whether it adds, removes or
  changes any of the following, and if so update the matching page(s):
  - **Cookies** (name, purpose, lifetime) → `HBHUB_PRIVACY_COOKIES` in `privacy.php`.
  - **localStorage/sessionStorage keys** → `HBHUB_PRIVACY_LOCAL_STORAGE` in `privacy.php`.
  - **Database**: a new table, column or JSON setting that stores anything about users (what's kept, how long, who can
    see it, how it's deleted) → `privacy.php`.
  - **Outside services / external origins** (CSP changes, new APIs like Giphy, fonts, hosting) → `privacy.php`, and
    `do-not-sell-or-share-my-personal-information.php` if data is shared with them.
  - **Rules, features, casino/games, bans, moderation, account deletion, age/eligibility** → `terms.php` and/or
    `code-of-conduct.php`.
  - **Third-party code, assets, fonts or sounds** → `credits.php`.
  - Anything else that makes a legal page untrue.
  Every time a page's content changes, set its `HBHUB_*_UPDATED` constant at the top (`HBHUB_PRIVACY_UPDATED`,
  `HBHUB_TERMS_UPDATED`, `HBHUB_CONDUCT_UPDATED`, `HBHUB_DO_NOT_SELL_UPDATED`) to today's date, written like
  `19 October 2026`. `HBHUB_TERMS_UPDATED` and `HBHUB_PRIVACY_UPDATED` are the exception: they live in
  `src/assets/php/legalUpdated.php`, because a new date there also shows everyone who agreed to the old version a "has
  been updated" box (`cornerBoxes.js`). When it's unclear whether a page needs a change, update it anyway or tell the owner.
- **When you add or change a game, update the admin panel's reset button too.** Reset and Reset all games (the Games card
  on a user's admin panel page) delete what's listed in `src/assets/php/games/progress.php`. Any game that saves
  something about one player on the server has to be in both `HBHUB_GAME_PROGRESS` and `hbHubGameProgressRows()` there, so
  a new game, a new table or column outside its save, or a renamed or removed one means updating that file in the same commit.
  Also check that a page with the game open can't save the old progress back after a reset, and update the text about
  resetting in `docs/features/admin.md` and `privacy.php` ("nulstille dine fremskridt").
- **Automatically make a commit after making changes**, with an appropriate commit message. Existing history uses
  short, lowercase, plain-English messages (`added leaderboard`, `QOL update to matador`).
- `database/migrations/*` is in `.gitignore`, so migrations are never part of a commit.
- **The dev sites (dev and dev2) share the live database with the main site**, except Ore Mining Inc. and Growth out of hand
  saves. In Ore Mining Inc. the dev sites play their own copy of each in `HBHub-MinerDevSaves` (made from the real save the first time a player opens the
  game there, and the same copy on both), and main never reads that table, so new fields in an Ore Mining Inc. save need
  no care for main's code. Growth out of hand does the same with `HBHub-FarmDevSaves`, which starts empty. Anything that should act
  differently on them asks `hbHubIsDevSite()` (`src/assets/php/devSite.php`, which has the list of hosts; `src/.htaccess` repeats it for the noindex header), never
  the host itself. Code on `dev` and `farming-game` must never break the main site: a
  migration run for dev hits the live data too, so schema changes have to stay backwards compatible with the code on
  `main` (add nullable/defaulted columns and new tables; don't rename, drop or change the meaning of columns, tables,
  JSON keys or stored values that `main` still uses until that code is live). Anything dev writes (game state,
  settings, chips) is real data that the main site reads.
- **Files marked `(# Edit conflict YYYY-MM-DD XXXXXXX #)` should just be deleted.** They are stray copies made by a
  cloud file-sync tool, e.g. `room (# Edit conflict 2026-12-17 mza5d4C #).php`. Never commit them.
- **Simulations and other long runs log live.** Anything that runs for more than a minute or two (balance sims,
  headless-browser scripts, batch jobs) writes its output line by line to a file as it goes, never only at the end, so
  a run that hangs or gets killed still leaves its results and can be checked while it runs. See "Long runs" below.


  When you update an site located in the sitemap, remember to updates its lastmod :)

## What this is

HB Hub (https://hbhub.noahgajnielsen.dk) is a messaging site for the owner's school, with a virtual-chip casino
(Blackjack, Baccarat, Roulette, Slots) and games (Matador, chess, UNO, Doodle Chain, Wordle, Minesweeper, Sudoku, Color Connect, Solitaire, Snake, Tetris, Slope, Doom, Pengeby, Ore Mining Inc.). The feature list is in
[docs/features/](docs/features/index.md); keep it up to date when a feature changes.

- **PHP 8.4 + PDO + MySQL 8.4.** No framework, no Composer packages, no build step.
- **Plain HTML/CSS/JS** frontend. No bundler, no npm. Each page loads its own `assets/js/*.js` and `assets/css/*.css`.
- **Shared hosting (Apache, Simply.com)**, so no WebSockets, cron or long-running processes. Real-time is HTTP
  polling, and game timers/cleanup move forward lazily on the next request.
- **No linter, and no tests except Ore Mining Inc.'s tools** (`tools/miner/`) and Growth out of hand's parity test (`python tools/farm/parity.py`, a minute). PHP and Node aren't installed in Windows on
  the owner's PC, but they are in WSL's Ubuntu: `wsl.exe -- php -l src/...` in Git Bash. That PHP is 8.5, the site's 8.4

## Deploy

Pushing to `main` deploys: [.github/workflows/ftp-upload.yml](.github/workflows/ftp-upload.yml) syncs `src/` to
`hbhub/` over FTPS. Pushing to `dev` deploys the test site, dev.noahgajnielsen.dk, the same way
([.github/workflows/ftp-upload-dev.yml](.github/workflows/ftp-upload-dev.yml), to `dev_public/`), and pushing to
`farming-game` deploys the second one, dev2.noahgajnielsen.dk
([.github/workflows/ftp-upload-farming-game.yml](.github/workflows/ftp-upload-farming-game.yml), to `dev2/`). Both use
the **same database** as the main site, except Ore Mining Inc. and Growth out of hand saves, which are kept apart (see Rules). **The
database is not migrated automatically**: the owner runs the `database/migrations/` files by hand, so tell them when a
push needs one run first.

## Layout

```text
src/                     web root (everything here is uploaded)
  chat/, casino/, games/, admin/, userMgmt/, otherPages/   the pages and their JSON endpoints
  legal/                 terms, privacy, code-of-conduct, do-not-sell, credits (must match the code - see Rules)
  docs/                  public help docs (/docs/), a page per feature/game; list in assets/php/docs/pages.php +
                         sitemap-pages.xml + llms.txt. Game pages include the games' own rules.php files; update the text when a feature changes
  assets/php/            all shared PHP (libraries, not pages); game logic in casino/<game>/ and games/<game>/
  assets/js/, assets/css/  one file per page/feature
  assets/games/          third-party games that come as a whole folder of their own (Doom, Minesweeper, Pengeby, Slope),
                         and Growth out of hand's JS, CSS and icons (unit-01/; its PHP is in assets/php/games/farm/ like the other games')
docs/                    public docs (start at docs/index.md)
config-examples/         hbHubSiteConfig.example.php - template for the real config
tools/                   console scripts for testing by hand (not uploaded): slotsEffectsTest.js fakes slot wins,
                         bonusPopTest.js shows the 3-hour bonus pop-up
database/                schema.sql, defaultUserSettings.json, defaultChatSettings.json, migrations/ (gitignored)
```

## Things that aren't obvious from the code

- **`session.php` is `require_once`d first by every page/endpoint**, before any output. It sets `$hbHubUser` (or null)
  and redirects to the login when not logged in; set `$hbHubSessionOptional = true` before it for public pages. It also
  rejects cross-origin POSTs globally.
- **Pictures are files on disk, never BLOBs**: profile pictures and group icons (`HBHub-Attachments.attachmentKey`)
  and the banned pictures' copies (`HBHub-BannedAvatars.bannedAvatarKey`) live in `pictures/` and `bannedPictures/`
  inside the attachments folder, outside the web root. Everything goes through `assets/php/pictureFiles.php`: write
  the file first, then the row (`hbHubPictureAdd()`), and never unlink yourself - call `hbHubPictureFileRelease()` /
  `hbHubPictureDelete()`, which delete the file at the end of the request if no row points at it any more. They're
  sent by `avatar.php`, `icon.php` and `bannedPicture.php` through `hbHubPictureFileSend()`, which has the cache
  headers (`private, max-age=31536000, immutable` + ETag, only after the access check and once the file is found),
  so a new link to one must carry `&v=<id>`. A new script that sends pictures goes in both `FilesMatch` exclusion
  lists in `src/.htaccess`.
- **Sitemaps**: `sitemap.xml` is only the index. The pages (and their lastmod) are in `sitemap-pages.xml`, kept by hand;
  `/sitemap-profiles.xml` is made from the database (`otherPages/sitemapProfiles.php`). Anything that changes what
  visitors see on a profile sets `userProfileChangedTimestamp` (`hbHubProfileChanged()`), which is its lastmod there.
- **Profiles are open to visitors** (`otherPages/profile.php`, `avatar.php`, `banner.php`) unless the user's
  `profileVisibility` says otherwise (`hbHubProfileVisibility()`). Something new on a profile that says who or where
  someone is should stay behind `!$profileIsVisitor`, like the class, Discord username and online dot.
- **Ghost bans** (top of `chat.php`): any new query that shows chat content to users must filter them
  (`chatGhostVisibleSql()`, `cm.memberIsGhost = 0`).
- **Game state** for Matador/Blackjack/Baccarat/UNO is JSON in `roomState` and holds hidden info (card order, the hole
  card, everyone's hand), so **never send it to players as-is** - build a per-player view. Rules files are pure (no
  DB); `room.php` loads state, applies a move under a row lock, saves.
- **Ore Mining Inc.**: the rules are in both `assets/php/games/spaceOreMiner/miner.php` and `assets/js/spaceOreMiner.js`,
  and the server replays every action to check it, so a rule change goes in both and must give exactly the same numbers
  (whole-number checks instead of trusting `**` for roots, etc.).
- **Snake**: the game runs in `assets/js/snake.js`, but `assets/php/games/snake/snake.php` replays every step for the
  leaderboard (board size, start position, first apple, speeds, apple placement `free[roll % free.length]`), so a rule
  change goes in both, or every game ends as "bad moves".
- **Tetris** (the falling-block puzzle; its pages are at `games/tetris/`, but its JS, CSS, PHP library and `HBHub-BlockfallGames` table still carry its old name, Blockfall) is built the same way: the rules are in both `assets/js/blockfall.js` and
  `assets/php/games/blockfall/blockfall.php` ("Rules" part, function by function, whole numbers only, 10 ms ticks), and
  the server replays every input. A rule change goes in both.
- **Growth out of hand** (the farming game, `farm` in the code; it used to be called Unit 01, which is still the android's name and the folder its JS, CSS and icons are in): in beta since January 2027, new work on it is done on the `farming-game` branch, and the plan is
  `docs/plans/farming-game-execution.md`. The numbers are only in `assets/php/games/farm/farm.php`, the rules in both that
  file and `assets/games/unit-01/farmRules.js`, function by function and whole numbers only, and the server replays every move. A rule
  change goes in both, and then run `python tools/farm/parity.py`: it plays random games through both and says which move went wrong. A
  new move also needs a line in `tools/farm/play.js`, or the test fails.
  **Phones can't play it, on purpose**: they only get "Please use a computer." (`.farm-phone` in `farm.css`, `PHONE` in
  `farm.js`, with the same sizes in both), and the game doesn't start there. So don't design, fix or test it for phones.
  Tablets and other touch screens bigger than a phone can still play, so touch has to keep working.
- **`userSettings` JSON**: always read with a default - older accounts lack newer keys. `defaultUserSettings.json` /
  `defaultChatSettings.json` document the shape; update them when adding a setting.
- **Notifications**: types are `"section.kind"`; add a section with a file in `assets/php/notificationTypes/` and call
  `hbHubNotify($db, $userId, 'section.kind', $actorId, $data)`.
- **Config**: the real `hbHubSiteConfig.php` is one level above the web root and gitignored. A new key goes in
  [config-examples/hbHubSiteConfig.example.php](config-examples/hbHubSiteConfig.example.php) with a
  `// Default: ... | explanation` comment, is read with a fallback (`$siteConfig['key'] ?? default`), and goes in
  [docs/config.md](docs/config.md) if it's a main one.

## Design

- Use the shared tokens in `src/assets/css/mainStyle.css` for colors, sizes, spacing and radii. Never hardcode hex colors or pixel values in UI rules. Keep illustration details local.
- The [type, radius and spacing scales](docs/design-tokens.md) are closed. Adding a token requires approval from both August and Noah. Otherwise use the nearest existing step. Name tokens by size and keep the minimum touch target separate from spacing.
- Use `--background` and `--secondary` for surfaces, `--text` and `--primary` for text, and `--accent` for bright highlights. Use `--white` for labels on orange, red and green buttons, avatars and badges. Pair it with `--accent-solid`, `--danger-solid` or `--success-solid`. Use `--badge-red-solid` for red counts and badges. Use `--accent-solid-hover` and `--danger-solid-hover` for the corresponding button hover states. Check text contrast of at least 4.5:1 in every state, except white on the orange: `--accent-solid` is the bright `--accent` itself (about 3:1) because the owner wants the site's own orange on avatars, buttons and badges, so don't darken it again. The same goes for white on `--badge-red-solid`, which is the bright `--badge-red` itself (about 3.9:1).
- Use only these max-width breakpoints for shared layouts. Use 600px for compact spacing and forms, 760px for the navigation and 960px for a single column. Write them literally in media queries because CSS custom properties cannot supply the condition.
- Give touch targets at least 44 × 44 px. Give every interactive element a visible `:focus-visible` style. Keep the skip link first in the tab order and respect `prefers-reduced-motion`.
- Use SVG icons from one consistent set. Do not introduce PNG or emoji icons.
- Games may style their own content. Use shared components for the surrounding buttons, tabs, popups and settings.

## Conventions

- **Includes** use `require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/...'` in pages and `__DIR__` inside
  `assets/php/`.
- **Naming**: functions `hbHub<Area><Thing>()`, constants `HBHUB_<AREA>_<NAME>`, tables `` `HBHub-<Name>` `` (always
  backtick-quoted), columns camelCase prefixed with the table's subject (`userName`, `roomState`). Magic numbers stored
  in the DB are mirrored by constants with a comment naming the column, e.g.
  `const HBHUB_CASINO_ROLE_ADMIN = 2; // userRole in HBHub-Users`. Admin is `userRole = 2`; banned is `userStatus = 4`;
  deleted accounts have `userStatus`/`userRole` NULL and the name `Deleted User`.
- **JSON endpoints**: the JS calls them with `fetch(url, { headers: { Accept: 'application/json' } })` and form-encoded
  POSTs with an `action=` field. They set `Content-Type: application/json` + `Cache-Control: no-store`, answer errors as
  `http_response_code(4xx); echo json_encode(['error' => 'camelCaseCode'])`, and reject wrong methods with 405 + `Allow`.
- **Clean URLs**: `.htaccess` strips `.php`/`.html`, so link to `/chat/users`, not `/chat/users.php`. `otherPages/`,
  `userMgmt/` and `games/spaceOreMiner/` have short addresses (`/profile`, `/settings`, `/login`, `/nav-updates`,
  `/games/ore-mining-inc/`, ...; "SHORT ADDRESSES" in `.htaccess`): always link to those. A new page in `otherPages/`
  or `userMgmt/` needs adding to both lists of names there.
- **Security**: all SQL via prepared statements; escape output with `htmlspecialchars`. The CSP in `src/.htaccess`
  allows no inline scripts/styles and only Giphy/Google Fonts as externals. The exception is the frontpage's CSS, which
  is inlined and allowed by its hash (`assets/php/inlineStyles.php`, which has a copy of the CSP: change both). Uploaded images exclude SVG.
- **Concurrency**: anything that changes shared game/wallet state runs in a transaction and locks the row first
  (`SELECT ... FOR UPDATE`). Moves carry an id so a double click only counts once.
- **Polling**: only while the page is visible. The nav bar's numbers, casino chips and browser notifications share one
  request every 15 s (`assets/js/navUpdates.js`, the `nav:poll`/`nav:update` events) - add new counters there instead
  of a new poll. A page with its own poll takes that request along (`nav:ride` event in JS, `hbHubNavRide()` in
  `assets/php/navUpdates.php` adding `"nav"` to the answer), so a new poller should do the same.
- **Pictures served by PHP**: the hosting only runs ~10 PHP requests at once, so lists of them use
  `<img data-queued-picture="url">` (+ a `<noscript>` copy) and `assets/js/pictureQueue.js`.
- **Asset cache busting**: stylesheets/scripts are linked with `?v=<?= filemtime(...) ?>` (static assets are cached
  for 90 days).
- **The chat page never reloads**: `chat.js` swaps in the next page's `<main class="chat">`, so each setup block is
  `chatPart((signal, isSwap) => { ... })` and anything it keeps running must stop on `signal`; never call
  `form.submit()` inside `main.chat`; other scripts bind to chat elements with delegated listeners.
- **JS style**: each file is an IIFE with `const`/arrow functions, `data-*` attributes as hooks, and `CustomEvent`s on
  `document` between scripts.
- **Comments**: every file starts with a plain-English comment on what it does, who calls it and the shape of its
  data; functions have short docblocks. The codebase is heavily commented in a conversational tone - match it.
- **UI text**: public pages (the ones you can see without logging in) are in **Danish**: the frontpage, login and
  onboarding, `legal/`, the help docs (`docs/`), the free games' wrapper at `/play` (`assets/php/guestGames/`, the
  guest Sudoku), a profile when a visitor opens it (`profileText()`), the error pages, the nav bar/footer/cookie notice, and the games' `rules.php` files (shown in the docs,
  so in the games too). They set `lang="da"` and `$headerLocale = 'da_DK'` before `header.php`, and write numbers the
  Danish way (`number_format($n, 0, ',', '.')`). Everything behind the login (the app, the games' own UI) is
  **English** (except Matador's Danish game terms), so docs refer to its buttons by their English names, in bold.
  Shared helpers that show text on both sides take a `$danish` flag (`hbHubNameError()`, `hbHubPasswordError()`,
  `hbHubClassError()`, `hbHubLoginLockedMessage()`). Legal dates are kept in English (they're the version key
  `cornerBoxes.js` saves) and shown with `hbHubLegalDanishDate()`. Code comments stay English.
- **schema.sql** is a phpMyAdmin dump: `CREATE TABLE`s first, then indexes, `AUTO_INCREMENT` and foreign keys as
  separate `ALTER TABLE` blocks further down - keep that structure.

## Long runs (sims, headless browsers, batch jobs)

- **Log every line to a file as it happens.** Never collect the output and write it at the end. In headless Brave,
  `--dump-dom` has hung at the end of 30+ minute runs and lost everything. Instead, `console.log` each line and start
  Brave with `--enable-logging=stderr --v=0 2> log.txt`; the lines are in quotes after `INFO:CONSOLE` in that file.
- Run them in the background, tell the owner when they started and roughly when they'll finish, and read the log file
  when asked for progress. They die if the session or PC shuts down, so say so.
- Give every parallel run its own name, output file and browser profile folder.
- The Ore Mining Inc. balance sim builds a page from the real `miner.php` constants and the rules part of
  `spaceOreMiner.js`. When the game gets a new `SALT_*` constant or `CONFIG` key, add it to the harness's mapping, or
  the sim dies with a ReferenceError. Where the harness lives is in Claude's memory.

## Headless Brave on Windows
Never start Brave with an empty profile: it causes failed Windows logons
and locks my account.
- Always pass --user-data-dir pointing to a folder under
  %LOCALAPPDATA%\claude-brave\
- Before the first launch with a folder, if it has no "Local State" file,
  create it (UTF-8, no BOM) with exactly:
  {"password_manager":{"os_password_blank":false,"os_password_last_changed":"9223372036854775807"}}
- This also applies to scripts using Playwright or Puppeteer.
