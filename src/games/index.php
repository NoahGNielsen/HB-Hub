<?php
// Games home (the Games section): every game, and what the user has going in them. Games use their own money inside
// each game, not the casino's chips. Top to bottom:
// - The header (like the casino home's, as wide and as tall): the title, and a line saying when a game is waiting for
//   the user's turn.
// - Continue: the games the user has going (the game they sit at in Matador, Chess, UNO and Doodle Chain, a saved
//   Matador game, today's Wordle, an unfinished puzzle, their farm, mining company and Pengeby character), the ones
//   waiting for their turn first and marked in orange. Not there when they have nothing going.
// - The library: every game as a tile with its drawing, its name and a few words, in a section for each kind of game
//   with a small heading: Build and grow (whose tiles are wider), With friends (a game that can be joined right now
//   goes first), Puzzles and Arcade. The multiplayer games say how many people are playing right now and how many
//   public games are open (numbers only, never who); the rest show the user's best. Tabs over it (All, and one for each
//   section) show one kind at a time: gamesHome.js hides the other sections and keeps the tab in the address (#puzzles),
//   so Back comes back to it. Without JavaScript the tabs stay hidden and every game shows.
// Everything comes from assets/php/games/home.php when the page loads; nothing updates after that. The look is in
// games.css (loaded after casino.css): each game's colours are its skin there (games-skin-<key>).
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/session.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/access.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/home.php';
hbHubGamesPage($hbHubUser); // blocked in settings, or not open yet

$db = hbHubDatabase();
$userId = (int) $hbHubUser['userId'];

$gamesContinue = hbHubGamesHomeTable($db, $userId);
$gamesTurns = count(array_filter($gamesContinue, static fn (array $piece): bool => $piece['isTurn']));
$gamesLive = hbHubGamesHomeLive($db);
$gamesBests = hbHubGamesHomeBests($db, $userId);

/**
 * How many games are under a tab (HBHUB_GAMES_HOME_TOGETHER and so on).
 */
function gamesCount(string $group): int
{
    return count(array_filter(HBHUB_GAMES_HOME_GAMES, static fn (array $game): bool => $game['group'] === $group));
}

/**
 * The foot of a multiplayer game's tile: "2 open games · 5 playing", like the casino home writes its tables, or
 * that nobody is.
 */
function gamesLiveLine(array $live): string
{
    $parts = [];
    if ($live['tables'] > 0) {
        $parts[] = number_format($live['tables']) . ($live['tables'] === 1 ? ' open game' : ' open games');
    }
    if ($live['players'] > 0) {
        $parts[] = number_format($live['players']) . ' playing';
    }
    return $parts === [] ? 'Nobody playing right now' : implode(' · ', $parts);
}

// The header's line on the right, only when a game is waiting for the user's turn
$gamesStatus = match (true) {
    $gamesTurns === 1 => 'It\'s your turn in 1 game.',
    $gamesTurns > 1 => 'It\'s your turn in ' . $gamesTurns . ' games.',
    default => null,
};
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/header.php'; ?>
    <link rel="stylesheet" href="/assets/css/casino.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/casino.css') ?>">
    <link rel="stylesheet" href="/assets/css/games.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/games.css') ?>">
    <script src="/assets/js/gamesHome.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/js/gamesHome.js') ?>" defer></script>
    <title>Games - HB Hub</title>
    <meta name="robots" content="noindex">
    <meta name="description" content="Games page for the HB Hub">
