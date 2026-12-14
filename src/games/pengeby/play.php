<?php
// Pengeby's own document: the original Pengeby game, as Danske Bank's pengeby.dk served it, run inside the iframe on
// games/pengeby/ (index.php). It's a page of its own instead of part of that page because the game is written for a
// whole window: it sizes its canvas to the window (1024 x 704 is what it draws in), puts its name fields at fixed
// places in it, and styles html and body. The iframe gives it that window, and assets/js/pengeby.js scales it to the
// page's column.
// The game's files are in assets/pengebyGame/ (README.md there says where they're from and what HB Hub changed). The
// game asks for them with addresses relative to the page (images/..., files/..., gameadmin/getcontent/...), so the
// <base> below points those at that folder. This markup is pengeby.dk's own index.html, minus what HB Hub's CSP
// doesn't allow: its inline styles are in assets/css/pengebyFrame.css, and its inline script and onclick attributes
// are in assets/js/pengebyFrame.js, which also lets the game save the player's profile (see there). jQuery, GSAP and
// pixi-filters came from CDNs and are served from assets/pengebyGame/vendor/ now.
// Nothing here talks to HB Hub's server: the game runs in the browser only and keeps the profile in localStorage
// (pengeby-user, on the privacy page). Logged in only, like every Games page, and blocked with the rest of Games.
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/session.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/access.php';
hbHubGamesPage($hbHubUser); // blocked in settings, or not open yet

/** A file of HB Hub's own with its ?v= for the cache, like every page's stylesheets and scripts */
$pengebyAsset = static fn (string $path): string => $path . '?v=' . filemtime($_SERVER['DOCUMENT_ROOT'] . $path);
$pengebyTheme = 'wp-content/themes/pengeby2018/'; // the game's own stylesheets, pictures and scripts, under the <base>
?>
<!DOCTYPE html>
<html class="no-js" lang="da">
<head>
    <meta charset="utf-8">
    <base href="/assets/pengebyGame/">
    <title>Pengeby - HB Hub</title>
    <meta name="robots" content="noindex">
    <link rel="stylesheet" href="<?= $pengebyTheme ?>css/normalize.css">
    <link rel="stylesheet" href="<?= $pengebyTheme ?>style.css">
    <link rel="stylesheet" href="<?= $pengebyTheme ?>gamestyle.css">
    <link rel="stylesheet" href="<?= $pengebyAsset('/assets/css/pengebyFrame.css') ?>">
    <!-- First, before the game's scripts: the settings they read as they load -->
    <script src="<?= $pengebyAsset('/assets/js/pengebyFrame.js') ?>"></script>
</head>
<body>
    <!-- The intro film (images/Pengeby_Intro_dk.mp4, started by intro.js), with see-through buttons over the ones
         drawn in the film: subtitles, skip and mute -->
    <div id="introvideo">
        <video></video>
        <div id="videoSubtitles">Undertekster</div>
        <div id="showVideoSubtitles"><img src="images/dk/skipintro.png" alt=""></div>
        <div id="skipintrobtn"><img src="images/dk/skipintro.png" alt=""></div>
        <div id="mutebtn"><img src="images/dk/mutebtn.png" alt=""></div>
    </div>
    <!-- The front page: the town gate with the play button, which starts the intro -->
    <div id="container">
        <div id="frontpage">
            <div id="forside-content">
                <img class="forside-bg" src="<?= $pengebyTheme ?>img/forside.jpg" alt="">
                <div class="play-btn" role="button" tabindex="0"><img src="<?= $pengebyTheme ?>img/dk/gotogame.png" alt="Klik her og begynd at spille"></div>
                <img class="sign" src="<?= $pengebyTheme ?>img/dk/sign.png" alt="Pengeby">
                <img class="bubble" src="<?= $pengebyTheme ?>img/dk/bubble.png" alt="">
            </div>
        </div>
    </div>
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
    <script src="<?= $pengebyTheme ?>js/intro.js"></script>
    <script src="<?= $pengebyTheme ?>js/game.js"></script>
</body>
</html>
