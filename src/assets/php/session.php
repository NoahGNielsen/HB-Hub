<?php
// Login sessions: a row in HBHub-Sessions plus a cookie holding its id.
// Shared by onboarding (new account) and login.
//
// Every page includes this with require_once at the very top, before any output. It turns away POSTs from other
// sites, checks the session cookie, updates the user's last seen time and IP (and the session's, for the list of
// logged in devices in settings), and sends visitors without a valid session to the login page.
// Pages that work without being logged in set $hbHubSessionOptional = true before including it.
// The logged in user ends up in $hbHubUser (null when not logged in).
require_once __DIR__ . '/maintenance.php'; // so the database isn't touched while the site is in maintenance mode
require_once __DIR__ . '/database.php';

const HBHUB_SESSION_COOKIE = 'hbHubSession';
const HBHUB_SESSION_DAYS = 30;
const HBHUB_SESSION_STATUS_BANNED = 4; // userStatus in HBHub-Users
const HBHUB_DELETED_USER_NAME = 'Deleted User'; // userName of a deleted account, so nobody else can choose it
// The site's own account, which makes what no user did (class chats, in assets/php/schoolClass.php). It's stored like a
// deleted account (no password, userStatus NULL), so nobody can log in to it and it's left out of every user list.
const HBHUB_SYSTEM_USER_ID = 0; // userId in HBHub-Users
const HBHUB_SYSTEM_USER_NAME = 'HB Hub System'; // its userName, so nobody else can choose it
// Set in a browser once a banned account is used in it, so onboarding doesn't make a new account there.
// Holds the banned account's id, so logging in to that account again (after it's unbanned) takes it away.
const HBHUB_BANNED_COOKIE = 'hbHubBanned';
const HBHUB_BANNED_COOKIE_DAYS = 400; // the longest browsers keep a cookie

// How often sessionLastSeen and userLastSeenTimestamp are written, so polling doesn't write on every request: a write
// keeps the request (and one of the hosting's few PHP processes) busy for longer than the read it saves
const HBHUB_SESSION_LAST_SEEN_MINUTES = 1;
// Seen this recently counts as online (userLastSeenTimestamp, updated at most once a minute), on profiles and in the admin panel
const HBHUB_SESSION_ONLINE_SECONDS = 5 * 60;
// A login sends the browser's fingerprint (assets/php/fingerprint.php) at most this often (sessionFingerprintTimestamp)
const HBHUB_SESSION_FINGERPRINT_HOURS = 24;

// Whether this request's page should load assets/js/deviceCheck.js (header.php): set by hbHubSessionUser() when the
// login hasn't sent one in the last HBHUB_SESSION_FINGERPRINT_HOURS, and never when the browser sends Global Privacy
// Control (or the older Do Not Track)
$hbHubFingerprintDue = false;

/**
 * Whether the browser asks sites not to track it: Global Privacy Control, sent as the header Sec-GPC: 1 (the legal
 * pages talk about this one), or the older "Do Not Track", sent as DNT: 1 - either counts.
 * Such a browser is never fingerprinted (assets/php/fingerprint.php), and signing up with it turns "Error reports"
 * and "Anonymous usage statistics" off (onboardingSaveToDB.php). The device cookie (loginLimit.php) is still used for it: that's our own
 * cookie, not tracking across sites.
 */
function hbHubSessionDoNotTrack(): bool
{
    return trim((string) ($_SERVER['HTTP_SEC_GPC'] ?? '')) === '1'
        || trim((string) ($_SERVER['HTTP_DNT'] ?? '')) === '1';
}

/**
 * Stores a new session for the user and returns its id. Pass it to hbHubSetSessionCookie() once
 * the surrounding transaction (if any) is committed.
 */
