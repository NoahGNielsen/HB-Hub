<?php
// Which sites are test sites: dev.noahgajnielsen.dk (the dev branch) and dev2.noahgajnielsen.dk (the farming-game
// branch). They share the live database and the site config file with the main site (the sites' folders are side by side,
// and the config is one level above them), so the code goes by the host to tell them apart. The host routes the request
// to the test site's folder in the first place, so a request to the main site can't pass for one.
// Used by header.php (noindex), feedback.php and watchdog.php (the Dev mark) and Ore Mining Inc. (its own copy of the
// saves). src/.htaccess can't read this list, so a new test site goes in its X-Robots-Tag line too.

const HBHUB_DEV_SITE_HOSTS = ['dev.noahgajnielsen.dk', 'dev2.noahgajnielsen.dk'];

/**
 * Whether this request is on one of the test sites.
 */
function hbHubIsDevSite(): bool
{
    return in_array(strtolower(explode(':', $_SERVER['HTTP_HOST'] ?? '')[0]), HBHUB_DEV_SITE_HOSTS, true);
}
