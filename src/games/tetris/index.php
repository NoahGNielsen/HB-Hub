<?php
// Tetris: HB Hub's falling-block puzzle. Stack the pieces in a 10x20 well, clear full lines, and don't let it fill
// to the top. It gets faster every 10 lines. A normal Games page (side bar, back link, title, a
// Leaderboard button, and the rules under it from assets/php/games/blockfall/rules.php).
// The game runs in the browser (assets/js/blockfall.js draws it on the data-blockfall-canvas canvas, with the hold and
// next pieces on their own small canvases), and the server plays along with it for the leaderboard
// (assets/php/games/blockfall/blockfall.php). So opening the page makes the next game on the server: data-blockfall-game
// has it ({"game": id, "piecesFrom": 0, "pieces": "TIOS..."}), and data-blockfall-best-score the user's best score.
// The line above the well (data-blockfall-note) says when a game doesn't count, and why. The buttons
// under the well (data-blockfall-pad) are for phones and tablets; assets/css/blockfall.css only shows them there.
// Next to the game (under it on a narrow screen) are a card for Tetris Climb, the multiplayer Tetris, and the rules.
//
// It's also the guest Tetris at /play/tetris: guestGames/tetris/ sets $guestGame and includes this page (see
// assets/php/guestGames/guestGames.php). Then it has the frontpage's top bar, the guest bar and the text for search
// engines, no leaderboard and no server game: data-blockfall-guest tells blockfall.js to play it only in the browser.
$guestGame ??= null;
$blockfallGame = null;
$blockfallBest = null;
$blockfallHasClimb = false; // whether to show Tetris Climb's card: not before its tables are in the database
if ($guestGame === null) {
    require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/session.php';
    require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/access.php';
    require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/blockfall/blockfall.php';
    require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/home.php'; // Tetris Climb's drawing, and climb/available.php
    hbHubGamesPage($hbHubUser); // blocked in settings, or not open yet

    $db = hbHubDatabase();
    $blockfallGame = hbHubBlockfallNew($db, (int) $hbHubUser['userId']);
    $blockfallBest = hbHubBlockfallBest($db, (int) $hbHubUser['userId']);
    $blockfallHasClimb = hbHubClimbAvailable($db);
}

// The buttons for phones: input letter (see blockfall.php) => [label, what it does]
$blockfallPad = [
    'H' => ['Hold', 'Hold'],
    '-' => ['&#x21BA;', 'Turn anticlockwise'],
    '+' => ['&#x21BB;', 'Turn clockwise'],
    'F' => ['&#x2913;', 'Hard drop'],
    'L' => ['&#x2190;', 'Left'],
    'D' => ['&#x2193;', 'Soft drop'],
    'R' => ['&#x2192;', 'Right'],
];
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <?php $headerHomeNav = $guestGame !== null; include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/header.php'; ?>
    <link rel="stylesheet" href="/assets/css/casino.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/casino.css') ?>">
    <link rel="stylesheet" href="/assets/css/games.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/games.css') ?>">
    <link rel="stylesheet" href="/assets/css/blockfall.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/blockfall.css') ?>">
    <?php if ($guestGame !== null): ?>
        <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/guestGames/head.php'; ?>
    <?php else: ?>
        <title>Tetris - HB Hub</title>
        <meta name="robots" content="noindex">
        <meta name="description" content="Play Tetris, the falling-block puzzle, on the HB Hub">
    <?php endif; ?>
