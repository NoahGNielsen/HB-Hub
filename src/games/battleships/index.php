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
    <?php foreach (['casino', 'games', 'lobby'] as $style): ?>
        <link rel="stylesheet" href="/assets/css/<?= $style ?>.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . "/assets/css/$style.css") ?>">
    <?php endforeach; ?>
    <link rel="stylesheet" href="/assets/css/battleships.css?v=<?= hash_file('sha256', $_SERVER['DOCUMENT_ROOT'] . '/assets/css/battleships.css') ?>">
</head>
<body>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/navPanel.php'; ?>
    <main class="fleet-page">
        <div id="fleet-lobby" class="lobby lobby-battleships">
            <a class="lobby-back" href="/games/">&larr; Games</a>
            <header class="lobby-hero">
                <div class="lobby-hero-icon" aria-hidden="true">
                    <svg viewBox="0 0 64 64" fill="currentColor">
                        <path d="M7 33h50L46 46H17zM19 30V20h10V10h5v10h8l5 10z"/>
                        <path d="M8 51q6 6 12 0t12 0t12 0t12 0" fill="none" stroke="currentColor" stroke-width="4"/>
                        <path d="M24 25h5m5 0h5" stroke="#12637d" stroke-width="4"/>
                    </svg>
                </div>
                <div class="lobby-hero-text">
                    <h1>Battleships</h1>
                    <p class="lobby-tagline">Hide your fleet, read the sonar and sink all five enemy ships.</p>
                    <ul class="lobby-facts"><li>1–2 players</li><li>2D or 3D</li><li>One shot per turn</li></ul>
                </div>
                <?php if ($fleetAvailable): ?>
                    <div class="lobby-hero-actions">
                        <a class="btn btn-compact btn-ghost" href="/games/battleships/leaderboard">Leaderboard</a>
                        <a class="btn btn-compact btn-ghost" href="#rules">Rules</a>
                    </div>
                <?php endif; ?>
            </header>
            <?php if (!$fleetAvailable): ?>
                <p>Battleships is temporarily unavailable. Please try again later.</p>
            <?php else: ?>
            <p id="fleet-error" class="casino-error" role="alert"></p>
            <div class="lobby-body">
                <div class="lobby-side">
                    <section class="card lobby-panel">
                        <div class="lobby-panel-head"><h2>Join a game</h2></div>
                        <form class="lobby-form" id="fleet-join">
                            <label class="casino-label" for="fleet-code">Join code</label>
                            <div class="lobby-code">
                                <input id="fleet-code" class="input input-compact input-solid" name="code" maxlength="6" minlength="6" required
                                    autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="K7PX3M">
                                <button class="btn btn-compact btn-game btn-primary">Join</button>
                                <button class="btn btn-compact btn-game btn-secondary" value="watch">Watch</button>
                            </div>
                        </form>
                        <p class="lobby-hint lobby-form-note">The code works for both 2D and 3D games.</p>
                    </section>
                    <section class="card lobby-panel">
                        <div class="lobby-panel-head"><h2>Open a game</h2></div>
                        <form class="lobby-form" id="fleet-create">
                            <fieldset class="lobby-choices">
                                <legend class="casino-label">Board</legend>
                                <div class="fleet-boards">
                                    <label class="lobby-option">
                                        <input type="radio" name="view" value="2D" checked>
                                        <span class="lobby-option-text"><strong>2D</strong><span class="lobby-hint">10 × 10</span></span>
                                    </label>
                                    <label class="lobby-option">
                                        <input type="radio" name="view" value="3D">
                                        <span class="lobby-option-text"><strong>3D</strong><span class="lobby-hint">10 × 10 × 10</span></span>
                                    </label>
                                </div>
                            </fieldset>
                            <fieldset class="lobby-choices">
                                <legend class="casino-label">Who can join</legend>
                                <label class="lobby-option">
                                    <input type="radio" name="type" value="public" checked>
                                    <span class="lobby-option-text"><strong>Public</strong><span class="lobby-hint">Listed here, so anyone can join.</span></span>
                                </label>
                                <label class="lobby-option">
                                    <input type="radio" name="type" value="code">
                                    <span class="lobby-option-text"><strong>With the code</strong><span class="lobby-hint">Only people with your code can join.</span></span>
                                </label>
                            </fieldset>
                            <label class="lobby-option">
                                <input type="checkbox" name="spectators" checked>
                                <span class="lobby-option-text"><strong>Allow spectators</strong><span class="lobby-hint">Only hits and misses are visible.</span></span>
                            </label>
                            <button class="btn btn-compact btn-game btn-primary lobby-submit">Open game</button>
                        </form>
                    </section>
                </div>
                <div class="lobby-lists">
                    <section class="card lobby-panel lobby-list">
                        <div class="lobby-panel-head">
                            <h2>Public games</h2>
                            <span id="fleet-count" class="lobby-count"></span>
                            <span class="lobby-live"><span class="lobby-pulse" aria-hidden="true"></span>Live</span>
                        </div>
                        <ul class="lobby-rooms" id="fleet-rooms"></ul>
                        <p class="lobby-empty" id="fleet-empty">Loading…</p>
                    </section>
                    <section class="card lobby-panel lobby-list">
                        <div class="lobby-panel-head"><h2>Games to watch</h2><span class="lobby-count" id="fleet-watch-count"></span></div>
                        <ul class="lobby-rooms" id="fleet-watch"></ul>
                        <p class="lobby-empty" id="fleet-watch-empty">No public games to watch right now.</p>
                    </section>
                    <section class="card lobby-panel lobby-list" id="invites">
                        <div class="lobby-panel-head"><h2>Your invites</h2><span class="lobby-count" id="fleet-invites-count"></span></div>
                        <ul class="lobby-rooms" id="fleet-invites"></ul>
                        <p class="lobby-empty" id="fleet-invites-empty">Invitations from other players will appear here.</p>
                    </section>
                    <section class="card lobby-panel">
                        <div class="lobby-panel-head"><h2>Play against AI</h2></div>
                        <ul class="lobby-rooms">
                            <li class="lobby-room">
                                <div class="lobby-room-text"><strong class="lobby-room-name">2D Battleships</strong>
                                    <span class="lobby-hint">Search a single 10 × 10 board.</span></div>
                                <button class="btn btn-compact btn-game btn-primary" data-ai="2D">Play 2D</button>
                            </li>
                            <li class="lobby-room">
                                <div class="lobby-room-text"><strong class="lobby-room-name">3D Battleships</strong>
                                    <span class="lobby-hint">Search 10 layers and place ships across depths.</span></div>
                                <button class="btn btn-compact btn-game btn-primary" data-ai="3D">Play 3D</button>
                            </li>
                        </ul>
                    </section>
                </div>
            </div>
            <section class="card lobby-panel lobby-rules" id="rules">
                <div class="lobby-panel-head"><h2>Rules</h2></div>
                <ul class="casino-rule-list">
                    <li>Place five ships of lengths 5, 4, 3, 3 and 2. They may touch but cannot overlap.</li>
                    <li>Use the arrow or press <kbd>R</kbd> to rotate. In 3D, select a depth and use “Through layers” for vertical ships.</li>
                    <li>Confirm your fleet. When both players are ready, the host goes first.</li>
                    <li>Pick one square per turn. Orange marks a hit. A miss shows how many nearby squares contain ship sections, including previous hits.</li>
                    <li>Sonar checks up to 8 neighbours in 2D and 26 in 3D, including the layers above and below.</li>
                    <li>Sink all five ships to win. Leaving a game against another player concedes the match.</li>
                </ul>
            </section>
            <?php endif; ?>
        </div>
        <section id="fleet" class="casino games">
            <div id="fleet-game" hidden>
                <div class="fleet-status">
                    <button id="fleet-sound" type="button" aria-label="Sound" title="Sound" aria-pressed="true">
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M11 5 6 9H2v6h4l5 4V5z"/>
                            <path class="sound-on" d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>
                            <path class="sound-off" d="m22 9-6 6m0-6 6 6"/>
                        </svg>
                    </button>
                    <a class="casino-back" href="/games/">&larr; Games</a>
                    <h2 aria-live="polite"></h2>
                    <p id="fleet-log"></p>
                    <p id="fleet-shots" aria-live="polite"></p>
                    <p id="fleet-notice" role="alert"></p>
                    <div id="fleet-host" hidden>
                        <label><input id="fleet-spectators" type="checkbox"> Allow spectators</label>
                        <form id="fleet-invite">
                            <input class="input input-compact input-solid" aria-label="Player username" placeholder="Username" maxlength="35" autocomplete="off" required>
                            <button>Invite</button>
                        </form>
                    </div>
                </div>
                <div id="fleet-maps"></div>
                <div class="fleet-side">
                    <div id="fleet-setup">
                        <ul id="fleet-roster"></ul>
                        <div id="fleet-dock">
                            <button id="fleet-rotate" class="turn-arrow" aria-label="Rotate next ship" title="Rotate next ship (R)" aria-keyshortcuts="R">↻</button>
                            <div id="fleet-sample"></div>
                        </div>
                        <p id="fleet-guide"></p>
                        <div id="fleet-snap"></div>
                        <p>Hover over a ship and press <kbd>R</kbd> or use its arrow. In open water, <kbd>R</kbd> rotates the next ship.</p>
                        <button id="fleet-vertical" hidden>Through layers</button>
                        <button id="fleet-undo">Undo</button>
                        <button id="fleet-ready">Confirm fleet</button>
                    </div>
                    <div id="fleet-defense"></div>
                    <details>
                        <summary>Rules</summary>
                        <p id="fleet-rules"></p>
                        <p>In 3D, select a depth from 1 to 10 on each map. Use “Through layers” to place a vertical ship. Teal dots mark your ships, orange marks hits and blue marks misses.</p>
                        <p>On a miss, sonar counts nearby ship sections, including previous hits. It checks up to 8 neighbours in 2D and 26 in 3D, including diagonals one layer above and below.</p>
                    </details>
                    <button id="fleet-exit">Leave game</button>
                </div>
            </div>
            <dialog class="card games-dialog" id="fleet-result" aria-labelledby="fleet-result-title" aria-describedby="fleet-summary">
                <h2 id="fleet-result-title"></h2>
                <p id="fleet-summary"></p>
                <form method="dialog" class="games-dialog-actions">
                    <button>View board</button>
                    <button id="fleet-return">Back to lobby</button>
                </form>
            </dialog>
        </section>
    </main>
    <?php $hbHubShowSiteFooter = false; include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/footer.php'; ?>
    <?php if ($fleetAvailable): ?>
        <script src="/assets/js/battleships.js?v=<?= hash_file('sha256', $_SERVER['DOCUMENT_ROOT'] . '/assets/js/battleships.js') ?>" defer></script>
    <?php endif; ?>
</body>
</html>
