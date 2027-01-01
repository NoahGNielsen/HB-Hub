<?php
// Terms of service: the agreement for using HB Hub - what the site is and who can use it, accounts, how to behave in the
// chat, who owns what, what the chips are (and aren't), fair play in the games, what admins can do about it and how to
// complain, closing an account, liability, changes, and which law applies.
// A .legal-page article (legal.css: a dark hero, then the contents next to the text) under the frontpage's top bar
// (homeNav.php), so it loads homepage.css too, just like privacy.php. Open to everyone, like the frontpage, and so in
// Danish like every public page. Sign-up (onboarding.php) links here. The section ids stay English, as other pages
// link to them (#chips, #moderation).
// When a rule changes, HBHUB_TERMS_UPDATED gets the date of the change. It's set in assets/php/legalUpdated.php, since
// the footer needs it too: changing it there shows everyone who agreed to the old terms the "terms updated" box.
$hbHubSessionOptional = true;
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/session.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/breadcrumbs.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/casino/wallet.php'; // only for the start and daily chip amounts
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/casino/tasks.php'; // only for the tasks' bonus
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/legalUpdated.php';

/**
 * A whole number the Danish way: 25.000
 */
function termsNumber(int $number): string
{
    return number_format($number, 0, ',', '.');
}
?>
<!DOCTYPE html>
<html lang="da" class="home">
<head>
    <?php $headerHomeNav = true; $headerLocale = 'da_DK'; include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/header.php'; ?>
    <link rel="stylesheet" href="/assets/css/homepage.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/homepage.css') ?>">
    <link rel="stylesheet" href="/assets/css/legal.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/legal.css') ?>">
    <title>Vilkår - HB Hub</title>
    <meta name="description" content="Vilkårene for brug af HB Hub: din konto, adfærd i chatten, casinoets chips, fair play i spillene og konsekvenserne ved overtrædelser, ansvar og lovvalg.">
