# Pengeby (the original) on HB Hub

This folder is the game behind `games/pengeby/`: the original Danish **Pengeby** from Danske Bank, the browser game
where kids make a character, earn coins doing jobs around town and learn to spend and save them (pengeby.dk, built by
Zupa and tekstur, about 2019: `game.js` says version 1.3, PixiJS 5.2.0). Pengeby and all of its art, sound and code
belong to Danske Bank; HB Hub hosts this copy so the game can still be played, and changes none of the game's own code.

`games/pengeby/play.php` is the page the game runs in (pengeby.dk's `index.html`, rewritten for HB Hub's CSP), shown in
an iframe on `games/pengeby/`. It sets `<base href="/assets/games/pengebyGame/">`, because the game asks for its files with
addresses relative to the page.

## Where the files are from

- `wp-content/themes/pengeby2018/` - the front page's stylesheets and pictures and the game's scripts (`game.js`,
  `intro.js`, PixiJS 5.2.0 + pixi-sound 3.0.4, `cookies.js`, `plugins.js`), from the owner's archive,
  https://github.com/NoahGNielsen/OG-Pengeby-Game (tag `1.0.0`). Its Modernizr isn't here: the game never uses it,
  and it writes inline `<style>`s the CSP blocks.
- `images/`, `files/` (the speech, in Danish), `sounds/`, `gameadmin/getcontent/` (all the game's Danish texts, which
  it fetches as JSON) - downloaded from the copy at https://streetyyeet.github.io/rahamaa/, which the archive's page
  came from, on 14 December 2026: every file the game's code, its texts and its sprite sheets name, and every file of
  the Lithuanian version (Pinigenai) the copy also had. 993 files.
- `images/universe/logo_dk.png` - from a copy of the Lithuanian version: the streetyyeet copy's says "RAHAMAA" (the
  Finnish name) instead of "PENGEBY".
- `vendor/` - what pengeby.dk loaded from CDNs, which HB Hub's CSP doesn't allow: jQuery 3.3.1 (code.jquery.com, MIT,
  `jquery-LICENSE.txt`), GSAP 2.0.1's TweenMax and PixiPlugin (cdnjs, GreenSock's standard "no charge" license), and
  pixi-filters 2.6.1 (jsDelivr, MIT, `pixi-filters-LICENSE.txt`). Also `@pixi/unsafe-eval` 5.2.1 (jsDelivr, MIT, same
  license as PixiJS, `pixi-LICENSE.txt`): PixiJS 5 builds its shaders' code with `new Function`, which the CSP blocks,
  and this module (PixiJS's own, for exactly that) swaps that for code that doesn't. 5.2.0 of it was never published;
  5.2.1 patches the same two functions.

## What HB Hub changed

None of the game's own code. Only:

- `wp-content/themes/pengeby2018/img/dk/sign.png`, `bubble.png` and `gotogame.png`: the archive's were other
  countries' (the sign said "RAHAMAA", the bubble and the play button were in Estonian), so HB Hub drew Danish ones on
  the same pictures: "PENGEBY" in the Danish logo's white and yellow, "Prøv det nye bondegårdsspil!" and "KLIK HER OG
  BEGYND AT SPILLE". The front page isn't shown any more (see below), but the sign is on the game's tile on the
  Games home (`assets/images/games/pengebyCover.jpg`).
- The front page and the intro film are skipped: `play.php` leaves out their markup and `intro.js`, and
  `pengebyFrame.js` calls the game's `showGame()` as soon as the page has loaded, which is what the film's skip button
  did. The game opens on its character screen. Their files (`img/forside*.jpg`, `img/dk/`, `images/Pengeby_Intro_dk.mp4`,
  `js/intro.js`, `gameadmin/getcontent/intro.json`) are still here, unused.
- pengeby.dk's inline script and onclick attributes are in `assets/js/pengebyFrame.js`, and its inline styles in
  `assets/css/pengebyFrame.css` (the CSP runs neither inline). Its maintenance notice and the jQuery fallback from
  another site are gone.
- Saving is on the player's HB Hub account instead of in the browser: `pengebyFrame.js` swaps the game's
  `getUserCookie()` and `updateUserCookie()`, which read and wrote the `user` object to localStorage
  (`pengeby-user`), for ones that read it from the page and send it to the server (`games/pengeby/save`). It also
  swaps `checkCookie()` for one that says yes: the game only saves after pengeby.dk's cookie banner set a cookie, and
  the archive has no banner.
- PixiJS draws without a graphics card too: `pengebyFrame.js` sets its `FAIL_IF_MAJOR_PERFORMANCE_CAVEAT` setting to
  false before the game starts. It's true by default, which stopped the game on an empty blue screen in browsers with
  graphics acceleration off. With no WebGL at all the game isn't started, and the page says why.
- Two lines of PixiJS (`pixi.js`, in the URL polyfill's `Url.prototype.format()`), which GitHub's code scanning flagged
  (`js/incomplete-sanitization`): every `#` in an address's query is escaped, and every `%3A` in its `user:password` part
  is turned back into `:`, not just the first. Do it again if the file is replaced.

## What's missing

Eight pictures neither copy has, and archive.org couldn't be reached for them: seven of the family game's backgrounds
(`images/monopoly/monoGameCity{Spring,Summer,Fall}.png` and `monoGameCountry{Spring,Summer,Fall,Winter}.png`; only
`monoGameCityWinter.png` is here) and `images/egypt/egyptIntroMobileBG.png` (only on phones and tablets). The game draws
nothing where one is missing and goes on. Put them in these folders under the same names if they turn up.
