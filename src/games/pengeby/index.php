<?php
// Pengeby: the original Pengeby from Danske Bank (pengeby.dk, about 2019; see the credits), the kids' game where you
// make your own character, earn coins doing jobs around town and decide what to spend and save. It's in Danish. This
// is a normal Games page (side bar, back link, title) with the game right on the page, like Doom, but in an iframe:
// the game is written for a whole window, so it runs as a document of its own (games/pengeby/play.php, whose comment
// says more), drawing at a fixed 1024 x 704. assets/js/pengeby.js scales that frame to the box (.pengeby-screen,
// sized by assets/css/pengeby.css as tall as the screen allows), and scrolls the page to it when the game is clicked.
// It has a tile on the Games home (games-skin-pengeby in games.css, with the game's front page as its cover), but no
// leaderboard: the only thing on the server is your character, which the frame saves to your account
// (HBHub-PengebySaves; pengebyFrame.js says how). It skips pengeby.dk's front page and intro film and opens on the character screen (pengebyFrame.js). The
// game's own speaker button mutes it, so there's no Sound button.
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
    <link rel="stylesheet" href="/assets/css/pengeby.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/pengeby.css') ?>">
    <script src="/assets/js/pengeby.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/js/pengeby.js') ?>" defer></script>
    <title>Pengeby - HB Hub</title>
    <meta name="robots" content="noindex">
    <meta name="description" content="Play Pengeby on the HB Hub">
</head>
<body>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/navPanel.php'; ?>
    <main class="casino games pengeby">
        <a class="casino-back" href="/games/"><?= hbHubIcon('arrow-left') ?> Games</a>
        <div class="casino-title-row">
            <h1>Pengeby</h1>
        </div>
        <p class="casino-intro">
            The original Pengeby: make your own character, earn coins doing jobs around town, and decide what to spend
            and what to save. The game is in Danish. Pick your character to play.
        </p>
        <!-- Shown by pengeby.js instead of the game when the browser has no WebGL -->
        <p class="casino-alert" role="alert" data-pengeby-no-webgl hidden>
            Pengeby can't start, because WebGL is turned off or blocked in this browser. Turn on graphics acceleration
            in the browser's settings (under System in Chrome and Edge), restart the browser and try again.
        </p>
        <!-- The game draws at 1024 x 704 in its own document; pengeby.js scales the frame to this box -->
        <div class="pengeby-screen">
            <iframe src="/games/pengeby/play" title="Pengeby"></iframe>
        </div>
    </main>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/footer.php'; ?>
</body>
</html>
