// Pengeby (games/pengeby/): fits the game to its box, and scrolls the page to it when you click it.
// - The game runs in an iframe that's always 1024 x 704, the size it draws at (GAME_WIDTH in
//   assets/games/pengebyGame/.../js/game.js). Its box (.pengeby-screen) is as wide as the page's column, in the same shape
//   (assets/css/pengeby.css), so this sets --pengeby-scale on the box to its width over 1024 whenever it changes size,
//   and the CSS scales the frame by that. The game inside never knows: its window stays 1024 x 704.
// - The box is as tall as the screen under the top bar, so with the back link, title and intro above it, its bottom is
//   off the screen until you scroll. A click in the game (picking a character, or on its buttons) scrolls the page so the whole
//   box shows, like Doom's (assets/js/doom.js), its scroll-margin-top keeping it clear of the top bar. A click inside
//   the frame never reaches this page, but the frame is on the same site, so this listens in its document once it has
//   loaded; the game is left alone, and reads the click where it was made. Smooth unless the computer or the settings
//   ask for less motion (hbHubEffects, assets/js/effects.js); nothing happens when the box already fits.
// - When the browser has no WebGL the game can't start, and pengebyFrame.js puts data-no-webgl on the frame's <html>.
//   Then the message about it ([data-pengeby-no-webgl]) is shown instead of the box.
(() => {
    const box = document.querySelector('.pengeby-screen');
    const frame = box?.querySelector('iframe');
    if (!box || !frame) return;

    const noWebgl = document.querySelector('[data-pengeby-no-webgl]');
    const GAME_WIDTH = 1024;

    /** Scales the frame to the box's width */
    const fit = () => box.style.setProperty('--pengeby-scale', String(box.clientWidth / GAME_WIDTH));
    new ResizeObserver(fit).observe(box);
    fit();

    /** True when the whole box is on the screen, under the top bar */
    const fits = () => {
        const rect = box.getBoundingClientRect();
        const top = parseFloat(getComputedStyle(box).scrollMarginTop) || 0;
        return rect.top >= top - 1 && rect.bottom <= window.innerHeight + 1;
    };

    /** Scrolls the page to the box, unless it fits already */
    const reveal = () => {
        if (fits()) return;
        const reduce = window.hbHubEffects?.reducedMotion.matches ?? false;
        box.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' });
    };

    // Each time the frame loads its document (a reload inside it brings a new one)
    const listen = () => {
        const game = frame.contentDocument;
        game?.addEventListener('click', reveal);
        if (noWebgl && game?.documentElement.hasAttribute('data-no-webgl')) {
            noWebgl.hidden = false;
            box.hidden = true;
        }
    };
    frame.addEventListener('load', listen);
    if (frame.contentDocument?.readyState === 'complete') listen();
})();
