<?php
// What the Games home (games/index.php) shows, worked out on the server when the page loads (nothing on it updates
// after that, like the casino home):
// - HBHUB_GAMES_HOME_GAMES: every game in the library, with its name, address, which tab it's under and its words.
//   HBHUB_GAMES_HOME_ART has each game's drawing, written once and used at every size (hbHubGamesHomeArt()).
//   The colours of a game's tile and drawing are in games.css (games-skin-<key>).
// - hbHubGamesHomeTable(): the Continue row at the top, the games the user has going: the multiplayer game they sit
//   at in Matador, Chess, UNO and Doodle Chain (and whether it's their turn), a saved Matador game, today's Wordle
//   while it isn't done, an unfinished Sudoku or Color Connect puzzle, and the games that never end once they have a
//   save in them (Growth out of hand, Ore Mining Inc. and Pengeby).
// - hbHubGamesHomeLive(): for the multiplayer games, how many public games are waiting for players and how many
//   people sit at a game right now. Only numbers, never who.
// - hbHubGamesHomeBests(): the user's own best in each game played alone, whether or not it's on a leaderboard, and
//   their Ore Mining Inc. ore a second and the coins they've earned in all in Growth out of hand.
// The rooms' state holds hidden things (everyone's hand in UNO, the cards' order in Matador), so only what the user
// can see in the game anyway comes out of it: whose turn it is, how many play and the round.
require_once __DIR__ . '/../database.php';
require_once __DIR__ . '/battleships/available.php';
require_once __DIR__ . '/chess/room.php';
require_once __DIR__ . '/uno/room.php';
require_once __DIR__ . '/matador/room.php'; // and save.php
require_once __DIR__ . '/doodle/room.php';
require_once __DIR__ . '/wordle/wordle.php';
require_once __DIR__ . '/minesweeper/minesweeper.php';
require_once __DIR__ . '/sudoku/sudoku.php';
require_once __DIR__ . '/colorConnect/colorConnect.php';
require_once __DIR__ . '/snake/snake.php';
require_once __DIR__ . '/blockfall/blockfall.php';
require_once __DIR__ . '/slope/slope.php';
require_once __DIR__ . '/spaceOreMiner/miner.php'; // which table the saves are in (the dev site has its own)
require_once __DIR__ . '/farm/farm.php'; // the same, and how many chapters there are
require_once __DIR__ . '/pengeby/pengeby.php';

// The library's sections, each with a tab of its own ('group' below), in the order they're shown. "All" shows them all
const HBHUB_GAMES_HOME_BUILD = 'build'; // the two played for weeks, with a save that grows. Their tiles are wider
const HBHUB_GAMES_HOME_TOGETHER = 'together'; // the multiplayer games, with what's going on at them
const HBHUB_GAMES_HOME_PUZZLES = 'puzzles';
const HBHUB_GAMES_HOME_ARCADE = 'arcade';
const HBHUB_GAMES_HOME_GROUPS = [
    HBHUB_GAMES_HOME_BUILD => 'Build and grow',
    HBHUB_GAMES_HOME_TOGETHER => 'With friends',
    HBHUB_GAMES_HOME_PUZZLES => 'Puzzles',
    HBHUB_GAMES_HOME_ARCADE => 'Arcade',
];