</head>
<body>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/navPanel.php'; ?>
    <main class="casino games games-home">
        <!-- The header, built like the casino home's (casino-home-hero) and as big, but in the games' own colours: the
             title on the left, and on the right a line saying when a game is waiting for the user's turn -->
        <header class="casino-home-hero games-home-hero">
            <h1>Games</h1>
            <?php if ($gamesStatus !== null): ?>
                <p class="games-home-status"><?= htmlspecialchars($gamesStatus) ?></p>
            <?php endif; ?>
        </header>

        <?php if ($gamesContinue !== []): ?>
            <section class="games-continue" aria-labelledby="games-continue-title">
                <h2 id="games-continue-title">Continue</h2>
                <ul class="games-continue-list">
                    <?php foreach ($gamesContinue as $piece): ?>
                        <li>
                            <a class="card games-continue-item games-skin games-skin-<?= $piece['game'] ?><?= $piece['isTurn'] ? ' is-turn' : '' ?>" href="<?= htmlspecialchars($piece['href']) ?>">
                                <span class="games-continue-art"><?= hbHubGamesHomeArt($piece['game']) ?></span>
                                <span class="games-continue-text">
                                    <span class="games-continue-name"><?= htmlspecialchars(HBHUB_GAMES_HOME_GAMES[$piece['game']]['name']) ?></span>
                                    <span class="games-continue-detail"><?= htmlspecialchars($piece['detail']) ?></span>
                                    <span class="games-continue-status"><?= htmlspecialchars($piece['status']) ?></span>
                                </span>
                            </a>
                        </li>
                    <?php endforeach; ?>
                </ul>
            </section>
        <?php endif; ?>

        <section class="games-library" aria-labelledby="games-library-title" data-games-library>
            <div class="casino-home-section-head">
                <h2 id="games-library-title" data-games-library-title>All games</h2>
                <!-- Shown by gamesHome.js; without it every game shows -->
                <div class="games-tabs" role="group" aria-label="Show" data-games-tabs hidden>
                    <button type="button" class="games-tab" data-games-tab="all" aria-pressed="true">
                        All <span class="games-tab-count"><?= count(HBHUB_GAMES_HOME_GAMES) ?></span>
                    </button>
                    <?php foreach (HBHUB_GAMES_HOME_GROUPS as $group => $groupName): ?>
                        <button type="button" class="games-tab" data-games-tab="<?= $group ?>" aria-pressed="false">
                            <?= $groupName ?> <span class="games-tab-count"><?= gamesCount($group) ?></span>
                        </button>
                    <?php endforeach; ?>
                </div>
            </div>
            <?php foreach (HBHUB_GAMES_HOME_GROUPS as $group => $groupName): ?>
                <section class="games-group" aria-labelledby="games-group-<?= $group ?>" data-games-group="<?= $group ?>">
                    <h3 class="games-group-title" id="games-group-<?= $group ?>"><?= $groupName ?></h3>
                    <ul class="games-tiles<?= $group === HBHUB_GAMES_HOME_BUILD ? ' is-wide' : '' ?>">
                        <?php foreach (hbHubGamesHomeSection($group, $gamesLive) as $key => $game):
                            $isTogether = $game['group'] === HBHUB_GAMES_HOME_TOGETHER;
                            $best = $gamesBests[$key] ?? null; ?>
                            <li>
                                <a class="card card-flush games-tile games-skin games-skin-<?= $key ?>" href="<?= $game['href'] ?>">
                                    <span class="games-tile-cover<?= isset($game['cover']) ? ' has-picture' : '' ?>">
                                        <?php if ($isTogether): ?>
                                            <span class="games-tile-tag"><?= htmlspecialchars($game['players']) ?></span>
                                        <?php endif; ?>
                                        <?php if (!empty($game['beta'])): ?>
                                            <span class="games-tile-tag is-beta">Beta</span>
                                        <?php endif; ?>
                                        <?php if (isset($game['cover'])): ?>
                                            <img class="games-tile-picture" src="<?= htmlspecialchars($game['cover']) ?>?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . $game['cover']) ?>" alt="" loading="lazy">
                                        <?php else: ?>
                                            <?= hbHubGamesHomeArt($key) ?>
                                        <?php endif; ?>
                                    </span>
                                    <span class="games-tile-body">
                                        <span class="games-tile-name"><?= htmlspecialchars($game['name']) ?></span>
                                        <span class="games-tile-short"><?= htmlspecialchars($game['short']) ?></span>
                                        <?php if ($isTogether && !isset($gamesLive[$key])): ?>
                                            <span class="games-tile-foot is-empty">Temporarily unavailable</span>
                                        <?php elseif ($isTogether): ?>
                                            <span class="games-tile-foot games-live<?= $gamesLive[$key]['players'] > 0 ? ' is-live' : '' ?>"><?= gamesLiveLine($gamesLive[$key]) ?></span>
                                        <?php elseif ($best !== null): ?>
                                            <span class="games-tile-foot">
                                                <span class="games-tile-best-label"><?= htmlspecialchars($best['label']) ?></span>
                                                <span class="games-tile-best-value"><?= htmlspecialchars($best['value']) ?></span>
                                            </span>
                                        <?php elseif (($game['foot'] ?? '') !== ''): ?>
                                            <span class="games-tile-foot is-empty"><?= htmlspecialchars($game['foot']) ?></span>
                                        <?php elseif (!isset($game['foot'])): ?>
                                            <span class="games-tile-foot is-empty">No best yet</span>
                                        <?php endif; ?>
                                    </span>
                                </a>
                            </li>
                        <?php endforeach; ?>
                    </ul>
                </section>
            <?php endforeach; ?>
        </section>
    </main>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/footer.php'; ?>
</body>
</html>
