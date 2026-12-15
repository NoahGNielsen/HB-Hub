// Writes the parity test's saves to tools/miner/fixtures/ (see parity.sh). Each is {start: a save, or the part of one
// that matters (hbHubMinerNormalize() fills in the rest), saves: [{actions, now}, ...]}: what the page sends every 30
// seconds, made here with a fixed random number generator so the files are always the same. Run it again after
// changing what's in here: node makeFixtures.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { loadRules, readConfig } from './rules.mjs';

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

// The drills' skill trees: unlocking, buying up to the cap, every node, every ability (Night Shift across time away)
{
    const start = {
        seed: 31337, tick: T0, started: T0 - 100 * 86400000, runStarted: T0 - 86400000,
        ore: 1e60, runOre: 1e61, universeOre: 1e62, allOre: 1e63,
        buildings: Object.fromEntries(BUILDINGS.map((id) => [id, 150])),
        dark: 0, darkEarned: 2000, strangeEarned: 100, strange: 100,
        milkyWay: { planets: { earth: { depth: 30, currency: 1e13, earned: 1e13, clicks: 0, drills: { auger: 8, rig: 0, bore: 0, lance: 0 } } }, electrons: {} },
    };
    const drills = ['auger', 'rig', 'bore', 'lance'];
    const nodes = Object.keys(CONFIG.drillTree);
    const saves = playing(T0, 14, (at, second) => {
        const out = [{ type: 'dig', planet: 'earth', count: 5, at }];
        if (second < 4) out.push({ type: 'unlock', planet: 'earth', id: drills[second], at: at + 5 }); // auger's again fails
        for (const drill of drills) out.push({ type: 'drill', planet: 'earth', id: drill, at: at + 10 });
        if (second % 2 === 1) {
            const drill = drills[Math.floor(rnd() * 4)];
            out.push({ type: 'node', planet: 'earth', drill, node: nodes[Math.floor(rnd() * nodes.length)], at: at + 20 });
        }
        if (second % 30 === 29) for (const ability of Object.keys(CONFIG.drillAbilities)) out.push({ type: 'ability', id: ability, at: at + 30 });
        return out;
    });
    // Every node of every drill, in order, then the abilities, then away for 10 hours (8 of them in a Night Shift)
    let last = saves[saves.length - 1].now;
    const buyAll = [];
    let at = last + 1000;
    for (let round = 0; round < 3; round++) {
        for (const drill of drills) {
            for (let i = 0; i < 40; i++) buyAll.push({ type: 'drill', planet: 'earth', id: drill, at: at++ });
            for (const node of nodes) buyAll.push({ type: 'node', planet: 'earth', drill, node, at: at++ });
        }
    }
    for (const ability of Object.keys(CONFIG.drillAbilities)) buyAll.push({ type: 'ability', id: ability, at: at += 500 });
    buyAll.push({ type: 'dig', planet: 'earth', count: 10, at: at += 500 });
    saves.push({ actions: buyAll, now: last + 30000 });
    last += 30000;
    saves.push({ actions: [], now: last + 10 * 3600000 });
    last += 10 * 3600000;
    saves.push(...playing(last, 2, (a) => [{ type: 'dig', planet: 'earth', count: 6, at: a }, { type: 'ability', id: 'seismicPulse', at: a + 1 }, { type: 'ability', id: 'elbowGrease', at: a + 2 }]));
    write('tree', { start, saves });
}

// The abilities on a half-built tree: Night Shift and then 10 hours away (8 at full speed, 2 at the away share),
// Meltdown in the inner core, Seismic Pulse and Elbow Grease while clicking
{
    const half = ['cap1', 'cap2', 'speed1', 'speed2', 'click1', 'click2', 'cheap1', 'ability'];
    const start = {
        seed: 4242, tick: T0, started: T0 - 100 * 86400000, runStarted: T0 - 86400000,
        ore: 1e60, runOre: 1e61, universeOre: 1e62, allOre: 1e63,
        buildings: Object.fromEntries(BUILDINGS.map((id) => [id, 150])),
        dark: 0, darkEarned: 2000, strangeEarned: 100, strange: 100,
        milkyWay: {
            planets: { earth: { depth: 5300, currency: 1e9, earned: 1e9, clicks: 0, drills: { auger: 60, rig: 55, bore: 40, lance: 30 },
                unlocked: ['auger', 'rig', 'bore', 'lance'], tree: { auger: half, rig: half, bore: [...half, 'synergy'], lance: half } } },
            electrons: { earthDig: 3 }, abilities: { seismicPulse: T0 - 1700000 },
        },
    };
    const saves = playing(T0, 4, (at, second) => {
        const out = [{ type: 'dig', planet: 'earth', count: 6, at }];
        if (second === 2) out.push({ type: 'ability', id: 'meltdown', at: at + 1 });
        if (second === 40) out.push({ type: 'ability', id: 'elbowGrease', at: at + 1 });
        if (second === 50) out.push({ type: 'ability', id: 'seismicPulse', at: at + 1 }); // its cooldown is over by then
        if (second === 70) out.push({ type: 'ability', id: 'elbowGrease', at: at + 1 }); // still cooling down
        if (second === 100) out.push({ type: 'ability', id: 'nightShift', at: at + 1 });
        return out;
    });
    const last = saves[saves.length - 1].now;
    saves.push({ actions: [], now: last + 10 * 3600000 });
    saves.push(...playing(last + 10 * 3600000, 2, (a) => [{ type: 'dig', planet: 'earth', count: 6, at: a }, { type: 'ability', id: 'nightShift', at: a + 2 }]));
    write('abilities', { start, saves });
}

// Diamond country: 40 saves of 20 clicks a second just above and then inside the 150-410 km band, so some clicks find a
// Star Shard (1 in 5,000) and auto-clicks don't; then a jump past 410 km with a strong drill set (the landmark
// achievements on the way)
{
    const start = {
        seed: 77, tick: T0, started: T0 - 100 * 86400000, runStarted: T0 - 86400000,
        ore: 1e30, runOre: 1e31, universeOre: 1e32, allOre: 1e33,
        buildings: Object.fromEntries(BUILDINGS.map((id) => [id, 100])),
        dark: 0, darkEarned: 2000, strangeEarned: 100, strange: 100, shards: 2, shardsCaught: 5,
        milkyWay: {
            planets: { earth: { depth: 149.99, currency: 0, earned: 0, clicks: 123, drills: { auger: 1 }, unlocked: ['auger'], tree: {} } },
            electrons: {}, abilities: {},
        },
    };
    const saves = playing(T0, 40, (at, second) => [
        { type: 'dig', planet: 'earth', count: second % 7 === 0 ? 15 : 20, at },
        ...(second % 7 === 0 ? [{ type: 'dig', planet: 'earth', count: 5, auto: true, at: at + 50 }] : []),
    ]);
    write('landmarks', { start, saves });
}

