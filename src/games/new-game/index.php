<?php
// New Game: a blank Games page, ready for a game that doesn't exist yet. It's a normal Games page (side bar, back
// link, title, a line of intro) with an empty data-new-game-board for the game to go in. It has no card on the Games
// home and nothing links to it yet, so only people who know the address find it.
// When the game is built, it gets what the other games have: its own assets/css/<game>.css and assets/js/<game>.js,
// a Leaderboard button in the title row if it has one, and a "How to play" card under it with the rules from
// assets/php/games/<game>/rules.php (Danish, since the help docs show them too).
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
    <title>New Game - HB Hub</title>
    <meta name="robots" content="noindex">
    <meta name="description" content="A new game on the HB Hub">
</head>
<body>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/navPanel.php'; ?>
    <main class="casino games new-game" data-new-game>
        <a class="casino-back" href="/games/">&larr; Games</a>
        <div class="casino-title-row">
            <h1>New Game</h1>
        </div>
        <p class="casino-intro">This game isn't ready yet. Check back soon.</p>

        <div class="new-game-board" data-new-game-board></div>
    </main>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/footer.php'; ?>
</body>
</html>
