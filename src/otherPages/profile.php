<?php
// Profile page: /profile?user=id shows that user, without ?user= it shows the logged in user.
// Banned users don't have a profile (the same as in the chat's user search).
// Open to everyone, so search engines can find it, unless the user's Profile visibility says otherwise
// (hbHubProfileVisibility() in assets/php/userSettings.php): "Blocked from search engines" adds a noindex, and "Require
// login" sends visitors straight to the login page. Visitors who aren't logged in ($profileIsVisitor) get it in Danish,
// like every public page, under the frontpage's top bar (homeNav.php), and never see the class, the Discord username or
// whether they're online. Deleted accounts have nothing to show, so for visitors they're a 404.
// Visitors also get a line under the card about what HB Hub is and that it's for students at HANSENBERG, and the
// description and structured data say the same, so the profiles can be found by searching for the school. It's always
// about the site, never about where the person goes to school, and says that the school isn't behind it.
// A ghost-banned user's profile looks the same as always, but gets the noindex too, whatever they chose
// (hbHubProfileIsSearchable()). Don't write why anywhere in the page, as they aren't told about the ghost ban.
// Search engines are told that what's on it is made by the user: the ProfilePage structured data says whose name, bio and
// picture it is, and every link to something they made has rel="noopener nofollow ugc me" (HBHUB_PROFILE_LINK_REL).
// The public ones are listed in /sitemap-profiles.xml (otherPages/sitemapProfiles.php).
// A card with the banner along the top (a picture, a GIF, or the colors they picked: assets/php/profile.php), the profile
// picture over its bottom edge with a dot for online (hover it for how long they've been offline), their status next to
// it, and on the right a Message button (someone else) or the settings cog (your own). Under it the name, badges
// (Site admin, Game tester if a site admin gave it to them, class, education, Engine Crew for giving parts to Ore Mining
// Inc.'s Cosmic Engine once its Crew Deck is built, and their linked Discord username unless they turned it off:
// assets/php/discord.php), the bio and when they joined. Everything on it is changed in settings (otherPages/settings.php).
// On your own profile the status can be clicked to change it in a popup (or, without a status, a greyed out "Click here
// to add a status!" only you see). The popup is a form POSTed back here with action=status (and clear=1 for Clear
// status), which saves only the status and comes back with a toast. Without JS the status links to settings instead.
// profile.js paints the banner's colors, as the content security policy doesn't allow style attributes, and opens the
// popup; statusForm.js adds its emoji row. Clicking the profile picture or the banner picture shows it big in a popup. jxlImages.js draws a banner picture for browsers that can't show JPEG XL.
$hbHubSessionOptional = true;
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/session.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/userAvatar.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/userSettings.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/schoolClass.php'; // "2.X", "Graduate (X)" or "Not HTX"
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/profile.php'; // banner, status, and the education and Game tester badges
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/spaceOreMiner/miner.php'; // the Engine badges and weekly medals (engine.php)
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/discord.php'; // the Discord badge
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/legalUpdated.php'; // only for hbHubLegalDanishDate()

const PROFILE_ROLE_ADMIN = 2; // userRole in HBHub-Users
const PROFILE_SITE = 'https://hbhub.noahgajnielsen.dk'; // the structured data needs whole addresses

// Your own profile and saving your status need a login
$profileIsVisitor = $hbHubUser === null;
if ($profileIsVisitor && ($_SERVER['REQUEST_METHOD'] === 'POST' || !isset($_GET['user']))) {
    hbHubSendToLogin();
}

/**
 * The text in the page's language: Danish for visitors, English for everyone logged in.
 */
function profileText(string $english, string $danish): string
{
    return $GLOBALS['profileIsVisitor'] ? $danish : $english;
}