// What finished Anomalies give: one save with every Anomaly finished (one of them only in a stack) and an Anomaly
// carried on from before whose stored goal is above the new, 15% lower one (it finishes at the first check), then digs
// (Hands Only), electrons excited past the old top level (Naked Singularity) and time going by with Strange Matter at
// 300 (where 1 + Strange Matter is more than 1.008^300); and one with only Iron Universe and The Gauntlet, a saved
// Anomaly whose goal goes down when it's carried on, and Strange Matter at 3000
{
    const record = { done: 1, best: 3600000, engine: 1 };
    const ids = ['deadHands+darkSky', 'inflation', 'bareMetal', 'entropy', 'minimalist', 'oneTrack', 'unstableVacuum', 'speedOfLight',
        'nakedSingularity', 'ironUniverse', 'handsOnly', 'gauntlet'];
    const base = {
        tick: T0, started: T0 - 100 * 86400000, runStarted: T0 - 86400000,
        ore: 1e60, runOre: 1e61, universeOre: 1e62, allOre: 1e63,
        buildings: Object.fromEntries(BUILDINGS.map((id) => [id, 150])),
        dark: 10, darkEarned: 5000, strange: 0,
        milkyWay: {
            planets: { earth: { depth: 20, currency: 1e12, earned: 1e12, clicks: 0, drills: { auger: 10 }, unlocked: ['auger'], tree: {} } },
            electrons: { earthDig: 5 }, abilities: {},
        },
    };
    const game = { tick: T0, started: T0 - 3600000, runStarted: T0 - 3600000, ore: 1e10, runOre: 1e12, antimatterEarned: 0.9e17,
        buildings: Object.fromEntries(BUILDINGS.map((id) => [id, 20])) };
    const all = {
        ...base, seed: 9001, strangeEarned: 300, anomalies: Object.fromEntries(ids.map((id) => [id, record])),
        anomaly: { mods: ['bareMetal'], started: T0 - 3600000, goal: 1e17, state: game },
    };
    const saves = playing(T0, 6, (at, second) => {
        const out = [{ type: 'dig', planet: 'earth', count: 10, at }, { type: 'click', count: 5, at: at + 5 }];
        if (second % 20 === 3) out.push({ type: 'excite', id: 'earthDig', at: at + 40 });
        return out;
    });
    saves.push({ actions: [], now: saves[saves.length - 1].now + 6 * 3600000 });
    write('cleared', { start: all, saves });

    const some = {
        ...base, seed: 9002, strangeEarned: 3000,
        anomalies: { ironUniverse: record, gauntlet: record, darkSky: record },
        anomaly: null,
        saved: { darkSky: { mods: ['darkSky'], started: T0 - 7200000, goal: 3e18, state: { ...game, antimatterEarned: 2.7e18 } } },
    };
    const later = playing(T0, 2, (at, second) => (second === 4 ? [{ type: 'anomalyResume', key: 'darkSky', at }] : [{ type: 'click', count: 5, at }]));
    later.push({ actions: [], now: later[later.length - 1].now + 3600000 });
    write('clearedSome', { start: some, saves: later });
}

// Iron Universe's goal back down (2e23 to 1e21, 12 Dec 2026): a run started on dev at 2e23, with 2e23 stored, gets 1e21
// at the next check and finishes (a stored goal only ever goes down), and the next one started gets 1e21. parity.mjs checks both.
{
    const start = {
        tick: T0, started: T0 - 100 * 86400000, runStarted: T0 - 86400000, seed: 9003,
        ore: 1e60, runOre: 1e61, universeOre: 1e62, allOre: 1e63,
        buildings: Object.fromEntries(BUILDINGS.map((id) => [id, 150])),
        dark: 10, darkEarned: 5000, strange: 10, strangeEarned: 300, skills: ['theory'], anomalies: {},
        anomaly: { mods: ['ironUniverse'], started: T0 - 86400000, goal: 2e23, state: {
            tick: T0, started: T0 - 86400000, runStarted: T0 - 86400000, ore: 1e19, runOre: 9.9997e20, universeOre: 9.9997e20,
            allOre: 9.9997e20, buildings: Object.fromEntries(BUILDINGS.map((id) => [id, 150])),
        } },
    };
    const saves = playing(T0, 2, (at, second) => [{ type: 'click', count: 5, at }]);
    saves[1].actions.unshift({ type: 'anomalyStart', mods: ['ironUniverse'], at: saves[0].now + 500 });
    write('ironGoal', { start, saves });
}

// Knowledge Levels (12 Dec 2026): Human Knowledge 20 short of level 6 (1,000,000), dug past it by clicks and drills,
// so the dig speed changes part way through a save; then a night away. parity.mjs checks the level's achievement.
{
    const start = {
        seed: 9004, tick: T0, started: T0 - 100 * 86400000, runStarted: T0 - 86400000,
        ore: 1e40, runOre: 1e41, universeOre: 1e42, allOre: 1e43,
        buildings: Object.fromEntries(BUILDINGS.map((id) => [id, 100])),
        dark: 10, darkEarned: 900, strangeEarned: 40, strange: 40,
        milkyWay: {
            planets: { earth: { depth: 40, currency: 5000, earned: 1e6 - 20, clicks: 0, drills: { auger: 20, rig: 5 }, unlocked: ['auger', 'rig'], tree: {} } },
            electrons: {}, abilities: {},
        },
    };
    const saves = playing(T0, 2, (at) => [{ type: 'dig', planet: 'earth', count: 5, at }]);
    saves.push({ actions: [], now: saves[saves.length - 1].now + 8 * 3600000 });
    write('knowledge', { start, saves });
}

// Planets opened by Knowledge Level (12 Dec 2026): Earth dug to its centre in the first save, so Core Sample's lump of
// Human Knowledge takes the player past 1e9, Knowledge Level 9, where the Moon opens. parity.mjs checks its achievement.
{
    const start = {
        seed: 9005, tick: T0, started: T0 - 100 * 86400000, runStarted: T0 - 86400000,
        ore: 1e40, runOre: 1e41, universeOre: 1e42, allOre: 1e43,
        buildings: Object.fromEntries(BUILDINGS.map((id) => [id, 100])),
        dark: 10, darkEarned: 900, strangeEarned: 40, strange: 40,
        milkyWay: {
            planets: { earth: { depth: 6371 - 1e-5, currency: 5000, earned: 4.1e8, clicks: 0,
                drills: { auger: 100, rig: 100, bore: 25, lance: 25 }, unlocked: ['auger', 'rig', 'bore', 'lance'], tree: {} } },
            electrons: {}, abilities: {},
        },
    };
    const saves = playing(T0, 2, (at) => [{ type: 'dig', planet: 'earth', count: 5, at }]);
    write('moonOpen', { start, saves });
}

