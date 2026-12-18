<?php
// Slope: roll a ball down an endless neon slope without falling off. This is a normal Games page (side bar, back
// link, title) with the game right on the page: Slope's own Unity WebGL build (see the credits), whose files are in
// assets/games/slopeGame/ (js/unityloader41.js is Unity's loader, data/slope.json says which .unityweb files to fetch, and
// css/style.css is the loading logo and bar, scoped to .webgl-content). assets/js/slope.js starts it in
// #gameContainer. It has a tile on the Games home (games-skin-slope in games.css), and a Leaderboard button.
// The game keeps its own best score in the browser (IndexedDB), but slope.js also sends each game's score to the server
// when the ball dies (games/slope/move, see assets/php/games/slope/slope.php), so opening the page makes the next game
// there: data-slope-game has it ({"game": id}). The line above the game (data-slope-note) says when a score didn't count.
// The Sound button by the Leaderboard button mutes the game (slope.js, remembered in localStorage as hbHubSlopeSound),
// and the game is as big as the screen's height lets it be (style.css).
// Unity's loader runs the game's code from blob: URLs and the game calls eval(), which the site's CSP doesn't allow,
// so this folder has its own .htaccess with a CSP that does, for this folder only (the leaderboard and move too).
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/session.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/access.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/slope/slope.php';
hbHubGamesPage($hbHubUser); // blocked in settings, or not open yet

$slopeGame = hbHubSlopeNew(hbHubDatabase(), (int) $hbHubUser['userId']);
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/header.php'; ?>
    <link rel="stylesheet" href="/assets/css/casino.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/casino.css') ?>">
    <link rel="stylesheet" href="/assets/css/games.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/games.css') ?>">
    <link rel="stylesheet" href="/assets/games/slopeGame/css/style.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/games/slopeGame/css/style.css') ?>">
    <script src="/assets/games/slopeGame/js/UnityProgress.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/games/slopeGame/js/UnityProgress.js') ?>" defer></script>
    <script src="/assets/games/slopeGame/js/unityloader41.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/games/slopeGame/js/unityloader41.js') ?>" defer></script>
    <script src="/assets/js/slope.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/js/slope.js') ?>" defer></script>
    <title>Slope - HB Hub</title>
    <meta name="robots" content="noindex">
    <meta name="description" content="Play Slope on the HB Hub">
</head>
<body>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/navPanel.php'; ?>
    <main class="casino games slope">
        <a class="casino-back" href="/games/">&larr; Games</a>
        <div class="casino-title-row">
            <h1>Slope</h1>
            <div class="slope-title-actions">
                <!-- slope.js sets aria-pressed (which picks the icon shown) and the title -->
                <button type="button" class="btn btn-compact btn-game btn-secondary slope-sound" aria-label="Sound" title="Sound" aria-pressed="true" data-slope-sound>
                    <svg class="slope-sound-icon slope-sound-on" viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/>
                    </svg>
                    <svg class="slope-sound-icon slope-sound-off" viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="m22 9-6 6"/><path d="m16 9 6 6"/>
                    </svg>
                </button>
                <a class="btn btn-compact btn-game btn-secondary" href="/games/slope/leaderboard">Leaderboard</a>
            </div>
        </div>
        <p class="casino-hint" data-slope-note aria-live="polite" hidden></p>
        <div class="webgl-content">
            <div id="gameContainer" data-slope-game="<?= htmlspecialchars(json_encode($slopeGame)) ?>" data-slope-config="/assets/games/slopeGame/data/slope.json"></div>
        </div>
    </main>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/footer.php'; ?>
</body>
</html>