// Saving your status from the popup. A wrong one shows your profile again with the popup open and the error in it.
$profileStatusError = null;
$profileStatusForm = null; // what was typed in, when it's shown again: [emoji, text, clearAfter]
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (($_POST['action'] ?? null) !== 'status') {
        http_response_code(400);
        exit;
    }
    $statement = hbHubDatabase()->prepare('SELECT userSettings FROM `HBHub-Users` WHERE userId = ?');
    $statement->execute([(int) $hbHubUser['userId']]);
    $currentStatus = hbHubProfileStatus(hbHubUserSettings($statement->fetchColumn() ?: null));

    $postValue = static fn (string $key): string => is_string($_POST[$key] ?? null) ? trim(str_replace("\r\n", "\n", $_POST[$key])) : '';
    $isClear = ($_POST['clear'] ?? null) === '1';
    $statusToSave = $isClear
        ? ['emoji' => '', 'text' => '', 'expires' => null]
        : hbHubProfileStatusFromForm($postValue('statusEmoji'), $postValue('statusText'), $postValue('statusClearAfter'), $currentStatus);

    if (is_string($statusToSave)) {
        $profileStatusError = $statusToSave;
        $profileStatusForm = [$postValue('statusEmoji'), $postValue('statusText'), $postValue('statusClearAfter')];
    } else {
        hbHubProfileSaveStatus(hbHubDatabase(), (int) $hbHubUser['userId'], $statusToSave);
        require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/toast.php';
        hbHubSetToast(hbHubProfileHasStatus($statusToSave) ? 'statusSaved' : 'statusCleared');
        header('Location: /profile', true, 303);
        exit;
    }
}

// Only your own profile can be POSTed to, so a status error always shows yours
$profileUserId = $profileStatusError === null ? ($_GET['user'] ?? (string) $hbHubUser['userId']) : (string) $hbHubUser['userId'];
if (!is_string($profileUserId) || !ctype_digit($profileUserId) || strlen($profileUserId) > 10) {
    require $_SERVER['DOCUMENT_ROOT'] . '/assets/php/statusCodesPages/404.php';
    exit;
}

