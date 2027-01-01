<?php
// Growth out of hand's chat (HBHub-FarmChat): one for everyone who plays the game, unlike the chats in chess, Matador and
// UNO, which belong to a room. The page's chat panel shows it (games/growth-out-of-hand/index.php and farmChat.js), and
// games/growth-out-of-hand/chat.php is its JSON. dev and dev2 have the same chat as the main site.
//
// A message is there for HBHUB_FARM_CHAT_KEEP_DAYS and is then deleted (the nightly clean-up, cron/nightly.php; until it has
// been by, it just isn't shown). Whoever wrote it can delete it before that, and so can a site admin, which goes in the
// admin log. A deleted message is gone at once, for site admins too. Deleting an account deletes its messages (account.php).
//
// As anyone can write to everyone here, who sees what follows the normal chat's rules:
// - what someone writes while they're ghost banned is saved with chatIsGhost, and only they see it (assets/php/chat.php)
// - messages from someone the user has blocked (chatBlocked in their settings) aren't shown to them
//
// @mentions (assets/php/mentions.php) are of anyone who has a farm (hbHubFarmChatPeople()), also when they've never written
// here. They light up, and the Chat button has an @ on it until the one who's mentioned has opened the chat, but nobody
// gets a notification, as anyone could then send one to any player.
//
// How far each player has read is in HBHub-FarmChatReads, one message id per account, so it's the same in every browser. It's
// apart from the farms, so a new game, another save slot or a deleted one doesn't change it. Someone who has none yet starts at the newest
// message when they open the game (hbHubFarmChatMarkRead()), so what was written before that never counts as unread.
require_once __DIR__ . '/../../database.php';
require_once __DIR__ . '/../../urlBlacklist.php'; // IP loggers and other links that can't be sent
require_once __DIR__ . '/../../mentions.php';
require_once __DIR__ . '/../../devSite.php';
require_once __DIR__ . '/../../userSettings.php';

const HBHUB_FARM_CHAT_MAX = 300; // chatText column
const HBHUB_FARM_CHAT_SHOWN = 50; // the newest messages sent to the page, and the most the number on Chat counts to
const HBHUB_FARM_CHAT_BURST = 5; // the most messages someone can send in HBHUB_FARM_CHAT_BURST_SECONDS
const HBHUB_FARM_CHAT_BURST_SECONDS = 10;
const HBHUB_FARM_CHAT_KEEP_DAYS = 30; // also promised in legal/privacy.php
const HBHUB_FARM_CHAT_ROLE_ADMIN = 2; // userRole in HBHub-Users: a site admin, who can delete anyone's message
const HBHUB_FARM_CHAT_STATUS_BANNED = 4; // userStatus in HBHub-Users

/**
 * The user writes $text (as sent) in the chat. Returns null when it's sent, otherwise why not.
 *
 * @param array $user $hbHubUser from session.php
 */
