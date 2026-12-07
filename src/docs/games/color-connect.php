<?php
// Help docs: Color Connect - the rules (assets/php/games/colorConnect/rules.php, included as the game shows them), the
// levels, a few tips and where the game is kept. Open to everyone. Built by assets/php/docs/top.php and bottom.php.
$hbHubSessionOptional = true;
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/session.php';

$docsPath = '/docs/games/color-connect';
$docsIntro = 'Stregpuslespillet: forbind hvert par prikker i samme farve, og fyld hele brættet uden at krydse. Spil det på
    <a href="/games/color-connect/">Color Connect</a>-siden.';
include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/docs/top.php';
?>

                    <section id="rules" aria-labelledby="docs-rules">
                        <h2 id="docs-rules">Reglerne</h2>
                        <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/colorConnect/rules.php'; ?>
                    </section>

                    <section id="levels" aria-labelledby="docs-levels">
                        <h2 id="docs-levels">Niveauerne</h2>
                        <div class="docs-table-wrap">
                            <table class="docs-table">
                                <thead>
                                    <tr><th scope="col">Niveau</th><th scope="col">Bræt</th><th scope="col">Farver</th></tr>
                                </thead>
                                <tbody>
                                    <tr><td>Easy</td><td>5&times;5</td><td>4 eller 5</td></tr>
                                    <tr><td>Medium</td><td>7&times;7</td><td>6 eller 7</td></tr>
                                    <tr><td>Hard</td><td>9&times;9</td><td>8 til 10</td></tr>
                                    <tr><td>Expert</td><td>12&times;12</td><td>11 til 14</td></tr>
                                </tbody>
                            </table>
                        </div>
                        <p>
                            Hver opgave bliver lavet ny, når du starter den, ud fra én lang streg gennem hele brættet, der bliver
                            klippet i stykker. Så kan den altid løses, men der kan være mere end én løsning, og alle tæller.
                        </p>
                    </section>

                    <section id="tips" aria-labelledby="docs-tips">
                        <h2 id="docs-tips">Tips</h2>
                        <ul>
                            <li>Start med prikkerne i hjørnerne og langs kanten: de har færrest veje at gå.</li>
                            <li>
                                Et tomt felt, der kun har én tom nabo, bliver tit en blindgyde. Find ud af, hvilken farve der skal
                                derind, før du tegner forbi det.
                            </li>
                            <li>
                                Kan du ikke skelne to farver fra hinanden, så slå Letters til. Så står der et bogstav på hver prik,
                                og de to prikker i et par har det samme.
                            </li>
                        </ul>
                    </section>

                    <section id="saving" aria-labelledby="docs-saving">
                        <h2 id="docs-saving">At gemme og ranglisten</h2>
                        <p>
                            Opgaven bliver lavet af HB Hubs server, som tager tid på spillet og tjekker brættet, når alle par er
                            forbundet, og hvert felt er fyldt. De streger, du tegner, bliver gemt i din browser, så du kan lukke
                            siden og fortsætte senere. I en anden browser eller på en anden enhed får du den samme opgave tilbage,
                            men stregerne starter forfra.
                        </p>
                        <p>
                            Der er en <a href="/games/color-connect/leaderboard">Color Connect-rangliste</a> for hvert niveau, med
                            alles bedste og gennemsnitlige tid, og hvor mange de har løst. Kun opgaver løst uden et hint tæller.
                            Uret stopper, mens spillet er sat på pause, eller du er væk fra siden, så den tid tæller ikke. En opgave,
                            der er løst hurtigere, end et menneske kan tegne den (mindre end 75 millisekunder for hvert felt på
                            brættet), tæller heller ikke.
                        </p>
                    </section>
<?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/docs/bottom.php'; ?>