// The elapsed times are worked out by the database, so PHP's time zone doesn't matter
$statement = hbHubDatabase()->prepare('SELECT u.userId, u.userName, u.userDescription, u.userSettings, u.userAvatarAttachmentId,
        u.userRole, u.userStatus, u.userGhostBannedTimestamp, u.userCreatedTimestamp, u.userProfileChangedTimestamp, u.userDiscordName, ' . hbHubProfileBannerIdSql('u') . ' AS bannerId,
        GREATEST(TIMESTAMPDIFF(SECOND, u.userCreatedTimestamp, NOW()), 0) AS memberSeconds,
        GREATEST(TIMESTAMPDIFF(SECOND, u.userLastSeenTimestamp, NOW()), 0) AS lastSeenSeconds
    FROM `HBHub-Users` u WHERE u.userId = ? AND (u.userStatus IS NULL OR u.userStatus <> ?)');
$statement->execute([(int) $profileUserId, HBHUB_SESSION_STATUS_BANNED]);
$profile = $statement->fetch();
if ($profile === false || ($profileIsVisitor && $profile['userStatus'] === null)) {
    require $_SERVER['DOCUMENT_ROOT'] . '/assets/php/statusCodesPages/404.php';
    exit;
}

// Same shape as database/defaultUserSettings.json
$profileSettings = hbHubUserSettings($profile['userSettings']);
$profileVisibility = hbHubProfileVisibility($profileSettings);
if ($profileIsVisitor && $profileVisibility === 'login') {
    hbHubSendToLogin();
}

$profileIsOwn = !$profileIsVisitor && (int) $profile['userId'] === (int) $hbHubUser['userId'];
$profileIsAdmin = (int) $profile['userRole'] === PROFILE_ROLE_ADMIN;
$profileIsOnline = (int) $profile['lastSeenSeconds'] <= HBHUB_SESSION_ONLINE_SECONDS;
// The online dot's tooltip
$profilePresence = $profileIsOnline ? 'Online' : 'Offline for ' . hbHubProfileTimeSpan((int) $profile['lastSeenSeconds']);
// A deleted account (userStatus NULL) and the system account that makes class chats can't be messaged
$profileCanMessage = !$profileIsVisitor && !$profileIsOwn && $profile['userStatus'] !== null && (int) $profile['userId'] !== HBHUB_SYSTEM_USER_ID;

$profileClass = !$profileIsVisitor ? hbHubClassOf($profileSettings) : null;
$profileEducation = hbHubProfileEducation($profileSettings);
$profileIsGameTester = hbHubProfileIsGameTester($profileSettings); // given in the admin panel (admin/user.php)
// Their linked Discord account's username, null when none is linked or they hid it in settings, and for visitors
$profileDiscord = !$profileIsVisitor && $profile['userDiscordName'] !== null && hbHubDiscordShowsOnProfile($profileSettings) ? $profile['userDiscordName'] : null;
$profileStatus = hbHubProfileStatus($profileSettings);
$profileHasStatus = hbHubProfileHasStatus($profileStatus);
// The popup's fields: what was typed in after an error, otherwise the status you have now
[$profileStatusEmoji, $profileStatusText, $profileStatusClearAfter] = $profileStatusForm ?? [$profileStatus['emoji'], $profileStatus['text'], null];
$profileGradient = hbHubProfileBannerGradient($profileSettings);
// Ore Mining Inc.: a badge for each Engine they helped build and each last stage they helped fill, and their weekly
// Anomaly medals once the Starforge gives them out (1st to 3rd: the highest Anomaly level, then the fastest at it), and
// the highest Anomaly level they've finished, from level 2 on
$profileEngineBadges = hbHubMinerEngineBadges(hbHubDatabase(), (int) $profile['userId']);
$profileMedals = hbHubMinerWeeklyMedals(hbHubDatabase(), (int) $profile['userId']);
$profileAnomalyLevel = hbHubMinerAnomalyTopLevel(hbHubDatabase(), (int) $profile['userId']);
// Place => [name, place in the tooltip, name in Danish]
const PROFILE_MEDALS = [1 => ['Gold', '1st', 'Guld'], 2 => ['Silver', '2nd', 'Sølv'], 3 => ['Bronze', '3rd', 'Bronze']];

$profileAvatarSrc = hbHubAvatarUrl((int) $profile['userId'], $profile['userAvatarAttachmentId'] !== null ? (int) $profile['userAvatarAttachmentId'] : null);
$profileBannerSrc = $profile['bannerId'] !== null ? hbHubProfileBannerUrl((int) $profile['userId'], (int) $profile['bannerId']) : null;
// A GIF banner, straight from Giphy (only when there's no banner picture, which wins)
$profileBannerGif = $profileBannerSrc === null ? hbHubProfileBannerGif($profileSettings) : null;
$profileJxlWorker = '/assets/js/chatJxlWorker.js?v=' . filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/js/chatJxlWorker.js');
// Opened from a leaderboard (?from=, see hbHubProfileUrl()): a link back to it over the card. Visitors can't open those.
$profileBack = !$profileIsVisitor ? hbHubProfileBackLink($_GET['from'] ?? null) : null;

// What search engines and link previews get
$profileBio = trim($profile['userDescription'] ?? '');
// Goes after a bio, which is cut off so there's always room for it in the 160 characters
$profileDescriptionEnd = profileText('', ' · HB Hub er lavet af og for elever på HANSENBERG i Kolding.');
$profileDescription = $profileBio !== ''
    ? mb_strimwidth($profile['userName'] . profileText(' on HB Hub: ', ' på HB Hub: ') . preg_replace('/\s+/u', ' ', $profileBio),
        0, 160 - mb_strwidth($profileDescriptionEnd, 'UTF-8'), '…', 'UTF-8') . $profileDescriptionEnd
    : profileText('The profile of ' . $profile['userName'] . ' on HB Hub.', 'Se profilen for ' . $profile['userName']
        . ' på HB Hub, chat- og spilsiden lavet af og for elever på HANSENBERG Tekniske Gymnasium (HTX) i Kolding.');
$profileCanonicalUrl = PROFILE_SITE . hbHubProfileUrl((int) $profile['userId']);
// Google wants a time and a time zone in the structured data's dates, not only the day. Visitors shouldn't see exactly
// when someone was on the site, so it's always midnight (Danish time) on that day.
$profileIsoDay = static fn (string $timestamp): string
    => (new DateTimeImmutable(substr($timestamp, 0, 10), new DateTimeZone('Europe/Copenhagen')))->format(DATE_ATOM);
// https://developers.google.com/search/docs/appearance/structured-data/profile-page
$profileStructuredData = json_encode([
    '@context' => 'https://schema.org',
    '@type' => 'ProfilePage',
    'url' => $profileCanonicalUrl,
    'dateCreated' => $profileIsoDay($profile['userCreatedTimestamp']),
    'dateModified' => $profileIsoDay($profile['userProfileChangedTimestamp'] ?? $profile['userCreatedTimestamp']),
    'mainEntity' => [
        '@type' => 'Person',
        'name' => $profile['userName'],
        'identifier' => (string) (int) $profile['userId'],
        'url' => $profileCanonicalUrl,
    ] + ($profileBio !== '' ? ['description' => $profileBio] : [])
        + ($profileAvatarSrc !== null ? ['image' => PROFILE_SITE . $profileAvatarSrc] : []),
    // The site the profile is on, and the school that site is about (the same as on the frontpage)
    'isPartOf' => [
        '@type' => 'WebSite',
        'name' => 'HB Hub',
        'url' => PROFILE_SITE . '/',
        'about' => ['@type' => 'HighSchool', 'name' => 'HANSENBERG', 'alternateName' => 'HANSENBERG Tekniske Gymnasium', 'url' => 'https://www.hansenberg.dk/'],
    ],
], JSON_HEX_TAG | JSON_HEX_AMP | JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);

// For header.php: the address without ?from=, and Danish under the frontpage's top bar for visitors
$headerCanonicalQuery = 'user=' . (int) $profile['userId'];
$headerOgType = 'profile';
if ($profileIsVisitor) {
    $headerHomeNav = true;
    $headerLocale = 'da_DK';
}
?>
<!DOCTYPE html>
<html lang="<?= profileText('en', 'da') ?>"<?= $profileIsVisitor ? ' class="home"' : '' ?>>
<head>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/header.php'; ?>
    <?php if ($profileIsVisitor): ?>
        <link rel="stylesheet" href="/assets/css/homepage.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/homepage.css') ?>">
    <?php endif; ?>
    <link rel="stylesheet" href="/assets/css/profile.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/profile.css') ?>">
    <script src="/assets/js/profile.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/js/profile.js') ?>" defer></script>
    <?php if ($profileIsOwn): ?>
        <script src="/assets/js/statusForm.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/js/statusForm.js') ?>" defer></script>
    <?php endif; ?>
    <?php if ($profileBannerSrc !== null): ?>
        <script src="/assets/js/jxlImages.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/js/jxlImages.js') ?>" defer></script>
    <?php endif; ?>
    <title><?= htmlspecialchars($profile['userName']) ?><?= profileText('', ' - Profil') ?> - HB Hub</title>
    <meta name="description" content="<?= htmlspecialchars(mb_strimwidth($profileDescription, 0, 160, '…', 'UTF-8')) ?>">
    <?php if (!hbHubProfileIsSearchable($profile)): ?>
        <!-- Blocked from search engines, or only for logged in users -->
        <meta name="robots" content="noindex">
    <?php else: ?>
        <!-- A data block, which browsers never run, so the CSP's ban on inline scripts doesn't touch it -->
        <script type="application/ld+json"><?= $profileStructuredData ?></script>
    <?php endif; ?>
</head>
<body<?= $profileIsVisitor ? ' class="home-body"' : '' ?>>
    <?php
    if ($profileIsVisitor) {
        $homeNavSectionBase = '/';
        include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/homeNav.php';
    } else {
        include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/navPanel.php';
    }
    ?>
    <main class="profile" id="main-content" tabindex="-1">
        <?php if ($profileBack !== null): ?>
            <a class="profile-back" href="<?= htmlspecialchars($profileBack[0]) ?>"><?= hbHubIcon('arrow-left') ?> Back to <?= htmlspecialchars($profileBack[1]) ?></a>
        <?php endif; ?>
        <article class="card card-flush" aria-labelledby="profile-name">
            <!-- The banner: a picture, a GIF from Giphy, or the colors they picked as "#a1b2c3 #d4e5f6 90" (profile.js
                 paints them). Without any, the site's own colors from profile.css. -->
            <div class="profile-banner"<?= $profileBannerSrc === null && $profileBannerGif === null && $profileGradient !== null ? ' data-profile-gradient="' . htmlspecialchars(implode(' ', $profileGradient)) . '"' : '' ?>>
                <?php if ($profileBannerGif !== null): ?>
                    <img class="profile-banner-picture" src="<?= htmlspecialchars(hbHubProfileBannerGifUrl($profileBannerGif)) ?>" alt="">
                <?php endif; ?>
                <?php if ($profileBannerSrc !== null): ?>
                    <!-- Clicking it shows it big in the picture viewer (profile.js); without JS the link opens the file -->
                    <a class="profile-view-link profile-banner-link" href="<?= htmlspecialchars($profileBannerSrc) ?>" rel="<?= HBHUB_PROFILE_LINK_REL ?>"
                       aria-label="<?= htmlspecialchars(profileText('View ' . $profile['userName'] . '\'s banner', 'Vis banneret for ' . $profile['userName'])) ?>" data-profile-view>
                        <img class="profile-banner-picture" src="<?= htmlspecialchars($profileBannerSrc) ?>" alt="" data-jxl data-jxl-worker="<?= htmlspecialchars($profileJxlWorker) ?>">
                    </a>
                <?php endif; ?>
            </div>

            <div class="profile-body">
                <div class="profile-top">
                    <div class="profile-avatar-wrap">
                        <?php if ($profileAvatarSrc !== null): ?>
                            <!-- Like the banner: clicking it shows it big -->
                            <a class="profile-view-link profile-avatar-link" href="<?= htmlspecialchars($profileAvatarSrc) ?>" rel="<?= HBHUB_PROFILE_LINK_REL ?>"
                               aria-label="<?= htmlspecialchars(profileText('View ' . $profile['userName'] . '\'s profile picture', 'Vis profilbilledet af ' . $profile['userName'])) ?>" data-profile-view>
                                <img class="profile-avatar" src="<?= htmlspecialchars($profileAvatarSrc) ?>" alt="<?= profileText('Profile picture of', 'Profilbillede af') ?> <?= htmlspecialchars($profile['userName']) ?>">
                            </a>
                        <?php else: ?>
                            <span class="profile-avatar profile-avatar-initial" aria-hidden="true"><?= htmlspecialchars(mb_strtoupper(mb_substr($profile['userName'], 0, 1))) ?></span>
                        <?php endif; ?>
                        <?php if (!$profileIsVisitor): ?>
                            <!-- Hovering (or tapping, as it can take focus) shows "Online" or "Offline for 5 hours" over it,
                                 from data-tooltip in profile.css -->
                            <span class="profile-status-dot<?= $profileIsOnline ? ' is-online' : '' ?>" tabindex="0" role="img" aria-label="<?= $profilePresence ?>" data-tooltip="<?= $profilePresence ?>"></span>
                        <?php endif; ?>
                    </div>

                    <?php if ($profileIsOwn): ?>
                        <!-- Your own status, or a greyed out one to add one. profile.js opens the popup from it; without JS it's
                             a link to the status in settings. -->
                        <a class="profile-status is-own<?= $profileHasStatus ? '' : ' is-placeholder' ?>" href="/settings#status"
                           aria-label="<?= $profileHasStatus ? 'Change your status' : 'Add a status' ?>" data-status-open>
                            <?php if ($profileHasStatus): ?>
                                <?php if ($profileStatus['emoji'] !== ''): ?>
                                    <span class="profile-status-emoji"><?= htmlspecialchars($profileStatus['emoji']) ?></span>
                                <?php endif; ?>
                                <?php if ($profileStatus['text'] !== ''): ?>
                                    <span class="profile-status-text"><?= htmlspecialchars($profileStatus['text']) ?></span>
                                <?php endif; ?>
                            <?php else: ?>
                                <span class="profile-status-text">Click here to add a status!</span>
                            <?php endif; ?>
                        </a>
                    <?php elseif ($profileHasStatus): ?>
                        <!-- Their status, in a bubble pointing at the picture. Addresses in it are links, like in the bio; not in
                             your own, as that whole bubble is a link already. -->
                        <p class="profile-status">
                            <?php if ($profileStatus['emoji'] !== ''): ?>
                                <span class="profile-status-emoji"><?= htmlspecialchars($profileStatus['emoji']) ?></span>
                            <?php endif; ?>
                            <?php if ($profileStatus['text'] !== ''): ?>
                                <span class="profile-status-text"><?= hbHubProfileTextHtml($profileStatus['text']) ?></span>
                            <?php endif; ?>
                        </p>
                    <?php endif; ?>

                    <div class="profile-actions">
                        <?php if (!$profileIsVisitor && (int) $hbHubUser['userRole'] === PROFILE_ROLE_ADMIN && !$profileIsOwn): ?>
                            <a class="btn btn-pill btn-secondary" href="/admin/user?user=<?= (int) $profile['userId'] ?>">Admin panel</a>
                        <?php endif; ?>
                        <?php if ($profileCanMessage): ?>
                            <!-- Starts a DM with them, or opens the one there is (chat/index.php, like New chat) -->
                            <form action="/chat/" method="post">
                                <input type="hidden" name="action" value="create">
                                <input type="hidden" name="users[]" value="<?= (int) $profile['userId'] ?>">
                                <button type="submit" class="btn btn-pill btn-primary">
                                    <img src="/assets/images/icons/chat.svg" alt="">
                                    Message
                                </button>
                            </form>
                        <?php endif; ?>
                        <?php if ($profileIsOwn): ?>
                            <!-- The same icon as next to your name in the chat -->
                            <a class="profile-settings" href="/settings#profile" aria-label="Settings" title="Settings">
                                <img src="/assets/images/icons/settings.svg" alt="">
                            </a>
                        <?php endif; ?>
                    </div>
                </div>

                <h1 class="profile-name" id="profile-name"><?= htmlspecialchars($profile['userName']) ?></h1>

                <?php if ($profileIsAdmin || $profileIsGameTester || $profileClass !== null || $profileEducation !== null || $profileEngineBadges !== [] || $profileMedals !== [] || $profileAnomalyLevel > 1 || $profileDiscord !== null): ?>
                    <ul class="profile-badges" aria-label="<?= profileText('Badges', 'Mærker') ?>">
                        <?php if ($profileIsAdmin): ?>
                            <li class="profile-badge is-admin"><img src="/assets/images/icons/admin.svg" alt="">Site admin</li>
                        <?php endif; ?>
                        <?php if ($profileIsGameTester): ?>
                            <li class="profile-badge" title="<?= profileText('Helps test the games on HB Hub', 'Hjælper med at teste spillene på HB Hub') ?>"><span aria-hidden="true">🐛</span>Game tester</li>
                        <?php endif; ?>
                        <?php if ($profileClass !== null): ?>
                            <li class="profile-badge" title="Class"><span aria-hidden="true">📖</span><?= htmlspecialchars($profileClass['label']) ?></li>
                        <?php endif; ?>
                        <?php if ($profileEducation !== null): ?>
                            <li class="profile-badge" title="<?= profileText('Education', 'Uddannelse') ?>"><span aria-hidden="true"><?= $profileEducation[1] ?></span><?= htmlspecialchars($profileEducation[2]) ?></li>
                        <?php endif; ?>
                        <?php foreach ($profileEngineBadges as [$badgeIcon, $badgeName, $badgeTitle]): ?>
                            <li class="profile-badge" title="<?= htmlspecialchars($badgeTitle) ?>"><span aria-hidden="true"><?= $badgeIcon ?></span><?= htmlspecialchars($badgeName) ?></li>
                        <?php endforeach; ?>
                        <?php foreach ($profileMedals as $place => $times): ?>
                            <li class="profile-badge" title="<?= htmlspecialchars(profileText(
                                $times . ($times === 1 ? ' week' : ' weeks') . ' the ' . PROFILE_MEDALS[$place][1] . ' at Ore Mining Inc.\'s weekly Anomaly',
                                $times . ($times === 1 ? ' uge' : ' uger') . ' som nr. ' . $place . ' i Ore Mining Inc.\'s ugentlige Anomaly')) ?>"><?= hbHubIcon('medal', 'profile-medal-' . $place) ?><?= profileText(PROFILE_MEDALS[$place][0], PROFILE_MEDALS[$place][2]) ?><?= $times > 1 ? ' ×' . $times : '' ?></li>
                        <?php endforeach; ?>
                        <?php if ($profileAnomalyLevel > 1): ?>
                            <li class="profile-badge" title="<?= profileText('The highest Anomaly level finished in Ore Mining Inc.', 'Det højeste Anomaly-niveau, der er gennemført i Ore Mining Inc.') ?>"><?= hbHubIcon('anomaly') ?><?= profileText('Anomaly level', 'Anomaly-niveau') ?> <?= $profileAnomalyLevel ?></li>
                        <?php endif; ?>
                        <?php if ($profileDiscord !== null): ?>
                            <li class="profile-badge is-discord" title="Discord"><?= hbHubDiscordLogo() ?><span class="profile-visually-hidden">Discord: </span><?= htmlspecialchars($profileDiscord) ?></li>
                        <?php endif; ?>
                    </ul>
                <?php endif; ?>

                <section class="profile-section" aria-labelledby="profile-bio-heading">
                    <h2 id="profile-bio-heading">Bio</h2>
                    <?php if ($profile['userDescription'] !== null && trim($profile['userDescription']) !== ''): ?>
                        <p class="profile-bio"><?= hbHubProfileTextHtml($profile['userDescription']) ?></p>
                    <?php else: ?>
                        <p class="profile-bio is-empty"><?= $profileIsOwn ? 'You haven\'t written a bio yet. Add one in settings.' : profileText('No bio yet.', 'Ingen bio endnu.') ?></p>
                    <?php endif; ?>
                </section>

                <p class="profile-joined">
                    <?php $profileJoined = date('j F Y', strtotime($profile['userCreatedTimestamp'])); ?>
                    <?= profileText('Joined ' . $profileJoined, 'Kom med ' . hbHubLegalDanishDate($profileJoined)) ?>
                    &middot; <?= profileText('a member for', 'medlem i') ?> <?= hbHubProfileTimeSpan((int) $profile['memberSeconds'], $profileIsVisitor) ?>
                </p>
            </div>
        </article>

        <?php if ($profileIsVisitor): ?>
            <!-- What HB Hub is, for anyone who came straight here from a search engine -->
            <p class="profile-about">
                HB Hub er en <a href="/#om">chat- og spilside for elever på HANSENBERG</a> Tekniske Gymnasium (HTX) i
                Kolding. Siden er lavet af elever, og skolen står ikke bag den.
            </p>
        <?php endif; ?>

        <?php if ($profileAvatarSrc !== null || $profileBannerSrc !== null): ?>
            <!-- The picture viewer: profile.js puts a copy of the clicked picture in it. A click anywhere or Escape closes it. -->
            <dialog class="profile-viewer" data-profile-viewer>
                <button type="button" class="profile-viewer-close" aria-label="<?= profileText('Close', 'Luk') ?>"><?= hbHubIcon('close') ?></button>
                <div class="profile-viewer-picture" data-profile-viewer-picture></div>
            </dialog>
        <?php endif; ?>

        <?php if ($profileIsOwn): ?>
            <!-- The status popup (the same fields as in settings). data-open opens it straight away, when saving it went wrong. -->
            <dialog class="card profile-dialog" aria-labelledby="profile-status-heading" data-status-dialog<?= $profileStatusError !== null ? ' data-open' : '' ?>>
                <form class="profile-dialog-form" action="/profile" method="post">
                    <input type="hidden" name="action" value="status">
                    <div class="profile-dialog-header">
                        <h2 id="profile-status-heading"><?= $profileHasStatus ? 'Change your status' : 'Add a status' ?></h2>
                        <button type="button" class="profile-dialog-close" aria-label="Close" data-status-close><?= hbHubIcon('close') ?></button>
                    </div>

                    <div class="profile-status-row">
                        <label class="profile-visually-hidden" for="profile-status-emoji">Status emoji</label>
                        <input type="text" id="profile-status-emoji" class="input input-compact profile-status-emoji-input" name="statusEmoji" maxlength="16"
                               placeholder="😀" autocomplete="off" value="<?= htmlspecialchars($profileStatusEmoji) ?>" data-status-emoji>
                        <label class="profile-visually-hidden" for="profile-status-text">Status text</label>
                        <textarea class="input input-compact" id="profile-status-text" name="statusText" maxlength="<?= HBHUB_PROFILE_STATUS_TEXT_MAX ?>" rows="2"
                                  placeholder="What are you up to?" aria-describedby="profile-status-hint" data-status-text
                                  data-max-lines="<?= HBHUB_PROFILE_STATUS_LINES_MAX ?>"><?= htmlspecialchars($profileStatusText) ?></textarea>
                    </div>
                    <div class="profile-status-picks" data-status-picks hidden></div>

                    <div class="profile-status-clear">
                        <label for="profile-status-clear">Clear after</label>
                        <select class="input input-compact" id="profile-status-clear" name="statusClearAfter">
                            <?= hbHubProfileStatusClearOptions($profileStatus, $profileStatusClearAfter) ?>
                        </select>
                    </div>
                    <p class="profile-dialog-hint" id="profile-status-hint">
                        Remember, everyone can see it.
                    </p>
                    <?php if ($profileStatusError !== null): ?>
                        <p class="profile-dialog-error" role="alert"><?= htmlspecialchars($profileStatusError) ?></p>
                    <?php endif; ?>

                    <div class="profile-dialog-footer">
                        <?php if ($profileHasStatus): ?>
                            <button type="submit" class="btn btn-pill btn-danger btn-outline" name="clear" value="1" formnovalidate>Clear status</button>
                        <?php endif; ?>
                        <button type="button" class="btn btn-pill btn-secondary" data-status-close>Cancel</button>
                        <button type="submit" class="btn btn-pill btn-primary">Save</button>
                    </div>
                </form>
            </dialog>
        <?php endif; ?>
    </main>
    <?php $hbHubShowSiteFooter = $profileIsVisitor; include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/footer.php'; ?>
</body>
</html>
