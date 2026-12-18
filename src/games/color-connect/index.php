<?php
// Color Connect: join every pair of same-coloured dots with a line, without crossing, so the lines fill the whole
// board, on Easy (5x5), Medium (7x7), Hard (9x9) or Expert (12x12). A normal Games page (side bar, back link, title, a
// Leaderboard button and the rules under it from assets/php/games/colorConnect/rules.php). The puzzles are made and
// checked on the server (assets/php/games/colorConnect/colorConnect.php, through games/color-connect/move), so the
// leaderboard can trust them; assets/js/colorConnect.js draws the board's squares into data-cc-board and keeps the
// lines you draw, in localStorage (hbHubColorConnect).
// data-cc-state hands the script what the server has: {"current": the game being played (hbHubColorConnectCurrent())
// or null, "best": {level key: your fastest ranked solve in ms}}.
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/session.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/access.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/colorConnect/colorConnect.php';
hbHubGamesPage($hbHubUser); // blocked in settings, or not open yet

$db = hbHubDatabase();
$userId = (int) $hbHubUser['userId'];
$best = [];
foreach (hbHubColorConnectBest($db, $userId) as $level => $ms) {
    $best[HBHUB_COLOR_CONNECT_LEVELS[$level]['key'] ?? 'unknown'] = $ms;
}
$ccState = ['current' => hbHubColorConnectCurrent($db, $userId), 'best' => (object) $best];
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/header.php'; ?>
    <link rel="stylesheet" href="/assets/css/casino.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/casino.css') ?>">
    <link rel="stylesheet" href="/assets/css/games.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/games.css') ?>">
    <link rel="stylesheet" href="/assets/css/colorConnect.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/colorConnect.css') ?>">
    <title>Color Connect - HB Hub</title>
    <meta name="robots" content="noindex">
    <meta name="description" content="Play Color Connect on the HB Hub: join the dots and fill the board, on Easy, Medium, Hard or Expert">
</head>
<body>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/navPanel.php'; ?>
    <main class="casino games color-connect" data-cc data-cc-state="<?= htmlspecialchars(json_encode($ccState)) ?>">
        <a class="casino-back" href="/games/">&larr; Games</a>
        <div class="casino-title-row">
            <h1>Color Connect</h1>
            <a class="btn btn-compact btn-game btn-secondary" href="/games/color-connect/leaderboard" data-cc-leaderboard>Leaderboard</a>
        </div>
        <p class="casino-intro">
            Join every pair of dots of the same colour with a line, without crossing the other lines, so the lines fill
            the whole board. A new puzzle every time, on four board sizes. Solve it fast without a hint for a spot on the
            leaderboard.
        </p>

        <nav class="cc-levels" aria-label="New game">
            <?php foreach (HBHUB_COLOR_CONNECT_LEVELS as $info): ?>
                <button type="button" class="cc-level" data-cc-new="<?= $info['key'] ?>">
                    <span class="cc-level-name"><?= $info['name'] ?> <span class="cc-level-size"><?= $info['size'] ?>&times;<?= $info['size'] ?></span></span>
                    <span class="cc-level-best" data-cc-best="<?= $info['key'] ?>"></span>
                </button>
            <?php endforeach; ?>
        </nav>

        <div class="cc-play">
            <div class="cc-main">
                <div class="cc-bar">
                    <span class="cc-bar-level" data-cc-level></span>
                    <span class="cc-bar-time" role="timer" aria-label="Time" data-cc-time>0:00</span>
                    <button type="button" class="cc-pause" data-cc-pause aria-pressed="false">Pause</button>
                </div>
                <div class="cc-board-wrap">
                    <div class="cc-board" role="grid" aria-label="Color Connect board" tabindex="0" data-cc-board></div>
                    <div class="cc-cover" data-cc-cover hidden>
                        <p data-cc-cover-text>Paused</p>
                        <button type="button" class="btn btn-compact btn-game btn-primary" data-cc-resume>Carry on</button>
                    </div>
                </div>
                <p class="cc-message" role="status" data-cc-message></p>
            </div>

            <div class="cc-controls">
                <dl class="cc-stats">
                    <div class="cc-stat">
                        <dt>Pairs</dt>
                        <dd data-cc-pairs>0/0</dd>
                    </div>
                    <div class="cc-stat">
                        <dt>Filled</dt>
                        <dd data-cc-filled>0%</dd>
                    </div>
                </dl>
                <div class="cc-tools">
                    <button type="button" class="cc-tool" data-cc-tool="undo" aria-keyshortcuts="Control+Z">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14L4 9l5-5 M4 9h10a6 6 0 0 1 0 12h-3"/></svg>
                        <span>Undo</span>
                    </button>
                    <button type="button" class="cc-tool" data-cc-tool="clear">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16 M10 11v6 M14 11v6 M6 7l1 13h10l1-13 M9 7V4h6v3"/></svg>
                        <span>Clear</span>
                    </button>
                    <button type="button" class="cc-tool" data-cc-tool="hint">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18h6 M10 21h4 M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/></svg>
                        <span>Hint</span>
                    </button>
                    <button type="button" class="cc-tool" data-cc-tool="letters" aria-pressed="false">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20L10 4l6 16 M6.5 14h7 M17 20v-6 M17 14a3 3 0 1 1 3 3"/></svg>
                        <span>Letters <b class="cc-tool-state" data-cc-letters-state>off</b></span>
                    </button>
                </div>
            </div>
        </div>

        <section class="card card-game cc-result" aria-labelledby="cc-result-title" data-cc-result hidden>
            <h2 id="cc-result-title">Solved!</h2>
            <p class="cc-result-text"><span data-cc-result-text></span> <a href="/games/color-connect/leaderboard" data-cc-result-board>See the leaderboard</a></p>
            <div class="casino-actions">
                <?php foreach (HBHUB_COLOR_CONNECT_LEVELS as $info): ?>
                    <button type="button" class="btn btn-compact btn-game <?= $info['key'] === 'medium' ? 'btn-primary' : 'btn-secondary' ?>" data-cc-new="<?= $info['key'] ?>">New <?= $info['name'] ?> game</button>
                <?php endforeach; ?>
            </div>
        </section>

        <section class="card card-game casino-rules" aria-labelledby="cc-rules-title">
            <h2 id="cc-rules-title">How to play</h2>
            <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/colorConnect/rules.php'; ?>
        </section>

        <dialog class="card games-dialog" data-cc-confirm aria-labelledby="cc-confirm-title">
            <form method="dialog">
                <h2 id="cc-confirm-title">Start a new game?</h2>
                <p data-cc-confirm-text>The game you're playing now will be gone.</p>
                <div class="casino-actions">
                    <button type="submit" class="btn btn-compact btn-game btn-primary" value="yes">New game</button>
                    <button type="submit" class="btn btn-compact btn-game btn-secondary" value="no">Keep playing</button>
                </div>
            </form>
        </dialog>
    </main>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/footer.php'; ?>
    <script src="/assets/js/colorConnect.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/js/colorConnect.js') ?>" defer></script>
</body>
</html>
