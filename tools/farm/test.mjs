// Tests Unit 01's rules (src/assets/js/farmRules.js) with the real numbers from farm.php. Use:
//   tools/farm/run.sh node tools/farm/test.mjs
// The first one is a whole scripted 10 minutes, with every coin worked out by hand in the comments. When a price or a
// rule is changed on purpose, its sums have to be done again: that's the point of it. The rest are one rule at a time,
// and random games that check that moving the time forward in one go or in small steps gives the same game.
// parity.mjs checks that the server's rules give the same games.
import assert from 'node:assert/strict';
import { loadRules, loadScene, readConfig } from './rules.mjs';

const CONFIG = readConfig();
const R = loadRules(CONFIG);
const DAY = 86400000;

/** The first midnight UTC in 2027 on a day when that crop is the hot one. */
function dayWhen(isRight) {
    let day = Date.UTC(2027, 0, 1);
    while (!isRight(R.hotCrop(day))) day += DAY;
    return day;
}
const QUIET_DAY = dayWhen((hot) => hot === 'squash'); // a hot crop these tests don't sell

/** A game with coins to start with, and everything in the shop that's asked for. */
function game({ coins = 0, earned = 0, bought = {}, seed = 1, now = QUIET_DAY } = {}) {
    const s = R.newState(seed, now);
    Object.assign(s, { coins, earned });
    s.goldenAt = Infinity; // no golden crops unless the test wants them
    for (const [id, count] of Object.entries(bought)) {
        s.coins += CONFIG.shop[id].costs.slice(0, count).reduce((a, b) => a + b, 0);
        for (let n = 0; n < count; n++) assert.ok(!R.apply(s, ['b', id], now).no);
    }
    return s;
}

/** Does a move that has to work. */
function must(s, move, at) {
    const result = R.apply(s, move, at);
    assert.equal(result.no, undefined, `${JSON.stringify(move)} should work, but: ${result.no}`);
    return result;
}

