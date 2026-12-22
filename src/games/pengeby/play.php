<?php
// Pengeby's own document: the original Pengeby game, as Danske Bank's pengeby.dk served it, run inside the iframe on
// games/pengeby/ (index.php). It's a page of its own instead of part of that page because the game is written for a
// whole window: it sizes its canvas to the window (1024 x 704 is what it draws in), puts its name fields at fixed
// places in it, and styles html and body. The iframe gives it that window, and assets/js/pengeby.js scales it to the
// page's column.
// The game's files are in assets/games/pengebyGame/ (README.md there says where they're from and what HB Hub changed). The
// game asks for them with addresses relative to the page (images/..., files/..., gameadmin/getcontent/...), so the
// <base> below points those at that folder. This markup is pengeby.dk's own index.html, minus what HB Hub's CSP
// doesn't allow: its inline styles are in assets/css/pengebyFrame.css, and its inline script and onclick attributes
// are in assets/js/pengebyFrame.js, which also saves the game to the account instead of the browser (see there).
// jQuery, GSAP and pixi-filters came from CDNs and are served from assets/games/pengebyGame/vendor/ now.
// pengeby.dk's front page (the town gate with a play button) and the intro film it started (intro.js) aren't here:
// pengebyFrame.js starts the game straight away, on its character screen, like the film's skip button did.
// The game runs in the browser, but your character is saved on the server (HBHub-PengebySaves,
// assets/php/games/pengeby/pengeby.php): it comes with this page, as JSON in #pengeby-save (null when there's none),
// for pengebyFrame.js to hand to the game, and each change goes to games/pengeby/save. Logged in only, like every
// Games page, and blocked with the rest of Games.
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/session.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/access.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/pengeby/pengeby.php';
hbHubGamesPage($hbHubUser); // blocked in settings, or not open yet

// The saved character, decoded as objects so an empty {} in it stays one, and written so it can't end the <script>
$pengebySave = hbHubPengebyLoad(hbHubDatabase(), (int) $hbHubUser['userId']);
$pengebySaveJson = json_encode($pengebySave === null ? null : json_decode($pengebySave['user'], false),
    JSON_HEX_TAG | JSON_HEX_AMP | JSON_UNESCAPED_UNICODE);

/** A file of HB Hub's own with its ?v= for the cache, like every page's stylesheets and scripts */
$pengebyAsset = static fn (string $path): string => $path . '?v=' . filemtime($_SERVER['DOCUMENT_ROOT'] . $path);
$pengebyTheme = 'wp-content/themes/pengeby2018/'; // the game's own stylesheets, pictures and scripts, under the <base>
?>
<!DOCTYPE html>
<html class="no-js" lang="da">
<head>
    <meta charset="utf-8">
    <base href="/assets/games/pengebyGame/">
    <title>Pengeby - HB Hub</title>
    <meta name="robots" content="noindex">
    <link rel="stylesheet" href="<?= $pengebyTheme ?>css/normalize.css">
    <link rel="stylesheet" href="<?= $pengebyTheme ?>style.css">
    <link rel="stylesheet" href="<?= $pengebyAsset('/assets/games/pengebyGame/' . $pengebyTheme . 'gamestyle.css') ?>">
    <link rel="stylesheet" href="<?= $pengebyAsset('/assets/css/pengebyFrame.css') ?>">
    <!-- First, before the game's scripts: the settings they read as they load -->
    <script src="<?= $pengebyAsset('/assets/js/pengebyFrame.js') ?>"></script>
</head>
<body>
    <!-- Your saved character, for pengebyFrame.js (data only: the CSP doesn't run it, and it doesn't need to) -->
    <script id="pengeby-save" type="application/json" data-made="<?= htmlspecialchars($pengebySave['made'] ?? '') ?>"><?= $pengebySaveJson ?></script>
    <!-- Held the front page on pengeby.dk. Empty and hidden here, but game.js still uses it on Android phones, as a
         blue backdrop behind a field you type in -->
    <div id="container"></div>
    <!-- The fields the game puts over its canvas: your name, a number in the family game and the family's names -->
    <div id="nameinput" class="textinput"><input type="text" aria-label="Navn"></div>
    <div id="monoinput" class="textinput"><input type="text" aria-label="Tal"></div>
    <?php for ($i = 0; $i < 8; $i++): ?>
        <div id="mononameinput<?= $i ?>" class="mononameinput textinput"><input type="text" aria-label="Navn"></div>
    <?php endfor; ?>
    <div id="rotate-screen">
        <img id="rotate-icon" src="<?= $pengebyTheme ?>img/rotate-icon.png" alt="">
    </div>

    <!-- In pengeby.dk's order; @pixi/unsafe-eval right after PixiJS, so it draws without eval (see the README) -->
    <script src="vendor/jquery-3.3.1.min.js"></script>
    <script src="vendor/TweenMax.min.js"></script>
    <script src="vendor/PixiPlugin.min.js"></script>
    <script src="<?= $pengebyTheme ?>js/cookies.js"></script>
    <script src="<?= $pengebyTheme ?>js/plugins.js"></script>
    <script src="<?= $pengebyTheme ?>js/pixi.js"></script>
    <script src="vendor/unsafe-eval.js"></script>
    <script src="<?= $pengebyTheme ?>js/pixi-sound.js"></script>
    <script src="vendor/pixi-filters.js"></script>
    <script src="<?= $pengebyTheme ?>js/game.js"></script>
</body>
</html>
