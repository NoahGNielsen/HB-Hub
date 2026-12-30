<?php
// The shared bits of every page's <head>: charset, favicon, the main stylesheets and fonts, and what search engines
// and link previews (Discord, Snapchat, iMessage, ...) read. Each page adds its own <title> and description after it.
//
// /manifest.json is the web app manifest, so the site can be added to a phone's home screen and opens without the
// browser bars (JSON can't hold comments, so it's explained here). Its "any" icons are the favicon's tilted tile
// (appIcon192/512.png); the "maskable" ones are full-bleed orange (appIconMaskable192/512.png) with the HB inside
// the middle 80%, since Android crops them to a circle or squircle. Shortcuts (long-press the icon) open Chat, Casino
// and Games. iOS still uses appleTouchIcon.png for the icon.
//
// The canonical URL is the page's clean path without the query string, so /login?return=%2Fchat (where
// session.php sends visitors who aren't logged in) counts as /login, and /index as /. Error pages (anything
// that isn't a 200) are noindex, so they get none. A page that's a different page for each query sets
// $headerCanonicalQuery to the part of it that counts first, like 'user=5' on a profile (otherPages/profile.php), and
// gets it back on the end. The path without it is counted as a page view for the admin panel's
// Overview (hbHubPageViewCount() in pageViews.php, which decides whether the request counts), except for a logged-in
// user who has turned "Anonymous usage statistics" off (hbHubUsageStatsOn() in userSettings.php).
//
// Public pages (in Danish) set $headerLocale = 'da_DK' first for og:locale; the app behind the login is en_GB.
//
// A page can set $headerOgType for og:type ("website" otherwise).
//
// Pages under the frontpage's top bar (homeNav.php) instead of the app's nav panel set $headerHomeNav = true before
// including this, so they don't wait for navPanel.css, which they don't use.
//
// The frontpage has its stylesheets inside the page: it sets $headerInlineCss (from hbHubInlineStyles() in
// inlineStyles.php) before including this, which goes in a <style> here instead of the link to mainStyle.css. The file
// itself is then fetched in the background (prefetch: after everything this page needs), so the next page has it ready.
//
// The keywords tag holds the school's names (HB Hub is made by and for students at HANSENBERG, though it's not run by
// the school, see the terms) on every page, plus the page's own: a page sets $headerKeywords (a list of words)
// before including this, and the free games (guestGames.php) bring theirs in $guestGame['keywords']. Google ignores
// the tag, but Bing and the smaller search engines still read it; the descriptions do most of the work.
//
// The font (Raleway, assets/fonts/, @font-face in mainStyle.css) is our own copy instead of Google Fonts', so the
// first paint doesn't wait on two other servers. Its upright Latin 700 file (the most used weight) is preloaded, since
// the browser would otherwise only find it after mainStyle.css has loaded.
//
// The Watchdog's script (watchdog.js) is left out for a logged-in user who has turned "Error reports" off in the
// settings (hbHubErrorReportsOn() in userSettings.php). Visitors who aren't logged in always have it.
//
// The games and the casino (/games/..., /casino/..., the free games at /play/...) get the user's "Effects" choice from
// the settings' Gambling and Games panel (hbHubEffectsSetting() in userSettings.php, "auto" for visitors who aren't
// logged in) in <meta name="hbhub-effects">, for effects.js, which every page loads. Every other page gets "normal",
// so nothing changes there.
//
// On the test sites (dev and dev2, see devSite.php) every page also gets <meta name="robots" content="noindex, nofollow">.
require_once __DIR__ . '/icons.php';
require_once __DIR__ . '/maintenance.php';
require_once __DIR__ . '/devSite.php';
require_once __DIR__ . '/userSettings.php';

// The two "Help improve HB Hub" switches (always on for visitors who aren't logged in): one for the page view, one for the Watchdog
$headerUserSettings = hbHubUserSettings($hbHubUser['userSettings'] ?? null);
$headerUsageStatsOn = !isset($hbHubUser) || hbHubUsageStatsOn($headerUserSettings);
$headerErrorReportsOn = !isset($hbHubUser) || hbHubErrorReportsOn($headerUserSettings);

// The Effects choice, on the game and casino pages only (see above)
$headerRequestPath = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
$headerIsGamePage = is_string($headerRequestPath) && preg_match('~^/(games|casino|play)(/|$)~', $headerRequestPath) === 1;
$headerEffects = !$headerIsGamePage ? 'normal' : (isset($hbHubUser) ? hbHubEffectsSetting($headerUserSettings) : 'auto');

$headerCanonical = null;
if (http_response_code() === 200) {
    $headerPath = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
    $headerPath = is_string($headerPath) && str_starts_with($headerPath, '/') ? $headerPath : '/';
    $headerPath = preg_replace('~(^|/)index$~', '$1', $headerPath);
    $headerCanonical = 'https://hbhub.noahgajnielsen.dk' . $headerPath . (isset($headerCanonicalQuery) ? '?' . $headerCanonicalQuery : '');
    // One more view of this page for the admin panel's Overview (only a count per page and day, see pageViews.php),
    // unless a logged-in user has turned "Anonymous usage statistics" off
    if ($headerUsageStatsOn) {
        require_once __DIR__ . '/pageViews.php';
        hbHubPageViewCount($headerPath, isset($hbHubUser));
    }
}

