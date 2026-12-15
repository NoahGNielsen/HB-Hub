<?php
// How to play Ore Mining Inc., shown in the game's How to play popup (games/spaceOreMiner/index.php) and on its docs
// page (docs/games/ore-mining-inc.php). In Danish, like the docs (a public page), also in the game, but everything
// named in the game (buildings, upgrades, views, Anomalies) keeps the English name the game shows it by. The numbers
// are miner.php's, so it has to be included first. miner.php and spaceOreMiner.js play by these rules, so change them
// together.

/**
 * A big number the Danish way (long scale: a milliard is the game's billion, a billion its trillion), like
 * "10 billioner". Only for the few big numbers below.
 */
$rulesNumber = static function (float $number): string {
    foreach ([[1e12, 'billion', 'billioner'], [1e9, 'milliard', 'milliarder'], [1e6, 'million', 'millioner']] as [$size, $one, $many]) {
        if ($number >= $size) {
            $shown = rtrim(rtrim(number_format($number / $size, 2, ',', '.'), '0'), ',');
            return $shown . ' ' . ($shown === '1' ? $one : $many);
        }
    }
    return number_format($number, 0, ',', '.');
};
?>
<ul class="casino-rule-list" lang="da">
    <li>Klik på asteroiden for at mine malm. Brug den i butikken på bygninger, som miner for dig hvert sekund, og på opgraderinger, der gør klik og bygninger bedre.</li>
    <li>
        Med <b>Effects</b> på Auto, Normal eller Quality i indstillingerne er asteroiden en 3D-sten, der drejer rundt. Den
        skifter farve og navn, jo mere malm du har minet i runden (hver 3. tierpotens op til 10<sup>27</sup>, derefter hver
        10. op til 10<sup>300</sup>, fra Grey Rock til Infinity). Revner vokser hen over den frem mod næste tierpotens, og
        når du når den, springer den i stykker, og den næste asteroide kommer frem indefra (højst én gang hvert 8. sekund).
        Dine klik graver huller med malm i. Det er kun til pynt og ændrer intet i spillet. Med Performance eller Maximum
        performance er det den klassiske asteroide.
    </li>
    <li>
        Hver bygning koster <?= round((HBHUB_MINER_COST_GROWTH - 1) * 100) ?> % mere end den før
        (Space Pickaxe Guys kun <?= round((HBHUB_MINER_BUILDINGS['pickaxe']['growth'] - 1) * 100) ?> %). Hver af dem
        får <?= count(HBHUB_MINER_BUILDING_UPGRADE_AT) ?> opgraderinger, ved
        <?= implode(', ', array_slice(HBHUB_MINER_BUILDING_UPGRADE_AT, 0, -1)) ?> og
        <?= HBHUB_MINER_BUILDING_UPGRADE_AT[count(HBHUB_MINER_BUILDING_UPGRADE_AT) - 1] ?> ejede, som fordobler, hvad den
        miner, og Space Pickaxe Guys får crew-opgraderinger, der får dem til at mine mere for hver anden bygning, du ejer.
    </li>
    <li>En gang imellem flyver en Golden Comet hen over skærmen. Klik på den, før den er væk, for en stor bunke malm eller syv gange produktionen et stykke tid.</li>
    <li>
        Cirka hvert <?= HBHUB_MINER_SHARD_SLOT_MS / 60000 ?>. minut, mens spillet er åbent, flyver en Star Shard forbi den
        anden vej, i kun <?= HBHUB_MINER_SHARD_STAY_MS / 1000 ?> sekunder. Klik på den for at beholde den. Star Shards
        beholder du for altid, og Shard Shop-visningen sælger boosts, malm med det samme, en Comet Beacon, der kalder den
        næste komet frem, asteroideskins og klikeffekter til dem. Boosts, malm og kometer er til dit eget spil, så ikke i en
        Anomaly.
    </li>
    <li>
        Senere har Dark Matter-visningen Warp Jump, som starter dig forfra i en ny galakse for Dark Matter,
        Antimatter-visningen har Big Crunch, som starter hele universet forfra for Antimatter, og Strange Matter-visningen
        har Big Rip, som starter hele multiverset forfra for Strange Matter. Spillet bliver ved med at køre, uanset hvilken
        visning du er på.
    </li>
    <li>
        Hver Strange Matter, du nogensinde har tjent, gør al minedrift
        <?= number_format((HBHUB_MINER_STRANGE_BASE - 1) * 100, 1, ',', '.') ?> % hurtigere for altid, og de ganges sammen,
        men det giver aldrig mindre end 1 + din Strange Matter gange: 100 giver &times;101, og grundtallet
        (<?= number_format(HBHUB_MINER_STRANGE_BASE, 3, ',', '.') ?>) tager først over ved omkring
        <?php $rulesStrangeFrom = 1; while (HBHUB_MINER_STRANGE_BASE ** $rulesStrangeFrom <= 1 + $rulesStrangeFrom) { $rulesStrangeFrom++; } ?>
        <?= number_format(round($rulesStrangeFrom, -1), 0, ',', '.') ?> Strange Matter; 3.000 giver
        &times;<?= number_format(HBHUB_MINER_STRANGE_BASE ** 3000, 0, ',', '.') ?>. Grundtallet bliver større med Iron Universe
        og alle Tier III-Anomalies, så det tager over tidligere. Fra
        <?= number_format(HBHUB_MINER_STRANGE_SOFTCAP, 0, ',', '.') ?> Strange Matter vokser bonussen ikke længere
        eksponentielt, men kun lineært: dobbelt så meget Strange Matter giver det dobbelte af bonussen ved
        <?= number_format(HBHUB_MINER_STRANGE_SOFTCAP, 0, ',', '.') ?>, tre gange så meget det tredobbelte, og så videre.
    </li>
    <li>
        Efter dit første Big Rip åbner Big Bounce-visningen. Når du har minet
        10<sup><?= (int) round(log10(HBHUB_MINER_BOUNCE_GOALS[0])) ?></sup> malm i én runde (til den anden Big Bounce
        10<sup><?= (int) round(log10(HBHUB_MINER_BOUNCE_GOALS[1])) ?></sup>, og fra den tredje
        10<sup><?= (int) round(log10(HBHUB_MINER_BOUNCE_GOALS[2])) ?></sup>), kan du lave en Big Bounce: alt det, et Big Rip starter forfra, starter forfra, og din Strange
        Matter og dine færdigheder med, for Bounce Points. Din første Big Bounce giver
        <?= HBHUB_MINER_BOUNCE_POINTS ?> point og to knuder gratis: Strange Memory, der beholder en tiendedel af den Strange
        Matter, du har tjent, og Muscle Memory, der beholder dine færdigheder. De næste giver
        <?= HBHUB_MINER_BOUNCE_POINTS ?> point for en Big Bounce på
        <?= intdiv(HBHUB_MINER_BOUNCE_REFERENCE_MS, 86400000) ?> dage, flere, jo hurtigere den går (højst
        <?= 2 * HBHUB_MINER_BOUNCE_POINTS ?> på <?= intdiv(HBHUB_MINER_BOUNCE_FASTEST_MS, 86400000) ?> dage eller mindre),
        og færre, jo langsommere, men aldrig 0. Oven i det giver hver Big Bounce 1 point for hver
        <?= HBHUB_MINER_BOUNCE_EXCESS_RATE ?> Strange Matter, du har tjent over grænsen for Strange Matters eksponentielle
        bonus (ikke ganget med Quick Learner). Hver af dine første <?= HBHUB_MINER_BOUNCE_BONUS_MAX ?> Big Bounces gør al
        minedrift <?= number_format(HBHUB_MINER_BOUNCE_BONUS, 0, ',', '.') ?> gange hurtigere for altid (de næste gør ikke),
        hver Big Bounce hæver grænsen for Strange Matters eksponentielle bonus med
        <?= HBHUB_MINER_BOUNCE_SOFTCAP ?>, og hver giver Milky Way <?= number_format(HBHUB_MINER_BOUNCE_KNOWLEDGE, 0, ',', '.') ?>
        Human Knowledge gange sit nummer. Bounce Points bruges i Bounce-træet, på knuder, du beholder for altid: Auto Rip
        (en knap, der laver et Big Rip af sig selv, når det giver mindst den andel af din Strange Matter, du vælger), Comet
        Season (25 % flere kometer), Head Start Plus (hver runde starter med <?= HBHUB_MINER_BOUNCE_HEAD_START ?> af hver af
        de første <?= HBHUB_MINER_BOUNCE_HEAD_START_KINDS ?> bygninger), Dark Memory og Anti Memory (behold Dark Matter- og
        Antimatter-opgraderingerne), Quick Learner (50 % flere Bounce Points), Archivist (dobbelt så meget Human Knowledge),
        Auto Buyer (Auto Buy uden Dark Matter-opgraderingen), Wider Cap (grænsen hæves med
        <?= HBHUB_MINER_BOUNCE_SOFTCAP_WIDE ?> i stedet) og Echoes. Deep Memory kan købes igen og igen: hvert niveau får Strange
        Memory til at beholde 1 % mere, op til <?= HBHUB_MINER_BOUNCE_KEEP + HBHUB_MINER_BOUNCE_DEEP_MAX ?> % efter
        <?= HBHUB_MINER_BOUNCE_DEEP_MAX ?> niveauer, og det første koster <?= HBHUB_MINER_BOUNCE_DEEP_BASE ?> point og hvert
        næste <?= HBHUB_MINER_BOUNCE_DEEP_STEP ?> mere. Intet af det virker i en Anomaly, og dine præstationer,
        Project Starbound, Anomalies, Milky Way og Star Shards bliver, hvor de er. Din første Big Bounce giver
        asteroideskinnet Bounced, og ranglisten viser, hvor mange du har lavet, ved dit navn og på fanen Big Bounces (flest
        først, så den hurtigste). Fra <?= HBHUB_MINER_TITLES['bouncer']['bounces'] ?> Big Bounces får du titlen
        <?= HBHUB_MINER_TITLES['bouncer']['name'] ?> på ranglisten.
    </li>
    <li>
        Strange Matter bruges i færdighedstræet, på <?= count(HBHUB_MINER_SKILLS) ?> færdigheder, du beholder for altid. Det
        vokser mod højre fra Strangelet til venstre, med en række for hver af dets fem grene, og en færdighed kan læres, når
        alle færdigheder, der er forbundet til venstre for den, er lært, også dem i grenene ved siden af. Vælg en for at se,
        hvad den gør, og hvad den koster.
    </li>
    <li>
        Med Dark Matter-opgraderingen Auto Buy køber en knap i butikken for dig, mens spillet er åbent: den bygning,
        <kbd>B</kbd> ville vælge, eller en opgradering, alt efter hvad der tjener sin pris hjem hurtigst. Er en opgradering
        værd at vente på, sparer den op til den i stedet for at bruge malmen på bygninger. Har du meget malm, køber den den
        bygning 10 eller 100 ad gangen, også uden Bulk Buying. I Anomalyen Hands Only tæller den et klik i sekundet af dine
        egne, så den stadig køber, før du har en autoklikker, og i One Track lader den hvert forsøgs første bygning (den
        eneste slags, det forsøg kan have) være op til dig at vælge.
    </li>
    <li>
        Med Antimatter-opgraderingen Comet Catcher bliver hver Golden Comet fanget for dig et øjeblik efter, den dukker op,
        mens spillet er åbent. Diamond Comets bliver ladt tilbage, så du selv kan fange dem.
    </li>
    <li>
        Når Diamond Comets kan dukke op (med Lucky Stars eller Strange Diamonds), stiger chancen for en med
        <?= number_format(HBHUB_MINER_DIAMOND_PITY_STEP * 100, 1, ',', '.') ?> procentpoint for hver komet, der ikke var en,
        op til <?= HBHUB_MINER_DIAMOND_PITY_MAX * 100 ?> % (<?= HBHUB_MINER_CLEARED_PITY_MAX * 100 ?> %, når du har gennemført
        alle Tier II-Anomalies), og starter forfra, når en Diamond Comet dukker op. Så går der
        aldrig alt for længe mellem dem. En Anomaly tæller for sig.
    </li>
    <li>
        Project Starbound-visningen har Cosmic Engine, som alle på HB Hub bygger sammen, ét trin ad gangen, ud af Starbound
        Parts. Når du har tjent <?= number_format(HBHUB_MINER_ENGINE_STRANGE, 0, ',', '.') ?> Strange Matter, kan du give den
        dele (indtil da viser visningen kun, hvor langt den er): op til <?= HBHUB_MINER_ENGINE_ORE_PARTS ?> om dagen for malm
        (den første for <?= $rulesNumber(HBHUB_MINER_ENGINE_ORE_PART) ?>, hver næste den dag ti gange så meget), så mange du
        vil for <?= HBHUB_MINER_ENGINE_STRANGE_PART ?> Strange Matter hver (det får dig ikke til at mine langsommere, da
        Strange Matter-bonussen tæller alt, du har tjent), og ved at klare dagens <?= HBHUB_MINER_SHIFT_COUNT ?> Starbound
        Shifts, opgaver valgt blandt <?= count(HBHUB_MINER_SHIFTS) ?>, som er de samme for alle og giver
        <?= HBHUB_MINER_SHIFT_PARTS ?> dele hver (<?= HBHUB_MINER_SHIFT_PARTS_HARD ?> for en svær), plus
        <?= HBHUB_MINER_SHIFT_BONUS ?> mere, når de alle er klaret. Hvert færdigt trin giver alle, der spiller, dets fordel
        for altid. Nogle trin har også en lås, som et antal forskellige spillere, der har hjulpet, og bliver først færdige,
        når den er opfyldt. Dele fra malm tæller halvt fra trin 11 og en kvart fra trin 16. Når et byggeri er færdigt, starter
        det næste, med nye trin og låse, der tæller fra nul igen; byggeri #2 er Starforge, og der er
        <?= count(HBHUB_MINER_ENGINES) ?> byggerier i alt. Et byggeris sidste trin skal fyldes inden for
        <?= intdiv(HBHUB_MINER_ENGINE_COUNTDOWN_MS, HBHUB_MINER_DAY_MS) ?> dage efter det før, ellers går halvdelen af dets
        dele tabt, og tiden starter forfra; når det er fyldt, miner alt <?= HBHUB_MINER_IGNITION_TIMES ?> gange så meget i
        <?= intdiv(HBHUB_MINER_IGNITION_MS, 3600000) ?> timer.
    </li>
    <li>
        Når du har tjent <?= number_format(HBHUB_MINER_ANOMALY_STRANGE, 0, ',', '.') ?> Strange Matter, åbner
        Anomalies-visningen: udfordringer i et univers for sig med én regel ændret, som ingen kometer eller klik, der ikke
        miner noget. Du beholder dine færdigheder og din Strange Matter, starter uden Dark Matter eller Antimatter og
        gennemfører en ved at tjene dens mål af Antimatter. Imens miner dit eget spil, som om du var væk, og du kan gå, når du
        vil: Save and leave gemmer forsøget, så du kan fortsætte senere (dets ur bliver ved med at gå), almindelig Leave
        mister det. At gennemføre en giver det Project Starbound, der bliver bygget, dele: dem alle første gang for hvert
        byggeri og ved en ny bedste tid, der er mindst <?= round(HBHUB_MINER_ANOMALY_BEST_MARGIN * 100) ?> % hurtigere end
        den gamle, ellers <?= HBHUB_MINER_ANOMALY_REPEAT * 100 ?> %. Hver gang du gennemfører en, får
        dit eget spil også en Afterglow: det miner <?= HBHUB_MINER_AFTERGLOW_TIMES ?> gange så meget i en time (Tier I), 3
        timer (Tier II), 12 timer (Tier III) eller 24 timer (The Gauntlet). Tier II åbner med Theory of Everything og slår
        Autopilot og Auto Crunch fra. Tier III åbner også dér og starter dig fra nul: ingen færdigheder, ingen Strange Matter
        og ingen opgraderinger, med deres egne mål (som et Big Rip eller malm i én runde). Tier I- og II-Anomalies kan
        stables, med alle deres regler på én gang, for deres dele lagt sammen gange <?= HBHUB_MINER_ANOMALY_STACK ?> for hver
        efter den første (bortset fra Unstable Vacuum, som kun kan spilles alene, og et par par, der ikke kan klares
        sammen). Hver uge er der en ugentlig Anomaly, en stak, der er den samme for alle og værd
        <?= HBHUB_MINER_ANOMALY_WEEKLY ?> gange så mange dele den uge. Tier I- og II-Anomalies (også stakkene og den
        ugentlige) har niveauer: niveau 1 er målet ovenfor, og når du gennemfører et niveau, åbner det næste, med et mål
        <?= number_format(HBHUB_MINER_ANOMALY_LEVEL_GOAL, 0, ',', '.') ?> gange så højt og
        <?= round(HBHUB_MINER_ANOMALY_LEVEL_PARTS * 100) ?> % flere dele end niveau 1 for hvert niveau over det (op til niveau
        <?= HBHUB_MINER_ANOMALY_LEVEL_MAX ?>). Du vælger selv, hvilket åbent niveau du spiller, med ‹ og › på kortets
        Level-felt. Alle dele får du første gang, du gennemfører hvert niveau, og når du slår din bedste tid på det med mindst
        <?= round(HBHUB_MINER_ANOMALY_BEST_MARGIN * 100) ?> %, og din bedste tid gemmes for hvert niveau. Den ugentlige
        spilles altid ét niveau under det laveste, du har gennemført af dens Anomalies hver for sig (mindst niveau 1), og
        niveauerne under det åbner, når du
        gennemfører den, men uden dele for dem.
        Tier III har ingen niveauer. At gennemføre Anomalies giver også asteroideskins,
        som du vælger i Skins-visningen. De lange Anomalies giver noget for altid, når du har gennemført dem (også for dem, der allerede har):
        Iron Universe Strange Matters grundtal +<?= number_format(HBHUB_MINER_CLEARED_STRANGE_IRON, 3, ',', '.') ?>, The Gauntlet
        <?= round((1 - HBHUB_MINER_CLEARED_GOAL) * 100) ?> % lavere mål i alle Anomalies (også den ugentlige), Hands Only
        dobbelt så lange klik på planeterne og Naked Singularity <?= HBHUB_MINER_CLEARED_EXCITE ?> energiniveauer mere til
        elektronerne. Alle Tier I giver +<?= HBHUB_MINER_CLEARED_CURRENCY * 100 ?> % Geology, alle Tier II
        Diamond Comet-chancen op til <?= HBHUB_MINER_CLEARED_PITY_MAX * 100 ?> %, og alle Tier III grundtallet
        +<?= number_format(HBHUB_MINER_CLEARED_STRANGE_TIER3, 3, ',', '.') ?> mere og titlen Tamer of Rifts på ranglisten. Tier IV, Echoes, åbner med Bounce-træets knude Echoes og starter også fra nul med hver sin regel: i Echo of
        Hands koster bygningerne <?= round((HBHUB_MINER_ECHO_RECOIL - 1) * 100) ?> % mere for hvert Warp Jump siden sidste
        Big Crunch, i Echo of Ages er der Inflation, og produktionen starter på 1 % og stiger jævnt til det hele over
        <?= intdiv(HBHUB_MINER_ECHO_SLOW_HOURS, 24) ?> dage, og i Echo of Silence kan du ikke købe Dark Matter- eller
        Antimatter-opgraderinger; hver Echo,
        du gennemfører, hæver grænsen for Strange Matters eksponentielle bonus med <?= HBHUB_MINER_ECHO_SOFTCAP ?> og giver
        <?= HBHUB_MINER_ECHO_POINTS ?> Bounce Points første gang. En Anomaly, du var i gang med,
        får det lavere mål med det samme.
    </li>
    <?php
    $rulesEarth = HBHUB_MINER_PLANETS['earth'];
    $rulesPerks = HBHUB_MINER_LAYER_PERKS;
    // "A og B" / "A, B og C", for the lists below
    $rulesAnd = static fn (array $items): string => count($items) < 2 ? implode('', $items)
        : implode(', ', array_slice($items, 0, -1)) . ' og ' . end($items);
    $rulesTime = static fn (int $ms): string => $ms >= 3600000 ? ($ms / 3600000) . ($ms === 3600000 ? ' time' : ' timer')
        : ($ms >= 60000 ? ($ms / 60000) . ($ms === 60000 ? ' minut' : ' minutter') : ($ms / 1000) . ' sekunder');
    // What a drill's ability does, in words
    $rulesAbilityText = static function (array $ability) use ($rulesTime): string {
        if ($ability['type'] === 'leap') {
            return $ability['name'] . ' (gravningen på ' . ($ability['planet'] === 'moon' ? 'Månen' : 'planeten') . ' springer '
                . number_format($ability['km'], 0, ',', '.') . ' km dybere med det samme, gennem alle slags sten, og giver valuta for dem'
                . ', klar igen efter ' . $rulesTime($ability['cooldown']) . ')';
        }
        return $ability['name'] . ' (' . ($ability['type'] === 'clicks' ? 'klik graver ' . $ability['value'] . ' gange så langt'
            : ($ability['type'] === 'away' ? 'borene graver med fuld fart, mens du er væk'
            : ($ability['type'] === 'drills' ? 'borene graver ' . $ability['value'] . ' gange så hurtigt'
            : ($ability['type'] === 'shield' ? 'støvstorme stopper ikke borene' : 'alle lag er bløde som jord'))))
            . ' i ' . $rulesTime($ability['ms']) . ', klar igen efter ' . $rulesTime($ability['cooldown']) . ')';
    };
    $rulesPlanetAbilities = static fn (string $planetId): array => array_map($rulesAbilityText,
        array_values(array_filter(HBHUB_MINER_DRILL_ABILITIES, static fn (array $ability): bool => $ability['planet'] === $planetId)));
    // What an electron does, in words
    $rulesElectronText = static function (array $electron): string {
        $percent = number_format($electron['value'] * 100, $electron['value'] * 100 == floor($electron['value'] * 100) ? 0 : 1, ',', '.');
        return match ($electron['type']) {
            'dig' => '+' . $percent . ' % gravefart' . (isset($electron['target']) ? ' på ' . ['earth' => 'Jorden', 'moon' => 'Månen', 'mars' => 'Mars'][$electron['target']] : ''),
            'currency' => '+' . $percent . ' % af alle planeters fund for hver km',
            'strangeGain' => '+' . $percent . ' % Strange Matter for hvert Big Rip',
            'cometStay' => 'kometer bliver ' . $electron['value'] / 1000 . ' sekunder længere',
            'awayDig' => 'borene graver ' . number_format($electron['value'] * HBHUB_MINER_DRILL_AWAY * 100, 1, ',', '.') . ' % mere af deres fulde fart, mens du er væk',
            'boreholeDig' => '+' . $percent . ' % gravefart for hvert færdigt borehul, oven i de ' . round(HBHUB_MINER_BOREHOLE_DIG * 100) . ' %',
            'knowledge' => '+' . $percent . ' % Human Knowledge',
            'storm' => 'støvstormene er ' . $percent . ' % kortere',
            default => '',
        };
    };
    $rulesPlanetElectrons = static fn (string $planetId): array => array_filter(HBHUB_MINER_ELECTRONS,
        static fn (array $electron): bool => $electron['planet'] === $planetId);
    ?>
    <li>
        For <?= number_format(HBHUB_MINER_MILKY_WAY_COST, 0, ',', '.') ?> Dark Matter kan du låse Milky Way op øverst i Dark
        Matter-visningen, for altid (Big Crunch og Big Rip rører den ikke). Milky Way-visningen er et solsystem, du kan zoome
        ind i: <strong>Solar System</strong>, <strong>Earth</strong> og <strong>Inside Earth</strong>, hvor Jorden er skåret
        op, og du graver dig ned gennem dens rigtige lag:
        <?php $rulesTop = 0; $rulesLayers = []; foreach ($rulesEarth['layers'] as $rulesLayer) {
            $rulesLayers[] = $rulesLayer['name'] . ' (' . number_format($rulesTop, 0, ',', '.') . '-' . number_format($rulesLayer['to'], 0, ',', '.') . ' km)';
            $rulesTop = $rulesLayer['to'];
        } ?>
        <?= htmlspecialchars(implode(', ', array_slice($rulesLayers, 0, -1)) . ' og ' . end($rulesLayers)) ?>, hvor centrum
        er. Hvert klik i Jorden (under <strong>Inside Earth</strong>) graver <?= number_format(HBHUB_MINER_EARTH_CLICK_KM * 100000, 1, ',', '.') ?> cm plus et
        sekunds arbejde fra dine bor (og tæller med i de samme <?= HBHUB_MINER_CLICKS_PER_SECOND ?> klik i sekundet som
        asteroiden). Borene er motoren: de graver for dig, også mens du er væk (med
        <?= round(HBHUB_MINER_DRILL_AWAY * 100) ?> % af farten). Der er fire slags bor, og de stærkere låses op med Geology
        (<?php $rulesDrills = []; foreach ($rulesEarth['drills'] as $rulesDrill) {
            $rulesDrills[] = $rulesDrill['name'] . ($rulesDrill['unlock'] > 0 ? ' for ' . number_format($rulesDrill['unlock'], 0, ',', '.') . ' Geology' : ' fra start');
        } echo htmlspecialchars(implode(', ', array_slice($rulesDrills, 0, -1)) . ' og ' . end($rulesDrills)); ?>).
        Hvert bor er <?= round((HBHUB_MINER_DRILL_GROWTH - 1) * 100) ?> % dyrere end det før af samme slags, og du kan have
        op til <?= HBHUB_MINER_DRILL_CAP ?> af hver slags. Hver slags bor har sit eget færdighedstræ, købt med Geology, med
        fire linjer på tre trin: plads til flere bor (op til <?= HBHUB_MINER_DRILL_TREE['cap3']['value'] ?>), dobbelt så
        hurtige bor, et sekunds arbejde mere fra boret i hvert klik og <?= round((1 - HBHUB_MINER_DRILL_TREE['cheap1']['value']) * 100) ?> %
        billigere bor. Trinene åbner, når du ejer <?= htmlspecialchars(implode(', ', array_slice(HBHUB_MINER_TREE_ROWS, 0, -1)) . ' og ' . HBHUB_MINER_TREE_ROWS[count(HBHUB_MINER_TREE_ROWS) - 1]) ?>
        bor af den slags. Dertil Teamwork (+<?= HBHUB_MINER_DRILL_TREE['synergy']['value'] * 100 ?> % for hvert bor, du
        ejer af de andre slags), Rich Seams (+<?= HBHUB_MINER_DRILL_TREE['rich']['value'] * 100 ?> % Geology fra borets
        km), en evne og til sidst Master, der gør boret <?= HBHUB_MINER_DRILL_TREE['ultimate']['value'] ?> gange så
        hurtigt. Hver Master, du har købt, på en hvilken som helst planet, får desuden al gravning på alle planeter til at gå
        <?= round(HBHUB_MINER_ULTIMATE_DIG * 100) ?> % hurtigere. Evnerne bruges med en knap og er klar igen et stykke tid efter:
        <?= htmlspecialchars($rulesAnd($rulesPlanetAbilities('earth'))) ?>.
        Jo dybere, jo hårdere
        er laget, så samme arbejde graver kortere:
        <?php $rulesHard = []; foreach ($rulesEarth['layers'] as $rulesLayer) {
            $rulesHard[] = $rulesLayer['name'] . ' ' . round($rulesLayer['hard'] * 100) . ' %';
        } echo htmlspecialchars(implode(', ', $rulesHard)); ?> af farten. Jo mere malm du miner i sekundet, jo hurtigere
        graver du: farten ganges med 1 + log10(malm i sekundet) / <?= HBHUB_MINER_DIG_ORE_DIVISOR ?>, så en, der miner
        10<sup>125</sup> malm i sekundet, graver cirka dobbelt så hurtigt som en, der miner 10<sup>10</sup>. Hver km giver
        Geology (mere jo dybere), og hvert nyt lag giver en
        fordel for altid: Mantle +<?= $rulesPerks['bedrockSurvey']['value'] * 100 ?> % Geology for hver km, Outer Core
        <?= $rulesPerks['mantleConvection']['times'] ?> gange så hurtig gravning, mens du er væk, Inner Core kometer, der bliver
        <?= $rulesPerks['geomagnetic']['value'] / 1000 ?> sekunder længere, og centrum
        +<?= $rulesPerks['coreSample']['value'] * 100 ?> % Strange Matter for hvert Big Rip og asteroideskinnet
        <?= htmlspecialchars(HBHUB_MINER_SKINS[$rulesEarth['skin']]['name']) ?>. På vejen ned passerer du rigtige
        landemærker, hver med sin præstation:
        <?php $rulesLandmarks = []; foreach (HBHUB_MINER_LANDMARKS['earth'] as $rulesLandmark) {
            $rulesLandmarks[] = HBHUB_MINER_ACHIEVEMENTS[$rulesLandmark['achievement']]['name'] . ' (' . number_format($rulesLandmark['depth'], floor($rulesLandmark['depth']) == $rulesLandmark['depth'] ? 0 : 3, ',', '.') . ' km)';
        } echo htmlspecialchars(implode(', ', array_slice($rulesLandmarks, 0, -1)) . ' og ' . end($rulesLandmarks)); ?>.
        Mellem <?= HBHUB_MINER_DIG_SHARD_FROM ?> og <?= HBHUB_MINER_DIG_SHARD_TO ?> km, hvor diamanter dannes, finder hvert
        klik på Jorden (ikke auto-klik) en Star Shard med en chance på 1 til <?= number_format(1 / HBHUB_MINER_DIG_SHARD_CHANCE, 0, ',', '.') ?>.
        Human Knowledge er al den Geology (og Selenology fra Månen og Areology fra Mars), du
        nogensinde har gravet op. Hver gang den når en ny tierpotens (10, 100, 1.000 og så videre), stiger dit Knowledge
        Level med 1, og hvert level får al gravning i Milky Way til at gå <?= round(HBHUB_MINER_KNOWLEDGE_DIG * 100) ?> %
        hurtigere (aldrig din minedrift). Planeterne efter Jorden åbner kun med dit Knowledge Level: Månen ved level
        <?= HBHUB_MINER_PLANET_UNLOCKS['moon']['level'] ?>, og Jordens centrum giver
        <?= number_format(HBHUB_MINER_LAYER_PERKS['coreSample']['knowledge'], 0, ',', '.') ?> Human Knowledge, så det når du
        dér. I en planets centrum kan du starte et nyt borehul (<strong>Start a new borehole</strong>), på alle planeterne:
        dybden starter forfra et nyt sted, og du beholder bor, træer, elektroner og lagenes fordele, og planetens bor graver
        hullet, også mens du er væk, så dens valuta bliver ved med at komme. Landemærkerne giver ikke præstationer igen, og
        hvert færdigt borehul får al gravning i Milky Way til at gå <?= round(HBHUB_MINER_BOREHOLE_DIG * 100) ?> % hurtigere,
        op til hver planets eget loft (Jorden <?= hbHubMinerBoreholeCap('earth') ?>, Månen
        <?= hbHubMinerBoreholeCap('moon') ?>, Mars <?= hbHubMinerBoreholeCap('mars') ?>), så den fulde bonus kræver huller på
        dem alle. Huller ud over en planets loft giver en valgfri ekstra bonus, der bliver mindre for hvert hul og aldrig
        når over +<?= round(HBHUB_MINER_BOREHOLE_SOFT * 100) ?> % i alt.
        Dine Big Crunches giver +<?= round(HBHUB_MINER_MILKY_CRUNCH_STEP * 100) ?> % Geology og dine Warp Jumps
        +<?= round(HBHUB_MINER_MILKY_WARP_STEP * 100) ?> % gravefart for hver tierpotens af dem, du nogensinde har lavet (højst
        +<?= round(HBHUB_MINER_MILKY_CRUNCH_STEP * log10(HBHUB_MINER_MILKY_CRUNCH_CAP_AT) * 100) ?> %, ved
        <?= number_format(HBHUB_MINER_MILKY_CRUNCH_CAP_AT, 0, ',', '.') ?>), kun i Milky Way. Geology lærer elektroner i atomet, hvor Milky Way er kernen, og hver planet åbner en skal
        med plads til 2n² elektroner (Jorden skal 1, med 2):
        <?= htmlspecialchars($rulesAnd(array_map(static fn (array $electron): string => $electron['name'] . ' ('
            . number_format($electron['cost']['earth'], 0, ',', '.') . ' Geology, ' . $rulesElectronText($electron) . ')',
            array_values($rulesPlanetElectrons('earth'))))) ?>.
        En lært elektron kan exciteres til et højere energiniveau, for +<?= HBHUB_MINER_EXCITE_STEP * 100 ?> % af dens
        grundeffekt hver gang, til <?= number_format(HBHUB_MINER_EXCITE_COST, 1, ',', '.') ?> gange prisen for niveauet før,
        op til <?= HBHUB_MINER_EXCITE_PER_PLANET ?> niveauer for hver planet, du har åbnet (og <?= HBHUB_MINER_CLEARED_EXCITE ?>
        mere med Naked Singularity gennemført). Intet i Milky Way gør din
        minedrift hurtigere, og den står stille, mens du er i en Anomaly.
    </li>
    <?php $rulesMoon = HBHUB_MINER_PLANETS['moon']; ?>
    <li>
        Månen (skal 2) åbner ved Knowledge Level <?= HBHUB_MINER_PLANET_UNLOCKS['moon']['level'] ?>. Flyv derhen med
        <strong>The Moon</strong> og kig ind med <strong>Inside the Moon</strong>. Månen graves i
        <?= htmlspecialchars($rulesMoon['currency']) ?>, sin egen valuta, og har sine egne fire bor, købt med Selenology
        (<?= htmlspecialchars($rulesAnd(array_map(static fn (array $drill): string => $drill['name']
            . ($drill['unlock'] > 0 ? ' for ' . number_format($drill['unlock'], 0, ',', '.') . ' Selenology' : ' fra start'),
            array_values($rulesMoon['drills'])))) ?>). Hvert bor graver kun sin egen planet, men alle planeter graver på samme
        tid, også mens du er væk, og et klik graver den planet, du kigger ind i. Månens bor har det samme slags
        færdighedstræ som Jordens, købt med Selenology, og deres evner er
        <?= htmlspecialchars($rulesAnd($rulesPlanetAbilities('moon'))) ?>. Den lave tyngdekraft gør al gravning på Månen
        <?= round(($rulesMoon['gravity'] - 1) * 100) ?> % hurtigere. Lagene, og hvor hurtigt borene graver i dem:
        <?php $rulesTop = 0; $rulesLayers = []; foreach ($rulesMoon['layers'] as $rulesLayer) {
            $rulesLayers[] = $rulesLayer['name'] . ' (' . number_format($rulesTop, 0, ',', '.') . '-' . number_format($rulesLayer['to'], 0, ',', '.')
                . ' km, ' . round($rulesLayer['hard'] * 100) . ' %)';
            $rulesTop = $rulesLayer['to'];
        } echo htmlspecialchars($rulesAnd($rulesLayers)); ?>. Hvert nyt lag giver en fordel for altid: Mantle
        +<?= $rulesPerks['lunarSurvey']['value'] * 100 ?> % af alle planeters fund for hver km, Partial Melt kometer, der
        bliver <?= $rulesPerks['deepMoonquakes']['value'] / 1000 ?> sekunder længere, Outer Core
        <?= number_format($rulesPerks['lowGravityHaul']['times'], 1, ',', '.') ?> gange så hurtig gravning, mens du er væk,
        Inner Core +<?= $rulesPerks['tidalLock']['value'] * 100 ?> % Strange Matter for hvert Big Rip, og centrum
        +<?= $rulesPerks['lunarCore']['value'] * 100 ?> % mere, <?= number_format($rulesPerks['lunarCore']['knowledge'], 0, ',', '.') ?>
        Human Knowledge og asteroideskinnet <?= htmlspecialchars(HBHUB_MINER_SKINS[$rulesMoon['skin']]['name']) ?>.
        Landemærkerne på vejen:
        <?= htmlspecialchars($rulesAnd(array_map(static fn (array $landmark): string => HBHUB_MINER_ACHIEVEMENTS[$landmark['achievement']]['name']
            . ' (' . number_format($landmark['depth'], floor($landmark['depth']) == $landmark['depth'] ? 0 : 3, ',', '.') . ' km)',
            HBHUB_MINER_LANDMARKS['moon']))) ?>. Månen giver atomet skal 2 med
        <?= count($rulesPlanetElectrons('moon')) ?> elektroner, der koster både Selenology og Geology:
        <?= htmlspecialchars($rulesAnd(array_map(static fn (array $electron): string => $electron['name'] . ' ('
            . number_format($electron['cost']['moon'], 0, ',', '.') . ' Selenology og ' . number_format($electron['cost']['earth'], 0, ',', '.')
            . ' Geology, ' . $rulesElectronText($electron) . ')', array_values($rulesPlanetElectrons('moon'))))) ?>.
    </li>
    <?php $rulesMars = HBHUB_MINER_PLANETS['mars']; ?>
    <li>
        Mars (skal 3) åbner ved Knowledge Level <?= HBHUB_MINER_PLANET_UNLOCKS['mars']['level'] ?>, som Human Knowledge fra
        Månens centrum bringer dig til. Flyv derhen med <strong>Mars</strong> og kig ind med <strong>Inside Mars</strong>.
        Mars graves i <?= htmlspecialchars($rulesMars['currency']) ?> og har sine egne fire bor, købt med Areology
        (<?= htmlspecialchars($rulesAnd(array_map(static fn (array $drill): string => $drill['name']
            . ($drill['unlock'] > 0 ? ' for ' . number_format($drill['unlock'], 0, ',', '.') . ' Areology' : ' fra start'),
            array_values($rulesMars['drills'])))) ?>), med det samme slags færdighedstræ, og deres evner er
        <?= htmlspecialchars($rulesAnd($rulesPlanetAbilities('mars'))) ?>. Tyngdekraften gør al gravning på Mars
        <?= round(($rulesMars['gravity'] - 1) * 100) ?> % hurtigere. Mars har støvstorme: i hver periode på
        <?= HBHUB_MINER_STORM_EVERY / 3600000 ?> timer (regnet fra midnat UTC) blæser der på et tilfældigt tidspunkt en storm
        i <?= HBHUB_MINER_STORM_MS / 60000 ?> minutter, og imens graver borene på Mars ikke, heller ikke mens du er væk,
        med mindre Dust Shield er tændt. Klik graver stadig, og siden viser, hvornår den næste storm kommer. Lagene, og hvor
        hurtigt borene graver i dem:
        <?php $rulesTop = 0; $rulesLayers = []; foreach ($rulesMars['layers'] as $rulesLayer) {
            $rulesLayers[] = $rulesLayer['name'] . ' (' . number_format($rulesTop, 0, ',', '.') . '-' . number_format($rulesLayer['to'], 0, ',', '.')
                . ' km, ' . round($rulesLayer['hard'] * 100) . ' %)';
            $rulesTop = $rulesLayer['to'];
        } echo htmlspecialchars($rulesAnd($rulesLayers)); ?>. Hvert nyt lag giver en fordel for altid: Mantle
        +<?= $rulesPerks['areoSurvey']['value'] * 100 ?> % af alle planeters fund for hver km, Molten Layer
        <?= number_format($rulesPerks['magmaBlanket']['times'], 1, ',', '.') ?> gange så hurtig gravning, mens du er væk, Core
        kometer, der bliver <?= $rulesPerks['ironDust']['value'] / 1000 ?> sekunder længere, og centrum
        +<?= $rulesPerks['marsCoreSample']['value'] * 100 ?> % Strange Matter for hvert Big Rip og asteroideskinnet
        <?= htmlspecialchars(HBHUB_MINER_SKINS[$rulesMars['skin']]['name']) ?>. Landemærkerne på vejen:
        <?= htmlspecialchars($rulesAnd(array_map(static fn (array $landmark): string => HBHUB_MINER_ACHIEVEMENTS[$landmark['achievement']]['name']
            . ' (' . ($landmark['depth'] < 0.001 ? number_format($landmark['depth'] * 100000, 0, ',', '.') . ' cm'
                : number_format($landmark['depth'], floor($landmark['depth']) == $landmark['depth'] ? 0 : 1, ',', '.') . ' km') . ')',
            HBHUB_MINER_LANDMARKS['mars']))) ?>. Mars giver atomet skal 3 med
        <?= count($rulesPlanetElectrons('mars')) ?> elektroner, der koster både Areology og Geology:
        <?= htmlspecialchars($rulesAnd(array_map(static fn (array $electron): string => $electron['name'] . ' ('
            . number_format($electron['cost']['mars'], 0, ',', '.') . ' Areology og ' . number_format($electron['cost']['earth'], 0, ',', '.')
            . ' Geology, ' . $rulesElectronText($electron) . ')', array_values($rulesPlanetElectrons('mars'))))) ?>.
    </li>
    <li>
        Spillet gemmer af sig selv hvert <?= HBHUB_MINER_SAVE_SECONDS ?>. sekund, og når du går. Mens du er væk, bliver dine
        maskiner ved med at mine med <?= HBHUB_MINER_OFFLINE_RATE * 100 ?> % af farten (mere, når Cosmic Engine har trinene
        til det). De daglige grænser og Starbound Shifts starter forfra ved midnat UTC.
    </li>
    <li class="miner-hot-keys" id="hot-keys"><!-- the Hot Key Panel's popup in the game links here -->
        Genvejstaster: <kbd>Space</kbd> miner asteroiden, <kbd>C</kbd> fanger en komet (når du har opgraderingen Comet Hot
        Key). Når du har opgraderingen Hot Key Panel, køber <kbd>1</kbd>-<kbd>9</kbd> og <kbd>0</kbd> bygningerne i den
        rækkefølge, de står (i stedet de sidste ti, med Long-Range Hot Keys slået til, hvilket <kbd>K</kbd> også gør),
        <kbd>U</kbd> køber den billigste opgradering, du har råd til, og <kbd>B</kbd> den bygning, du har råd til, der giver
        mest malm per sekund for prisen. <kbd>A</kbd> skifter mellem at købe 1, 10, 100 og så mange, du har råd til (med Max
        Buying), <kbd>W</kbd> åbner Warp Jump, <kbd>X</kbd> Big Crunch, <kbd>R</kbd> Big Rip (så siger <kbd>Y</kbd>, eller
        samme tast igen, ja og <kbd>N</kbd> ikke endnu), og <kbd>M</kbd> slår lyden til eller fra. At holde Space nede miner
        kun én gang, men holder du <kbd>1</kbd>-<kbd>9</kbd>, <kbd>0</kbd>, <kbd>U</kbd> eller <kbd>B</kbd> nede, bliver den
        ved med at købe.
    </li>
    <li>
        Under Settings kan du slå spørgsmålet "er du sikker?" fra for Warp Jump, Big Crunch og Big Rip, hver for sig, så
        knappen (og genvejstasten) gør det med det samme. Det bliver kun gemt i den browser, du slår det fra i.
    </li>
    <li>Spil i én fane ad gangen: åbner du spillet et andet sted, stopper det her.</li>
    <li>
        Klik bliver talt op til <?= HBHUB_MINER_CLICKS_PER_SECOND ?> i sekundet. Autoklikkere og scripts er ikke tilladt og
        giver dig alligevel ikke meget: klik, der ligner, at de kommer fra en, miner kun <?= HBHUB_MINER_AUTO_VALUE * 100 ?> %
        af det, de ellers ville.
    </li>
</ul>
