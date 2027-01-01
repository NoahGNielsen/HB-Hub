<?php
// Credits: the third-party icons, code, link lists, dictionaries, fonts, music and sounds HB Hub uses, and who made them. Built like the frontpage (index.php) - its
// top bar (homeNav.php), a dark hero, a grid of cards and a dark last call - with homepage.css plus legal.css.
// Open to everyone, like the frontpage, and so in Danish like every public page. The Flaticon attributions ('text',
// 'title') stay word for word as Flaticon gives them.
$hbHubSessionOptional = true;
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/session.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/breadcrumbs.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/farm/music.php'; // HBHUB_FARM_MUSIC
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/farm/sounds.php'; // HBHUB_FARM_SOUND_PACKS

$creditsUser = $hbHubUser ?? null;

// One entry per icon, with the attribution Flaticon gives you ("copy attribution" on the icon's download page):
// the link, its title and its text. 'use' says where on HB Hub the icon shows up.
const HBHUB_CREDITS_ICONS = [
    ['file' => 'chat.png', 'name' => 'Chat', 'use' => 'Chat i sidebjælken',
        'href' => 'https://www.flaticon.com/free-icons/comments', 'title' => 'comments icons', 'text' => 'Comments icons created by Magnific - Flaticon', 'by' => 'Magnific'],
    ['file' => 'controler.png', 'name' => 'Controller', 'use' => 'Spil i sidebjælken',
        'href' => 'https://www.flaticon.com/free-icons/joystick', 'title' => 'joystick icons', 'text' => 'Joystick icons created by Good Ware - Flaticon', 'by' => 'Good Ware'],
    ['file' => 'dice.png', 'name' => 'Terninger', 'use' => 'Casino i sidebjælken',
        'href' => 'https://www.flaticon.com/free-icons/dice', 'title' => 'dice icons', 'text' => 'Dice icons created by Jonggol - Flaticon', 'by' => 'Jonggol'],
    ['file' => 'gif.png', 'name' => 'GIF', 'use' => 'GIF-knappen i chatten',
        'href' => 'https://www.flaticon.com/free-icons/gif-file', 'title' => 'gif file icons', 'text' => 'Gif file icons created by Grand Iconic - Flaticon', 'by' => 'Grand Iconic'],
    ['file' => 'notification.png', 'name' => 'Notifikation', 'use' => 'Klokken, når der er noget nyt',
        'href' => 'https://www.flaticon.com/free-icons/notification', 'title' => 'notification icons', 'text' => 'Notification icons created by Magnific - Flaticon', 'by' => 'Magnific'],
    ['file' => 'no-notification.png', 'name' => 'Ingen notifikationer', 'use' => 'Klokken, når der er stille',
        'href' => 'https://www.flaticon.com/free-icons/notification', 'title' => 'notification icons', 'text' => 'Notification icons created by JessHG - Flaticon', 'by' => 'JessHG'],
    ['file' => 'user.png', 'name' => 'Bruger', 'use' => 'Person-ikonet på forsiden og pladsholderen til profilbilledet under oprettelsen',
        'href' => 'https://www.flaticon.com/free-icons/user', 'title' => 'user icons', 'text' => 'User icons created by Magnific - Flaticon', 'by' => 'Magnific'],
    ['file' => 'settings.png', 'name' => 'Indstillinger', 'use' => 'Tandhjulet ved dit navn i chatten og på din egen profil',
        'href' => 'https://www.flaticon.com/free-icons/settings', 'title' => 'settings icons', 'text' => 'Settings icons created by Pixel Perfect - Flaticon', 'by' => 'Pixel Perfect'],
];

$creditsDesigners = count(array_unique(array_column(HBHUB_CREDITS_ICONS, 'by')));
?>
<!DOCTYPE html>
<html lang="da" class="home">
<head>
    <?php $headerHomeNav = true; $headerLocale = 'da_DK'; include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/header.php'; ?>
    <link rel="stylesheet" href="/assets/css/homepage.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/homepage.css') ?>">
    <link rel="stylesheet" href="/assets/css/legal.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/legal.css') ?>">
    <title>Krediteringer - HB Hub</title>
    <meta name="description" content="Krediteringer for de ikoner, den kode, de lister og skrifttyper fra andre, som HB Hub bruger.">
