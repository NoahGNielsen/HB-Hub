<?php
// The admin panel's pages: the Overview and the lists of users and chats (admin/index.php, admin/overview.php), the people with more than one account
// (admin/people.php), the banned pictures (admin/banned.php), the feedback (admin/feedback.php), Ore Mining Inc.'s crash
// reports (admin/crashes.php), the Watchdog's browser errors (admin/watchdog.php), the admin log (admin/log.php), and one user
// (admin/user.php), person (admin/person.php) or chat (admin/chat.php).
// Only site admins (userRole 2) get in, everyone else gets a 404 so it doesn't show they're there. What the pages share
// is here: who gets in, the side menus (the settings page's, settings.css), and how dates, statuses, pictures, messages
// and chat names are shown. Everything they do is logged with adminLog.php.
require_once __DIR__ . '/session.php';
require_once __DIR__ . '/icons.php';
require_once __DIR__ . '/chat.php';
require_once __DIR__ . '/adminLog.php';
require_once __DIR__ . '/feedback.php'; // HBHUB_FEEDBACK_NEW_SQL
require_once __DIR__ . '/userSettings.php';

const ADMIN_ROLE_ADMIN = 2; // userRole in HBHub-Users
const ADMIN_CHAT_ROLES = [1 => 'Member', 2 => 'Group admin', 3 => 'Group owner']; // memberRole in HBHub-ChatMembers
// messageDeletedByAdmin in HBHub-Messages: 0 by the sender, 1 by a group admin, 2 by a site admin (the admin panel)
const ADMIN_MESSAGE_DELETED_LABELS = [0 => 'Deleted by the user', 1 => 'Deleted by a group admin', 2 => 'Deleted by a site admin'];
const ADMIN_MESSAGE_DELETED_BY_SITE_ADMIN = 2;
const ADMIN_MESSAGES_SHOWN = 50; // per page
const ADMIN_MENU_DANGER = 'Danger zone'; // the group of a side menu whose links are red (ban, delete)
// The "Help improve HB Hub" switches as one (hbHubImproveLevel() in userSettings.php) => what the admin panel calls it,
// in the order the Overview's pie chart goes round. Only statistics is last, as the settings can't end up like that any
// more (Anonymous usage statistics depends on Error reports), so the pie chart leaves it out when nobody has it.
const ADMIN_IMPROVE_LEVELS = [
    'all' => 'Everything',
    'errors' => 'Only error reports',
    'none' => 'Nothing',
    'stats' => 'Only statistics',
];

/**
 * Shows the 404 page and stops.
 */
function adminNotFound(): never
{
    require $_SERVER['DOCUMENT_ROOT'] . '/assets/php/statusCodesPages/404.php';
    exit;
}

/**
 * Lets only site admins go on, everyone else gets the 404 page. Every admin page starts with this.
 */
function adminOnly(array $user): void
{
    if ((int) $user['userRole'] !== ADMIN_ROLE_ADMIN) {
        adminNotFound();
    }
}

/**
 * Every person with more than one account: the accounts that have been used in the same browser (a known device in
 * HBHub-LoginDevices, the hbHubDevice cookie, loginLimit.php), and the ones those have logged in from, and so on. So
 * someone who made a new account on their phone and logged in to it once on their computer counts as one person.
 * session.php makes every browser someone is logged in on a known device, so logins from before the known devices
 * came in count too. Every known device counts, also ones not used for longer than HBHUB_DEVICE_DAYS (their rows go
 * the next time the account logs in). A deleted account has no known devices left, so it's never part of a person.
 * Each person is ['userIds' => their accounts' ids, lowest first, 'devices' => how many browsers they share between
 * them], the people with the newest account first. A shared computer (like at school) can tie two people together,
 * which is why the person page (admin/person.php) lists the devices and lets the admin pick the accounts.
 * Browser fingerprints (HBHub-DeviceFingerprints, assets/php/fingerprint.php) join accounts the same way, so clearing
 * cookies or using a private window doesn't get around it, except a fingerprint seen with more than
 * HBHUB_FINGERPRINT_SHARED_MAX accounts: that's most likely a lot of identical school computers, not one person.
 * 'fingerprints' is how many fingerprints that do link accounts they have between them.
 *
 * @return list<array{userIds: list<int>, devices: int, fingerprints: int}>
 */
