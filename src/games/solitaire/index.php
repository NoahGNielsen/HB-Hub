<?php
// Solitaire: the classic Klondike, draw one, as many times through the deck as you like. A normal Games page (side bar,
// back link, title and the rules under it from assets/php/games/solitaire/rules.php), built like Color Connect's. The
// whole game runs in the browser (assets/js/solitaire.js): nothing is sent to the server and there's no leaderboard.
// The script deals the cards into data-sol-table and keeps the game being played, and how many you've played and won
// and your best time, in localStorage (hbHubSolitaire).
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
    <link rel="stylesheet" href="/assets/css/solitaire.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/solitaire.css') ?>">
    <title>Solitaire - HB Hub</title>
    <meta name="robots" content="noindex">
    <meta name="description" content="Play Solitaire on the HB Hub: the classic Klondike card game">
</head>
<body>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/navPanel.php'; ?>
    <main class="casino games solitaire" data-sol>
        <a class="casino-back" href="/games/">&larr; Games</a>
        <div class="casino-title-row">
            <h1>Solitaire</h1>
        </div>
        <p class="casino-intro">
            The classic card game. Build the four piles up from Ace to King, one suit each, by moving cards between the
            seven columns in falling order and alternating colours.
        </p>

        <!-- What goes full screen (the Full screen button): the table, the stats and tools, and the result once won -->
        <div class="sol-play" data-sol-play>
            <div class="sol-main">
                <div class="sol-bar">
                    <span class="sol-bar-moves" data-sol-moves>0 moves</span>
                    <span class="sol-bar-time" role="timer" aria-label="Time" data-sol-time>0:00</span>
                    <button type="button" class="sol-pause" data-sol-pause aria-pressed="false">Pause</button>
                    <button type="button" class="sol-pause" data-sol-fullscreen aria-pressed="false">Full screen</button>
                </div>
                <div class="sol-table-wrap">
                    <div class="sol-table" data-sol-table aria-label="Solitaire table" role="group">
                        <div class="sol-top">
                            <div class="sol-pile sol-stock" data-sol-pile="stock"></div>
                            <div class="sol-pile sol-waste" data-sol-pile="waste"></div>
                            <div class="sol-pile sol-foundation" data-sol-pile="f0"></div>
                            <div class="sol-pile sol-foundation" data-sol-pile="f1"></div>
                            <div class="sol-pile sol-foundation" data-sol-pile="f2"></div>
                            <div class="sol-pile sol-foundation" data-sol-pile="f3"></div>
                        </div>
                        <div class="sol-tableau">
                            <?php for ($column = 0; $column < 7; $column++): ?>
                                <div class="sol-pile sol-column" data-sol-pile="t<?= $column ?>"></div>
                            <?php endfor; ?>
                        </div>
                    </div>
                    <div class="sol-cover" data-sol-cover hidden>
                        <p>Paused</p>
                        <button type="button" class="btn btn-compact btn-game btn-primary" data-sol-resume>Carry on</button>
                    </div>
                </div>
                <p class="sol-message" role="status" data-sol-message></p>
            </div>

            <div class="sol-controls">
                <dl class="sol-stats">
                    <div class="sol-stat">
                        <dt>Won</dt>
                        <dd data-sol-won>0/0</dd>
                    </div>
                    <div class="sol-stat">
                        <dt>Best time</dt>
                        <dd data-sol-best>-</dd>
                    </div>
                </dl>
                <div class="sol-tools">
                    <button type="button" class="sol-tool" data-sol-tool="new">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 0 1 13.7-5.6L20 9 M20 4v5h-5 M20 12a8 8 0 0 1-13.7 5.6L4 15 M4 20v-5h5"/></svg>
                        <span>New game</span>
                    </button>
                    <button type="button" class="sol-tool" data-sol-tool="undo" aria-keyshortcuts="Control+Z">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14L4 9l5-5 M4 9h10a6 6 0 0 1 0 12h-3"/></svg>
                        <span>Undo</span>
                    </button>
                    <button type="button" class="sol-tool" data-sol-tool="finish">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 13l4 4L19 7"/></svg>
                        <span>Finish</span>
                    </button>
                </div>
            </div>

            <section class="card card-game sol-result" aria-labelledby="sol-result-title" data-sol-result hidden>
                <h2 id="sol-result-title">You won!</h2>
                <p class="sol-result-text" data-sol-result-text></p>
                <div class="casino-actions">
                    <button type="button" class="btn btn-compact btn-game btn-primary" data-sol-tool="new">New game</button>
                </div>
            </section>
        </div>

        <section class="card card-game casino-rules" aria-labelledby="sol-rules-title">
            <h2 id="sol-rules-title">How to play</h2>
            <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/solitaire/rules.php'; ?>
        </section>

        <dialog class="card games-dialog" data-sol-confirm aria-labelledby="sol-confirm-title">
            <form method="dialog">
                <h2 id="sol-confirm-title">Start a new game?</h2>
                <p>The game you're playing now will be gone, and it counts as played but not won.</p>
                <div class="casino-actions">
                    <button type="submit" class="btn btn-compact btn-game btn-primary" value="yes">New game</button>
                    <button type="submit" class="btn btn-compact btn-game btn-secondary" value="no">Keep playing</button>
                </div>
            </form>
        </dialog>
    </main>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/footer.php'; ?>
    <script src="/assets/js/solitaire.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/js/solitaire.js') ?>" defer></script>
</body>
</html>
