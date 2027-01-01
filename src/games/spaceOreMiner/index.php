<?php
// Ore Mining Inc.: the clicker game. Click the asteroid for ore, spend it on buildings and upgrades that mine for you,
// catch Golden Comets, Warp Jump to a new galaxy for Dark Matter, Big Crunch the universe for Antimatter and Big Rip
// the multiverse for Strange Matter, which buys skills in the skill tree. The rules are in
// assets/php/games/spaceOreMiner/miner.php.
// The page only has the empty spaces: spaceOreMiner.js loads the save from /games/ore-mining-inc/save on its first save
// (claiming the game for this tab, with the random id in data-tab), runs the game, fills everything in, and saves
// every 30 seconds. data-config has the game's data and numbers (hbHubMinerConfig()), so the script plays by the same
// rules as the server, and data-icons is where the game's drawn icons are (assets/images/spaceOreMiner/icons.svg).
// It has ten views, picked in the menu down the right side (over the views on small screens; Project Starbound,
// Anomalies and the Milky Way in a second group, the Shard Shop and Skins in a third): Ore (the asteroid and the store, the default), Dark Matter
// (?view=darkMatter, the Warp Jump), Antimatter (?view=antimatter, the Big Crunch), Strange Matter
// (?view=strangeMatter, the Big Rip and the skill tree), Big Bounce (?view=bigBounce, the fourth prestige and the
// Bounce milestones), Project Starbound (?view=starbound, the Engine the whole site
// builds together, see assets/php/games/spaceOreMiner/engine.php), Anomalies (?view=anomalies, the challenge runs,
// HBHUB_MINER_ANOMALIES; while the player is in one, a banner over every view says so), the Milky Way (?view=milkyWay,
// digging into Earth and the atom, bought once with Dark Matter, HBHUB_MINER_PLANETS), the Shard Shop (?view=shop,
// spending Star Shards, HBHUB_MINER_SHOP) and Skins (?view=skins, picking the asteroid skin, click effect, background
// and sparks). They're all on the page, and the script switches between them without
// loading it again (changing the address, so Back works), so the game keeps running; ?view= only picks the one shown
// first. Stats, achievements, settings (the switches that skip the Warp Jump, Big Crunch and Big Rip's "are you sure?"
// boxes, kept in this browser) and how to play are popups.
// On the test sites (hbHubIsDevSite()) the game is a copy of the player's real one, and a banner over the views says so.
// data-watchdog is the worker that notices when the page freezes (spaceOreMinerWatchdog.js). After a crash, the next
// time the game is opened, the script asks in data-miner-crash-dialog whether it may send a crash report (with a
// warning in it when the player has turned "Error reports" off in the settings).
//
// It's also the guest Ore Mining Inc. at /play/ore-mining-inc, for visitors without an account: guestGames/spaceOreMiner/
// sets $guestGame and includes this page (see assets/php/guestGames/guestGames.php). Then it has the frontpage's top
// bar, the guest bar and the text for search engines, no leaderboard or crash reports, and saves to
// /play/ore-mining-inc/save (data-save), which hands the game back as a token for the script to keep (data-guest).
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/session.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/access.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/spaceOreMiner/miner.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/spaceOreMiner/crashReports.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/userSettings.php'; // hbHubErrorReportsOn()
$guestGame ??= null;
if ($guestGame === null) {
    hbHubGamesPage($hbHubUser); // blocked in settings, or not open yet
}

