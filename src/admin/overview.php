<?php
// Admin panel's Overview: the start page of the admin panel, shown at /admin/ when there's no ?list= (admin/index.php
// requires this file and stops), and "Overview" at the top of the admin panel's side menu (adminListsMenuHtml()).
// Everyone but site admins gets a 404, so it doesn't show that the page is here. Opened as /admin/overview it sends
// the browser on to /admin/, so the page only has the one address.
//
// A dashboard of numbers about the whole site, all worked out on each load (nothing is stored for it), laid out as a
// grid of panels (.admin-dash: 12 columns on a wide screen, one on a phone):
// - Needs a look: a strip at the top with new feedback (not marked as seen or done), new browser errors and crash
//   reports (not marked as seen or cleared), and locked, ghost banned and banned accounts, each linking to where it's
//   dealt with. The first three light up when there are any, and with none of them it says All clear. While any of
//   them is lit, Mark everything as seen (a form, action=seenAll, sent to /admin/ and asked about in admin.js's popup)
//   marks all of those three as seen at once, and goes in the admin log ('overview.seenAll', with how many of each).
// - four headline numbers: online now (with how many were active in the last 24 hours and 7 days under it), messages
//   and 3-hour tasks completed in the last 24 hours (up or down on the 24 hours before) and accounts (with how many are
//   new this week, up or down on the week before). A task counts once it's collected, as only that is stored
//   (HBHub-TaskClaims, assets/php/casino/tasks.php)
// - two bar charts of the last ADMIN_OVERVIEW_DAYS days: messages sent and new accounts each day (inline SVG, a
//   tooltip on each day, and the same numbers as a table under "Show as a table")
// - Chat: chats, messages, reactions and attachments, and the busiest chats and people of the last 7 days, each with
//   a bar showing how they compare to the busiest one
// - Page views: a bar chart of the pages opened each day of the last ADMIN_OVERVIEW_DAYS days, and the
//   every page visited in the last 7 days, the most first (a list that scrolls), with how many of their views were guests. These are
//   the only numbers that are stored for it: counts per page and day, kept by header.php (assets/php/pageViews.php).
// - Browser errors: a bar chart of the errors in people's browsers each day of the last ADMIN_OVERVIEW_DAYS days
//   (HBHub-Watchdog, assets/php/watchdog.php), by the day the last error in a report happened, like admin/watchdog.php
//   counts them, cleared reports and the dev site's included
// - Help improve HB Hub: a pie chart of how many accounts have everything, only error reports or nothing on under
//   "Help improve HB Hub" in their settings (and only statistics, when anyone has that), next to Browser errors
// - Giphy API calls: a thin bar per hour of the last 7 days of the requests the GIF picker sent to Giphy
//   (HBHub-GiphyCalls, assets/php/giphy.php), the hours that hit Giphy's hourly limit in red
// - Visits from links: the pages opened from a link in the last ADMIN_OVERVIEW_DAYS days, per source (the address's
//   ?utm_source=, or else the other site's domain from the referrer) and page, with how many were guests and the last
//   day it happened (counts in HBHub-PageSources, pageViews.php)
// - Casino: the chips in everyone's wallets, and each game's rounds, players, chips bet and what the house won or
//   lost in the last 7 days, with a total
// - Games: each game's games played and players in the last 7 days, and games played ever (Solitaire, Doom and
//   Pengeby keep nothing on the server, so only their page views of the last 7 days)
//   (both panels show a small + or - under each number: the change from a week before)
// The casino's and the games' tables keep their times in UTC (UTC_TIMESTAMP()), the users', chats' and messages' in
// the database's own time (NOW(), CURDATE()), so each query goes by its table's clock.
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/session.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/admin.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/userAvatar.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/pageViews.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/watchdog.php'; // HBHUB_WATCHDOG_KEEP_DAYS, hbHubWatchdogSeeAll()
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/feedback.php'; // HBHUB_FEEDBACK_NEW_SQL, hbHubFeedbackSeeAll()
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/spaceOreMiner/crashReports.php'; // hbHubMinerCrashSeeAll()
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/casino/tasks.php'; // HBHUB_TASKS_BONUS_KEY
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/farm/farm.php'; // hbHubFarmSavesTable()

require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/giphy.php';

const ADMIN_OVERVIEW_DAYS = 30; // days in the bar charts
const ADMIN_OVERVIEW_GIPHY_HOURS = 7 * 24; // hours in the Giphy API calls chart
const ADMIN_OVERVIEW_TOP = 5; // chats and people in the "busiest" lists
const ADMIN_OVERVIEW_TOP_SOURCES = 50; // source and page rows in "Visits from links"
// The bar charts' drawing area, in SVG units (it's stretched to the card's width)
const ADMIN_OVERVIEW_CHART_W = 600;
const ADMIN_OVERVIEW_CHART_H = 140;
const ADMIN_OVERVIEW_BAR_GAP = 2; // space between bars

adminOnly($hbHubUser);

if (basename($_SERVER['SCRIPT_NAME']) === 'overview.php') {
    header('Location: /admin/', true, 301);
    exit;
}

$db = hbHubDatabase();

// Mark everything as seen, from the Needs a look strip: every new feedback, browser error report and crash report at
// once, in one go so it's all or nothing. Logged once with how many of each it marked.
if ($_SERVER['REQUEST_METHOD'] === 'POST' && ($_POST['action'] ?? null) === 'seenAll') {
    $adminId = (int) $hbHubUser['userId'];
    $db->beginTransaction();
    try {
        $seen = [
            'feedback' => hbHubFeedbackSeeAll($db, $adminId),
            'watchdog' => hbHubWatchdogSeeAll($db, $adminId),
            'crashes' => hbHubMinerCrashSeeAll($db, $adminId),
        ];
        adminLog($db, $adminId, 'overview.seenAll', null, null, $seen);
        $db->commit();
    } catch (Throwable $exception) {
        $db->rollBack();
        throw $exception;
    }

    // Back to the Overview with a toast, so reloading doesn't send the form again
    require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/toast.php';
    hbHubSetToast('adminOverviewAllSeen');
    header('Location: /admin/', true, 303);
    exit;
}

/**
 * The headline numbers and the rest of the single numbers on the page, in one query. The "Prev" ones are the same
 * stretch of time just before, for the up or down under a headline number. The "WeekAgo" ones are what the casino's
 * numbers were a week ago (chips: today's minus every change since; daily chips: the same 24 hours a week back), for
 * the + or - under them. Deleted accounts (userStatus
 * NULL) and the HB Hub System account (userId 0) don't count as accounts; messages are only real ones, not the notices
 * about changes in a chat (messageEvent 1), and tasks not the bonus for a whole round. An
 * account counts as locked the same way as in the lists (index.php): locked less than $lockoutMinutes ago.
 *
 * @return array<string, int|string|null>
 */