</head>
<body class="home-body">
    <?php $homeNavSectionBase = '/'; include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/homeNav.php'; ?>

    <main id="main-content" tabindex="-1">
        <article class="legal-page" aria-labelledby="terms-title">
            <header class="legal-hero">
                <div class="legal-hero-inner">
                    <?= hbHubBreadcrumbs([['Juridisk', null], ['Vilkår', '/legal/terms']], $hbHubUser !== null) ?>
                    <h1 id="terms-title">Vilkår</h1>
                    <p class="legal-intro">
                        HB Hub er et ikke-kommercielt elevprojekt med chat, casino og spil for skolens elever. Disse vilkår
                        gælder for al brug af siden, med eller uden konto. Ved at oprette en konto eller bruge siden accepterer du dem.
                    </p>
                    <p class="legal-updated">Sidst opdateret <?= hbHubLegalDanishDate(HBHUB_TERMS_UPDATED) ?></p>
                </div>
            </header>

            <div class="legal-layout">
                <nav class="legal-toc" aria-label="På denne side">
                    <p class="legal-toc-title" aria-hidden="true">På denne side</p>
                    <ol>
                        <li><a href="#about">Om vilkårene</a></li>
                        <li><a href="#service">Tjenesten</a></li>
                        <li><a href="#eligibility">Hvem kan bruge HB Hub</a></li>
                        <li><a href="#account">Din konto</a></li>
                        <li><a href="#behave">Adfærd</a></li>
                        <li><a href="#content">Dit indhold</a></li>
                        <li><a href="#rights">HB Hubs rettigheder</a></li>
                        <li><a href="#chips">Casino og chips</a></li>
                        <li><a href="#games">Spil og fair play</a></li>
                        <li><a href="#moderation">Overtrædelser og klager</a></li>
                        <li><a href="#leaving">Opsigelse</a></li>
                        <li><a href="#asis">Drift og ansvar</a></li>
                        <li><a href="#changes">Ændringer</a></li>
                        <li><a href="#law">Lovvalg og kontakt</a></li>
                    </ol>
                </nav>

                <div class="legal-body">
                    <section id="about" aria-labelledby="terms-about">
                        <h2 id="terms-about">1. Om vilkårene</h2>
                        <p>
                            HB Hub (hbhub.noahgajnielsen.dk) drives af Noah Gaj Nedergaard Nielsen, Danmark. HB Hub er ikke
                            en virksomhed og drives ikke af skolen, som heller ikke er ansvarlig for siden. Vilkårene udgør
                            aftalen mellem dig og den, der driver HB Hub. "HB Hub", "vi" og "os" betyder her den, der driver siden,
                            og "admins" og "side-admins" er de personer, der hjælper med at holde den i orden.
                        </p>
                        <p>Sammen med vilkårene gælder:</p>
                        <ul>
                            <li><a href="/legal/code-of-conduct">Adfærdskodekset</a>, som uddyber reglerne for, hvordan du opfører dig. Det er en del af vilkårene.</li>
                            <li><a href="/legal/privacy">Privatlivspolitikken</a>, som beskriver, hvordan vi behandler dine personoplysninger. Den er information til dig og ikke noget, du giver samtykke til ved at acceptere vilkårene.</li>
                        </ul>
                    </section>

                    <section id="service" aria-labelledby="terms-service">
                        <h2 id="terms-service">2. Tjenesten</h2>
                        <p>
                            HB Hub består af en chat med klassechats, grupper og private beskeder, et casino med virtuelle chips og
                            en række spil. Nogle af spillene kan prøves uden konto på <a href="/play">/play</a>. Hvordan det hele
                            virker, står i <a href="/docs/">hjælpen</a>.
                        </p>
                        <ul>
                            <li><strong>Det er gratis.</strong> HB Hub sælger ikke noget, og intet på siden kan købes for rigtige penge. Derfor har vilkårene ingen regler om betaling, levering, returnering eller fortrydelsesret.</li>
                            <li><strong>Eksterne tjenester.</strong> Nogle funktioner bruger andre tjenester, fx Giphy til GIF'er og Discord til login. Deres egne vilkår gælder for det, de leverer. De er nævnt i <a href="/legal/privacy#services">privatlivspolitikken</a>.</li>
                            <li><strong>Testsider.</strong> Vilkårene gælder også på vores testsider (dev.noahgajnielsen.dk og dev2.noahgajnielsen.dk). De bruger de samme konti og chats som HB Hub, men kan have flere fejl og funktioner, der ikke er færdige.</li>
                        </ul>
                    </section>

                    <section id="eligibility" aria-labelledby="terms-eligibility">
                        <h2 id="terms-eligibility">3. Hvem kan bruge HB Hub</h2>
                        <ul>
                            <li><strong>Alder.</strong> Du skal være fyldt 13 år for at have en konto. HB Hub er lavet til elever på HTX, men du behøver ikke at gå der.</li>
                            <li><strong>Er du under 18 år,</strong> bør du tale med en forælder eller værge om vilkårene, før du opretter en konto. En forælder eller værge kan skrive til <a href="mailto:admin@noahgajnielsen.dk">admin@noahgajnielsen.dk</a> med spørgsmål eller for at få kontoen lukket (se også <a href="/legal/privacy#children">Børn og unge</a> i privatlivspolitikken).</li>
                            <li><strong>Er du udelukket,</strong> må du ikke bruge en anden konto eller oprette en ny, så længe udelukkelsen gælder.</li>
                        </ul>
                    </section>

                    <section id="account" aria-labelledby="terms-account">
                        <h2 id="terms-account">4. Din konto</h2>
                        <ul>
                            <li>
                                <strong>Én konto pr. person.</strong> Du må ikke oprette ekstra konti, fx for at få flere daglige
                                chips eller for at omgå en udelukkelse. Konti, der bruges i den samme browser, kan genkendes (se
                                <a href="/legal/privacy">privatlivspolitikken</a>) og behandles som én person (se <a href="#moderation">Overtrædelser og klager</a>). Når én
                                af en persons konti har hentet dagens chips, får de øvrige kun 20 % af deres daglige chips den dag.
                            </li>
                            <li><strong>Din identitet.</strong> Du vælger selv dit navn, og det behøver ikke at være dit rigtige, men du må ikke udgive dig for at være en anden.</li>
                            <li>
                                <strong>Din klasse.</strong> Angiv din korrekte årgang (1.-3.) og studieretning på HTX, eller at du
                                ikke går på HTX. Årgangen opdateres automatisk den 1. juli, og efter 3. år vises du som student. Går
                                du på HTX, bliver du automatisk medlem af din klasses gruppechat. Den kan gøres lydløs eller skjules,
                                men ikke forlades. Skifter du klasse under <a href="/settings">indstillinger</a>, flyttes du til den
                                nye klasses chat.
                            </li>
                            <li>
                                <strong>Navne og profiltekster.</strong> Navne, bioer, statusser og kælenavne må kun indeholde
                                latinske bogstaver (herunder æ, ø og å), tal, tegnsætning og emoji. De må ikke linke til blokerede
                                sider (se <a href="#behave">Adfærd</a>), et navn må ikke være en e-mailadresse, og et brugernavn skal være på mindst 3 tegn.
                            </li>
                            <li>
                                <strong>Din profil er offentlig som standard.</strong> Den kan ses uden en konto og findes via
                                søgemaskiner, men uden din klasse, dit Discord-brugernavn, og hvornår du sidst var online. Du kan
                                skjule den for søgemaskiner eller kræve login under <strong>Profile visibility</strong> i dine
                                <a href="/settings#visibility">indstillinger</a>, og det kan side-admins også gøre for dig. Profiler
                                fra udelukkede, spøgelsesudelukkede og slettede konti skjules altid for søgemaskiner. Se
                                <a href="/legal/privacy#public-profile">privatlivspolitikken</a>.
                            </li>
                            <li>
                                <strong>Sikkerhed.</strong> Du er ansvarlig for det, du gør på din konto, og for at passe på adgangen til den. Del ikke din adgangskode,
                                og lad ikke andre bruge, købe eller overtage kontoen. Vi anbefaler, at du slår totrinslogin til under
                                <a href="/settings">indstillinger</a>. Har du mistanke om, at andre har adgang til din konto, skal du
                                skifte adgangskode og kontakte en admin.
                            </li>
                            <li>
                                <strong>Login med Discord.</strong> Du kan oprette dig med eller tilkoble en Discord-konto og bruge
                                den til at logge ind. Tilkobl kun din egen konto: den, der har adgang til den, kan også logge ind på
                                din HB Hub-konto (dog stadig kun med din totrinskode, hvis den er slået til). Navn, bio og billede,
                                der hentes fra Discord ved oprettelsen, skal overholde disse vilkår som alt andet på din profil. Dit
                                Discord-brugernavn vises på din profil og opdateres dagligt, medmindre du slår det fra under
                                indstillinger. Mister du adgangen til Discord-kontoen, bør du fjerne koblingen.
                            </li>
                        </ul>
                    </section>

                    <section id="behave" aria-labelledby="terms-behave">
                        <h2 id="terms-behave">5. Adfærd</h2>
                        <p>Behandl andre på HB Hub, som du ville gøre på skolen. Det er ikke tilladt at:</p>
                        <ul>
                            <li>mobbe, chikanere, true eller udtrykke had mod andre, fx på grund af race, religion, køn, seksualitet eller handicap,</li>
                            <li>dele seksuelt eller voldeligt indhold eller andet, der ikke hører hjemme i et klasselokale (herunder GIFs og billeder),</li>
                            <li>dele andres private oplysninger, billeder eller beskeder uden deres samtykke,</li>
                            <li>sende spam, svindel eller links til skadelige sider, herunder IP-loggere, linkforkortere, der skjuler destinationen, og krypto- eller phishingsvindel,</li>
                            <li>gøre noget ulovligt eller opfordre andre til ulovlige eller farlige handlinger,</li>
                            <li>indsamle andre brugeres oplysninger eller indhold automatisk, fx med scripts eller bots,</li>
                            <li>forsøge at få adgang til andres konti, overbelaste siden eller omgå dens sikkerhed.</li>
                        </ul>
                        <p>
                            Reglerne er uddybet i <a href="/legal/code-of-conduct">adfærdskodekset</a>. Overtrædelser, eller noget
                            der får dig til at føle dig utryg, kan anmeldes til en admin eller på
                            <a href="mailto:admin@noahgajnielsen.dk">admin@noahgajnielsen.dk</a>
                            (se <a href="#report">Anmeld indhold</a>).
                        </p>
                    </section>

                    <section id="content" aria-labelledby="terms-content">
                        <h2 id="terms-content">6. Dit indhold</h2>
                        <p>
                            Du bevarer rettighederne til det, du lægger op: beskeder, reaktioner, vedhæftede filer, profil- og
                            bannerbilleder, gruppeikoner og baggrunde.
                        </p>
                        <p>
                            For at siden kan virke, giver du HB Hub en gratis og ikke-eksklusiv ret til at opbevare, kopiere og
                            vise indholdet for de modtagere, det er tiltænkt (for din profil alle på internettet, medmindre du har valgt andet), og til at komprimere eller konvertere det, så det
                            fylder mindre og kan vises i chatten (fx billeder til JPEG XL, videoer til WebM og andre filer til zip).
                            Retten gælder kun til at drive HB Hub, ikke til at sælge dit indhold eller bruge det i reklamer. Den
                            ophører, når indholdet slettes. Det, der bevares, når du sletter din konto, fx dine beskeder i andres
                            chats, må fortsat vises uden dit navn (se <a href="/legal/privacy#keep">privatlivspolitikken</a>).
                        </p>
                        <ul>
                            <li>Du er ansvarlig for dit indhold og må kun dele det, du har ret til. Del ikke billeder af andre uden deres samtykke. Admins gennemgår ikke indhold, før det vises, men de kan fjerne det, der overtræder vilkårene.</li>
                            <li>
                                <strong>Vedhæftede filer er midlertidige.</strong> Hver konto har 10 billetter (side-admins 20), og
                                en fil bruger én billet pr. påbegyndt 5 MB. En besked kan have op til 10 filer på i alt 50 MB. Filer
                                slettes efter 90 dage, eller efter 3 dage, hvis de bruger mere end 5 billetter, hvorefter billetterne
                                frigives. Side-admins kan tildele eller fratage billetter, fx ved misbrug. Er serverens lagerplads
                                fuld, kan der ikke sendes nye filer, før der er frigjort plads. HB Hub er ikke en backup, så gem selv
                                en kopi af det, der er vigtigt for dig.
                            </li>
                            <li>For at forhindre spam kan du sende højst 10 beskeder pr. 5 sekunder på tværs af alle chats (filer og GIFs medregnet). Beskeder ud over grænsen sendes ikke.</li>
                            <li>
                                Beskeder er ikke end-to-end-krypterede. Side-admins kan læse beskeder i alle chats, også private
                                beskeder og slettede beskeder i 3 dage, fx når de behandler en anmeldelse. Alt, hvad de ser, registreres
                                i adminloggen (se <a href="/legal/privacy#see">privatlivspolitikken</a>).
                            </li>
                            <li>
                                Feedback sendt med Feedback-knappen går kun til side-admins, som frit kan bruge dine idéer uden
                                modydelse. De samme adfærdsregler gælder som i chatten.
                            </li>
                        </ul>
                    </section>

                    <section id="rights" aria-labelledby="terms-rights">
                        <h2 id="terms-rights">7. HB Hubs rettigheder</h2>
                        <p>
                            Du får en personlig ret til at bruge HB Hub, så længe du følger vilkårene. Du får ikke ejerskab over
                            siden, din konto, dit brugernavn eller det, du optjener i casinoet og spillene.
                        </p>
                        <ul>
                            <li><strong>Kildekoden</strong> til HB Hub er åben og ligger på <a href="https://github.com/NoahGNielsen/HB-Hub?utm_source=hbhub.noahgajnielsen.dk" target="_blank" rel="noopener noreferrer">GitHub</a>. Den må bruges efter sin egen licens (Apache License 2.0), og vilkårene her begrænser ikke det, licensen giver lov til.</li>
                            <li><strong>Andres materiale</strong>, fx ikoner, skrifttyper, lyde og nogle af spillene, tilhører deres ophavsmænd og har egne licenser. De står under <a href="/legal/credits">krediteringer</a>.</li>
                        </ul>
                    </section>

                    <section id="chips" aria-labelledby="terms-chips">
                        <h2 id="terms-chips">8. Casino og chips</h2>
                        <p>
                            Casinoet er et spil med virtuelle chips. Du får <?= termsNumber(HBHUB_CASINO_START_CHIPS) ?> chips ved
                            start og derefter <?= termsNumber(HBHUB_CASINO_DAILY_CALENDAR[0]) ?>-<?= termsNumber(max(HBHUB_CASINO_DAILY_CALENDAR)) ?>
                            chips gratis hver dag. Beløbet følger en kalender på <?= HBHUB_CASINO_DAILY_DAYS ?> dage på casinoets
                            forside og stiger, jo flere dage i træk du henter dem. Springer du en dag over, starter kalenderen forfra.
                            Når du har hentet dagens chips, kan du hver 3. time hente en bonus på
                            <?= HBHUB_CASINO_BONUS_PERCENT ?> % af dem resten af casinodagen. Bonusser, du ikke henter, gemmes ikke.
                        </p>
                        <p>
                            Hver 3. time er der nye opgaver i casinoet (fx at spille et antal runder, et spil med andre eller at
                            skrive i chatten), som giver chips, når de er klaret, og
                            <?= termsNumber(HBHUB_TASKS_BONUS_CHIPS) ?> chips ekstra, når alle rundens opgaver er hentet. Kun
                            det, du gør i rundens 3 timer, tæller, og en opgave skal hentes, før runden slutter; ellers er den
                            væk. Ligesom de daglige chips gives opgavernes chips én gang per person: har en anden af dine konti
                            hentet en opgave, får denne konto kun <?= HBHUB_CASINO_DAILY_ALT_PERCENT ?> % af den. Opgaverne er
                            ingen undskyldning for spam i chatten eller for at lade andre vinde med vilje: det er stadig spam og
                            snyd (se <a href="#games">spillene</a>), og chips fra opgaver, der er klaret sådan, kan fratages.
                        </p>
                        <ul>
                            <li><strong>Chips er ikke penge.</strong> De kan ikke veksles til penge, gavekort eller andet, og gevinster i casinoet kan ikke udbetales.</li>
                            <li>Du må ikke købe, sælge eller spille om chips, konti eller casinoresultater for rigtige penge eller ting, hverken på HB Hub eller andre steder.</li>
                            <li>Chips kan ikke købes for rigtige penge, heller ikke hos ejeren. Alle chips er gratis.</li>
                            <li>Drikkepenge til dealeren i Blackjack er kun for sjov: chipsene går til huset, giver ingen fordel i spillet og kan ikke fås tilbage.</li>
                            <li>Side-admins kan tilføje og fratage chips, fx for at rette og nulstille saldoer efter fejl eller snyd.</li>
                        </ul>
                        <h3>Legechips i de gratis spil</h3>
                        <p>
                            Blackjack, Baccarat, Roulette og Slots kan prøves uden konto på <a href="/play">/play</a> med legechips.
                            Legechips har ingen værdi, gælder kun, til siden lukkes eller genindlæses, fornyes, når de slipper op, og
                            overføres aldrig til en konto.
                        </p>
                        <p class="legal-note">
                            Du kan blokere casinoet og spillene for dig selv under <a href="/settings">indstillinger</a>, fx i
                            skoletiden. Føles spil, også om rigtige penge, som et problem, kan du få gratis og anonym hjælp hos
                            <a href="https://stopspillet.dk?utm_source=hbhub.noahgajnielsen.dk" target="_blank" rel="noopener noreferrer">StopSpillet</a>.
                        </p>
                    </section>

                    <section id="games" aria-labelledby="terms-games">
                        <h2 id="terms-games">9. Spil og fair play</h2>
                        <h3>Generelt</h3>
                        <ul>
                            <li>
                                <strong>Spil fair.</strong> Snyd, scripts, bots, autoklikkere, makroer og samarbejde om at ødelægge
                                et spil for andre er ikke tilladt. Spilresultater registreres og kontrolleres af HB Hubs server, og
                                resultater, der er opnået hurtigere, end et menneske kan, tæller ikke.
                            </li>
                            <li>
                                Finder du en fejl, fx en der giver gratis chips, skal du rapportere den med Feedback-knappen eller på
                                <a href="mailto:admin@noahgajnielsen.dk">admin@noahgajnielsen.dk</a>. Bevidst udnyttelse af fejl
                                regnes som snyd.
                            </li>
                            <li>Nogle spil har tidsgrænser. Forlader du et af disse spil eller trækker du ikke i tide, fortsætter spillet uden dig.</li>
                            <li>I Battleships vinder din modstander, hvis du vælger at forlade et igangværende onlinespil. Lukker du blot fanen, kan du genoptage spillet, indtil det ryddes op efter et døgn uden ændringer i spillet.</li>
                            <li>En Battleships-kamp tæller på ranglisten, når begge spillere har skudt mindst én gang, og en spiller vinder eller giver op. Kampe mod computeren tæller ikke. Værten kan tillade tilskuere, der kan se træffere og forbiere. Tilskuere er som udgangspunkt slået til i nye onlinespil.</li>
                            <li>
                                Forlader du et igangværende spil skak, Matador eller UNO (eller er du væk så længe, at du regnes som
                                udgået), tæller det som et nederlag på ranglisten, medmindre værten har sat spillet på pause, eller du
                                i UNO allerede har spillet alle dine kort. I Matador tæller nederlaget, selv om du vender tilbage.
                            </li>
                            <li>
                                I skak, Matador, UNO og Doodle Chain er tilskuere slået til i et nyt spil, og værten kan slå dem fra. Mens de er slået til, kan alle med spillets kode (og
                                ved offentlige spil alle) se spillet uden at spille med. Tilskuere kan ikke gøre noget i spillet eller
                                læse dets chat, og du kan ikke se med, mens du selv er med i et spil af samme slags.
                            </li>
                            <li>
                                Du kan selv slå <strong>Count my games on the leaderboards</strong> fra i dine
                                <a href="/settings#block">indstillinger</a>. Så tæller de spil og runder, du spiller derefter, ikke på
                                ranglisterne, heller ikke hvis du slår den til igen. De spil, du allerede har spillet, bliver på
                                ranglisterne, og i Ore Mining Inc. og Growth out of hand er du ikke med på ranglisten, så længe den er slået fra.
                            </li>
                            <li>Admins kan fjerne resultater fra ranglisterne og nulstille spil, hvor der er snydt.</li>
                        </ul>
                        <h3>Regler for de enkelte spil</h3>
                        <p>Spillenes fulde regler står i <a href="/docs/games/">hjælpen</a>. Derudover gælder:</p>
                        <ul>
                            <li>
                                <strong>Doodle Chain:</strong> Når tiden løber ud, bliver det, du har skrevet eller tegnet, sendt
                                videre, som det er. Det, du laver, vises til sidst for alle i spillet med dit navn ved og slettes,
                                når værten starter et nyt spil, eller alle har forladt det. Tegninger og tekster skal følge
                                <a href="/legal/code-of-conduct">retningslinjerne</a>.
                            </li>
                            <li>
                                <strong>Wordle:</strong> Der er ét dansk og ét engelsk ord om dagen med ét forsøg på hvert. Et
                                påbegyndt ord, der ikke er gættet inden midnat (dansk tid), tæller som misset og afslutter din stime.
                                Afslør ikke dagens ord for andre, før dagen er omme. Tilfældige ord tæller ikke med i statistik,
                                stimer eller rangliste.
                            </li>
                            <li>
                                <strong>Minesweeper:</strong> Et spil, du forlader eller starter forfra, tæller som spillet, men ikke
                                vundet. En sejr med mere end 10 nødvendige klik i sekundet tæller ikke, og et spil, hvor klik kommer
                                fra kode (fx browserens konsol), stoppes.
                            </li>
                            <li>
                                <strong>Sudoku:</strong> Tiden måles uden pauser og tid væk fra siden. Kun opgaver løst uden hints
                                tæller, og et nyt spil afslutter det igangværende. En opgave løst på under et sekund pr. tomt felt
                                tæller ikke.
                            </li>
                            <li>
                                <strong>Color Connect:</strong> Tiden måles uden pauser og tid væk fra siden. Kun opgaver løst uden
                                hints tæller, og et nyt spil afslutter det igangværende. Ingen løsere, bots eller scripts: en opgave
                                løst på under 75 millisekunder pr. felt på brættet tæller ikke.
                            </li>
                            <li>
                                <strong>Snake:</strong> Serveren spiller med på sin egen kopi af brættet, og kun de æbler, den selv
                                tæller, kommer på ranglisten. Et spil tæller kun som spillet, hvis det er sat op eller ned i fart,
                                hvis serveren ikke kan lave de samme træk, hvis det holdes pause mere end 10 gange, eller hvis et
                                tastetryk eller swipe kommer fra kode. Et nyt spil afslutter det igangværende.
                            </li>
                            <li>
                                <strong>Tetris:</strong> Serveren bestemmer brikkerne og spiller med på sin egen kopi af
                                brønden, og kun de point, linjer og tider, den selv tæller, kommer på ranglisterne. Et spil
                                tæller kun som spillet, hvis det er sat op eller ned i fart, hvis serveren ikke kan spille det
                                samme spil, hvis det holdes pause mere end 10 gange, eller hvis et tastetryk eller tryk på en
                                knap kommer fra kode. Et nyt spil afslutter det igangværende.
                            </li>
                            <li>
                                <strong>Slope:</strong> Når kuglen dør, sendes den score, spillet selv har gemt, til ranglisten.
                                Serveren kan ikke kontrollere den, så en score, der kommer ind hurtigere, end spillet kan spilles,
                                tæller kun som spillet. Det er ikke tilladt at sende en score, du ikke selv har spillet dig til
                                (fx fra browserens konsol eller ved at ændre spillet), og sådanne scorer fjernes.
                            </li>
                        </ul>
                        <h3>Ore Mining Inc.</h3>
                        <ul>
                            <li><strong>Klik og faner.</strong> Spillet kører i én fane ad gangen, og højst 20 klik i sekundet tæller. Klik, der ligner automatisering, giver kun 20 % af det normale udbytte.</li>
                            <li><strong>Fremskridt,</strong> der ikke er nået at blive gemt, forsøges gendannet næste gang, men kan gå tabt.</li>
                            <li><strong>Star Shards</strong> har ingen værdi uden for spillet og kan ikke købes, sælges eller overføres.</li>
                            <li><strong>Project Starbound.</strong> Starbound Parts givet til projektet kan ikke tages tilbage, og dit navn og antal dele vises for alle med en konto.</li>
                            <li><strong>Anomalies og byggerier.</strong> Forlader du en Anomaly, før den er færdig, mister du forsøget, og et byggeris sidste trin mister en del af indholdet, hvis det ikke fyldes i tide.</li>
                            <li><strong>Ændringer og snyd.</strong> Butikken, byggerierne, Anomalies, Milky Way, bonusserne fra Dark Matter, Antimatter og Strange Matter og deres fordele kan ændres, efterhånden som spillet balanceres, og fremskridt, titler og dele opnået ved snyd kan fjernes.</li>
                            <li><strong>Testsider.</strong> På vores testsider spiller du en kopi af dit spil: intet, du gør dér, overføres til dit rigtige spil.</li>
                        </ul>
                        <h3>Growth out of hand</h3>
                        <ul>
                            <li><strong>Klik og faner.</strong> Spillet kører i én fane ad gangen: åbner du det et nyt sted, stopper det det gamle. Højst 20 tryk i sekundet tæller, og højst 100 felter i sekundet, når du trækker hen over dem.</li>
                            <li><strong>Story mode og Free play.</strong> Et nyt spil er enten i Story mode eller i Free play, og det kan ikke ændres bagefter. Free play låses op, når du har gennemført kapitel 10 i Story mode på en af dine gårde, og bliver ved med at være det, også når den gård er væk, medmindre en side-admin nulstiller dit spil.</li>
                            <li><strong>Gemte pladser.</strong> Du kan gemme op til 5 kopier af din gård på spillets pladser. Den plads, du sidst har gemt på eller hentet fra, bliver overskrevet med din gård, mens du spiller. Henter du en af dem, eller starter du et nyt spil, erstatter det den gård, du har, og det kan ikke fortrydes, hvis du ikke har gemt den på en plads. Dine byttetilbud og det, der er i dem, forsvinder med den.</li>
                            <li><strong>Rangliste.</strong> Ranglisten lægger sammen, hvad alle dine gårde har tjent af mønter, både i Story mode og i Free play: den, du spiller på, og dem på dine gemte pladser. Kopier af den samme gård tæller kun én gang, og mønter fra byttehandler tæller ikke. En gård, der er slettet eller overskrevet, tæller ikke længere.</li>
                            <li><strong>Droner</strong> arbejder af sig selv, når du har købt dem i spillet, også når det er lukket, men højst 2 timer efter din sidste handling. Du kan sælge en drone igen, men kun for en del af de mønter, du har betalt for den og dens opgraderinger, og den bliver mindre værd, jo længere du spiller.</li>
                            <li><strong>Maskiner og Auto Trader.</strong> Mølle, presse og køkken arbejder også af sig selv, når spillet er lukket, til deres kø er tom, eller der ikke er plads til mere. Auto Trader, hvis du har købt den, sælger afgrøder og varer og køber frø og gødning af sig selv efter dine indstillinger, også når spillet er lukket, men højst 1 time efter din sidste handling.</li>
                            <li><strong>Kontrakter.</strong> Tager du en kontrakt, som kræver en købt Truck, får du en del af mønterne på forskud. De afgrøder og varer, den bestiller, og som du har, går til den med det samme, og det gør dem, du og dine droner høster, og dine maskiner laver, også, indtil den har nok. Bryder du den før tid, koster det en bøde i spillets mønter. Den løber ud, mens markedet bevæger sig, også når spillet er lukket, men højst 1 time efter din sidste handling, og så bliver forskuddet trukket tilbage. Det, du har leveret til en kontrakt, der løber ud eller bliver brudt, får du ikke tilbage, og dit omdømme hos fabrikken falder. Dit omdømme hos en fabrik falder også af sig selv, når du har spillet et stykke tid uden at gennemføre en kontrakt for den. Tid væk fra spillet tæller ikke.</li>
                            <li><strong>Hasteopgaver</strong> fra spillets andre gårde leverer du selv, og det, du har leveret, får du ikke tilbage. De løber også ud, mens markedet bevæger sig, men det koster ikke noget at lade være med dem.</li>
                            <li><strong>Købte gårde.</strong> Har du købt nogle af spillets andre gårde, får du en del af det, de sælger for, mens markedet bevæger sig, også når spillet er lukket, men højst 1 time efter din sidste handling. En købt gård og de drivhuse og droner, du køber til den, kan ikke sælges igen. Har du valgt en laveste pris for gården, sælger den kun, når prisen er høj nok.</li>
                            <li><strong>Drivhuse og strøm.</strong> Lamperne i dine drivhuse slukker af sig selv 2 timer efter din sidste handling, og dine solpaneler og vindmøller lader batterierne op, også når spillet er lukket, men højst 7 dage efter den. Drivhuse, solpaneler, vindmøller og batterier kan ikke sælges igen.</li>
                            <li><strong>Chat.</strong> Spillet har én fælles chat, som alle, der spiller, kan læse og skrive i. Reglerne for chatten gælder også dér, du kan højst sende 5 beskeder pr. 10 sekunder, og beskederne slettes efter 30 dage. Du kan slette dine egne beskeder, og side-admins kan slette alles.</li>
                            <li><strong>Byttehandel.</strong> Når du har købt en Truck i spillet, kan du bytte afgrøder, varer, frø, gødning og mønter med andre spillere. Et tilbud, du har lavet, kan du altid tage ned igen, også uden en Truck. Alt regnes til sin normale pris i spillet, og spillets mønter udligner forskellen, så begge sider altid er lige meget værd. Det, du tilbyder, forlader din gård, når du laver tilbuddet, og kommer tilbage, hvis du tager det ned, eller ingen tager det inden 48 timer. En handel, der er gennemført, kan ikke fortrydes, og du må ikke handle med ting i spillet for rigtige penge eller andet uden for spillet.</li>
                            <li><strong>Kontrol og fremskridt.</strong> Serveren spiller dine handlinger igennem igen, og det, der ikke kunne være sket, tæller ikke. Fremskridt, der ikke er nået at blive gemt, forsøges gendannet næste gang, men kan gå tabt. En admin kan rykke en spiller frem til et senere kapitel, fx hvis en gård er gået tabt.</li>
                            <li><strong>Værdi og ændringer.</strong> Mønter og andet i spillet har ingen værdi uden for det og kan ikke veksles til chips. Priser og regler kan ændres, efterhånden som spillet balanceres, og fremskridt opnået ved snyd kan fjernes.</li>
                            <li><strong>Testsider.</strong> På vores testsider har du et spil for sig, som ikke overføres til dit rigtige spil og kan blive nulstillet.</li>
                        </ul>
                        <h3>Gratis spil uden konto</h3>
                        <p>
                            De gratis spil på <a href="/play">/play</a> er også omfattet af disse vilkår. Uden konto gemmes Wordle,
                            Sudoku og Ore Mining Inc. kun i din browser, og et Minesweeper-bræt kun, til siden lukkes. Gæsters
                            Minesweeper-, Sudoku-, Snake- og Tetris-resultater kommer ikke på ranglisten. Opretter du dig eller logger ind fra et
                            gratis spil, overføres dagens Wordle og dit Ore Mining Inc.-spil til kontoen, men kun hvis kontoen ikke
                            allerede har dem. Har browseren tidligere været logget ind, sendes du i stedet til login. Spillene må
                            ikke overbelastes med automatiserede forespørgsler.
                        </p>
                    </section>

                    <section id="moderation" aria-labelledby="terms-moderation">
                        <h2 id="terms-moderation">10. Overtrædelser og klager</h2>
                        <h3 id="report">Anmeld indhold</h3>
                        <p>
                            Ser du noget, der er ulovligt eller overtræder vilkårene, kan du kontakte en side-admin, bruge
                            Feedback-knappen eller skrive til <a href="mailto:admin@noahgajnielsen.dk">admin@noahgajnielsen.dk</a>.
                            Det kan du også uden at have en konto. Skriv, hvad det drejer sig om, hvor det er (fx hvilken chat eller
                            profil), og hvorfor du mener, det skal fjernes. Er det dit eget materiale, nogen har delt uden lov, så
                            skriv også det. En side-admin ser på anmeldelsen, og den anmeldte får ikke at vide, hvem der har anmeldt.
                        </p>
                        <h3>Hvad admins kan gøre</h3>
                        <p>Afhængigt af overtrædelsens alvor kan admins:</p>
                        <ul>
                            <li>slette beskeder, vedhæftede filer, billeder og grupper, løsne fastgjorte beskeder og ændre eller fjerne navne, bioer og statusser,</li>
                            <li>bandlyse slettede profil- og bannerbilleder, så de ikke kan bruges igen,</li>
                            <li>nulstille eller fratage chips, nulstille fremskridt i spil, fjerne resultater fra ranglisterne og fratage billetter til vedhæftede filer,</li>
                            <li>blokere Casino og Spil for kontoen. En sådan blokering kan kun ophæves af en admin,</li>
                            <li>
                                spøgelsesudelukke kontoen midlertidigt eller permanent uden at give besked. Chatten virker normalt for
                                personen, men alt, hvad de gør i den, er kun synligt for dem selv og side-admins, og profilen
                                skjules for søgemaskiner. Nye konti (op til 3
                                dage gamle), der oprettes eller bruges i samme browser, spøgelsesudelukkes også,
                            </li>
                            <li>udelukke kontoen midlertidigt eller permanent. Udelukkelsen omfatter også den browser, kontoen er brugt i, og som regel kontoens profilbillede og evt. bannerbillede,</li>
                            <li>
                                anvende ovenstående på alle en persons konti på én gang. Konti brugt i samme browser regnes som samme
                                person, efter at admins har kontrolleret, at der ikke blot er tale om en delt computer.
                            </li>
                        </ul>
                        <p>
                            Upload eller brug af et bandlyst billede, herunder redigerede kopier som skalerede eller beskårne
                            versioner, medfører automatisk udelukkelse. Bandlyste billeder omfatter udelukkede kontis profil- og
                            bannerbilleder samt billeder, som admins har fjernet eller tilføjet til listen.
                        </p>
                        <p>
                            Admins afgør, hvad der er en overtrædelse, også i tilfælde, som disse vilkår ikke nævner.
                            </p>
                        <p>
                            HB Hub er en gratis tjeneste, og ingen har krav på en konto.
                            <strong>
                                Vi kan til enhver tid vælge ikke længere at stille HB Hub til rådighed for en person. Det sker ved,
                                at vi udelukker eller sletter kontoen.
                            </strong>
                            Det kan også ske uden varsel, fx for at beskytte andre brugere eller siden.
                        </p>
                        <h3>Klager</h3>
                        <p>
                            Mener du, at en afgørelse er forkert, også en, som siden har truffet
                            <a href="/legal/privacy#automated">automatisk</a>, kan du skrive til
                            <a href="mailto:admin@noahgajnielsen.dk">admin@noahgajnielsen.dk</a> med dit brugernavn og en
                            begrundelse. Så ser et menneske på sagen og kan ændre afgørelsen. Det kan du også, selv om din konto er
                            udelukket.
                        </p>
                    </section>

                    <section id="leaving" aria-labelledby="terms-leaving">
                        <h2 id="terms-leaving">11. Opsigelse</h2>
                        <p>
                            Du kan til enhver tid stoppe med at bruge HB Hub og slette din konto under
                            <a href="/settings">indstillinger</a>. Hvad der slettes, står i
                            <a href="/legal/privacy#keep">privatlivspolitikken</a>.
                        </p>
                        <p>
                            HB Hub kan lukke konti, der overtræder vilkårene, eller lukke siden helt. Lukker siden, varsles det så
                            vidt muligt på siden i forvejen, så du kan nå at gemme det, der er vigtigt for dig.
                        </p>
                        <p>
                            Når din konto slettes, ophører din ret til at bruge den, og dine chips, fremskridt og placeringer kan ikke
                            fås tilbage eller erstattes. De dele af vilkårene, der efter deres indhold stadig har betydning, gælder
                            fortsat, fx om bevaret indhold, ansvar og lovvalg.
                        </p>
                    </section>

                    <section id="asis" aria-labelledby="terms-asis">
                        <h2 id="terms-asis">12. Drift og ansvar</h2>
                        <h3>Drift</h3>
                        <p>
                            HB Hub er et gratis projekt, der drives i fritiden og løbende udvikles. Siden leveres, som den er, uden
                            garanti for, at den altid virker eller er fejlfri. Funktioner kan ændres, fejle, være utilgængelige eller
                            blive fjernet uden varsel, og beskeder, filer og fremskridt kan i værste fald gå tabt.
                        </p>
                        <h3>Vores ansvar</h3>
                        <p>I det omfang dansk ret tillader det, er HB Hub ikke ansvarlig for tab som følge af:</p>
                        <ul>
                            <li>nedetid, fejl eller tabte data, herunder chips og fremskridt i spil,</li>
                            <li>indhold, som andre brugere har lagt op, eller det, de gør,</li>
                            <li>eksterne tjenester og sider, som HB Hub bruger eller linker til,</li>
                            <li>at andre får adgang til din konto, fordi du har delt din adgangskode eller ikke har passet på den.</li>
                        </ul>
                        <p>
                            Det begrænser ikke vores ansvar for skade, vi forvolder med vilje eller ved grov uagtsomhed, for
                            personskade, for vores behandling af dine personoplysninger efter GDPR eller andet ansvar, som loven ikke
                            tillader os at fraskrive os.
                        </p>
                        <h3>Dit ansvar</h3>
                        <p>
                            Forvolder du skade på HB Hub eller andre ved at overtræde vilkårene, kan du blive erstatningsansvarlig
                            efter dansk rets almindelige regler. Vilkårene giver dig ikke et større ansvar end det.
                        </p>
                    </section>

                    <section id="changes" aria-labelledby="terms-changes">
                        <h2 id="terms-changes">13. Ændringer</h2>
                        <p>
                            Vilkårene kan ændres, fx når HB Hub får nye funktioner, eller loven ændres. Datoen øverst viser den
                            seneste ændring, og du får besked på siden, næste gang du besøger den. Ændringer gælder fra den dag, de
                            offentliggøres, og ikke for det, der er sket før.
                        </p>
                        <p>
                            Fortsætter du med at bruge HB Hub, efter at du har fået besked, accepterer du de nye vilkår. Er du ikke
                            enig i dem, kan du stoppe med at bruge siden og slette din konto (se <a href="#leaving">Opsigelse</a>).
                            Du kan se alle tidligere versioner, og hvad der er ændret, i
                            <a href="https://github.com/NoahGNielsen/HB-Hub/commits/main/src/legal/terms.php?utm_source=hbhub.noahgajnielsen.dk" target="_blank" rel="noopener noreferrer">sidens historik på GitHub</a>.
                        </p>
                    </section>

                    <section id="law" aria-labelledby="terms-law">
                        <h2 id="terms-law">14. Lovvalg og kontakt</h2>
                        <h3>Lovvalg og uenigheder</h3>
                        <p>
                            Vilkårene er underlagt dansk ret og begrænser ikke de rettigheder, du har efter gældende lovgivning. Bor
                            du i et andet land, beholder du også den beskyttelse, som ufravigelige forbrugerregler dér giver dig.
                        </p>
                        <p>
                            Er vi uenige om noget, så skriv til os først, så vi kan prøve at finde en løsning. Kan vi ikke det, kan
                            sagen afgøres ved de danske domstole, medmindre loven giver dig ret til at anlægge den et andet sted.
                        </p>
                        <h3>Generelt</h3>
                        <ul>
                            <li>Er en del af vilkårene ugyldig, gælder resten stadig.</li>
                            <li>At vi ikke griber ind over for en overtrædelse, betyder ikke, at den er tilladt, eller at vi ikke kan gøre det senere.</li>
                            <li>Du kan ikke overdrage din konto eller dine rettigheder efter vilkårene til andre. Overtager en anden driften af HB Hub, får du besked på siden først.</li>
                        </ul>
                        <h3>Kontakt</h3>
                        <p>
                            Spørgsmål om vilkårene, anmeldelser og klager kan sendes til
                            <a href="mailto:admin@noahgajnielsen.dk">admin@noahgajnielsen.dk</a>. Du kan skrive på dansk eller engelsk.
                        </p>
                    </section>
                </div>
            </div>
        </article>
    </main>
    <?php $hbHubShowSiteFooter = true; include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/footer.php'; ?>
</body>
</html>
