<?php
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/session.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/access.php';
hbHubGamesPage($hbHubUser);
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/battleships/available.php';
$fleetAvailable = hbHubBattleshipsAvailable(hbHubDatabase());
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/header.php'; ?>
    <title>Battleships - HB Hub</title>
    <?php foreach (['casino', 'games'] as $style): ?>
        <link rel="stylesheet" href="/assets/css/<?= $style ?>.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . "/assets/css/$style.css") ?>">
    <?php endforeach; ?>
    <link rel="stylesheet" href="/assets/css/battleships.css?v=<?= hash_file('sha256', $_SERVER['DOCUMENT_ROOT'] . '/assets/css/battleships.css') ?>">
</head>
<body>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/navPanel.php'; ?>
    <main class="casino games fleet-page">
        <a class="casino-back" href="/games/">&larr; Games</a>
        <section id="fleet">
            <h1>Battleships</h1>
            <?php if (!$fleetAvailable): ?>
                <p>Battleships is temporarily unavailable. Please try again later.</p>
            <?php else: ?>
            <div id="fleet-menu">
                <?php foreach (['2D', '3D'] as $view): ?>
                    <fieldset>
                        <legend><?= $view ?> Battleships · <?= $view === '3D' ? '10×10×10' : '10×10' ?></legend>
                        <button data-view="<?= $view ?>" data-ai="yes">Player vs AI</button>
                        <button data-view="<?= $view ?>" data-ai="no">Player vs Player <small>Online lobby</small></button>
                    </fieldset>
                <?php endforeach; ?>
            </div>
            <p id="fleet-error" role="alert"></p>
            <div id="fleet-lobby" hidden>
                <h2></h2>
                <button data-type="public">Create public game</button>
                <button data-type="code">Create private game</button>
                <form>
                    <input aria-label="Game code" placeholder="Game code" maxlength="6" required>
                    <button>Join by code</button>
                </form>
                <h3>Public games</h3>
                <div id="fleet-rooms"></div>
                <button id="fleet-back">Back to modes</button>
            </div>
            <div id="fleet-game" hidden>
                <div class="fleet-status">
                    <a class="casino-back" href="/games/">&larr; Games</a>
                    <h2 aria-live="polite"></h2>
                    <p id="fleet-log"></p>
                    <p id="fleet-shots" aria-live="polite"></p>
                    <p id="fleet-notice" role="alert"></p>
                </div>
                <div id="fleet-maps"></div>
                <div class="fleet-side">
                    <div id="fleet-setup">
                        <ul id="fleet-roster"></ul>
                        <div id="fleet-dock">
                            <button id="fleet-rotate" class="turn-arrow" aria-label="Rotate next ship" title="Rotate next ship (R)" aria-keyshortcuts="R">↻</button>
                            <div id="fleet-sample"></div>
                        </div>
                        <p id="fleet-guide"></p>
                        <div id="fleet-snap"></div>
                        <p>Hover over a ship and press <kbd>R</kbd> or use its arrow. In open water, <kbd>R</kbd> rotates the next ship.</p>
                        <button id="fleet-vertical" hidden>Through layers</button>
                        <button id="fleet-undo">Undo</button>
                        <button id="fleet-ready">Confirm fleet</button>
                    </div>
                    <div id="fleet-defense"></div>
                    <details>
                        <summary>Rules</summary>
                        <p id="fleet-rules"></p>
                        <p>In 3D, select a depth from 1 to 10 on each map. Use “Through layers” to place a vertical ship. Teal dots mark your ships, orange marks hits and blue marks misses.</p>
                        <p>On a miss, sonar counts nearby ship sections, including previous hits. It checks up to 8 neighbours in 2D and 26 in 3D, including diagonals one layer above and below.</p>
                    </details>
                    <button id="fleet-exit">Leave game</button>
                </div>
            </div>
            <?php endif; ?>
        </section>
    </main>
    <?php $hbHubShowSiteFooter = false; include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/footer.php'; ?>
    <?php if ($fleetAvailable): ?>
        <script src="/assets/js/battleships.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/js/battleships.js') ?>" defer></script>
    <?php endif; ?>
</body>
</html>