// The main game's prestige in the Milky Way (12 Dec 2026): 12,345 Big Crunches (+20.5% Geology, under the cap) and
// 2,000,000 Warp Jumps (over the cap: +30% digging), digging by clicks and drills, then a night away
{
    const start = {
        seed: 9006, tick: T0, started: T0 - 100 * 86400000, runStarted: T0 - 86400000,
        ore: 1e40, runOre: 1e41, universeOre: 1e42, allOre: 1e43,
        buildings: Object.fromEntries(BUILDINGS.map((id) => [id, 100])),
        dark: 10, darkEarned: 900, strangeEarned: 40, strange: 40, crunches: 12345, warps: 2000000,
        milkyWay: {
            planets: { earth: { depth: 30, currency: 5000, earned: 1e5, clicks: 0, drills: { auger: 20, rig: 5 }, unlocked: ['auger', 'rig'], tree: {} } },
            electrons: { earthDig: 1 }, abilities: {},
        },
    };
    const saves = playing(T0, 2, (at) => [{ type: 'dig', planet: 'earth', count: 5, at }]);
    saves.push({ actions: [], now: saves[saves.length - 1].now + 8 * 3600000 });
    write('prestige', { start, saves });
}

// Boreholes (Dec 2026): an old save at Earth's centre, with no borehole numbers, counts its hole as 1; it starts a new
// borehole and digs it with clicks and drills (its depth is the hole's, Earth's own stays at the centre), then a night away
// digs on. Blue Marble is put on in the second save, while the new hole is dug (the centre was reached, so it's still
// had). parity.mjs checks the count, the open hole and the skin.
{
    const start = {
        seed: 9007, tick: T0, started: T0 - 100 * 86400000, runStarted: T0 - 86400000,
        ore: 1e40, runOre: 1e41, universeOre: 1e42, allOre: 1e43,
        buildings: Object.fromEntries(BUILDINGS.map((id) => [id, 100])),
        dark: 10, darkEarned: 900, strangeEarned: 40, strange: 40,
        milkyWay: {
            planets: { earth: { depth: 6371, currency: 5e6, earned: 4.2e8, clicks: 0,
                drills: { auger: 100, rig: 100, bore: 50, lance: 50 }, unlocked: ['auger', 'rig', 'bore', 'lance'],
                tree: { auger: ['speed1', 'speed2'], rig: ['speed1'], bore: [], lance: [] } } },
            electrons: {}, abilities: {},
        },
    };
    const saves = playing(T0, 2, (at, second) => (second === 0 ? [{ type: 'borehole', planet: 'earth', at }] : [])
        .concat(second === 40 ? [{ type: 'skin', id: 'earth', at }] : [])
        .concat([{ type: 'dig', planet: 'earth', count: 5, at: at + 1 }]));
    saves.push({ actions: [], now: saves[saves.length - 1].now + 8 * 3600000 });
    write('boreholes', { start, saves });
}

// A borehole finished: the fifth, just short of the centre, so the first clicks finish it (5 holes, +25% digging, the
// Swiss Cheese achievement), and the borehole action a few seconds later starts a sixth, which the rest of it digs.
{
    const start = {
        seed: 9008, tick: T0, started: T0 - 100 * 86400000, runStarted: T0 - 86400000,
        ore: 1e40, runOre: 1e41, universeOre: 1e42, allOre: 1e43,
        buildings: Object.fromEntries(BUILDINGS.map((id) => [id, 100])),
        dark: 10, darkEarned: 900, strangeEarned: 40, strange: 40,
        milkyWay: {
            planets: { earth: { depth: 6371, currency: 5e6, earned: 2e9, clicks: 0, boreholes: 4, hole: 6371 - 1e-6,
                drills: { auger: 100, rig: 100, bore: 50, lance: 50 }, unlocked: ['auger', 'rig', 'bore', 'lance'], tree: {} } },
            electrons: {}, abilities: {},
        },
    };
    const saves = playing(T0, 2, (at, second) => (second === 5 ? [{ type: 'borehole', planet: 'earth', at }] : [])
        .concat([{ type: 'dig', planet: 'earth', count: 3, at: at + 1 }]));
    write('boreholeEnd', { start, saves });
}

// The Moon opened (Dec 2026): Earth at its centre (Knowledge Level 9) with Digging Electron at level 5, the Moon not in
// the save yet. Raising the electron to 6 works because the open Moon counts for the energy levels before it's dug;
// the first click on the Moon puts it in the save; a click on a planet that doesn't exist does nothing; a Regolith Scoop
// is bought from the Selenology the clicks dig. parity.mjs checks all of it.
{
    const start = {
        seed: 9009, tick: T0, started: T0 - 100 * 86400000, runStarted: T0 - 86400000,
        ore: 1e40, runOre: 1e41, universeOre: 1e42, allOre: 1e43,
        buildings: Object.fromEntries(BUILDINGS.map((id) => [id, 100])),
        dark: 10, darkEarned: 900, strangeEarned: 40, strange: 40,
        milkyWay: {
            planets: { earth: { depth: 6371, currency: 5e8, earned: 4.2e8, clicks: 0, boreholes: 1, hole: null,
                drills: { auger: 100, rig: 100, bore: 50, lance: 50 }, unlocked: ['auger', 'rig', 'bore', 'lance'], tree: {} } },
            electrons: { earthDig: 5 }, abilities: {},
        },
    };
    const saves = playing(T0, 2, (at, second) => (second === 0 ? [{ type: 'excite', id: 'earthDig', at }] : [])
        .concat(second === 1 ? [{ type: 'dig', planet: 'mars', count: 5, at }, { type: 'dig', planet: 'pluto', count: 5, at }] : [])
        .concat(second >= 1 ? [{ type: 'dig', planet: 'moon', count: 5, at: at + 1 }] : [])
        .concat(second === 20 || second === 40 ? [{ type: 'drill', planet: 'moon', id: 'scoop', at: at + 2 }] : []));
    write('moonStart', { start, saves });
}