function adminOverviewTotals(PDO $db, int $lockoutMinutes): array
{
    $statement = $db->prepare('SELECT
        (SELECT COUNT(*) FROM `HBHub-Users` WHERE userStatus IS NOT NULL AND userId <> 0) AS accounts,
        (SELECT COUNT(*) FROM `HBHub-Users` WHERE userStatus IS NOT NULL AND ' . adminUserOnlineSql() . ') AS online,
        (SELECT COUNT(*) FROM `HBHub-Users` WHERE userStatus IS NOT NULL AND userLastSeenTimestamp >= NOW() - INTERVAL 1 DAY) AS seenDay,
        (SELECT COUNT(*) FROM `HBHub-Users` WHERE userStatus IS NOT NULL AND userLastSeenTimestamp >= NOW() - INTERVAL 7 DAY) AS seenWeek,
        (SELECT COUNT(*) FROM `HBHub-Users` WHERE userStatus IS NOT NULL AND userCreatedTimestamp >= NOW() - INTERVAL 7 DAY) AS newWeek,
        (SELECT COUNT(*) FROM `HBHub-Users` WHERE userStatus IS NOT NULL AND userCreatedTimestamp >= NOW() - INTERVAL 14 DAY
            AND userCreatedTimestamp < NOW() - INTERVAL 7 DAY) AS newPrevWeek,
        (SELECT COUNT(*) FROM `HBHub-Messages` WHERE messageEvent = 0 AND messageSentTimestamp >= NOW() - INTERVAL 1 DAY) AS messagesDay,
        (SELECT COUNT(*) FROM `HBHub-Messages` WHERE messageEvent = 0 AND messageSentTimestamp >= NOW() - INTERVAL 2 DAY
            AND messageSentTimestamp < NOW() - INTERVAL 1 DAY) AS messagesPrevDay,
        (SELECT COUNT(*) FROM `HBHub-Messages` WHERE messageEvent = 0 AND messageSentTimestamp >= NOW() - INTERVAL 7 DAY) AS messagesWeek,
        (SELECT COUNT(*) FROM `HBHub-Messages` WHERE messageEvent = 0) AS messagesEver,
        (SELECT COUNT(*) FROM `HBHub-Chats` WHERE chatStatus = ' . HBHUB_CHAT_STATUS_ACTIVE . ' AND chatType = ' . HBHUB_CHAT_TYPE_DM . ') AS dms,
        (SELECT COUNT(*) FROM `HBHub-Chats` WHERE chatStatus = ' . HBHUB_CHAT_STATUS_ACTIVE . ' AND chatType <> ' . HBHUB_CHAT_TYPE_DM . ') AS groupChats,
        (SELECT COUNT(DISTINCT chatId) FROM `HBHub-Messages` WHERE messageEvent = 0 AND messageSentTimestamp >= NOW() - INTERVAL 7 DAY) AS chatsWeek,
        (SELECT COUNT(*) FROM `HBHub-MessageReactions` WHERE reactionTimestamp >= NOW() - INTERVAL 7 DAY) AS reactionsWeek,
        (SELECT COUNT(*) FROM `HBHub-ChatAttachments` WHERE chatId IS NOT NULL AND attachmentUploadedTimestamp >= NOW() - INTERVAL 7 DAY) AS attachmentsWeek,
        (SELECT COALESCE(SUM(walletChips), 0) FROM `HBHub-CasinoWallets`) AS chips,
        (SELECT COUNT(*) FROM `HBHub-CasinoWallets`) AS wallets,
        (SELECT COALESCE(SUM(walletChips), 0) FROM `HBHub-CasinoWallets`)
            - (SELECT COALESCE(SUM(transactionAmount), 0) FROM `HBHub-CasinoTransactions` WHERE transactionTimestamp >= UTC_TIMESTAMP() - INTERVAL 7 DAY) AS chipsWeekAgo,
        (SELECT COUNT(*) FROM `HBHub-CasinoWallets` WHERE walletCreatedTimestamp < UTC_TIMESTAMP() - INTERVAL 7 DAY) AS walletsWeekAgo,
        (SELECT COUNT(*) FROM `HBHub-CasinoTransactions` WHERE transactionReason = \'dailyBonus\' AND transactionTimestamp >= UTC_TIMESTAMP() - INTERVAL 1 DAY) AS dailyBonuses,
        (SELECT COUNT(*) FROM `HBHub-CasinoTransactions` WHERE transactionReason = \'dailyBonus\' AND transactionTimestamp >= UTC_TIMESTAMP() - INTERVAL 8 DAY
            AND transactionTimestamp < UTC_TIMESTAMP() - INTERVAL 7 DAY) AS dailyBonusesWeekAgo,
        (SELECT COUNT(*) FROM `HBHub-TaskClaims` WHERE claimTask <> \'' . HBHUB_TASKS_BONUS_KEY . '\' AND claimTimestamp >= UTC_TIMESTAMP() - INTERVAL 1 DAY) AS tasksDay,
        (SELECT COUNT(*) FROM `HBHub-TaskClaims` WHERE claimTask <> \'' . HBHUB_TASKS_BONUS_KEY . '\' AND claimTimestamp >= UTC_TIMESTAMP() - INTERVAL 2 DAY
            AND claimTimestamp < UTC_TIMESTAMP() - INTERVAL 1 DAY) AS tasksPrevDay,
        (SELECT COUNT(*) FROM `HBHub-Feedback` WHERE ' . HBHUB_FEEDBACK_NEW_SQL . ') AS feedback,
        (SELECT COALESCE(SUM(watchdogCount), 0) FROM `HBHub-Watchdog` WHERE watchdogSeenTimestamp IS NULL AND watchdogCleared = 0) AS browserErrors,
        (SELECT COUNT(*) FROM `HBHub-MinerCrashReports` WHERE crashReportSeenTimestamp IS NULL) AS crashReports,
        (SELECT COUNT(*) FROM `HBHub-Users` WHERE userStatus = ' . HBHUB_SESSION_STATUS_BANNED . ') AS banned,
        (SELECT COUNT(*) FROM `HBHub-Users` WHERE userStatus IS NOT NULL AND userGhostBannedTimestamp IS NOT NULL) AS ghostBanned,
        (SELECT COUNT(*) FROM `HBHub-Users` WHERE userStatus IS NOT NULL AND userStatus <> ' . HBHUB_SESSION_STATUS_BANNED . '
            AND userAccountLockedTimestamp + INTERVAL ? MINUTE > NOW()) AS locked');
    $statement->execute([$lockoutMinutes]);
    return $statement->fetch();
}

/**
 * How many of something there were on each of the last ADMIN_OVERVIEW_DAYS days, today last. $sql selects one row per
 * day as (day, count) for the days since ? (a date), and goes by the database's own clock. Days with none are 0.
 *
 * @return array<string, int> 'Y-m-d' => count, oldest first
 */
function adminOverviewPerDay(PDO $db, string $sql): array
{
    // Today as the database sees it, so a day starts at the same time as the rows' own timestamps do
    $today = new DateTimeImmutable($db->query('SELECT CURDATE()')->fetchColumn());
    $first = $today->modify('-' . (ADMIN_OVERVIEW_DAYS - 1) . ' days');
    $days = [];
    for ($day = $first; $day <= $today; $day = $day->modify('+1 day')) {
        $days[$day->format('Y-m-d')] = 0;
    }

    $statement = $db->prepare($sql);
    $statement->execute([$first->format('Y-m-d')]);
    foreach ($statement->fetchAll(PDO::FETCH_NUM) as [$day, $count]) {
        if (isset($days[$day])) {
            $days[$day] = (int) $count;
        }
    }
    return $days;
}

/**
 * The casino's games in the last 7 days: rounds or spins, how many played, everything bet and what the house won
 * (the players' net the other way round, so a negative number is the players winning). Blackjack's insurance counts
 * as bet. $weeksAgo 1 gives the 7 days before that, for the + or - under each number.
 *
 * @return array<string, array{rounds: int, players: int, wagered: int, house: int}> the game's name => its numbers
 */
function adminOverviewCasino(PDO $db, int $weeksAgo = 0): array
{
    $week = static fn(string $column): string => $column . ' >= UTC_TIMESTAMP() - INTERVAL ' . (7 * ($weeksAgo + 1)) . ' DAY'
        . ($weeksAgo > 0 ? ' AND ' . $column . ' < UTC_TIMESTAMP() - INTERVAL ' . (7 * $weeksAgo) . ' DAY' : '');
    $games = [
        'Blackjack' => 'SELECT COUNT(DISTINCT roundId), COUNT(DISTINCT userId), COALESCE(SUM(playerWagered + playerInsurance), 0), COALESCE(-SUM(playerNet), 0)
            FROM `HBHub-BlackjackPlayerRounds` WHERE ' . $week('playerTimestamp'),
        'Baccarat' => 'SELECT COUNT(DISTINCT roundId), COUNT(DISTINCT userId), COALESCE(SUM(playerWagered), 0), COALESCE(-SUM(playerNet), 0)
            FROM `HBHub-BaccaratPlayerRounds` WHERE ' . $week('playerTimestamp'),
        'Roulette' => 'SELECT COUNT(*), COUNT(DISTINCT userId), COALESCE(SUM(spinWagered), 0), COALESCE(-SUM(spinNet), 0)
            FROM `HBHub-RouletteSpins` WHERE ' . $week('spinTimestamp'),
        'Slots' => 'SELECT COUNT(*), COUNT(DISTINCT userId), COALESCE(SUM(spinBet), 0), COALESCE(-SUM(spinNet), 0)
            FROM `HBHub-SlotSpins` WHERE ' . $week('spinTimestamp'),
    ];
    $casino = [];
    foreach ($games as $name => $sql) {
        [$rounds, $players, $wagered, $house] = $db->query($sql)->fetch(PDO::FETCH_NUM);
        $casino[$name] = ['rounds' => (int) $rounds, 'players' => (int) $players, 'wagered' => (int) $wagered, 'house' => (int) $house];
    }
    return $casino;
}

/**
 * The games' numbers: games played in the last 7 days, how many played them, and games played ever. A game is one
 * however many played it, so three people in one UNO game is 1 game and 3 players. The multiplayer games' tables have
 * a row per player and no game id, so their rows are grouped by the room and the second the game ended (every
 * player's row is stored by the same request, with the same UTC_TIMESTAMP()); a room that's gone counts as room 0, so
 * two such games ending in the very same second would count as one. Matador's players who left mid-game get their row
 * when they leave, so only the rows from the game's end make up its games, while the leavers still count as players.
 * Games still being played, Minesweeper's and
 * Sudoku's and Color Connect's left ones, Doodle Chain's players who left before the chains were shown, Snake's and Tetris's that were
 * left or stopped by their anticheat, and Slope's that came in too fast (or are still waiting for the ball to die), don't count. Ore Mining Inc. has no
 * games, so it's the players who saved in the last 7 days and everyone who has a save (null for
 * the games played).
 *
 * $weeksAgo 1 gives the 7 days before that, and "ever" as it was a week ago, for the + or - under each number. Ore
 * Mining Inc.'s players are null then, as a save only keeps when it was last saved; its saves a week ago go by when
 * each game was started ("started" in saveState, Unix ms; one without it counts as older).
 *
 * Growth out of hand has only saves too, so it's counted the same way (its saves a week ago by saveStartTimestamp). The
 * test sites have their own saves (hbHubFarmSavesTable()), so there it's the test players, and on the live site the real ones.
 *
 * Solitaire, Doom and Pengeby run in the browser only and keep nothing on the server, so all that's known about them
 * is how many times their page was opened (HBHub-PageViews, adminOverviewGameViews()): that's their "views", and their
 * games, players and ever are null.
 *
 * @return array<string, array{week: ?int, players: ?int, ever: ?int, views?: int}> the game's name => its numbers, in
 *     the order they're listed below
 */
function adminOverviewGames(PDO $db, int $weeksAgo = 0): array
{
    $views = adminOverviewGameViews($db, $weeksAgo);
    $viewsOnly = static fn(string $path): array => ['week' => null, 'players' => null, 'ever' => null, 'views' => $views[$path] ?? 0];
    $from = 'UTC_TIMESTAMP() - INTERVAL ' . (7 * ($weeksAgo + 1)) . ' DAY';
    $to = 'UTC_TIMESTAMP() - INTERVAL ' . (7 * $weeksAgo) . ' DAY';
    // One game in the multiplayer games' tables: its room and the second it ended (see above)
    $gameKey = "CONCAT_WS(',', COALESCE(roomId, 0), roomType, resultTimestamp)";
    // name => [table, timestamp column, WHERE for a finished game, what makes rows one game (null: every row is a
    // game of its own), WHERE for the rows that make up the games (null: all of them)]
    $tables = [
        'Chess' => ['HBHub-ChessResults', 'resultTimestamp', '1', $gameKey, null],
        'Matador' => ['HBHub-MatadorResults', 'resultTimestamp', '1', $gameKey, 'playerLeft = 0'],
        'UNO' => ['HBHub-UnoResults', 'resultTimestamp', '1', $gameKey, null],
        'Doodle Chain' => ['HBHub-DoodleResults', 'resultTimestamp', 'playerLeft = 0', $gameKey, null],
        'Wordle' => ['HBHub-WordleGames', 'gameStartTimestamp', 'gameResult <> 0 OR gameDate < CURDATE()', null, null],
        'Minesweeper' => ['HBHub-MinesweeperGames', 'gameEndTimestamp', 'gameResult IN (1, 2)', null, null],
        'Sudoku' => ['HBHub-SudokuGames', 'gameEndTimestamp', 'gameResult IN (1, 2)', null, null],
        'Color Connect' => ['HBHub-ColorConnectGames', 'gameEndTimestamp', 'gameResult IN (1, 2)', null, null],
        'Snake' => ['HBHub-SnakeGames', 'gameEndTimestamp', 'gameResult = 1', null, null],
        'Tetris' => ['HBHub-BlockfallGames', 'gameEndTimestamp', 'gameResult = 1', null, null],
        'Slope' => ['HBHub-SlopeGames', 'gameEndTimestamp', 'gameResult = 1', null, null],
    ];
    $games = [];
    foreach ($tables as $name => [$table, $column, $finished, $key, $gameRows]) {
        $inWeek = $column . ' >= ' . $from . ($weeksAgo > 0 ? ' AND ' . $column . ' < ' . $to : '');
        $inEver = $weeksAgo > 0 ? $column . ' < ' . $to : '1';
        // The games among the rows WHERE $when: each row, or each different game
        $countGames = static fn(string $when): string => $key === null
            ? 'COALESCE(SUM(' . $when . '), 0)'
            : 'COUNT(DISTINCT CASE WHEN (' . $when . ')' . ($gameRows !== null ? ' AND (' . $gameRows . ')' : '')
                . ' THEN ' . $key . ' END)';
        [$week, $players, $ever] = $db->query('SELECT ' . $countGames($inWeek) . ',
                COUNT(DISTINCT CASE WHEN ' . $inWeek . ' THEN userId END),
                ' . $countGames($inEver) . '
            FROM `' . $table . '` WHERE (' . $finished . ')')->fetch(PDO::FETCH_NUM);
        $games[$name] = ['week' => (int) $week, 'players' => (int) $players, 'ever' => (int) $ever];
        // The browser-only games go with the ones like them
        if ($name === 'Color Connect') {
            $games['Solitaire'] = $viewsOnly('/games/solitaire/');
        } elseif ($name === 'Slope') {
            $games['Doom (1993)'] = $viewsOnly('/games/doom/');
            $games['Pengeby'] = $viewsOnly('/games/pengeby/');
        }
    }
    $farmSaves = hbHubFarmSavesTable();
    if ($weeksAgo > 0) {
        $ever = $db->query('SELECT COUNT(*) FROM `HBHub-MinerSaves`
            WHERE COALESCE(CAST(saveState->>\'$.started\' AS UNSIGNED), 0) < (UNIX_TIMESTAMP() - ' . (7 * $weeksAgo * 86400) . ') * 1000')->fetchColumn();
        $games['Ore Mining Inc.'] = ['week' => null, 'players' => null, 'ever' => (int) $ever];
        $ever = $db->query('SELECT COUNT(*) FROM ' . $farmSaves . ' WHERE saveStartTimestamp < ' . $to)->fetchColumn();
        $games['Growth out of hand'] = ['week' => null, 'players' => null, 'ever' => (int) $ever];
        return $games;
    }
    [$players, $ever] = $db->query('SELECT COALESCE(SUM(saveUpdatedTimestamp >= ' . $from . '), 0), COUNT(*) FROM `HBHub-MinerSaves`')->fetch(PDO::FETCH_NUM);
    $games['Ore Mining Inc.'] = ['week' => null, 'players' => (int) $players, 'ever' => (int) $ever];
    [$players, $ever] = $db->query('SELECT COALESCE(SUM(saveUpdatedTimestamp >= ' . $from . '), 0), COUNT(*) FROM ' . $farmSaves)->fetch(PDO::FETCH_NUM);
    $games['Growth out of hand'] = ['week' => null, 'players' => (int) $players, 'ever' => (int) $ever];
    return $games;
}

/**
 * How many times the browser-only games' pages (Solitaire, Doom, Pengeby) were opened in the last 7 days (today and
 * the 6 days before, as page views are kept per day, like "Most visited pages"), or the 7 days before that for
 * $weeksAgo 1. Only what header.php counted: not Pengeby's game frame (games/pengeby/play.php has no header), and not
 * people who turned "Anonymous usage statistics" off. The address without its last slash counts too, in case one
 * ever gets a row.
 *
 * @return array<string, int> the page's path with its slash, like /games/doom/ => views
 */
function adminOverviewGameViews(PDO $db, int $weeksAgo): array
{
    $statement = $db->prepare('SELECT viewPath, SUM(viewCount) FROM `HBHub-PageViews`
        WHERE viewPath IN (\'/games/solitaire/\', \'/games/solitaire\', \'/games/doom/\', \'/games/doom\', \'/games/pengeby/\', \'/games/pengeby\')
            AND viewDate > CURDATE() - INTERVAL ? DAY AND viewDate <= CURDATE() - INTERVAL ? DAY
        GROUP BY viewPath');
    $statement->execute([7 * ($weeksAgo + 1), 7 * $weeksAgo]);
    $views = [];
    foreach ($statement->fetchAll(PDO::FETCH_NUM) as [$path, $count]) {
        $path = rtrim($path, '/') . '/';
        $views[$path] = ($views[$path] ?? 0) + (int) $count;
    }
    return $views;
}

/**
 * The chats with the most messages in the last 7 days, the most first.
 *
 * @return list<array{chatId: mixed, chatType: mixed, chatIconAttachmentId: mixed, chatTitle: string, messages: mixed}>
 */
function adminOverviewBusiestChats(PDO $db): array
{
    return $db->query('SELECT c.chatId, c.chatType, c.chatIconAttachmentId, ' . adminChatTitleSql() . ' AS chatTitle, m.messages
        FROM (SELECT chatId, COUNT(*) AS messages FROM `HBHub-Messages`
            WHERE messageEvent = 0 AND messageSentTimestamp >= NOW() - INTERVAL 7 DAY
            GROUP BY chatId ORDER BY messages DESC, chatId LIMIT ' . ADMIN_OVERVIEW_TOP . ') m
        JOIN `HBHub-Chats` c ON c.chatId = m.chatId
        ORDER BY m.messages DESC, c.chatId')->fetchAll();
}

/**
 * The people who sent the most messages in the last 7 days, the most first.
 *
 * @return list<array{userId: mixed, userName: string, userAvatarAttachmentId: mixed, messages: mixed}>
 */
function adminOverviewBusiestUsers(PDO $db): array
{
    return $db->query('SELECT u.userId, u.userName, u.userAvatarAttachmentId, m.messages
        FROM (SELECT userId, COUNT(*) AS messages FROM `HBHub-Messages`
            WHERE messageEvent = 0 AND messageSentTimestamp >= NOW() - INTERVAL 7 DAY
            GROUP BY userId ORDER BY messages DESC, userId LIMIT ' . ADMIN_OVERVIEW_TOP . ') m
        JOIN `HBHub-Users` u ON u.userId = m.userId
        ORDER BY m.messages DESC, u.userId')->fetchAll();
}

/**
 * Every page opened in the last 7 days (today and the 6 days before, as page views are kept per day), the most
 * first, with how many of those views weren't logged in. What counts as a view is in assets/php/pageViews.php.
 *
 * @return list<array{viewPath: string, views: mixed, guests: mixed}>
 */
function adminOverviewTopPages(PDO $db): array
{
    return $db->query('SELECT viewPath, SUM(viewCount) AS views, SUM(viewGuestCount) AS guests FROM `HBHub-PageViews`
        WHERE viewDate > CURDATE() - INTERVAL 7 DAY
        GROUP BY viewPath ORDER BY views DESC, viewPath')->fetchAll();
}

/**
 * The pages opened from a link (?utm_source= or another site, hbHubPageViewSource()) in the last ADMIN_OVERVIEW_DAYS
 * days, one row per source and page,
 * the most first: how many times, how many weren't logged in, and the last day it happened. At most
 * ADMIN_OVERVIEW_TOP_SOURCES rows.
 *
 * @return list<array{viewSource: string, viewPath: string, views: mixed, guests: mixed, lastDay: string}>
 */
function adminOverviewSources(PDO $db): array
{
    return $db->query('SELECT viewSource, viewPath, SUM(viewCount) AS views, SUM(viewGuestCount) AS guests, MAX(viewDate) AS lastDay
        FROM `HBHub-PageSources` WHERE viewDate > CURDATE() - INTERVAL ' . ADMIN_OVERVIEW_DAYS . ' DAY
        GROUP BY viewSource, viewPath ORDER BY views DESC, lastDay DESC, viewSource, viewPath LIMIT ' . ADMIN_OVERVIEW_TOP_SOURCES)->fetchAll();
}

/**
 * How many accounts have what on under "Help improve HB Hub" in their settings: everything, only error reports,
 * nothing, or only statistics (hbHubImproveLevel(), keys in ADMIN_IMPROVE_LEVELS' order). Accounts count like the
 * Accounts number at the top: not deleted ones or the HB Hub System account. Each account's settings are read in PHP,
 * as the switches fall back to the old improveSite one when they aren't saved yet (userSettings.php).
 *
 * @return array<string, int> level => accounts
 */
function adminOverviewImprove(PDO $db): array
{
    $levels = array_fill_keys(array_keys(ADMIN_IMPROVE_LEVELS), 0);
    $statement = $db->query('SELECT userSettings FROM `HBHub-Users` WHERE userStatus IS NOT NULL AND userId <> 0');
    foreach ($statement->fetchAll(PDO::FETCH_COLUMN) as $json) {
        $levels[hbHubImproveLevel(hbHubUserSettings($json))]++;
    }
    return $levels;
}

/**
 * A pie chart of $levels (from adminOverviewImprove()) with a legend of each slice's share and count next to it. Each
 * slice is a circle whose stroke is as wide as the pie, dashed to only draw its part (pathLength 100 makes the dash
 * the percent), so there's no maths with arcs. Only statistics is left out when nobody has it, so the pie normally
 * has the three slices. A <title> on each slice gives a tooltip; colours are classes in admin.css.
 *
 * @param array<string, int> $levels
 */
function adminOverviewPieHtml(array $levels): string
{
    $total = array_sum($levels);
    if ($total === 0) {
        return '<p class="admin-empty">There are no accounts yet.</p>';
    }
    if ($levels['stats'] === 0) {
        unset($levels['stats']);
    }

    $svg = '<svg class="admin-pie-svg" viewBox="0 0 40 40" role="img" aria-label="Share of accounts by what they have on under Help improve HB Hub">';
    $legend = '';
    $start = 0.0;
    foreach ($levels as $level => $count) {
        $percent = $count / $total * 100;
        $label = ADMIN_IMPROVE_LEVELS[$level];
        $shown = number_format(round($percent)) . '%';
        if ($count > 0) {
            $svg .= '<circle class="admin-pie-slice admin-improve-' . $level . '" cx="20" cy="20" r="10" pathLength="100"'
                . ' stroke-dasharray="' . round($percent, 3) . ' 100" stroke-dashoffset="' . round(-$start, 3) . '" transform="rotate(-90 20 20)">'
                . '<title>' . htmlspecialchars($label . ': ' . $shown . ' (' . number_format($count) . ' accounts)') . '</title></circle>';
        }
        $legend .= '<li><span class="admin-improve admin-improve-' . $level . '">' . htmlspecialchars($label) . '</span>'
            . '<span class="admin-pie-value">' . $shown . ' <span class="admin-small">' . number_format($count) . '</span></span></li>';
        $start += $percent;
    }
    $svg .= '</svg>';

    return '<div class="admin-pie">' . $svg . '<ul class="admin-pie-legend">' . $legend . '</ul></div>';
}

/**
 * A bar chart of $days (from adminOverviewPerDay()), one bar per day with its top corners rounded, as HTML: the
 * total and today's number as its caption, the highest number over the chart, the first, middle and last dates under it, a tooltip per day (an SVG <title> on a
 * column as tall as the chart, so it's easy to point at), and the numbers as a table under "Show as a table".
 * $noun is what's counted, like "messages". No inline styles, as the CSP doesn't allow them: it's all attributes and
 * classes in admin.css.
 *
 * @param array<string, int> $days 'Y-m-d' => count, oldest first
 */
function adminOverviewChartHtml(array $days, string $noun, string $label): string
{
    $max = max(1, ...array_values($days));
    $count = count($days);
    $slot = ADMIN_OVERVIEW_CHART_W / $count;
    $barW = $slot - ADMIN_OVERVIEW_BAR_GAP;
    $dates = array_keys($days);

    $svg = '<svg class="admin-chart-svg" viewBox="0 0 ' . ADMIN_OVERVIEW_CHART_W . ' ' . ADMIN_OVERVIEW_CHART_H . '" preserveAspectRatio="none" role="img" aria-label="'
        . htmlspecialchars($label) . '">'
        . '<line class="admin-chart-grid" x1="0" y1="0.5" x2="' . ADMIN_OVERVIEW_CHART_W . '" y2="0.5"/>'
        . '<line class="admin-chart-grid" x1="0" y1="' . ADMIN_OVERVIEW_CHART_H / 2 . '" x2="' . ADMIN_OVERVIEW_CHART_W . '" y2="' . ADMIN_OVERVIEW_CHART_H / 2 . '"/>';
    $i = 0;
    foreach ($days as $date => $value) {
        $x = $i * $slot + ADMIN_OVERVIEW_BAR_GAP / 2;
        $h = $value / $max * ADMIN_OVERVIEW_CHART_H;
        $svg .= '<g class="admin-chart-day' . ($i === $count - 1 ? ' is-today' : '') . '"><title>'
            . htmlspecialchars(date('D d/m', strtotime($date)) . ': ' . number_format($value) . ' ' . $noun) . '</title>'
            . '<rect class="admin-chart-hit" x="' . round($i * $slot, 2) . '" y="0" width="' . round($slot, 2) . '" height="' . ADMIN_OVERVIEW_CHART_H . '"/>';
        if ($value > 0) {
            // Rounded at the top only, square on the baseline
            $r = min(4, $barW / 2, $h);
            $top = ADMIN_OVERVIEW_CHART_H - $h;
            $svg .= '<path class="admin-chart-bar" d="M' . round($x, 2) . ' ' . ADMIN_OVERVIEW_CHART_H
                . 'V' . round($top + $r, 2) . 'Q' . round($x, 2) . ' ' . round($top, 2) . ' ' . round($x + $r, 2) . ' ' . round($top, 2)
                . 'H' . round($x + $barW - $r, 2) . 'Q' . round($x + $barW, 2) . ' ' . round($top, 2) . ' ' . round($x + $barW, 2) . ' ' . round($top + $r, 2)
                . 'V' . ADMIN_OVERVIEW_CHART_H . 'Z"/>';
        }
        $svg .= '</g>';
        $i++;
    }
    $svg .= '<line class="admin-chart-axis" x1="0" y1="' . (ADMIN_OVERVIEW_CHART_H - 0.5) . '" x2="' . ADMIN_OVERVIEW_CHART_W . '" y2="' . (ADMIN_OVERVIEW_CHART_H - 0.5) . '"/></svg>';

    $rows = '';
    foreach (array_reverse($days, true) as $date => $value) {
        $rows .= '<tr><td class="admin-nowrap">' . date('D d/m/Y', strtotime($date)) . '</td><td>' . number_format($value) . '</td></tr>';
    }

    // The panel it's in has the title, so the caption is the total, big, and today's number
    return '<figure class="admin-chart"><figcaption class="admin-chart-title"><span class="admin-chart-total">' . number_format(array_sum($days)) . '</span>'
        . ' <span class="admin-small">in ' . $count . ' days &middot; ' . number_format(end($days)) . ' today</span>'
        . '<span class="admin-visually-hidden">: ' . htmlspecialchars($label) . '</span></figcaption>'
        . '<div class="admin-chart-plot"><span class="admin-chart-max admin-small">' . number_format($max) . '</span>'
        . '<span class="admin-chart-mid admin-small">' . number_format($max / 2, $max % 2 === 0 ? 0 : 1) . '</span>' . $svg . '</div>'
        . '<div class="admin-chart-dates admin-small"><span>' . date('d/m', strtotime($dates[0])) . '</span><span>'
        . date('d/m', strtotime($dates[intdiv($count, 2)])) . '</span><span>Today</span></div>'
        . '<details class="admin-chart-table"><summary class="admin-small">Show as a table</summary><div class="admin-table-wrap"><table class="admin-table">'
        . '<thead><tr><th scope="col">Day</th><th scope="col">' . htmlspecialchars(ucfirst($noun)) . '</th></tr></thead><tbody>' . $rows . '</tbody></table></div></details>'
        . '</figure>';
}

/**
 * The requests sent to Giphy in each of the last ADMIN_OVERVIEW_GIPHY_HOURS hours, this hour last, by the database's
 * own clock (HBHub-GiphyCalls, counted by hbHubGiphyCallCount()). Hours with none are 0, and so is everything when
 * the table isn't there yet.
 *
 * @return array<string, array{calls: int, limited: int}> 'Y-m-d H:00:00' => its numbers, oldest first
 */
function adminOverviewGiphyPerHour(PDO $db): array
{
    // The hours are stepped through as wall-clock times (in UTC, which has no summer time to skip or repeat an hour),
    // to match the hours the database stored by NOW()
    $utc = new DateTimeZone('UTC');
    $now = new DateTimeImmutable($db->query('SELECT DATE_FORMAT(NOW(), \'%Y-%m-%d %H:00:00\')')->fetchColumn(), $utc);
    $first = $now->modify('-' . (ADMIN_OVERVIEW_GIPHY_HOURS - 1) . ' hours');
    $hours = [];
    for ($hour = $first; $hour <= $now; $hour = $hour->modify('+1 hour')) {
        $hours[$hour->format('Y-m-d H:00:00')] = ['calls' => 0, 'limited' => 0];
    }

    try {
        $statement = $db->prepare('SELECT giphyCallHour, giphyCallCount, giphyCallLimitedCount FROM `HBHub-GiphyCalls` WHERE giphyCallHour >= ?');
        $statement->execute([$first->format('Y-m-d H:00:00')]);
        foreach ($statement->fetchAll(PDO::FETCH_NUM) as [$hour, $calls, $limited]) {
            if (isset($hours[$hour])) {
                $hours[$hour] = ['calls' => (int) $calls, 'limited' => (int) $limited];
            }
        }
    } catch (PDOException) {
        // The migration that adds the table hasn't been run yet
    }
    return $hours;
}

/**
 * The Giphy API calls chart: a thin bar per hour of $hours (from adminOverviewGiphyPerHour()), red for the hours that
 * hit Giphy's limit ($limit calls, or Giphy turned one away with a 429), a dashed red line at the limit when a bar
 * reaches it, and a faint line at each midnight. Built like adminOverviewChartHtml() (a tooltip per hour, the numbers
 * under "Show as a table", but only the hours that had calls, as 168 rows of mostly 0 says nothing).
 *
 * @param array<string, array{calls: int, limited: int}> $hours
 */
function adminOverviewGiphyChartHtml(array $hours, int $limit): string
{
    $calls = array_column($hours, 'calls');
    $max = max(1, ...$calls);
    $count = count($hours);
    $slot = ADMIN_OVERVIEW_CHART_W / $count;
    $barW = $slot * 0.5; // narrow, with as much space between them
    $times = array_keys($hours);
    $isHit = static fn(array $hour): bool => $hour['calls'] >= $limit || $hour['limited'] > 0;
    $hitHours = count(array_filter($hours, $isHit));

    $svg = '<svg class="admin-chart-svg" viewBox="0 0 ' . ADMIN_OVERVIEW_CHART_W . ' ' . ADMIN_OVERVIEW_CHART_H . '" preserveAspectRatio="none" role="img" aria-label="Requests to Giphy each hour">'
        . '<line class="admin-chart-grid" x1="0" y1="0.5" x2="' . ADMIN_OVERVIEW_CHART_W . '" y2="0.5"/>'
        . '<line class="admin-chart-grid" x1="0" y1="' . ADMIN_OVERVIEW_CHART_H / 2 . '" x2="' . ADMIN_OVERVIEW_CHART_W . '" y2="' . ADMIN_OVERVIEW_CHART_H / 2 . '"/>';
    $i = 0;
    foreach ($hours as $time => $hour) {
        $start = strtotime($time);
        if ($i > 0 && date('H', $start) === '00') {
            $svg .= '<line class="admin-chart-midnight" x1="' . round($i * $slot, 2) . '" y1="0" x2="' . round($i * $slot, 2) . '" y2="' . ADMIN_OVERVIEW_CHART_H . '"/>';
        }
        $tip = date('D d/m H:00', $start) . '–' . date('H:00', $start + 3600) . ': ' . number_format($hour['calls']) . ' ' . ($hour['calls'] === 1 ? 'call' : 'calls')
            . ($isHit($hour) ? ' – hit the limit' . ($hour['limited'] > 0 ? ', ' . number_format($hour['limited']) . ' turned away' : '') : '');
        $svg .= '<g class="admin-chart-day' . ($i === $count - 1 ? ' is-today' : '') . '"><title>' . htmlspecialchars($tip) . '</title>'
            . '<rect class="admin-chart-hit" x="' . round($i * $slot, 2) . '" y="0" width="' . round($slot, 2) . '" height="' . ADMIN_OVERVIEW_CHART_H . '"/>';
        if ($hour['calls'] > 0) {
            $h = $hour['calls'] / $max * ADMIN_OVERVIEW_CHART_H;
            $svg .= '<rect class="admin-chart-bar' . ($isHit($hour) ? ' is-limit' : '') . '" x="' . round($i * $slot + ($slot - $barW) / 2, 2)
                . '" y="' . round(ADMIN_OVERVIEW_CHART_H - $h, 2) . '" width="' . round($barW, 2) . '" height="' . round($h, 2) . '"/>';
        }
        $svg .= '</g>';
        $i++;
    }
    if ($max >= $limit) {
        $y = round(ADMIN_OVERVIEW_CHART_H - $limit / $max * ADMIN_OVERVIEW_CHART_H, 2);
        $svg .= '<line class="admin-chart-limit" x1="0" y1="' . $y . '" x2="' . ADMIN_OVERVIEW_CHART_W . '" y2="' . $y . '"><title>The limit: ' . number_format($limit) . ' calls an hour</title></line>';
    }
    $svg .= '<line class="admin-chart-axis" x1="0" y1="' . (ADMIN_OVERVIEW_CHART_H - 0.5) . '" x2="' . ADMIN_OVERVIEW_CHART_W . '" y2="' . (ADMIN_OVERVIEW_CHART_H - 0.5) . '"/></svg>';

    $rows = '';
    foreach (array_reverse($hours, true) as $time => $hour) {
        if ($hour['calls'] > 0) {
            $start = strtotime($time);
            $rows .= '<tr' . ($isHit($hour) ? ' class="admin-chart-hot"' : '') . '><td class="admin-nowrap">' . date('D d/m H:00', $start) . '–' . date('H:00', $start + 3600) . '</td>'
                . '<td>' . number_format($hour['calls']) . '</td><td>' . number_format($hour['limited']) . '</td></tr>';
        }
    }
    $table = $rows === '' ? '' : '<details class="admin-chart-table"><summary class="admin-small">Show as a table</summary><div class="admin-table-wrap"><table class="admin-table">'
        . '<thead><tr><th scope="col">Hour</th><th scope="col">Calls</th><th scope="col" title="Answered with 429, too many calls">Turned away</th></tr></thead><tbody>' . $rows . '</tbody></table></div></details>';

    return '<figure class="admin-chart"><figcaption class="admin-chart-title"><span class="admin-chart-total">' . number_format(array_sum($calls)) . '</span>'
        . ' <span class="admin-small">in ' . intdiv($count, 24) . ' days &middot; ' . number_format(end($calls)) . ' this hour &middot; busiest hour ' . number_format(max($calls))
        . ' &middot; limit ' . number_format($limit) . ' an hour</span>'
        . ($hitHours > 0 ? ' <span class="admin-small admin-chart-hot">&middot; ' . $hitHours . ' ' . ($hitHours === 1 ? 'hour' : 'hours') . ' hit it</span>' : '')
        . '<span class="admin-visually-hidden">: Requests to Giphy each hour</span></figcaption>'
        . '<div class="admin-chart-plot"><span class="admin-chart-max admin-small">' . number_format($max) . '</span>'
        . '<span class="admin-chart-mid admin-small">' . number_format($max / 2, $max % 2 === 0 ? 0 : 1) . '</span>' . $svg . '</div>'
        . '<div class="admin-chart-dates admin-small"><span>' . date('D d/m H:00', strtotime($times[0])) . '</span><span>'
        . date('D d/m H:00', strtotime($times[intdiv($count, 2)])) . '</span><span>Now</span></div>'
        . $table . '</figure>';
}

/**
 * One headline number: what it is over it, the number big, and a line about it under it. $trend is extra HTML for the
 * end of that line, like adminOverviewTrendHtml()'s up or down. $live puts a pulsing green dot by the label.
 */
function adminOverviewKpiHtml(string $label, int $value, string $note, string $trend = '', bool $live = false): string
{
    return '<li class="card admin-kpi">'
        . '<span class="admin-kpi-label">' . ($live ? '<span class="admin-live-dot" aria-hidden="true"></span>' : '') . htmlspecialchars($label) . '</span>'
        . '<span class="admin-kpi-value">' . number_format($value) . '</span>'
        . '<span class="admin-kpi-note">' . $trend . '<span>' . htmlspecialchars($note) . '</span></span></li>';
}

/**
 * How $now compares to $before, as a small green arrow up or red arrow down with the change in percent ("▲ 12%"), or
 * "No change". From nothing it's the number itself ("▲ 5"), as a percent of nothing means nothing.
 */
function adminOverviewTrendHtml(int $now, int $before): string
{
    if ($now === $before) {
        return '<span class="admin-trend">No change</span>';
    }
    $up = $now > $before;
    $change = $before === 0 ? number_format($now) : number_format(abs($now - $before) / $before * 100) . '%';
    return '<span class="admin-trend ' . ($up ? 'is-up' : 'is-down') . '"><span aria-hidden="true">' . hbHubIcon($up ? 'triangle-up' : 'triangle-down') . '</span> '
        . '<span class="admin-visually-hidden">' . ($up ? 'Up' : 'Down') . ' </span>' . $change . '</span>';
}

/**
 * The change from a week before as a small line under a number in the casino and games panels: green "+12", red
 * "−5", or a faint "±0". $before is the number a week before (hovering shows it), or null for nothing to compare to,
 * which shows nothing.
 */
function adminOverviewDeltaHtml(int $now, ?int $before): string
{
    if ($before === null) {
        return '';
    }
    $change = $now - $before;
    $class = $change > 0 ? ' is-up' : ($change < 0 ? ' is-down' : '');
    $text = $change > 0 ? '+' . number_format($change) : ($change < 0 ? '−' . number_format(-$change) : '±0');
    return '<span class="admin-delta' . $class . '" title="A week before: ' . number_format($before) . '">'
        . '<span class="admin-visually-hidden">Compared to a week before: </span>' . $text . '</span>';
}

/**
 * A panel on the dashboard's grid: a settings card with its heading and, if given, a tag on the right of it (like
 * "Last 7 days"), taking $span of the grid's 12 columns on a wide screen. $body is its HTML.
 */
function adminOverviewPanelHtml(string $id, string $title, string $tag, int $span, string $body): string
{
    return '<section class="card settings-card admin-panel admin-span-' . $span . '" aria-labelledby="' . $id . '">'
        . '<div class="admin-panel-head"><h2 id="' . $id . '">' . htmlspecialchars($title) . '</h2>'
        . ($tag !== '' ? '<span class="admin-panel-tag">' . htmlspecialchars($tag) . '</span>' : '') . '</div>'
        . $body . '</section>';
}

/**
 * A thin bar showing $value next to the highest one, $max, as an SVG (a width in a style isn't allowed by the CSP).
 */
function adminOverviewMeterHtml(int $value, int $max): string
{
    $width = $max > 0 ? round($value / $max * 100, 1) : 0;
    return '<svg class="admin-meter" viewBox="0 0 100 4" preserveAspectRatio="none" aria-hidden="true">'
        . '<rect class="admin-meter-track" width="100" height="4" rx="2"/><rect class="admin-meter-fill" width="' . $width . '" height="4" rx="2"/></svg>';
}

/**
 * A ranked list of the busiest chats, people or pages: each row is $rows' link (from $linkHtml), its number (the
 * row's $key, the most first) on the right, and a bar under it showing how it compares to the top one. $empty is what
 * it says when there are none.
 *
 * @param list<array<string, mixed>> $rows each with $key
 * @param callable(array<string, mixed>): string $linkHtml the HTML of a row's link and anything after it
 */
function adminOverviewRankHtml(array $rows, callable $linkHtml, string $key = 'messages', string $empty = 'No messages in the last 7 days.'): string
{
    if ($rows === []) {
        return '<p class="admin-empty">' . htmlspecialchars($empty) . '</p>';
    }
    $max = (int) $rows[0][$key];
    $html = '<ol class="admin-rank">';
    foreach ($rows as $row) {
        $html .= '<li><div class="admin-rank-row">' . $linkHtml($row)
            . '<span class="admin-rank-value">' . number_format((int) $row[$key]) . '</span></div>'
            . adminOverviewMeterHtml((int) $row[$key], $max) . '</li>';
    }
    return $html . '</ol>';
}

/**
 * A number of chips won or lost, with + for more than nothing, red when it's below nothing.
 */
function adminOverviewSignedHtml(int $chips): string
{
    return '<span class="' . ($chips < 0 ? 'admin-overview-minus' : ($chips > 0 ? 'admin-overview-plus' : '')) . '">'
        . ($chips > 0 ? '+' : '') . number_format($chips) . '</span>';
}

$siteConfig = require dirname($_SERVER['DOCUMENT_ROOT']) . '/hbHubSiteConfig.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/loginLimit.php';
[, $adminLockoutMinutes] = hbHubLoginLimits($siteConfig);

$adminTotals = array_map('intval', adminOverviewTotals($db, $adminLockoutMinutes));
$adminMessagesPerDay = adminOverviewPerDay($db, 'SELECT DATE(messageSentTimestamp) AS day, COUNT(*) FROM `HBHub-Messages`
    WHERE messageEvent = 0 AND messageSentTimestamp >= ? GROUP BY day');
$adminSignupsPerDay = adminOverviewPerDay($db, 'SELECT DATE(userCreatedTimestamp) AS day, COUNT(*) FROM `HBHub-Users`
    WHERE userId <> 0 AND userCreatedTimestamp >= ? GROUP BY day');
$adminViewsPerDay = adminOverviewPerDay($db, 'SELECT viewDate, SUM(viewCount) FROM `HBHub-PageViews`
    WHERE viewDate >= ? GROUP BY viewDate');
$adminErrorsPerDay = adminOverviewPerDay($db, 'SELECT DATE(watchdogLastTimestamp) AS day, SUM(watchdogCount) FROM `HBHub-Watchdog`
    WHERE watchdogLastTimestamp >= ? GROUP BY day');
$adminGiphyPerHour = adminOverviewGiphyPerHour($db);
$adminGiphyLimit = hbHubGiphyHourlyLimit($siteConfig);
$adminImprove = adminOverviewImprove($db);
$adminTopPages = adminOverviewTopPages($db);
$adminSources = adminOverviewSources($db);
$adminCasino = adminOverviewCasino($db);
$adminCasinoBefore = adminOverviewCasino($db, 1);
$adminGames = adminOverviewGames($db);
$adminGamesBefore = adminOverviewGames($db, 1);
$adminBusiestChats = adminOverviewBusiestChats($db);
$adminBusiestUsers = adminOverviewBusiestUsers($db);
// The "Needs a look" strip: label => [count, where it's dealt with, whether a count above 0 is worth pointing out]
$adminAttention = [
    'New feedback' => [$adminTotals['feedback'], '/admin/feedback?view=all&status=new', true],
    'New browser errors' => [$adminTotals['browserErrors'], '/admin/watchdog', true],
    'New crash reports' => [$adminTotals['crashReports'], '/admin/crashes', true],
    'Locked' => [$adminTotals['locked'], '/admin/?list=users&sort=status', false],
    'Ghost banned' => [$adminTotals['ghostBanned'], '/admin/?list=users&sort=status', false],
    'Banned' => [$adminTotals['banned'], '/admin/?list=users&sort=status', false],
];
$adminNeedsLook = 0;
foreach ($adminAttention as [$count, , $pointOut]) {
    $adminNeedsLook += $pointOut ? $count : 0;
}
// The casino's totals for the week. Players can't be added up, as the same person plays more than one game.
$adminCasinoTotal = ['rounds' => 0, 'wagered' => 0, 'house' => 0];
$adminCasinoTotalBefore = $adminCasinoTotal;
foreach ($adminCasino as $name => $game) {
    foreach ($adminCasinoTotal as $key => $sum) {
        $adminCasinoTotal[$key] = $sum + $game[$key];
        $adminCasinoTotalBefore[$key] += $adminCasinoBefore[$name][$key];
    }
}
$adminActivePercent = $adminTotals['accounts'] > 0 ? round($adminTotals['seenDay'] / $adminTotals['accounts'] * 100) : 0;
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/header.php'; ?>
    <link rel="stylesheet" href="/assets/css/settings.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/settings.css') ?>">
    <link rel="stylesheet" href="/assets/css/admin.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/admin.css') ?>">
    <script src="/assets/js/pictureQueue.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/js/pictureQueue.js') ?>" defer></script>
    <script src="/assets/js/admin.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/js/admin.js') ?>" defer></script>
    <title>Overview - Admin panel - HB Hub</title>
    <meta name="robots" content="noindex">
</head>
<body>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/navPanel.php'; ?>
    <main class="settings settings-page admin">
        <div class="settings-layout">
            <?= adminListsMenuHtml($db, 'overview') ?>

            <div class="settings-content">
                <header class="admin-dash-header">
                    <h1>Overview</h1>
                    <p class="admin-small">Worked out at <?= date('H:i') ?>. Reload the page for the newest numbers.</p>
                </header>

                <section class="card admin-alerts<?= $adminNeedsLook > 0 ? ' is-on' : '' ?>" aria-labelledby="admin-overview-attention-heading">
                    <h2 id="admin-overview-attention-heading" class="admin-alerts-title">
                        <?= $adminNeedsLook > 0 ? 'Needs a look' : 'All clear' ?>
                    </h2>
                    <ul class="admin-alerts-list">
                        <?php foreach ($adminAttention as $label => [$count, $href, $pointOut]): ?>
                            <li>
                                <a class="admin-alert<?= $count === 0 ? ' is-zero' : ($pointOut ? ' is-hot' : '') ?>" href="<?= htmlspecialchars($href) ?>">
                                    <span class="admin-alert-count"><?= number_format($count) ?></span>
                                    <span><?= htmlspecialchars($label) ?></span>
                                </a>
                            </li>
                        <?php endforeach; ?>
                    </ul>
                    <?php if ($adminNeedsLook > 0): ?>
                        <form action="/admin/" method="post" class="admin-alerts-seen" data-confirm="Mark all new feedback, browser errors and crash reports as seen? They stay in their lists, but stop counting as new.">
                            <input type="hidden" name="action" value="seenAll">
                            <button type="submit" class="btn btn-compact btn-secondary btn-sm">Mark everything as seen</button>
                        </form>
                    <?php endif; ?>
                </section>

                <div class="admin-dash">
                    <section class="admin-span-12" aria-label="The main numbers">
                        <ul class="admin-kpis">
                            <?= adminOverviewKpiHtml('Online now', $adminTotals['online'], number_format($adminTotals['seenDay']) . ' active today (' . $adminActivePercent . '% of accounts) · ' . number_format($adminTotals['seenWeek']) . ' this week', '', true) ?>
                            <?= adminOverviewKpiHtml('Messages today', $adminTotals['messagesDay'], 'on the 24 hours before', adminOverviewTrendHtml($adminTotals['messagesDay'], $adminTotals['messagesPrevDay'])) ?>
                            <?= adminOverviewKpiHtml('Tasks completed', $adminTotals['tasksDay'], 'on the 24 hours before', adminOverviewTrendHtml($adminTotals['tasksDay'], $adminTotals['tasksPrevDay'])) ?>
                            <?= adminOverviewKpiHtml('Accounts', $adminTotals['accounts'], '+' . number_format($adminTotals['newWeek']) . ' new this week', adminOverviewTrendHtml($adminTotals['newWeek'], $adminTotals['newPrevWeek'])) ?>
                        </ul>
                    </section>

                    <?= adminOverviewPanelHtml('admin-overview-messages-heading', 'Messages', 'Last ' . ADMIN_OVERVIEW_DAYS . ' days', 8,
                        adminOverviewChartHtml($adminMessagesPerDay, 'messages', 'Messages sent each day')) ?>
                    <?= adminOverviewPanelHtml('admin-overview-signups-heading', 'New accounts', 'Last ' . ADMIN_OVERVIEW_DAYS . ' days', 4,
                        adminOverviewChartHtml($adminSignupsPerDay, 'new accounts', 'New accounts each day')) ?>

                    <?php ob_start(); ?>
                    <dl class="admin-stats">
                        <div><dt>Chats in use</dt><dd><?= number_format($adminTotals['chatsWeek']) ?></dd></div>
                        <div><dt>Messages</dt><dd><?= number_format($adminTotals['messagesWeek']) ?></dd></div>
                        <div><dt>Reactions</dt><dd><?= number_format($adminTotals['reactionsWeek']) ?></dd></div>
                        <div><dt>Attachments</dt><dd><?= number_format($adminTotals['attachmentsWeek']) ?></dd></div>
                    </dl>
                    <p class="admin-panel-sub">All time</p>
                    <dl class="admin-stats">
                        <div><dt>DMs</dt><dd><?= number_format($adminTotals['dms']) ?></dd></div>
                        <div><dt>Groups</dt><dd><?= number_format($adminTotals['groupChats']) ?></dd></div>
                        <div class="admin-stats-wide"><dt>Messages ever</dt><dd><?= number_format($adminTotals['messagesEver']) ?></dd></div>
                    </dl>
                    <?= adminOverviewPanelHtml('admin-overview-chat-heading', 'Chat', 'Last 7 days', 4, ob_get_clean()) ?>

                    <?= adminOverviewPanelHtml('admin-overview-chats-heading', 'Busiest chats', 'Last 7 days', 4,
                        adminOverviewRankHtml($adminBusiestChats, static function (array $chat): string {
                            $chatId = (int) $chat['chatId'];
                            return '<a class="admin-list-link" href="/admin/chat?chat=' . $chatId . '">'
                                . adminAvatarHtml(adminChatIconUrl($chatId, $chat['chatIconAttachmentId']), $chat['chatTitle'], true)
                                . '<span class="admin-list-name">' . htmlspecialchars($chat['chatTitle']) . '</span></a>'
                                . '<span class="admin-small">' . ((int) $chat['chatType'] === HBHUB_CHAT_TYPE_DM ? 'DM' : 'Group') . '</span>';
                        })) ?>
                    <?= adminOverviewPanelHtml('admin-overview-users-heading', 'Most messages sent', 'Last 7 days', 4,
                        adminOverviewRankHtml($adminBusiestUsers, static function (array $user): string {
                            $userId = (int) $user['userId'];
                            return '<a class="admin-list-link" href="/admin/user?user=' . $userId . '">'
                                . adminAvatarHtml(hbHubAvatarUrl($userId, $user['userAvatarAttachmentId'] !== null ? (int) $user['userAvatarAttachmentId'] : null), $user['userName'], true)
                                . '<span class="admin-list-name">' . htmlspecialchars($user['userName']) . '</span></a>';
                        })) ?>

                    <?= adminOverviewPanelHtml('admin-overview-views-heading', 'Page views', 'Last ' . ADMIN_OVERVIEW_DAYS . ' days', 8,
                        adminOverviewChartHtml($adminViewsPerDay, 'page views', 'Pages opened each day')
                        . '<p class="admin-panel-foot">Every time a page is opened, including the chat switching to another chat. Reloads after sending something, prefetches, error pages and bots don\'t count. Only a count per page and day is kept, and only for ' . HBHUB_PAGE_VIEWS_KEEP_DAYS . ' days.</p>') ?>
                    <?php // Every page of the week, so the list scrolls inside the panel to fit next to the chart ?>
                    <?= adminOverviewPanelHtml('admin-overview-pages-heading', 'Most visited pages', 'Last 7 days', 4,
                        '<div class="admin-rank-scroll" tabindex="0" aria-label="Most visited pages">'
                        . adminOverviewRankHtml($adminTopPages, static function (array $page): string {
                            $guests = (int) $page['views'] > 0 ? round((int) $page['guests'] / (int) $page['views'] * 100) : 0;
                            // Chat pages are /chat/ whichever chat it was, as the query isn't kept
                            return '<a class="admin-list-link" href="' . htmlspecialchars($page['viewPath']) . '">'
                                . '<code class="admin-list-name">' . htmlspecialchars($page['viewPath']) . '</code></a>'
                                . ($guests > 0 ? '<span class="admin-small" title="Not logged in">' . $guests . '% guests</span>' : '');
                        }, 'views', 'No page views in the last 7 days.') . '</div>') ?>

                    <?= adminOverviewPanelHtml('admin-overview-errors-heading', 'Browser errors', 'Last ' . ADMIN_OVERVIEW_DAYS . ' days', 8,
                        adminOverviewChartHtml($adminErrorsPerDay, 'errors', 'Errors in people\'s browsers each day')
                        . '<p class="admin-panel-foot">Every error the Watchdog noted. Cleared reports still count. Reports are kept for ' . HBHUB_WATCHDOG_KEEP_DAYS . ' days. <a href="/admin/watchdog">See them under Browser errors</a>.</p>') ?>
                    <?= adminOverviewPanelHtml('admin-overview-improve-heading', 'Help improve HB Hub', 'Accounts', 4,
                        adminOverviewPieHtml($adminImprove)
                        . '<p class="admin-panel-foot">What the ' . number_format(array_sum($adminImprove)) . ' accounts have turned on. Global Privacy Control starts with neither.</p>') ?>

                    <?= adminOverviewPanelHtml('admin-overview-giphy-heading', 'Giphy API calls', 'Last 7 days, per hour', 12,
                        adminOverviewGiphyChartHtml($adminGiphyPerHour, $adminGiphyLimit)
                        . '<p class="admin-panel-foot">Every GIF search (and trending) the GIF picker sent to Giphy. Searches answered from the 15-minute cache don\'t count. Red hours hit the limit of ' . number_format($adminGiphyLimit) . ' calls an hour (<code>giphy_hourly_limit</code> in the config) or had a call turned away by Giphy.'
                        . (hbHubGiphyApiKey($siteConfig) === null ? ' <strong>GIFs are turned off in the config.</strong>' : '') . '</p>') ?>

                    <?php ob_start(); ?>
                    <?php if ($adminSources === []): ?>
                        <p class="admin-empty">Nobody has opened a page from a link in the last <?= ADMIN_OVERVIEW_DAYS ?> days.</p>
                    <?php else: ?>
                        <div class="admin-table-wrap">
                            <table class="admin-table admin-dash-table">
                                <caption class="admin-visually-hidden">Pages opened from links, per source</caption>
                                <thead><tr><th scope="col">Source</th><th scope="col">Page</th><th scope="col">Visits</th><th scope="col" title="Not logged in">Guests</th><th scope="col">Last time</th></tr></thead>
                                <tbody>
                                    <?php foreach ($adminSources as $source): ?>
                                        <tr>
                                            <th scope="row"><?= htmlspecialchars($source['viewSource']) ?></th>
                                            <td><a href="<?= htmlspecialchars($source['viewPath']) ?>"><code><?= htmlspecialchars($source['viewPath']) ?></code></a></td>
                                            <td><?= number_format((int) $source['views']) ?></td>
                                            <td><?= number_format((int) $source['guests']) ?></td>
                                            <td class="admin-nowrap"><?= date('D d/m', strtotime($source['lastDay'])) ?></td>
                                        </tr>
                                    <?php endforeach; ?>
                                </tbody>
                            </table>
                        </div>
                    <?php endif; ?>
                    <p class="admin-panel-foot">Page views from an address with ?utm_source= on it, like <code>/?utm_source=instagram</code>, or else from a link on another site, by its domain (like <code>discord.com</code>). Visits with neither (typed in, bookmarks, most apps, links with <code>rel="noreferrer"</code>) aren't here.</p>
                    <?= adminOverviewPanelHtml('admin-overview-sources-heading', 'Visits from links', 'Last ' . ADMIN_OVERVIEW_DAYS . ' days', 12, ob_get_clean()) ?>

                    <?php ob_start(); ?>
                    <dl class="admin-stats admin-stats-3">
                        <div><dt>Chips in wallets</dt><dd><?= number_format($adminTotals['chips']) . adminOverviewDeltaHtml($adminTotals['chips'], $adminTotals['chipsWeekAgo']) ?></dd></div>
                        <div><dt title="People who have opened the casino">Wallets</dt><dd><?= number_format($adminTotals['wallets']) . adminOverviewDeltaHtml($adminTotals['wallets'], $adminTotals['walletsWeekAgo']) ?></dd></div>
                        <div><dt title="In the last 24 hours">Daily chips today</dt><dd><?= number_format($adminTotals['dailyBonuses']) . adminOverviewDeltaHtml($adminTotals['dailyBonuses'], $adminTotals['dailyBonusesWeekAgo']) ?></dd></div>
                    </dl>
                    <div class="admin-table-wrap">
                        <table class="admin-table admin-dash-table">
                            <caption class="admin-visually-hidden">The casino's games in the last 7 days</caption>
                            <thead><tr><th scope="col">Game</th><th scope="col">Rounds</th><th scope="col">Players</th><th scope="col">Chips bet</th><th scope="col" title="What the players lost, minus what they won">House won</th></tr></thead>
                            <tbody>
                                <?php foreach ($adminCasino as $name => $game): ?>
                                    <?php $before = $adminCasinoBefore[$name]; ?>
                                    <tr<?= $game['rounds'] === 0 ? ' class="is-quiet"' : '' ?>>
                                        <th scope="row"><?= htmlspecialchars($name) ?></th>
                                        <td><?= number_format($game['rounds']) . adminOverviewDeltaHtml($game['rounds'], $before['rounds']) ?></td>
                                        <td><?= number_format($game['players']) . adminOverviewDeltaHtml($game['players'], $before['players']) ?></td>
                                        <td><?= number_format($game['wagered']) . adminOverviewDeltaHtml($game['wagered'], $before['wagered']) ?></td>
                                        <td><?= adminOverviewSignedHtml($game['house']) . adminOverviewDeltaHtml($game['house'], $before['house']) ?></td>
                                    </tr>
                                <?php endforeach; ?>
                            </tbody>
                            <tfoot>
                                <tr>
                                    <th scope="row">Total</th>
                                    <td><?= number_format($adminCasinoTotal['rounds']) . adminOverviewDeltaHtml($adminCasinoTotal['rounds'], $adminCasinoTotalBefore['rounds']) ?></td>
                                    <td></td>
                                    <td><?= number_format($adminCasinoTotal['wagered']) . adminOverviewDeltaHtml($adminCasinoTotal['wagered'], $adminCasinoTotalBefore['wagered']) ?></td>
                                    <td><?= adminOverviewSignedHtml($adminCasinoTotal['house']) . adminOverviewDeltaHtml($adminCasinoTotal['house'], $adminCasinoTotalBefore['house']) ?></td>
                                </tr>
                            </tfoot>
                        </table>
                    </div>
                    <?= adminOverviewPanelHtml('admin-overview-casino-heading', 'Casino', 'Last 7 days', 6, ob_get_clean()) ?>

                    <?php ob_start(); ?>
                    <div class="admin-table-wrap">
                        <table class="admin-table admin-dash-table">
                            <caption class="admin-visually-hidden">The games' numbers</caption>
                            <thead><tr><th scope="col">Game</th><th scope="col">Games</th><th scope="col">Players</th><th scope="col">Ever</th></tr></thead>
                            <tbody>
                                <?php foreach ($adminGames as $name => $game): ?>
                                    <?php $before = $adminGamesBefore[$name]; ?>
                                    <?php $viewsOnly = isset($game['views']); // Solitaire, Doom, Pengeby: nothing on the server but page views ?>
                                    <tr<?= ($viewsOnly ? $game['views'] : $game['players']) === 0 ? ' class="is-quiet"' : '' ?>>
                                        <th scope="row"><?= htmlspecialchars($name) ?></th>
                                        <?php if ($viewsOnly): ?>
                                            <td><?= number_format($game['views']) ?> <span class="admin-small">views</span><?= adminOverviewDeltaHtml($game['views'], $before['views']) ?></td>
                                            <td><span class="admin-muted" title="It keeps nothing on the server, so who played isn't known">–</span></td>
                                            <td><span class="admin-muted" title="Page views are only kept for <?= HBHUB_PAGE_VIEWS_KEEP_DAYS ?> days">–</span></td>
                                        <?php else: ?>
                                            <td><?= $game['week'] !== null ? number_format($game['week']) . adminOverviewDeltaHtml($game['week'], $before['week']) : '<span class="admin-muted" title="It has no games, only saves">–</span>' ?></td>
                                            <td><?= number_format($game['players']) . adminOverviewDeltaHtml($game['players'], $before['players']) ?></td>
                                            <td><?= number_format($game['ever']) . ($game['week'] === null ? ' <span class="admin-small">saves</span>' : '') . adminOverviewDeltaHtml($game['ever'], $before['ever']) ?></td>
                                        <?php endif; ?>
                                    </tr>
                                <?php endforeach; ?>
                            </tbody>
                        </table>
                    </div>
                    <?= adminOverviewPanelHtml('admin-overview-games-heading', 'Games', 'Last 7 days', 6, ob_get_clean()) ?>
                </div>
            </div>
        </div>
    </main>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/footer.php'; ?>
</body>
</html>
