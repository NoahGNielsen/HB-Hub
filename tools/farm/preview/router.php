<?php
// The preview's router for PHP's own web server (started by preview.sh): draws the real Unit 01 page from www/ (a copy of
// src/ with the login and database swapped for stand-ins) and serves everything else as files. Nothing reaches the real
// site or its database.
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
$_SERVER['DOCUMENT_ROOT'] = __DIR__ . '/www';

if (rtrim($path, '/') === '/games/unit-01') {
    require __DIR__ . '/www/games/unit-01/index.php';
    return true;
}
if (is_file(__DIR__ . '/www' . $path) && !str_ends_with($path, '.php')) {
    return false; // the file itself
}
header('Content-Type: application/json');
echo '{}'; // the nav bar's polling and the like
return true;
