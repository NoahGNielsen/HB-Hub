<?php
// The logged in user's profile picture opens the profile menu (Your profile and Settings). Without a picture it's the first letter of their name,
// and pages open to visitors (session.php's $hbHubUser is null) get a "Log in" link instead.
// With browser notifications or the message sound turned on in settings, every page also checks for new messages
// (notifications.js, with messageSound.js for the sound). Pages that set $navMessageSound to true before including this
// (the settings page, to play it when the box is ticked) get messageSound.js either way.
// The bell lists the logged in user's notifications (notificationBell.js), with the number of unread ones on it.
// Chat in the side bar has the number of chats with unread messages on it, kept up to date by chatUnread.js.
// Casino pages set $navCasinoChips (the user's chips) before including this, to show them in the top bar too,
// kept up to date by casino.js, and the 3-hour bonus pop-up in the bottom-right corner while it can be collected.
// Those four share one request (navUpdates.js, otherPages/navUpdates.php), so a page only sends one every 15 seconds.
// Tasks, a checklist in the top bar's corner between the chips and the bell, opens the 3-hour tasks in a panel below it
// like the bell's (hbHubTasksViewHtml(), loaded when it's opened), with a link to how they work in the help docs. It
// has the number of tasks ready to collect on it, and a ring around it that fills as the round's tasks do (gold once
// they're all collected), kept up to date by tasks.js from the same request. Only for those who can use the casino, as
// the tasks give chips.
// Site admins also get Admin in the side bar, the admin panel's lists of users and chats (admin/index.php), with the
// number of new feedback on it.
// Feedback, at the bottom of the side bar (at the end of the bottom bar on a phone), opens otherPages/feedback.php with
// the path of the page it was pressed on, so the feedback says where it came from and the user is sent back there.
require_once __DIR__ . '/casino/tasks.php';
require_once __DIR__ . '/chatUnread.php';
require_once __DIR__ . '/feedback.php';
require_once __DIR__ . '/notifications.php';
require_once __DIR__ . '/userAvatar.php';
require_once __DIR__ . '/userSettings.php';
$navUser = $hbHubUser ?? null;
$navDanish = ($headerLocale ?? null) === 'da_DK';
$navSettings = hbHubUserSettings($navUser['userSettings'] ?? null);
$navNotify = ($navSettings['notifications'] ?? false) === true;
$navSound = ($navSettings['notificationSound'] ?? false) === true;
$navNotifications = $navUser !== null && ($navNotify || $navSound);
$navMessageSound = $navNotifications || ($navUser !== null && ($navMessageSound ?? false) === true);
$navAvatarSrc = $navUser !== null
    ? hbHubAvatarUrl((int) $navUser['userId'], $navUser['userAvatarAttachmentId'] !== null ? (int) $navUser['userAvatarAttachmentId'] : null)
    : null;

$navIsAdmin = $navUser !== null && (int) $navUser['userRole'] === 2; // userRole in HBHub-Users, a site admin
$navUnread = 0;
$navUnreadChats = 0;
$navNewFeedback = 0;
$navTasks = null; // hbHubTasksSummary(), null when the user gets no tasks (Tasks is left out of the top bar then)
if ($navUser !== null) {
    try {
        $navUnread = hbHubUnreadNotificationCount(hbHubDatabase(), (int) $navUser['userId']);
        $navUnreadChats = hbHubUnreadChatCount(hbHubDatabase(), (int) $navUser['userId'], $navSettings);
        if ($navIsAdmin) {
            $navNewFeedback = (int) hbHubDatabase()->query('SELECT COUNT(*) FROM `HBHub-Feedback` WHERE ' . HBHUB_FEEDBACK_NEW_SQL)->fetchColumn();
        }
        // A page that has the tasks already (the casino home) doesn't count them again
        $navTasks = isset($tasksState)
            ? hbHubTasksSummaryOf($tasksState['tasks'], $tasksState['bonus']['collected'])
            : hbHubTasksSummary(hbHubDatabase(), $navUser);
    } catch (PDOException $e) {
        error_log('Nav panel: could not count notifications, unread chats, tasks or new feedback: ' . $e->getMessage()); // the page still works without the numbers
    }
}

