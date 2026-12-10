// Writes the parity test's saves to tools/miner/fixtures/ (see parity.sh). Each is {start: a save, or the part of one
// that matters (hbHubMinerNormalize() fills in the rest), saves: [{actions, now}, ...]}: what the page sends every 30
// seconds, made here with a fixed random number generator so the files are always the same. Run it again after
// changing what's in here: node makeFixtures.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { readConfig } from './rules.mjs';

const CONFIG = readConfig();
const T0 = Date.UTC(2026, 11, 7, 9, 0, 0); // a Monday morning
const dir = new URL('./fixtures/', import.meta.url);
mkdirSync(dir, { recursive: true });

let seed = 42;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/** Saves every 30 s from `from` for `count` saves, each with what make(at) gives for every second of it. */
function playing(from, count, make) {
    const saves = [];
    for (let i = 0; i < count; i++) {
        const actions = [];
        for (let second = 0; second < 30; second++) {
            const at = from + i * 30000 + second * 1000 + Math.floor(rnd() * 900);
            actions.push(...make(at, i * 30 + second));
        }
        saves.push({ actions, now: from + (i + 1) * 30000 });
    }
    return saves;
}

function write(name, fixture) {
    writeFileSync(new URL(`${name}.json`, dir), JSON.stringify(fixture, null, 1));
    console.log(`${name}: ${fixture.saves.length} saves, ${fixture.saves.reduce((n, s) => n + s.actions.length, 0)} actions`);
}

const BUILDINGS = Object.keys(CONFIG.buildings);

// The main game from the start: clicks, buying buildings, catching comets, then a night away
{
    const saves = playing(T0, 20, (at, second) => {
        const out = [{ type: 'click', count: 3 + Math.floor(rnd() * 4), at }];
        if (second % 4 === 0) out.push({ type: 'buy', building: BUILDINGS[Math.floor(rnd() * 3)], amount: 1, at: at + 50 });
        if (second % 9 === 0) out.push({ type: 'comet', at: at + 60 });
        return out;
    });
    const last = saves[saves.length - 1].now;
    saves.push({ actions: [], now: last + 9 * 3600000 }); // a night away
    saves.push(...playing(last + 9 * 3600000, 3, (at) => [{ type: 'click', count: 5, at }]));
    write('main', { start: { seed: 123456, tick: T0, started: T0, runStarted: T0 }, saves });
}

// A late player opening the Milky Way: clicking Earth, buying drills, electrons, away for 8 hours, more digging
{
    const start = {
        seed: 987654, tick: T0, started: T0 - 90 * 86400000, runStarted: T0 - 86400000,
        ore: 1e40, runOre: 1e41, universeOre: 1e42, allOre: 1e43,
        buildings: Object.fromEntries(BUILDINGS.map((id, i) => [id, Math.max(10, 200 - i * 12)])),
        dark: 250, darkEarned: 900, strangeEarned: 40, strange: 40,
        milkyWay: null,
    };
    const drills = ['auger', 'rig', 'bore', 'lance'];
    const saves = playing(T0, 12, (at, second) => {
        const out = [];
        if (second === 0) out.push({ type: 'milkyWay', at });
        out.push({ type: 'dig', planet: 'earth', count: 4 + Math.floor(rnd() * 3), at: at + 10, ...(second % 17 === 5 ? { auto: true } : {}) });
        if (second % 3 === 1) out.push({ type: 'drill', planet: 'earth', id: drills[Math.floor(rnd() * 4)], at: at + 30 });
        if (second === 200) out.push({ type: 'electron', id: 'earthDig', at: at + 40 });
        if (second === 260) out.push({ type: 'excite', id: 'earthDig', at: at + 40 });
        return out;
    });
    const last = saves[saves.length - 1].now;
    saves.push({ actions: [], now: last + 8 * 3600000 });
    saves.push(...playing(last + 8 * 3600000, 3, (at) => [{ type: 'dig', planet: 'earth', count: 6, at }, { type: 'drill', planet: 'earth', id: 'auger', at: at + 5 }]));
    write('milky', { start, saves });
}

// Deep in the Earth: layer edges, hard rock, the perks, and the centre
{
    const start = {
        seed: 55555, tick: T0, started: T0 - 200 * 86400000, runStarted: T0 - 86400000,
        ore: 1e120, runOre: 1e121, universeOre: 1e122, allOre: 1e123,
        buildings: Object.fromEntries(BUILDINGS.map((id) => [id, 400])),
        dark: 50, darkEarned: 5000, strangeEarned: 900, strange: 900,
        milkyWay: { planets: { earth: { depth: 34.9999, currency: 5e7, earned: 6e7, clicks: 1000, drills: { auger: 60, rig: 40, bore: 20, lance: 5 } } }, electrons: { earthDig: 2, earthStrange: 1 } },
    };
    const saves = playing(T0, 6, (at, second) => [{ type: 'dig', planet: 'earth', count: 6, at }, ...(second % 5 === 0 ? [{ type: 'drill', planet: 'earth', id: 'lance', at: at + 20 }] : [])]);
    const last = saves[saves.length - 1].now;
    saves.push({ actions: [], now: last + 30 * 86400000 }); // a month away, through layers
    saves.push(...playing(last + 30 * 86400000, 2, (at) => [{ type: 'dig', planet: 'earth', count: 6, at }]));
    write('deep', { start, saves });
}
