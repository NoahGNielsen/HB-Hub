<?php
// The sitemap of profiles: /sitemap-profiles.xml, for search engines, which find it through the sitemap index
// (/sitemap.xml). Made from the database every time it's asked for, so a new account, a deleted or banned one, a new
// picture and a changed Profile visibility are in it straight away. Open to everyone.
//
// Every profile search engines may show is in it: not deleted, not banned, and with Profile visibility "Public"
// (hbHubProfileIsPublicSql() in assets/php/userSettings.php). Each one has:
// - loc: the profile's address, the same as its canonical URL (otherPages/profile.php)
// - lastmod: the day something visitors see on it last changed (userProfileChangedTimestamp, hbHubProfileChanged()), or
//   the day the account was made when nothing has since that column was added
// - image:image: the profile picture, when they have one
// On the test sites it lists the main site's profiles, as they share the database, but nothing there is indexed.
$hbHubSessionOptional = true;
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/session.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/userAvatar.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/userSettings.php';

const SITEMAP_PROFILES_SITE = 'https://hbhub.noahgajnielsen.dk';
const SITEMAP_PROFILES_MAX = 50000; // the most addresses a sitemap can have

$statement = hbHubDatabase()->prepare('SELECT userId, userAvatarAttachmentId,
        DATE_FORMAT(COALESCE(userProfileChangedTimestamp, userCreatedTimestamp), \'%Y-%m-%d\') AS lastmod
    FROM `HBHub-Users`
    WHERE userStatus IS NOT NULL AND userStatus <> ? AND ' . hbHubProfileIsPublicSql() . '
    ORDER BY userId LIMIT ' . SITEMAP_PROFILES_MAX);
$statement->execute([HBHUB_SESSION_STATUS_BANNED]);

header('Content-Type: application/xml; charset=utf-8');
// Lets the browser use its own stylesheet for showing XML, the same as for the other sitemaps in .htaccess
header('Content-Security-Policy: default-src \'none\'; style-src \'unsafe-inline\'');
echo '<?xml version="1.0" encoding="UTF-8"?>' . "\n";
?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
<?php foreach ($statement as $sitemapUser):
    $sitemapAvatar = hbHubAvatarUrl((int) $sitemapUser['userId'],
        $sitemapUser['userAvatarAttachmentId'] !== null ? (int) $sitemapUser['userAvatarAttachmentId'] : null);
?>
    <url>
        <loc><?= htmlspecialchars(SITEMAP_PROFILES_SITE . hbHubProfileUrl((int) $sitemapUser['userId']), ENT_XML1) ?></loc>
        <lastmod><?= $sitemapUser['lastmod'] ?></lastmod>
<?php if ($sitemapAvatar !== null): ?>
        <image:image>
            <image:loc><?= htmlspecialchars(SITEMAP_PROFILES_SITE . $sitemapAvatar, ENT_XML1) ?></image:loc>
        </image:image>
<?php endif; ?>
    </url>
<?php endforeach; ?>
</urlset>
