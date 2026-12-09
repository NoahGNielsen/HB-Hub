// Effects: how much the games and the casino move and glow, from the "Effects" choice in the settings' Gambling and
// Games panel (effects in userSettings, hbHubEffectsSetting() in assets/php/userSettings.php). header.php loads this on
// every page, as the first of its scripts, and puts the choice in <meta name="hbhub-effects">: one of
// - maxPerformance: everything holds still. All the "less motion" versions below, plus every CSS animation and
//   transition cut to nothing (the rule for :root[data-effects="maxPerformance"] in mainStyle.css), the canvas games
//   drawn at one pixel per CSS pixel and without their shadows (canvasRatio(), shadows)
// - performance: the games' "less motion" versions, the ones they already have for prefers-reduced-motion (Ore Mining
//   Inc.'s drones and buildings hold still, no confetti or sparks, the roulette wheel and slot reels stop at once...)
// - auto: the default. As the site always was (so the "less motion" versions only when the computer asks for less
//   motion), unless the computer looks too weak for the effects: then it's performance. See autoLevel().
// - quality: every effect on, even when the computer asks for less motion or looks weak, and the canvas games drawn at
//   least twice as sharp as the screen (smoother edges)
// - normal: what header.php puts on the pages that aren't games or casino (the chat, the settings...), so nothing changes
//   there. Same as auto on a fast computer.
//
// It works through what the pages already have: every stylesheet's @media (prefers-reduced-motion: ...) blocks are
// switched to always or never apply (forceMotionQueries()), and the games' scripts read window.hbHubEffects instead of
// asking the browser themselves:
//   hbHubEffects.chosen        the choice above
//   hbHubEffects.level         what it comes to here: maxPerformance, performance, normal or quality (auto turned into one)
//   hbHubEffects.reducedMotion like matchMedia('(prefers-reduced-motion: reduce)'): .matches (and addEventListener)
//   hbHubEffects.canvasRatio() the devicePixelRatio to size a canvas with
//   hbHubEffects.shadows       whether a canvas game draws its shadows (shadowBlur is slow without a graphics card)
// The level is also on <html data-effects="...">, for CSS.
//
// auto's answer is kept in session storage (hbHubEffectsAuto: "performance" or "normal"), so the graphics card is only
// looked up once a tab. Nothing is sent anywhere.
(() => {
    const AUTO_KEY = 'hbHubEffectsAuto';
    const CHOICES = ['maxPerformance', 'performance', 'auto', 'quality', 'normal'];
    // The "graphics cards" that are really the processor drawing everything itself (the same list as Ore Mining Inc.'s
    // drawLess() in spaceOreMiner.js): Windows without a driver for the real card, and Chrome's and Linux's own ones
    const SOFTWARE_GPU = /Basic Render Driver|SwiftShader|llvmpipe|softpipe|Software Adapter/i;
    // A media feature that's always true, and one that's always false (a browser without "not (...)" reads the whole
    // query as not all, which is false too)
    const ALWAYS = '(min-width: 0px)';
    const NEVER = '(not (min-width: 0px))';

    const meta = document.querySelector('meta[name="hbhub-effects"]');
    const chosen = CHOICES.includes(meta?.content) ? meta.content : 'normal';
    const osReducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

    /**
     * The graphics card's name, or null when the browser won't say (no WebGL, or it hides it).
     */
    const graphicsCard = () => {
        try {
            const gl = document.createElement('canvas').getContext('webgl');
            if (!gl) return null;
            const info = gl.getExtension('WEBGL_debug_renderer_info');
            const name = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
            gl.getExtension('WEBGL_lose_context')?.loseContext(); // give the context straight back
            return typeof name === 'string' ? name : null;
        } catch {
            return null;
        }
    };

    /**
     * What auto comes to: performance on a computer that looks too weak for the effects, normal otherwise. Weak is no
     * graphics card to draw with (the processor does it, which is what made Ore Mining Inc. freeze on some school
     * computers), 2 processor cores or fewer, or 2 GB of memory or less (only Chrome and Edge say). Brave makes up the
     * number of cores, so that's not asked there.
     */
    const autoLevel = () => {
        try {
            const saved = sessionStorage.getItem(AUTO_KEY);
            if (saved === 'performance' || saved === 'normal') return saved;
        } catch {
            // no session storage (blocked): just works it out again
        }
        const isBrave = typeof navigator.brave === 'object' && navigator.brave !== null;
        const cores = isBrave ? 0 : navigator.hardwareConcurrency || 0;
        const memory = navigator.deviceMemory || 0;
        const isWeak = (cores > 0 && cores <= 2) || (memory > 0 && memory <= 2) || SOFTWARE_GPU.test(graphicsCard() ?? '');
        const level = isWeak ? 'performance' : 'normal';
        try {
            sessionStorage.setItem(AUTO_KEY, level);
        } catch {
            // see above
        }
        return level;
    };

    const level = chosen === 'auto' ? autoLevel() : chosen;
    // Whether the "less motion" versions are on: always, never, or (null) as the computer asks
    const forcedMotion = level === 'maxPerformance' || level === 'performance' ? true : level === 'quality' ? false : null;

    const reducedMotion = forcedMotion === null ? osReducedMotion : {
        matches: forcedMotion,
        media: '(prefers-reduced-motion: reduce)',
        addEventListener() {}, // it never changes while the page is open
        removeEventListener() {},
    };

    /**
     * Turns a stylesheet's @media (prefers-reduced-motion: reduce) blocks always on (and its no-preference ones off),
     * or the other way round for quality. Only the prefers-reduced-motion part of a query is swapped, so
     * "(hover: hover) and (prefers-reduced-motion: no-preference)" still asks about hover. Each sheet only once.
     */
    const done = new WeakSet();
    const forceMotionQueries = (sheet) => {
        if (forcedMotion === null || !sheet || done.has(sheet)) return;
        done.add(sheet);
        const reduce = forcedMotion ? ALWAYS : NEVER;
        const noPreference = forcedMotion ? NEVER : ALWAYS;
        const walk = (rules) => {
            for (const rule of rules) {
                if (rule instanceof CSSMediaRule && rule.media.mediaText.includes('prefers-reduced-motion')) {
                    rule.media.mediaText = rule.media.mediaText
                        .replace(/\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)/g, reduce)
                        .replace(/\(\s*prefers-reduced-motion\s*:\s*no-preference\s*\)/g, noPreference);
                }
                if (rule.cssRules) walk(rule.cssRules); // @media, @supports and @layer blocks inside each other
            }
        };
        try {
            walk(sheet.cssRules);
        } catch {
            // another site's stylesheet (the fonts) can't be read, and has none of these anyway
        }
    };

    window.hbHubEffects = Object.freeze({
        chosen,
        level,
        reducedMotion,
        shadows: level !== 'maxPerformance',
        /**
         * The devicePixelRatio to size a canvas with: 1 for maxPerformance (a quarter of the pixels on a 2x screen),
         * at least 2 for quality (drawn bigger and shrunk, so edges come out smoother), the screen's own otherwise.
         */
        canvasRatio() {
            const ratio = window.devicePixelRatio || 1;
            if (level === 'maxPerformance') return 1;
            if (level === 'quality') return Math.max(ratio, 2);
            return ratio;
        },
    });
    document.documentElement.dataset.effects = level;

    if (forcedMotion !== null) {
        // This runs deferred, so the stylesheets in <head> have loaded; ones added later are caught as they load
        for (const sheet of document.styleSheets) forceMotionQueries(sheet);
        document.addEventListener('load', (event) => {
            if (event.target instanceof HTMLLinkElement && event.target.rel === 'stylesheet') forceMotionQueries(event.target.sheet);
        }, true);
    }
})();
