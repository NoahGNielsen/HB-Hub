<?php
// Slope: roll a ball down an endless neon slope without falling off. This is a normal Games page (side bar, back
// link, title) with the game right on the page: Slope's own Unity WebGL build (see the credits), whose files are in
// assets/slopeGame/ (js/unityloader41.js is Unity's loader, data/slope.json says which .unityweb files to fetch, and
// css/style.css is the loading logo and bar, scoped to .webgl-content). assets/js/slope.js starts it in
// #gameContainer. It has a card on the Games home (casino-game-slope in casino.css) but no leaderboard: the game keeps
// its best score itself, in the browser (IndexedDB), and nothing is sent to HB Hub.
// Unity's loader runs the game's code from blob: URLs and the game calls eval(), which the site's CSP doesn't allow,
// so this folder has its own .htaccess with a CSP that does, for this page only.
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/session.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/access.php';
hbHubGamesPage($hbHubUser); // blocked in settings, or not open yet
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/header.php'; ?>
    <link rel="stylesheet" href="/assets/css/casino.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/casino.css') ?>">
    <link rel="stylesheet" href="/assets/css/games.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/games.css') ?>">
    <link rel="stylesheet" href="/assets/slopeGame/css/style.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/slopeGame/css/style.css') ?>">
    <script src="/assets/slopeGame/js/UnityProgress.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/slopeGame/js/UnityProgress.js') ?>" defer></script>
    <script src="/assets/slopeGame/js/unityloader41.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/slopeGame/js/unityloader41.js') ?>" defer></script>
    <script src="/assets/js/slope.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/js/slope.js') ?>" defer></script>
    <title>Slope - HB Hub</title>
    <meta name="robots" content="noindex">
    <meta name="description" content="Play Slope on the HB Hub">
</head>
<body>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/navPanel.php'; ?>
    <main class="casino games">
        <a class="casino-back" href="/games/">&larr; Games</a>
        <div class="casino-title-row">
            <h1>Slope</h1>
        </div>
        <div class="webgl-content">
            <div id="gameContainer" data-slope-game data-slope-config="/assets/slopeGame/data/slope.json"></div>
        </div>
    </main>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/footer.php'; ?>
</body>
</html>
