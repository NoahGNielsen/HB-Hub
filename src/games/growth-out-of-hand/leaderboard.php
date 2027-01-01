<?php
// Growth out of hand leaderboard: what all of a player's farms have done together, both in Story mode and in Free play: the
// coins they've earned in all, how many farms it is, the furthest chapter one of them is in, and their harvests. Sorted by
// any column with ?sort=column&dir=asc|desc, which the headings link to; the most coins first to begin with.
//
// A player's farms are the one they're playing (HBHub-FarmSaves) and the ones in their save slots (HBHub-FarmSlots). Several
// of those can be copies of the same farm, as the autosave makes one, and anyone can save a farm in all the slots. All copies
// of a farm have the same seed, a random number it gets when it's made (hbHubFarmNewState() in
// assets/php/games/farm/farm.php), so each farm only counts once, with the most any copy of it has. A farm that's gone for
// good doesn't count. The numbers are the server's own, as it plays every move again (hbHubFarmSync() there), and coins from
// trades don't count as earned (trade.php there).
//
// A farm never ends, so a player who has turned leaderboards off in their settings is left off for as long as it's off
// (hbHubLeaderboardsOnSql() in assets/php/userSettings.php), like in Ore Mining Inc. On the test sites it's the test sites' own
// farms and slots, so testing never shows up on the real one.
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/session.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/access.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/farm/farm.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/userAvatar.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/userSettings.php';
hbHubGamesPage($hbHubUser); // blocked in settings, or not open yet

const LEADERBOARD_ROWS = 200;
const LEADERBOARD_STATUS_BANNED = 4; // userStatus in HBHub-Users
const LEADERBOARD_COLUMNS = [ // sort => [heading, which way it sorts first, the SQL it sorts by]
    'player' => ['Player', 'asc', 'u.userName'],
    'coins' => ['Coins earned', 'desc', 'p.playerCoins'],
    'farms' => ['Farms', 'desc', 'p.playerFarms'],
    'chapter' => ['Furthest chapter', 'desc', 'p.playerChapter'],
    'harvests' => ['Harvests', 'desc', 'p.playerHarvests'],
];

$db = hbHubDatabase();
$userId = (int) $hbHubUser['userId'];

$sort = is_string($_GET['sort'] ?? null) && isset(LEADERBOARD_COLUMNS[$_GET['sort']]) ? $_GET['sort'] : 'coins';
$dir = in_array($_GET['dir'] ?? null, ['asc', 'desc'], true) ? $_GET['dir'] : LEADERBOARD_COLUMNS[$sort][1];
// The top three get a gold, silver and bronze rank, but only while it's sorted the way the column sorts first (not by
// name, or turned round)
$podium = $sort !== 'player' && $dir === LEADERBOARD_COLUMNS[$sort][1];

