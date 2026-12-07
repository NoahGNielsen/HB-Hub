// Slope: starts the game on games/slope/. The game itself is Slope's Unity WebGL build in assets/slopeGame/: this only
// hands Unity's loader (assets/slopeGame/js/unityloader41.js, loaded before this with defer) the element to draw in
// ([data-slope-game], #gameContainer) and the address of the build's config (its data-slope-config, slope.json).
// UnityProgress (assets/slopeGame/js/UnityProgress.js) draws the logo and loading bar while the files download.
// This used to be an inline <script>, which the CSP blocks.
(() => {
    const container = document.querySelector('[data-slope-game]');
    if (!container || typeof UnityLoader === 'undefined') return;

    // The loader wants the element's id, and adds the canvas inside it
    UnityLoader.instantiate(container.id, container.dataset.slopeConfig, { onProgress: UnityProgress });
})();
