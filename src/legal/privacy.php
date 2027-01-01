<?php
// Privacy policy: what HB Hub stores about you, why, who can see it, the cookies it sets and how to get it deleted.
// A .legal-page article (legal.css: a dark hero, then the contents next to the text) under the frontpage's top bar
// (homeNav.php), so it loads homepage.css too.
// Open to everyone, like the frontpage, and so in Danish like every public page (the section ids stay English, as
// other pages link to them: who, what, why, see, services, cookies, keep, rights, automated, children, security, changes,
// watchdog, page-views). A new purpose goes in section 3 with its legal basis, and anything the site decides about a
// user by itself (a ban, a lock, fewer chips) goes in section 9.
// Keep it in step with the code: when a new table, cookie, localStorage key or outside service is added, it belongs
// here, and HBHUB_PRIVACY_UPDATED gets the date of the change. It's set in assets/php/legalUpdated.php, since the
// footer needs it too: changing it there shows everyone who agreed to the old policy the "privacy policy updated" box.
// Written in a formal "we" voice and kept short: it says what's kept and why, not every detail of how.
$hbHubSessionOptional = true;
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/session.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/breadcrumbs.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/legalUpdated.php';

// The cookies the site sets: name => [what it's for, how long it's kept]. All of them are needed for the site to work
// (logging in, the login lock, bans), so the cookie notice (footer.php) only tells you about them, it doesn't ask.
const HBHUB_PRIVACY_COOKIES = [
    'hbHubSession' => ['Holder dig logget ind. Indeholder et tilfældigt id, der henviser til dit login.', '30 dage, eller til du logger ud'],
    'hbHubPendingLogin' => ['Husker, at din adgangskode (eller dit Discord-login) er godkendt, mens du indtaster din totrinskode.', '5 minutter'],
    'hbHubDiscordSignup' => ['Bruges, når du opretter dig med Discord. Indeholder, krypteret så kun HB Hub kan læse det, dit Discord-id, brugernavn, visningsnavn, billed-id og bio, så formularen kan udfyldes på forhånd, og kontoen kan kobles til Discord. Slettes, når kontoen er oprettet, eller du fravælger koblingen.', '30 minutter'],
    'hbHubDiscordState' => ['Bruges, når du logger ind, opretter dig eller kobler din konto til med Discord. Indeholder en tilfældig kode, handlingen og den side, du skal tilbage til, så kun din browser kan fuldføre den. Slettes, når du vender tilbage fra Discord.', '10 minutter'],
    'hbHubDevice' => ['Genkender en browser, du har været logget ind i, så andres forkerte adgangskodeforsøg ikke låser dig ude. Bruges også til at overføre en spøgelsesudelukkelse til nye konti i samme browser, til at vise side-admins, hvilke konti der bruges i samme browser, og til at give de daglige chips og opgavernes chips én gang per person (se afsnit 3). De gratis spil på /play sender en browser med denne cookie videre til login og det almindelige spil.', '180 dage'],
    'hbHubBanned' => ['Sættes, når en udelukket konto bruges i browseren, så der ikke blot kan oprettes en ny konto.', '400 dage, eller til kontoen ikke længere er udelukket og logger ind igen'],
    'hbHubToast' => ['En kort besked til den næste side, fx "Your password was changed".', '60 sekunder'],
];

// What the site keeps in your browser's local storage (and IndexedDB). It never leaves your browser, except where the
// text says so.
const HBHUB_PRIVACY_LOCAL_STORAGE = [
    'hbhub-chat-emoji-recent' => 'Dine senest brugte emoji, så de vises først i emojivælgeren.',
    'hbHubWatchdog' => 'Fejl i den åbne fane, indtil rapporten om dem er modtaget af serveren (se Fejlrapporter fra browseren). Gemmes i session storage og slettes, når rapporten er sendt, eller fanen lukkes.',
    'hbHubChatDrafts' => 'Tekst, du har skrevet i en chats beskedfelt uden at sende den, så den stadig står der, når du kommer tilbage. Gemmes pr. konto og chat, sendes ingen steder hen (beskeden sendes først, når du selv sender den) og slettes, når den er sendt, feltet er tømt, eller du ikke har rørt den i 15 timer.',
    'hbHubChatListScroll' => 'Hvor langt du har scrollet i chatlisten. Gemmes i session storage og slettes, når fanen lukkes.',
    'hbHubNotifiedMessageId' => 'Den seneste besked, du har fået en notifikation eller lyd for, så du ikke får den to gange.',
    'hbHubNavPolledAt' => 'Tidspunktet for, hvornår en af dine HB Hub-faner sidst tjekkede for nye beskeder, så baggrundsfaner ikke tjekker samtidig.',
    'hbHubChessSound, hbHubMatadorSound, hbHubBattleshipsSound, hbHubUnoSound, hbHubMinerSound, hbHubSlotsSound, hbHubSlopeSound' => 'Om lyd er slået til eller fra i spillene.',
    'hbHubMinerLateKeys' => 'Om Ore Mining Inc.s genvejstaster 1-9 og 0 er skiftet til dine sidste ti bygninger (opgraderingen Long-Range Hot Keys).',
    'hbHubMinerAutoBuy' => 'Om Ore Mining Inc.s Auto Buy er slået til eller fra.',
    'hbHubMinerKeysHelp' => 'Om Ore Mining Inc. har vist dig vejledningen til genvejstasterne.',
    'hbHubMinerAutoWarp, hbHubMinerAutoCrunch' => 'Om Ore Mining Inc.s Autopilot og Auto Crunch er slået til eller fra.',
    'hbHubMinerAutoWarpTimes, hbHubMinerAutoCrunchTimes' => 'Den grænse, du har angivet for, hvornår Autopilot og Auto Crunch udfører et Warp Jump eller Big Crunch.',
    'hbHubMinerAutoBounce' => 'Om Ore Mining Inc.s Auto Bounce er slået til eller fra.',
    'hbHubMinerAutoRip, hbHubMinerAutoRipShare' => 'Om Ore Mining Inc.s Auto Rip er slået til eller fra, og hvor stor en del af din Strange Matter et Big Rip skal give, før den laver det.',
    'hbHubMinerSkipWarpConfirm, hbHubMinerSkipCrunchConfirm, hbHubMinerSkipRipConfirm' => 'Om Ore Mining Inc. skal springe spørgsmålet "er du sikker?" over ved Warp Jump, Big Crunch og Big Rip (Settings i spillet).',
    'hbHubMinerNotation' => 'Om Ore Mining Inc. skal skrive store tal med navne (1,23 million) eller videnskabeligt (1,23 × 10⁶), i spillet og på dets rangliste (Settings i spillet).',
    'hbHubMinerRun:<tab id>' => 'Mens Ore Mining Inc. er åbent: dine handlinger, der endnu ikke er gemt, og en løbende nedbrudslog, opdateret hvert sekund. Lukker eller går spillet ned før en gemning, sendes handlingerne med den første gemning, næste gang du åbner det, og slettes derefter. Nedbrudsloggen bliver liggende, til du har svaret på, om en nedbrudsrapport må sendes, og sendes kun, hvis du siger ja.',
    'hbHubFarmRun:<dit bruger-id>:<tab id>' => 'Mens Growth out of hand er åbent: de handlinger i spillet, der endnu ikke er gemt, opdateret hvert sekund. Når de er gemt, slettes de. Lukker siden før en gemning, sendes de med den første gemning, næste gang du åbner spillet i samme browser, og slettes derefter.',
    'hbHubFarm:<dit bruger-id>' => 'Dine valg under Settings i Growth out of hand (om spillet viser tips, om planterne har en bjælke, hvor høj lyden er: samlet og for musik, lydeffekter og stemmer hver for sig, og hvordan grafikken er: Performance mode, skarphed, detaljer, bevægelse, grænsen for billeder i sekundet, og om tallet vises), hvilke tips og dele af historien du har set, og hvilke klistermærker i spillets samlebog du har kigget på.',
    'hbHubFarmMenu:<dit bruger-id>' => 'Hvad du sidst havde i Growth out of hand i denne browser: om din gård er i historien eller i Free play, dens kapitel, mønter og gemmeplads, det samme for hver af dine gemmepladser med spilletid og hvornår den er gemt, og om du har låst Free play op. Bruges, så du kan vælge på startskærmen, før din gård er hentet fra serveren. Sendes ingen steder hen og overskrives, hver gang spillet gemmes.',
    'hbHubFarmChatSeen:<dit bruger-id>' => 'Bruges ikke længere: nummeret på den nyeste besked, du har set i chatten i Growth out of hand, fra før det blev gemt sammen med din konto. Ligger det stadig i din browser, sendes det til serveren, næste gang du åbner spillet, og slettes derefter fra browseren.',
    'hbHubMiner (IndexedDB)' => 'En nedbrudsrapport, som spillet skriver, hvis det fryser. Den sendes kun, hvis du siger ja, næste gang du åbner spillet, og slettes under alle omstændigheder. Spiller du uden en konto, sendes den aldrig.',
    '/idbfs, UnityCache (IndexedDB)' => 'Kun i Slope: spillets gemte data (/idbfs, bl.a. din bedste score og scoren i dit seneste spil) og en kopi af spillets filer, så det starter hurtigere næste gang (UnityCache). Begge skrives af spillet selv. Når et spil slutter, læser siden scoren i det spil fra /idbfs og sender den til HB Hub til ranglisten (se Casino og spil); resten forlader aldrig din browser.',
    'doom:defaults, doom:save:<plads>' => 'Kun i Doom: dine indstillinger i spillet (fx lydstyrke, musens følsomhed og skærmstørrelse) og dine gemte spil med de navne, du giver dem. Begge skrives af spillet selv, og intet af det sendes til HB Hub.',
    'pengeby-user' => 'Kun fra før Pengeby gemte på din konto: din figur i spillet, som spillet selv skrev her. Næste gang du åbner Pengeby, flyttes den til din konto, hvis kontoen ikke har en figur i forvejen (se Casino og spil), og slettes derefter fra din browser. Har kontoen allerede en, slettes den i browseren uden at blive sendt. Nye figurer gemmes ikke her.',
    'hbHubSudokuGuest' => 'Kun i den gratis Sudoku på /play/sudoku: dit igangværende spil (opgave, løsning, dine tal og noter, tid og hints) samt dine bedste tider og sejre. Spillet foregår udelukkende i din browser, så intet sendes til HB Hub eller overføres til en konto.',
    'hbHubSudoku' => 'Dit igangværende Sudoku-spil med en konto (nummer, opgave, dine tal og noter, tid og hints), så du kan fortsætte senere. Dine tal sendes kun til serveren, når brættet er fyldt, eller du beder om et hint.',
    'hbHubColorConnect' => 'Dit igangværende Color Connect-spil (nummer, opgave, dine streger, tid og hints), så du kan fortsætte senere, og om Letters er slået til. Dine streger sendes kun til serveren, når alle par er forbundet og brættet er fyldt, eller du beder om et hint.',
    'hbHubSolitaire' => 'Dit igangværende Solitaire-spil (kortene, antal træk og tid), hvor mange spil du har spillet og vundet, og din bedste tid. Solitaire foregår udelukkende i din browser, så intet af det sendes til HB Hub.',
    'hbHubSnake' => 'Den fart, du sidst valgte i Snake. Dine spil og bedste scorer gemmes på serveren (se Casino og spil). I den gratis Snake på /play/snake gemmes også din bedste score ved hver fart her; det spil foregår udelukkende i din browser, så intet sendes til HB Hub eller overføres til en konto.',
    'hbHubBlockfall' => 'Din bedste score i den gratis Tetris på /play/tetris. Når du er logget ind, bruges den ikke: dine spil og din bedste score gemmes på serveren (se Casino og spil). Den gratis Tetris foregår udelukkende i din browser, så intet sendes til HB Hub eller overføres til en konto.',
    'hbHubGuestWordle' => 'Dagens Wordle-spil uden en konto, krypteret af HB Hub, så det ikke kan læses eller ændres i browseren. Sendes med hvert gæt, så serveren kan kontrollere det. Logger du ind eller opretter dig, overføres dagens spil én gang til din konto (kun for sprog, du ikke har spillet i dag) og slettes derefter. Spil fra tidligere dage overskrives.',
    'hbHubGuestWordleRandom' => 'Wordles tilfældige ord uden en konto, med dine gæt, krypteret på samme måde og sendt med hvert gæt. Overføres aldrig til en konto og slettes, når du åbner Wordle logget ind.',
    'hbHubGuestMiner' => 'Dit Ore Mining Inc.-spil uden en konto, krypteret på samme måde, samt et tilfældigt id for fanen (så spillet kun kører i én fane ad gangen). Sendes med hver gemning, så serveren kan kontrollere det. Logger du ind eller opretter dig, bliver det din kontos spil (kun hvis kontoen ikke har et) og slettes derefter.',
    'hbHubGuestMinerRun:<tab id>' => 'Det samme som hbHubMinerRun, når du spiller uden en konto. Sendes kun med den næste gemning af gæstespillet, aldrig til en kontos spil.',
    'hbHubGuestPrompt' => 'Hvor mange sekunder du har spillet de gratis spil uden en konto, så opfordringen til at oprette dig kun vises en gang imellem.',
    'hbHubAppPrompt' => 'At opfordringen til at føje HB Hub til din hjemmeskærm er vist (eller at du allerede bruger den derfra), så den kun vises én gang.',
    'hbHubEffectsAuto' => 'Kun når Effects står på Auto: at spillene hakkede så meget (målt ud fra, hvor mange billeder i sekundet siden tegner), at der er skruet ned for effekterne, og på hvilken side, så den side starter sådan næste gang i fanen. Gemmes i session storage, sendes ingen steder hen og slettes, når fanen lukkes.',
    'hbHubCookieNotice' => 'At du har lukket cookie-beskeden.',
    'hbHubTermsAgreed, hbHubPrivacyAgreed' => 'Datoerne for de vilkår og den privatlivspolitik, du sidst har accepteret, så du kun får besked, når de ændres igen.',
    'hbHubLegalNoticeShown' => 'Hvornår beskeden om nye vilkår eller en ny privatlivspolitik først blev vist, så den forsvinder af sig selv efter 2 minutter, også selvom du skifter side. Slettes, når beskeden er lukket.',
];
?>
<!DOCTYPE html>
<html lang="da" class="home">
<head>
    <?php $headerHomeNav = true; $headerLocale = 'da_DK'; include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/header.php'; ?>
    <link rel="stylesheet" href="/assets/css/homepage.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/homepage.css') ?>">
    <link rel="stylesheet" href="/assets/css/legal.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/legal.css') ?>">
    <title>Privatlivspolitik - HB Hub</title>
    <meta name="description" content="Hvilke oplysninger HB Hub behandler, hvorfor, hvem der har adgang til dem, hvilke cookies vi bruger, og hvordan du får dine data slettet.">
