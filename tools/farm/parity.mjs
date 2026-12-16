// Unit 01's parity test: plays the same games through the page's rules (src/assets/js/farmRules.js) and the server's
// (src/assets/php/games/farm/farm.php, in parity.php), and checks that both end with exactly the same game. A save the
// server works out differently would jump in front of the player. Use:
//   tools/farm/run.sh node tools/farm/parity.mjs
// The named cases are one rule each, and check that what they're about really happened. Then come random games, with
// nights away, moves that aren't allowed and nonsense in between. Each game is sent in several saves, and compared after
// every one of them. Run it after every change to the rules; check.sh runs it before a deploy.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { loadRules, readConfig } from './rules.mjs';

const CONFIG = readConfig();
const R = loadRules(CONFIG);
const CROPS = Object.keys(CONFIG.crops);
const SHOP = Object.keys(CONFIG.shop);
const SECOND = 1000;
const HOUR = 3600000;
const DAY = 24 * HOUR;
const LATE = 50; // ms from a save's last move until the server has it (parity.php knows it too)
const NEVER = Number.MAX_SAFE_INTEGER; // Infinity can't be sent as JSON

/** The first noon UTC in 2027 on a day when that crop is the hot one. */
function noonWhenHot(crop) {
    let at = Date.UTC(2027, 0, 1, 12);
    while (R.hotCrop(at) !== crop) at += DAY;
    return at;
}

/** Everything the rules can say about a game at that time, which parity.php works out too. */
function ask(s, at) {
    const planted = s.tiles.flatMap((tile, i) => (tile && tile.crop !== null ? [i] : []));
    return {
        tiles: planted.map((i) => [i, R.ripeAt(s, i), R.grownAt(s, i, at), R.isRipe(s, i, at)]),
        hot: R.hotCrop(at),
        crops: CROPS.map((id) => [R.isUnlocked(s, id), R.priceDrop(s, id, at), R.priceBonus(s, id, at), ...[1, 50, 300].map((count) => R.saleValue(s, id, count, at))]),
        costs: SHOP.map((id) => R.cost(s, id)),
        numbers: [R.siloCap(s), R.siloCount(s), R.comboPercent(s), R.goldenCoins(s), R.sprinklersSpare(s)],
    };
}

/** ask() at the last move before a save, soon after and the next day. */
const askAfter = (s, now) => [0, 25 * SECOND, DAY].map((more) => ask(s, now - LATE + more));

const cases = []; // {name, start, saves: [{from, moves, now}]}, what parity.php gets
const ends = []; // for each case, after each save: {state, answers}

/** A game being written down: do() makes a move some ms after the last one, and save() sends what's been done. */
class Game {
    constructor(name, { coins = 100000, earned = 20000, bought = {}, seed = 1, start = noonWhenHot('squash'), golden = false, set = () => {} } = {}) {
        const s = R.newState(seed, start);
        Object.assign(s, { coins, earned });
        if (!golden) s.goldenAt = NEVER;
        for (const [id, count] of Object.entries(bought)) {
            s.coins += CONFIG.shop[id].costs.slice(0, count).reduce((a, b) => a + b, 0);
            for (let n = 0; n < count; n++) assert.ok(!R.apply(s, ['b', id], start).no);
        }
        set(s);
        this.name = name;
        this.s = structuredClone(s); // the game as the page has it
        this.saved = structuredClone(s); // as the server has it
        this.at = start;
        this.waiting = [];
        this.case = { name, start: s, saves: [] };
        this.ends = [];
    }

    wait(ms) {
        this.at += ms;
        return this;
    }

    /** A move that has to work, or with no, that has to be turned away with that word. */
    do(move, ms = 200, no = undefined) {
        this.try(move, ms);
        assert.equal(this.result.no, no, `${this.name}: ${JSON.stringify(move)}`);
        return this;
    }

    try(move, ms = 200) {
        this.at += Math.max(1, ms);
        this.result = R.apply(this.s, move, this.at);
        this.waiting.push({ move, at: this.at });
        return this;
    }

    each(tiles, move, ms = 200, no = undefined) {
        tiles.forEach((i) => this.do(move(i), ms, no));
        return this;
    }

    /** Sends what's been done since the last save. raw: moves to send as they are, instead. */
    save(raw = null) {
        const [from, moves] = raw ? [this.at, raw] : R.pack(this.waiting);
        this.waiting = [];
        const now = this.at + LATE;
        this.case.saves.push({ from, moves, now });
        R.replay(this.saved, from, moves, now);
        if (!raw) {
            R.advance(this.saved, this.s.time);
            assert.deepEqual(this.saved, this.s, `${this.name}: the replay isn't the game that was played`);
        }
        this.ends.push({ state: structuredClone(this.saved), answers: askAfter(this.saved, now) });
        this.s = structuredClone(this.saved);
        return this;
    }