$navCasinoChips ??= null;

// A count of unread things (null for none) is shown as a red number on the item's icon, 9+ above 9, and hidden while
// it's 0. Visitors, who aren't logged in, have no chats to count.
$navPath = (string) parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
$navSection = explode('/', trim($navPath, '/'))[0];
$navItems = [
    'chat'     => ['label' => 'Chat',     'icon' => 'chat.svg', 'count' => $navUser !== null ? $navUnreadChats : null],
    'casino'   => ['label' => 'Casino',   'icon' => 'dice.svg'],
    'games'    => ['label' => 'Games',    'icon' => 'gamepad.svg'],
];
if ($navIsAdmin) {
    $navItems['admin'] = ['label' => 'Admin', 'icon' => 'admin.svg', 'count' => $navNewFeedback, 'countWord' => 'new feedback'];
}

// On the feedback page itself the link keeps the page it came from
$navOnFeedback = rtrim($navPath, '/') === HBHUB_FEEDBACK_PAGE;
$navFeedbackFrom = hbHubFeedbackReturn($_SERVER['REQUEST_URI']);
$navFeedbackHref = $navOnFeedback
    ? $_SERVER['REQUEST_URI']
    : HBHUB_FEEDBACK_PAGE . ($navFeedbackFrom !== null ? '?from=' . rawurlencode($navFeedbackFrom) : '');