function hbHubCreateSession(PDO $db, int $userId): string
{
    $sessionId = bin2hex(random_bytes(16)); // 32 characters, matches the CHAR(32) column

    $db->prepare('INSERT INTO `HBHub-Sessions` (sessionId, userId, sessionValidUntil, sessionDevice, sessionLastSeen)
        VALUES (?, ?, NOW() + INTERVAL ' . HBHUB_SESSION_DAYS . ' DAY, ?, NOW())')
        ->execute([$sessionId, $userId, hbHubSessionDevice()]);

    return $sessionId;
}

/**
 * A short name for the browser and system the request came from, like "Chrome on Windows", for the list of logged in
 * devices on the settings page. Only this name is stored (sessionDevice), never the whole user agent.
 */
function hbHubSessionDevice(): string
{
    $agent = is_string($_SERVER['HTTP_USER_AGENT'] ?? null) ? $_SERVER['HTTP_USER_AGENT'] : '';

    // Order matters: Edge, Opera and Samsung Internet say "Chrome" too, and Chrome says "Safari"
    $browser = match (true) {
        str_contains($agent, 'Edg/') || str_contains($agent, 'EdgiOS/') || str_contains($agent, 'EdgA/') => 'Edge',
        str_contains($agent, 'OPR/') || str_contains($agent, 'OPiOS/') => 'Opera',
        str_contains($agent, 'SamsungBrowser/') => 'Samsung Internet',
        str_contains($agent, 'Firefox/') || str_contains($agent, 'FxiOS/') => 'Firefox',
        str_contains($agent, 'Chrome/') || str_contains($agent, 'CriOS/') => 'Chrome',
        str_contains($agent, 'Safari/') && str_contains($agent, 'Version/') => 'Safari',
        default => null,
    };
    // iPhone and iPad before Mac, as they say "like Mac OS X". Android before Linux, as it says "Linux" too.
    $system = match (true) {
        str_contains($agent, 'iPhone') || str_contains($agent, 'iPod') => 'iPhone',
        str_contains($agent, 'iPad') => 'iPad',
        str_contains($agent, 'Android') => 'Android',
        str_contains($agent, 'Windows') => 'Windows',
        str_contains($agent, 'CrOS') => 'ChromeOS',
        str_contains($agent, 'Macintosh') || str_contains($agent, 'Mac OS X') => 'Mac',
        str_contains($agent, 'Linux') => 'Linux',
        default => null,
    };

    return match (true) {
        $browser !== null && $system !== null => "$browser on $system",
        $browser !== null => $browser,
        $system !== null => $system,
        default => 'Unknown device',
    };
}

function hbHubSetSessionCookie(string $sessionId): void
{
    setcookie(HBHUB_SESSION_COOKIE, $sessionId, [
        'expires' => time() + HBHUB_SESSION_DAYS * 86400,
        'path' => '/',
        'secure' => true,
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
}

/**
 * Removes the session cookie from the browser, when logging out or deleting the account.
 */
function hbHubClearSessionCookie(): void
{
    setcookie(HBHUB_SESSION_COOKIE, '', [
        'expires' => time() - 3600,
        'path' => '/',
        'secure' => true,
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
}

/**
 * Marks the browser as one a banned account was used in (HBHUB_BANNED_COOKIE).
 */
function hbHubSetBannedCookie(int $userId): void
{
    setcookie(HBHUB_BANNED_COOKIE, (string) $userId, [
        'expires' => time() + HBHUB_BANNED_COOKIE_DAYS * 86400,
        'path' => '/',
        'secure' => true,
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
}

function hbHubClearBannedCookie(): void
{
    setcookie(HBHUB_BANNED_COOKIE, '', [
        'expires' => time() - 3600,
        'path' => '/',
        'secure' => true,
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
}

/**
 * The banned account's id from HBHUB_BANNED_COOKIE, or null when the browser isn't marked.
 */
function hbHubBannedCookieUserId(): ?int
{
    $userId = $_COOKIE[HBHUB_BANNED_COOKIE] ?? null;
    return is_string($userId) && ctype_digit($userId) && strlen($userId) <= 10 ? (int) $userId : null;
}

/**
 * Whether the name is the one deleted accounts get or the system account's (in any capitalisation), so it can't be chosen.
 */
function hbHubIsReservedUserName(string $name): bool
{
    return in_array(mb_strtolower($name), [mb_strtolower(HBHUB_DELETED_USER_NAME), mb_strtolower(HBHUB_SYSTEM_USER_NAME)], true);
}

/**
 * The user behind the session cookie, or null when there's no valid session (missing, expired or banned).
 * Also updates the user's last seen time and IP, so it's only called once per request (at the bottom of this file):
 * the time at most once every HBHUB_SESSION_LAST_SEEN_MINUTES, the IP straight away when it changed.
 * Banning keeps the user's sessions, so the first visit after it can mark the browser (hbHubSetBannedCookie())
 * before the session is deleted.
 * userGhostBanned is whether a site admin ghost banned them (assets/php/chat.php): only the chat looks at it, and it's
 * never shown to the user. Their browser is made one of their known devices (loginLimit.php), so it passes a ghost ban
 * on to a new account made in it and site admins can see which accounts are used in the same browser.
 * Sets $hbHubFingerprintDue when the login hasn't sent the browser's fingerprint lately (assets/php/fingerprint.php).
 *
 * @return ?array{userId: int, userName: string, userRole: int, userAvatarAttachmentId: ?int, userSettings: ?string, userGhostBanned: int}
 */
function hbHubSessionUser(): ?array
{
    $sessionId = $_COOKIE[HBHUB_SESSION_COOKIE] ?? null;
    // Don't bother the database with cookies that can't be one of our ids
    if (!is_string($sessionId) || strlen($sessionId) !== 32 || !ctype_xdigit($sessionId)) {
        return null;
    }

    [$ipv4, $ipv6] = hbHubClientIp();

    try {
        $db = hbHubDatabase();

        // A login still waiting for its 2FA code (sessionTotpPending) doesn't count until the code is entered.
        // A deleted account's userStatus is NULL.
        $statement = $db->prepare('SELECT u.userId, u.userName, u.userRole, u.userAvatarAttachmentId, u.userSettings, u.userStatus,
                u.userGhostBannedTimestamp IS NOT NULL AS userGhostBanned,
                COALESCE(s.sessionLastSeen < NOW() - INTERVAL ' . HBHUB_SESSION_LAST_SEEN_MINUTES . ' MINUTE, 1) AS sessionIsStale,
                COALESCE(u.userLastSeenTimestamp < NOW() - INTERVAL ' . HBHUB_SESSION_LAST_SEEN_MINUTES . ' MINUTE, 1) AS userIsStale,
                COALESCE(s.sessionFingerprintTimestamp < NOW() - INTERVAL ' . HBHUB_SESSION_FINGERPRINT_HOURS . ' HOUR, 1) AS fingerprintIsDue,
                u.userIpv4AdresseLastAccessed, u.userIpv6AdresseLastAccessed
            FROM `HBHub-Sessions` s JOIN `HBHub-Users` u ON u.userId = s.userId
            WHERE s.sessionId = ? AND s.sessionValidUntil > NOW() AND s.sessionTotpPending = 0 AND u.userStatus IS NOT NULL');
        $statement->execute([$sessionId]);
        $user = $statement->fetch();

        if ($user === false) {
            return null;
        }
        if ((int) $user['userStatus'] === HBHUB_SESSION_STATUS_BANNED) {
            $db->prepare('DELETE FROM `HBHub-Sessions` WHERE sessionId = ?')->execute([$sessionId]);
            hbHubSetBannedCookie((int) $user['userId']);
            return null;
        }
        // When this device was last used, for the settings page. The device name is refreshed too, in case the
        // browser or system changed (or the session is from before device names were saved).
        if ($user['sessionIsStale']) {
            $db->prepare('UPDATE `HBHub-Sessions` SET sessionLastSeen = NOW(), sessionDevice = ? WHERE sessionId = ?')
                ->execute([hbHubSessionDevice(), $sessionId]);
        }
        if ($user['userIsStale'] || $user['userIpv4AdresseLastAccessed'] !== $ipv4 || $user['userIpv6AdresseLastAccessed'] !== $ipv6) {
            $db->prepare('UPDATE `HBHub-Users` SET userLastSeenTimestamp = NOW(),
                    userIpv4AdresseLastAccessed = ?, userIpv6AdresseLastAccessed = ? WHERE userId = ?')
                ->execute([$ipv4, $ipv6, $user['userId']]);
        }
        // Every browser someone is logged in on is one of their known devices: logging in makes it one, but a login
        // from before the known devices came in didn't. It's what ties a person's accounts together in the admin panel
        // (admin.php, adminPersonGroups()), so checked once a minute with the last seen time. A ghost-banned account's
        // is checked on every request, so a new account made in it is ghost banned too (loginLimit.php).
        if ($user['userGhostBanned'] || $user['sessionIsStale']) {
            require_once __DIR__ . '/loginLimit.php';
            if (hbHubKnownDevice($db, (int) $user['userId']) === null) {
                hbHubLoginTrustDevice($db, (int) $user['userId']);
            }
        }
        // The browser's fingerprint ties a person's accounts together too, also once the device cookie is gone
        // (assets/php/fingerprint.php): header.php loads the script that sends it when it's due. Never for a browser
        // that sends Do Not Track: that one is only tied to the person by the device cookie.
        $GLOBALS['hbHubFingerprintDue'] = (bool) $user['fingerprintIsDue'] && !hbHubSessionDoNotTrack();
        unset($user['userStatus'], $user['sessionIsStale'], $user['userIsStale'], $user['fingerprintIsDue'],
            $user['userIpv4AdresseLastAccessed'], $user['userIpv6AdresseLastAccessed']);
    } catch (PDOException $e) {
        error_log('Session: could not check the session: ' . $e->getMessage());
        return null;
    }

    return $user;
}

/**
 * The visitor's address split into the IPv4/IPv6 columns of HBHub-Users.
 * A connection only has one address, so the other one is null.
 *
 * @return array{0: ?string, 1: ?string} [ipv4, ipv6]
 */
function hbHubClientIp(): array
{
    $ip = $_SERVER['REMOTE_ADDR'] ?? '';
    return [
        filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4) !== false ? $ip : null,
        filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV6) !== false ? $ip : null,
    ];
}

const HBHUB_RETURN_DEFAULT = '/chat/'; // where logging in / signing up from the homepage leads

/**
 * Where to go after logging in: the ?return= path the login redirect added, or the chat when it's missing, points off
 * the site or is the homepage (whose Log in / Sign up buttons don't add one) - there's nothing to do there once
 * logged in.
 * $path is checked the same way instead of ?return= when given (the path Discord login kept in its cookie, discord.php).
 */
function hbHubReturnPath(?string $path = null): string
{
    $path ??= $_GET['return'] ?? null;
    // One leading slash only - "//host" and "/\host" are treated by browsers as another site
    if (!is_string($path) || preg_match('#^/(?![/\\\\])[^\p{Cc}]*$#u', $path) !== 1) {
        return HBHUB_RETURN_DEFAULT;
    }
    // "/", "/index" or "/index.php", with or without a query or #fragment
    if (preg_match('#^/(index(\.php)?)?([?\#].*)?$#', $path) === 1) {
        return HBHUB_RETURN_DEFAULT;
    }
    return $path;
}

/**
 * "?return=..." for passing the return path on to the next login/onboarding URL, or '' when it's just the default.
 */
function hbHubReturnQuery(?string $path = null): string
{
    $path = hbHubReturnPath($path);
    return $path === HBHUB_RETURN_DEFAULT ? '' : '?return=' . rawurlencode($path);
}

/**
 * Whether the request came from the site's own pages (or the user themself, like reloading a form they sent).
 * SameSite=Lax on the session cookie isn't enough on its own: every other subdomain of noahgajnielsen.dk counts as
 * the same site, so a page there could still post a form here with the user's session.
 */
function hbHubIsSameOriginRequest(): bool
{
    $fetchSite = $_SERVER['HTTP_SEC_FETCH_SITE'] ?? null;
    if ($fetchSite !== null) {
        return $fetchSite === 'same-origin' || $fetchSite === 'none';
    }
    // Older browsers without Sec-Fetch-Site still send Origin with a POST
    $origin = $_SERVER['HTTP_ORIGIN'] ?? null;
    return $origin === null || $origin === 'https://' . ($_SERVER['HTTP_HOST'] ?? '');
}

// Every form and script on the site posts to the site itself, so a POST from anywhere else is turned away
// before it can change anything
if ($_SERVER['REQUEST_METHOD'] === 'POST' && !hbHubIsSameOriginRequest()) {
    require __DIR__ . '/statusCodesPages/403.php';
    exit;
}

/**
 * Sends a visitor who isn't logged in to the login page, which sends them back to this page afterwards. Done below for
 * every page that needs a login; a page open to visitors calls it itself for the parts that aren't (a profile set to
 * "Require login", otherPages/profile.php).
 */
function hbHubSendToLogin(): never
{
    header('Location: /login?return=' . rawurlencode($_SERVER['REQUEST_URI'] ?? '/'), true, 302);
    exit;
}

$hbHubUser = hbHubSessionUser();

if ($hbHubUser === null && empty($hbHubSessionOptional)) {
    hbHubSendToLogin();
}