    end() {
        if (this.waiting.length) this.save();
        cases.push(this.case);
        ends.push(this.ends);
    }
}

const NINE = [0, 1, 2, 10, 11, 12, 20, 21, 22];
const till = (i) => ['t', i];
const water = (i) => ['w', i];
const harvest = (i) => ['h', i];
const plant = (id) => (i) => ['p', i, id];

for (const id of CROPS) {
    const { grow, regrow, times = 0 } = CONFIG.crops[id];
    const dry = new Game(`${id}, dry`).each([0, 1, 2], till).each([0, 1, 2], plant(id)).save();
    dry.wait((CONFIG.crops[id].noWater ? 1 : 2) * grow - 2 * SECOND).do(['h', 0], 1, 'notRipe').save();
    dry.wait(3 * SECOND).each([0, 1, 2], harvest).do(['v', id, 2]).end();

    const wet = new Game(`${id}, wet`, { bought: { sprinkler: 1 } }).do(['s', 11]).do(till(0)).do(['p', 0, id]).save();
    wet.wait(grow);
    for (let n = 0; n <= times; n++) wet.do(['h', 0]).save().wait(regrow ?? 0);
    assert.equal(wet.s.tiles[0].crop, null, `${id} is done after ${times} more`);
    wet.end();
}

new Game('watered now and then').each(NINE, till).each(NINE, plant('corn')).do(water(0)).wait(30 * SECOND).do(water(1)).do(water(0)).save()
    .wait(45 * SECOND).do(water(1)).do(water(2)).save().wait(200 * SECOND).each(NINE.slice(0, 3), harvest).end();

for (const gloves of [0, 1]) {
    const game = new Game(`combo${gloves ? ' with gloves' : ''}`, { bought: { land: 6, silo: 1, tiller: 1, gloves } });
    const tiles = game.s.tiles.flatMap((tile, i) => (tile ? [i] : []));
    game.each(tiles, till).each(tiles, plant('potato')).save().wait(130 * SECOND).each(tiles.slice(0, 25), harvest);
    assert.equal(R.comboPercent(game.s), 100, 'the combo got to the top');
    game.save().do(harvest(tiles[25]), 1499).do(harvest(tiles[26]), 1500);
    assert.equal(R.comboPercent(game.s), 0, 'and stopped after 1.5 s');
    game.end();
}

const full = new Game('full silo', { set: (s) => { s.silo = { wheat: 99, carrot: 0 }; } }).each([0, 1], till).each([0, 1], plant('potato')).wait(130 * SECOND);
full.do(harvest(0)).do(harvest(1), 200, 'siloFull').save().do(['v', 'wheat', 99]).do(harvest(1)).end();

const market = new Game('market', { bought: { silo: 1 }, start: noonWhenHot('carrot'), set: (s) => { s.silo = { wheat: 240, carrot: 200, radish: 900 }; } });
market.do(['v', 'wheat', 100]).do(['v', 'wheat', 100]).do(['v', 'carrot', 200]).save().wait(99999).do(['v', 'wheat', 20]).wait(250 * SECOND).do(['v', 'wheat', 10]);
market.do(['v', 'radish', 900]).save().wait(HOUR).do(['v', 'wheat', 10]).do(['v', 'wheat', 1], 200, 'cantSell').end();

const midnight = new Game('the hot crop changes at midnight', { set: (s) => { s.silo = Object.fromEntries(CROPS.map((id) => [id, 40])); } });
for (let day = 0; day < 8; day++) midnight.each(CROPS, (id) => ['v', id, 2]).save().wait(DAY / 2);
assert.ok(midnight.ends.length === 8);
midnight.end();

const kinds = new Set();
for (let seed = 1; kinds.size < 3 || seed <= 6; seed++) {
    const game = new Game(`golden crop caught, seed ${seed}`, { golden: true, seed, bought: { sprinkler: 1 } }).do(['s', 11]);
    game.each([0, 1, 2, 10], till).each([0, 1], plant('carrot')).each([2, 10], plant('tomato')).save().wait(200 * SECOND);
    R.advance(game.s, game.at);
    game.at = game.s.golden ? game.at : game.s.goldenAt;
    R.advance(game.s, game.at + 1);
    const { kind, tile } = game.s.golden;
    kinds.add(kind);
    game.do(harvest(tile));
    assert.equal(game.s.caught, 1);
    game.save().each([0, 1].filter((i) => i !== tile), harvest).do(['v', 'carrot', 1]).do(till(0)).do(['p', 0, 'corn']).save();
    game.wait(40 * SECOND).do(till(20)).do(['p', 20, 'wheat']).save().wait(70 * SECOND).do(harvest(20)).end();
}