// The Moon dug (Dec 2026): just above the bottom of its crust, with a Regolith Scoop tree up to Low Gravity Leap. Leap
// jumps 2 km through the rest of the crust into the mantle (the landmark's achievement, Lunar Survey's perk, the
// Selenology of those km); a second Leap in the same save is too soon. A Rover tree node, the Lunar Electron (Selenology
// and Geology) and an energy level for it, an unlock and a Core Tube Rig, clicks on the Moon all along, then clicks on
// Earth (whose borehole is being dug) in the second save, and a night away digging both.
{
    const start = {
        seed: 9010, tick: T0, started: T0 - 100 * 86400000, runStarted: T0 - 86400000,
        ore: 1e40, runOre: 1e41, universeOre: 1e42, allOre: 1e43,
        buildings: Object.fromEntries(BUILDINGS.map((id) => [id, 100])),
        dark: 10, darkEarned: 900, strangeEarned: 40, strange: 40,
        milkyWay: {
            planets: {
                earth: { depth: 6371, currency: 5e8, earned: 4.2e8, clicks: 0, boreholes: 2, hole: 120,
                    drills: { auger: 100, rig: 100, bore: 50, lance: 50 }, unlocked: ['auger', 'rig', 'bore', 'lance'],
                    tree: { auger: ['speed1', 'speed2'], rig: [], bore: [], lance: [] } },
                moon: { depth: 39.5, currency: 6e8, earned: 1e9, clicks: 0, drills: { scoop: 30, rover: 12, coreTube: 0, sinter: 0 },
                    unlocked: ['scoop', 'rover'], tree: { scoop: ['speed1', 'speed2', 'click1', 'click2', 'ability'], rover: [], coreTube: [], sinter: [] } },
            },
            electrons: {}, abilities: {},
        },
    };
    const saves = playing(T0, 2, (at, second) => (second === 2 || second === 20 ? [{ type: 'ability', id: 'lowGravityLeap', at }] : [])
        .concat(second === 4 ? [{ type: 'node', planet: 'moon', drill: 'rover', node: 'speed1', at }] : [])
        .concat(second === 6 ? [{ type: 'electron', id: 'moonDig', at }] : [])
        .concat(second === 8 ? [{ type: 'excite', id: 'moonDig', at }] : [])
        .concat(second === 12 ? [{ type: 'unlock', planet: 'moon', id: 'coreTube', at }, { type: 'drill', planet: 'moon', id: 'coreTube', at: at + 1 }] : [])
        .concat([{ type: 'dig', planet: second < 30 ? 'moon' : 'earth', count: 5, at: at + 2 }]));
    saves.push({ actions: [], now: saves[saves.length - 1].now + 8 * 3600000 });
    write('moon', { start, saves });
}

// Mars (Dec 2026): the Moon at its centre (Lunar Core's Human Knowledge takes the player to Knowledge Level 12, which
// opens Mars), Mars in the save with Rover Corers and Thermal Moles. It starts a minute before one of this save's dust
// storms: clicks and the Red Electron (Areology and Geology) first, then a save with no clicks on Mars that ends just
// as the storm starts, one inside it (Mars's drills stopped, Earth's still digging), one with Dust Shield used in the
// storm (the drills dig again, the achievement), and a night away with storms in it, the shield over after 2 hours.
{
    const R = loadRules(CONFIG);
    const seed = 9011;
    const window = Math.floor(T0 / CONFIG.stormEvery) + 1;
    const from = R.stormAt({ seed }, window) - 60000; // a minute before the storm
    const tree = ['speed1', 'speed2', 'click1', 'click2', 'ability'];
    const start = {
        seed, tick: from, started: from - 100 * 86400000, runStarted: from - 86400000,
        ore: 1e40, runOre: 1e41, universeOre: 1e42, allOre: 1e43,
        buildings: Object.fromEntries(BUILDINGS.map((id) => [id, 100])),
        dark: 10, darkEarned: 900, strangeEarned: 40, strange: 40,
        milkyWay: {
            planets: {
                earth: { depth: 6371, currency: 5e8, earned: 4.2e8, clicks: 0, boreholes: 3, hole: 300,
                    drills: { auger: 100, rig: 100, bore: 50, lance: 50 }, unlocked: ['auger', 'rig', 'bore', 'lance'],
                    tree: { auger: [], rig: [], bore: [], lance: [] } },
                moon: { depth: 1737, currency: 1e9, earned: 5e11, clicks: 0, drills: { scoop: 50, rover: 50, coreTube: 50, sinter: 50 },
                    unlocked: ['scoop', 'rover', 'coreTube', 'sinter'], tree: { scoop: [], rover: [], coreTube: [], sinter: [] } },
                mars: { depth: 0.3, currency: 6e11, earned: 1e12, clicks: 0, drills: { corer: 30, mole: 12, melter: 0, areoBore: 0 },
                    unlocked: ['corer', 'mole'], tree: { corer: tree, mole: tree, melter: [], areoBore: [] } },
            },
            electrons: {}, abilities: {},
        },
    };
    const saves = playing(from, 4, (at, second) => (second === 5 ? [{ type: 'electron', id: 'marsDig', at }] : [])
        .concat(second === 91 ? [{ type: 'ability', id: 'dustShield', at }] : [])
        .concat([{ type: 'dig', planet: second < 30 ? 'mars' : 'earth', count: 5, at: at + 2 }]));
    saves.push({ actions: [], now: saves[saves.length - 1].now + 8 * 3600000 });
    write('mars', { start, saves });
}

// Boreholes on every planet (Dec 2026): Earth with 22 holes, the Moon at its centre with its second hole just short of
// it, Mars at its centre (an old save without borehole numbers, so its first hole counts: 24 in all). The first clicks
// on the Moon finish its hole (25 in all, Hollow Earth), then new holes are started on the Moon and on Mars, and
// a night away digs them with the drills. parity.mjs checks the counts, the open holes and the borehole bonus (Earth's
// cap is 5, so 17 of its holes are past it and give the optional extra).
{
    const all = (ids) => Object.fromEntries(ids.map((id) => [id, []]));
    const start = {
        seed: 9012, tick: T0, started: T0 - 100 * 86400000, runStarted: T0 - 86400000,
        ore: 1e40, runOre: 1e41, universeOre: 1e42, allOre: 1e43,
        buildings: Object.fromEntries(BUILDINGS.map((id) => [id, 100])),
        dark: 10, darkEarned: 900, strangeEarned: 40, strange: 40,
        milkyWay: {
            planets: {
                earth: { depth: 6371, currency: 5e8, earned: 4.2e8, clicks: 0, boreholes: 22, hole: 300,
                    drills: { auger: 100, rig: 100, bore: 50, lance: 50 }, unlocked: ['auger', 'rig', 'bore', 'lance'],
                    tree: all(['auger', 'rig', 'bore', 'lance']) },
                moon: { depth: 1737, currency: 1e9, earned: 5e11, clicks: 0, boreholes: 1, hole: 1737 - 1e-6,
                    drills: { scoop: 50, rover: 50, coreTube: 50, sinter: 50 }, unlocked: ['scoop', 'rover', 'coreTube', 'sinter'],
                    tree: all(['scoop', 'rover', 'coreTube', 'sinter']) },
                mars: { depth: 3390, currency: 1e12, earned: 3e14, clicks: 0,
                    drills: { corer: 50, mole: 50, melter: 50, areoBore: 50 }, unlocked: ['corer', 'mole', 'melter', 'areoBore'],
                    tree: all(['corer', 'mole', 'melter', 'areoBore']) },
            },
            electrons: {}, abilities: {},
        },
    };
    const saves = playing(T0, 2, (at, second) => (second === 4 ? [{ type: 'borehole', planet: 'moon', at }] : [])
        .concat(second === 6 ? [{ type: 'borehole', planet: 'mars', at }] : [])
        .concat([{ type: 'dig', planet: 'moon', count: 3, at: at + 1 }]));
    saves.push({ actions: [], now: saves[saves.length - 1].now + 8 * 3600000 });
    write('holesEverywhere', { start, saves });
}

