<?php
// Help docs: Ore Mining Inc. - getting started, every building (straight from HBHUB_MINER_BUILDINGS in
// assets/php/games/spaceOreMiner/miner.php, so a new one or a new price shows up here by itself), the comets, Star
// Shards and the Shard Shop (from HBHUB_MINER_SHOP), the three
// prestiges, the skill tree, the Cosmic Engines (the first two builds' stages straight from HBHUB_MINER_ENGINE_STAGES
// and HBHUB_MINER_ENGINES, with their default costs, and a table of the builds after them from HBHUB_MINER_BUILDS), the Anomalies (from HBHUB_MINER_ANOMALIES and HBHUB_MINER_ANOMALY_TIERS), the Milky Way (Earth's and the Moon's layers, drills, abilities, landmarks and electrons from HBHUB_MINER_PLANETS, HBHUB_MINER_DRILL_ABILITIES, HBHUB_MINER_LANDMARKS, HBHUB_MINER_LAYER_PERKS and HBHUB_MINER_ELECTRONS, each planet's from its own entry), saving and the game's own How to
// play (rules.php, included as the game shows it).
// How much Strange Matter a Big Rip gives is still being balanced, so it's only described, never given as numbers.
// The page is in Danish like the rest of the docs, but the game is in English, so everything named in the game
// (buildings, comets, skills, Anomalies, stages, perks, locks) keeps its English name, and the texts that come from
// miner.php are shown as the game writes them.
// Open to everyone. Built by assets/php/docs/top.php and bottom.php.
$hbHubSessionOptional = true;
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/session.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/spaceOreMiner/miner.php';

/**
 * A big number the way people say it in Danish: 12.000, 1,4 millioner, 75 milliarder. Danish uses the long scale, so a
 * milliard is what the game (in English) calls a billion, and a billion is its trillion. Above that it's still words,
 * up to the kvintilliards (10^33), which is further than any price in the store.
 * The list is keyed by the power of ten, not the number itself: PHP turns float keys into ints, and 1e21 and up
 * don't fit in one (that broke the page with "0 octillion").
 */
function docsMinerNumber(float $number): string
{
    $names = [33 => ['kvintilliard', 'kvintilliarder'], 30 => ['kvintillion', 'kvintillioner'],
        27 => ['kvadrilliard', 'kvadrilliarder'], 24 => ['kvadrillion', 'kvadrillioner'],
        21 => ['trilliard', 'trilliarder'], 18 => ['trillion', 'trillioner'], 15 => ['billiard', 'billiarder'],
        12 => ['billion', 'billioner'], 9 => ['milliard', 'milliarder'], 6 => ['million', 'millioner']];
    foreach ($names as $power => [$one, $many]) {
        $size = 10.0 ** $power;
        if ($number >= $size) {
            $shown = rtrim(rtrim(number_format($number / $size, 1, ',', '.'), '0'), ',');
            return $shown . ' ' . ($shown === '1' ? $one : $many);
        }
    }
    return $number < 1 ? str_replace('.', ',', (string) $number) : number_format($number, 0, ',', '.');
}

$docsPath = '/docs/games/ore-mining-inc';
$docsIntro = 'Klik på en asteroide for at få malm, ansæt maskiner, der miner for dig, og bliv ved med at vokse, fra én
    hakke til et bor, der miner multiverset. Spil det på <a href="/games/ore-mining-inc/">Ore Mining Inc.</a>-siden.';