const tests = {
    'ten minutes by hand': () => {
        const start = dayWhen((hot) => hot === 'wheat'); // wheat sells for twice as much
        const NINE = [0, 1, 2, 10, 11, 12, 20, 21, 22];
        // A seed whose first golden crop pays coins and comes between 160 and 175 s, when the carrots are ripe, and
        // whose second one doesn't come before 300 s
        const play = (seed) => {
            const s = R.newState(seed, start);
            if (s.goldenAt < start + 160000) return null;
            let at = start;
            const to = (seconds) => { at = start + seconds * 1000; R.advance(s, at); };
            const each = (tiles, move) => tiles.forEach((i) => { must(s, move(i), at); at += 200; });
            const coins = (expected, what) => assert.equal(s.coins, expected, what);

            // 9 radishes, free. Harvested 0.2 s apart the combo goes 0, 5 ... 40%: 180% of 2 coins = 3.60, so 3 and 60
            // hundredths are kept. Sold: 9 at 100% falling 0.1% each = 8.964 of them, x 2 = 17.9, so 17
            each(NINE, (i) => ['t', i]);
            each(NINE, (i) => ['p', i, 'radish']);
            each(NINE, (i) => ['w', i]);
            coins(0, 'radishes are free');
            to(25);
            each(NINE, (i) => ['h', i]);
            coins(3, 'the combo on 9 radishes');
            must(s, ['v', 'radish', 9], at);
            coins(20, '9 radishes sold');

            // 6 wheat for 18 and 3 radishes: 2 left. Combo: wheat 0-25% = 75% of 8 = 6.00, radishes 30-40% = 105% of 2
            // = 2.10, and the 0.60 from before: 8.70, so 8. Sold: 5.970 wheat x 8 x 2 (hot) = 95.5, so 95, and 2.997
            // radishes x 2 = 5.99, so 5
            to(30);
            each(NINE, (i) => ['t', i]);
            each(NINE, (i, n) => ['p', i, NINE.indexOf(i) < 6 ? 'wheat' : 'radish']);
            coins(2, '6 wheat planted');
            to(100);
            each(NINE, (i) => ['h', i]);
            coins(10, 'the combo on wheat and radishes');
            must(s, ['v', 'wheat', 6], at);
            must(s, ['v', 'radish', 3], at);
            coins(110, 'wheat and radishes sold');

            // 9 carrots for 45: 65 left. The golden one pays 9 carrots x 14 = 126. Combo: 180% of 14 = 25.20 and the 0.70
            // from before: 25.90, so 25. Sold: 8.928 x 14 = 124.99, so 124
            to(102);
            each(NINE, (i) => ['t', i]);
            each(NINE, (i) => ['p', i, 'carrot']);
            each(NINE, (i) => ['w', i]);
            coins(65, '9 carrots planted');
            to(176);
            if (s.golden?.kind !== 'coins' || s.golden.until < at + 2000) return null;
            const golden = s.golden.tile;
            assert.deepEqual(must(s, ['h', golden], at).golden, { kind: 'coins', coins: 126 });
            at += 200;
            each(NINE.filter((i) => i !== golden), (i) => ['h', i]);
            coins(216, 'the golden carrot and the combo');
            must(s, ['v', 'carrot', 9], at);
            coins(340, '9 carrots sold');

            // The first sprinkler, 300, in the middle, and 8 wheat around it for 24: 16 left, and nothing to water.
            // Combo: 0-35% = 140% of 8 = 11.20 and 0.90: 12.10, so 12. Sold: 7.944 x 8 x 2 = 127.1, so 127
            must(s, ['b', 'sprinkler'], at);
            must(s, ['s', 11], at);
            const EIGHT = NINE.filter((i) => i !== 11);
            to(180);
            each(EIGHT, (i) => ['t', i]);
            each(EIGHT, (i) => ['p', i, 'wheat']);
            coins(16, 'the sprinkler and 8 wheat');
            to(215);
            if (s.golden || s.goldenAt < start + 320000) return null;
            each(EIGHT, (i) => ['h', i]);
            must(s, ['v', 'wheat', 8], at);
            coins(155, '8 wheat sold');

            // More land for 100: a 4th column the sprinkler doesn't reach. 11 carrots for 55: 0 left. The dry ones take
            // 90 s. Combo: 0-50% = 275% of 14 = 38.50 and 0.10: 38.60, so 38. Sold: 10.890 x 14 = 152.5, so 152
            must(s, ['b', 'land'], at);
            const ELEVEN = [...EIGHT, 3, 13, 23];
            to(218);
            each(ELEVEN, (i) => ['t', i]);
            each(ELEVEN, (i) => ['p', i, 'carrot']);
            coins(0, 'the land and 11 carrots');
            to(300);
            assert.ok(R.isRipe(s, 0, at) && !R.isRipe(s, 3, at), 'the dry carrots take longer');
            to(316);
            each(ELEVEN, (i) => ['h', i]);
            must(s, ['v', 'carrot', 11], at);
            to(600);
            coins(190, 'at the end');
            assert.equal(s.earned, 732, 'earned in all: the 190 and the 542 spent (18 + 45 + 300 + 24 + 100 + 55)');
            return s;
        };
        let seed = 1;
        while (!play(seed)) assert.ok(++seed < 5000, 'no seed fits the script');
    },

    'dry crops take twice as long, and water halves what is left': () => {
        const s = game();
        must(s, ['t', 0], s.time);
        must(s, ['t', 1], s.time);
        must(s, ['p', 0, 'radish'], s.time);
        must(s, ['p', 1, 'radish'], s.time);
        const start = s.time;
        assert.equal(R.ripeAt(s, 0), start + 30000);
        must(s, ['w', 1], start + 10000);
        assert.equal(R.ripeAt(s, 1), start + 20000);
        assert.equal(R.apply(s, ['h', 1], start + 19999).no, 'notRipe');
        must(s, ['h', 1], start + 20000);
    },

    'water runs out while a crop grows': () => {
        const s = game({ coins: 1000, earned: 6000 });
        const start = s.time;
        must(s, ['t', 0], start);
        must(s, ['p', 0, 'corn'], start);
        must(s, ['w', 0], start);
        assert.equal(R.ripeAt(s, 0), start + 60000 + 120000); // half of it in the wet minute, the rest at half speed
    },

    'a growth boost is seven times as fast, only while it lasts': () => {
        const s = game({ coins: 1000, earned: 6000, bought: { sprinkler: 1 } });
        const start = s.time;
        must(s, ['s', 11], start);
        must(s, ['t', 0], start);
        must(s, ['p', 0, 'corn'], start);
        s.growthUntil = start + 10000; // 10 s at 7 times the speed is 70 s of the 120
        assert.equal(R.ripeAt(s, 0), start + 10000 + 50000);
        assert.equal(R.grownAt(s, 0, start + 10000), 140000);
    },

    'winter squash needs 8 hours and no water': () => {
        const s = game({ coins: 50, earned: 2500 });
        const start = s.time;
        must(s, ['t', 0], start);
        must(s, ['p', 0, 'squash'], start);
        assert.equal(s.coins, 0);
        assert.equal(R.ripeAt(s, 0), start + 8 * 3600000);
        assert.equal(must(s, ['h', 0], start + 30 * DAY).count, 1); // still there after a month
    },

    'tomatoes come back five times': () => {
        const s = game({ coins: 40, earned: 15000, bought: { sprinkler: 1, tiller: 1 } });
        let at = s.time;
        must(s, ['s', 11], at);
        must(s, ['t', 0], at);
        must(s, ['p', 0, 'tomato'], at);
        at += 120000;
        for (let n = 0; n < 6; n++) {
            assert.equal(R.ripeAt(s, 0), at);
            assert.equal(must(s, ['h', 0], at).again, n < 5);
            at += 60000;
        }
        assert.equal(s.tiles[0].crop, null);
        assert.equal(s.tiles[0].tilled, true, 'the Hand Tiller tilled it');
        assert.equal(s.silo.tomato, 6);
    },

    'the combo stops after 1.5 s and at twice the price': () => {
        const s = game({ bought: { land: 6, gloves: 1 } });
        s.tiles.forEach((tile) => tile && Object.assign(tile, { tilled: true, crop: 'wheat', grown: 60000, at: s.time }));
        let at = s.time;
        const percents = s.tiles.flatMap((tile, i) => (tile && i !== 55 ? [must(s, ['h', i], at += 100).percent] : []));
        assert.deepEqual(percents.slice(0, 12), [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 100]);
        assert.equal(s.coins, Math.floor(8 * percents.reduce((a, b) => a + b) / 100), 'no hundredths got lost');
        assert.equal(must(s, ['h', 55], at + 1500).percent, 0);
    },

    'a full silo stops the harvest until something is sold': () => {
        const s = game();
        must(s, ['t', 0], s.time);
        must(s, ['p', 0, 'radish'], s.time);
        s.silo.wheat = 100;
        const at = s.time + 30000;
        assert.equal(R.apply(s, ['h', 0], at).no, 'siloFull');
        s.golden = { tile: 0, kind: 'coins', until: at + 5000 };
        assert.equal(must(s, ['h', 0], at).golden.coins, 10, 'a golden crop can still be caught');
        assert.notEqual(s.tiles[0].crop, null);
        must(s, ['v', 'wheat', 1], at);
        must(s, ['h', 0], at);
    },

    'prices drop to half at most, and come back': () => {
        const s = game();
        s.silo.wheat = 300;
        // 250 of them from 100% down to 50.2%, and 50 at 50%: 250 - 2 x 31125 / 1000 = 187.75, and 25: 212.75 x 8
        assert.equal(must(s, ['v', 'wheat', 300], s.time).coins, 1702);
        assert.equal(R.priceDrop(s, 'wheat', s.time), 500);
        assert.equal(R.priceDrop(s, 'wheat', s.time + 100999), 400);
        assert.equal(R.priceDrop(s, 'wheat', s.time + 500000), 0);
        assert.equal(R.saleValue(s, 'wheat', 1, s.time), 4);
    },

    'the hot crop and the price boost are added, not multiplied': () => {
        const s = game({ now: dayWhen((hot) => hot === 'carrot') });
        assert.equal(R.saleValue(s, 'carrot', 1, s.time), 28);
        s.priceUntil = s.time + 60000;
        assert.equal(R.saleValue(s, 'carrot', 1, s.time), 42);
        assert.equal(R.saleValue(s, 'wheat', 1, s.time), 16);
        assert.notEqual(new Set(Array.from({ length: 30 }, (_, n) => R.hotCrop(s.time + n * DAY))).size, 1, 'it changes');
    },

    'taps have a limit, drags a higher one': () => {
        const s = game({ bought: { can: 1 } });
        must(s, ['t', 0], s.time);
        const tooMany = (at) => { let n = 0; while (!R.apply(s, ['w', 0], at).no) n++; return n; };
        assert.equal(tooMany(s.time), 19); // 20 with the till
        assert.equal(tooMany(s.time + 500), 10);
        assert.equal(R.apply(s, ['v', 'wheat', 1], s.time).no, 'cantSell', 'the shop and the market have no limit');
    },

    'a missed golden crop goes away, and the next one comes': () => {
        const s = game();
        must(s, ['t', 0], s.time);
        must(s, ['p', 0, 'radish'], s.time);
        s.goldenAt = s.time + 5000; // nothing is ripe yet: it waits for the radish
        R.advance(s, s.time + 29999);
        assert.equal(s.golden, null);
        R.advance(s, s.time + 1);
        assert.equal(s.golden.until, s.time + 10000);
        const missed = s.golden.until;
        R.advance(s, missed);
        assert.equal(s.golden, null);
        assert.ok(s.goldenAt >= missed + 90000 && s.goldenAt <= missed + 180000);
    },

    'golden crops stop while the player is away, and start again after the first move': () => {
        const s = game();
        must(s, ['t', 0], s.time);
        must(s, ['p', 0, 'radish'], s.time);
        s.goldenAt = s.time + 60000;
        const left = s.time;
        R.advance(s, left + 365 * DAY);
        assert.ok(s.goldens >= 3 && s.goldens <= 7, `only those in the first 10 minutes (${s.goldens})`);
        assert.equal(s.golden, null);
        assert.equal(R.apply(s, ['t', 0], s.time).no, 'cantTill');
        assert.ok(s.goldenAt < s.time, 'a move that fails starts nothing');
        must(s, ['t', 1], s.time);
        assert.ok(s.goldenAt >= s.time + 90000 && s.goldenAt <= s.time + 180000);
        R.advance(s, s.goldenAt);
        assert.equal(s.golden.tile, 0);
    },

    'moves are packed and played again the same, and never twice': () => {
        const start = game({ coins: 200 });
        const s = structuredClone(start);
        const done = [];
        const act = (move, at) => { must(s, move, at); done.push({ move, at }); };
        const now = start.time + 60000;
        act(['t', 0], start.time + 5);
        act(['p', 0, 'radish'], start.time + 6);
        act(['b', 'land'], start.time + 2000);
        const packed = R.pack(done);
        assert.deepEqual(packed, [start.time + 5, [['t', 0, 0], ['p', 0, 'radish', 1], ['b', 'land', 1994]]]);
        const saved = structuredClone(start);
        R.replay(saved, ...packed, now);
        assert.deepEqual(saved, s);
        R.replay(saved, ...packed, now);
        assert.deepEqual(saved, s, 'the same save sent twice buys one piece of land');
        assert.deepEqual(R.pack([]), [0, []]);

        const early = structuredClone(start);
        R.replay(early, start.time + DAY, [['t', 0, 0]], now);
        assert.equal(early.time, now, 'a move from the future is done now');
        const odd = structuredClone(start);
        R.replay(odd, start.time + 1, [null, 5, 'tt', {}, [], ['t'], ['t', 0], ['t', 0, -1], ['t', 0, 0.5], ['t', 0, '5'], [['t'], 0, 1], ['p', 0, ['radish'], 1], ['b', ['land'], 1]], now);
        assert.equal(odd.tiles[0].tilled, false);
        assert.equal(odd.coins, 200);
    },

    'tools and sprinklers': () => {
        const s = game({ bought: { hoe: 1, can: 1, sprinkler: 1 } });
        const at = s.time;
        assert.deepEqual(must(s, ['t', 2], at).tiles, [2, 1], 'the hoe takes the one to the left at the edge');
        assert.deepEqual(must(s, ['t', 0], at).tiles, [0, 10]);
        assert.deepEqual(must(s, ['w', 1], at).tiles, [1, 0, 2]);
        must(s, ['s', 11], at);
        assert.equal(R.apply(s, ['s', 12], at).no, 'cantPlace', 'only bought one');
        assert.ok(R.isWet(s, 20, at + DAY));
        must(s, ['d', 11], at);
        assert.ok(!R.isWet(s, 20, at + DAY));
        assert.equal(R.sprinklersSpare(s), 1);
    },

    'made-up moves change nothing': () => {
        const s = game({ coins: 10 });
        const before = JSON.stringify(s);
        for (const move of [[], ['x'], ['toString', 1], ['t', 3], ['t', -1], ['t', 99999], ['t', 'length'], ['t', null], ['p', 0, 'wheat'],
            ['p', 0, '__proto__'], ['h', 0], ['s', 0], ['d', 0], ['v', 'wheat', 1], ['v', 'constructor', 1], ['v', 'radish', -1],
            ['v', 'radish', 0.5], ['b', 'toString'], ['b', 'land'], ['b']]) {
            assert.ok(R.apply(s, move, s.time).no, JSON.stringify(move));
        }
        assert.equal(JSON.stringify(s), before);
    },

    'random games are the same in one go and in small steps': () => {
        let caught = 0;
        for (let seed = 1; seed <= 60; seed++) {
            const one = game({ coins: 3000, earned: 20000, seed, bought: { land: seed % 7, sprinkler: 2 } });
            one.goldenAt = one.time + 1000;
            const steps = structuredClone(one);
            for (let n = 0; n < 600; n++) {
                const luck = (salt, below) => Math.floor(R.random(seed, n, 100 + salt) * below);
                const i = one.golden && luck(6, 2) ? one.golden.tile : luck(0, 6) * 10 + luck(1, 6);
                const crops = Object.keys(CONFIG.crops);
                const crop = crops[luck(2, crops.length)];
                const kinds = ['t', 'p', 'p', 'w', 'h', 'h', 'h', 'h', 'd', 's', 'v', 'b'];
                const kind = kinds[luck(3, kinds.length)];
                const move = { p: [kind, i, crop], v: [kind, crop, 1 + luck(4, 9)], b: [kind, Object.keys(CONFIG.shop)[luck(4, 9)]] }[kind] ?? [kind, i];
                const at = one.time + luck(5, luck(7, 40) ? 4000 : luck(8, 4) ? 600000 : 10000000);
                while (steps.time + 7777 < at) R.advance(steps, steps.time + 777 + luck(9, 7000));
                const result = R.apply(one, move, at);
                assert.deepEqual(R.apply(steps, move, at), result);
                if (result.golden) caught++;
                assert.deepEqual(steps, one, `seed ${seed}, move ${n}`);
                assert.ok(Number.isSafeInteger(one.coins) && one.coins >= 0 && one.earned >= one.coins - 3000);
                one.tiles.forEach((tile, t) => {
                    if (tile?.crop == null) return;
                    const ripe = R.ripeAt(one, t);
                    if (ripe > one.time) assert.ok(R.isRipe(one, t, ripe) && !R.isRipe(one, t, ripe - 1), 'ripeAt() is the first ripe ms');
                });
            }
        }
        assert.ok(caught > 60, `golden crops were caught (${caught})`);
    },

    'a tap hits the tile it is on at every zoom, also while the camera moves': () => {
        for (const [width, height] of [[760, 440], [346, 287], [300, 240]]) {
            const scene = loadScene(R, CONFIG, width, height);
            for (let land = 0; land < CONFIG.sizes.length; land++) {
                const s = game({ bought: { land }, seed: land + 1 });
                s.tiles.forEach((tile, i) => tile && Object.assign(tile, i % 5 ? { tilled: true, crop: Object.keys(CONFIG.crops)[i % 7], at: s.time, left: 5 } : { sprinkler: true }));
                scene.fit(s);
                const scales = new Set();
                let now = s.time;
                for (let n = 0; n < 60; n++) {
                    const luck = (salt) => R.random(land + 1, n, 200 + salt);
                    if (n % 4 === 0) scene.zoom(n % 8 ? 0.3 : 0.5 + luck(0) * 2, luck(1) * width, luck(2) * height, n % 8 === 0);
                    if (n % 4 === 1) scene.pan((luck(3) - 0.5) * 300, (luck(4) - 0.5) * 300);
                    if (n % 4 === 2) scene.keepInView(0);
                    if (n % 4 === 3) scene.lookAt(0);
                    scene.draw(s, now += 40, { hover: 0, area: [0], point: 0 });
                    // The tile's own size on the screen, from two that are next to each other
                    const [ax, ay] = scene.pointOf(0);
                    const [bx, by] = scene.pointOf(1);
                    scales.add(scene.isDrone());
                    s.tiles.forEach((tile, i) => {
                        const [x, y] = scene.pointOf(i);
                        // The middle, and just inside each corner and side of the diamond
                        for (const [u, v] of [[0, 0], [0.48, 0], [-0.48, 0], [0, 0.48], [0, -0.48], [0.48, 0.48], [-0.48, -0.48], [0.48, -0.48], [-0.48, 0.48]]) {
                            const point = [x + (u - v) * (bx - ax), y + (u + v) * (by - ay)];
                            assert.equal(scene.tileAt(s, ...point), tile ? i : -1, `tile ${i} at ${u}, ${v}`);
                        }
                    });
                }
                assert.equal(scales.size, 2, 'both views were tried');
            }
        }
    },
};

let failed = 0;
for (const [name, test] of Object.entries(tests)) {
    try {
        test();
        console.log('ok    ' + name);
    } catch (error) {
        failed++;
        console.log('FAIL  ' + name + '\n' + (error.stack ?? error));
    }
}
console.log(failed ? `${failed} failed` : 'all good');
process.exitCode = failed ? 1 : 0;