</head>
<body class="home-body">
    <?php $homeNavSectionBase = '/'; include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/homeNav.php'; ?>

    <main id="main-content" tabindex="-1">
        <article class="legal-page" aria-labelledby="privacy-title">
            <header class="legal-hero">
                <div class="legal-hero-inner">
                    <?= hbHubBreadcrumbs([['Juridisk', null], ['Privatlivspolitik', '/legal/privacy']], $hbHubUser !== null) ?>
                    <h1 id="privacy-title">Privatlivspolitik</h1>
                    <p class="legal-intro">
                        HB Hub er et ikke-kommercielt elevprojekt. Vi behandler kun de oplysninger, der er nødvendige for at
                        drive chatten, casinoet og spillene. Vi viser ingen reklamer, sælger ingen data og sporer dig ikke på
                        andre hjemmesider. Denne politik beskriver, hvilke oplysninger vi gemmer, hvorfor, hvem der har adgang
                        til dem, og hvordan du får dem slettet.
                    </p>
                    <p class="legal-updated">Sidst opdateret <?= hbHubLegalDanishDate(HBHUB_PRIVACY_UPDATED) ?></p>
                </div>
            </header>

            <div class="legal-layout">
                <nav class="legal-toc" aria-label="På denne side">
                    <p class="legal-toc-title" aria-hidden="true">På denne side</p>
                    <ol>
                        <li><a href="#who">Dataansvarlig</a></li>
                        <li><a href="#what">Hvilke oplysninger vi gemmer</a></li>
                        <li><a href="#why">Formål og retsgrundlag</a></li>
                        <li><a href="#see">Hvem har adgang</a></li>
                        <li><a href="#services">Eksterne tjenester</a></li>
                        <li><a href="#cookies">Cookies og lokal lagring</a></li>
                        <li><a href="#keep">Opbevaring og sletning</a></li>
                        <li><a href="#rights">Dine rettigheder</a></li>
                        <li><a href="#automated">Automatiske afgørelser</a></li>
                        <li><a href="#children">Børn og unge</a></li>
                        <li><a href="#security">Sikkerhed</a></li>
                        <li><a href="#changes">Ændringer</a></li>
                    </ol>
                </nav>

                <div class="legal-body">
                    <section id="who" aria-labelledby="privacy-who">
                        <h2 id="privacy-who">1. Dataansvarlig</h2>
                        <p>
                            HB Hub (hbhub.noahgajnielsen.dk) drives af Noah Gaj Nedergaard Nielsen, Danmark, som er dataansvarlig
                            for de oplysninger, der behandles på siden, jf. databeskyttelsesforordningen (GDPR).
                        </p>
                        <p>
                            Henvendelser om dine data, herunder anmodninger om indsigt, en kopi eller sletning, sendes til
                            <a href="mailto:admin@noahgajnielsen.dk">admin@noahgajnielsen.dk</a>. HB Hub har ingen
                            databeskyttelsesrådgiver (DPO), så du skriver direkte til den dataansvarlige.
                        </p>
                    </section>

                    <section id="what" aria-labelledby="privacy-what">
                        <h2 id="privacy-what">2. Hvilke oplysninger vi gemmer</h2>
                        <p>
                            De fleste oplysninger giver du os selv, eller også opstår de, når du bruger siden. Resten kommer fra
                            Discord, hvis du vælger at bruge det, og fra andre brugere, fx når de skriver om dig, giver dig et
                            kælenavn eller anmelder dig.
                        </p>
                        <p>
                            For at få en konto skal du vælge et brugernavn og en adgangskode og angive din klasse, eller at du ikke
                            går på HTX. Uden dem kan vi ikke oprette kontoen. Alt andet på din profil er frivilligt.
                        </p>

                        <h3>Konto og profil</h3>
                        <ul>
                            <li>Dit brugernavn og, hvis du tilføjer dem, profilbillede, bio, status (emoji, kort tekst og udløbstidspunkt), uddannelsesmærke og banner (to farver og en retning, et billede eller en GIF fra Giphy, som gemmes som GIF'ens id).</li>
                            <li>Om en side-admin har givet dig mærket Game tester, som vises på din profil. Side-admins kan fjerne det igen.</li>
                            <li>Din klasse: det år, du startede på HTX, og din studieretning, eller at du ikke går på HTX. Din årgang beregnes ud fra startåret. Går du på HTX, bliver du automatisk medlem af din klasses gruppechat.</li>
                            <li>Dine indstillinger, fx hvilke chats du har gjort lydløse, skjult eller blokeret, dine notifikationsvalg, om Casino og Spil er blokeret (af dig eller af en side-admin), og om dine spil tæller på ranglisterne, hvem der kan se din profil (Profile visibility), og hvor mange effekter spillene og casinoet viser (Effects).</li>
                            <li>Hvornår kontoen blev oprettet, hvornår du sidst var aktiv, og hvornår din profil sidst blev ændret.</li>
                            <li>
                                Kobler du en Discord-konto til: dens Discord-id og brugernavn. Brugernavnet vises i dine indstillinger
                                og på din profil (kun for brugere, der er logget ind), medmindre du slår det fra under Discord login i kortet Security. Det opdateres, hver
                                gang du logger ind med Discord, og hver nat. Vi gemmer ikke din e-mail, dine venner, servere eller
                                Discords adgangstoken, som kun bruges én gang og derefter annulleres. Fjerner du koblingen, slettes
                                oplysningerne straks.
                            </li>
                            <li>Opretter du dig med Discord, udfyldes formularen på forhånd med dit Discord-visningsnavn, -billede og -bio. Det, du beholder, gemmes som din almindelige HB Hub-profil og opdateres ikke fra Discord bagefter. Billedet hentes af HB Hubs server, ikke af din browser.</li>
                            <li>Et bannerbillede formindskes og konverteres til JPEG XL i din browser, før det sendes, så oplysninger som et fotos placering fjernes. Det gemmes som en fil på serveren, bruger en af dine billetter til vedhæftede filer og slettes, når du skifter det, fjerner det eller sletter din konto.</li>
                        </ul>

                        <h3>Login og sikkerhed</h3>
                        <ul>
                            <li>Din adgangskode, udelukkende som en envejs-hash. Ingen, heller ikke en admin, kan læse den.</li>
                            <li>Nulstiller en admin din adgangskode, gemmes tidspunktet, hvor du senest skal have valgt en ny (20 minutter efter). Adminen skriver ikke selv en adgangskode og kan heller ikke se den, du vælger. Tidspunktet slettes, når du har valgt en ny adgangskode eller logger ind på anden vis, eller hvis adminen annullerer nulstillingen.</li>
                            <li>Hemmeligheden bag dine totrinskoder, hvis du har slået totrinslogin til.</li>
                            <li>For hvert login: hvornår det startede, sidst blev brugt og udløber, samt et kort navn for browser og system (fx "Chrome on Windows"), udledt af din browsers user agent. Kun det korte navn gemmes. Du kan se og afslutte dine logins under Logged in devices på <a href="/settings#devices">indstillingssiden</a>.</li>
                            <li>Browsere, du har logget ind fra, genkendes ud fra en tilfældig token (vi gemmer kun en hash af den) sammen med antallet af forkerte adgangskodeforsøg.</li>
                            <li>På din konto: den IP-adresse, du oprettede dig fra, og den senest brugte. Der gemmes ingen historik over dine logins' IP-adresser. IP-adresser tælles desuden kortvarigt ved kontooprettelse for at forhindre masseoprettelse af konti.</li>
                            <li>Din IP-adresse gemmes også i <a href="#watchdog">fejlrapporter fra browseren</a> sammen med din browsers user agent, også når du ikke er logget ind. Rapporterne slettes efter 30 dage, og du kan slå dem fra med <strong>Error reports</strong>.</li>
                            <li>Mislykkede logins, om kontoen er låst eller udelukket (og om udelukkelsen kom fra en admin eller var automatisk), og om og siden hvornår kontoen er spøgelsesudelukket.</li>
                        </ul>

                        <h3 id="fingerprint">Browserfingeraftryk</h3>
                        <p>
                            Mens du er logget ind, beregner din browser omtrent én gang om dagen et fingeraftryk: en SHA-256-hash af
                            tekniske egenskaber som grafik- og lydgengivelse, grafikkort, installerede skrifttyper, skærm, tidszone,
                            sprog, platform, processorkerner og hukommelse. Kun hashen sendes og gemmes, sammen med det korte
                            browsernavn, din konto, og hvornår den først og sidst blev set. Fingeraftrykket bevares, selvom du rydder
                            cookies.
                        </p>
                        <p>
                            <strong>Fingeraftrykket bruges kun til at forhindre misbrug</strong>, og kun på disse to måder:
                        </p>
                        <ul>
                            <li>at vise side-admins, hvilke konti der bruges i samme browser, så udelukkede brugere ikke blot kan oprette en ny konto (se <a href="#see">Hvem har adgang</a>),</li>
                            <li>at forhindre, at nogen henter de daglige chips eller opgavernes chips flere gange med ekstra konti (se <a href="#why">afsnit 3</a>).</li>
                        </ul>
                        <p>
                            Det bruges aldrig til reklamer, statistik, analyseprofiler eller til at følge dig på andre hjemmesider,
                            og det deles ikke med nogen.
                        </p>
                        <p class="legal-note">
                            <strong>Du kan sige nej til fingeraftryk med Global Privacy Control (GPC).</strong> Slår du GPC til i
                            din browsers indstillinger eller med en udvidelse, beregnes og sendes der intet fingeraftryk, og
                            serveren kasserer alt, hvad den
                            alligevel måtte modtage fra en browser, der sender signalet. Du behøver ikke gøre andet, og siden virker
                            som normalt. Fingeraftryk, der blev gemt, før du slog det til, slettes 180 dage efter, de sidst blev set;
                            vil du have dem slettet med det samme, kan du skrive til os (se <a href="#rights">Dine rettigheder</a>).
                            Dine konti kan stadig kobles sammen via cookien hbHubDevice, som er nødvendig for sidens sikkerhed.
                            Opretter du din konto med GPC slået til, er <strong>Error reports</strong> og
                            <strong>Anonymous usage statistics</strong> desuden slået fra som standard (se <a href="#gpc">Fejlrapporter fra browseren</a>). Det ældre signal "Do Not Track"
                            respekteres på samme måde.
                        </p>

                        <h3>Bandlyste billeder</h3>
                        <p>
                            Når en konto udelukkes, eller en admin fjerner et billede, der bryder reglerne, kan en kopi af
                            profilbilledet eller bannerbilledet blive føjet til en liste over bandlyste billeder sammen med, hvilken
                            konto det kom fra, og hvilken admin der tilføjede det. Admins kan også selv tilføje billeder. Nye profil-
                            og bannerbilleder sammenlignes med listen ud fra filens hash og et visuelt fingeraftryk, så også
                            skalerede eller beskårne kopier genkendes. Til bannerbilleder sender din browser en lille PNG-kopi, der
                            kun bruges til sammenligningen og ikke gemmes. Ved et match udelukkes kontoen automatisk og beholder
                            billedet, så admins kan se årsagen. Vi gemmer kun fingeraftryk af bandlyste billeder.
                        </p>

                        <h3>Beskeder og chats</h3>
                        <ul>
                            <li>De beskeder, du sender, med tidspunkt, chat, eventuelt svar og eventuel GIF.</li>
                            <li>Vedhæftede filer (op til 10 pr. besked) med navn, størrelse, type, og hvornår de blev sendt og udløber. De gemmes som filer på serveren. Billeder og videoer konverteres i din browser (til JPEG XL og WebM), medmindre du vælger at beholde originalen, eller din browser ikke kan konvertere videoen; konverterede filer indeholder ikke oplysninger som optagelsessted. Andre filer komprimeres på serveren. Hvis en side-admin har ændret dit antal billetter til vedhæftede filer, gemmes det på din konto.</li>
                            <li>Reaktioner (emoji, besked og tidspunkt). En reaktion, du fjerner, slettes.</li>
                            <li>Fastgjorte beskeder: hvem der fastgjorde dem og hvornår, synligt for alle i chatten. Fastgørelse og løsning noteres med en besked i chatten. Når en besked løsnes, slettes oplysningen om, hvem der fastgjorde den.</li>
                            <li>Dine chats samt gruppenavne, -ikoner og -baggrunde.</li>
                            <li>Kælenavne: i en gruppe gemmes kælenavnet med personens medlemskab og vises for alle i gruppen. Ændringen noteres med en besked i chatten, og den, der får et kælenavn, får en notifikation (ikke fra lydløse grupper eller blokerede personer). Kælenavnet forsvinder, når det fjernes, eller personen forlader gruppen. I en privat chat er kælenavnet kun synligt for dig.</li>
                            <li>Mens du skriver, gemmes tidspunktet, så andre ser "... is typing". Selve teksten gemmes aldrig, og tidspunktet ryddes, når du sender, tømmer feltet eller holder op med at skrive. Det gemmes ikke, hvis du er spøgelsesudelukket eller gjort lydløs i chatten.</li>
                            <li>Slettede beskeder skjules for alle, men deres tekst bevares i 3 dage, så side-admins kan undersøge anmeldelser af misbrug. Derefter slettes teksten permanent; kun en note om, at der var en besked (afsender, tidspunkter og reaktioner), bliver tilbage. Vedhæftede filer i en slettet besked slettes permanent, inklusive deres navne.</li>
                            <li>Notifikationer: hvad der skete, hvem der gjorde det, og om du har set det. Fjerner en gruppeadmin en side-admin fra en gruppe, gemmer notifikationen side-adminens tidligere medlemskab (rolle, kælenavn, lydløs og læseposition), så det kan fortrydes; notifikationen slettes derefter.</li>
                            <li>Omtaler (@navn) i chats og i chatten i skak, Matador og UNO giver en notifikation om, hvem og hvor. Du får den ikke fra lydløse chats eller blokerede personer, og kun hvis du ikke har chatten eller spillet åbent; derfor gemmes, hvornår du sidst havde hver chat åben. Slettes beskeden, slettes notifikationerne også.</li>
                            <li>
                                Spøgelsesudelukkelse: en side-admin kan spøgelsesudelukke en konto, der bryder reglerne, uden at
                                kontoen får besked. Kontoens aktivitet i chats gemmes som normalt, men markeres, så kun kontoen selv og
                                side-admins kan se den. Personer, kontoen inviterer, ser ikke chatten, før en anden inviterer dem, eller
                                de selv starter en chat med kontoen. Profilen skjules også for søgemaskiner (se
                                <a href="#public-profile">Din offentlige profil</a>). Markeringerne bevares, hvis udelukkelsen ophæves. En ny konto (højst
                                3 dage gammel), der bruges i samme browser som en spøgelsesudelukket konto (cookien hbHubDevice), bliver
                                selv spøgelsesudelukket, og adminloggen viser, hvilken konto den hænger sammen med.
                            </li>
                        </ul>

                        <h3>Casino og spil</h3>
                        <ul>
                            <li>Din chipsaldo og alle ændringer af den (indsatser, gevinster, daglige chips og justeringer foretaget af en side-admin, med hvilken admin), samt hvornår du sidst hentede de daglige chips, hvor mange dage i træk, hvor meget din 3-timersbonus giver, og hvornår den næste kan hentes.</li>
                            <li>3-timersopgaverne: hvilke opgaver du har hentet chips for, i hvilken runde, hvor mange chips det gav, og hvornår. Hvor langt du er med en opgave, gemmes ikke; det tælles, når siden vises, ud fra det, der allerede er gemt om dig i runden (dine runder og spins i casinoet, dine afsluttede spil, og hvor mange beskeder, svar og reaktioner du har sendt i chatten og i hvor mange chats, aldrig deres indhold). Din stime (dage i træk, hvor du har hentet alle opgaverne i en runde) gemmes heller ikke, men tælles ud fra de hentede opgaver. Kun du ser dine opgaver og din stime.</li>
                            <li>Dine runder i casinospillene (bl.a. Blackjack, Baccarat, Roulette og Slots), som bruges til ranglisterne. Andre ser kun dine totaler: runder, sejre, nederlag, sejrsprocent, største gevinst, vundne og tabte chips samt din nuværende saldo. Casinoets forside viser toppen af ranglisten og antallet af aktive spillere uden navne.</li>
                            <li>
                                Ranglister: slår du <strong>Count my games on the leaderboards</strong> fra under Gambling and Games i
                                dine <a href="/settings#block">indstillinger</a>, gemmes det ved hvert nyt spil og hver ny runde (i
                                casinoet og i spillene), at det ikke tæller på ranglisterne, og så kommer det ikke med på dem. Spillet
                                gemmes stadig, som beskrevet her, til din egen statistik. De spil, du allerede har spillet, bliver
                                på ranglisterne. I Ore Mining Inc. og Growth out of hand er du ikke med på ranglisten, så længe indstillingen er slået fra.
                                Den er slået til som standard.
                            </li>
                            <li>Blackjack: ved et bord med andre ser alle ved bordet dit navn, dit profilbillede, dine kort og dine indsatser. Dine emotes (👏 😬 💀 🤑) og drikkepenge til dealeren vises for alle ved bordet med dit navn og beløbet. Bordet gemmer kun de seneste 12 emotes og drikkepenge, og hvor meget dealeren har fået i alt; det slettes, når bordet lukker. Drikkepenge står i din chiplog som enhver anden ændring af din saldo.</li>
                            <li>Roulette er ét fælles bord. Mens du har indsatser på bordet, kan alle med siden åben se dit navn, dit profilbillede, dine indsatser, og om du er klar. Efter spinnet vises dit resultat, indtil næste runde starter.</li>
                            <li>Skak og Matador: pladser, træk, gemte spil, resultater (at forlade et spil tæller som et nederlag) og spillets chat.</li>
                            <li>I Battleships gemmer vi bruger-id, brugernavn, plads, seneste aktivitet, spilkode, spiltype, tilskuervalg, skibsplaceringer, skud og resultat på serveren. Vi gemmer inviterede spilleres id i rummet, indtil nogen melder sig til eller rummet slettes. Den inviterede får en notifikation med værtens navn og et link til lobbyen. Modstanderen ser først et helt skib, når det er sunket. Vi sletter rummet, når sidste spiller forlader det, eller ved første lobbytjek uden en aktiv plads efter et døgn uden ændringer i spillet.</li>
                            <li>Værten i Battleships kan til enhver tid slå tilskuere fra. Når tilskuere er tilladt, kan andre med spilkoden og ved offentlige spil alle i lobbyen se spillernes navne, turen og registrerede træffere og forbiere. De får ikke skibsplaceringer eller sonartal. Vi gemmer ikke, hvem der ser med.</li>
                            <li>Har du ranglister slået til, gemmer vi for tællende Battleships-kampe dit bruger-id, spillets id, 2D eller 3D, sejr eller nederlag og antal skud ved en fuld kamp. Disse resultater gemmes, indtil kontoen slettes. Andre med en konto kan se dit navn, profilbillede og din samlede statistik på ranglisten.</li>
                            <li>UNO: din plads, dine kort, dine træk, invitationer og spillets chat. Kun du ser dine kort under spillet; ved spillets afslutning ser deltagerne de resterende kort. Spillet slettes, når alle har forladt det. Til ranglisten gemmes én linje pr. spil (resultat, point, resterende kort, antal spillere og tidspunkt); andre ser kun totaler.</li>
                            <li>Doodle Chain: din plads, og de tekster og tegninger, du afleverer (tegninger gemmes som stregerne, ikke som billeder), med hvem der lavede dem og hvornår. Under spillet ser kun den næste i kæden det, du har lavet; til sidst ser alle i spillet (og tilskuere, se nedenfor) hele kæderne med dit navn ved. De slettes, når værten starter et nyt spil, eller når alle har forladt spillet. Når et spil slutter, gemmes én linje pr. spiller (om du stadig var med til sidst, hvor mange tekster og tegninger du afleverede, antal spillere og tidspunkt), så side-admins kan se, hvor meget spillet bliver brugt; den slettes med din konto. Der er ingen rangliste.</li>
                            <li>Tilskuere i skak, Matador, UNO og Doodle Chain: værten kan slå tilskuere til og fra i spillets indstillinger (det er slået til i et nyt spil, indtil værten slår det fra, og gemmes sammen med spillet). Mens det er slået til, kan alle med spillets kode, og ved offentlige spil i gang alle fra spillets side, se spillet uden at spille med. De ser dit navn, dit profilbillede og det samme som de andre spillere ser af dig (fx dine træk, hvor mange kort du har, dine penge og ejendomme, og i Doodle Chain kæderne, når værten viser dem), men ikke dine kort på hånden, spillets chat eller det, du afleverer i Doodle Chain, før det bliver vist. Hvem der ser med, gemmes ikke, og spillerne får ikke at vide, hvem det er; der står kun i spillet, at tilskuere kan se med.</li>
                            <li>Wordle: dine gæt, resultat og tidspunkter for hver dag og hvert sprog. De udgør din statistik og din plads på ranglisten, hvor andre kun ser totaler, aldrig dine gæt. Det tilfældige ord gemmes separat, overskrives ved hvert nyt ord og vises ikke for andre.</li>
                            <li>Minesweeper: brætstørrelse, resultat, tid og tidspunkter for hvert spil, samt det mindste antal klik, brættet kunne vindes på, for at opdage sejre, der er for hurtige til et menneske. Spil, hvor et klik kom fra kode i stedet for fra dig, stoppes. Mens et spil er i gang, gemmes også åbnede felter og minernes placering; det slettes, når spillet slutter. Dine flag bliver i din browser.</li>
                            <li>Sudoku: niveau, resultat (med eller uden hints, eller for hurtigt til at tælle), antal hints, tid, pausetid og tidspunkter. Mens et spil er i gang, gemmes også opgaven og løsningen; de slettes, når spillet slutter. Dine tal og noter bliver i din browser, indtil brættet er udfyldt.</li>
                            <li>Color Connect: niveau, resultat (med eller uden hints, eller for hurtigt til at tælle), antal hints, tid, pausetid og tidspunkter. Mens et spil er i gang, gemmes også opgaven og de streger, den blev lavet ud fra (til hints); de slettes, når spillet slutter. Dine streger bliver i din browser, indtil brættet er løst, eller du beder om et hint. Andre ser kun dine totaler på ranglisten.</li>
                            <li>Snake: fart, resultat (talt med eller stoppet af anticheat, og hvorfor), æbler spist, antal skridt og pauser, spilletid, pausetid og tidspunkter. Mens du spiller, sender siden dine sving og antal skridt til serveren, som spiller med på sin egen kopi af brættet for at kontrollere scoren og tiden; mens et spil er i gang, gemmes også slangens placering og en tilfældig nøgle til æblerne, som slettes, når spillet slutter. Et tastetryk eller swipe, der kom fra kode i stedet for fra dig, stopper spillet fra at tælle. Andre ser kun dine totaler på ranglisten.</li>
                            <li>Tetris: mode (fra de gamle modes Rush og Sprint), resultat (talt med eller stoppet af anticheat, og hvorfor), point, linjer, antal brikker, spillets tid, antal pauser, spilletid, pausetid og tidspunkter. Mens du spiller, sender siden dine tastetryk og hvor langt spillet er nået til serveren, som spiller med på sin egen kopi af brønden for at kontrollere point, linjer og tid; mens et spil er i gang, gemmes også serverens kopi af brønden og en tilfældig nøgle til brikkerne, som slettes, når spillet slutter. Et tastetryk eller tryk på en knap, der kom fra kode i stedet for fra dig, stopper spillet fra at tælle. Andre ser kun dine totaler på ranglisten.</li>
                            <li>Slope: scoren i hvert spil, resultat (talt med eller kom ind for hurtigt), hvor lang tid der gik, fra siden blev åbnet eller det forrige spil sluttede, til scoren kom ind, og tidspunkter. Spillet er Slopes eget, som HB Hub ikke kan ændre, så når kuglen dør, læser siden scoren fra spillets gemte data i din browser og sender den til serveren. Serveren kan ikke kontrollere scoren, men en score, der kommer ind hurtigere, end spillet kan spilles, tæller kun som spillet. Andre ser kun dine totaler på ranglisten.</li>
                            <li>Pengeby: din figur i spillet, så du kan fortsætte på enhver computer. Det er navnet, du giver den, hvordan den ser ud, dit hus og hvor tingene står i det, dine mønter, de ting, du har købt, og din ønskeliste, hvor langt du er nået i byen og de navne, du giver familien i familiespillet, samt hvornår den først og sidst blev gemt. Spillet sender den til serveren, hver gang noget ændrer sig. Der er ingen rangliste, og andre brugere ser den ikke. Der er kun én figur pr. konto: laver du en ny, erstatter den den gamle, når den er færdig.</li>
                            <li>
                                Ore Mining Inc.: dit gemte spil, dvs. din fremgang (ressourcer, bygninger, opgraderinger, færdigheder,
                                præstationer, klik, Star Shards og køb i Shard Shop, valgte skins og effekter, Starbound Shifts og
                                Anomalies, inklusive gemte Anomalies, niveauer og bedste tider (for hvert niveau), hvor mange kometer der er gået siden den sidste
                                Diamond Comet, og Milky Way: hvor dybt du har gravet på hver planet, dine borehuller, din Geology, Selenology og Areology, dine bor,
                                deres færdighedstræer og evner og dine elektroner, og Big Bounces: hvor mange, hvornår du sidst lavede en, og din hurtigste; et
                                spil fra før 16. december 2026 kan også have dine gamle Bounce Points, Bounce-knuder og Deep Memory-niveau, som ikke bruges længere), hvornår du
                                startede og sidst gemte, antallet af
                                nylige gemninger (for at forhindre overbelastning), og et tilfældigt id for fanen. Hvert 30. sekund sender
                                spillet dine handlinger siden sidste gemning, så serveren kan kontrollere dem; kun resultatet gemmes.
                                Åbner du spillet på en af vores testsider (dev.noahgajnielsen.dk og dev2.noahgajnielsen.dk), gemmes en kopi af dit spil for sig, kopieret
                                fra dit rigtige spil første gang, så testsiderne aldrig ændrer dit rigtige spil. Testsiderne deler kopien, som er med på
                                deres rangliste og slettes sammen med din konto.
                                Spillet registrerer i din browser, hvordan du klikker, for at opdage autoklikkere, men sender kun, om et
                                klik lignede en autoklikker, og det gemmes ikke. Ranglisten viser kun totaler, og fanen Rising viser kun
                                spillere, der ikke har lært hele færdighedstræet. Har du lavet Big Bounces, vises antallet ved dit navn
                                på ranglisten, og fanen Big Bounces viser antallet, din hurtigste Big Bounce og din Strange Matter; fra
                                5 får du titlen Perpetual Bouncer på ranglisten.
                            </li>
                            <li>
                                Growth out of hand: dit gemte spil, dvs. om du spiller historien eller Free play, dine mønter, hvor mange du har tjent for nylig (det afgør, hvad en guldplante giver), hvilket kapitel du er nået til, hvor meget af kapitlets opgaver du havde lavet, da det begyndte, hvad gårdens ejer, Niels, har fortalt dig og givet dig af værktøj og andet, hvad du har låst op, og hvor lang spilletid der var gået, da du gjorde det, hvor mange af hver afgrøde du har høstet, dine frø, de gener, du har forsket i, og de sorter, du har lavet i spillets DNA Lab, og hvornår forskningen og sorterne er færdige, din gødning, din mark og det, der gror på den, dine droner (hvad hver af dem har lavet, dens opgraderinger og udseende, hvad du har betalt for den, og hvornår du købte den) og hvor mange du har købt, din plan for dem (hvad de skal så og gøde med, og hvor de ikke må arbejde), hvilke farver og hatte du har købt til din android, og hvilke den har på, om dens lys er tændt, og hvilket udstyr du har taget af den, hvilke klistermærker du har i spillets samlebog, dine indstillinger til Auto Trader og hvad den har solgt og købt, hvad din mølle, din presse og dit køkken laver og har i kø, de varer, du har i dit spisekammer, hvor mange du har lavet og solgt af dem, og hvad de sælger for, hvor meget du har valgt at gemme af hver afgrøde og vare, de kontrakter, du kan vælge imellem, den, du har taget, og hvad du har leveret til den, hvor mange kontrakter du har gennemført, brudt og ikke nået, og hvad du har fået og betalt i bøder for dem, dit omdømme hos hver fabrik, de hasteopgaver, en af spillets andre gårde har bedt dig om, hvilke af dem du har løst, og hvor mange du har løst i alt og fået for dem, hvilke af spillets andre gårde du har købt, hvad du betalte for dem, hvad de har givet dig i kommission, og hvordan du har valgt, at de skal drives (de afgrøder, de skal dyrke eller holde sig fra, de drivhuse og droner, du har købt til dem, deres laveste pris, og hvad der ligger i deres siloer), din silo og dit
                                marked (hvad spillets computerstyrede gårde sælger, og hvad fabrikkerne har på lager, mangler og betaler, og hvad hver afgrøde har solgt for de sidste 2 timer), hvad
                                du har købt, antal høstede planter, guldplanter og kæmper, hvor mange krager og muldvarper du og dine droner har jaget væk, og hvor mange planter de har taget, hvor mange af dine felter der er blevet syge, hvor langt du er nået i kampen mod rankerne i kapitel 9 (hvilken af dine sorter der er sluppet ud, hvor rankerne, rødderne og dine hegn er, hvor mange ranker der er fjernet, hvor mange rødder du har trukket op, hvilke rødder der vokser tilbage, hvor mange fibre du har, hvor mange sider om udbruddet du har fundet, og hvornår du vandt), hvor dine drivhuse, solpaneler og vindmøller står, hvilke drivhuse du har tændt, hvor meget strøm du har lavet og har i batterierne, og hvornår den sidst ikke slog til, hvor længe du har spillet, og hvor lang spilletid der
                                var gået ved hvert køb (så vi kan se, om spillet har den rette fart), hvornår du startede og sidst gemte,
                                antallet af nylige gemninger (for at forhindre overbelastning) og et tilfældigt id for fanen. Mens du
                                spiller, sendes dine handlinger og deres tidspunkter hvert 30. sekund, og når siden skjules eller lukkes,
                                så serveren kan kontrollere dem; kun resultatet gemmes. Ranglisten viser dit navn og profilbillede, hvor mange gårde du har, også dem på dine gemte pladser,
                                og for dem alle tilsammen, hvor mange mønter de har tjent i alt, det højeste kapitel, du er nået til, og antallet af høster. Ellers ser andre brugere ikke
                                dit spil, bortset fra din androids hat og maling, når du skriver i spillets chat eller laver et byttetilbud, og det, du tilbyder. Har du lavet eller testet spillet og står under Credits på dets startskærm, vises din android også dér, med den hat og maling, den har på nu, og det navn, du er krediteret med. På vores testsider (dev.noahgajnielsen.dk og dev2.noahgajnielsen.dk) har du et spil for sig,
                                som de deler, og som aldrig ændrer dit rigtige spil. Begge slettes sammen med din konto.
                            </li>
                            <li>
                                Chatten i Growth out of hand er fælles for alle, der spiller, også på vores testsider: dine beskeder, og
                                hvornår du skrev dem. Alle med adgang til spillet kan læse dem og se dit navn, undtagen personer, der har
                                blokeret dig. Ved dine beskeder vises også din android, som den ser ud nu i dit spil: dens hat og maling. Det gemmes
                                ikke med beskeden, men hentes fra dit gemte spil, når chatten vises. Skriver du, mens din konto er
                                spøgelsesudelukket, gemmes det med beskeden, og kun du ser den i chatten. En
                                besked slettes efter 30 dage, eller når du eller en side-admin sletter den, og så er den væk med det
                                samme, også for side-admins. Sletter en side-admin din besked, noteres det i adminloggen uden beskedens tekst.
                                Skriver nogen @ i chatten, foreslås navnene på alle, der har et spil i Growth out of hand, så andre spillere
                                kan se, at du har et, også hvis du aldrig har skrevet i chatten. Dit navn foreslås ikke for personer, der har blokeret
                                dig, eller hvis din konto er udelukket. Omtaler (@navn) lyser op i chatten, og knappen til chatten viser et @, når
                                du er nævnt i en ny besked, men de giver ingen notifikation. Vi gemmer nummeret på den nyeste besked, du har læst (eller
                                den nyeste, der var, da du åbnede spillet første gang), så knappen kan vise, hvor mange ulæste der er, i alle dine browsere. Det
                                er kun ét nummer uden tidspunkt, andre brugere kan ikke se det, og det slettes, når din konto slettes, eller en side-admin nulstiller dit spil.
                            </li>
                            <li>
                                Gemte pladser i Growth out of hand (Save i spillets menu): op til 5 kopier af dit spil, og hvornår de blev
                                gemt. Du laver dem selv, og den plads, du sidst har gemt på eller hentet fra, opdateres derefter automatisk cirka hvert minut, mens du
                                spiller, og når du henter et andet spil eller starter et nyt. Dit spil husker, hvilken plads det er. En kopi har det samme i sig som dit gemte spil ovenfor og det, du havde i dine byttetilbud. Andre brugere kan ikke
                                se dem, men gården i den tæller med i dine tal på ranglisten. En kopi bliver liggende, til noget andet gemmes på pladsen, dit spil nulstilles, eller din konto slettes. Henter du en
                                kopi eller starter et nyt spil, erstattes dit nuværende spil, og dine byttetilbud slettes. Vores testsider har deres egne pladser.
                            </li>
                            <li>
                                Din samlede samling i Growth out of hand (Global Collection på spillets startskærm): hvilke klistermærker du har
                                haft i samlebogen på alle dine gårde tilsammen, hvilke dele af bogen du kender til, og om du har låst Free play op ved at gennemføre kapitel 10. Den laves ud fra dit gemte spil og dine gemte pladser og
                                opdateres, når dit spil gemmes. Der bliver kun lagt til den, så den bliver liggende, når du starter et nyt spil, henter et andet eller gemmer oven i
                                en plads, indtil dit spil nulstilles af en side-admin, eller din konto slettes. Andre brugere kan ikke se den. Vores testsider har deres egen samling.
                            </li>
                            <li>
                                Byttetilbud i Growth out of hand (Trade i spillets chat): hvad du giver, hvad du vil have for det, mønterne, der
                                udligner forskellen, hvem tilbuddet er til, hvis det kun er til én, hvornår du lavede det, og hvem der tog
                                det og hvornår. Et tilbud til alle kan ses af alle med adgang til spillet, og et tilbud til én kun af den
                                spiller, begge med dit navn og din androids hat og maling. Personer, der har blokeret dig, ser ikke dine
                                tilbud, og det gør andre heller ikke, hvis din konto er udelukket eller spøgelsesudelukket. Når nogen tager dit tilbud, får du deres navn at
                                vide. Laver du et tilbud, kan du vælge mellem navnene på alle, der har et spil dér, så andre kan se, at du har et. Et
                                tilbud kan tages i 48 timer. Det slettes, når du tager det ned, eller når dit spil har fået det, du skal
                                have, dvs. næste gang dit spil gemmes, efter at tilbuddet er taget eller udløbet, eller når du starter et nyt spil eller henter et fra en plads. Åbner du ikke spillet igen, bliver det altså liggende,
                                til din konto slettes eller dit spil nulstilles. Der gemmes ingen historik over dine handler.
                            </li>
                            <li><strong>Synligt for alle med en konto:</strong> det højeste niveau, du har gennemført, din bedste tid på det og antal gennemførelser i Ore Mining Inc.s Anomalies (også de ugentlige) og de titler, de giver på ranglisten. Når Starforges Cooling Fins er bygget, vises dine top 3-placeringer i ugentlige Anomalies som medaljer på din profil, og fra niveau 2 viser din profil dit højeste Anomaly-niveau. Er din profil offentlig, kan medaljerne og niveauet på den også ses uden en konto.</li>
                            <li><strong>Synligt for alle med en konto:</strong> de Starbound Parts, du bidrager med til Project Starbound: antal, kilde (malm, Strange Matter, et Shift eller en Anomaly og din tid), hvilket byggeri og trin, og hvornår. Dit navn og dine bidrag vises i listen over seneste bidrag, top 10, ranglistens Project Starbound-faner og, når Starforges Alloy Bins er bygget, i Hall of Engines (top 3 pr. færdigt byggeri). Bidrag kan give mærker på din profil, som også kan ses uden en konto, hvis profilen er offentlig. Byggeriernes låse tæller antallet af forskellige spillere uden at vise, hvem de er. Når et trin bliver færdigt, får alle, der har lavet et Warp Jump, en notifikation, der ikke nævner, hvem der hjalp.</li>
                            <li>
                                Nedbrudsrapporter fra Ore Mining Inc., kun hvis du accepterer. Mens spillet er åbent, fører det en log i
                                din browser over bl.a. gemninger, fejl, langsomme perioder, aktiv visning, aktive automatiseringer,
                                hukommelsesforbrug, billedhastighed og kørselstider. Fryser spillet eller lukkes det uden at gemme,
                                spørger det næste gang, om en rapport må sendes, også hvis du har slået <strong>Error reports</strong>
                                fra (spørgsmålet gør opmærksom på det). Du kan se hele rapporten, før du svarer. Siger du ja, gemmes den
                                med din konto, tidspunktet, din browsers user agent, loggen, dit gemte spil på det tidspunkt,
                                skærmstørrelse, antal processorkerner, afrundet hukommelse og grafikkortets navn, som browseren oplyser
                                det. Flere nedbrud samles i én rapport (op til 4 tidligere). Siger du nej, sendes intet, og loggen slettes.
                                Side-admins kan markere en rapport som set, hvilket gemmer hvem og hvornår.
                            </li>
                            <li>Nedbrudsbeskeder fra browseren: er du logget ind, har du ikke slået <strong>Error reports</strong> fra under dine <a href="/settings#improve">indstillinger</a>, og understøtter din browser det (Chrome og visse andre), beder spillet browseren om automatisk at give besked, hvis fanen går ned. Beskeden er ikke knyttet til dig: vi gemmer kun årsagen, tidspunktet og browserens user agent, ikke din konto, IP-adresse eller dit spil, og en medsendt login-cookie læses ikke. Kun side-admins kan se beskederne.</li>
                        </ul>
                        <p>
                            Chips er virtuelle. HB Hub beder aldrig om og gemmer aldrig
                            betalingsoplysninger. Chips er gratis og kan ikke købes.
                        </p>

                        <h3>Spil uden en konto</h3>
                        <p>
                            De gratis spil på <a href="/play">/play</a> (Wordle, Ore Mining Inc., Minesweeper, Sudoku, Snake, Tetris samt Blackjack,
                            Baccarat, Roulette og Slots med legechips) kan spilles uden en konto. Der gemmes da intet om dig eller
                            dit spil på serveren, bortset fra fejlrapporter fra browseren (se
                            <a href="#watchdog">Fejlrapporter fra browseren</a>). Wordle og Ore Mining Inc. gemmes i stedet
                            krypteret i din browser og sendes med hvert træk, så serveren kan kontrollere det. Sudoku, Snake og Tetris
                            spilles udelukkende i din browser, mens Minesweeper og casinospillene kun findes på den åbne side og starter
                            forfra, når den genindlæses. De gratis spil sætter ingen cookies (de tjekker kun, om cookien hbHubDevice
                            findes) og har ingen ranglister, statistik eller nedbrudsrapporter.
                        </p>
                        <p>
                            Logger du ind eller opretter dig fra et gratis spil, overføres dagens Wordle-spil og dit Ore Mining
                            Inc.-spil til din konto, men kun hvis kontoen ikke allerede har dem. Legechips overføres aldrig.
                        </p>

                        <h3>Feedback og meddelelser</h3>
                        <p>
                            Feedback, du sender via Feedback-knappen, gemmes med din konto, tidspunktet, den side, du var på (kun
                            stien, fx <code>/chat/</code>), og om den kom fra en af vores testsider (og hvilken). Side-admins kan lægge den i
                            mapper, de selv opretter, og markere den som set, i gang (med hvilken side-admin der arbejder på den) eller
                            færdig, hvilket gemmer hvem og hvornår, og eventuelt svare. Svaret sendes til dig som en notifikation
                            fra "An admin" og gemmes i notifikationen og i adminloggen.
                        </p>
                        <p>
                            Side-admins kan sende meddelelser til alle aktive konti som en notifikation. Meddelelsen gemmes med
                            afsender, tidspunkt, antal modtagere og antal, der har set den (ikke hvem). Trækkes den tilbage, slettes
                            den sammen med alle notifikationer om den.
                        </p>

                        <h3 id="watchdog">Fejlrapporter fra browseren</h3>
                        <p>
                            Alle sider registrerer fejl i din browser og sender kort efter en rapport til HB Hubs egen server, så
                            fejl kan findes og rettes. Det sker også, når du ikke er logget ind. Der registreres fejlsvar fra
                            serveren (fx 404 eller 508 ved overbelastning), forespørgsler uden svar, filer der ikke kan indlæses,
                            JavaScript-fejl og blokeringer fra sidens sikkerhedsregler (Content-Security-Policy). Fejl fra
                            browserudvidelser og afbrudte forespørgsler tælles ikke med.
                        </p>
                        <p>
                            En rapport indeholder antal fejl, tidspunkter, den side du var på, og for hver fejl dens type, antal,
                            adresse (uden forespørgselsdelen efter <code>?</code>), statuskode og, for JavaScript-fejl og
                            blokeringer, fejlbeskeden (højst 300 tegn) og kodelinjen. Blokerer sikkerhedsreglerne kode eller
                            styling, som noget andet har lagt ind på siden (typisk en browserudvidelse), gemmes også de første
                            40 tegn af den, som browseren sender med. Derudover gemmes din konto (hvis du er logget
                            ind), din IP-adresse, din browsers user agent, og om rapporten kom fra en af vores testsider (og hvilken). Kun side-admins
                            kan se rapporterne, og de kan markere en rapport som set, hvilket gemmer hvem og hvornår.
                        </p>
                        <p>
                            Er du logget ind, kan du slå dette fra med <strong>Error reports</strong> under dine
                            <a href="/settings#improve">indstillinger</a>. Indstillingen er slået til som standard, undtagen hvis du
                            opretter din konto med GPC slået til (se nedenfor). Når indstillingen er slået fra, sendes
                            ingen fejlrapporter, ventende rapporter kasseres, og Ore Mining Inc.
                            beder ikke browseren om nedbrudsbeskeder. Optællingen af dine sidevisninger har sin egen indstilling,
                            <strong>Anonymous usage statistics</strong> (se <a href="#page-views">Sidevisninger</a>), men den kan
                            kun være slået til, når <strong>Error reports</strong> også er, så slår du fejlrapporter fra, tælles dine
                            sidevisninger heller ikke. Spillets egne nedbrudsrapporter spørger stadig først, men et
                            ja gælder kun den ene rapport; indstillingen forbliver slået fra.
                        </p>
                        <p class="legal-note" id="gpc">
                            <strong>Med Global Privacy Control (GPC) er fejlrapporter og optælling af sidevisninger slået fra som standard.</strong> Har
                            du slået GPC (eller det ældre "Do Not Track") til i din browser, når du opretter din konto, oprettes kontoen med
                            <strong>Error reports</strong> og <strong>Anonymous usage statistics</strong> slået fra fra starten, og du får en
                            notifikation om det. Der sendes da ingen fejlrapporter,
                            og dine sidevisninger tælles ikke, uden at du skal gøre noget. Du kan selv slå indstillingerne til igen
                            under dine <a href="/settings#improve">indstillinger</a>. Signalet tjekkes kun, når kontoen oprettes:
                            slår du GPC til senere, ændres indstillingerne ikke, men du kan altid selv slå dem fra. Uanset
                            hvornår du slår GPC til, beregnes der intet browserfingeraftryk (se
                            <a href="#fingerprint">Browserfingeraftryk</a>).
                        </p>

                        <h3 id="page-views">Sidevisninger</h3>
                        <p>
                            Vi tæller, hvor mange gange hver side åbnes pr. dag, så vi kan se, hvilke sider der bruges mest. Vi
                            gemmer kun datoen, sidens sti (uden forespørgselsdelen), antal visninger, og hvor mange af dem der var
                            uden login; aldrig hvem, IP-adresse, browser eller andet, der kan knyttes til en person. Søgemaskiner og
                            andre robotter tælles ikke med, og har du slået <strong>Anonymous usage statistics</strong> eller
                            <strong>Error reports</strong> fra under dine <a href="/settings#improve">indstillinger</a>, tælles dine
                            visninger ikke (statistikken kan kun være slået til sammen med fejlrapporterne).
                        </p>
                        <p>
                            Åbner du en side fra et link, tæller vi også visningen pr. kilde. Kilden er <code>utm_source</code> i
                            adressen, hvis den har en (fx <code>?utm_source=instagram</code>, som fortæller, hvor linket er delt), og
                            ellers domænet på den anden hjemmeside, linket var på (fx <code>discord.com</code>), som din browser selv
                            sender med. Vi gemmer kun domænet, aldrig resten af adressen. Links mellem HB Hubs egne sider tælles ikke
                            som en kilde. Vi gemmer datoen, kilden, sidens sti, antal visninger, og hvor mange af dem der var uden
                            login. Heller ikke her gemmes hvem, IP-adresse eller browser. Side-admins kan se tallene i adminpanelet.
                        </p>

                        <h3 id="admin-log">Adminlog</h3>
                        <p>
                            Alt, hvad en side-admin gør i adminpanelet, registreres i en adminlog: hvilken admin, hvornår, hvad og
                            hvilken konto eller chat det vedrørte. Det gælder også, når en admin blot åbner en konto eller en chat
                            eller downloader data. Loggen kan indeholde få detaljer (fx antal tilføjede chips eller hvilken besked
                            der blev slettet) og adminens begrundelse, men aldrig adgangskoder, navne eller beskedindhold. Automatiske
                            udelukkelser for bandlyste billeder og ændringer af din status eller dine billeder registreres også, dog
                            ikke statussens tekst.
                        </p>
                        <p>
                            Du kan få vist adminloggens poster, der vedrører dig, ved at skrive til
                            <a href="mailto:admin@noahgajnielsen.dk">admin@noahgajnielsen.dk</a>. For at beskytte admins mod
                            chikane eller gengældelse for en udelukkelse eller anden moderation kan posterne udleveres
                            anonymiseret, så det ikke fremgår, hvilken admin der gjorde hvad. Du får stadig at vide, hvad der
                            blev gjort, hvornår og hvad det vedrørte. Kun i yderste tilfælde, hvor det ikke er nok at
                            anonymisere, fx hvis der er konkret mistanke om, at oplysningerne vil blive misbrugt, kan en
                            anmodning afvises helt eller delvist, i det omfang databeskyttelsesreglerne tillader det (GDPR
                            art. 15, stk. 4, og databeskyttelseslovens § 22). Afviser vi en anmodning, får du at vide hvorfor,
                            og du kan klage til Datatilsynet (se <a href="#rights">Dine rettigheder</a>).
                        </p>

                        <h3>Hvad vi ikke gemmer</h3>
                        <p>
                            Vi gemmer ingen e-mailadresse, intet telefonnummer, ingen adresse eller fødselsdato. Vi opbygger ingen
                            analyseprofiler, bruger ingen reklame-id'er og registrerer ikke, hvilke sider du besøger, ud over det,
                            der er beskrevet ovenfor (siden i feedback, nedbrudsrapporter og fejlrapporter, samt anonyme
                            sidevisningstal).
                        </p>
                        <p>
                            Vi beder heller ikke om følsomme oplysninger, fx om helbred, religion, politisk holdning eller seksuel
                            orientering. Skriver du selv den slags i din profil eller en besked, gemmes det som resten af teksten og
                            kan ses af de samme personer, så overvej, om du vil dele det.
                        </p>
                    </section>

                    <section id="why" aria-labelledby="privacy-why">
                        <h2 id="privacy-why">3. Formål og retsgrundlag</h2>
                        <p>
                            Her står, hvad vi bruger oplysningerne til, og hvilket retsgrundlag i GDPR vi har for det. Hvor længe de
                            gemmes, står i <a href="#keep">afsnit 7</a>.
                        </p>
                        <h3>For at levere den tjeneste, du har tilmeldt dig (art. 6, stk. 1, litra b)</h3>
                        <ul>
                            <li><strong>Konto og login</strong>: dit navn, din adgangskode, din klasse, dine indstillinger og dine logins, så du kan logge ind og bruge siden. Bruger du Discord til det, gælder det også oplysningerne derfra.</li>
                            <li><strong>Profil og chat</strong>: din profil, dine beskeder, filer, reaktioner og notifikationer, så du kan skrive med andre.</li>
                            <li><strong>Casino og spil</strong>: din chipsaldo, dine gemte spil og dine resultater, så du kan spille videre og se din statistik.</li>
                        </ul>
                        <h3>Ud fra en legitim interesse (art. 6, stk. 1, litra f)</h3>
                        <ul>
                            <li><strong>Sikkerhed</strong>: IP-adresser, mislykkede logins, enhedscookien og browserfingeraftryk forhindrer kontoovertagelse, masseoprettelse af konti og omgåelse af udelukkelser. De samme koblinger sikrer, at de daglige chips og 3-timersopgavernes chips gives én gang per person: når én af dine konti har hentet dem, får dine øvrige konti kun 20 % den dag (for en opgave: i den runde). Det beregnes, når du henter dem, og der gemmes intet nyt om det. Listen over bandlyste billeder forhindrer udelukkede brugere i at vende tilbage med samme profil. Browserfingeraftryk bruges kun til disse formål og kan fravælges med Global Privacy Control (se <a href="#fingerprint">Browserfingeraftryk</a>). Vores interesse er at beskytte brugerne og siden mod misbrug.</li>
                            <li><strong>Offentlige profiler</strong>: din profil kan som standard ses uden en konto og findes via søgemaskiner, så andre kan finde dig og HB Hub. Det kan du til enhver tid slå fra (se <a href="#public-profile">Din offentlige profil</a>).</li>
                            <li><strong>Et trygt fællesskab</strong>: beskeder, udelukkelser og adminloggen, så admins kan gribe ind over for mobning og misbrug, og så det kan kontrolleres, hvad admins gør. Vores interesse er, at det er trygt at være her.</li>
                            <li><strong>Fair spil og ranglister</strong>: resultater, spilletid og de handlinger, spillene sender til kontrol, så snyd ikke tæller, og ranglisterne passer. Du kan selv vælge ranglisterne fra i dine <a href="/settings#block">indstillinger</a>.</li>
                            <li><strong>Forbedring af siden</strong>: feedback, fejlrapporter og sidevisningstal bruges til at finde fejl, forstå overbelastning og prioritere udviklingen. Fejlrapporter og optælling af dine sidevisninger kan du slå fra i dine <a href="/settings#improve">indstillinger</a>.</li>
                        </ul>
                        <p>
                            Du kan spørge os, hvordan vi har afvejet interessen mod hensynet til dig, og du kan gøre indsigelse (se
                            <a href="#rights">Dine rettigheder</a>).
                        </p>
                        <h3>Med dit samtykke (art. 6, stk. 1, litra a)</h3>
                        <ul>
                            <li><strong>Nedbrudsrapporter fra Ore Mining Inc.</strong> sendes kun, hvis du siger ja til den enkelte rapport. Fortryder du, kan du skrive til os og få den slettet.</li>
                            <li><strong>Browsernotifikationer</strong> vises kun, hvis du selv tillader dem i din browser og slår dem til i dine indstillinger. Du kan slå dem fra igen begge steder.</li>
                        </ul>
                        <p>
                            At du trækker et samtykke tilbage, ændrer ikke på, at det, der skete før, var lovligt.
                        </p>
                    </section>

                    <section id="see" aria-labelledby="privacy-see">
                        <h2 id="privacy-see">4. Hvem har adgang</h2>
                        <ul>
                            <li><strong>Alle på internettet</strong>, også uden en konto, kan som standard se en del af din profil, og den kan findes via søgemaskiner. Se <a href="#public-profile">Din offentlige profil</a> om, hvad de ser, og hvordan du slår det fra.</li>
                            <li><strong>Alle med en konto</strong> kan se hele din profil: navn, profilbillede, banner, bio, status, klasse (fx "2.X", "Graduate (X)" eller "Not HTX"), uddannelsesmærke, om du er side-admin eller har mærket Game tester, dit Discord-brugernavn (medmindre du har slået det fra), hvornår du sidst var online og blev medlem, dine placeringer på ranglisterne samt dine bidrag, tider, medaljer, titler og mærker i Ore Mining Inc. Spillere uden konto kan se Project Starbounds fremgang, men ikke hvem der har bidraget.</li>
                            <li><strong>Din klasses gruppechat</strong> (alle, der startede på HTX samme år på samme studieretning) kan se, at du er medlem, og de beskeder, du sender dér. Du tilføjes automatisk ved oprettelse og klasseskift og fjernes fra din tidligere klasses chat. Chatten har ingen gruppeadmins, så kun side-admins kan fjerne medlemmer eller slette beskeder.</li>
                            <li><strong>Deltagere i en chat</strong> kan se chattens beskeder og reaktioner og åbne dens vedhæftede filer, bortset fra indhold fra spøgelsesudelukkede konti. Gruppeejere og -admins kan slette beskeder og fjerne medlemmer. Fjerner de en side-admin, kan side-adminen fortryde det via sin notifikation, hvorefter beskeden om det i chatten slettes.</li>
                            <li><strong>Medspillere</strong> kan se dine træk og spillets chat.</li>
                            <li><strong>Alle, der har adgang til Growth out of hand</strong>, kan læse det, du skriver i spillets fælles chat, med dit navn og din androids hat og maling, i op til 30 dage, se dit navn på listerne over spillere, der kan nævnes med @ og få et byttetilbud, se de byttetilbud, du laver til alle, i op til 48 timer, og se dine tal på spillets rangliste (mønter tjent i alt, antal gårde, højeste kapitel og antal høster på alle dine gårde tilsammen), medmindre du har slået ranglisterne fra. Er du krediteret for at have lavet eller testet spillet, kan de også se det navn, du er krediteret med, og din androids hat og maling under Credits.</li>
                            <li>
                                <strong>Side-admins</strong> kan i adminpanelet se alle oplysninger om en konto, herunder beskeder i
                                alle chats (også slettede beskeder i 3 dage), IP-adresser, logins, bandlyste billeder, feedback, nedbrudsrapporter,
                                fejlrapporter og sidevisningstal. De kan også se, om du har slået <strong>Error reports</strong>
                                og <strong>Anonymous usage statistics</strong> til, og hvor stor en andel af alle konti der har det. Adminpanelet viser oplysninger om dine vedhæftede filer (navn,
                                størrelse, chat og billetter) og dit bannerbillede, men åbner ikke filerne, selvom sidens ejer har
                                adgang til dem på serveren. Side-admins kan slette dine vedhæftede filer og ændre dit antal billetter.
                                De kan se, hvilke konti der er brugt i samme browser (ud fra cookien hbHubDevice eller
                                browserfingeraftrykket, aldrig ud fra IP-adressen), og håndtere sådanne konti samlet, fx ved at udelukke
                                dem på én gang. Et fingeraftryk, der deles af mere end 4 konti (fx ens skolecomputere), bruges ikke til
                                at koble konti sammen, og admins kontrollerer først, at der ikke blot er tale om en delt computer.
                                Side-admins kan aldrig se din adgangskode eller totrinshemmelighed. Alt, hvad de gør i adminpanelet,
                                registreres i adminloggen, som kun side-admins kan læse, og som ingen kan ændre eller slette. Du kan
                                dog anmode om at se de poster, der vedrører dig (se <a href="#admin-log">Adminlog</a>).
                            </li>
                        </ul>
                        <h3 id="public-profile">Din offentlige profil</h3>
                        <p>
                            Uden en konto kan man se dit navn, profilbillede, banner, din bio og status, dit uddannelsesmærke, mærkerne
                            Site admin og Game tester, dine mærker, medaljer og dit Anomaly-niveau fra Ore Mining Inc., og hvornår du
                            blev medlem. Din klasse, dit Discord-brugernavn, og hvornår du sidst var online, vises kun for brugere, der
                            er logget ind. Du bestemmer selv, hvem der kan åbne profilen, under <strong>Profile visibility</strong> i
                            dine <a href="/settings#visibility">indstillinger</a>:
                        </p>
                        <ul>
                            <li><strong>Public</strong> (standard): alle kan åbne den. Den står i en liste over profiler til søgemaskiner (adresse, dato for seneste ændring og profilbillede), så fx Google og Bing kan vise den i deres resultater.</li>
                            <li><strong>Blocked from search engines</strong>: alle kan stadig åbne den, men den fjernes fra listen, og søgemaskiner får besked på ikke at vise den.</li>
                            <li><strong>Require login</strong>: kun brugere, der er logget ind, kan åbne den og se dit profilbillede og banner. Alle andre sendes til login.</li>
                        </ul>
                        <p>
                            En side-admin kan også ændre indstillingen for dig. Er en konto udelukket, spøgelsesudelukket eller
                            slettet, fjernes profilen altid fra listen, og søgemaskiner får besked på ikke at vise den, uanset hvad
                            der er valgt. Kontoen får ikke besked om det, og indstillingen gælder igen, hvis udelukkelsen ophæves. Har en søgemaskine allerede fundet din profil, kan der gå
                            noget tid, før den forsvinder derfra, efter du har ændret indstillingen eller slettet din konto, og andre kan
                            have gemt en kopi, mens den var offentlig. HB Hub kan ikke styre, hvad andre gør med det, der er offentligt.
                        </p>
                        <p class="legal-note">
                            Beskeder er ikke end-to-end-krypterede. De sendes krypteret (HTTPS), men gemmes på serveren, så de kan
                            vises. Send derfor ikke noget, du ikke ønsker, at en admin kan læse.
                        </p>
                    </section>

                    <section id="services" aria-labelledby="privacy-services">
                        <h2 id="privacy-services">5. Eksterne tjenester</h2>
                        <p>Dine data sælges aldrig og deles ikke til markedsføring. Søgemaskiner kan læse <a href="#public-profile">offentlige profiler</a> ligesom alle andre på internettet. Følgende tjenester indgår i driften af siden:</p>
                        <ul>
                            <li><strong>Simply.com</strong> (Danmark) hoster hjemmesiden, databasen og de filer, der gemmes på serveren: vedhæftede filer, profilbilleder, bannerbilleder, gruppeikoner og kopierne af bandlyste billeder. Filerne ligger i en mappe, der ikke kan tilgås direkte udefra, og udleveres kun til dem, der må se dem. Alle data opbevares i EU.</li>
                            <li><strong>Giphy</strong> leverer GIF'er. Søgninger sendes via HB Hubs server, så Giphy ikke ved, hvem der søger, og resultaterne gemmes i 15 minutter uden oplysning om, hvem der søgte. Selve GIF'erne hentes direkte fra Giphy, som derfor ser din IP-adresse, når en GIF vises, også når du ser en profil med et GIF-banner.</li>
                            <li><strong>GitHub</strong> hoster sidens kildekode og modtager kun det samlede antal medlemmer og beskeder, aldrig oplysninger om enkeltpersoner.</li>
                            <li>
                                <strong>Discord</strong>, kun hvis du logger ind, opretter dig eller kobler din konto til med Discord.
                                Discord ser da, at du bruger HB Hub, og din IP-adresse, og HB Hub modtager dit Discord-id, brugernavn,
                                visningsnavn og profilbillede (se Konto og profil). Mens kontoen er koblet til, spørger HB Hubs server
                                hver nat Discord om dit nuværende brugernavn ud fra dit Discord-id. HB Hub sender ikke andre oplysninger
                                om dig til Discord og kan ikke læse eller skrive noget på Discord på dine vegne.
                                <a href="https://discord.com/privacy?utm_source=hbhub.noahgajnielsen.dk" target="_blank" rel="noopener noreferrer">Discords privatlivspolitik</a> gælder for Discords behandling.
                            </li>
                        </ul>
                        <h3>Myndigheder</h3>
                        <p>
                            Vi udleverer kun oplysninger til politiet, en domstol eller en anden myndighed, hvis loven kræver det.
                        </p>
                        <h3 id="transfers">Overførsel til lande uden for EU</h3>
                        <p>
                            HB Hubs egne data ligger i EU. Kun disse to tjenester kan betyde, at oplysninger om dig behandles uden for EU:
                        </p>
                        <ul>
                            <li><strong>Giphy</strong> er en amerikansk tjeneste. Din browser henter GIF'erne direkte derfra, så din IP-adresse kan blive behandlet i USA efter Giphys egen privatlivspolitik.</li>
                            <li><strong>Discord</strong> gemmer oplysninger på servere i USA. For brugere i EU er Discord Netherlands BV dataansvarlig, og Discord oplyser, at overførsler ud af EØS bl.a. sker på grundlag af EU's standardkontraktbestemmelser.</li>
                        </ul>
                        <p>
                            Har du spørgsmål om overførslerne, kan du skrive til
                            <a href="mailto:admin@noahgajnielsen.dk">admin@noahgajnielsen.dk</a>.
                        </p>
                        <h3>Links til andre sider</h3>
                        <p>
                            Links til andre sider, også dem, der sendes i chatten, får <code>utm_source=hbhub.noahgajnielsen.dk</code>
                            sat på, så siden i den anden ende kan se, at besøget kom fra HB Hub. For links i chatten sker det først,
                            når du har trykket <strong>Open link</strong>. Der sendes intet om, hvem du er, eller hvor på HB Hub
                            du trykkede. De andre sider har deres egne privatlivspolitikker, som vi ikke har indflydelse på.
                        </p>
                    </section>

                    <section id="cookies" aria-labelledby="privacy-cookies">
                        <h2 id="privacy-cookies">6. Cookies og lokal lagring</h2>
                        <p>
                            HB Hub bruger kun cookies, der er nødvendige for, at siden fungerer. Vi bruger ingen sporings- eller
                            reklamecookies, og cookie-beskeden er derfor kun til orientering. Alle cookies sendes kun til HB Hub,
                            over HTTPS, og kan ikke læses af scripts.
                        </p>
                        <dl class="legal-cookies">
                            <?php foreach (HBHUB_PRIVACY_COOKIES as $privacyCookie => [$privacyCookieUse, $privacyCookieKept]): ?>
                                <div>
                                    <dt><code><?= htmlspecialchars($privacyCookie) ?></code></dt>
                                    <dd><?= htmlspecialchars($privacyCookieUse) ?></dd>
                                    <dd class="legal-cookie-kept">Gemmes i <?= htmlspecialchars($privacyCookieKept) ?></dd>
                                </div>
                            <?php endforeach; ?>
                        </dl>
                        <p>Følgende gemmes i din browsers local storage (eller session storage eller IndexedDB). Det forlader ikke din browser, medmindre det fremgår af beskrivelsen:</p>
                        <dl class="legal-cookies">
                            <?php foreach (HBHUB_PRIVACY_LOCAL_STORAGE as $privacyKey => $privacyKeyUse): ?>
                                <div>
                                    <dt><code><?= htmlspecialchars($privacyKey) ?></code></dt>
                                    <dd><?= htmlspecialchars($privacyKeyUse) ?></dd>
                                </div>
                            <?php endforeach; ?>
                        </dl>
                    </section>

                    <section id="keep" aria-labelledby="privacy-keep">
                        <h2 id="privacy-keep">7. Opbevaring og sletning</h2>
                        <p>Som udgangspunkt opbevares dine data, så længe du har en konto. Følgende slettes automatisk (senest natten efter fristen):</p>
                        <ul>
                            <li><strong>Logins</strong> efter 30 dage, eller straks når du logger ud.</li>
                            <li><strong>Kendte browsere</strong> efter 180 dage uden login, og <strong>browserfingeraftryk</strong> 180 dage efter, de sidst blev set.</li>
                            <li><strong>Vedhæftede filer</strong> efter 90 dage (3 dage for filer over 25 MB), eller tidligere, hvis du sletter dem eller deres besked, en admin sletter beskeden, chatten slettes, eller din konto slettes. Derefter bevares kun en note om antal, størrelse, type og datoer, aldrig filerne eller deres navne.</li>
                            <li><strong>Teksten i slettede beskeder</strong> 3 dage efter, de blev slettet. Side-admins kan ikke se den derefter.</li>
                            <li><strong>Beskeder i chatten i Growth out of hand</strong> efter 30 dage, eller straks når de eller din konto slettes.</li>
                            <li><strong>Byttetilbud i Growth out of hand</strong>, når du tager dem ned, starter et nyt spil eller henter et fra en plads, eller næste gang dit spil gemmes, efter at de er taget eller er udløbet efter 48 timer, eller straks når din konto slettes.</li>
                            <li><strong>Nedbrudsrapporter og nedbrudsbeskeder</strong> fra Ore Mining Inc. efter 90 dage. Side-admins kan slette rapporter tidligere.</li>
                            <li><strong>Fejlrapporter fra browseren</strong> efter 30 dage. Rapporter sendt uden login er ikke knyttet til en konto og slettes kun på denne måde.</li>
                            <li><strong>Sidevisningstal</strong> (også dem pr. kilde) efter 90 dage. De er ikke knyttet til nogen og slettes derfor ikke sammen med din konto.</li>
                            <li><strong>Adminloggen</strong> efter ét år.</li>
                        </ul>
                        <p>
                            Du kan til enhver tid <strong>slette din konto</strong> på <a href="/settings">indstillingssiden</a>.
                            Det sletter straks dit navn, profilbillede, banner, bio, status, uddannelsesmærke, Game tester-mærke, klasse,
                            indstillinger, adgangskode, totrinshemmelighed, Discord-kobling, IP-adresser, logins, kendte enheder,
                            browserfingeraftryk, dine spil i Ore Mining Inc. og Growth out of hand (også dem på dine gemte pladser og din Global Collection), dine beskeder i chatten, hvor langt du har læst i den, og dine byttetilbud i Growth out of hand, dine nedbrudsrapporter, dine fejlrapporter, dine
                            Minesweeper-, Sudoku-, Color Connect-, Snake-, Tetris- og Slope-spil, din figur i Pengeby, dit tilfældige Wordle-ord og dine vedhæftede filer. Dit navn erstattes
                            med "Deleted User". Udskifter eller fjerner du dit profilbillede, eller udskiftes eller fjernes en
                            gruppes ikon, slettes den gamle billedfil fra serveren med det samme.
                        </p>
                        <p>
                            En side-admin kan <strong>nulstille dine fremskridt</strong> i et eller flere spil, fx efter snyd eller en
                            fejl. Så slettes dit gemte spil i Ore Mining Inc. (også dine Anomaly-tider), Growth out of hand (også dine gemte pladser, din Global Collection, at du har låst Free play op, dine byttetilbud og det, der er i dem, og hvor langt du har læst i chatten), Pengeby og Matador og
                            dine spil i Wordle (undtagen dagens ord), Minesweeper, Sudoku, Color Connect, Snake, Tetris og Slope straks i
                            de spil, det gælder, og det kan ikke fortrydes. Dine bidrag til Project Starbound bevares.
                            En side-admin kan også rykke dig frem til et senere kapitel i Growth out of hand, fx hvis din gård er gået
                            tabt. Det ændrer kun dit gemte spil, og det noteres i adminloggen.
                        </p>
                        <p>
                            Det, der er nødvendigt for, at andres chats og spil fortsat giver mening, bevares uden kobling til dit
                            navn og vises som fra "Deleted User": dine beskeder (undtagen i chatten i Growth out of hand) og reaktioner, spilresultater, chiphistorik, dine
                            bidrag til Project Starbound, din feedback (som gemmes, indtil en side-admin sletter den) og
                            adminloggens poster om dig.
                        </p>
                        <p>
                            Et bandlyst billede bevares, indtil den konto, det kom fra, ikke længere er udelukket, eller en admin
                            fjerner det, også hvis kontoen slettes.
                        </p>
                        <p>
                            Gratis spil uden en konto gemmes kun i din browser og slettes, når du rydder sidens data. Minesweeper
                            og legechips forsvinder, når siden lukkes eller genindlæses.
                        </p>
                        <p class="legal-note">
                            Ønsker du <strong>alle</strong> dine data slettet, herunder beskeder, eller vil du have en
                            <strong>kopi</strong> af dem, kan du skrive til
                            <a href="mailto:admin@noahgajnielsen.dk">admin@noahgajnielsen.dk</a>.
                        </p>
                    </section>

                    <section id="rights" aria-labelledby="privacy-rights">
                        <h2 id="privacy-rights">8. Dine rettigheder</h2>
                        <p>Efter GDPR har du ret til at:</p>
                        <ul>
                            <li><strong>Få indsigt</strong> i de oplysninger, vi har om dig, og få en kopi af dem.</li>
                            <li><strong>Få rettet</strong> urigtige oplysninger. Det meste kan du selv ændre i dine <a href="/settings">indstillinger</a>.</li>
                            <li><strong>Få slettet</strong> dine oplysninger. Du kan selv slette din konto (se <a href="#keep">Opbevaring og sletning</a>).</li>
                            <li><strong>Få begrænset</strong> behandlingen, fx mens vi undersøger, om en oplysning er rigtig.</li>
                            <li><strong>Gøre indsigelse</strong> mod behandling, der bygger på en legitim interesse (se <a href="#why">afsnit 3</a>).</li>
                            <li><strong>Få udleveret eller flyttet</strong> de oplysninger, du selv har givet os, i et almindeligt, maskinlæsbart format (dataportabilitet).</li>
                            <li><strong>Trække et samtykke tilbage</strong> når som helst.</li>
                            <li><strong>Få et menneske til at se på</strong> en automatisk afgørelse (se <a href="#automated">afsnit 9</a>).</li>
                        </ul>
                        <p>Rettighederne kan have undtagelser i loven, fx af hensyn til andre personer.</p>
                        <h3>Det kan du selv slå fra</h3>
                        <p>
                            Browserfingeraftryk kan du selv fravælge når som helst ved at slå Global Privacy Control (GPC) til i din
                            browser (se <a href="#fingerprint">Browserfingeraftryk</a>). Fejlrapporter og optælling af sidevisninger
                            kan du slå fra med <strong>Error reports</strong> og <strong>Anonymous usage statistics</strong> under dine
                            <a href="/settings#improve">indstillinger</a>; opretter du din konto med GPC slået til, er de slået fra som standard (se
                            <a href="#gpc">Global Privacy Control</a>).
                        </p>
                        <h3>Sådan bruger du dine rettigheder</h3>
                        <p>
                            Skriv til <a href="mailto:admin@noahgajnielsen.dk">admin@noahgajnielsen.dk</a>, også hvis din konto er
                            udelukket. Vi kan bede dig bekræfte, at kontoen er din, før vi udleverer, retter eller sletter noget. Du får
                            svar inden for en måned. Er sagen kompliceret, kan fristen forlænges med op til to måneder, og så får du
                            det at vide inden for den første måned. Det er gratis, og det har ingen betydning for, hvordan du behandles
                            på HB Hub.
                        </p>
                        <p>
                            Er du utilfreds med svaret eller med, hvordan vi behandler dine oplysninger, kan du klage til
                            <a href="https://www.datatilsynet.dk?utm_source=hbhub.noahgajnielsen.dk" target="_blank" rel="noopener noreferrer">Datatilsynet</a>.
                            Du behøver ikke skrive til os først.
                        </p>
                    </section>

                    <section id="automated" aria-labelledby="privacy-automated">
                        <h2 id="privacy-automated">9. Automatiske afgørelser</h2>
                        <p>Nogle ting afgør siden selv, uden at et menneske ser på det først:</p>
                        <ul>
                            <li><strong>Bandlyste billeder</strong>: ligner dit nye profil- eller bannerbillede et billede på listen over bandlyste billeder, udelukkes kontoen automatisk.</li>
                            <li><strong>Spøgelsesudelukkelse af nye konti</strong>: bruges en ny konto (højst 3 dage gammel) i samme browser som en spøgelsesudelukket konto, bliver den selv spøgelsesudelukket. Andre kan da ikke se, hvad kontoen skriver i chatten.</li>
                            <li><strong>Loginlås</strong>: efter flere forkerte adgangskoder eller totrinskoder i træk låses login midlertidigt.</li>
                            <li><strong>Færre chips til ekstra konti</strong>: har en anden af dine konti hentet de daglige chips eller en opgaves chips, får du kun 20 % (se <a href="#why">afsnit 3</a>).</li>
                            <li><strong>Snydekontrol i spillene</strong>: spil, der ikke kan være spillet af et menneske eller efter reglerne, tæller ikke på ranglisterne.</li>
                        </ul>
                        <p>
                            Mener du, at en af dem har ramt dig ved en fejl, kan du skrive til
                            <a href="mailto:admin@noahgajnielsen.dk">admin@noahgajnielsen.dk</a> og forklare hvorfor. Så ser et menneske
                            på sagen og kan ændre afgørelsen. Vi bruger ikke dine oplysninger til at forudsige noget om din
                            personlighed, dine interesser eller din adfærd.
                        </p>
                    </section>

                    <section id="children" aria-labelledby="privacy-children">
                        <h2 id="privacy-children">10. Børn og unge</h2>
                        <p>
                            HB Hub er lavet til elever på HTX og er ikke rettet mod børn under 13 år. Du skal være fyldt 13 år for at
                            have en konto (se <a href="/legal/terms#eligibility">vilkårene</a>). Vi spørger ikke om din alder og ved
                            derfor ikke, hvor gammel du er.
                        </p>
                        <p>
                            Er du under 15 år, skal en forælder eller værge godkende det, før du siger ja til noget, der kræver
                            samtykke (se <a href="#why">afsnit 3</a>), jf. databeskyttelseslovens § 6.
                        </p>
                        <p>
                            Er du forælder eller værge og har spørgsmål om dit barns oplysninger, eller vil du have dem udleveret,
                            rettet eller slettet, kan du skrive til
                            <a href="mailto:admin@noahgajnielsen.dk">admin@noahgajnielsen.dk</a>. Vi kan bede dig bekræfte, at du er
                            barnets forælder eller værge, og vi tager hensyn til, hvor gammelt barnet er, og hvad det selv mener.
                        </p>
                    </section>

                    <section id="security" aria-labelledby="privacy-security">
                        <h2 id="privacy-security">11. Sikkerhed</h2>
                        <p>Sådan beskytter vi dine oplysninger:</p>
                        <ul>
                            <li><strong>Kryptering undervejs</strong>: al trafik mellem din browser og HB Hub sendes over HTTPS.</li>
                            <li><strong>Adgangskoder</strong> gemmes kun som en envejs-hash, og login låses midlertidigt efter flere forkerte forsøg.</li>
                            <li><strong>Totrinslogin</strong> kan du selv slå til, og du kan se og afslutte dine logins på <a href="/settings#devices">indstillingssiden</a>.</li>
                            <li><strong>Filer</strong> ligger i en mappe, der ikke kan tilgås direkte udefra, og udleveres kun til dem, der må se dem.</li>
                            <li><strong>Begrænset adgang</strong>: kun side-admins kan bruge adminpanelet, og det, de gør dér, registreres i <a href="#admin-log">adminloggen</a>.</li>
                        </ul>
                        <p>
                            Ingen hjemmeside er helt sikker, så brug en adgangskode, du ikke bruger andre steder. Finder du et
                            sikkerhedshul, kan du
                            <a href="https://github.com/NoahGNielsen/HB-Hub/security/advisories/new?utm_source=hbhub.noahgajnielsen.dk" target="_blank" rel="noopener noreferrer">rapportere det privat</a>.
                        </p>
                        <h3>Hvis der sker et brud</h3>
                        <p>
                            Får uvedkommende adgang til personoplysninger, eller går de tabt, stopper vi bruddet og undersøger, hvad
                            der er sket. Vi anmelder det til Datatilsynet inden for 72 timer, efter at vi har opdaget det, medmindre det
                            er usandsynligt, at bruddet er en risiko for nogen. Er der høj risiko for dig, får du besked hurtigst
                            muligt. Vi har ikke din e-mailadresse, så beskeden gives på HB Hub.
                        </p>
                    </section>

                    <section id="changes" aria-labelledby="privacy-changes">
                        <h2 id="privacy-changes">12. Ændringer</h2>
                        <p>
                            Politikken opdateres, når HB Hub ændres. Datoen øverst viser, hvornår den sidst blev opdateret, og
                            ved ændringer får du besked, næste gang du besøger siden. Beskeden forsvinder af sig selv efter
                            2 minutter, eller når du trykker Forstået. Du kan se alle tidligere versioner, og hvad der er ændret, i
                            <a href="https://github.com/NoahGNielsen/HB-Hub/commits/main/src/legal/privacy.php?utm_source=hbhub.noahgajnielsen.dk" target="_blank" rel="noopener noreferrer">sidens historik på GitHub</a>. Opdager du en uoverensstemmelse, er du
                            velkommen til at skrive til <a href="mailto:admin@noahgajnielsen.dk">admin@noahgajnielsen.dk</a>.
                        </p>
                    </section>
                </div>
            </div>
        </article>
    </main>
    <?php $hbHubShowSiteFooter = true; include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/footer.php'; ?>
</body>
</html>
