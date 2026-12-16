<?php
// Unit 01: the farming game. You're a farm android with a small patch: till, plant, water and harvest by hand, sell the
// crops, and buy tools and sprinklers that take over the work. The plan is docs/plans/farming-game-execution.md.
//
// This is still the rough version from its step 1.2, but it's saved (step 1.6): farm.js gets the game from save.php, and
// nothing on the page can be used before it's there (data-farm-waits). On the test sites the game has its own save, which
// the line over it says. Its tile on the Games home is still empty (assets/php/games/home.php).
//
// The page only has the empty spaces. data-config has the game's numbers (hbHubFarmConfig() in
// assets/php/games/farm/farm.php), farmRules.js the rules, farmScene.js draws the farm on data-farm-canvas, and farm.js
// does the rest: the tools (data-farm-tool), the seeds, the silo, the shop, the saving and the popups (Stats, How to play
// and Playing somewhere else).
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/session.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/access.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/farm/farm.php';
hbHubGamesPage($hbHubUser); // blocked in settings, or not open yet
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/header.php'; ?>
    <link rel="stylesheet" href="/assets/css/casino.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/casino.css') ?>">
    <link rel="stylesheet" href="/assets/css/games.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/games.css') ?>">
    <link rel="stylesheet" href="/assets/css/farm.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/farm.css') ?>">
    <title>Unit 01 - HB Hub</title>
    <meta name="robots" content="noindex">
    <meta name="description" content="Unit 01 on the HB Hub">
