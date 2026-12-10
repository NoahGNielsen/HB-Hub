// Effects: how much the games and the casino move and glow, from the "Effects" choice in the settings' Gambling and
// Games panel (effects in userSettings, hbHubEffectsSetting() in assets/php/userSettings.php). header.php loads this on
// every page, as the first of its scripts, and puts the choice in <meta name="hbhub-effects">: one of
// - maxPerformance: everything holds still. All the "less motion" versions below, plus every CSS animation and
//   transition cut to nothing (the rule for :root[data-effects="maxPerformance"] in mainStyle.css), the canvas games
//   drawn at one pixel per CSS pixel and without their shadows (canvasRatio(), shadows)
// - performance: the games' "less motion" versions, the ones they already have for prefers-reduced-motion (Ore Mining
//   Inc.'s drones and buildings hold still, no confetti or sparks, the roulette wheel and slot reels stop at once...)
// - auto: the default. As the site always was (so the "less motion" versions only when the computer asks for less
//   motion), unless the page really can't keep up with the effects: when the frame rate stays very low for several
//   seconds, it turns into performance there and then, and stays that way in the tab. See watchFrameRate().
// - quality: every effect on, even when the computer asks for less motion or looks weak, and the canvas games drawn at
//   least twice as sharp as the screen (smoother edges)
// - normal: what header.php puts on the pages that aren't games or casino (the chat, the settings...), so nothing changes
//   there. Same as auto on a fast computer.
//
// It works through what the pages already have: every stylesheet's @media (prefers-reduced-motion: ...) blocks are
// switched to always or never apply (forceMotionQueries()), and the games' scripts read window.hbHubEffects instead of
// asking the browser themselves:
//   hbHubEffects.chosen        the choice above
//   hbHubEffects.level         what it comes to here: maxPerformance, performance, normal or quality (auto turned into
//                              one; it can go from normal to performance while the page is open)
//   hbHubEffects.reducedMotion like matchMedia('(prefers-reduced-motion: reduce)'): .matches (and addEventListener).
//                              .matches can turn true while the page is open (auto, see above), so a script that reads
//                              it each time follows along; one that kept it in a constant does on the next page
//   hbHubEffects.canvasRatio() the devicePixelRatio to size a canvas with
//   hbHubEffects.shadows       whether a canvas game draws its shadows (shadowBlur is slow without a graphics card)
// The level is also on <html data-effects="...">, for CSS.
//
// When auto has turned the effects down, that's kept in session storage (hbHubEffectsAuto: "lowFps"), so the next pages
// in the tab start with them down instead of being slow for a few seconds first. Nothing is sent anywhere.
//
// auto used to guess from the computer instead (2 cores or fewer, 2 GB of memory or less, or no graphics card meant
// performance), which turned the effects down on lots of school computers that ran them fine. Tabs from then can still
// have "performance" or "normal" saved: those are ignored, so they're measured like any other.
(() => {
    const AUTO_KEY = 'hbHubEffectsAuto';
    const AUTO_LOW = 'lowFps';
    const CHOICES = ['maxPerformance', 'performance', 'auto', 'quality', 'normal'];
    // auto turns the effects down when the page draws fewer than LOW_FPS frames a second for LOW_SECONDS seconds in a
    // row. Kept low on purpose: a game that's a bit choppy is still better with its effects than without them, so it's
    // only for computers where the page is close to unusable. The first WARM_UP_MS after the page opens (or comes back
    // into view) don't count, because loading the page always makes a few slow frames, however fast the computer.
    const LOW_FPS = 10;
    const LOW_SECONDS = 5;
    const WARM_UP_MS = 3000;
    // A media feature that's always true, and one that's always false (a browser without "not (...)" reads the whole
    // query as not all, which is false too)
    const ALWAYS = '(min-width: 0px)';
    const NEVER = '(not (min-width: 0px))';

    const meta = document.querySelector('meta[name="hbhub-effects"]');
    const chosen = CHOICES.includes(meta?.content) ? meta.content : 'normal';
    const osReducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

    /**
     * What auto starts as: performance when an earlier page in this tab already turned the effects down, normal
     * otherwise (and then watchFrameRate() keeps an eye on it).
     */
    const autoLevel = () => {
        try {
            return sessionStorage.getItem(AUTO_KEY) === AUTO_LOW ? 'performance' : 'normal';
        } catch {
            return 'normal'; // no session storage (blocked): every page measures for itself
        }
    };

    // Both can change once while the page is open: auto going from normal to performance (lowerEffects())
    let level = chosen === 'auto' ? autoLevel() : chosen;
    // Whether the "less motion" versions are on: always, never, or (null) as the computer asks
    const forcedMotionFor = (lvl) => (lvl === 'maxPerformance' || lvl === 'performance' ? true : lvl === 'quality' ? false : null);
    let forcedMotion = forcedMotionFor(level);

    const reducedMotion = Object.freeze({
        get matches() {
            return forcedMotion ?? osReducedMotion.matches;
        },
        media: '(prefers-reduced-motion: reduce)',
        // Only the computer's own setting changes it with an event (when it's forced, nothing does)
        addEventListener: (...args) => osReducedMotion.addEventListener(...args),
        removeEventListener: (...args) => osReducedMotion.removeEventListener(...args),
    });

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
        get level() {
            return level;
        },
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

    // This runs deferred, so the stylesheets in <head> have loaded; ones added later are caught as they load (and skipped
    // while nothing is forced)
    for (const sheet of document.styleSheets) forceMotionQueries(sheet);
    document.addEventListener('load', (event) => {
        if (event.target instanceof HTMLLinkElement && event.target.rel === 'stylesheet') forceMotionQueries(event.target.sheet);
    }, true);

    /**
     * auto's switch from normal to performance, there and then: the stylesheets' "less motion" blocks switched on, the
     * level on <html>, reducedMotion.matches true, and saved for the tab's next pages. Tells the games with an
     * effects:lowered event on document ({detail: {fps}}), for Ore Mining Inc.'s crash reports.
     */
    const lowerEffects = (fps) => {
        level = 'performance';
        forcedMotion = forcedMotionFor(level);
        document.documentElement.dataset.effects = level;
        for (const sheet of document.styleSheets) forceMotionQueries(sheet);
        try {
            sessionStorage.setItem(AUTO_KEY, AUTO_LOW);
        } catch {
            // no session storage: the next page measures again
        }
        document.dispatchEvent(new CustomEvent('effects:lowered', { detail: { fps } }));
    };

    /**
     * For auto: counts the frames the page draws, a second at a time, while it's in view, and calls lowerEffects() once
     * LOW_SECONDS seconds in a row came out under LOW_FPS. A hidden tab draws nothing, so the count starts over (warm-up
     * included) when it comes back. Stops for good once it has turned the effects down.
     */
    const watchFrameRate = () => {
        let countFrom = 0; // when the second being counted started (performance.now() ms)
        let frames = 0;
        let lowSeconds = 0;
        // Which counting run is the live one: a frame asked for before the tab was hidden can still come once it's back,
        // after visibilitychange has started a new run, and would count every frame twice
        let run = 0;
        const restart = () => {
            countFrom = performance.now() + WARM_UP_MS;
            frames = 0;
            lowSeconds = 0;
            run++;
        };
        const counter = (myRun) => (now) => frame(now, myRun);
        const frame = (now, myRun) => {
            if (myRun !== run || document.hidden) return; // visibilitychange starts it again
            if (now >= countFrom) {
                frames++;
                const elapsed = now - countFrom;
                if (elapsed >= 1000) {
                    const fps = (frames - 1) * 1000 / elapsed; // the first frame only marks the start
                    lowSeconds = fps < LOW_FPS ? lowSeconds + 1 : 0;
                    if (lowSeconds >= LOW_SECONDS) {
                        lowerEffects(Math.round(fps));
                        return;
                    }
                    countFrom = now;
                    frames = 1;
                }
            }
            requestAnimationFrame(counter(myRun));
        };
        const onVisibility = () => {
            if (document.hidden || level !== 'normal') return;
            restart();
            requestAnimationFrame(counter(run));
        };
        document.addEventListener('visibilitychange', onVisibility);
        onVisibility();
    };

    if (chosen === 'auto' && level === 'normal') watchFrameRate();
})();
