// Pengeby's own document (games/pengeby/play, in the iframe on games/pengeby/): what pengeby.dk's index.html did in
// inline scripts and onclick attributes, which HB Hub's CSP doesn't run. Loaded in the head, before the game's own
// scripts (assets/pengebyGame/), so the settings they read as they load are there first; the rest waits for the page,
// by which time jQuery and GSAP (window.$, window.TweenMax) have loaded too.
// - Which country's version this is: siteURL, siteCountry and languageVersion, globals the game reads (Danish).
// - The front page: scaled to small windows (frontpageResize, word for word from pengeby.dk apart from its variables),
//   and the play button, which starts the intro film (startIntro() in intro.js). The button also works with Enter or
//   Space, which pengeby.dk's didn't.
// - The intro film's see-through buttons: subtitles, skip and mute (functions in intro.js).
// - Saving: the game keeps the player's profile in localStorage (pengeby-user) only if checkCookie() finds a
//   "cookiesOn=yes" cookie, which pengeby.dk's cookie banner set and this archive has no banner for. checkCookie (in
//   game.js) is swapped for one that says yes, so the game remembers you without HB Hub setting a cookie.
(() => {
    window.siteURL = 'pengeby.dk';
    window.siteCountry = 'DK';
    window.languageVersion = 'dk';

    /** Scales the front page down to windows under 600 px, keeping it at the bottom (pengeby.dk's own) */
    const frontpageResize = () => {
        const $ = window.jQuery;
        let boxScale = 1;
        if (window.innerHeight < 600 && window.innerWidth < 600) {
            boxScale = Math.min(window.innerHeight / 548, window.innerWidth / 712);
        } else if (window.innerHeight < 600) {
            boxScale = window.innerHeight / 548;
        } else if (window.innerWidth < 600) {
            boxScale = window.innerWidth / 712;
        }
        window.TweenMax.set('#forside-content', { scale: boxScale, transformOrigin: '50% 100%' });
        $('.bubble').toggle(boxScale === 1);
        const tooTall = window.innerHeight < $('.forside-bg').height() * boxScale;
        $('#forside-content').css('marginTop', tooTall ? (0 - (170 * boxScale)) + 'px' : '0px');
    };

    /** Runs fn on a click, or on Enter or Space when it has the focus */
    const onPress = (el, fn) => {
        if (!el) return;
        el.addEventListener('click', fn);
        el.addEventListener('keydown', (event) => {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            event.preventDefault();
            fn();
        });
    };

    document.addEventListener('DOMContentLoaded', () => {
        const $ = window.jQuery;

        window.checkCookie = () => true;

        $(window).on('resize', frontpageResize);
        $('.play-btn').show();
        frontpageResize();

        onPress(document.querySelector('.play-btn'), () => {
            $(window).off('resize', frontpageResize);
            window.startIntro();
        });

        // The film's buttons (intro.js empties #introvideo when the film ends or is skipped, so these go with it)
        onPress(document.getElementById('showVideoSubtitles'), () => window.showVideoSubtitles());
        onPress(document.getElementById('skipintrobtn'), () => window.skipIntro());
        onPress(document.getElementById('mutebtn'), () => window.muteIntro());
    });
})();
