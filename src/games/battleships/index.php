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
    <?php foreach (['casino', 'games', 'battleships'] as $style): ?>
        <link rel="stylesheet" href="/assets/css/<?= $style ?>.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . "/assets/css/$style.css") ?>">
    <?php endforeach; ?>
</head>
<body>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/navPanel.php'; ?>
    <main class="casino games">
        <a class="casino-back" href="/games/">&larr; Games</a>
        <section id="fleet">
            <h1>Battleships</h1>
            <?php if (!$fleetAvailable): ?>
                <p>Battleships is temporarily unavailable. Please try again later.</p>
            <?php else: ?>
            <div id="fleet-menu">
                <?php foreach (['2D', '3D'] as $view): ?>
                    <fieldset>
                        <legend><?= $view ?> Battleships</legend>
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
                <h2 aria-live="polite"></h2>
                <p id="fleet-log"></p>
                <div id="fleet-setup">
                    <p id="fleet-guide"></p>
                    <button id="fleet-rotate">Rotate</button>
                    <button id="fleet-undo">Undo</button>
                    <button id="fleet-ready">Confirm fleet</button>
                </div>
                <div id="fleet-maps"></div>
                <button id="fleet-exit">Leave game</button>
            </div>
            <p>Place ships of lengths 4, 3 and 2. Once both fleets are confirmed, take turns picking a square in enemy waters. Find all nine sections first to win.</p>
            <p>Orange marks a hit. On a miss, sonar counts ship sections in the eight surrounding squares, including previous hits.</p>
            <?php endif; ?>
        </section>
    </main>
    <?php $hbHubShowSiteFooter = false; include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/footer.php'; ?>
    <?php if ($fleetAvailable): ?>
        <script src="/assets/js/battleships.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/js/battleships.js') ?>" defer></script>
    <?php endif; ?>
</body>
</html>
