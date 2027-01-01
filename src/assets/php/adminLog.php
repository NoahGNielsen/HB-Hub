<?php
// The admin log: everything site admins do in the admin panel goes in HBHub-AdminLog, so there's a record of who did
// what to whom. That includes just opening a user's or a chat's admin panel (admin/user.php, admin/chat.php), since
// that shows all their messages and personal info, and downloading a user's data. Changes are logged by the admin
// pages right after they've been made (adminLog()), opening one with adminLogView().
// The two things in it no admin did are the automatic ban for uploading a banned profile picture ('user.autoban', by
// bannedAvatars.php) and the automatic ghost ban of a new account made or used in the same browser as a ghost-banned
// one ('user.autoGhostBan', by loginLimit.php). They have no admin (adminLogByUserId NULL), and are in the log so admins
// can see every ban in one place.
// The log is read under Admin log in the admin panel's side menu (admin/log.php). Nobody can change or delete it from
// the site; rows older than ADMIN_LOG_KEEP_DAYS are removed by the nightly clean-up (cron/nightly.php, adminLogSweep()).
//
// A row is: the admin (adminLogByUserId), what they did (adminLogAction, one of ADMIN_LOG_ACTIONS), the user and/or
// chat it was about, a few details as JSON (adminLogData, like {"amount": -500} for chips) and why (adminLogReason).
// Never a password, a name or a message's text: those are on the user's or chat's own page, and go away with them.
// What was done to all of a person's accounts at once (admin/person.php, adminAccounts.php) is one row per account,
// each with {"personOf": userId}, the account the admin started from.
//
// The reason: before any form in the admin panel is sent, admin.js opens a popup where the admin can type why, and
// sends it along as the form's `reason` field. adminLog() picks it up from there by itself (adminLogReason()), so the
// pages don't have to pass it on. It's optional, and without JS there's no popup, so it can be empty (NULL).

const ADMIN_LOG_KEEP_DAYS = 365;
const ADMIN_LOG_VIEW_MINUTES = 10; // opening the same user or chat again within this many minutes isn't logged again
const ADMIN_LOG_REASON_MAX = 500; // characters, adminLogReason is a varchar(500)

// What each action says on the log page: {user} and {chat} become links to them, the rest is filled in from
// adminLogData by admin/log.php (adminLogText()). Kept here so every action that can be logged is in one place.
const ADMIN_LOG_ACTIONS = [
    'user.view' => 'Opened {user}\'s admin panel',
    'user.export' => 'Downloaded all of {user}\'s data',
    'user.ban' => 'Banned {user}',
    'user.unban' => 'Unbanned {user}',
    'user.autoban' => '{user} was banned automatically for uploading a banned picture', // no admin, see the top
    'user.ghostBan' => 'Ghost banned {user}',
    'user.ghostUnban' => 'Lifted {user}\'s ghost ban',
    'user.autoGhostBan' => '{user} was ghost banned automatically for using a browser a ghost-banned account uses', // no admin, see the top
    'user.name' => 'Changed {user}\'s name',
    'user.bio' => 'Changed {user}\'s bio',
    'user.avatar' => 'Removed {user}\'s profile picture',
    'user.avatarBan' => 'Removed and banned {user}\'s profile picture',
    'user.banner' => 'Removed {user}\'s banner picture',
    'user.bannerBan' => 'Removed and banned {user}\'s banner picture',
    'user.bannerGif' => 'Removed {user}\'s GIF banner',
    'user.status' => 'Changed {user}\'s status',
    'user.visibility' => 'Changed who can see {user}\'s profile',
    'user.gameTester' => 'Gave {user} the Game tester badge',
    'user.gameTesterRemove' => 'Took the Game tester badge from {user}',
    'user.block' => 'Changed {user}\'s gambling block',
    'user.blockAdmin' => 'Blocked Gambling and Games for {user} (they can\'t lift it)',
    'user.blockAdminLift' => 'Lifted the admin block on Gambling and Games for {user}',
    'user.password' => 'Reset {user}\'s password', // since December 2026: opened the window to choose a new one on the login page (passwordReset.php)
    'user.passwordCancel' => 'Cancelled the password reset for {user}',
    'user.totp' => 'Removed two-factor login from {user}\'s account',
    'user.logout' => 'Logged {user} out everywhere',
    'user.chips' => 'Changed {user}\'s chips',
    'user.messages' => 'Deleted all of {user}\'s messages',
    'user.attachment' => 'Deleted an attachment from {user}',
    'user.attachments' => 'Deleted all of {user}\'s attachments',
    'user.tickets' => 'Changed {user}\'s attachment tickets',
    'user.games' => 'Reset {user}\'s progress in games',
    'user.farmSkip' => 'Moved {user} forward in Growth out of hand',
    'farm.chatDelete' => 'Deleted a message from {user} in Growth out of hand\'s chat',
    'user.delete' => 'Deleted {user}\'s account',
    'person.view' => 'Opened the person page of {user} (every account used in the same browsers)',
    'message.delete' => 'Deleted a message from {user} in {chat}',
    'message.unpin' => 'Unpinned a message from {user} in {chat}',
    'chat.view' => 'Opened the admin panel of {chat}',
    'chat.rename' => 'Renamed {chat}',
    'chat.icon' => 'Removed the icon of {chat}',
    'chat.background' => 'Changed the background of {chat}',
    'chat.kick' => 'Kicked {user} from {chat}',
    'chat.delete' => 'Deleted {chat}',
    'feedback.seen' => 'Marked feedback as seen',
    'feedback.done' => 'Marked feedback as done',
    'feedback.new' => 'Marked feedback as new',
    'feedback.delete' => 'Deleted feedback',
    'feedback.reply' => 'Replied to feedback and marked it as done',
    'feedback.start' => 'Put {user} on feedback',
    'feedback.stop' => 'Took feedback out of progress',
    'feedback.move' => 'Moved feedback to another folder',
    'feedback.folderNew' => 'Made a feedback folder',
    'feedback.folderRename' => 'Renamed a feedback folder',
    'feedback.folderMove' => 'Moved a feedback folder',
    'feedback.folderDelete' => 'Deleted a feedback folder',
    'announcement.send' => 'Sent an announcement to every user',
    'announcement.takeBack' => 'Took back an announcement from every user',
    'crash.seen' => 'Marked an Ore Mining Inc. crash report as seen',
    'crash.new' => 'Marked an Ore Mining Inc. crash report as new',
    'crash.delete' => 'Deleted an Ore Mining Inc. crash report',
    'watchdog.seen' => 'Marked a browser error report as seen',
    'watchdog.new' => 'Marked a browser error report as new',
    'watchdog.seenAll' => 'Marked every browser error report as seen',
    'watchdog.clear' => 'Cleared the browser error reports',
    'overview.seenAll' => 'Marked all new feedback, browser errors and crash reports as seen',
    'engine.costs' => 'Changed the costs of the Ore Mining Inc. Project Starbound stages',
    'banned.add' => 'Added a banned picture',
    'banned.remove' => 'Removed a banned picture',
];