?>
<a class="skip-link" href="#main-content"><?= $navDanish ? 'Spring til indhold' : 'Skip to content' ?></a>
<header class="nav-top">
    <?php // Logged in users' logo goes to the chat (the frontpage would send them there anyway). On the chat itself a
    // double click goes to the frontpage instead (/?home, navBrand.js), as the redirect would otherwise make it unreachable. ?>
    <a class="nav-brand" href="<?= $navUser !== null ? '/chat/' : '/' ?>" aria-label="<?= $navUser !== null ? 'HB Hub, chat' : ($navDanish ? 'HB Hub, forside' : 'HB Hub, frontpage') ?>"<?=
        $navUser !== null && $navSection === 'chat' ? ' data-nav-brand-home="/?home"' : '' ?>>
        <span class="nav-brand-mark" aria-hidden="true">HB</span>
        <span class="nav-brand-name">Hub</span>
    </a>
    <div class="nav-top-actions">
        <?php if ($navCasinoChips !== null): ?>
            <a class="nav-chips" href="/casino/" title="Your chips">
                <img class="nav-chips-icon" src="/assets/images/icons/chip.svg" alt="">
                <span data-casino-chips="<?= (int) $navCasinoChips ?>"><?= number_format($navCasinoChips) ?></span>
                <span class="nav-visually-hidden">chips</span>
            </a>
        <?php endif; ?>
        <?php if ($navTasks !== null): ?>
            <div class="nav-tasks-menu" data-tasks-menu>
                <button type="button" class="btn btn-compact btn-icon btn-ghost nav-tasks<?= $navTasks['complete'] ? ' is-complete' : '' ?>" aria-expanded="false"
                        aria-controls="nav-tasks-panel" title="Tasks" data-tasks-toggle
                        aria-label="Tasks<?= $navTasks['ready'] > 0 ? ' (' . $navTasks['ready'] . ' ready to collect)' : '' ?>">
                    <?= hbHubTasksRingSvg($navTasks['progress'], 'nav-tasks-ring', 'data-nav-tasks-ring') ?>
                    <img class="nav-icon" src="/assets/images/icons/tasks.svg" alt="">
                    <span class="nav-bell-count" aria-hidden="true" data-nav-count="tasks"<?= $navTasks['ready'] === 0 ? ' hidden' : '' ?>><?=
                        $navTasks['ready'] > 9 ? '9+' : $navTasks['ready'] ?></span>
                </button>
                <div class="card card-flush nav-notifications-panel nav-tasks-panel" id="nav-tasks-panel" role="region" aria-label="Tasks" hidden data-tasks-panel>
                    <div class="nav-tasks-head">
                        <h2 class="nav-notifications-title">Tasks</h2>
                        <a class="nav-tasks-more" href="<?= HBHUB_TASKS_HELP ?>">How it works</a>
                    </div>
                    <?= hbHubTasksViewHtml(null) ?>
                </div>
            </div>
        <?php endif; ?>
        <?php if ($navUser !== null): ?>
            <div class="nav-notifications" data-notifications>
                <button type="button" class="btn btn-compact btn-icon btn-ghost nav-bell" aria-expanded="false" aria-controls="nav-notifications-panel"
                        aria-label="Notifications<?= $navUnread > 0 ? ' (' . $navUnread . ' new)' : '' ?>" title="Notifications" data-notifications-bell>
                    <img class="nav-icon" src="/assets/images/icons/<?= $navUnread > 0 ? 'bell-ring.svg' : 'bell.svg' ?>" alt="" data-notifications-icon>
                    <span class="nav-bell-count" aria-hidden="true" data-notifications-count<?= $navUnread === 0 ? ' hidden' : '' ?>><?= $navUnread > 9 ? '9+' : $navUnread ?></span>
                </button>
                <div class="card card-flush nav-notifications-panel" id="nav-notifications-panel" role="region" aria-label="Notifications" hidden data-notifications-panel>
                    <h2 class="nav-notifications-title">Notifications</h2>
                    <ul class="nav-notifications-list" data-notifications-list></ul>
                    <p class="nav-notifications-empty" data-notifications-empty>Loading…</p>
                </div>
            </div>
        <?php endif; ?>
        <?php if ($navUser === null): ?>
            <a class="nav-login" href="/login?return=<?= htmlspecialchars(rawurlencode($_SERVER['REQUEST_URI'] ?? '/')) ?>"><?= $navDanish ? 'Log ind' : 'Log in' ?></a>
        <?php else: ?>
            <button type="button" class="btn btn-compact btn-icon nav-profile" popovertarget="nav-profile-menu"
                    aria-label="<?= $navDanish ? 'Profilmenu' : 'Profile menu' ?>" title="<?= $navDanish ? 'Profilmenu' : 'Profile menu' ?>">
                <?php if ($navAvatarSrc !== null): ?>
                    <img class="nav-avatar" src="<?= htmlspecialchars($navAvatarSrc) ?>" alt="">
                <?php else: ?>
                    <span class="nav-avatar nav-avatar-initial" aria-hidden="true"><?= htmlspecialchars(mb_strtoupper(mb_substr($navUser['userName'], 0, 1))) ?></span>
                <?php endif; ?>
            </button>
            <nav id="nav-profile-menu" class="card nav-profile-menu" popover aria-label="<?= $navDanish ? 'Profilmenu' : 'Profile menu' ?>">
                <a class="btn btn-ghost" href="/profile"><?= $navDanish ? 'Din profil' : 'Your profile' ?></a>
                <a class="btn btn-ghost" href="/settings"><?= $navDanish ? 'Indstillinger' : 'Settings' ?></a>
            </nav>
        <?php endif; ?>
    </div>
</header>
<nav class="nav-side" aria-label="Main">
    <?php foreach ($navItems as $slug => $item): ?>
        <?php
        $navCount = $item['count'] ?? null;
        $navActive = $navSection === $slug;
        ?>
        <a class="nav-side-link<?= $navActive ? ' active' : '' ?>" href="/<?= $slug ?>/"<?= $navActive ? ' aria-current="page"' : '' ?><?=
            $navCount > 0 ? ' aria-label="' . $item['label'] . ' (' . $navCount . ' ' . ($item['countWord'] ?? 'unread') . ')"' : '' ?>>
            <span class="nav-side-icon">
                <img class="nav-icon" src="/assets/images/icons/<?= $item['icon'] ?>" alt="">
                <?php if ($navCount !== null): ?>
                    <span class="nav-side-count" aria-hidden="true" data-nav-count="<?= $slug ?>"<?=
                        $navCount === 0 ? ' hidden' : '' ?>><?= $navCount > 9 ? '9+' : $navCount ?></span>
                <?php endif; ?>
            </span>
            <span class="nav-side-label"><?= $item['label'] ?></span>
        </a>
    <?php endforeach; ?>
    <?php if ($navUser !== null): ?>
        <a class="nav-side-link nav-side-feedback<?= $navOnFeedback ? ' active' : '' ?>" href="<?= htmlspecialchars($navFeedbackHref) ?>"<?=
            $navOnFeedback ? ' aria-current="page"' : '' ?> title="Send feedback to the admins">
            <span class="nav-side-icon">
                <img class="nav-icon" src="/assets/images/icons/feedback.svg" alt="">
            </span>
            <span class="nav-side-label">Feedback</span>
        </a>
    <?php endif; ?>
