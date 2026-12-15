<?php
// Page views: how many times each page was opened each day, for "Page views" and "Most visited pages" on the admin
// panel's Overview (admin/overview.php). header.php calls hbHubPageViewCount() on every page it's in, but not for a
// logged-in user who has turned "Anonymous usage statistics" off in the settings (hbHubUsageStatsOn()).
//
// Only counts are kept, one row per page and day in HBHub-PageViews (viewDate, viewPath, viewCount, viewGuestCount):
// never who it was, their IP or their browser. viewGuestCount is the part of viewCount that wasn't logged in. The path
// is the page's clean address without the query, the same as the canonical URL in header.php (so /chat/?chat=5 is
// /chat/, and /index is /). Rows older than HBHUB_PAGE_VIEWS_KEEP_DAYS are deleted by the nightly clean-up
// (cron/nightly.php, hbHubPageViewsSweep()).
//
// A view that came from somewhere is also counted in HBHub-PageSources (viewDate, viewSource, viewPath, viewCount,
// viewGuestCount), for "Visits from links" on the Overview: the same kind of count, per source, page and day, never
// who. The source (hbHubPageViewSource()) is the address's ?utm_source= (a link shared with a tag on it, like
// /?utm_source=instagram) when it has one, and otherwise the domain of the other site the link was on, from the
// browser's Referer header (like discord.com). Only one of them, so a tagged link that also sends a referrer is counted
// once, under its tag. Links between HB Hub's own pages have our own domain as the referrer and aren't counted, and
// nor are visits with no referrer at all (typed in, a bookmark, an app, or a link with rel="noreferrer"). The browser
// keeps the referrer when the page is reloaded, so a reload counts again, the same as one with ?utm_source= still on.
// Coming back from logging in with Discord would look like a visit from discord.com, so userMgmt/discord.php sends
// its redirects with Referrer-Policy: no-referrer, which makes the browser drop it. The rows are kept and swept the
// same way as the page views.
//
// What counts as a view:
// - a GET that ends in a page (a 200, so error pages and their made-up addresses never get a row)
// - the browser opening it itself (Sec-Fetch-Mode: navigate, or no Sec-Fetch-Mode from an old browser), or the chat
//   swapping in another chat page (chat.js sends X-HBHub-Page-View: 1, but not for the reload after sending a message
//   or when the open chat is gone, as nobody opened anything then)
// - not a prefetch or prerender (Sec-Purpose / Purpose), and not a user agent that says it's a bot or a script

const HBHUB_PAGE_VIEWS_KEEP_DAYS = 90;
// User agents of search engines, link previews and scripts, which would drown out the people
const HBHUB_PAGE_VIEWS_BOT_PATTERN = '~bot|crawl|spider|slurp|preview|facebookexternalhit|curl|wget|python|headless|lighthouse~i';
const HBHUB_PAGE_VIEWS_SOURCE_MAX = 64; // characters of the source kept, the size of viewSource in HBHub-PageSources

/**
 * Where this visit came from, for "Visits from links": the address's ?utm_source= when there's a usable one
 * (hbHubPageViewUtmSource()), otherwise the other site's domain from the Referer header (hbHubPageViewReferrerSource()),
 * otherwise null. Never both, so a visit is only counted once.
 */
function hbHubPageViewSource(): ?string
{
    return hbHubPageViewUtmSource() ?? hbHubPageViewReferrerSource();
}

/**
 * The address's ?utm_source=, in lower case, trimmed and cut to HBHUB_PAGE_VIEWS_SOURCE_MAX characters, or null when
 * there isn't one (or it's empty, not text, or holds control characters, so nobody can put odd lines in the list).
 */
function hbHubPageViewUtmSource(): ?string
{
    $source = $_GET['utm_source'] ?? null;
    if (!is_string($source) || !mb_check_encoding($source, 'UTF-8') || preg_match('~\p{C}~u', $source)) {
        return null;
    }
    $source = mb_substr(mb_strtolower(trim($source)), 0, HBHUB_PAGE_VIEWS_SOURCE_MAX);
    return $source !== '' ? $source : null;
}

