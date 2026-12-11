<?php
// Games home (the Games section): every game, and what the user has going in them. Games use their own money inside
// each game, not the casino's chips. Top to bottom:
// - "The table": the title on a dark indigo game board, with the games the user has going on it as pieces (the game
//   they sit at in Matador, Chess, UNO and Doodle Chain, a saved Matador game, today's Wordle, an unfinished puzzle,
//   their Ore Mining Inc. company), the ones waiting for their turn first and marked in orange.
// - Play with friends: the four multiplayer games as big covers, each with how many public games are open and how
//   many people are playing it right now (numbers only, never who).
// - Puzzles and Arcade: the games played alone as rows, each with the user's best.
// - Ore Mining Inc. as a wide strip.
// Everything comes from assets/php/games/home.php when the page loads; nothing updates after that. The look is in
// games.css (loaded after casino.css): each game's colours are its skin there (games-skin-<key>).
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/session.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/access.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/home.php';
hbHubGamesPage($hbHubUser); // blocked in settings, or not open yet

$db = hbHubDatabase();
$userId = (int) $hbHubUser['userId'];

$gamesTable = hbHubGamesHomeTable($db, $userId);
$gamesTurns = count(array_filter($gamesTable, static fn (array $piece): bool => $piece['isTurn']));
$gamesLive = hbHubGamesHomeLive($db);
$gamesBests = hbHubGamesHomeBests($db, $userId);
$gamesHasMiner = in_array('miner', array_column($gamesTable, 'game'), true);

/**
 * The games in one part of the page (HBHUB_GAMES_HOME_TOGETHER and so on), in order: [key => game].
 */
function gamesIn(string $group): array
{
    return array_filter(HBHUB_GAMES_HOME_GAMES, static fn (array $game): bool => $game['group'] === $group);
}

/**
 * The line under a multiplayer game's cover: "2 open games, 5 playing now", or that nobody's playing.
 */
function gamesLiveLine(array $live): string
{
    $parts = [];
    if ($live['tables'] > 0) {
        $parts[] = number_format($live['tables']) . ($live['tables'] === 1 ? ' open game' : ' open games');
    }
    if ($live['players'] > 0) {
        $parts[] = number_format($live['players']) . ' playing now';
    }
    return $parts === [] ? 'Nobody\'s playing right now' : implode(', ', $parts);
}

/**
 * A game's name, with the Beta badge when it has one.
 */
function gamesName(array $game): string
{
    return htmlspecialchars($game['name']) . (!empty($game['beta']) ? ' <span class="games-badge">Beta</span>' : '');
}

$gamesStatus = match (true) {
    $gamesTurns === 1 => 'It\'s your turn in 1 game.',
    $gamesTurns > 1 => 'It\'s your turn in ' . $gamesTurns . ' games.',
    $gamesTable !== [] => 'Pick up where you left off.',
    default => 'Nothing going right now. Pick a game below.',
};
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/header.php'; ?>
    <link rel="stylesheet" href="/assets/css/casino.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/casino.css') ?>">
    <link rel="stylesheet" href="/assets/css/games.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/games.css') ?>">
    <title>Games - HB Hub</title>
    <meta name="robots" content="noindex">
    <meta name="description" content="Games page for the HB Hub">
