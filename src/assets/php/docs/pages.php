<?php
// The help docs (src/docs/): every page, grouped the way the side menu and the docs' front page (docs/index.php) list
// them. top.php and bottom.php build each page around its text from this list, so a new page only needs a line here
// (and one in sitemap-pages.xml and llms.txt). The order here is also the order of the Previous / Next links under each page.
//
// Each section is key => ['title', 'icon' (an emoji), 'pages' => [path => [title, summary]]]. The path is the page's
// clean URL (a folder's index.php is its folder, with the slash at the end), the summary is one sentence, used for the
// meta description and the cards on the docs' front page.
//
// The pages with a game's rules have two more, only for search engines: a <title> with the words people search for
// ("UNO regler", "blackjack regler"), at most about 50 characters as " - HB Hub" goes after it, and a description of at
// most 160. They're our own rules in places (the pawns in chess, stacking in UNO), so never call them the official ones.

const HBHUB_DOCS_SECTIONS = [
    'start' => [
        'title' => 'Kom i gang',
        'icon' => '👋',
        'pages' => [
            '/docs/' => ['Hjælp', 'Alt det, HB Hub kan, og hvordan du bruger det.'],
            '/docs/getting-started' => ['Kom i gang', 'At oprette en konto, logge ind og finde rundt på HB Hub.'],
            '/docs/account' => ['Profil og indstillinger', 'Dit profilbillede, navn og din bio, din adgangskode, dine enheder og at slette din konto.'],
            '/docs/two-factor' => ['Totrinslogin og sikkerhed', 'At slå totrinslogin til, logge ind med Discord, reglerne for adgangskoder og hvad der sker efter forkerte gæt.'],
            '/docs/notifications' => ['Notifikationer', 'Klokken, browsernotifikationer, beskedlyden og at gøre chats lydløse.'],
            '/docs/self-blocking' => ['Bloker Casino og Spil', 'At blokere Casino og Spil for dig selv, i skoletiden eller hele tiden.'],
            '/docs/feedback' => ['Feedback og hjælp', 'At rapportere fejl og folk, sende idéer, og hvem du kan spørge om hjælp.'],
        ],
    ],
    'chat' => [
        'title' => 'Chat',
        'icon' => '💬',
        'pages' => [
            '/docs/chat/' => ['Grundlæggende chat', 'Private beskeder, beskedanmodninger, svar, reaktioner, at rette og slette, fastgjorte beskeder og chatmenuen.'],
            '/docs/chat/formatting' => ['Formatér dine beskeder', 'Fed, kursiv, understregning, kode, overskrifter, lister og links i dine beskeder.'],
            '/docs/chat/groups' => ['Gruppechats', 'At lave en gruppe, dens ejer og admins, kælenavne, at ændre dens navn, ikon og baggrund, og din klassechat.'],
            '/docs/chat/attachments' => ['Filer og billeder', 'At sende filer og billeder, billedfremviseren, og hvordan billetter til vedhæftede filer virker.'],
            '/docs/chat/gifs' => ['GIFs og smileys', 'At sende GIFs fra Giphy og smileys fra smileymenuen.'],
            '/docs/chat/mentions' => ['@omtaler', 'At omtale nogen i en chat eller en spilchat, og hvem der får besked.'],
            '/docs/chat/safety' => ['Tryg i chatten', 'At blokere folk, sikre links, spamgrænsen og at anmelde nogen.'],
        ],
    ],
    'casino' => [
        'title' => 'Casino',
        'icon' => '🎰',
        'pages' => [
            '/docs/casino/' => ['Sådan virker casinoet', 'Chips, de daglige chips, borde og koder, ranglister, og hvad chips er og ikke er.'],
            '/docs/casino/blackjack' => ['Blackjack', 'Slå dealeren uden at komme over 21, alene eller ved et bord med op til 5 spillere.',
                'Blackjack: regler på dansk, udbetalinger og tips',
                'Reglerne for blackjack på dansk: en runde trin for trin, double, split og forsikring, hvad du får udbetalt, og et par tips til at slå dealeren.'],
            '/docs/casino/baccarat' => ['Baccarat', 'Sats på Spilleren, Bankeren eller uafgjort, alene eller ved et bord med op til 6 spillere.',
                'Baccarat: regler på dansk, indsatser og et eksempel',
                'Reglerne for baccarat (punto banco) på dansk: Player, Banker og Tie, hvad hver indsats betaler, og et eksempel på en hånd fra start til slut.'],
            '/docs/casino/roulette' => ['Roulette', 'Europæisk roulette med ét nul, og hver indsats lagt direkte på bordet.',
                'Roulette: regler på dansk og alle indsatser',
                'Reglerne for europæisk roulette på dansk: sådan spiller du, alle indsatser på bordet og hvad de betaler, og hvorfor nullet betyder noget.'],
            '/docs/casino/slots' => ['Slots', 'En spilleautomat med tre hjul og fem gevinstlinjer, dens gevinsttabel og hvad den betaler tilbage.',
                'Spilleautomat: regler, gevinstlinjer og gevinsttabel',
                'Sådan virker en klassisk spilleautomat med tre hjul: de fem gevinstlinjer, gevinsttabellen, og hvad automaten betaler tilbage. Kun med legechips.'],
        ],
    ],
    'games' => [
        'title' => 'Spil',
        'icon' => '🎲',
        'pages' => [
            '/docs/games/' => ['Sådan virker spillene', 'At åbne et spil, koder og invitationer, hvad værten kan, spilchats og ranglister.'],
            '/docs/games/matador' => ['Matador', 'Det danske Matador for 2-4 spillere, med huse, hoteller, handler og Prøv lykken.',
                'Matador: regler på dansk, ordene på brættet og tips',
                'Reglerne for Matador på dansk: din tur trin for trin, huse og hoteller, ordene på brættet og et par tips. Sådan spilles det på HB Hub, 2-4 spillere.'],
            '/docs/games/chess' => ['Skak', 'Skak for to spillere, med eller uden ur, remistilbud og revancher.',
                'Skak: regler for skakmat, remis, ur og forvandling',
                'Reglerne for skak på HB Hub: skakmat, pat og remis, skakurene, rokade og en passant, og vores eget twist, når en bonde når den sidste række.'],
            '/docs/games/uno' => ['UNO', 'Kortspillet for 2-6 spillere, med stabling, at fange folk og officiel pointtælling.',
                'UNO: regler på dansk, kortene og point',
                'Reglerne for UNO på dansk: hvad hvert kort gør, din tur, stabling af +2 og +4, hvad der sker, når du glemmer at sige UNO, og hvordan point tælles.'],
            '/docs/games/doodle' => ['Doodle Chain', 'Skriv, tegn og gæt i en kæde for 3-20 spillere, og se til sidst, hvor galt det gik.',
                'Doodle Chain: regler for tegn og gæt-spillet',
                'Reglerne for Doodle Chain: skriv en sætning, tegn den, du får, og gæt, hvad tegningen forestiller. Et tegnespil på nettet for 3-20 spillere.'],
            '/docs/games/wordle' => ['Wordle', 'Gæt dagens ord på fem bogstaver på seks forsøg, på engelsk og på dansk.',
                'Wordle: regler på dansk, farverne og stimer',
                'Sådan spiller du Wordle på dansk og engelsk: seks forsøg til at gætte ordet på fem bogstaver, hvad farverne betyder, og hvordan stimer tæller.'],
            '/docs/games/minesweeper' => ['Minesweeper', 'Klassikeren i sit Windows 95-udseende: ryd brættet uden at åbne en mine.',
                'Minestryger (Minesweeper): regler på dansk og tips',
                'Reglerne for Minestryger på dansk: hvad tallene betyder, hvordan du sætter flag, og tips til at rydde brættet uden at ramme en mine.'],
            '/docs/games/sudoku' => ['Sudoku', 'Fyld brættet, så hver række, kolonne og boks har 1 til 9, på fire niveauer fra Easy til Expert.',
                'Sudoku: regler på dansk, niveauer og tips',
                'Reglerne for sudoku på dansk: hver række, kolonne og boks skal have 1 til 9 én gang. Læs om de fire niveauer, og få tips til at løse dem.'],
            '/docs/games/color-connect' => ['Color Connect', 'Forbind prikkerne i samme farve, og fyld hele brættet uden at krydse, fra 5×5 til 12×12.',
                'Color Connect: regler, niveauer og tips',
                'Reglerne for Color Connect: forbind prikkerne i samme farve, og fyld hele brættet uden at krydse. Brætter fra 5×5 til 12×12 og tips til dem.'],
            '/docs/games/solitaire' => ['Solitaire', 'Kabalen: byg de fire bunker op fra es til konge ved at flytte kort mellem de syv rækker.',
                '7-kabale (Solitaire): regler på dansk og tips',
                'Reglerne for 7-kabale på dansk: byg de fire bunker op fra es til konge ved at flytte kort mellem de syv rækker. Med tips, når du sidder fast.'],
            '/docs/games/snake' => ['Snake', 'Styr slangen hen til æblerne, og bliv længere uden at ramme kanten eller dig selv.',
                'Snake: regler og tips til slangespillet',
                'Reglerne for Snake på dansk: styr slangen hen til æblerne, og bliv længere uden at ramme kanten eller dig selv. Med tips til en bedre score.'],
            '/docs/games/tetris' => ['Tetris', 'Stabl de faldende brikker, ryd hele linjer, og lad ikke brønden blive fuld.',
                'Tetris: regler på dansk, point og tips',
                'Reglerne for Tetris på dansk: stabl de faldende brikker, ryd hele linjer, og få flest point for dem. Med tips til at holde brønden fri.'],
            '/docs/games/ore-mining-inc' => ['Ore Mining Inc.', 'Et clickerspil: min en asteroide, byg et mineselskab og prestige på tværs af multiverset.'],
        ],
    ],
];

/**
 * A docs page from its path: its title and summary, which section it's in, and the pages before and after it.
 * Every page passes its own path, so a path that isn't in the list is a mistake in the page, not a visitor's.
 *
 * @return array{path: string, title: string, summary: string, searchTitle: ?string, searchDescription: ?string,
 *     section: array, prev: ?array, next: ?array}
 */
function hbHubDocsPage(string $path): array
{
    $flat = []; // every page in order: [path, title, summary, searchTitle, searchDescription, section]
    foreach (HBHUB_DOCS_SECTIONS as $section) {
        foreach ($section['pages'] as $pagePath => $page) {
            $flat[] = ['path' => $pagePath, 'title' => $page[0], 'summary' => $page[1],
                'searchTitle' => $page[2] ?? null, 'searchDescription' => $page[3] ?? null, 'section' => $section];
        }
    }

    $index = array_search($path, array_column($flat, 'path'), true);
    if ($index === false) {
        throw new InvalidArgumentException('Not a docs page: ' . $path);
    }
    return $flat[$index] + [
        'prev' => $flat[$index - 1] ?? null,
        'next' => $flat[$index + 1] ?? null,
    ];
}
