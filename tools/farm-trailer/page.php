<?php
// Prints the real page of Growth out of hand (src/games/growth-out-of-hand/index.php) as HTML, for the trailer's recordings. Called by
// record.py as: php page.php
//
// Nobody is logged in and there's no database here, so the lines in the page that need those are swapped for ones that don't, and the site's
// top bar, side menu and footer are left out. Everything else is the page as it is, with the game's real numbers. If one of the
// lines has been changed since, it stops and says which, instead of recording something wrong.
declare(strict_types=1);

$root = str_replace('\\', '/', dirname(__DIR__, 2)) . '/src';
$_SERVER['DOCUMENT_ROOT'] = $root;
$_SERVER['HTTP_HOST'] = 'localhost';
$_SERVER['REQUEST_URI'] = '/games/growth-out-of-hand/';
$hbHubUser = ['userId' => 0, 'userName' => 'Trailer', 'userSettings' => null];

$head = '<meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><meta name="color-scheme" content="dark">'
    . '<link rel="stylesheet" href="/assets/css/mainStyle.css"><meta name="hbhub-effects" content="normal"><script src="/assets/js/effects.js" defer></script>';
$swaps = [
    "require_once \$_SERVER['DOCUMENT_ROOT'] . '/assets/php/session.php';" => '',
    "require_once \$_SERVER['DOCUMENT_ROOT'] . '/assets/php/games/access.php';" => '',
    'hbHubGamesPage($hbHubUser);' => '',
    "<?php include \$_SERVER['DOCUMENT_ROOT'] . '/assets/php/header.php'; ?>" => $head,
    "<?php include \$_SERVER['DOCUMENT_ROOT'] . '/assets/php/navPanel.php'; ?>" => '',
    "<?php include \$_SERVER['DOCUMENT_ROOT'] . '/assets/php/footer.php'; ?>" => '',
    "hbHubFarmChatReadId(hbHubDatabase(), (int) \$hbHubUser['userId'])" => '0',
    'hbHubFarmTesters(hbHubDatabase())' => "array_map(static fn (string \$name): array => ['name' => \$name, 'skin' => null, 'hat' => null], HBHUB_FARM_TESTERS)",
];
$page = file_get_contents($root . '/games/growth-out-of-hand/index.php');
foreach ($swaps as $from => $to) {
    if (substr_count($page, $from) !== 1) {
        fwrite(STDERR, "page.php: this line isn't in the game's page just once any more: $from\n");
        exit(1);
    }
    $page = str_replace($from, $to, $page);
}
if (str_contains($page, 'hbHubDatabase(')) {
    fwrite(STDERR, "page.php: the game's page uses the database somewhere new. Swap that line here too.\n");
    exit(1);
}
eval('?>' . $page);
