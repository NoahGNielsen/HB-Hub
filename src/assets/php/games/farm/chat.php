<?php
// Growth out of hand's chat (HBHub-FarmChat): one for everyone who plays the game, unlike the chats in chess, Matador and
// UNO, which belong to a room. The page's Chat popup shows it (games/growth-out-of-hand/index.php and farmChat.js), and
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
// @mentions (assets/php/mentions.php) are of the people who wrote the messages that are shown. They light up, but nobody
// gets a notification, as anyone could then send one to any player.
require_once __DIR__ . '/../../database.php';
require_once __DIR__ . '/../../urlBlacklist.php'; // IP loggers and other links that can't be sent
require_once __DIR__ . '/../../mentions.php';
require_once __DIR__ . '/../../userSettings.php';

const HBHUB_FARM_CHAT_MAX = 300; // chatText column
const HBHUB_FARM_CHAT_SHOWN = 50; // the newest messages sent to the page, and the most the number on Chat counts to
const HBHUB_FARM_CHAT_BURST = 5; // the most messages someone can send in HBHUB_FARM_CHAT_BURST_SECONDS
const HBHUB_FARM_CHAT_BURST_SECONDS = 10;
const HBHUB_FARM_CHAT_KEEP_DAYS = 30; // also promised in legal/privacy.php
const HBHUB_FARM_CHAT_ROLE_ADMIN = 2; // userRole in HBHub-Users: a site admin, who can delete anyone's message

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
 * The SQL for which rows of HBHub-FarmChat (as c) the user sees: not too old, not written by someone else while they were
 * ghost banned, and not from someone the user has blocked. The ids are put in as numbers, so it needs no parameters.
 */
function hbHubFarmChatVisibleSql(array $user): string
{
    $blocked = hbHubUserSettings($user['userSettings'] ?? null)['chatBlocked'] ?? null;
    $blockedIds = is_array($blocked) ? array_map('intval', array_keys($blocked, true, true)) : [];
    return 'c.chatTimestamp > UTC_TIMESTAMP() - INTERVAL ' . HBHUB_FARM_CHAT_KEEP_DAYS . ' DAY
        AND (c.chatIsGhost = 0 OR c.userId = ' . (int) $user['userId'] . ')'
        . ($blockedIds !== [] ? ' AND c.userId NOT IN (' . implode(',', $blockedIds) . ')' : '');
}

/**
 * The chat as the user sees it: its newest messages, the oldest first, with the text cut up into its @mentions
 * (hbHubMentionParts()) and the time in UTC (ISO 8601), and who can be @mentioned (for mentions.js).
 *
 * @return array{messages: list<array{id: int, name: string, parts: list<array>, time: string, isYou: bool, canDelete: bool}>,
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

    // The user can be mentioned without having written anything themselves
    $people = [$userId => ['name' => $user['userName'], 'names' => [$user['userName']], 'isYou' => true]];
    $mentions = [];
    foreach ($rows as $row) {
        if (!isset($people[(int) $row['userId']])) {
            $people[(int) $row['userId']] = ['name' => $row['userName'], 'names' => [$row['userName']], 'isYou' => false];
            $mentions[] = ['name' => $row['userName'], 'userName' => $row['userName']];
        }
    }
    $lookup = hbHubMentionLookup($people);

    return [
        'messages' => array_reverse(array_map(static fn (array $row): array => [
            'id' => (int) $row['chatMessageId'],
            'name' => $row['userName'],
            'parts' => hbHubMentionParts($row['chatText'], $lookup),
            'time' => str_replace(' ', 'T', $row['chatTimestamp']) . 'Z',
            'isYou' => (int) $row['userId'] === $userId,
            'canDelete' => $isAdmin || (int) $row['userId'] === $userId,
        ], $rows)),
        'mentions' => $mentions,
    ];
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