</head>
<body>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/navPanel.php'; ?>
    <main class="casino games farm" data-farm data-tab="<?= bin2hex(random_bytes(16)) ?>" data-user="<?= (int) $hbHubUser['userId'] ?>"
          data-config="<?= htmlspecialchars(json_encode(hbHubFarmConfig())) ?>">
        <a class="casino-back" href="/games/">&larr; Games</a>
        <div class="casino-title-row">
            <h1>Unit 01</h1>
            <div class="farm-title-actions">
                <button type="button" class="casino-btn" data-farm-open="stats" aria-haspopup="dialog" data-farm-waits inert>Stats</button>
                <button type="button" class="casino-btn" data-farm-open="help" aria-haspopup="dialog">How to play</button>
            </div>
        </div>
        <?php if (hbHubIsDevSite()): ?>
            <!-- The test sites have their own saves (HBHub-FarmDevSaves, see hbHubFarmSavesTable()) -->
            <p class="farm-test-banner">Test site: your farm is saved here, but it won't move to the real site.</p>
        <?php endif; ?>

        <div class="farm-layout">
            <section class="casino-card farm-field" aria-labelledby="farm-field-title">
                <h2 id="farm-field-title" class="games-visually-hidden">Your farm</h2>
                <div class="farm-top">
                    <p class="farm-coins"><span data-farm-coins>0</span> <span class="farm-coins-unit">coins</span></p>
                    <div class="farm-goal">
                        <p class="farm-goal-text" data-farm-goal-text></p>
                        <div class="farm-bar" aria-hidden="true"><div class="farm-bar-fill" data-farm-goal-fill></div></div>
                    </div>
                </div>
                <div class="farm-picture" data-farm-waits inert>
                    <canvas class="farm-canvas" role="img" aria-label="Your farm, seen from above at an angle" data-farm-canvas></canvas>
                    <p class="farm-buffs" data-farm-buffs></p>
                    <!-- Looks like the board games' zoom buttons (games/boardZoom.php), but zooms the canvas -->
                    <div class="games-zoom farm-zoom" role="group" aria-label="Zoom the farm">
                        <button type="button" class="casino-btn games-zoom-btn" aria-label="Zoom out" title="Zoom out" data-farm-zoom-out>
                            <svg class="games-zoom-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg>
                        </button>
                        <span class="games-zoom-level" aria-live="polite" data-farm-view>Android view</span>
                        <button type="button" class="casino-btn games-zoom-btn" aria-label="Zoom in" title="Zoom in" data-farm-zoom-in>
                            <svg class="games-zoom-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/><path d="M12 5v14"/></svg>
                        </button>
                    </div>
                </div>
                <p class="farm-status" role="status" data-farm-status>Loading your farm…</p>
                <div class="farm-tools" role="group" aria-label="Tools" data-farm-waits inert>
                    <button type="button" class="farm-tool" aria-pressed="true" aria-keyshortcuts="1" title="Till, plant and harvest (1)" data-farm-tool="hand">Hand</button>
                    <button type="button" class="farm-tool" aria-pressed="false" aria-keyshortcuts="2" title="Water the soil (2, or the right mouse button)" data-farm-tool="can">Watering can</button>
                    <button type="button" class="farm-tool" aria-pressed="false" aria-keyshortcuts="3" title="Dig up a crop or a sprinkler (3)" data-farm-tool="shovel">Shovel</button>
                    <button type="button" class="farm-tool" aria-pressed="false" aria-keyshortcuts="4" title="Put down a sprinkler (4)" data-farm-tool="sprinkler" hidden>Sprinkler (<span data-farm-spare>0</span>)</button>
                </div>
                <h3 class="games-visually-hidden">Seeds</h3>
                <ul class="farm-seeds" data-farm-seeds></ul>
            </section>

            <div class="farm-side" data-farm-waits inert>
                <section class="casino-card farm-card" aria-labelledby="farm-silo-title">
                    <div class="farm-card-head">
                        <h2 id="farm-silo-title">Silo</h2>
                        <span class="farm-silo-count" data-farm-silo-count></span>
                    </div>
                    <div class="farm-bar" aria-hidden="true"><div class="farm-bar-fill" data-farm-silo-fill></div></div>
                    <ul class="farm-list" data-farm-silo></ul>
                    <p class="casino-hint" data-farm-silo-empty>Empty. What you harvest ends up here.</p>
                    <button type="button" class="casino-btn casino-btn-primary farm-sell-all" data-farm-sell-all disabled>Sell all</button>
                </section>
                <section class="casino-card farm-card farm-shop" aria-labelledby="farm-shop-title">
                    <h2 id="farm-shop-title">Shop</h2>
                    <ul class="farm-list" data-farm-shop></ul>
                    <p class="casino-hint" data-farm-shop-empty hidden>You have bought everything there is so far. Thanks for playing!</p>
                </section>
            </div>
        </div>

        <dialog class="games-dialog farm-popup" data-farm-popup="stats" aria-labelledby="farm-stats-title">
            <div class="farm-popup-body">
                <div class="farm-popup-head">
                    <h2 id="farm-stats-title">Stats</h2>
                    <button type="button" class="farm-popup-close" data-farm-close aria-label="Close">&times;</button>
                </div>
                <dl class="farm-stats" data-farm-stats></dl>
            </div>
        </dialog>

        <dialog class="games-dialog" data-farm-other-tab aria-labelledby="farm-other-tab-title">
            <h2 id="farm-other-tab-title">Playing somewhere else</h2>
            <p>You opened Unit 01 in another tab or on another device, so it's stopped here. Your farm carries on there.</p>
            <div class="games-dialog-actions">
                <a class="casino-btn" href="/games/">Back to Games</a>
                <button type="button" class="casino-btn casino-btn-primary" data-farm-reload>Play here instead</button>
            </div>
        </dialog>

        <dialog class="games-dialog farm-popup" data-farm-popup="help" aria-labelledby="farm-rules-title">
            <div class="farm-popup-body">
                <div class="farm-popup-head">
                    <h2 id="farm-rules-title">How to play</h2>
                    <button type="button" class="farm-popup-close" data-farm-close aria-label="Close">&times;</button>
                </div>
                <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/farm/rules.php'; ?>
            </div>
        </dialog>
    </main>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/footer.php'; ?>
    <script src="/assets/js/farmRules.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/js/farmRules.js') ?>" defer></script>
    <script src="/assets/js/farmScene.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/js/farmScene.js') ?>" defer></script>
    <script src="/assets/js/farm.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/js/farm.js') ?>" defer></script>
</body>
</html>
