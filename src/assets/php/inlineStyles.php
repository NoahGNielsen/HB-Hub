<?php
// Puts a page's stylesheets inside the page itself, so its first paint doesn't wait on requests for them. Used by the
// frontpage (index.php), where most first visits land. The other pages link to their stylesheets as usual, so the
// browser can keep them for the next page.
//
// The CSS is read from the real files in assets/css/ on every request, so there's no copy to keep up to date. Relative
// addresses in a url() would count from the page instead of from assets/css/, so they have to start with a / (they all do).
//
// The Content-Security-Policy in src/.htaccess blocks inline styles. A page that uses this sends its own policy instead,
// the same one plus the SHA-256 hash of exactly this CSS, so any other inline style is still blocked. .htaccess leaves
// out its own policy when the page has sent one.

// The policy from src/.htaccess, with %s where the hash goes. Change one, and the other has to follow.
const HBHUB_INLINE_STYLES_CSP = "default-src 'self'; img-src 'self' data: blob: https://*.giphy.com; script-src 'self' 'wasm-unsafe-eval' 'report-sample'; style-src 'self' 'report-sample' '%s'; font-src 'self';";

/**
 * The CSS to put in the page's one <style>, from files in assets/css/ (['mainStyle.css', ...], in the order they'd be
 * linked), and sends the policy that allows it. Call it before any output, and print the CSS exactly as it is: one
 * space more or less and the hash doesn't match, so the browser drops all of it.
 */
function hbHubInlineStyles(array $files): string
{
    $css = '';
    foreach ($files as $file) {
        $css .= file_get_contents(__DIR__ . '/../css/' . $file) . "\n";
    }

    // Comments, indentation and empty lines are a good part of the files, and the browser doesn't need them. This also
    // makes every line break a plain \n, which is what the browser turns them into before it checks the hash.
    $css = preg_replace(['~/\*.*?\*/~s', '~\s*\n\s*~'], ['', "\n"], $css);

    header('Content-Security-Policy: ' . sprintf(HBHUB_INLINE_STYLES_CSP, 'sha256-' . base64_encode(hash('sha256', $css, true))));
    return $css;
}