// A planet that's only in this test (Dec 2026): 'testia' is added to HBHUB_MINER_PLANETS and HBHUB_MINER_PLANET_UNLOCKS
// by the fixture's 'patch' (parity.php), with nothing but its data: two layers, one drill and a centre perk. It's dug
// just short of its centre; the first click reaches it (its first borehole), a borehole is started, and clicks and a
// night away dig it. That no code had to change for it to get boreholes is the point (parity.mjs checks it does).
{
    const patch = {
        HBHUB_MINER_PLANETS: {
            testia: { name: 'Testia', called: 'Testia', shell: 4, currency: 'Testology', centrePerk: 'ironDust', knowledgeWeight: 1,
                layers: {
                    crust: { name: 'Crust', to: 10, perKm: 1000, hard: 0.5 },
                    core: { name: 'Core', to: 20, perKm: 2000, hard: 0.25 },
                },
                drills: {
                    spade: { name: 'Test Spade', plural: 'Test Spades', icon: 'auger', cost: 10, km: 1e-6, unlock: 0, tier: 0,
                        text: 'Only for the parity test.' },
                } },
        },
        HBHUB_MINER_PLANET_UNLOCKS: { testia: { name: 'Testia', level: 1 } },
    };
    const start = {
        seed: 9013, tick: T0, started: T0 - 100 * 86400000, runStarted: T0 - 86400000,
        ore: 1e40, runOre: 1e41, universeOre: 1e42, allOre: 1e43,
        buildings: Object.fromEntries(BUILDINGS.map((id) => [id, 100])),
        dark: 10, darkEarned: 900, strangeEarned: 40, strange: 40,
        milkyWay: {
            planets: {
                earth: { depth: 6371, currency: 5e8, earned: 4.2e8, clicks: 0,
                    drills: { auger: 100, rig: 0, bore: 0, lance: 0 }, unlocked: ['auger'], tree: {} },
                testia: { depth: 20 - 1e-6, currency: 0, earned: 1e6, clicks: 0, drills: { spade: 10 }, unlocked: ['spade'], tree: { spade: [] } },
            },
            electrons: {}, abilities: {},
        },
    };
    const saves = playing(T0, 2, (at, second) => (second === 3 ? [{ type: 'borehole', planet: 'testia', at }] : [])
        .concat([{ type: 'dig', planet: 'testia', count: 3, at: at + 1 }]));
    saves.push({ actions: [], now: saves[saves.length - 1].now + 8 * 3600000 });
    write('newPlanet', { patch, start, saves });
}

// Anomaly levels (14 Dec 2026). Old records (no level) count as level 1 done. Dark Sky has finished level 3, Inflation
// and Bare Metal level 4. In the first save: Dark Sky at level 4, started with its goal already reached, finishes at
// the first click (level 4 done, so 5 opens); level 6 (not open) and Naked Singularity at level 2 (Tier III has no
// levels) can't be started; level 5 is, with 1000^4 times the goal, and saved; then this week's weekly Anomaly (Dark Sky
// + Inflation + Bare Metal), saved at level 3 with its goal reached, is carried on and finishes, which opens its levels
// 1 and 2 with no time; and the weekly is started again with no level given, so at its own: 3, one below the lowest of
// its Anomalies (4, 4 and 4). In the second save the weekly at level 4 (the highest, the old rule) can't be started,
// and Dark Sky's level 5 is carried on. parity.mjs checks the levels and goals.
{
    const R = loadRules(CONFIG);
    const weekly = R.weeklyMods(R.weekOf(T0));
    const weeklyKey = weekly.join('+');
    const record = { done: 1, best: 3600000, engine: 1 }; // from before levels
    const game = (antimatterEarned) => ({ tick: T0, started: T0 - 3600000, runStarted: T0 - 3600000, ore: 1e10, runOre: 1e12,
        antimatterEarned, buildings: Object.fromEntries(BUILDINGS.map((id) => [id, 20])) });
    const weeklyGoal = R.anomalyGoal(weekly, [], 3);
    const leveled = (level) => ({ done: level, best: 3600000, engine: 1, level, bests: Array(level).fill(3600000) });
    const start = {
        seed: 9010, tick: T0, started: T0 - 100 * 86400000, runStarted: T0 - 86400000,
        ore: 1e60, runOre: 1e61, universeOre: 1e62, allOre: 1e63,
        buildings: Object.fromEntries(BUILDINGS.map((id) => [id, 150])),
        dark: 10, darkEarned: 5000, strange: 10, strangeEarned: 300, skills: ['theory'],
        // Each of the weekly's done already, and not Dead Hands: 'cleared' stays the same while Dark Sky is saved
        anomalies: { darkSky: leveled(3), inflation: leveled(4), bareMetal: leveled(4), 'darkSky+inflation': record },
        anomaly: { mods: ['darkSky'], started: T0 - 3600000, level: 4, goal: R.anomalyGoal(['darkSky'], [], 4), state: game(3.1e27) },
        saved: { [weeklyKey]: { mods: weekly, started: T0 - 7200000, level: 3, goal: weeklyGoal, state: game(weeklyGoal * 1.01) } },
    };
    const saves = playing(T0, 2, (at) => [{ type: 'click', count: 5, at }]);
    const first = saves[0].actions;
    const at = (i) => first[i].at + 100;
    first.splice(2, 0,
        { type: 'anomalyStart', mods: ['darkSky'], level: 6, at: at(1) },
        { type: 'anomalyStart', mods: ['nakedSingularity'], level: 2, at: at(1) + 10 },
        { type: 'anomalyStart', mods: ['darkSky'], level: 5, at: at(1) + 20 },
        { type: 'anomalySave', at: at(1) + 30 },
        { type: 'anomalyResume', key: weeklyKey, at: at(1) + 40 });
    first.splice(9, 0, { type: 'anomalyStart', mods: weekly, at: at(8) });
    saves[1].actions.unshift({ type: 'anomalyQuit', at: saves[0].now + 100 }, { type: 'anomalyStart', mods: weekly, level: 4, at: saves[0].now + 200 },
        { type: 'anomalyResume', key: 'darkSky', at: saves[0].now + 300 });
    write('levels', { start, saves });
}

