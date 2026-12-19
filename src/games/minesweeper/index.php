<?php
// Minesweeper: the classic, Windows 95 look and all. This is a normal Games page (side bar, back link, title, a
// Leaderboard button and the rules under it, from assets/php/games/minesweeper/rules.php), with the game itself right
// on the page (data-minesweeper-game): Nick Arocho's Minesweeper (see the credits), whose code is in
// assets/games/minesweeper/ (main.js builds the board into #board, cell.js has the cells, and main.css, its look, only
// reaches inside .minesweeper-game). The mines are on the server for the leaderboard
// (assets/php/games/minesweeper/minesweeper.php): main.js sends every square opened to the address in data-api. Only
// the squares opened, the result and the time are kept, and a game closed halfway can't be picked up again: it counts
// as left once another one is started. assets/js/minesweeper.js fills in the line above the game
// (data-minesweeper-result) with how a game went: the time and your best after a win, or what went wrong.
// The game's markup is the original's index.html, changed for HB Hub: the unused jQuery from code.jquery.com is left
// out (the CSP wouldn't load it anyway), the bar at the bottom has no Start button (its picture was the Windows logo),
// and the hint also says a right click flags a cell.
//
// It's also the guest Minesweeper at /play/minesweeper, for visitors without an account: guestGames/minesweeper/ sets
// $guestGame and includes this page (see assets/php/guestGames/guestGames.php). Then it has the frontpage's top bar,
// the guest bar and the text for search engines, no leaderboard, and the squares go to /play/minesweeper/move, where
// nothing is stored. data-minesweeper-guest has where signing up goes, for the line after a win.
$guestGame ??= null;
if ($guestGame === null) {
    require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/session.php';
    require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/access.php';
    hbHubGamesPage($hbHubUser); // blocked in settings, or not open yet
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <?php $headerHomeNav = $guestGame !== null; include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/header.php'; ?>
    <link rel="stylesheet" href="/assets/css/casino.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/casino.css') ?>">
    <link rel="stylesheet" href="/assets/css/games.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/games.css') ?>">
    <link rel="stylesheet" href="/assets/games/minesweeper/css/main.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/games/minesweeper/css/main.css') ?>">
    <link rel="stylesheet" href="/assets/css/minesweeper.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/minesweeper.css') ?>">
    <?php if ($guestGame !== null): ?>
        <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/guestGames/head.php'; ?>
    <?php else: ?>
        <title>Minesweeper - HB Hub</title>
        <meta name="robots" content="noindex">
        <meta name="description" content="Play Minesweeper on the HB Hub">
    <?php endif; ?>
</head>
<body<?= $guestGame !== null ? ' class="home-body"' : '' ?>>
    <?php if ($guestGame !== null): ?>
        <?php $homeNavSectionBase = '/'; include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/homeNav.php'; ?>
    <?php else: ?>
        <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/navPanel.php'; ?>
    <?php endif; ?>
    <main class="casino games minesweeper"<?= $guestGame !== null ? ' data-minesweeper-guest="' . htmlspecialchars(hbHubGuestAccountLinks($guestGame)['signup']) . '"' : '' ?>>
        <?php if ($guestGame !== null): ?>
            <?= hbHubGuestBreadcrumbs($guestGame) ?>
        <?php else: ?>
            <a class="casino-back" href="/games/"><?= hbHubIcon('arrow-left') ?> Games</a>
        <?php endif; ?>
        <div class="casino-title-row">
            <h1>Minesweeper</h1>
            <?php if ($guestGame === null): ?>
                <a class="btn btn-compact btn-game btn-secondary" href="/games/minesweeper/leaderboard" data-minesweeper-leaderboard>Leaderboard</a>
            <?php endif; ?>
        </div>
        <?php if ($guestGame !== null): ?>
            <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/guestGames/top.php'; ?>
        <?php endif; ?>
        <p class="casino-intro">
            Open every square that doesn't hide a mine. The numbers tell you how many mines are next to a square.
            <?= $guestGame !== null ? 'Make a free account to get your wins on the leaderboard.' : 'Win fast for a spot on the leaderboard.' ?>
        </p>

        <p class="minesweeper-result" data-minesweeper-result aria-live="polite" hidden></p>

        <div class="minesweeper-game" data-minesweeper-game data-api="<?= $guestGame !== null ? '/play/minesweeper/move' : '/games/minesweeper/move' ?>">
            <div class="flex-container">
                <div class="game-board">
                    <br>
                    <table id="board"></table>
                </div>
            </div>
            <section id="footer">
                <div id="size-btns">
                    <div class="size-btn"><button type="button" id="size-9"><img src="/assets/games/minesweeper/images/easy.png" alt=""> Easy</button></div>
                    <div class="size-btn"><button type="button" id="size-16"><img src="/assets/games/minesweeper/images/medium.png" alt=""> Medium</button></div>
                    <div class="size-btn"><button type="button" id="size-30"><img src="/assets/games/minesweeper/images/hard.png" alt=""> Hard</button></div>
                </div>
                <div id="clock"><em>"Shift + Click"</em> or right click to toggle <img src="/assets/games/minesweeper/images/flag.png" alt="a flag"></div>
            </section>
        </div>

        <section class="card card-game casino-rules" aria-labelledby="minesweeper-rules-title">
            <h2 id="minesweeper-rules-title">How to play</h2>
            <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/minesweeper/rules.php'; ?>
        </section>
    </main>
    <?php if ($guestGame !== null): ?>
        <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/guestGames/bottom.php'; ?>
    <?php endif; ?>
    <?php $hbHubShowSiteFooter = $guestGame !== null; include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/footer.php'; ?>
    <script src="/assets/js/minesweeper.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/js/minesweeper.js') ?>" defer></script>
    <script src="/assets/games/minesweeper/js/cell.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/games/minesweeper/js/cell.js') ?>" defer></script>
    <script src="/assets/games/minesweeper/js/main.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/games/minesweeper/js/main.js') ?>" defer></script>
</body>
</html>
