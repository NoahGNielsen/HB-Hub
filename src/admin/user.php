<?php
// Admin panel for one user: /admin/user?user=id. Site admins (userRole 2) open it from the list of users on the admin
// panel's start page (admin/index.php), from "Admin panel" in the chat's right-click menus (on a DM, on someone's
// message, on a group member), from a chat's members in its admin panel (admin/chat.php) and from the user's profile.
// Everyone else gets a 404, so it doesn't show that the page is here.
//
// Shows what there is about the user: their account, sessions (their logins), messages in every chat, chats and casino
// chips, and ?export=1 downloads everything the site has about them as JSON (games, reactions, feedback and the rest
// too, see the export below), picked from a small menu where the admin can tick to take the admin log along,
// anonymised (&adminLog=1). The actions are one form per card, like the settings page:
// ghost ban or lift it (what they do in chats only shows to themselves, see the top of assets/php/chat.php),
// ban or unban, change the name, bio or status (or remove them), remove the picture or the banner picture (or remove
// and ban it), change who can see their profile (Profile visibility, the same as in their own settings), give or take away the Game tester badge on their profile, set the gambling block (straight away, without the wait),
// block Gambling and Games with an admin block they can't lift themselves (or lift it, see block.php),
// reset the password (they choose the new one on the login page, see passwordReset.php), remove two-factor login, log out every session, add or remove chips, delete messages, delete
// attachments (one or all, which frees their tickets), add or take away attachment tickets, reset their progress in one
// game or all of them (what each one deletes is in assets/php/games/progress.php), move them forward to a later chapter of
// Growth out of hand (assets/php/games/farm/skip.php) and delete the account.
// Chips change through hbHubCasinoChange() like in the games, logged with the reason "admin" and the admin's userId,
// so the chip history shows who did it. Attachments are only listed (name, size, chat, tickets), never opened here.
// Before any form is sent, admin.js asks for a reason, which goes in the admin log with the action (adminLog.php).
// Banning can put their picture and banner picture on the banned pictures list (admin/banned.php) too, and
// unbanning takes them off again. "Remove and ban picture" (or banner) puts it on the list without banning them, so
// they're only banned if they upload it (or a similar copy) again, like anyone else would be. Banners are JPEG XL,
// which the server can't read, so admin.js sends a PNG check copy of one along when it's banned (bannedAvatars.php).
// The Person button goes to the person page (admin/person.php): every account used in the same browsers as this one
// (admin.php, adminPersonGroups()). Each card in the Danger zone has a switch, off to begin with, that does the same to
// those other accounts too (the ones it changes anything for, and never a site admin's).
// Opening the page, downloading the data and every change are logged in the admin log (assets/php/adminLog.php).
// Site admins can't be changed here (yourself included), and a deleted account only has its messages left to delete. The one
// thing you can do to yourself is move forward in Growth out of hand on a test site, where it's only your test farm.
// The side menu (adminPageMenuHtml()) links to the cards in the order they're on the page: Information, then Manage
// (profile, block, login), Activity (sessions, messages, attachments, chats, casino, games) and the Danger zone (ghost ban, ban,
// delete) last.
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/session.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/admin.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/adminAccounts.php'; // ban, ghost ban, block, log out and delete, shared with admin/person.php
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/bannedAvatars.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/account.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/userAvatar.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/userSettings.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/schoolClass.php'; // their class, as their profile shows it
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/passwordReset.php'; // Reset password, which they finish on the login page
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/block.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/notifications.php'; // taking back the @mentions in deleted messages
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/loginLimit.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/casino/wallet.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/progress.php'; // what each game has saved, and resetting it
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/farm/skip.php'; // moving them forward in Growth out of hand
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/urlBlacklist.php'; // IP loggers and other links that can't be in a bio
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/profile.php'; // their banner, status and Game tester badge
$siteConfig = require dirname($_SERVER['DOCUMENT_ROOT']) . '/hbHubSiteConfig.php';

const ADMIN_TRANSACTIONS_SHOWN = 25;
const ADMIN_CHIPS_MAX = 1_000_000_000; // the most chips that can be added or removed at once, to catch a typo with too many zeros
const ADMIN_TICKETS_MAX = 1000; // the most attachment tickets one user can have in all (userAttachmentTicketsExtra is a smallint)

adminOnly($hbHubUser);

$targetId = $_GET['user'] ?? null;
if (!is_string($targetId) || !ctype_digit($targetId) || strlen($targetId) > 10) {
    adminNotFound();
}
$targetId = (int) $targetId;
$adminId = (int) $hbHubUser['userId'];

$db = hbHubDatabase();
[, $adminLockoutMinutes] = hbHubLoginLimits($siteConfig);
$adminNameMax = max(1, min(35, (int) $siteConfig['user_name_maxSize'])); // names are capped at 35
$adminDescriptionMax = max(1, min(255, (int) $siteConfig['user_description_maxSize']));