const MINER_VIEWS = [ // ?view= => [the menu's text, its address after the game's own]
    'ore' => ['Ore', ''],
    'darkMatter' => ['Dark Matter', '?view=darkMatter'],
    'antimatter' => ['Antimatter', '?view=antimatter'],
    'strangeMatter' => ['Strange Matter', '?view=strangeMatter'],
    'bigBounce' => ['Big Bounce', '?view=bigBounce'],
    'starbound' => ['Project Starbound', '?view=starbound'],
    'anomalies' => ['Anomalies', '?view=anomalies'],
    'milkyWay' => ['Milky Way', '?view=milkyWay'],
    'shop' => ['Shard Shop', '?view=shop'],
    'skins' => ['Skins', '?view=skins'],
];
// The groups of the menu after the first: view => its group (1 the second, 2 the third)
const MINER_LATER_VIEWS = ['starbound' => 1, 'anomalies' => 1, 'milkyWay' => 1, 'shop' => 2, 'skins' => 2];
$minerAddress = $guestGame !== null ? $guestGame['path'] : '/games/ore-mining-inc/';
// Project Starbound's view was ?view=engine before it was renamed: old links and bookmarks go to the new one
if (($_GET['view'] ?? null) === 'engine') {
    header('Location: ' . $minerAddress . '?view=starbound', true, 301);
    exit;
}
$minerView = is_string($_GET['view'] ?? null) && isset(MINER_VIEWS[$_GET['view']]) ? $_GET['view'] : 'ore';
// Asks Chrome to tell us if this tab runs out of memory or stops responding, see games/spaceOreMiner/browserCrash.php.
// Not for guests: the privacy page says their games have no crash reports. Nor when "Error reports" is off in the
// settings (hbHubErrorReportsOn()), since Chrome sends it without asking; then the crash popup warns that sending a
// report of the game's own goes against that setting.
$minerErrorReportsOn = $hbHubUser === null || hbHubErrorReportsOn(hbHubUserSettings($hbHubUser['userSettings']));
if ($guestGame === null && $minerErrorReportsOn) {
    $minerHost = preg_replace('/[^a-zA-Z0-9.:-]/', '', $_SERVER['HTTP_HOST'] ?? ''); // it's sent by the visitor, and this goes in a quoted header
    header('Reporting-Endpoints: crash-reporting="https://' . $minerHost . '/games/ore-mining-inc/browserCrash"');
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <?php $headerHomeNav = $guestGame !== null; include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/header.php'; ?>
    <link rel="stylesheet" href="/assets/css/casino.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/casino.css') ?>">
    <link rel="stylesheet" href="/assets/css/games.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/games.css') ?>">
    <link rel="stylesheet" href="/assets/css/spaceOreMiner.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/spaceOreMiner.css') ?>">
    <?php if ($guestGame !== null): ?>
        <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/guestGames/head.php'; ?>
    <?php else: ?>
        <title>Ore Mining Inc. - HB Hub</title>
        <meta name="robots" content="noindex">
        <meta name="description" content="Mine an asteroid, build a galaxy-wide mining company and Warp Jump to new galaxies in Ore Mining Inc. on the HB Hub">
    <?php endif; ?>
</head>
<body<?= $guestGame !== null ? ' class="home-body"' : '' ?>>
    <?php if ($guestGame !== null): ?>
        <?php $homeNavSectionBase = '/'; include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/homeNav.php'; ?>
    <?php else: ?>
        <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/navPanel.php'; ?>
    <?php endif; ?>
    <main class="casino games miner is-loading" data-miner data-view="<?= $minerView ?>"
          data-save="<?= $guestGame !== null ? '/play/ore-mining-inc/save' : '/games/ore-mining-inc/save' ?>"<?= $guestGame !== null ? ' data-guest' : '' ?>
          data-tab="<?= bin2hex(random_bytes(16)) ?>" data-icons="<?= htmlspecialchars(hbHubMinerIconsUrl()) ?>"
          data-watchdog="/assets/js/spaceOreMinerWatchdog.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/js/spaceOreMinerWatchdog.js') ?>"
          data-config="<?= htmlspecialchars(json_encode(hbHubMinerConfig())) ?>">
        <?php if ($guestGame !== null): ?>
            <?= hbHubGuestBreadcrumbs($guestGame) ?>
        <?php else: ?>
            <a class="casino-back" href="/games/">&larr; Games</a>
        <?php endif; ?>
        <div class="casino-title-row">
            <h1>Ore Mining Inc.</h1>
            <div class="miner-title-actions">
                <button type="button" class="btn btn-compact btn-game btn-secondary miner-sound" aria-pressed="true" data-miner-sound>
                    <svg class="miner-sound-icon is-on" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z M16 8.5a5 5 0 0 1 0 7 M18.5 6a8.5 8.5 0 0 1 0 12"/></svg>
                    <svg class="miner-sound-icon is-off" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z M16 9l6 6 M22 9l-6 6"/></svg>
                    <span class="games-visually-hidden">Sound</span>
                </button>
                <!-- On phones only the icons show; the words stay for screen readers -->
                <?php if ($guestGame === null): ?>
                    <a class="btn btn-compact btn-game btn-secondary miner-title-btn" href="/games/ore-mining-inc/leaderboard"><?= hbHubMinerIcon('podium', 'miner-title-icon') ?> <span class="miner-title-label">Leaderboard</span></a>
                <?php endif; ?>
                <button type="button" class="btn btn-compact btn-game btn-secondary miner-title-btn" data-miner-open="stats" aria-haspopup="dialog"><?= hbHubMinerIcon('stats', 'miner-title-icon') ?> <span class="miner-title-label">Stats</span></button>
                <button type="button" class="btn btn-compact btn-game btn-secondary miner-title-btn" data-miner-open="achievements" aria-haspopup="dialog">
                    <?= hbHubMinerIcon('trophy', 'miner-title-icon') ?> <span class="miner-title-label">Achievements</span>
                    <span class="miner-title-count" data-miner-achievement-count>0 / <?= count(HBHUB_MINER_ACHIEVEMENTS) ?></span>
                </button>
                <button type="button" class="btn btn-compact btn-game btn-secondary miner-title-btn" data-miner-open="settings" aria-haspopup="dialog"><?= hbHubMinerIcon('gear', 'miner-title-icon') ?> <span class="miner-title-label">Settings</span></button>
                <button type="button" class="btn btn-compact btn-game btn-secondary miner-title-btn" data-miner-open="help" aria-haspopup="dialog"><?= hbHubMinerIcon('question', 'miner-title-icon') ?> <span class="miner-title-label">How to play</span></button>
            </div>
        </div>
        <?php if ($guestGame !== null): ?>
            <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/guestGames/top.php'; ?>
        <?php endif; ?>

        <p class="miner-ticker" data-miner-ticker><span class="miner-ticker-text" data-miner-ticker-text>Loading the news from space…</span></p>

        <!-- The menu and the views together in miner-body: on wide screens the menu is a column down the right side of
             the views, on small ones a bar over them -->
        <div class="miner-body">
        <!-- The views. Plain links, which spaceOreMiner.js takes over so the page isn't loaded again. -->
        <!-- Three groups: the matters first, Project Starbound and Anomalies next, and the Shard Shop and Skins last.
             They're always there, and their views say what's still locked
             (Project Starbound and the Anomalies need 250 Strange Matter earned, and shopping a Star Shard). -->
        <nav class="miner-menus" aria-label="Views" data-miner-menu>
            <?php foreach ([0, 1, 2] as $row): ?>
                <?php $rowViews = array_filter(MINER_VIEWS, fn($view) => (MINER_LATER_VIEWS[$view] ?? 0) === $row, ARRAY_FILTER_USE_KEY); ?>
                <div class="card miner-menu<?= $row > 0 ? ' is-later' : '' ?>">
                    <?php foreach ($rowViews as $view => [$text, $query]): ?>
                        <a class="btn miner-menu-link is-<?= $view ?>" href="<?= htmlspecialchars($minerAddress . $query) ?>" data-miner-view-link="<?= $view ?>"<?= $view === $minerView ? ' aria-current="page"' : '' ?>>
                            <span class="miner-menu-text"><?= $text ?></span>
                            <?php if ($view !== 'ore'): ?>
                                <?php if ($row === 0): ?><!-- only the matters show how much there is -->
                                    <span class="miner-menu-count" data-miner-menu-count="<?= $view ?>"></span>
                                <?php endif; ?>
                                <span class="miner-menu-news" data-miner-menu-news="<?= $view ?>" hidden><span class="games-visually-hidden">(something to do here)</span></span>
                            <?php endif; ?>
                        </a>
                    <?php endforeach; ?>
                </div>
            <?php endforeach; ?>
        </nav>

        <div class="miner-stage">
        <?php if ($guestGame === null && hbHubIsDevSite()): ?>
            <!-- The test site plays a copy of the player's game (HBHub-MinerDevSaves, see hbHubMinerSavesTable()) -->
            <p class="miner-dev-banner">Test site: this is a copy of your game. Nothing here changes your real one.</p>
        <?php endif; ?>
        <!-- Only while the player is in an Anomaly (renderAnomalyBanner() in spaceOreMiner.js): which, how long it's
             been (or how long is left), the Antimatter towards its goal, and the ways out (keeping the run, or not) -->
        <div class="card miner-anomaly-banner" data-miner-anomaly-banner hidden>
            <span class="miner-anomaly-banner-icon" data-miner-anomaly-banner-icon aria-hidden="true"></span>
            <p class="miner-anomaly-banner-text">
                <strong data-miner-anomaly-banner-name></strong>
                <span data-miner-anomaly-banner-info></span>
            </p>
            <button type="button" class="btn btn-compact btn-game btn-primary" data-miner-anomaly-save>Save and leave</button>
            <button type="button" class="btn btn-compact btn-game btn-secondary" data-miner-anomaly-leave>Leave</button>
        </div>

        <!-- Ore: the asteroid stays put, the store next to it scrolls -->
        <div class="miner-view miner-layout" data-miner-view="ore"<?= $minerView !== 'ore' ? ' hidden' : '' ?>>
            <section class="card card-game miner-mine" aria-labelledby="miner-ore-title">
                <h2 id="miner-ore-title" class="games-visually-hidden">Your asteroid</h2>
                <p class="miner-ore"><span class="miner-ore-number" data-miner-ore>0</span> <span class="miner-ore-unit">ore</span></p>
                <p class="miner-rate"><span data-miner-rate>0</span> ore per second</p>
                <ul class="miner-buffs" data-miner-buffs aria-label="Comet effects and Afterglow"></ul>

                <!-- The buildings you own show up in the picture: around the asteroid in data-miner-scene, and standing on
                     it in data-miner-surface (inside it, so they move with it) -->
                <div class="miner-field" data-miner-field>
                    <div class="miner-scene" data-miner-scene aria-hidden="true"></div>
                    <div class="miner-orbit" data-miner-bot hidden aria-hidden="true"><?= hbHubMinerIcon('robot', 'miner-bot') ?></div>
                    <button type="button" class="miner-asteroid" data-miner-asteroid aria-label="Mine the asteroid" disabled>
                        <span class="miner-crater is-1"></span>
                        <span class="miner-crater is-2"></span>
                        <span class="miner-crater is-3"></span>
                        <span class="miner-crater is-4"></span>
                        <span class="miner-surface" data-miner-surface aria-hidden="true"></span>
                    </button>
                </div>

                <!-- The 3D asteroid's name ("Gold Asteroid", or the skin's), only while it's on ("The 3D asteroid" in
                     spaceOreMiner.js) -->
                <p class="miner-rock-name" data-miner-rock-name hidden></p>
                <p class="miner-click-value"><span data-miner-click>1</span> ore per click</p>
                <p class="miner-save" role="status" data-miner-save>Loading your save…</p>
            </section>

            <section class="card card-game miner-store" aria-labelledby="miner-store-title">
                <h2 id="miner-store-title" class="games-visually-hidden">Store</h2>
                <div class="miner-store-part">
                    <h3 class="miner-store-title">Upgrades</h3>
                    <!-- Only the first row (the three cheapest) until the arrow under it is pointed at or clicked -->
                    <div class="miner-upgrades-box" data-miner-upgrades-box>
                        <ul class="miner-upgrades miner-ore-upgrades" id="miner-ore-upgrades" data-miner-upgrades></ul>
                        <button type="button" class="btn btn-compact miner-upgrades-more" aria-expanded="false" aria-controls="miner-ore-upgrades"
                                data-miner-upgrades-more hidden></button>
                    </div>
                    <p class="casino-hint miner-empty" data-miner-upgrades-empty>Mine some more ore and upgrades will show up here.</p>
                </div>
                <div class="miner-store-part">
                    <div class="miner-store-head">
                        <h3 class="miner-store-title">Buildings</h3>
                        <div class="miner-store-tools">
                            <!-- With Auto Buy: buys buildings and upgrades by itself while it's on (autoBuy() in spaceOreMiner.js) -->
                            <button type="button" class="btn btn-compact btn-game btn-secondary miner-amount miner-auto-switch" aria-pressed="false"
                                    title="Buy buildings and upgrades by itself" data-miner-auto-switch hidden>
                                Auto buy
                            </button>
                            <!-- With Long-Range Hot Keys: the 1-9 and 0 keys buy the last ten buildings instead of the first ten -->
                            <button type="button" class="btn btn-compact btn-game btn-secondary miner-amount miner-key-switch" aria-pressed="false" aria-keyshortcuts="K"
                                    title="Make the 1-9 and 0 keys buy your last ten buildings instead of your first ten (K)" data-miner-key-switch hidden>
                                Late-game keys
                            </button>
                            <!-- With Bulk Buying: A goes through these in turn (the hot keys at the bottom of spaceOreMiner.js).
                                 Max only shows with Max Buying. -->
                            <div class="miner-amounts" role="group" aria-label="How many to buy" data-miner-amounts hidden>
                                <button type="button" class="btn btn-compact btn-game btn-secondary miner-amount is-active" data-amount="1" aria-pressed="true" aria-keyshortcuts="A"
                                        title="Buy 1 at a time (A switches between the amounts)">×1</button>
                                <button type="button" class="btn btn-compact btn-game btn-secondary miner-amount" data-amount="10" aria-pressed="false" aria-keyshortcuts="A"
                                        title="Buy 10 at a time (A switches between the amounts)">×10</button>
                                <button type="button" class="btn btn-compact btn-game btn-secondary miner-amount" data-amount="100" aria-pressed="false" aria-keyshortcuts="A"
                                        title="Buy 100 at a time (A switches between the amounts)">×100</button>
                                <button type="button" class="btn btn-compact btn-game btn-secondary miner-amount" data-amount="max" aria-pressed="false" aria-keyshortcuts="A"
                                        title="Buy as many as you can afford (A switches between the amounts)" hidden>Max</button>
                            </div>
                        </div>
                    </div>
                    <ul class="miner-buildings" data-miner-buildings></ul>
                </div>
            </section>
        </div>

        <!-- Dark Matter: the Warp Jump and what Dark Matter buys. On top (miner-prestige-hero) the portal on one side and
             the jump on the other: the Dark Matter you have, how far along the next jump is and its button. The upgrades
             are under it, cheapest first. spaceOreMiner.js puts is-ready on the section when a jump can be done. -->
        <section class="miner-view card card-game miner-prestige is-dark" aria-labelledby="miner-warp-title" data-miner-view="darkMatter" data-miner-warp-view<?= $minerView !== 'darkMatter' ? ' hidden' : '' ?>>
            <!-- Buying the Milky Way (HBHUB_MINER_MILKY_WAY_COST), once: only there until it's bought. spaceOreMiner.js
                 shows it and lights it up when there's enough Dark Matter. -->
            <div class="card miner-milky-unlock" data-miner-milky-unlock hidden>
                <?= hbHubMinerIcon('milkyWay', 'miner-milky-unlock-icon') ?>
                <div class="miner-milky-unlock-main">
                    <h3 class="miner-milky-unlock-title">The Milky Way</h3>
                    <p class="miner-milky-unlock-text">
                        Unlocks the Milky Way: dig into Earth and the rest of our solar system. You've learned to jump
                        between galaxies, but never looked at your own.
                    </p>
                </div>
                <button type="button" class="btn miner-prestige-btn miner-milky-unlock-btn" data-miner-milky-buy disabled>
                    <span class="miner-prestige-btn-text">Unlock</span>
                    <span class="miner-prestige-btn-gain"><?= number_format(HBHUB_MINER_MILKY_WAY_COST) ?> Dark Matter</span>
                </button>
            </div>
            <div class="card miner-prestige-hero">
                <!-- A dark core bending the light around it, with the rings of what it's pulling in -->
                <div class="miner-prestige-art" aria-hidden="true">
                    <span class="miner-art-ring is-1"></span>
                    <span class="miner-art-ring is-2"></span>
                    <span class="miner-art-ring is-3"></span>
                    <span class="miner-art-core"></span>
                </div>
                <div class="miner-prestige-main">
                    <h2 id="miner-warp-title" class="miner-prestige-title">Warp Jump</h2>
                    <p class="miner-prestige-balance"><span class="miner-prestige-amount" data-miner-dark>0</span> Dark Matter</p>
                    <p class="miner-prestige-bonus"><strong data-miner-warp="bonus">+0%</strong> production from the Dark Matter you've earned</p>
                    <div class="miner-progress">
                        <div class="miner-progress-bar" role="progressbar" aria-labelledby="miner-warp-progress-label"
                             aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" data-miner-warp-progress><span class="miner-progress-fill"></span></div>
                        <p class="miner-progress-label" id="miner-warp-progress-label">
                            <span data-miner-warp="runOre">0</span> of <span data-miner-warp="target"><?= number_format(HBHUB_MINER_WARP_ORE) ?></span> ore mined this run
                        </p>
                    </div>
                    <div class="miner-prestige-actions">
                        <button type="button" class="btn miner-prestige-btn" data-miner-warp-button disabled>
                            <span class="miner-prestige-btn-text">Warp Jump</span>
                            <span class="miner-prestige-btn-gain">+<span data-miner-warp="gain">0</span> Dark Matter</span>
                        </button>
                        <!-- With the Autopilot skill: Warp Jumps by itself while it's on (autoPrestige() in spaceOreMiner.js) -->
                        <button type="button" class="btn btn-compact btn-game btn-secondary miner-amount miner-auto-prestige" aria-pressed="false"
                                title="Warp Jump by itself whenever a jump would multiply your Dark Matter by at least the number next to it" data-miner-auto-warp hidden>
                            Autopilot
                        </button>
                        <!-- How many times as much Dark Matter a jump has to give before Autopilot makes it (4 to start with) -->
                        <label class="miner-auto-times" title="Autopilot waits until a jump would multiply your Dark Matter by at least this much" data-miner-auto-warp-times hidden>
                            &times;<input type="number" class="input input-compact" min="2" step="any" value="4" inputmode="decimal" aria-label="Autopilot jumps at this many times your Dark Matter">
                        </label>
                    </div>
                    <p class="miner-prestige-hint" data-miner-warp-hint></p>
                </div>
            </div>
            <!-- What a Warp Jump does, a point at a time, between the jump and what it buys. The Antimatter, Strange Matter,
                 Engine and Anomalies views have the same (.miner-prestige-facts). -->
            <ul class="miner-prestige-facts" aria-label="How Warp Jumps work">
                <li class="miner-prestige-fact">
                    <?= hbHubMinerIcon('galaxy', 'miner-prestige-fact-icon') ?>
                    <div>
                        <p class="miner-prestige-fact-title">A new galaxy</p>
                        <p class="miner-prestige-fact-text">A Warp Jump starts you over with no ore, buildings or upgrades.</p>
                    </div>
                </li>
                <li class="miner-prestige-fact">
                    <?= hbHubMinerIcon('warp', 'miner-prestige-fact-icon') ?>
                    <div>
                        <p class="miner-prestige-fact-title">Dark Matter for every ore</p>
                        <p class="miner-prestige-fact-text">You get Dark Matter for all the ore you've ever mined, not just this run.</p>
                    </div>
                </li>
                <li class="miner-prestige-fact">
                    <?= hbHubMinerIcon('darkEngine', 'miner-prestige-fact-icon') ?>
                    <div>
                        <p class="miner-prestige-fact-title">+<?= HBHUB_MINER_DARK_BONUS * 100 ?>% each</p>
                        <p class="miner-prestige-fact-text">
                            Each Dark Matter you've earned speeds up all mining until the next Big Crunch, even once it's spent.
                        </p>
                    </div>
                </li>
            </ul>
            <div class="miner-store-head miner-prestige-store-head">
                <h3 class="miner-store-title">Dark Matter upgrades</h3>
                <p class="miner-prestige-owned" data-miner-dark-owned></p>
            </div>
            <ul class="miner-perks" data-miner-dark-upgrades></ul>
        </section>

        <!-- Antimatter: the Big Crunch and what Antimatter buys, built like the Dark Matter view. Locked until there's Dark
             Matter to talk about: then only the picture, dimmed, and the lock show (is-locked on the section). -->
        <section class="miner-view card card-game miner-prestige is-anti is-locked" aria-labelledby="miner-crunch-title" data-miner-view="antimatter" data-miner-crunch-view<?= $minerView !== 'antimatter' ? ' hidden' : '' ?>>
            <div class="card miner-prestige-hero">
                <!-- A white-hot point with the universe's rings falling into it -->
                <div class="miner-prestige-art" aria-hidden="true">
                    <span class="miner-art-ring is-1"></span>
                    <span class="miner-art-ring is-2"></span>
                    <span class="miner-art-ring is-3"></span>
                    <span class="miner-art-core"></span>
                </div>
                <div class="miner-prestige-main">
                    <h2 id="miner-crunch-title" class="miner-prestige-title">Big Crunch</h2>
                    <p class="miner-prestige-balance"><span class="miner-prestige-amount" data-miner-anti>0</span> Antimatter</p>
                    <p class="miner-locked" data-miner-crunch-locked>
                        <?= hbHubMinerIcon('lock', 'miner-locked-icon') ?>
                        Every universe collapses in the end, and what's left when it does is worth more than any ore.
                        Do your first Warp Jump to see it coming.
                    </p>
                    <div data-miner-crunch-section hidden>
                        <p class="miner-prestige-bonus"><strong data-miner-crunch="bonus">+0%</strong> production and Dark Matter from your Antimatter</p>
                        <div class="miner-progress">
                            <div class="miner-progress-bar" role="progressbar" aria-labelledby="miner-crunch-progress-label"
                                 aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" data-miner-crunch-progress><span class="miner-progress-fill"></span></div>
                            <p class="miner-progress-label" id="miner-crunch-progress-label">
                                <span data-miner-crunch="dark">0</span> of <span data-miner-crunch="target"><?= number_format(HBHUB_MINER_CRUNCH_DARK) ?></span> Dark Matter earned this universe
                            </p>
                        </div>
                        <div class="miner-prestige-actions">
                            <button type="button" class="btn miner-prestige-btn" data-miner-crunch-button disabled>
                                <span class="miner-prestige-btn-text">Big Crunch</span>
                                <span class="miner-prestige-btn-gain">+<span data-miner-crunch="gain">0</span> Antimatter</span>
                            </button>
                            <!-- With the Auto Crunch skill: Big Crunches by itself while it's on (autoPrestige() in spaceOreMiner.js) -->
                            <button type="button" class="btn btn-compact btn-game btn-secondary miner-amount miner-auto-prestige" aria-pressed="false"
                                    title="Big Crunch by itself whenever a crunch would multiply the Antimatter you've earned by at least the number next to it" data-miner-auto-crunch hidden>
                                Auto Crunch
                            </button>
                            <!-- The same for Auto Crunch and Antimatter -->
                            <label class="miner-auto-times" title="Auto Crunch waits until a crunch would multiply the Antimatter you've earned by at least this much" data-miner-auto-crunch-times hidden>
                                &times;<input type="number" class="input input-compact" min="2" step="any" value="4" inputmode="decimal" aria-label="Auto Crunch crunches at this many times your Antimatter">
                            </label>
                        </div>
                        <p class="miner-prestige-hint" data-miner-crunch-hint></p>
                    </div>
                </div>
            </div>
            <div data-miner-crunch-section hidden>
                <ul class="miner-prestige-facts" aria-label="How Big Crunches work">
                    <li class="miner-prestige-fact">
                        <?= hbHubMinerIcon('bigCrunch', 'miner-prestige-fact-icon') ?>
                        <div>
                            <p class="miner-prestige-fact-title">The universe collapses</p>
                            <p class="miner-prestige-fact-text">
                                A Big Crunch starts it all over: your Dark Matter and its upgrades go too.
                            </p>
                        </div>
                    </li>
                    <li class="miner-prestige-fact">
                        <?= hbHubMinerIcon('annihilation', 'miner-prestige-fact-icon') ?>
                        <div>
                            <p class="miner-prestige-fact-title">Antimatter for Dark Matter</p>
                            <p class="miner-prestige-fact-text">You get Antimatter for the Dark Matter you earned.</p>
                        </div>
                    </li>
                    <li class="miner-prestige-fact">
                        <?= hbHubMinerIcon('antiComet', 'miner-prestige-fact-icon') ?>
                        <div>
                            <p class="miner-prestige-fact-title">+<?= HBHUB_MINER_ANTI_BONUS * 100 ?>% each</p>
                            <p class="miner-prestige-fact-text">
                                Every Antimatter you've earned makes everything mine faster.
                            </p>
                        </div>
                    </li>
                </ul>
                <div class="miner-store-head miner-prestige-store-head">
                    <h3 class="miner-store-title">Antimatter upgrades</h3>
                    <p class="miner-prestige-owned" data-miner-anti-owned></p>
                </div>
                <ul class="miner-perks" data-miner-anti-upgrades></ul>
            </div>
        </section>

        <!-- Strange Matter: the Big Rip on top, built like the other two, and the skill tree Strange Matter buys under
             it. Locked until the first Big Crunch. The tree (data-miner-tree) is drawn by spaceOreMiner.js from the
             skills' places in HBHUB_MINER_SKILLS: a button per skill, with the lines to the skills it needs behind them.
             Picking one shows it in data-miner-skill-info, over the tree next to it, with the button that learns it. -->
        <section class="miner-view card card-game miner-prestige is-strange is-locked" aria-labelledby="miner-rip-title" data-miner-view="strangeMatter" data-miner-rip-view<?= $minerView !== 'strangeMatter' ? ' hidden' : '' ?>>
            <div class="card miner-prestige-hero">
                <!-- A wobbling strangelet with its three quarks flying round it, one on each orbit -->
                <div class="miner-prestige-art" aria-hidden="true">
                    <span class="miner-art-ring is-1"><span class="miner-art-quark"></span></span>
                    <span class="miner-art-ring is-2"><span class="miner-art-quark"></span></span>
                    <span class="miner-art-ring is-3"><span class="miner-art-quark"></span></span>
                    <span class="miner-art-core"></span>
                </div>
                <div class="miner-prestige-main">
                    <h2 id="miner-rip-title" class="miner-prestige-title">Big Rip</h2>
                    <p class="miner-prestige-balance"><span class="miner-prestige-amount" data-miner-strange>0</span> Strange Matter</p>
                    <p class="miner-locked" data-miner-rip-locked>
                        <?= hbHubMinerIcon('lock', 'miner-locked-icon') ?>
                        Even a collapsing universe leaves the multiverse around it in one piece, but it doesn't have to.
                        Do your first Big Crunch to find out how to tear it apart.
                    </p>
                    <div data-miner-rip-section hidden>
                        <p class="miner-prestige-bonus"><strong data-miner-rip="bonus">+0%</strong> production from the Strange Matter you've earned</p>
                        <div class="miner-progress">
                            <div class="miner-progress-bar" role="progressbar" aria-labelledby="miner-rip-progress-label"
                                 aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" data-miner-rip-progress><span class="miner-progress-fill"></span></div>
                            <p class="miner-progress-label" id="miner-rip-progress-label">
                                <span data-miner-rip="anti">0</span> of <span data-miner-rip="target"><?= number_format(HBHUB_MINER_RIP_ANTI) ?></span> Antimatter earned this multiverse
                            </p>
                        </div>
                        <div class="miner-prestige-actions">
                            <button type="button" class="btn miner-prestige-btn" data-miner-rip-button disabled>
                                <span class="miner-prestige-btn-text">Big Rip</span>
                                <span class="miner-prestige-btn-gain">+<span data-miner-rip="gain">0</span> Strange Matter</span>
                            </button>
                            <!-- With Auto Rip (a Bounce milestone): Big Rips by itself while it's on (autoPrestige() in spaceOreMiner.js) -->
                            <button type="button" class="btn btn-compact btn-game btn-secondary miner-amount miner-auto-prestige" aria-pressed="false"
                                    title="Big Rip by itself whenever a rip would add at least the share of your Strange Matter next to it" data-miner-auto-rip hidden>
                                Auto Rip
                            </button>
                            <label class="miner-auto-times" title="Auto Rip waits until a rip would add at least this share of the Strange Matter you've earned" data-miner-auto-rip-share hidden>
                                +<input type="number" class="input input-compact" min="1" step="any" value="10" inputmode="decimal" aria-label="Auto Rip rips once it would add this many percent of your Strange Matter">%
                            </label>
                        </div>
                        <p class="miner-prestige-hint" data-miner-rip-hint></p>
                    </div>
                </div>
            </div>
            <div data-miner-rip-section hidden>
                <ul class="miner-prestige-facts" aria-label="How Big Rips work">
                    <li class="miner-prestige-fact">
                        <?= hbHubMinerIcon('bigRip', 'miner-prestige-fact-icon') ?>
                        <div>
                            <p class="miner-prestige-fact-title">The multiverse tears</p>
                            <p class="miner-prestige-fact-text">
                                A Big Rip tears reality like wet paper. Everything a Big Crunch takes is gone, and so are
                                your Antimatter and its upgrades. Try not to get attached.
                            </p>
                        </div>
                    </li>
                    <li class="miner-prestige-fact">
                        <?= hbHubMinerIcon('strangelet', 'miner-prestige-fact-icon') ?>
                        <div>
                            <p class="miner-prestige-fact-title">Strange Matter for Antimatter</p>
                            <p class="miner-prestige-fact-text">
                                Nobody knows exactly how much Strange Matter is worth, but Physicists hate
                                this exchange rate.
                            </p>
                        </div>
                    </li>
                    <li class="miner-prestige-fact">
                        <?= hbHubMinerIcon('trophy', 'miner-prestige-fact-icon') ?>
                        <div>
                            <p class="miner-prestige-fact-title">Beat your best</p>
                            <p class="miner-prestige-fact-text">
                                Just like a Warp Jump, you only get what's above all the Strange Matter you've ever earned,
                                so each rip has to beat your best multiverse. Your past self set the bar, and your past self
                                was showing off.
                            </p>
                        </div>
                    </li>
                    <li class="miner-prestige-fact">
                        <?= hbHubMinerIcon('strangeStar', 'miner-prestige-fact-icon') ?>
                        <div>
                            <p class="miner-prestige-fact-title">×<?= HBHUB_MINER_STRANGE_BASE ?> each, for good</p>
                            <p class="miner-prestige-fact-text">
                                Every Strange Matter you've ever earned makes all your mining <?= (HBHUB_MINER_STRANGE_BASE - 1) * 100 ?>% faster, on top of all the
                                ones before it, even after you spend it. There's no ceiling.
                                The accountants have stopped asking. The skills you buy with it below are permanent too.
                            </p>
                        </div>
                    </li>
                </ul>
                <div class="miner-store-head miner-prestige-store-head">
                    <div>
                        <h3 class="miner-store-title">Skill tree</h3>
                        <p class="miner-prestige-store-note">A skill can be learned once every skill linked to the left of it is.</p>
                    </div>
                    <p class="miner-prestige-owned" data-miner-skills-owned></p>
                </div>
                <div class="miner-tree-wrap" data-miner-tree-wrap>
                    <!-- Scrolls sideways on smaller screens, where the tree would be too small to tap -->
                    <div class="miner-tree-scroll" data-miner-tree-scroll>
                        <div class="miner-tree" role="group" aria-label="Skill tree" data-miner-tree></div>
                    </div>
                    <!-- The picked skill, laid over the tree next to it (placeSkillInfo() in spaceOreMiner.js). Hidden
                         until a skill is picked; closed with ×, Escape, a click outside it or a click on the skill again. -->
                    <div class="card miner-skill-info" role="region" aria-labelledby="miner-skill-name" data-miner-skill-info hidden>
                        <div class="miner-skill-info-head">
                            <span class="miner-skill-info-icon" data-miner-skill-icon></span>
                            <div class="miner-skill-info-title">
                                <h4 class="miner-skill-info-name" id="miner-skill-name" data-miner-skill-name></h4>
                                <p class="miner-skill-info-branch" data-miner-skill-branch></p>
                            </div>
                            <button type="button" class="btn btn-compact btn-icon miner-popup-close" data-miner-skill-close aria-label="Close">&times;</button>
                        </div>
                        <p class="miner-skill-info-text" data-miner-skill-text></p>
                        <p class="miner-skill-info-needs" data-miner-skill-needs></p>
                        <button type="button" class="btn miner-prestige-btn miner-skill-learn" data-miner-skill-learn>
                            <span class="miner-prestige-btn-text">Learn</span>
                            <span class="miner-prestige-btn-gain" data-miner-skill-cost></span>
                        </button>
                    </div>
                </div>
            </div>
        </section>

        <!-- Big Bounce: the fourth prestige (HBHUB_MINER_BOUNCE_*), built like the other three. Locked until the first
             Big Rip; the bar is the ore mined this run towards the goal. Under it how it works and the milestones, a
             card each (renderBounce() in spaceOreMiner.js). -->
        <section class="miner-view card card-game miner-prestige is-bounce is-locked" aria-labelledby="miner-bounce-title" data-miner-view="bigBounce" data-miner-bounce-view<?= $minerView !== 'bigBounce' ? ' hidden' : '' ?>>
            <div class="card miner-prestige-hero">
                <!-- A ball that falls, squashes on the floor and bounces back up, with its shadow -->
                <div class="miner-prestige-art" aria-hidden="true">
                    <span class="miner-art-floor"></span>
                    <span class="miner-art-ball"></span>
                </div>
                <div class="miner-prestige-main">
                    <h2 id="miner-bounce-title" class="miner-prestige-title">Big Bounce</h2>
                    <p class="miner-prestige-balance"><span class="miner-prestige-amount" data-miner-bounce-points>0</span> Big Bounces</p>
                    <p class="miner-locked" data-miner-bounce-locked>
                        <?= hbHubMinerIcon('lock', 'miner-locked-icon') ?>
                        Some say a torn multiverse doesn't end, it just bounces. Do your first Big Rip to see how high.
                    </p>
                    <div data-miner-bounce-section hidden>
                        <p class="miner-prestige-bonus"><strong data-miner-bounce="bonus">×1</strong> production from <span data-miner-bounce="count">0 Big Bounces</span></p>
                        <div class="miner-progress">
                            <div class="miner-progress-bar" role="progressbar" aria-labelledby="miner-bounce-progress-label"
                                 aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" data-miner-bounce-progress><span class="miner-progress-fill"></span></div>
                            <p class="miner-progress-label" id="miner-bounce-progress-label">
                                <span data-miner-bounce="ore">0</span> of <span data-miner-bounce="target"><?= htmlspecialchars(sprintf('%.0e', HBHUB_MINER_BOUNCE_GOAL)) ?></span> ore mined this run
                            </p>
                        </div>
                        <div class="miner-prestige-actions">
                            <button type="button" class="btn miner-prestige-btn" data-miner-bounce-button disabled>
                                <span class="miner-prestige-btn-text">Big Bounce</span>
                                <span class="miner-prestige-btn-gain">Bounce number <span data-miner-bounce="gain">1</span></span>
                            </button>
                            <!-- With Auto Bounce (the milestone at <?= HBHUB_MINER_BOUNCE_NODES['autoBounce']['at'] ?> bounces): Big Bounces by itself while it's on (autoPrestige() in spaceOreMiner.js) -->
                            <button type="button" class="btn btn-compact btn-game btn-secondary miner-amount miner-auto-prestige" aria-pressed="false"
                                    title="Big Bounce by itself as soon as one can be done, at most every <?= intdiv(HBHUB_MINER_REBIRTH_MIN_SECONDS, 60) ?> minutes" data-miner-auto-bounce hidden>
                                Auto Bounce
                            </button>
                        </div>
                        <p class="miner-prestige-hint" data-miner-bounce-hint></p>
                    </div>
                </div>
            </div>
            <div data-miner-bounce-section hidden>
                <ul class="miner-prestige-facts" aria-label="How Big Bounces work">
                    <li class="miner-prestige-fact">
                        <?= hbHubMinerIcon('bigBang', 'miner-prestige-fact-icon') ?>
                        <div>
                            <p class="miner-prestige-fact-title">Everything bounces</p>
                            <p class="miner-prestige-fact-text">
                                Everything a Big Rip takes is gone, and so are your Strange Matter and your skills. Your
                                achievements, Project Starbound, Anomalies, the Milky Way and your Star Shards stay. The
                                first bounce gives you Strange Memory and Muscle Memory, which keep a tenth of your Strange
                                Matter and all your skills.
                            </p>
                        </div>
                    </li>
                    <li class="miner-prestige-fact">
                        <?= hbHubMinerIcon('chartDown', 'miner-prestige-fact-icon') ?>
                        <div>
                            <p class="miner-prestige-fact-title">Faster every time, up to <?= HBHUB_MINER_BOUNCE_BONUS_MAX ?></p>
                            <p class="miner-prestige-fact-text">
                                Your first bounce multiplies all your mining by 10<sup><?= (int) round(log10(HBHUB_MINER_BOUNCE_BONUS_FIRST)) ?></sup>,
                                and each one after it by <?= number_format(HBHUB_MINER_BOUNCE_BONUS) ?> more, for good, up to
                                your <?= HBHUB_MINER_BOUNCE_BONUS_MAX ?>th. The goal stays the same, so every run gets quicker.
                            </p>
                        </div>
                    </li>
                    <li class="miner-prestige-fact">
                        <?= hbHubMinerIcon('hourglass', 'miner-prestige-fact-icon') ?>
                        <div>
                            <p class="miner-prestige-fact-title">At least <?= intdiv(HBHUB_MINER_REBIRTH_MIN_SECONDS, 60) ?> minutes apart</p>
                            <p class="miner-prestige-fact-text">
                                However fast a run goes, a bounce needs <?= intdiv(HBHUB_MINER_REBIRTH_MIN_SECONDS, 60) ?> minutes
                                since the last one. Even a bouncing ball needs a moment in the air.
                            </p>
                        </div>
                    </li>
                    <li class="miner-prestige-fact">
                        <?= hbHubMinerIcon('strangeStar', 'miner-prestige-fact-icon') ?>
                        <div>
                            <p class="miner-prestige-fact-title">After that, the Milky Way</p>
                            <p class="miner-prestige-fact-text">
                                Past your <?= HBHUB_MINER_BOUNCE_BONUS_MAX ?>th bounce, each one makes digging in the Milky Way
                                faster instead: a little less each time, never quite +<?= number_format(HBHUB_MINER_BOUNCE_MILKY_CAP * 100) ?>%.
                                Your first <?= HBHUB_MINER_BOUNCE_BONUS_MAX ?> also add <?= number_format(HBHUB_MINER_BOUNCE_KNOWLEDGE) ?>
                                Human Knowledge times their number.
                            </p>
                        </div>
                    </li>
                </ul>
                <div class="miner-store-head miner-prestige-store-head">
                    <div>
                        <h3 class="miner-store-title">Milestones</h3>
                        <p class="miner-prestige-store-note">Each comes with a number of Big Bounces, kept for good.</p>
                    </div>
                    <p class="miner-prestige-owned" data-miner-bounce-owned></p>
                </div>
                <ul class="miner-shop-list miner-bounce-tree" aria-label="Milestones" data-miner-bounce-tree></ul>
            </div>
        </section>

        <!-- Engine: the Cosmic Engine the whole site builds together, built like the other views. On top the Engine
             drawn as a rocket being built, the stage being built, its parts and its lock; under it what you can give, today's Starbound Shifts, every stage with
             its perk, and who gave the most and last. All filled in by spaceOreMiner.js (renderEngine()) from every
             save's answer. -->
        <section class="miner-view card card-game miner-prestige is-engine" aria-labelledby="miner-engine-title" data-miner-view="starbound" data-miner-engine-view<?= $minerView !== 'starbound' ? ' hidden' : '' ?>>
            <div class="card miner-prestige-hero">
                <!-- The Engine as a rocket on its launch pad, one part for each stage (renderRocket() in spaceOreMiner.js).
                     Parts of stages done are in Project Starbound's paint (data-engine), the stage being built fills up from the
                     bottom as parts come in (a copy of it in data-miner-rocket-fill, clipped at the line, with the welder
                     on the line and the crane's hook at its top), and the rest are blueprint outlines. data-miner-rocket-part
                     is the stage in Project Starbound counting from 0, data-box its x1 y1 x2 y2 here. They're drawn back to front,
                     so not in stage order. Builds done before this one fly in the sky (data-miner-rocket-fleet). -->
                <div class="miner-rocket-art">
                    <svg class="miner-rocket" viewBox="0 0 240 320" role="img" aria-label="Project Starbound, drawn as a rocket being built" data-miner-rocket>
                        <defs>
                            <!-- The hull's shine, round like a can: dark at the edges, light in the middle -->
                            <linearGradient id="miner-rocket-shine">
                                <stop offset="0" class="is-shade"></stop>
                                <stop offset="0.35" class="is-hull"></stop>
                                <stop offset="0.5" class="is-light"></stop>
                                <stop offset="0.65" class="is-hull"></stop>
                                <stop offset="1" class="is-shade"></stop>
                            </linearGradient>
                            <clipPath id="miner-rocket-clip"><rect x="0" y="320" width="240" height="0" data-miner-rocket-clip></rect></clipPath>
                        </defs>
                        <g data-miner-rocket-fleet></g>

                        <!-- The crane on the right, its trolley over the part being built -->
                        <g class="miner-rocket-crane">
                            <path class="is-line" d="M214 296 V12 M20 12 H232 M214 30 L232 12 M214 30 L196 12 M214 60 H220 M214 120 H220 M214 180 H220 M214 240 H220"></path>
                            <line class="miner-rocket-cable" x1="120" y1="14" x2="120" y2="40" data-miner-rocket-cable></line>
                            <rect class="miner-rocket-trolley" x="114" y="9" width="12" height="6" rx="1" data-miner-rocket-trolley></rect>
                        </g>
                        <rect class="miner-rocket-ground" x="0" y="296" width="240" height="24"></rect>
                        <path class="miner-rocket-pad" d="M66 284 H174 L180 296 H60 Z"></path>

                        <!-- The tower: Scaffolding and the Countdown Clock on top -->
                        <g class="miner-rocket-part" data-miner-rocket-part="0" data-box="26 56 62 296">
                            <path class="is-line" d="M32 296 V60 M56 296 V60 M32 272 H56 M32 224 H56 M32 176 H56 M32 128 H56 M32 80 H56 M32 296 L56 272 L32 248 L56 224 L32 200 L56 176 L32 152 L56 128 L32 104 L56 80"></path>
                            <rect class="is-metal" x="26" y="56" width="36" height="5" rx="1"></rect>
                        </g>
                        <g class="miner-rocket-part" data-miner-rocket-part="22" data-box="14 30 74 56">
                            <path class="is-line" d="M36 52 V56 M52 52 V56"></path>
                            <rect class="is-screen" x="14" y="30" width="60" height="22" rx="3"></rect>
                            <text class="miner-rocket-clock" x="44" y="45" text-anchor="middle" data-miner-rocket-clock>T-25</text>
                        </g>

                        <!-- The rocket itself, which lifts off once it's done -->
                        <g class="miner-rocket-ship">
                            <g class="miner-rocket-part" data-miner-rocket-part="24" data-box="100 284 140 318">
                                <path class="is-flame" d="M100 284 Q102 304 120 318 Q138 304 140 284 Z"></path>
                                <path class="is-flame-core" d="M108 284 Q110 298 120 307 Q130 298 132 284 Z"></path>
                            </g>
                            <g class="miner-rocket-part" data-miner-rocket-part="10" data-box="74 216 166 280">
                                <path class="is-hull-2" d="M95 216 L74 262 L74 280 L95 258 Z M145 216 L166 262 L166 280 L145 258 Z"></path>
                            </g>
                            <g class="miner-rocket-part" data-miner-rocket-part="7" data-box="84 150 156 194">
                                <rect class="is-hull-2" x="84" y="150" width="11" height="44" rx="4"></rect>
                                <rect class="is-hull-2" x="145" y="150" width="11" height="44" rx="4"></rect>
                                <circle class="is-lamp" cx="89.5" cy="188" r="2"></circle>
                                <circle class="is-lamp is-2" cx="150.5" cy="188" r="2"></circle>
                            </g>
                            <g class="miner-rocket-part" data-miner-rocket-part="21" data-box="84 167 156 183">
                                <path class="is-coil" d="M86 168 l7 3 l-7 3 l7 3 l-7 3 l7 3 M147 168 l7 3 l-7 3 l7 3 l-7 3 l7 3"></path>
                            </g>
                            <g class="miner-rocket-part" data-miner-rocket-part="11" data-box="96 252 144 266">
                                <rect class="is-metal" x="97" y="252" width="4" height="14" rx="1"></rect>
                                <rect class="is-metal" x="139" y="252" width="4" height="14" rx="1"></rect>
                            </g>
                            <g class="miner-rocket-part" data-miner-rocket-part="12" data-box="103 254 137 264">
                                <rect class="is-metal" x="103" y="254" width="34" height="10" rx="3"></rect>
                                <rect class="is-glow" x="108" y="257" width="24" height="4" rx="2"></rect>
                            </g>
                            <g class="miner-rocket-part" data-miner-rocket-part="13" data-box="100 264 140 284">
                                <path class="is-metal" d="M109 264 H131 L140 284 H100 Z"></path>
                                <path class="is-line" d="M105 274 H135"></path>
                            </g>
                            <!-- Stages 16 and 20 draw nothing on the rocket, their groups only give the welder a spot to work on -->
                            <g class="miner-rocket-part" data-miner-rocket-part="20" data-box="84 264 156 277"></g>
                            <g class="miner-rocket-part" data-miner-rocket-part="1" data-box="95 214 145 250">
                                <rect class="is-hull" x="95" y="214" width="50" height="36"></rect>
                                <rect class="is-metal" x="110" y="220" width="20" height="18" rx="2"></rect>
                            </g>
                            <g class="miner-rocket-part" data-miner-rocket-part="3" data-box="95 178 145 214">
                                <rect class="is-hull" x="95" y="178" width="50" height="36"></rect>
                                <circle class="is-glass" cx="110" cy="196" r="4"></circle>
                                <circle class="is-glass" cx="120" cy="196" r="4"></circle>
                                <circle class="is-glass" cx="130" cy="196" r="4"></circle>
                            </g>
                            <g class="miner-rocket-part" data-miner-rocket-part="5" data-box="95 142 145 178">
                                <rect class="is-hull" x="95" y="142" width="50" height="36"></rect>
                                <circle class="is-metal" cx="120" cy="160" r="11"></circle>
                                <circle class="is-glow" cx="120" cy="160" r="6"></circle>
                            </g>
                            <g class="miner-rocket-part" data-miner-rocket-part="15" data-box="95 106 145 142">
                                <rect class="is-hull" x="95" y="106" width="50" height="36"></rect>
                                <!-- The Star Charts: a round chart window across from the Navigation Computer, a constellation on it -->
                                <circle class="is-screen is-chart" cx="132.5" cy="117.5" r="7.5"></circle>
                                <path class="is-stars" d="M128.5 120 L130.5 115.5 L134 117.5 L136.5 113.5 M134 117.5 L135.5 121"></path>
                                <path class="is-glow" d="M130.5 113.3 L131.1 114.9 L132.7 115.5 L131.1 116.1 L130.5 117.7 L129.9 116.1 L128.3 115.5 L129.9 114.9 Z"></path>
                                <circle class="is-glow" cx="128.5" cy="120" r="0.8"></circle>
                                <circle class="is-glow" cx="134" cy="117.5" r="0.8"></circle>
                                <circle class="is-glow" cx="136.5" cy="113.5" r="0.8"></circle>
                                <circle class="is-glow" cx="135.5" cy="121" r="0.8"></circle>
                            </g>
                            <g class="miner-rocket-part" data-miner-rocket-part="18" data-box="95 30 145 106">
                                <path class="is-line" d="M120 42 V30"></path>
                                <path class="is-hull" d="M95 106 C95 76 106 56 120 40 C134 56 145 76 145 106 Z"></path>
                                <ellipse class="is-glass" cx="120" cy="82" rx="8" ry="10"></ellipse>
                            </g>
                            <g class="miner-rocket-part" data-miner-rocket-part="6" data-box="101 146 139 246">
                                <path class="is-pipe" d="M103 148 V238 Q103 244 109 244 H131 Q137 244 137 238 V148"></path>
                            </g>
                            <g class="miner-rocket-part" data-miner-rocket-part="8" data-box="84 155 156 164">
                                <path class="is-wire" d="M86 157 H110 M86 162 H110 M130 157 H154 M130 162 H154"></path>
                            </g>
                            <g class="miner-rocket-part" data-miner-rocket-part="17" data-box="100 111 115 124">
                                <rect class="is-screen" x="100" y="111" width="15" height="13" rx="2"></rect>
                                <circle class="is-lamp" cx="104" cy="117.5" r="1.5"></circle>
                                <circle class="is-lamp is-2" cx="107.5" cy="117.5" r="1.5"></circle>
                                <circle class="is-lamp is-3" cx="111" cy="117.5" r="1.5"></circle>
                            </g>
                            <g class="miner-rocket-part" data-miner-rocket-part="16" data-box="86 117 154 131"></g>
                            <g class="miner-rocket-part" data-miner-rocket-part="14" data-box="93 246 147 254">
                                <rect class="is-trim" x="93" y="246" width="54" height="8" rx="2"></rect>
                            </g>
                            <g class="miner-rocket-part" data-miner-rocket-part="4" data-box="93 210 147 218">
                                <rect class="is-trim" x="93" y="210" width="54" height="8" rx="2"></rect>
                            </g>
                            <g class="miner-rocket-part" data-miner-rocket-part="9" data-box="93 174 147 182">
                                <rect class="is-trim" x="93" y="174" width="54" height="8" rx="2"></rect>
                            </g>
                            <g class="miner-rocket-part" data-miner-rocket-part="19" data-box="93 138 147 146">
                                <rect class="is-trim" x="93" y="138" width="54" height="8" rx="2"></rect>
                            </g>
                        </g>

                        <!-- From the tower to the rocket: the Fuel Lines and the Launch Clamps, let go at lift-off -->
                        <g class="miner-rocket-part is-hoses" data-miner-rocket-part="2" data-box="56 194 95 240">
                            <path class="is-hose" d="M56 232 Q76 242 95 232 M56 194 Q76 204 95 194"></path>
                        </g>
                        <g class="miner-rocket-part is-clamps" data-miner-rocket-part="23" data-box="56 114 97 210">
                            <path class="is-line is-thick" d="M56 120 H92 M56 204 H92"></path>
                            <rect class="is-hull-2" x="90" y="114" width="7" height="12" rx="1"></rect>
                            <rect class="is-hull-2" x="90" y="198" width="7" height="12" rx="1"></rect>
                        </g>

                        <!-- The stage being built: its filled-in part, the welder on the line, or a padlock while it waits on its lock -->
                        <g class="miner-rocket-fill" clip-path="url(#miner-rocket-clip)" data-miner-rocket-fill></g>
                        <g class="miner-rocket-welder" data-miner-rocket-welder>
                            <circle class="is-ball" r="4"></circle>
                            <path class="is-spark" d="M0 0 L-7 -5 M0 0 L7 -6 M0 0 L-5 6 M0 0 L6 5"></path>
                        </g>
                        <g class="miner-rocket-padlock" data-miner-rocket-padlock>
                            <path class="is-shackle" d="M-6 -2 V-7 A6 6 0 0 1 6 -7 V-2"></path>
                            <rect x="-9" y="-2" width="18" height="14" rx="3"></rect>
                            <circle class="is-hole" cx="0" cy="5" r="2"></circle>
                        </g>
                        <g class="miner-rocket-smoke">
                            <circle cx="66" cy="300" r="10"></circle>
                            <circle cx="174" cy="300" r="10"></circle>
                            <circle cx="88" cy="296" r="14"></circle>
                            <circle cx="152" cy="296" r="14"></circle>
                            <circle cx="120" cy="302" r="16"></circle>
                        </g>
                    </svg>
                </div>
                <div class="miner-prestige-main">
                    <h2 id="miner-engine-title" class="miner-prestige-title"><span data-miner-engine="title">Project Starbound</span> <span data-miner-engine="number"></span></h2>
                    <p class="miner-prestige-balance"><span class="miner-prestige-amount" data-miner-engine="name">Loading…</span></p>
                    <p class="miner-prestige-bonus" data-miner-engine="stage"></p>
                    <!-- One pip a stage, the same as the rocket (only for the mouse: the Stages list below says it all) -->
                    <ol class="miner-rocket-track" aria-hidden="true" data-miner-rocket-track></ol>
                    <div class="miner-progress">
                        <div class="miner-progress-bar" role="progressbar" aria-labelledby="miner-engine-progress-label"
                             aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" data-miner-engine-progress><span class="miner-progress-fill"></span></div>
                        <p class="miner-progress-label" id="miner-engine-progress-label">
                            <span data-miner-engine="parts">0</span> of <span data-miner-engine="cost">0</span> Starbound Parts
                            (<span data-miner-engine="total">0</span> given in all)
                        </p>
                    </div>
                    <p class="miner-prestige-hint" data-miner-engine-lock hidden></p>
                    <!-- Until the player has earned HBHUB_MINER_ENGINE_STRANGE Strange Matter only the rocket and its
                         progress show, with this in place of the rest (data-miner-engine-section, renderEngineLocked()) -->
                    <p class="miner-locked" data-miner-engine-locked hidden>
                        <?= hbHubMinerIcon('lock', 'miner-locked-icon') ?>
                        Out on the launch pad, every miner on HB Hub is building something together, part by part. Only
                        a proven crew gets to help: earn <?= number_format(HBHUB_MINER_ENGINE_STRANGE) ?> Strange Matter to join them.
                    </p>
                </div>
            </div>
            <ul class="miner-prestige-facts" aria-label="How Project Starbound works" data-miner-engine-section hidden>
                <li class="miner-prestige-fact">
                    <?= hbHubMinerIcon('buddies', 'miner-prestige-fact-icon') ?>
                    <div>
                        <p class="miner-prestige-fact-title">Built by everyone</p>
                        <p class="miner-prestige-fact-text">
                            Everyone builds it together, one stage at a time, out of Rocket Parts. Anyone who has
                            earned <?= number_format(HBHUB_MINER_ENGINE_STRANGE) ?> Strange Matter can give parts.
                        </p>
                    </div>
                </li>
                <li class="miner-prestige-fact">
                    <?= hbHubMinerIcon('sparkles', 'miner-prestige-fact-icon') ?>
                    <div>
                        <p class="miner-prestige-fact-title">Perks for all</p>
                        <p class="miner-prestige-fact-text">Each stage finished gives everyone who plays its perk, for good.</p>
                    </div>
                </li>
                <li class="miner-prestige-fact">
                    <?= hbHubMinerIcon('blueprint', 'miner-prestige-fact-icon') ?>
                    <div>
                        <p class="miner-prestige-fact-title">Watch it grow</p>
                        <p class="miner-prestige-fact-text">
                            Each stage done adds its part to the rocket, and the one being built fills up as parts come in.
                            Point at a part to see its stage.
                        </p>
                    </div>
                </li>
            </ul>

            <!-- Under the facts: the Supply Bay across the top (giving parts from ore or Strange Matter, side by side),
                 then today's Shifts, the top contributors and the latest parts next to each other, the Hall, and the
                 stages last, a folding block per section. Each box has its icon on a tile in its head, like the Shard
                 Shop's items. -->
            <div class="miner-engine-grid" data-miner-engine-section hidden>
                <section class="card miner-engine-card is-wide is-give" aria-labelledby="miner-engine-give-title">
                    <div class="miner-engine-head">
                        <?= hbHubMinerIcon('crates', 'miner-engine-head-icon') ?>
                        <div class="miner-engine-head-text">
                            <h3 class="miner-store-title" id="miner-engine-give-title">Supply Bay</h3>
                            <p class="miner-engine-sub">Send parts to the launch pad. They go on the stage being built straight away.</p>
                        </div>
                        <p class="miner-engine-chip" data-miner-engine="mine" hidden></p>
                    </div>
                    <p class="miner-engine-note" data-miner-engine-give-note hidden></p>
                    <div class="miner-engine-gives">
                        <!-- From ore: one at a time, each dearer than the one before, with a dot for each of today's parts
                             (data-miner-engine-slots, filled in for the ones given) -->
                        <div class="card miner-engine-give is-ore">
                            <div class="miner-engine-give-head">
                                <?= hbHubMinerIcon('orePile', 'miner-engine-give-icon') ?>
                                <div>
                                    <p class="miner-engine-give-name">From ore</p>
                                    <p class="miner-engine-give-price"><span data-miner-engine="oreCost">0</span> ore for the next part</p>
                                </div>
                            </div>
                            <div class="miner-engine-slots">
                                <ol class="miner-engine-slot-list" aria-hidden="true" data-miner-engine-slots></ol>
                                <span class="miner-engine-slot-text" data-miner-engine="oreLeft"></span>
                            </div>
                            <button type="button" class="btn miner-prestige-btn miner-engine-give-btn" data-miner-donate="ore" disabled>
                                <span class="miner-prestige-btn-text">Give 1 part</span>
                                <span class="miner-prestige-btn-gain">for <span data-miner-engine="oreCostButton"></span> ore</span>
                            </button>
                            <p class="miner-engine-small" data-miner-engine="oreShare" hidden></p>
                            <p class="miner-engine-small">
                                The first of the day costs <?= hbHubMinerSkillNumber(HBHUB_MINER_ENGINE_ORE_PART) ?> ore and each next one ten
                                times as much, <?= HBHUB_MINER_ENGINE_ORE_PARTS ?> a day at most (more with some perks).
                            </p>
                        </div>
                        <!-- From Strange Matter: as many as you like, picked with the - and + buttons, the box or Max -->
                        <div class="card miner-engine-give is-strange">
                            <div class="miner-engine-give-head">
                                <?= hbHubMinerIcon('strangelet', 'miner-engine-give-icon') ?>
                                <div>
                                    <p class="miner-engine-give-name">From Strange Matter</p>
                                    <p class="miner-engine-give-price"><?= HBHUB_MINER_ENGINE_STRANGE_PART ?> Strange Matter a part, <span data-miner-engine="strangeHave">0</span> to spend</p>
                                </div>
                            </div>
                            <div class="miner-engine-stepper">
                                <button type="button" class="btn btn-compact miner-engine-step" aria-label="One part fewer" data-miner-donate-step="-1">&minus;</button>
                                <label class="miner-engine-count">
                                    <span class="games-visually-hidden">Parts from Strange Matter</span>
                                    <input type="number" class="input input-compact" min="1" step="1" value="1" inputmode="numeric" data-miner-donate-count>
                                </label>
                                <button type="button" class="btn btn-compact miner-engine-step" aria-label="One part more" data-miner-donate-step="1">+</button>
                                <button type="button" class="btn btn-compact miner-engine-step is-max" data-miner-donate-max>Max</button>
                            </div>
                            <button type="button" class="btn miner-prestige-btn miner-engine-give-btn" data-miner-donate="strange" disabled>
                                <span class="miner-prestige-btn-text" data-miner-engine="strangeParts">Give 1 part</span>
                                <span class="miner-prestige-btn-gain">for <span data-miner-engine="strangeCost"></span> Strange Matter</span>
                            </button>
                            <p class="miner-engine-small">Giving it doesn't make you mine slower: the bonus counts all you've earned.</p>
                        </div>
                    </div>
                </section>

                <section class="card miner-engine-card is-shifts" aria-labelledby="miner-shifts-title">
                    <div class="miner-engine-head">
                        <?= hbHubMinerIcon('clipboard', 'miner-engine-head-icon') ?>
                        <div class="miner-engine-head-text">
                            <h3 class="miner-store-title" id="miner-shifts-title">Today's Shifts</h3>
                            <p class="miner-engine-sub" data-miner-shifts-reset></p>
                        </div>
                        <p class="miner-engine-chip" data-miner-shifts-done></p>
                    </div>
                    <ul class="miner-shifts" data-miner-shifts></ul>
                    <p class="miner-engine-small" data-miner-shifts-note></p>
                </section>

                <section class="card miner-engine-card is-top" aria-labelledby="miner-engine-top-title">
                    <div class="miner-engine-head">
                        <?= hbHubMinerIcon('podium', 'miner-engine-head-icon') ?>
                        <div class="miner-engine-head-text">
                            <h3 class="miner-store-title" id="miner-engine-top-title">Top contributors</h3>
                            <p class="miner-engine-sub">To this build</p>
                        </div>
                    </div>
                    <ol class="miner-engine-list" data-miner-engine-top></ol>
                    <?php if ($guestGame === null): ?>
                        <a class="miner-engine-more" href="/games/ore-mining-inc/leaderboard?board=starbound">Everyone who has given parts &rarr;</a>
                    <?php endif; ?>
                </section>

                <section class="card miner-engine-card is-feed" aria-labelledby="miner-engine-feed-title">
                    <div class="miner-engine-head">
                        <?= hbHubMinerIcon('radar', 'miner-engine-head-icon') ?>
                        <div class="miner-engine-head-text">
                            <h3 class="miner-store-title" id="miner-engine-feed-title">Latest parts</h3>
                            <p class="miner-engine-sub">Coming in to the launch pad</p>
                        </div>
                    </div>
                    <ul class="miner-engine-list miner-engine-feed" data-miner-engine-feed></ul>
                </section>

                <!-- Every Engine done so far, once the Starforge's Alloy Bins are (the hall perk, renderEngineHall()) -->
                <section class="card miner-engine-card is-wide" aria-labelledby="miner-engine-hall-title" data-miner-engine-hall hidden>
                    <div class="miner-engine-head">
                        <?= hbHubMinerIcon('trophy', 'miner-engine-head-icon') ?>
                        <div class="miner-engine-head-text">
                            <h3 class="miner-store-title" id="miner-engine-hall-title">Starbound Hall</h3>
                            <p class="miner-engine-sub">Every build finished so far</p>
                        </div>
                    </div>
                    <ul class="miner-engine-hall" data-miner-engine-hall-list></ul>
                </section>

                <!-- A folding block per section (renderEngineStages()): the one being built open, the rest folded with how
                     far along they are on the outside -->
                <section class="card miner-engine-card is-wide is-stages" aria-labelledby="miner-engine-stages-title">
                    <div class="miner-engine-head">
                        <?= hbHubMinerIcon('blueprint', 'miner-engine-head-icon') ?>
                        <div class="miner-engine-head-text">
                            <h3 class="miner-store-title" id="miner-engine-stages-title">Stages</h3>
                            <p class="miner-engine-sub">Every stage of this build and the perk it gives everyone</p>
                        </div>
                        <p class="miner-engine-chip" data-miner-engine-stages-done></p>
                    </div>
                    <div class="miner-engine-stages" data-miner-engine-stages></div>
                </section>
            </div>
        </section>

        <!-- Anomalies: the challenge runs, by tier (HBHUB_MINER_ANOMALY_TIERS), each with its rule, goal, parts, best time
             and badge, and a button to go in. Filled in by spaceOreMiner.js (renderAnomalies()). -->
        <section class="miner-view card card-game miner-prestige is-anomaly" aria-labelledby="miner-anomalies-title" data-miner-view="anomalies"<?= $minerView !== 'anomalies' ? ' hidden' : '' ?>>
            <div class="card miner-prestige-hero">
                <!-- A little universe with one rule changed: a galaxy in an orb, cut into bands that jerk out of line
                     every few seconds, a broken ring round it and dead pixels blinking on -->
                <div class="miner-prestige-art" aria-hidden="true">
                    <span class="miner-art-ring is-1"></span>
                    <span class="miner-art-bit is-1"></span>
                    <span class="miner-art-bit is-2"></span>
                    <span class="miner-art-bit is-3"></span>
                    <span class="miner-art-bit is-4"></span>
                    <span class="miner-art-core"></span>
                    <?php for ($slice = 1; $slice <= 5; $slice++): ?>
                        <span class="miner-art-slice is-<?= $slice ?>"></span>
                    <?php endfor; ?>
                </div>
                <div class="miner-prestige-main">
                    <h2 id="miner-anomalies-title" class="miner-prestige-title">Anomalies</h2>
                    <p class="miner-prestige-balance"><span class="miner-prestige-amount" data-miner-anomalies-count>0</span> finished</p>
                    <!-- Every Anomaly's badge in a row, lit once it's finished (renderAnomalies()) -->
                    <ul class="miner-anomaly-badges" aria-label="Badges" data-miner-anomalies-badges></ul>
                    <p class="miner-prestige-hint" data-miner-anomalies-now></p>
                    <!-- With the Tool Racks perk: the last Anomaly or stack gone into, again (renderAgain()) -->
                    <button type="button" class="btn btn-compact btn-game btn-primary" data-miner-anomaly-again hidden>Again</button>
                    <!-- Until the player has earned HBHUB_MINER_ANOMALY_STRANGE Strange Matter, this shows in place of
                         everything under the hero (data-miner-anomalies-open, renderAnomalies()) -->
                    <p class="miner-locked" data-miner-anomalies-locked hidden>
                        <?= hbHubMinerIcon('lock', 'miner-locked-icon') ?>
                        Somewhere out there are universes where the rules are wrong, but they're far too unstable to
                        step into. Earn <?= number_format(HBHUB_MINER_ANOMALY_STRANGE) ?> Strange Matter to hold one open.
                    </p>
                </div>
            </div>
            <div data-miner-anomalies-open>
            <ul class="miner-prestige-facts" aria-label="How Anomalies work">
                <li class="miner-prestige-fact">
                    <?= hbHubMinerIcon('question', 'miner-prestige-fact-icon') ?>
                    <div>
                        <p class="miner-prestige-fact-title">One rule changed</p>
                        <p class="miner-prestige-fact-text">
                            Earn its goal of Antimatter to finish it. Tiers I and II keep your skill tree and Strange Matter;
                            Tier III starts you from nothing.
                        </p>
                    </div>
                </li>
                <li class="miner-prestige-fact">
                    <?= hbHubMinerIcon('blueprint', 'miner-prestige-fact-icon') ?>
                    <div>
                        <p class="miner-prestige-fact-title">Parts for Project Starbound</p>
                        <p class="miner-prestige-fact-text">
                            All its parts the first time each build and on a new best time,
                            <?= HBHUB_MINER_ANOMALY_REPEAT * 100 ?>% otherwise.
                        </p>
                    </div>
                </li>
                <li class="miner-prestige-fact">
                    <?= hbHubMinerIcon('cometTail', 'miner-prestige-fact-icon') ?>
                    <div>
                        <p class="miner-prestige-fact-title">Afterglow</p>
                        <p class="miner-prestige-fact-text">
                            Your own game mines <?= HBHUB_MINER_AFTERGLOW_TIMES ?>× as much for 1 h (Tier I), 3 h (II),
                            12 h (III) or 24 h (The Gauntlet), stacks added up. Adds onto any still running, up to
                            <?= HBHUB_MINER_AFTERGLOW_MAX_MS / 3600000 ?> h ahead.
                        </p>
                    </div>
                </li>
                <li class="miner-prestige-fact">
                    <?= hbHubMinerIcon('trophy', 'miner-prestige-fact-icon') ?>
                    <div>
                        <p class="miner-prestige-fact-title">A world apart</p>
                        <p class="miner-prestige-fact-text">
                            Doesn't count towards your stats or the leaderboard, but has achievements of its own.
                        </p>
                    </div>
                </li>
            </ul>
            <!-- Under the facts, built like Project Starbound's boxes (.miner-engine-card): the saved Anomalies across the
                 top (only when there are any), this week's Anomaly and the stack builder side by side, then a box per
                 tier with its Anomalies as cards. The goal, parts, Afterglow and best time are tiles of their own
                 (anomalyStats() in spaceOreMiner.js). -->
            <div class="miner-engine-grid miner-anomaly-grid">
                <!-- The Anomalies saved to carry on later (renderSaved()) -->
                <section class="card miner-engine-card is-wide" aria-labelledby="miner-saved-title" data-miner-saved hidden>
                    <div class="miner-engine-head">
                        <?= hbHubMinerIcon('hourglass', 'miner-engine-head-icon') ?>
                        <div class="miner-engine-head-text">
                            <h3 class="miner-store-title" id="miner-saved-title">Saved Anomalies</h3>
                            <p class="miner-engine-sub">Their clocks keep going while they're saved, and they mine as if you were away until you carry on.</p>
                        </div>
                        <p class="miner-engine-chip" data-miner-saved-count></p>
                    </div>
                    <ul class="miner-anomaly-saved-list" data-miner-saved-list></ul>
                </section>

                <!-- This week's Anomaly (renderWeekly()): a row per Anomaly in it with its rule, then its numbers -->
                <section class="card miner-engine-card miner-anomaly-weekly" aria-labelledby="miner-weekly-title">
                    <div class="miner-engine-head">
                        <?= hbHubMinerIcon('starChart', 'miner-engine-head-icon') ?>
                        <div class="miner-engine-head-text">
                            <h3 class="miner-store-title" id="miner-weekly-title">This week's Anomaly Stack</h3>
                            <p class="miner-engine-sub" data-miner-weekly-name></p>
                        </div>
                        <p class="miner-engine-chip is-lit">&times;<?= HBHUB_MINER_ANOMALY_WEEKLY ?></p>
                    </div>
                    <ul class="miner-anomaly-rules" data-miner-weekly-mods></ul>
                    <dl class="miner-anomaly-stats" data-miner-weekly-stats></dl>
                    <p class="miner-engine-small" data-miner-weekly-best></p>
                    <div class="miner-anomaly-actions">
                        <button type="button" class="btn btn-compact btn-game btn-primary" data-miner-weekly-start>Go in</button>
                        <a class="miner-engine-more" href="/games/ore-mining-inc/leaderboard?board=weekly">Fastest this week &rarr;</a>
                    </div>
                    <p class="miner-engine-small">
                        Worth <?= HBHUB_MINER_ANOMALY_WEEKLY ?> times the parts and Afterglow.
                    </p>
                    <!-- With the Heat Shields perk -->
                    <p class="miner-engine-small" data-miner-weekly-next hidden></p>
                </section>

                <!-- The stack builder (renderStack()): a tile to pick for each Anomaly that stacks, and the numbers of the
                     ones picked -->
                <section class="card miner-engine-card miner-anomaly-stack" aria-labelledby="miner-stack-title">
                    <div class="miner-engine-head">
                        <?= hbHubMinerIcon('books', 'miner-engine-head-icon') ?>
                        <div class="miner-engine-head-text">
                            <h3 class="miner-store-title" id="miner-stack-title">Stack Anomalies</h3>
                            <p class="miner-engine-sub">Tier I and II together, with all their rules at once</p>
                        </div>
                        <p class="miner-engine-chip" data-miner-stack-count></p>
                    </div>
                    <div class="miner-stack-picks" data-miner-stack-picks></div>
                    <p class="miner-engine-note" data-miner-stack-text></p>
                    <dl class="miner-anomaly-stats" data-miner-stack-stats hidden></dl>
                    <div class="miner-anomaly-actions">
                        <button type="button" class="btn btn-compact btn-game btn-primary" data-miner-stack-start disabled>Go in</button>
                    </div>
                    <p class="miner-engine-small">
                        Goal: the lowest of theirs. Parts and Afterglows: theirs added up, parts &times;<?= HBHUB_MINER_ANOMALY_STACK ?>
                        for each one after the first. Unstable Vacuum goes alone, and greyed-out ones don't mix (point at one to see why).
                    </p>
                </section>

                <!-- A box per tier (renderAnomalies()) -->
                <div class="miner-anomaly-tiers" data-miner-anomaly-tiers></div>
            </div>
            </div>
        </section>

        <!-- The Milky Way (HBHUB_MINER_PLANETS and the rest of its block in miner.php): locked until it's bought with Dark
             Matter (then only the title and the lock, which points to the Dark Matter view). Then the solar system as one
             scene with three zoom levels (spaceOreMiner.js, "The Milky Way scene", flies the camera between them): the
             whole Solar System, one planet with a card about it, and Earth's inside as a cut-out wedge with the shaft and
             the drill head at the depth dug, to click for digging, and the depth panel beside it. Under the scene three
             cards (the drills, the next layer perk, the atom), then the drills' cards, the layers' perks and the atom,
             the Milky Way as its nucleus and a shell of electrons for each planet, with the one picked described. -->
        <?php
        // The planets drawn in the scene, where they are in its own units (x, y, radius r, fit: the size the planet
        // view frames when it's bigger than r, Saturn's rings), and the planet card's words. Only shown: the game's
        // planets are HBHUB_MINER_PLANETS, and the scene lets you dig the ones that are in it. inName is "Inside ...".
        $minerMwPlanets = [
            'mercury' => ['name' => 'Mercury', 'x' => -60.6, 'y' => -14.7, 'r' => 4.2, 'fact' => 'Diameter 4,879 km. The smallest planet, closest to the Sun.', 'status' => 'Later in the Milky Way.'],
            'venus' => ['name' => 'Venus', 'x' => -90.9, 'y' => 22, 'r' => 7.6, 'fact' => 'Diameter 12,104 km. Hidden under thick clouds of acid.', 'status' => 'Later in the Milky Way.'],
            'earth' => ['name' => 'Earth', 'x' => 86, 'y' => 51.6, 'r' => 9, 'fact' => 'Diameter 12,742 km. Home, and the first planet you dig into.', 'status' => ''],
            'moon' => ['name' => 'The Moon', 'inName' => 'the Moon', 'x' => 102.9, 'y' => 49, 'r' => 2.6, 'fact' => 'Diameter 3,474 km. Grey dust over a small iron core.', 'status' => 'Opens at Knowledge Level ' . HBHUB_MINER_PLANET_UNLOCKS['moon']['level'] . '.'],
            'mars' => ['name' => 'Mars', 'inName' => 'Mars', 'x' => 173.2, 'y' => -42, 'r' => 6, 'fact' => 'Diameter 6,779 km. Red from rusty iron dust, which its storms blow round the whole planet.', 'status' => 'Opens at Knowledge Level ' . HBHUB_MINER_PLANET_UNLOCKS['mars']['level'] . '.'],
            'jupiter' => ['name' => 'Jupiter', 'x' => -272.5, 'y' => -41.7, 'r' => 21, 'fact' => 'Diameter 139,820 km. A gas giant with no ground to dig: here you will harvest its storms.', 'status' => 'Later in the Milky Way.'],
            'saturn' => ['name' => 'Saturn', 'x' => 347.7, 'y' => 53.1, 'r' => 17, 'fit' => 32.3, 'fact' => 'Diameter 116,460 km. Its rings are ice and rock, from dust to the size of houses.', 'status' => 'Later in the Milky Way.'],
            'uranus' => ['name' => 'Uranus', 'x' => -150.5, 'y' => -173.6, 'r' => 11.5, 'fact' => 'Diameter 50,724 km. An ice giant that spins on its side.', 'status' => 'Later in the Milky Way.'],
            'neptune' => ['name' => 'Neptune', 'x' => -171, 'y' => 197.3, 'r' => 11, 'fact' => 'Diameter 49,244 km. The windiest planet in the solar system.', 'status' => 'Later in the Milky Way.'],
        ];
        ?>
        <section class="miner-view card card-game miner-prestige is-milky is-locked" aria-labelledby="miner-milky-title" data-miner-view="milkyWay" data-miner-milky-view<?= $minerView !== 'milkyWay' ? ' hidden' : '' ?>>
            <div class="miner-mw-head">
                <div class="miner-mw-head-main">
                    <h2 id="miner-milky-title" class="miner-mw-title">The Milky Way</h2>
                    <p class="miner-mw-intro" data-miner-milky-section hidden>
                        Dig into the planets of our solar system. Zoom out to see where you're heading next, and zoom in to dig.
                    </p>
                    <p class="miner-locked" data-miner-milky-locked>
                        <?= hbHubMinerIcon('lock', 'miner-locked-icon') ?>
                        <span>
                            You've mined galaxies on the other side of the universe, but never the one you live in.
                            Unlock it for <?= number_format(HBHUB_MINER_MILKY_WAY_COST) ?> Dark Matter in the
                            <a href="<?= htmlspecialchars($minerAddress . '?view=darkMatter') ?>" data-miner-milky-to-dark>Dark Matter view</a>.
                        </span>
                    </p>
                    <p class="miner-prestige-hint miner-shop-note" data-miner-milky-anomaly hidden>
                        You're in an Anomaly: the Milky Way is for your own game, so the digging waits until you're back.
                    </p>
                </div>
                <!-- Human Knowledge: all the Geology and Selenology ever dug up (each planet's weighted), and its Knowledge
                     Level (each one digs faster, never mines faster) with how far it is to the next (renderMilkyWay()) -->
                <div class="miner-mw-counters" data-miner-milky-section hidden>
                    <div class="miner-mw-counter is-knowledge">
                        <p class="miner-mw-counter-line" title="All the Geology and Selenology you've ever dug up. Each Knowledge Level makes digging faster, but never your mining.">
                            <span class="miner-mw-counter-number" data-miner-knowledge>0</span> Human Knowledge
                        </p>
                        <p class="miner-mw-level-line">
                            <strong data-mw-level>Knowledge Level 0</strong> <span data-mw-level-bonus>digs +0% faster</span>
                        </p>
                        <div class="miner-mw-level-bar" role="progressbar" aria-label="To the next Knowledge Level" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" data-mw-level-bar>
                            <div class="miner-mw-level-fill" data-mw-level-fill></div>
                        </div>
                        <p class="miner-mw-level-next" data-mw-level-next></p>
                        <p class="miner-mw-level-world" data-mw-next-world></p>
                    </div>
                    <!-- Each planet's currency, shown once the planet is open (renderMilkyWay()) -->
                    <?php foreach (HBHUB_MINER_PLANETS as $minerPlanetId => $minerPlanet): ?>
                        <p class="miner-mw-counter is-geology is-<?= htmlspecialchars($minerPlanetId) ?>" data-mw-currency="<?= htmlspecialchars($minerPlanetId) ?>"<?= $minerPlanetId === 'earth' ? '' : ' hidden' ?>>
                            <span class="miner-mw-counter-number" data-mw-currency-number>0</span> <?= htmlspecialchars($minerPlanet['currency']) ?>
                        </p>
                    <?php endforeach; ?>
                    <!-- What the main game's Big Crunches and Warp Jumps (all-time) give here, on a log scale up to a cap
                         (hbHubMinerPrestigeBonus(), shown by renderMilkyWay()) -->
                    <div class="miner-mw-counter is-prestige">
                        <p class="miner-mw-level-line"><strong>From the main game</strong></p>
                        <p class="miner-mw-level-next" data-mw-prestige="crunch"></p>
                        <p class="miner-mw-level-next" data-mw-prestige="warp"></p>
                    </div>
                </div>
            </div>

            <div class="miner-milky" data-miner-milky-section hidden>
                <!-- The scene. The SVG is the world: the camera (data-mw-cam) is the one transform the script changes as it
                     flies, in the scene's own units (the Sun at 0,0, Earth at 86,51.6 with a radius of 9). Earth's inside is
                     drawn to the design's scale, not the real one (the real crust would be a hairline): the crust is the
                     outer 12% of the radius, the mantle down to 55%, the outer core to 30% (mwShare() in the script). Over
                     it, in HTML, everything to click or read, placed by the script: planet labels and buttons, the Moon's
                     ring and tag, the "+X km" floats, the dig button, the planet card, the depth panel, the scene's toast,
                     the zoom menu and a hint. No filters or blurs anywhere, so a slow computer can draw it. -->
                <div class="miner-mw-scene is-level-system" data-mw-scene role="region" aria-label="The solar system. Zoom in on a planet to dig into it."
                     data-mw-planets="<?= htmlspecialchars(json_encode($minerMwPlanets, JSON_THROW_ON_ERROR)) ?>">
                    <svg class="miner-mw-svg" viewBox="0 0 1180 600" preserveAspectRatio="xMinYMin slice" aria-hidden="true" data-mw-svg>
                        <defs>
                            <radialGradient id="miner-mw-band"><stop offset="0" stop-color="#7f9cff" stop-opacity="0.16"/><stop offset="1" stop-color="#7f9cff" stop-opacity="0"/></radialGradient>
                            <radialGradient id="miner-mw-sun-glow"><stop offset="0" stop-color="#ffd95e" stop-opacity="0.55"/><stop offset="0.35" stop-color="#ff8a3d" stop-opacity="0.18"/><stop offset="1" stop-color="#ff8a3d" stop-opacity="0"/></radialGradient>
                            <radialGradient id="miner-mw-sun" cx="0.42" cy="0.4" r="0.62"><stop offset="0" stop-color="#fff6d0"/><stop offset="0.45" stop-color="#ffd25a"/><stop offset="1" stop-color="#ff9b2f"/></radialGradient>
                            <!-- Each planet's light and shadow: a highlight on the side facing the Sun, darker away from it -->
                            <?php
                            foreach ([
                                'mer' => [0.656, 0.538, 0.2, 0.4, 0.75], 'ven' => [0.656, 0.462, 0.2, 0.4, 0.75], 'earth' => [0.363, 0.418, 0.22, 0.38, 0.72],
                                'moon' => [0.356, 0.431, 0.2, 0.4, 0.75], 'mar' => [0.344, 0.538, 0.2, 0.4, 0.75], 'jup' => [0.658, 0.524, 0.18, 0.35, 0.7],
                                'sat' => [0.342, 0.476, 0.18, 0.35, 0.7], 'ura' => [0.605, 0.621, 0.2, 0.4, 0.75], 'nep' => [0.605, 0.379, 0.2, 0.4, 0.75],
                            ] as $minerShade => [$fx, $fy, $light, $dusk, $night]):
                            ?>
                                <radialGradient id="miner-mw-sh-<?= $minerShade ?>" cx="0.5" cy="0.5" r="0.5" fx="<?= $fx ?>" fy="<?= $fy ?>"><stop offset="0" stop-color="#fff" stop-opacity="<?= $light ?>"/><stop offset="0.45" stop-color="#fff" stop-opacity="0"/><stop offset="0.8" stop-color="#03050c" stop-opacity="<?= $dusk ?>"/><stop offset="1" stop-color="#03050c" stop-opacity="<?= $night ?>"/></radialGradient>
                            <?php endforeach; ?>
                            <radialGradient id="miner-mw-air"><stop offset="0.78" stop-color="#8be9ff" stop-opacity="0"/><stop offset="0.86" stop-color="#8be9ff" stop-opacity="0.35"/><stop offset="1" stop-color="#8be9ff" stop-opacity="0"/></radialGradient>
                            <!-- Earth's inside, each layer a little brighter towards the core -->
                            <radialGradient id="miner-mw-crust" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="9"><stop offset="0.88" stop-color="#7a6553"/><stop offset="1" stop-color="#9a8470"/></radialGradient>
                            <radialGradient id="miner-mw-upper" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="7.92"><stop offset="0.9" stop-color="#e07a3f"/><stop offset="1" stop-color="#c85a2a"/></radialGradient>
                            <radialGradient id="miner-mw-lower" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="7.27"><stop offset="0.68" stop-color="#d4602f"/><stop offset="1" stop-color="#b8471f"/></radialGradient>
                            <radialGradient id="miner-mw-outer" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="4.95"><stop offset="0.55" stop-color="#ffb347"/><stop offset="1" stop-color="#ee8424"/></radialGradient>
                            <radialGradient id="miner-mw-core" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="2.7"><stop offset="0" stop-color="#fff6d8"/><stop offset="1" stop-color="#ffd36b"/></radialGradient>
                            <clipPath id="miner-mw-earth-clip"><path d="M-9 0A9 9 0 1 0 9 0A9 9 0 1 0 -9 0Z" data-mw-pac="earth"/></clipPath>
                            <clipPath id="miner-mw-moon-clip"><path d="M-9 0A9 9 0 1 0 9 0A9 9 0 1 0 -9 0Z" data-mw-pac="moon"/></clipPath>
                            <clipPath id="miner-mw-mars-clip"><path d="M-9 0A9 9 0 1 0 9 0A9 9 0 1 0 -9 0Z" data-mw-pac="mars"/></clipPath>
                            <clipPath id="miner-mw-jup-clip"><circle cx="-272.5" cy="-41.7" r="21"/></clipPath>
                        </defs>

                        <!-- The stars and the band of the Milky Way, far behind (they move less than the planets) -->
                        <g data-mw-stars>
                            <ellipse cx="590" cy="300" rx="820" ry="150" fill="url(#miner-mw-band)" transform="rotate(-14 590 300)"/>
                            <path class="miner-mw-star is-dim" data-mw-star="0"/>
                            <path class="miner-mw-star is-mid" data-mw-star="1"/>
                            <path class="miner-mw-star is-bright" data-mw-star="2"/>
                        </g>

                        <g data-mw-cam>
                            <!-- The orbits (Earth's dashed, in the Milky Way's blue) -->
                            <g class="miner-mw-orbits">
                                <ellipse rx="70" ry="29.4"/>
                                <ellipse rx="105" ry="44.1"/>
                                <ellipse class="is-earth" rx="150" ry="63"/>
                                <ellipse rx="200" ry="84"/>
                                <ellipse rx="290" ry="121.8"/>
                                <ellipse rx="370" ry="155.4"/>
                                <ellipse rx="440" ry="184.8"/>
                                <ellipse rx="500" ry="210"/>
                            </g>

                            <!-- The Sun -->
                            <circle r="72" fill="url(#miner-mw-sun-glow)"/>
                            <circle r="24" fill="url(#miner-mw-sun)"/>
                            <circle cx="-4" cy="-4" r="15" fill="#fff0b3" opacity="0.4"/>

                            <!-- Mercury, with two craters -->
                            <circle cx="-60.6" cy="-14.7" r="4.2" fill="#9b9a97"/>
                            <circle cx="-61.8" cy="-15.6" r="0.9" fill="#85847f"/>
                            <circle cx="-59.2" cy="-13.4" r="0.6" fill="#85847f"/>
                            <circle cx="-60.6" cy="-14.7" r="4.2" fill="url(#miner-mw-sh-mer)"/>
                            <!-- Venus, under its clouds -->
                            <circle cx="-90.9" cy="22" r="7.6" fill="#e6c07b"/>
                            <ellipse cx="-90.9" cy="19.6" rx="6.8" ry="1.1" fill="#f2d79e" opacity="0.6"/>
                            <ellipse cx="-90.4" cy="24.2" rx="6.4" ry="0.9" fill="#d4a862" opacity="0.5"/>
                            <circle cx="-90.9" cy="22" r="7.6" fill="url(#miner-mw-sh-ven)"/>
                            <!-- Mars, with its ice cap, dug like Earth (data-mw-globe): drawn in Earth's units (a radius of 9)
                                 and made small (6 / 9), with a haze over it while a dust storm blows (data-mw-storm) -->
                            <g transform="translate(173.2 -42) scale(0.66667)" data-mw-globe="mars">
                                <g clip-path="url(#miner-mw-mars-clip)">
                                    <circle r="9" fill="#c9562f"/>
                                    <ellipse cx="-2.55" cy="-1.8" rx="2.7" ry="1.65" fill="#9e3f22" opacity="0.6"/>
                                    <ellipse cx="2.7" cy="3" rx="1.95" ry="1.2" fill="#9e3f22" opacity="0.5"/>
                                    <ellipse cy="-8.1" rx="3" ry="0.9" fill="#f3e6dc"/>
                                    <circle r="9" fill="url(#miner-mw-sh-mar)"/>
                                </g>
                                <g class="miner-mw-cut" data-mw-cut>
                                    <path fill="#b5532e" data-mw-slice="crust"/>
                                    <path fill="#8a4a32" data-mw-slice="mantle"/>
                                    <path fill="#d9622b" data-mw-slice="moltenLayer"/>
                                    <path fill="url(#miner-mw-outer)" data-mw-slice="core"/>
                                    <path class="miner-mw-arcs" data-mw-arcs/>
                                    <path class="miner-mw-edges" data-mw-edges/>
                                </g>
                                <g class="miner-mw-rig">
                                    <rect x="-0.5" y="-9.08" width="1" height="0.1" fill="#6b7689"/>
                                    <path d="M-0.36 -9L0 -9.95L0.36 -9M-0.24 -9.32H0.24M-0.12 -9.64H0.12"/>
                                    <circle class="miner-mw-rig-light" cy="-10" r="0.07"/>
                                </g>
                                <g class="miner-mw-cut" data-mw-shaft>
                                    <line class="miner-mw-shaft" x1="0" y1="-9" x2="0" y2="-9" data-mw-shaft-line/>
                                    <line class="miner-mw-shaft-core" x1="0" y1="-9" x2="0" y2="-9" data-mw-shaft-line/>
                                    <path class="miner-mw-head" data-mw-head/>
                                    <g class="miner-mw-sparks" data-mw-sparks>
                                        <circle r="0.05" data-mw-spark/>
                                        <circle r="0.04" data-mw-spark/>
                                        <circle r="0.045" data-mw-spark/>
                                    </g>
                                </g>
                                <g class="miner-mw-storm" display="none" data-mw-storm>
                                    <circle r="10.2" class="miner-mw-storm-haze"/>
                                    <path class="miner-mw-storm-streaks" d="M-9 -4.5Q-3 -6 3 -4.2T10 -3.6M-10 0.6Q-4 -1.2 2 0.6T10 1.2M-9 5.4Q-2 3.9 4 5.7T9.5 6"/>
                                </g>
                            </g>
                            <!-- Jupiter's bands and the Great Red Spot -->
                            <g clip-path="url(#miner-mw-jup-clip)">
                                <circle cx="-272.5" cy="-41.7" r="21" fill="#d8b48a"/>
                                <rect x="-294" y="-55" width="43" height="3.4" fill="#b98557"/>
                                <rect x="-294" y="-47.5" width="43" height="2.2" fill="#efd8b8"/>
                                <rect x="-294" y="-40" width="43" height="4.4" fill="#b07a55"/>
                                <rect x="-294" y="-31.5" width="43" height="2.4" fill="#efd8b8"/>
                                <rect x="-294" y="-26" width="43" height="3" fill="#b98557"/>
                                <ellipse cx="-264.5" cy="-34.2" rx="3.8" ry="2.2" fill="#c0623c"/>
                                <circle cx="-272.5" cy="-41.7" r="21" fill="url(#miner-mw-sh-jup)"/>
                            </g>
                            <!-- Saturn: the back of the rings, the planet, then the front of the rings over it -->
                            <g transform="translate(347.7 53.1)">
                                <path d="M-32.3 0A32.3 11.3 0 0 1 32.3 0" fill="none" stroke="#cdb07a" stroke-opacity="0.85" stroke-width="3.4"/>
                                <path d="M-26 0A26 9.1 0 0 1 26 0" fill="none" stroke="#e9d6a8" stroke-opacity="0.6" stroke-width="1.4"/>
                                <circle r="17" fill="#e2c58f"/>
                                <rect x="-17" y="-4" width="34" height="2.4" fill="#cfae74" opacity="0.7"/>
                                <rect x="-17" y="3" width="34" height="1.6" fill="#d6b77e" opacity="0.6"/>
                                <circle r="17" fill="url(#miner-mw-sh-sat)"/>
                                <path d="M-32.3 0A32.3 11.3 0 0 0 32.3 0" fill="none" stroke="#cdb07a" stroke-opacity="0.9" stroke-width="3.4"/>
                                <path d="M-26 0A26 9.1 0 0 0 26 0" fill="none" stroke="#e9d6a8" stroke-opacity="0.65" stroke-width="1.4"/>
                            </g>
                            <!-- Uranus, on its side with a faint ring -->
                            <ellipse cx="-150.5" cy="-173.6" rx="3.2" ry="16" fill="none" stroke="#b9eef3" stroke-opacity="0.35" stroke-width="0.8" transform="rotate(-8 -150.5 -173.6)"/>
                            <circle cx="-150.5" cy="-173.6" r="11.5" fill="#8fd6df"/>
                            <circle cx="-150.5" cy="-173.6" r="11.5" fill="url(#miner-mw-sh-ura)"/>
                            <!-- Neptune and its dark spot -->
                            <circle cx="-171" cy="197.3" r="11" fill="#4a6fe3"/>
                            <ellipse cx="-168" cy="194" rx="3" ry="1.4" fill="#2f4fb8" opacity="0.7"/>
                            <ellipse cx="-172" cy="201" rx="5" ry="0.7" fill="#7f9cf2" opacity="0.4"/>
                            <circle cx="-171" cy="197.3" r="11" fill="url(#miner-mw-sh-nep)"/>

                            <!-- The Moon and its orbit -->
                            <ellipse class="miner-mw-moon-orbit" cx="86" cy="51.6" rx="18" ry="7.6"/>
                            <!-- The Moon is dug like Earth (data-mw-globe), so it's drawn in Earth's units (a radius of 9)
                                 and made small (2.6 / 9): the script draws both the same way -->
                            <g transform="translate(102.9 49) scale(0.28889)" data-mw-globe="moon">
                                <g clip-path="url(#miner-mw-moon-clip)">
                                    <circle r="9" fill="#c4c7cf"/>
                                    <circle cx="-2.42" cy="-2.42" r="1.9" fill="#9fa3ad"/>
                                    <circle cx="3.12" cy="3.12" r="1.38" fill="#9fa3ad"/>
                                    <circle cx="1.73" cy="-3.81" r="1.04" fill="#9fa3ad"/>
                                    <circle cx="-4.6" cy="3.4" r="0.8" fill="#a9adb6"/>
                                    <circle r="9" fill="url(#miner-mw-sh-moon)"/>
                                </g>
                                <g class="miner-mw-cut" data-mw-cut>
                                    <path fill="#a9abb2" data-mw-slice="crust"/>
                                    <path fill="#7b736b" data-mw-slice="mantle"/>
                                    <path fill="#c0693c" data-mw-slice="partialMelt"/>
                                    <path fill="url(#miner-mw-outer)" data-mw-slice="outerCore"/>
                                    <path fill="url(#miner-mw-core)" data-mw-slice="innerCore"/>
                                    <path class="miner-mw-arcs" data-mw-arcs/>
                                    <path class="miner-mw-edges" data-mw-edges/>
                                </g>
                                <g class="miner-mw-rig">
                                    <rect x="-0.5" y="-9.08" width="1" height="0.1" fill="#6b7689"/>
                                    <path d="M-0.36 -9L0 -9.95L0.36 -9M-0.24 -9.32H0.24M-0.12 -9.64H0.12"/>
                                    <circle class="miner-mw-rig-light" cy="-10" r="0.07"/>
                                </g>
                                <g class="miner-mw-cut" data-mw-shaft>
                                    <line class="miner-mw-shaft" x1="0" y1="-9" x2="0" y2="-9" data-mw-shaft-line/>
                                    <line class="miner-mw-shaft-core" x1="0" y1="-9" x2="0" y2="-9" data-mw-shaft-line/>
                                    <path class="miner-mw-head" data-mw-head/>
                                    <g class="miner-mw-sparks" data-mw-sparks>
                                        <circle r="0.05" data-mw-spark/>
                                        <circle r="0.04" data-mw-spark/>
                                        <circle r="0.045" data-mw-spark/>
                                    </g>
                                </g>
                            </g>

                            <!-- Earth: its air, the globe (clipped to a "pac-man" while the wedge is open), the cross-section,
                                 the rig on the surface, the shaft and the drill head -->
                            <g transform="translate(86 51.6)" data-mw-globe="earth">
                                <circle r="11" fill="url(#miner-mw-air)" data-mw-air/>
                                <g clip-path="url(#miner-mw-earth-clip)">
                                    <circle r="9" fill="#2f6fd6"/>
                                    <g fill="#5fd068" data-mw-land>
                                        <path d="M-6 -3C-4.5 -5.5 -1.5 -5.2 -0.8 -3C0 -1 -2.2 0.4 -1.5 2.3C-1 4 -3 5.2 -4.4 4C-5.4 3 -4.6 1.2 -5.6 0C-6.6 -1 -7 -1.8 -6 -3Z"/>
                                        <path d="M1.5 -6C3.5 -7 6.5 -6 7 -4C7.5 -2.2 5.8 -1.4 6.4 0.4C7 2.4 5 3.2 3.6 2.2C2.4 1.4 2.8 -0.6 1.6 -1.6C0.6 -2.5 0 -5 1.5 -6Z"/>
                                        <path d="M2.8 4.2C4 3.6 5.6 4.4 5.2 5.8C4.8 7 3.2 7.2 2.6 6.2C2.2 5.4 2.1 4.6 2.8 4.2Z"/>
                                        <g transform="translate(18 0)">
                                            <path d="M-6 -3C-4.5 -5.5 -1.5 -5.2 -0.8 -3C0 -1 -2.2 0.4 -1.5 2.3C-1 4 -3 5.2 -4.4 4C-5.4 3 -4.6 1.2 -5.6 0C-6.6 -1 -7 -1.8 -6 -3Z"/>
                                            <path d="M1.5 -6C3.5 -7 6.5 -6 7 -4C7.5 -2.2 5.8 -1.4 6.4 0.4C7 2.4 5 3.2 3.6 2.2C2.4 1.4 2.8 -0.6 1.6 -1.6C0.6 -2.5 0 -5 1.5 -6Z"/>
                                            <path d="M2.8 4.2C4 3.6 5.6 4.4 5.2 5.8C4.8 7 3.2 7.2 2.6 6.2C2.2 5.4 2.1 4.6 2.8 4.2Z"/>
                                        </g>
                                    </g>
                                    <ellipse cx="0" cy="-8.7" rx="4.2" ry="1.3" fill="#eef6ff"/>
                                    <ellipse cx="0" cy="8.8" rx="4.8" ry="1.2" fill="#eef6ff"/>
                                    <g fill="#fff" opacity="0.35" data-mw-clouds>
                                        <ellipse cx="-4" cy="-5.6" rx="2.6" ry="0.5"/>
                                        <ellipse cx="3" cy="1.2" rx="3.2" ry="0.55"/>
                                        <ellipse cx="-1" cy="6" rx="2.4" ry="0.45"/>
                                        <ellipse cx="14" cy="-5.6" rx="2.6" ry="0.5"/>
                                        <ellipse cx="21" cy="1.2" rx="3.2" ry="0.55"/>
                                        <ellipse cx="17" cy="6" rx="2.4" ry="0.45"/>
                                    </g>
                                    <circle r="9" fill="url(#miner-mw-sh-earth)"/>
                                </g>
                                <!-- The wedge cut out of it, 90° from straight up to the right, opened by the script -->
                                <g class="miner-mw-cut" data-mw-cut>
                                    <path fill="url(#miner-mw-crust)" data-mw-slice="crust"/>
                                    <path fill="url(#miner-mw-upper)" data-mw-slice="upper"/>
                                    <path fill="url(#miner-mw-lower)" data-mw-slice="lower"/>
                                    <path fill="url(#miner-mw-outer)" data-mw-slice="outer"/>
                                    <path fill="url(#miner-mw-core)" data-mw-slice="inner"/>
                                    <path class="miner-mw-arcs" data-mw-arcs/>
                                    <path class="miner-mw-edges" data-mw-edges/>
                                    <!-- The script adds each globe's finished boreholes here, and their small rigs before its rig -->
                                </g>
                                <!-- The rig on the surface, its light blinking while the drills dig -->
                                <g class="miner-mw-rig">
                                    <rect x="-0.5" y="-9.08" width="1" height="0.1" fill="#6b7689"/>
                                    <path d="M-0.36 -9L0 -9.95L0.36 -9M-0.24 -9.32H0.24M-0.12 -9.64H0.12"/>
                                    <circle class="miner-mw-rig-light" cy="-10" r="0.07"/>
                                </g>
                                <g class="miner-mw-cut" data-mw-shaft>
                                    <line class="miner-mw-shaft" x1="0" y1="-9" x2="0" y2="-9" data-mw-shaft-line/>
                                    <line class="miner-mw-shaft-core" x1="0" y1="-9" x2="0" y2="-9" data-mw-shaft-line/>
                                    <path class="miner-mw-head" data-mw-head/>
                                    <g class="miner-mw-sparks" data-mw-sparks>
                                        <circle r="0.05" data-mw-spark/>
                                        <circle r="0.04" data-mw-spark/>
                                        <circle r="0.045" data-mw-spark/>
                                    </g>
                                </g>
                            </g>
                        </g>
                    </svg>

                    <!-- What's placed over the picture by the script: the planets' labels and buttons (Solar System),
                         Earth's button, the Moon's ring and tag (Earth), the hint to dig and the "+X km" floats (Inside) -->
                    <div class="miner-mw-layer" data-mw-labels></div>
                    <div class="miner-mw-layer" data-mw-hits></div>
                    <button type="button" class="miner-mw-hit is-round" aria-label="Look inside Earth" data-mw-earth-hit></button>
                    <button type="button" class="miner-mw-moon-ring" aria-label="Fly to the Moon" data-mw-moon-ring></button>
                    <button type="button" class="miner-mw-moon-tag" data-mw-moon-tag>
                        <span class="miner-mw-moon-head" data-mw-moon-head>Next: the Moon</span>
                        <span class="miner-mw-moon-sub" data-mw-moon-sub>Opens at Knowledge Level <?= HBHUB_MINER_PLANET_UNLOCKS['moon']['level'] ?></span>
                    </button>
                    <div class="miner-mw-dig-hint" data-mw-dig-hint>Click the planet to dig</div>
                    <div class="miner-mw-layer" aria-hidden="true" data-mw-floats></div>

                    <!-- Digging: the whole scene is the button while you're inside (clicks count like the asteroid's) -->
                    <button type="button" class="miner-mw-dig" data-miner-dig="earth" aria-label="Dig deeper" aria-describedby="miner-mw-depth"></button>

                    <!-- The planet's card (the planet level) -->
                    <div class="card miner-mw-card" data-mw-card>
                        <h3 class="miner-mw-card-name" data-mw-card-name>Earth</h3>
                        <p class="miner-mw-card-fact" data-mw-card-fact></p>
                        <p class="miner-mw-card-status" data-mw-card-status>
                            <?= hbHubMinerIcon('lock', 'miner-mw-card-lock') ?>
                            <span data-mw-card-status-text></span>
                        </p>
                        <!-- How far a locked planet is from its Knowledge Level (HBHUB_MINER_PLANET_UNLOCKS) -->
                        <div class="miner-mw-level-bar miner-mw-card-progress" role="progressbar" aria-label="Towards the Knowledge Level it opens at" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" data-mw-card-progress hidden>
                            <div class="miner-mw-level-fill" data-mw-card-progress-fill></div>
                        </div>
                        <p class="miner-mw-card-next" data-mw-card-next hidden></p>
                        <button type="button" class="btn miner-mw-btn is-primary" data-mw-go="inside" data-mw-card-enter>Look inside</button>
                        <button type="button" class="btn miner-mw-btn" data-mw-back-earth hidden>Back to Earth</button>
                    </div>

                    <!-- The depth panel (inside): how deep, the layer and how hard it is, the gauge (log scale: every
                         landmark of CONFIG.landmarks a tick, the layers as bands) and the next landmark -->
                    <div class="card miner-mw-panel" id="miner-mw-depth" data-mw-panel>
                        <div class="miner-mw-panel-head">
                            <div>
                                <div class="miner-mw-panel-label">Depth</div>
                                <div class="miner-mw-depth" data-mw-depth>0 m</div>
                            </div>
                            <div class="miner-mw-panel-layer">
                                <span class="miner-mw-chip" data-mw-chip>Crust</span>
                                <span class="miner-mw-hard" data-mw-hard></span>
                            </div>
                        </div>
                        <div class="miner-mw-gauge" aria-hidden="true" data-mw-gauge></div>
                        <div class="miner-mw-bar" aria-hidden="true" data-mw-bar></div>
                        <div class="miner-mw-next" data-mw-next></div>
                        <!-- Dust storms (HBHUB_MINER_STORM_EVERY), on a planet that has them: one blowing, or the next -->
                        <p class="miner-mw-storm-line" data-mw-storm-line hidden></p>
                        <!-- Boreholes (HBHUB_MINER_BOREHOLE_DIG): how many are finished, and at the centre a new one -->
                        <div class="miner-mw-holes-row">
                            <span class="miner-mw-holes-count" data-mw-holes-count hidden></span>
                            <!-- The holes past each planet's cap ('boreholeCap'): an optional extra, never past HBHUB_MINER_BOREHOLE_SOFT -->
                            <span class="miner-mw-holes-extra" data-mw-holes-extra hidden></span>
                            <button type="button" class="btn miner-mw-btn miner-mw-borehole" data-mw-borehole hidden>Start a new borehole</button>
                        </div>
                    </div>

                    <!-- A landmark passed, while the Milky Way is open (otherwise it's a message in the corner) -->
                    <div class="card miner-mw-toast" role="status" data-mw-toast hidden>
                        <?= hbHubMinerIcon('landmark', 'miner-mw-toast-icon') ?>
                        <div class="miner-mw-toast-main">
                            <span class="miner-mw-toast-title" data-mw-toast-title></span>
                            <span class="miner-mw-toast-text" data-mw-toast-text></span>
                        </div>
                    </div>

                    <!-- The zoom levels -->
                    <nav class="card miner-mw-rail" aria-label="Zoom">
                        <button type="button" class="btn miner-mw-rail-btn" data-mw-go="system"><span>Solar System</span><span class="miner-mw-rail-dot" aria-hidden="true"></span></button>
                        <button type="button" class="btn miner-mw-rail-btn" data-mw-go="planet"><span data-mw-rail-planet>Earth</span><span class="miner-mw-rail-dot" aria-hidden="true"></span></button>
                        <button type="button" class="btn miner-mw-rail-btn" data-mw-go="inside"><span data-mw-rail-inside>Inside Earth</span><span class="miner-mw-rail-dot" aria-hidden="true"></span></button>
                    </nav>

                    <div class="miner-mw-hint" data-mw-hint></div>
                </div>

                <!-- Three cards under the scene: the drills, the next layer perk, the atom. Each one's button opens its full
                     part under them (one at a time, closed when the page loads; data-mw-part in spaceOreMiner.js). -->
                <div class="miner-mw-cards">
                    <div class="card miner-mw-info">
                        <h3 class="miner-mw-info-title">Drills</h3>
                        <p class="miner-mw-info-text" data-mw-drills-text>Your drills dig on their own, even while you're away. Each kind of drill has its own skill tree.</p>
                        <p class="miner-mw-info-small">
                            Each click digs <span data-miner-milky="click">0 cm</span>. Your drills dig <span data-miner-milky="drills">0 m an hour</span>.
                        </p>
                        <button type="button" class="btn miner-mw-btn is-primary miner-mw-info-btn" aria-expanded="false" aria-controls="miner-mw-part-drills" data-mw-part-toggle="drills">Open drills</button>
                    </div>
                    <div class="card miner-mw-info">
                        <h3 class="miner-mw-info-title">Next perk</h3>
                        <p class="miner-mw-info-text" data-mw-perk-text></p>
                        <div class="miner-mw-info-foot">
                            <div class="miner-mw-perk-bar"><div class="miner-mw-perk-fill" data-mw-perk-bar></div></div>
                            <span class="miner-mw-info-small" data-mw-perk-left></span>
                        </div>
                        <button type="button" class="btn miner-mw-link" aria-expanded="false" aria-controls="miner-mw-part-perks" data-mw-part-toggle="perks">All layer perks</button>
                    </div>
                    <div class="card miner-mw-info is-atom">
                        <!-- The atom in small: Earth's shell, the Moon's and Mars's (each empty until its planet is open),
                             each electron filled in once it's learned -->
                        <svg class="miner-mw-atom" viewBox="-12 -12 108 108" aria-hidden="true">
                            <circle cx="42" cy="42" r="50" class="miner-mw-atom-shell is-empty" data-mw-atom-shell="mars"/>
                            <circle cx="42" cy="42" r="36" class="miner-mw-atom-shell is-empty" data-mw-atom-shell="moon"/>
                            <circle cx="42" cy="42" r="22" class="miner-mw-atom-shell" data-mw-atom-shell="earth"/>
                            <circle cx="42" cy="42" r="9" class="miner-mw-atom-nucleus"/>
                            <circle cx="64" cy="42" r="5" class="miner-mw-atom-electron" data-mw-atom-electron="earth"/>
                            <circle cx="20" cy="42" r="5" class="miner-mw-atom-electron" data-mw-atom-electron="earth"/>
                            <?php for ($minerSlot = 0; $minerSlot < 8; $minerSlot++): ?>
                                <circle cx="<?= round(42 + 36 * cos(deg2rad(22.5 + 45 * $minerSlot)), 2) ?>" cy="<?= round(42 + 36 * sin(deg2rad(22.5 + 45 * $minerSlot)), 2) ?>" r="4" class="miner-mw-atom-electron" data-mw-atom-electron="moon"/>
                            <?php endfor; ?>
                            <?php for ($minerSlot = 0; $minerSlot < 18; $minerSlot++): ?>
                                <circle cx="<?= round(42 + 50 * cos(deg2rad(10 + 20 * $minerSlot)), 2) ?>" cy="<?= round(42 + 50 * sin(deg2rad(10 + 20 * $minerSlot)), 2) ?>" r="3.5" class="miner-mw-atom-electron" data-mw-atom-electron="mars"/>
                            <?php endfor; ?>
                        </svg>
                        <div class="miner-mw-info-main">
                            <h3 class="miner-mw-info-title">The atom</h3>
                            <p class="miner-mw-info-text" data-mw-atom-text></p>
                            <button type="button" class="btn miner-mw-link" aria-expanded="false" aria-controls="miner-mw-part-atom" data-mw-part-toggle="atom">Open the atom</button>
                        </div>
                    </div>
                </div>

                <div class="miner-milky-lists" id="miner-mw-part-drills" data-mw-part="drills" hidden>
                    <h3 class="miner-store-title" tabindex="-1">Drills</h3>
                    <p class="miner-engine-small">Each kind of drill has its own skill tree, bought with its planet's currency. Its diamond node gives the drill an ability.</p>
                    <!-- Built by renderDrills() in spaceOreMiner.js: one card each, with Buy, Skill tree and the ability -->
                    <ul class="miner-drill-cards" data-miner-drills></ul>
                </div>
                <div class="miner-milky-lists" id="miner-mw-part-perks" data-mw-part="perks" hidden>
                    <h3 class="miner-store-title" tabindex="-1">What the layers give</h3>
                    <ul class="miner-milky-perks" data-miner-layer-perks></ul>
                </div>

                <!-- The atom: the Milky Way in the middle, a shell around it for each planet with room for 2n² electrons,
                     and the electron picked described on the side -->
                <div class="miner-atom-box" id="miner-mw-part-atom" data-mw-part="atom" hidden>
                    <h3 class="miner-store-title" tabindex="-1">The atom</h3>
                    <div class="miner-atom">
                        <div class="miner-atom-picture" data-miner-atom>
                            <?= hbHubMinerIcon('milkyWay', 'miner-atom-nucleus') ?>
                            <!-- the shells and their electrons (buttons), from renderAtom() -->
                        </div>
                        <div class="miner-atom-info" data-miner-electron-info>
                            <p class="miner-atom-name" data-miner-electron="name">Pick an electron</p>
                            <p class="miner-atom-text" data-miner-electron="text">
                                Each planet opens a shell of electrons around the nucleus. Learn one with the planet's finds,
                                then excite it to make it stronger.
                            </p>
                            <p class="miner-atom-level" data-miner-electron="level"></p>
                            <div class="miner-atom-actions">
                                <button type="button" class="btn btn-compact btn-game btn-primary" data-miner-electron-learn hidden>Learn</button>
                                <button type="button" class="btn btn-compact btn-game btn-secondary" data-miner-electron-excite hidden>Excite</button>
                            </div>
                            <p class="miner-atom-cap" data-miner-electron="cap" hidden>The next energy level needs a new planet</p>
                        </div>
                    </div>
                </div>
            </div>
        </section>

        <!-- The Shard Shop (HBHUB_MINER_SHOP): on top a big Star Shard and how many you have, then a list per section,
             filled in by spaceOreMiner.js (renderShop()) -->
        <section class="miner-view card card-game miner-prestige is-shop" aria-labelledby="miner-shop-title" data-miner-view="shop"<?= $minerView !== 'shop' ? ' hidden' : '' ?>>
            <div class="card miner-prestige-hero">
                <!-- A Star Shard glittering in a ring of its own light -->
                <div class="miner-prestige-art" aria-hidden="true">
                    <span class="miner-art-ring is-1"></span>
                    <span class="miner-art-ring is-2"></span>
                    <span class="miner-art-core"></span>
                </div>
                <div class="miner-prestige-main">
                    <h2 id="miner-shop-title" class="miner-prestige-title">Shard Shop</h2>
                    <p class="miner-prestige-balance"><span class="miner-prestige-amount" data-miner-shard-count>0</span> <span data-miner-shard-word>Star Shards</span></p>
                    <p class="miner-prestige-hint">
                        Now and then a Star Shard zooms past, late for something important. Grab it quick and it's yours
                        forever. Not even the end of the universe can take it back.
                    </p>
                    <p class="miner-prestige-hint miner-shop-note" data-miner-shop-note hidden>
                        You're in an Anomaly: boosts, ore and comets are for your own game, so they wait until you're back.
                    </p>
                </div>
            </div>
            <h3 class="miner-store-title miner-shop-first-title">Boosts</h3>
            <ul class="miner-shop-list" data-miner-shop-list="boost"></ul>
            <h3 class="miner-store-title">Ore</h3>
            <ul class="miner-shop-list" data-miner-shop-list="ore"></ul>
            <h3 class="miner-store-title">Asteroid skins</h3>
            <ul class="miner-shop-list" data-miner-shop-list="skin"></ul>
            <h3 class="miner-store-title">Click effects</h3>
            <ul class="miner-shop-list" data-miner-shop-list="effect"></ul>
        </section>

        <!-- Skins: how the game looks, all in one place, filled in by spaceOreMiner.js (renderSkins()). On top the
             asteroid wearing the skin picked, then the asteroid skins (HBHUB_MINER_SKINS, the ones not earned yet saying
             how to get them), the click effects (bought in the Shard Shop) with the sparks switch, and the backgrounds
             (HBHUB_MINER_BACKDROPS). The sparks and backgrounds only show once the Starforge's perks are done. -->
        <section class="miner-view card card-game miner-prestige is-skins" aria-labelledby="miner-skins-title" data-miner-view="skins"<?= $minerView !== 'skins' ? ' hidden' : '' ?>>
            <div class="card miner-prestige-hero">
                <!-- The asteroid in the skin it's wearing, in a ring of its glow -->
                <div class="miner-prestige-art" aria-hidden="true">
                    <span class="miner-art-ring is-1"></span>
                    <span class="miner-shop-swatch miner-skins-preview" data-miner-skins-preview></span>
                </div>
                <div class="miner-prestige-main">
                    <h2 id="miner-skins-title" class="miner-prestige-title">Skins</h2>
                    <p class="miner-prestige-balance">
                        <span class="miner-prestige-amount" data-miner-skins-count>0</span> of <?= count(HBHUB_MINER_SKINS) ?> asteroid skins
                    </p>
                    <p class="miner-prestige-hint" data-miner-skins-wearing></p>
                    <p class="miner-prestige-hint">
                        Skins come from finishing Anomalies, from Project Starbound and from the Shard Shop. They're yours for
                        good, in Anomalies too, and changing them is free.
                    </p>
                </div>
            </div>
            <h3 class="miner-store-title miner-shop-first-title">Asteroid skins</h3>
            <ul class="miner-shop-list" data-miner-skins-list="skin"></ul>
            <h3 class="miner-store-title">Click effects</h3>
            <ul class="miner-shop-list" data-miner-skins-list="effect"></ul>
            <label class="miner-sparks-switch" data-miner-sparks-box hidden>
                <input type="checkbox" class="input" data-miner-sparks> Sparks when clicking the asteroid
            </label>
            <div data-miner-backdrops-box hidden>
                <h3 class="miner-store-title">Background</h3>
                <ul class="miner-shop-list" data-miner-skins-list="backdrop"></ul>
            </div>
        </section>
        </div><!-- .miner-stage -->
        </div><!-- .miner-body -->

        <button type="button" class="miner-comet" data-miner-comet hidden aria-label="Catch the Golden Comet"><span class="miner-comet-head"></span></button>
        <!-- A Star Shard, flying the other way (HBHUB_MINER_SHARD_SLOT_MS in miner.php: one every 15 minutes or so) -->
        <button type="button" class="miner-shard" data-miner-shard hidden aria-label="Catch the Star Shard"><span class="miner-shard-gem"></span></button>
        <ol class="miner-toasts" data-miner-toasts aria-live="polite"></ol>

        <!-- The popups from the buttons by the title. Clicking outside one closes it. -->
        <dialog class="card games-dialog miner-popup" data-miner-popup="stats" aria-labelledby="miner-stats-title">
            <div class="miner-popup-body">
                <div class="miner-popup-head">
                    <h2 id="miner-stats-title">Your stats</h2>
                    <button type="button" class="btn btn-compact btn-icon miner-popup-close" data-miner-close aria-label="Close">&times;</button>
                </div>
                <dl class="miner-numbers" data-miner-stats></dl>
                <p class="miner-engine-small">Your asteroid skin, click effect and background are in the Skins view.</p>
            </div>
        </dialog>

        <dialog class="card games-dialog miner-popup" data-miner-popup="achievements" aria-labelledby="miner-achievements-title">
            <div class="miner-popup-body">
                <div class="miner-popup-head">
                    <h2 id="miner-achievements-title">Achievements</h2>
                    <p class="miner-achievement-count" data-miner-achievement-count>0 / <?= count(HBHUB_MINER_ACHIEVEMENTS) ?></p>
                    <button type="button" class="btn btn-compact btn-icon miner-popup-close" data-miner-close aria-label="Close">&times;</button>
                </div>
                <ul class="miner-achievement-list" data-miner-achievements></ul>
            </div>
        </dialog>

        <!-- A drill's skill tree (HBHUB_MINER_DRILL_TREE), drawn by renderTree() in spaceOreMiner.js for the drill picked -->
        <dialog class="card games-dialog miner-popup miner-tree-popup" data-miner-popup="tree" aria-labelledby="miner-tree-title">
            <div class="miner-popup-body">
                <div class="miner-popup-head">
                    <h2 id="miner-tree-title" data-miner-tree-title>Skill tree</h2>
                    <button type="button" class="btn btn-compact btn-icon miner-popup-close" data-miner-close aria-label="Close">&times;</button>
                </div>
                <p class="miner-tree-sub" data-miner-tree-sub></p>
                <div class="miner-tree-layout">
                    <div class="miner-tree-scroll">
                        <div class="miner-tree-canvas" data-miner-tree-canvas>
                            <svg class="miner-tree-lines" viewBox="0 0 780 520" preserveAspectRatio="none" aria-hidden="true" data-miner-tree-lines></svg>
                        </div>
                    </div>
                    <div class="card miner-tree-info" data-miner-tree-info aria-live="polite"></div>
                </div>
                <ul class="miner-tree-legend" aria-label="What the colours mean">
                    <li class="is-owned">Owned</li>
                    <li class="is-ready">Ready to buy</li>
                    <li class="is-locked">Locked</li>
                </ul>
            </div>
        </dialog>

        <!-- Settings: kept in this browser only (localStorage, see SKIP_CONFIRM_KEYS in spaceOreMiner.js) -->
        <dialog class="card games-dialog miner-popup" data-miner-popup="settings" aria-labelledby="miner-settings-title">
            <div class="miner-popup-body">
                <div class="miner-popup-head">
                    <h2 id="miner-settings-title">Settings</h2>
                    <button type="button" class="btn btn-compact btn-icon miner-popup-close" data-miner-close aria-label="Close">&times;</button>
                </div>
                <p>Skip the "are you sure?" box, so the button does it straight away:</p>
                <label class="miner-sparks-switch miner-setting">
                    <input type="checkbox" class="input" data-miner-skip="warp"> Skip the Warp Jump box
                </label>
                <label class="miner-sparks-switch miner-setting">
                    <input type="checkbox" class="input" data-miner-skip="crunch"> Skip the Big Crunch box
                </label>
                <label class="miner-sparks-switch miner-setting">
                    <input type="checkbox" class="input" data-miner-skip="rip"> Skip the Big Rip box
                </label>
                <fieldset class="miner-setting-group">
                    <legend>Big numbers</legend>
                    <label class="miner-sparks-switch miner-setting">
                        <input type="radio" class="input" name="miner-notation" value="names" data-miner-notation checked> Names (1.23 million)
                    </label>
                    <label class="miner-sparks-switch miner-setting">
                        <input type="radio" class="input" name="miner-notation" value="scientific" data-miner-notation> Scientific (1.23 &times; 10&#x2076;)
                    </label>
                </fieldset>
                <p class="miner-engine-small">These are saved in this browser, so they're back to the start on another computer.</p>
            </div>
        </dialog>

        <dialog class="card games-dialog miner-popup" data-miner-popup="help" aria-labelledby="miner-rules-title">
            <div class="miner-popup-body">
                <div class="miner-popup-head">
                    <h2 id="miner-rules-title">How to play</h2>
                    <button type="button" class="btn btn-compact btn-icon miner-popup-close" data-miner-close aria-label="Close">&times;</button>
                </div>
                <p>
                    You're a lone miner on a tiny asteroid. Click it to chip off ore, spend the ore on machines that mine for you,
                    and grow into a galaxy-wide mining company.
                </p>
                <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/spaceOreMiner/rules.php'; ?>
            </div>
        </dialog>

        <dialog class="card games-dialog miner-prestige-dialog is-dark" data-miner-warp-dialog aria-labelledby="miner-warp-dialog-title">
            <h2 id="miner-warp-dialog-title">Warp to a new galaxy?</h2>
            <p data-miner-warp-dialog-text></p>
            <div class="games-dialog-actions">
                <button type="button" class="btn btn-compact btn-game btn-secondary" data-miner-warp-cancel>Not yet</button>
                <button type="button" class="btn btn-compact btn-game btn-primary" data-miner-warp-confirm>Warp Jump</button>
            </div>
        </dialog>

        <dialog class="card games-dialog miner-prestige-dialog is-anti" data-miner-crunch-dialog aria-labelledby="miner-crunch-dialog-title">
            <h2 id="miner-crunch-dialog-title">Collapse the universe?</h2>
            <p data-miner-crunch-dialog-text></p>
            <div class="games-dialog-actions">
                <button type="button" class="btn btn-compact btn-game btn-secondary" data-miner-crunch-cancel>Not yet</button>
                <button type="button" class="btn btn-compact btn-game btn-primary" data-miner-crunch-confirm>Big Crunch</button>
            </div>
        </dialog>

        <dialog class="card games-dialog miner-prestige-dialog is-strange" data-miner-rip-dialog aria-labelledby="miner-rip-dialog-title">
            <h2 id="miner-rip-dialog-title">Tear the multiverse apart?</h2>
            <p data-miner-rip-dialog-text></p>
            <div class="games-dialog-actions">
                <button type="button" class="btn btn-compact btn-game btn-secondary" data-miner-rip-cancel>Not yet</button>
                <button type="button" class="btn btn-compact btn-game btn-primary" data-miner-rip-confirm>Big Rip</button>
            </div>
        </dialog>

        <!-- Always asked: a Big Bounce takes the Strange Matter and the skills too (unless the tree keeps them) -->
        <dialog class="card games-dialog miner-prestige-dialog is-bounce" data-miner-bounce-dialog aria-labelledby="miner-bounce-dialog-title">
            <h2 id="miner-bounce-dialog-title">Bounce the multiverse?</h2>
            <p data-miner-bounce-dialog-text></p>
            <div class="games-dialog-actions">
                <button type="button" class="btn btn-compact btn-game btn-secondary" data-miner-bounce-cancel>Not yet</button>
                <button type="button" class="btn btn-compact btn-game btn-primary" data-miner-bounce-confirm>Big Bounce</button>
            </div>
        </dialog>

        <dialog class="card games-dialog miner-prestige-dialog is-anomaly" data-miner-anomaly-dialog aria-labelledby="miner-anomaly-dialog-title">
            <h2 id="miner-anomaly-dialog-title" data-miner-anomaly-dialog-title></h2>
            <p data-miner-anomaly-dialog-text></p>
            <div class="games-dialog-actions">
                <button type="button" class="btn btn-compact btn-game btn-secondary" data-miner-anomaly-cancel>Not yet</button>
                <button type="button" class="btn btn-compact btn-game btn-primary" data-miner-anomaly-confirm></button>
            </div>
        </dialog>

        <!-- Shown the first time the Hot Key Panel upgrade is bought in this browser (showKeysHelp() in spaceOreMiner.js) -->
        <dialog class="card games-dialog" data-miner-keys-dialog aria-labelledby="miner-keys-dialog-title">
            <h2 id="miner-keys-dialog-title">Hot keys unlocked</h2>
            <p>
                <kbd>1</kbd>-<kbd>9</kbd> and <kbd>0</kbd> now buy the buildings in the store, <kbd>B</kbd> the best one you
                can afford and <kbd>U</kbd> the cheapest upgrade. Hold a key down to keep buying.
            </p>
            <p><a href="/docs/games/ore-mining-inc#hot-keys" target="_blank" rel="noopener">See all the hot keys</a> (opens in a new tab)</p>
            <div class="games-dialog-actions">
                <button type="button" class="btn btn-compact btn-game btn-primary" data-miner-keys-close>Got it</button>
            </div>
        </dialog>

        <dialog class="card games-dialog" data-miner-other-tab aria-labelledby="miner-other-tab-title">
            <h2 id="miner-other-tab-title">Playing somewhere else</h2>
            <p>You opened Ore Mining Inc. in another tab or on another device, so it's stopped here. Your game carries on there.</p>
            <div class="games-dialog-actions">
                <?php if ($guestGame !== null): ?>
                    <a class="btn btn-compact btn-game btn-secondary" href="/">Back to HB Hub</a>
                <?php else: ?>
                    <a class="btn btn-compact btn-game btn-secondary" href="/games/">Back to Games</a>
                <?php endif; ?>
                <button type="button" class="btn btn-compact btn-game btn-primary" data-miner-reload>Play here instead</button>
            </div>
        </dialog>

        <?php if ($guestGame === null): ?>
        <!-- Only shown after a crash: whether the reports the page found may be sent (see "Crash reports" in
             spaceOreMiner.js). What would be sent is under "What's in it", word for word. Not for guests, who
             can't send crash reports. -->
        <dialog class="card games-dialog miner-crash-dialog" data-miner-crash-dialog aria-labelledby="miner-crash-title">
            <h2 id="miner-crash-title">The game crashed last time</h2>
            <p data-miner-crash-text></p>
            <p>
                Can we save a crash report about it? It would help a lot in finding out what went wrong. It has what the
                game was doing when it happened, the last things that happened in it (saves, errors, slow moments), how
                much memory it used, its frame rate, your save, your screen size, your graphics card and which browser you
                use. Only site admins can see it,
                and it's deleted after <?= HBHUB_MINER_CRASH_KEEP_DAYS ?> days.
            </p>
            <?php if (!$minerErrorReportsOn): ?>
                <p class="games-warning">
                    You've turned off <a href="/settings#improve">Error reports</a> in your settings. Sending this crash
                    report overrides that setting: it's sent anyway, just this once. Your setting stays off, and choose
                    <strong>Don't send</strong> to keep to it.
                </p>
            <?php endif; ?>
            <details class="miner-crash-details">
                <summary>What's in it</summary>
                <pre class="miner-crash-json" data-miner-crash-json></pre>
            </details>
            <div class="games-dialog-actions">
                <button type="button" class="btn btn-compact btn-game btn-secondary" data-miner-crash-skip>Don't send</button>
                <button type="button" class="btn btn-compact btn-game btn-primary" data-miner-crash-send>Send crash report</button>
            </div>
        </dialog>
        <?php endif; ?>
    </main>
    <?php if ($guestGame !== null): ?>
        <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/guestGames/bottom.php'; ?>
    <?php endif; ?>
    <?php $hbHubShowSiteFooter = $guestGame !== null; include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/footer.php'; ?>
    <script src="/assets/js/spaceOreMinerRock.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/js/spaceOreMinerRock.js') ?>" defer></script>
    <script src="/assets/js/spaceOreMiner.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/js/spaceOreMiner.js') ?>" defer></script>
</body>
</html>
