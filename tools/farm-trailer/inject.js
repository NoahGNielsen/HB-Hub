// Runs in the game's page before its own scripts, when the trailer is recorded (record.py puts it there). The game's files aren't changed.
//
// - The clock: Date, performance.now(), requestAnimationFrame(), the timers and the CSS animations only move when trailer.step(ms) is called, so
//   every picture is exactly 1/60 s after the one before, however long it took to draw.
// - Math.random() gives the same numbers every time, so a shot comes out the same when it's recorded again.
// - The save comes from the shot (shots.js) instead of the server, and nothing else is ever sent or fetched but the game's own files.
// - Every sound the game asks for is written down with its time (trailer.sounds) instead of played.
// - The chat isn't shown.
//
// window.trailer is what record.py and shots.js use. trailer.shot is the shot, from TRAILER_SHOT that record.py sets before this.
(() => {
    const RealDate = Date;
    const real = { setTimeout: window.setTimeout.bind(window), fetch: window.fetch.bind(window) };
    const trailer = window.trailer = { t: 0, sounds: [], scenes: [], missing: [], errors: [], isReady: false };
    let base = RealDate.UTC(2027, 5, 1, 10); // what Date.now() was when the page opened. The shot's own `at` takes its place

    addEventListener('error', (event) => trailer.errors.push(String(event.message)));
    addEventListener('unhandledrejection', (event) => trailer.errors.push(String(event.reason?.stack ?? event.reason)));

    // ----- The clock

    window.Date = class extends RealDate {
        constructor(...parts) {
            super(...(parts.length ? parts : [Math.floor(base + trailer.t)]));
        }

        static now() {
            return Math.floor(base + trailer.t);
        }
    };
    performance.now = () => trailer.t;

    let ids = 1;
    let frames = new Map(); // id => callback
    const timers = new Map(); // id => {at, every, run}
    const later = (run, ms, every, rest) => {
        const id = ids++;
        timers.set(id, { at: trailer.t + Math.max(1, Number(ms) || 0), every, run: () => run(...rest) });
        return id;
    };
    window.requestAnimationFrame = (run) => {
        frames.set(ids, run);
        return ids++;
    };
    window.cancelAnimationFrame = (id) => frames.delete(id);
    window.setTimeout = (run, ms, ...rest) => later(run, ms, 0, rest);
    window.setInterval = (run, ms, ...rest) => later(run, ms, Math.max(1, Number(ms) || 0), rest);
    window.clearTimeout = window.clearInterval = (id) => timers.delete(id);
    window.requestIdleCallback = (run) => later(run, 1, 0, [{ didTimeout: false, timeRemaining: () => 10 }]);
    window.cancelIdleCallback = (id) => timers.delete(id);

    function runTimers(to) {
        for (;;) {
            let [first, its] = [null, null];
            for (const [id, timer] of timers) if (timer.at <= to && (!its || timer.at < its.at)) [first, its] = [id, timer];
            if (!its) break;
            trailer.t = Math.max(trailer.t, its.at);
            if (its.every) its.at += its.every;
            else timers.delete(first);
            its.run();
        }
        trailer.t = to;
    }

    const moved = new WeakMap(); // the CSS animations and element.animate()s => how far they are

    /** They're all paused, and moved on by hand. One that's new starts now. */
    function moveAnimations(ms) {
        for (const one of document.getAnimations()) {
            if (!moved.has(one)) {
                if (one.playState === 'paused') continue; // the page's own
                one.pause();
                moved.set(one, 0);
                one.currentTime = 0;
                continue;
            }
            const at = moved.get(one) + ms * one.playbackRate;
            moved.set(one, at);
            if (at >= one.effect.getComputedTiming().endTime) one.finish();
            else one.currentTime = at;
        }
    }

    trailer.step = (ms) => {
        runTimers(trailer.t + ms);
        const now = frames;
        frames = new Map();
        for (const run of now.values()) run(trailer.t);
        moveAnimations(ms);
    };

    // ----- Luck

    let luck = 20270601;
    Math.random = () => { // mulberry32
        luck = (luck + 0x6d2b79f5) | 0;
        let n = Math.imul(luck ^ (luck >>> 15), 1 | luck);
        n = (n + Math.imul(n ^ (n >>> 7), 61 | n)) ^ n;
        return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
    };

    // ----- The server

    window.fetch = (address, options) => {
        const { pathname } = new URL(address, location.href);
        if (pathname.startsWith('/assets/')) return real.fetch(address, options);
        const isClaim = pathname.endsWith('/save') && options?.body?.get('claim') === '1';
        if (!isClaim) return new Promise(() => {}); // later saves, the chat, the slots: no answer ever comes, so the farm goes on as it is here
        const state = trailer.shot.farm({ R: trailer.R, CONFIG: trailer.CONFIG, now: Date.now() });
        const answer = { state, now: Date.now(), rules: document.querySelector('[data-farm]').dataset.rules, trades: [] };
        return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(answer) });
    };
    navigator.sendBeacon = () => true;

    // ----- Getting hold of the game's parts, as it makes them

    function catchPart(name, wrap) {
        let caught;
        Object.defineProperty(window, name, { configurable: true, get: () => caught, set: (make) => { caught = wrap(make); } });
    }
    // Who writes the found pages is a secret, and the game shows them at the fence at night while there are vines (farmScene.js, "Someone at the fence").
    // Only the drawing asks for the luck with these numbers: 78 is whether they come, which never happens here, and from 80 on it's where their footprints are
    const SECRET = { come: 78, prints: 80 };
    catchPart('hbHubFarmRules', (make) => (CONFIG) => {
        const rules = make(CONFIG);
        const R = { ...rules, random: (seed, n, salt) => (salt === SECRET.come ? 1 : salt >= SECRET.prints ? 0 : rules.random(seed, n, salt)) };
        trailer.R ??= R;
        trailer.CONFIG ??= CONFIG;
        return R;
    });
    catchPart('hbHubFarmScene', (make) => (canvas, R, CONFIG, guest) => {
        const scene = make(canvas, R, CONFIG, guest);
        trailer.scenes.push(scene);
        const { draw } = scene;
        scene.draw = (s, ...how) => {
            trailer.state = s;
            return draw(s, ...how);
        };
        return scene;
    });
    catchPart('hbHubFarmMusic', () => () => ({ update() {} })); // the music is put on when the trailer is mixed
    catchPart('hbHubFarmSounds', () => () => {
        const note = (what) => (...how) => { trailer.sounds.push([Math.round(trailer.t * 10) / 10, what, ...how]); };
        return Object.fromEntries(['update', 'play', 'loop', 'speak', 'stopSpeaking', 'hush'].map((what) => [what, note(what)]));
    });

    // ----- For the shots

    /** Puts the camera there at once: the tile (columns and rows, also parts of them) in the middle of the open part of the picture, with each tile that many CSS pixels wide (the game's own limits hold). */
    trailer.camera = (col, row, tileWidth) => {
        const [scene] = trailer.scenes;
        const { stride: STRIDE } = trailer.CONFIG;
        const spot = () => {
            const [x, y] = scene.pointOf(0);
            const [x1, y1] = scene.pointOf(1);
            const [x2, y2] = scene.pointOf(STRIDE);
            return { x: x + (x1 - x) * col + (x2 - x) * row, y: y + (y1 - y) * col + (y2 - y) * row, wide: x1 - x };
        };
        scene.zoom(tileWidth / 2 / spot().wide);
        const { x, y } = spot();
        const open = trailer.shot.hud === true ? document.querySelector('[data-farm-clear]').getBoundingClientRect() : { left: 0, top: 0, width: innerWidth, height: innerHeight };
        scene.pan(open.left + open.width / 2 - x, open.top + open.height / 2 - y);
    };

    /** A click with the mouse on that tile, as the player's. button: 2 waters with any tool. */
    trailer.tap = (tile, button = 0) => {
        const canvas = document.querySelector('[data-farm-canvas]');
        const box = canvas.getBoundingClientRect();
        const [x, y] = trailer.scenes[0].pointOf(tile);
        canvas.setPointerCapture = () => {}; // there's no real mouse to capture
        for (const type of ['pointermove', 'pointerdown', 'pointerup', 'pointerleave']) {
            canvas.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, button: type === 'pointermove' ? -1 : button, clientX: box.left + x, clientY: box.top + y }));
        }
    };

    /** Presses the button (or whatever else) that selector finds. text: only one with that in it. */
    trailer.press = (selector, text = '') => {
        const button = [...document.querySelectorAll(selector)].find((one) => one.textContent.includes(text));
        if (!button) throw new Error(`Nothing to press: ${selector} ${text}`);
        button.click();
    };

    /** The clock goes on for that long before the shot begins, or until isDone() says so. */
    trailer.pass = (ms, isDone = () => false) => {
        for (let gone = 0; gone < ms && !isDone(); gone += 1000 / 60) trailer.step(1000 / 60);
    };

    /** The android walks to that tile before the shot begins, and stops. */
    trailer.walk = (tile, near = 0.15) => {
        const [scene] = trailer.scenes;
        for (let n = 0; n < 900 && scene.distance(tile) > near; n++) {
            scene.walkTo(tile, 1);
            trailer.step(1000 / 60);
        }
        scene.steer(0, 0);
        trailer.step(1000 / 60);
    };

    /** Does what each of the shot's cues says, once, when it's time: [[ms, do], ...]. */
    const done = new Set();
    trailer.cues = (ms, cues) => cues.forEach(([at, run], n) => {
        if (ms < at || done.has(n)) return;
        done.add(n);
        run();
    });

    trailer.realWait = (ms) => new Promise((done) => real.setTimeout(done, ms));

    /** The shot's farm is loaded and drawn, and its pictures are all here. Time goes on meanwhile, then the shot's own setup comes. */
    trailer.getReady = async () => {
        for (let n = 0; n < 90; n++) {
            trailer.step(1000 / 60);
            await trailer.realWait(n < 30 ? 15 : 2);
        }
        await document.fonts.ready;
        await trailer.shot.setup?.(trailer);
        trailer.from = trailer.t;
        trailer.sounds = trailer.sounds.filter(([, what]) => what === 'loop').slice(-6);
        trailer.isReady = true;
        return { errors: trailer.errors, isPlaying: Boolean(trailer.state) };
    };

    /** The next picture of the shot. */
    trailer.next = (ms) => {
        trailer.shot.frame?.(trailer, trailer.t - trailer.from);
        trailer.step(ms);
        return trailer.errors.length;
    };

    trailer.start = (name) => {
        trailer.shot = TRAILER_SHOTS[name];
        trailer.name = name;
        if (!trailer.shot) throw new Error(`No shot called ${name}`);
        base = RealDate.parse(trailer.shot.at);
        try {
            const seen = [...Array.from({ length: 8 }, (_, n) => `vines${n + 1}`), ...Array.from({ length: 8 }, (_, n) => `noteSaid${n + 1}`)]; // no popups about the vines
            localStorage.setItem('hbHubFarm:0', JSON.stringify({ seen, tips: false, bars: false, sharpness: 'high', frames: 'highest', details: true, motion: true, ...trailer.shot.settings }));
        } catch { /* the usual settings */ }
    };

    document.addEventListener('DOMContentLoaded', () => {
        const style = document.createElement('style');
        style.textContent = `[data-farm-chat], [data-farm-chat-open], .farm-status, .farm-fps, .toast { display: none !important; }
            html, body { margin: 0; overflow: hidden; }
            .farm-window { --farm-window-most: 80vh !important; margin-top: 1.5vh !important; } /* room for the caption under a popup */
            .is-only-farm .farm-hud > :not(.farm-clear) { visibility: hidden !important; }`;
        document.head.append(style);
        document.querySelector('[data-farm]').classList.toggle('is-only-farm', trailer.shot.hud !== true);
    });
})();
