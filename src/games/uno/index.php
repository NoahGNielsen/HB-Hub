<?php
// The UNO lobby: the user's game, join a game by its code, open a game, the user's invites and the public games
// (both kept up to date by unoLobby.js), and the rules. A user is in one UNO game at a time.
// The forms post here (action): joinCode (code), join (room - from the lists), create (name, type) and leave. Joining
// or opening a game goes straight to it, where the host picks the turn timer and house rules in the game's settings.
// Spectator mode (assets/php/games/spectators.php): joinCode with "watch" (the Watch button) watches the game instead,
// and the games to watch are listed too (lobbyWatch.php). ?watch= says why the user was sent back from watching.
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/session.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/access.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/uno/room.php';
hbHubGamesPage($hbHubUser); // blocked in settings, or not open yet

$db = hbHubDatabase();
$userId = (int) $hbHubUser['userId'];

const LOBBY_CREATE_TYPES = [ // what the "Who can join" choices make
    'public' => HBHUB_UNO_ROOM_PUBLIC,
    'code' => HBHUB_UNO_ROOM_CODE,
];

function lobbyGoToGame(int $roomId): never
{
    header('Location: /games/uno/game?room=' . $roomId, true, 303);
    exit;
}

$lobbyErrors = array_filter(['list' => hbHubGamesWatchNotice($_GET['watch'] ?? null)]); // sent back from watching
$lobbyValues = ['name' => '', 'type' => 'public', 'code' => ''];
$lobbyWatchUrl = '/games/uno/game'; // for lobbyWatch.php
$action = $_SERVER['REQUEST_METHOD'] === 'POST' ? ($_POST['action'] ?? null) : null; // only from the site itself (session.php)

if ($action === 'create') {
    $seat = hbHubUnoUserSeat($db, $userId);
    if ($seat !== null) {
        lobbyGoToGame($seat['roomId']);
    }

    $lobbyValues['name'] = is_string($_POST['name'] ?? null) ? $_POST['name'] : '';
    $lobbyValues['type'] = $_POST['type'] ?? null;

    if (!is_string($lobbyValues['type']) || !isset(LOBBY_CREATE_TYPES[$lobbyValues['type']])) {
        $lobbyErrors['create'] = 'Choose who can join the game.';
    } else {
        try {
            lobbyGoToGame(hbHubUnoCreateRoom($db, $userId, $hbHubUser['userName'],
                hbHubUnoRoomName($lobbyValues['name'], $hbHubUser['userName']), LOBBY_CREATE_TYPES[$lobbyValues['type']]));
        } catch (PDOException $e) {
            $seat = hbHubUnoUserSeat($db, $userId); // joined a game in another tab meanwhile
            if ($seat !== null) {
                lobbyGoToGame($seat['roomId']);
            }
            error_log('UNO: could not open a game: ' . $e->getMessage());
            $lobbyErrors['create'] = 'Something went wrong opening a game. Please try again.';
        }
    }
}

if ($action === 'join') {
    $roomId = $_POST['room'] ?? null;
    $error = is_string($roomId) && ctype_digit($roomId) && strlen($roomId) <= 10
        ? hbHubUnoJoin($db, $userId, $hbHubUser['userName'], (int) $roomId, false)
        : 'That game isn\'t there anymore.';
    if ($error === null) {
        lobbyGoToGame((int) $roomId);
    }
    $lobbyErrors['list'] = $error;
}

if ($action === 'joinCode') {
    $lobbyValues['code'] = is_string($_POST['code'] ?? null) ? mb_substr($_POST['code'], 0, 16) : '';
    $code = hbHubUnoCleanCode($lobbyValues['code']);
    $roomId = $code !== null ? hbHubUnoRoomIdByCode($db, $code) : null;
    $isWatch = isset($_POST['watch']); // the Watch button
    if ($isWatch && $roomId !== null && hbHubUnoWatchedRoom($db, $code) !== null) {
        header('Location: /games/uno/game?watch=' . $code, true, 303); // the game page checks the rest
        exit;
    }
    if ($code === null) {
        $lobbyErrors['code'] = 'A code is 6 letters and numbers, like K7PX3M.';
    } elseif ($roomId === null) {
        $lobbyErrors['code'] = 'There\'s no game with that code. It may have ended.';
    } elseif ($isWatch) {
        $lobbyErrors['code'] = 'That game can\'t be watched: its host hasn\'t turned on spectator mode.';
    } else {
        $error = hbHubUnoJoin($db, $userId, $hbHubUser['userName'], $roomId, true);
        if ($error === null) {
            lobbyGoToGame($roomId);
        }
        $lobbyErrors['code'] = $error;
    }
}

if ($action === 'leave') {
    hbHubUnoLeave($db, $userId);
    header('Location: /games/uno/', true, 303);
    exit;
}

