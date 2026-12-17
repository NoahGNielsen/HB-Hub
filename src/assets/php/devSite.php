<?php
// Which sites are test sites: dev.noahgajnielsen.dk (the dev branch) and dev2.noahgajnielsen.dk (the farming-game
// branch). They share the live database and the site config file with the main site (the sites' folders are side by side,
// and the config is one level above them), so the code goes by the host to tell them apart. The host routes the request
// to the test site's folder in the first place, so a request to the main site can't pass for one.
// Used by header.php (noindex), feedback.php and watchdog.php (the Dev and Dev 2 marks) and Ore Mining Inc.
// and Growth out of hand (their own saves). src/.htaccess can't read this list, so a new test site goes in its X-Robots-Tag line too.

// Host => its number, which is saved with feedback and error reports, so never change one that's in use
const HBHUB_DEV_SITES = ['dev.noahgajnielsen.dk' => 1, 'dev2.noahgajnielsen.dk' => 2]; // feedbackFromDev in HBHub-Feedback, watchdogFromDev in HBHub-Watchdog
const HBHUB_DEV_SITE_NAMES = [1 => 'Dev', 2 => 'Dev 2']; // the mark on the admin panel

/**
 * The number of the test site this request is on (HBHUB_DEV_SITES), or 0 on the live site.
 */
function hbHubDevSite(): int
{
    return HBHUB_DEV_SITES[strtolower(explode(':', $_SERVER['HTTP_HOST'] ?? '')[0])] ?? 0;
}

/**
 * Whether this request is on one of the test sites.
 */
function hbHubIsDevSite(): bool
{
    return hbHubDevSite() !== 0;
}

/**
 * The name of the test site with that number (from feedbackFromDev or watchdogFromDev), or null for the live site.
 */
function hbHubDevSiteName(int $site): ?string
{
    return HBHUB_DEV_SITE_NAMES[$site] ?? null;
}