</head>
<body>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/navPanel.php'; ?>
    <main class="casino games games-home">
        <header class="games-table">
            <h1>Games</h1>
            <p class="games-table-status"><?= htmlspecialchars($gamesStatus) ?></p>
            <?php if ($gamesTable !== []): ?>
                <ul class="games-pieces" aria-label="Your games">
                    <?php foreach ($gamesTable as $piece): ?>
                        <li>
                            <a class="games-piece games-skin games-skin-<?= $piece['game'] ?><?= $piece['isTurn'] ? ' is-turn' : '' ?>" href="<?= htmlspecialchars($piece['href']) ?>">
                                <span class="games-thumb"><?= hbHubGamesHomeArt($piece['game']) ?></span>
                                <span class="games-piece-text">
                                    <span class="games-piece-name"><?= htmlspecialchars(HBHUB_GAMES_HOME_GAMES[$piece['game']]['name']) ?></span>
                                    <span class="games-piece-detail"><?= htmlspecialchars($piece['detail']) ?></span>
                                    <span class="games-piece-status"><?= htmlspecialchars($piece['status']) ?></span>
                                </span>
                            </a>
                        </li>
                    <?php endforeach; ?>
                </ul>
            <?php endif; ?>
        </header>

        <section aria-labelledby="games-together-title">
            <h2 id="games-together-title">Play with friends</h2>
            <ul class="games-covers">
                <?php foreach (gamesIn(HBHUB_GAMES_HOME_TOGETHER) as $key => $game): ?>
                    <li>
                        <a class="games-cover games-skin games-skin-<?= $key ?>" href="<?= $game['href'] ?>">
                            <span class="games-cover-top">
                                <span class="games-cover-players"><?= htmlspecialchars($game['players']) ?></span>
                                <span class="games-cover-name"><?= gamesName($game) ?></span>
                                <?= hbHubGamesHomeArt($key) ?>
                            </span>
                            <span class="games-cover-text"><?= htmlspecialchars($game['text']) ?></span>
                            <span class="games-live<?= $gamesLive[$key]['players'] > 0 ? ' is-live' : '' ?>"><?= gamesLiveLine($gamesLive[$key]) ?></span>
                        </a>
                    </li>
                <?php endforeach; ?>
            </ul>
        </section>

        <div class="games-shelves">
            <?php foreach ([HBHUB_GAMES_HOME_PUZZLES => 'Puzzles', HBHUB_GAMES_HOME_ARCADE => 'Arcade'] as $group => $title): ?>
                <section aria-labelledby="games-<?= $group ?>-title">
                    <h2 id="games-<?= $group ?>-title"><?= $title ?></h2>
                    <ul class="games-rows">
                        <?php foreach (gamesIn($group) as $key => $game): ?>
                            <?php $best = $gamesBests[$key] ?? null; ?>
                            <li>
                                <a class="games-row games-skin games-skin-<?= $key ?>" href="<?= $game['href'] ?>">
                                    <span class="games-thumb"><?= hbHubGamesHomeArt($key) ?></span>
                                    <span class="games-row-text">
                                        <span class="games-row-name"><?= gamesName($game) ?></span>
                                        <span class="games-row-short"><?= htmlspecialchars($game['short']) ?></span>
                                    </span>
                                    <?php if ($best !== null): ?>
                                        <span class="games-row-best">
                                            <span class="games-row-best-label"><?= htmlspecialchars($best['label']) ?></span>
                                            <span class="games-row-best-value"><?= htmlspecialchars($best['value']) ?></span>
                                        </span>
                                    <?php else: ?>
                                        <span class="games-row-best is-empty">No best yet</span>
                                    <?php endif; ?>
                                </a>
                            </li>
                        <?php endforeach; ?>
                    </ul>
                </section>
            <?php endforeach; ?>
        </div>

        <?php foreach (gamesIn(HBHUB_GAMES_HOME_MINER) as $key => $game): ?>
            <section aria-labelledby="games-<?= $key ?>-title">
                <h2 id="games-<?= $key ?>-title">Clicker game</h2>
                <a class="games-strip games-skin games-skin-<?= $key ?>" href="<?= $game['href'] ?>">
                    <?= hbHubGamesHomeArt($key) ?>
                    <span class="games-strip-text">
                        <span class="games-strip-name"><?= gamesName($game) ?></span>
                        <span class="games-strip-short"><?= htmlspecialchars($game['text']) ?></span>
                    </span>
                    <span class="games-strip-go"><?= $gamesHasMiner ? 'Keep mining' : 'Start mining' ?></span>
                </a>
            </section>
        <?php endforeach; ?>
    </main>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/footer.php'; ?>
</body>
</html>
