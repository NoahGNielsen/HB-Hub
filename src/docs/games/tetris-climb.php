<?php
// Help docs: Tetris Climb - how a round goes, the game's own rules (assets/php/games/climb/rules.php, included as the
// game shows them), what's on the screen and the leaderboard. Open to everyone. Built by assets/php/docs/top.php and
// bottom.php. Buttons keep the English names the game shows them by.
$hbHubSessionOptional = true;
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/session.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/climb/room.php';

$docsPath = '/docs/games/tetris-climb';
$docsIntro = 'Tetris mod hinanden: ryd linjer for at klatre så højt op ad tårnet som muligt, og send rubble for at trække de
    andre ned. Spil det på <a href="/games/tetris/climb/">Tetris Climb</a>-siden.';
include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/docs/top.php';
?>
                    <dl class="docs-facts">
                        <div><dt>Spillere</dt><dd><?= HBHUB_CLIMB_MIN_PLAYERS ?>-<?= HBHUB_CLIMB_MAX_PLAYERS ?> (også bots)</dd></div>
                        <div><dt>En runde</dt><dd><?= implode(', ', array_slice(HBHUB_CLIMB_MINUTE_CHOICES, 0, -1)) ?> eller <?= HBHUB_CLIMB_MINUTE_CHOICES[array_key_last(HBHUB_CLIMB_MINUTE_CHOICES)] ?> minutter</dd></div>
                        <div><dt>Højeste checkpoint</dt><dd><?= intdiv(HBHUB_CLIMB_FLOORS[array_key_last(HBHUB_CLIMB_FLOORS)], 100) ?> m</dd></div>
                    </dl>

                    <section id="game" aria-labelledby="docs-game">
                        <h2 id="docs-game">En runde</h2>
                        <ol class="docs-steps">
                            <li>Åbn et spil, eller gå med i et med dets kode. Er I for få, kan værten tilføje bots (<strong>Easy</strong>, <strong>Medium</strong> eller <strong>Hard</strong>).</li>
                            <li>Værten trykker <strong>Start</strong>, og efter en nedtælling på <?= intdiv(HBHUB_CLIMB_COUNTDOWN_MS, 1000) ?> sekunder falder den første brik hos alle.</li>
                            <li>Flyt med piletasterne, drej med pil op, X eller Z, slip med mellemrum, og læg en brik til side med C. På en telefon er der knapper under brønden.</li>
                            <li>Tårnet til venstre viser, hvor højt alle er, checkpoints og rekorderne. I listen ser du alles brønde, og <strong>What happened</strong> viser, hvem der sender rubble til hvem.</li>
                            <li>Er du ude, kan du trykke på en spiller i listen for at følge med hos dem. Bagefter kan værten starte en ny runde. Nye spillere kan komme med mellem runderne.</li>
                        </ol>
                    </section>

                    <section id="rules" aria-labelledby="docs-rules">
                        <h2 id="docs-rules">Reglerne</h2>
                        <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/climb/rules.php'; ?>
                    </section>

                    <section id="leaderboard" aria-labelledby="docs-leaderboard">
                        <h2 id="docs-leaderboard">Rekorder og rangliste</h2>
                        <p>
                            Ranglisten (<strong>Leaderboard</strong> på spillets side) viser alles højeste klatring, runder, sejre,
                            KO'er og den mest sendte rubble i én runde, for hver længde runde for sig. Serveren spiller med på
                            sin egen kopi af din brønd, og det er dens tal, der tæller. Runder med bots tæller ikke, og du kan slå
                            <strong>Count my games on the leaderboards</strong> fra i dine <a href="/settings#block">indstillinger</a>.
                        </p>
                    </section>
<?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/docs/bottom.php'; ?>
