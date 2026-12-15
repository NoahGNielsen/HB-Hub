// Pengeby's own document (games/pengeby/play, in the iframe on games/pengeby/): what pengeby.dk's index.html did in
// inline scripts and onclick attributes, which HB Hub's CSP doesn't run. Loaded in the head, before the game's own
// scripts (assets/pengebyGame/), so the settings they read as they load are there first; the rest waits for the page,
// by which time jQuery and the game (game.js) have loaded too.
// - Which country's version this is: siteURL, siteCountry and languageVersion, globals the game reads (Danish).
// - Starting the game: pengeby.dk opened on a front page whose play button started an intro film (intro.js), and the
//   film's end or its skip button called showGame() (game.js). HB Hub skips both and calls showGame() at once, so the
//   game opens on its character screen: your saved character or a new one, or making a new one if none is saved.
//   The sound still works: pixi-sound starts it on the first click in the game.
// - Saving: the game keeps the player's profile in localStorage (pengeby-user) only if checkCookie() finds a
//   "cookiesOn=yes" cookie, which pengeby.dk's cookie banner set and this archive has no banner for. checkCookie (in
//   game.js) is swapped for one that says yes, so the game remembers you without HB Hub setting a cookie.
(() => {
    window.siteURL = 'pengeby.dk';
    window.siteCountry = 'DK';
    window.languageVersion = 'dk';

    document.addEventListener('DOMContentLoaded', () => {
        window.checkCookie = () => true; // before showGame(), which asks it
        window.showGame();
    });
})();