/**
 * The reason the admin typed in admin.js's popup before sending the form (the `reason` field), trimmed and cut to
 * ADMIN_LOG_REASON_MAX characters, or null when there's none.
 */
function adminLogReason(): ?string
{
    $reason = $_SERVER['REQUEST_METHOD'] === 'POST' && is_string($_POST['reason'] ?? null)
        ? trim(str_replace("\r\n", "\n", $_POST['reason'])) : '';
    $reason = mb_substr(mb_scrub($reason, 'UTF-8'), 0, ADMIN_LOG_REASON_MAX);
    return $reason !== '' ? $reason : null;
}

/**
 * Writes one row of the log.
 */
function adminLogWrite(PDO $db, ?int $adminId, string $action, ?int $userId, ?int $chatId, ?array $data, ?string $reason): void
{
    $db->prepare('INSERT INTO `HBHub-AdminLog` (adminLogByUserId, adminLogAction, adminLogUserId, adminLogChatId, adminLogData, adminLogReason)
        VALUES (?, ?, ?, ?, ?, ?)')
        ->execute([$adminId, $action, $userId, $chatId, $data !== null ? json_encode($data) : null, $reason]);
}

/**
 * Logs that the admin did $action (a key of ADMIN_LOG_ACTIONS), about $userId and/or $chatId, with $data as details
 * and the reason they gave in the popup (adminLogReason()).
 * $adminId is null for what the site did by itself ('user.autoban', 'user.autoGhostBan'), which never has a reason: that request is the
 * user's own, so a `reason` in it would be theirs.
 */
function adminLog(PDO $db, ?int $adminId, string $action, ?int $userId = null, ?int $chatId = null, ?array $data = null): void
{
    adminLogWrite($db, $adminId, $action, $userId, $chatId, $data, $adminId !== null ? adminLogReason() : null);
}

/**
 * Logs that the admin opened a user's or chat's admin panel ('user.view' or 'chat.view'), unless they already did in
 * the last ADMIN_LOG_VIEW_MINUTES. That keeps reloads, the page coming back after each change and going through the
 * pages of messages from filling the log, while every visit still shows up.
 */
function adminLogView(PDO $db, int $adminId, string $action, ?int $userId, ?int $chatId): void
{
    $statement = $db->prepare('SELECT 1 FROM `HBHub-AdminLog`
        WHERE adminLogByUserId = ? AND adminLogTimestamp > NOW() - INTERVAL ' . ADMIN_LOG_VIEW_MINUTES . ' MINUTE
            AND adminLogAction = ? AND adminLogUserId <=> ? AND adminLogChatId <=> ?
        LIMIT 1');
    $statement->execute([$adminId, $action, $userId, $chatId]);
    if ($statement->fetchColumn() === false) {
        adminLogWrite($db, $adminId, $action, $userId, $chatId, null, null); // just looking, so no reason (also after a form that failed)
    }
}

/**
 * Removes the rows older than ADMIN_LOG_KEEP_DAYS, for the nightly clean-up. Returns how many went.
 */
function adminLogSweep(PDO $db): int
{
    return $db->exec('DELETE FROM `HBHub-AdminLog` WHERE adminLogTimestamp < NOW() - INTERVAL ' . ADMIN_LOG_KEEP_DAYS . ' DAY');
}