// What Anomaly levels pay (14 Dec 2026), played as a member who can give, so parity.mjs compares the parts given too
// ('give'). Inflation finished 5% faster than its best (repeat share: a new best only pays in full at
// anomalyBestMargin, 10%, faster), Bare Metal 17% faster (in full), Inflation + Bare Metal at level 1, a level a weekly
// one opened with no time of its own (repeat share), and this week's weekly Anomaly at level 3, which pays for level 3
// only and opens levels 1 and 2 of its stack with no time.
{
    const R = loadRules(CONFIG);
    const weekly = R.weeklyMods(R.weekOf(T0));
    const weeklyKey = weekly.join('+');
    const record = { done: 1, best: 3600000, engine: 1 }; // from before levels
    const game = (antimatterEarned) => ({ tick: T0, started: T0 - 3600000, runStarted: T0 - 3600000, ore: 1e10, runOre: 1e12,
        antimatterEarned, buildings: Object.fromEntries(BUILDINGS.map((id) => [id, 20])) });
    const weeklyGoal = R.anomalyGoal(weekly, [], 3);
    const start = {
        seed: 9011, tick: T0, started: T0 - 100 * 86400000, runStarted: T0 - 86400000,
        ore: 1e60, runOre: 1e61, universeOre: 1e62, allOre: 1e63, warps: 5,
        buildings: Object.fromEntries(BUILDINGS.map((id) => [id, 150])),
        dark: 10, darkEarned: 5000, strange: 10, strangeEarned: 300, skills: ['theory'],
        anomalies: {
            darkSky: record, inflation: record, bareMetal: record,
            'inflation+bareMetal': { done: 1, best: 5000000, engine: 1, level: 3, bests: [null, null, 5000000] },
        },
        anomaly: { mods: ['inflation'], started: T0 - 3420000, level: 1, goal: R.anomalyGoal(['inflation']), state: game(2.1e21) },
        saved: {
            bareMetal: { mods: ['bareMetal'], started: T0 - 3000000, level: 1, goal: R.anomalyGoal(['bareMetal']), state: game(1.1e17) },
            'inflation+bareMetal': { mods: ['inflation', 'bareMetal'], started: T0 - 600000, level: 1, goal: R.anomalyGoal(['inflation', 'bareMetal']), state: game(1.1e17) },
            [weeklyKey]: { mods: weekly, started: T0 - 7200000, level: 3, goal: weeklyGoal, state: game(weeklyGoal * 1.01) },
        },
    };
    const saves = playing(T0, 1, (at) => [{ type: 'click', count: 5, at }]);
    const actions = saves[0].actions;
    for (const [i, key] of [[1, 'bareMetal'], [3, 'inflation+bareMetal'], [5, weeklyKey]]) {
        actions.splice(i * 2 - 1, 0, { type: 'anomalyResume', key, at: actions[i * 2 - 2].at + 50 });
    }
    write('levelsPay', { give: true, start, saves });
}

// Strange Matter's softcap (14 Dec 2026): a save far past CONFIG.strangeSoftcap mining, buying and catching comets, a
// night away, then a Big Rip's worth of Strange Matter added in a second save at the cap itself. The ore every second
// is worked out from the multiplier, so any difference between the two sides' strangeMultiplier() shows up here;
// parity.mjs also checks the numbers it gives around the cap.
{
    const save = (strangeEarned, seedNumber) => ({
        seed: seedNumber, tick: T0, started: T0 - 60 * 86400000, runStarted: T0 - 86400000,
        ore: 1e60, runOre: 1e61, universeOre: 1e62, allOre: 1e63,
        buildings: Object.fromEntries(BUILDINGS.map((id) => [id, 300])),
        dark: 50, darkEarned: 5000, strangeEarned, strange: 100,
    });
    for (const [name, strangeEarned, seedNumber] of [['softcap', 19652, 9101], ['softcapAt', CONFIG.strangeSoftcap, 9102]]) {
        const saves = playing(T0, 4, (at, second) => [{ type: 'click', count: 4, at },
            ...(second % 6 === 0 ? [{ type: 'buy', building: BUILDINGS[second % BUILDINGS.length], amount: 1, at: at + 40 }] : []),
            ...(second % 11 === 0 ? [{ type: 'comet', at: at + 60 }] : [])]);
        const last = saves[saves.length - 1].now;
        saves.push({ actions: [], now: last + 8 * 3600000 }); // a night away
        write(name, { start: save(strangeEarned, seedNumber), saves });
    }
}

// The guard on the production chain (14 Dec 2026): Dark Matter and Antimatter so big that the multipliers overflow,
// with half the buildings owned 0 times. Before the guard that was Infinity x 0 = NaN for those buildings, and the whole
// rate NaN; now every step is brought down to the biggest float, so the rate is the biggest float and the ore stops
// there. parity.mjs checks the rate and that no number in the save is NaN.
{
    const start = {
        seed: 9201, tick: T0, started: T0 - 60 * 86400000, runStarted: T0 - 86400000,
        ore: 1e300, runOre: 1e300, universeOre: 1e300, allOre: 1e300,
        buildings: Object.fromEntries(BUILDINGS.map((id, i) => [id, i % 2 ? 0 : 300])),
        dark: 50, darkEarned: 1e300, antimatterEarned: 1e300, strangeEarned: 19652, strange: 100,
    };
    const saves = playing(T0, 3, (at, second) => [{ type: 'click', count: 4, at },
        ...(second % 11 === 0 ? [{ type: 'comet', at: at + 60 }] : [])]);
    const last = saves[saves.length - 1].now;
    saves.push({ actions: [], now: last + 8 * 3600000 }); // a night away
    write('overflow', { start, saves });
}