const missed = new Game('golden crops missed', { golden: true }).each(NINE, till).each(NINE, plant('radish')).save();
missed.wait(9 * 60 * SECOND).do(harvest(0)).save().wait(HOUR).do(harvest(1)).save().wait(400 * SECOND).do(harvest(2));
assert.ok(missed.s.goldens > 5 && missed.s.caught <= 2);
missed.end();

const dug = new Game('golden crop dug up', { golden: true }).do(till(0)).do(['p', 0, 'radish']).wait(40 * SECOND);
dug.at = dug.s.goldenAt;
dug.do(['d', 0]);
assert.equal(dug.s.caught, 0);
dug.end();

const edges = new Game('sprinkler edges', { bought: { land: 6, sprinkler: 4, hoe: 1, can: 1, tiller: 1 } });
const all = edges.s.tiles.flatMap((tile, i) => (tile ? [i] : []));
for (const i of all) if (!edges.s.tiles[i].tilled) edges.do(till(i));
edges.each([0, 5, 50, 55], (i) => ['s', i]).do(['s', 22], 200, 'cantPlace').save();
edges.each(all.filter((i) => ![0, 5, 50, 55].includes(i)), plant('corn')).save().wait(20 * SECOND);
edges.do(['d', 0]).do(['d', 1]).do(['s', 1]).wait(30 * SECOND).do(['d', 55]).each([9, 60, 99], till, 200, 'cantTill');
edges.save().wait(200 * SECOND).each(all.filter((i) => edges.s.tiles[i].crop !== null), harvest).end();

const away = new Game('8 hours away', { golden: true, bought: { sprinkler: 1 }, coins: 1000 }).do(['s', 11]);
away.each([0, 1, 2, 10, 12], till).each([0, 1, 2], plant('squash')).do(['p', 10, 'wheat']).do(['p', 12, 'tomato']).save();
away.wait(8 * HOUR - 2 * SECOND).do(harvest(0), 1, 'notRipe').do(harvest(10)).save().wait(3 * SECOND).each([0, 1, 2, 12], harvest);
away.wait(170 * SECOND).do(till(20)).save().wait(365 * DAY).do(harvest(12)).end();

for (const boost of ['growthUntil', 'priceUntil']) {
    new Game(`a boost running, ${boost}`, { bought: { sprinkler: 1 }, set: (s) => { s[boost] = s.time + 20 * SECOND; s.silo = { carrot: 50, squash: 9 }; } })
        .do(['s', 11]).do(till(0)).do(['p', 0, 'corn']).do(['v', 'squash', 4]).do(['v', 'carrot', 20]).save()
        .wait(10 * SECOND).do(till(1)).do(['p', 1, 'tomato']).wait(12 * SECOND).do(['v', 'carrot', 20]).save().wait(50 * SECOND).try(harvest(0)).try(harvest(1)).end();
}

const fast = new Game('tap limit', { bought: { land: 6, seedBag: 1, can: 1 } });
for (let n = 0; n < 40; n++) fast.try(till(Math.floor(n / 6) * 10 + n % 6), 2);
assert.equal(fast.result.no, 'tooFast');
fast.save().wait(2 * SECOND);
for (let n = 0; n < 40; n++) fast.try(['p', Math.floor(n / 6) * 10 + n % 6, 'radish'], 2);
assert.notEqual(fast.result.no, 'tooFast', 'a drag has a higher limit');
fast.end();

const twice = new Game('a save sent twice', { coins: 1000 }).do(till(0)).do(['b', 'land']).do(['p', 0, 'wheat']).save();
const { from, moves, now } = twice.case.saves[0];
twice.case.saves.push({ from, moves, now: now + SECOND }, { from: from - DAY, moves, now }, { from: now + DAY, moves, now: now + 2 * SECOND });
for (const save of twice.case.saves.slice(1)) {
    R.replay(twice.saved, save.from, save.moves, save.now);
    twice.ends.push({ state: structuredClone(twice.saved), answers: askAfter(twice.saved, save.now) });
}
assert.equal(twice.saved.bought.land, 1);
twice.s = structuredClone(twice.saved);
twice.end();