/**
 * The domain of the site the link was on, from the Referer header, in lower case and without a leading "www.", like
 * discord.com or l.instagram.com (or com.google.android.gm, as Android apps send android-app://<the app's id>/). Only
 * the domain is kept, never the rest of the address, though browsers mostly send no more than that to other sites
 * anyway. Null when there's no referrer, it's one of our own pages (the same domain as this request), or it isn't a
 * plain domain name.
 */
function hbHubPageViewReferrerSource(): ?string
{
    $referrer = $_SERVER['HTTP_REFERER'] ?? null;
    $host = is_string($referrer) ? parse_url($referrer, PHP_URL_HOST) : null;
    if (!is_string($host)) {
        return null;
    }
    $host = rtrim(strtolower($host), '.');
    $ownHost = strtolower(preg_replace('~:\d+$~', '', (string) ($_SERVER['HTTP_HOST'] ?? '')));
    if ($host === '' || $host === $ownHost || !preg_match('~^[a-z0-9.-]+$~', $host)) {
        return null;
    }
    $host = preg_replace('~^www\.~', '', $host);
    return substr($host, 0, HBHUB_PAGE_VIEWS_SOURCE_MAX);
}

/**
 * Adds one to today's count for $path (the page's clean path, from header.php) when this request counts as a view
 * (see the top of the file). Never stops the page: if the database fails, the view just isn't counted.
 */
function hbHubPageViewCount(string $path, bool $loggedIn): void
{
    if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET' || http_response_code() !== 200 || strlen($path) > 255) {
        return;
    }
    $mode = $_SERVER['HTTP_SEC_FETCH_MODE'] ?? null;
    if ($mode !== null && $mode !== 'navigate' && ($_SERVER['HTTP_X_HBHUB_PAGE_VIEW'] ?? '') !== '1') {
        return;
    }
    $purpose = ($_SERVER['HTTP_SEC_PURPOSE'] ?? '') . ' ' . ($_SERVER['HTTP_PURPOSE'] ?? '');
    if (str_contains($purpose, 'prefetch') || str_contains($purpose, 'prerender')) {
        return;
    }
    $agent = is_string($_SERVER['HTTP_USER_AGENT'] ?? null) ? $_SERVER['HTTP_USER_AGENT'] : '';
    if ($agent === '' || preg_match(HBHUB_PAGE_VIEWS_BOT_PATTERN, $agent)) {
        return;
    }

    try {
        require_once __DIR__ . '/database.php';
        hbHubDatabase()->prepare('INSERT INTO `HBHub-PageViews` (viewDate, viewPath, viewCount, viewGuestCount) VALUES (CURDATE(), ?, 1, ?)
            ON DUPLICATE KEY UPDATE viewCount = viewCount + 1, viewGuestCount = viewGuestCount + ?')
            ->execute([$path, $loggedIn ? 0 : 1, $loggedIn ? 0 : 1]);
        // Came from a tagged link or another site: one more for that source on this page too
        $source = hbHubPageViewSource();
        if ($source !== null) {
            hbHubDatabase()->prepare('INSERT INTO `HBHub-PageSources` (viewDate, viewSource, viewPath, viewCount, viewGuestCount) VALUES (CURDATE(), ?, ?, 1, ?)
                ON DUPLICATE KEY UPDATE viewCount = viewCount + 1, viewGuestCount = viewGuestCount + ?')
                ->execute([$source, $path, $loggedIn ? 0 : 1, $loggedIn ? 0 : 1]);
        }
    } catch (Throwable) {
        // A page view isn't worth an error page
    }
}

/**
 * Deletes the days older than HBHUB_PAGE_VIEWS_KEEP_DAYS from both the page views and the per-source counts, for the
 * nightly clean-up. Returns how many rows went.
 */
function hbHubPageViewsSweep(PDO $db): int
{
    return $db->exec('DELETE FROM `HBHub-PageViews` WHERE viewDate < CURDATE() - INTERVAL ' . HBHUB_PAGE_VIEWS_KEEP_DAYS . ' DAY')
        + $db->exec('DELETE FROM `HBHub-PageSources` WHERE viewDate < CURDATE() - INTERVAL ' . HBHUB_PAGE_VIEWS_KEEP_DAYS . ' DAY');
}
