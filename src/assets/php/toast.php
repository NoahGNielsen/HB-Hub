<?php
require_once __DIR__ . '/icons.php';

// One-off notifications shown on the next page, e.g. after logging in.
// The cookie only holds a key, so it can't be used to show arbitrary text.

const HBHUB_TOAST_COOKIE = 'hbHubToast';
const HBHUB_TOASTS = [
    'login' => 'You are now logged in. Welcome back!',
    'passwordReset' => 'Your new password has been saved, and you are now logged in. Welcome back!', // after a site admin reset it (login.php)
    'onboarding' => 'Your account has been created. Welcome to HB Hub!',
    'settings' => 'Your settings have been saved.',
    // The status popup on your own profile (otherPages/profile.php)
    'statusSaved' => 'Your status has been saved.',
    'statusCleared' => 'Your status has been cleared.',
    'password' => 'Your password has been changed. Your other devices have been logged out.',
    'totpOn' => 'Two-factor login is now on.',
    'totpOff' => 'Two-factor login is now off.',
    // Log in with Discord (userMgmt/discord.php and the settings page)
    'onboardingDiscord' => 'Your account has been created and your Discord is linked. Welcome to HB Hub!',
    'discordLinked' => 'Your Discord account is now linked. You can log in with it from now on.',
    'discordUnlinked' => 'Your Discord account has been unlinked.',
    'discordTaken' => 'That Discord account is already linked to another HB Hub account.',
    'discordFailed' => 'Linking Discord didn\'t work. Please try again.',
    'blockPending' => 'Saved. Your block will change later, see the settings for when.',
    'logout' => 'You are now logged out.',
    'deviceLoggedOut' => 'That device has been logged out.',
    'logoutEverywhere' => 'You have been logged out on every device.',
    'lockedOut' => 'Too many wrong passwords or codes, so you have been logged out.',
    'accountDeleted' => 'Your account has been deleted. Goodbye!',
    'feedbackSent' => 'Thanks! Your feedback has been sent to the admins.',
    // Ore Mining Inc. reloads right after a crash report is sent (games/spaceOreMiner/crash.php)
    'minerCrashSent' => 'Thanks! The crash report was sent, so it can be looked into.',
    // The admin panel (admin/user.php, admin/chat.php, admin/banned.php, admin/feedback.php and admin/announcements.php)
    'adminSaved' => 'Saved.',
    'adminBanned' => 'The user has been banned.',
    'adminUnbanned' => 'The user has been unbanned.',
    'adminGhostBanned' => 'The user has been ghost banned. From now on, what they do in chats only shows to them.',
    'adminGhostUnbanned' => 'The ghost ban has been lifted.',
    'adminBlocked' => 'Gambling and Games are now blocked for the user, and they can\'t lift it themselves.',
    'adminBlockLifted' => 'The admin block has been lifted.',
    'adminPassword' => 'The password has been reset. They can now type their name on the login page and choose a new one, until the time under Login runs out.',
    'adminPasswordCancelled' => 'The password reset has been cancelled.',
    'adminTotpOff' => 'Two-factor login has been removed.',
    'adminLoggedOut' => 'The user has been logged out of every session.',
    'adminChipsAdded' => 'The chips have been added.',
    'adminChipsRemoved' => 'The chips have been taken away.',
    'adminMessageDeleted' => 'The message has been deleted.',
    'adminMessageUnpinned' => 'The message has been unpinned.',
    'adminMessagesDeleted' => 'All of the user\'s messages have been deleted.',
    'adminAttachmentDeleted' => 'The attachment has been deleted, and its tickets are free again.',
    'adminAttachmentsDeleted' => 'All of the user\'s attachments have been deleted, and their tickets are free again.',
    'adminTicketsAdded' => 'The tickets have been added.',
    'adminTicketsRevoked' => 'The tickets have been taken away.',
    'adminGamesReset' => 'Their progress has been reset.',
    'adminGamesNothing' => 'Nothing was reset: there was nothing saved.',
    'adminAccountDeleted' => 'The account has been deleted.',
    // A person's accounts at once (admin/person.php, or a switch on admin/user.php)
    'adminBannedAll' => 'The accounts have been banned.',
    'adminUnbannedAll' => 'The accounts have been unbanned.',
    'adminGhostBannedAll' => 'The accounts have been ghost banned. From now on, what they do in chats only shows to them.',
    'adminGhostUnbannedAll' => 'The accounts\' ghost bans have been lifted.',
    'adminBlockedAll' => 'Gambling and Games are now blocked for the accounts, and they can\'t lift it themselves.',
    'adminBlockLiftedAll' => 'The admin block has been lifted from the accounts.',
    'adminLoggedOutAll' => 'The accounts have been logged out of every session.',
    'adminAccountsDeleted' => 'The accounts have been deleted.',
    'adminNoAccounts' => 'Nothing was changed: tick at least one account it can change.',
    'adminMemberKicked' => 'The member has been kicked.',
    'adminChatDeleted' => 'The chat has been deleted.',
    'adminBannedPictureAdded' => 'The picture has been added to the banned pictures.',
    'adminBannedPictureRemoved' => 'The picture has been removed from the banned pictures.',
    'adminFeedbackSeen' => 'The feedback has been marked as seen.',
    'adminFeedbackDone' => 'The feedback has been marked as done.',
    'adminFeedbackNew' => 'The feedback has been marked as new.',
    'adminFeedbackDeleted' => 'The feedback has been deleted.',
    'adminFeedbackReplied' => 'The feedback has been marked as done, and your reply has been sent to them.',
    'adminFeedbackReplyMissing' => 'Nothing was sent: write a reply of at most 500 characters.',
    'adminAnnouncementSent' => 'The announcement has been sent to every user.',
    'adminAnnouncementTextMissing' => 'Nothing was sent: write a message of at most 500 characters.',
    'adminAnnouncementBadLink' => 'Nothing was sent: the link has to be a page on HB Hub, starting with /.',
    'adminAnnouncementTakenBack' => 'The announcement has been taken back.',
    'adminCrashDeleted' => 'The crash report has been deleted.',
    'adminCrashSeen' => 'The crash report has been marked as seen.',
    'adminCrashNew' => 'The crash report has been marked as new.',
    'adminWatchdogSeen' => 'The report has been marked as seen.',
    'adminWatchdogNew' => 'The report has been marked as new.',
    'adminWatchdogAllSeen' => 'Every report in the list has been marked as seen.',
    'adminOverviewAllSeen' => 'All new feedback, browser errors and crash reports have been marked as seen.',
    'adminWatchdogCleared' => 'The browser error reports have been cleared from the list. The numbers at the top still count them.',
];

/**
 * Shows the toast on the next page load. Call before any output, e.g. right before a redirect.
 */
function hbHubSetToast(string $key): void
{
    // Not httponly: toast.js removes it once shown. Expires on its own in case it never is.
    setcookie(HBHUB_TOAST_COOKIE, $key, [
        'expires' => time() + 60,
        'path' => '/',
        'secure' => true,
        'samesite' => 'Lax',
    ]);
}

function hbHubRenderToast(): void
{
    $message = HBHUB_TOASTS[$_COOKIE[HBHUB_TOAST_COOKIE] ?? ''] ?? null;
    if ($message === null) return;
    ?>
    <div class="card toast toast-success" role="status">
        <?= hbHubIcon('check', 'toast-icon') ?>
        <p class="toast-message"><?= htmlspecialchars($message) ?></p>
        <div class="toast-timer"></div>
    </div>
    <script src="/assets/js/toast.js?v=<?= filemtime(__DIR__ . '/../js/toast.js') ?>" defer></script>
    <?php
}
