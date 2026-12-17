// Slope: starts the game on games/slope/, and sends each game's score to the server for the leaderboard. The game itself
// is Slope's Unity WebGL build in assets/games/slopeGame/: this hands Unity's loader (assets/games/slopeGame/js/unityloader41.js,
// loaded before this with defer) the element to draw in ([data-slope-game], #gameContainer) and the address of the
// build's config (its data-slope-config, slope.json). UnityProgress (assets/games/slopeGame/js/UnityProgress.js) draws the
// logo and loading bar while the files download. This used to be an inline <script>, which the CSP blocks.
//
// The score: we can't change the build, but it tells us enough from outside.
// - It calls window.LoadAd() every time the ball dies (and ShowAd() now and then): hooks for Y8's ads, which do
//   nothing unless the page has them. We fill LoadAd in to know a game just ended.
// - Straight after, it saves Unity's PlayerPrefs, which Unity writes as one file ("/idbfs/<hash>/PlayerPrefs") into
//   IndexedDB. Watching IDBObjectStore.put for that file gives us the save, and "IdNetApi.CurrentScore<id>" in it is
//   the game that just ended (an int; "HighScoreSlope" is the best).
// So after a LoadAd, the next save's CurrentScore is sent to games/slope/move as finish, with the game id from
// data-slope-game ({"game": id}); the answer has the next id. The server only throws out scores that can't be real
// (assets/php/games/slope/slope.php), and [data-slope-note] says so when one doesn't count.
//
// The sound: the build plays everything through one Web Audio AudioContext, which it makes itself. Before the loader
// runs, AudioContext is swapped for one that hands the build a gain node as its .destination, so the Sound button
// ([data-slope-sound]) can turn that node's volume to 0. Remembered in localStorage as hbHubSlopeSound ('on'/'off').
(() => {
    const container = document.querySelector('[data-slope-game]');
    if (!container || typeof UnityLoader === 'undefined') return;

    const note = document.querySelector('[data-slope-note]');
    const SAVE_WAIT_MS = 5000; // a save that comes later than this after LoadAd isn't the game's
    const DEATH_GAP_MS = 1500; // a second LoadAd sooner than this is the same death
    let gameId = null;
    try {
        gameId = JSON.parse(container.dataset.slopeGame).game;
    } catch {
        // No game (an old page): the game still runs, only nothing is sent
    }
    let diedAt = 0; // when LoadAd was last called, while its save is still to come (0: none)
    let lastDeath = 0;
    let queue = Promise.resolve(); // the reports, one after the other

    /**
     * Reads Unity's PlayerPrefs file: "UnityPrf" and 8 more bytes, then for each key its length (one byte), its name,
     * and a type byte: 0xFE an int and 0xFD a float (4 bytes, little-endian), otherwise a string, the byte being its
     * length (or 0x80 and a 4-byte length). Returns {key: value}, or null when it isn't one.
     */
    const readPrefs = (bytes) => {
        const text = new TextDecoder();
        if (text.decode(bytes.subarray(0, 8)) !== 'UnityPrf') return null;
        const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
        const prefs = {};
        let i = 16;
        while (i < bytes.length) {
            const keyLength = bytes[i++];
            const key = text.decode(bytes.subarray(i, i + keyLength));
            i += keyLength;
            const type = bytes[i++];
            if (type === 0xfe || type === 0xfd) {
                if (i + 4 > bytes.length) return null;
                prefs[key] = type === 0xfe ? view.getInt32(i, true) : view.getFloat32(i, true);
                i += 4;
            } else {
                let length = type;
                if (type === 0x80) {
                    if (i + 4 > bytes.length) return null;
                    length = view.getInt32(i, true);
                    i += 4;
                }
                if (length < 0 || i + length > bytes.length) return null;
                prefs[key] = text.decode(bytes.subarray(i, i + length));
                i += length;
            }
        }
        return prefs;
    };

    /** Shows (or hides, with '') the line above the game. */
    const say = (message) => {
        if (!note) return;
        note.textContent = message;
        note.hidden = message === '';
    };

    /** POSTs to games/slope/move, and returns the JSON answer (with its HTTP status as .status). */
    const post = async (fields) => {
        const response = await fetch('/games/slope/move', {
            method: 'POST',
            headers: { Accept: 'application/json' },
            body: new URLSearchParams(fields),
        });
        const answer = await response.json().catch(() => ({}));
        answer.status = response.status;
        return answer;
    };

    /** Sends the game's score, and takes the next game's id from the answer. */
    const report = (score) => {
        queue = queue.then(async () => {
            if (gameId === null) return;
            try {
                const answer = await post({ action: 'finish', game: gameId, score });
                if (answer.next) {
                    gameId = answer.next.game;
                    say(answer.result === 2 ? `That score (${score}) didn't count for the leaderboard, but the game counts as played.` : '');
                } else if (answer.status === 404 || answer.status === 409) {
                    // Slope was opened in another tab, which cleared this one's game, or a site admin reset the player's
                    // games: get a new one for the next game
                    const fresh = await post({ action: 'new' });
                    gameId = fresh.game ?? null;
                    say('That score wasn\'t saved, as Slope was opened in another tab or your games were reset. The next one will be.');
                }
            } catch {
                say('That score couldn\'t be saved (no connection?). The next one will be tried again.');
            }
        });
    };

    // The death: LoadAd (and ShowAd, which needs nothing) are called by the build itself
    window.LoadAd = () => {
        const now = Date.now();
        if (now - lastDeath < DEATH_GAP_MS) return;
        lastDeath = now;
        diedAt = now;
    };
    window.ShowAd = () => {};
    window.SkipAd = () => {};

    // The save after it: the first PlayerPrefs written within SAVE_WAIT_MS of a death
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (value, key) {
        if (diedAt !== 0 && typeof key === 'string' && key.endsWith('/PlayerPrefs') && value?.contents) {
            const fresh = Date.now() - diedAt <= SAVE_WAIT_MS;
            diedAt = 0;
            if (fresh) {
                try {
                    const contents = value.contents;
                    const prefs = readPrefs(contents instanceof Uint8Array ? contents : new Uint8Array(contents));
                    const scoreKey = prefs && Object.keys(prefs).find((name) => name.startsWith('IdNetApi.CurrentScore'));
                    if (scoreKey && Number.isInteger(prefs[scoreKey]) && prefs[scoreKey] >= 0) report(prefs[scoreKey]);
                } catch {
                    // A save we can't read: the game goes on, only this score isn't sent
                }
            }
        }
        return put.apply(this, arguments);
    };

    // ----- Sound: the Sound button mutes the game, remembered in this browser (SOUND_KEY)
    const SOUND_KEY = 'hbHubSlopeSound';
    const soundButton = document.querySelector('[data-slope-sound]');
    const volumes = []; // the gain node of every AudioContext the build has made (one, in practice)
    let isSoundOn = true;
    try {
        isSoundOn = localStorage.getItem(SOUND_KEY) !== 'off';
    } catch {
        // no storage (a private window): the sound is just on
    }

    // The build's AudioContext: the same as the browser's, except that .destination is a gain node of ours (which leads
    // to the real speakers), so everything the build connects to "the speakers" goes through it
    const RealAudioContext = window.AudioContext || window.webkitAudioContext;
    if (RealAudioContext) {
        const MutableAudioContext = class extends RealAudioContext {
            constructor(...options) {
                super(...options);
                try {
                    const volume = this.createGain();
                    volume.gain.value = isSoundOn ? 1 : 0;
                    volume.connect(super.destination);
                    Object.defineProperty(this, 'destination', { get: () => volume });
                    volumes.push(volume);
                } catch {
                    // Couldn't put ours in between: the game's sound just can't be muted
                }
            }
        };
        window.AudioContext = MutableAudioContext;
        if (window.webkitAudioContext) window.webkitAudioContext = MutableAudioContext;
    }

    /** Shows on the Sound button whether the sound is on. */
    const renderSound = () => {
        if (!soundButton) return;
        soundButton.setAttribute('aria-pressed', String(isSoundOn));
        soundButton.title = isSoundOn ? 'Sound on' : 'Sound off';
    };
    renderSound();

    soundButton?.addEventListener('click', () => {
        isSoundOn = !isSoundOn;
        try {
            localStorage.setItem(SOUND_KEY, isSoundOn ? 'on' : 'off');
        } catch {
            // only kept until the page is closed
        }
        renderSound();
        for (const volume of volumes) {
            const now = volume.context.currentTime;
            volume.gain.cancelScheduledValues(now);
            volume.gain.setTargetAtTime(isSoundOn ? 1 : 0, now, 0.02);
        }
    });

    // The loader wants the element's id, and adds the canvas inside it
    UnityLoader.instantiate(container.id, container.dataset.slopeConfig, { onProgress: UnityProgress });
})();
