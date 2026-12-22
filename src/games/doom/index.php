<?php
// Doom: the shareware version of id Software's Doom (1993, Episode 1), played in mrdoob's three-doom, a port of Doom's
// C source to JavaScript and Three.js (see the credits). This is a normal Games page (side bar, back link, title) with
// the game right on the page, like Slope. Its files are in assets/games/doomGame/ (README.md there says where they're from
// and what HB Hub changed): src/i_main.js starts it, and it draws in #container (Three.js' WebGL canvas, which it adds)
// with #overlay on top (its 2D screens: menus, status bar, automap), both in .doom-screen, sized by assets/css/doom.css
// as tall as the screen; assets/js/doom.js scrolls the page to it when it's clicked.
// It has a tile on the Games home (games-skin-doom in games.css), but no leaderboard and nothing on the server: the
// game runs in the browser only, and keeps its settings and saved games in localStorage (doom:defaults, doom:save:<slot>,
// on the privacy page). The game's own menu (Esc) has its sound volumes, so there's no Sound button.
// The site's CSP needs nothing extra (no eval, no workers, no import map: Three.js is served from assets/games/doomGame/three/).
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/session.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/access.php';
hbHubGamesPage($hbHubUser); // blocked in settings, or not open yet
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/header.php'; ?>
    <link rel="stylesheet" href="/assets/css/casino.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/casino.css') ?>">
    <link rel="stylesheet" href="/assets/css/games.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/games.css') ?>">
    <link rel="stylesheet" href="/assets/css/doom.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/doom.css') ?>">
    <script type="module" src="/assets/games/doomGame/src/i_main.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/games/doomGame/src/i_main.js') ?>"></script>
    <script src="/assets/js/doom.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/js/doom.js') ?>" defer></script>
    <title>Doom (1993) - HB Hub</title>
    <meta name="robots" content="noindex">
    <meta name="description" content="Play Doom (1993) on the HB Hub">
</head>
<body>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/navPanel.php'; ?>
    <main class="casino games doom">
        <a class="casino-back" href="/games/"><?= hbHubIcon('arrow-left') ?> Games</a>
        <div class="casino-title-row">
            <h1>Doom (1993)</h1>
        </div>
        <p class="casino-intro">
            The first episode of the 1993 shooter. Click the game to play: move with WASD or the arrow keys, aim with the
            mouse, fire with a click or Ctrl, open doors with Space, run with Shift, and open the menu with Esc.
        </p>
        <!-- The game adds its WebGL canvas to #container; #overlay is its 2D layer on top -->
        <div class="doom-screen">
            <div id="container"></div>
            <canvas id="overlay"></canvas>
        </div>
    </main>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/footer.php'; ?>
</body>
</html>