function hbHubFarmSay(PDO $db, array $user, mixed $text): ?string
{
    $text = is_string($text) ? trim(preg_replace('~[\p{Cc}\s]+~u', ' ', $text) ?? '') : '';
    if ($text === '') {
        return 'Write a message first.';
    }
    if (mb_strlen($text) > HBHUB_FARM_CHAT_MAX) {
        return 'A message can be up to ' . HBHUB_FARM_CHAT_MAX . ' characters.';
    }
    if (hbHubUrlBlacklisted($text)) {
        return HBHUB_URL_BLACKLIST_MESSAGE;
    }

    $statement = $db->prepare('SELECT COUNT(*) FROM `HBHub-FarmChat`
        WHERE userId = ? AND chatTimestamp > UTC_TIMESTAMP() - INTERVAL ' . HBHUB_FARM_CHAT_BURST_SECONDS . ' SECOND');
    $statement->execute([$user['userId']]);
    if ((int) $statement->fetchColumn() >= HBHUB_FARM_CHAT_BURST) {
        return 'Not so fast! Wait a moment before you write again.';
    }

    $db->prepare('INSERT INTO `HBHub-FarmChat` (userId, chatText, chatTimestamp, chatIsGhost) VALUES (?, ?, UTC_TIMESTAMP(), ?)')
        ->execute([$user['userId'], $text, (int) !empty($user['userGhostBanned'])]);
    return null;
}

/**
 * The ids of everyone the user has blocked (chatBlocked in their settings).
 *
 * @return list<int>
 */
function hbHubFarmChatBlockedIds(array $user): array
{
    $blocked = hbHubUserSettings($user['userSettings'] ?? null)['chatBlocked'] ?? null;
    return is_array($blocked) ? array_map('intval', array_keys($blocked, true, true)) : [];
}

/**
 * Everyone but the user who can be @mentioned: whoever has a farm, on the main site or the test sites, as they share the
 * chat. Not those the user has blocked, and not the banned and the ghost banned, who can't be told apart from someone who
 * isn't there. The ones who wrote last are first, and then the rest from A to Z.
 *
 * @return list<array{userId: int, userName: string}>
 */
function hbHubFarmChatPeople(PDO $db, array $user): array
{
    $leftOut = [(int) $user['userId'], ...hbHubFarmChatBlockedIds($user)];
    return $db->query('SELECT u.userId, u.userName FROM `HBHub-Users` u
        WHERE u.userStatus <> ' . HBHUB_FARM_CHAT_STATUS_BANNED . ' AND u.userGhostBannedTimestamp IS NULL
            AND u.userId NOT IN (' . implode(',', $leftOut) . ')
            AND (EXISTS (SELECT 1 FROM `HBHub-FarmSaves` s WHERE s.userId = u.userId)
                OR EXISTS (SELECT 1 FROM `HBHub-FarmDevSaves` d WHERE d.userId = u.userId))
        ORDER BY (SELECT MAX(c.chatMessageId) FROM `HBHub-FarmChat` c WHERE c.userId = u.userId) DESC, u.userNameLower')->fetchAll();
}

/**
 * The lookup for the @mentions in the chat (hbHubMentionLookup()): $people from hbHubFarmChatPeople(), and the user.
 */
function hbHubFarmChatLookup(array $user, array $people): array
{
    $named = [(int) $user['userId'] => ['name' => $user['userName'], 'names' => [$user['userName']], 'isYou' => true]];
    foreach ($people as $person) {
        $named[(int) $person['userId']] = ['name' => $person['userName'], 'names' => [$person['userName']], 'isYou' => false];
    }
    return hbHubMentionLookup($named);
}

/**
 * The SQL for which rows of HBHub-FarmChat (as c) the user sees: not too old, not written by someone else while they were
 * ghost banned, and not from someone the user has blocked. The ids are put in as numbers, so it needs no parameters.
 */
function hbHubFarmChatVisibleSql(array $user): string
{
    $blockedIds = hbHubFarmChatBlockedIds($user);
    return 'c.chatTimestamp > UTC_TIMESTAMP() - INTERVAL ' . HBHUB_FARM_CHAT_KEEP_DAYS . ' DAY
        AND (c.chatIsGhost = 0 OR c.userId = ' . (int) $user['userId'] . ')'
        . ($blockedIds !== [] ? ' AND c.userId NOT IN (' . implode(',', $blockedIds) . ')' : '');
}

/**
 * What those users' androids look like now, by their id: the paint job (HBHUB_FARM_ANDROID_SKINS in farm.php) and the hat
 * (HBHUB_FARM_ANDROID_HATS), or null for the ones everyone starts with. It's from their game on this site, or from the one on the test
 * sites (or the main site, seen from those) when they have none here. Whoever has no game isn't there.
 *
 * @param list<int|string> $userIds
 * @return array<int, array{skin: ?string, hat: ?string}>
 */
function hbHubFarmChatLooks(PDO $db, array $userIds): array
{
    $ids = array_values(array_unique(array_map('intval', $userIds)));
    if ($ids === []) {
        return [];
    }
    $looks = [];
    // This site's own is last, so it's the one that counts
    foreach (hbHubIsDevSite() ? ['`HBHub-FarmSaves`', '`HBHub-FarmDevSaves`'] : ['`HBHub-FarmDevSaves`', '`HBHub-FarmSaves`'] as $table) {
        $rows = $db->query("SELECT userId, NULLIF(saveState->>'$.skin', 'null') AS skin, NULLIF(saveState->>'$.hat', 'null') AS hat
            FROM " . $table . ' WHERE userId IN (' . implode(',', $ids) . ')')->fetchAll();
        foreach ($rows as $row) {
            $looks[(int) $row['userId']] = ['skin' => $row['skin'], 'hat' => $row['hat']];
        }
    }
    return $looks;
}

/**
 * The chat as the user sees it: its newest messages, the oldest first, with the text cut up into its @mentions
 * (hbHubMentionParts()), the time in UTC (ISO 8601) and what the writer's android looks like (hbHubFarmChatLooks()), and who can be
 * @mentioned (for mentions.js).
 *
 * @return array{messages: list<array{id: int, name: string, look: array{skin: ?string, hat: ?string}, parts: list<array>, time: string, isYou: bool, canDelete: bool}>,
 *     mentions: list<array{name: string, userName: string}>}
 */
function hbHubFarmChat(PDO $db, array $user): array
{
    $rows = $db->query('SELECT c.chatMessageId, c.userId, u.userName, c.chatText, c.chatTimestamp
        FROM `HBHub-FarmChat` c
        JOIN `HBHub-Users` u ON u.userId = c.userId
        WHERE ' . hbHubFarmChatVisibleSql($user) . '
        ORDER BY c.chatMessageId DESC
        LIMIT ' . HBHUB_FARM_CHAT_SHOWN)->fetchAll();
    $userId = (int) $user['userId'];
    $isAdmin = (int) $user['userRole'] === HBHUB_FARM_CHAT_ROLE_ADMIN;

    $people = hbHubFarmChatPeople($db, $user);
    $lookup = hbHubFarmChatLookup($user, $people);
    $looks = hbHubFarmChatLooks($db, array_column($rows, 'userId'));

    return [
        'messages' => array_reverse(array_map(static fn (array $row): array => [
            'id' => (int) $row['chatMessageId'],
            'name' => $row['userName'],
            'look' => $looks[(int) $row['userId']] ?? ['skin' => null, 'hat' => null],
            'parts' => hbHubMentionParts($row['chatText'], $lookup),
            'time' => str_replace(' ', 'T', $row['chatTimestamp']) . 'Z',
            'isYou' => (int) $row['userId'] === $userId,
            'canDelete' => $isAdmin || (int) $row['userId'] === $userId,
        ], $rows)),
        'mentions' => array_map(static fn (array $person): array => ['name' => $person['userName'], 'userName' => $person['userName']], $people),
    ];
}

/**
 * The newest message the user has read, or null when they have never opened the game (or not since this was added).
 */
function hbHubFarmChatReadId(PDO $db, int $userId): ?int
{
    $statement = $db->prepare('SELECT readMessageId FROM `HBHub-FarmChatReads` WHERE userId = ?');
    $statement->execute([$userId]);
    $readId = $statement->fetchColumn();
    return $readId === false ? null : (int) $readId;
}

/**
 * Remembers that the user has read everything up to message $messageId. It only ever goes forward, so an older tab or browser can't
 * make messages unread again. With 0, someone who has nothing remembered yet starts at the newest message, and nothing happens for the rest.
 */
function hbHubFarmChatMarkRead(PDO $db, int $userId, int $messageId): void
{
    $readId = hbHubFarmChatReadId($db, $userId);
    if ($readId !== null && $messageId <= $readId) {
        return; // nearly every time, as the page asks every few seconds
    }
    $newestId = (int) $db->query('SELECT MAX(chatMessageId) FROM `HBHub-FarmChat`')->fetchColumn(); // 0 when there are none
    $db->prepare('INSERT INTO `HBHub-FarmChatReads` (userId, readMessageId) VALUES (?, ?)
            ON DUPLICATE KEY UPDATE readMessageId = GREATEST(readMessageId, VALUES(readMessageId))')
        ->execute([$userId, $messageId > 0 ? min($messageId, $newestId) : $newestId]);
}

/**
 * How many messages from others the user can see that came after message $afterId, for the number on the Chat button
 * (navUpdates.php). It stops counting at one more than HBHUB_FARM_CHAT_SHOWN.
 */
function hbHubFarmChatUnread(PDO $db, array $user, int $afterId): int
{
    $statement = $db->prepare('SELECT COUNT(*) FROM (SELECT 1 FROM `HBHub-FarmChat` c
        WHERE c.chatMessageId > ? AND c.userId <> ? AND ' . hbHubFarmChatVisibleSql($user) . '
        LIMIT ' . (HBHUB_FARM_CHAT_SHOWN + 1) . ') unread');
    $statement->execute([$afterId, $user['userId']]);
    return (int) $statement->fetchColumn();
}

/**
 * Whether one of the messages hbHubFarmChatUnread() counts @mentions the user, for the @ on the Chat button (navUpdates.php).
 */
function hbHubFarmChatPinged(PDO $db, array $user, int $afterId): bool
{
    // The database finds the ones that could, and mentions.php says which do: "@Anna Sofie" isn't a mention of Anna
    $statement = $db->prepare('SELECT c.chatText FROM `HBHub-FarmChat` c
        WHERE c.chatMessageId > ? AND c.userId <> ? AND LOCATE(?, c.chatText) > 0 AND ' . hbHubFarmChatVisibleSql($user) . '
        ORDER BY c.chatMessageId DESC
        LIMIT ' . HBHUB_FARM_CHAT_SHOWN);
    $statement->execute([$afterId, $user['userId'], '@' . $user['userName']]);
    $texts = $statement->fetchAll(PDO::FETCH_COLUMN);
    if ($texts === []) {
        return false;
    }
    $lookup = hbHubFarmChatLookup($user, hbHubFarmChatPeople($db, $user));
    foreach ($texts as $text) {
        if (in_array(true, array_column(hbHubMentionParts($text, $lookup), 'isYou'), true)) {
            return true;
        }
    }
    return false;
}

/**
 * Deletes a message for good: the user's own, or anyone's when they're a site admin, which goes in the admin log. Returns
 * null when it's gone (also when it already was), otherwise why not.
 */
function hbHubFarmChatDelete(PDO $db, array $user, mixed $messageId): ?string
{
    if (!is_string($messageId) || !preg_match('/^\d{1,10}$/', $messageId)) {
        return 'Could not find that message.';
    }
    $statement = $db->prepare('SELECT userId FROM `HBHub-FarmChat` WHERE chatMessageId = ?');
    $statement->execute([$messageId]);
    $authorId = $statement->fetchColumn();
    if ($authorId === false) {
        return null;
    }

    $isOwn = (int) $authorId === (int) $user['userId'];
    if (!$isOwn && (int) $user['userRole'] !== HBHUB_FARM_CHAT_ROLE_ADMIN) {
        return 'You can only delete your own messages.';
    }
    $statement = $db->prepare('DELETE FROM `HBHub-FarmChat` WHERE chatMessageId = ?');
    $statement->execute([$messageId]);
    if (!$isOwn && $statement->rowCount() > 0) {
        require_once __DIR__ . '/../../adminLog.php';
        adminLog($db, (int) $user['userId'], 'farm.chatDelete', (int) $authorId);
    }
    return null;
}

/**
 * Deletes the messages older than HBHUB_FARM_CHAT_KEEP_DAYS, for the nightly clean-up. Returns how many there were.
 */
function hbHubFarmChatSweep(PDO $db): int
{
    return $db->exec('DELETE FROM `HBHub-FarmChat`
        WHERE chatTimestamp <= UTC_TIMESTAMP() - INTERVAL ' . HBHUB_FARM_CHAT_KEEP_DAYS . ' DAY');
}
