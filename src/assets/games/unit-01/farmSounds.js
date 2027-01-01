// Growth out of hand's sound effects: short sounds for what the player does and what happens on the farm, and a few that go on for as long as
// something does (the drones' hum, a truck, the rain). Each is made here with Web Audio the first time the page may play something. The work the player
// does is recordings instead (RECORDED), all in one file: until it's loaded, or if it can't be, the ones made here are heard.
//
// farm.js makes it with hbHubFarmSounds(address of the file with the recordings, hbHubFarmSoundsUrl() in assets/php/games/farm/sounds.php) and decides what is heard when (see "The sounds" there). It gives back:
//   update(percent, voicePercent)  the player's settings: how loud the sound effects and Niels's voice are, 0 to 200, where 0 is off. The music has its own (farmMusic.js)
//   play(name, place, isBack)      plays one of SOUNDS. place: {near, aside} for something out on the farm: how loud it is there, 0 to 1, and how far to the left
//                                  (-1) or the right (1), as earshot() in farmScene.js says. Without a place it's an answer to what the player just did.
//                                  isBack: it's only there for the mood, as a drone's work, so it's the first to give way when there's a lot to hear
//   loop(name, place)              the same for one of LOOPS, which goes on until it's told that near is 0. Meant to be called again and again
//   speak(breaths)                 Niels mumbles, for as long as each breath is: [[from, to], ...] in seconds from now. What he was on about before stops
//   stopSpeaking()                 and he stops, softly
//   hush()                         nothing with a place for a moment: the page was away, and what happened meanwhile isn't news
//
// It also has hbHubFarmLimiter(context), which the music goes through too.
//
// A big farm does a lot at once. So the same sound can't come again before its gap is over, there are never more than MOST at a time, and
// all the drones together are one hum. Each sound is made in a few versions, and played a little higher or lower each time.
//
// Browsers only let a page play something once it has been clicked or a key was pressed, so nothing is heard before that, and nothing while the
// page is in the background.

