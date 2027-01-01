<?php
// Growth out of hand: the farming game. You're a farm android with a small patch: till, plant, water and harvest by hand, sell the
// crops, unlock better tools, machines and new crops chapter by chapter, and buy what takes over the work. The plan is docs/plans/farming-game-execution.md.
//
// The game is saved: farm.js gets it from save.php, and nothing on the page can be used before it's there
// (data-farm-waits). On the test sites it has its own save (hbHubFarmSavesTable()). Its tile on the Games home, with
// a Beta badge, is in assets/php/games/home.php.
//
// The farm fills the whole page, and everything else is on top of it (data-farm-hud): the coins and the weather at the
// top with the goal under them, a button for the Shop, Progress and each place and popup down the sides (one strip that scrolls on small
// screens), and the tools at the bottom, where the Omni-tool also opens the seeds and the fertilizer, and Build the sprinklers, the greenhouses and the rest of what goes on the farm. data-farm-clear is
// the part in the middle with nothing over it, where farm.js puts the farm.
//
// The page only has the empty spaces. data-config has the game's numbers (hbHubFarmConfig() in
// assets/php/games/farm/farm.php) and data-icons where its icons are, farmRules.js has the rules, farmScene.js draws the
// farm on data-farm-canvas (with the drones and the plan for them), farmVisit.js has what the other farms look like when the player visits one, and farm.js does the rest: the tools (data-farm-tool), the seeds, the fertilizer,
// the weather, the goal, Niels' talks (the story, data-farm-talk), the tips for someone new, the saving, the messages (the site's .toast) and the popups (Shop, Progress, DNA Lab, Collection Book, Silo, Barn, Goods, Power,
// Drones, Market, Contracts, Farms, Stats, Settings, Save and Load, and Playing somewhere else).
//
// The game starts at the start screen, which is the menu Escape opens (data-farm-menu) with another farm behind it, where its own android is at work (farmTitle.js), and nothing else on top (is-at-start). With #play in the
// address it goes straight to the farm, as after a save slot was loaded. The slots' JSON is slots.php, next to this file, and the Global Collection's collection.php.
//
// The music is farmMusic.js, and data-music has its songs (hbHubFarmMusicFiles() in assets/php/games/farm/music.php). The sound effects are farmSounds.js,
// which makes some of them itself and has the rest in the file at data-sounds (hbHubFarmSoundsUrl() in assets/php/games/farm/sounds.php).
//
// The chat with everyone who plays is a panel beside the farm, and farmChat.js does all of it. Its JSON is
// chat.php, next to this file.
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/session.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/access.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/farm/farm.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/farm/chat.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/farm/credits.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/farm/music.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/farm/sounds.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/farm/slots.php'; // HBHUB_FARM_SLOTS
hbHubGamesPage($hbHubUser); // blocked in settings, or not open yet
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/header.php'; ?>
    <link rel="stylesheet" href="/assets/css/casino.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/casino.css') ?>">
    <link rel="stylesheet" href="/assets/css/games.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/games.css') ?>">
    <link rel="stylesheet" href="/assets/games/unit-01/farm.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/games/unit-01/farm.css') ?>">
    <link rel="stylesheet" href="/assets/css/mentions.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/mentions.css') ?>">
    <link rel="stylesheet" href="/assets/games/unit-01/farmChat.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/games/unit-01/farmChat.css') ?>">
    <title>Growth out of hand - HB Hub</title>
    <meta name="robots" content="noindex">
    <meta name="description" content="Growth out of hand on the HB Hub">
