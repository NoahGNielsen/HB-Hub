<?php
// A game of Tetris Climb (?room=id). The page is only the frame: climbGame.js plays the user's own well, draws the tower
// and the others' wells, and talks to /games/tetris/climb/play. Only for the game the user is in - anyone else is sent to
// the lobby, where games are joined.
// With ?watch=code it's the game in spectator mode (assets/php/games/spectators.php): the same page with data-watch on
// <main> (the code), for as long as its host lets people watch and the user isn't in a game of Tetris Climb themselves.
// The well, the side pieces and the buttons for phones look like Tetris's (blockfall.css); the rest is climb.css.
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/session.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/access.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/climb/room.php';
hbHubGamesPage($hbHubUser); // blocked in settings, or not open yet

$db = hbHubDatabase();
$userId = (int) $hbHubUser['userId'];

$seat = hbHubClimbUserSeat($db, $userId);
$isWatching = isset($_GET['watch']);
if ($isWatching) {
    $room = hbHubClimbWatchedRoom($db, $_GET['watch']);
    if ($room !== null && $seat !== null && $seat['roomId'] === $room['roomId']) {
        header('Location: /games/tetris/climb/game?room=' . $room['roomId'], true, 302);
        exit;
    }
    if ($room === null || $seat !== null) {
        hbHubGamesWatchRefused('/games/tetris/climb/', $room !== null ? 'seated' : 'gone');
    }
} else {
    $room = $seat !== null && ($_GET['room'] ?? null) === (string) $seat['roomId'] ? hbHubClimbRoom($db, $seat['roomId']) : null;
    if ($room === null) {
        header('Location: /games/tetris/climb/', true, 302);
        exit;
    }
}