include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/docs/top.php';
?>
                    <dl class="docs-facts">
                        <div><dt>Bygninger</dt><dd><?= count(HBHUB_MINER_BUILDINGS) ?></dd></div>
                        <div><dt>Færdigheder</dt><dd><?= count(HBHUB_MINER_SKILLS) ?></dd></div>
                        <div><dt>Præstationer</dt><dd><?= count(HBHUB_MINER_ACHIEVEMENTS) ?></dd></div>
                    </dl>

                    <p class="legal-note">
                        Spillet er på engelsk, så bygninger, kometer, færdigheder og alt andet står med deres engelske navne her.
                        Store tal står på dansk: en milliard er det, spillet kalder <em>a billion</em>.
                    </p>

                    <section id="start" aria-labelledby="docs-start">
                        <h2 id="docs-start">Kom i gang</h2>
                        <ol class="docs-steps">
                            <li>Klik på asteroiden (eller tryk <kbd>Mellemrum</kbd>) for at mine malm.</li>
                            <li>Køb en Space Pickaxe Guy i butikken. Bygninger miner for dig hvert sekund, også mens du ikke klikker.</li>
                            <li>Bliv ved med at købe bygninger og opgraderinger. Hver bygning får opgraderinger, når du ejer 10, 25, 50 og flere af den, og hver af dem fordobler, hvad den miner.</li>
                            <li>Fang de Golden Comets, der flyver forbi, for et stort boost.</li>
                            <li>Når du har minet meget, så lav et Warp Jump til en ny galakse, og start forfra, stærkere.</li>
                        </ol>
                    </section>

                    <section id="buildings" aria-labelledby="docs-buildings">
                        <h2 id="docs-buildings">Bygningerne</h2>
                        <p>
                            Hver ny, du køber, koster <?= round((HBHUB_MINER_COST_GROWTH - 1) * 100) ?> % mere end den før. Det, de
                            miner, er før opgraderinger.
                        </p>
                        <div class="docs-table-wrap">
                            <table class="docs-table">
                                <thead>
                                    <tr><th scope="col">Bygning</th><th scope="col">Den første koster</th><th scope="col">Malm per sekund</th></tr>
                                </thead>
                                <tbody>
                                    <?php foreach (HBHUB_MINER_BUILDINGS as $docsBuilding): ?>
                                        <tr>
                                            <td><?= htmlspecialchars($docsBuilding['name']) ?></td>
                                            <td><?= docsMinerNumber($docsBuilding['cost']) ?></td>
                                            <td><?= docsMinerNumber($docsBuilding['rate']) ?></td>
                                        </tr>
                                    <?php endforeach; ?>
                                </tbody>
                            </table>
                        </div>
                        <p>
                            En god tommelfingerregel: køb det, der giver mest malm per sekund for prisen. Tasten <kbd>B</kbd> gør
                            præcis det, når du har opgraderingen Hot Key Panel.
                        </p>
                    </section>

                    <section id="comets" aria-labelledby="docs-comets">
                        <h2 id="docs-comets">Golden Comets</h2>
                        <p>Med få minutters mellemrum flyver en komet hen over skærmen. Klik på den, før den er væk, så får du en af disse:</p>
                        <div class="docs-table-wrap">
                            <table class="docs-table">
                                <thead>
                                    <tr><th scope="col">Komet</th><th scope="col">Hvad du får</th></tr>
                                </thead>
                                <tbody>
                                    <?php foreach (HBHUB_MINER_COMETS as $docsComet): ?>
                                        <tr>
                                            <td><?= htmlspecialchars($docsComet['name']) ?></td>
                                            <td>
                                                <?php if ($docsComet['buff'] === null): ?>
                                                    En bunke malm med det samme: <?= HBHUB_MINER_LUCKY_SECONDS[0] ?> til <?= HBHUB_MINER_LUCKY_SECONDS[1] ?> sekunders produktion
                                                <?php else: ?>
                                                    <?= $docsComet['multiplier'] ?>&times; <?= $docsComet['buff'] === 'click' ? 'hvert klik' : 'produktion' ?> i <?= $docsComet['ms'] / 1000 ?> sekunder
                                                <?php endif; ?>
                                            </td>
                                        </tr>
                                    <?php endforeach; ?>
                                </tbody>
                            </table>
                        </div>
                        <p>Diamond Rush er sjælden. Forskellige kometers effekter lægges sammen: et Diamond Rush, der bliver fanget under en Supernova, ganges oven i den. Kometopgraderinger i butikken får kometer til at komme oftere, blive længere og give mere.</p>
                        <p>
                            Diamond Comets dukker kun op med Lucky Stars eller færdigheden Strange Diamonds. Derefter stiger chancen for
                            en med <?= number_format(HBHUB_MINER_DIAMOND_PITY_STEP * 100, 1, ',', '.') ?> procentpoint for hver komet,
                            der ikke var en, op til <?= HBHUB_MINER_DIAMOND_PITY_MAX * 100 ?> % (<?= HBHUB_MINER_CLEARED_PITY_MAX * 100 ?> %
                            med alle Tier II-Anomalies gennemført), og starter forfra, når en Diamond Comet dukker op.
                        </p>
                    </section>

                    <section id="star-shards" aria-labelledby="docs-star-shards">
                        <h2 id="docs-star-shards">Star Shards og Shard Shop</h2>
                        <p>
                            Cirka hvert <?= HBHUB_MINER_SHARD_SLOT_MS / 60000 ?>. minut flyver en glitrende Star Shard hen over skærmen
                            den modsatte vej af kometerne. Den bliver kun i <?= HBHUB_MINER_SHARD_STAY_MS / 1000 ?> sekunder, så hold
                            øje: klik på den for at beholde den. Den kommer kun, mens spillet er åbent, også i en Anomaly (den går
                            stadig til dit eget spil), og Comet Catcher lader den være til dig. Star Shards er dine for altid: Warp
                            Jumps, Big Crunches og Big Rips tager dem ikke.
                        </p>
                        <p>Brug dem i Shard Shop, en visning for sig i spillets menu:</p>
                        <div class="docs-table-wrap">
                            <table class="docs-table">
                                <thead>
                                    <tr><th scope="col">Ting</th><th scope="col">Star Shards</th><th scope="col">Hvad du får</th></tr>
                                </thead>
                                <tbody>
                                    <?php foreach (HBHUB_MINER_SHOP as $docsItem): ?>
                                        <tr>
                                            <td><?= htmlspecialchars($docsItem['name']) ?></td>
                                            <td><?= $docsItem['cost'] ?></td>
                                            <td><?= htmlspecialchars($docsItem['kind'] === 'skin' ? 'Et asteroideskin: ' . $docsItem['text'] : ($docsItem['kind'] === 'effect' ? 'En klikeffekt: ' . $docsItem['text'] : $docsItem['text'])) ?></td>
                                        </tr>
                                    <?php endforeach; ?>
                                </tbody>
                            </table>
                        </div>
                        <p>
                            Boosts virker oven i kometernes effekter og fortsætter gennem Warp Jumps; køber du en igen, lægges dens
                            tid til, op til <?= HBHUB_MINER_SHOP_BOOST_MAX_MS / 3600000 ?> timer frem. Malm er så mange timer af det,
                            du miner i sekundet lige nu. Boosts, malm og Comet Beacon er til dit eget spil, så de kan ikke købes i en
                            Anomaly. Skins og klikeffekter beholder du for altid, og du kan slå dem til og fra i butikken eller i
                            Skins-visningen, som har alle skins, og hvordan du får dem, du ikke har endnu.
                        </p>
                    </section>

                    <section id="prestige" aria-labelledby="docs-prestige">
                        <h2 id="docs-prestige">Warp Jump, Big Crunch, Big Rip og Big Bounce</h2>
                        <p>
                            Før eller siden går væksten langsomt. Det er dér, du starter forfra, for noget, der gør næste runde meget
                            hurtigere. Der er fire måder, hver større end den forrige, og hver i sin egen visning (menuen øverst skifter
                            visning uden at stoppe spillet):
                        </p>
                        <div class="docs-table-wrap">
                            <table class="docs-table">
                                <thead>
                                    <tr><th scope="col">Prestige</th><th scope="col">Hvornår</th><th scope="col">Starter forfra</th><th scope="col">Giver</th></tr>
                                </thead>
                                <tbody>
                                    <tr>
                                        <td>Warp Jump <kbd>W</kbd></td>
                                        <td>Efter <?= docsMinerNumber(HBHUB_MINER_WARP_ORE) ?> malm i en runde</td>
                                        <td>Din malm, dine bygninger og opgraderinger</td>
                                        <td>Dark Matter: kubikroden af den malm, der er minet i dette univers, i milliarder. Hver er +<?= HBHUB_MINER_DARK_BONUS * 100 ?> % produktion og køber Dark Matter-opgraderinger</td>
                                    </tr>
                                    <tr>
                                        <td>Big Crunch <kbd>X</kbd></td>
                                        <td>Efter <?= number_format(HBHUB_MINER_CRUNCH_DARK, 0, ',', '.') ?> Dark Matter i et univers</td>
                                        <td>Alt ovenfor, også Dark Matter og dens opgraderinger</td>
                                        <td>Antimatter: kvadratroden af Dark Matter, i hundreder. Hver er +<?= HBHUB_MINER_ANTI_BONUS * 100 ?> % produktion og mere Dark Matter fra hvert Warp Jump, og køber Antimatter-opgraderinger</td>
                                    </tr>
                                    <tr>
                                        <td>Big Rip <kbd>R</kbd></td>
                                        <td>Efter <?= number_format(HBHUB_MINER_RIP_ANTI, 0, ',', '.') ?> Antimatter i et multivers</td>
                                        <td>Alt ovenfor, også Antimatter og dens opgraderinger</td>
                                        <td>Strange Matter: mere for hver ti gange så meget Antimatter, men langsomt. Hver, du nogensinde har tjent, gør al produktion <?= number_format((HBHUB_MINER_STRANGE_BASE - 1) * 100, 1, ',', '.') ?> % hurtigere for altid, oven i alle dem før (de ganges sammen, men aldrig mindre end 1 + din Strange Matter gange), og den køber færdigheder</td>
                                    </tr>
                                    <tr>
                                        <td>Big Bounce</td>
                                        <td>Efter 10<sup><?= (int) round(log10(HBHUB_MINER_BOUNCE_GOAL)) ?></sup> malm i en runde, hver gang, og mindst <?= intdiv(HBHUB_MINER_REBIRTH_MIN_SECONDS, 60) ?> minutter efter den sidste</td>
                                        <td>Alt ovenfor, også Strange Matter og færdighederne (milepælene beholder <?= HBHUB_MINER_BOUNCE_KEEP ?> % af den Strange Matter, du har tjent, og færdighederne)</td>
                                        <td>Den første gør al produktion 10<sup><?= (int) round(log10(HBHUB_MINER_BOUNCE_BONUS_FIRST)) ?></sup> gange hurtigere for altid og hver af de næste op til den <?= HBHUB_MINER_BOUNCE_BONUS_MAX ?>. <?= number_format(HBHUB_MINER_BOUNCE_BONUS, 0, ',', '.') ?> gange igen; derefter gør hver gravningen i Milky Way lidt hurtigere (aldrig helt +<?= number_format(HBHUB_MINER_BOUNCE_MILKY_CAP * 100, 0, ',', '.') ?> %). Undervejs giver de milepæle, du beholder for altid</td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                        <p>
                            Et Warp Jump og et Big Rip giver kun det, der er mere, end du har fået fra dem før, så hver skal slå din
                            bedste. Antimatter-visningen åbner efter dit første Warp Jump, Strange Matter-visningen efter dit første
                            Big Crunch og Big Bounce-visningen efter dit første Big Rip. Project Starbound og Anomalies har deres egen bjælke under menuen, og Shard Shop og Skins en
                            anden under den: Project Starbound-visningen åbner, når du har tjent
                            <?= number_format(HBHUB_MINER_ENGINE_STRANGE, 0, ',', '.') ?> Strange Matter (før det viser den kun raketten,
                            og hvor langt den er), og du kan starte Anomalies, når du også har tjent
                            <?= number_format(HBHUB_MINER_ANOMALY_STRANGE, 0, ',', '.') ?> Strange Matter. En prik i menuen viser, når
                            der er noget at gøre i en visning.
                        </p>
                    </section>

                    <section id="skills" aria-labelledby="docs-skills">
                        <h2 id="docs-skills">Færdighedstræet</h2>
                        <p>
                            Strange Matter køber færdigheder, som du beholder for altid, gennem alle prestiges. Træet vokser fra
                            Strangelet til venstre til Theory of Everything til højre, i fem grene:
                        </p>
                        <ul>
                            <li><strong>Industry</strong>: bygninger, lavere priser, startbygninger og at beholde opgraderinger gennem Warp Jumps.</li>
                            <li><strong>Hands</strong>: klik, kritiske klik og autoklik.</li>
                            <li><strong>Core</strong>, hen over midten: store produktionsboosts.</li>
                            <li><strong>Sky</strong>: kometer.</li>
                            <li><strong>Cosmos</strong>: mere Dark Matter, Antimatter og Strange Matter, mere malm, mens du er væk, og knapperne Autopilot og Auto Crunch, som laver Warp Jump og Big Crunch for dig, når det ville gange din Dark Matter eller Antimatter med det tal, du skriver ved dem (4 til at starte med).</li>
                        </ul>
                        <p>
                            En færdighed kan læres, når alle færdigheder, der er forbundet til venstre for den, er lært, også dem i
                            grenen ved siden af. Vælg en færdighed for at se, hvad den gør, hvad den kræver, og hvad den koster.
                        </p>
                    </section>

                    <section id="engine" aria-labelledby="docs-engine">
                        <h2 id="docs-engine">Project Starbound</h2>
                        <p>
                            Project Starbound-visningen har en maskine, som alle på HB Hub bygger sammen ud af Starbound Parts, tegnet
                            som en raket på sin affyringsrampe: hvert færdigt trin lægger en del til den, den, der bliver bygget,
                            fyldes op, efterhånden som dele kommer ind, og du kan pege på en del for at se dens trin. Når du har tjent
                            <?= number_format(HBHUB_MINER_ENGINE_STRANGE, 0, ',', '.') ?> Strange Matter (indtil da viser visningen kun
                            raketten, og hvor langt den er), kan du hjælpe på tre måder:
                        </p>
                        <ul>
                            <li><strong>Malm</strong>: op til <?= HBHUB_MINER_ENGINE_ORE_PARTS ?> dele om dagen (én mere, når Starforges Air Intakes er færdige). Dagens første koster <?= docsMinerNumber(HBHUB_MINER_ENGINE_ORE_PART) ?> malm, og hver næste ti gange så meget. Fra hvert byggeris tredje sektion (trin 11) tæller en del fra malm som en halv del, og fra dets fjerde (trin 16) som en kvart, eller en halv igen, når Starforges Piston Arms er færdige.</li>
                            <li><strong>Strange Matter</strong>: <?= HBHUB_MINER_ENGINE_STRANGE_PART ?> for en del, så mange du vil. Det får dig ikke til at mine langsommere, da Strange Matter-bonussen tæller alt, du nogensinde har tjent, ikke det, du har tilbage.</li>
                            <li>
                                <strong>Starbound Shifts</strong>: <?= HBHUB_MINER_SHIFT_COUNT ?> opgaver om dagen, valgt blandt
                                <?= count(HBHUB_MINER_SHIFTS) ?> og de samme for alle (som "<?= htmlspecialchars(HBHUB_MINER_SHIFTS['comets']['text']) ?>"
                                eller "<?= htmlspecialchars(HBHUB_MINER_SHIFTS['buildings']['text']) ?>"), værd <?= HBHUB_MINER_SHIFT_PARTS ?>
                                dele hver, plus <?= HBHUB_MINER_SHIFT_BONUS ?>, når de alle er klaret. Nogle er svære (som
                                "<?= htmlspecialchars(HBHUB_MINER_SHIFTS['rip']['text']) ?>" eller
                                "<?= htmlspecialchars(HBHUB_MINER_SHIFTS['playingHard']['text']) ?>") og værd <?= HBHUB_MINER_SHIFT_PARTS_HARD ?> dele.
                            </li>
                        </ul>
                        <p>
                            Delene går ind i ét trin ad gangen. Når et trin har alle sine dele, er det færdigt, og alle, der spiller,
                            får dets fordel for altid. Nogle trin har også en lås, som skal være opfyldt, før de bliver færdige,
                            uanset hvor mange dele de har: indtil da venter delene dér (eller, for en lås, der kræver Anomalies, tager
                            byggeriet kun dele fra Anomalies). Et fyldt trin bliver færdigt, så snart dets lås er opfyldt, også selvom
                            ingen giver en del mere: det bliver tjekket igen inden for et halvt minut, mens nogen spiller. At
                            gennemføre <a href="#anomalies">Anomalies</a> giver også dele, og de er den største kilde til dem. De
                            daglige grænser og Shifts starter forfra ved midnat UTC.
                            <a href="/games/ore-mining-inc/leaderboard?board=starbound">Ranglisten</a> viser, hvem der har givet mest.
                        </p>
                        <p>
                            Det sidste trin, Ignition, har en nedtælling: det skal være fyldt inden for
                            <?= intdiv(HBHUB_MINER_ENGINE_COUNTDOWN_MS, HBHUB_MINER_DAY_MS) ?> dage efter, at trinnet før det er
                            færdigt. Er det ikke det, går <?= (1 - HBHUB_MINER_ENGINE_DRAIN) * 100 ?> % af dets dele tabt, og det får
                            <?= intdiv(HBHUB_MINER_ENGINE_COUNTDOWN_MS, HBHUB_MINER_DAY_MS) ?> dage til. Når det er fyldt, miner alt
                            <?= HBHUB_MINER_IGNITION_TIMES ?> gange så meget i <?= intdiv(HBHUB_MINER_IGNITION_MS, 3600000) ?> timer, og
                            alle, der gav dele til Ignition, får Ignition-mærket på deres profil og Ignition-asteroideskinnet.
                        </p>
                        <p>
                            Når et byggeri er færdigt, starter det næste med det samme, med nye trin og nye låse. Dets låse tæller fra
                            nul igen (en Anomaly, der er gennemført for Project Starbound før, tæller ikke), og hver Anomaly eller stak
                            giver alle sine dele igen første gang, den bliver gennemført for det nye byggeri. Alle fordele fra
                            Engines før det bliver. Byggeri #2, Starforge, har fordele, der mest er for udseendets skyld eller gør
                            spillet nemmere at spille, og kun 3 &times; 5 % mere produktion, så spillet ikke bliver ved med at blive
                            hurtigere. Dets sidste trin, First Light, virker som Ignition, med et First Light-mærke og -skin. Når
                            Starforges Alloy Bins er færdige, har Project Starbound-visningen en Starbound Hall med alle byggerier, der
                            er færdige indtil videre.
                        </p>
                        <p>
                            Der er <?= count(HBHUB_MINER_ENGINES) ?> byggerier i alt. Fra byggeri #3 og frem har hvert byggeri sit eget
                            navn, sine egne sektioner og trinnavne, men den samme plan: trin 1 tilføjer nyhedslinjer om det, hver
                            sektion slutter med et segl, seglene i dets 2. og 4. sektion får alt til at mine 1 % mere, og dets sidste
                            trin virker som Ignition (<?= HBHUB_MINER_IGNITION_TIMES ?> gange så meget i
                            <?= intdiv(HBHUB_MINER_IGNITION_MS, 3600000) ?> timer). Alle andre trin fører kun byggeriet videre. Seglene
                            har låse: 8 forskellige spillere, der giver dele, 6 spillere, der giver dele til 2. sektion, en stak på 3
                            Anomalies, og alle Tier I Anomalies gennemført for det byggeri. Hvert byggeri koster lidt mere end det
                            før. Kun hvert 10. byggeri giver et mærke, til dem, der gav dele til dets sidste trin.
                        </p>
                        <p>Dette er trinene i de første to byggerier:</p>
                        <?php foreach (array_slice(HBHUB_MINER_ENGINES, 0, 2, true) as $docsEngineNumber => $docsEngine): ?>
                            <h3>Byggeri #<?= $docsEngineNumber ?>: <?= htmlspecialchars($docsEngine['name']) ?></h3>
                            <div class="docs-table-wrap">
                                <table class="docs-table">
                                    <thead>
                                        <tr><th scope="col">Trin</th><th scope="col">Dele</th><th scope="col">Fordel</th><th scope="col">Lås</th></tr>
                                    </thead>
                                    <tbody>
                                        <?php foreach (hbHubMinerEngineStages($docsEngineNumber) as $index => $stage): ?>
                                            <?php if ($index % 5 === 0): ?>
                                                <tr><th scope="rowgroup" colspan="4"><?= htmlspecialchars($stage['section'] . '. ' . $docsEngine['sections'][$stage['section']]) ?></th></tr>
                                            <?php endif; ?>
                                            <tr>
                                                <td><?= $index + 1 ?>. <?= htmlspecialchars($stage['name']) ?></td>
                                                <td><?= number_format($stage['cost'], 0, ',', '.') ?></td>
                                                <td><?= htmlspecialchars($stage['perk']['text']) ?></td>
                                                <td><?= $stage['lock'] !== null ? htmlspecialchars($stage['lock']['text']) : '' ?></td>
                                            </tr>
                                        <?php endforeach; ?>
                                    </tbody>
                                </table>
                            </div>
                        <?php endforeach; ?>
                        <h3>Byggeri #3 til #<?= array_key_last(HBHUB_MINER_ENGINES) ?></h3>
                        <div class="docs-table-wrap">
                            <table class="docs-table">
                                <thead>
                                    <tr><th scope="col">Byggeri</th><th scope="col">Sektioner</th><th scope="col">Sidste trin</th><th scope="col">Dele</th><th scope="col">Mærke</th></tr>
                                </thead>
                                <tbody>
                                    <?php foreach (HBHUB_MINER_BUILDS as $docsEngineNumber => $docsEngine): ?>
                                        <tr>
                                            <td>#<?= $docsEngineNumber ?>. <?= htmlspecialchars($docsEngine['name']) ?></td>
                                            <td><?= htmlspecialchars(implode(', ', $docsEngine['sections'])) ?></td>
                                            <td><?= htmlspecialchars($docsEngine['finale']) ?></td>
                                            <td><?= number_format(array_sum(array_column(hbHubMinerEngineStages($docsEngineNumber), 'cost')), 0, ',', '.') ?></td>
                                            <td><?= isset($docsEngine['crew']) ? htmlspecialchars($docsEngine['crew']['icon'] . ' ' . $docsEngine['crew']['name']) : '' ?></td>
                                        </tr>
                                    <?php endforeach; ?>
                                </tbody>
                            </table>
                        </div>
                        <p>De dele, hvert trin skal bruge, kan stadig ændre sig, efterhånden som Project Starbound bliver justeret.</p>
                    </section>

                    <section id="anomalies" aria-labelledby="docs-anomalies">
                        <h2 id="docs-anomalies">Anomalies</h2>
                        <p>
                            Anomalies-visningen har udfordringer: universer for sig, hver med én regel ændret. I Tier I og II går du
                            ind med dit færdighedstræ, din Strange Matter-bonus og de tællere, der får dig til at mine hurtigere (Warp
                            Jumps, Big Crunches, fangede kometer), men uden Dark Matter, Antimatter eller malm. Antimatter Echo og Dark
                            Echo beholder deres opgraderinger, som ved et Big Rip. Du gennemfører en ved at tjene dens mål af
                            Antimatter i den. Tier III starter dig i stedet fra nul: ingen færdigheder, ingen Strange Matter-bonus,
                            ingen opgraderinger og ingen af de tællere, og hver har sit eget mål. Cosmic Engines fordele virker i alle
                            Anomalies.
                        </p>
                        <p>
                            <strong>Stakke:</strong> alle Tier I- og Tier II-Anomalies kan spilles sammen, med alle deres regler på én
                            gang, fra stakbyggeren i Anomalies-visningen. En staks mål er det laveste af dens Anomalies' mål, og den er
                            værd deres dele lagt sammen, gange <?= HBHUB_MINER_ANOMALY_STACK ?> for hver Anomaly efter den første. En
                            stak har sin egen bedste tid. Unstable Vacuum kan ikke stables (dens Warp Jumps slipper op før de fleste
                            stakkes mål), og et par par kan ikke vælges sammen, fordi de ikke kan klares:
                            <?= htmlspecialchars(implode(', ', array_map(static fn (array $pair): string => HBHUB_MINER_ANOMALIES[$pair[0]]['name'] . ' med ' . HBHUB_MINER_ANOMALIES[$pair[1]]['name'], HBHUB_MINER_ANOMALY_CLASHES))) ?>.
                        </p>
                        <p>
                            <strong>Den ugentlige Anomaly</strong> er en stak på <?= implode(' eller ', HBHUB_MINER_WEEKLY_SIZES) ?>,
                            valgt for alle hver uge (ugerne starter mandag kl. 00:00 UTC), aldrig en, der ikke kan klares. At
                            gennemføre den i den uge er værd <?= HBHUB_MINER_ANOMALY_WEEKLY ?> gange så mange dele, og
                            <a href="/games/ore-mining-inc/leaderboard?board=weekly">ranglisten</a> viser hver uge, hvem der nåede det
                            højeste niveau, og den hurtigste tid på det.
                        </p>
                        <p>
                            <strong>Niveauer:</strong> hver Tier I- og Tier II-Anomaly (også stakkene og den ugentlige) har niveauer.
                            Niveau 1 er dens almindelige mål. Når du gennemfører et niveau, åbner det næste, med et mål
                            <?= number_format(HBHUB_MINER_ANOMALY_LEVEL_GOAL, 0, ',', '.') ?> gange så højt, og det er værd
                            <?= round(HBHUB_MINER_ANOMALY_LEVEL_PARTS * 100) ?> % af niveau 1's dele mere for hvert niveau over det
                            (niveau 3 giver altså <?= number_format(1 + 2 * HBHUB_MINER_ANOMALY_LEVEL_PARTS, 1, ',', '.') ?> gange så mange),
                            op til niveau <?= HBHUB_MINER_ANOMALY_LEVEL_MAX ?>. Du vælger selv, hvilket åbent niveau du spiller, med
                            <strong>‹</strong> og <strong>›</strong> i kortets <strong>Level</strong>-felt, og kortet viser målet, delene
                            og din bedste tid for det niveau og det højeste, du har gennemført. Du får alle delene første gang, du
                            gennemfører hvert niveau, og når du slår din bedste tid på det med mindst
                            <?= round(HBHUB_MINER_ANOMALY_BEST_MARGIN * 100) ?> % (så en kort tid ikke kan barberes et øjeblik ned igen
                            og igen). Ellers får du <?= HBHUB_MINER_ANOMALY_REPEAT * 100 ?> %. Den ugentlige Anomaly spilles altid ét
                            niveau under det laveste, du har gennemført af dens Anomalies hver for sig (mindst niveau 1, for en stak
                            af tre er langt sværere end hver af dem alene), og gennemfører du den,
                            åbner niveauerne under også for den stak, men uden tid og uden dele: spiller du et af dem senere, giver det
                            <?= HBHUB_MINER_ANOMALY_REPEAT * 100 ?> %, til det har sin egen tid at slå. Gemte forsøg før niveauerne er niveau 1, og alle Anomalies, du allerede havde
                            gennemført, har niveau 1 gennemført. Ranglisten viser det højeste niveau først og så den hurtigste tid på
                            det, og fra niveau 2 viser din profil dit højeste Anomaly-niveau. Tier III har ingen niveauer.
                        </p>
                        <p>
                            <strong>Belønninger til dig:</strong> et mærke og en bedste tid for hver Anomaly, præstationer,
                            asteroideskins (en farve for hver Tier II-Anomaly, et animeret for hver Tier III, og flere fra Cosmic
                            Engine), valgt i Skins-visningen, og ranglistetitlerne "Singularity" (Naked Singularity) og "Gauntlet
                            Runner" (The Gauntlet). De kommer før byggeriernes titler, "Forgemaster" og "Engineer".
                        </p>
                        <p>
                            Mens du er i en, siger et banner det på alle visninger, og dit eget spil venter og miner, som om du var
                            væk. Du kan gå, når du vil. Med <strong>Save and leave</strong> beholder du forsøget og fortsætter fra
                            Anomalies-visningen senere (op til <?= HBHUB_MINER_ANOMALY_SAVED_MAX ?> gemt på én gang, men ikke Speed of
                            Light). Et gemt forsøgs ur bliver ved med at gå, og det miner, som om du var væk, til du fortsætter. Med
                            almindelig <strong>Leave</strong> er det forsøg tabt. Færdigheder, Big Rips, donationer og Starbound Shifts
                            virker kun i dit eget spil. Det, du gør i en Anomaly, tæller ikke med i din statistik eller på ranglisten,
                            men at gennemføre Anomalies har sine egne præstationer.
                        </p>
                        <p>
                            At gennemføre en giver det Project Starbound, der bliver bygget, dens dele første gang (og igen første
                            gang for hvert nyt byggeri), og når du slår din bedste tid med mindst
                            <?= round(HBHUB_MINER_ANOMALY_BEST_MARGIN * 100) ?> %, og ellers <?= HBHUB_MINER_ANOMALY_REPEAT * 100 ?> %
                            af dem (rundet ned). Disse dele går ind, også mens Project Starbound er fyldt og venter på en lås, da nogle
                            låse kræver Anomalies. Du får også et mærke for hver af dem i Anomalies-visningen, med din bedste tid.
                        </p>
                        <p>
                            <strong>Afterglow:</strong> hver gang du gennemfører en (ikke kun første gang), miner dit eget spil
                            <?= HBHUB_MINER_AFTERGLOW_TIMES ?> gange så meget et stykke tid bagefter, for at gøre op for den tid, det
                            brugte på at mine, som om du var væk: en time for en Tier I-Anomaly, 3 for Tier II, 12 for Tier III og 24 for
                            The Gauntlet. En staks bliver lagt sammen, og den ugentlige Anomalys varer <?= HBHUB_MINER_ANOMALY_WEEKLY ?>
                            gange så længe i den uge. Gennemfører du en til, mens en kører, bliver den lagt til, op til
                            <?= HBHUB_MINER_AFTERGLOW_MAX_MS / 3600000 ?> timer frem. Den bliver vist under din malm med kometeffekterne
                            og virker sammen med dem og med Ignition.
                        </p>
                        <?php foreach (HBHUB_MINER_ANOMALY_TIERS as $docsTier => $docsTierData): ?>
                            <h3>Tier <?= [1 => 'I', 2 => 'II', 3 => 'III', 4 => 'IV'][$docsTier] ?>: <?= htmlspecialchars($docsTierData['name']) ?></h3>
                            <p>
                                <?= match ($docsTierData['unlock']) { 'strange' => 'Åbner, når du har tjent ' . number_format(HBHUB_MINER_ANOMALY_STRANGE, 0, ',', '.') . ' Strange Matter.', 'echoes' => 'Åbner med milepælen Echoes ved Big Bounce nr. ' . HBHUB_MINER_BOUNCE_NODES['echoes']['at'] . '.', default => 'Åbner, når du har lært Theory of Everything.' } ?>
                                <?= $docsTierData['fresh'] ? 'Fra nul, og de kan ikke stables.' : $docsTierData['parts'] . ' dele hver.' ?><?= $docsTierData['noAuto'] ? ' Autopilot og Auto Crunch er slået fra i disse.' : '' ?>
                            </p>
                            <div class="docs-table-wrap">
                                <table class="docs-table">
                                    <thead>
                                        <tr><th scope="col">Anomaly</th><th scope="col">Regel</th><th scope="col">Mål</th><?= $docsTierData['fresh'] ? '<th scope="col">Dele</th>' : '' ?></tr>
                                    </thead>
                                    <tbody>
                                        <?php foreach (HBHUB_MINER_ANOMALIES as $docsAnomaly): ?>
                                            <?php if ($docsAnomaly['tier'] !== $docsTier) continue; ?>
                                            <tr>
                                                <td><?= htmlspecialchars($docsAnomaly['name']) ?></td>
                                                <td><?= htmlspecialchars($docsAnomaly['text']) ?></td>
                                                <td><?= docsMinerNumber($docsAnomaly['goal']) ?> <?= ['runOre' => 'malm i én runde', 'darkEarned' => 'Dark Matter'][$docsAnomaly['stat'] ?? ''] ?? 'Antimatter' ?></td>
                                                <?php if ($docsTierData['fresh']): ?>
                                                    <td><?= number_format($docsAnomaly['parts'] ?? $docsTierData['parts'], 0, ',', '.') ?></td>
                                                <?php endif; ?>
                                            </tr>
                                        <?php endforeach; ?>
                                    </tbody>
                                </table>
                            </div>
                        <?php endforeach; ?>
                        <h3>Belønninger for altid</h3>
                        <p>
                            De lange Anomalies giver noget for altid, når du har gennemført dem, alene eller i en stak. Det gælder
                            også for dem, der allerede havde gennemført dem, og intet af det er produktion:
                        </p>
                        <ul>
                            <li><strong>Iron Universe:</strong> Strange Matters grundtal +<?= number_format(HBHUB_MINER_CLEARED_STRANGE_IRON, 3, ',', '.') ?> (<?= number_format(HBHUB_MINER_STRANGE_BASE, 3, ',', '.') ?> bliver <?= number_format(HBHUB_MINER_STRANGE_BASE + HBHUB_MINER_CLEARED_STRANGE_IRON, 3, ',', '.') ?>).</li>
                            <li><strong>The Gauntlet:</strong> alle Anomalies' mål er <?= round((1 - HBHUB_MINER_CLEARED_GOAL) * 100) ?> % lavere, også den ugentliges. En Anomaly, du er i gang med eller har gemt, får det lavere mål med det samme.</li>
                            <li><strong>Hands Only:</strong> klik på planeterne graver dobbelt så langt.</li>
                            <li><strong>Naked Singularity:</strong> elektronerne kan nå <?= HBHUB_MINER_CLEARED_EXCITE ?> energiniveauer mere.</li>
                            <li><strong>Alle Tier I:</strong> +<?= HBHUB_MINER_CLEARED_CURRENCY * 100 ?> % Geology.</li>
                            <li><strong>Alle Tier II:</strong> chancen for en Diamond Comet stiger op til <?= HBHUB_MINER_CLEARED_PITY_MAX * 100 ?> % i stedet for <?= HBHUB_MINER_DIAMOND_PITY_MAX * 100 ?> %.</li>
                            <li><strong>Alle Tier III:</strong> grundtallet +<?= number_format(HBHUB_MINER_CLEARED_STRANGE_TIER3, 3, ',', '.') ?> mere (<?= number_format(HBHUB_MINER_STRANGE_BASE + HBHUB_MINER_CLEARED_STRANGE_IRON + HBHUB_MINER_CLEARED_STRANGE_TIER3, 3, ',', '.') ?> i alt) og titlen <strong>Tamer of Rifts</strong> på ranglisten.</li>
                            <li><strong>Hver Echo (Tier IV):</strong> ingen bonus, kun din tid på ranglisten.</li>
                        </ul>
                        <p>
                            Strange Matter gør aldrig din produktion mindre end 1 + din Strange Matter gange, uanset grundtallet. Grundtallet
                            tæller derfor først, når det giver mere end det: med <?= number_format(HBHUB_MINER_STRANGE_BASE, 3, ',', '.') ?> fra
                            omkring 1.460 Strange Matter, med 1,006 fra omkring 1.180 og med 1,008 fra omkring 850.
                        </p>
                        <p>
                            Målene kan stadig ændre sig, efterhånden som Anomalies bliver balanceret. Et mål bliver aldrig højere for en
                            Anomaly, du allerede er i gang med eller har gemt, men det kan blive lavere: bliver et mål sænket, får din
                            runde det nye mål med det samme, og er du allerede forbi det, er den klaret ved næste tjek, med tiden regnet
                            fra starten.
                        </p>
                    </section>

                    <?php
                    $docsEarth = HBHUB_MINER_PLANETS['earth'];
                    $docsMoon = HBHUB_MINER_PLANETS['moon'];
                    $docsMars = HBHUB_MINER_PLANETS['mars'];
                    // How long, in Danish (an ability's time or its cooldown)
                    $docsTime = static fn (int $ms): string => $ms >= 3600000 ? ($ms / 3600000) . ($ms === 3600000 ? ' time' : ' timer')
                        : ($ms >= 60000 ? ($ms / 60000) . ($ms === 60000 ? ' minut' : ' minutter') : ($ms / 1000) . ' sekunder');
                    // A planet's drill abilities as list items: what each does, for how long and when it's ready again
                    $docsAbilities = static function (string $planetId) use ($docsTime): void {
                        $planet = HBHUB_MINER_PLANETS[$planetId];
                        $where = ['earth' => 'Jorden', 'moon' => 'Månen', 'mars' => 'Mars'][$planetId];
                        foreach (HBHUB_MINER_DRILL_ABILITIES as $ability) {
                            if ($ability['planet'] !== $planetId) continue;
                            $does = $ability['type'] === 'leap'
                                ? 'gravningen på ' . $where . ' springer ' . number_format($ability['km'], 0, ',', '.') . ' km dybere med det samme, gennem alle slags sten. Det tæller som almindelig gravning: du får ' . $planet['currency'] . ' for de km, landemærkernes beskeder og præstationer, og lagenes fordele'
                                : match ($ability['type']) {
                                    'clicks' => 'klik på ' . $where . ' graver ' . $ability['value'] . ' gange så langt',
                                    'away' => 'borene graver med fuld fart, mens du er væk',
                                    'drills' => 'borene på ' . $where . ' graver ' . $ability['value'] . ' gange så hurtigt',
                                    'shield' => 'støvstorme stopper ikke borene på ' . $where,
                                    default => 'alle lag er bløde som jord',
                                } . ' i ' . $docsTime($ability['ms']);
                            echo '<li><strong>', htmlspecialchars($ability['name']), '</strong> (',
                                htmlspecialchars($planet['drills'][$ability['drill']]['name']), '): ',
                                htmlspecialchars($does . '. Klar igen ' . $docsTime($ability['cooldown']) . ' efter, at den blev brugt.'), '</li>';
                        }
                    };
                    // What an electron costs: its planet's currency, and Geology for the Moon's
                    $docsElectronCost = static fn (array $electron): string => implode(' og ', array_map(
                        static fn (string $planetId, float $cost): string => number_format($cost, 0, ',', '.') . ' ' . HBHUB_MINER_PLANETS[$planetId]['currency'],
                        array_keys($electron['cost']), $electron['cost']));
                    ?>
                    <section id="milky-way" aria-labelledby="docs-milky-way">
                        <h2 id="docs-milky-way">Milky Way</h2>
                        <p>
                            For <?= number_format(HBHUB_MINER_MILKY_WAY_COST, 0, ',', '.') ?> Dark Matter låser du Milky Way op øverst i
                            Dark Matter-visningen. Den er din for altid: Big Crunch og Big Rip rører den ikke. Her graver du dig ned i
                            Jorden og siden Månen og Mars, ved at klikke i dem og med bor, gennem deres rigtige lag, for Geology,
                            Selenology og Areology. Intet i Milky Way gør din
                            minedrift hurtigere: lagene giver andre fordele, og planeternes valuta lærer elektroner i atomet. Den står stille,
                            mens du er i en Anomaly.
                        </p>
                        <p>
                            Visningen er et solsystem, du kan zoome ind i, med menuen til højre (på telefonen nederst). Under
                            <strong>Solar System</strong> ser du alle planeterne, og Jorden er der, hvor du graver; klik på en planet
                            for at flyve derhen. Under <strong>Earth</strong> får du et kort om planeten, og Månen, som er den næste
                            verden og åbner med dit Knowledge Level (se nedenfor). Når Månen er åben, kan du flyve derhen og grave i
                            den på samme måde (se <a href="#docs-moon">Månen</a>), og efter Månen kommer
                            <a href="#docs-mars">Mars</a>. Andre planeter er låst indtil videre. Under
                            <strong>Inside Earth</strong> er Jorden skåret op, så du kan se lagene, skakten og borehovedet. Her klikker
                            du hvor som helst for at grave, og panelet ved siden af viser dybden, laget du er i, en måler med alle
                            landemærkerne og hvor langt der er til det næste. Snittet er ikke målfast: skorpen ville ellers kun være en
                            streg. Du kan også rulle med musen for at zoome mellem de tre.
                        </p>
                        <p>
                            Borene er motoren. Hvert klik graver <?= number_format(HBHUB_MINER_EARTH_CLICK_KM * 100000, 1, ',', '.') ?> cm
                            plus et sekunds arbejde fra dine bor, så klik betyder mest de første minutter, og derefter tager borene over.
                            Borene graver også, mens du er væk, med <?= round(HBHUB_MINER_DRILL_AWAY * 100) ?> % af farten. Al gravning
                            går hurtigere, jo mere malm du miner i sekundet: den ganges med 1 + log10(malm i sekundet) /
                            <?= HBHUB_MINER_DIG_ORE_DIVISOR ?>, så en, der miner 10<sup>125</sup> malm i sekundet, graver cirka dobbelt
                            så hurtigt som en, der miner 10<sup>10</sup>. Jo dybere du kommer, jo hårdere er laget: samme arbejde graver
                            kun den andel af vejen, der står under <em>Fart</em> i tabellen. Til gengæld giver hver km mere Geology.
                        </p>
                        <div class="docs-table-wrap">
                            <table class="docs-table">
                                <thead>
                                    <tr><th scope="col">Lag</th><th scope="col">Dybde</th><th scope="col">Geology for hver km</th><th scope="col">Fart</th><th scope="col">Når du når det</th></tr>
                                </thead>
                                <tbody>
                                    <?php $docsTop = 0; foreach ($docsEarth['layers'] as $docsLayer): ?>
                                        <tr>
                                            <td><?= htmlspecialchars($docsLayer['name']) ?></td>
                                            <td><?= number_format($docsTop, 0, ',', '.') ?>-<?= number_format($docsLayer['to'], 0, ',', '.') ?> km</td>
                                            <td><?= number_format($docsLayer['perKm'], 0, ',', '.') ?></td>
                                            <td><?= round($docsLayer['hard'] * 100) ?> %</td>
                                            <td><?= isset($docsLayer['perk']) ? htmlspecialchars(HBHUB_MINER_LAYER_PERKS[$docsLayer['perk']]['name'] . ': ' . HBHUB_MINER_LAYER_PERKS[$docsLayer['perk']]['text']) : '-' ?></td>
                                        </tr>
                                    <?php $docsTop = $docsLayer['to']; endforeach; ?>
                                    <tr>
                                        <td>Centrum</td>
                                        <td><?= number_format($docsTop, 0, ',', '.') ?> km</td>
                                        <td>-</td>
                                        <td>-</td>
                                        <td>
                                            <?= htmlspecialchars(HBHUB_MINER_LAYER_PERKS[$docsEarth['centrePerk']]['name'] . ': ' . HBHUB_MINER_LAYER_PERKS[$docsEarth['centrePerk']]['text']) ?>
                                            Og asteroideskinnet <?= htmlspecialchars(HBHUB_MINER_SKINS[$docsEarth['skin']]['name']) ?>.
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                        <h3>Bor</h3>
                        <p>
                            Der er fire slags bor. Hand Auger har du fra start, og de stærkere låses op med Geology på deres kort. Hvert
                            bor koster <?= round((HBHUB_MINER_DRILL_GROWTH - 1) * 100) ?> % mere end det før af samme slags, og du kan have
                            op til <?= HBHUB_MINER_DRILL_CAP ?> af hver slags, til færdighedstræet giver plads til flere.
                        </p>
                        <div class="docs-table-wrap">
                            <table class="docs-table">
                                <thead>
                                    <tr><th scope="col">Bor</th><th scope="col">Låses op for</th><th scope="col">Det første koster</th><th scope="col">Graver i timen</th></tr>
                                </thead>
                                <tbody>
                                    <?php foreach ($docsEarth['drills'] as $docsDrill): ?>
                                        <tr>
                                            <td><?= htmlspecialchars($docsDrill['name']) ?></td>
                                            <td><?= $docsDrill['unlock'] > 0 ? number_format($docsDrill['unlock'], 0, ',', '.') . ' Geology' : 'Start' ?></td>
                                            <td><?= number_format($docsDrill['cost'], 0, ',', '.') ?> Geology</td>
                                            <td><?= $docsDrill['km'] * 3600 < 0.001 ? number_format($docsDrill['km'] * 3600 * 100000, 1, ',', '.') . ' cm' : number_format($docsDrill['km'] * 3600 * 1000, 2, ',', '.') . ' m' ?> i skorpen, før farten fra din malm</td>
                                        </tr>
                                    <?php endforeach; ?>
                                </tbody>
                            </table>
                        </div>
                        <h3>Landemærker</h3>
                        <p>
                            På vejen ned passerer du rigtige steder fra Jordens geologi. Hvert landemærke giver en præstation og en
                            besked, og dem i toppen af et lag giver også lagets fordel. Mellem <?= HBHUB_MINER_DIG_SHARD_FROM ?> og
                            <?= HBHUB_MINER_DIG_SHARD_TO ?> km, hvor diamanter dannes, finder hvert klik på Jorden (ikke auto-klik) en
                            Star Shard med en chance på 1 til <?= number_format(1 / HBHUB_MINER_DIG_SHARD_CHANCE, 0, ',', '.') ?>.
                        </p>
                        <div class="docs-table-wrap">
                            <table class="docs-table">
                                <thead>
                                    <tr><th scope="col">Dybde</th><th scope="col">Landemærke</th><th scope="col">Præstation</th></tr>
                                </thead>
                                <tbody>
                                    <?php foreach (HBHUB_MINER_LANDMARKS['earth'] as $docsLandmark): ?>
                                        <tr>
                                            <td><?= number_format($docsLandmark['depth'], floor($docsLandmark['depth']) == $docsLandmark['depth'] ? 0 : 3, ',', '.') ?> km</td>
                                            <td><?= htmlspecialchars($docsLandmark['title']) ?></td>
                                            <td><?= htmlspecialchars(HBHUB_MINER_ACHIEVEMENTS[$docsLandmark['achievement']]['name']) ?></td>
                                        </tr>
                                    <?php endforeach; ?>
                                </tbody>
                            </table>
                        </div>
                        <h3>Borehuller</h3>
                        <p>
                            Når du har nået en planets centrum, kan du starte et nyt borehul med <strong>Start a new borehole</strong>
                            i dybdepanelet, når du kigger ind i den (<strong>Inside Earth</strong>, <strong>Inside the Moon</strong>
                            eller <strong>Inside Mars</strong>). Det gælder alle planeterne, så hver planets valuta bliver ved med at
                            komme efter dens centrum, og du kan altid tjene til atomets elektroner, også dem, der koster en tidligere
                            planets valuta. Dybden starter forfra fra overfladen et nyt sted, og
                            du beholder alt andet: bor, færdighedstræer, elektroner og lagenes fordele. Dine bor graver det nye hul,
                            også mens du er væk eller på en anden planet, og du kan klikke med som før. Du kommer forbi de samme
                            landemærker og får deres beskeder igen, men ikke deres præstationer.
                        </p>
                        <p>
                            Hvert færdigt borehul får al gravning i Milky Way til at gå
                            <?= round(HBHUB_MINER_BOREHOLE_DIG * 100) ?> % hurtigere, men kun op til planetens eget loft: Jorden
                            <?= hbHubMinerBoreholeCap('earth') ?>, Månen <?= hbHubMinerBoreholeCap('moon') ?> og Mars
                            <?= hbHubMinerBoreholeCap('mars') ?> huller. Den fulde bonus
                            (+<?= round(HBHUB_MINER_BOREHOLE_DIG * (hbHubMinerBoreholeCap('earth') + hbHubMinerBoreholeCap('moon') + hbHubMinerBoreholeCap('mars')) * 100) ?> %)
                            kræver altså huller på alle tre. Det første hul på hver planet, det du gravede ned til centrum, tæller
                            med. Du må gerne grave flere huller end loftet: de giver en valgfri ekstra bonus, hvor det første giver
                            +<?= number_format(HBHUB_MINER_BOREHOLE_SOFT * (1 - HBHUB_MINER_BOREHOLE_SOFT_RATIO) * 100, 1, ',', '.') ?> %,
                            og hvert næste <?= round(HBHUB_MINER_BOREHOLE_SOFT_RATIO * 100) ?> % af det forrige, så de alle sammen
                            aldrig giver over +<?= round(HBHUB_MINER_BOREHOLE_SOFT * 100) ?> %. Den står for sig selv under
                            tælleren som <em>Optional bonus</em>. Et nyt hul starter ikke af sig selv: når et er færdigt, venter dine
                            bor, til du starter det næste. Antallet står i dybdepanelet og under <strong>Stats</strong>, hvert hul
                            får sin egen lille borerig på planeten, og de færdige skakte ses i snittet. Der er præstationer for 1, 3, 10
                            og 25 borehuller, på alle planeterne tilsammen og også ud over lofterne.
                        </p>
                        <h3>Borenes færdighedstræer</h3>
                        <p>
                            Hver slags bor har sit eget færdighedstræ (knappen <strong>Skill tree</strong> på borets kort), købt med
                            Geology (Månens bor med Selenology og Mars' bor med Areology). Træet gør kun den slags bor bedre. Det har fire linjer på tre trin, og hvert trin åbner, når du ejer
                            <?= htmlspecialchars(implode(', ', array_slice(HBHUB_MINER_TREE_ROWS, 0, -1)) . ' og ' . HBHUB_MINER_TREE_ROWS[count(HBHUB_MINER_TREE_ROWS) - 1]) ?>
                            bor af den slags. En opgradering koster <?= number_format(HBHUB_MINER_TREE_COST, 0, ',', '.') ?> Geology gange
                            dens pris i tabellen, og <?= HBHUB_MINER_TREE_TIER ?> gange så meget for hvert stærkere bor (Rotary Rig
                            <?= HBHUB_MINER_TREE_TIER ?> gange, Deep Bore <?= HBHUB_MINER_TREE_TIER ** 2 ?> gange og Plasma Lance
                            <?= HBHUB_MINER_TREE_TIER ** 3 ?> gange). Hver Master, du har købt, på en hvilken som helst planet, får
                            al gravning på alle planeter til at gå <?= round(HBHUB_MINER_ULTIMATE_DIG * 100) ?> % hurtigere.
                        </p>
                        <div class="docs-table-wrap">
                            <table class="docs-table">
                                <thead>
                                    <tr><th scope="col">Opgradering</th><th scope="col">Giver</th><th scope="col">Pris</th></tr>
                                </thead>
                                <tbody>
                                    <?php foreach (HBHUB_MINER_DRILL_TREE as $docsNode): ?>
                                        <tr>
                                            <td><?= htmlspecialchars($docsNode['name']) ?></td>
                                            <td><?= htmlspecialchars(match ($docsNode['type']) {
                                                'cap' => 'Plads til ' . $docsNode['value'] . ' bor',
                                                'speed' => 'Boret graver ' . $docsNode['value'] . ' gange så hurtigt',
                                                'click' => 'Hvert klik graver et sekunds arbejde mere fra boret',
                                                'cheap' => 'Boret bliver ' . round((1 - $docsNode['value']) * 100) . ' % billigere',
                                                'synergy' => '+' . $docsNode['value'] * 100 . ' % fart for hvert bor, du ejer af de andre slags',
                                                'rich' => '+' . $docsNode['value'] * 100 . ' % Geology fra borets km',
                                                'ability' => 'Borets evne (se nedenfor)',
                                                default => 'Boret graver ' . $docsNode['value'] . ' gange så hurtigt (kræver alle de andre)',
                                            }) ?></td>
                                            <td><?= $docsNode['price'] ?></td>
                                        </tr>
                                    <?php endforeach; ?>
                                </tbody>
                            </table>
                        </div>
                        <p>
                            Evnerne bruges med en knap på borets kort og er klar igen et stykke tid efter, at de blev brugt. De virker
                            ikke i en Anomaly.
                        </p>
                        <ul>
                            <?php $docsAbilities('earth'); ?>
                        </ul>
                        <h3 id="docs-moon">Månen</h3>
                        <p>
                            Månen åbner ved Knowledge Level <?= HBHUB_MINER_PLANET_UNLOCKS['moon']['level'] ?> (se nedenfor). Flyv
                            derhen med <strong>The Moon</strong> i menuen, og kig ind med <strong>Inside the Moon</strong>. Her graver
                            du for <?= htmlspecialchars($docsMoon['currency']) ?>, Månens egen valuta, og klik graver Månen i stedet
                            for Jorden. Månen har sine egne fire bor, købt med Selenology, og de graver kun Månen, mens Jordens bor
                            bliver ved med at grave dine borehuller. Alle planeter graver på samme tid, også mens du er væk. Den lave
                            tyngdekraft gør al gravning på Månen <?= round(($docsMoon['gravity'] - 1) * 100) ?> % hurtigere, men
                            skorpen er tyk og hård.
                        </p>
                        <div class="docs-table-wrap">
                            <table class="docs-table">
                                <thead>
                                    <tr><th scope="col">Lag</th><th scope="col">Dybde</th><th scope="col">Selenology for hver km</th><th scope="col">Fart</th><th scope="col">Når du når det</th></tr>
                                </thead>
                                <tbody>
                                    <?php $docsTop = 0; foreach ($docsMoon['layers'] as $docsLayer): ?>
                                        <tr>
                                            <td><?= htmlspecialchars($docsLayer['name']) ?></td>
                                            <td><?= number_format($docsTop, 0, ',', '.') ?>-<?= number_format($docsLayer['to'], 0, ',', '.') ?> km</td>
                                            <td><?= docsMinerNumber($docsLayer['perKm']) ?></td>
                                            <td><?= round($docsLayer['hard'] * 100) ?> %</td>
                                            <td><?= isset($docsLayer['perk']) ? htmlspecialchars(HBHUB_MINER_LAYER_PERKS[$docsLayer['perk']]['name'] . ': ' . HBHUB_MINER_LAYER_PERKS[$docsLayer['perk']]['text']) : '-' ?></td>
                                        </tr>
                                    <?php $docsTop = $docsLayer['to']; endforeach; ?>
                                    <tr>
                                        <td>Centrum</td>
                                        <td><?= number_format($docsTop, 0, ',', '.') ?> km</td>
                                        <td>-</td>
                                        <td>-</td>
                                        <td>
                                            <?= htmlspecialchars(HBHUB_MINER_LAYER_PERKS[$docsMoon['centrePerk']]['name'] . ': ' . HBHUB_MINER_LAYER_PERKS[$docsMoon['centrePerk']]['text']) ?>
                                            Og asteroideskinnet <?= htmlspecialchars(HBHUB_MINER_SKINS[$docsMoon['skin']]['name']) ?>.
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                        <p>
                            Månens bor fungerer som Jordens: hvert koster <?= round((HBHUB_MINER_DRILL_GROWTH - 1) * 100) ?> % mere end
                            det før af samme slags, og hver slags har sit eget færdighedstræ, magen til Jordens, hvor en opgradering
                            koster <?= number_format($docsMoon['treeCost'], 0, ',', '.') ?> Selenology gange dens pris i tabellen
                            ovenfor (og <?= HBHUB_MINER_TREE_TIER ?> gange så meget for hvert stærkere bor).
                        </p>
                        <div class="docs-table-wrap">
                            <table class="docs-table">
                                <thead>
                                    <tr><th scope="col">Bor</th><th scope="col">Låses op for</th><th scope="col">Det første koster</th></tr>
                                </thead>
                                <tbody>
                                    <?php foreach ($docsMoon['drills'] as $docsDrill): ?>
                                        <tr>
                                            <td><?= htmlspecialchars($docsDrill['name']) ?></td>
                                            <td><?= $docsDrill['unlock'] > 0 ? number_format($docsDrill['unlock'], 0, ',', '.') . ' Selenology' : 'Start' ?></td>
                                            <td><?= number_format($docsDrill['cost'], 0, ',', '.') ?> Selenology</td>
                                        </tr>
                                    <?php endforeach; ?>
                                </tbody>
                            </table>
                        </div>
                        <p>Månens bor har deres egne evner:</p>
                        <ul>
                            <?php $docsAbilities('moon'); ?>
                        </ul>
                        <p>Landemærkerne på vejen ned, hver med sin præstation. Der er også præstationer for dit første bor på Månen og for at bruge Low Gravity Leap.</p>
                        <div class="docs-table-wrap">
                            <table class="docs-table">
                                <thead>
                                    <tr><th scope="col">Dybde</th><th scope="col">Landemærke</th><th scope="col">Præstation</th></tr>
                                </thead>
                                <tbody>
                                    <?php foreach (HBHUB_MINER_LANDMARKS['moon'] as $docsLandmark): ?>
                                        <tr>
                                            <td><?= number_format($docsLandmark['depth'], floor($docsLandmark['depth']) == $docsLandmark['depth'] ? 0 : 3, ',', '.') ?> km</td>
                                            <td><?= htmlspecialchars($docsLandmark['title']) ?></td>
                                            <td><?= htmlspecialchars(HBHUB_MINER_ACHIEVEMENTS[$docsLandmark['achievement']]['name']) ?></td>
                                        </tr>
                                    <?php endforeach; ?>
                                </tbody>
                            </table>
                        </div>
                        <h3 id="docs-mars">Mars</h3>
                        <p>
                            Mars åbner ved Knowledge Level <?= HBHUB_MINER_PLANET_UNLOCKS['mars']['level'] ?>, som Human Knowledge fra
                            Månens centrum bringer dig til. Flyv derhen med <strong>Mars</strong> i menuen, og kig ind med
                            <strong>Inside Mars</strong>. Her graver du for <?= htmlspecialchars($docsMars['currency']) ?>, Mars' egen
                            valuta, med Mars' egne fire bor, der kun graver Mars. Tyngdekraften gør al gravning på Mars
                            <?= round(($docsMars['gravity'] - 1) * 100) ?> % hurtigere.
                        </p>
                        <p>
                            Mars har <strong>støvstorme</strong>. Tiden er delt i perioder på
                            <?= HBHUB_MINER_STORM_EVERY / 3600000 ?> timer, regnet fra midnat UTC, og i hver af dem blæser der en storm i
                            <?= HBHUB_MINER_STORM_MS / 60000 ?> minutter, på et tidspunkt, der er tilfældigt, men det samme for dit spil,
                            hver gang det regnes ud. Mens stormen blæser, graver borene på Mars ikke, heller ikke mens du er væk, men
                            klik graver stadig, og Jordens og Månens bor graver videre. Dybdepanelet viser, hvornår den næste storm
                            kommer, og hvor længe den, der blæser nu, varer, og Mars bliver dækket af støv. Thermal Moles evne,
                            Dust Shield, holder borene i gang gennem stormene, så længe den er tændt, og to af Mars' elektroner gør
                            stormene kortere.
                        </p>
                        <div class="docs-table-wrap">
                            <table class="docs-table">
                                <thead>
                                    <tr><th scope="col">Lag</th><th scope="col">Dybde</th><th scope="col">Areology for hver km</th><th scope="col">Fart</th><th scope="col">Når du når det</th></tr>
                                </thead>
                                <tbody>
                                    <?php $docsTop = 0; foreach ($docsMars['layers'] as $docsLayer): ?>
                                        <tr>
                                            <td><?= htmlspecialchars($docsLayer['name']) ?></td>
                                            <td><?= number_format($docsTop, 0, ',', '.') ?>-<?= number_format($docsLayer['to'], 0, ',', '.') ?> km</td>
                                            <td><?= docsMinerNumber($docsLayer['perKm']) ?></td>
                                            <td><?= round($docsLayer['hard'] * 100) ?> %</td>
                                            <td><?= isset($docsLayer['perk']) ? htmlspecialchars(HBHUB_MINER_LAYER_PERKS[$docsLayer['perk']]['name'] . ': ' . HBHUB_MINER_LAYER_PERKS[$docsLayer['perk']]['text']) : '-' ?></td>
                                        </tr>
                                    <?php $docsTop = $docsLayer['to']; endforeach; ?>
                                    <tr>
                                        <td>Centrum</td>
                                        <td><?= number_format($docsTop, 0, ',', '.') ?> km</td>
                                        <td>-</td>
                                        <td>-</td>
                                        <td>
                                            <?= htmlspecialchars(HBHUB_MINER_LAYER_PERKS[$docsMars['centrePerk']]['name'] . ': ' . HBHUB_MINER_LAYER_PERKS[$docsMars['centrePerk']]['text']) ?>
                                            Og asteroideskinnet <?= htmlspecialchars(HBHUB_MINER_SKINS[$docsMars['skin']]['name']) ?>.
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                        <p>
                            Mars' bor fungerer som Jordens og Månens, og en opgradering i deres færdighedstræer koster
                            <?= number_format($docsMars['treeCost'], 0, ',', '.') ?> Areology gange dens pris i tabellen ovenfor (og
                            <?= HBHUB_MINER_TREE_TIER ?> gange så meget for hvert stærkere bor).
                        </p>
                        <div class="docs-table-wrap">
                            <table class="docs-table">
                                <thead>
                                    <tr><th scope="col">Bor</th><th scope="col">Låses op for</th><th scope="col">Det første koster</th></tr>
                                </thead>
                                <tbody>
                                    <?php foreach ($docsMars['drills'] as $docsDrill): ?>
                                        <tr>
                                            <td><?= htmlspecialchars($docsDrill['name']) ?></td>
                                            <td><?= $docsDrill['unlock'] > 0 ? number_format($docsDrill['unlock'], 0, ',', '.') . ' Areology' : 'Start' ?></td>
                                            <td><?= number_format($docsDrill['cost'], 0, ',', '.') ?> Areology</td>
                                        </tr>
                                    <?php endforeach; ?>
                                </tbody>
                            </table>
                        </div>
                        <p>Mars' bor har deres egne evner:</p>
                        <ul>
                            <?php $docsAbilities('mars'); ?>
                        </ul>
                        <p>
                            Landemærkerne på vejen ned, hver med sin præstation. Der er også præstationer for at åbne Mars, for dit
                            første bor dér og for at have Dust Shield tændt, mens en støvstorm blæser.
                        </p>
                        <div class="docs-table-wrap">
                            <table class="docs-table">
                                <thead>
                                    <tr><th scope="col">Dybde</th><th scope="col">Landemærke</th><th scope="col">Præstation</th></tr>
                                </thead>
                                <tbody>
                                    <?php foreach (HBHUB_MINER_LANDMARKS['mars'] as $docsLandmark): ?>
                                        <tr>
                                            <td><?= $docsLandmark['depth'] < 0.001 ? number_format($docsLandmark['depth'] * 100000, 0, ',', '.') . ' cm' : number_format($docsLandmark['depth'], floor($docsLandmark['depth']) == $docsLandmark['depth'] ? 0 : 1, ',', '.') . ' km' ?></td>
                                            <td><?= htmlspecialchars($docsLandmark['title']) ?></td>
                                            <td><?= htmlspecialchars(HBHUB_MINER_ACHIEVEMENTS[$docsLandmark['achievement']]['name']) ?></td>
                                        </tr>
                                    <?php endforeach; ?>
                                </tbody>
                            </table>
                        </div>
                        <h3>Human Knowledge og Knowledge Level</h3>
                        <p>
                            Human Knowledge er al den Geology, Selenology og Areology, du nogensinde har gravet op. At bruge dem gør den ikke mindre. Hver
                            gang den når en ny tierpotens (10, 100, 1.000, 10.000 og så videre), stiger dit <strong>Knowledge
                            Level</strong> med 1, og hvert level får al gravning i Milky Way til at gå
                            <?= round(HBHUB_MINER_KNOWLEDGE_DIG * 100) ?> % hurtigere, både klik og bor. Det gør aldrig din minedrift
                            hurtigere, og det gælder ikke i en Anomaly, hvor der ikke graves. Øverst i Milky Way-visningen ser du dit
                            level, og hvor meget der mangler til det næste, og du får en besked, når du når et nyt. Der er præstationer
                            for level 6, 7 og 8.
                        </p>
                        <p>
                            Jo mere menneskeheden ved, jo længere kan vi rejse: planeterne efter Jorden åbner kun med dit Knowledge
                            Level. Månen åbner ved level <?= HBHUB_MINER_PLANET_UNLOCKS['moon']['level'] ?>. Når du når Jordens
                            centrum, giver Core Sample dig også
                            <?= docsMinerNumber(HBHUB_MINER_LAYER_PERKS['coreSample']['knowledge']) ?> Human Knowledge, og det er nok
                            til at nå level <?= HBHUB_MINER_PLANET_UNLOCKS['moon']['level'] ?>, så Månen åbner for alle, der når
                            centrum. Kortet om en låst planet viser, hvilket level den åbner ved, og hvor langt du er. Når en planet
                            åbner, får du en besked og en præstation. Hver planets valuta tæller med sin egen vægt i Human
                            Knowledge, så en ny planets store tal ikke åbner de næste med det samme. Månens centrum giver
                            <?= docsMinerNumber(HBHUB_MINER_LAYER_PERKS[$docsMoon['centrePerk']]['knowledge']) ?> Human Knowledge, nok
                            til level <?= HBHUB_MINER_PLANET_UNLOCKS['mars']['level'] ?>, hvor Mars åbner.
                        </p>
                        <h3>Fra hovedspillet</h3>
                        <p>
                            Dine Big Crunches og Warp Jumps i hovedspillet hjælper også i Milky Way, regnet i størrelsesordener, så de
                            første tæller mest. Big Crunches giver
                            +<?= round(HBHUB_MINER_MILKY_CRUNCH_STEP * 100) ?> % Geology for hver tierpotens (10, 100, 1.000 ...), og
                            Warp Jumps giver +<?= round(HBHUB_MINER_MILKY_WARP_STEP * 100) ?> % gravefart for hver. Begge stopper ved
                            +<?= round(HBHUB_MINER_MILKY_CRUNCH_STEP * log10(HBHUB_MINER_MILKY_CRUNCH_CAP_AT) * 100) ?> %, som du når
                            ved <?= number_format(HBHUB_MINER_MILKY_CRUNCH_CAP_AT, 0, ',', '.') ?>. Det er alle dem, du nogensinde har
                            lavet, så har du lavet mange, får du det hele med det samme. Det gør aldrig din minedrift hurtigere og gælder
                            ikke i en Anomaly. Du ser begge øverst i Milky Way-visningen og under <strong>Stats</strong>.
                        </p>
                        <h3>Atomet</h3>
                        <p>
                            Atomets kerne er Milky Way, og hver planet åbner en elektronskal om den, med plads til 2n² elektroner, som i
                            rigtig fysik. Jorden er skal 1, med plads til 2, Månen skal 2, med plads til 8, og Mars skal 3, med plads
                            til 18. Månens elektroner koster både Selenology og Geology, Mars' både Areology og Geology, og nogle af dem
                            virker kun på én planet.
                            En lært elektron kan exciteres til et højere energiniveau: hvert giver +<?= HBHUB_MINER_EXCITE_STEP * 100 ?> % af
                            elektronens grundeffekt og koster <?= number_format(HBHUB_MINER_EXCITE_COST, 1, ',', '.') ?> gange niveauet før.
                            Du kan nå <?= HBHUB_MINER_EXCITE_PER_PLANET ?> niveauer for hver planet, du har åbnet (<?= HBHUB_MINER_CLEARED_EXCITE ?>
                            mere med Naked Singularity gennemført); derefter står der
                            <em>The next energy level needs a new planet</em>.
                        </p>
                        <div class="docs-table-wrap">
                            <table class="docs-table">
                                <thead>
                                    <tr><th scope="col">Elektron</th><th scope="col">Koster</th><th scope="col">Hvad den gør</th></tr>
                                </thead>
                                <tbody>
                                    <?php foreach (HBHUB_MINER_ELECTRONS as $docsElectron): ?>
                                        <tr>
                                            <td><?= htmlspecialchars($docsElectron['name']) ?></td>
                                            <td><?= htmlspecialchars($docsElectronCost($docsElectron)) ?></td>
                                            <td><?= htmlspecialchars($docsElectron['text']) ?></td>
                                        </tr>
                                    <?php endforeach; ?>
                                </tbody>
                            </table>
                        </div>
                        <p>Tallene kan stadig ændre sig, efterhånden som Milky Way bliver balanceret. Flere planeter kommer senere.</p>
                    </section>

                    <section id="rules" aria-labelledby="docs-rules">
                        <h2 id="docs-rules">Sådan spiller du, fra spillet</h2>
                        <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/spaceOreMiner/rules.php'; ?>
                    </section>

                    <section id="saving" aria-labelledby="docs-saving">
                        <h2 id="docs-saving">At gemme, og at spille fair</h2>
                        <p>
                            Dit spil bliver gemt på HB Hubs server hvert <?= HBHUB_MINER_SAVE_SECONDS ?>. sekund, og når du går, så du
                            kan fortsætte fra en hvilken som helst enhed. Mens du er væk, bliver dine bygninger ved med at mine med
                            <?= HBHUB_MINER_OFFLINE_RATE * 100 ?> % af farten, eller mere, når Cosmic Engine har trinene til det.
                        </p>
                        <p>
                            Går spillet ned eller fryser, før det er gemt, bliver det, du gjorde lige før, holdt i din browser og gemt,
                            næste gang du åbner spillet dér. Efter et nedbrud spørger spillet, om det må sende en nedbrudsrapport, så
                            problemet kan findes og rettes. Den bliver kun sendt, hvis du siger ja, og du kan se, hvad der står i den,
                            først. Når du har svaret, tømmer spillet browserens cache af siden og genindlæser, så det
                            kører på de nyeste filer (dine gemte ting og indstillinger bliver liggende). Nogle browsere sender
                            også selv en kort besked, hvis spillets fane løber tør for hukommelse eller holder op med at svare, og den siger ikke, hvem du er (mere i
                            <a href="/legal/privacy#what">privatlivspolitikken</a>).
                        </p>
                        <p>
                            Serveren spiller hvert klik og køb igen for at tjekke det, så der ikke kan snydes på
                            <a href="/games/ore-mining-inc/leaderboard">ranglisten</a> fra browseren. Klik tæller kun op til
                            <?= HBHUB_MINER_CLICKS_PER_SECOND ?> i sekundet, og klik i et helt jævnt tempo (som en autoklikkers, eller en
                            tast, der bliver holdt nede) miner kun <?= HBHUB_MINER_AUTO_VALUE * 100 ?> %, indtil tempoet ændrer sig.
                            Autoklikkere og scripts er alligevel ikke tilladt.
                        </p>
                        <p>
                            Under <strong>Settings</strong> i spillet kan du vælge, hvordan store tal skrives: med navne
                            (<strong>Names</strong>, fx 1,23 million) eller videnskabeligt (<strong>Scientific</strong>, fx
                            1,23 &times; 10&#x2076;). Det gælder alle tal fra en million og op, også på ranglisten, og ændrer kun,
                            hvordan tallene ser ud. Valget gemmes i din browser.
                        </p>
                    </section>
<?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/docs/bottom.php'; ?>
