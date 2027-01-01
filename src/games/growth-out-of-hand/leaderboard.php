<?php
// Growth out of hand leaderboard, one for Story mode and one for Free play (?mode=story or free, as tabs), since a farm in
// Free play has nearly everything unlocked from the start: the coins a farm has earned in all, the chapter it's in (only in
// Story mode, as Free play has none) and its harvests. Sorted by any column with ?sort=column&dir=asc|desc, which the
// headings link to; the most coins first to begin with.
//
// Each player is on it once in each mode, with the farm that has earned the most: the one they're playing (HBHub-FarmSaves)
// or one in their save slots (HBHub-FarmSlots). So starting a new game doesn't take them off it, as long as the old farm is
// in a slot. A farm that's gone for good isn't on it. The numbers are the server's own, as it plays every move again
// (hbHubFarmSync() in assets/php/games/farm/farm.php), and coins from trades don't count as earned (trade.php there).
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
const LEADERBOARD_MODES = ['story' => 'Story mode', 'free' => 'Free play']; // HBHUB_FARM_MODES => the tab's text

$db = hbHubDatabase();
$userId = (int) $hbHubUser['userId'];

$mode = is_string($_GET['mode'] ?? null) && isset(LEADERBOARD_MODES[$_GET['mode']]) ? $_GET['mode'] : 'story';
$columns = [ // sort => [heading, which way it sorts first, the SQL it sorts by]
    'player' => ['Player', 'asc', 'u.userName'],
    'coins' => ['Coins earned', 'desc', 'f.farmCoins'],
    'chapter' => ['Chapter', 'desc', 'f.farmChapter'],
    'harvests' => ['Harvests', 'desc', 'f.farmHarvests'],
];
if ($mode === 'free') {
    unset($columns['chapter']);
}
$sort = is_string($_GET['sort'] ?? null) && isset($columns[$_GET['sort']]) ? $_GET['sort'] : 'coins';
$dir = in_array($_GET['dir'] ?? null, ['asc', 'desc'], true) ? $_GET['dir'] : $columns[$sort][1];
// The top three get a gold, silver and bronze rank, but only while it's sorted the way the column sorts first (not by
// name, or turned round)
$podium = $sort !== 'player' && $dir === $columns[$sort][1];