</head>
<body class="home-body">
    <?php $homeNavSectionBase = '/'; include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/homeNav.php'; ?>

    <main id="main-content" tabindex="-1">
        <!-- Hero: dark like the frontpage's, with the icons stuck on like stickers -->
        <section class="home-hero credits-hero" aria-labelledby="credits-title">
            <div class="home-hero-glow" aria-hidden="true"></div>
            <div class="home-hero-inner">
                <div class="home-hero-text">
                    <?= hbHubBreadcrumbs([['Juridisk', null], ['Krediteringer', '/legal/credits']], $hbHubUser !== null) ?>
                    <h1 id="credits-title">Lavet på skolen,<br><span class="home-hero-accent">med lidt hjælp.</span></h1>
                    <p class="home-lead">
                        HB Hub bruger ikoner, kodebiblioteker, lister, ordbøger og skrifttyper, som andre har lavet
                        og delt gratis. Her er de alle sammen, og hvem der lavede dem. Tak!
                    </p>
                </div>

                <ul class="credits-stickers" aria-hidden="true">
                    <?php foreach (HBHUB_CREDITS_ICONS as $creditsIcon): ?>
                        <li><img src="/assets/images/icons/<?= htmlspecialchars($creditsIcon['file']) ?>" alt="<?= htmlspecialchars($creditsIcon['name']) ?>-ikon"></li>
                    <?php endforeach; ?>
                </ul>
            </div>

            <dl class="home-stats">
                <div>
                    <dt>Ikoner</dt>
                    <dd><?= count(HBHUB_CREDITS_ICONS) ?></dd>
                </div>
                <div>
                    <dt>Kodebiblioteker</dt>
                    <dd>5</dd>
                </div>
                <div>
                    <dt>Sortlister</dt>
                    <dd>2</dd>
                </div>
                <div>
                    <dt>Ordbøger</dt>
                    <dd>2</dd>
                </div>
                <div>
                    <dt>Skrifttyper</dt>
                    <dd>5</dd>
                </div>
            </dl>
        </section>

        <!-- Icons -->
        <section class="credits-section" id="icons" aria-labelledby="credits-icons-title">
            <p class="home-kicker credits-kicker">Ikoner</p>
            <h2 id="credits-icons-title">Ikonerne, og hvem der tegnede dem.</h2>
            <p class="credits-section-lead">HB Hub bruger nu sit eget sæt SVG-ikoner. Her er de oprindelige ikoner fra Flaticon og deres designere.</p>
            <ul class="credits-grid">
                <?php foreach (HBHUB_CREDITS_ICONS as $creditsIcon): ?>
                    <li class="card">
                        <span class="credits-card-icon"><img src="/assets/images/icons/<?= htmlspecialchars($creditsIcon['file']) ?>" alt="<?= htmlspecialchars($creditsIcon['name']) ?>-ikon" aria-hidden="true" width="28" height="28"></span>
                        <h3><?= htmlspecialchars($creditsIcon['name']) ?></h3>
                        <p class="credits-card-use">Tidligere brug: <?= htmlspecialchars($creditsIcon['use']) ?></p>
                        <p class="credits-card-by"><a  target="_blank" rel="noopener noreferrer" href="<?= htmlspecialchars($creditsIcon['href'] . '?utm_source=hbhub.noahgajnielsen.dk') ?>" title="<?= htmlspecialchars($creditsIcon['title']) ?>"><?= htmlspecialchars($creditsIcon['text']) ?></a></p>
                    </li>
                <?php endforeach; ?>
            </ul>
        </section>

        <!-- Code -->
        <section class="credits-section" id="code" aria-labelledby="credits-code-title">
            <p class="home-kicker credits-kicker">Kode</p>
            <h2 id="credits-code-title">Kodebiblioteker, ingen frameworks.</h2>
            <p class="credits-section-lead">Alt andet på HB Hub er almindelig PHP, HTML, CSS og JavaScript.</p>
            <div class="card credits-library">
                <div class="credits-qr" aria-hidden="true">
                    <?php
                    // A made-up 15x15 QR code: the three corner squares are real, the rest is just a pattern
                    $creditsQrRows = [
                        '111111101111111', '100000101000001', '101110101011101', '101110101011101', '101110101011101',
                        '100000101000001', '111111101111111', '000000000000000', '111111101101001', '100000100110110',
                        '101110101011010', '101110100100111', '101110101101100', '100000100011011', '111111101010110',
                    ];
                    foreach (str_split(implode('', $creditsQrRows)) as $creditsModule): ?>
                        <i<?= $creditsModule === '1' ? ' class="is-on"' : '' ?>></i>
                    <?php endforeach; ?>
                </div>
                <div class="credits-library-text">
                    <h3><a href="https://github.com/kazuhikoarase/qrcode-generator?utm_source=hbhub.noahgajnielsen.dk" target="_blank" rel="noopener noreferrer">QR Code Generator for JavaScript</a></h3>
                    <p>Af Kazuhiko Arase. Tegner den QR-kode, du scanner for at sætte totrinslogin op.</p>
                    <p class="credits-license">MIT-licens</p>
                </div>
            </div>
            <div class="card credits-library">
                <!-- A made-up picture file, squeezed: JPEG XL's logo letters on a card -->
                <div class="credits-jxl" aria-hidden="true">
                    <span class="credits-jxl-letters">JXL</span>
                    <span class="credits-jxl-bar"></span>
                </div>
                <div class="credits-library-text">
                    <h3><a href="https://github.com/jamsinclair/jSquash?utm_source=hbhub.noahgajnielsen.dk" target="_blank" rel="noopener noreferrer">jSquash</a> med <a href="https://github.com/libjxl/libjxl?utm_source=hbhub.noahgajnielsen.dk" target="_blank" rel="noopener noreferrer">libjxl</a></h3>
                    <p>
                        jSquash af Jamie Sinclair (bygget på Googles Squoosh) kører libjxl, JPEG XL-projektets encoder og
                        decoder, i din browser. Den laver billeder, du vedhæfter i chatten, om til JPEG XL og viser
                        JPEG XL-billeder i browsere, der ikke kan endnu.
                    </p>
                    <p class="credits-license">Apache 2.0- og BSD 3-Clause-licenser</p>
                </div>
            </div>
            <div class="card credits-library">
                <!-- A made-up video file, like the JPEG XL one, tilted the other way with its bar played most of the way -->
                <div class="credits-jxl credits-webm" aria-hidden="true">
                    <span class="credits-jxl-letters">WebM</span>
                    <span class="credits-jxl-bar"></span>
                </div>
                <div class="credits-library-text">
                    <h3><a href="https://github.com/Vanilagy/mediabunny?utm_source=hbhub.noahgajnielsen.dk" target="_blank" rel="noopener noreferrer">Mediabunny</a></h3>
                    <p>
                        Af Vanilagy og bidragydere. Læser videoer, du vedhæfter i chatten, og laver dem, med din browsers
                        egne codecs, om til WebM med VP9, før de bliver sendt.
                    </p>
                    <p class="credits-license">Mozilla Public License 2.0</p>
                </div>
            </div>
            <div class="card credits-library">
                <!-- A corner of a Minesweeper board around a flag: the squares around it open on hover -->
                <div class="credits-mines" aria-hidden="true">
                    <i class="is-open">1</i><i class="is-open">1</i><i>1</i>
                    <i class="is-open">1</i><i class="is-flag"><img src="/assets/games/minesweeper/images/flag.png" alt="" width="10" height="14"></i><i>1</i>
                    <i class="is-open">1</i><i>1</i><i>1</i>
                </div>
                <div class="credits-library-text">
                    <h3><a href="https://github.com/nickarocho/minesweeper?utm_source=hbhub.noahgajnielsen.dk" target="_blank" rel="noopener noreferrer">Minesweeper</a></h3>
                    <p>
                        Af Nick Arocho. Hele <a href="/games/minesweeper/">Minesweeper</a>-spillet i Spil-sektionen,
                        med Windows 95-udseende, billeder og skrifttyper, og nogle ændringer til HB Hub: et par små rettelser, og minerne
                        bliver holdt på HB Hubs server, til ranglisten.
                    </p>
                    <p class="credits-license">Ingen licens angivet</p>
                </div>
            </div>
            <div class="card credits-library">
                <!-- A corner of Tetris' well: a piece above a gap, which drops into it on hover -->
                <div class="credits-blocks" aria-hidden="true">
                    <i></i><i class="is-coral is-falling"></i><i></i><i></i>
                    <i></i><i class="is-coral is-falling"></i><i></i><i></i>
                    <i class="is-sky"></i><i></i><i class="is-sun"></i><i class="is-sun"></i>
                    <i class="is-sky"></i><i></i><i class="is-mint"></i><i class="is-mint"></i>
                </div>
                <div class="credits-library-text">
                    <h3><a href="https://github.com/larprad/tetris?utm_source=hbhub.noahgajnielsen.dk" target="_blank" rel="noopener noreferrer">tetris</a></h3>
                    <p>
                        Af larprad. <a href="/games/tetris/">Tetris</a> i Spil-sektionen er bygget på idéerne i det:
                        en brønd på 10 gange 20, en brik på hold og den næste i forvejen
                        og hastighederne (HB Hub har lagt flere levels ind imellem og efter dem). Koden er skrevet på ny til HB Hub, med sit eget udseende, og
                        brikkerne og pointene bliver holdt på HB Hubs server, til ranglisterne.
                    </p>
                    <p class="credits-license">ISC-licens (angivet i package.json)</p>
                </div>
            </div>
            <div class="card credits-library">
                <!-- Slope's own loading logo (assets/games/slopeGame/img/logo.png) on its dark loading screen -->
                <div class="credits-slope" aria-hidden="true">
                    <img src="/assets/games/slopeGame/img/logo.png" alt="" width="154" height="130">
                </div>
                <div class="credits-library-text">
                    <h3>Slope</h3>
                    <p>
                        Af Rob Kay, udgivet af IDnet. Hele spillet Slope i Spil-sektionen, som det blev lavet i Unity, med
                        Unitys loader og indlæsningsbillede. Det kører kun i din browser og gemmer din bedste score dér.
                    </p>
                    <p class="credits-license">Ingen licens angivet</p>
                </div>
            </div>
            <div class="card credits-library">
                <!-- A made-up view down a dark stone corridor to a doorway glowing red: a simpler copy of Doom's drawing for
                     the Games home (HBHUB_GAMES_HOME_ART in assets/php/games/home.php, without its wall seams and the
                     pistol's sight), tilted like the others -->
                <div class="credits-doom" aria-hidden="true">
                    <svg viewBox="0 0 64 64" width="94" height="94">
                        <path class="credits-doom-wall" d="M2 4L22 20V42L2 58Z M62 4L42 20V42L62 58Z"/>
                        <rect class="credits-doom-door" x="25" y="23" width="14" height="19"/>
                        <path class="credits-doom-gun" d="M27 62L29 46H35L37 62Z M30 38H34V47H30Z"/>
                    </svg>
                </div>
                <div class="credits-library-text">
                    <h3><a href="https://github.com/mrdoob/three-doom?utm_source=hbhub.noahgajnielsen.dk" target="_blank" rel="noopener noreferrer">three-doom</a></h3>
                    <p>
                        Af mrdoob, bygget på id Softwares egen kildekode til Doom. Hele <a href="/games/doom/">Doom</a> i
                        Spil-sektionen: shareware-udgaven fra 1993 (første episode, Knee-Deep in the Dead) med id Softwares
                        egne spildata, som de har frigivet til fri deling. HB Hub har ændret et par småting, så spillet kører
                        i en boks på siden og ikke henter noget uden for HB Hub. Det kører kun i din browser. Billedet på
                        Doom-feltet under Spil er spillets originale forsidemaleri fra 1993 af Don Ivan Punchatz.
                    </p>
                    <p class="credits-license">GNU GPL v2 (koden), shareware-udgaven af spildataene, forsidebilledet © id Software</p>
                </div>
            </div>
            <div class="card credits-library">
                <!-- A wireframe cube on a black card, tilted like the others -->
                <div class="credits-three" aria-hidden="true">
                    <svg viewBox="0 0 64 64" width="94" height="94">
                        <path d="M32 8L54 20V44L32 56L10 44V20Z M10 20L32 32L54 20 M32 32V56"/>
                    </svg>
                </div>
                <div class="credits-library-text">
                    <h3><a href="https://github.com/mrdoob/three.js?utm_source=hbhub.noahgajnielsen.dk" target="_blank" rel="noopener noreferrer">Three.js</a></h3>
                    <p>Af mrdoob og bidragydere. 3D-biblioteket, som Doom bliver tegnet med i din browser.</p>
                    <p class="credits-license">MIT-licens</p>
                </div>
            </div>
            <div class="card credits-library">
                <!-- Pengeby's own sign from the game (its Danish logo, assets/games/pengebyGame/images/universe/logo_dk.png) on
                     the sky blue of its front page -->
                <div class="credits-pengeby" aria-hidden="true">
                    <img src="/assets/games/pengebyGame/images/universe/logo_dk.png" alt="">
                </div>
                <div class="credits-library-text">
                    <h3>Pengeby</h3>
                    <p>
                        Af Danske Bank, lavet af Zupa og tekstur. Hele det oprindelige <a href="/games/pengeby/">Pengeby</a>
                        i Spil-sektionen, som det lå på pengeby.dk, med al grafik, lyd og tale. Det er en arkiveret kopi, så
                        spillet stadig kan spilles: HB Hub har ikke ændret spillets kode, men springer forsiden og
                        introfilmen over, så du starter med at vælge din figur, og har tegnet skiltet på billedet af
                        spillet med dansk tekst, fordi kopien havde andre landes. Det kører kun i din browser og husker din
                        figur dér.
                    </p>
                    <p class="credits-license">Ingen licens angivet. Pengeby og al dets grafik, lyd og kode tilhører Danske Bank</p>
                </div>
            </div>
            <div class="card credits-library">
                <!-- A sprite sheet: a grid of squares on PixiJS' pink, one of them lit -->
                <div class="credits-pixi" aria-hidden="true">
                    <svg viewBox="0 0 64 64" width="94" height="94">
                        <path d="M8 8H28V28H8Z M36 8H56V28H36Z M8 36H28V56H8Z"/>
                        <path class="credits-pixi-lit" d="M36 36H56V56H36Z"/>
                    </svg>
                </div>
                <div class="credits-library-text">
                    <h3><a href="https://github.com/pixijs/pixijs?utm_source=hbhub.noahgajnielsen.dk" target="_blank" rel="noopener noreferrer">PixiJS</a></h3>
                    <p>
                        Af Mat Groves, Chad Engler og bidragydere. 2D-biblioteket, som Pengeby bliver tegnet med, med
                        pixi-sound til lyden, pixi-filters til effekterne og @pixi/unsafe-eval, så det kan køre under HB Hubs
                        sikkerhedsregler. HB Hub har rettet to linjer i PixiJS, så alle #-tegn i en adresses søgedel bliver
                        kodet, og alle koloner i dens login-del bliver afkodet.
                    </p>
                    <p class="credits-license">MIT-licens</p>
                </div>
            </div>
            <div class="card credits-library">
                <!-- An easing curve, slow at both ends, on GSAP's green -->
                <div class="credits-gsap" aria-hidden="true">
                    <svg viewBox="0 0 64 64" width="94" height="94">
                        <path d="M8 56C36 56 28 8 56 8"/>
                    </svg>
                </div>
                <div class="credits-library-text">
                    <h3><a href="https://gsap.com/?utm_source=hbhub.noahgajnielsen.dk" target="_blank" rel="noopener noreferrer">GSAP</a></h3>
                    <p>Af GreenSock. Animationerne i Pengeby (TweenMax og PixiPlugin, version 2).</p>
                    <p class="credits-license">GreenSocks standardlicens (gratis brug)</p>
                </div>
            </div>
            <div class="card credits-library">
                <!-- A dollar sign, jQuery's $, on its blue -->
                <div class="credits-jquery" aria-hidden="true">
                    <svg viewBox="0 0 64 64" width="94" height="94">
                        <path d="M44 18C40 12 22 12 22 22C22 32 44 30 44 42C44 52 24 52 20 46 M32 8V56"/>
                    </svg>
                </div>
                <div class="credits-library-text">
                    <h3><a href="https://jquery.com/?utm_source=hbhub.noahgajnielsen.dk" target="_blank" rel="noopener noreferrer">jQuery</a></h3>
                    <p>Af OpenJS Foundation og bidragydere. Bruges af Pengeby til at styre siden og felterne, du skriver i.</p>
                    <p class="credits-license">MIT-licens</p>
                </div>
            </div>
            <p class="credits-fineprint">"QR Code" er et registreret varemærke tilhørende DENSO WAVE INCORPORATED.</p>
            <p class="credits-fineprint">HB Hub har intet med Microsoft at gøre. Windows er et varemærke tilhørende Microsoft Corporation.</p>
            <p class="credits-fineprint">HB Hub har intet med The Tetris Company at gøre. Tetris er et registreret varemærke tilhørende The Tetris Company, LLC.</p>
            <p class="credits-fineprint">HB Hub har intet med Unity Technologies at gøre. Unity er et varemærke tilhørende Unity Technologies.</p>
            <p class="credits-fineprint">HB Hub har intet med id Software, Bethesda eller ZeniMax at gøre. DOOM er et registreret varemærke tilhørende id Software LLC, et ZeniMax Media-selskab.</p>
            <p class="credits-fineprint">HB Hub har intet med Danske Bank at gøre. Pengeby tilhører Danske Bank A/S.</p>
        </section>

        <!-- Lists: where most of the blocked links in assets/urlBlacklist.txt come from (the IP loggers are picked by hand) -->
        <section class="credits-section" id="lists" aria-labelledby="credits-lists-title">
            <p class="home-kicker credits-kicker">Lister</p>
            <h2 id="credits-lists-title">De links, du ikke kan sende.</h2>
            <p class="credits-section-lead">De fleste links i disse lister er blokeret i chatten og i bioer.</p>
            <div class="card credits-library">
                <!-- A long link squeezed into a short one: the long one blurs away on hover, like it does behind a shortener -->
                <div class="credits-short" aria-hidden="true">
                    <span class="credits-short-long"><i></i><i></i><i></i></span>
                    <span class="credits-short-arrow">&darr;</span>
                    <span class="credits-short-link">bit.ly/hb</span>
                </div>
                <div class="credits-library-text">
                    <h3><a href="https://github.com/PeterDaveHello/url-shorteners?utm_source=hbhub.noahgajnielsen.dk" target="_blank" rel="noopener noreferrer">url-shorteners</a></h3>
                    <p>Af Peter Dave Hello. Linkforkortere, som kan skjule, hvor et link i virkeligheden fører hen.</p>
                    <p class="credits-license">CC BY-SA 4.0-licens</p>
                </div>
            </div>
            <div class="card credits-library">
                <!-- A made-up scam address with a "Blocked" stamp on it, which stamps down again on hover -->
                <div class="credits-scam" aria-hidden="true">
                    <span class="credits-scam-url">free-c0ins.io</span>
                    <span class="credits-scam-stamp">Blokeret</span>
                </div>
                <div class="credits-library-text">
                    <h3><a href="https://github.com/CryptoScamDB/blacklist?utm_source=hbhub.noahgajnielsen.dk" target="_blank" rel="noopener noreferrer">CryptoScamDB blacklist</a></h3>
                    <p>Af CryptoScamDB. Kryptosvindel- og phishingsider, lavet om fra dens YAML til en almindelig liste over domæner.</p>
                </div>
            </div>
        </section>

        <!-- Words: where the words Wordle accepts as guesses come from (assets/php/games/wordle/words/). The daily words are picked by hand. -->
        <section class="credits-section" id="words" aria-labelledby="credits-words-title">
            <p class="home-kicker credits-kicker">Ord</p>
            <h2 id="credits-words-title">Alle de ord, du kan gætte.</h2>
            <p class="credits-section-lead">Wordle tjekker dine gæt mod disse ordbøger. Dagens ord bliver valgt fra dem i hånden.</p>
            <div class="card credits-library">
                <!-- A guess on a card, its tiles going green on hover like a solved word -->
                <div class="credits-words" aria-hidden="true">
                    <span class="credits-words-row"><i>w</i><i class="is-present">o</i><i>r</i><i class="is-correct">d</i><i>s</i></span>
                </div>
                <div class="credits-library-text">
                    <h3><a href="https://github.com/dolph/dictionary?utm_source=hbhub.noahgajnielsen.dk" target="_blank" rel="noopener noreferrer">ENABLE</a></h3>
                    <p>Enhanced North American Benchmark Lexicon, en ordliste lavet til ordspil. Dens ord på fem bogstaver er de engelske ord, Wordle godtager.</p>
                    <p class="credits-license">Offentlig ejendom (public domain)</p>
                </div>
            </div>
            <div class="card credits-library">
                <div class="credits-words is-danish" aria-hidden="true">
                    <span class="credits-words-row"><i class="is-correct">b</i><i>j</i><i class="is-present">ø</i><i>r</i><i>n</i></span>
                </div>
                <div class="credits-library-text">
                    <h3><a href="https://www.stavekontrolden.dk?utm_source=hbhub.noahgajnielsen.dk" target="_blank" rel="noopener noreferrer">Stavekontrolden</a></h3>
                    <p>
                        Den danske ordbog fra Foreningen for frit tilgængelige sprogværktøjer, bygget på data fra Det
                        Danske Sprog- og Litteraturselskab. Alle bøjninger af dens ord på fem bogstaver (som "huset" og "spist")
                        er danske ord, Wordle godtager.
                    </p>
                    <p class="credits-license">GPL 2.0-, LGPL 2.1- og MPL 1.1-licenser</p>
                </div>
            </div>
            <p class="credits-fineprint">HB Hubs Wordle er en kopi af Wordle af Josh Wardle. "Wordle" er et varemærke tilhørende The New York Times Company, som intet har med HB Hub at gøre.</p>
        </section>

        <!-- Fonts: the copies in assets/fonts/ (from Google Fonts, Raleway's static weights via Fontsource, each with its license next to it: OFL-*.txt), and Minesweeper's two,
             which came with its code (assets/games/minesweeper/css/). hbhub-superscripts-*.woff2 are Raleway's superscript digits cut out
             of Google's full font (mainStyle.css), renamed as the OFL asks of a changed copy -->
        <section class="credits-section" id="fonts" aria-labelledby="credits-fonts-title">
            <p class="home-kicker credits-kicker">Skrifttyper</p>
            <h2 id="credits-fonts-title">Bogstaverne på hver side.</h2>
            <p class="credits-section-lead">Alle ligger på HB Hubs egen server, så din browser ikke behøver at spørge nogen andre efter dem.</p>
            <div class="card credits-library">
                <!-- A type specimen, going from thin to heavy on hover (Raleway is a variable font) -->
                <div class="credits-font" aria-hidden="true">
                    <span class="credits-font-letters">Aa</span>
                    <span class="credits-font-weights">100 &ndash; 900</span>
                </div>
                <div class="credits-library-text">
                    <h3><a href="https://github.com/impallari/Raleway?utm_source=hbhub.noahgajnielsen.dk" target="_blank" rel="noopener noreferrer">Raleway</a></h3>
                    <p>
                        Af Matt McInerney, Pablo Impallari og Rodrigo Fuenzalida. Den skrifttype, næsten alt på HB Hub er
                        skrevet med, fra den tyndeste vægt til den tungeste. Dens hævede tal (som i 10⁴⁵) har vi klippet ud
                        af den fulde skrifttype i en lille fil for sig, der hedder HB Hub Superscripts.
                    </p>
                    <p class="credits-license">SIL Open Font License 1.1</p>
                </div>
            </div>
            <div class="card credits-library">
                <!-- A knight from the chess letters, standing up straight on hover -->
                <div class="credits-font is-chess" aria-hidden="true">
                    <span class="credits-font-letters">♞</span>
                    <span class="credits-font-weights">♔♕♖♗♘♙</span>
                </div>
                <div class="credits-library-text">
                    <h3><a href="https://github.com/notofonts/symbols?utm_source=hbhub.noahgajnielsen.dk" target="_blank" rel="noopener noreferrer">Noto Sans Symbols 2</a></h3>
                    <p>Af Noto Project Authors, for Google. Kun dens 12 skaktegn, som er brikkerne i skak og på forsidens bræt.</p>
                    <p class="credits-license">SIL Open Font License 1.1</p>
                </div>
            </div>
            <div class="card credits-library">
                <!-- Handwriting, like the notebook on the frontpage (its @font-face is in homepage.css) -->
                <div class="credits-font is-hand" aria-hidden="true">
                    <span class="credits-font-letters">Aa</span>
                    <span class="credits-font-weights">æ ø å</span>
                </div>
                <div class="credits-library-text">
                    <h3><a href="https://github.com/googlefonts/caveat?utm_source=hbhub.noahgajnielsen.dk" target="_blank" rel="noopener noreferrer">Caveat</a></h3>
                    <p>Af Pablo Impallari. Håndskriften i kladdehæftet og på polaroidet på forsiden.</p>
                    <p class="credits-license">SIL Open Font License 1.1</p>
                </div>
            </div>
            <div class="card credits-library">
                <!-- Pixel letters, which go chunky on hover, and one of Minesweeper's numbers in its blue -->
                <div class="credits-font is-pixel" aria-hidden="true">
                    <span class="credits-font-letters">Aa</span>
                    <span class="credits-font-weights">1 2 3</span>
                </div>
                <div class="credits-library-text">
                    <h3><a href="https://www.zone38.net/font/?utm_source=hbhub.noahgajnielsen.dk" target="_blank" rel="noopener noreferrer">Press Start</a></h3>
                    <p>Af codeman38, med bogstaver fra gamle Namco-arkadespil. Tallene på Minesweepers bræt.</p>
                </div>
            </div>
            <div class="card credits-library">
                <!-- A clock's red digits on black, lighting up on hover -->
                <div class="credits-font is-clock" aria-hidden="true">
                    <span class="credits-font-letters">038</span>
                    <span class="credits-font-weights">0123456789</span>
                </div>
                <div class="credits-library-text">
                    <h3>Digital Dismay</h3>
                    <p>Af NALGames. Den røde minetæller og det ur, der står over Minesweepers bræt.</p>
                </div>
            </div>
        </section>

        <!-- Music and sounds: the songs and the recorded sound effects in Growth out of hand, straight from the game's own lists (HBHUB_FARM_MUSIC and HBHUB_FARM_SOUND_PACKS), so a new one is here too -->
        <section class="credits-section" id="music" aria-labelledby="credits-music-title">
            <p class="home-kicker credits-kicker">Musik og lyde</p>
            <h2 id="credits-music-title">Sangene og lydene på gården.</h2>
            <p class="credits-section-lead">Musikken og lydeffekterne i spillet Growth out of hand. Sangene og de optagede lyde er fundet på OpenGameArt og ligger på HB Hubs egen server.</p>
            <div class="credits-library">
                <!-- A record with a green label, turning on hover -->
                <div class="credits-record" aria-hidden="true">
                    <svg viewBox="0 0 64 64" width="94" height="94">
                        <circle class="credits-record-disc" cx="32" cy="32" r="30"/>
                        <circle class="credits-record-groove" cx="32" cy="32" r="24"/>
                        <circle class="credits-record-groove" cx="32" cy="32" r="18"/>
                        <circle class="credits-record-label" cx="32" cy="32" r="11"/>
                        <path class="credits-record-note" d="M30 36V26L37 24V34 M28.5 36.5H29.500 M35.5 34.5H36.500"/>
                    </svg>
                </div>
                <div class="credits-library-text">
                    <h3>Growth out of hand</h3>
                    <p>Tak til dem, der har lavet sangene og givet dem fri. Vi har lavet filerne om til MP3, gjort dem lige høje og klippet stilheden i enderne af.</p>
                    <ul class="credits-songs">
                        <?php foreach (HBHUB_FARM_MUSIC as $creditsSong): ?>
                            <li><a href="https://opengameart.org/content/<?= htmlspecialchars($creditsSong['page']) ?>?utm_source=hbhub.noahgajnielsen.dk" target="_blank" rel="noopener noreferrer"><?= htmlspecialchars($creditsSong['name']) ?></a> af <?= htmlspecialchars($creditsSong['by']) ?></li>
                        <?php endforeach; ?>
                    </ul>
                    <p class="credits-license">CC0 1.0 (public domain)</p>
                </div>
            </div>
            <div class="credits-library">
                <!-- The same record with a sound wave on its label -->
                <div class="credits-record" aria-hidden="true">
                    <svg viewBox="0 0 64 64" width="94" height="94">
                        <circle class="credits-record-disc" cx="32" cy="32" r="30"/>
                        <circle class="credits-record-groove" cx="32" cy="32" r="24"/>
                        <circle class="credits-record-groove" cx="32" cy="32" r="18"/>
                        <circle class="credits-record-label" cx="32" cy="32" r="11"/>
                        <path class="credits-record-note" d="M25 31V33 M28.5 28V36 M32 25.500V38.500 M35.5 28V36 M39 31V33"/>
                    </svg>
                </div>
                <div class="credits-library-text">
                    <h3>Lydeffekterne</h3>
                    <p>Tak til dem, der har optaget lydene og givet dem fri. Vi har klippet dem til, sat nogle af dem sammen og samlet dem i én fil. Resten af spillets lyde laver vi selv.</p>
                    <ul class="credits-songs">
                        <?php foreach (HBHUB_FARM_SOUND_PACKS as $creditsPack): ?>
                            <li><a href="<?= htmlspecialchars(hbHubFarmSoundPackUrl($creditsPack)) ?>?utm_source=hbhub.noahgajnielsen.dk" target="_blank" rel="noopener noreferrer"><?= htmlspecialchars($creditsPack['name']) ?></a> af <?= htmlspecialchars($creditsPack['by']) ?></li>
                        <?php endforeach; ?>
                    </ul>
                    <p class="credits-license">CC0 1.0 (public domain)</p>
                </div>
            </div>
        </section>

        <!-- Logos: other companies' logos on HB Hub's buttons -->
        <section class="credits-section" id="logos">
            <p class="credits-fineprint">Discord og Discord-logoet er varemærker tilhørende Discord Inc. HB Hub er ikke tilknyttet Discord Inc.</p>
        </section>
    </main>
    <?php $hbHubShowSiteFooter = true; include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/footer.php'; ?>
</body>
</html>