hbHubUnoSweep($db); // games everyone has closed, so they don't show
$lobbySeat = hbHubUnoUserSeat($db, $userId);
$lobbyRoom = $lobbySeat !== null ? hbHubUnoRoom($db, $lobbySeat['roomId']) : null;
// Leaving counts as a loss while the game is being played, unless the host has paused it (results.php)
$lobbyIsPlaying = $lobbyRoom !== null && $lobbyRoom['state']['phase'] === 'playing' && $lobbyRoom['state']['game']['pausedSince'] === null;
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/header.php'; ?>
    <link rel="stylesheet" href="/assets/css/casino.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/casino.css') ?>">
    <link rel="stylesheet" href="/assets/css/games.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/games.css') ?>">
    <link rel="stylesheet" href="/assets/css/lobby.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/lobby.css') ?>">
    <title>UNO - HB Hub</title>
    <meta name="robots" content="noindex">
    <meta name="description" content="Play UNO with up to 6 friends on the HB Hub">
</head>
<body>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/navPanel.php'; ?>
    <main class="lobby lobby-uno" data-uno-lobby data-seated="<?= $lobbyRoom !== null ? '1' : '0' ?>">
        <a class="lobby-back" href="/games/"><?= hbHubIcon('arrow-left') ?> Games</a>
        <header class="lobby-hero">
            <div class="lobby-hero-icon">
                <!-- Two cards, fanned -->
                <svg viewBox="0 0 64 64" aria-hidden="true">
                    <rect x="9" y="11" width="28" height="42" rx="5" fill="#fff" transform="rotate(-12 23 32)"/>
                    <rect x="12" y="14" width="22" height="36" rx="3" fill="#1c6dd0" transform="rotate(-12 23 32)"/>
                    <rect x="27" y="11" width="28" height="42" rx="5" fill="#fff" transform="rotate(10 41 32)"/>
                    <rect x="30" y="14" width="22" height="36" rx="3" fill="#e5322d" transform="rotate(10 41 32)"/>
                    <ellipse cx="41" cy="32" rx="7" ry="12" fill="#fff" transform="rotate(35 41 32)"/>
                </svg>
            </div>
            <div class="lobby-hero-text">
                <h1>UNO</h1>
                <p class="lobby-tagline">The card game: match the colour or the number, and be the first to get rid of all your cards.</p>
                <ul class="lobby-facts">
                    <li><?= HBHUB_UNO_MIN_PLAYERS ?>-<?= HBHUB_UNO_MAX_PLAYERS ?> players</li>
                    <li><?= implode(', ', array_slice(HBHUB_UNO_TURN_CHOICES, 0, -1)) ?> or <?= HBHUB_UNO_TURN_CHOICES[array_key_last(HBHUB_UNO_TURN_CHOICES)] ?> second turns</li>
                    <li>House rules</li>
                </ul>
            </div>
            <div class="lobby-hero-actions">
                <a class="btn btn-compact btn-ghost" href="/games/uno/leaderboard">Leaderboard</a>
                <a class="btn btn-compact btn-ghost" href="#rules">Rules</a>
            </div>
        </header>

        <div class="lobby-notes">
            <?php if (isset($lobbyErrors['list'])): ?>
                <p class="casino-alert" role="alert"><?= htmlspecialchars($lobbyErrors['list']) ?></p>
            <?php endif; ?>
        </div>

        <?php if ($lobbyRoom !== null): ?>
            <section class="card lobby-panel lobby-current" aria-labelledby="lobby-yours-title">
                <div class="lobby-current-text">
                    <span class="lobby-pulse" aria-hidden="true"></span>
                    <div>
                        <h2 id="lobby-yours-title">Your game</h2>
                        <p class="lobby-hint">
                            You're in <strong class="lobby-current-name"><?= htmlspecialchars($lobbyRoom['roomName']) ?></strong>. You can be in one UNO game at a time.
                            <?php if ($lobbyIsPlaying): ?>Leaving it while it's being played counts as a loss.<?php endif; ?>
                        </p>
                    </div>
                </div>
                <div class="lobby-actions">
                    <a class="btn btn-compact btn-game btn-primary" href="/games/uno/game?room=<?= $lobbyRoom['roomId'] ?>">Back to your game</a>
                    <form method="post"<?= $lobbyIsPlaying ? ' data-uno-leave-form' : '' ?>>
                        <input type="hidden" name="action" value="leave">
                        <button type="submit" class="btn btn-compact btn-game btn-secondary">Leave it</button>
                    </form>
                </div>
            </section>
        <?php endif; ?>

        <div class="lobby-body">
            <div class="lobby-side">
                <section class="card lobby-panel" aria-labelledby="lobby-join-title">
                    <div class="lobby-panel-head">
                        <h2 id="lobby-join-title">Join a game</h2>
                    </div>
                    <fieldset class="lobby-fieldset"<?= $lobbyRoom !== null ? ' disabled' : '' ?>>
                        <form method="post" class="lobby-form">
                            <input type="hidden" name="action" value="joinCode">
                            <label class="casino-label" for="lobby-code">Join code</label>
                            <div class="lobby-code">
                                <input type="text" id="lobby-code" name="code" class="input input-compact input-solid" maxlength="16" required
                                       autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="K7PX3M"
                                       value="<?= htmlspecialchars($lobbyValues['code']) ?>"<?= isset($lobbyErrors['code']) ? ' aria-describedby="lobby-code-error"' : '' ?>>
                                <button type="submit" class="btn btn-compact btn-game btn-primary">Join</button>
                                <button type="submit" class="btn btn-compact btn-game btn-secondary" name="watch" value="1">Watch</button>
                            </div>
                            <?php if (isset($lobbyErrors['code'])): ?>
                                <p class="casino-error" id="lobby-code-error" role="alert"><?= htmlspecialchars($lobbyErrors['code']) ?></p>
                            <?php endif; ?>
                        </form>
                        <p class="lobby-hint lobby-form-note">Or pick a public game or one of your invites. Watch looks on without playing, if the game's host lets people.</p>
                    </fieldset>
                </section>

                <section class="card lobby-panel" id="open" aria-labelledby="lobby-create-title">
                    <div class="lobby-panel-head">
                        <h2 id="lobby-create-title">Open a game</h2>
                    </div>
                    <fieldset class="lobby-fieldset"<?= $lobbyRoom !== null ? ' disabled' : '' ?>>
                        <form method="post" class="lobby-form">
                            <input type="hidden" name="action" value="create">
                            <label class="casino-label" for="lobby-name">Name <span class="casino-optional">(optional)</span></label>
                            <input type="text" id="lobby-name" name="name" class="input input-compact input-solid" maxlength="<?= HBHUB_UNO_ROOM_NAME_MAX ?>"
                                   placeholder="<?= htmlspecialchars(hbHubUnoRoomName(null, $hbHubUser['userName'])) ?>"
                                   value="<?= htmlspecialchars($lobbyValues['name']) ?>">

                            <fieldset class="lobby-choices">
                                <legend class="casino-label">Who can join</legend>
                                <?php foreach ([
                                    'public' => ['Public', 'Listed here, so anyone can join.'],
                                    'code' => ['With the code', 'Not listed. Anyone you give the code to can join.'],
                                ] as $value => [$label, $hint]): ?>
                                    <label class="lobby-option">
                                        <input type="radio" name="type" value="<?= $value ?>"<?= $lobbyValues['type'] === $value ? ' checked' : '' ?>>
                                        <span class="lobby-option-text"><strong><?= $label ?></strong> <span class="lobby-hint"><?= $hint ?></span></span>
                                    </label>
                                <?php endforeach; ?>
                            </fieldset>

                            <p class="lobby-hint lobby-form-note">You pick the turn timer and the house rules in the game's settings, and start the game once someone has joined.</p>
                            <button type="submit" class="btn btn-compact btn-game btn-primary lobby-submit">Open game</button>
                            <?php if (isset($lobbyErrors['create'])): ?>
                                <p class="casino-error" role="alert"><?= htmlspecialchars($lobbyErrors['create']) ?></p>
                            <?php endif; ?>
                        </form>
                    </fieldset>
                </section>
            </div>

            <div class="lobby-lists">
                <section class="card lobby-panel lobby-list lobby-invites is-empty" id="invites" aria-labelledby="lobby-invites-title">
                    <div class="lobby-panel-head">
                        <h2 id="lobby-invites-title">Your invites</h2>
                        <span class="lobby-count" data-uno-invites-count></span>
                    </div>
                    <ul class="lobby-rooms" data-uno-invites></ul>
                    <p class="lobby-empty" data-uno-invites-empty>Loading…</p>
                </section>

                <section class="card lobby-panel lobby-list" aria-labelledby="lobby-rooms-title">
                    <div class="lobby-panel-head">
                        <h2 id="lobby-rooms-title">Public games</h2>
                        <span class="lobby-count" data-uno-rooms-count></span>
                        <span class="lobby-live" title="This list keeps itself up to date"><span class="lobby-pulse" aria-hidden="true"></span>Live</span>
                    </div>
                    <ul class="lobby-rooms" data-uno-rooms></ul>
                    <p class="lobby-empty" data-uno-rooms-empty>Loading…</p>
                </section>

                <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/lobbyWatch.php'; ?>
            </div>
        </div>

        <section class="card lobby-panel lobby-rules" id="rules" aria-labelledby="lobby-rules-title">
            <div class="lobby-panel-head">
                <h2 id="lobby-rules-title">Rules</h2>
            </div>
            <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/uno/rules.php'; ?>
        </section>

        <dialog class="card games-dialog" aria-labelledby="lobby-leave-title" data-uno-leave-dialog>
            <h2 id="lobby-leave-title">Leave your game?</h2>
            <p>It's being played, so leaving counts as a loss. The others play on without you.</p>
            <div class="games-dialog-actions">
                <button type="button" class="btn btn-compact btn-game btn-secondary" data-uno-leave-cancel>Stay</button>
                <button type="button" class="btn btn-compact btn-game btn-primary" data-uno-leave-confirm>Leave</button>
            </div>
        </dialog>
    </main>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/footer.php'; ?>
    <script src="/assets/js/lobbyWatch.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/js/lobbyWatch.js') ?>" defer></script>
    <script src="/assets/js/unoLobby.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/js/unoLobby.js') ?>" defer></script>
</body>
</html>