// From the inside: every farm and every copy of one, then each farm once (by its seed), then each player's farms together.
// Free play has no chapters (it's always past the last one), so those farms have 0. Farms that haven't earned anything don't
// count, and banned and deleted accounts (userStatus NULL) are left out. A tie goes to the most coins, then by name. The
// column and direction come from the list above, never straight from the address.
$statement = $db->prepare('SELECT p.userId, u.userName, u.userAvatarAttachmentId, p.playerCoins, p.playerFarms, p.playerChapter, p.playerHarvests
    FROM (
        SELECT f.userId, SUM(f.farmCoins) AS playerCoins, COUNT(*) AS playerFarms, MAX(f.farmChapter) AS playerChapter,
            SUM(f.farmHarvests) AS playerHarvests
        FROM (
            SELECT c.userId, c.copySeed, MAX(c.copyCoins) AS farmCoins, MAX(c.copyHarvests) AS farmHarvests,
                MAX(CASE WHEN c.copyMode = \'free\' THEN 0 ELSE c.copyChapter END) AS farmChapter
            FROM (
                SELECT userId, saveState->>\'$.seed\' AS copySeed, saveCoinsAllTime AS copyCoins, saveState->>\'$.mode\' AS copyMode,
                    CAST(COALESCE(saveState->>\'$.chapter\', \'0\') AS UNSIGNED) AS copyChapter,
                    CAST(COALESCE(saveState->>\'$.harvests\', \'0\') AS UNSIGNED) AS copyHarvests
                FROM ' . hbHubFarmSavesTable() . '
                UNION ALL
                SELECT userId, slotState->>\'$.seed\', CAST(COALESCE(slotState->>\'$.earned\', \'0\') AS UNSIGNED), slotState->>\'$.mode\',
                    CAST(COALESCE(slotState->>\'$.chapter\', \'0\') AS UNSIGNED),
                    CAST(COALESCE(slotState->>\'$.harvests\', \'0\') AS UNSIGNED)
                FROM `HBHub-FarmSlots` WHERE slotIsTest = ?
            ) c
            WHERE c.copyCoins > 0
            GROUP BY c.userId, c.copySeed
        ) f
        GROUP BY f.userId
    ) p
    JOIN `HBHub-Users` u ON u.userId = p.userId
    WHERE u.userStatus IS NOT NULL AND u.userStatus <> ? AND ' . hbHubLeaderboardsOnSql('u.userSettings') . '
    ORDER BY ' . LEADERBOARD_COLUMNS[$sort][2] . ' ' . ($dir === 'asc' ? 'ASC' : 'DESC') . ', p.playerCoins DESC, u.userName
    LIMIT ' . LEADERBOARD_ROWS);
$statement->execute([(int) hbHubIsDevSite(), LEADERBOARD_STATUS_BANNED]);
$rows = $statement->fetchAll();

/**
 * How far a player's furthest farm in Story mode is: the number of its chapter, or that it's past the last one. A dash when
 * all of them are in Free play, or from before there were chapters, until the game is opened again.
 */
function leaderboardChapter(int $chapter): string
{
    return match (true) {
        $chapter < 1 => '&ndash;',
        $chapter > count(HBHUB_FARM_CHAPTERS) => 'All done',
        default => (string) $chapter,
    };
}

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
    <title>Growth out of hand leaderboard - HB Hub</title>
    <meta name="robots" content="noindex">
    <meta name="description" content="Whose farms have earned the most in Growth out of hand on the HB Hub">
</head>
<body>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/navPanel.php'; ?>
    <main class="casino casino-leaderboard games">
        <a class="casino-back" href="/games/growth-out-of-hand/"><?= hbHubIcon('arrow-left') ?> Growth out of hand</a>
        <h1>Growth out of hand leaderboard</h1>
        <p class="casino-intro">
            What all your farms have done together, in Story mode and Free play: the one you're playing and the ones in your save
            slots. Coins earned are all the coins they've ever made, also the ones that are spent, but not the ones from trades.
            Copies of the same farm only count once. Save your farm in a slot before you start a new one, or it stops counting.
            It's updated every time your game saves.
        </p>

        <section class="card card-game casino-board" aria-label="Leaderboard">
            <?php if ($rows === []): ?>
                <p class="casino-hint">Nobody has earned any coins yet. <a href="/games/growth-out-of-hand/">Be the first!</a></p>
            <?php else: ?>
                <div class="casino-table-wrap">
                    <table class="casino-table">
                        <thead>
                            <tr>
                                <th scope="col"><span class="casino-rank">#</span></th>
                                <?php foreach (LEADERBOARD_COLUMNS as $column => [$heading]): ?>
                                    <th scope="col"<?= $column === $sort ? ' aria-sort="' . ($dir === 'asc' ? 'ascending' : 'descending') . '"' : '' ?>>
                                        <a class="casino-sort<?= $column === $sort ? ' is-active' : '' ?>" href="<?= htmlspecialchars(leaderboardSortUrl($column, $sort, $dir)) ?>">
                                            <?= $heading ?><span class="casino-sort-arrow" aria-hidden="true"><?= $column === $sort ? ($dir === 'asc' ? '↑' : '↓') : '' ?></span>
                                        </a>
                                    </th>
                                <?php endforeach; ?>
                            </tr>
                        </thead>
                        <tbody>
                            <?php foreach ($rows as $index => $row):
                                $rowUserId = (int) $row['userId'];
                                $avatarSrc = hbHubAvatarUrl($rowUserId, $row['userAvatarAttachmentId'] !== null ? (int) $row['userAvatarAttachmentId'] : null);
                                $place = $podium && $index < 3 ? $index + 1 : null;
                            ?>
                                <tr<?= $rowUserId === $userId ? ' class="is-you"' : '' ?>>
                                    <td class="casino-rank"<?= $place !== null ? ' data-podium="' . $place . '"' : '' ?>><?= $index + 1 ?></td>
                                    <td>
                                        <a class="casino-player" href="<?= htmlspecialchars(hbHubProfileUrl($rowUserId, $_SERVER['REQUEST_URI'])) ?>">
                                            <span class="casino-avatar" aria-hidden="true">
                                                <?php if ($avatarSrc !== null): ?>
                                                    <img data-queued-picture="<?= htmlspecialchars($avatarSrc) ?>" alt=""><noscript><img src="<?= htmlspecialchars($avatarSrc) ?>" alt="" loading="lazy"></noscript>
                                                <?php else: ?>
                                                    <?= htmlspecialchars(mb_strtoupper(mb_substr($row['userName'], 0, 1))) ?>
                                                <?php endif; ?>
                                            </span>
                                            <span class="casino-player-name"><?= htmlspecialchars($row['userName']) ?></span>
                                        </a>
                                    </td>
                                    <td><?= number_format((int) $row['playerCoins']) ?></td>
                                    <td><?= number_format((int) $row['playerFarms']) ?></td>
                                    <td><?= leaderboardChapter((int) $row['playerChapter']) ?></td>
                                    <td><?= number_format((int) $row['playerHarvests']) ?></td>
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
