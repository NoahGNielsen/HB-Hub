<?php
// Slope leaderboard, from HBHub-SlopeGames: the best score in one game, the average and games played. The scores are
// the ones the page sent when the ball died (the server can't check them, see assets/php/games/slope/slope.php), and
// only games that count are in the best and the average: one that came in faster than the game can be played only
// counts as played. Sorted by any column with ?sort=column&dir=asc|desc, which the headings link to; the best score
// first to begin with. Only players with a game that counts are on it. Built like Snake's leaderboard.
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/session.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/access.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/slope/slope.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/userAvatar.php';
hbHubGamesPage($hbHubUser); // blocked in settings, or not open yet

const LEADERBOARD_ROWS = 200;
const LEADERBOARD_STATUS_BANNED = 4; // userStatus in HBHub-Users
const LEADERBOARD_COLUMNS = [ // sort => [heading, which way it sorts first]
    'player' => ['Player', 'asc'],
    'best' => ['Best', 'desc'],
    'average' => ['Average', 'desc'],
    'played' => ['Played', 'desc'],
];

$db = hbHubDatabase();
$userId = (int) $hbHubUser['userId'];

$sort = is_string($_GET['sort'] ?? null) && isset(LEADERBOARD_COLUMNS[$_GET['sort']]) ? $_GET['sort'] : 'best';
$dir = in_array($_GET['dir'] ?? null, ['asc', 'desc'], true) ? $_GET['dir'] : LEADERBOARD_COLUMNS[$sort][1];
// The top three get a gold, silver and bronze rank, but only while it's sorted the way the column sorts first (not by
// name, or turned round)
$podium = $sort !== 'player' && $dir === LEADERBOARD_COLUMNS[$sort][1];

// Everyone's totals, for players with a game that counts. Banned and deleted accounts (userStatus NULL) are left out.
// Games still waiting for the ball to die (gameResult 0) aren't played yet.
$statement = $db->prepare('SELECT g.userId, u.userName, u.userAvatarAttachmentId, COUNT(*) AS played,
        SUM(g.gameResult = ?) AS counted, MAX(IF(g.gameResult = ?, g.gameScore, NULL)) AS best,
        AVG(IF(g.gameResult = ?, g.gameScore, NULL)) AS average
    FROM `HBHub-SlopeGames` g
    JOIN `HBHub-Users` u ON u.userId = g.userId
    WHERE g.gameResult <> ? AND g.gameLeaderboard = 1 AND u.userStatus IS NOT NULL AND u.userStatus <> ?
    GROUP BY g.userId, u.userName, u.userAvatarAttachmentId
    HAVING counted > 0');
$statement->execute([HBHUB_SLOPE_FINISHED, HBHUB_SLOPE_FINISHED, HBHUB_SLOPE_FINISHED, HBHUB_SLOPE_PLAYING,
    LEADERBOARD_STATUS_BANNED]);

$rows = [];
foreach ($statement->fetchAll() as $row) {
    $rows[] = [
        'userId' => (int) $row['userId'],
        'player' => $row['userName'],
        'avatarId' => $row['userAvatarAttachmentId'] !== null ? (int) $row['userAvatarAttachmentId'] : null,
        'best' => (int) $row['best'],
        'average' => (float) $row['average'],
        'played' => (int) $row['played'],
    ];
}

usort($rows, static function (array $a, array $b) use ($sort, $dir): int {
    $order = $sort === 'player'
        ? strcmp(mb_strtolower($a['player']), mb_strtolower($b['player']))
        : $a[$sort] <=> $b[$sort];
    if ($dir === 'desc') {
        $order = -$order;
    }
    // A tie goes to the higher best, then the higher average, then by name
    return $order ?: ($b['best'] <=> $a['best'] ?: $b['average'] <=> $a['average']
        ?: strcmp(mb_strtolower($a['player']), mb_strtolower($b['player'])));
});
$rows = array_slice($rows, 0, LEADERBOARD_ROWS);

/**
 * The heading's link: the other way round when it's already sorted by it, otherwise the way it sorts first.
 */
function leaderboardSortUrl(string $column, string $sort, string $dir): string
{
    $newDir = $column === $sort ? ($dir === 'asc' ? 'desc' : 'asc') : LEADERBOARD_COLUMNS[$column][1];
    return '?' . http_build_query(['sort' => $column, 'dir' => $newDir]);
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/header.php'; ?>
    <script src="/assets/js/pictureQueue.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/js/pictureQueue.js') ?>" defer></script>
    <link rel="stylesheet" href="/assets/css/casino.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/casino.css') ?>">
    <link rel="stylesheet" href="/assets/css/games.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/games.css') ?>">
    <title>Slope leaderboard - HB Hub</title>
    <meta name="robots" content="noindex">
    <meta name="description" content="The best Slope players on the HB Hub">
</head>
<body>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/navPanel.php'; ?>
    <main class="casino casino-leaderboard games">
        <a class="casino-back" href="/games/slope/"><?= hbHubIcon('arrow-left') ?> Slope</a>
        <h1>Slope leaderboard</h1>
        <p class="casino-intro">
            Players are ranked by their best score in one game. A game is saved when the ball falls off or crashes, and
            Average is of every game that counts. A score that doesn't look like it came from a real game only counts as
            played.
        </p>

        <section class="card card-game casino-board" aria-label="Slope leaderboard">
            <?php if ($rows === []): ?>
                <p class="casino-hint">Nobody has played Slope yet. <a href="/games/slope/">Be the first!</a></p>
            <?php else: ?>
                <div class="casino-table-wrap">
                    <table class="casino-table">
                        <thead>
                            <tr>
                                <th scope="col"><span class="casino-rank">#</span></th>
                                <?php foreach (LEADERBOARD_COLUMNS as $column => [$heading]): ?>
                                    <th scope="col"<?= $column === $sort ? ' aria-sort="' . ($dir === 'asc' ? 'ascending' : 'descending') . '"' : '' ?>>
                                        <a class="casino-sort<?= $column === $sort ? ' is-active' : '' ?>" href="<?= htmlspecialchars(leaderboardSortUrl($column, $sort, $dir)) ?>">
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
                                    <td><?= number_format($row['best']) ?></td>
                                    <td><?= number_format($row['average'], 1) ?></td>
                                    <td><?= number_format($row['played']) ?></td>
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