// The Big Bounce (December 2026, HBHUB_MINER_BOUNCE_*). parity.mjs checks the numbers each ends with.
// - bounce: the first bounce, from a save past the goal: the free nodes, 100 points, three nodes bought with them (and
//   one too dear), a second bounce that can't be done yet, then a night away.
// - bounceLater: the third bounce 10 days after the second, with most of the tree: 140 points x1.5, the fastest time,
//   the upgrades and skills kept, the softcap +750 each, Archivist's Human Knowledge, more comets.
// - bounceKeep: Dark Memory and Anti Memory through a Big Crunch and a Big Rip.
// - bounceCap: 7 bounces, where the production bonus stopped at 5.
// - bounceAnomaly: an Anomaly started with bounces and nodes, where none of them count, and a bounce can't be done.
{
    const skills = Object.keys(CONFIG.skills).slice(0, 6);
    const dark = Object.keys(CONFIG.darkUpgrades).slice(0, 4);
    const anti = Object.keys(CONFIG.antiUpgrades).slice(0, 3);
    const base = (seedNumber, extra) => ({
        seed: seedNumber, tick: T0, started: T0 - 90 * 86400000, runStarted: T0 - 86400000,
        ore: 1e129, runOre: 2e130, universeOre: 3e130, allOre: 1e200,
        buildings: Object.fromEntries(BUILDINGS.map((id) => [id, 300])),
        dark: 40, darkEarned: 5000, darkUpgrades: dark, antimatter: 10, antimatterEarned: 1e6, antiUpgrades: anti,
        strangeEarned: 7000, strange: 50, skills, rips: 30, crunches: 400, warps: 900, flights: 500,
        milkyWay: { planets: {}, electrons: {} }, ...extra,
    });
    const tick = (events) => (at, second) => [{ type: 'click', count: 3, at },
        ...(events[second] ?? []).map((action, i) => ({ ...action, at: at + 100 + i * 10 })),
        ...(second % 13 === 7 ? [{ type: 'comet', at: at + 300 }] : [])];
    {
        const saves = playing(T0, 4, tick({
            3: [{ type: 'bounce' }],
            5: [{ type: 'bounceBuy', id: 'cometSeason' }, { type: 'bounceBuy', id: 'headStartPlus' }, { type: 'bounceBuy', id: 'autoRip' },
                { type: 'bounceBuy', id: 'darkMemory' }, { type: 'bounceBuy', id: 'strangeMemory' }, { type: 'bounceBuy', id: 'nope' }],
            8: [{ type: 'bounce' }, { type: 'buy', building: BUILDINGS[0], amount: 1 }],
            40: [{ type: 'warp' }],
        }));
        const last = saves[saves.length - 1].now;
        saves.push({ actions: [], now: last + 8 * 3600000 }); // a night away
        write('bounce', { start: base(9301, {}), saves });
    }
    {
        const saves = playing(T0, 3, tick({ 2: [{ type: 'bounce' }], 4: [{ type: 'bounceBuy', id: 'echoes' }, { type: 'bounceBuy', id: 'autoBuyer' }] }));
        const last = saves[saves.length - 1].now;
        saves.push({ actions: [], now: last + 6 * 3600000 });
        write('bounceLater', { start: base(9302, {
            bounces: 2, bounceStarted: T0 - 10 * 86400000, bounceBest: 12 * 86400000, bouncePoints: 30, strangeEarned: 9000,
            bounceTree: ['strangeMemory', 'muscleMemory', 'darkMemory', 'antiMemory', 'quickLearner', 'widerCap', 'archivist', 'cometSeason', 'headStartPlus'],
        }), saves });
    }
    {
        // A crunch and a rip each have enough to be done at once: Dark Matter in this universe, Antimatter in this multiverse
        const saves = playing(T0, 2, tick({ 2: [{ type: 'crunch' }], 6: [{ type: 'rip' }] }));
        write('bounceKeep', { start: base(9303, {
            bounces: 1, bounceStarted: T0 - 3 * 86400000, bounceTree: ['strangeMemory', 'muscleMemory', 'darkMemory', 'antiMemory'],
            runOre: 1e60, universeOre: 1e80, darkEarned: 1e40, antimatterEarned: 1e300, strangeEarned: 2000,
        }), saves });
    }
    {
        const saves = playing(T0, 2, tick({}));
        write('bounceCap', { start: base(9304, { bounces: 7, bounceStarted: T0 - 86400000, runOre: 1e100, bounceTree: ['strangeMemory', 'muscleMemory'] }), saves });
    }
    {
        // The goals by bounce (HBHUB_MINER_BOUNCE_GOALS): 5e120 is enough for the second bounce, not for the third
        const saves = playing(T0, 2, tick({ 1: [{ type: 'bounce' }] }));
        write('bounceGoalSecond', { start: base(9308, { bounces: 1, bounceStarted: T0 - 9 * 86400000, runOre: 5e120 }), saves });
        write('bounceGoalThird', { start: base(9309, { bounces: 2, bounceStarted: T0 - 9 * 86400000, runOre: 5e120 }), saves });
        // Strange Matter above the softcap (15 Dec 2026): a first bounce with 23,743 earned gets 100 + (23,743 - 5,000) / 100
        // = 287; a third with 6,400 under a softcap of 6,000 + 500 (two Echoes) gets none for it
        write('bounceExcess', { start: base(9313, { strangeEarned: 23743, runOre: 5e130 }), saves });
        write('bounceExcessUnder', { start: base(9314, { bounces: 2, bounceStarted: T0 - 9 * 86400000, runOre: 5e130, strangeEarned: 6400,
            bounceTree: ['strangeMemory', 'muscleMemory'], anomalies: { echoHands: { done: 1, best: 3600000, engine: 1 }, echoAges: { done: 1, best: 3600000, engine: 1 } } }), saves });
    }
    {
        // Deep Memory (16 Dec 2026): three levels bought (60 + 75 + 90), a fourth turned away (105 > 75 left), then a
        // bounce keeps 13 % of the Strange Matter earned. deepMax: a save with 45 levels comes back with 40, and a 41st is
        // turned away; deepLocked: none without Strange Memory.
        const buys = Array(4).fill({ type: 'bounceBuy', id: 'deepMemory' });
        const saves = playing(T0, 2, tick({ 1: buys, 3: [{ type: 'bounce' }] }));
        write('deepMemory', { start: base(9310, { bounces: 2, bounceStarted: T0 - 10 * 86400000, runOre: 5e130, strangeEarned: 9000,
            bouncePoints: 300, bounceTree: ['strangeMemory', 'muscleMemory'] }), saves });
        const tries = playing(T0, 2, tick({ 1: buys }));
        write('deepMax', { start: base(9311, { bounces: 3, bounceDeep: 45, bouncePoints: 5000, bounceTree: ['strangeMemory', 'muscleMemory'] }), saves: tries });
        write('deepLocked', { start: base(9312, { bounces: 3, bouncePoints: 5000, bounceTree: ['muscleMemory'] }), saves: tries });
    }
    {
        // The Bounced skin: worn after a bounce, turned away before one (its 'bounces' unlock)
        const saves = playing(T0, 2, tick({ 1: [{ type: 'skin', id: 'bounced' }] }));
        write('bounceSkin', { start: base(9310, { bounces: 1, bounceStarted: T0 - 86400000, runOre: 1e60 }), saves });
        write('bounceSkinLocked', { start: base(9311, { runOre: 1e60 }), saves });
    }
    {
        const saves = playing(T0, 2, tick({ 1: [{ type: 'anomalyStart', mods: ['deadHands'] }], 3: [{ type: 'bounce' }, { type: 'bounceBuy', id: 'autoRip' }] }));
        write('bounceAnomaly', { start: base(9305, {
            bounces: 3, bounceStarted: T0 - 86400000, bouncePoints: 200,
            bounceTree: ['strangeMemory', 'muscleMemory', 'darkMemory', 'antiMemory', 'headStartPlus', 'cometSeason', 'widerCap'],
        }), saves });
    }
}

