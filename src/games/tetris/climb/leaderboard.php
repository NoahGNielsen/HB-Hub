<?php
// Tetris Climb leaderboard, for one length of round at a time (?minutes=3|5|10, the choices above the table), as there's
// more time to climb in a longer one: everyone who has finished a round of it, from HBHub-ClimbResults (one row per
// person per round, results.php): their highest climb, rounds, wins, KOs and the most rubble sent in one round. Rounds
// with bots are practice, and aren't here. Sorted by any column with ?sort=column&dir=asc|desc, which the column headings
// link to.
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/session.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/access.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/climb/results.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/userAvatar.php';
hbHubGamesPage($hbHubUser); // blocked in settings, or not open yet

const LEADERBOARD_ROWS = 200;
const LEADERBOARD_COLUMNS = [ // sort => [heading, which way it sorts first]
    'player' => ['Player', 'asc'],
    'height' => ['Highest', 'desc'],
    'games' => ['Rounds', 'desc'],
    'wins' => ['Wins', 'desc'],
    'kos' => ['KOs', 'desc'],
    'sent' => ['Most sent', 'desc'],
];

$db = hbHubDatabase();
$userId = (int) $hbHubUser['userId'];

$minutes = is_string($_GET['minutes'] ?? null) && in_array($_GET['minutes'], array_map('strval', HBHUB_CLIMB_MINUTE_CHOICES), true)
    ? (int) $_GET['minutes'] : HBHUB_CLIMB_DEFAULT_SETTINGS['minutes'];
$sort = is_string($_GET['sort'] ?? null) && isset(LEADERBOARD_COLUMNS[$_GET['sort']]) ? $_GET['sort'] : 'height';
$dir = in_array($_GET['dir'] ?? null, ['asc', 'desc'], true) ? $_GET['dir'] : LEADERBOARD_COLUMNS[$sort][1];
// The top three get a gold, silver and bronze rank, but only while it's sorted the way the column sorts first (not by
// name, or turned round)
$podium = $sort !== 'player' && $dir === LEADERBOARD_COLUMNS[$sort][1];