// Every game in the library, in the order they're shown in their section (except that a multiplayer game with an open
// public game goes first, hbHubGamesHomeSection()). The key is the game's skin in games.css (games-skin-<key>)
// and its drawing in HBHUB_GAMES_HOME_ART. players: the tag on a multiplayer game's tile. short: what it is in a few
// words, under its name. beta: shows the Beta badge. foot: what the bottom of the tile says instead of "No best yet",
// for a game that never has a best (Solitaire, Doom and Pengeby keep no scores), or '' for no bottom at all
// (Growth out of hand, until there's a chapter to show). cover: a picture (under the web root) that fills the tile's cover instead of its drawing, for a game with real art of its own (Doom's
// box, Pengeby's front page, Growth out of hand's farm); the Continue row still uses the drawing.
const HBHUB_GAMES_HOME_GAMES = [
    'unit01' => [ // being built. Its cover is a drawn farm with a copy of its logo (growthOutOfHandLogo.svg) in it
        'name' => 'Growth out of hand', 'href' => '/games/growth-out-of-hand/', 'group' => HBHUB_GAMES_HOME_BUILD, 'beta' => true,
        'short' => 'Grow a tiny field into a huge farm, with drones to do the work.',
        'foot' => '', 'cover' => '/assets/images/games/growthOutOfHandCover.svg',
    ],
    'miner' => [
        'name' => 'Ore Mining Inc.', 'href' => '/games/ore-mining-inc/', 'group' => HBHUB_GAMES_HOME_BUILD,
        'short' => 'Click the asteroid for ore and build a mining empire.',
    ],
    'uno' => [
        'name' => 'UNO', 'href' => '/games/uno/', 'group' => HBHUB_GAMES_HOME_TOGETHER, 'players' => '2 to 6 players',
        'short' => 'Match the colour or the number, and don\'t forget to call UNO!',
    ],
    'chess' => [
        'name' => 'Chess', 'href' => '/games/chess/', 'group' => HBHUB_GAMES_HOME_TOGETHER, 'players' => '2 players',
        'short' => 'Play a friend, with or without a clock.',
    ],
    'matador' => [
        'name' => 'Matador', 'href' => '/games/matador/', 'group' => HBHUB_GAMES_HOME_TOGETHER, 'players' => '2 to 4 players',
        'short' => 'The Danish board game. Buy streets, build hotels and don\'t go bankrupt.',
    ],
    'battleships' => [
        'name' => 'Battleships', 'href' => '/games/battleships/', 'group' => HBHUB_GAMES_HOME_TOGETHER,
        'players' => '1 or 2 players',
        'short' => 'Read the sonar and find the hidden fleet in 2D or 3D.',
    ],
    'doodle' => [
        'name' => 'Doodle Chain', 'href' => '/games/doodle/', 'group' => HBHUB_GAMES_HOME_TOGETHER, 'players' => '3 to 20 players', 'beta' => true,
        'short' => 'Write, draw, guess, and laugh at how far it got from the start.',
    ],
    'wordle' => [
        'name' => 'Wordle', 'href' => '/games/wordle/', 'group' => HBHUB_GAMES_HOME_PUZZLES,
        'short' => 'Guess the day\'s five-letter word in six tries, in English or Danish.',
    ],
    'sudoku' => [
        'name' => 'Sudoku', 'href' => '/games/sudoku/', 'group' => HBHUB_GAMES_HOME_PUZZLES,
        'short' => 'Fill every row, column and box with 1 to 9.',
    ],
    'colorconnect' => [
        'name' => 'Color Connect', 'href' => '/games/color-connect/', 'group' => HBHUB_GAMES_HOME_PUZZLES,
        'short' => 'Join each pair of dots and fill the whole board.',
    ],
    'minesweeper' => [
        'name' => 'Minesweeper', 'href' => '/games/minesweeper/', 'group' => HBHUB_GAMES_HOME_PUZZLES,
        'short' => 'Clear the board without opening a mine.',
    ],
    'solitaire' => [
        'name' => 'Solitaire', 'href' => '/games/solitaire/', 'group' => HBHUB_GAMES_HOME_PUZZLES,
        'short' => 'Build the four piles up from Ace to King.',
        'foot' => 'No scores, just play',
    ],
    'blockfall' => [ // Tetris, which still has its old name in the code
        'name' => 'Tetris', 'href' => '/games/tetris/', 'group' => HBHUB_GAMES_HOME_ARCADE,
        'short' => 'Stack the falling pieces and clear whole lines.',
    ],
    'snake' => [
        'name' => 'Snake', 'href' => '/games/snake/', 'group' => HBHUB_GAMES_HOME_ARCADE,
        'short' => 'Eat the apples and don\'t crash into your own tail.',
    ],
    'slope' => [
        'name' => 'Slope', 'href' => '/games/slope/', 'group' => HBHUB_GAMES_HOME_ARCADE,
        'short' => 'Roll down an endless neon slope without falling off.',
    ],
    'doom' => [
        'name' => 'Doom (1993)', 'href' => '/games/doom/', 'group' => HBHUB_GAMES_HOME_ARCADE,
        'short' => 'Fight your way out of a moon base overrun by demons.',
        'foot' => 'No scores, just play', 'cover' => '/assets/images/games/doomCover.jpg',
    ],
    'pengeby' => [
        'name' => 'Pengeby', 'href' => '/games/pengeby/', 'group' => HBHUB_GAMES_HOME_ARCADE, 'beta' => true,
        'short' => 'Earn coins doing jobs around town, then spend or save them.',
        'foot' => 'No scores, just play', 'cover' => '/assets/images/games/pengebyCover.jpg',
    ],
];