// Auto Buyer (a Bounce tree node): Auto Buy's 10s and 100s ('auto': true) without the Auto Buy upgrade or Bulk Buying.
// The same buys without the node, in the second save of its own start, aren't allowed (parity.mjs counts them).
{
    const first = BUILDINGS[0];
    const start = (tree, seedNumber) => ({
        seed: seedNumber, tick: T0, started: T0 - 30 * 86400000, runStarted: T0 - 3600000,
        ore: 1e40, runOre: 1e40, universeOre: 1e40, allOre: 1e40,
        buildings: Object.fromEntries(BUILDINGS.map((id) => [id, 0])), strangeEarned: 300, strange: 0, rips: 1,
        bounces: 1, bounceStarted: T0 - 86400000, bounceTree: tree,
    });
    const saves = () => playing(T0, 1, (at, second) => (second < 3 ? [{ type: 'buy', building: first, amount: second === 2 ? 100 : 10, auto: true, at }] : []));
    write('bounceAutoBuyer', { start: start(['strangeMemory', 'muscleMemory', 'autoBuyer'], 9306), saves: saves() });
    write('bounceNoAutoBuyer', { start: start(['strangeMemory', 'muscleMemory'], 9307), saves: saves() });
}

// Echoes (Tier IV, the Bounce tree's far node). echoSilence: in Echo of Silence with plenty of Dark Matter and
// Antimatter, buying an upgrade of each is turned away. echoFinish: Echo of Silence reached (Echo of Hands finished
// before): 100 Bounce Points the first time, both in 'cleared', the softcap +250 each, then Echo of Ages started (the
// node opens the tier); echoLocked: the same start without the node can't.
{
    const darkId = Object.keys(CONFIG.darkUpgrades)[0];
    const antiId = Object.keys(CONFIG.antiUpgrades)[0];
    const record = { done: 1, best: 3600000, engine: 1, level: 1, bests: [3600000] };
    const game = (extra) => ({ tick: T0, started: T0 - 3600000, runStarted: T0 - 3600000, ore: 1e10, runOre: 1e12,
        buildings: Object.fromEntries(BUILDINGS.map((id) => [id, 20])), ...extra });
    const player = (seedNumber, tree, anomaly) => ({
        seed: seedNumber, tick: T0, started: T0 - 100 * 86400000, runStarted: T0 - 86400000,
        ore: 1e60, runOre: 1e61, universeOre: 1e62, allOre: 1e63,
        buildings: Object.fromEntries(BUILDINGS.map((id) => [id, 150])),
        dark: 10, darkEarned: 5000, strange: 10, strangeEarned: 8000, skills: ['theory'], rips: 5,
        bounces: 1, bouncePoints: 5, bounceStarted: T0 - 86400000, bounceTree: tree,
        anomalies: { echoHands: record }, anomaly,
    });
    const tick = (events) => (at, second) => [{ type: 'click', count: 3, at },
        ...(events[second] ?? []).map((action, i) => ({ ...action, at: at + 100 + i * 10 }))];
    const tree = ['strangeMemory', 'muscleMemory', 'echoes'];
    const silence = (antimatterEarned) => ({ mods: ['echoSilence'], started: T0 - 3600000, level: 1, goal: 1e5,
        state: game({ dark: 1e12, darkEarned: 1e12, antimatter: 1e12, antimatterEarned }) });
    const tryBuys = playing(T0, 2, tick({ 1: [{ type: 'dark', id: darkId }, { type: 'anti', id: antiId }] }));
    write('echoSilence', { start: player(9320, tree, silence(10)), saves: tryBuys });
    const thenAges = playing(T0, 2, tick({}));
    thenAges[1].actions.unshift({ type: 'anomalyStart', mods: ['echoAges'], at: thenAges[0].now + 100 });
    write('echoFinish', { start: player(9321, tree, silence(2e5)), saves: thenAges });
    write('echoLocked', { start: player(9322, ['strangeMemory', 'muscleMemory'], null), saves: thenAges });
    // Echo of Ages 30 hours in (production at (1 + 99 x 30 / 168) / 100 and growing an hour at a time), played, then a
    // night away that crosses 8 more hours, and one 200 hours in (all of it)
    const ages = (hours) => ({ mods: ['echoAges'], started: T0 - hours * 3600000, level: 1, goal: 1e5,
        state: game({ started: T0 - hours * 3600000, runStarted: T0 - 3600000, ore: 1e6, runOre: 1e8 }) });
    const night = playing(T0, 2, tick({}));
    night.push({ actions: [], now: night[night.length - 1].now + 8 * 3600000 });
    write('echoAges', { start: player(9323, tree, ages(30)), saves: night });
    write('echoAgesLate', { start: player(9324, tree, ages(200)), saves: night });
    // Echo of Hands with 3 Warp Jumps behind it (buildings x1.05^3): buys, a Warp Jump (x1.05^4), more buys, then a Big
    // Crunch that starts Recoil over
    const hands = { mods: ['echoHands'], started: T0 - 86400000, level: 1, goal: 1e5,
        state: game({ echoWarps: 3, ore: 1e12, runOre: 1e15, universeOre: 1e40, dark: 50, darkEarned: 1e6, warps: 3 }) };
    const recoil = playing(T0, 2, tick({
        1: [{ type: 'buy', building: 'drone', amount: 10 }, { type: 'buy', building: 'laser', amount: 5 }],
        3: [{ type: 'warp' }], 4: [{ type: 'buy', building: 'pickaxe', amount: 10 }, { type: 'buy', building: 'drone', amount: 3 }],
        6: [{ type: 'crunch' }], 7: [{ type: 'buy', building: 'pickaxe', amount: 5 }],
    }));
    write('echoHands', { start: player(9325, tree, hands), saves: recoil });
}
