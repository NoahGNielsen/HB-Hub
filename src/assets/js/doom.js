// Doom (games/doom/): scrolls the page to the game when you click it. The game's box (.doom-screen) is as tall as the
// screen under the top bar (assets/css/doom.css), so with the back link, title and intro above it, its bottom is off
// the screen until you scroll. A click on it (to play, or in its menu) scrolls the page so the whole box shows, its
// scroll-margin-top keeping it clear of the top bar. The game itself (assets/games/doomGame/) is left alone: it listens for
// clicks on its canvas, which run before this one bubbles up to the box, so a menu tap is read where it was clicked.
// Smooth unless the computer or the settings ask for less motion (hbHubEffects, assets/js/effects.js); nothing happens
// when the box already fits.
(() => {
    const box = document.querySelector('.doom-screen');
    if (!box) return;

    /** True when the whole box is on the screen, under the top bar */
    const fits = () => {
        const rect = box.getBoundingClientRect();
        const top = parseFloat(getComputedStyle(box).scrollMarginTop) || 0;
        return rect.top >= top - 1 && rect.bottom <= window.innerHeight + 1;
    };

    box.addEventListener('click', () => {
        if (fits()) return;
        const reduce = window.hbHubEffects?.reducedMotion.matches ?? false;
        box.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' });
    });
})();