</head>
<body<?= $guestGame !== null ? ' class="home-body"' : '' ?>>
    <?php if ($guestGame !== null): ?>
        <?php $homeNavSectionBase = '/'; include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/homeNav.php'; ?>
    <?php else: ?>
        <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/navPanel.php'; ?>
    <?php endif; ?>
    <?php if ($guestGame !== null): ?>
    <main class="casino games blockfall" data-blockfall data-blockfall-guest>
    <?php else: ?>
    <main class="casino games blockfall is-wide" data-blockfall data-blockfall-game="<?= htmlspecialchars(json_encode($blockfallGame)) ?>"
          data-blockfall-best-score="<?= $blockfallBest ?>">
    <?php endif; ?>
        <?php if ($guestGame !== null): ?>
            <?= hbHubGuestBreadcrumbs($guestGame) ?>
        <?php else: ?>
            <a class="casino-back" href="/games/"><?= hbHubIcon('arrow-left') ?> Games</a>
        <?php endif; ?>
        <div class="casino-title-row">
            <h1>Tetris</h1>
            <?php if ($guestGame === null): ?>
                <a class="btn btn-compact btn-game btn-secondary" href="/games/tetris/leaderboard">Leaderboard</a>
            <?php endif; ?>
        </div>
        <?php if ($guestGame !== null): ?>
            <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/guestGames/top.php'; ?>
        <?php endif; ?>
        <p class="casino-intro">
            Stack the falling pieces, fill whole lines to clear them, and don't let the well fill up to the top. Move with
            the arrow keys, turn with Up, X or Z, drop with Space and hold a piece with C, or use the buttons on a phone.
            <?= $guestGame !== null ? 'Make a free account to get your scores on the leaderboard.' : 'Your best score goes on the leaderboard.' ?>
        </p>

        <p class="blockfall-note" data-blockfall-note aria-live="polite" hidden></p>

        <div class="blockfall-layout">
        <div class="blockfall-frame">
            <div class="blockfall-bar">
                <span class="blockfall-stat"><span class="blockfall-stat-name">Score</span> <span data-blockfall-score>0</span></span>
                <span class="blockfall-stat"><span class="blockfall-stat-name">Lines</span> <span data-blockfall-lines>0</span></span>
                <span class="blockfall-stat"><span class="blockfall-stat-name">Level</span> <span data-blockfall-level>1</span></span>
                <span class="blockfall-stat"><span class="blockfall-stat-name">Time</span> <span data-blockfall-time>0:00</span></span>
                <span class="blockfall-stat" title="Your best score"><span class="blockfall-stat-name">Best</span> <span data-blockfall-best>0</span></span>
                <span class="blockfall-bar-gap"></span>
                <button type="button" class="blockfall-pause" data-blockfall-pause aria-keyshortcuts="P Escape" disabled>Pause</button>
            </div>
            <div class="blockfall-field">
                <div class="blockfall-side">
                    <p class="blockfall-side-name">Hold</p>
                    <canvas class="blockfall-hold" data-blockfall-hold role="img" aria-label="The piece on hold"></canvas>
                </div>
                <div class="blockfall-well" data-blockfall-well>
                    <canvas data-blockfall-canvas role="img" aria-label="Tetris well"></canvas>
                    <p class="blockfall-callout" data-blockfall-callout aria-hidden="true"></p>
                    <div class="blockfall-cover" data-blockfall-cover data-state="ready">
                        <p class="blockfall-cover-title" data-blockfall-cover-title>Ready?</p>
                        <p class="blockfall-cover-text" role="status" data-blockfall-cover-text>Press Space or Enter, or the button, to start.</p>
                        <button type="button" class="btn btn-compact btn-game btn-primary" data-blockfall-play>Play</button>
                    </div>
                </div>
                <div class="blockfall-side">
                    <p class="blockfall-side-name">Next</p>
                    <canvas class="blockfall-next" data-blockfall-next role="img" aria-label="The next three pieces"></canvas>
                </div>
            </div>
            <div class="blockfall-pad" data-blockfall-pad>
                <?php foreach ($blockfallPad as $letter => [$label, $name]): ?>
                    <button type="button" class="blockfall-key" data-blockfall-key="<?= htmlspecialchars($letter) ?>" aria-label="<?= $name ?>"><?= $label ?></button>
                <?php endforeach; ?>
            </div>
        </div>

        <div class="blockfall-extras">
        <?php if ($blockfallHasClimb): ?>
            <section class="blockfall-climb games-skin games-skin-climb" aria-labelledby="blockfall-climb-title">
                <?= hbHubGamesHomeArt('climb') ?>
                <h2 id="blockfall-climb-title">Tetris Climb <span class="blockfall-climb-beta">Beta</span></h2>
                <p>Play against 1 to 5 others or bots. Clear lines to climb the tower, and send rubble to pull them down.</p>
                <a class="btn btn-compact btn-game btn-primary" href="/games/tetris/climb/">Play with others</a>
            </section>
        <?php endif; ?>
        <section class="card card-game casino-rules" aria-labelledby="blockfall-rules-title">
            <h2 id="blockfall-rules-title">How to play</h2>
            <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/blockfall/rules.php'; ?>
        </section>
        </div>
        </div>
    </main>
    <?php if ($guestGame !== null): ?>
        <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/guestGames/bottom.php'; ?>
    <?php endif; ?>
    <?php $hbHubShowSiteFooter = $guestGame !== null; include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/footer.php'; ?>
    <script src="/assets/js/blockfall.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/js/blockfall.js') ?>" defer></script>
</body>
</html>