(() => {
    const MOST = 14; // how many sounds can play together
    const MOST_BACK = 4; // and how many of those can be isBack
    const MOST_SAME = 3; // and of the same one
    const GAP_MS = 60; // the least time between two of the same, for the ones without a gap of their own
    const ANSWER_MS = 90; // a click isn't heard as well when what it did has a sound of its own this close to it
    const LATE_MS = 250; // a sound that couldn't start for this long, as it had to be made first, is too late
    const HUSH_MS = 400;
    const LOUD = 0.18; // how loud each sound is made (the root mean square of its loudest 30 ms), times its own loud
    const PEAK = 0.9; // and the most it can get to
    const SWAY = 0.06; // how much higher or lower the same sound can be from time to time
    const LOOP_S = 0.25; // how softly a loop gets louder or quieter

    // ----- The sounds. make(kit, n) puts one together, n is which version it is:
    //   kit.tone(hz, {to, at, long, loud, attack, type, through})     a note that dies away. to: the pitch it glides to
    //   kit.noise({hz, to, q, filter, at, long, loud, attack})        a breath of noise through a filter: soil, leaves, water
    //   kit.grains(count, [from, to], {...})                          that many tiny ones of those, spread out at random: gravel, seeds, twigs
    //   kit.any(least, most)                                          a random number, so the versions differ
    // Times are in seconds. long: how long the sound is. loud: compared to the others. gap: ms until it can come again. many: how many versions.
    // isTune: always at the same pitch. isUi: only a tap on the page, see ANSWER_MS

    const bell = (kit, hz, at, long, loud = 1) => {
        for (const [times, part] of [[1, 1], [2.01, 0.35], [3.02, 0.12]]) kit.tone(hz * times, { at, long: long / times ** 0.5, loud: loud * part });
    };
    const knock = (kit, hz, at, loud = 1) => { // on wood
        kit.tone(hz, { to: hz * 0.7, at, long: 0.09, loud });
        kit.tone(hz * 2.3, { to: hz * 1.9, at, long: 0.05, loud: loud * 0.4, type: 'triangle' });
        kit.noise({ hz: 1800, q: 1, at, long: 0.025, loud: loud * 0.5 });
    };
    const clink = (kit, hz, at, loud = 1) => { // a coin, or metal on metal
        for (const [times, part] of [[1, 1], [1.51, 0.6], [2.27, 0.35]]) kit.tone(hz * times, { at, long: 0.13, loud: loud * part, attack: 0.001 });
    };
    const flaps = (kit, count, at) => { // wings
        for (let n = 0; n < count; n++) kit.noise({ filter: 'lowpass', hz: 900, to: 350, at: at + n * 0.085, long: 0.08, loud: 1 - n * 0.12, attack: 0.02 });
    };
    const caw = (kit, at, long, loud) => { // rough and through the nose: a buzz with a rattle in it
        const hz = kit.any(400, 460);
        for (const [formant, part] of [[1150, 1], [1900, 0.7]]) {
            kit.tone(hz, { to: hz * 0.78, at, long, loud: loud * part, attack: 0.03, type: 'sawtooth', rattle: 62, through: { type: 'bandpass', hz: formant, to: formant * 0.85, Q: 3 } });
        }
        kit.noise({ hz: 1500, q: 1.5, at, long: long * 0.8, loud: loud * 0.35, attack: 0.03 });
    };
    const soil = (kit, at, long, loud = 1) => {
        kit.noise({ filter: 'lowpass', hz: 1100, to: 300, at, long, loud, attack: 0.012 });
        kit.grains(9, [at, at + long * 0.7], { hz: 1700, q: 1.5, long: 0.02, loud: loud * 0.6 });
    };

    const SOUNDS = {
        // The page
        click: { long: 0.08, loud: 0.45, isUi: true, make: (kit) => { kit.tone(880, { to: 620, long: 0.05 }); kit.noise({ hz: 2400, q: 1.5, long: 0.012, loud: 0.5 }); } },
        tool: { long: 0.1, loud: 0.45, isUi: true, make: (kit) => { kit.tone(520, { to: 700, long: 0.07, type: 'triangle' }); kit.noise({ hz: 2000, q: 1.5, long: 0.015, loud: 0.5 }); } },
        switch: { long: 0.12, loud: 0.45, isUi: true, make: (kit) => { kit.noise({ hz: 1500, q: 3, long: 0.02 }); kit.noise({ hz: 2100, q: 3, at: 0.045, long: 0.025 }); kit.tone(420, { at: 0.045, long: 0.04, loud: 0.4 }); } },
        open: { long: 0.22, loud: 0.45, isUi: true, make: (kit) => { kit.noise({ hz: 500, to: 1500, q: 0.8, long: 0.16, loud: 0.5, attack: 0.05 }); knock(kit, 300, 0.05, 0.7); } },
        close: { long: 0.2, loud: 0.4, isUi: true, make: (kit) => { kit.noise({ hz: 1300, to: 400, q: 0.8, long: 0.14, loud: 0.5, attack: 0.02 }); knock(kit, 220, 0.06, 0.7); } },
        toast: { long: 0.6, loud: 0.5, isUi: true, isTune: true, gap: 400, make: (kit) => { bell(kit, 659, 0, 0.4); bell(kit, 880, 0.1, 0.5); } },
        refuse: { long: 0.22, loud: 0.45, gap: 350, make: (kit) => { kit.tone(196, { to: 180, long: 0.09, type: 'triangle' }); kit.tone(147, { to: 135, at: 0.09, long: 0.12, type: 'triangle' }); } },

        // Work on the field
        till: { long: 0.26, loud: 0.8, many: 4, make: (kit) => { kit.tone(120, { to: 60, long: 0.1, loud: 0.9 }); soil(kit, 0.01, 0.22); } },
        plant: { long: 0.18, loud: 0.6, many: 4, make: (kit) => { kit.tone(kit.any(300, 340), { to: 540, long: 0.06 }); kit.noise({ filter: 'lowpass', hz: 900, to: 400, at: 0.03, long: 0.12, loud: 0.5, attack: 0.01 }); } },
        water: { long: 0.42, loud: 0.65, gap: 90, many: 4, make: (kit) => {
            kit.noise({ hz: 1500, to: 2600, q: 0.7, long: 0.38, loud: 0.6, attack: 0.05 });
            for (let n = 0; n < 9; n++) { const hz = kit.any(600, 1500); kit.tone(hz, { to: hz * 1.6, at: kit.any(0.02, 0.33), long: 0.04, loud: 0.5 }); }
        } },
        harvest: { long: 0.2, loud: 0.75, many: 4, make: (kit) => {
            kit.noise({ filter: 'highpass', hz: 3200, long: 0.05, loud: 0.5, attack: 0.012 });
            kit.tone(kit.any(480, 540), { to: 880, at: 0.035, long: 0.09, type: 'triangle' });
            kit.noise({ hz: 2200, to: 1200, q: 0.8, at: 0.04, long: 0.13, loud: 0.45, attack: 0.02 });
        } },
        giant: { long: 0.9, loud: 1, isTune: true, make: (kit) => { kit.tone(130, { to: 48, long: 0.3, loud: 1.2 }); soil(kit, 0, 0.3, 0.7); [523, 659, 784].forEach((hz, n) => bell(kit, hz, 0.12 + n * 0.08, 0.6, 0.7)); } },
        golden: { long: 1.3, loud: 0.9, isTune: true, make: (kit) => [784, 988, 1175, 1568].forEach((hz, n) => bell(kit, hz, n * 0.085, 0.9, 0.8 + n * 0.1)) },
        dig: { long: 0.28, loud: 0.8, many: 3, make: (kit) => { kit.tone(2100, { long: 0.07, loud: 0.15 }); kit.tone(3350, { long: 0.05, loud: 0.1 }); kit.tone(105, { to: 55, at: 0.03, long: 0.12 }); soil(kit, 0.02, 0.24); } },
        weed: { long: 0.22, loud: 0.7, many: 4, make: (kit) => { kit.noise({ hz: 1100, to: 2700, q: 1.2, long: 0.13, attack: 0.05 }); kit.tone(260, { to: 480, at: 0.11, long: 0.05, loud: 0.8 }); kit.grains(5, [0.12, 0.18], { hz: 1500, q: 1, long: 0.02, loud: 0.5 }); } },
        feed: { long: 0.3, loud: 0.55, many: 3, make: (kit) => kit.grains(34, [0, 0.24], { filter: 'highpass', hz: 3600, long: 0.018 }) },
        sick: { long: 0.5, loud: 0.65, make: (kit) => { kit.tone(230, { to: 105, long: 0.45, type: 'sawtooth', rattle: 14, through: { type: 'lowpass', hz: 700, to: 260 } }); kit.tone(180, { to: 340, at: 0.2, long: 0.07, loud: 0.4 }); } },
        spray: { long: 0.45, loud: 0.5, many: 2, make: (kit) => kit.noise({ filter: 'highpass', hz: 3000, to: 4500, long: 0.42, attack: 0.03 }) },
        step: { long: 0.08, loud: 0.16, gap: 120, many: 5, make: (kit) => { kit.noise({ filter: 'lowpass', hz: kit.any(500, 700), to: 250, long: 0.07, attack: 0.008 }); kit.grains(2, [0, 0.03], { hz: 1900, q: 1, long: 0.012, loud: 0.3 }); } },

        // Building
        place: { long: 0.24, loud: 0.75, many: 2, make: (kit) => { kit.tone(110, { to: 62, long: 0.12 }); knock(kit, 260, 0.02, 0.8); soil(kit, 0.02, 0.14, 0.4); } },
        lift: { long: 0.26, loud: 0.65, many: 2, make: (kit) => { soil(kit, 0, 0.14, 0.6); knock(kit, 280, 0.06, 0.7); knock(kit, 360, 0.15, 0.6); } },
        build: { long: 0.5, loud: 0.8, make: (kit) => { for (let n = 0; n < 3; n++) knock(kit, 250 + n * 22, n * 0.14, 0.8 + n * 0.1); } },
        glass: { long: 1, loud: 0.8, make: (kit) => { knock(kit, 250, 0); knock(kit, 280, 0.13); for (const [hz, at] of [[2350, 0.27], [3150, 0.3], [4200, 0.34]]) kit.tone(hz, { at, long: 0.6, loud: 0.3, attack: 0.001 }); } },
        raze: { long: 0.8, loud: 0.8, make: (kit) => { for (let n = 0; n < 5; n++) knock(kit, kit.any(140, 300), n * 0.09 + kit.any(0, 0.03), 1 - n * 0.13); kit.grains(22, [0.05, 0.6], { filter: 'highpass', hz: 4200, long: 0.05, loud: 0.45 }); kit.noise({ filter: 'lowpass', hz: 700, to: 200, long: 0.6, loud: 0.6 }); } },

        // The vines
        cut: { long: 0.24, loud: 0.7, many: 4, make: (kit) => { for (const at of [0, 0.07]) { kit.noise({ filter: 'highpass', hz: 3000, at, long: 0.035, loud: 0.8, attack: 0.002 }); kit.tone(2600, { at, long: 0.03, loud: 0.15 }); } kit.noise({ hz: 1000, to: 600, q: 1, at: 0.09, long: 0.13, loud: 0.7 }); } },
        hit: { long: 0.3, loud: 0.9, many: 3, make: (kit) => { kit.tone(140, { to: 58, long: 0.14 }); kit.noise({ hz: 700, to: 320, q: 1.6, at: 0.01, long: 0.2, loud: 0.8 }); kit.tone(420, { to: 210, at: 0.05, long: 0.09, loud: 0.35 }); } },
        root: { long: 0.9, loud: 1, make: (kit) => { kit.noise({ hz: 500, to: 1900, q: 1, long: 0.45, attack: 0.15 }); kit.tone(95, { to: 48, at: 0.1, long: 0.7, type: 'sawtooth', rattle: 23, loud: 0.8, through: { type: 'lowpass', hz: 420, to: 180 } }); soil(kit, 0.42, 0.35); } },
        heart: { long: 2.6, loud: 1, make: (kit) => { kit.tone(120, { to: 30, long: 2.4, attack: 0.1, type: 'sawtooth', rattle: 11, through: { type: 'lowpass', hz: 600, to: 120 } }); kit.noise({ filter: 'lowpass', hz: 900, to: 120, at: 0.5, long: 2, loud: 0.8, attack: 0.3 }); kit.grains(40, [0.3, 1.9], { hz: 1200, q: 1, long: 0.05, loud: 0.5 }); kit.tone(70, { to: 34, at: 1.5, long: 0.8, loud: 1.6 }); } },
        creep: { long: 0.6, loud: 0.5, gap: 900, many: 3, make: (kit) => { kit.grains(16, [0, 0.45], { hz: 650, q: 6, long: 0.03 }); kit.tone(82, { to: 97, long: 0.55, attack: 0.2, type: 'sawtooth', rattle: 17, loud: 0.5, through: { type: 'bandpass', hz: 480, to: 700, Q: 4 } }); } },

        // Crows and moles. The first of each is what comes, the others what it does and how it goes
        crow: { long: 0.75, loud: 0.8, gap: 1500, many: 3, make: (kit) => { caw(kit, 0, 0.3, 1); caw(kit, 0.36, 0.34, 0.85); } },
        peck: { long: 0.4, loud: 0.75, make: (kit) => { for (let n = 0; n < 3; n++) { kit.noise({ hz: 1900, to: 900, q: 1.5, at: n * 0.11, long: 0.07 }); kit.tone(330, { to: 200, at: n * 0.11, long: 0.03, loud: 0.5 }); } } },
        flap: { long: 0.5, loud: 0.55, many: 2, make: (kit) => flaps(kit, 5, 0) },
        shoo: { long: 0.75, loud: 0.85, many: 2, make: (kit) => { caw(kit, 0, 0.24, 1); flaps(kit, 6, 0.1); } },
        mole: { long: 0.6, loud: 0.65, gap: 900, many: 3, make: (kit) => { for (let n = 0; n < 5; n++) kit.noise({ hz: kit.any(700, 1000), to: 450, q: 1, at: n * 0.1 + kit.any(0, 0.02), long: 0.07, attack: 0.02 }); kit.grains(12, [0, 0.5], { hz: 1600, q: 1, long: 0.02, loud: 0.5 }); } },
        chase: { long: 0.5, loud: 0.75, many: 2, make: (kit) => { kit.tone(950, { to: 1650, long: 0.09, attack: 0.015, loud: 0.8 }); kit.tone(1500, { to: 760, at: 0.1, long: 0.13, attack: 0.01, loud: 0.8 }); soil(kit, 0.16, 0.26, 0.9); } },
        dugUp: { long: 0.55, loud: 0.85, make: (kit) => { soil(kit, 0, 0.3); kit.tone(100, { to: 50, at: 0.05, long: 0.2 }); soil(kit, 0.2, 0.3, 0.7); } },
        sparkle: { long: 0.8, loud: 0.4, isTune: true, gap: 1500, make: (kit) => [1568, 2093, 1760, 2637].forEach((hz, n) => kit.tone(hz, { at: n * 0.09, long: 0.45, loud: 0.8 - n * 0.1 })) },

        // Coins and what they buy
        sell: { long: 0.42, loud: 0.75, gap: 90, many: 3, make: (kit) => { for (let n = 0; n < 4; n++) clink(kit, kit.any(2050, 2900), n * 0.055 + kit.any(0, 0.015), 0.7 + n * 0.1); } },
        buy: { long: 0.4, loud: 0.65, many: 2, make: (kit) => { clink(kit, 1900, 0, 0.7); clink(kit, 2540, 0.08); kit.noise({ hz: 1400, q: 0.8, at: 0.13, long: 0.12, loud: 0.4, attack: 0.02 }); } },
        take: { long: 0.24, loud: 0.55, many: 2, make: (kit) => { kit.noise({ hz: 1700, to: 900, q: 0.8, long: 0.18, attack: 0.03 }); kit.tone(420, { to: 560, at: 0.05, long: 0.06, loud: 0.7 }); } },
        throw: { long: 0.35, loud: 0.65, make: (kit) => { kit.noise({ hz: 1800, to: 600, q: 0.8, long: 0.2, loud: 0.7, attack: 0.06 }); kit.tone(150, { to: 80, at: 0.18, long: 0.13 }); } },
        stamp: { long: 0.3, loud: 0.75, make: (kit) => { kit.tone(170, { to: 80, long: 0.12 }); kit.noise({ hz: 900, q: 0.8, long: 0.04, loud: 0.7 }); kit.noise({ hz: 3000, to: 2000, q: 0.7, at: 0.12, long: 0.16, loud: 0.4, attack: 0.05 }); } },
        drone: { long: 1, loud: 0.6, make: (kit) => { clink(kit, 2200, 0, 0.5); for (const hz of [70, 73, 141]) kit.tone(hz, { to: hz * 2.7, at: 0.08, long: 0.9, attack: 0.5, type: 'sawtooth', loud: 0.6, through: { type: 'lowpass', hz: 500, to: 1500 } }); } },
        lab: { long: 0.75, loud: 0.6, make: (kit) => { for (let n = 0; n < 11; n++) { const hz = kit.any(240, 620); kit.tone(hz, { to: hz * 1.9, at: n * 0.055 + kit.any(0, 0.03), long: 0.06, loud: 0.8 }); } } },
        cook: { long: 0.45, loud: 0.65, make: (kit) => { clink(kit, 1250, 0, 0.7); knock(kit, 200, 0.07, 0.8); for (let n = 0; n < 4; n++) { const hz = kit.any(200, 380); kit.tone(hz, { to: hz * 1.7, at: 0.16 + n * 0.06, long: 0.06, loud: 0.5 }); } } },
        wear: { long: 0.3, loud: 0.5, many: 2, make: (kit) => { kit.noise({ hz: 1300, to: 2600, q: 0.8, long: 0.14, attack: 0.05 }); kit.noise({ hz: 2400, to: 1200, q: 0.8, at: 0.12, long: 0.14, loud: 0.8, attack: 0.04 }); } },

        // Getting on. These are the only real tunes
        unlock: { long: 0.95, loud: 0.8, isTune: true, make: (kit) => [523, 659, 988].forEach((hz, n) => bell(kit, hz, n * 0.09, 0.7)) },
        done: { long: 0.95, loud: 0.75, isTune: true, gap: 600, make: (kit) => { bell(kit, 784, 0, 0.6); bell(kit, 1047, 0.13, 0.8); } },
        ready: { long: 0.8, loud: 0.5, isTune: true, gap: 600, make: (kit) => { kit.noise({ filter: 'highpass', hz: 5000, long: 0.015, loud: 0.3 }); bell(kit, 1319, 0, 0.75); } },
        chapter: { long: 2.4, loud: 1, isTune: true, make: (kit) => {
            [523, 659, 784].forEach((hz, n) => bell(kit, hz, n * 0.13, 0.5));
            for (const hz of [262, 523, 659, 784, 1047]) { bell(kit, hz, 0.42, 1.9, 0.6); kit.tone(hz, { at: 0.42, long: 1.7, attack: 0.03, loud: 0.3, type: 'triangle' }); }
        } },
    };

    // The sounds that are recordings, and where each version is in the file: [from, long] in seconds. They're played as their namesakes in SOUNDS say (gap),
    // but have as many versions as there are here, and are as loud as they should be in the file already. Who recorded them is in assets/php/games/farm/sounds.php. The other sounds are only the ones made here
    const RECORDED = {
        till: [[0.0, 0.32], [0.34, 0.3], [0.66, 0.28], [0.96, 0.31]],
        plant: [[1.29, 0.28], [1.59, 0.24], [1.85, 0.28]],
        water: [[2.15, 0.43], [2.6, 0.44], [3.06, 0.45], [3.53, 0.43]],
        harvest: [[3.98, 0.3], [4.3, 0.31], [4.63, 0.32], [4.97, 0.31]],
        weed: [[5.3, 0.31], [5.63, 0.34], [5.99, 0.32]],
        dig: [[6.33, 0.4], [6.75, 0.38], [7.15, 0.35]],
        feed: [[7.52, 0.24], [7.78, 0.26], [8.06, 0.35]],
        spray: [[8.43, 0.26], [8.71, 0.22]],
        step: [[8.95, 0.27], [9.24, 0.26], [9.52, 0.27], [9.81, 0.27], [10.1, 0.29], [10.41, 0.29]],
        place: [[10.72, 0.29], [11.03, 0.27]],
        lift: [[11.32, 0.31], [11.65, 0.31]],
        build: [[11.98, 0.54]],
        glass: [[12.54, 0.64]],
        raze: [[13.2, 0.88]],
        cut: [[14.1, 0.33], [14.45, 0.35]],
        hit: [[14.82, 0.16], [15.0, 0.15], [15.17, 0.15]],
        root: [[15.34, 0.82]],
        sell: [[16.18, 0.52], [16.72, 0.43], [17.17, 0.53]],
        buy: [[17.72, 0.37], [18.11, 0.25]],
        take: [[18.38, 0.26], [18.66, 0.34]],
        throw: [[19.02, 0.37]],
        stamp: [[19.41, 0.16]],
        cook: [[19.59, 0.68]],
        lab: [[20.29, 0.76]],
        wear: [[21.07, 0.36], [21.45, 0.42]],
    };

    // Niels's voice: a man who really mumbles, last in that same file. Each row is something he says in one go, and the numbers are where in the file he
    // starts, can be cut off (his voice is low there) and stops. He's never pitched up or down, and what's played goes on for as long as it can, as short bits
    // after each other sound like a robot. There's nothing to hear until the file is loaded, as a voice made here wouldn't sound like anybody
    const VOICE = [
        [21.89, 22.75],
        [22.78, 23.21, 23.87],
        [23.9, 24.29, 24.69, 25.04, 25.29, 25.73, 26.18, 26.49, 26.79],
        [26.82, 27.31],
        [27.34, 27.7, 28.39],
        [28.42, 28.79, 29.19, 29.54, 29.93],
        [29.97, 30.44, 30.82, 31.08, 31.51],
        [31.54, 31.8, 32.11, 33.11, 33.47, 34.03],
    ];
    const VOICE_FROM = VOICE[0][0];
    const VOICE_TO = VOICE.at(-1).at(-1);
    // Every way to play a part of it: from, to, and how much longer it goes on while it fades when he's cut off
    const PHRASES = VOICE.flatMap((row) => row.flatMap((from, n) => row.slice(n + 1).map((to) => ({ from, to, more: to === row.at(-1) ? 0 : 0.08 }))))
        .filter(({ from, to }) => to - from >= 0.3);
    const VOICE_IN_S = 0.02; // how softly he begins
    const VOICE_OUT_S = 0.14; // and stops
    const VOICE_LEAST_S = 0.25; // a shorter time than this is left quiet
    const VOICE_REST_S = 0.05; // between two of them in one breath
    const VOICE_SAME = 3; // how many of the latest ones he'd rather not say again

    // What goes on. long: how many seconds it is before it starts over, which can't be heard: every note in it fits that a whole number of times
    const LOOPS = {
        drones: { long: 2, loud: 0.17, make: (kit) => { // four rotors that are almost in tune with each other
            for (const hz of [146, 149.5, 153, 219]) kit.steady(hz, { type: 'sawtooth', loud: 0.5, through: { type: 'lowpass', hz: 950 } });
            kit.steadyNoise({ hz: 1900, q: 0.8, loud: 0.12 });
        } },
        truck: { long: 2, loud: 0.3, make: (kit) => {
            for (const hz of [41, 61.5, 82]) kit.steady(hz, { type: 'sawtooth', loud: 0.6, rattle: 10.5, through: { type: 'lowpass', hz: 330 } });
            kit.steadyNoise({ hz: 420, q: 0.7, loud: 0.3 });
        } },
        rain: { long: 3, loud: 0.13, make: (kit) => { kit.steadyNoise({ hz: 2600, q: 0.4 }); kit.steadyNoise({ hz: 700, q: 0.5, loud: 0.5 }); } },
    };

    /** What the sounds are put together with, in a context that only works it out and plays nothing. */
    function kitOf(context, white) {
        const any = (least, most) => least + Math.random() * (most - least);

        function filterOf({ type, hz, to = hz, Q = 0.8 }, at, long) {
            const filter = context.createBiquadFilter();
            filter.type = type;
            filter.Q.value = Q;
            filter.frequency.setValueAtTime(hz, at);
            if (to !== hz) filter.frequency.exponentialRampToValueAtTime(to, at + long);
            return filter;
        }

        /** Puts those nodes in a row, without the ones that are null, and on to what's heard. */
        function through(...nodes) {
            nodes.filter(Boolean).reduce((from, to) => from.connect(to)).connect(context.destination);
        }

        /** A gain that shakes between 0 and 1 that many times a second. */
        function rattler(hz) {
            if (!hz) return null;
            const node = context.createGain();
            node.gain.value = 0.5;
            const shake = context.createOscillator();
            const depth = context.createGain();
            depth.gain.value = 0.5;
            shake.frequency.value = hz;
            shake.connect(depth).connect(node.gain);
            shake.start();
            return node;
        }

        /** A gain that opens and dies away again. */
        function swelling(at, long, loud, attack) {
            const node = context.createGain();
            node.gain.setValueAtTime(0, 0);
            node.gain.setValueAtTime(0, at);
            node.gain.linearRampToValueAtTime(loud, at + attack);
            node.gain.exponentialRampToValueAtTime(loud / 1000, at + long);
            return node;
        }

        function tone(hz, { to = hz, at = 0, long = 0.1, loud = 1, attack = 0.003, type = 'sine', rattle = 0, through: how = null }) {
            const note = context.createOscillator();
            note.type = type;
            note.frequency.setValueAtTime(hz, at);
            if (to !== hz) note.frequency.exponentialRampToValueAtTime(to, at + long);
            through(note, how && filterOf(how, at, long), rattler(rattle), swelling(at, long, loud, attack));
            note.start(at);
            note.stop(at + long);
        }

        function noise({ filter = 'bandpass', hz, to = hz, q = 0.8, at = 0, long = 0.1, loud = 1, attack = 0.004 }) {
            const source = context.createBufferSource();
            source.buffer = white;
            source.loop = true;
            through(source, filterOf({ type: filter, hz, to, Q: q }, at, long), swelling(at, long, loud, attack));
            source.start(at, any(0, 1));
            source.stop(at + long);
        }

        function grains(count, [from, to], how) {
            for (let n = 0; n < count; n++) noise({ ...how, at: any(from, to), hz: how.hz * any(0.75, 1.3), loud: (how.loud ?? 1) * any(0.4, 1), attack: 0.002 });
        }

        function steady(hz, { type, loud, rattle = 0, through: how }) {
            const note = context.createOscillator();
            const gain = context.createGain();
            note.type = type;
            note.frequency.value = hz;
            gain.gain.value = loud;
            through(note, filterOf(how, 0, 1), rattler(rattle), gain);
            note.start();
        }

        function steadyNoise({ hz, q, loud = 1 }) {
            const source = context.createBufferSource();
            const gain = context.createGain();
            source.buffer = white; // as long as the loop, so it starts over with it
            source.loop = true;
            gain.gain.value = loud;
            through(source, filterOf({ type: 'bandpass', hz, Q: q }, 0, 1), gain);
            source.start();
        }

        return { any, tone, noise, grains, steady, steadyNoise };
    }

    const whites = new Map(); // how long => the noise all of them are made from

    function whiteNoise(rate, long) {
        if (whites.has(long)) return whites.get(long);
        const buffer = new AudioBuffer({ length: Math.round(rate * long), sampleRate: rate });
        const samples = buffer.getChannelData(0);
        for (let n = 0; n < samples.length; n++) samples[n] = Math.random() * 2 - 1;
        whites.set(long, buffer);
        return buffer;
    }

    /** Makes all of them as loud as they should be, whatever they're put together of. */
    function level(samples, rate, loud) {
        const part = Math.round(rate * 0.03);
        let [most, peak] = [0, 0];
        for (let from = 0; from < samples.length; from += part) {
            let sum = 0;
            for (let n = from; n < Math.min(from + part, samples.length); n++) {
                sum += samples[n] ** 2;
                peak = Math.max(peak, Math.abs(samples[n]));
            }
            most = Math.max(most, sum);
        }
        const times = Math.min(LOUD * loud / Math.sqrt(most / part), PEAK / peak);
        for (let n = 0; n < samples.length; n++) samples[n] *= times;
    }

    /** One version of a sound as a buffer, or a loop. A loop is worked out twice in a row and only the second one is kept, so its filters are as far at its start as at its end. */
    async function makeSound({ long, loud, make }, n, rate, isLoop = false) {
        const length = Math.round(rate * long);
        const context = new OfflineAudioContext(1, length * (isLoop ? 2 : 1), rate);
        make(kitOf(context, whiteNoise(rate, isLoop ? long : 2)), n);
        const made = await context.startRendering();
        const samples = made.getChannelData(0).slice(isLoop ? length : 0);
        level(samples, rate, loud);
        const buffer = new AudioBuffer({ length, sampleRate: rate });
        buffer.copyToChannel(samples, 0);
        return buffer;
    }

    /** The versions of each sound in RECORDED, cut out of the file: {name: [buffer, ...]}. Niels's voice is there too, as voice, in one piece. */
    async function loadRecorded(address, context) {
        const response = await fetch(address);
        if (!response.ok) throw new Error('No sounds');
        const file = await context.decodeAudioData(await response.arrayBuffer());
        const rate = file.sampleRate;
        return Object.fromEntries(Object.entries({ ...RECORDED, voice: [[VOICE_FROM, VOICE_TO - VOICE_FROM]] }).map(([name, places]) => [name, places.map(([from, long]) => {
            const samples = file.getChannelData(0).slice(Math.round(from * rate), Math.round((from + long) * rate));
            const buffer = new AudioBuffer({ length: samples.length, sampleRate: rate });
            buffer.copyToChannel(samples, 0);
            return buffer;
        })]));
    }

    /** The last thing before the speakers: over 100% the sound can get louder than they can play, and would crackle. This holds only that down, and leaves the rest as it is. */
    window.hbHubFarmLimiter = (context) => {
        const limiter = new DynamicsCompressorNode(context, { threshold: 0, knee: 0, ratio: 20, attack: 0.001, release: 0.15 });
        limiter.connect(context.destination);
        return limiter;
    };

    window.hbHubFarmSounds = (address) => {
        let limiter = null; // where both of the ways out below end
        let context = null; // made at the first click or key
        // The sound effects and Niels's voice each have their own way out. bus: where they go, which holds them down when many are loud at once.
        // loudness: the gain after it that's the player's volume. volume: that, 0 to 4, where 1 is 100%
        const effects = { bus: null, loudness: null, volume: 0 };
        const speaking = { bus: null, loudness: null, volume: 0 };
        let isOn = false; // at least one of them can be heard
        let hushed = 0; // nothing with a place before this (performance.now())
        let answered = -Infinity; // when something the player did had a sound
        const made = {}; // name => its buffers, or the promise of them
        const latest = {}; // name => when it was asked for last. The ones that are isBack count for themselves
        const loops = {}; // name => {source, gain, side, near, aside}, for the ones that are heard now
        let voices = []; // the ones playing: {name, isBack, source, gain}
        let speech = []; // what Niels is saying and is about to: {source, gain}
        let phrases = []; // the latest of PHRASES he said
        let line = null; // what speak() was asked for last, until he stops: {breaths, at: when (performance.now())}

        const mayPlay = () => isOn && !document.hidden;

        /** Makes the way out for the sound effects or the voice. */
        function connect(channel) {
            const bus = channel.bus = context.createDynamicsCompressor();
            bus.threshold.value = -8;
            bus.ratio.value = 6;
            bus.attack.value = 0.002;
            bus.release.value = 0.12;
            channel.loudness = context.createGain();
            channel.loudness.gain.value = channel.volume;
            bus.connect(channel.loudness).connect(limiter);
        }

        /** Makes that one's versions, when they aren't there yet. */
        function prepare(name) {
            const recipe = SOUNDS[name] ?? LOOPS[name];
            made[name] ??= Promise.all(Array.from({ length: recipe.many ?? 1 }, (_, n) => makeSound(recipe, n, context.sampleRate, name in LOOPS)))
                .then((buffers) => (made[name] = buffers), () => (made[name] = [])); // it can't be made here: it's silent
            return made[name];
        }

        /** A click or a key: from now on the page may play something. The sounds are made then, a few at a time so nothing has to wait for them. */
        function wake() {
            if (!mayPlay() || navigator.userActivation?.hasBeenActive === false) return;
            if (context) {
                if (context.state !== 'running') context.resume().catch(() => {});
                return;
            }
            context = new AudioContext({ latencyHint: 'interactive' });
            limiter = hbHubFarmLimiter(context);
            connect(effects);
            connect(speaking);
            const recorded = loadRecorded(address, context).catch(() => ({})); // without them the ones made here stay
            recorded.then(async ({ voice }) => { // Niels doesn't wait for the others, as he's the first thing someone new hears
                made.voice = voice;
                await context.resume();
                if (line) speak(line);
            }).catch(() => {});
            (async () => {
                for (const name of [...Object.keys(SOUNDS), ...Object.keys(LOOPS)]) await prepare(name);
                Object.assign(made, await recorded); // last, so none of the ones made here takes their place again
            })();
        }
        for (const what of ['pointerdown', 'pointerup', 'click', 'keydown']) document.addEventListener(what, wake, true);

        function drop(voice) {
            voices = voices.filter((one) => one !== voice);
            voice.gain.gain.setTargetAtTime(0, context.currentTime, 0.008);
            voice.source.stop(context.currentTime + 0.05);
        }

        /** Whether there's room for one more. The player's own and the ones that matter push out the oldest one. */
        function makeRoom(name, isBack) {
            if (isBack) return voices.length < MOST && voices.filter((one) => one.isBack).length < MOST_BACK;
            const same = voices.filter((one) => one.name === name && !one.isBack);
            if (same.length >= MOST_SAME) drop(same[0]);
            else if (voices.length >= MOST) drop(voices.find((one) => one.isBack) ?? voices[0]);
            return true;
        }

        function start(name, buffers, place, isBack) {
            if (!buffers.length || !makeRoom(name, isBack)) return;
            const source = context.createBufferSource();
            const gain = context.createGain();
            source.buffer = buffers[Math.floor(Math.random() * buffers.length)];
            if (!SOUNDS[name].isTune) source.playbackRate.value = 1 + (Math.random() * 2 - 1) * SWAY;
            gain.gain.value = (place?.near ?? 1) * (0.85 + Math.random() * 0.15);
            source.connect(gain);
            if (place?.aside) gain.connect(new StereoPannerNode(context, { pan: place.aside * 0.6 })).connect(effects.bus);
            else gain.connect(effects.bus);
            const voice = { name, isBack, source, gain };
            voices.push(voice);
            source.addEventListener('ended', () => { voices = voices.filter((one) => one !== voice); });
            source.start();
        }

        /** The phrase to say in that many seconds: one that fits well, and hasn't just been heard. */
        function nextPhrase(left) {
            const costOf = ({ from, to }) => {
                const rest = Math.max(0, left - (to - from));
                const again = phrases.filter((one) => one.from < to && from < one.to).length;
                return (rest < 0.3 ? rest : 0.3 + rest * 0.35) + again * 0.6 + Math.random() * 0.25;
            };
            const fits = PHRASES.filter(({ from, to }) => to - from <= left + 0.12).map((phrase) => ({ phrase, cost: costOf(phrase) }));
            const best = fits.length ? fits.reduce((one, other) => (other.cost < one.cost ? other : one)).phrase
                : PHRASES.reduce((one, other) => (other.to - other.from < one.to - one.from ? other : one));
            phrases = [...phrases, best].slice(-VOICE_SAME);
            return best;
        }

        /** He says that phrase then, on the sound's own clock, so it's right whatever the page is busy with. */
        function sayPhrase({ from, to, more }, at) {
            const long = to - from + more;
            const source = new AudioBufferSourceNode(context, { buffer: made.voice[0] });
            const gain = new GainNode(context, { gain: 0 });
            gain.gain.setValueAtTime(0, at);
            gain.gain.linearRampToValueAtTime(1, at + VOICE_IN_S);
            gain.gain.setValueAtTime(1, at + long - VOICE_OUT_S);
            gain.gain.linearRampToValueAtTime(0, at + long);
            source.connect(gain).connect(speaking.bus);
            source.start(at, from - VOICE_FROM, long);
            const one = { source, gain };
            speech.push(one);
            source.addEventListener('ended', () => { speech = speech.filter((other) => other !== one); });
        }

        /** Says what's left of that line, which is all of it unless his voice wasn't loaded yet when it began. */
        function speak({ breaths, at: began }) {
            if (!mayPlay() || !speaking.volume || speech.length || context?.state !== 'running' || !made.voice?.length) return; // speech: he's saying it already
            const late = (performance.now() - began) / 1000;
            const start = context.currentTime + 0.03 - late;
            for (const [from, to] of breaths) {
                for (let at = Math.max(from, late); to - at > VOICE_LEAST_S;) {
                    const phrase = nextPhrase(to - at);
                    sayPhrase(phrase, start + at);
                    at += phrase.to - phrase.from + VOICE_REST_S;
                }
            }
        }

        function stopSpeaking() {
            line = null;
            for (const { source, gain } of speech) {
                const now = context.currentTime;
                const loud = gain.gain.value;
                gain.gain.cancelScheduledValues(now);
                gain.gain.setValueAtTime(loud, now);
                gain.gain.setTargetAtTime(0, now, 0.025);
                source.stop(now + 0.15);
            }
            speech = [];
        }

        /** Stops Niels at once. */
        function silenceVoice() {
            for (const { source } of speech) source.stop();
            speech = [];
            line = null;
        }

        /** And all of the sound effects. */
        function silenceEffects() {
            for (const { source } of [...voices, ...Object.values(loops)]) source.stop();
            voices = [];
            for (const name of Object.keys(loops)) delete loops[name];
        }

        document.addEventListener('visibilitychange', () => {
            if (!context) return;
            if (document.hidden) {
                silenceVoice();
                silenceEffects();
                context.suspend();
            } else if (isOn) context.resume().catch(() => {});
        });

        return {
            update(percent, voicePercent) {
                const wasOn = isOn;
                isOn = percent > 0 || voicePercent > 0;
                for (const [channel, loud, silence] of [[effects, percent, silenceEffects], [speaking, voicePercent, silenceVoice]]) {
                    const before = channel.volume;
                    channel.volume = (loud / 100) ** 2; // half way sounds half as loud to an ear, as the music's
                    if (!context || channel.volume === before) continue;
                    if (channel.volume) channel.loudness.gain.setTargetAtTime(channel.volume, context.currentTime, 0.02);
                    else silence();
                }
                if (!context) return;
                if (isOn && !wasOn) wake();
                if (!isOn && wasOn) context.suspend();
            },
            play(name, place = null, isBack = false) {
                const now = performance.now();
                const { isUi = false, gap = GAP_MS } = SOUNDS[name];
                if (place ? now < hushed || place.near <= 0.02 : isUi && now - answered < ANSWER_MS) return;
                const key = isBack ? `${name} back` : name;
                if (!mayPlay() || !effects.volume || !context || now - (latest[key] ?? -Infinity) < gap) return;
                latest[key] = now;
                if (!place) answered = now;
                if (context.state === 'running' && Array.isArray(made[name])) {
                    start(name, made[name], place, isBack);
                    return;
                }
                // The first click of all: the page has just been allowed to play something, and the sound isn't made yet
                Promise.all([prepare(name), context.resume()]).then(([buffers]) => {
                    if (mayPlay() && effects.volume && context.state === 'running' && performance.now() - now < LATE_MS) start(name, buffers, place, isBack);
                }, () => {});
            },
            loop(name, { near, aside }) {
                if (!mayPlay() || !effects.volume || context?.state !== 'running') return;
                const at = context.currentTime;
                let one = loops[name];
                if (near <= 0.01) {
                    if (!one) return;
                    one.gain.gain.setTargetAtTime(0, at, LOOP_S);
                    one.source.stop(at + LOOP_S * 6);
                    delete loops[name];
                    return;
                }
                if (!one) {
                    if (!Array.isArray(made[name]) || !made[name].length) return; // the next time
                    const source = new AudioBufferSourceNode(context, { buffer: made[name][0], loop: true });
                    const gain = new GainNode(context, { gain: 0 });
                    const side = new StereoPannerNode(context);
                    source.connect(gain).connect(side).connect(effects.bus);
                    source.start(at, Math.random());
                    one = loops[name] = { source, gain, side, near: 0, aside: 0 };
                }
                if (Math.abs(near - one.near) > 0.01) one.gain.gain.setTargetAtTime(one.near = near, at, LOOP_S);
                if (Math.abs(aside - one.aside) > 0.02) one.side.pan.setTargetAtTime((one.aside = aside) * 0.6, at, LOOP_S);
            },
            speak(breaths) {
                stopSpeaking();
                const mine = line = { breaths, at: performance.now() };
                speak(mine);
                if (mayPlay() && speaking.volume && context && context.state !== 'running') { // it was all off until now
                    context.resume().then(() => { if (line === mine) speak(mine); }, () => {});
                }
            },
            stopSpeaking,
            hush() {
                hushed = performance.now() + HUSH_MS;
            },
        };
    };
})();
