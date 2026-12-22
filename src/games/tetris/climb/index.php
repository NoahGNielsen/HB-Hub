<?php
// The Tetris Climb lobby: the user's game, join a game by its code, open a game, the public games (kept up to date by
// climbLobby.js), and the rules. A user is in one Tetris Climb game at a time.
// The forms post here (action): joinCode (code), join (room - from the list), create (name, type) and leave. Joining
// or opening a game goes straight to it, where the host picks how long a round is and can add bots.
// Spectator mode (assets/php/games/spectators.php): joinCode with "watch" (the Watch button) watches the game instead,
// and the games to watch are listed too (lobbyWatch.php). ?watch= says why the user was sent back from watching.
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/session.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/access.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/climb/room.php';
hbHubGamesPage($hbHubUser); // blocked in settings, or not open yet

$db = hbHubDatabase();
$userId = (int) $hbHubUser['userId'];

const LOBBY_CREATE_TYPES = [ // what the "Who can join" choices make
    'public' => HBHUB_CLIMB_ROOM_PUBLIC,
    'code' => HBHUB_CLIMB_ROOM_CODE,
];

function lobbyGoToGame(int $roomId): never
{
    header('Location: /games/tetris/climb/game?room=' . $roomId, true, 303);
    exit;
}

$lobbyErrors = array_filter(['list' => hbHubGamesWatchNotice($_GET['watch'] ?? null)]); // sent back from watching
$lobbyWatchUrl = '/games/tetris/climb/game'; // for lobbyWatch.php
$lobbyValues = ['name' => '', 'type' => 'public', 'code' => ''];
$action = $_SERVER['REQUEST_METHOD'] === 'POST' ? ($_POST['action'] ?? null) : null; // only from the site itself (session.php)

if ($action === 'create') {
    $seat = hbHubClimbUserSeat($db, $userId);
    if ($seat !== null) {
        lobbyGoToGame($seat['roomId']);
    }

    $lobbyValues['name'] = is_string($_POST['name'] ?? null) ? $_POST['name'] : '';
    $lobbyValues['type'] = $_POST['type'] ?? null;

    if (!is_string($lobbyValues['type']) || !isset(LOBBY_CREATE_TYPES[$lobbyValues['type']])) {
        $lobbyErrors['create'] = 'Choose who can join the game.';
    } else {
        try {
            lobbyGoToGame(hbHubClimbCreateRoom($db, $userId, $hbHubUser['userName'],
                hbHubClimbRoomName($lobbyValues['name'], $hbHubUser['userName']), LOBBY_CREATE_TYPES[$lobbyValues['type']]));
        } catch (PDOException $e) {
            $seat = hbHubClimbUserSeat($db, $userId); // joined a game in another tab meanwhile
            if ($seat !== null) {
                lobbyGoToGame($seat['roomId']);
            }
            error_log('Tetris Climb: could not open a game: ' . $e->getMessage());
            $lobbyErrors['create'] = 'Something went wrong opening a game. Please try again.';
        }
    }
}

if ($action === 'join') {
    $roomId = $_POST['room'] ?? null;
    $error = is_string($roomId) && ctype_digit($roomId) && strlen($roomId) <= 10
        ? hbHubClimbJoin($db, $userId, $hbHubUser['userName'], (int) $roomId, false)
        : 'That game isn\'t there anymore.';
    if ($error === null) {
        lobbyGoToGame((int) $roomId);
    }
    $lobbyErrors['list'] = $error;
}

if ($action === 'joinCode') {
    $lobbyValues['code'] = is_string($_POST['code'] ?? null) ? mb_substr($_POST['code'], 0, 16) : '';
    $code = hbHubClimbCleanCode($lobbyValues['code']);
    $roomId = $code !== null ? hbHubClimbRoomIdByCode($db, $code) : null;
    $isWatch = isset($_POST['watch']); // the Watch button
    if ($isWatch && $roomId !== null && hbHubClimbWatchedRoom($db, $code) !== null) {
        header('Location: /games/tetris/climb/game?watch=' . $code, true, 303); // the game page checks the rest
        exit;
    }
    if ($code === null) {
        $lobbyErrors['code'] = 'A code is 6 letters and numbers, like K7PX3M.';
    } elseif ($roomId === null) {
        $lobbyErrors['code'] = 'There\'s no game with that code. It may have ended.';
    } elseif ($isWatch) {
        $lobbyErrors['code'] = 'That game can\'t be watched: its host hasn\'t turned on spectator mode.';
    } else {
        $error = hbHubClimbJoin($db, $userId, $hbHubUser['userName'], $roomId, true);
        if ($error === null) {
            lobbyGoToGame($roomId);
        }
        $lobbyErrors['code'] = $error;
    }
}

if ($action === 'leave') {
    hbHubClimbLeave($db, $userId);
    header('Location: /games/tetris/climb/', true, 303);
    exit;
}

hbHubClimbSweep($db); // games everyone has closed, so they don't show
$lobbySeat = hbHubClimbUserSeat($db, $userId);
$lobbyRoom = $lobbySeat !== null ? hbHubClimbRoom($db, $lobbySeat['roomId']) : null;
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/header.php'; ?>
    <link rel="stylesheet" href="/assets/css/casino.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/casino.css') ?>">
    <link rel="stylesheet" href="/assets/css/games.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/games.css') ?>">
    <link rel="stylesheet" href="/assets/css/lobby.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/lobby.css') ?>">
    <title>Tetris Climb - HB Hub</title>
    <meta name="robots" content="noindex">
    <meta name="description" content="Climb as high as you can in multiplayer Tetris on the HB Hub">