// Each game's drawing on a 64x64 grid, without the <svg> round it (hbHubGamesHomeArt() adds that). The colours are
// the game's skin in games.css: plain shapes are the drawing's main colour, games-art-mark the game's mark colour, and
// the other games-art-* classes are a game's own.
const HBHUB_GAMES_HOME_ART = [
    'matador' => <<<'SVG'
        <path d="M8 30L24 16l16 14v24H8z"/>
        <rect class="games-art-mark" x="19" y="40" width="10" height="14"/>
        <rect x="34" y="26" width="24" height="24" rx="5" transform="rotate(12 46 38)"/>
        <circle class="games-art-mark" cx="41" cy="33" r="2.6"/>
        <circle class="games-art-mark" cx="47" cy="39" r="2.6"/>
        <circle class="games-art-mark" cx="52" cy="45" r="2.6"/>
        SVG,
    'battleships' => <<<'SVG'
        <path d="M7 33h50L46 46H17zM19 30V20h10V10h5v10h8l5 10z"/>
        <path d="M8 51q6 6 12 0t12 0t12 0t12 0" fill="none" stroke="currentColor" stroke-width="4"/>
        <circle class="games-art-mark" cx="26" cy="25" r="2"/>
        <circle class="games-art-mark" cx="35" cy="25" r="2"/>
        SVG,
    'chess' => <<<'SVG'
        <!-- A queen with a jewel in her crown, and a pawn beside her -->
        <path d="M8 56H36V51H33L29 32H32V28H28L33 14L27 20L22 9L17 20L11 14L16 28H12V32H15L11 51H8Z"/>
        <circle cx="11" cy="13" r="2.4"/>
        <circle cx="22" cy="8" r="2.4"/>
        <circle cx="33" cy="13" r="2.4"/>
        <circle class="games-art-mark" cx="22" cy="23" r="2"/>
        <path d="M38 56H58V51H55C54 45 52 41 52 38H55V35H41V38H44C44 41 42 45 41 51H38Z"/>
        <circle cx="48" cy="28" r="6.5"/>
        SVG,
    'uno' => <<<'SVG'
        <!-- Two cards: a face-down one at the back (black, with UNO in yellow on the red oval, like the
             game's card back) and a Wild Draw Four in front of it: black, with the tilted oval split
             into the four colours, a big white +4 in it and +4 in both corners (the bottom one upside
             down). Both have the white border -->
        <g transform="rotate(-20 32 60)">
            <rect x="19" y="6" width="26" height="40" rx="4"/>
            <rect class="games-art-black" x="21.5" y="8.5" width="21" height="35" rx="2.5"/>
            <ellipse class="games-art-red" cx="32" cy="26" rx="7.5" ry="13" transform="rotate(35 32 26)"/>
            <text class="games-art-logo" x="32" y="28.5" text-anchor="middle" transform="rotate(-25 32 26)">UNO</text>
        </g>
        <g transform="rotate(14 32 60)">
            <rect x="19" y="6" width="26" height="40" rx="4"/>
            <rect class="games-art-black" x="21.5" y="8.5" width="21" height="35" rx="2.5"/>
            <!-- The oval as four quarters, going round clockwise from the top: red, blue, yellow, green
                 (the same order as the wild cards' oval in uno.css) -->
            <g transform="rotate(35 32 26)">
                <path class="games-art-red" d="M32 26V13A7.5 13 0 0 1 39.5 26Z"/>
                <path class="games-art-blue" d="M32 26H39.5A7.5 13 0 0 1 32 39Z"/>
                <path class="games-art-mark" d="M32 26V39A7.5 13 0 0 1 24.5 26Z"/>
                <path class="games-art-green" d="M32 26H24.5A7.5 13 0 0 1 32 13Z"/>
            </g>
            <text class="games-art-number" x="32" y="30.5" text-anchor="middle">+4</text>
            <text class="games-art-corner" x="23.5" y="15.5">+4</text>
            <text class="games-art-corner" transform="translate(40.5 36.5) rotate(180)">+4</text>
        </g>
        SVG,
    'doodle' => <<<'SVG'
        <!-- A speech bubble with a pink squiggle in it, and a yellow pencil drawing next to it -->
        <path d="M8 12h28a4 4 0 0 1 4 4v14a4 4 0 0 1-4 4H20l-8 7v-7H8a4 4 0 0 1-4-4V16a4 4 0 0 1 4-4z"/>
        <path class="games-art-line" d="M11 24c3-5 6 5 9 0s6 5 9 0" stroke-linecap="round"/>
        <g transform="rotate(40 46 42)">
            <rect class="games-art-pencil" x="41" y="22" width="10" height="30" rx="2"/>
            <path class="games-art-wood" d="M41 52h10l-5 9z"/>
            <path class="games-art-tip" d="M44.5 58.5h3L46 61z"/>
            <rect class="games-art-mark" x="41" y="18" width="10" height="5" rx="2"/>
        </g>
        SVG,
    'wordle' => <<<'SVG'
        <rect class="games-art-mark" x="6" y="12" width="15" height="15" rx="3"/>
        <rect x="24.5" y="12" width="15" height="15" rx="3"/>
        <rect class="games-art-mark" x="43" y="12" width="15" height="15" rx="3"/>
        <rect x="6" y="31" width="15" height="15" rx="3"/>
        <rect class="games-art-mark" x="24.5" y="31" width="15" height="15" rx="3"/>
        <rect x="43" y="31" width="15" height="15" rx="3"/>
        SVG,
    'minesweeper' => <<<'SVG'
        <!-- A mine with its eight spikes and a shine on it, and a red flag on its stand next to it -->
        <g transform="translate(24 38)">
            <rect x="-2" y="-19" width="4" height="38" rx="1"/>
            <rect x="-19" y="-2" width="38" height="4" rx="1"/>
            <rect x="-2" y="-16" width="4" height="32" rx="1" transform="rotate(45)"/>
            <rect x="-2" y="-16" width="4" height="32" rx="1" transform="rotate(-45)"/>
            <circle r="12"/>
            <circle class="games-art-shine" cx="-4" cy="-4" r="3"/>
        </g>
        <rect x="49" y="8" width="3" height="26"/>
        <path class="games-art-mark" d="M49 8L62 14L49 20Z"/>
        <rect x="43" y="32" width="15" height="4" rx="1"/>
        SVG,
    'sudoku' => <<<'SVG'
        <!-- A 3x3 box of a Sudoku board, with a few numbers in it and the picked square in the middle -->
        <rect x="6" y="6" width="52" height="52" rx="5"/>
        <rect class="games-art-mark" x="23.5" y="23.5" width="17" height="17" rx="2"/>
        <path class="games-art-grid" d="M23 8V56 M41 8V56 M8 23H56 M8 41H56"/>
        <text class="games-art-digit" x="15" y="20" text-anchor="middle">5</text>
        <text class="games-art-digit" x="49" y="20" text-anchor="middle">3</text>
        <text class="games-art-digit is-light" x="32" y="38" text-anchor="middle">7</text>
        <text class="games-art-digit" x="15" y="56" text-anchor="middle" dy="-2">9</text>
        <text class="games-art-digit" x="49" y="56" text-anchor="middle" dy="-2">1</text>
        SVG,
    'colorconnect' => <<<'SVG'
        <!-- A solved 4x4 board: a red, a blue and a yellow line, each joining its two dots and filling it between them -->
        <rect x="6" y="6" width="52" height="52" rx="5"/>
        <path class="games-art-grid" d="M19 8V56 M32 8V56 M45 8V56 M8 19H56 M8 32H56 M8 45H56"/>
        <path class="games-art-line" d="M12.5 12.5H51.5V25.5"/>
        <path class="games-art-line games-art-blue" d="M12.5 25.5V51.5H25.5V38.5"/>
        <path class="games-art-line games-art-yellow" d="M25.5 25.5H38.5V51.5H51.5V38.5"/>
        <circle class="games-art-mark" cx="12.5" cy="12.5" r="5"/>
        <circle class="games-art-mark" cx="51.5" cy="25.5" r="5"/>
        <circle class="games-art-blue" cx="12.5" cy="25.5" r="5"/>
        <circle class="games-art-blue" cx="25.5" cy="38.5" r="5"/>
        <circle class="games-art-yellow" cx="25.5" cy="25.5" r="5"/>
        <circle class="games-art-yellow" cx="51.5" cy="38.5" r="5"/>
        SVG,
    'solitaire' => <<<'SVG'
        <!-- The game as it's laid out: a column with two face-down cards at the top and a cascade of
             red King, black Queen and red Jack of hearts under them, and next to it a foundation pile
             with the Ace of spades on top -->
        <rect class="games-art-back" x="5" y="2" width="24" height="32" rx="3"/>
        <rect class="games-art-back" x="5" y="7" width="24" height="32" rx="3"/>
        <rect x="5" y="12" width="24" height="32" rx="3"/>
        <text class="games-art-corner games-art-red" x="7.5" y="18.5">K</text>
        <rect x="5" y="20" width="24" height="32" rx="3"/>
        <text class="games-art-corner" x="7.5" y="26.5">Q</text>
        <rect x="5" y="28" width="24" height="32" rx="3"/>
        <text class="games-art-corner games-art-red" x="7.5" y="34.5">J</text>
        <path class="games-art-mark" transform="translate(17 42) scale(0.8)" d="M0 13C-8 7-8 0-3.5 0C-1.5 0-0.5 1.5 0 2.5C0.5 1.5 1.5 0 3.5 0C8 0 8 7 0 13Z"/>
        <rect x="39" y="10" width="24" height="32" rx="3"/>
        <rect x="37.5" y="8.5" width="24" height="32" rx="3"/>
        <rect x="36" y="7" width="24" height="32" rx="3"/>
        <text class="games-art-corner" x="38.5" y="13.5">A</text>
        <path class="games-art-spade" transform="translate(48 16) scale(0.8)" d="M0 0C-8 6-8 13-3.5 13C-1.5 13-0.5 11.5 0 10.5C0.5 11.5 1.5 13 3.5 13C8 13 8 6 0 0Z M0 10L3 17H-3Z"/>
        SVG,
    'snake' => <<<'SVG'
        <!-- A blue snake winding up to the right, with its googly eyes, and the apple it's after -->
        <path class="games-art-body" d="M8 52H22Q28 52 28 46V30Q28 24 34 24H46"/>
        <circle cx="47" cy="24" r="6"/>
        <circle class="games-art-eye" cx="47" cy="19.5" r="3.6"/>
        <circle class="games-art-eye" cx="47" cy="28.5" r="3.6"/>
        <circle class="games-art-pupil" cx="48.4" cy="20.5" r="1.7"/>
        <circle class="games-art-pupil" cx="48.4" cy="29.5" r="1.7"/>
        <path class="games-art-mark" d="M50 44C52 42 58 42 58 49C58 54 55 58 53 58C52 58 51 57.5 50 57.5C49 57.5 48 58 47 58C45 58 42 54 42 49C42 42 48 42 50 44Z"/>
        <path class="games-art-leaf" d="M50.5 42Q52 38 56 38.5Q54.5 42.5 50.5 42Z"/>
        SVG,
    'blockfall' => <<<'SVG'
        <!-- A stack of rounded blocks with one line nearly full, and a piece falling into the gap -->
        <rect class="is-coral" x="20" y="4" width="11" height="11" rx="3"/>
        <rect class="is-coral" x="20" y="16" width="11" height="11" rx="3"/>
        <rect class="is-coral" x="32" y="16" width="11" height="11" rx="3"/>
        <rect class="is-sky" x="6" y="40" width="11" height="11" rx="3"/>
        <rect class="is-sky" x="6" y="52" width="11" height="11" rx="3"/>
        <rect class="is-sky" x="18" y="52" width="11" height="11" rx="3"/>
        <rect class="is-sun" x="42" y="40" width="11" height="11" rx="3"/>
        <rect class="is-sun" x="42" y="52" width="11" height="11" rx="3"/>
        <rect class="is-mint" x="30" y="52" width="11" height="11" rx="3"/>
        <rect class="is-mint" x="54" y="52" width="9" height="11" rx="3"/>
        <rect class="is-violet" x="54" y="40" width="9" height="11" rx="3"/>
        SVG,
    'slope' => <<<'SVG'
        <!-- The game as it looks: a narrow black road with neon green edges and rungs winding off into
             the distance, red wireframe towers far away, and the black ball with its green seams
             rolling down it in front -->
        <g class="games-art-tower">
            <rect x="19" y="9" width="5" height="11"/>
            <path d="M19 13H24 M19 16.5H24 M21.5 9V20"/>
            <rect x="38" y="5" width="6" height="15"/>
            <path d="M38 9H44 M38 12.5H44 M38 16H44 M41 5V20"/>
        </g>
        <path class="games-art-road" d="M14 63C22 40 26 24 29 4H34C33 24 40 40 50 63Z"/>
        <path class="games-art-grid" d="M28.3 11H33.8 M27.3 17H33.9 M26.3 23H34.4"/>
        <circle class="games-art-ball" cx="32" cy="42" r="15"/>
        <path class="games-art-grid" d="M20 33Q32 28 44 33 M17.3 39Q32 46 46.7 39 M32 27Q26 42 32 57"/>
        SVG,
    'doom' => <<<'SVG'
        <!-- Looking down a dark stone corridor at a doorway glowing red at the end of it, with a pistol held
             up in front, from below -->
        <path class="games-art-wall" d="M2 4L22 20V42L2 58Z"/>
        <path class="games-art-wall" d="M62 4L42 20V42L62 58Z"/>
        <path class="games-art-seam" d="M8 9V53 M15 15V47 M56 9V53 M49 15V47"/>
        <rect class="games-art-mark" x="25" y="23" width="14" height="19"/>
        <path d="M27 62L29 46H35L37 62Z"/>
        <rect x="30" y="38" width="4" height="9" rx="1"/>
        <rect class="games-art-sight" x="31" y="36" width="2" height="3"/>
        SVG,
    'pengeby' => <<<'SVG'
        <!-- Pengeby's wooden town gate, two towers and an arch with a sign across it, and a gold coin rolling
             out of it -->
        <path d="M8 60V22L14 12L20 22V30H44V22L50 12L56 22V60H41V48A9 9 0 0 0 23 48V60Z"/>
        <rect class="games-art-sign" x="15" y="26" width="34" height="9" rx="1"/>
        <circle class="games-art-mark" cx="44" cy="52" r="9"/>
        <circle class="games-art-coin" cx="44" cy="52" r="5.5"/>
        SVG,
    'miner' => <<<'SVG'
        <!-- A cratered asteroid with gold ore in it, a pickaxe biting into it and a Golden Comet flying past -->
        <path class="games-art-tail" d="M10.5 15.5L2 2L15.5 10.5Z"/>
        <circle class="games-art-mark" cx="13" cy="13" r="3.5"/>
        <path d="M18 30C20 20 32 16 40 19C48 21 56 26 55 37C55 47 47 56 36 56C26 57 15 51 14 41C13 36 16 33 18 30Z"/>
        <circle class="games-art-crater" cx="25" cy="46" r="4.5"/>
        <circle class="games-art-crater" cx="48" cy="40" r="3"/>
        <circle class="games-art-crater" cx="23" cy="33" r="2.6"/>
        <path class="games-art-mark" d="M33 30L38 27L42 31L40 36L34 37Z"/>
        <path class="games-art-mark" d="M36 44L40 42L42 46L38 49L35 47Z"/>
        <g transform="translate(32 16) rotate(-110)">
            <rect class="games-art-handle" x="-1.6" y="0" width="3.2" height="26" rx="1.6"/>
            <path class="games-art-metal" d="M-13 6Q0 -8 13 6L11 7Q0 -2 -11 7Z"/>
        </g>
        SVG,
    'unit01' => <<<'SVG'
        <!-- A ripe pumpkin, like the O in the game's logo, with its stalk, a leaf and a curl of vine -->
        <ellipse cx="17" cy="39" rx="12" ry="16"/>
        <ellipse cx="47" cy="39" rx="12" ry="16"/>
        <ellipse class="games-art-side" cx="24.5" cy="39" rx="11" ry="18"/>
        <ellipse class="games-art-side" cx="39.5" cy="39" rx="11" ry="18"/>
        <ellipse class="games-art-mark" cx="32" cy="39" rx="8.5" ry="19"/>
        <path class="games-art-leaf" d="M34 21C38 9 50 7 58 11C56 20 46 25 34 21Z"/>
        <path class="games-art-stalk" d="M28.5 23C29.5 16 28 11 24 8L30 5C35 10 36 16 35.5 23Z"/>
        <path class="games-art-vine" d="M28 20C20 13 9 13 8 20C7.5 25 14 26 14.5 21.5"/>
        SVG,
];

/**
 * A game's drawing as an <svg>, hidden from screen readers (the game's name is always next to it).
 */
function hbHubGamesHomeArt(string $game): string
{
    return '<svg class="games-art" viewBox="0 0 64 64" aria-hidden="true">' . "\n" . HBHUB_GAMES_HOME_ART[$game] . "\n" . '</svg>';
}

/**
 * The games in one of the library's sections (HBHUB_GAMES_HOME_BUILD and so on), in the order they're shown: as in
 * HBHUB_GAMES_HOME_GAMES, but the ones with a public game waiting for players first, as those can be joined right now.
 * $live is hbHubGamesHomeLive()'s.
 *
 * @return array<string, array<string, mixed>> the game's key => its entry in HBHUB_GAMES_HOME_GAMES
 */
function hbHubGamesHomeSection(string $group, array $live): array
{
    $games = array_filter(HBHUB_GAMES_HOME_GAMES, static fn (array $game): bool => $game['group'] === $group);
    // uksort keeps the order within each half
    uksort($games, static fn (string $a, string $b): int => (($live[$b]['tables'] ?? 0) > 0) <=> (($live[$a]['tables'] ?? 0) > 0));
    return $games;
}

/**
 * The games the user has going, for the Continue row at the top: the ones where it's their turn first, then the rest in the
 * order below: the ones that never end are last, so they don't push out a game that's waiting. Each is ['game' => key, 'href' => where it goes on, 'detail' => a line about which
 * game it is, 'status' => how it stands, 'isTurn' => whether it's waiting for the user].
 *
 * @return list<array{game: string, href: string, detail: string, status: string, isTurn: bool}>
 */
function hbHubGamesHomeTable(PDO $db, int $userId): array
{
    $pieces = array_merge(
        hbHubGamesHomeMatador($db, $userId),
        hbHubGamesHomeChess($db, $userId),
        hbHubGamesHomeFleet($db, $userId),
        hbHubGamesHomeUno($db, $userId),
        hbHubGamesHomeDoodle($db, $userId),
        hbHubGamesHomeWordle($db, $userId),
        hbHubGamesHomePuzzle('sudoku', hbHubSudokuCurrent($db, $userId), HBHUB_SUDOKU_LEVELS, 'hbHubSudokuTime'),
        hbHubGamesHomePuzzle('colorconnect', hbHubColorConnectCurrent($db, $userId), HBHUB_COLOR_CONNECT_LEVELS, 'hbHubColorConnectTime'),
        hbHubGamesHomeFarm($db, $userId),
        hbHubGamesHomeMine($db, $userId),
        hbHubGamesHomePengeby($db, $userId),
    );

    // Their turn first; usort keeps the order within each half
    usort($pieces, static fn (array $a, array $b): int => $b['isTurn'] <=> $a['isTurn']);
    return $pieces;
}

/**
 * One game on the Continue row.
 */
function hbHubGamesHomePiece(string $game, string $href, string $detail, string $status, bool $isTurn = false): array
{
    return ['game' => $game, 'href' => $href, 'detail' => $detail, 'status' => $status, 'isTurn' => $isTurn];
}

/**
 * How many players a room's state has, as "4 players".
 */
function hbHubGamesHomePlayers(array $players): string
{
    $count = count($players);
    return $count . ($count === 1 ? ' player' : ' players');
}

/**
 * The Matador game the user sits at, or else their saved game when nobody is playing it.
 */
function hbHubGamesHomeMatador(PDO $db, int $userId): array
{
    $seat = hbHubMatadorUserSeat($db, $userId);
    $room = $seat !== null ? hbHubMatadorRoom($db, $seat['roomId']) : null;
    if ($room !== null) {
        $state = $room['state'];
        $href = '/games/matador/game?room=' . $room['roomId'];
        $players = array_filter($state['players'] ?? [], static fn (array $player): bool => ($player['userId'] ?? null) !== null);
        $detail = hbHubGamesHomePlayers($players);
        return [match ($state['phase'] ?? null) {
            'playing' => ($state['turn']['seat'] ?? null) === $seat['seat']
                ? hbHubGamesHomePiece('matador', $href, $detail . ', round ' . (int) ($state['round'] ?? 1), 'Your turn', true)
                : hbHubGamesHomePiece('matador', $href, $detail . ', round ' . (int) ($state['round'] ?? 1), 'Playing'),
            'ended' => hbHubGamesHomePiece('matador', $href, $detail, 'Game over'),
            default => hbHubGamesHomePiece('matador', $href, $detail, 'Waiting for players'), // lobby, resume
        }];
    }

    $save = hbHubMatadorSaveOf($db, $userId);
    if ($save === null || $save['isPlaying']) {
        return [];
    }
    return [hbHubGamesHomePiece('matador', '/games/matador/', $save['name'] . ', round ' . $save['round'], 'Saved game')];
}

/**
 * The chess game the user sits at.
 */
function hbHubGamesHomeChess(PDO $db, int $userId): array
{
    $seat = hbHubChessUserSeat($db, $userId);
    $room = $seat !== null ? hbHubChessRoom($db, $seat['roomId']) : null;
    if ($room === null) {
        return [];
    }

    $state = $room['state'];
    $href = '/games/chess/game?room=' . $room['roomId'];
    $game = $state['game'] ?? null;
    if (($state['phase'] ?? null) !== 'playing' || $game === null) {
        $status = match (true) {
            ($state['phase'] ?? null) === 'ended' => 'Game over',
            count($state['players'] ?? []) < HBHUB_CHESS_SEATS => 'Waiting for a player',
            default => 'Waiting to start',
        };
        return [hbHubGamesHomePiece('chess', $href, $room['roomName'], $status)];
    }

    $isWhite = ($game['white']['userId'] ?? null) === $userId;
    $opponent = $isWhite ? ($game['black']['name'] ?? '') : ($game['white']['name'] ?? '');
    $isTurn = ($game['position']['turn'] ?? null) === ($isWhite ? 'w' : 'b');
    return [hbHubGamesHomePiece('chess', $href, 'Against ' . $opponent, $isTurn ? 'Your move' : 'Their move', $isTurn)];
}

/**
 * The UNO game the user sits at.
 */
function hbHubGamesHomeUno(PDO $db, int $userId): array
{
    $seat = hbHubUnoUserSeat($db, $userId);
    $room = $seat !== null ? hbHubUnoRoom($db, $seat['roomId']) : null;
    if ($room === null) {
        return [];
    }

    $state = $room['state'];
    $href = '/games/uno/game?room=' . $room['roomId'];
    $detail = hbHubGamesHomePlayers($state['players'] ?? []);
    if (($state['phase'] ?? null) !== 'playing') {
        return [hbHubGamesHomePiece('uno', $href, $detail, ($state['phase'] ?? null) === 'ended' ? 'Game over' : 'Waiting to start')];
    }

    $isTurn = ($state['game']['turn']['seat'] ?? null) === $seat['seat'];
    return [hbHubGamesHomePiece('uno', $href, $detail, $isTurn ? 'Your turn' : 'Playing', $isTurn)];
}

/**
 * The Doodle Chain game the user sits at. Every step is everyone's at once: it's the user's turn until they've handed
 * in theirs.
 */
function hbHubGamesHomeDoodle(PDO $db, int $userId): array
{
    $seat = hbHubDoodleUserSeat($db, $userId);
    $room = $seat !== null ? hbHubDoodleRoom($db, $seat['roomId']) : null;
    if ($room === null) {
        return [];
    }

    $state = $room['state'];
    $href = '/games/doodle/game?room=' . $room['roomId'];
    $detail = hbHubGamesHomePlayers($state['players'] ?? []);
    $game = $state['game'] ?? null;
    return [match (true) {
        ($state['phase'] ?? null) === 'reveal' => hbHubGamesHomePiece('doodle', $href, $detail, 'Showing the chains'),
        ($state['phase'] ?? null) !== 'playing' || $game === null => hbHubGamesHomePiece('doodle', $href, $detail, 'Waiting to start'),
        !in_array($userId, $game['order'] ?? [], true) => hbHubGamesHomePiece('doodle', $href, $detail, 'Waiting for the next game'),
        in_array($userId, $game['done'] ?? [], true) => hbHubGamesHomePiece('doodle', $href, $detail, 'Waiting for the others'),
        (int) ($game['step'] ?? 0) % 2 === 0 => hbHubGamesHomePiece('doodle', $href, $detail, 'Your turn to write', true),
        default => hbHubGamesHomePiece('doodle', $href, $detail, 'Your turn to draw', true),
    }];
}

/**
 * Today's Wordle, in the first language the user hasn't finished today (none once both are done).
 */
function hbHubGamesHomeWordle(PDO $db, int $userId): array
{
    $today = hbHubWordleToday();
    foreach (HBHUB_WORDLE_LANGUAGES as $language => $languageName) {
        $game = hbHubWordleGame($db, $userId, $language, $today);
        if ($game !== null && $game['result'] !== HBHUB_WORDLE_PLAYING) {
            continue;
        }
        $guesses = $game !== null ? count($game['guesses']) : 0;
        return [hbHubGamesHomePiece('wordle', '/games/wordle/?lang=' . $language, 'Today\'s ' . $languageName . ' word',
            $guesses === 0 ? 'Not played yet' : $guesses . ' of ' . HBHUB_WORDLE_TRIES . ' guesses')];
    }
    return [];
}

/**
 * An unfinished Sudoku or Color Connect puzzle (hbHubSudokuCurrent() / hbHubColorConnectCurrent()). $levels is the
 * game's list of levels, and $time how it writes a time.
 */
function hbHubGamesHomePuzzle(string $game, ?array $current, array $levels, callable $time): array
{
    if ($current === null) {
        return [];
    }
    $levelName = '';
    foreach ($levels as $level) {
        if ($level['key'] === $current['level']) {
            $levelName = $level['name'];
        }
    }
    return [hbHubGamesHomePiece($game, HBHUB_GAMES_HOME_GAMES[$game]['href'], trim($levelName . ' puzzle'), $time($current['ms']) . ' played')];
}

/**
 * How far the user's farm in Growth out of hand is, or null when they have none: the chapter they're in, and whether it's in
 * Free play, which has no chapters. The chapter is one more than there are after the last, and 0 in a save from before
 * there were chapters, until the game is opened again.
 *
 * @return array{chapter: int, isFree: bool}|null
 */
function hbHubGamesHomeFarmChapter(PDO $db, int $userId): ?array
{
    // Only those two, as the whole farm is a lot of JSON
    $statement = $db->prepare('SELECT saveState->>\'$.chapter\', saveState->>\'$.mode\' FROM ' . hbHubFarmSavesTable() . ' WHERE userId = ?');
    $statement->execute([$userId]);
    $row = $statement->fetch(PDO::FETCH_NUM);
    return $row ? ['chapter' => (int) $row[0], 'isFree' => $row[1] === 'free'] : null;
}

/**
 * The coins the user's farm in Growth out of hand has earned in all (not what they have now), in words, or null when they
 * have no farm. It's that farm's own, so it's another number after a new game or a loaded slot.
 */
function hbHubGamesHomeFarmCoins(PDO $db, int $userId): ?string
{
    $statement = $db->prepare('SELECT saveCoinsAllTime FROM ' . hbHubFarmSavesTable() . ' WHERE userId = ?');
    $statement->execute([$userId]);
    $coins = $statement->fetchColumn();
    return $coins === false ? null : hbHubGamesHomeBigNumber((float) $coins);
}

/**
 * The user's farm in Growth out of hand, with the chapter they're in, or that it's in Free play.
 */
function hbHubGamesHomeFarm(PDO $db, int $userId): array
{
    $farm = hbHubGamesHomeFarmChapter($db, $userId);
    if ($farm === null) {
        return [];
    }
    $detail = match (true) {
        $farm['isFree'] => 'Free play',
        $farm['chapter'] < 1 => 'Your farm',
        $farm['chapter'] > count(HBHUB_FARM_CHAPTERS) => 'All chapters done',
        default => 'Chapter ' . $farm['chapter'],
    };
    return [hbHubGamesHomePiece('unit01', HBHUB_GAMES_HOME_GAMES['unit01']['href'], $detail, 'Saved game')];
}

/**
 * The user's company in Ore Mining Inc., with how fast it mines.
 */
function hbHubGamesHomeMine(PDO $db, int $userId): array
{
    $perSecond = hbHubGamesHomeMiner($db, $userId);
    return $perSecond === null ? []
        : [hbHubGamesHomePiece('miner', HBHUB_GAMES_HOME_GAMES['miner']['href'], $perSecond . ' ore/s', 'Saved game')];
}

/**
 * The user's character in Pengeby.
 */
function hbHubGamesHomePengeby(PDO $db, int $userId): array
{
    return hbHubPengebyLoad($db, $userId) === null ? []
        : [hbHubGamesHomePiece('pengeby', HBHUB_GAMES_HOME_GAMES['pengeby']['href'], 'Your character', 'Saved game')];
}

/**
 * A big number in words, like the game writes it: 1,234 under a million, then 1.23 million and so on, and the
 * scientific way past the decillions (hbHubMinerScientific()).
 */
function hbHubGamesHomeBigNumber(float $number): string
{
    $words = ['decillion', 'nonillion', 'octillion', 'septillion', 'sextillion', 'quintillion', 'quadrillion', 'trillion', 'billion', 'million'];
    if ($number >= 1e36) {
        return hbHubMinerScientific($number);
    }
    foreach ($words as $index => $word) {
        $size = (float) ('1e' . (3 * (count($words) - 1 - $index) + 6)); // parsed rather than 10 ** n, so it's exact
        if ($number >= $size) {
            return number_format($number / $size, 2) . ' ' . $word;
        }
    }
    return number_format(floor($number));
}

function hbHubGamesHomeFleet(PDO $db, int $userId): array
{
    if (!hbHubBattleshipsAvailable($db)) {
        return [];
    }
    $query = $db->prepare('SELECT roomView, roomPhase FROM `HBHub-BattleshipsSeats`
        JOIN `HBHub-BattleshipsRooms` USING (roomId) WHERE userId = ?');
    $query->execute([$userId]);
    $room = $query->fetch();
    return $room ? [hbHubGamesHomePiece('battleships', '/games/battleships/', $room['roomView'] . ' Battleships',
        [1 => 'Waiting for a player', 2 => 'Resume game', 3 => 'View result'][$room['roomPhase']])] : [];
}

/**
 * Counts of open tables and recently active players per multiplayer game.
 * @return array<string, array{tables: int, players: int}>
 */
function hbHubGamesHomeLive(PDO $db): array
{
    $games = [ // key => [the start of its tables' names, its public roomType, its waiting roomPhase, grace seconds]
        'matador' => ['Matador', HBHUB_MATADOR_ROOM_PUBLIC, HBHUB_MATADOR_PHASES['lobby'], HBHUB_MATADOR_GRACE_SECONDS],
        'battleships' => ['Battleships', 1, 1, 90],
        'chess' => ['Chess', HBHUB_CHESS_ROOM_PUBLIC, HBHUB_CHESS_PHASES['lobby'], HBHUB_CHESS_GRACE_SECONDS],
        'uno' => ['Uno', HBHUB_UNO_ROOM_PUBLIC, HBHUB_UNO_PHASES['lobby'], HBHUB_UNO_GRACE_SECONDS],
        'doodle' => ['Doodle', HBHUB_DOODLE_ROOM_PUBLIC, HBHUB_DOODLE_PHASES['lobby'], HBHUB_DOODLE_GRACE_SECONDS],
    ];

    $live = [];
    foreach ($games as $game => [$table, $publicType, $lobbyPhase, $graceSeconds]) {
        if ($game === 'battleships' && !hbHubBattleshipsAvailable($db)) {
            continue;
        }
        $statement = $db->prepare('SELECT
            (SELECT COUNT(*) FROM `HBHub-' . $table . 'Rooms` r WHERE r.roomType = ? AND r.roomPhase = ?
                AND EXISTS (SELECT 1 FROM `HBHub-' . $table . 'Seats` s WHERE s.roomId = r.roomId)) AS tables,
            (SELECT COUNT(*) FROM `HBHub-' . $table . 'Seats`
                WHERE seatLastSeenTimestamp > UTC_TIMESTAMP() - INTERVAL ' . (int) $graceSeconds . ' SECOND) AS players');
        $statement->execute([$publicType, $lobbyPhase]);
        $counts = $statement->fetch();
        $live[$game] = ['tables' => (int) $counts['tables'], 'players' => (int) $counts['players']];
    }
    return $live;
}

/**
 * The user's own best in each game played alone: [key => ['label' => what it is, 'value' => the best]], or null for a
 * game they have no best in yet. Ore Mining Inc.'s is its ore a second, and Growth out of hand's
 * the coins their farm has earned in all. A game that has levels shows the hardest one they've done.
 *
 * @return array<string, ?array{label: string, value: string}>
 */
function hbHubGamesHomeBests(PDO $db, int $userId): array
{
    $bests = [];

    // Wordle: the longest current streak of the two languages, once they've played
    $played = 0;
    $streak = 0;
    foreach (array_keys(HBHUB_WORDLE_LANGUAGES) as $language) {
        $stats = hbHubWordleUserStats($db, $userId, $language);
        $played += $stats['played'];
        $streak = max($streak, $stats['currentStreak']);
    }
    $bests['wordle'] = $played > 0 ? ['label' => 'Streak', 'value' => $streak . ($streak === 1 ? ' day' : ' days')] : null;

    // Minesweeper: the fastest win on the biggest board they've won
    $bests['minesweeper'] = null;
    foreach (array_reverse(HBHUB_MINESWEEPER_SIZES, true) as $size => $info) {
        $ms = hbHubMinesweeperBest($db, $userId, $size);
        if ($ms !== null) {
            $bests['minesweeper'] = ['label' => 'Fastest on ' . $info['name'], 'value' => hbHubMinesweeperTime($ms)];
            break;
        }
    }

    // Sudoku and Color Connect: the fastest solve on the hardest level solved
    foreach ([
        'sudoku' => [hbHubSudokuBest($db, $userId), HBHUB_SUDOKU_LEVELS, 'hbHubSudokuTime'],
        'colorconnect' => [hbHubColorConnectBest($db, $userId), HBHUB_COLOR_CONNECT_LEVELS, 'hbHubColorConnectTime'],
    ] as $game => [$times, $levels, $time]) {
        $bests[$game] = null;
        if ($times !== []) {
            $level = max(array_keys($times));
            $bests[$game] = ['label' => 'Fastest on ' . ($levels[$level]['name'] ?? ''), 'value' => $time($times[$level])];
        }
    }

    // Solitaire doesn't keep scores yet (its tile says so: 'foot'). When it does, its best goes here, like the others,
    // and its 'foot' goes away
    $bests['solitaire'] = null;

    // Snake: the best score on the fastest speed played
    $bests['snake'] = null;
    $snake = hbHubSnakeBests($db, $userId);
    foreach (array_reverse(HBHUB_SNAKE_SPEEDS) as $speed) {
        $apples = $snake[$speed['key']] ?? 0;
        if ($apples > 0) {
            $bests['snake'] = ['label' => 'Best on ' . $speed['name'], 'value' => number_format($apples) . ($apples === 1 ? ' apple' : ' apples')];
            break;
        }
    }

    // Tetris and Slope: the best score
    $tetris = hbHubBlockfallBest($db, $userId);
    $bests['blockfall'] = $tetris > 0 ? ['label' => 'Best score', 'value' => number_format($tetris)] : null;
    $slope = hbHubSlopeBest($db, $userId);
    $bests['slope'] = $slope > 0 ? ['label' => 'Best score', 'value' => number_format($slope)] : null;

    // Doom runs in the browser only and keeps nothing on the server, so it has no best (its tile says so: 'foot')
    $bests['doom'] = null;

    // Pengeby too: it saves your character, but there's no score in it, so it has no best either ('foot')
    $bests['pengeby'] = null;

    // Ore Mining Inc.: how fast their company mines
    $perSecond = hbHubGamesHomeMiner($db, $userId);
    $bests['miner'] = $perSecond !== null ? ['label' => 'Ore a second', 'value' => $perSecond] : null;

    // Growth out of hand: the coins their farm has earned in all
    $coins = hbHubGamesHomeFarmCoins($db, $userId);
    $bests['unit01'] = $coins !== null ? ['label' => 'Coins earned', 'value' => $coins] : null;

    return $bests;
}

/**
 * The user's Ore Mining Inc. ore per second, in words, or null before they've played.
 */
function hbHubGamesHomeMiner(PDO $db, int $userId): ?string
{
    $statement = $db->prepare('SELECT saveOrePerSecond FROM ' . hbHubMinerSavesTable() . ' WHERE userId = ?');
    $statement->execute([$userId]);
    $perSecond = $statement->fetchColumn();
    return $perSecond === false ? null : hbHubGamesHomeBigNumber((float) $perSecond);
}