$headerKeywords = array_unique([
    ...($headerKeywords ?? []),
    ...($guestGame['keywords'] ?? []),
    'HB Hub', 'HBHub', 'HANSENBERG', 'HANSENBERG Tekniske Gymnasium', 'Hansenberg HTX', 'HTX', 'HTX Kolding',
    'Teknisk Gymnasium', 'Kolding', 'gymnasium', 'elever', 'students',
]);
?>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<!-- Dark before mainStyle.css has loaded, so a slow page load doesn't flash white first -->
<meta name="color-scheme" content="dark">
<?php if (hbHubIsDevSite()): ?>
<!-- The test sites stay out of search engines; .htaccess sends the same as an X-Robots-Tag header -->
<meta name="robots" content="noindex, nofollow">
<?php endif; ?>
<link rel="icon" type="image/svg+xml" href="/assets/images/favicon.svg?v=<?= filemtime(__DIR__ . '/../images/favicon.svg') ?>">
<link rel="apple-touch-icon" href="/assets/images/appleTouchIcon.png?v=<?= filemtime(__DIR__ . '/../images/appleTouchIcon.png') ?>">
<link rel="manifest" href="/manifest.json?v=<?= filemtime(__DIR__ . '/../../manifest.json') ?>">
<meta name="apple-mobile-web-app-title" content="HB Hub">
<meta name="theme-color" content="#161a21">
<link rel="preload" href="/assets/fonts/raleway-latin-700-normal.woff2" as="font" type="font/woff2" crossorigin>
<?php if (isset($headerInlineCss)): ?>
<style><?= $headerInlineCss ?></style>
<link rel="prefetch" as="style" href="/assets/css/mainStyle.css?v=<?= filemtime(__DIR__ . '/../css/mainStyle.css') ?>">
<?php else: ?>
<link rel="stylesheet" href="/assets/css/mainStyle.css?v=<?= filemtime(__DIR__ . '/../css/mainStyle.css') ?>">
<?php endif; ?>
<?php if (empty($headerHomeNav)): ?>
<link rel="stylesheet" href="/assets/css/navPanel.css?v=<?= filemtime(__DIR__ . '/../css/navPanel.css') ?>">
<?php endif; ?>
<?php if ($headerErrorReportsOn): ?>
<!-- The Watchdog notes the errors the page gets (assets/php/watchdog.php). First of the page's scripts, so every fetch() and error goes through it.
     Left out when "Error reports" is off in the settings (hbHubErrorReportsOn()). -->
<script src="/assets/js/watchdog.js?v=<?= filemtime(__DIR__ . '/../js/watchdog.js') ?>" defer></script>
<?php endif; ?>
<?php if (empty($headerHomeNav) || isset($guestGame)): ?>
<!-- The app and individual games each supply their own main element. -->
<script src="/assets/js/skipLink.js?v=<?= filemtime(__DIR__ . '/../js/skipLink.js') ?>" defer></script>
<?php endif; ?>
<!-- How much the games move and glow (effects.js). Before the pages' own scripts, so the games' own can read it. -->
<meta name="hbhub-effects" content="<?= htmlspecialchars($headerEffects) ?>">
<script src="/assets/js/effects.js?v=<?= filemtime(__DIR__ . '/../js/effects.js') ?>" defer></script>
<?php if (!empty($hbHubFingerprintDue)): ?>
<!-- Sends the browser's fingerprint, at most once a day per login (assets/php/fingerprint.php) -->
<script src="/assets/js/deviceCheck.js?v=<?= filemtime(__DIR__ . '/../js/deviceCheck.js') ?>" defer></script>
<?php endif; ?>
<link rel="terms-of-service" href="https://hbhub.noahgajnielsen.dk/legal/terms">
<link rel="privacy-policy" href="https://hbhub.noahgajnielsen.dk/legal/privacy">

<!-- Search engines and link previews. og:title/og:description fall back to the page's <title> and description. -->
<?php if ($headerCanonical !== null): ?>
<link rel="canonical" href="<?= htmlspecialchars($headerCanonical) ?>">
<meta property="og:url" content="<?= htmlspecialchars($headerCanonical) ?>">
<?php endif; ?>
<meta name="keywords" content="<?= htmlspecialchars(implode(', ', $headerKeywords)) ?>">
<meta property="og:site_name" content="HB Hub">
<meta property="og:type" content="<?= htmlspecialchars($headerOgType ?? 'website') ?>">
<meta property="og:locale" content="<?= htmlspecialchars($headerLocale ?? 'en_GB') ?>">
<meta property="og:image" content="https://hbhub.noahgajnielsen.dk/assets/images/shareImage.png?v=<?= filemtime(__DIR__ . '/../images/shareImage.png') ?>">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="HB Hub: The whole school, one tab away. Chat, Casino, Games.">
<meta name="twitter:card" content="summary_large_image">