</head>
<body>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/navPanel.php'; ?>
    <main class="casino games farm is-at-start" data-farm data-tab="<?= bin2hex(random_bytes(16)) ?>" data-user="<?= (int) $hbHubUser['userId'] ?>"
          data-icons="<?= htmlspecialchars(hbHubFarmIconsUrl()) ?>" data-config="<?= htmlspecialchars(json_encode(hbHubFarmConfig())) ?>" data-rules="<?= hbHubFarmRulesId() ?>" data-music="<?= htmlspecialchars(json_encode(hbHubFarmMusicFiles())) ?>"
          data-sounds="<?= htmlspecialchars(hbHubFarmSoundsUrl()) ?>">
        <h1 class="games-visually-hidden">Growth out of hand</h1>
        <!-- On a phone this is all there is: farm.css hides the rest, and farm.js doesn't start the game -->
        <p class="farm-phone">Please use a computer.</p>
        <!-- The canvas can't be tabbed through, so this takes the keys for it: see "Walking" in farm.js -->
        <div class="farm-view" tabindex="0" role="application" aria-label="Your farm. The arrow keys walk, and Enter uses the chosen tool on the tile you stand on." data-farm-keys data-farm-waits inert>
            <canvas class="farm-canvas" role="img" aria-label="Your farm, seen from above at an angle" data-farm-canvas></canvas>
        </div>

        <!-- Everything on top of the farm. Between its parts the mouse goes through to the farm (farm.css) -->
        <div class="farm-hud" data-farm-hud>
            <div class="farm-top">
                <p class="farm-coins"><?= hbHubFarmIcon('coin') ?> <span data-farm-coins>0</span> <span class="games-visually-hidden" data-farm-coins-unit>coins</span></p>
                <!-- The weather now and when it changes, the same for everyone (see "Weather" in farmRules.js) -->
                <section class="farm-weather" aria-label="Weather" data-farm-waits inert>
                    <p class="farm-weather-now" data-farm-weather-now></p>
                    <ol class="farm-forecast" aria-label="Forecast" data-farm-forecast></ol>
                </section>
            </div>

            <!-- The two sides, or one strip on small screens -->
            <div class="farm-menus">
                <div class="farm-menu">
                    <button type="button" class="farm-tile" data-farm-open="shop" data-farm-hint="shop" aria-haspopup="dialog" data-farm-waits inert><?= hbHubFarmIcon('shop') ?> Shop</button>
                    <!-- The chapters and the tree with everything there is to unlock, once Niels has told about it (renderProgress() in farm.js). The bar is how many of the chapter's tasks are done -->
                    <button type="button" class="farm-tile" data-farm-open="progress" data-farm-hint="progress" data-farm-progress-open aria-haspopup="dialog" data-farm-waits inert><?= hbHubFarmIcon('progress') ?> Progress <span class="farm-tile-count" data-farm-progress-count></span><span class="farm-bar" aria-hidden="true"><span class="farm-bar-fill" data-farm-progress-fill></span></span></button>
                    <!-- Once the DNA Lab is unlocked under Progress (renderLab() in farm.js) -->
                    <button type="button" class="farm-tile" data-farm-open="lab" data-farm-hint="lab" data-farm-lab-open aria-haspopup="dialog" data-farm-waits inert hidden><?= hbHubFarmIcon('lab') ?> DNA Lab</button>
                    <!-- From the first sticker, once Niels has told about it (renderBook() in farm.js), with how many of them they haven't looked at yet on its picture -->
                    <button type="button" class="farm-tile" data-farm-open="book" data-farm-hint="book" data-farm-book-open aria-haspopup="dialog" data-farm-waits inert hidden><?= hbHubFarmIcon('book') ?> Collection Book <span class="farm-new" data-farm-book-new="all" hidden></span></button>
                </div>
                <div class="farm-menu" role="group" aria-label="Your farm">
                    <button type="button" class="farm-tile" data-farm-open="silo" data-farm-hint="silo" aria-haspopup="dialog" data-farm-waits inert><?= hbHubFarmIcon('silo') ?> Silo <span class="farm-tile-count" data-farm-silo-count></span><span class="farm-bar" aria-hidden="true"><span class="farm-bar-fill" data-farm-silo-fill></span></span></button>
                    <!-- The seeds, the fertilizer and what's not put down yet of what goes on the farm, which buying stops at (see "The barn" in farmRules.js) -->
                    <button type="button" class="farm-tile" data-farm-open="barn" aria-haspopup="dialog" data-farm-waits inert><?= hbHubFarmIcon('redBarn') ?> Barn <span class="farm-tile-count" data-farm-barn-count></span><span class="farm-bar" aria-hidden="true"><span class="farm-bar-fill" data-farm-barn-fill></span></span></button>
                    <!-- Once there's a mill, a press or a kitchen (renderGoods() in farm.js). It shows how full the pantry is -->
                    <button type="button" class="farm-tile" data-farm-open="goods" data-farm-hint="goods" data-farm-goods-open aria-haspopup="dialog" data-farm-waits inert hidden><?= hbHubFarmIcon('pantry') ?> Goods <span class="farm-tile-count" data-farm-goods-count></span><span class="farm-bar" aria-hidden="true"><span class="farm-bar-fill" data-farm-goods-fill></span></span></button>
                    <!-- Once the greenhouse is unlocked under Progress, or in Free play from the first greenhouse, solar panel, wind turbine or Power House (renderPower() in farm.js). It shows how full the batteries are, or how many greenhouses have no power -->
                    <button type="button" class="farm-tile" data-farm-open="power" data-farm-hint="power" data-farm-power-open aria-haspopup="dialog" data-farm-waits inert hidden><?= hbHubFarmIcon('power') ?> Power <span class="farm-tile-count" data-farm-power-count></span><span class="farm-bar" aria-hidden="true"><span class="farm-bar-fill" data-farm-power-fill></span></span></button>
                    <button type="button" class="farm-tile" data-farm-open="market" data-farm-hint="market" aria-haspopup="dialog" data-farm-waits inert><?= hbHubFarmIcon('market') ?> Market</button>
                    <!-- Once the Truck is unlocked under Progress (renderContracts() in farm.js) -->
                    <button type="button" class="farm-tile" data-farm-open="contracts" data-farm-hint="contracts" data-farm-contracts-open aria-haspopup="dialog" data-farm-waits inert hidden><?= hbHubFarmIcon('truck') ?> Contracts <span class="farm-tile-count farm-tile-urgent" data-farm-contracts-urgent hidden></span></button>
                    <!-- Once buying the other farms is unlocked under Progress, or within reach in Free play (renderBuyout() in farm.js) -->
                    <button type="button" class="farm-tile" data-farm-open="buyout" data-farm-hint="buyout" data-farm-buyout-open aria-haspopup="dialog" data-farm-waits inert hidden><?= hbHubFarmIcon('greenAcres') ?> Farms</button>
                    <!-- Once there's a drone (renderDrones() in farm.js) -->
                    <button type="button" class="farm-tile" data-farm-open="drones" data-farm-hint="drones" data-farm-drones-open aria-haspopup="dialog" data-farm-waits inert hidden><?= hbHubFarmIcon('harvestDrone') ?> Drones</button>
                    <!-- Once its paint jobs are unlocked under Progress, or within reach in Free play (renderAndroid() in farm.js) -->
                    <button type="button" class="farm-tile" data-farm-open="android" data-farm-hint="android" data-farm-android-open aria-haspopup="dialog" data-farm-waits inert hidden><?= hbHubFarmIcon('android') ?> Android</button>
                </div>
                <div class="farm-menu farm-menu-game" role="group" aria-label="The game">
                    <!-- With how many messages they haven't read yet on its picture (farmChat.js) -->
                    <button type="button" class="farm-tile" data-farm-chat-open aria-expanded="false" aria-controls="farm-chat"><?= hbHubFarmIcon('chat') ?> Chat <span class="farm-new" data-farm-chat-unread hidden></span></button>
                    <button type="button" class="farm-tile" data-farm-open="stats" aria-haspopup="dialog" data-farm-waits inert><?= hbHubFarmIcon('stats') ?> Stats</button>
                    <!-- As Escape does. Only on touch screens, which have no Escape -->
                    <button type="button" class="farm-tile farm-tile-touch" data-farm-menu-open aria-haspopup="dialog" data-farm-waits inert><?= hbHubFarmIcon('menu') ?> Menu</button>
                </div>
            </div>

            <!-- Under the coins and the weather: the boosts on the left and the next goal at the right side, or the goal over the boosts when they don't fit side by side (farm.css) -->
            <div class="farm-picture-top" data-farm-waits inert>
                <p class="farm-buffs" data-farm-buffs></p>
                <div class="farm-goal" data-farm-goal>
                    <div class="farm-goal-main">
                        <p class="farm-goal-text" id="farm-goal-text" data-farm-goal-text></p>
                        <div class="farm-bar" aria-hidden="true"><div class="farm-bar-fill" data-farm-goal-fill></div></div>
                    </div>
                    <button type="button" class="casino-btn casino-btn-primary farm-goal-buy" aria-describedby="farm-goal-text" data-farm-goal-buy data-farm-hint="goal" disabled>Buy</button>
                </div>
                <!-- Only while there are vines (renderVines() in farm.js) -->
                <section class="farm-vines" aria-label="The vines" data-farm-vines hidden>
                    <?= hbHubFarmIcon('vineRoot') ?>
                    <div class="farm-vines-main">
                        <p class="farm-vines-name"><span data-farm-vines-name></span><span class="farm-vines-fibre" title="Vine fiber from what you cut. Sell it or make rope under Goods, or pay for fences with it" data-farm-vines-fibre hidden><?= hbHubFarmIcon('fibre') ?><span data-farm-vines-fibre-count></span><span class="games-visually-hidden"> vine fiber</span></span></p>
                        <p class="farm-vines-text" data-farm-vines-text></p>
                        <p class="farm-vines-text farm-vines-now" data-farm-vines-now hidden></p>
                        <div class="farm-bar" aria-hidden="true"><div class="farm-bar-fill" data-farm-vines-fill></div></div>
                    </div>
                    <button type="button" class="casino-btn farm-goal-buy" data-farm-vines-find>Show me</button>
                </section>
            </div>

            <!-- Nothing is over the farm here but these at its edges, so this is what the camera looks at (sizePicture() in farm.js). The toasts come here too -->
            <div class="farm-clear" data-farm-clear>
                <!-- Walks the android. Only on touch screens (farm.css), as a computer has the keys -->
                <div class="farm-stick" aria-hidden="true" data-farm-stick data-farm-waits inert><div class="farm-stick-knob" data-farm-stick-knob></div></div>
                <!-- Only for screen readers: what the picture shows (renderView() in farm.js). The Drone controller and drawing a greenhouse have a frame -->
                <span class="games-visually-hidden" aria-live="polite" data-farm-view>Your farm</span>
                <!-- Only about loading and saving, and empty when all is well -->
                <p class="farm-status" role="status" data-farm-status>Loading your farm…</p>
            </div>

            <!-- Beside the zoom buttons, when it's turned on in Settings (countFrame() in farm.js) -->
            <p class="farm-fps" data-farm-fps hidden></p>
            <!-- In the bottom right corner -->
            <div class="farm-zoom" role="group" aria-label="Zoom the farm" data-farm-waits inert>
                <button type="button" class="farm-zoom-btn" aria-label="Zoom in" title="Zoom in" data-farm-zoom-in>
                    <svg class="games-zoom-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/><path d="M12 5v14"/></svg>
                </button>
                <button type="button" class="farm-zoom-btn" aria-label="Zoom out" title="Zoom out" data-farm-zoom-out>
                    <svg class="games-zoom-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg>
                </button>
            </div>

            <div class="farm-dock">
                <!-- These go up over the farm when they need more room than one line -->
                <div class="farm-note-space">
                    <!-- Niels, who owns the farm, while he says something: his face, and one line at a time that's written letter by letter (see "Niels" in farm.js) -->
                    <section class="farm-talk" aria-label="<?= HBHUB_FARM_OWNER['name'] ?>" data-farm-talk hidden>
                        <canvas class="farm-talk-face" width="224" height="224" aria-hidden="true" data-farm-talk-face></canvas>
                        <div class="farm-talk-main">
                            <h2 class="farm-talk-name"><?= HBHUB_FARM_OWNER['name'] ?></h2>
                            <p class="farm-talk-text" aria-hidden="true" data-farm-talk-text><span data-farm-talk-typed></span><span class="farm-talk-rest" data-farm-talk-rest></span></p>
                            <div class="farm-talk-buttons">
                                <span class="farm-talk-count" data-farm-talk-count></span>
                                <button type="button" class="casino-btn" data-farm-talk-skip>Skip</button>
                                <button type="button" class="casino-btn casino-btn-primary" aria-keyshortcuts="Enter" title="Go on (Enter)" data-farm-talk-next>Next</button>
                            </div>
                        </div>
                    </section>
                    <p class="games-visually-hidden" aria-live="polite" data-farm-talk-said></p>
                    <!-- What just happened, what's on the tile, or what to do next, which has Niels' face while he teaches someone new -->
                    <p class="farm-note"><canvas class="farm-note-face" width="64" height="64" aria-hidden="true" data-farm-note-face hidden></canvas><span aria-live="polite" data-farm-note></span></p>
                    <!-- Nothing (what's chosen when the game starts), the seeds and the fertilizer there are, as a second row of squares that rolls out of the Omni-tool. Only there while choosing (openSeeds() and makePicks() in farm.js) -->
                    <div class="farm-picks" id="farm-seed-row" data-farm-seed-row hidden>
                        <h2 class="games-visually-hidden">Seeds and fertilizer</h2>
                        <div class="farm-picks-scroll" data-farm-picks-scroll>
                            <p class="farm-belt-empty" data-farm-seeds-empty hidden>You have no seeds. Get some in the Shop.</p>
                            <ul class="farm-picks-list" aria-label="Seeds" data-farm-seeds></ul>
                            <ul class="farm-picks-list" aria-label="Fertilizer" data-farm-fertilisers></ul>
                        </div>
                    </div>
                    <!-- What's bought and not put down yet, and what's paid for when it's built, in the same kind of row, for the Build tool -->
                    <div class="farm-picks" id="farm-build-row" data-farm-build-row hidden>
                        <h2 class="games-visually-hidden">Build</h2>
                        <div class="farm-picks-scroll" data-farm-picks-scroll>
                            <p class="farm-belt-empty" data-farm-build-empty hidden>You have nothing to build. Buy a sprinkler or a scarecrow in the Shop.</p>
                            <ul class="farm-picks-list" aria-label="What to build" data-farm-builds></ul>
                        </div>
                    </div>
                </div>
                <!-- The brushes for the chosen part of the drone plan, instead of the seeds while planning -->
                <div class="farm-plan" data-farm-plan hidden>
                    <h2 class="games-visually-hidden">What to plan</h2>
                    <p class="casino-hint farm-plan-hint">
                        Crops and fertilizer that look faint aren't planned: you put them there yourself last, and the drones do
                        the same again. <span class="farm-plan-mouse">Drag with the right mouse button to clear.</span>
                    </p>
                    <div class="farm-picks" data-farm-plan-row>
                        <div class="farm-picks-scroll" data-farm-picks-scroll><ul class="farm-picks-list" data-farm-plan-brushes></ul></div>
                    </div>
                </div>
                <!-- On one of the other farms the player has bought, instead of the tools: what its farmer says, in the same kind of box as Niels', its lowest price, and how it's run: the parts of its field and what to buy for it, with the crops for the chosen part under them, or the ones to stay out of (see "Visiting a farm" in farm.js) -->
                <div class="farm-visit" data-farm-visit hidden>
                    <section class="farm-talk" aria-labelledby="farm-visit-name">
                        <canvas class="farm-talk-face" width="224" height="224" aria-hidden="true" data-farm-visit-face></canvas>
                        <div class="farm-talk-main">
                            <h2 class="farm-talk-name" id="farm-visit-name" data-farm-visit-name></h2>
                            <p class="farm-talk-text" aria-live="polite" data-farm-visit-says></p>
                            <p class="farm-visit-facts" data-farm-visit-facts></p>
                            <div class="farm-talk-buttons">
                                <div class="farm-visit-least" title="The farm only sells at this price or a better one, in percent of the usual price. Until then it keeps up to <?= HBHUB_FARM_FARM_KEEPS ?> loads in its silo">
                                    <label><input type="checkbox" data-farm-visit-selling> Lowest price</label>
                                    <input type="number" class="casino-input" min="1" max="<?= HBHUB_FARM_FARM_LEAST_MOST ?>" step="5" inputmode="numeric" aria-label="Lowest price, in percent of the usual one" data-farm-visit-sell-at> %
                                </div>
                                <button type="button" class="casino-btn" data-farm-visit-next>Next farm</button>
                                <button type="button" class="casino-btn casino-btn-primary" aria-keyshortcuts="Escape" title="Back to your own farm (Esc)" data-farm-visit-home>Go home</button>
                            </div>
                        </div>
                    </section>
                    <div class="farm-belt-row">
                        <div class="farm-belt farm-visit-run" role="group" aria-label="How the farm is run" data-farm-belt>
                            <ul class="farm-cards" data-farm-visit-parts></ul>
                            <ul class="farm-cards" data-farm-visit-fit></ul>
                        </div>
                    </div>
                    <p class="casino-hint farm-plan-hint" id="farm-visit-ask" data-farm-visit-ask></p>
                    <div class="farm-belt-row"><div class="farm-belt" role="group" aria-labelledby="farm-visit-ask" data-farm-belt><ul class="farm-cards" data-farm-visit-crops></ul></div></div>
                </div>
                <div class="farm-tools" role="group" aria-label="Tools" data-farm-tools data-farm-waits inert>
                    <!-- Someone new only has the first one, and gets the others from Niels one at a time (renderTools() in farm.js) -->
                    <!-- It also opens the row to choose what it plants or puts on, and says which that is now (renderHand() in farm.js) -->
                    <button type="button" class="farm-tool farm-held" aria-pressed="true" aria-expanded="false" aria-controls="farm-seed-row" aria-keyshortcuts="1" title="Till, plant and harvest (1), and choose what to plant or a fertilizer (hold 1)" data-farm-tool="hand" data-farm-hint="hand"><?= hbHubFarmIcon('hand') ?> <span>Omni-tool <span class="farm-held-now"><span class="farm-held-name" data-farm-held></span> <span data-farm-held-count></span></span></span> <svg class="farm-held-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg></button>
                    <button type="button" class="farm-tool" aria-pressed="false" aria-keyshortcuts="2" title="Water the soil (2, or the right mouse button)" data-farm-tool="can" data-farm-hint="can"><?= hbHubFarmIcon('can') ?> Watering can</button>
                    <button type="button" class="farm-tool" aria-pressed="false" aria-keyshortcuts="3" title="Dig up a crop, or take up something you built (3)" data-farm-tool="shovel" data-farm-hint="shovel"><?= hbHubFarmIcon('shovel') ?> Shovel</button>
                    <button type="button" class="farm-tool" aria-pressed="false" aria-keyshortcuts="4" title="Pull weeds (4)" data-farm-tool="weeder" data-farm-hint="weeder"><?= hbHubFarmIcon('weeder') ?> Weeder</button>
                    <!-- What's put down on the farm: the sprinklers, the scarecrows, the greenhouses... It shows the one in the hand, and opens the row to choose one (renderBuild() in farm.js) -->
                    <button type="button" class="farm-tool farm-held" aria-expanded="false" aria-controls="farm-build-row" aria-keyshortcuts="5" title="Build a sprinkler, a scarecrow and more (5), and choose which (hold 5)" data-farm-build-open data-farm-hint="build"><?= hbHubFarmIcon('build') ?> <span><span class="games-visually-hidden">Choose what to build: </span><span data-farm-building>Build</span></span> <svg class="farm-held-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg></button>
                    <!-- Once there's a drone (renderPlan() in farm.js). It swaps the tools for the parts of the drone plan, which is drawn on the farm itself -->
                    <button type="button" class="farm-tool" aria-keyshortcuts="6" title="Plan what your drones do and where (6)" data-farm-plan-open data-farm-hint="plan" hidden><?= hbHubFarmIcon('tablet') ?> Drone controller</button>
                </div>
                <!-- The parts of the drone plan, instead of the tools while planning (see "The drone plan" in farm.js) -->
                <div class="farm-tools" role="group" aria-label="Drone controller" data-farm-plan-tools hidden>
                    <button type="button" class="farm-tool" aria-pressed="true" data-farm-plan-layer="planCrop"><?= hbHubFarmIcon('seedBag') ?> Crops</button>
                    <button type="button" class="farm-tool" aria-pressed="false" data-farm-plan-layer="planFed"><?= hbHubFarmIcon('quickGrow') ?> Fertilizer</button>
                    <button type="button" class="farm-tool" aria-pressed="false" data-farm-plan-layer="avoid"><?= hbHubFarmIcon('noWork') ?> No-work zones</button>
                    <button type="button" class="casino-btn casino-btn-primary" data-farm-plan-done>Done</button>
                </div>
                <!-- What a custom greenhouse is drawn with, instead of the tools while drawing or editing one (see "Drawing a greenhouse" in farm.js) -->
                <div class="farm-tools farm-draft-tools" role="group" aria-label="Draw a greenhouse" data-farm-draft-tools hidden>
                    <button type="button" class="farm-tool" aria-pressed="true" data-farm-draft-brush="box"><?= hbHubFarmIcon('drawBox') ?> Rectangle</button>
                    <button type="button" class="farm-tool" aria-pressed="false" data-farm-draft-brush="round"><?= hbHubFarmIcon('drawRound') ?> Circle</button>
                    <button type="button" class="farm-tool" aria-pressed="false" title="Take tiles out of the drawing (or drag with the right mouse button)" data-farm-draft-brush="erase"><?= hbHubFarmIcon('eraser') ?> Eraser</button>
                    <button type="button" class="casino-btn" data-farm-draft-clear>Start over</button>
                    <button type="button" class="casino-btn" data-farm-draft-close>Close</button>
                    <button type="button" class="casino-btn casino-btn-primary" data-farm-draft-build>Build</button>
                </div>
            </div>
        </div>

        <!-- The start screen, and the menu Escape opens while playing (see "The menu" in farm.js): the game's logo with a word under it for each thing to
             do. Its look is "The menu" in farm.css. It's before the popups, as it hides while one of them is open. New game asks how to
             play, and while playing Quit asks where to go, with other words in the same place (is-asking). On the start screen Quit is a link, as there's only one
             place to go from there. Credits is only there -->
        <dialog class="farm-post" aria-labelledby="farm-post-title" data-farm-menu>
            <div class="farm-post-body">
                <h2 class="farm-post-title" id="farm-post-title"><img src="/assets/images/games/growthOutOfHandLogo.svg?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/images/games/growthOutOfHandLogo.svg') ?>" alt="Growth out of hand" width="940" height="472"></h2>
                <div class="farm-post-words">
                    <ul class="farm-planks" data-farm-menu-words>
                        <li><button type="button" class="farm-plank" data-farm-menu-go><span data-farm-menu-go-text>Continue</span><span class="farm-plank-more" data-farm-menu-now></span></button></li>
                        <li><button type="button" class="farm-plank" data-farm-menu-new>New game</button></li>
                        <li data-farm-menu-save-plank hidden><button type="button" class="farm-plank" data-farm-menu-save aria-haspopup="dialog">Save</button></li>
                        <li><button type="button" class="farm-plank" data-farm-menu-load aria-haspopup="dialog">Load</button></li>
                        <li><button type="button" class="farm-plank" data-farm-open="settings" aria-haspopup="dialog">Settings</button></li>
                        <li data-farm-menu-credits-plank><button type="button" class="farm-plank" data-farm-open="credits" aria-haspopup="dialog">Credits</button></li>
                        <li data-farm-menu-leave-plank><a class="farm-plank" href="/games/">Quit</a></li>
                        <li data-farm-menu-quit-plank hidden><button type="button" class="farm-plank" data-farm-menu-quit>Quit</button></li>
                    </ul>
                    <div class="farm-post-where" role="group" aria-labelledby="farm-post-where" data-farm-menu-where>
                        <h3 class="farm-post-question" id="farm-post-where">Where to?</h3>
                        <ul class="farm-planks">
                            <li><button type="button" class="farm-plank is-first" data-farm-menu-title>Title Screen</button></li>
                            <li><a class="farm-plank" href="/games/" data-farm-menu-leave>Quit Game</a></li>
                            <li><button type="button" class="farm-plank" data-farm-menu-back>Back</button></li>
                        </ul>
                    </div>
                    <!-- Free play is locked until the player has finished chapter HBHUB_FARM_FREE_AFTER in story mode, and says so (renderMenu() in farm.js) -->
                    <div class="farm-post-where" role="group" aria-labelledby="farm-post-mode" data-farm-menu-mode>
                        <h3 class="farm-post-question" id="farm-post-mode">Which mode?</h3>
                        <ul class="farm-planks">
                            <li><button type="button" class="farm-plank is-first" data-farm-menu-story><span>Story mode</span><span class="farm-plank-more"><?= HBHUB_FARM_OWNER['name'] ?>'s farm, chapter by chapter</span></button></li>
                            <li><button type="button" class="farm-plank" aria-disabled="true" data-farm-menu-free><span>Free play</span><span class="farm-plank-more" data-farm-menu-free-more></span></button></li>
                            <li><button type="button" class="farm-plank" data-farm-menu-back>Back</button></li>
                        </ul>
                    </div>
                </div>
                <div class="farm-plank-wood" aria-hidden="true" data-farm-menu-wood></div>
                <p class="farm-post-status" role="status" data-farm-menu-status></p>
            </div>
            <!-- The leaderboard (leaderboard.php) and the Global Collection on a hanging sign in the top right corner, and the logo of who made the game in the bottom right one. Only on the start screen (renderMenu() in farm.js) -->
            <div class="farm-post-corner" data-farm-menu-corner hidden>
                <a class="farm-post-badge" href="/games/growth-out-of-hand/leaderboard"><?= hbHubFarmIcon('trophy') ?> <span>Leaderboard</span></a>
                <button type="button" class="farm-post-badge" aria-label="Global Collection" data-farm-menu-collection aria-haspopup="dialog"><?= hbHubFarmIcon('book') ?> <span>Collection</span></button>
            </div>
            <img class="farm-post-maker" src="/assets/images/games/ngnLogo.svg?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/images/games/ngnLogo.svg') ?>" alt="Noah Gaj Nielsen" width="60" height="22" data-farm-menu-maker hidden>
        </dialog>

        <!-- Everything there is to buy, in four parts with a tab each (see "The Shop" in farm.js). What's on sale stands on shelves, and the one that's pressed is on the counter with the buttons that buy it -->
        <dialog class="farm-window farm-shop" data-farm-popup="shop" data-wall="seeds" aria-labelledby="farm-shop-title">
            <div class="farm-awning" aria-hidden="true"></div>
            <div class="farm-window-body">
                <div class="farm-window-head">
                    <h2 id="farm-shop-title">Shop</h2>
                    <p class="farm-coins"><?= hbHubFarmIcon('coin') ?> <span data-farm-shop-coins>0</span> <span class="games-visually-hidden" data-farm-shop-coins-unit>coins</span></p>
                    <!-- Buying stops when it's full, for everything that's kept there -->
                    <div class="farm-shop-barn">
                        <?= hbHubFarmIcon('redBarn') ?>
                        <p>Barn <span class="farm-tile-count" data-farm-shop-barn-count></span></p>
                        <div class="farm-bar" aria-hidden="true"><div class="farm-bar-fill" data-farm-shop-barn-fill></div></div>
                    </div>
                    <button type="button" class="farm-window-close" data-farm-close aria-label="Close">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
                    </button>
                </div>
                <div class="farm-shop-tabs" role="tablist" aria-label="Shop" data-farm-shop-tabs>
                    <button type="button" class="farm-tool" role="tab" id="farm-shop-tab-seeds" aria-controls="farm-shop-seeds" aria-selected="true" data-farm-shop-tab="seeds"><?= hbHubFarmIcon('seedBag') ?> Seeds</button>
                    <button type="button" class="farm-tool" role="tab" id="farm-shop-tab-fertiliser" aria-controls="farm-shop-fertiliser" aria-selected="false" tabindex="-1" data-farm-shop-tab="fertiliser"><?= hbHubFarmIcon('quickGrow') ?> Fertilizer</button>
                    <button type="button" class="farm-tool" role="tab" id="farm-shop-tab-farm" aria-controls="farm-shop-farm" aria-selected="false" tabindex="-1" data-farm-shop-tab="farm"><?= hbHubFarmIcon('sprinkler') ?> Farm</button>
                    <button type="button" class="farm-tool" role="tab" id="farm-shop-tab-drones" aria-controls="farm-shop-drones" aria-selected="false" tabindex="-1" data-farm-shop-tab="drones"><?= hbHubFarmIcon('drone') ?> Drones</button>
                </div>
                <div class="farm-window-scroll" data-farm-shop-scroll>
                    <section id="farm-shop-seeds" role="tabpanel" aria-labelledby="farm-shop-tab-seeds"><ul class="farm-wares" data-farm-shop-seeds></ul></section>
                    <section id="farm-shop-fertiliser" role="tabpanel" aria-labelledby="farm-shop-tab-fertiliser" hidden><ul class="farm-wares" data-farm-shop-fertiliser></ul></section>
                    <!-- The land, and what's put down on it. The tools and the other upgrades are under Progress, or here too in Free play, which has no Progress -->
                    <section id="farm-shop-farm" role="tabpanel" aria-labelledby="farm-shop-tab-farm" hidden><ul class="farm-wares" data-farm-shop-farm></ul></section>
                    <!-- And the charging stations -->
                    <section id="farm-shop-drones" role="tabpanel" aria-labelledby="farm-shop-tab-drones" hidden><ul class="farm-wares" data-farm-shop-drones></ul></section>
                </div>
                <ul class="farm-shop-counter" aria-label="On the counter" data-farm-shop-counter></ul>
            </div>
        </dialog>

        <!-- The chapter the player is in, and the tree with everything there is to unlock (see "Progress" in farm.js, which makes the
             tree itself). A window as the Shop, but it's the ground under the farm: turf on top instead of the awning, with a plant for each
             chapter, and layers of soil under it, which the tree's roots grow down through. What's chosen in the tree is at the bottom, in sight all the time -->
        <dialog class="farm-window farm-progress" data-farm-popup="progress" aria-labelledby="farm-progress-title">
            <div class="farm-turf" aria-hidden="true"><ul class="farm-turf-plants" data-farm-turf></ul></div>
            <div class="farm-window-body">
                <div class="farm-window-head">
                    <h2 id="farm-progress-title">Progress</h2>
                    <p class="farm-coins"><?= hbHubFarmIcon('coin') ?> <span data-farm-progress-coins>0</span> <span class="games-visually-hidden" data-farm-progress-coins-unit>coins</span></p>
                    <button type="button" class="farm-window-close" data-farm-close aria-label="Close">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
                    </button>
                </div>
                <div class="farm-shop-tabs" role="tablist" aria-label="Progress" data-farm-progress-tabs>
                    <button type="button" class="farm-tool" role="tab" id="farm-progress-tab-chapter" aria-controls="farm-progress-chapter" aria-selected="true" data-farm-progress-tab="chapter"><?= hbHubFarmIcon('sign') ?> Chapter</button>
                    <button type="button" class="farm-tool" role="tab" id="farm-progress-tab-unlock" aria-controls="farm-progress-unlock" aria-selected="false" tabindex="-1" data-farm-progress-tab="unlock"><?= hbHubFarmIcon('roots') ?> Unlock</button>
                </div>
                <div class="farm-window-scroll" data-farm-progress-scroll>
                    <section id="farm-progress-chapter" role="tabpanel" aria-labelledby="farm-progress-tab-chapter">
                        <div class="farm-chapter">
                            <div>
                                <p class="farm-chapter-number" data-farm-chapter-number></p>
                                <h3 data-farm-chapter-name></h3>
                                <p data-farm-chapter-text></p>
                                <p class="farm-chapter-reward" data-farm-chapter-reward></p>
                            </div>
                            <div class="farm-chapter-go" data-farm-chapter-go>
                                <button type="button" class="casino-btn casino-btn-primary" aria-describedby="farm-chapter-left" data-farm-chapter-next disabled>Start the next chapter</button>
                                <p id="farm-chapter-left" data-farm-chapter-left></p>
                            </div>
                            <!-- He comes and explains the first task that isn't done (askOwner() in farm.js) -->
                            <button type="button" class="casino-btn farm-ask" data-farm-ask><canvas width="64" height="64" aria-hidden="true" data-farm-ask-face></canvas> Ask <?= HBHUB_FARM_OWNER['name'] ?></button>
                        </div>
                        <ul class="farm-tasks" aria-label="Tasks" data-farm-tasks></ul>
                        <h3 class="farm-chapters-title">All chapters</h3>
                        <ul class="farm-chapters" data-farm-chapters></ul>
                    </section>
                    <section id="farm-progress-unlock" role="tabpanel" aria-labelledby="farm-progress-tab-unlock" hidden>
                        <div class="farm-tree">
                            <svg class="farm-roots" aria-hidden="true" data-farm-roots></svg>
                            <div data-farm-tree></div>
                        </div>
                    </section>
                </div>
                <div class="farm-window-foot farm-progress-foot" data-farm-progress-foot hidden>
                    <div class="farm-progress-icon" data-farm-thing-icon></div>
                    <div>
                        <p data-farm-thing-name></p>
                        <p class="farm-progress-text" data-farm-thing-text></p>
                    </div>
                    <p class="farm-progress-text" data-farm-thing-about></p>
                    <p class="farm-progress-text" id="farm-thing-why" aria-live="polite" data-farm-thing-why></p>
                    <button type="button" class="casino-btn casino-btn-primary" aria-describedby="farm-thing-why" data-farm-thing-unlock>Unlock</button>
                </div>
            </div>
        </dialog>

        <!-- A finished chapter: its reward, the one that starts now and what can be unlocked in it (nextChapter() in farm.js) -->
        <dialog class="farm-window farm-progress farm-done" data-farm-popup="chapter-done" aria-labelledby="farm-done-title">
            <div class="farm-turf" aria-hidden="true"></div>
            <div class="farm-window-body">
                <div class="farm-window-head">
                    <h2 id="farm-done-title" data-farm-done-title></h2>
                    <button type="button" class="farm-window-close" data-farm-close aria-label="Close">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
                    </button>
                </div>
                <div class="farm-window-scroll">
                    <p class="farm-done-reward" data-farm-done-reward></p>
                    <div class="farm-chapter">
                        <div>
                            <p class="farm-chapter-number" data-farm-done-number></p>
                            <h3 data-farm-done-name></h3>
                            <p data-farm-done-text></p>
                        </div>
                    </div>
                    <div data-farm-done-opened>
                        <h3>New to unlock</h3>
                        <ul class="farm-done-things" data-farm-done-things></ul>
                    </div>
                </div>
                <div class="farm-window-foot">
                    <button type="button" class="casino-btn casino-btn-primary" autofocus data-farm-done-go></button>
                </div>
            </div>
        </dialog>

        <!-- The story of the vines in chapter 9, and how to fight them ("The vines of chapter 9" in farm.js) -->
        <dialog class="farm-window farm-progress farm-done" data-farm-popup="vines" aria-labelledby="farm-vines-title">
            <div class="farm-turf" aria-hidden="true"></div>
            <div class="farm-window-body">
                <div class="farm-window-head">
                    <h2 id="farm-vines-title" data-farm-vines-title></h2>
                    <button type="button" class="farm-window-close" data-farm-close aria-label="Close">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
                    </button>
                </div>
                <div class="farm-window-scroll">
                    <div class="farm-chapter farm-vine-sign">
                        <div data-farm-vines-picture><?= hbHubFarmIcon('vine') ?></div>
                        <div>
                            <p class="farm-chapter-number" data-farm-vines-part></p>
                            <h3 data-farm-vines-story-name></h3>
                            <p data-farm-vines-story></p>
                        </div>
                    </div>
                    <h3 data-farm-vines-ways-title></h3>
                    <ul class="farm-vine-ways" data-farm-vines-ways></ul>
                    <div data-farm-vines-strain>
                        <h3 data-farm-vines-strain-title></h3>
                        <ul class="farm-vine-ways" data-farm-vines-strain-rows></ul>
                    </div>
                    <details class="farm-shop-more" data-farm-vines-before>
                        <summary>What happened before</summary>
                        <div data-farm-vines-parts></div>
                    </details>
                </div>
                <div class="farm-window-foot">
                    <button type="button" class="casino-btn casino-btn-primary" autofocus data-farm-vines-go></button>
                </div>
            </div>
        </dialog>

        <!-- Where crops are modified (see "The DNA Lab" in farm.js), once it's unlocked under Progress. The tabs are in the order they're used in. The
             first three have a scanner in the middle, a screen on each side of it, and what there is to choose from in a row at the bottom -->
        <dialog class="farm-window farm-lab" data-farm-popup="lab" aria-labelledby="farm-lab-title">
            <div class="farm-window-body">
                <div class="farm-window-head">
                    <h2 id="farm-lab-title">DNA Lab</h2>
                    <p class="farm-coins"><?= hbHubFarmIcon('coin') ?> <span data-farm-lab-coins>0</span> <span class="games-visually-hidden" data-farm-lab-coins-unit>coins</span></p>
                    <div class="farm-shop-barn">
                        <?= hbHubFarmIcon('redBarn') ?>
                        <p>Barn <span class="farm-tile-count" data-farm-lab-barn-count></span></p>
                        <div class="farm-bar" aria-hidden="true"><div class="farm-bar-fill" data-farm-lab-barn-fill></div></div>
                    </div>
                    <button type="button" class="farm-window-close" data-farm-close aria-label="Close">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
                    </button>
                </div>
                <div class="farm-shop-tabs" role="tablist" aria-label="DNA Lab" data-farm-lab-tabs>
                    <button type="button" class="farm-tool" role="tab" id="farm-lab-tab-research" aria-controls="farm-lab-research" aria-selected="false" tabindex="-1" data-farm-lab-tab="research"><b class="farm-lab-number">1</b> Research</button>
                    <button type="button" class="farm-tool" role="tab" id="farm-lab-tab-new" aria-controls="farm-lab-new" aria-selected="false" tabindex="-1" data-farm-lab-tab="new"><b class="farm-lab-number">2</b> New strain</button>
                    <button type="button" class="farm-tool" role="tab" id="farm-lab-tab-strains" aria-controls="farm-lab-strains" aria-selected="true" data-farm-lab-tab="strains"><b class="farm-lab-number">3</b> Strains <span class="farm-tile-count" data-farm-lab-count></span></button>
                    <button type="button" class="farm-tool" role="tab" id="farm-lab-tab-notes" aria-controls="farm-lab-notes" aria-selected="false" tabindex="-1" data-farm-lab-tab="notes" data-farm-lab-tab-notes hidden><?= hbHubFarmIcon('labNote') ?> Found pages</button>
                </div>
                <div class="farm-lab-panels" data-farm-lab-scroll>
                    <!-- What each level of a gene costs (HBHUB_FARM_GENES), before a strain can have it -->
                    <section id="farm-lab-research" role="tabpanel" aria-labelledby="farm-lab-tab-research" hidden>
                        <div class="farm-lab-room">
                            <div class="farm-lab-screen" id="farm-lab-gene">
                                <h3 data-farm-lab-gene-name></h3>
                                <p class="farm-lab-sub" data-farm-lab-gene-level></p>
                                <p data-farm-lab-gene-now></p>
                                <p data-farm-lab-gene-next></p>
                                <p class="farm-lab-small" data-farm-lab-gene-uses></p>
                            </div>
                            <div class="farm-lab-middle"><?= hbHubFarmScanner('research') ?></div>
                            <div class="farm-lab-screen">
                                <p class="farm-lab-lead" tabindex="-1" data-farm-lab-researching></p>
                                <div class="farm-lab-wait" data-farm-lab-research-wait>
                                    <p class="farm-lab-sub" data-farm-lab-research-left></p>
                                    <div class="farm-bar" aria-hidden="true"><div class="farm-bar-fill" data-farm-lab-research-fill></div></div>
                                </div>
                                <ul class="farm-lab-rows" aria-label="What it takes" data-farm-lab-needs></ul>
                                <p class="farm-lab-small" data-farm-lab-hint></p>
                                <button type="button" class="casino-btn casino-btn-primary" data-farm-lab-research-go></button>
                                <p class="farm-lab-small" data-farm-lab-research-time></p>
                                <p class="farm-lab-small" data-farm-lab-selling hidden>Your Auto Trader is selling crops by itself, also the ones you save up for research. You can turn that off in the Silo.</p>
                            </div>
                        </div>
                        <ul class="farm-lab-strip" aria-label="Genes to research" data-farm-lab-research></ul>
                    </section>
                    <section id="farm-lab-new" role="tabpanel" aria-labelledby="farm-lab-tab-new" hidden>
                        <div class="farm-lab-room">
                            <div class="farm-lab-screen">
                                <h3 data-farm-lab-new-name></h3>
                                <ul class="farm-lab-traits" aria-label="What it comes to" data-farm-lab-new-bars></ul>
                                <ul class="farm-lab-extras" aria-label="Its other genes" data-farm-lab-new-extras></ul>
                                <div class="farm-lab-about" id="farm-lab-about" aria-live="polite">
                                    <p class="farm-lab-lead" data-farm-lab-about-name></p>
                                    <p class="farm-lab-small" data-farm-lab-about-does></p>
                                    <p class="farm-lab-small" data-farm-lab-about-uses></p>
                                </div>
                            </div>
                            <div class="farm-lab-middle">
                                <?= hbHubFarmScanner('new') ?>
                                <div class="farm-lab-crop">
                                    <button type="button" aria-label="Previous crop" data-farm-lab-crop="-1"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>
                                    <button type="button" class="farm-lab-crop-open" aria-label="Crop" popovertarget="farm-lab-crops" data-farm-lab-crop-open><?= hbHubFarmIcon('wheat') ?><span data-farm-lab-crop-name></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>
                                    <button type="button" aria-label="Next crop" data-farm-lab-crop="1"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>
                                </div>
                                <ul class="farm-lab-crops" id="farm-lab-crops" aria-label="Crops" popover data-farm-lab-crops></ul>
                            </div>
                            <div class="farm-lab-screen">
                                <p class="farm-lab-lead" data-farm-lab-points></p>
                                <svg class="farm-strand" aria-hidden="true" data-farm-lab-new-strand></svg>
                                <dl class="farm-lab-rows">
                                    <div><dt>Price of a seed</dt><dd data-farm-lab-price></dd></div>
                                    <div><dt>Time to make</dt><dd data-farm-lab-time></dd></div>
                                </dl>
                                <p class="farm-lab-trouble" id="farm-lab-trouble" aria-live="polite" data-farm-lab-trouble></p>
                                <button type="button" class="casino-btn casino-btn-primary" aria-describedby="farm-lab-trouble" data-farm-lab-make disabled>Make strain</button>
                            </div>
                        </div>
                        <ul class="farm-lab-strip" aria-label="Genes" data-farm-lab-genes></ul>
                    </section>
                    <section id="farm-lab-strains" role="tabpanel" aria-labelledby="farm-lab-tab-strains">
                        <div class="farm-lab-room">
                            <div class="farm-lab-screen" id="farm-lab-strain">
                                <h3 data-farm-lab-strains-name></h3>
                                <p class="farm-lab-small" data-farm-lab-strains-text></p>
                                <ul class="farm-lab-traits" aria-label="How it does" data-farm-lab-strains-bars></ul>
                                <ul class="farm-lab-extras" aria-label="Its other genes" data-farm-lab-strains-extras></ul>
                            </div>
                            <div class="farm-lab-middle"><?= hbHubFarmScanner('strains') ?></div>
                            <div class="farm-lab-screen">
                                <p data-farm-lab-empty>You have no strains yet. Make one under <strong>New strain</strong>, and then make its seeds here.</p>
                                <ul class="farm-lab-seeds" data-farm-lab-strains></ul>
                            </div>
                        </div>
                        <ul class="farm-lab-strip" aria-label="Your strains" data-farm-lab-bays></ul>
                    </section>
                    <!-- What was found under the vines, once there's one (renderNotes() in farm.js) -->
                    <section id="farm-lab-notes" role="tabpanel" aria-labelledby="farm-lab-tab-notes" hidden>
                        <div class="farm-lab-reading">
                            <p data-farm-lab-notes-found></p>
                            <ol class="farm-notes" data-farm-lab-notes></ol>
                        </div>
                    </section>
                </div>
            </div>
        </dialog>

        <!-- The Collection Book (see "The Collection Book" in farm.js, which puts the stickers in): an album with a denim cover, two paper pages beside each
             other, and bookmarks for tabs. The crops go on for more than two pages, so there are buttons that turn them, on both sides of what's
             said about the chosen sticker. All parts but the crops are hidden until the player knows about what they're for (HAS_PAGE in farm.js).
             The Global Collection on the start screen is this one too, with the stickers of all the player's farms -->
        <dialog class="farm-window farm-book" data-farm-popup="book" aria-labelledby="farm-book-title">
            <div class="farm-window-body">
                <div class="farm-window-head">
                    <h2 id="farm-book-title" data-farm-book-title>Collection Book</h2>
                    <p class="farm-book-count" data-farm-book-count></p>
                    <button type="button" class="farm-window-close" data-farm-close aria-label="Close">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
                    </button>
                </div>
                <div class="farm-shop-tabs" role="tablist" aria-label="Parts of the book" data-farm-book-tabs>
                    <button type="button" class="farm-tool" role="tab" id="farm-book-tab-crops" aria-controls="farm-book-crops" aria-selected="true" data-farm-book-tab="crops"><?= hbHubFarmIcon('wheat') ?> Crops <span class="farm-new" data-farm-book-new="crops" hidden></span></button>
                    <button type="button" class="farm-tool" role="tab" id="farm-book-tab-genes" aria-controls="farm-book-genes" aria-selected="false" tabindex="-1" data-farm-book-tab="genes" hidden><?= hbHubFarmIcon('testTube') ?> Genes <span class="farm-new" data-farm-book-new="genes" hidden></span></button>
                    <button type="button" class="farm-tool" role="tab" id="farm-book-tab-night" aria-controls="farm-book-night" aria-selected="false" tabindex="-1" data-farm-book-tab="night" hidden><?= hbHubFarmIcon('clearNight') ?> Night life <span class="farm-new" data-farm-book-new="night" hidden></span></button>
                    <button type="button" class="farm-tool" role="tab" id="farm-book-tab-vines" aria-controls="farm-book-vines" aria-selected="false" tabindex="-1" data-farm-book-tab="vines" hidden><?= hbHubFarmIcon('vines') ?> The vines <span class="farm-new" data-farm-book-new="vines" hidden></span></button>
                    <button type="button" class="farm-tool" role="tab" id="farm-book-tab-glass" aria-controls="farm-book-glass" aria-selected="false" tabindex="-1" data-farm-book-tab="glass" hidden><?= hbHubFarmIcon('greenhouse') ?> Under glass <span class="farm-new" data-farm-book-new="glass" hidden></span></button>
                </div>
                <div class="farm-window-scroll" data-farm-book-scroll>
                    <section id="farm-book-crops" class="farm-spread" role="tabpanel" aria-labelledby="farm-book-tab-crops">
                        <div class="farm-page">
                            <h3>Crops</h3>
                            <p data-farm-book-crops-about></p>
                            <ul class="farm-sticker-rows"></ul>
                        </div>
                        <div class="farm-page"><ul class="farm-sticker-rows"></ul></div>
                    </section>
                    <section id="farm-book-genes" class="farm-spread" role="tabpanel" aria-labelledby="farm-book-tab-genes" hidden>
                        <div class="farm-page">
                            <h3>Genes</h3>
                            <p>One for each gene you have researched to the top.</p>
                            <ul class="farm-stickers"></ul>
                        </div>
                        <div class="farm-page"><ul class="farm-stickers"></ul></div>
                    </section>
                    <section id="farm-book-night" class="farm-spread" role="tabpanel" aria-labelledby="farm-book-tab-night" hidden>
                        <div class="farm-page">
                            <h3>Night life</h3>
                            <p>What there is to see and do on the farm after dark.</p>
                            <ul class="farm-stickers"></ul>
                        </div>
                        <div class="farm-page"><ul class="farm-stickers"></ul></div>
                    </section>
                    <section id="farm-book-vines" class="farm-spread" role="tabpanel" aria-labelledby="farm-book-tab-vines" hidden>
                        <div class="farm-page">
                            <h3>The vines</h3>
                            <p>From when one of your plants got out.</p>
                            <ul class="farm-stickers"></ul>
                        </div>
                        <div class="farm-page"><ul class="farm-stickers"></ul></div>
                    </section>
                    <section id="farm-book-glass" class="farm-spread" role="tabpanel" aria-labelledby="farm-book-tab-glass" hidden>
                        <div class="farm-page">
                            <h3>Under glass</h3>
                            <p>The greenhouses, and what keeps them lit.</p>
                            <ul class="farm-stickers"></ul>
                        </div>
                        <div class="farm-page"><ul class="farm-stickers"></ul></div>
                    </section>
                </div>
                <div class="farm-window-foot">
                    <button type="button" class="farm-turn" data-farm-book-back aria-label="Previous page"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>
                    <div class="farm-book-about" aria-live="polite">
                        <p class="farm-book-name" data-farm-book-name></p>
                        <p class="farm-book-hint" data-farm-book-hint></p>
                    </div>
                    <p class="farm-book-has" data-farm-book-has></p>
                    <button type="button" class="farm-turn" data-farm-book-on aria-label="Next page"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>
                </div>
            </div>
        </dialog>

        <!-- What's in the silo, as layers in its window (data-farm-silo-layers) and a plate for each crop with a button that sells it. With
             the Shop's kind of look: see "The Silo" in farm.css -->
        <dialog class="farm-window farm-silo" data-farm-popup="silo" aria-labelledby="farm-silo-title">
            <div class="farm-window-body">
                <div class="farm-window-head">
                    <h2 id="farm-silo-title">Silo</h2>
                    <p class="farm-silo-count"><span data-farm-silo-popup-count></span> crops</p>
                    <p class="farm-coins"><?= hbHubFarmIcon('coin') ?> <span data-farm-silo-coins>0</span> <span class="games-visually-hidden" data-farm-silo-coins-unit>coins</span></p>
                    <button type="button" class="farm-window-close" data-farm-close aria-label="Close">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
                    </button>
                </div>
                <div class="farm-silo-room">
                    <div class="farm-gauge" aria-hidden="true">
                        <div class="farm-dome"></div>
                        <ul class="farm-gauge-marks" data-farm-silo-marks></ul>
                        <div class="farm-gauge-glass" data-farm-silo-layers></div>
                    </div>
                    <div class="farm-window-scroll">
                        <p class="farm-silo-full" data-farm-silo-full hidden>The silo is full. Sell some crops before you harvest more.</p>
                        <ul class="farm-plates" data-farm-silo></ul>
                        <p class="farm-silo-empty" data-farm-silo-empty>Empty. What you harvest ends up here.</p>
                        <!-- What the Auto Trader sells, once it's unlocked (see "The Auto Trader" in farm.js). What it buys is in the Shop -->
                        <section class="farm-trader" aria-labelledby="farm-auto-sell-title" data-farm-auto-sell hidden>
                            <?= hbHubFarmIcon('trader') ?>
                            <h3 id="farm-auto-sell-title">Auto sell</h3>
                            <label><input type="checkbox" data-farm-trader-selling> Sell crops by itself</label>
                            <label>
                                Sell a crop when it pays at least
                                <input type="number" class="casino-input" min="0" max="<?= HBHUB_FARM_TRADER_PERCENT_MOST ?>" step="5" inputmode="numeric" data-farm-trader-sell-at>
                                % of its usual price
                            </label>
                            <p>
                                It looks once a minute, and stops when the price falls under this. It leaves as many as you <strong>Keep</strong>.
                                <span data-farm-trader-next></span>
                            </p>
                        </section>
                    </div>
                </div>
                <div class="farm-window-foot">
                    <p class="farm-silo-kept" data-farm-silo-kept hidden></p>
                    <button type="button" class="casino-btn casino-btn-primary" data-farm-sell-all data-farm-hint="sell" disabled>Sell all</button>
                </div>
            </div>
        </dialog>

        <!-- What's in the barn, in crates on a shelf for each kind, and throwing out of the chosen one to make room (the move "j" in
             farmRules.js). The look is "The Barn" in farm.css -->
        <dialog class="farm-window farm-barn" data-farm-popup="barn" aria-labelledby="farm-barn-title">
            <div class="farm-gable" aria-hidden="true"></div>
            <div class="farm-window-body">
                <div class="farm-window-head">
                    <h2 id="farm-barn-title">Barn</h2>
                    <button type="button" class="farm-window-close" data-farm-close aria-label="Close">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
                    </button>
                </div>
                <div class="farm-beam">
                    <p class="farm-beam-count" data-farm-barn-popup-count></p>
                    <div class="farm-beam-bar" aria-hidden="true"><span data-farm-barn-seeds-part></span><span data-farm-barn-sacks-part></span><span data-farm-barn-things-part></span></div>
                    <p class="farm-beam-full" data-farm-barn-full hidden>It's full. Plant or use some, or throw some out, before you buy more.</p>
                </div>
                <div class="farm-window-scroll">
                    <div class="farm-shelves">
                        <section aria-labelledby="farm-barn-seeds-title" data-farm-barn-seeds>
                            <h3 class="farm-shelf-name" id="farm-barn-seeds-title">Seeds <span data-farm-barn-seeds-count></span></h3>
                            <ul class="farm-boards" data-farm-barn-seeds-list></ul>
                        </section>
                        <section aria-labelledby="farm-barn-sacks-title" data-farm-barn-sacks>
                            <h3 class="farm-shelf-name" id="farm-barn-sacks-title">Fertilizer <span data-farm-barn-sacks-count></span></h3>
                            <ul class="farm-boards" data-farm-barn-sacks-list></ul>
                        </section>
                        <section aria-labelledby="farm-barn-things-title" data-farm-barn-things>
                            <h3 class="farm-shelf-name" id="farm-barn-things-title">Buildings <span data-farm-barn-things-count></span></h3>
                            <ul class="farm-boards" data-farm-barn-things-list></ul>
                        </section>
                    </div>
                    <div data-farm-barn-empty>
                        <div class="farm-boards is-bare" aria-hidden="true"></div>
                        <p class="farm-barn-empty">Empty. The seeds, the fertilizer and what you buy to put on the farm are kept here.</p>
                    </div>
                </div>
                <div class="farm-window-foot">
                    <p class="farm-barn-hint" data-farm-barn-hint>Choose a crate to throw some of it out and make room.</p>
                    <div class="farm-barn-icon" data-farm-barn-icon></div>
                    <div class="farm-barn-about" aria-live="polite" data-farm-barn-about>
                        <p class="farm-barn-name" data-farm-barn-name></p>
                        <p data-farm-barn-text></p>
                    </div>
                    <div class="farm-throws" role="group" aria-label="Throw out" data-farm-barn-throws><strong aria-hidden="true">Throw out</strong></div>
                </div>
            </div>
        </dialog>

        <!-- The mill, the press and the kitchen, and the pantry with what they made (see "Goods" in farm.js). A farm kitchen inside: a copper hood
             instead of the awning, the machines on the worktop, which are its tabs, and under it the cupboards with the queue as
             tickets on a rail and the recipes as cards. The look is "Goods" in farm.css -->
        <dialog class="farm-window farm-goods" data-farm-popup="goods" aria-labelledby="farm-goods-title">
            <div class="farm-hood" aria-hidden="true"></div>
            <div class="farm-window-body">
                <div class="farm-window-head">
                    <h2 id="farm-goods-title">Goods</h2>
                    <p class="farm-coins"><?= hbHubFarmIcon('coin') ?> <span data-farm-goods-coins>0</span> <span class="games-visually-hidden" data-farm-goods-coins-unit>coins</span></p>
                    <button type="button" class="farm-window-close" data-farm-close aria-label="Close">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
                    </button>
                </div>
                <div class="farm-worktop" role="tablist" aria-label="Goods" data-farm-goods-tabs>
                    <?php foreach ([...HBHUB_FARM_MACHINES, 'pantry'] as $n => $id): ?>
                        <button type="button" class="farm-machine" role="tab" id="farm-goods-tab-<?= $id ?>" aria-controls="farm-goods-<?= $id ?>" aria-selected="<?= $n ? 'false' : 'true' ?>"<?= $n ? ' tabindex="-1"' : '' ?> data-farm-goods-tab="<?= $id ?>">
                            <?= hbHubFarmIcon($id) ?>
                            <span class="farm-machine-name"><?= $id === 'pantry' ? 'Pantry' : HBHUB_FARM_SHOP[$id]['name'] ?></span>
                            <span class="farm-machine-doing" data-farm-goods-doing-<?= $id ?>></span>
                            <span class="farm-bar" aria-hidden="true"><span class="farm-bar-fill" data-farm-goods-part-<?= $id ?>></span></span>
                        </button>
                    <?php endforeach ?>
                </div>
                <div class="farm-window-scroll" data-farm-goods-scroll>
                    <?php foreach (HBHUB_FARM_MACHINES as $n => $id): ?>
                        <section id="farm-goods-<?= $id ?>" role="tabpanel" aria-labelledby="farm-goods-tab-<?= $id ?>"<?= $n ? ' hidden' : '' ?>>
                            <div class="farm-goods-none" data-farm-goods-none-<?= $id ?>>
                                <p data-farm-goods-why-<?= $id ?>></p>
                                <button type="button" class="casino-btn casino-btn-primary" data-farm-goods-unlock="<?= $id ?>">Open Progress</button>
                            </div>
                            <div data-farm-goods-work-<?= $id ?>>
                                <h3>Queue <span class="farm-goods-room" data-farm-goods-room-<?= $id ?>></span></h3>
                                <p class="farm-goods-full" data-farm-goods-full-<?= $id ?> hidden>The pantry is full, so the <?= HBHUB_FARM_SHOP[$id]['name'] ?> waits with what it made. Sell some goods, or get a bigger pantry <span data-farm-goods-more-<?= $id ?>>under Progress</span>.</p>
                                <ol class="farm-tickets" data-farm-goods-queue-<?= $id ?>></ol>
                                <p class="farm-goods-idle" data-farm-goods-idle-<?= $id ?>>Nothing to do. Choose a recipe, and it goes on by itself until the queue is empty, also while the game is closed.</p>
                                <h3>Recipes</h3>
                                <ul class="farm-recipes" data-farm-goods-recipes-<?= $id ?>></ul>
                            </div>
                        </section>
                    <?php endforeach ?>
                    <section id="farm-goods-pantry" role="tabpanel" aria-labelledby="farm-goods-tab-pantry" hidden>
                        <p>Everything your machines make is kept here. The shops pay less for a good the more of it you sell, and more again as time goes by, so sell a bit of each.</p>
                        <p class="farm-goods-full" data-farm-goods-full-pantry hidden>The pantry is full. Your machines wait until there is room.</p>
                        <p class="farm-goods-idle" data-farm-goods-empty>The shelves are empty.</p>
                        <ul class="farm-good-shelves" data-farm-goods-jars></ul>
                        <!-- As in the Silo, but for the goods (see "The Auto Trader" in farm.js) -->
                        <section class="farm-trader" aria-labelledby="farm-goods-sell-title" data-farm-goods-auto-sell hidden>
                            <?= hbHubFarmIcon('trader') ?>
                            <h3 id="farm-goods-sell-title">Auto sell</h3>
                            <label><input type="checkbox" data-farm-goods-trader-selling> Sell goods by itself</label>
                            <label>
                                Sell a good when it pays at least
                                <input type="number" class="casino-input" min="0" max="<?= HBHUB_FARM_TRADER_PERCENT_MOST ?>" step="5" inputmode="numeric" data-farm-goods-trader-sell-at>
                                % of its usual price
                            </label>
                            <p>
                                It looks once a minute, and stops when the price falls under this. It leaves as many as you <strong>Keep</strong>.
                                <span data-farm-goods-trader-next></span>
                            </p>
                        </section>
                    </section>
                </div>
            </div>
        </dialog>

        <!-- What the greenhouses run on (see "The greenhouses and their power" in farm.js): the inside of the Power House. The switchboard has what the sun and the
             wind make, the batteries and what's used, and wires that show which way it goes, then come the next hours and a breaker for each greenhouse -->
        <dialog class="farm-window farm-power" data-farm-popup="power" aria-labelledby="farm-power-title">
            <div class="farm-rafters" aria-hidden="true"></div>
            <div class="farm-window-body">
                <div class="farm-window-head">
                    <h2 id="farm-power-title" data-farm-power-title>Power</h2>
                    <p class="farm-coins"><?= hbHubFarmIcon('coin') ?> <span data-farm-power-coins>0</span> <span class="games-visually-hidden" data-farm-power-coins-unit>coins</span></p>
                    <button type="button" class="farm-window-close" data-farm-close aria-label="Close">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
                    </button>
                </div>
                <div class="farm-window-scroll" data-farm-power-scroll>
                    <section class="farm-board" aria-label="Right now" data-farm-power-board>
                        <div class="farm-board-parts">
                            <div class="farm-dials">
                                <div class="farm-dial farm-dial-sun">
                                    <h3>Sun</h3>
                                    <svg viewBox="0 0 120 74" aria-hidden="true">
                                        <path class="farm-dial-face" d="M6 70V62A54 54 0 0 1 114 62V70Z"/>
                                        <path class="farm-dial-scale" d="M18 62A42 42 0 0 1 102 62"/>
                                        <path class="farm-dial-level" pathLength="100" d="M18 62A42 42 0 0 1 102 62"/>
                                        <path class="farm-dial-marks" d="M60 14V21M36 20.400L39.500 26.500M84 20.400L80.500 26.500M18.400 38L24.500 41.500M101.600 38L95.500 41.500"/>
                                        <g data-farm-power-sun-needle><path class="farm-dial-needle" d="M58.500 62L60 24L61.500 62Z"/></g>
                                        <circle class="farm-dial-pin" cx="60" cy="62" r="6"/>
                                    </svg>
                                    <p class="farm-dial-value" data-farm-power-sun></p>
                                    <p class="farm-dial-text" data-farm-power-sun-text></p>
                                </div>
                                <div class="farm-dial farm-dial-wind">
                                    <h3>Wind</h3>
                                    <svg viewBox="0 0 120 74" aria-hidden="true">
                                        <path class="farm-dial-face" d="M6 70V62A54 54 0 0 1 114 62V70Z"/>
                                        <path class="farm-dial-scale" d="M18 62A42 42 0 0 1 102 62"/>
                                        <path class="farm-dial-level" pathLength="100" d="M18 62A42 42 0 0 1 102 62"/>
                                        <path class="farm-dial-marks" d="M60 14V21M36 20.400L39.500 26.500M84 20.400L80.500 26.500M18.400 38L24.500 41.500M101.600 38L95.500 41.500"/>
                                        <g data-farm-power-wind-needle><path class="farm-dial-needle" d="M58.500 62L60 24L61.500 62Z"/></g>
                                        <circle class="farm-dial-pin" cx="60" cy="62" r="6"/>
                                    </svg>
                                    <p class="farm-dial-value" data-farm-power-wind></p>
                                    <p class="farm-dial-text" data-farm-power-wind-text></p>
                                </div>
                            </div>
                            <div class="farm-wire farm-wire-in" aria-hidden="true"></div>
                            <div class="farm-rack-power">
                                <h3>Batteries</h3>
                                <div class="farm-cells" aria-hidden="true" data-farm-power-cells></div>
                                <p class="farm-dial-value" data-farm-power-stored></p>
                                <button type="button" class="casino-btn" data-farm-power-more></button>
                            </div>
                            <div class="farm-wire farm-wire-out" aria-hidden="true"></div>
                            <div class="farm-dial farm-dial-used">
                                <h3>Used</h3>
                                <svg viewBox="0 0 120 74" aria-hidden="true">
                                    <path class="farm-dial-face" d="M6 70V62A54 54 0 0 1 114 62V70Z"/>
                                    <path class="farm-dial-scale" d="M18 62A42 42 0 0 1 102 62"/>
                                    <path class="farm-dial-level" pathLength="100" d="M18 62A42 42 0 0 1 102 62"/>
                                    <path class="farm-dial-marks" d="M60 14V21M36 20.400L39.500 26.500M84 20.400L80.500 26.500M18.400 38L24.500 41.500M101.600 38L95.500 41.500"/>
                                    <g data-farm-power-used-needle><path class="farm-dial-needle" d="M58.500 62L60 24L61.500 62Z"/></g>
                                    <circle class="farm-dial-pin" cx="60" cy="62" r="6"/>
                                </svg>
                                <p class="farm-dial-value" data-farm-power-used></p>
                                <p class="farm-dial-text" data-farm-power-used-text></p>
                            </div>
                        </div>
                        <p class="farm-board-line" aria-live="polite" data-farm-power-line></p>
                    </section>
                    <section class="farm-hours" aria-labelledby="farm-hours-title">
                        <h3 id="farm-hours-title">The next hours</h3>
                        <ol data-farm-power-hours></ol>
                        <p data-farm-power-turns></p>
                    </section>
                    <section class="farm-breakers" aria-labelledby="farm-breakers-title">
                        <h3 id="farm-breakers-title">Greenhouses <span data-farm-power-houses-count></span></h3>
                        <p data-farm-power-none>None yet. Choose one under Build, and put it over the crops you want to keep in the sun, also at night.</p>
                        <p data-farm-power-order>When there isn't enough power for all of them, the last one goes dark first. Move the one that matters most to the top.</p>
                        <ul data-farm-power-houses></ul>
                    </section>
                </div>
                <div class="farm-window-foot">
                    <button type="button" class="casino-btn" data-farm-power-shop>Get panels and turbines</button>
                    <button type="button" class="casino-btn" data-farm-power-unlock>Unlock solar panels</button>
                </div>
            </div>
        </dialog>

        <!-- Drones: the chosen one is big in the middle, over a tile of the farm, with how it's doing on one side and its upgrades and paint on the other. All
             of them are squares under it, a group for each kind. A colour is only tried on until it's paid for at the bottom, and selling asks there first (see
             "Drones" in farm.js and farm.css, and "One drone" in farmRules.js) -->
        <dialog class="farm-window farm-fleet" data-farm-popup="drones" aria-labelledby="farm-drones-title">
            <div class="farm-hangar-roof" aria-hidden="true"></div>
            <div class="farm-window-body">
                <div class="farm-window-head">
                    <h2 id="farm-drones-title">Drones</h2>
                    <p class="farm-coins"><?= hbHubFarmIcon('coin') ?> <span data-farm-drones-coins>0</span> <span class="games-visually-hidden" data-farm-drones-coins-unit>coins</span></p>
                    <button type="button" class="farm-window-close" data-farm-close aria-label="Close">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
                    </button>
                </div>
                <div class="farm-window-scroll" data-farm-drones-scroll>
                    <div class="farm-fleet-stage">
                        <div class="farm-fleet-about" data-farm-drone-about>
                            <h3><span data-farm-drone-name></span> <span class="farm-fleet-number" data-farm-drone-number></span></h3>
                            <p class="farm-fleet-doing" data-farm-drone-status></p>
                            <div class="farm-fleet-meter"><span>Battery</span> <b data-farm-drone-charge></b><div class="farm-bar" aria-hidden="true"><div class="farm-bar-fill" data-farm-drone-fill></div></div></div>
                            <div class="farm-fleet-meter is-speed"><span>Speed</span> <b data-farm-drone-speed></b><div class="farm-bar" aria-hidden="true"><div class="farm-bar-fill" data-farm-drone-speed-fill></div></div></div>
                            <dl data-farm-drone-stats></dl>
                        </div>
                        <div class="farm-fleet-hero" aria-hidden="true" data-farm-drone-hero>
                            <svg class="farm-fleet-tile" viewBox="0 0 240 136">
                                <path class="farm-fleet-side" d="M6 63L120 120L234 63V77L120 134L6 77Z"/>
                                <path class="farm-fleet-top" d="M120 6L234 63L120 120L6 63Z"/>
                                <path class="farm-fleet-rows" d="M50 55L164 112M85 38L199 95M35 78L149 21M70 95L184 38"/>
                                <path class="farm-fleet-weeds" d="M60 66q-3-9-9-11M60 66q0-11 2-15M60 66q4-8 9-9M178 60q-3-9-9-11M178 60q0-11 2-15M178 60q4-8 9-9M118 104q-3-9-9-11M118 104q0-11 2-15M118 104q4-8 9-9M124 32q-3-8-8-9M124 32q0-9 2-13M124 32q4-7 8-8"/>
                                <path class="farm-fleet-sprouts" d="M56 65v-8q-8 1-8-6q8-1 8 6q0-7 8-6q0 7-8 6M100 65v-8q-8 1-8-6q8-1 8 6q0-7 8-6q0 7-8 6M144 65v-8q-8 1-8-6q8-1 8 6q0-7 8-6q0 7-8 6M188 65v-8q-8 1-8-6q8-1 8 6q0-7 8-6q0 7-8 6"/>
                                <path class="farm-fleet-grains" d="M46 62h.1M66 74h.1M86 84h.1M108 98h.1M134 98h.1M158 86h.1M176 76h.1M196 62h.1M92 32h.1M118 22h.1M150 34h.1"/>
                                <ellipse class="farm-fleet-shadow" cx="120" cy="66" rx="42" ry="17"/>
                            </svg>
                            <div class="farm-fleet-crops" data-farm-drone-crops></div>
                            <div class="farm-fleet-drone" data-farm-drone-picture></div>
                        </div>
                        <div class="farm-fleet-kit" data-farm-drone-kit>
                            <ul class="farm-fleet-upgrades" aria-label="Upgrades" data-farm-drone-upgrades></ul>
                            <h3 id="farm-fleet-paint">Paint</h3>
                            <ul class="farm-fleet-paints" aria-labelledby="farm-fleet-paint" data-farm-drone-skins></ul>
                        </div>
                        <div class="farm-fleet-none" data-farm-drones-none hidden>
                            <h3>No drones left</h3>
                            <p>You've sold them all. There are new ones in the Shop whenever you want some company out there again.</p>
                            <button type="button" class="casino-btn casino-btn-primary" data-farm-drones-shop>See the drones in the Shop</button>
                        </div>
                    </div>
                    <div class="farm-fleet-all" data-farm-drones-all>
                        <div class="farm-fleet-bar">
                            <p data-farm-drones-sum></p>
                            <button type="button" class="casino-btn" data-farm-drones-plan>Open the Drone controller</button>
                        </div>
                        <ul class="farm-fleet-teams" aria-label="Choose a drone" data-farm-drones></ul>
                    </div>
                </div>
                <div class="farm-window-foot" data-farm-drone-foot>
                    <button type="button" class="casino-btn farm-fleet-sell" data-farm-drone-sell></button>
                    <div class="farm-fleet-tried" aria-hidden="true" data-farm-drone-tried></div>
                    <div class="farm-fleet-ask" aria-live="polite">
                        <p class="farm-fleet-asking" data-farm-drone-asking></p>
                        <p data-farm-drone-ask-text></p>
                    </div>
                    <button type="button" class="casino-btn" data-farm-drone-no hidden></button>
                    <button type="button" class="casino-btn casino-btn-primary" data-farm-drone-yes hidden></button>
                </div>
            </div>
        </dialog>

        <!-- The android: a workshop where it gets dressed. It stands on a lift in front of a mirror, over the hooks for what it can have on or off, and its hats
             hang on a pegboard over its cans of paint (the moves "wear", "hat" and "paint" in farmRules.js, see "The android" in farm.js). What it has on is
             gone from the wall, with only its outline left. The pictures are drawn by farmScene.js, the same as on the farm. The look is "The android" in farm.css -->
        <dialog class="farm-window farm-workshop" data-farm-popup="android" aria-labelledby="farm-android-title">
            <div class="farm-shutter" aria-hidden="true"></div>
            <div class="farm-window-body">
                <div class="farm-window-head">
                    <h2 id="farm-android-title">Android</h2>
                    <p class="farm-coins"><?= hbHubFarmIcon('coin') ?> <span data-farm-android-coins>0</span> <span class="games-visually-hidden" data-farm-android-coins-unit>coins</span></p>
                    <button type="button" class="farm-window-close" data-farm-close aria-label="Close">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
                    </button>
                </div>
                <div class="farm-workshop-room">
                    <div class="farm-fitting">
                        <div class="farm-fitting-stage" data-farm-android-stage>
                            <div class="farm-mirror"><canvas width="432" height="528" role="img" aria-label="Your android from behind, in the mirror" data-farm-android-mirror></canvas></div>
                            <div class="farm-lift" aria-hidden="true"></div>
                            <canvas class="farm-fitting-android" width="432" height="528" role="img" aria-label="Your android from the front" data-farm-android-front></canvas>
                        </div>
                        <ul class="farm-gear" aria-label="Equipment" data-farm-android-wear></ul>
                    </div>
                    <div class="farm-window-scroll">
                        <h3>Hats</h3>
                        <ul class="farm-pegs" data-farm-android-hats></ul>
                        <h3>Paint jobs</h3>
                        <ul class="farm-pegs farm-cans" data-farm-android-skins></ul>
                    </div>
                </div>
                <div class="farm-window-foot">
                    <div class="farm-fitting-about" aria-live="polite">
                        <p class="farm-fitting-name" data-farm-android-name></p>
                        <p data-farm-android-text></p>
                    </div>
                    <button type="button" class="casino-btn" data-farm-android-undo hidden>Put it back</button>
                    <button type="button" class="casino-btn casino-btn-primary" data-farm-android-buy hidden></button>
                </div>
            </div>
        </dialog>

        <!-- What every crop sells for, on the market's price board: choose one in the list to see how its price has moved, whether it's a good time to
             sell it, who buys it, what moves it next and what planting it pays, and sell it or the whole silo at the bottom (see "The Market" in farm.js and farm.css) -->
        <dialog class="farm-window farm-market" data-farm-popup="market" aria-labelledby="farm-market-title">
            <div class="farm-ropes" aria-hidden="true"></div>
            <div class="farm-window-body">
                <div class="farm-window-head">
                    <h2 id="farm-market-title">Market</h2>
                    <p class="farm-market-next" data-farm-market-next></p>
                    <p class="farm-coins"><?= hbHubFarmIcon('coin') ?> <span data-farm-market-coins>0</span> <span class="games-visually-hidden" data-farm-market-coins-unit>coins</span></p>
                    <button type="button" class="farm-window-close" data-farm-close aria-label="Close">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
                    </button>
                </div>
                <div class="farm-market-room">
                    <nav class="farm-quotes" aria-label="Choose a crop">
                        <ul data-farm-quotes></ul>
                        <div data-farm-quotes-locked>
                            <h3>Not unlocked yet</h3>
                            <ul data-farm-quotes-later></ul>
                        </div>
                    </nav>
                    <div class="farm-window-scroll" data-farm-market>
                        <div class="farm-quote-head">
                            <div data-farm-quote-icon></div>
                            <div>
                                <h3 data-farm-quote-name></h3>
                                <p><strong data-farm-quote-coins></strong> <span data-farm-quote-price></span></p>
                            </div>
                            <div class="farm-ranges" role="group" aria-label="How far back the graph goes" data-farm-quote-ranges></div>
                        </div>
                        <!-- The arrow keys go through the graph's points, as the mouse does -->
                        <div class="farm-graph" role="slider" tabindex="0" aria-label="Price history" aria-valuemin="0" data-farm-graph>
                            <div class="farm-graph-plot" data-farm-graph-plot></div>
                            <p class="farm-graph-tip" aria-hidden="true" data-farm-graph-tip hidden></p>
                        </div>
                        <p class="farm-quote-verdict"><strong data-farm-quote-verdict></strong> <span data-farm-quote-range></span></p>
                        <h4>Who buys it</h4>
                        <table class="farm-buyers">
                            <thead><tr><th scope="col">Factory</th><th scope="col">In stock</th><th scope="col">Pays</th></tr></thead>
                            <tbody data-farm-buyers></tbody>
                        </table>
                        <h4>What comes next</h4>
                        <ul class="farm-quote-facts" data-farm-quote-facts></ul>
                    </div>
                </div>
                <div class="farm-window-foot">
                    <div class="farm-quote-stock">
                        <p class="farm-quote-have" data-farm-quote-have></p>
                        <p data-farm-quote-room></p>
                    </div>
                    <div class="farm-quote-sales">
                        <button type="button" class="casino-btn" data-farm-quote-some></button>
                        <button type="button" class="casino-btn" data-farm-quote-all></button>
                        <button type="button" class="casino-btn casino-btn-primary" data-farm-market-sell-all data-farm-hint="sell" disabled>Sell all</button>
                    </div>
                </div>
            </div>
        </dialog>

        <!-- The factories' orders, once the Truck is bought (see "Contracts" in farmRules.js), under the loading station: its deck is on top instead
             of the awning, and the road is under it. The first tab has the ones to choose from, as delivery notes, or the one that was taken, on the truck,
             and the other each factory's reputation. The look is "Contracts" in farm.css -->
        <dialog class="farm-window farm-contracts" data-farm-popup="contracts" aria-labelledby="farm-contracts-title">
            <div class="farm-deck" aria-hidden="true" data-farm-contracts-deck></div>
            <div class="farm-window-body">
                <div class="farm-window-head">
                    <h2 id="farm-contracts-title">Contracts</h2>
                    <p class="farm-coins"><?= hbHubFarmIcon('coin') ?> <span data-farm-contracts-coins>0</span> <span class="games-visually-hidden" data-farm-contracts-coins-unit>coins</span></p>
                    <button type="button" class="farm-window-close" data-farm-close aria-label="Close">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
                    </button>
                </div>
                <div class="farm-shop-tabs" role="tablist" aria-label="Contracts" data-farm-contracts-tabs>
                    <button type="button" class="farm-tool" role="tab" id="farm-contracts-tab-orders" aria-controls="farm-contracts-orders" aria-selected="true" data-farm-contracts-tab="orders"><?= hbHubFarmIcon('truck') ?> <span data-farm-contracts-title></span></button>
                    <button type="button" class="farm-tool" role="tab" id="farm-contracts-tab-help" aria-controls="farm-contracts-help" aria-selected="false" tabindex="-1" data-farm-contracts-tab="help" hidden><?= hbHubFarmIcon('vineRoot') ?> Emergency</button>
                    <button type="button" class="farm-tool" role="tab" id="farm-contracts-tab-reputation" aria-controls="farm-contracts-reputation" aria-selected="false" tabindex="-1" data-farm-contracts-tab="reputation"><?= hbHubFarmIcon('soupFactory') ?> Reputation</button>
                </div>
                <div class="farm-window-scroll" data-farm-contracts-scroll>
                    <section id="farm-contracts-orders" role="tabpanel" aria-labelledby="farm-contracts-tab-orders">
                        <ul class="farm-orders" data-farm-contracts></ul>
                        <div class="farm-order farm-order-taken" data-farm-contracts-taken hidden>
                            <div class="farm-order-head">
                                <div data-farm-contracts-icon></div>
                                <h3 tabindex="-1" data-farm-contracts-name></h3>
                                <p data-farm-contracts-pays></p>
                            </div>
                            <div class="farm-order-time">
                                <p data-farm-contracts-left></p>
                                <div class="farm-bar" aria-hidden="true"><div class="farm-bar-fill" data-farm-contracts-time></div></div>
                            </div>
                            <button type="button" class="casino-btn" data-farm-contracts-break></button>
                        </div>
                        <div class="farm-lorry" data-farm-contracts-lorry hidden>
                            <ul class="farm-holds" aria-label="On the truck" data-farm-contracts-holds></ul>
                        </div>
                        <div class="farm-order farm-order-none" data-farm-contracts-none hidden>
                            <h3 tabindex="-1" data-farm-contracts-none-title>Waiting for new contracts</h3>
                            <p data-farm-contracts-next></p>
                        </div>
                    </section>
                    <!-- Another farm that needs help with the vines (see "Outbreaks" in farmRules.js) -->
                    <section id="farm-contracts-help" role="tabpanel" aria-labelledby="farm-contracts-tab-help" hidden>
                        <div class="farm-order farm-order-taken farm-help" data-farm-contracts-help-head hidden>
                            <div class="farm-order-head">
                                <div data-farm-contracts-help-icon></div>
                                <h3 tabindex="-1" data-farm-contracts-help-name></h3>
                                <p data-farm-contracts-help-bonus></p>
                            </div>
                            <div class="farm-order-time">
                                <p data-farm-contracts-help-left></p>
                                <div class="farm-bar" aria-hidden="true"><div class="farm-bar-fill" data-farm-contracts-help-time></div></div>
                            </div>
                        </div>
                        <ul class="farm-orders" data-farm-contracts-jobs></ul>
                        <div class="farm-order farm-order-none" data-farm-contracts-help-none hidden>
                            <h3 tabindex="-1" data-farm-contracts-help-none-title>All quiet out there</h3>
                            <p>If the vines get to one of the other farms, it asks for help here.</p>
                        </div>
                    </section>
                    <section id="farm-contracts-reputation" role="tabpanel" aria-labelledby="farm-contracts-tab-reputation" hidden>
                        <ul class="farm-standings" data-farm-contracts-reputation></ul>
                    </section>
                </div>
                <div class="farm-window-foot">
                    <p data-farm-contracts-done></p>
                    <button type="button" class="casino-btn" data-farm-contracts-fresh hidden>New contracts</button>
                    <div class="farm-contracts-pantry" data-farm-contracts-pantry-row><?= hbHubFarmIcon('pantry') ?> Pantry <span data-farm-contracts-pantry></span></div>
                </div>
            </div>
        </dialog>

        <!-- The other farms, to buy once enough has been earned (see "Buying farms" in farmRules.js and farm.js): the farmers' portraits on a wall, each a button
             that chooses their farm, and under them what the chosen one says and what there is to know about the farm. The look is "Farms" in farm.css -->
        <dialog class="farm-window farm-neighbours" data-farm-popup="buyout" aria-labelledby="farm-buyout-title">
            <div class="farm-window-body">
                <div class="farm-window-head">
                    <div class="farm-neighbours-title">
                        <h2 id="farm-buyout-title">Farms</h2>
                        <p data-farm-buyout-count></p>
                    </div>
                    <p class="farm-coins"><?= hbHubFarmIcon('coin') ?> <span data-farm-buyout-coins>0</span> <span class="games-visually-hidden" data-farm-buyout-coins-unit>coins</span></p>
                    <button type="button" class="farm-window-close" data-farm-close aria-label="Close">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
                    </button>
                </div>
                <div class="farm-window-scroll">
                    <ul class="farm-portraits" aria-label="Choose a farm" data-farm-buyout></ul>
                </div>
                <section class="farm-neighbour" aria-labelledby="farm-buyout-name">
                    <canvas width="224" height="224" aria-hidden="true" data-farm-buyout-face></canvas>
                    <div class="farm-neighbour-says" aria-live="polite">
                        <div class="farm-neighbour-name">
                            <h3 id="farm-buyout-name" data-farm-buyout-name></h3>
                            <p data-farm-buyout-whose></p>
                        </div>
                        <p class="farm-neighbour-line" data-farm-buyout-says></p>
                    </div>
                    <div class="farm-neighbour-act">
                        <button type="button" class="casino-btn casino-btn-primary" data-farm-buyout-buy></button>
                        <button type="button" class="casino-btn casino-btn-primary" data-farm-buyout-visit hidden>Visit</button>
                        <p data-farm-buyout-why></p>
                    </div>
                    <dl class="farm-neighbour-facts" data-farm-buyout-facts></dl>
                </section>
            </div>
        </dialog>

        <!-- What the farm has done so far, in layers of soil like Progress: the biggest numbers at the top, and then a layer for each part (renderStats() in farm.js) -->
        <dialog class="farm-window farm-tally" data-farm-popup="stats" aria-labelledby="farm-stats-title">
            <div class="farm-turf" aria-hidden="true"></div>
            <div class="farm-window-body">
                <div class="farm-window-head">
                    <h2 id="farm-stats-title">Stats</h2>
                    <button type="button" class="farm-window-close" data-farm-close aria-label="Close">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
                    </button>
                </div>
                <div class="farm-window-scroll" tabindex="0" role="region" aria-labelledby="farm-stats-title">
                    <ul class="farm-tally-top" data-farm-stats-top></ul>
                    <p class="farm-tally-more" data-farm-stats-more>More numbers turn up here as your farm grows.</p>
                    <div class="farm-tally-groups" data-farm-stats></div>
                </div>
            </div>
        </dialog>

        <!-- The chat with everyone who plays (farmChat.js, and its look is in farmChat.css): a panel beside the farm, not a popup, so they can play with it open. The offers to trade are among the messages, and Trade shows only them (farmTrade.js). data-is-new when the server doesn't know yet how far they've read -->
        <aside class="farm-chat-panel" id="farm-chat" aria-labelledby="farm-chat-title" data-farm-chat<?= hbHubFarmChatReadId(hbHubDatabase(), (int) $hbHubUser['userId']) === null ? ' data-is-new' : '' ?> hidden>
            <div class="farm-chat-head">
                <div class="farm-chat-heading">
                    <h2 id="farm-chat-title">Chat</h2>
                    <p class="farm-chat-about">Everyone who plays can read this. Messages are deleted after <?= HBHUB_FARM_CHAT_KEEP_DAYS ?> days.</p>
                </div>
                <button type="button" class="farm-window-close" data-farm-chat-close aria-label="Close the chat">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
                </button>
            </div>
            <ol class="farm-chat" aria-label="Messages" aria-live="polite" tabindex="0" data-farm-chat-list></ol>
            <p class="farm-chat-empty" data-farm-chat-empty hidden>No messages yet. Say hi to the other farmers!</p>
            <div class="farm-chat-foot">
                <p class="farm-chat-message" role="alert" data-farm-chat-message></p>
                <form class="farm-chat-form" data-farm-chat-form>
                    <label class="games-visually-hidden" for="farm-chat-text">Message</label>
                    <input type="text" id="farm-chat-text" class="casino-input" maxlength="<?= HBHUB_FARM_CHAT_MAX ?>"
                           placeholder="Write a message, or @ someone" autocomplete="off" required data-farm-chat-text data-mentions="[]">
                    <button type="submit" class="casino-btn casino-btn-primary">Send</button>
                    <button type="button" class="casino-btn farm-trade-open" data-farm-trade-open>Trade <span class="farm-new" data-farm-trade-count hidden></span></button>
                </form>
            </div>

            <!-- Trading with the other players (assets/php/games/farm/trade.php): the offers, or the form for a new one -->
            <section class="farm-trade" aria-labelledby="farm-trade-title" data-farm-trade hidden>
                <div class="farm-chat-head">
                    <div class="farm-chat-heading">
                        <h2 id="farm-trade-title">Trade</h2>
                        <p class="farm-chat-about">Everything is traded at its usual price, and coins make up the difference. <span data-farm-trade-have></span></p>
                    </div>
                    <button type="button" class="farm-window-close" data-farm-trade-close aria-label="Close the chat">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
                    </button>
                </div>
                <ul class="farm-chat" aria-label="Offers" tabindex="0" data-farm-trade-list></ul>
                <p class="farm-chat-empty" data-farm-trade-empty hidden>There are no offers right now. Make one, and the other farmers can take it.</p>
                <form class="farm-trade-form" id="farm-trade-form" data-farm-trade-form data-kinds="<?= HBHUB_FARM_TRADE_KINDS ?>" data-most="<?= HBHUB_FARM_TRADE_COUNT ?>" hidden>
                    <label for="farm-trade-to">Who can take it</label>
                    <select class="casino-input" id="farm-trade-to" data-farm-trade-to><option value="">Anyone</option></select>
                    <?php foreach (['gives' => 'You give', 'wants' => 'You get'] as $side => $title): ?>
                        <fieldset>
                            <legend><?= $title ?> <span data-farm-trade-worth-<?= $side ?>></span></legend>
                            <ul data-farm-trade-<?= $side ?>></ul>
                            <select class="casino-input" aria-label="<?= $title ?>: add something" data-farm-trade-add-<?= $side ?>></select>
                        </fieldset>
                    <?php endforeach; ?>
                    <p class="farm-trade-sum" aria-live="polite" data-farm-trade-coins></p>
                    <p class="farm-chat-about">
                        What you give leaves your farm now. You get it back if you take the offer down, or if nobody takes it in
                        <?= HBHUB_FARM_TRADE_HOURS ?> hours. Low quality and tasty crops can't be traded.
                    </p>
                </form>
                <div class="farm-chat-foot">
                    <p class="farm-chat-message" role="alert" data-farm-trade-message></p>
                    <p class="farm-trade-truck" data-farm-trade-truck></p>
                    <div class="farm-trade-buttons">
                        <button type="button" class="casino-btn casino-btn-primary" data-farm-trade-new disabled>New offer</button>
                        <button type="button" class="casino-btn" data-farm-trade-back>Back to chat</button>
                        <button type="submit" class="casino-btn casino-btn-primary" form="farm-trade-form" data-farm-trade-put disabled>Put it up</button>
                        <button type="button" class="casino-btn" data-farm-trade-cancel>Cancel</button>
                    </div>
                </div>
            </section>
        </aside>

        <!-- Settings: kept in this browser only (localStorage, see "Settings" and "Graphics" in farm.js). The look is "Settings" in farm.css -->
        <dialog class="farm-window farm-settings" data-farm-popup="settings" aria-labelledby="farm-settings-title">
            <div class="farm-window-body">
                <div class="farm-window-head">
                    <h2 id="farm-settings-title">Settings</h2>
                    <button type="button" class="farm-window-close" data-farm-close aria-label="Close">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
                    </button>
                </div>
                <div class="farm-window-scroll">
                    <div class="farm-options">
                        <section class="farm-options-part farm-options-game">
                            <h3>Game</h3>
                            <label class="farm-option">
                                <span class="farm-option-name" id="farm-setting-tips">Tips</span>
                                <span class="farm-option-text" id="farm-setting-tips-text">Show what to do next. Off and on again starts them over.</span>
                                <input type="checkbox" role="switch" aria-labelledby="farm-setting-tips" aria-describedby="farm-setting-tips-text" data-farm-setting="tips">
                            </label>
                            <label class="farm-option">
                                <span class="farm-option-name" id="farm-setting-bars">Growth bars</span>
                                <span class="farm-option-text" id="farm-setting-bars-text">Show how far each crop has grown.</span>
                                <input type="checkbox" role="switch" aria-labelledby="farm-setting-bars" aria-describedby="farm-setting-bars-text" data-farm-setting="bars">
                            </label>
                        </section>
                        <section class="farm-options-part farm-options-sound">
                            <h3>Sound</h3>
                            <label class="farm-option">
                                <span class="farm-option-name">Master volume <span data-farm-volume-text="master"></span></span>
                                <input type="range" min="0" max="200" step="5" aria-label="Master volume" data-farm-volume="master">
                            </label>
                            <label class="farm-option">
                                <span class="farm-option-name">Music <span data-farm-volume-text="volume"></span></span>
                                <input type="range" min="0" max="100" step="5" aria-label="Music volume" data-farm-volume="volume">
                            </label>
                            <label class="farm-option">
                                <span class="farm-option-name">Sound effects <span data-farm-volume-text="soundVolume"></span></span>
                                <input type="range" min="0" max="100" step="5" aria-label="Sound effects volume" data-farm-volume="soundVolume">
                            </label>
                            <label class="farm-option">
                                <span class="farm-option-name">Voice <span data-farm-volume-text="voiceVolume"></span></span>
                                <input type="range" min="0" max="100" step="5" aria-label="Voice volume" data-farm-volume="voiceVolume">
                            </label>
                        </section>
                        <section class="farm-options-part farm-options-graphics">
                            <h3>Graphics</h3>
                            <label class="farm-option">
                                <span class="farm-option-name" id="farm-setting-performance">Performance mode</span>
                                <span class="farm-option-text" id="farm-setting-performance-text">Runs better on a slow computer.</span>
                                <input type="checkbox" role="switch" aria-labelledby="farm-setting-performance" aria-describedby="farm-setting-performance-text" data-farm-setting="performance">
                            </label>
                            <div class="farm-option" role="radiogroup" aria-labelledby="farm-setting-sharpness">
                                <span class="farm-option-name" id="farm-setting-sharpness">Sharpness</span>
                                <span class="farm-choice">
                                    <label><input type="radio" name="farm-sharpness" value="low" data-farm-choice="sharpness"><span>Low</span></label>
                                    <label><input type="radio" name="farm-sharpness" value="normal" data-farm-choice="sharpness"><span>Normal</span></label>
                                    <label><input type="radio" name="farm-sharpness" value="high" data-farm-choice="sharpness"><span>High</span></label>
                                </span>
                            </div>
                            <label class="farm-option">
                                <span class="farm-option-name" id="farm-setting-details">Details</span>
                                <span class="farm-option-text" id="farm-setting-details-text">Grass, sunlight, lamps, rain and fireflies.</span>
                                <input type="checkbox" role="switch" aria-labelledby="farm-setting-details" aria-describedby="farm-setting-details-text" data-farm-setting="details">
                            </label>
                            <label class="farm-option">
                                <span class="farm-option-name" id="farm-setting-motion">Movement</span>
                                <span class="farm-option-text" id="farm-setting-motion-text">Crops sway, sparks fly and the camera glides.</span>
                                <input type="checkbox" role="switch" aria-labelledby="farm-setting-motion" aria-describedby="farm-setting-motion-text" data-farm-setting="motion">
                            </label>
                            <div class="farm-option" role="radiogroup" aria-labelledby="farm-setting-frames">
                                <span class="farm-option-name" id="farm-setting-frames">Frame rate limit</span>
                                <span class="farm-choice">
                                    <label><input type="radio" name="farm-frames" value="30" data-farm-choice="frames"><span>30</span></label>
                                    <label><input type="radio" name="farm-frames" value="60" data-farm-choice="frames"><span>60</span></label>
                                    <label><input type="radio" name="farm-frames" value="highest" data-farm-choice="frames"><span>None</span></label>
                                </span>
                            </div>
                            <label class="farm-option">
                                <span class="farm-option-name" id="farm-setting-fps">Show frame rate</span>
                                <input type="checkbox" role="switch" aria-labelledby="farm-setting-fps" data-farm-setting="fps">
                            </label>
                        </section>
                    </div>
                    <p class="farm-options-note" data-farm-effects-note hidden>
                        Some of these are held back by <strong>Effects</strong> under <a href="/settings#block">Gambling and Games</a> in your HB Hub settings.
                    </p>
                </div>
            </div>
        </dialog>

        <!-- Credits, from the start screen: who made the game and who has tested it (assets/php/games/farm/credits.php). Not a window: it's over the whole farm. Who made
             it stands on the ground with a remote, and flies the drones the testers hang from. They're all their own androids, as they look in their own games. farm.js draws
             them (drawCredits()). What others have made for the game (the music and the sounds) is in legal/credits.php -->
        <?php $credits = hbHubFarmCredits(hbHubDatabase()); ?>
        <dialog class="farm-credits" data-farm-popup="credits" aria-labelledby="farm-credits-title">
            <h2 class="games-visually-hidden" id="farm-credits-title">Credits</h2>
            <button type="button" class="farm-window-close" data-farm-close aria-label="Close">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
            </button>
            <section class="farm-credits-testers">
                <h3>Game Testers</h3>
                <ul>
                    <?php foreach ($credits['testers'] as $tester): ?>
                        <li>
                            <div class="farm-credits-swing">
                                <div class="farm-credits-ropes">
                                    <svg viewBox="0 0 200 262" aria-hidden="true"><path d="M85 52L16 262M115 52L184 262"/></svg>
                                    <canvas width="384" height="480" aria-hidden="true" data-farm-tester data-skin="<?= htmlspecialchars($tester['skin'] ?? '') ?>" data-hat="<?= htmlspecialchars($tester['hat'] ?? '') ?>"></canvas>
                                </div>
                                <span class="farm-credits-plank"><?= htmlspecialchars($tester['name']) ?></span>
                            </div>
                        </li>
                    <?php endforeach; ?>
                </ul>
            </section>
            <section class="farm-credits-maker">
                <div class="farm-credits-pilot">
                    <canvas width="768" height="960" aria-hidden="true" data-farm-credits-maker data-skin="<?= htmlspecialchars($credits['maker']['skin'] ?? '') ?>" data-hat="<?= htmlspecialchars($credits['maker']['hat'] ?? '') ?>"></canvas>
                    <svg viewBox="-50 -50 100 50" aria-hidden="true"><path d="M-11 -11A15.500 15.500 0 0 1 11 -11"/><path d="M-20 -20A28 28 0 0 1 20 -20"/><path d="M-29 -29A41 41 0 0 1 29 -29"/></svg>
                </div>
                <h3>Lead Dev</h3>
                <p><?= htmlspecialchars($credits['maker']['name']) ?></p>
                <img src="/assets/images/games/ngnLogo.svg?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/images/games/ngnLogo.svg') ?>" alt="" width="60" height="22">
            </section>
        </dialog>

        <!-- Save and Load in the menu: the save slots (assets/php/games/farm/slots.php), with one button each, which does what the window was opened for. The big board of the same sign -->
        <dialog class="farm-window farm-slots" data-farm-popup="slots" aria-labelledby="farm-slots-title">
            <div class="farm-slots-posts" aria-hidden="true"></div>
            <div class="farm-window-body">
                <div class="farm-window-head">
                    <h2 id="farm-slots-title" data-farm-slots-title></h2>
                    <button type="button" class="farm-window-close" data-farm-close aria-label="Close">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
                    </button>
                </div>
                <div class="farm-window-scroll">
                    <p data-farm-slots-about></p>
                    <ol class="farm-slot-list" data-farm-slots>
                        <?php for ($slot = 1; $slot <= HBHUB_FARM_SLOTS; $slot++): ?>
                            <li class="farm-slot" data-farm-slot="<?= $slot ?>">
                                <span class="farm-slot-number" aria-hidden="true"><?= $slot ?></span>
                                <div class="farm-slot-main">
                                    <h3 class="farm-slot-name"></h3>
                                    <p class="farm-slot-text"></p>
                                    <p class="farm-slot-now" hidden>Playing now</p>
                                </div>
                                <button type="button" class="casino-btn casino-btn-primary" disabled></button>
                            </li>
                        <?php endfor; ?>
                    </ol>
                </div>
                <p class="farm-slots-status" role="status" data-farm-slots-status></p>
            </div>
        </dialog>

        <dialog class="games-dialog" data-farm-other-tab aria-labelledby="farm-other-tab-title">
            <h2 id="farm-other-tab-title">Playing somewhere else</h2>
            <p>You opened Growth out of hand in another tab or on another device, so it's stopped here. Your farm carries on there.</p>
            <div class="games-dialog-actions">
                <a class="casino-btn" href="/games/">Back to Games</a>
                <button type="button" class="casino-btn casino-btn-primary" data-farm-reload>Play here instead</button>
            </div>
        </dialog>
    </main>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/footer.php'; ?>
    <script src="/assets/games/unit-01/farmRules.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/games/unit-01/farmRules.js') ?>" defer></script>
    <script src="/assets/games/unit-01/farmScene.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/games/unit-01/farmScene.js') ?>" defer></script>
    <script src="/assets/games/unit-01/farmVisit.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/games/unit-01/farmVisit.js') ?>" defer></script>
    <script src="/assets/games/unit-01/farmTitle.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/games/unit-01/farmTitle.js') ?>" defer></script>
    <script src="/assets/games/unit-01/farmMusic.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/games/unit-01/farmMusic.js') ?>" defer></script>
    <script src="/assets/games/unit-01/farmSounds.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/games/unit-01/farmSounds.js') ?>" defer></script>
    <script src="/assets/games/unit-01/farm.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/games/unit-01/farm.js') ?>" defer></script>
    <script src="/assets/js/mentions.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/js/mentions.js') ?>" defer></script>
    <script src="/assets/js/pictureQueue.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/js/pictureQueue.js') ?>" defer></script>
    <script src="/assets/games/unit-01/farmChat.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/games/unit-01/farmChat.js') ?>" defer></script>
    <script src="/assets/games/unit-01/farmTrade.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/games/unit-01/farmTrade.js') ?>" defer></script>
</body>
</html>