</head>
<body>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/navPanel.php'; ?>
    <main class="lobby lobby-climb" data-climb-lobby data-seated="<?= $lobbyRoom !== null ? '1' : '0' ?>">
        <a class="lobby-back" href="/games/"><?= hbHubIcon('arrow-left') ?> Games</a>
        <header class="lobby-hero">
            <div class="lobby-hero-icon">
                <!-- A tower of blocks with a flag on top, and rubble falling past it -->
                <svg viewBox="0 0 64 64" aria-hidden="true">
                    <path d="M31 4v14" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>
                    <path d="M32 4l14 5-14 5z" fill="#ffd166"/>
                    <rect x="25" y="18" width="12" height="12" rx="3" fill="#06d6a0"/>
                    <rect x="19" y="31" width="12" height="12" rx="3" fill="#ff6b6b"/>
                    <rect x="32" y="31" width="12" height="12" rx="3" fill="#4ea8de"/>
                    <rect x="12" y="44" width="12" height="12" rx="3" fill="#9b5de5"/>
                    <rect x="25" y="44" width="12" height="12" rx="3" fill="#ffd166"/>
                    <rect x="38" y="44" width="12" height="12" rx="3" fill="#ff9f1c"/>
                    <rect x="50" y="18" width="9" height="9" rx="2" fill="#c3c6d4" transform="rotate(18 54 22)"/>
                </svg>
            </div>
            <div class="lobby-hero-text">
                <h1>Tetris Climb</h1>
                <p class="lobby-tagline">Clear lines to climb as high as you can, and send rubble to pull everyone else down.</p>
                <ul class="lobby-facts">
                    <li><?= HBHUB_CLIMB_MIN_PLAYERS ?>-<?= HBHUB_CLIMB_MAX_PLAYERS ?> players</li>
                    <li><?= implode(', ', array_slice(HBHUB_CLIMB_MINUTE_CHOICES, 0, -1)) ?> or <?= HBHUB_CLIMB_MINUTE_CHOICES[array_key_last(HBHUB_CLIMB_MINUTE_CHOICES)] ?> minute rounds</li>
                    <li>Bots to practise against</li>
                    <li>Beta</li>
                </ul>
            </div>
            <div class="lobby-hero-actions">
                <a class="btn btn-compact btn-ghost" href="/games/tetris/climb/leaderboard">Leaderboard</a>
                <a class="btn btn-compact btn-ghost" href="/games/tetris/">Play alone</a>
                <a class="btn btn-compact btn-ghost" href="#rules">Rules</a>
            </div>
        </header>

        <div class="lobby-notes">
            <p class="casino-alert games-notice games-beta">Tetris Climb is new and in beta, so things might break or change. If something goes wrong, tell us with the Feedback button in the side bar.</p>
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
                            You're in <strong class="lobby-current-name"><?= htmlspecialchars($lobbyRoom['roomName']) ?></strong>. You can be in one Tetris Climb game at a time.
                        </p>
                    </div>
                </div>
                <div class="lobby-actions">
                    <a class="btn btn-compact btn-game btn-primary" href="/games/tetris/climb/game?room=<?= $lobbyRoom['roomId'] ?>">Back to your game</a>
                    <form method="post">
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
                        <p class="lobby-hint lobby-form-note">Or pick one of the public games. Watch looks on without playing, if the game's host lets people.</p>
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
                            <input type="text" id="lobby-name" name="name" class="input input-compact input-solid" maxlength="<?= HBHUB_CLIMB_ROOM_NAME_MAX ?>"
                                   placeholder="<?= htmlspecialchars(hbHubClimbRoomName(null, $hbHubUser['userName'])) ?>"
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

                            <p class="lobby-hint lobby-form-note">You pick how long a round is in the game, and start it once someone has joined, or with a bot.</p>
                            <button type="submit" class="btn btn-compact btn-game btn-primary lobby-submit">Open game</button>
                            <?php if (isset($lobbyErrors['create'])): ?>
                                <p class="casino-error" role="alert"><?= htmlspecialchars($lobbyErrors['create']) ?></p>
                            <?php endif; ?>
                        </form>
                    </fieldset>
                </section>
            </div>

            <div class="lobby-lists">
                <section class="card lobby-panel lobby-list" aria-labelledby="lobby-rooms-title">
                    <div class="lobby-panel-head">
                        <h2 id="lobby-rooms-title">Public games</h2>
                        <span class="lobby-count" data-climb-rooms-count></span>
                        <span class="lobby-live" title="This list keeps itself up to date"><span class="lobby-pulse" aria-hidden="true"></span>Live</span>
                    </div>
                    <ul class="lobby-rooms" data-climb-rooms></ul>
                    <p class="lobby-empty" data-climb-rooms-empty>Loading…</p>
                </section>

                <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/lobbyWatch.php'; ?>
            </div>
        </div>

        <section class="card lobby-panel lobby-rules" id="rules" aria-labelledby="lobby-rules-title">
            <div class="lobby-panel-head">
                <h2 id="lobby-rules-title">Rules</h2>
            </div>
            <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/climb/rules.php'; ?>
        </section>
    </main>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/footer.php'; ?>
    <script src="/assets/js/lobbyWatch.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/js/lobbyWatch.js') ?>" defer></script>
    <script src="/assets/js/climbLobby.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/js/climbLobby.js') ?>" defer></script>
</body>
</html>