function adminPersonGroups(PDO $db): array
{
    require_once __DIR__ . '/fingerprint.php';

    // Union-find: every account starts as its own person, and each browser (cookie or fingerprint) joins the accounts
    // known in it
    $parent = [];
    $find = function (int $id) use (&$parent): int {
        while ($parent[$id] !== $id) {
            $parent[$id] = $parent[$parent[$id]];
            $id = $parent[$id];
        }
        return $id;
    };
    // Joins the accounts of each key; $rows are [key, userId]. Returns key => the first account seen with it.
    $join = function (iterable $rows) use (&$parent, $find): array {
        $firstUser = [];
        foreach ($rows as [$key, $userId]) {
            $userId = (int) $userId;
            $parent[$userId] ??= $userId;
            $first = $firstUser[$key] ??= $userId;
            $root = $find($userId);
            $firstRoot = $find($first);
            if ($root !== $firstRoot) {
                $parent[$root] = $firstRoot;
            }
        }
        return $firstUser;
    };

    $deviceFirstUser = $join($db->query('SELECT deviceTokenHash, userId FROM `HBHub-LoginDevices`')->fetchAll(PDO::FETCH_NUM));
    // Only the fingerprints that link two to HBHUB_FINGERPRINT_SHARED_MAX accounts
    $fingerprintFirstUser = $join($db->query('SELECT f.fingerprintHash, f.userId FROM `HBHub-DeviceFingerprints` f
        JOIN (SELECT fingerprintHash FROM `HBHub-DeviceFingerprints` GROUP BY fingerprintHash
            HAVING COUNT(*) BETWEEN 2 AND ' . HBHUB_FINGERPRINT_SHARED_MAX . ') linking ON linking.fingerprintHash = f.fingerprintHash')
        ->fetchAll(PDO::FETCH_NUM));

    $groups = [];
    foreach (array_keys($parent) as $userId) {
        $groups[$find($userId)][] = $userId;
    }
    $count = function (array $firstUser) use ($find): array {
        $counts = [];
        foreach ($firstUser as $first) {
            $root = $find($first);
            $counts[$root] = ($counts[$root] ?? 0) + 1;
        }
        return $counts;
    };
    $devices = $count($deviceFirstUser);
    $fingerprints = $count($fingerprintFirstUser);

    $people = [];
    foreach ($groups as $root => $userIds) {
        if (count($userIds) > 1) {
            sort($userIds);
            $people[] = ['userIds' => $userIds, 'devices' => $devices[$root] ?? 0, 'fingerprints' => $fingerprints[$root] ?? 0];
        }
    }
    usort($people, fn (array $a, array $b): int => end($b['userIds']) <=> end($a['userIds']));
    return $people;
}

/**
 * The ids of every account of the person $userId is one of (adminPersonGroups()), lowest first, $userId included.
 * Just [$userId] when it's the only one.
 *
 * @return list<int>
 */
function adminPersonUserIds(PDO $db, int $userId): array
{
    foreach (adminPersonGroups($db) as $person) {
        if (in_array($userId, $person['userIds'], true)) {
            return $person['userIds'];
        }
    }
    return [$userId];
}

/**
 * The side menu of the admin panel's lists: Overview (admin/overview.php, shown at /admin/), Users, Chats (both admin/index.php), People (admin/people.php), Banned
 * pictures (admin/banned.php), Feedback (admin/feedback.php), Announcements (admin/announcements.php), Crash reports (admin/crashes.php), Cosmic Engine
 * (admin/engine.php), Browser errors (admin/watchdog.php) and Admin log (admin/log.php), each with how many there are in all, or
 * for Feedback and Crash reports how many are new (not marked as done or seen), for the Cosmic Engine how many stages of
 * the one being built are done and for the browser errors how many errors are in the reports nobody has marked as seen
 * or cleared yet (the Overview has no number). $active is 'overview', 'users', 'chats', 'people', 'banned', 'feedback',
 * 'announcements', 'crashes', 'engine', 'watchdog' or 'log'.
 */
function adminListsMenuHtml(PDO $db, string $active): string
{
    $totals = $db->query('SELECT (SELECT COUNT(*) FROM `HBHub-Users`) AS users, (SELECT COUNT(*) FROM `HBHub-Chats`) AS chats,
        (SELECT COUNT(*) FROM `HBHub-BannedAvatars`) AS banned,
        (SELECT COUNT(*) FROM `HBHub-Feedback` WHERE ' . HBHUB_FEEDBACK_NEW_SQL . ') AS feedback,
        (SELECT COUNT(*) FROM `HBHub-Announcements`) AS announcements,
        (SELECT COUNT(*) FROM `HBHub-MinerCrashReports` WHERE crashReportSeenTimestamp IS NULL) AS crashes,
        (SELECT COALESCE((SELECT engineStage FROM `HBHub-MinerEngines` ORDER BY engineId DESC LIMIT 1), 0)) AS engine,
        (SELECT COALESCE(SUM(watchdogCount), 0) FROM `HBHub-Watchdog` WHERE watchdogSeenTimestamp IS NULL AND watchdogCleared = 0) AS watchdog,
        (SELECT COUNT(*) FROM `HBHub-AdminLog`) AS log')->fetch();
    $totals['people'] = count(adminPersonGroups($db));
    $lists = [
        'overview' => ['Overview', '/admin/'],
        'users' => ['Users', '/admin/?list=users'],
        'chats' => ['Chats', '/admin/?list=chats'],
        'people' => ['People', '/admin/people'],
        'banned' => ['Banned pictures', '/admin/banned'],
        'feedback' => ['Feedback', '/admin/feedback'],
        'announcements' => ['Announcements', '/admin/announcements'],
        'crashes' => ['Crash reports', '/admin/crashes'],
        'engine' => ['Project Starbound', '/admin/engine'],
        'watchdog' => ['Browser errors', '/admin/watchdog'],
        'log' => ['Admin log', '/admin/log'],
    ];

    $html = '<nav class="settings-menu" aria-label="Admin panel"><div class="settings-menu-links"><div class="settings-menu-group">'
        . '<p class="settings-menu-heading">Admin panel</p><ul class="settings-menu-list">';
    foreach ($lists as $list => [$label, $href]) {
        $html .= '<li><a class="settings-menu-link" href="' . $href . '"' . ($list === $active ? ' aria-current="page"' : '') . '>' . $label;
        // Every list but the Overview has its number
        if (isset($totals[$list])) {
            $count = (int) $totals[$list];
            $html .= ' <span class="settings-menu-count' . (in_array($list, ['feedback', 'crashes', 'watchdog'], true) && $count > 0 ? ' is-new' : '') . '">'
                . number_format($count) . '</span>';
        }
        $html .= '</a></li>';
    }
    return $html . '</ul></div></div></nav>';
}

/**
 * The side menu of one user's or chat's admin panel: back to the list, its picture, name and status, then links to
 * the cards on the page, which settingsMenu.js marks while scrolling. $groups is heading => [card id => label], in the
 * order the cards are on the page; the links in the ADMIN_MENU_DANGER group are red. An empty group is left out.
 *
 * @param array<string, array<string, string>> $groups
 */
function adminPageMenuHtml(string $backHref, string $backLabel, ?string $avatarSrc, string $name, string $statusHtml, array $groups): string
{
    $html = '<nav class="settings-menu" aria-label="Sections" data-settings-menu>'
        . '<a class="settings-menu-back" href="' . htmlspecialchars($backHref) . '">' . hbHubIcon('arrow-left') . ' ' . htmlspecialchars($backLabel) . '</a>'
        . '<div class="settings-menu-who"><span class="settings-menu-avatar" aria-hidden="true">'
        . ($avatarSrc !== null ? '<img src="' . htmlspecialchars($avatarSrc) . '" alt="">' : htmlspecialchars(mb_strtoupper(mb_substr($name, 0, 1))))
        . '</span><div class="settings-menu-who-text"><span class="settings-menu-who-name">' . htmlspecialchars($name) . '</span>'
        . $statusHtml . '</div></div><div class="settings-menu-links">';
    foreach ($groups as $heading => $links) {
        if ($links === []) {
            continue;
        }
        $html .= '<div class="settings-menu-group"><p class="settings-menu-heading">' . htmlspecialchars($heading) . '</p><ul class="settings-menu-list">';
        foreach ($links as $card => $label) {
            $html .= '<li><a class="settings-menu-link' . ($heading === ADMIN_MENU_DANGER ? ' is-danger' : '') . '" href="#' . $card . '">'
                . htmlspecialchars($label) . '</a></li>';
        }
        $html .= '</ul></div>';
    }
    return $html . '</div></nav>';
}

/**
 * A database timestamp as the rest of the site shows dates and times, or a dash when there isn't one.
 */
function adminTime(?string $timestamp): string
{
    return $timestamp !== null ? date('d/m/Y H:i', strtotime($timestamp)) : '–';
}

/**
 * The addresses, IPv4 and/or IPv6, or a dash when neither was saved.
 */
function adminIps(?string $ipv4, ?string $ipv6): string
{
    $ips = array_filter([$ipv4, $ipv6], fn (?string $ip): bool => $ip !== null && $ip !== '');
    return $ips !== [] ? implode(' / ', $ips) : '–';
}

/**
 * The SQL for whether a user is online, the same as their profile shows it (seen in the last HBHUB_SESSION_ONLINE_SECONDS).
 * Worked out by the database, so PHP's time zone doesn't matter. Select it AS isOnline for adminUserStatus().
 */
function adminUserOnlineSql(): string
{
    return 'COALESCE(userLastSeenTimestamp >= NOW() - INTERVAL ' . HBHUB_SESSION_ONLINE_SECONDS . ' SECOND, 0)';
}

/**
 * A user's status: Deleted, Banned, Ghost banned (assets/php/chat.php), Locked (too many wrong passwords), or else
 * Online or Offline like on their profile.
 *
 * @param array{userStatus: mixed, isLocked: mixed, isOnline: mixed, userGhostBannedTimestamp: ?string} $user
 */
function adminUserStatus(array $user): string
{
    return match (true) {
        $user['userStatus'] === null => 'Deleted',
        (int) $user['userStatus'] === HBHUB_SESSION_STATUS_BANNED => 'Banned',
        $user['userGhostBannedTimestamp'] !== null => 'Ghost banned',
        (bool) $user['isLocked'] => 'Locked',
        (bool) $user['isOnline'] => 'Online',
        default => 'Offline',
    };
}

/**
 * A chat's status: Active, Deleted (everyone left, or a group admin deleted it) or Deleted by a site admin.
 */
function adminChatStatus(int $chatStatus): string
{
    return match ($chatStatus) {
        HBHUB_CHAT_STATUS_ACTIVE => 'Active',
        HBHUB_CHAT_STATUS_DELETED_BY_SITE_ADMIN => 'Deleted by a site admin',
        default => 'Deleted',
    };
}

/**
 * A user's or chat's status as a badge: green while online or active, grey when offline, yellow when locked, purple
 * when ghost banned, red when
 * banned or deleted.
 */
function adminStatusHtml(string $status): string
{
    $class = match ($status) {
        'Online', 'Active' => ' is-on',
        'Offline' => '',
        'Locked' => ' admin-status-locked',
        'Ghost banned' => ' admin-status-ghost',
        default => ' admin-status-deleted',
    };
    return '<span class="settings-status' . $class . '">' . htmlspecialchars($status) . '</span>';
}

/**
 * What a user has on under "Help improve HB Hub" in their settings, as a coloured dot and a word: $level is
 * hbHubImproveLevel()'s. The dot has the same colour as its slice in the Overview's pie chart (admin.css), and
 * hovering says which switch is which.
 */
function adminImproveHtml(string $level): string
{
    return '<span class="admin-improve admin-improve-' . $level . '" title="Error reports: '
        . (in_array($level, ['all', 'errors'], true) ? 'on' : 'off') . ', anonymous usage statistics: '
        . (in_array($level, ['all', 'stats'], true) ? 'on' : 'off') . '">' . htmlspecialchars(ADMIN_IMPROVE_LEVELS[$level]) . '</span>';
}

/**
 * A small round picture for the lists, a user's or a chat's, or the first letter of the name when there isn't one.
 * With $queued, pictureQueue.js loads the picture instead, a couple at a time (data-queued-picture, see there), for the long
 * lists where every picture would otherwise be its own PHP request all at once. Without JS the <noscript> one loads.
 */
function adminAvatarHtml(?string $src, string $name, bool $queued = false): string
{
    if ($src === null) {
        return '<span class="admin-avatar" aria-hidden="true">' . htmlspecialchars(mb_strtoupper(mb_substr($name, 0, 1))) . '</span>';
    }
    $img = '<img src="' . htmlspecialchars($src) . '" alt="" loading="lazy">';
    return '<span class="admin-avatar" aria-hidden="true">' . ($queued
        ? '<img data-queued-picture="' . htmlspecialchars($src) . '" alt=""><noscript>' . $img . '</noscript>'
        : $img) . '</span>';
}

/**
 * The address of a chat's icon, which site admins can see for every chat (chat/icon.php), or null when it has none.
 */
function adminChatIconUrl(int $chatId, mixed $iconId): ?string
{
    return $iconId !== null ? '/chat/icon?chat=' . $chatId . '&v=' . (int) $iconId : null;
}

/**
 * The SQL for a chat's name as the admin panel shows it (the chat is c): its own name, otherwise its members' names.
 * With $exceptColumn, the member in that column is left out, for a list of that member's chats.
 */
function adminChatTitleSql(?string $exceptColumn = null): string
{
    return 'COALESCE(NULLIF(c.chatName, \'\'), (
            SELECT GROUP_CONCAT(ou.userName ORDER BY ou.userName SEPARATOR \', \')
            FROM `HBHub-ChatMembers` om JOIN `HBHub-Users` ou ON ou.userId = om.userId
            WHERE om.chatId = c.chatId' . ($exceptColumn !== null ? ' AND om.userId <> ' . $exceptColumn : '') . '
        ), ' . ($exceptColumn !== null ? '\'Nobody else\'' : '\'Nobody left\'') . ')';
}

/**
 * A message's text for a list of messages, as HTML: GIFs and attachments are named, not shown.
 * A ghost (sent while ghost banned, assets/php/chat.php) gets a badge, and an edit only its sender sees
 * (messageGhostContent) is shown below the text everyone else sees.
 * A message deleted more than HBHUB_CHAT_DELETED_KEEP_DAYS ago has no text left (chatDeletedMessagesSweep()), which
 * says so, unless it was only attachments.
 *
 * @param array{messageContent: ?string, attachmentCount: mixed, messageIsGhost: mixed, messageGhostContent: ?string, messageDeletedTimestamp?: ?string} $message
 */
function adminMessageHtml(array $message): string
{
    $ghostBadge = $message['messageIsGhost'] ? '<span class="settings-status admin-status-ghost" title="Sent while ghost banned">Only the sender sees this</span> ' : '';
    $content = $message['messageContent'];
    if ($content === null) {
        $attachments = (int) $message['attachmentCount'];
        if ($attachments === 0 && ($message['messageDeletedTimestamp'] ?? null) !== null) {
            return $ghostBadge . '<span class="admin-muted">Text removed ' . HBHUB_CHAT_DELETED_KEEP_DAYS . ' days after it was deleted</span>';
        }
        return $ghostBadge . '<span class="admin-muted">' . ($attachments > 0 ? hbHubChatAttachmentsLabel($attachments) : 'Empty') . '</span>';
    }
    if (preg_match('~^https://media\.giphy\.com/media/[A-Za-z0-9]{1,64}/giphy\.gif$~', $content) === 1) {
        return $ghostBadge . '<span class="admin-muted">GIF</span> <span class="admin-small">' . htmlspecialchars($content) . '</span>';
    }
    $html = $ghostBadge . nl2br(htmlspecialchars($content));
    if ($message['messageGhostContent'] !== null) {
        $html .= '<br><span class="settings-status admin-status-ghost" title="Edited while ghost banned">Edited, only the sender sees this</span> '
            . nl2br(htmlspecialchars($message['messageGhostContent']));
    }
    return $html;
}