// Every farm in the mode, numbered from each player's best, and then only the best ones. A save from before there was Free
// play has no mode, and is in Story mode. Only farms that have earned anything are on it, and banned and deleted accounts
// (userStatus NULL) are left out. A tie goes to the most coins, then by name. The column and direction come from the list
// above, never straight from the address.
$statement = $db->prepare('SELECT f.userId, u.userName, u.userAvatarAttachmentId, f.farmCoins, f.farmChapter, f.farmHarvests
    FROM (
        SELECT a.*, ROW_NUMBER() OVER (PARTITION BY a.userId ORDER BY a.farmCoins DESC, a.farmHarvests DESC) AS farmPlace
        FROM (
            SELECT userId, saveCoinsAllTime AS farmCoins, COALESCE(saveState->>\'$.mode\', \'story\') AS farmMode,
                CAST(COALESCE(saveState->>\'$.chapter\', \'0\') AS UNSIGNED) AS farmChapter,
                CAST(COALESCE(saveState->>\'$.harvests\', \'0\') AS UNSIGNED) AS farmHarvests
            FROM ' . hbHubFarmSavesTable() . '
            UNION ALL
            SELECT userId, CAST(COALESCE(slotState->>\'$.earned\', \'0\') AS UNSIGNED), COALESCE(slotState->>\'$.mode\', \'story\'),
                CAST(COALESCE(slotState->>\'$.chapter\', \'0\') AS UNSIGNED),
                CAST(COALESCE(slotState->>\'$.harvests\', \'0\') AS UNSIGNED)
            FROM `HBHub-FarmSlots` WHERE slotIsTest = ?
        ) a
        WHERE a.farmMode = ? AND a.farmCoins > 0
    ) f
    JOIN `HBHub-Users` u ON u.userId = f.userId
    WHERE f.farmPlace = 1 AND u.userStatus IS NOT NULL AND u.userStatus <> ? AND ' . hbHubLeaderboardsOnSql('u.userSettings') . '
    ORDER BY ' . $columns[$sort][2] . ' ' . ($dir === 'asc' ? 'ASC' : 'DESC') . ', f.farmCoins DESC, u.userName
    LIMIT ' . LEADERBOARD_ROWS);
$statement->execute([(int) hbHubIsDevSite(), $mode, LEADERBOARD_STATUS_BANNED]);
$rows = $statement->fetchAll();

/**
 * How far a farm in Story mode is: the number of its chapter, or that it's past the last one. A dash for a save from before
 * there were chapters, until the game is opened again.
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
 * The heading's link: the other way round when it's already sorted by it, otherwise the way it sorts first ($first). In
 * the same mode.
 */
function leaderboardSortUrl(string $mode, string $column, string $first, string $sort, string $dir): string
{
    $newDir = $column === $sort ? ($dir === 'asc' ? 'desc' : 'asc') : $first;
    return '?' . http_build_query(['mode' => $mode, 'sort' => $column, 'dir' => $newDir]);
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
    <meta name="description" content="Whose farm has earned the most in Growth out of hand on the HB Hub, in Story mode and Free play">
</head>
<body>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/navPanel.php'; ?>
    <main class="casino casino-leaderboard games">
        <a class="casino-back" href="/games/growth-out-of-hand/">&larr; Growth out of hand</a>
        <h1>Growth out of hand leaderboard</h1>
        <p class="casino-intro">
            Story mode and Free play have a leaderboard each: the coins a farm has earned in all, also the ones that are spent.
            Coins from trades don't count. You're on it with your best farm, either the one you're playing or one in your save
            slots, so save your farm in a slot before you start a new one. It's updated every time your game saves.
        </p>

        <nav class="casino-board-links" aria-label="Mode">
            <?php foreach (LEADERBOARD_MODES as $modeId => $modeName): ?>
                <a class="casino-btn<?= $modeId === $mode ? ' casino-btn-primary' : '' ?>"
                   href="?<?= htmlspecialchars(http_build_query(['mode' => $modeId, 'sort' => $sort, 'dir' => $dir])) ?>"<?= $modeId === $mode ? ' aria-current="page"' : '' ?>><?= $modeName ?></a>
            <?php endforeach; ?>
        </nav>

        <section class="casino-card casino-board" aria-label="<?= LEADERBOARD_MODES[$mode] ?> leaderboard">
            <?php if ($rows === []): ?>
                <p class="casino-hint">Nobody has earned any coins in <?= LEADERBOARD_MODES[$mode] ?> yet. <a href="/games/growth-out-of-hand/">Be the first!</a></p>
            <?php else: ?>
                <div class="casino-table-wrap">
                    <table class="casino-table">
                        <thead>
                            <tr>
                                <th scope="col"><span class="casino-rank">#</span></th>
                                <?php foreach ($columns as $column => [$heading, $first]): ?>
                                    <th scope="col"<?= $column === $sort ? ' aria-sort="' . ($dir === 'asc' ? 'ascending' : 'descending') . '"' : '' ?>>
                                        <a class="casino-sort<?= $column === $sort ? ' is-active' : '' ?>" href="<?= htmlspecialchars(leaderboardSortUrl($mode, $column, $first, $sort, $dir)) ?>">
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
                                    <td><?= number_format((int) $row['farmCoins']) ?></td>
                                    <?php if ($mode === 'story'): ?>
                                        <td><?= leaderboardChapter((int) $row['farmChapter']) ?></td>
                                    <?php endif; ?>
                                    <td><?= number_format((int) $row['farmHarvests']) ?></td>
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