</nav>
<?php if ($navUser !== null): ?>
    <script src="/assets/js/notificationBell.js?v=<?= filemtime(__DIR__ . '/../js/notificationBell.js') ?>" defer></script>
    <script src="/assets/js/chatUnread.js?v=<?= filemtime(__DIR__ . '/../js/chatUnread.js') ?>" defer></script>
<?php endif; ?>
<?php if ($navMessageSound): ?>
    <script src="/assets/js/messageSound.js?v=<?= filemtime(__DIR__ . '/../js/messageSound.js') ?>" defer></script>
<?php endif; ?>
<?php if ($navNotifications): ?>
    <script src="/assets/js/notifications.js?v=<?= filemtime(__DIR__ . '/../js/notifications.js') ?>" defer
            data-notify="<?= $navNotify ? '1' : '0' ?>" data-sound="<?= $navSound ? '1' : '0' ?>"></script>
<?php endif; ?>
<?php if ($navCasinoChips !== null && $navUser !== null):
    // The 3-hour bonus pop-up (wallet.php), in the bottom-right corner of every casino page. It starts hidden unless
    // the bonus can be collected right now; casino.js shows it whenever it becomes ready (counting down to it from
    // data-seconds and the nav polling's "wallet"), collects it, and hides it again.
    require_once __DIR__ . '/casino/wallet.php';
    $navCasinoBonus = hbHubCasinoBonusState(hbHubCasinoWallet(hbHubDatabase(), (int) $navUser['userId']), time());
    ?>
    <aside class="casino-bonus-pop" aria-label="3-hour bonus" data-casino-bonus
           data-ready="<?= $navCasinoBonus['ready'] ? '1' : '0' ?>" data-available="<?= $navCasinoBonus['available'] ? '1' : '0' ?>"
           data-seconds="<?= $navCasinoBonus['seconds'] ?>" data-amount="<?= $navCasinoBonus['amount'] ?>"<?= $navCasinoBonus['ready'] ? '' : ' hidden' ?>>
        <span class="casino-bonus-pop-badge" aria-hidden="true">
            <img class="casino-bonus-pop-icon" src="/assets/images/icons/chip.svg" alt="">
        </span>
        <div class="casino-bonus-pop-text">
            <p class="casino-bonus-pop-title">3-hour bonus ready</p>
            <p class="casino-bonus-pop-amount">
                +<span data-casino-bonus-amount><?= number_format($navCasinoBonus['amount']) ?></span>
                <span class="casino-bonus-pop-unit">chips</span>
            </p>
        </div>
        <button type="button" class="casino-bonus-pop-close" aria-label="Hide" title="Hide" data-casino-bonus-close><?= hbHubIcon('close') ?></button>
        <button type="button" class="casino-bonus-pop-claim" data-casino-bonus-claim>Collect</button>
        <p class="casino-bonus-pop-message" role="status" data-casino-bonus-message></p>
    </aside>
<?php endif; ?>
<?php if ($navTasks !== null): ?>
    <script src="/assets/js/tasks.js?v=<?= filemtime(__DIR__ . '/../js/tasks.js') ?>" defer></script>
<?php endif; ?>
<?php if ($navCasinoChips !== null): ?>
    <script src="/assets/js/casino.js?v=<?= filemtime(__DIR__ . '/../js/casino.js') ?>" defer></script>
<?php endif; ?>
<?php if ($navUser !== null): ?>
    <script src="/assets/js/navUpdates.js?v=<?= filemtime(__DIR__ . '/../js/navUpdates.js') ?>" defer></script>
<?php endif; ?>
<?php if ($navUser !== null && $navSection === 'chat'): ?>
    <script src="/assets/js/navBrand.js?v=<?= filemtime(__DIR__ . '/../js/navBrand.js') ?>" defer></script>
<?php endif; ?>
