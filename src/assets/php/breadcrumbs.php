<?php
// The breadcrumb trail at the top of the public pages, like "HB Hub / Hjælp / Casino / Blackjack": the help docs
// (docs/top.php), the free games (/play and guestGames/), and the legal pages (legal/). It shows where the page is, and
// the same trail goes along as structured data, so Google can show it in place of the page's address in its results
// (https://developers.google.com/search/docs/appearance/structured-data/breadcrumb).
//
// Both are made from one list, so they always say the same. A new public page calls hbHubBreadcrumbs() right above its
// <h1>. The frontpage, login and sign-up have none, as there's nothing between them and the top, and neither do
// the pages behind the login, which search engines can't open. Styled by .home-crumbs in homepage.css. In Danish, like
// every public page.

const HBHUB_BREADCRUMBS_SITE = 'https://hbhub.noahgajnielsen.dk'; // the structured data needs whole addresses

/**
 * A page's breadcrumb trail, as the HTML to print: the links, and the BreadcrumbList for search engines. The frontpage
 * is always first and isn't in $trail. The last one is the page itself, which isn't a link.
 *
 * The structured data leaves out a step with no page of its own (like "Juridisk"), since every step but the last needs
 * an address there. It's a data block, which browsers never run, so the CSP's ban on inline scripts doesn't touch it,
 * and the slashes in the JSON are escaped, so nothing in it can close the tag.
 *
 * @param list<array{0: string, 1: ?string}> $trail each step's name and path (null for one with no page of its own)
 * @param bool $loggedIn the frontpage sends logged in users on to the chat, unless the link says ?home
 */
function hbHubBreadcrumbs(array $trail, bool $loggedIn = false): string
{
    $trail = [['HB Hub', '/'], ...$trail];
    $last = array_key_last($trail);

    $html = '';
    $items = [];
    foreach ($trail as $index => [$name, $path]) {
        $text = htmlspecialchars($name);
        if ($index === $last) {
            $step = '<span aria-current="page">' . $text . '</span>';
        } elseif ($path === null) {
            $step = '<span>' . $text . '</span>';
        } else {
            $step = '<a href="' . htmlspecialchars($path === '/' && $loggedIn ? '/?home' : $path) . '">' . $text . '</a>';
        }
        $html .= '<li>' . ($index > 0 ? '<span aria-hidden="true">/</span>' : '') . $step . '</li>';

        if ($index === $last || $path !== null) {
            $item = ['@type' => 'ListItem', 'position' => count($items) + 1, 'name' => $name];
            if ($index !== $last) {
                $item['item'] = HBHUB_BREADCRUMBS_SITE . $path; // the last one is the page it's on, so it needs none
            }
            $items[] = $item;
        }
    }

    $structuredData = json_encode([
        '@context' => 'https://schema.org',
        '@type' => 'BreadcrumbList',
        'itemListElement' => $items,
    ], JSON_HEX_TAG | JSON_HEX_AMP | JSON_UNESCAPED_UNICODE);

    return '<nav class="home-crumbs" aria-label="Brødkrummer" lang="da"><ol>' . $html . '</ol>'
        . '<script type="application/ld+json">' . $structuredData . '</script></nav>';
}
