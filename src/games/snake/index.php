<?php
// Snake: steer a snake around a 20x12 board, eat the apples to grow, and don't hit the edge or your own body. A normal
// Games page (side bar, back link, title, a Leaderboard button, and the rules under it from
// assets/php/games/snake/rules.php).
// The game runs in the browser (assets/js/snake.js draws it on the data-snake-canvas canvas), and the server plays
// along with it for the leaderboard (assets/php/games/snake/snake.php). So opening the page makes the next game on the
// server: data-snake-game has it ({"game": id, "rollsFrom": 0, "rolls": [...]}), and data-snake-bests the user's best
// score at each speed ({"slow": apples, ...}). Only the chosen speed is kept in localStorage (hbHubSnake). The line
// above the board (data-snake-note) says when a game doesn't count for the leaderboard, and why. The board's look (the
// brown frame, the olive bar on top, the checkered sand) is in assets/css/snake.css.
//
// It's also the guest Snake at /play/snake, for visitors without an account: guestGames/snake/ sets $guestGame and
// includes this page (see assets/php/guestGames/guestGames.php). Then it has the frontpage's top bar, the guest bar and
// the text for search engines, no leaderboard, and no server game: data-snake-guest tells snake.js to play it only in
// the browser, with the best scores kept in localStorage (hbHubSnake) instead of on the server.
$guestGame ??= null;
$snakeGame = null;
$snakeBests = null;
if ($guestGame === null) {
    require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/session.php';
    require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/access.php';
    require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/snake/snake.php';
    hbHubGamesPage($hbHubUser); // blocked in settings, or not open yet

    $db = hbHubDatabase();
    $snakeGame = hbHubSnakeNew($db, (int) $hbHubUser['userId']);
    $snakeBests = hbHubSnakeBests($db, (int) $hbHubUser['userId']);
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <?php $headerHomeNav = $guestGame !== null; include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/header.php'; ?>
    <link rel="stylesheet" href="/assets/css/casino.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/casino.css') ?>">
    <link rel="stylesheet" href="/assets/css/games.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/games.css') ?>">
    <link rel="stylesheet" href="/assets/css/snake.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/snake.css') ?>">
    <?php if ($guestGame !== null): ?>
        <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/guestGames/head.php'; ?>
    <?php else: ?>
        <title>Snake - HB Hub</title>
        <meta name="robots" content="noindex">
        <meta name="description" content="Play Snake on the HB Hub">
    <?php endif; ?>
</head>
<body<?= $guestGame !== null ? ' class="home-body"' : '' ?>>
    <?php if ($guestGame !== null): ?>
        <?php $homeNavSectionBase = '/'; include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/homeNav.php'; ?>
    <?php else: ?>
        <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/navPanel.php'; ?>
    <?php endif; ?>
    <?php if ($guestGame !== null): ?>
    <main class="casino games snake" data-snake data-snake-guest>
    <?php else: ?>
    <main class="casino games snake" data-snake data-snake-game="<?= htmlspecialchars(json_encode($snakeGame)) ?>"
          data-snake-bests="<?= htmlspecialchars(json_encode($snakeBests)) ?>">
    <?php endif; ?>
        <?php if ($guestGame !== null): ?>
            <?= hbHubGuestBreadcrumbs($guestGame) ?>
        <?php else: ?>
            <a class="casino-back" href="/games/"><?= hbHubIcon('arrow-left') ?> Games</a>
        <?php endif; ?>
        <div class="casino-title-row">
            <h1>Snake</h1>
            <?php if ($guestGame === null): ?>
                <a class="btn btn-compact btn-game btn-secondary" href="/games/snake/leaderboard">Leaderboard</a>
            <?php endif; ?>
        </div>
        <?php if ($guestGame !== null): ?>
            <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/guestGames/top.php'; ?>
        <?php endif; ?>
        <p class="casino-intro">
            Eat the apples to grow longer, and don't crash into the edge or your own tail. Use the arrow keys or WASD, or
            swipe on the board on a phone.
            <?= $guestGame !== null ? 'Make a free account to get your scores on the leaderboard.' : 'Normal and Fast have a leaderboard of the most apples eaten.' ?>
        </p>

        <p class="snake-note" data-snake-note aria-live="polite" hidden></p>

        <div class="snake-frame">
            <div class="snake-bar">
                <span class="snake-count" title="Apples eaten">
                    <?= hbHubIcon('apple') ?>
                    <span class="games-visually-hidden">Score:</span>
                    <span data-snake-score>0</span>
                </span>
                <span class="snake-count" title="Your best at this speed">
                    <?= hbHubIcon('trophy') ?>
                    <span class="games-visually-hidden">Best:</span>
                    <span data-snake-best>0</span>
                </span>
                <span class="snake-bar-gap"></span>
                <label class="snake-speed">
                    <span class="games-visually-hidden">Speed</span>
                    <select class="input" data-snake-speed>
                        <option value="slow">Slow</option>
                        <option value="normal" selected>Normal</option>
                        <option value="fast">Fast</option>
                    </select>
                </label>
                <button type="button" class="snake-pause" data-snake-pause aria-keyshortcuts="P Escape" disabled>Pause</button>
            </div>
            <div class="snake-field">
                <div class="snake-board" data-snake-board>
                    <canvas data-snake-canvas role="img" aria-label="Snake board"></canvas>
                    <div class="snake-cover" data-snake-cover data-state="ready">
                        <p class="snake-cover-title" data-snake-cover-title>Ready?</p>
                        <p class="snake-cover-text" role="status" data-snake-cover-text>Press an arrow key or WASD, or swipe, to start.</p>
                        <button type="button" class="btn btn-compact btn-game btn-primary" data-snake-play>Play</button>
                    </div>
                </div>
            </div>
        </div>

        <section class="card card-game casino-rules" aria-labelledby="snake-rules-title">
            <h2 id="snake-rules-title">How to play</h2>
            <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/snake/rules.php'; ?>
        </section>
    </main>
    <?php if ($guestGame !== null): ?>
        <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/guestGames/bottom.php'; ?>
    <?php endif; ?>
    <?php $hbHubShowSiteFooter = $guestGame !== null; include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/footer.php'; ?>
    <script src="/assets/js/snake.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/js/snake.js') ?>" defer></script>
</body>
</html>
