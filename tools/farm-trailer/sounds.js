// Makes the trailer's sound effects with the game's own player (src/assets/games/unit-01/farmSounds.js) and its recordings. edit.py runs this in an
// empty page in Brave, after farmSounds.js.
//
// renderSounds(events, seconds) plays what was written down when the shots were recorded (see trailer.sounds in inject.js) at the times it has in the
// cut, and gives back the sound as a data: address of 32-bit numbers, left and right after each other, 48,000 a second.
//   events: [[at, what, ...how], ...] in order. at: seconds into the cut. what: play, loop, speak or stopSpeaking
//
// The player thinks it's playing out loud. It's given an OfflineAudioContext instead of the real one, which works the sound out as fast as it can and
// stops at each event, and a clock that goes with it. So it's all just as it would be heard in the game: its gaps, its volumes and its variations.
window.renderSounds = async (events, seconds) => {
    const RATE = 48000;
    const BLOCK = 128; // it can only stop between two of these
    const RECORDINGS = '/assets/games/unit-01/sounds/recorded.flac';

    let now = 0;
    performance.now = () => now;
    let luck = 7;
    Math.random = () => { // the same every time (mulberry32)
        luck = (luck + 0x6d2b79f5) | 0;
        let n = Math.imul(luck ^ (luck >>> 15), 1 | luck);
        n = (n + Math.imul(n ^ (n >>> 7), 61 | n)) ^ n;
        return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
    };
    Object.defineProperty(navigator, 'userActivation', { value: { hasBeenActive: true } });
    Object.defineProperty(document, 'hidden', { get: () => false });

    // The player makes all of its sounds at the first click. That's done when none has been on its way for a while
    let busy = 0;
    let last = Date.now();
    const count = (holder, name) => {
        const real = holder[name];
        holder[name] = function (...how) {
            busy++;
            return real.apply(this, how).finally(() => { busy--; last = Date.now(); });
        };
    };
    const { startRendering } = OfflineAudioContext.prototype;
    count(OfflineAudioContext.prototype, 'startRendering');
    count(BaseAudioContext.prototype, 'decodeAudioData');
    count(window, 'fetch');

    const context = new OfflineAudioContext(2, Math.ceil(seconds * RATE), RATE);
    const goOn = context.resume.bind(context);
    Object.defineProperty(context, 'state', { get: () => 'running' });
    context.resume = () => Promise.resolve();
    window.AudioContext = function () { return context; };

    const sounds = hbHubFarmSounds(RECORDINGS);
    sounds.update(100, 100);
    document.dispatchEvent(new Event('pointerdown'));
    while (busy > 0 || Date.now() - last < 600) await new Promise((done) => setTimeout(done, 50));

    const stops = new Map(); // which block => its events
    for (const event of events) {
        const block = Math.max(1, Math.round(event[0] * RATE / BLOCK));
        stops.set(block, [...(stops.get(block) ?? []), event]);
    }
    for (const [block, its] of stops) {
        const at = block * BLOCK / RATE;
        if (at >= seconds) continue;
        context.suspend(at).then(async () => {
            await new Promise((done) => setTimeout(done)); // the ones that are over say so first
            now = at * 1000 + 100000; // it's been going for a while, so no gap is still on from before
            for (const [, what, ...how] of its) sounds[what](...how);
            goOn();
        });
    }
    const made = await startRendering.call(context);
    const both = new Float32Array(made.length * 2);
    for (const side of [0, 1]) made.getChannelData(side).forEach((value, n) => { both[n * 2 + side] = value; });
    return new Promise((done) => {
        const reader = new FileReader();
        reader.onload = () => done(reader.result);
        reader.readAsDataURL(new Blob([both]));
    });
};