// Never the password hash or the 2FA secret, just whether there is one
$statement = $db->prepare('SELECT userId, userName, userDescription, userSettings, userAvatarAttachmentId, ' . hbHubProfileBannerIdSql('u') . ' AS bannerId,
        userIpv4AdresseOnAccountCreate, userIpv6AdresseOnAccountCreate, userIpv4AdresseLastAccessed, userIpv6AdresseLastAccessed,
        userTotpSecret IS NOT NULL AS totpIsOn, userFailedLoginCount, userStatus, userRole, userCreatedTimestamp, userLastSeenTimestamp,
        userAccountLockedTimestamp, userBannedTimestamp, userBannedReason, userGhostBannedTimestamp, userAttachmentTicketsExtra,
        userPasswordResetUntil, GREATEST(COALESCE(TIMESTAMPDIFF(SECOND, NOW(), userPasswordResetUntil), 0), 0) AS passwordResetSecondsLeft,
        COALESCE(userAccountLockedTimestamp + INTERVAL ? MINUTE > NOW(), 0) AS isLocked, ' . adminUserOnlineSql() . ' AS isOnline
    FROM `HBHub-Users` u WHERE userId = ?');
$statement->execute([$adminLockoutMinutes, $targetId]);
$target = $statement->fetch();
if ($target === false) {
    adminNotFound();
}

$targetIsDeleted = $target['userStatus'] === null;
$targetIsBanned = (int) $target['userStatus'] === HBHUB_SESSION_STATUS_BANNED;
$targetIsGhost = $target['userGhostBannedTimestamp'] !== null;
$targetIsAdmin = (int) $target['userRole'] === ADMIN_ROLE_ADMIN;
$targetIsSelf = $targetId === (int) $hbHubUser['userId'];
$adminCanChange = !$targetIsDeleted && !$targetIsAdmin;
$adminCanDeleteMessages = !$targetIsAdmin;
$adminCanSkip = $adminCanChange || ($targetIsSelf && hbHubIsDevSite()); // move forward in Growth out of hand

// The person's other accounts (used in the same browsers, adminPersonUserIds()) that can be changed, for the Danger
// zone's "Also ... their other accounts" switches
$adminPersonIds = adminPersonUserIds($db, $targetId);
$adminOtherIds = array_values(array_diff($adminPersonIds, [$targetId]));
$adminOthers = [];
if ($adminOtherIds !== []) {
    $statement = $db->prepare('SELECT userId, userName, userStatus, userGhostBannedTimestamp FROM `HBHub-Users`
        WHERE userId IN (' . implode(',', array_fill(0, count($adminOtherIds), '?')) . ') AND userStatus IS NOT NULL AND userRole <> ?
        ORDER BY userId');
    $statement->execute([...$adminOtherIds, ADMIN_ROLE_ADMIN]);
    $adminOthers = $statement->fetchAll();
}

/**
 * The other accounts (from $adminOthers) that $action would change anything for: not yet banned for 'ban', banned for
 * 'unban', and the same for 'ghostBan' / 'ghostUnban'. Every one of them for 'deleteAccount'.
 */
function adminOthersFor(array $others, string $action): array
{
    return array_values(array_filter($others, fn (array $user): bool => match ($action) {
        'ban' => (int) $user['userStatus'] !== HBHUB_SESSION_STATUS_BANNED,
        'unban' => (int) $user['userStatus'] === HBHUB_SESSION_STATUS_BANNED,
        'ghostBan' => $user['userGhostBannedTimestamp'] === null,
        'ghostUnban' => $user['userGhostBannedTimestamp'] !== null,
        default => true,
    }));
}

/**
 * The switch on a Danger zone card that does $action to the person's other accounts too (allAccounts=1), off to
 * begin with, with their names. Nothing when there are none it would change anything for. $verb is what's done, like
 * "ban" ("Also ban their other account").
 */
function adminAllAccountsSwitchHtml(array $others, string $action, string $verb, int $targetId): string
{
    $accounts = adminOthersFor($others, $action);
    if ($accounts === []) {
        return '';
    }
    $count = count($accounts);
    $names = implode(', ', array_map(fn (array $user): string => htmlspecialchars($user['userName']), $accounts));
    return '<div class="settings-field"><label class="settings-checkbox">'
        . '<input type="checkbox" class="settings-switch" name="allAccounts" value="1" aria-describedby="admin-all-' . $action . '-hint">'
        . '<span>Also ' . $verb . ' their ' . ($count === 1 ? 'other account' : $count . ' other accounts') . '</span></label>'
        . '<p class="settings-hint" id="admin-all-' . $action . '-hint">' . $names . ' ' . ($count === 1 ? 'is' : 'are')
        . ' used in the same browser as this account (by its cookie or its fingerprint), so it\'s probably the same person. Check on the '
        . '<a class="admin-link" href="/admin/person?user=' . $targetId . '">person page</a> first: a shared or identical computer links people too.</p></div>';
}

/**
 * When the form's "Also ... their other accounts" switch is on: the ids of the other accounts $action changes
 * anything for, otherwise none.
 *
 * @return list<int>
 */
function adminOthersPicked(array $others, string $action): array
{
    if (($_POST['allAccounts'] ?? null) !== '1') {
        return [];
    }
    return array_map(fn (array $user): int => (int) $user['userId'], adminOthersFor($others, $action));
}

/**
 * Every chat the user is in (message requests too, and ghost invites they can't see, assets/php/chat.php), newest first.
 * Named after the other members when it has no name (for a DM, just the other person).
 */
function adminChats(PDO $db, int $userId): array
{
    $statement = $db->prepare('SELECT c.chatId, c.chatType, ' . adminChatTitleSql('cm.userId') . ' AS chatTitle,
            cm.memberRole, cm.userAcknowledgedJoin, cm.memberIsGhost, cm.memberJoinedTimestamp,
            (SELECT COUNT(*) FROM `HBHub-ChatMembers` x WHERE x.chatId = c.chatId) AS memberCount
        FROM `HBHub-ChatMembers` cm JOIN `HBHub-Chats` c ON c.chatId = cm.chatId
        WHERE cm.userId = ? AND c.chatStatus = ?
        ORDER BY cm.memberJoinedTimestamp DESC');
    $statement->execute([$userId, HBHUB_CHAT_STATUS_ACTIVE]);
    return $statement->fetchAll();
}

/**
 * The user's messages in every chat (not the notices about changes to a chat), newest first.
 * With $beforeId only the ones older than that message, with $limit at most that many.
 * Ghosts (sent while ghost banned, assets/php/chat.php) are here too, marked by adminMessageHtml().
 */
function adminMessages(PDO $db, int $userId, ?int $beforeId = null, ?int $limit = null): array
{
    $statement = $db->prepare('SELECT m.messageId, m.chatId, c.chatType, c.chatStatus, ' . adminChatTitleSql('m.userId') . ' AS chatTitle,
            m.messageContent, ' . hbHubChatAttachmentsCountSql('m') . ' AS attachmentCount, m.messageSentTimestamp, m.messageDeletedTimestamp, m.messageDeletedByAdmin,
            m.messageIsEdited, m.messageReplyToId, m.messageIsGhost, m.messageGhostContent
        FROM `HBHub-Messages` m JOIN `HBHub-Chats` c ON c.chatId = m.chatId
        WHERE m.userId = ? AND m.messageEvent = 0' . ($beforeId !== null ? ' AND m.messageId < ?' : '') . '
        ORDER BY m.messageId DESC' . ($limit !== null ? ' LIMIT ' . $limit : ''));
    $statement->execute($beforeId !== null ? [$userId, $beforeId] : [$userId]);
    return $statement->fetchAll();
}

/**
 * The user's sessions (one per login, kept for 30 days), newest first. The ids are left out: they'd log you in as the user.
 */
function adminSessions(PDO $db, int $userId): array
{
    $statement = $db->prepare('SELECT sessionDevice, sessionGenerated, sessionLastSeen, sessionValidUntil, sessionTotpPending, sessionValidUntil > NOW() AS isValid
        FROM `HBHub-Sessions` WHERE userId = ? ORDER BY sessionGenerated DESC');
    $statement->execute([$userId]);
    return $statement->fetchAll();
}

/**
 * The user's casino wallet, or null when they've never opened the casino.
 */
function adminWallet(PDO $db, int $userId): ?array
{
    $statement = $db->prepare('SELECT walletChips, walletDailyDay, walletDailyStreak, walletCreatedTimestamp FROM `HBHub-CasinoWallets` WHERE userId = ?');
    $statement->execute([$userId]);
    return $statement->fetch() ?: null;
}

/**
 * Every change to the user's chips, newest first, at most $limit of them when it's given.
 * The ones a site admin made have the admin's name as adminName (null for every other change).
 */
function adminTransactions(PDO $db, int $userId, ?int $limit = null): array
{
    $statement = $db->prepare('SELECT t.transactionAmount, t.transactionBalance, t.transactionReason, t.transactionGame, t.transactionReference,
            t.transactionTimestamp, a.userName AS adminName
        FROM `HBHub-CasinoTransactions` t
        LEFT JOIN `HBHub-Users` a ON t.transactionReason = ? AND t.transactionGame IS NULL AND a.userId = t.transactionReference
        WHERE t.userId = ? ORDER BY t.transactionId DESC' . ($limit !== null ? ' LIMIT ' . $limit : ''));
    $statement->execute([HBHUB_CASINO_REASON_ADMIN, $userId]);
    return $statement->fetchAll();
}

/**
 * The user's attachments that still take tickets (their file is there and hasn't expired), newest first, with the
 * chat they were sent in. Never the file itself or its key on disk.
 */
function adminAttachments(PDO $db, int $userId): array
{
    $statement = $db->prepare('SELECT a.attachmentId, a.chatId, c.chatType, c.chatStatus, ' . adminChatTitleSql('a.userId') . ' AS chatTitle,
            a.attachmentName, a.attachmentKind, a.attachmentSize, a.attachmentStoredSize, a.attachmentTickets,
            a.attachmentUploadedTimestamp, a.attachmentExpiresTimestamp
        FROM `HBHub-ChatAttachments` a LEFT JOIN `HBHub-Chats` c ON c.chatId = a.chatId
        WHERE a.userId = ? AND a.attachmentStatus = ? AND a.attachmentExpiresTimestamp > NOW()
        ORDER BY a.attachmentId DESC');
    $statement->execute([$userId, HBHUB_CHAT_ATTACHMENT_KEPT]);
    return $statement->fetchAll();
}

/**
 * Back to the admin panel (at the card that was used) with a toast, so reloading doesn't send the form again.
 * $query is anything else to keep in the address, like the page of messages.
 */
function adminRedirect(int $userId, ?string $toast, string $card, string $query = ''): never
{
    require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/toast.php';
    if ($toast !== null) {
        hbHubSetToast($toast);
    }
    header('Location: /admin/user?user=' . $userId . $query . '#' . $card, true, 303);
    exit;
}

/**
 * For the export: the rows $sql finds (with $params), with the JSON columns named in $json turned back into arrays,
 * so they show up as JSON in the file instead of as a string of it.
 */
function adminExportRows(PDO $db, string $sql, array $params, array $json = []): array
{
    $statement = $db->prepare($sql);
    $statement->execute($params);
    return array_map(function (array $row) use ($json): array {
        foreach ($json as $column) {
            $row[$column] = $row[$column] !== null ? json_decode($row[$column], true) : null;
        }
        return $row;
    }, $statement->fetchAll());
}

/**
 * For the export, when the admin ticked "Admin log" in the download menu: the admin log's rows about $userId, newest
 * first, anonymised so it doesn't show which admin did what (privacy.php, "Adminlog"). Each row says what was done
 * (the action and its text from ADMIN_LOG_ACTIONS), when, the chat it was in and the details, and "by" is only "An
 * admin" or "Automatic" (user.autoban, user.autoGhostBan). Left out: the admin's id, the reason they typed (it can name
 * them or whoever reported it) and fromUserId in the details (another account, maybe someone else's).
 */
function adminExportLog(PDO $db, int $userId): array
{
    $statement = $db->prepare('SELECT adminLogByUserId, adminLogAction, adminLogChatId, adminLogData, adminLogTimestamp
        FROM `HBHub-AdminLog` WHERE adminLogUserId = ? ORDER BY adminLogId DESC');
    $statement->execute([$userId]);
    return array_map(function (array $row): array {
        $data = $row['adminLogData'] !== null ? json_decode($row['adminLogData'], true) : null;
        if (is_array($data)) {
            unset($data['fromUserId']);
        }
        $text = ADMIN_LOG_ACTIONS[$row['adminLogAction']] ?? $row['adminLogAction'];
        return [
            'by' => $row['adminLogByUserId'] !== null ? 'An admin' : 'Automatic',
            'action' => $row['adminLogAction'],
            'text' => str_replace(['{user}', '{chat}'], ['this user', $row['adminLogChatId'] !== null ? 'chat ' . $row['adminLogChatId'] : 'a chat'], $text),
            'chatId' => $row['adminLogChatId'] !== null ? (int) $row['adminLogChatId'] : null,
            'details' => is_array($data) && $data !== [] ? $data : null,
            'timestamp' => $row['adminLogTimestamp'],
        ];
    }, $statement->fetchAll());
}

// ?export=1: everything there is about the user as a JSON file, for a "send me my data" email (privacy.php). Every
// table with something about them is here. Left out on purpose: the password hash and 2FA secret, session ids and the
// device cookie's hash (they'd log you in), the files themselves (attachments, pictures) and anything that would give
// away a game in progress (Minesweeper's mines, a Sudoku or Color Connect game's answer, a saved Matador game's card order). When a new
// table stores something about users, add it here too.
// The admin log's rows about them only come along when the admin ticks it in the download menu (&adminLog=1), and
// then anonymised (adminExportLog()), like privacy.php says they're handed out.
if (($_GET['export'] ?? null) === '1') {
    $exportUser = $target;
    unset($exportUser['isLocked'], $exportUser['isOnline'], $exportUser['passwordResetSecondsLeft']);
    $exportUser['totpIsOn'] = (bool) $exportUser['totpIsOn'];
    $exportUser['userSettings'] = hbHubUserSettings($exportUser['userSettings']);
    $statement = $db->prepare('SELECT userDiscordId, userDiscordName FROM `HBHub-Users` WHERE userId = ?');
    $statement->execute([$targetId]);
    $exportUser += $statement->fetch() ?: [];

    $one = [$targetId];

    // Chats: what's on their own row in each chat (nickname, muted, read up to), pins and reactions
    $chatMemberships = adminExportRows($db, 'SELECT chatId, memberNickname, memberMutedUntil, lastReadMessageId, memberLastViewedTimestamp
        FROM `HBHub-ChatMembers` WHERE userId = ? ORDER BY chatId', $one);
    $pins = adminExportRows($db, 'SELECT messageId, chatId, messagePinnedTimestamp, messagePinIsGhost
        FROM `HBHub-Messages` WHERE messagePinnedBy = ? ORDER BY messagePinnedTimestamp DESC', $one);
    $reactions = adminExportRows($db, 'SELECT r.messageId, m.chatId, r.reactionEmoji, r.reactionTimestamp, r.reactionIsGhost
        FROM `HBHub-MessageReactions` r LEFT JOIN `HBHub-Messages` m ON m.messageId = r.messageId
        WHERE r.userId = ? ORDER BY r.reactionId DESC', $one);

    // The casino's games, besides the chip history
    $casino = [
        'blackjackRounds' => adminExportRows($db, 'SELECT p.roundId, p.roomId, p.roomType, p.seatNumber, p.playersInRound, p.playerBet, p.playerWagered,
                p.playerInsurance, p.playerPayout, p.playerInsurancePayout, p.playerNet, p.playerResult, p.playerHands, p.playerHits, p.playerStands,
                p.playerDoubles, p.playerSplits, p.playerAutoStands, p.playerInsuranceTaken, p.playerHandsDetail, r.roundDealerCards, r.roundDealerTotal, p.playerTimestamp
            FROM `HBHub-BlackjackPlayerRounds` p LEFT JOIN `HBHub-BlackjackRounds` r ON r.roundId = p.roundId
            WHERE p.userId = ? ORDER BY p.playerRoundId DESC', $one, ['playerHandsDetail']),
        'baccaratRounds' => adminExportRows($db, 'SELECT p.roundId, p.roomId, p.roomType, p.seatNumber, p.playersInRound, p.playerBetPlayer, p.playerBetBanker,
                p.playerBetTie, p.playerBetPlayerPair, p.playerBetBankerPair, p.playerWagered, p.playerPayout, p.playerNet, p.playerResult,
                r.roundPlayerCards, r.roundBankerCards, r.roundPlayerTotal, r.roundBankerTotal, r.roundWinner, p.playerTimestamp
            FROM `HBHub-BaccaratPlayerRounds` p LEFT JOIN `HBHub-BaccaratRounds` r ON r.roundId = p.roundId
            WHERE p.userId = ? ORDER BY p.playerRoundId DESC', $one),
        'rouletteSpins' => adminExportRows($db, 'SELECT spinRound, spinNumber, spinWagered, spinPayout, spinNet, spinBets, spinTimestamp
            FROM `HBHub-RouletteSpins` WHERE userId = ? ORDER BY spinId DESC', $one, ['spinBets']),
        'rouletteBetsNow' => adminExportRows($db, 'SELECT betRound, betBets, betWagered, betReady, betTimestamp
            FROM `HBHub-RouletteBets` WHERE userId = ?', $one, ['betBets']),
        'slotSpins' => adminExportRows($db, 'SELECT spinBet, spinStops, spinPayout, spinNet, spinTimestamp
            FROM `HBHub-SlotSpins` WHERE userId = ? ORDER BY spinId DESC', $one),
    ];

    // The rooms of every game with tables: seats they're in now and invites, plus the in-game chat and results where
    // the game has them. The table names come from this list, never from the request.
    $games = [];
    foreach (['blackjack' => 'Blackjack', 'baccarat' => 'Baccarat', 'chess' => 'Chess', 'matador' => 'Matador', 'uno' => 'Uno'] as $key => $table) {
        $games[$key]['seats'] = adminExportRows($db, 'SELECT s.*, r.roomName FROM `HBHub-' . $table . 'Seats` s
            LEFT JOIN `HBHub-' . $table . 'Rooms` r ON r.roomId = s.roomId WHERE s.userId = ?', $one);
        $games[$key]['invites'] = adminExportRows($db, 'SELECT i.*, r.roomName, u.userName AS invitedByName FROM `HBHub-' . $table . 'Invites` i
            LEFT JOIN `HBHub-' . $table . 'Rooms` r ON r.roomId = i.roomId LEFT JOIN `HBHub-Users` u ON u.userId = i.invitedByUserId
            WHERE i.userId = ?', $one);
    }
    foreach (['chess' => 'Chess', 'matador' => 'Matador', 'uno' => 'Uno'] as $key => $table) {
        $games[$key]['chat'] = adminExportRows($db, 'SELECT c.roomId, r.roomName, c.chatText, c.chatTimestamp FROM `HBHub-' . $table . 'Chat` c
            LEFT JOIN `HBHub-' . $table . 'Rooms` r ON r.roomId = c.roomId WHERE c.userId = ? ORDER BY c.chatMessageId DESC', $one);
    }
    $games['chess']['results'] = adminExportRows($db, 'SELECT t.*, u.userName AS opponentName FROM `HBHub-ChessResults` t
        LEFT JOIN `HBHub-Users` u ON u.userId = t.opponentUserId WHERE t.userId = ? ORDER BY t.resultId DESC', $one);
    $games['matador']['results'] = adminExportRows($db, 'SELECT * FROM `HBHub-MatadorResults` WHERE userId = ? ORDER BY resultId DESC', $one);
    $games['matador']['save'] = adminExportRows($db, 'SELECT saveName, saveSummary, saveRoomId, saveTimestamp
        FROM `HBHub-MatadorSaves` WHERE userId = ?', $one, ['saveSummary'])[0] ?? null;
    $games['uno']['results'] = adminExportRows($db, 'SELECT * FROM `HBHub-UnoResults` WHERE userId = ? ORDER BY resultId DESC', $one);
    $games['doodle'] = [
        'seats' => adminExportRows($db, 'SELECT s.*, r.roomName FROM `HBHub-DoodleSeats` s
            LEFT JOIN `HBHub-DoodleRooms` r ON r.roomId = s.roomId WHERE s.userId = ?', $one),
        'results' => adminExportRows($db, 'SELECT * FROM `HBHub-DoodleResults` WHERE userId = ? ORDER BY resultId DESC', $one),
    ];
    $games['wordle'] = adminExportRows($db, 'SELECT gameLanguage, gameDate, gameGuesses, gameResult, gameStartTimestamp, gameEndTimestamp
        FROM `HBHub-WordleGames` WHERE userId = ? ORDER BY gameDate DESC, gameLanguage', $one);
    $games['wordleRandom'] = adminExportRows($db, 'SELECT gameLanguage, gameWord, gameGuesses, gameResult, gameStartTimestamp, gameEndTimestamp
        FROM `HBHub-WordleRandomGames` WHERE userId = ? ORDER BY gameLanguage', $one);
    $games['minesweeper'] = adminExportRows($db, 'SELECT gameId, gameSize, gameResult, gameMs, gameClicksNeeded, gameStartTimestamp, gameEndTimestamp
        FROM `HBHub-MinesweeperGames` WHERE userId = ? ORDER BY gameId DESC', $one);
    $games['sudoku'] = adminExportRows($db, 'SELECT gameId, gameLevel, gameHints, gameResult, gameMs, gamePausedMs, gameStartTimestamp, gameEndTimestamp
        FROM `HBHub-SudokuGames` WHERE userId = ? ORDER BY gameId DESC', $one);
    $games['colorConnect'] = adminExportRows($db, 'SELECT gameId, gameLevel, gameHints, gameResult, gameMs, gamePausedMs, gameStartTimestamp, gameEndTimestamp
        FROM `HBHub-ColorConnectGames` WHERE userId = ? ORDER BY gameId DESC', $one);
    $games['snake'] = adminExportRows($db, 'SELECT gameId, gameSpeed, gameResult, gameScore, gameSteps, gamePauses, gameMs, gamePausedMs,
            gameCreatedTimestamp, gameStartTimestamp, gameEndTimestamp
        FROM `HBHub-SnakeGames` WHERE userId = ? ORDER BY gameId DESC', $one);
    $games['blockfall'] = adminExportRows($db, 'SELECT gameId, gameMode, gameResult, gameScore, gameLines, gamePieces, gameTicks, gamePauses,
            gameMs, gamePausedMs, gameCreatedTimestamp, gameStartTimestamp, gameEndTimestamp
        FROM `HBHub-BlockfallGames` WHERE userId = ? ORDER BY gameId DESC', $one);
    $games['slope'] = adminExportRows($db, 'SELECT gameId, gameResult, gameScore, gameMs, gameCreatedTimestamp, gameEndTimestamp
        FROM `HBHub-SlopeGames` WHERE userId = ? ORDER BY gameId DESC', $one);
    $games['pengeby'] = adminExportRows($db, 'SELECT saveUser, saveCreatedTimestamp, saveUpdatedTimestamp
        FROM `HBHub-PengebySaves` WHERE userId = ?', $one, ['saveUser'])[0] ?? null;
    $games['oreMiningInc'] = [
        'save' => adminExportRows($db, 'SELECT saveState, saveOreAllTime, saveOrePerSecond, saveDarkMatter, saveAntimatter, saveStrangeMatter, saveWarps,
                saveClicks, saveAchievements, saveSkills, saveBounces, saveBounceBest, saveStartTimestamp, saveUpdatedTimestamp
            FROM `HBHub-MinerSaves` WHERE userId = ?', $one, ['saveState'])[0] ?? null,
        'anomalyTimes' => adminExportRows($db, 'SELECT timeAnomaly, timeWeek, timeBest, timeDone, timeUpdatedTimestamp
            FROM `HBHub-MinerAnomalyTimes` WHERE timeUserId = ? ORDER BY timeUpdatedTimestamp DESC', $one),
        'engineContributions' => adminExportRows($db, 'SELECT e.engineNumber, c.contributionStage, c.contributionParts, c.contributionSource,
                c.contributionAnomaly, c.contributionMs, c.contributionTimestamp
            FROM `HBHub-MinerContributions` c LEFT JOIN `HBHub-MinerEngines` e ON e.engineId = c.contributionEngineId
            WHERE c.contributionUserId = ? ORDER BY c.contributionId DESC', $one),
        'crashReports' => adminExportRows($db, 'SELECT crashReportKind, crashReportData, crashReportUserAgent, crashReportCreatedTimestamp
            FROM `HBHub-MinerCrashReports` WHERE crashReportUserId = ? ORDER BY crashReportId DESC', $one, ['crashReportData']),
    ];
    // Both their saves, whichever site the admin is on: the real one, and the one dev and dev2 share
    $farmSave = static fn(string $table): ?array => adminExportRows($db, 'SELECT saveState, saveCoinsAllTime, saveHeirlooms,
            saveStartTimestamp, saveUpdatedTimestamp
        FROM `HBHub-' . $table . '` WHERE userId = ?', $one, ['saveState'])[0] ?? null;
    $games['growthOutOfHand'] = [
        'save' => $farmSave('FarmSaves'),
        'testSiteSave' => $farmSave('FarmDevSaves'),
        'saveSlots' => adminExportRows($db, 'SELECT slotNumber, slotIsTest, slotState, slotSavedTimestamp FROM `HBHub-FarmSlots`
            WHERE userId = ? ORDER BY slotIsTest, slotNumber', $one, ['slotState']),
        'globalCollection' => adminExportRows($db, 'SELECT collectionIsTest, collectionStickers, collectionParts FROM `HBHub-FarmCollections`
            WHERE userId = ? ORDER BY collectionIsTest', $one, ['collectionStickers', 'collectionParts']),
        'chatMessages' => adminExportRows($db, 'SELECT chatText, chatTimestamp FROM `HBHub-FarmChat`
            WHERE userId = ? ORDER BY chatMessageId DESC', $one),
        'chatRead' => adminExportRows($db, 'SELECT readMessageId FROM `HBHub-FarmChatReads` WHERE userId = ?', $one)[0] ?? null,
        'tradeOffers' => adminExportRows($db, 'SELECT tradeGives, tradeWants, tradeCoins, tradeIsTest, tradeTimestamp, tradeTakenTimestamp FROM `HBHub-FarmTrades`
            WHERE userId = ? ORDER BY tradeId DESC', $one, ['tradeGives', 'tradeWants']),
    ];

    $exportWithLog = ($_GET['adminLog'] ?? null) === '1';
    $exportLog = $exportWithLog ? ['adminLog' => adminExportLog($db, $targetId)] : [];

    adminLog($db, $adminId, 'user.export', $targetId, null, $exportWithLog ? ['adminLog' => true] : null);
    header('Content-Type: application/json; charset=utf-8');
    header('Content-Disposition: attachment; filename="hbhub-user-' . $targetId . '.json"');
    header('Cache-Control: no-store');
    echo json_encode([
        'exportedTimestamp' => date('c'),
        'user' => $exportUser,
        'sessions' => adminSessions($db, $targetId),
        'loginDevices' => adminExportRows($db, 'SELECT deviceFailedLoginCount, deviceLockedTimestamp, deviceCreatedTimestamp, deviceLastUsedTimestamp
            FROM `HBHub-LoginDevices` WHERE userId = ? ORDER BY deviceLastUsedTimestamp DESC', $one),
        'fingerprints' => adminExportRows($db, 'SELECT fingerprintHash, fingerprintDevice, fingerprintCreatedTimestamp, fingerprintLastSeenTimestamp
            FROM `HBHub-DeviceFingerprints` WHERE userId = ? ORDER BY fingerprintLastSeenTimestamp DESC', $one),
        'chats' => adminChats($db, $targetId),
        'chatMemberships' => $chatMemberships,
        'messages' => adminMessages($db, $targetId),
        'pinnedMessages' => $pins,
        'reactions' => $reactions,
        'attachmentTicketsTotal' => hbHubChatAttachmentTicketsTotal($db, $targetId),
        'attachments' => adminAttachments($db, $targetId),
        'notifications' => adminExportRows($db, 'SELECT notificationType, notificationByUserId, notificationData, notificationCreatedTimestamp, notificationReadTimestamp
            FROM `HBHub-Notifications` WHERE userId = ? ORDER BY notificationId DESC', $one, ['notificationData']),
        'casinoWallet' => adminWallet($db, $targetId),
        'casinoTransactions' => adminTransactions($db, $targetId),
        'casino' => $casino,
        'games' => $games,
        'feedback' => adminExportRows($db, 'SELECT feedbackContent, feedbackPage, feedbackFromDev, feedbackSeenTimestamp, feedbackProgressTimestamp, feedbackDoneTimestamp, feedbackCreatedTimestamp
            FROM `HBHub-Feedback` WHERE feedbackUserId = ? ORDER BY feedbackId DESC', $one),
        'browserErrorReports' => adminExportRows($db, 'SELECT watchdogCount, watchdogPage, watchdogErrors, watchdogIpv4, watchdogIpv6, watchdogUserAgent,
                watchdogFromDev, watchdogFirstTimestamp, watchdogLastTimestamp, watchdogCreatedTimestamp
            FROM `HBHub-Watchdog` WHERE watchdogUserId = ? ORDER BY watchdogId DESC', $one, ['watchdogErrors']),
        'bannedPictures' => adminExportRows($db, 'SELECT bannedAvatarHash, bannedAvatarType, bannedAvatarMatchCount, bannedAvatarLastMatchTimestamp, bannedAvatarCreatedTimestamp
            FROM `HBHub-BannedAvatars` WHERE bannedAvatarFromUserId = ? ORDER BY bannedAvatarId DESC', $one),
    ] + $exportLog, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

// Which page of messages is shown: ?before= is the oldest message on the page before
$adminMessagesBefore = is_string($_GET['before'] ?? null) && ctype_digit($_GET['before']) && strlen($_GET['before']) <= 19
    ? (int) $_GET['before'] : null;

$adminSettingsSaved = hbHubUserSettings($target['userSettings']);
$adminStatus = hbHubProfileStatus($adminSettingsSaved);
$adminValues = [
    'name' => $target['userName'],
    'description' => $target['userDescription'] ?? '',
    'statusEmoji' => $adminStatus['emoji'],
    'statusText' => $adminStatus['text'],
    'statusClearAfter' => '', // the picker's default (hbHubProfileStatusClearOptions())
    'chips' => '',
    'tickets' => '',
];
$adminErrors = []; // card => message

$adminAction = $_SERVER['REQUEST_METHOD'] === 'POST' && is_string($_POST['action'] ?? null) ? $_POST['action'] : null;
// Deleting what they've sent works for a deleted account too, the rest only while it can be changed
$adminIsMessageAction = in_array($adminAction, ['deleteMessage', 'deleteAllMessages', 'deleteAttachment', 'deleteAllAttachments'], true);
if ($adminAction !== null && !match (true) {
    $adminIsMessageAction => $adminCanDeleteMessages,
    $adminAction === 'farmSkip' => $adminCanSkip,
    default => $adminCanChange,
}) {
    adminRedirect($targetId, null, 'overview'); // the forms aren't on the page, so nothing to say
}

switch ($adminAction) {
    case 'ban':
        // Their picture goes on the banned list too (unless unticked), so a new account can't use it either.
        // With the switch on, the person's other accounts are banned the same way (adminOthersPicked()).
        // Their banner too when ticked, with the check copy admin.js made of it (bannedAvatars.php). The other accounts'
        // banners have no check copy, so they only catch the exact file.
        $banAvatar = ($_POST['banAvatar'] ?? null) === '1';
        $banBanner = ($_POST['banBanner'] ?? null) === '1';
        $banOthers = adminOthersPicked($adminOthers, 'ban');
        adminAccountBan($db, $adminId, $targetId, $banAvatar, [], $banBanner, $banBanner ? hbHubBannedAvatarCheckCopy('bannerCheck') : null);
        foreach ($banOthers as $otherId) {
            adminAccountBan($db, $adminId, $otherId, $banAvatar, ['personOf' => $targetId], $banBanner);
        }
        hbHubBannedAvatarFillFingerprints($db); // after the commits, so the bans don't wait on it
        adminRedirect($targetId, $banOthers !== [] ? 'adminBannedAll' : 'adminBanned', 'ban');

    case 'unban':
        $unbanOthers = adminOthersPicked($adminOthers, 'unban');
        adminAccountUnban($db, $adminId, $targetId);
        foreach ($unbanOthers as $otherId) {
            adminAccountUnban($db, $adminId, $otherId, ['personOf' => $targetId]);
        }
        adminRedirect($targetId, $unbanOthers !== [] ? 'adminUnbannedAll' : 'adminUnbanned', 'ban');

    case 'ghostBan':
    case 'ghostUnban':
        // Lifting it: what they did while ghost banned stays hidden, only what they do from now on shows again
        $ghostOn = $adminAction === 'ghostBan';
        $ghostOthers = adminOthersPicked($adminOthers, $adminAction);
        adminAccountGhostBan($db, $adminId, $targetId, $ghostOn);
        foreach ($ghostOthers as $otherId) {
            adminAccountGhostBan($db, $adminId, $otherId, $ghostOn, ['personOf' => $targetId]);
        }
        adminRedirect($targetId, ($ghostOn ? 'adminGhostBanned' : 'adminGhostUnbanned') . ($ghostOthers !== [] ? 'All' : ''), 'ghost');

    case 'name':
        $adminValues['name'] = is_string($_POST['name'] ?? null) ? trim($_POST['name']) : '';
        $nameError = hbHubNameError($adminValues['name'], $adminNameMax, $target['userName']);
        if ($nameError === null) {
            try {
                $db->prepare('UPDATE `HBHub-Users` SET userName = ?, userNameLower = ?, userProfileChangedTimestamp = NOW() WHERE userId = ?')
                    ->execute([$adminValues['name'], mb_strtolower($adminValues['name']), $targetId]);
                adminLog($db, $adminId, 'user.name', $targetId);
                adminRedirect($targetId, 'adminSaved', 'profile');
            } catch (PDOException $e) {
                if (($e->errorInfo[1] ?? null) !== 1062) { // duplicate key - userNameLower is unique
                    throw $e;
                }
                $nameError = 'That name is already taken. Please choose another one.';
            }
        }
        $adminErrors['name'] = $nameError;
        break;

    case 'bio':
        // Remove bio, or Save with the box emptied, takes it away
        $description = ($_POST['remove'] ?? null) === '1' || !is_string($_POST['description'] ?? null)
            ? '' : trim(str_replace("\r\n", "\n", $_POST['description']));
        $adminValues['description'] = $description;
        if ($description !== ($target['userDescription'] ?? '') && !hbHubIsLatinText($description, true)) {
            $adminErrors['bio'] = 'The bio can only use letters from the Latin alphabet (like a-z, æ, ø and å), numbers, punctuation and emoji.';
        } elseif (hbHubUrlBlacklisted($description)) {
            $adminErrors['bio'] = 'Woah, hold up! The bio has a dangerous link or a link that compromises people\'s privacy in it.';
        } elseif (mb_strlen($description) > $adminDescriptionMax) {
            $adminErrors['bio'] = "Please keep it to $adminDescriptionMax characters or fewer.";
        } else {
            $db->prepare('UPDATE `HBHub-Users` SET userDescription = ?, userProfileChangedTimestamp = NOW() WHERE userId = ?')
                ->execute([$description === '' ? null : $description, $targetId]);
            adminLog($db, $adminId, 'user.bio', $targetId, null, ['removed' => $description === '']);
            adminRedirect($targetId, 'adminSaved', 'profile');
        }
        break;

    case 'removeAvatar':
        // "Remove and ban picture" copies it to the banned pictures list first, as coming from them, so unbanning them
        // later takes it off again. They aren't banned now: only uploading it again bans them (bannedAvatars.php).
        if (($_POST['ban'] ?? null) === '1') {
            $bannedAvatarId = hbHubBannedAvatarAddFromUser($db, $targetId, $adminId);
            hbHubRemoveAvatar($db, $targetId);
            adminLog($db, $adminId, 'user.avatarBan', $targetId, null, $bannedAvatarId !== null ? ['pictureId' => $bannedAvatarId] : null);
            hbHubBannedAvatarFillFingerprints($db);
            adminRedirect($targetId, 'adminSaved', 'profile');
        }
        hbHubRemoveAvatar($db, $targetId);
        adminLog($db, $adminId, 'user.avatar', $targetId);
        adminRedirect($targetId, 'adminSaved', 'profile');

    case 'removeBanner':
        // Like the picture: back to their banner's colors, and its ticket is free again (profile.php). "Remove and ban
        // banner" copies it to the banned pictures list first, with the check copy admin.js made of it for similar
        // copies (bannedAvatars.php), so uploading it again as a banner or a profile picture bans them.
        $bannedAvatarId = null;
        $banBanner = ($_POST['ban'] ?? null) === '1';
        if ($banBanner) {
            $bannedAvatarId = hbHubBannedAvatarAddBannerFromUser($db, $targetId, $adminId, hbHubBannedAvatarCheckCopy('bannerCheck'));
        }
        hbHubProfileRemoveBanner($db, $targetId);
        adminLog($db, $adminId, $banBanner ? 'user.bannerBan' : 'user.banner', $targetId, null, $bannedAvatarId !== null ? ['pictureId' => $bannedAvatarId] : null);
        adminRedirect($targetId, 'adminSaved', 'profile');

    case 'removeBannerGif':
        // A GIF banner (from Giphy) is only an id in their settings, so there's nothing to ban: back to their colors
        hbHubProfileRemoveBannerGif($db, $targetId);
        adminLog($db, $adminId, 'user.bannerGif', $targetId);
        adminRedirect($targetId, 'adminSaved', 'profile');

    case 'status':
        // Remove status, or Save with both emptied, takes it away. Otherwise the same rules as their own (profile.php).
        $adminValues['statusEmoji'] = ($_POST['remove'] ?? null) === '1' || !is_string($_POST['statusEmoji'] ?? null) ? '' : trim($_POST['statusEmoji']);
        $adminValues['statusText'] = ($_POST['remove'] ?? null) === '1' || !is_string($_POST['statusText'] ?? null)
            ? '' : trim(str_replace("\r\n", "\n", $_POST['statusText']));
        $adminValues['statusClearAfter'] = is_string($_POST['statusClearAfter'] ?? null) ? $_POST['statusClearAfter'] : '';
        $statusToSave = hbHubProfileStatusFromForm($adminValues['statusEmoji'], $adminValues['statusText'], $adminValues['statusClearAfter'], $adminStatus);
        if (is_string($statusToSave)) {
            // The messages are written to the user themselves
            $adminErrors['status'] = str_replace(['Your status', 'your status'], ['The status', 'the status'], $statusToSave);
            break;
        }
        hbHubProfileSaveStatus($db, $targetId, $statusToSave);
        adminLog($db, $adminId, 'user.status', $targetId, null, ['removed' => !hbHubProfileHasStatus($statusToSave)]);
        adminRedirect($targetId, 'adminSaved', 'profile');

    case 'visibility':
        // Who can see their profile (userSettings.php). They can change it again themselves in their settings.
        $visibility = $_POST['profileVisibility'] ?? null;
        if (!is_string($visibility) || !isset(HBHUB_PROFILE_VISIBILITIES[$visibility])) {
            $adminErrors['visibility'] = 'Please choose one of the options.';
            break;
        }
        hbHubProfileSetVisibility($db, $targetId, $visibility);
        adminLog($db, $adminId, 'user.visibility', $targetId, null, ['visibility' => $visibility]);
        adminRedirect($targetId, 'adminSaved', 'profile');

    case 'gameTester':
    case 'gameTesterRemove':
        // The Game tester badge on their profile (profile.php). Pressed twice or from an old page, nothing changes.
        $gameTesterOn = $adminAction === 'gameTester';
        if ($gameTesterOn !== hbHubProfileIsGameTester($adminSettingsSaved)) {
            hbHubProfileSetGameTester($db, $targetId, $gameTesterOn);
            adminLog($db, $adminId, $gameTesterOn ? 'user.gameTester' : 'user.gameTesterRemove', $targetId);
        }
        adminRedirect($targetId, 'adminSaved', 'profile');

    case 'block':
        // Straight away either way (adminAccountBlock())
        $blockMode = $_POST['block'] ?? null;
        if (!hbHubBlockIsMode($blockMode)) {
            $adminErrors['block'] = 'Please choose one of the options.';
            break;
        }
        adminAccountBlock($db, $adminId, $targetId, $blockMode);
        adminRedirect($targetId, 'adminSaved', 'block');

    case 'blockAdmin':
    case 'blockAdminLift':
        // Blocks Gambling and Games for good, on top of their own block, or lifts it (adminAccountBlockAdmin())
        $blockAdminOn = $adminAction === 'blockAdmin';
        adminAccountBlockAdmin($db, $adminId, $targetId, $blockAdminOn);
        adminRedirect($targetId, $blockAdminOn ? 'adminBlocked' : 'adminBlockLifted', 'block');

    case 'password':
        // Nobody types a password here any more: it opens HBHUB_PASSWORD_RESET_MINUTES for them to choose one on the
        // login page (passwordReset.php), which lifts their locks and logs them out everywhere once it's saved.
        // Pressed again while open, the time starts over. Cancel reset (cancel=1) closes it.
        if (($_POST['cancel'] ?? null) === '1') {
            hbHubPasswordResetCancel($db, $targetId);
            adminLog($db, $adminId, 'user.passwordCancel', $targetId);
            adminRedirect($targetId, 'adminPasswordCancelled', 'security');
        }
        hbHubPasswordResetOpen($db, $targetId);
        adminLog($db, $adminId, 'user.password', $targetId);
        adminRedirect($targetId, 'adminPassword', 'security');

    case 'removeTotp':
        // A login waiting for a code goes too, the password alone logs in now
        $db->beginTransaction();
        $db->prepare('UPDATE `HBHub-Users` SET userTotpSecret = NULL, userTotpLastStep = NULL WHERE userId = ?')->execute([$targetId]);
        $db->prepare('DELETE FROM `HBHub-Sessions` WHERE userId = ? AND sessionTotpPending = 1')->execute([$targetId]);
        adminLog($db, $adminId, 'user.totp', $targetId);
        $db->commit();
        adminRedirect($targetId, 'adminTotpOff', 'security');

    case 'logoutAll':
        adminAccountLogout($db, $adminId, $targetId);
        adminRedirect($targetId, 'adminLoggedOut', 'security');

    case 'chips':
        // Add chips (like ones they've bought) or Remove chips (like ones got from a bug). Someone who's never opened
        // the casino gets their wallet with the starting chips first, like when they open it themselves.
        // Thousands can be split up like 10.000, 10,000 or 10 000, but 1.5 isn't read as 15
        $chipsInput = is_string($_POST['chips'] ?? null) ? trim($_POST['chips']) : '';
        $adminValues['chips'] = $chipsInput;
        if (preg_match('~^\d{1,3}([., ]\d{3})+$~', $chipsInput) === 1) {
            $chipsInput = str_replace(['.', ',', ' '], '', $chipsInput);
        }
        $chipsDirection = $_POST['direction'] ?? null;
        if (!in_array($chipsDirection, ['add', 'remove'], true)) {
            $adminErrors['chips'] = 'Please choose Add chips or Remove chips.';
            break;
        }
        if (!ctype_digit($chipsInput) || strlen($chipsInput) > 10 || (int) $chipsInput < 1 || (int) $chipsInput > ADMIN_CHIPS_MAX) {
            $adminErrors['chips'] = 'Please type a whole number of chips from 1 to ' . number_format(ADMIN_CHIPS_MAX) . '.';
            break;
        }
        $chipsAmount = $chipsDirection === 'add' ? (int) $chipsInput : -(int) $chipsInput;
        if (hbHubCasinoChange($db, $targetId, $chipsAmount, HBHUB_CASINO_REASON_ADMIN, null, $adminId) === null) {
            $adminErrors['chips'] = 'They only have ' . number_format(hbHubCasinoWallet($db, $targetId)['chips']) . ' chips, so that many can\'t be removed.';
            break;
        }
        adminLog($db, $adminId, 'user.chips', $targetId, null, ['amount' => $chipsAmount]);
        adminRedirect($targetId, $chipsAmount > 0 ? 'adminChipsAdded' : 'adminChipsRemoved', 'casino');

    case 'deleteMessage':
        // Shows as deleted by a site admin in the chat. The page of messages it was on stays open.
        $messageId = $_POST['message'] ?? null;
        if (is_string($messageId) && ctype_digit($messageId) && strlen($messageId) <= 19) {
            $statement = $db->prepare('UPDATE `HBHub-Messages` SET messageDeletedTimestamp = NOW(), messageDeletedByAdmin = ?
                WHERE messageId = ? AND userId = ? AND messageEvent = 0 AND messageDeletedTimestamp IS NULL');
            $statement->execute([ADMIN_MESSAGE_DELETED_BY_SITE_ADMIN, (int) $messageId, $targetId]);
            if ($statement->rowCount() > 0) {
                hbHubRemoveNotifications($db, null, 'chat.mention', ['messageId' => (int) $messageId]); // whoever it @mentioned
                $statement = $db->prepare('SELECT chatId FROM `HBHub-Messages` WHERE messageId = ?');
                $statement->execute([(int) $messageId]);
                adminLog($db, $adminId, 'message.delete', $targetId, (int) $statement->fetchColumn(), ['messageId' => (int) $messageId]);
            }
            // Its attachment goes too (assets/php/chatAttachments.php), giving the user back its tickets
            hbHubChatAttachmentsRemove($db, 'm.messageId = ? AND m.userId = ? AND m.messageDeletedTimestamp IS NOT NULL', [(int) $messageId, $targetId]);
        }
        adminRedirect($targetId, 'adminMessageDeleted', 'messages', $adminMessagesBefore !== null ? '&before=' . $adminMessagesBefore : '');

    case 'deleteAllMessages':
        $statement = $db->prepare('UPDATE `HBHub-Messages` SET messageDeletedTimestamp = NOW(), messageDeletedByAdmin = ?
            WHERE userId = ? AND messageEvent = 0 AND messageDeletedTimestamp IS NULL');
        $statement->execute([ADMIN_MESSAGE_DELETED_BY_SITE_ADMIN, $targetId]);
        adminLog($db, $adminId, 'user.messages', $targetId, null, ['count' => $statement->rowCount()]);
        // every attachment was in one of them, except their profile banner (no chat), which isn't a message
        hbHubChatAttachmentsRemove($db, 'a.userId = ? AND a.chatId IS NOT NULL', [$targetId]);
        // and every @mention in them (chat.mention notifications), which only ever come from the one who wrote them
        $db->prepare('DELETE FROM `HBHub-Notifications` WHERE notificationType = ? AND notificationByUserId = ?')
            ->execute(['chat.mention', $targetId]);
        adminRedirect($targetId, 'adminMessagesDeleted', 'messages');

    case 'deleteAttachment':
        // Like Delete in their own attachments popup: the file goes for good and its tickets are free again, and the
        // message it was in stays, showing "Attachment deleted"
        $attachmentId = $_POST['attachment'] ?? null;
        if (is_string($attachmentId) && ctype_digit($attachmentId) && strlen($attachmentId) <= 10) {
            $statement = $db->prepare('SELECT attachmentTickets FROM `HBHub-ChatAttachments` WHERE attachmentId = ? AND userId = ?');
            $statement->execute([(int) $attachmentId, $targetId]);
            $attachmentTickets = (int) $statement->fetchColumn();
            if (hbHubChatAttachmentsRemove($db, 'a.attachmentId = ? AND a.userId = ?', [(int) $attachmentId, $targetId]) > 0) {
                adminLog($db, $adminId, 'user.attachment', $targetId, null, ['attachmentId' => (int) $attachmentId, 'tickets' => $attachmentTickets]);
            }
        }
        adminRedirect($targetId, 'adminAttachmentDeleted', 'attachments');

    case 'deleteAllAttachments':
        $removed = hbHubChatAttachmentsRemove($db, 'a.userId = ?', [$targetId]);
        if ($removed > 0) {
            adminLog($db, $adminId, 'user.attachments', $targetId, null, ['count' => $removed]);
        }
        adminRedirect($targetId, 'adminAttachmentsDeleted', 'attachments');

    case 'tickets':
        // Add tickets (for someone who needs to send more) or Revoke tickets. Their total can go from 0 to ADMIN_TICKETS_MAX.
        // Taking some away doesn't delete what they've sent: they just can't send more until they're under it.
        $ticketsInput = is_string($_POST['tickets'] ?? null) ? trim($_POST['tickets']) : '';
        $adminValues['tickets'] = $ticketsInput;
        $ticketsDirection = $_POST['direction'] ?? null;
        if (!in_array($ticketsDirection, ['add', 'remove'], true)) {
            $adminErrors['tickets'] = 'Please choose Add tickets or Revoke tickets.';
            break;
        }
        if (!ctype_digit($ticketsInput) || strlen($ticketsInput) > 4 || (int) $ticketsInput < 1 || (int) $ticketsInput > ADMIN_TICKETS_MAX) {
            $adminErrors['tickets'] = 'Please type a whole number of tickets from 1 to ' . number_format(ADMIN_TICKETS_MAX) . '.';
            break;
        }
        $ticketsAmount = $ticketsDirection === 'add' ? (int) $ticketsInput : -(int) $ticketsInput;
        // Checked and changed in one go, so two admins at once can't push it past 0 or ADMIN_TICKETS_MAX
        $statement = $db->prepare('UPDATE `HBHub-Users` SET userAttachmentTicketsExtra = userAttachmentTicketsExtra + ?
            WHERE userId = ? AND ? + userAttachmentTicketsExtra + ? BETWEEN 0 AND ?');
        $statement->execute([$ticketsAmount, $targetId, hbHubChatAttachmentTicketsBase((int) $target['userRole']), $ticketsAmount, ADMIN_TICKETS_MAX]);
        $ticketsTotal = hbHubChatAttachmentTicketsTotal($db, $targetId);
        if ($statement->rowCount() === 0) {
            $adminErrors['tickets'] = $ticketsAmount < 0
                ? 'They only have ' . $ticketsTotal . ' ' . ($ticketsTotal === 1 ? 'ticket' : 'tickets') . ', so that many can\'t be taken away.'
                : 'They have ' . $ticketsTotal . ' tickets, and nobody can have more than ' . number_format(ADMIN_TICKETS_MAX) . '.';
            break;
        }
        adminLog($db, $adminId, 'user.tickets', $targetId, null, ['amount' => $ticketsAmount, 'total' => $ticketsTotal]);
        adminRedirect($targetId, $ticketsAmount > 0 ? 'adminTicketsAdded' : 'adminTicketsRevoked', 'attachments');

    case 'resetGames':
        // One game (a key of HBHUB_GAME_PROGRESS), or all of them. Only the ones that had something saved are logged.
        $resetGame = $_POST['game'] ?? null;
        $resetGames = match (true) {
            $resetGame === 'all' => array_keys(HBHUB_GAME_PROGRESS),
            is_string($resetGame) && isset(HBHUB_GAME_PROGRESS[$resetGame]) => [$resetGame],
            default => [],
        };
        $db->beginTransaction();
        $resetGames = hbHubGameProgressReset($db, $targetId, $resetGames);
        if ($resetGames !== []) {
            adminLog($db, $adminId, 'user.games', $targetId, null, ['games' => $resetGames] + (hbHubIsDevSite() ? ['testSite' => true] : []));
        }
        $db->commit();
        adminRedirect($targetId, $resetGames !== [] ? 'adminGamesReset' : 'adminGamesNothing', 'games');

    case 'farmSkip':
        // Forward to the start of a chapter of Growth out of hand, or past the last one (one more than there are)
        $skipTo = $_POST['chapter'] ?? null;
        if (!is_string($skipTo) || !preg_match('/^\d{1,3}$/', $skipTo) || (int) $skipTo < 2 || (int) $skipTo > count(HBHUB_FARM_CHAPTERS) + 1) {
            $adminErrors['farmSkip'] = 'Please choose one of the chapters.';
            break;
        }
        $db->beginTransaction();
        try {
            $skippedFrom = hbHubFarmSkipSave($db, $targetId, (int) $skipTo);
            if ($skippedFrom !== null) {
                adminLog($db, $adminId, 'user.farmSkip', $targetId, null, ['from' => $skippedFrom, 'to' => (int) $skipTo] + (hbHubIsDevSite() ? ['testSite' => true] : []));
            }
            $db->commit();
        } catch (DomainException $e) { // their farm is in the way, and nothing was saved
            $db->rollBack();
            $adminErrors['farmSkip'] = $e->getMessage();
            break;
        }
        adminRedirect($targetId, $skippedFrom !== null ? 'adminFarmSkipped' : 'adminFarmSkipNothing', 'games');

    case 'deleteAccount':
        // The name is typed in to make sure it's the right account
        $confirmName = is_string($_POST['confirmName'] ?? null) ? trim($_POST['confirmName']) : '';
        if (mb_strtolower($confirmName) !== mb_strtolower($target['userName'])) {
            $adminErrors['delete'] = 'Type the user\'s name exactly to delete the account.';
            break;
        }
        // Their other accounts first: deleting this one takes its known devices, so it isn't part of the person after
        $deleteOthers = adminOthersPicked($adminOthers, 'deleteAccount');
        foreach ($deleteOthers as $otherId) {
            adminAccountDelete($db, $adminId, $otherId, ['personOf' => $targetId]);
        }
        adminAccountDelete($db, $adminId, $targetId);
        adminRedirect($targetId, $deleteOthers !== [] ? 'adminAccountsDeleted' : 'adminAccountDeleted', 'overview');
}

// What the page shows, which is logged: it has all their messages and personal info
adminLogView($db, $adminId, 'user.view', $targetId, null);
chatDeletedMessagesSweep($db); // a message deleted over 3 days ago never shows its text here, even before the night's clean-up
$adminSettings = $adminSettingsSaved;
$adminClass = hbHubClassOf($adminSettings);
$adminIsGameTester = hbHubProfileIsGameTester($adminSettings);
$adminBlock = hbHubBlockSettings($adminSettings);
$adminBlockIsAdmin = hbHubBlockIsAdmin($adminSettings);
$adminAvatarSrc = hbHubAvatarUrl($targetId, $target['userAvatarAttachmentId'] !== null ? (int) $target['userAvatarAttachmentId'] : null);
$adminBannerSrc = $target['bannerId'] !== null ? hbHubProfileBannerUrl($targetId, (int) $target['bannerId']) : null;
$adminBannerGif = hbHubProfileBannerGif($adminSettings); // a Giphy id, or null
$adminJxlWorker = '/assets/js/chatJxlWorker.js?v=' . filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/js/chatJxlWorker.js');

$adminSessions = adminSessions($db, $targetId);
$adminActiveSessions = count(array_filter($adminSessions, fn (array $session): bool => $session['isValid'] && !$session['sessionTotpPending']));
$adminChats = adminChats($db, $targetId);
$adminWallet = adminWallet($db, $targetId);
$adminTransactions = adminTransactions($db, $targetId, ADMIN_TRANSACTIONS_SHOWN);
$adminGames = hbHubGameProgress($db, $targetId); // game => how much it has saved, 0 for nothing
$adminFarm = $adminCanSkip ? hbHubFarmSavedGame($db, $targetId) : null; // in Growth out of hand, null for no game
$adminFarmChapter = $adminFarm['chapter'] ?? null;
$adminAttachments = adminAttachments($db, $targetId);
$adminTicketsUsed = array_sum(array_map(fn (array $attachment): int => (int) $attachment['attachmentTickets'], $adminAttachments));
$adminTicketsExtra = (int) $target['userAttachmentTicketsExtra'];
$adminTicketsBase = hbHubChatAttachmentTicketsBase((int) $target['userRole']); // 20 for a site admin, 10 for everyone else
$adminTicketsTotal = max(0, $adminTicketsBase + $adminTicketsExtra); // like hbHubChatAttachmentTicketsTotal()

// One more than is shown, to know whether there are older ones
$adminMessages = adminMessages($db, $targetId, $adminMessagesBefore, ADMIN_MESSAGES_SHOWN + 1);
$adminMessagesHasOlder = count($adminMessages) > ADMIN_MESSAGES_SHOWN;
$adminMessages = array_slice($adminMessages, 0, ADMIN_MESSAGES_SHOWN);

$statement = $db->prepare('SELECT COUNT(*) AS total, COUNT(messageDeletedTimestamp) AS deleted
    FROM `HBHub-Messages` WHERE userId = ? AND messageEvent = 0');
$statement->execute([$targetId]);
$adminMessageCounts = $statement->fetch();
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/header.php'; ?>
    <link rel="stylesheet" href="/assets/css/settings.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/settings.css') ?>">
    <link rel="stylesheet" href="/assets/css/admin.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/admin.css') ?>">
    <script src="/assets/js/settingsMenu.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/js/settingsMenu.js') ?>" defer></script>
    <script src="/assets/js/admin.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/js/admin.js') ?>" defer></script>
    <?php if ($adminBannerSrc !== null): ?>
        <script src="/assets/js/jxlImages.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/js/jxlImages.js') ?>" defer></script>
    <?php endif; ?>
    <title><?= htmlspecialchars($target['userName']) ?> - Admin panel - HB Hub</title>
    <meta name="robots" content="noindex">
</head>
<body>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/navPanel.php'; ?>
    <main class="settings settings-page admin">
        <div class="settings-layout">
            <!-- Links to the cards, in the order they're on the page -->
            <?= adminPageMenuHtml('/admin/?list=users', 'All users', $adminAvatarSrc, $target['userName'], adminStatusHtml(adminUserStatus($target)), [
                'Overview' => ['overview' => 'Information'],
                'Manage' => $adminCanChange ? ['profile' => 'Profile', 'block' => 'Gambling block', 'security' => 'Login'] : [],
                'Activity' => ['sessions' => 'Sessions', 'messages' => 'Messages', 'attachments' => 'Attachments', 'chats' => 'Chats', 'casino' => 'Casino', 'games' => 'Games'],
                ADMIN_MENU_DANGER => $adminCanChange
                    ? ['ghost' => $targetIsGhost ? 'Lift ghost ban' : 'Ghost ban', 'ban' => $targetIsBanned ? 'Unban' : 'Ban', 'delete' => 'Delete account']
                    : [],
            ]) ?>

            <div class="settings-content">
                <!-- Who it is, and what there is to know about them -->
                <section class="card settings-card" id="overview" aria-labelledby="admin-name-heading">
                    <div class="admin-header">
                        <?php if ($adminAvatarSrc !== null): ?>
                            <img class="settings-avatar-preview" src="<?= htmlspecialchars($adminAvatarSrc) ?>" alt="Profile picture of <?= htmlspecialchars($target['userName']) ?>">
                        <?php else: ?>
                            <span class="settings-avatar-preview settings-avatar-initial" aria-hidden="true"><?= htmlspecialchars(mb_strtoupper(mb_substr($target['userName'], 0, 1))) ?></span>
                        <?php endif; ?>
                        <div class="admin-header-text">
                            <h1 id="admin-name-heading">
                                <?= htmlspecialchars($target['userName']) ?>
                                <?= adminStatusHtml(adminUserStatus($target)) ?>
                                <?php if ($targetIsAdmin): ?>
                                    <span class="settings-status">Site admin</span>
                                <?php endif; ?>
                            </h1>
                            <div class="admin-header-links">
                                <?php if (!$targetIsDeleted && !$targetIsBanned): ?>
                                    <a class="btn btn-compact btn-secondary btn-sm" href="<?= htmlspecialchars(hbHubProfileUrl($targetId)) ?>">View profile</a>
                                <?php endif; ?>
                                <!-- Download all data: a menu with what to take along (the admin log, anonymised), then the download -->
                                <details class="admin-export">
                                    <summary class="btn btn-compact btn-secondary btn-sm">Download all data (JSON)</summary>
                                    <form class="admin-export-menu" method="get" action="/admin/user">
                                        <input type="hidden" name="user" value="<?= $targetId ?>">
                                        <input type="hidden" name="export" value="1">
                                        <label class="settings-checkbox">
                                            <input type="checkbox" name="adminLog" value="1" aria-describedby="admin-export-log-hint">
                                            <span>Include the admin log (anonymised)</span>
                                        </label>
                                        <p class="settings-hint" id="admin-export-log-hint">
                                            What admins have done to them and when, without who did it or the reason.
                                        </p>
                                        <button type="submit" class="btn btn-compact btn-secondary btn-sm">Download</button>
                                    </form>
                                </details>
                                <a class="btn btn-compact btn-secondary btn-sm" href="/admin/log?user=<?= $targetId ?>">Admin log</a>
                                <!-- Every account used in the same browsers as this one -->
                                <a class="btn btn-compact btn-secondary btn-sm" href="/admin/person?user=<?= $targetId ?>">Person<?= count($adminPersonIds) > 1
                                    ? ' (' . count($adminPersonIds) . ' accounts)' : '' ?></a>
                            </div>
                        </div>
                    </div>

                    <hr class="settings-divider">

                    <h2 class="settings-visually-hidden">Information</h2>
                    <dl class="admin-details">
                        <div><dt>User ID</dt><dd><?= $targetId ?></dd></div>
                        <div><dt>Role</dt><dd><?= $targetIsAdmin ? 'Site admin' : ($targetIsDeleted ? '–' : 'User') ?></dd></div>
                        <div><dt>Joined</dt><dd><?= adminTime($target['userCreatedTimestamp']) ?></dd></div>
                        <div><dt>Last seen</dt><dd><?= adminTime($target['userLastSeenTimestamp']) ?></dd></div>
                        <?php if ($targetIsBanned): ?>
                            <div><dt>Banned</dt><dd><?= adminTime($target['userBannedTimestamp']) ?><?php if ((int) $target['userBannedReason'] === HBHUB_BAN_REASON_AVATAR): ?>
                                <span class="admin-small">(automatically, for uploading a <a class="admin-link" href="/admin/banned">banned picture</a>)</span><?php endif; ?></dd></div>
                        <?php endif; ?>
                        <?php if ($targetIsGhost): ?>
                            <div><dt>Ghost banned</dt><dd><?= adminTime($target['userGhostBannedTimestamp']) ?></dd></div>
                        <?php endif; ?>
                        <div><dt>Class</dt><dd><?= $adminClass !== null ? htmlspecialchars($adminClass['label']) : '–' ?></dd></div>
                        <div><dt>Profile visibility</dt><dd><?= $targetIsDeleted ? '–' : htmlspecialchars(HBHUB_PROFILE_VISIBILITIES[hbHubProfileVisibility($adminSettingsSaved)]) ?><?php if (($targetIsBanned || $targetIsGhost) && hbHubProfileVisibility($adminSettingsSaved) === 'public'): ?>
                            <span class="admin-small">(but blocked from search engines while <?= $targetIsBanned ? 'banned' : 'ghost banned' ?>)</span><?php endif; ?></dd></div>
                        <div><dt>Help improve HB Hub</dt><dd><?= $targetIsDeleted ? '–' : adminImproveHtml(hbHubImproveLevel($adminSettingsSaved)) ?></dd></div>
                        <div><dt>Two-factor login</dt><dd><?= $target['totpIsOn'] ? 'On' : 'Off' ?></dd></div>
                        <div><dt>Wrong passwords in a row</dt><dd><?= (int) $target['userFailedLoginCount'] ?></dd></div>
                        <div><dt>Last locked</dt><dd><?= adminTime($target['userAccountLockedTimestamp']) ?><?= $target['isLocked'] ? ' (still locked)' : '' ?></dd></div>
                        <div><dt>IP when signing up</dt><dd class="admin-mono"><?= htmlspecialchars(adminIps($target['userIpv4AdresseOnAccountCreate'], $target['userIpv6AdresseOnAccountCreate'])) ?></dd></div>
                        <div><dt>Last IP</dt><dd class="admin-mono"><?= htmlspecialchars(adminIps($target['userIpv4AdresseLastAccessed'], $target['userIpv6AdresseLastAccessed'])) ?></dd></div>
                        <div><dt>Gambling block</dt><dd><?= htmlspecialchars(HBHUB_BLOCK_MODES[$adminBlock['mode']]) ?><?php if ($adminBlock['pendingMode'] !== null): ?>
                            <span class="admin-small">(changing to "<?= htmlspecialchars(HBHUB_BLOCK_MODES[$adminBlock['pendingMode']]) ?>" at <?= htmlspecialchars(hbHubBlockFormatTime($adminBlock['pendingFrom'])) ?>)</span><?php endif; ?><?php if ($adminBlockIsAdmin): ?>
                            <span class="admin-small">(and blocked by a site admin)</span><?php endif; ?></dd></div>
                        <div><dt>Chips</dt><dd><?= $adminWallet !== null ? number_format((int) $adminWallet['walletChips']) : 'Never opened the casino' ?></dd></div>
                        <div><dt>Messages sent</dt><dd><?= number_format((int) $adminMessageCounts['total']) ?> <span class="admin-small">(<?= number_format((int) $adminMessageCounts['deleted']) ?> deleted)</span></dd></div>
                        <div><dt>Attachment tickets</dt><dd><?= $adminTicketsUsed ?> of <?= $adminTicketsTotal ?> used<?php if ($adminTicketsExtra !== 0): ?>
                            <span class="admin-small">(<?= $adminTicketsExtra > 0 ? $adminTicketsExtra . ' added' : -$adminTicketsExtra . ' taken away' ?> by site admins)</span><?php endif; ?></dd></div>
                        <div><dt>Chats</dt><dd><?= count($adminChats) ?></dd></div>
                        <div><dt>Logged in sessions</dt><dd><?= $adminActiveSessions ?></dd></div>
                    </dl>
                    <?php if (hbHubProfileHasStatus($adminStatus)): ?>
                        <p class="settings-label">Status</p>
                        <p class="admin-bio"><?= nl2br(htmlspecialchars(trim($adminStatus['emoji'] . ' ' . $adminStatus['text']))) ?><?php if ($adminStatus['expires'] !== null): ?>
                            <span class="admin-small">(clears in <?= htmlspecialchars(hbHubProfileTimeSpan(max(0, $adminStatus['expires'] - time()))) ?>)</span><?php endif; ?></p>
                    <?php endif; ?>
                    <?php if ($target['userDescription'] !== null && trim($target['userDescription']) !== ''): ?>
                        <p class="settings-label">Bio</p>
                        <p class="admin-bio"><?= nl2br(htmlspecialchars($target['userDescription'])) ?></p>
                    <?php endif; ?>

                    <?php if ($targetIsDeleted): ?>
                        <p class="settings-notice admin-overview-notice">This account has been deleted, so there's nothing left to change. Its messages can still be deleted below.</p>
                    <?php elseif ($targetIsAdmin): ?>
                        <p class="settings-notice admin-overview-notice">
                            <?= $targetIsSelf ? 'This is you.' : htmlspecialchars($target['userName']) . ' is a site admin.' ?>
                            Site admins can't be changed from the admin panel.
                        </p>
                    <?php endif; ?>
                </section>

                <?php if ($adminCanChange): ?>
                    <!-- Profile: name, bio, status, visibility, Game tester badge, picture and banner -->
                    <section class="card settings-card" id="profile" aria-labelledby="admin-profile-heading">
                        <div class="settings-card-head">
                            <div>
                                <h2 id="admin-profile-heading">Profile</h2>
                                <p class="settings-intro">Their name, bio, status, picture and banner, for when something on their profile breaks the rules, who can see it, and their Game tester badge.</p>
                            </div>
                        </div>

                        <form action="/admin/user?user=<?= $targetId ?>#profile" method="post">
                            <input type="hidden" name="action" value="name">
                            <div class="settings-field">
                                <label class="settings-label" for="admin-name">Name</label>
                                <input class="input input-compact" type="text" id="admin-name" name="name" minlength="<?= HBHUB_USER_NAME_MIN ?>" maxlength="<?= $adminNameMax ?>" required autocomplete="off"
                                       value="<?= htmlspecialchars($adminValues['name']) ?>" aria-describedby="admin-name-hint">
                                <p class="settings-hint" id="admin-name-hint">They log in with it too, so tell them when it changes.</p>
                                <?php if (isset($adminErrors['name'])): ?>
                                    <p class="settings-error" role="alert"><?= htmlspecialchars($adminErrors['name']) ?></p>
                                <?php endif; ?>
                            </div>
                            <div class="settings-actions">
                                <button type="submit" class="btn btn-compact btn-primary">Save name</button>
                            </div>
                        </form>

                        <hr class="settings-divider">

                        <form action="/admin/user?user=<?= $targetId ?>#profile" method="post">
                            <input type="hidden" name="action" value="bio">
                            <div class="settings-field">
                                <label class="settings-label" for="admin-bio">Bio</label>
                                <textarea class="input input-compact" id="admin-bio" name="description" maxlength="<?= $adminDescriptionMax ?>" rows="3"><?= htmlspecialchars($adminValues['description']) ?></textarea>
                                <?php if (isset($adminErrors['bio'])): ?>
                                    <p class="settings-error" role="alert"><?= htmlspecialchars($adminErrors['bio']) ?></p>
                                <?php endif; ?>
                            </div>
                            <div class="settings-actions">
                                <?php if ($target['userDescription'] !== null): ?>
                                    <button type="submit" class="btn btn-compact btn-danger btn-outline" name="remove" value="1" formnovalidate>Remove bio</button>
                                <?php endif; ?>
                                <button type="submit" class="btn btn-compact btn-primary">Save bio</button>
                            </div>
                        </form>

                        <hr class="settings-divider">

                        <!-- Status (assets/php/profile.php): one emoji and a short text, with the bio's rules, and when it clears -->
                        <form action="/admin/user?user=<?= $targetId ?>#profile" method="post">
                            <input type="hidden" name="action" value="status">
                            <div class="settings-row">
                                <div class="settings-field admin-status-emoji">
                                    <label class="settings-label" for="admin-status-emoji">Status emoji</label>
                                    <input class="input input-compact" type="text" id="admin-status-emoji" name="statusEmoji" maxlength="16" autocomplete="off"
                                           value="<?= htmlspecialchars($adminValues['statusEmoji']) ?>">
                                </div>
                                <div class="settings-field">
                                    <label class="settings-label" for="admin-status-clear">Clear after</label>
                                    <select class="input input-compact" id="admin-status-clear" name="statusClearAfter">
                                        <?= hbHubProfileStatusClearOptions($adminStatus, $adminValues['statusClearAfter'] !== '' ? $adminValues['statusClearAfter'] : null) ?>
                                    </select>
                                </div>
                            </div>
                            <div class="settings-field">
                                <label class="settings-label" for="admin-status-text">Status</label>
                                <textarea class="input input-compact" id="admin-status-text" name="statusText" maxlength="<?= HBHUB_PROFILE_STATUS_TEXT_MAX ?>" rows="2"><?= htmlspecialchars($adminValues['statusText']) ?></textarea>
                                <?php if (isset($adminErrors['status'])): ?>
                                    <p class="settings-error" role="alert"><?= htmlspecialchars($adminErrors['status']) ?></p>
                                <?php endif; ?>
                            </div>
                            <div class="settings-actions">
                                <?php if (hbHubProfileHasStatus($adminStatus)): ?>
                                    <button type="submit" class="btn btn-compact btn-danger btn-outline" name="remove" value="1" formnovalidate>Remove status</button>
                                <?php endif; ?>
                                <button type="submit" class="btn btn-compact btn-primary">Save status</button>
                            </div>
                        </form>

                        <hr class="settings-divider">

                        <!-- Profile visibility (assets/php/userSettings.php): the same choices as in their own settings -->
                        <form action="/admin/user?user=<?= $targetId ?>#profile" method="post">
                            <input type="hidden" name="action" value="visibility">
                            <div class="settings-field">
                                <label class="settings-label" for="admin-visibility">Profile visibility</label>
                                <select class="input input-compact" id="admin-visibility" name="profileVisibility" aria-describedby="admin-visibility-hint">
                                    <?php foreach (HBHUB_PROFILE_VISIBILITIES as $visibility => $label): ?>
                                        <option value="<?= $visibility ?>"<?= hbHubProfileVisibility($adminSettingsSaved) === $visibility ? ' selected' : '' ?>><?= htmlspecialchars($label) ?></option>
                                    <?php endforeach; ?>
                                </select>
                                <p class="settings-hint" id="admin-visibility-hint">
                                    Blocked from search engines takes it out of the sitemap and adds a noindex. Require login sends
                                    everyone without an account to the login page. They can change it again in their own settings.
                                    Banned and ghost-banned users are always blocked from search engines, whatever is chosen here.
                                </p>
                                <?php if (isset($adminErrors['visibility'])): ?>
                                    <p class="settings-error" role="alert"><?= htmlspecialchars($adminErrors['visibility']) ?></p>
                                <?php endif; ?>
                            </div>
                            <div class="settings-actions">
                                <button type="submit" class="btn btn-compact btn-primary">Save visibility</button>
                            </div>
                        </form>

                        <hr class="settings-divider">

                        <!-- Game tester badge (assets/php/profile.php): only given here, they can't add or remove it themselves -->
                        <form class="settings-item" action="/admin/user?user=<?= $targetId ?>#profile" method="post"
                              data-confirm="<?= $adminIsGameTester ? 'Take the Game tester badge from ' . htmlspecialchars($target['userName']) . '?' : 'Give ' . htmlspecialchars($target['userName']) . ' the Game tester badge?' ?>">
                            <input type="hidden" name="action" value="<?= $adminIsGameTester ? 'gameTesterRemove' : 'gameTester' ?>">
                            <div class="settings-item-text">
                                <span class="settings-label">Game tester badge</span>
                                <p class="settings-hint">
                                    <?php if ($adminIsGameTester): ?>
                                        They have the Game tester badge on their profile, where everyone can see it. They can't remove it themselves.
                                    <?php else: ?>
                                        Shows a Game tester badge on their profile, where everyone can see it. It's only a badge: it doesn't give them access to anything.
                                    <?php endif; ?>
                                </p>
                            </div>
                            <?php if ($adminIsGameTester): ?>
                                <button type="submit" class="btn btn-compact btn-danger btn-outline">Remove badge</button>
                            <?php else: ?>
                                <button type="submit" class="btn btn-compact btn-primary">Give badge</button>
                            <?php endif; ?>
                        </form>

                        <?php if ($adminAvatarSrc !== null): ?>
                            <hr class="settings-divider">
                            <form class="settings-item" action="/admin/user?user=<?= $targetId ?>#profile" method="post" data-confirm="Remove <?= htmlspecialchars($target['userName']) ?>'s profile picture?">
                                <input type="hidden" name="action" value="removeAvatar">
                                <div class="settings-item-text">
                                    <span class="settings-label">Profile picture</span>
                                    <p class="settings-hint">
                                        Their picture is deleted, and the first letter of their name is shown instead. Remove and ban also puts it on
                                        the <a class="admin-link" href="/admin/banned">banned pictures</a> list without banning them: anyone who
                                        uploads it, or a resized or cropped copy, from then on is banned straight away, them included.
                                    </p>
                                </div>
                                <button type="submit" class="btn btn-compact btn-danger btn-outline">Remove picture</button>
                                <button type="submit" class="btn btn-compact btn-danger btn-outline" name="ban" value="1"
                                        data-confirm="Remove and ban <?= htmlspecialchars($target['userName']) ?>'s profile picture?">Remove and ban picture</button>
                            </form>
                        <?php endif; ?>

                        <?php if ($adminBannerSrc !== null): ?>
                            <hr class="settings-divider">
                            <!-- Banner picture (assets/php/profile.php), drawn by jxlImages.js where the browser can't show JPEG XL.
                                 For "Remove and ban", admin.js adds a PNG check copy of it in bannerCheck (assets/php/bannedAvatars.php). -->
                            <img class="admin-banner-preview" src="<?= htmlspecialchars($adminBannerSrc) ?>" alt="Banner of <?= htmlspecialchars($target['userName']) ?>"
                                 data-jxl data-jxl-worker="<?= htmlspecialchars($adminJxlWorker) ?>">
                            <form class="settings-item" action="/admin/user?user=<?= $targetId ?>#profile" method="post" enctype="multipart/form-data"
                                  data-confirm="Remove <?= htmlspecialchars($target['userName']) ?>'s banner picture?"
                                  data-banner-check="<?= htmlspecialchars($adminBannerSrc) ?>" data-banner-check-side="<?= HBHUB_BANNED_AVATAR_CHECK_SIDE ?>"
                                  data-jxl-worker="<?= htmlspecialchars($adminJxlWorker) ?>">
                                <input type="hidden" name="action" value="removeBanner">
                                <div class="settings-item-text">
                                    <span class="settings-label">Banner picture</span>
                                    <p class="settings-hint">
                                        Their banner picture is deleted, their banner's colors are shown instead, and its ticket is free again.
                                        Remove and ban also puts it on the <a class="admin-link" href="/admin/banned">banned pictures</a> list
                                        without banning them: anyone who uploads it as a banner or a profile picture, or a resized or cropped
                                        copy, from then on is banned straight away, them included.
                                    </p>
                                </div>
                                <button type="submit" class="btn btn-compact btn-danger btn-outline">Remove banner</button>
                                <button type="submit" class="btn btn-compact btn-danger btn-outline" name="ban" value="1"
                                        data-confirm="Remove and ban <?= htmlspecialchars($target['userName']) ?>'s banner picture?">Remove and ban banner</button>
                            </form>
                        <?php endif; ?>

                        <?php if ($adminBannerGif !== null): ?>
                            <hr class="settings-divider">
                            <!-- GIF banner (assets/php/profile.php), straight from Giphy -->
                            <img class="admin-banner-preview" src="<?= htmlspecialchars(hbHubProfileBannerGifUrl($adminBannerGif)) ?>" alt="GIF banner of <?= htmlspecialchars($target['userName']) ?>">
                            <form class="settings-item" action="/admin/user?user=<?= $targetId ?>#profile" method="post"
                                  data-confirm="Remove <?= htmlspecialchars($target['userName']) ?>'s GIF banner?">
                                <input type="hidden" name="action" value="removeBannerGif">
                                <div class="settings-item-text">
                                    <span class="settings-label">GIF banner</span>
                                    <p class="settings-hint">Their GIF banner is taken off, and their banner's colors are shown instead.</p>
                                </div>
                                <button type="submit" class="btn btn-compact btn-danger btn-outline">Remove GIF banner</button>
                            </form>
                        <?php endif; ?>
                    </section>

                    <!-- Gambling block, straight away -->
                    <section class="card settings-card" id="block" aria-labelledby="admin-block-heading">
                        <div class="settings-card-head">
                            <div>
                                <h2 id="admin-block-heading">Gambling and Games block</h2>
                                <p class="settings-intro">
                                    Changes straight away, also when it's turned down: there's no wait like when they change it themselves.
                                    A change they were waiting for is cancelled.
                                </p>
                            </div>
                            <?php if ($adminBlockIsAdmin): ?>
                                <span class="settings-status is-on">Blocked by an admin</span>
                            <?php endif; ?>
                        </div>
                        <form action="/admin/user?user=<?= $targetId ?>#block" method="post">
                            <input type="hidden" name="action" value="block">
                            <div class="settings-field">
                                <label class="settings-label" for="admin-block">Block</label>
                                <select class="input input-compact" id="admin-block" name="block">
                                    <?php foreach (HBHUB_BLOCK_MODES as $mode => $label): ?>
                                        <option value="<?= $mode ?>"<?= $adminBlock['mode'] === $mode ? ' selected' : '' ?>><?= htmlspecialchars($label) ?></option>
                                    <?php endforeach; ?>
                                </select>
                                <?php if (isset($adminErrors['block'])): ?>
                                    <p class="settings-error" role="alert"><?= htmlspecialchars($adminErrors['block']) ?></p>
                                <?php endif; ?>
                            </div>
                            <div class="settings-actions">
                                <button type="submit" class="btn btn-compact btn-primary">Save</button>
                            </div>
                        </form>

                        <hr class="settings-divider">
                        <!-- Admin block: on top of the one above, and they can't lift it themselves -->
                        <form class="settings-item" action="/admin/user?user=<?= $targetId ?>#block" method="post"
                              data-confirm="<?= $adminBlockIsAdmin ? 'Lift the admin block on Gambling and Games for ' . htmlspecialchars($target['userName']) . '?' : 'Block Gambling and Games for ' . htmlspecialchars($target['userName']) . '?' ?>">
                            <input type="hidden" name="action" value="<?= $adminBlockIsAdmin ? 'blockAdminLift' : 'blockAdmin' ?>">
                            <div class="settings-item-text">
                                <span class="settings-label">Admin block</span>
                                <p class="settings-hint">
                                    <?php if ($adminBlockIsAdmin): ?>
                                        Gambling and Games are blocked for them all the time, and they can't lift it in their settings.
                                        Lifting it leaves only their own block above.
                                    <?php else: ?>
                                        Blocks Gambling and Games for them all the time, straight away, also games and tables they have open.
                                        Unlike the block above, they can't turn it off in their settings: only a site admin can lift it here.
                                    <?php endif; ?>
                                </p>
                            </div>
                            <?php if ($adminBlockIsAdmin): ?>
                                <button type="submit" class="btn btn-compact btn-primary">Lift admin block</button>
                            <?php else: ?>
                                <button type="submit" class="btn btn-compact btn-danger btn-outline">Block Gambling and Games</button>
                            <?php endif; ?>
                        </form>
                    </section>

                    <!-- Password, 2FA and sessions -->
                    <section class="card settings-card" id="security" aria-labelledby="admin-security-heading">
                        <div class="settings-card-head">
                            <div>
                                <h2 id="admin-security-heading">Login</h2>
                                <p class="settings-intro">For when they can't get in, or someone else has.</p>
                            </div>
                            <span class="settings-status<?= $target['totpIsOn'] ? ' is-on' : '' ?>">2FA <?= $target['totpIsOn'] ? 'on' : 'off' ?></span>
                        </div>

                        <div class="settings-items">
                            <!-- Reset password (assets/php/passwordReset.php): opens a short window for them to choose a new one
                                 on the login page. Nobody types or sees the password here. -->
                            <?php $adminResetMinutes = (int) ceil((int) $target['passwordResetSecondsLeft'] / 60); ?>
                            <form class="settings-item" action="/admin/user?user=<?= $targetId ?>#security" method="post"
                                  data-confirm="Reset <?= htmlspecialchars($target['userName']) ?>'s password?">
                                <input type="hidden" name="action" value="password">
                                <div class="settings-item-text">
                                    <span class="settings-label">Reset password</span>
                                    <p class="settings-hint">
                                        <?php if ($adminResetMinutes > 0): ?>
                                            <strong>Open now:</strong> they have <?= $adminResetMinutes ?> <?= $adminResetMinutes === 1 ? 'minute' : 'minutes' ?> left
                                            to type their name on the login page and choose a new password. Reset again starts the
                                            <?= HBHUB_PASSWORD_RESET_MINUTES ?> minutes over.
                                        <?php else: ?>
                                            For <?= HBHUB_PASSWORD_RESET_MINUTES ?> minutes, typing their name on the login page lets them
                                            choose a new password, so only do it when they're ready.
                                        <?php endif; ?>
                                        The old one works until then.
                                    </p>
                                </div>
                                <?php if ($adminResetMinutes > 0): ?>
                                    <button type="submit" class="btn btn-compact btn-danger btn-outline" name="cancel" value="1"
                                            data-confirm="Cancel the password reset for <?= htmlspecialchars($target['userName']) ?>?">Cancel reset</button>
                                <?php endif; ?>
                                <button type="submit" class="btn btn-compact btn-primary"><?= $adminResetMinutes > 0 ? 'Reset again' : 'Reset password' ?></button>
                            </form>
                            <?php if ($target['totpIsOn']): ?>
                                <form class="settings-item" action="/admin/user?user=<?= $targetId ?>#security" method="post" data-confirm="Remove two-factor login from <?= htmlspecialchars($target['userName']) ?>'s account?">
                                    <input type="hidden" name="action" value="removeTotp">
                                    <div class="settings-item-text">
                                        <span class="settings-label">Two-factor login</span>
                                        <p class="settings-hint">For when they've lost their authenticator app. They log in with just their password, and can set it up again in settings.</p>
                                    </div>
                                    <button type="submit" class="btn btn-compact btn-danger btn-outline">Remove two-factor login</button>
                                </form>
                            <?php endif; ?>
                            <form class="settings-item" action="/admin/user?user=<?= $targetId ?>#security" method="post" data-confirm="Log <?= htmlspecialchars($target['userName']) ?> out everywhere?">
                                <input type="hidden" name="action" value="logoutAll">
                                <div class="settings-item-text">
                                    <span class="settings-label">Log out of every session</span>
                                    <p class="settings-hint">
                                        Logged in on <?= $adminActiveSessions ?> <?= $adminActiveSessions === 1 ? 'device' : 'devices' ?> right now (see <a class="admin-link" href="#sessions">Sessions</a>).
                                        They can log in again with their password.
                                    </p>
                                </div>
                                <button type="submit" class="btn btn-compact btn-danger btn-outline">Log out everywhere</button>
                            </form>
                        </div>
                    </section>
                <?php endif; ?>

                <!-- Sessions: one per login, so this is their login history for the last 30 days -->
                <section class="card settings-card" id="sessions" aria-labelledby="admin-sessions-heading">
                    <div class="settings-card-head">
                        <div>
                            <h2 id="admin-sessions-heading">Sessions</h2>
                            <p class="settings-intro">One for every time they logged in. A session lasts 30 days, unless they log out or are logged out.</p>
                        </div>
                        <span class="settings-status"><?= count($adminSessions) ?></span>
                    </div>
                    <?php if ($adminSessions === []): ?>
                        <p class="settings-hint">No sessions.</p>
                    <?php else: ?>
                        <div class="admin-table-wrap">
                            <table class="admin-table">
                                <thead><tr><th scope="col">Device</th><th scope="col">Logged in</th><th scope="col">Last active</th><th scope="col">Lasts until</th><th scope="col">State</th></tr></thead>
                                <tbody>
                                    <?php foreach ($adminSessions as $session): ?>
                                        <tr>
                                            <td><?= htmlspecialchars($session['sessionDevice'] ?? '–') ?></td>
                                            <td><?= adminTime($session['sessionGenerated']) ?></td>
                                            <td><?= adminTime($session['sessionLastSeen']) ?></td>
                                            <td><?= adminTime($session['sessionValidUntil']) ?></td>
                                            <td><?= !$session['isValid'] ? '<span class="admin-muted">Ran out</span>'
                                                : ($session['sessionTotpPending'] ? 'Waiting for the 2FA code' : 'Logged in') ?></td>
                                        </tr>
                                    <?php endforeach; ?>
                                </tbody>
                            </table>
                        </div>
                    <?php endif; ?>
                </section>

                <!-- Messages in every chat -->
                <section class="card settings-card" id="messages" aria-labelledby="admin-messages-heading">
                    <div class="settings-card-head">
                        <div>
                            <h2 id="admin-messages-heading">Messages</h2>
                            <p class="settings-intro">
                                Everything they've sent, in every chat, newest first. Deleted messages are still here for <?= HBHUB_CHAT_DELETED_KEEP_DAYS ?> days, but only shown as deleted in the chat; after that their text is removed for good.
                                Deleting one here shows it as deleted by a site admin.
                            </p>
                        </div>
                        <span class="settings-status"><?= number_format((int) $adminMessageCounts['total']) ?></span>
                    </div>
                    <?php if ($adminMessages === []): ?>
                        <p class="settings-hint"><?= $adminMessagesBefore !== null ? 'No older messages.' : 'No messages.' ?></p>
                    <?php else: ?>
                        <div class="admin-table-wrap">
                            <table class="admin-table admin-messages">
                                <thead><tr><th scope="col">Sent</th><th scope="col">Chat</th><th scope="col">Message</th><th scope="col"><span class="settings-visually-hidden">Actions</span></th></tr></thead>
                                <tbody>
                                    <?php foreach ($adminMessages as $message): ?>
                                        <?php $isDeleted = $message['messageDeletedTimestamp'] !== null; ?>
                                        <tr<?= $isDeleted ? ' class="is-deleted"' : '' ?>>
                                            <td class="admin-nowrap"><?= adminTime($message['messageSentTimestamp']) ?></td>
                                            <td>
                                                <a class="admin-link" href="/admin/chat?chat=<?= (int) $message['chatId'] ?>"><?= htmlspecialchars($message['chatTitle']) ?></a>
                                                <span class="admin-small">
                                                    <?= (int) $message['chatType'] === HBHUB_CHAT_TYPE_DM ? 'DM' : 'Group' ?><?=
                                                    (int) $message['chatStatus'] !== HBHUB_CHAT_STATUS_ACTIVE ? ', chat deleted' : '' ?>
                                                </span>
                                            </td>
                                            <td class="admin-message-text">
                                                <?= adminMessageHtml($message) ?>
                                                <?php if ($message['messageIsEdited'] || $isDeleted): ?>
                                                    <span class="admin-small"><?= $isDeleted
                                                        ? htmlspecialchars(ADMIN_MESSAGE_DELETED_LABELS[(int) $message['messageDeletedByAdmin']] ?? 'Deleted') . ' ' . adminTime($message['messageDeletedTimestamp'])
                                                        : 'Edited' ?></span>
                                                <?php endif; ?>
                                            </td>
                                            <td>
                                                <?php if (!$isDeleted && $adminCanDeleteMessages): ?>
                                                    <form action="/admin/user?user=<?= $targetId ?><?= $adminMessagesBefore !== null ? '&amp;before=' . $adminMessagesBefore : '' ?>#messages"
                                                          method="post" data-confirm="Delete this message?">
                                                        <input type="hidden" name="action" value="deleteMessage">
                                                        <input type="hidden" name="message" value="<?= (int) $message['messageId'] ?>">
                                                        <button type="submit" class="btn btn-compact btn-danger btn-outline btn-sm">Delete</button>
                                                    </form>
                                                <?php endif; ?>
                                            </td>
                                        </tr>
                                    <?php endforeach; ?>
                                </tbody>
                            </table>
                        </div>
                    <?php endif; ?>
                    <div class="settings-actions admin-messages-actions">
                        <?php if ($adminMessagesBefore !== null): ?>
                            <a class="btn btn-compact btn-secondary" href="/admin/user?user=<?= $targetId ?>#messages">Back to the newest</a>
                        <?php endif; ?>
                        <?php if ($adminMessagesHasOlder): ?>
                            <a class="btn btn-compact btn-secondary" href="/admin/user?user=<?= $targetId ?>&amp;before=<?= (int) end($adminMessages)['messageId'] ?>#messages">Older messages</a>
                        <?php endif; ?>
                        <?php if ($adminCanDeleteMessages && (int) $adminMessageCounts['total'] > (int) $adminMessageCounts['deleted']): ?>
                            <form action="/admin/user?user=<?= $targetId ?>#messages" method="post"
                                  data-confirm="Delete all <?= number_format((int) $adminMessageCounts['total'] - (int) $adminMessageCounts['deleted']) ?> of <?= htmlspecialchars($target['userName']) ?>'s messages? This can't be undone.">
                                <input type="hidden" name="action" value="deleteAllMessages">
                                <button type="submit" class="btn btn-compact btn-danger btn-outline">Delete all their messages</button>
                            </form>
                        <?php endif; ?>
                    </div>
                </section>

                <!-- Attachments that still take tickets, and how many tickets they have -->
                <section class="card settings-card" id="attachments" aria-labelledby="admin-attachments-heading">
                    <div class="settings-card-head">
                        <div>
                            <h2 id="admin-attachments-heading">Attachments</h2>
                            <p class="settings-intro">
                                The files and pictures they've sent that are still kept, newest first. Each takes one ticket per started
                                <?= HBHUB_CHAT_ATTACHMENT_TICKET_BYTES / 1024 / 1024 ?> MB (as sent, before zipping) until it runs out.
                                Deleting one deletes its file for good and gives them its tickets back straight away. The message it was in stays,
                                showing "Attachment deleted".
                            </p>
                        </div>
                        <span class="settings-status<?= $adminTicketsUsed < $adminTicketsTotal ? ' is-on' : '' ?>"><?= $adminTicketsTotal - min($adminTicketsUsed, $adminTicketsTotal) ?> of <?= $adminTicketsTotal ?> free</span>
                    </div>
                    <?php if ($adminAttachments === []): ?>
                        <p class="settings-hint">No attachments that take tickets.</p>
                    <?php else: ?>
                        <div class="admin-table-wrap">
                            <table class="admin-table">
                                <thead><tr><th scope="col">Sent</th><th scope="col">Chat</th><th scope="col">File</th><th scope="col">Size</th><th scope="col">Tickets</th><th scope="col">Runs out</th><th scope="col"><span class="settings-visually-hidden">Actions</span></th></tr></thead>
                                <tbody>
                                    <?php foreach ($adminAttachments as $attachment): ?>
                                        <tr>
                                            <td class="admin-nowrap"><?= adminTime($attachment['attachmentUploadedTimestamp']) ?></td>
                                            <td>
                                                <?php if ($attachment['chatId'] === null): ?>
                                                    <!-- Their profile banner (assets/php/profile.php): not in a chat, never runs out -->
                                                    <a class="admin-link" href="/profile?user=<?= $targetId ?>">Profile banner</a>
                                                <?php else: ?>
                                                    <a class="admin-link" href="/admin/chat?chat=<?= (int) $attachment['chatId'] ?>"><?= htmlspecialchars($attachment['chatTitle']) ?></a>
                                                    <span class="admin-small">
                                                        <?= (int) $attachment['chatType'] === HBHUB_CHAT_TYPE_DM ? 'DM' : 'Group' ?><?=
                                                        (int) $attachment['chatStatus'] !== HBHUB_CHAT_STATUS_ACTIVE ? ', chat deleted' : '' ?>
                                                    </span>
                                                <?php endif; ?>
                                            </td>
                                            <td class="admin-message-text">
                                                <?= htmlspecialchars($attachment['attachmentName'] ?? 'file') ?>
                                                <span class="admin-small"><?= in_array((int) $attachment['attachmentKind'], [HBHUB_CHAT_ATTACHMENT_KIND_IMAGE, HBHUB_CHAT_ATTACHMENT_KIND_JXL], true) ? 'Picture' : 'File' ?></span>
                                            </td>
                                            <td class="admin-nowrap">
                                                <?= hbHubChatAttachmentSizeLabel((int) $attachment['attachmentSize']) ?>
                                                <?php if ((int) $attachment['attachmentStoredSize'] !== (int) $attachment['attachmentSize']): ?>
                                                    <span class="admin-small"><?= hbHubChatAttachmentSizeLabel((int) $attachment['attachmentStoredSize']) ?> stored</span>
                                                <?php endif; ?>
                                            </td>
                                            <td><?= (int) $attachment['attachmentTickets'] ?></td>
                                            <td class="admin-nowrap"><?= $attachment['chatId'] === null ? 'Never' : adminTime($attachment['attachmentExpiresTimestamp']) ?></td>
                                            <td>
                                                <?php if ($adminCanDeleteMessages): ?>
                                                    <form action="/admin/user?user=<?= $targetId ?>#attachments" method="post"
                                                          data-confirm="Delete this attachment? Its file is deleted for good, and <?= htmlspecialchars($target['userName']) ?> gets <?= (int) $attachment['attachmentTickets'] === 1 ? 'its ticket' : 'its ' . (int) $attachment['attachmentTickets'] . ' tickets' ?> back.">
                                                        <input type="hidden" name="action" value="deleteAttachment">
                                                        <input type="hidden" name="attachment" value="<?= (int) $attachment['attachmentId'] ?>">
                                                        <button type="submit" class="btn btn-compact btn-danger btn-outline btn-sm">Delete</button>
                                                    </form>
                                                <?php endif; ?>
                                            </td>
                                        </tr>
                                    <?php endforeach; ?>
                                </tbody>
                            </table>
                        </div>
                        <?php if ($adminCanDeleteMessages): ?>
                            <div class="settings-actions admin-messages-actions">
                                <form action="/admin/user?user=<?= $targetId ?>#attachments" method="post"
                                      data-confirm="Delete all <?= count($adminAttachments) ?> of <?= htmlspecialchars($target['userName']) ?>'s attachments? Their files are deleted for good.">
                                    <input type="hidden" name="action" value="deleteAllAttachments">
                                    <button type="submit" class="btn btn-compact btn-danger btn-outline">Delete all their attachments</button>
                                </form>
                            </div>
                        <?php endif; ?>
                    <?php endif; ?>

                    <?php if ($adminCanChange): ?>
                        <hr class="settings-divider">
                        <form action="/admin/user?user=<?= $targetId ?>#attachments" method="post" data-confirm="Change <?= htmlspecialchars($target['userName']) ?>'s attachment tickets?">
                            <input type="hidden" name="action" value="tickets">
                            <div class="settings-field">
                                <label class="settings-label" for="admin-tickets">Add or revoke tickets</label>
                                <input class="input input-compact" type="text" id="admin-tickets" name="tickets" inputmode="numeric" maxlength="4" required autocomplete="off"
                                       value="<?= htmlspecialchars($adminValues['tickets']) ?>" aria-describedby="admin-tickets-hint">
                                <p class="settings-hint" id="admin-tickets-hint">
                                    They have <?= $adminTicketsTotal ?> <?= $adminTicketsTotal === 1 ? 'ticket' : 'tickets' ?> in all: the <?= $adminTicketsBase ?> <?= $targetIsAdmin ? 'every site admin' : 'everyone' ?> has<?=
                                    $adminTicketsExtra > 0 ? ', plus ' . $adminTicketsExtra . ' added by site admins' : ($adminTicketsExtra < 0 ? ', minus ' . -$adminTicketsExtra . ' taken away by site admins' : '') ?>.
                                    Revoking tickets doesn't delete anything they've sent, they just can't send more until they're under it.
                                    One attachment can still take at most <?= HBHUB_CHAT_ATTACHMENT_TICKETS ?> tickets. Nobody can have more than <?= number_format(ADMIN_TICKETS_MAX) ?>.
                                </p>
                                <?php if (isset($adminErrors['tickets'])): ?>
                                    <p class="settings-error" role="alert"><?= htmlspecialchars($adminErrors['tickets']) ?></p>
                                <?php endif; ?>
                            </div>
                            <div class="settings-actions">
                                <button type="submit" class="btn btn-compact btn-danger btn-outline" name="direction" value="remove">Revoke tickets</button>
                                <button type="submit" class="btn btn-compact btn-primary" name="direction" value="add">Add tickets</button>
                            </div>
                        </form>
                    <?php endif; ?>
                </section>

                <!-- Chats they're in -->
                <section class="card settings-card" id="chats" aria-labelledby="admin-chats-heading">
                    <div class="settings-card-head">
                        <div>
                            <h2 id="admin-chats-heading">Chats</h2>
                            <p class="settings-intro">Every chat they're in, message requests too, the newest first.</p>
                        </div>
                        <span class="settings-status"><?= count($adminChats) ?></span>
                    </div>
                    <?php if ($adminChats === []): ?>
                        <p class="settings-hint">Not in any chats.</p>
                    <?php else: ?>
                        <div class="admin-table-wrap">
                            <table class="admin-table">
                                <thead><tr><th scope="col">Chat</th><th scope="col">Type</th><th scope="col">Members</th><th scope="col">Role</th><th scope="col">Joined</th></tr></thead>
                                <tbody>
                                    <?php foreach ($adminChats as $chat): ?>
                                        <tr>
                                            <td><a class="admin-link" href="/admin/chat?chat=<?= (int) $chat['chatId'] ?>"><?= htmlspecialchars($chat['chatTitle']) ?></a></td>
                                            <td><?= (int) $chat['chatType'] === HBHUB_CHAT_TYPE_DM ? 'DM' : 'Group' ?></td>
                                            <td><?= (int) $chat['memberCount'] ?></td>
                                            <td><?= $chat['userAcknowledgedJoin'] ? htmlspecialchars(ADMIN_CHAT_ROLES[(int) $chat['memberRole']] ?? 'Member')
                                                : ($chat['memberIsGhost'] ? '<span class="settings-status admin-status-ghost" title="Invited by a ghost-banned user">Ghost invite</span> <span class="admin-small">They can\'t see the chat</span>' : 'Not accepted yet') ?></td>
                                            <td class="admin-nowrap"><?= adminTime($chat['memberJoinedTimestamp']) ?></td>
                                        </tr>
                                    <?php endforeach; ?>
                                </tbody>
                            </table>
                        </div>
                    <?php endif; ?>
                </section>

                <!-- Casino chips -->
                <section class="card settings-card" id="casino" aria-labelledby="admin-casino-heading">
                    <div class="settings-card-head">
                        <div>
                            <h2 id="admin-casino-heading">Casino</h2>
                            <p class="settings-intro">
                                <?php if ($adminWallet === null): ?>
                                    They've never opened the casino.
                                <?php else: ?>
                                    The newest <?= ADMIN_TRANSACTIONS_SHOWN ?> changes to their chips are below, the download at the top has all of them.
                                <?php endif; ?>
                            </p>
                        </div>
                        <?php if ($adminWallet !== null): ?>
                            <span class="settings-status is-on"><?= number_format((int) $adminWallet['walletChips']) ?> chips</span>
                        <?php endif; ?>
                    </div>
                    <?php if ($adminCanChange): ?>
                        <form action="/admin/user?user=<?= $targetId ?>#casino" method="post" data-confirm="Change <?= htmlspecialchars($target['userName']) ?>'s chips?">
                            <input type="hidden" name="action" value="chips">
                            <div class="settings-field">
                                <label class="settings-label" for="admin-chips">Add or remove chips</label>
                                <input class="input input-compact" type="text" id="admin-chips" name="chips" inputmode="numeric" maxlength="13" required autocomplete="off"
                                       value="<?= htmlspecialchars($adminValues['chips']) ?>" aria-describedby="admin-chips-hint">
                                <p class="settings-hint" id="admin-chips-hint">
                                    For chips they've bought, or to take away chips got from a bug or cheating. Up to <?= number_format(ADMIN_CHIPS_MAX) ?> at once.
                                    It shows in their chip history as changed by you.<?= $adminWallet === null
                                        ? ' They\'ve never opened the casino, so they get the ' . number_format(HBHUB_CASINO_START_CHIPS) . ' starting chips first.' : '' ?>
                                </p>
                                <?php if (isset($adminErrors['chips'])): ?>
                                    <p class="settings-error" role="alert"><?= htmlspecialchars($adminErrors['chips']) ?></p>
                                <?php endif; ?>
                            </div>
                            <div class="settings-actions">
                                <button type="submit" class="btn btn-compact btn-danger btn-outline" name="direction" value="remove">Remove chips</button>
                                <button type="submit" class="btn btn-compact btn-primary" name="direction" value="add">Add chips</button>
                            </div>
                        </form>
                    <?php endif; ?>
                    <?php if ($adminTransactions !== []): ?>
                        <?php if ($adminCanChange): ?>
                            <hr class="settings-divider">
                        <?php endif; ?>
                        <div class="admin-table-wrap">
                            <table class="admin-table">
                                <thead><tr><th scope="col">When</th><th scope="col">Change</th><th scope="col">Chips after</th><th scope="col">Why</th></tr></thead>
                                <tbody>
                                    <?php foreach ($adminTransactions as $transaction): ?>
                                        <tr>
                                            <td class="admin-nowrap"><?= adminTime($transaction['transactionTimestamp']) ?></td>
                                            <td class="admin-nowrap"><?= (int) $transaction['transactionAmount'] > 0 ? '+' : '' ?><?= number_format((int) $transaction['transactionAmount']) ?></td>
                                            <td><?= number_format((int) $transaction['transactionBalance']) ?></td>
                                            <td><?= htmlspecialchars($transaction['adminName'] !== null
                                                ? 'By ' . $transaction['adminName'] . ' (admin)'
                                                : ($transaction['transactionGame'] !== null ? $transaction['transactionGame'] . ': ' : '') . $transaction['transactionReason']) ?></td>
                                        </tr>
                                    <?php endforeach; ?>
                                </tbody>
                            </table>
                        </div>
                    <?php endif; ?>
                </section>

                <!-- What each game has saved about them, to reset -->
                <section class="settings-card" id="games" aria-labelledby="admin-games-heading">
                    <div class="settings-card-head">
                        <div>
                            <h2 id="admin-games-heading">Games</h2>
                            <p class="settings-intro">
                                What each game has saved about them. Resetting one deletes it, so they start from nothing and are off
                                its leaderboard. This can't be undone.
                            </p>
                        </div>
                    </div>
                    <div class="admin-table-wrap">
                        <table class="admin-table">
                            <thead><tr><th scope="col">Game</th><th scope="col">Saved</th><th scope="col">What a reset deletes</th><th scope="col"><span class="settings-visually-hidden">Actions</span></th></tr></thead>
                            <tbody>
                                <?php foreach (HBHUB_GAME_PROGRESS as $game => $gameProgress): ?>
                                    <tr>
                                        <td class="admin-nowrap"><?= htmlspecialchars($gameProgress['name']) ?></td>
                                        <td class="admin-nowrap">
                                            <?php if ($adminGames[$game] === 0): ?>
                                                <span class="admin-muted">Nothing</span>
                                            <?php else: ?>
                                                <?= $gameProgress['isSave'] ? 'Saved game' : number_format($adminGames[$game]) . ($adminGames[$game] === 1 ? ' game' : ' games') ?>
                                            <?php endif; ?>
                                        </td>
                                        <td><?= htmlspecialchars($gameProgress['deletes']) ?></td>
                                        <td>
                                            <?php if ($adminCanChange && $adminGames[$game] > 0): ?>
                                                <form action="/admin/user?user=<?= $targetId ?>#games" method="post"
                                                      data-confirm="Reset <?= htmlspecialchars($target['userName']) ?>'s progress in <?= htmlspecialchars($gameProgress['name']) ?>? This can't be undone.">
                                                    <input type="hidden" name="action" value="resetGames">
                                                    <input type="hidden" name="game" value="<?= $game ?>">
                                                    <button type="submit" class="btn btn-compact btn-danger btn-outline btn-sm" aria-label="Reset <?= htmlspecialchars($gameProgress['name']) ?>">Reset</button>
                                                </form>
                                            <?php endif; ?>
                                        </td>
                                    </tr>
                                <?php endforeach; ?>
                            </tbody>
                        </table>
                    </div>
                    <p class="settings-hint">
                        Solitaire and Doom only save in the player's browser, so they can't be reset from here. Results of games against
                        others (like chess and UNO) stay.<?php if (hbHubIsDevSite()): ?>
                        <strong>This is a test site:</strong> Ore Mining Inc. and Growth out of hand only reset the test sites' own saves here (Ore Mining Inc.'s starts as a copy of the real one), but every other game is the real one.<?php endif; ?>
                    </p>
                    <?php if ($adminCanChange && array_sum($adminGames) > 0): ?>
                        <div class="settings-actions admin-messages-actions">
                            <form action="/admin/user?user=<?= $targetId ?>#games" method="post"
                                  data-confirm="Reset <?= htmlspecialchars($target['userName']) ?>'s progress in every game? This can't be undone.">
                                <input type="hidden" name="action" value="resetGames">
                                <input type="hidden" name="game" value="all">
                                <button type="submit" class="btn btn-compact btn-danger btn-outline">Reset all games</button>
                            </form>
                        </div>
                    <?php endif; ?>

                    <?php if ($adminCanSkip): ?>
                        <hr class="settings-divider">
                        <!-- Growth out of hand: forward to a later chapter (assets/php/games/farm/skip.php) -->
                        <?php if ($adminFarm !== null && hbHubFarmIsFree($adminFarm)): ?>
                            <p class="settings-hint">Their farm in Growth out of hand is in Free play, which has no chapters to move them forward to.</p>
                        <?php elseif (($adminFarmChapter ?? 1) > count(HBHUB_FARM_CHAPTERS)): ?>
                            <p class="settings-hint">They've finished every chapter of Growth out of hand, so there's nowhere to move them forward to.</p>
                        <?php else: ?>
                            <form action="/admin/user?user=<?= $targetId ?>#games" method="post"
                                  data-confirm="Move <?= htmlspecialchars($target['userName']) ?> forward in Growth out of hand? Only a reset can take them back.">
                                <input type="hidden" name="action" value="farmSkip">
                                <div class="settings-field">
                                    <label class="settings-label" for="admin-farm-skip">Move forward in Growth out of hand</label>
                                    <select class="input input-compact" id="admin-farm-skip" name="chapter" aria-describedby="admin-farm-skip-hint">
                                        <?php for ($chapter = ($adminFarmChapter ?? 1) + 1; $chapter <= count(HBHUB_FARM_CHAPTERS); $chapter++): ?>
                                            <option value="<?= $chapter ?>">Chapter <?= $chapter ?>: <?= htmlspecialchars(HBHUB_FARM_CHAPTERS[$chapter - 1]['name']) ?></option>
                                        <?php endfor; ?>
                                        <option value="<?= count(HBHUB_FARM_CHAPTERS) + 1 ?>">Every chapter finished</option>
                                    </select>
                                    <p class="settings-hint" id="admin-farm-skip-hint">
                                        <?= $adminFarmChapter === null ? 'They haven\'t started the game, so they get a new farm first.'
                                            : 'They\'re in chapter ' . $adminFarmChapter . ': ' . htmlspecialchars(HBHUB_FARM_CHAPTERS[$adminFarmChapter - 1]['name']) . '.' ?>
                                        The chapters before the one you choose are finished for them: the tasks are done, everything in them is
                                        unlocked and they get the rewards. They keep what they have, and can have the game open meanwhile.<?php if (hbHubIsDevSite()): ?>
                                        <strong>This is a test site,</strong> so it's only their test farm.<?php endif; ?>
                                    </p>
                                    <?php if (isset($adminErrors['farmSkip'])): ?>
                                        <p class="settings-error" role="alert"><?= htmlspecialchars($adminErrors['farmSkip']) ?></p>
                                    <?php endif; ?>
                                </div>
                                <div class="settings-actions">
                                    <button type="submit" class="btn btn-compact btn-primary">Move forward</button>
                                </div>
                            </form>
                        <?php endif; ?>
                    <?php endif; ?>
                </section>

                <?php if ($adminCanChange): ?>
                    <!-- Ghost ban: what they do in chats only shows to themselves (see the top of assets/php/chat.php) -->
                    <section class="card settings-card<?= $targetIsGhost ? '' : ' is-danger' ?>" id="ghost" aria-labelledby="admin-ghost-heading">
                        <div class="settings-card-head">
                            <div>
                                <h2 id="admin-ghost-heading"><?= $targetIsGhost ? 'Lift ghost ban' : 'Ghost ban' ?></h2>
                                <p class="settings-intro">
                                    <?php if ($targetIsGhost): ?>
                                        Ghost banned <?= adminTime($target['userGhostBannedTimestamp']) ?>.
                                        Lifting it makes what they do in chats from now on show to everyone again.
                                        What they did while ghost banned stays hidden from everyone but them, and is marked here.
                                        Search engines can show their profile again too, if its Profile visibility is Public.
                                    <?php else: ?>
                                        They aren't told, and the chat works like always for them, but what they do in it only shows to themselves:
                                        messages, GIFs, files, edits and reactions. Nobody gets notified or @mentioned by them, and people they
                                        start a chat with or add to a group never get the request. You can still see all of it here, marked as only
                                        seen by them. Leaving a chat, deleting their own messages and what they can do as a group admin still
                                        happen for real, and so does everything outside the chat. Search engines are told to leave
                                        their profile out, without their Profile visibility changing.
                                    <?php endif; ?>
                                </p>
                            </div>
                            <?php if ($targetIsGhost): ?>
                                <span class="settings-status admin-status-ghost">Ghost banned</span>
                            <?php endif; ?>
                        </div>
                        <form action="/admin/user?user=<?= $targetId ?>#ghost" method="post"
                              data-confirm="<?= $targetIsGhost ? 'Lift ' . htmlspecialchars($target['userName']) . '\'s ghost ban?' : 'Ghost ban ' . htmlspecialchars($target['userName']) . '?' ?>"
                              data-confirm-all="<?= $targetIsGhost ? 'Lift the ghost ban of ' . htmlspecialchars($target['userName']) . ' and their other accounts?' : 'Ghost ban ' . htmlspecialchars($target['userName']) . ' and their other accounts?' ?>">
                            <input type="hidden" name="action" value="<?= $targetIsGhost ? 'ghostUnban' : 'ghostBan' ?>">
                            <?= $targetIsGhost ? adminAllAccountsSwitchHtml($adminOthers, 'ghostUnban', 'lift the ghost ban of', $targetId)
                                : adminAllAccountsSwitchHtml($adminOthers, 'ghostBan', 'ghost ban', $targetId) ?>
                            <div class="settings-actions">
                                <?php if ($targetIsGhost): ?>
                                    <button type="submit" class="btn btn-compact btn-primary">Lift ghost ban</button>
                                <?php else: ?>
                                    <button type="submit" class="btn btn-compact btn-danger">Ghost ban <?= htmlspecialchars($target['userName']) ?></button>
                                <?php endif; ?>
                            </div>
                        </form>
                    </section>

                    <!-- Ban -->
                    <section class="card settings-card<?= $targetIsBanned ? '' : ' is-danger' ?>" id="ban" aria-labelledby="admin-ban-heading">
                        <div class="settings-card-head">
                            <div>
                                <h2 id="admin-ban-heading"><?= $targetIsBanned ? 'Unban' : 'Ban' ?></h2>
                                <p class="settings-intro">
                                    <?php if ($targetIsBanned): ?>
                                        Banned <?= adminTime($target['userBannedTimestamp']) ?><?= (int) $target['userBannedReason'] === HBHUB_BAN_REASON_AVATAR
                                            ? ' automatically, as the profile picture they uploaded is on the <a class="admin-link" href="/admin/banned">banned pictures</a> list' : '' ?>.
                                        Unbanning lets them log in again, and their profile and picture come back.
                                        A browser marked by the ban stops being marked once they log in there.
                                        A picture their ban put on the banned pictures list comes off it.
                                    <?php else: ?>
                                        They're logged out and can't log in again. Their profile and picture are hidden, they can't be added to chats,
                                        and their messages stay. The next time they open the site, or try to log in, their browser is marked so it can't make a new account.
                                    <?php endif; ?>
                                </p>
                            </div>
                            <?php if ($targetIsBanned): ?>
                                <span class="settings-status admin-status-banned">Banned</span>
                            <?php endif; ?>
                        </div>
                        <?php if ($targetIsBanned): ?>
                            <form action="/admin/user?user=<?= $targetId ?>#ban" method="post" data-confirm="Unban <?= htmlspecialchars($target['userName']) ?>?"
                                  data-confirm-all="Unban <?= htmlspecialchars($target['userName']) ?> and their other accounts?">
                                <input type="hidden" name="action" value="unban">
                                <?= adminAllAccountsSwitchHtml($adminOthers, 'unban', 'unban', $targetId) ?>
                                <div class="settings-actions">
                                    <button type="submit" class="btn btn-compact btn-primary">Unban <?= htmlspecialchars($target['userName']) ?></button>
                                </div>
                            </form>
                        <?php else: ?>
                            <form action="/admin/user?user=<?= $targetId ?>#ban" method="post" data-confirm="Ban <?= htmlspecialchars($target['userName']) ?>?"
                                  data-confirm-all="Ban <?= htmlspecialchars($target['userName']) ?> and their other accounts?"<?php if ($adminBannerSrc !== null): ?>
                                  enctype="multipart/form-data" data-banner-check="<?= htmlspecialchars($adminBannerSrc) ?>"
                                  data-banner-check-side="<?= HBHUB_BANNED_AVATAR_CHECK_SIDE ?>" data-jxl-worker="<?= htmlspecialchars($adminJxlWorker) ?>"<?php endif; ?>>
                                <input type="hidden" name="action" value="ban">
                                <?= adminAllAccountsSwitchHtml($adminOthers, 'ban', 'ban', $targetId) ?>
                                <?php if ($adminAvatarSrc !== null): ?>
                                    <div class="settings-field">
                                        <label class="settings-checkbox">
                                            <input type="checkbox" name="banAvatar" value="1" aria-describedby="admin-ban-avatar-hint">
                                            <span>Ban their profile picture too</span>
                                        </label>
                                        <p class="settings-hint" id="admin-ban-avatar-hint">
                                            It goes on the <a class="admin-link" href="/admin/banned">banned pictures</a> list: any account that uploads
                                            it, or a resized or slightly cropped copy, or signs up with it, is banned straight away.
                                        </p>
                                    </div>
                                <?php endif; ?>
                                <?php if ($adminBannerSrc !== null): ?>
                                    <div class="settings-field">
                                        <label class="settings-checkbox">
                                            <input type="checkbox" name="banBanner" value="1" aria-describedby="admin-ban-banner-hint">
                                            <span>Ban their banner picture too</span>
                                        </label>
                                        <p class="settings-hint" id="admin-ban-banner-hint">
                                            It goes on the <a class="admin-link" href="/admin/banned">banned pictures</a> list too: any account that
                                            uploads it as a banner or a profile picture, or a resized or slightly cropped copy, is banned straight away.
                                        </p>
                                    </div>
                                <?php endif; ?>
                                <div class="settings-actions">
                                    <button type="submit" class="btn btn-compact btn-danger">Ban <?= htmlspecialchars($target['userName']) ?></button>
                                </div>
                            </form>
                        <?php endif; ?>
                    </section>

                    <!-- Delete account -->
                    <section class="card settings-card is-danger" id="delete" aria-labelledby="admin-delete-heading">
                        <div class="settings-card-head">
                            <div>
                                <h2 id="admin-delete-heading">Delete account</h2>
                                <p class="settings-intro" id="admin-delete-hint">
                                    Their name, picture, bio and settings are deleted and they're logged out everywhere.
                                    Their messages stay in their chats, from "<?= HBHUB_DELETED_USER_NAME ?>". This can't be undone.
                                </p>
                            </div>
                        </div>
                        <form action="/admin/user?user=<?= $targetId ?>#delete" method="post" data-confirm="Delete <?= htmlspecialchars($target['userName']) ?>'s account? This can't be undone."
                              data-confirm-all="Delete <?= htmlspecialchars($target['userName']) ?>'s account and their other accounts? This can't be undone.">
                            <input type="hidden" name="action" value="deleteAccount">
                            <?= adminAllAccountsSwitchHtml($adminOthers, 'deleteAccount', 'delete', $targetId) ?>
                            <div class="settings-field">
                                <label class="settings-label" for="admin-delete-name">Type their name to confirm</label>
                                <input class="input input-compact" type="text" id="admin-delete-name" name="confirmName" maxlength="35" required autocomplete="off"
                                       placeholder="<?= htmlspecialchars($target['userName']) ?>" aria-describedby="admin-delete-hint">
                                <?php if (isset($adminErrors['delete'])): ?>
                                    <p class="settings-error" role="alert"><?= htmlspecialchars($adminErrors['delete']) ?></p>
                                <?php endif; ?>
                            </div>
                            <div class="settings-actions">
                                <button type="submit" class="btn btn-compact btn-danger">Delete account</button>
                            </div>
                        </form>
                    </section>
                <?php endif; ?>
            </div>
        </div>
    </main>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/footer.php'; ?>
</body>
</html>