// Banned and deleted accounts (userStatus NULL) are left out
$statement = $db->prepare('SELECT r.userId, u.userName AS player, u.userAvatarAttachmentId,
        COUNT(*) AS games,
        MAX(r.playerHeight) AS height,
        SUM(r.playerPlace = 1) AS wins,
        SUM(r.playerKos) AS kos,
        MAX(r.playerSent) AS sent
    FROM `HBHub-ClimbResults` r
    JOIN `HBHub-Users` u ON u.userId = r.userId
    WHERE r.gameMinutes = ? AND r.gameBots = 0 AND r.resultLeaderboard = 1 AND u.userStatus IS NOT NULL AND u.userStatus <> ?
    GROUP BY r.userId, u.userName, u.userAvatarAttachmentId');
$statement->execute([$minutes, HBHUB_CLIMB_STATUS_BANNED]);

$rows = array_map(static function (array $row): array {
    $numbers = array_map('intval', array_intersect_key($row, array_flip(['userId', 'games', 'height', 'wins', 'kos', 'sent'])));
    return $numbers + [
        'player' => $row['player'],
        'avatarId' => $row['userAvatarAttachmentId'] !== null ? (int) $row['userAvatarAttachmentId'] : null,
    ];
}, $statement->fetchAll());

usort($rows, static function (array $a, array $b) use ($sort, $dir): int {
    $order = $sort === 'player'
        ? strcmp(mb_strtolower($a['player']), mb_strtolower($b['player']))
        : $a[$sort] <=> $b[$sort];
    if ($dir === 'desc') {
        $order = -$order;
    }
    // A tie goes to who got highest, then by name
    return $order ?: ($b['height'] <=> $a['height'] ?: strcmp(mb_strtolower($a['player']), mb_strtolower($b['player'])));
});
$rows = array_slice($rows, 0, LEADERBOARD_ROWS);

/**
 * The heading's link: the other way round when it's already sorted by it, otherwise the way it sorts first.
 */
function leaderboardSortUrl(string $column, string $sort, string $dir, int $minutes): string
{
    $newDir = $column === $sort ? ($dir === 'asc' ? 'desc' : 'asc') : LEADERBOARD_COLUMNS[$column][1];
    return '?' . http_build_query(['minutes' => $minutes, 'sort' => $column, 'dir' => $newDir]);
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/header.php'; ?>
    <script src="/assets/js/pictureQueue.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/js/pictureQueue.js') ?>" defer></script>
    <link rel="stylesheet" href="/assets/css/casino.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/casino.css') ?>">
    <link rel="stylesheet" href="/assets/css/games.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/games.css') ?>">
    <title>Tetris Climb leaderboard - HB Hub</title>
    <meta name="robots" content="noindex">
    <meta name="description" content="Who climbs the highest in Tetris Climb on the HB Hub">
</head>
<body>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/navPanel.php'; ?>
    <main class="casino casino-leaderboard games">
        <a class="casino-back" href="/games/tetris/climb/"><?= hbHubIcon('arrow-left') ?> Tetris Climb</a>
        <h1>Tetris Climb leaderboard</h1>
        <p class="casino-intro">
            The highest climb counts, also in a round you didn't win or left. Rounds with a bot are practice and aren't
            here, and each length of round has its own board.
        </p>
        <p>
            <?php foreach (HBHUB_CLIMB_MINUTE_CHOICES as $choice): ?>
                <a class="btn btn-compact btn-game <?= $choice === $minutes ? 'btn-primary' : 'btn-secondary' ?>" href="?minutes=<?= $choice ?>"<?= $choice === $minutes ? ' aria-current="page"' : '' ?>><?= $choice ?> minutes</a>
            <?php endforeach; ?>
        </p>

        <section class="card card-game casino-board" aria-label="Leaderboard for rounds of <?= $minutes ?> minutes">
            <?php if ($rows === []): ?>
                <p class="casino-hint">Nobody has finished a round of <?= $minutes ?> minutes yet. <a href="/games/tetris/climb/">Be the first!</a></p>
            <?php else: ?>
                <div class="casino-table-wrap">
                    <table class="casino-table">
                        <thead>
                            <tr>
                                <th scope="col"><span class="casino-rank">#</span></th>
                                <?php foreach (LEADERBOARD_COLUMNS as $column => [$heading]): ?>
                                    <th scope="col"<?= $column === $sort ? ' aria-sort="' . ($dir === 'asc' ? 'ascending' : 'descending') . '"' : '' ?>>
                                        <a class="casino-sort<?= $column === $sort ? ' is-active' : '' ?>" href="<?= htmlspecialchars(leaderboardSortUrl($column, $sort, $dir, $minutes)) ?>">
                                            <?= $heading ?><span class="casino-sort-arrow" aria-hidden="true"><?= $column === $sort ? hbHubIcon($dir === 'asc' ? 'arrow-up' : 'arrow-down') : '' ?></span>
                                        </a>
                                    </th>
                                <?php endforeach; ?>
                            </tr>
                        </thead>
                        <tbody>
                            <?php foreach ($rows as $index => $row):
                                $avatarSrc = hbHubAvatarUrl($row['userId'], $row['avatarId']);
                                $place = $podium && $index < 3 ? $index + 1 : null;
                            ?>
                                <tr<?= $row['userId'] === $userId ? ' class="is-you"' : '' ?>>
                                    <td class="casino-rank"<?= $place !== null ? ' data-podium="' . $place . '"' : '' ?>><?= $index + 1 ?></td>
                                    <td>
                                        <a class="casino-player" href="<?= htmlspecialchars(hbHubProfileUrl($row['userId'], $_SERVER['REQUEST_URI'])) ?>">
                                            <span class="casino-avatar" aria-hidden="true">
                                                <?php if ($avatarSrc !== null): ?>
                                                    <img data-queued-picture="<?= htmlspecialchars($avatarSrc) ?>" alt=""><noscript><img src="<?= htmlspecialchars($avatarSrc) ?>" alt="" loading="lazy"></noscript>
                                                <?php else: ?>
                                                    <?= htmlspecialchars(mb_strtoupper(mb_substr($row['player'], 0, 1))) ?>
                                                <?php endif; ?>
                                            </span>
                                            <span class="casino-player-name"><?= htmlspecialchars($row['player']) ?></span>
                                        </a>
                                    </td>
                                    <td><?= number_format($row['height'] / 100, 1) ?> m</td>
                                    <td><?= number_format($row['games']) ?></td>
                                    <td><?= number_format($row['wins']) ?></td>
                                    <td><?= number_format($row['kos']) ?></td>
                                    <td><?= number_format($row['sent']) ?></td>
                                </tr>
                            <?php endforeach; ?>
                        </tbody>
                    </table>
                </div>
            <?php endif; ?>
        </section>
    </main>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/footer.php'; ?>
</body>
</html>
