<?php
// Help docs: Solitaire - the rules (assets/php/games/solitaire/rules.php, included as the game shows them), a few
// tips and where the game is kept (only in the browser, assets/js/solitaire.js). Open to everyone. Built by
// assets/php/docs/top.php and bottom.php.
$hbHubSessionOptional = true;
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/session.php';

$docsPath = '/docs/games/solitaire';
$docsIntro = 'Kabalen, de fleste kender: byg de fire bunker op fra es til konge ved at flytte kort mellem de syv rækker.
    Spil den på <a href="/games/solitaire/">Solitaire</a>-siden.';
include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/docs/top.php';
?>

                    <section id="rules" aria-labelledby="docs-rules">
                        <h2 id="docs-rules">Reglerne</h2>
                        <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/solitaire/rules.php'; ?>
                    </section>

                    <section id="tips" aria-labelledby="docs-tips">
                        <h2 id="docs-tips">Tips</h2>
                        <ul>
                            <li>Vend kortene i de lange rækker først: det er dér, de fleste kort gemmer sig.</li>
                            <li>
                                En tom række er guld værd: alle kort kan lægges dér, så brug den til at grave et kort fri,
                                der ligger i vejen, i stedet for at fylde den op med det samme.
                            </li>
                            <li>
                                Det er ikke altid smart at lægge et kort op på bunkerne med det samme. En lav sort 5 kan være
                                den, du skal bruge for at få en rød 4 ned fra en række.
                            </li>
                            <li>
                                Alle kabaler kan gå op, men et forkert træk kan gøre den umulig, fx et kort fra bunken, der
                                spærrer en række. Sidder du helt fast, så brug Undo og prøv en anden vej.
                            </li>
                        </ul>
                    </section>

                    <section id="saving" aria-labelledby="docs-saving">
                        <h2 id="docs-saving">At gemme</h2>
                        <p>
                            Solitaire bliver kun spillet i din browser: kortene bliver blandet dér, og intet bliver sendt til HB
                            Hubs server. Spillet, du er i gang med, hvor mange spil du har spillet og vundet, og din bedste tid
                            bliver gemt i browseren, så du kan lukke siden og fortsætte senere. I en anden browser eller på en
                            anden enhed starter du forfra. Derfor er der heller ingen rangliste.
                        </p>
                        <p>
                            Et spil tæller som spillet fra dit første træk. Starter du et nyt, før det er gået op, tæller det
                            som spillet, men ikke vundet.
                        </p>
                    </section>
<?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/docs/bottom.php'; ?>
