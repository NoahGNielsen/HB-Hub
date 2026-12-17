// Pengeby's own document (games/pengeby/play, in the iframe on games/pengeby/): what pengeby.dk's index.html did in
// inline scripts and onclick attributes, which HB Hub's CSP doesn't run, and saving the game to the account. Loaded in
// the head, before the game's own scripts (assets/games/pengebyGame/), so the settings they read as they load are there
// first; the rest waits for the page, by which time jQuery and the game (game.js) have loaded too.
// - Which country's version this is: siteURL, siteCountry and languageVersion, globals the game reads (Danish).
// - Starting the game: pengeby.dk opened on a front page whose play button started an intro film (intro.js), and the
//   film's end or its skip button called showGame() (game.js). HB Hub skips both and calls showGame() at once, so the
//   game opens on its character screen: your saved character or a new one, or making a new one if none is saved.
//   The sound still works: pixi-sound starts it on the first click in the game.
// - Drawing without a graphics card: the game draws with WebGL, and PixiJS 5 turns WebGL down when the browser would
//   run it on the processor (graphics acceleration turned off, or a driver the browser doesn't trust, like on some
//   school laptops), which stopped the game on an empty blue screen. It's only slower, so that's allowed here. With no
//   WebGL at all the game isn't started, and data-no-webgl on <html> tells the page round the frame (pengeby.js) to
//   say why.
// - Saving: the game keeps everything about the player in one object, `user`, and on pengeby.dk wrote it to
//   localStorage ("pengeby-user") with updateUserCookie() and read it with getUserCookie(), both in game.js. Here those
//   two are swapped for ones that use the account instead (assets/php/games/pengeby/pengeby.php says more):
//   - The saved character comes with the page, as JSON in <script id="pengeby-save" type="application/json"> (null
//     when there's none), so getUserCookie() can hand it to the game straight away, the way localStorage did.
//   - Each updateUserCookie() (the game calls it when something changes: a job paid, a thing bought, a place visited)
//     keeps the new save for getUserCookie() and sends it to games/pengeby/save SAVE_DELAY_MS later, so a few changes
//     in a row are one request. One request at a time; a save made meanwhile goes when it's answered. A save that
//     fails on the way (no connection, a server error, logged out) is sent again after RETRY_DELAY_MS; one the server
//     turns away (4xx) waits for the next change. When the page is hidden or closed, what's left is sent at once
//     (keepalive).
//   - Each save says which character it's for (made: when its first save was, in data-made on #pengeby-save and in the
//     answer to each save). One the account doesn't have any more was reset by a site admin: the server turns the save
//     away (409), and the page loads again with what the account has now, instead of putting the old one back.
//   - A character from before (in localStorage from when Pengeby saved in the browser) becomes the account's the first
//     time the game opens, if the account has none yet, and is deleted from the browser once the server has it. If
//     the account has one already, that's the one that counts, and the browser's is deleted.
//   - The game only saved after checkCookie() found the "cookiesOn=yes" cookie pengeby.dk's cookie banner set, which
//     this archive has no banner for, so checkCookie is swapped for one that says yes (HB Hub sets no cookie for it).
//   - Making a new character: on pengeby.dk the game deleted the old one the moment you started; here it stays saved
//     until the new one is finished and saved over it (the game defers that save itself), so leaving halfway keeps it.
(() => {
    window.siteURL = 'pengeby.dk';
    window.siteCountry = 'DK';
    window.languageVersion = 'dk';

    const SAVE_URL = '/games/pengeby/save';
    const LOCAL_KEY = 'pengeby-user'; // where the game saved before, in the browser
    const SAVE_DELAY_MS = 1000;
    const RETRY_DELAY_MS = 15000;

    let latest = null; // the newest save as JSON text, what getUserCookie() gives the game; null for no character
    let stored = null; // the save the server has, as JSON text
    let made = ''; // which character the account has, as far as this page knows; '' for none
    let fromBrowser = false; // latest is the character moved from localStorage, which is deleted once it's stored
    let timer = null;
    let sending = false;

    /** Deletes the save the game used to keep in the browser (if the browser lets us) */
    const forgetBrowserSave = () => {
        try {
            localStorage.removeItem(LOCAL_KEY);
        } catch {
            // storage turned off: nothing to delete
        }
    };

    /** The JSON text of a save, or null when it isn't a save (anything but an object) */
    const asSave = (text) => {
        try {
            const save = JSON.parse(text);
            return save !== null && typeof save === 'object' && !Array.isArray(save) ? JSON.stringify(save) : null;
        } catch {
            return null;
        }
    };

    /** Sends the newest save in $delay ms, unless one is waiting to go already */
    const later = (delay) => {
        if (timer === null) timer = setTimeout(send, delay);
    };

    /** Sends the newest save to the server, if it hasn't got it. keepalive: the page is going away, send it now */
    const send = (keepalive = false) => {
        clearTimeout(timer);
        timer = null;
        if (latest === null || latest === stored || (sending && !keepalive)) return;

        const save = latest;
        const moving = fromBrowser;
        sending = true;
        fetch(SAVE_URL, {
            method: 'POST',
            headers: { Accept: 'application/json' },
            body: new URLSearchParams({ action: 'save', user: save, made }),
            keepalive,
        })
            .then(async (response) => {
                // Logged out: session.php sends the request on to the login page, which answers 200 with HTML, so
                // only {"saved": true} counts. Sent again later, in case they log in again in another tab.
                if (response.redirected || response.status >= 500) {
                    later(RETRY_DELAY_MS);
                    return;
                }
                if (response.status === 409) { // reset by a site admin: forget it and load what's there now
                    latest = null;
                    stored = null;
                    location.reload();
                    return;
                }
                if (!response.ok) {
                    stored = save; // turned away (Games blocked, too big): not again until the next change
                    return;
                }
                const answer = await response.json();
                if (answer?.saved !== true) throw new Error('not saved');
                stored = save;
                made = answer.made;
                if (moving) {
                    fromBrowser = false;
                    forgetBrowserSave();
                }
            })
            .catch(() => later(RETRY_DELAY_MS))
            .finally(() => {
                sending = false;
                if (latest !== stored) later(SAVE_DELAY_MS);
            });
    };

    // The page is hidden (another tab, the computer locks) or closed: send what's left now
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') send(true);
    });
    window.addEventListener('pagehide', () => send(true));

    document.addEventListener('DOMContentLoaded', () => {
        // The account's character, or the browser's from before if the account has none
        const saved = document.getElementById('pengeby-save');
        latest = asSave(saved?.textContent ?? 'null');
        stored = latest;
        made = saved?.dataset.made ?? '';
        let browserSave = null;
        try {
            browserSave = localStorage.getItem(LOCAL_KEY);
        } catch {
            // storage turned off: nothing from before
        }
        if (browserSave !== null) {
            if (latest === null && asSave(browserSave) !== null) {
                latest = asSave(browserSave);
                fromBrowser = true;
                send();
            } else {
                forgetBrowserSave();
            }
        }

        // The game's own save functions (game.js), swapped before showGame(), which reads the save
        window.checkCookie = () => true;
        window.getUserCookie = () => {
            window.user = latest === null ? null : JSON.parse(latest);
        };
        window.updateUserCookie = () => {
            latest = JSON.stringify(window.user);
            if (latest !== stored) later(SAVE_DELAY_MS);
        };

        // Before anything asks PixiJS about WebGL, as it remembers the answer
        window.PIXI.settings.FAIL_IF_MAJOR_PERFORMANCE_CAVEAT = false;
        if (!window.PIXI.utils.isWebGLSupported()) {
            document.documentElement.toggleAttribute('data-no-webgl', true);
            return;
        }

        window.showGame();
    });
})();