const NONSENSE = [null, 5, 'tt', [], {}, ['t'], ['t', 0], ['x', 0, 1], [null, 0, 1], [['t'], 0, 1], ['toString', 0, 1], ['t', null, 1], ['t', 'length', 1], ['t', '0', 1],
    ['t', 0.5, 1], ['t', -1, 1], ['t', 100, 1], ['t', 99999, 1], ['t', [0], 1], ['t', true, 1], ['p', 0, null, 1], ['p', 0, '__proto__', 1], ['p', 0, ['wheat'], 1],
    ['p', 0, 'wheat', 'x', 1], ['v', 'radish', -1, 1], ['v', 'radish', 0.5, 1], ['v', 'radish', '1', 1], ['v', 'radish', 1e300, 1], ['v', ['radish'], 1, 1], ['v', 0, 1, 1],
    ['b', 'toString', 1], ['b', 0, 1], ['b', null, 1], ['b', { land: 1 }, 1], ['t', 0, -1], ['t', 0, 0.5], ['t', 0, '1'], ['t', 0, null], ['t', 0, 1e300]];
const before = new Game('nonsense', { coins: 5000, set: (s) => { s.silo = { radish: 5 }; } });
const coins = before.s.coins;
before.save(NONSENSE);
assert.equal(before.s.coins, coins);
assert.ok(before.s.tiles.every((tile) => !tile?.tilled && !tile?.crop));
before.wait(SECOND).do(till(0)).save(NONSENSE).end();

// Random games: mostly sensible moves, some that can't be done, and now and then a break
for (let seed = 1; seed <= 80; seed++) {
    const game = new Game(`random game ${seed}`, { seed, golden: true, earned: seed * 300, coins: seed * 100, start: Date.UTC(2027, 0, seed, 23), bought: { land: seed % 7, sprinkler: seed % 5, tiller: seed % 2 } });
    for (let n = 0; n < 500; n++) {
        const luck = (salt, below) => Math.floor(R.random(seed, n, 100 + salt) * below);
        R.advance(game.s, game.at);
        const i = game.s.golden && luck(6, 2) ? game.s.golden.tile : luck(0, 6) * 10 + luck(1, 6);
        const kind = ['t', 'p', 'p', 'w', 'h', 'h', 'h', 'h', 'd', 's', 'v', 'b'][luck(3, 12)];
        const id = CROPS[luck(2, CROPS.length)];
        const move = { p: [kind, i, id], v: [kind, id, 1 + luck(4, 9)], b: [kind, SHOP[luck(4, SHOP.length)]] }[kind] ?? [kind, i];
        const longest = luck(5, 30) ? 3000 : luck(7, 3) ? 900 * SECOND : 12 * HOUR;
        game.try(move, 1 + luck(8, longest));
        if (luck(9, 25) === 0) game.save();
    }
    game.end();
}

// ----- The server's side

// A save from before something was added to the game, which the server fills in
const old = structuredClone(cases[0].saves.length ? ends[0][0].state : null);
delete old.caught;
delete old.tiles[0].left;

const numbers = [0, 1, 12345, 4294967295].flatMap((seed) => [0, 1, 77, 1000000].flatMap((counter) => [1, 5, 900].map((salt) => [seed, counter, salt])));
const days = Array.from({ length: 400 }, (_, n) => Date.UTC(2026, 11, 1) + n * DAY + n);
const server = JSON.parse(execFileSync('php', [fileURLToPath(new URL('./parity.php', import.meta.url))], {
    input: JSON.stringify({ cases, numbers, days, old, start: [4294967295, days[0]] }), encoding: 'utf8', maxBuffer: 2 ** 30,
}));

let failed = 0;
function check(name, theirs, ours) {
    try {
        assert.deepStrictEqual(theirs, ours);
        return true;
    } catch (error) {
        failed++;
        console.log(`FAIL  ${name}: the server (+) and the page (-) don't agree\n${error.message.split('\n').slice(0, 40).join('\n')}`);
        return false;
    }
}

check('luck', server.numbers, numbers.map((one) => R.random(...one)));
check('hot crops', server.days, days.map((day) => R.hotCrop(day)));
check('a new game', server.newState, R.newState(4294967295, days[0]));
check('an old save', server.old, { ...old, caught: 0, tiles: old.tiles.map((tile, i) => (i ? tile : { ...tile, left: 0 })) });

let saves = 0;
cases.forEach(({ name }, n) => {
    const wrong = ends[n].findIndex((end, save) => !check(`${name}, save ${save + 1} of ${ends[n].length}`, server.cases[n][save], end));
    saves += ends[n].length;
    if (wrong === -1 && !name.startsWith('random')) console.log(`ok    ${name}`);
});
console.log(`${cases.length} games in ${saves} saves, ${cases.filter(({ name }) => name.startsWith('random')).length} of them random`);
console.log(`the server's time: ${server.times.map(([what, ms]) => `${what} ${ms} ms`).join(', ')}`);
console.log(failed ? `${failed} failed` : 'the page and the server agree');
process.exitCode = failed ? 1 : 0;
