<?php
// Games home (the Games section): the games to play. Games use their own money inside each game, not the casino's chips.
// The pages share the casino's look (casino.css) for cards, buttons and forms, with games.css on top. Each game's card
// has a coloured cover with its name and a drawing of it (casino-game-<name> in casino.css).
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
    <title>Games - HB Hub</title>
    <meta name="robots" content="noindex">
    <meta name="description" content="Games page for the HB Hub">
</head>
<body>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/navPanel.php'; ?>
    <main class="casino games">
        <div class="casino-hero">
            <p class="casino-kicker">Play with your friends</p>
            <h1>Games</h1>
        </div>
        <p class="casino-intro">Board games, card games and a few to play on your own, all on the HB Hub.</p>

        <section class="casino-games" aria-labelledby="games-list-title">
            <h2 id="games-list-title" class="games-visually-hidden">Games</h2>
            <ul class="casino-game-list">
                <li>
                    <a class="casino-game casino-game-matador" href="/games/matador/">
                        <span class="casino-game-cover">
                            <span class="casino-game-kicker">2 to 4 players</span>
                            <span class="casino-game-name">Matador</span>
                            <svg class="casino-game-art" viewBox="0 0 64 64" aria-hidden="true">
                                <path d="M8 30L24 16l16 14v24H8z"/>
                                <rect class="casino-game-art-mark" x="19" y="40" width="10" height="14"/>
                                <rect x="34" y="26" width="24" height="24" rx="5" transform="rotate(12 46 38)"/>
                                <circle class="casino-game-art-mark" cx="41" cy="33" r="2.6"/>
                                <circle class="casino-game-art-mark" cx="47" cy="39" r="2.6"/>
                                <circle class="casino-game-art-mark" cx="52" cy="45" r="2.6"/>
                            </svg>
                        </span>
                        <span class="casino-game-text">The classic Danish board game. Buy streets in Copenhagen, build houses and hotels, and don't go bankrupt.</span>
                    </a>
                </li>
                <li>
                    <a class="casino-game casino-game-chess" href="/games/chess/">
                        <span class="casino-game-cover">
                            <span class="casino-game-kicker">2 players</span>
                            <span class="casino-game-name">Chess</span>
                            <svg class="casino-game-art" viewBox="0 0 64 64" aria-hidden="true">
                                <!-- A queen with a jewel in her crown, and a pawn beside her -->
                                <path d="M8 56H36V51H33L29 32H32V28H28L33 14L27 20L22 9L17 20L11 14L16 28H12V32H15L11 51H8Z"/>
                                <circle cx="11" cy="13" r="2.4"/>
                                <circle cx="22" cy="8" r="2.4"/>
                                <circle cx="33" cy="13" r="2.4"/>
                                <circle class="casino-game-art-mark" cx="22" cy="23" r="2"/>
                                <path d="M38 56H58V51H55C54 45 52 41 52 38H55V35H41V38H44C44 41 42 45 41 51H38Z"/>
                                <circle cx="48" cy="28" r="6.5"/>
                            </svg>
                        </span>
                        <span class="casino-game-text">Play chess against your friends, with or without a clock. Draw offers, rematches and a leaderboard.</span>
                    </a>
                </li>
                <li>
                    <a class="casino-game casino-game-uno" href="/games/uno/">
                        <span class="casino-game-cover">
                            <span class="casino-game-kicker">2 to 6 players</span>
                            <span class="casino-game-name">UNO <span class="casino-game-badge">Beta</span></span>
                            <svg class="casino-game-art" viewBox="0 0 64 64" aria-hidden="true">
                                <!-- Two cards: a face-down one at the back (black, with UNO in yellow on the red oval, like the
                                     game's card back) and a Wild Draw Four in front of it: black, with the tilted oval split
                                     into the four colours, a big white +4 in it and +4 in both corners (the bottom one upside
                                     down). Both have the white border -->
                                <g transform="rotate(-20 32 60)">
                                    <rect x="19" y="6" width="26" height="40" rx="4"/>
                                    <rect class="casino-game-art-black" x="21.5" y="8.5" width="21" height="35" rx="2.5"/>
                                    <ellipse class="casino-game-art-red" cx="32" cy="26" rx="7.5" ry="13" transform="rotate(35 32 26)"/>
                                    <text class="casino-game-art-logo" x="32" y="28.5" text-anchor="middle" transform="rotate(-25 32 26)">UNO</text>
                                </g>
                                <g transform="rotate(14 32 60)">
                                    <rect x="19" y="6" width="26" height="40" rx="4"/>
                                    <rect class="casino-game-art-black" x="21.5" y="8.5" width="21" height="35" rx="2.5"/>
                                    <!-- The oval as four quarters, going round clockwise from the top: red, blue, yellow, green
                                         (the same order as the wild cards' oval in uno.css) -->
                                    <g transform="rotate(35 32 26)">
                                        <path class="casino-game-art-red" d="M32 26V13A7.5 13 0 0 1 39.5 26Z"/>
                                        <path class="casino-game-art-blue" d="M32 26H39.5A7.5 13 0 0 1 32 39Z"/>
                                        <path class="casino-game-art-mark" d="M32 26V39A7.5 13 0 0 1 24.5 26Z"/>
                                        <path class="casino-game-art-green" d="M32 26H24.5A7.5 13 0 0 1 32 13Z"/>
                                    </g>
                                    <text class="casino-game-art-number" x="32" y="30.5" text-anchor="middle">+4</text>
                                    <text class="casino-game-art-corner" x="23.5" y="15.5">+4</text>
                                    <text class="casino-game-art-corner" transform="translate(40.5 36.5) rotate(180)">+4</text>
                                </g>
                            </svg>
                        </span>
                        <span class="casino-game-text">Match the colour or the number, hit your friends with Draw Fours, and don't forget to call UNO!</span>
                    </a>
                </li>
                <li>
                    <a class="casino-game casino-game-doodle" href="/games/doodle/">
                        <span class="casino-game-cover">
                            <span class="casino-game-kicker">3 to 10 players</span>
                            <span class="casino-game-name">Doodle Chain <span class="casino-game-badge">Beta</span></span>
                            <svg class="casino-game-art" viewBox="0 0 64 64" aria-hidden="true">
                                <!-- A speech bubble with a pink squiggle in it, and a yellow pencil drawing next to it -->
                                <path d="M8 12h28a4 4 0 0 1 4 4v14a4 4 0 0 1-4 4H20l-8 7v-7H8a4 4 0 0 1-4-4V16a4 4 0 0 1 4-4z"/>
                                <path class="casino-game-art-line" d="M11 24c3-5 6 5 9 0s6 5 9 0" stroke-linecap="round"/>
                                <g transform="rotate(40 46 42)">
                                    <rect class="casino-game-art-pencil" x="41" y="22" width="10" height="30" rx="2"/>
                                    <path class="casino-game-art-wood" d="M41 52h10l-5 9z"/>
                                    <path class="casino-game-art-tip" d="M44.5 58.5h3L46 61z"/>
                                    <rect class="casino-game-art-mark" x="41" y="18" width="10" height="5" rx="2"/>
                                </g>
                            </svg>
                        </span>
                        <span class="casino-game-text">Write something, draw what you're given, guess what the drawing is, and laugh at how far it got from the start.</span>
                    </a>
                </li>
                <li>
                    <a class="casino-game casino-game-wordle" href="/games/wordle/">
                        <span class="casino-game-cover">
                            <span class="casino-game-kicker">Word puzzle</span>
                            <span class="casino-game-name">Wordle</span>
                            <svg class="casino-game-art" viewBox="0 0 64 64" aria-hidden="true">
                                <rect class="casino-game-art-mark" x="6" y="12" width="15" height="15" rx="3"/>
                                <rect x="24.5" y="12" width="15" height="15" rx="3"/>
                                <rect class="casino-game-art-mark" x="43" y="12" width="15" height="15" rx="3"/>
                                <rect x="6" y="31" width="15" height="15" rx="3"/>
                                <rect class="casino-game-art-mark" x="24.5" y="31" width="15" height="15" rx="3"/>
                                <rect x="43" y="31" width="15" height="15" rx="3"/>
                            </svg>
                        </span>
                        <span class="casino-game-text">Guess the daily five-letter word in six tries, in English and in Danish. Keep your streak going and climb the leaderboards.</span>
                    </a>
                </li>
                <li>
                    <a class="casino-game casino-game-minesweeper" href="/games/minesweeper/">
                        <span class="casino-game-cover">
                            <span class="casino-game-kicker">Logic puzzle</span>
                            <span class="casino-game-name">Minesweeper</span>
                            <svg class="casino-game-art" viewBox="0 0 64 64" aria-hidden="true">
                                <!-- A mine with its eight spikes and a shine on it, and a red flag on its stand next to it -->
                                <g transform="translate(24 38)">
                                    <rect x="-2" y="-19" width="4" height="38" rx="1"/>
                                    <rect x="-19" y="-2" width="38" height="4" rx="1"/>
                                    <rect x="-2" y="-16" width="4" height="32" rx="1" transform="rotate(45)"/>
                                    <rect x="-2" y="-16" width="4" height="32" rx="1" transform="rotate(-45)"/>
                                    <circle r="12"/>
                                    <circle class="casino-game-art-shine" cx="-4" cy="-4" r="3"/>
                                </g>
                                <rect x="49" y="8" width="3" height="26"/>
                                <path class="casino-game-art-mark" d="M49 8L62 14L49 20Z"/>
                                <rect x="43" y="32" width="15" height="4" rx="1"/>
                            </svg>
                        </span>
                        <span class="casino-game-text">The classic, Windows 95 look and all. Clear the board without opening a mine, on Easy, Medium or Hard, and race for the fastest time on the leaderboards.</span>
                    </a>
                </li>
                <li>
                    <a class="casino-game casino-game-sudoku" href="/games/sudoku/">
                        <span class="casino-game-cover">
                            <span class="casino-game-kicker">Number puzzle</span>
                            <span class="casino-game-name">Sudoku</span>
                            <svg class="casino-game-art" viewBox="0 0 64 64" aria-hidden="true">
                                <!-- A 3x3 box of a Sudoku board, with a few numbers in it and the picked square in the middle -->
                                <rect x="6" y="6" width="52" height="52" rx="5"/>
                                <rect class="casino-game-art-mark" x="23.5" y="23.5" width="17" height="17" rx="2"/>
                                <path class="casino-game-art-grid" d="M23 8V56 M41 8V56 M8 23H56 M8 41H56"/>
                                <text class="casino-game-art-digit" x="15" y="20" text-anchor="middle">5</text>
                                <text class="casino-game-art-digit" x="49" y="20" text-anchor="middle">3</text>
                                <text class="casino-game-art-digit is-light" x="32" y="38" text-anchor="middle">7</text>
                                <text class="casino-game-art-digit" x="15" y="56" text-anchor="middle" dy="-2">9</text>
                                <text class="casino-game-art-digit" x="49" y="56" text-anchor="middle" dy="-2">1</text>
                            </svg>
                        </span>
                        <span class="casino-game-text">Fill the board with 1 to 9 in every row, column and box. A new puzzle every time, from Easy to Expert, and a leaderboard for the fastest solves.</span>
                    </a>
                </li>
                <li>
                    <a class="casino-game casino-game-colorconnect" href="/games/color-connect/">
                        <span class="casino-game-cover">
                            <span class="casino-game-kicker">Line puzzle</span>
                            <span class="casino-game-name">Color Connect</span>
                            <svg class="casino-game-art" viewBox="0 0 64 64" aria-hidden="true">
                                <!-- A solved 4x4 board: a red, a blue and a yellow line, each joining its two dots and filling it between them -->
                                <rect x="6" y="6" width="52" height="52" rx="5"/>
                                <path class="casino-game-art-grid" d="M19 8V56 M32 8V56 M45 8V56 M8 19H56 M8 32H56 M8 45H56"/>
                                <path class="casino-game-art-line" d="M12.5 12.5H51.5V25.5"/>
                                <path class="casino-game-art-line casino-game-art-blue" d="M12.5 25.5V51.5H25.5V38.5"/>
                                <path class="casino-game-art-line casino-game-art-yellow" d="M25.5 25.5H38.5V51.5H51.5V38.5"/>
                                <circle class="casino-game-art-mark" cx="12.5" cy="12.5" r="5"/>
                                <circle class="casino-game-art-mark" cx="51.5" cy="25.5" r="5"/>
                                <circle class="casino-game-art-blue" cx="12.5" cy="25.5" r="5"/>
                                <circle class="casino-game-art-blue" cx="25.5" cy="38.5" r="5"/>
                                <circle class="casino-game-art-yellow" cx="25.5" cy="25.5" r="5"/>
                                <circle class="casino-game-art-yellow" cx="51.5" cy="38.5" r="5"/>
                            </svg>
                        </span>
                        <span class="casino-game-text">Join each pair of dots with a line and fill the whole board without crossing. A new puzzle every time, from 5&times;5 to 12&times;12, and a leaderboard for the fastest solves.</span>
                    </a>
                </li>
                <li>
                    <a class="casino-game casino-game-solitaire" href="/games/solitaire/">
                        <span class="casino-game-cover">
                            <span class="casino-game-kicker">Card game</span>
                            <span class="casino-game-name">Solitaire</span>
                            <svg class="casino-game-art" viewBox="0 0 64 64" aria-hidden="true">
                                <!-- The game as it's laid out: a column with two face-down cards at the top and a cascade of
                                     red King, black Queen and red Jack of hearts under them, and next to it a foundation pile
                                     with the Ace of spades on top -->
                                <rect class="casino-game-art-back" x="5" y="2" width="24" height="32" rx="3"/>
                                <rect class="casino-game-art-back" x="5" y="7" width="24" height="32" rx="3"/>
                                <rect x="5" y="12" width="24" height="32" rx="3"/>
                                <text class="casino-game-art-corner casino-game-art-red" x="7.5" y="18.5">K</text>
                                <rect x="5" y="20" width="24" height="32" rx="3"/>
                                <text class="casino-game-art-corner" x="7.5" y="26.5">Q</text>
                                <rect x="5" y="28" width="24" height="32" rx="3"/>
                                <text class="casino-game-art-corner casino-game-art-red" x="7.5" y="34.5">J</text>
                                <path class="casino-game-art-mark" transform="translate(17 42) scale(0.8)" d="M0 13C-8 7-8 0-3.5 0C-1.5 0-0.5 1.5 0 2.5C0.5 1.5 1.5 0 3.5 0C8 0 8 7 0 13Z"/>
                                <rect x="39" y="10" width="24" height="32" rx="3"/>
                                <rect x="37.5" y="8.5" width="24" height="32" rx="3"/>
                                <rect x="36" y="7" width="24" height="32" rx="3"/>
                                <text class="casino-game-art-corner" x="38.5" y="13.5">A</text>
                                <path class="casino-game-art-spade" transform="translate(48 16) scale(0.8)" d="M0 0C-8 6-8 13-3.5 13C-1.5 13-0.5 11.5 0 10.5C0.5 11.5 1.5 13 3.5 13C8 13 8 6 0 0Z M0 10L3 17H-3Z"/>
                            </svg>
                        </span>
                        <span class="casino-game-text">The classic card game. Build the four piles up from Ace to King by moving cards between the seven columns, and see how fast you can win.</span>
                    </a>
                </li>
                <li>
                    <a class="casino-game casino-game-snake" href="/games/snake/">
                        <span class="casino-game-cover">
                            <span class="casino-game-kicker">Arcade classic</span>
                            <span class="casino-game-name">Snake</span>
                            <svg class="casino-game-art" viewBox="0 0 64 64" aria-hidden="true">
                                <!-- A blue snake winding up to the right, with its googly eyes, and the apple it's after -->
                                <path class="casino-game-art-body" d="M8 52H22Q28 52 28 46V30Q28 24 34 24H46"/>
                                <circle cx="47" cy="24" r="6"/>
                                <circle class="casino-game-art-eye" cx="47" cy="19.5" r="3.6"/>
                                <circle class="casino-game-art-eye" cx="47" cy="28.5" r="3.6"/>
                                <circle class="casino-game-art-pupil" cx="48.4" cy="20.5" r="1.7"/>
                                <circle class="casino-game-art-pupil" cx="48.4" cy="29.5" r="1.7"/>
                                <path class="casino-game-art-mark" d="M50 44C52 42 58 42 58 49C58 54 55 58 53 58C52 58 51 57.5 50 57.5C49 57.5 48 58 47 58C45 58 42 54 42 49C42 42 48 42 50 44Z"/>
                                <path class="casino-game-art-leaf" d="M50.5 42Q52 38 56 38.5Q54.5 42.5 50.5 42Z"/>
                            </svg>
                        </span>
                        <span class="casino-game-text">Eat the apples, grow longer and don't crash into the edge or your own tail. Three speeds, and your best score for each.</span>
                    </a>
                </li>
                <li>
                    <a class="casino-game casino-game-blockfall" href="/games/tetris/">
                        <span class="casino-game-cover">
                            <span class="casino-game-kicker">Arcade classic</span>
                            <span class="casino-game-name">Tetris</span>
                            <svg class="casino-game-art" viewBox="0 0 64 64" aria-hidden="true">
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
                            </svg>
                        </span>
                        <span class="casino-game-text">Stack the falling pieces and clear whole lines before the well fills up. It gets faster as you go, and your best score goes on the leaderboard.</span>
                    </a>
                </li>
                <li>
                    <a class="casino-game casino-game-slope" href="/games/slope/">
                        <span class="casino-game-cover">
                            <span class="casino-game-kicker">Arcade Classic</span>
                            <span class="casino-game-name">Slope</span>
                            <svg class="casino-game-art" viewBox="0 0 64 64" aria-hidden="true">
                                <!-- The game as it looks: a narrow black road with neon green edges and rungs winding off into
                                     the distance, red wireframe towers far away, and the black ball with its green seams
                                     rolling down it in front -->
                                <g class="casino-game-art-tower">
                                    <rect x="19" y="9" width="5" height="11"/>
                                    <path d="M19 13H24 M19 16.5H24 M21.5 9V20"/>
                                    <rect x="38" y="5" width="6" height="15"/>
                                    <path d="M38 9H44 M38 12.5H44 M38 16H44 M41 5V20"/>
                                </g>
                                <path class="casino-game-art-road" d="M14 63C22 40 26 24 29 4H34C33 24 40 40 50 63Z"/>
                                <path class="casino-game-art-grid" d="M28.3 11H33.8 M27.3 17H33.9 M26.3 23H34.4"/>
                                <circle class="casino-game-art-ball" cx="32" cy="42" r="15"/>
                                <path class="casino-game-art-grid" d="M20 33Q32 28 44 33 M17.3 39Q32 46 46.7 39 M32 27Q26 42 32 57"/>
                            </svg>
                        </span>
                        <span class="casino-game-text">Roll a ball down an endless neon slope, dodge the red blocks and don't fall off the edge. It gets faster the further you go, and your best score goes on the leaderboard.</span>
                    </a>
                </li>
                <li>
                    <a class="casino-game casino-game-miner" href="/games/ore-mining-inc/">
                        <span class="casino-game-cover">
                            <span class="casino-game-kicker">Clicker game</span>
                            <span class="casino-game-name">Ore Mining Inc.</span>
                            <svg class="casino-game-art" viewBox="0 0 64 64" aria-hidden="true">
                                <!-- A cratered asteroid with gold ore in it, a pickaxe biting into it and a Golden Comet flying past -->
                                <path class="casino-game-art-tail" d="M10.5 15.5L2 2L15.5 10.5Z"/>
                                <circle class="casino-game-art-mark" cx="13" cy="13" r="3.5"/>
                                <path d="M18 30C20 20 32 16 40 19C48 21 56 26 55 37C55 47 47 56 36 56C26 57 15 51 14 41C13 36 16 33 18 30Z"/>
                                <circle class="casino-game-art-crater" cx="25" cy="46" r="4.5"/>
                                <circle class="casino-game-art-crater" cx="48" cy="40" r="3"/>
                                <circle class="casino-game-art-crater" cx="23" cy="33" r="2.6"/>
                                <path class="casino-game-art-mark" d="M33 30L38 27L42 31L40 36L34 37Z"/>
                                <path class="casino-game-art-mark" d="M36 44L40 42L42 46L38 49L35 47Z"/>
                                <g transform="translate(32 16) rotate(-110)">
                                    <rect class="casino-game-art-handle" x="-1.6" y="0" width="3.2" height="26" rx="1.6"/>
                                    <path class="casino-game-art-metal" d="M-13 6Q0 -8 13 6L11 7Q0 -2 -11 7Z"/>
                                </g>
                            </svg>
                        </span>
                        <span class="casino-game-text">Click an asteroid for ore, buy machines that mine for you, catch Golden Comets and Warp Jump to new galaxies.</span>
                    </a>
                </li>
            </ul>
        </section>
    </main>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/footer.php'; ?>
</body>
</html>