// The buttons for phones, as on the Tetris page: input letter => [label, what it does]
$climbPad = [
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
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/header.php'; ?>
    <link rel="stylesheet" href="/assets/css/casino.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/casino.css') ?>">
    <link rel="stylesheet" href="/assets/css/games.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/games.css') ?>">
    <link rel="stylesheet" href="/assets/css/blockfall.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/blockfall.css') ?>">
    <link rel="stylesheet" href="/assets/css/climb.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/climb.css') ?>">
    <title><?= htmlspecialchars($room['roomName']) ?> - Tetris Climb - HB Hub</title>
    <meta name="robots" content="noindex">
    <meta name="description" content="A game of Tetris Climb on the HB Hub">
</head>
<body>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/navPanel.php'; ?>
    <main class="casino games climb" data-climb data-room="<?= $room['roomId'] ?>"<?= $isWatching ? ' data-watch="' . htmlspecialchars($room['roomCode']) . '"' : '' ?>>
        <div class="climb-header">
            <div>
                <h1 class="climb-title"><?= htmlspecialchars($room['roomName']) ?></h1>
                <p class="climb-meta">Tetris Climb &middot; <?= HBHUB_CLIMB_ROOM_TYPE_NAMES[$room['roomType']] ?? 'Game' ?> &middot; <span data-climb-minutes><?= $room['state']['settings']['minutes'] ?></span> min<?php
                    include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/spectatorNote.php'; ?></p>
            </div>
            <div class="climb-header-actions">
                <button type="button" class="climb-code" data-climb-code="<?= htmlspecialchars($room['roomCode']) ?>"
                        aria-label="Join code <?= htmlspecialchars(implode(' ', str_split($room['roomCode']))) ?>, copy it">
                    <span class="climb-code-label" data-climb-code-label aria-live="polite">Code</span>
                    <strong><?= htmlspecialchars($room['roomCode']) ?></strong>
                </button>
                <button type="button" class="btn btn-compact btn-game btn-secondary btn-icon" aria-label="Game settings" title="Game settings"
                        aria-haspopup="dialog" data-climb-settings>
                    <?= hbHubIcon('sliders', '', 20) ?>
                </button>
                <button type="button" class="btn btn-compact btn-game btn-secondary btn-icon" aria-label="<?= $isWatching ? 'Stop watching' : 'Leave game' ?>"
                        title="<?= $isWatching ? 'Stop watching' : 'Leave game' ?>" data-climb-leave>
                    <?= hbHubIcon('logout', '', 20) ?>
                </button>
            </div>
        </div>

        <p class="blockfall-note" role="alert" data-climb-message hidden></p>

        <div class="climb-layout">
            <section class="blockfall-frame climb-frame" aria-label="The game">
                <div class="blockfall-bar climb-bar">
                    <span class="climb-height"><span data-climb-height>0.0</span> m</span>
                    <span class="climb-floor">
                        <span data-climb-floor>Ground floor</span>
                        <progress class="climb-progress" max="1" value="0" aria-label="To the next checkpoint" data-climb-progress></progress>
                        <span class="climb-next-floor" data-climb-next-floor></span>
                    </span>
                    <span class="blockfall-bar-gap"></span>
                    <span class="blockfall-stat"><span class="blockfall-stat-name">Combo</span> <span data-climb-combo>0</span></span>
                    <span class="blockfall-stat"><span class="blockfall-stat-name">Sent</span> <span data-climb-sent>0</span></span>
                    <span class="blockfall-stat"><span class="blockfall-stat-name">Blocked</span> <span data-climb-blocked>0</span></span>
                    <span class="blockfall-stat"><span class="blockfall-stat-name">Time</span> <span data-climb-time>0:00</span></span>
                </div>
                <p class="climb-records" data-climb-records></p>
                <div class="blockfall-field climb-field">
                    <div class="climb-tower"><canvas role="img" aria-label="The tower, with how high everyone is" data-climb-tower></canvas></div>
                    <div class="blockfall-side climb-hold-side">
                        <p class="blockfall-side-name">Hold</p>
                        <canvas class="blockfall-hold" role="img" aria-label="The piece on hold" data-climb-hold></canvas>
                    </div>
                    <div class="climb-well-wrap">
                        <div class="climb-gauge"><canvas role="img" aria-label="Rubble on its way to you" data-climb-gauge></canvas></div>
                        <div class="blockfall-well" data-climb-well>
                            <canvas role="img" aria-label="The well" data-climb-canvas></canvas>
                            <p class="blockfall-callout" aria-hidden="true" data-climb-callout></p>
                            <div class="blockfall-cover" data-climb-cover>
                                <p class="blockfall-cover-title" data-climb-cover-title>Loading&hellip;</p>
                                <p class="blockfall-cover-text" role="status" data-climb-cover-text></p>
                                <button type="button" class="btn btn-compact btn-game btn-primary" data-climb-start hidden>Start</button>
                            </div>
                        </div>
                    </div>
                    <div class="blockfall-side climb-next-side">
                        <p class="blockfall-side-name">Next</p>
                        <canvas class="blockfall-next" role="img" aria-label="The next three pieces" data-climb-next></canvas>
                    </div>
                </div>
                <ul class="climb-incoming" aria-label="Rubble on its way to you" data-climb-incoming></ul>
                <?php if (!$isWatching): ?>
                    <div class="blockfall-pad" data-climb-pad>
                        <?php foreach ($climbPad as $letter => [$label, $name]): ?>
                            <button type="button" class="blockfall-key" data-blockfall-key="<?= htmlspecialchars($letter) ?>" aria-label="<?= $name ?>"><?= $label ?></button>
                        <?php endforeach; ?>
                    </div>
                <?php endif; ?>
            </section>

            <div class="climb-side">
                <section class="card card-panel" aria-labelledby="climb-players-title">
                    <h2 class="climb-panel-title" id="climb-players-title" data-climb-players-title>Players</h2>
                    <ol class="climb-players" data-climb-players></ol>
                    <div class="climb-bots" data-climb-bots hidden>
                        <span class="casino-label">Add a bot</span>
                        <?php foreach (HBHUB_CLIMB_BOTS as $level => $bot): ?>
                            <button type="button" class="btn btn-compact btn-game btn-secondary" data-climb-add-bot="<?= $level ?>"><?= $bot['name'] ?></button>
                        <?php endforeach; ?>
                        <p class="climb-hint">A round with a bot is practice, and doesn't count for the records or the leaderboard.</p>
                    </div>
                </section>
                <section class="card card-panel" aria-labelledby="climb-feed-title">
                    <h2 class="climb-panel-title" id="climb-feed-title">What happened</h2>
                    <ol class="climb-feed" aria-live="off" data-climb-feed></ol>
                    <p class="climb-hint" data-climb-feed-empty>Nothing yet.</p>
                </section>
                <details class="card card-panel">
                    <summary class="climb-panel-title">Rules</summary>
                    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/climb/rules.php'; ?>
                </details>
            </div>
        </div>
        <p class="games-visually-hidden" role="status" data-climb-status></p>

        <dialog class="card games-dialog" aria-labelledby="climb-settings-title" data-climb-settings-dialog>
            <form method="dialog" data-climb-settings-form>
                <h2 id="climb-settings-title">Game settings</h2>
                <p class="climb-hint" data-climb-settings-text></p>
                <fieldset class="casino-choices" data-climb-minutes-field>
                    <legend class="casino-label">Length of a round</legend>
                    <?php foreach (HBHUB_CLIMB_MINUTE_CHOICES as $minutes): ?>
                        <label class="casino-choice">
                            <input type="radio" name="minutes" value="<?= $minutes ?>">
                            <span><strong><?= $minutes ?> minutes<?= $minutes === HBHUB_CLIMB_DEFAULT_SETTINGS['minutes'] ? ' (default)' : '' ?></strong></span>
                        </label>
                    <?php endforeach; ?>
                </fieldset>
                <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/spectatorSetting.php'; ?>
                <div class="games-dialog-actions">
                    <button type="submit" class="btn btn-compact btn-game btn-primary">Done</button>
                </div>
            </form>
        </dialog>

        <dialog class="card games-dialog" aria-labelledby="climb-leave-title" data-climb-leave-dialog>
            <h2 id="climb-leave-title">Leave the round?</h2>
            <p>You're still climbing. If you leave now, you come after everyone who stays.</p>
            <div class="games-dialog-actions">
                <button type="button" class="btn btn-compact btn-game btn-secondary" data-climb-leave-cancel>Stay</button>
                <button type="button" class="btn btn-compact btn-game btn-primary" data-climb-leave-confirm>Leave</button>
            </div>
        </dialog>
    </main>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/footer.php'; ?>
    <script src="/assets/js/climbRules.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/js/climbRules.js') ?>" defer></script>
    <script src="/assets/js/climbGame.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/js/climbGame.js') ?>" defer></script>
</body>
</html>
