<?php
// Profile banners: /banner?user=id sends the user's banner picture (assets/php/profile.php), a JPEG XL file kept with
// the chat attachments. For everyone, like the profile it's on (otherPages/profile.php): visitors who aren't logged in
// don't get it when the user's Profile visibility is "Require login", and search engines are told to leave it out unless
// they may show the profile (hbHubProfileIsSearchable() in userSettings.php). Banned users' banners (they don't have a
// profile) only go to site admins, for the admin panel (admin/user.php).
// The page adds &v=<attachment id>, so a changed banner gets a new address and the old one can be cached for good.
// Browsers that can't show JPEG XL get it drawn by profile.js instead, from the same address.
$hbHubSessionOptional = true;
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/session.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/profile.php';

const BANNER_ROLE_ADMIN = 2; // userRole in HBHub-Users

$userId = $_GET['user'] ?? null;
if (!is_string($userId) || !ctype_digit($userId) || strlen($userId) > 10) {
    http_response_code(404);
    exit;
}

$db = hbHubDatabase();
$statement = $db->prepare('SELECT b.attachmentId, b.attachmentKey, b.attachmentType, b.attachmentSize, u.userSettings,
        u.userStatus, u.userGhostBannedTimestamp
    FROM `HBHub-Users` u JOIN `HBHub-ChatAttachments` b ON b.attachmentId = u.userBannerAttachmentId AND b.attachmentStatus = ?
    WHERE u.userId = ? AND (u.userStatus <> ? OR ?)');
$statement->execute([HBHUB_CHAT_ATTACHMENT_KEPT, (int) $userId, HBHUB_SESSION_STATUS_BANNED,
    (int) ($hbHubUser['userRole'] ?? 0) === BANNER_ROLE_ADMIN ? 1 : 0]);
$banner = $statement->fetch();

$visibility = $banner !== false ? hbHubProfileVisibility(hbHubUserSettings($banner['userSettings'])) : null;
if ($visibility === 'login' && $hbHubUser === null) {
    http_response_code(404);
    exit;
}

$dir = hbHubChatAttachmentsDir();
$path = $banner !== false && $dir !== null ? $dir . '/' . $banner['attachmentKey'] : null;
if ($path === null || !is_file($path)) {
    http_response_code(404);
    exit;
}

// Private, as who gets it depends on who's asking
if (!hbHubProfileIsSearchable($banner)) {
    header('X-Robots-Tag: noindex');
}
header('Cache-Control: private, max-age=31536000, immutable');
$etag = '"user-banner-' . (int) $banner['attachmentId'] . '"';
header('ETag: ' . $etag);
if (($_SERVER['HTTP_IF_NONE_MATCH'] ?? null) === $etag) {
    http_response_code(304);
    exit;
}

header('Content-Type: ' . $banner['attachmentType']);
header('Content-Length: ' . (int) $banner['attachmentSize']);
readfile($path);
