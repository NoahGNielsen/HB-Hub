// Ore Mining Inc.'s Milky Way balance sim, on the real rules (spaceOreMiner.js through ../rules.mjs, with the real
// hbHubMinerConfig()). A player who has just opened the Milky Way digs Earth: online for `hours` a day in `sessions`
// sessions, clicking `cps` times a second, using the abilities when they're ready (Night Shift when leaving), and
// buying whatever gives the most digging for its price (drills, unlocks, tree nodes, the planet's digging electron). The
// ore per second only counts through the dig speed-up, so it's pinned with `ore` (log10) instead of building a real main
// game. Writes every event to sim/<name>.log as it happens (CLAUDE.md: long runs log live), ending with a summary.
//
// Use: node sim/milky.mjs name '{"ore":125,"cps":3,"hours":3,"sessions":2,"days":90,"crunches":0,"warps":1,"set":{...}}'
// crunches, warps: the main game's all-time Big Crunches and Warp Jumps (their Milky Way bonuses, hbHubMinerPrestigeBonus())
// set: changes to CONFIG before the rules load. "drill.<id>.<field>", "layer.<id>.<field>" and "node.<id>.<field>" are
// Earth's and the tree's, e.g. {"treeCost":1000,"drill.rig.unlock":2000}; any other dotted key is a path in the config,
// e.g. {"planets.moon.drills.scoop.km":3e-9,"drillAbilities.lowGravityLeap.km":2,"layerPerks.lunarCore.knowledge":9e11}.
// after: what happens at Earth's centre. "stop" (the default) ends the run; "active" goes on with boreholes, clicking and
// buying as before; "background" goes on with boreholes dug by the drills alone (no clicks on Earth, the Geology still
// spent on Earth, the abilities still used); "moon" is "background" with the clicks and buys going to the Moon as well,
// until its centre. A new borehole is started as soon as one is finished while online, and at the start of each
// session. Logs "HOLE n" for each, a line a day after the centre (boreholes, the bonus, Human Knowledge an hour that day,
// with the Moon's share), and the bonus 30 and 90 days after the centre. The Moon logs its landmarks, its first drill, a
// full tree, each Knowledge Level and its centre ("MOON ..." lines), and how far Low Gravity Leap took it.
// dump: writes the game at Earth's centre to sim/<name>.centre.json; from: "<name>" starts from such a file instead of
// from nothing (the same profile's, so tuning the Moon doesn't have to dig Earth again each time).
// Boreholes are started on every planet whose centre is reached (any planet with layers has them), and every finished
// one is logged ("HOLE <planet> n"), with "CAP" when the holes that count (each planet's up to its own boreholeCap)
// reach every planet's caps together (25: Earth 5, the Moon 8, Mars 12), and "SOFT" with the optional extra from the
// holes past the caps at days 30, 60 and 90. `until` (a day) keeps the run going after the atom and the caps.
// "all" (from a dump at the last planet's centre) goes on with holes on every planet: the clicks go to the newest
// planet, and the player saves each currency for the atom's electrons before anything else, learning each as soon as
// it can be paid ("ATOM ..."). A line a day says what every currency earned that day ("EARN"), and the run ends once
// the whole atom is learned and the cap is reached (or after `days`).
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { loadRules, readConfig } from '../rules.mjs';

const [name = 'milky', json = '{}'] = process.argv.slice(2);
const P = { ore: 125, cps: 3, hours: 3, sessions: 2, days: 90, step: 5, decide: 30, warps: 1, crunches: 0, after: 'stop', ...JSON.parse(json) };
const logFile = new URL(`./${name}.log`, import.meta.url);
writeFileSync(logFile, '');
const log = (line) => { appendFileSync(logFile, line + '\n'); };

// The config, with the changes asked for
const config = readConfig();
for (const [key, value] of Object.entries(P.set ?? {})) {
    const parts = key.split('.');
    if (parts[0] === 'drill') config.planets.earth.drills[parts[1]][parts[2]] = value;
    else if (parts[0] === 'layer') config.planets.earth.layers[parts[1]][parts[2]] = value;
    else if (parts[0] === 'node') config.drillTree[parts[1]][parts[2]] = value;
    else if (parts.length > 1) {
        let at = config;
        for (const part of parts.slice(0, -1)) at = at[part];
        at[parts.at(-1)] = value;
    } else config[key] = value;
}
const SIM = { oreRate: 10 ** P.ore };
const R = loadRules(config, {
    globals: { SIM },
    patches: [['const perSecond = Math.min(rate(s, Infinity), Number.MAX_VALUE);', 'const perSecond = SIM.oreRate;']],
});
const { PLANETS, TREE, ABILITIES } = R;
const NODES = Object.keys(TREE);
const drillsOf = (planetId) => Object.keys(PLANETS[planetId].drills);
const END = Object.fromEntries(Object.keys(PLANETS).map((planetId) => [planetId, R.planetEnd(planetId)]));

// A player's game with nothing else going on (no buildings, so the main game costs nothing to run), the Milky Way open
const T0 = Date.UTC(2026, 11, 7, 8, 0, 0);
const s = {};
Object.assign(s, {
    seed: 1234, tick: T0, started: T0, runStarted: T0, ore: 0, runOre: 0, universeOre: 0, allOre: 0, clickOre: 0,
    buildings: Object.fromEntries(Object.keys(R.BUILDINGS).map((id) => [id, 0])), upgrades: [], dark: 0, darkEarned: 0,
    darkUpgrades: [], warps: P.warps, flights: 1, antimatter: 0, antimatterEarned: 0, antiUpgrades: [], crunches: P.crunches, strange: 0,
    strangeEarned: 0, skills: [], rips: 0, clicks: 0, crits: 0, comets: 0, diamonds: 0, comet: { n: 0, at: T0 + 1e12 },
    buffs: {}, achievements: [], engineStage: 0, engineOpen: false, engineDay: 0, donatedToday: 0,
    shifts: [0, 0, 0], anomaly: null, anomalies: {}, saved: {}, mods: [], destroyed: [], engineOreRest: 0,
    engineIgnited: 0, crews: [], crewsChecked: 0, engineGiven: 0, shiftDays: 0, weeklies: 0, skin: null, shiftSwap: -1,
    lastAnomaly: null, afterglow: 0, backdrop: null, sparks: true, shards: 0, shardsCaught: 0, shardSlot: -1, boosts: {},
    bought: [], effect: null, diamondPity: 0, milkyWay: R.newMilkyWay(),
});
if (P.from) Object.assign(s, JSON.parse(readFileSync(new URL(`./${P.from}.centre.json`, import.meta.url), 'utf8')));
const earth = () => s.milkyWay.planets.earth;
const moon = () => s.milkyWay.planets.moon;
// The planet being moved on to (after "moon" or "mars"), and the one the clicks go to: Earth, then that planet, or none
// (after "background")
const target = ['moon', 'mars'].includes(P.after) ? P.after : null;
const allMode = P.after === 'all';
const tp = () => (target ? s.milkyWay.planets[target] : undefined);
const TARGET = target ? target.toUpperCase() : '';
// (after "all": the last planet in the save, the newest)
let clickPlanet = allMode ? Object.keys(s.milkyWay.planets).at(-1) : 'earth';

// How much digging a second the player gets out of a planet: clicks while online (if they go there), the drills online
// and away (weighted by the share of the day each is), the currency counted in (Rich Seams). Only to compare buys with.
const away = 24 - P.hours;
function value(planetId) {
    const cps = clickPlanet === planetId ? P.cps : 0;
    const drillWeight = 1 + R.CONFIG.drillAway * R.milkyEffects(s).awayDig * away / P.hours;
    let v = cps * R.CONFIG.earthClickKm;
    for (const drillId of drillsOf(planetId)) {
        const out = R.drillOutput(s, planetId, drillId);
        if (out > 0) v += out * R.drillGeology(s, planetId, drillId) * (cps * (1 + R.treeCount(s, planetId, drillId, 'click')) + drillWeight);
    }
    return v * R.digFactor(s, planetId);
}

const currency = (planetId) => s.milkyWay.planets[planetId].currency;
// Every buy worth looking at on a planet: [cost, gain in value(), action, what, paid first]
function candidates(planetId) {
    const planet = s.milkyWay.planets[planetId];
    const base = value(planetId);
    const out = [];
    const drillGain = (drillId) => {
        planet.drills[drillId]++;
        const gain = value(planetId) - base;
        planet.drills[drillId]--;
        return gain;
    };
    for (const drillId of drillsOf(planetId)) {
        const unlocked = planet.unlocked.includes(drillId);
        if (!unlocked) {
            const cost = PLANETS[planetId].drills[drillId].unlock + R.drillCost(s, planetId, drillId);
            out.push([cost, drillGain(drillId), { type: 'unlock', planet: planetId, id: drillId }, 'unlock ' + drillId, PLANETS[planetId].drills[drillId].unlock]);
            continue;
        }
        const atCap = planet.drills[drillId] >= R.drillCap(s, planetId, drillId);
        const drillCost = R.drillCost(s, planetId, drillId);
        const gain = drillGain(drillId);
        if (!atCap) out.push([drillCost, gain, { type: 'drill', planet: planetId, id: drillId }, 'drill ' + drillId]);
        // The way to Master: the nodes it still needs that only pay through it (Drill Yard, Teamwork, the ability), bought
        // one after another as one buy and valued by what they and Master give together. Offered once nothing else in
        // its way is missing; a cap node in it is bought as soon as it opens, not only at the cap.
        const tree = planet.tree[drillId];
        const missing = TREE.ultimate.needs.filter((id) => !tree.includes(id));
        if (!tree.includes('ultimate') && missing.every((id) => ['cap', 'synergy', 'ability'].includes(TREE[id].type))) {
            const path = [...missing, 'ultimate'];
            let opens = true;
            let pushed = 0;
            for (const nodeId of path) {
                if (!R.nodeOpen(s, planetId, drillId, nodeId)) { opens = false; break; }
                tree.push(nodeId);
                pushed++;
            }
            const pathGain = opens ? value(planetId) - base : 0;
            tree.splice(tree.length - pushed, pushed);
            if (opens) {
                const pathCost = path.reduce((sum, nodeId) => sum + R.nodeCost(planetId, drillId, nodeId), 0);
                out.push([pathCost, pathGain, { type: 'node', planet: planetId, drill: drillId, node: path[0] }, `node ${drillId}.${path[0]} (to Master)`, R.nodeCost(planetId, drillId, path[0])]);
            }
        }
        for (const nodeId of NODES) {
            if (!R.nodeOpen(s, planetId, drillId, nodeId)) continue;
            if (missing.includes(nodeId) && missing.every((id) => ['cap', 'synergy', 'ability'].includes(TREE[id].type))) continue; // in the way to Master above
            const node = TREE[nodeId];
            const cost = R.nodeCost(planetId, drillId, nodeId);
            const action = { type: 'node', planet: planetId, drill: drillId, node: nodeId };
            let nodeGain;
            if (node.type === 'cap') {
                if (!atCap) continue; // only worth it once the cap is reached
                out.push([cost + drillCost, gain, action, `node ${drillId}.${nodeId}`, cost]);
                continue;
            } else if (node.type === 'cheap') {
                let saved = 0; // 10% off the next ten
                for (let k = 0; k < 10; k++) saved += drillCost * R.CONFIG.drillGrowth ** k * (1 - node.value);
                nodeGain = gain / drillCost * saved;
            } else if (node.type === 'ability') {
                nodeGain = base * 0.1;
            } else {
                planet.tree[drillId].push(nodeId);
                nodeGain = value(planetId) - base;
                planet.tree[drillId].pop();
            }
            out.push([cost, nodeGain, action, `node ${drillId}.${nodeId}`]);
        }
    }
    // The planet's own digging electrons, learned and raised, when the other currencies in their price are there
    for (const [electronId, electron] of Object.entries(R.ELECTRONS)) {
        if (electron.planet !== planetId || electron.target !== planetId) continue;
        const level = s.milkyWay.electrons[electronId];
        if (level !== undefined && level >= R.exciteMax(s)) continue;
        if (level === undefined && !R.canPay(s, Object.fromEntries(Object.entries(electron.cost).filter(([id]) => id !== planetId)))) continue;
        const cost = level === undefined ? electron.cost[planetId] : R.exciteCost(electronId, level);
        s.milkyWay.electrons[electronId] = level === undefined ? 0 : level + 1;
        const gain = value(planetId) - base;
        if (level === undefined) delete s.milkyWay.electrons[electronId]; else s.milkyWay.electrons[electronId] = level;
        out.push([cost, gain, { type: level === undefined ? 'electron' : 'excite', id: electronId }, 'electron ' + electronId]);
    }
    return out.filter(([cost, gain]) => gain > 0 && cost > 0);
}

const counts = { actions: 0, buys: 0, nodes: 0 };
let savesActions = 0;
let maxSaveActions = 0;
function act(action) {
    R.advanceGame(s, Math.max(s.tick, action.at));
    const ok = R.apply(s, action);
    counts.actions++;
    savesActions++;
    return ok;
}

// The currency a second of work on a planet gives where it's dug now, and when the cheapest-to-wait-for buy pays back
function income(planetId) {
    const layer = R.layerAt(planetId, Math.min(R.digDepth(s, planetId), END[planetId] - 0.001));
    const perWork = layer.perKm * layer.hard * (1 + R.milkyEffects(s).currency);
    return { perWork, perSecond: Math.max(1e-12, value(planetId) * perWork) };
}
function ranked(planetId) {
    const list = candidates(planetId);
    const { perWork, perSecond } = income(planetId);
    // The soonest to pay for itself: the wait for the currency, then the time its digging takes to make its price back
    const wait = (c) => Math.max(0, c[0] - currency(planetId)) / perSecond + c[0] / (c[1] * perWork);
    list.sort((a, b) => wait(a) - wait(b));
    return { list, wait, perSecond };
}

// Buys the best thing on a planet for its price while it can be paid (at most 20 at once)
const warned = {};
function shop(at, planetId) {
    if (!s.milkyWay.planets[planetId]) return;
    for (let i = 0; i < 20 && !R.planetDone(s, planetId); i++) {
        const { list } = ranked(planetId);
        if (list.length === 0) return;
        const [cost, , action, what, first] = list[0];
        const pay = first ?? cost; // an unlock or a cap node is paid on its own first
        if (pay > currency(planetId) * (1 + 1e-9)) return;
        action.at = at;
        if (!act(action)) {
            if (!warned[what]) { warned[what] = 1; log(`SIM ${name} FAILED ${what} ${JSON.stringify(action)} cost=${cost} first=${first} have=${currency(planetId)}`); }
            return;
        }
        counts.buys++;
        if (action.type === 'node') counts.nodes++;
        if (action.type === 'unlock' || action.type === 'node' && TREE[action.node].type !== 'cap' || action.type === 'electron') {
            event(planetId, what);
        }
        if (planetId === target) moonBought(what);
    }
}

const LANDMARKS = {
    earth: [12.262, 35, 150, 410, 660, 1000, 1700, 2700, 2890, 5000, 5150, 5800, 6371],
    moon: R.CONFIG.landmarks.moon.map((landmark) => landmark.depth),
    mars: R.CONFIG.landmarks.mars.map((landmark) => landmark.depth),
};
// (a planet loaded at its centre has passed them all)
const nextLandmark = Object.fromEntries(Object.keys(LANDMARKS)
    .map((id) => [id, (s.milkyWay.planets[id]?.depth ?? 0) >= END[id] ? LANDMARKS[id].length : 0]));
const lastEventAt = { earth: T0, moon: T0, mars: T0 };
const hoursSince = (t) => ((t - T0) / 3600000).toFixed(2);
const daysSince = (t) => ((t - T0) / 86400000).toFixed(2);
function event(planetId, what) {
    const planet = s.milkyWay.planets[planetId];
    log(`SIM ${name} t=${hoursSince(s.tick)}h ${planetId === 'earth' ? '' : planetId.toUpperCase() + ' '}depth=${planet.depth.toFixed(3)} `
        + `${PLANETS[planetId].currency.toLowerCase().slice(0, 3)}=${planet.currency.toExponential(2)} ${what}`);
}
// When Human Knowledge passes each power of a few bases: the Knowledge Levels' pacing
const KNOW_BASES = [10, 5, 3, 2];
const knowNext = Object.fromEntries(KNOW_BASES.map((base) => [base, base]));
const knowLevel = Object.fromEntries(KNOW_BASES.map((base) => [base, 0]));
function checkKnowledge() {
    const knowledge = R.milkyStat(s, 'knowledge');
    for (const base of KNOW_BASES) {
        while (knowledge >= knowNext[base]) {
            knowLevel[base]++;
            knowNext[base] *= base;
            event(clickPlanet ?? 'earth', `KNOW base ${base} level ${knowLevel[base]} (day ${daysSince(s.tick)})`);
        }
    }
}
function checkLandmarks() {
    checkKnowledge();
    for (const planetId of Object.keys(LANDMARKS)) {
        const planet = s.milkyWay.planets[planetId];
        if (!planet) continue;
        while (nextLandmark[planetId] < LANDMARKS[planetId].length && planet.depth >= LANDMARKS[planetId][nextLandmark[planetId]]) {
            const gap = (s.tick - lastEventAt[planetId]) / 60000;
            lastEventAt[planetId] = s.tick;
            event(planetId, `LANDMARK ${LANDMARKS[planetId][nextLandmark[planetId]]} km (+${gap.toFixed(0)} min since the last)`);
            nextLandmark[planetId]++;
        }
    }
}

// The abilities on every planet: when ready, the away ones when leaving, the hardness ones in hard rock, and a leap
// (counted: the km it took the Moon)
const leaps = { count: 0, km: 0 };
const nextStorm = (at) => {
    const n = Math.floor(at / R.CONFIG.stormEvery);
    return R.stormAt(s, n) > at ? R.stormAt(s, n) : R.stormAt(s, n + 1);
};
function useAbilities(at, leaving) {
    for (const [abilityId, ability] of Object.entries(ABILITIES)) {
        const planet = s.milkyWay.planets[ability.planet];
        if (!planet || !R.hasNode(s, ability.planet, ability.drill, 'ability') || R.planetDone(s, ability.planet)) continue;
        const last = s.milkyWay.abilities[abilityId];
        if (last !== undefined && at < last + ability.cooldown) continue;
        if (ability.type === 'away' && !leaving) continue;
        if (ability.type === 'hardness' && (R.layerAt(ability.planet, R.digDepth(s, ability.planet))?.hard ?? 1) >= 1) continue;
        // the Dust Shield in a storm, or on the way out with one due before it would run out (the page shows when)
        if (ability.type === 'shield' && !R.stormOn(s, at) && !(leaving && nextStorm(at) < at + ability.ms)) continue;
        const before = R.digDepth(s, ability.planet);
        const ok = act({ type: 'ability', id: abilityId, at });
        if (ok && ability.type === 'leap') {
            leaps.count++;
            leaps.km += R.digDepth(s, ability.planet) - before;
        }
        if (ok && ability.type === 'shield') shields.push(s.tick);
    }
}

// Boreholes: when the centre was reached, when the hole being dug was started, and the knowledge at the start of the day
let centreAt = null;
let holeStarted = null;
let holesSeen = 0;
let dayKnowledge = 0;
let dayMoon = 0;
const allHoles = () => R.stat(s, 'boreholes'); // every planet's together
// the bonus from the holes that count, and the optional extra from the ones past the caps
const bonus = () => Math.round(R.CONFIG.boreholeDig * 100 * R.boreholeBonus(s).counted) + '%'
    + (R.boreholeBonus(s).extra > 0 ? ` (+${(R.boreholeBonus(s).soft * 100).toFixed(2)}% optional)` : '');
const capTotal = Object.keys(PLANETS).filter(R.hasBoreholes).reduce((total, id) => total + R.boreholeCap(id), 0);
const perPlanet = () => Object.entries(s.milkyWay.planets).map(([id, planet]) => `${id} ${planet.boreholes ?? 0}`
    + ` (${Math.min(planet.boreholes ?? 0, R.boreholeCap(id))} of ${R.boreholeCap(id)} count)`).join(', ');
const holesSeenOn = Object.fromEntries(Object.entries(s.milkyWay.planets).map(([id, planet]) => [id, planet.boreholes ?? 0]));
const holeStartedOn = {};
let capAt = R.boreholeBonus(s).counted >= capTotal ? T0 : null;
function checkHoles() {
    // every planet's holes (the first, to the centre, too), and when the shared cap is reached
    for (const [planetId, planet] of Object.entries(s.milkyWay.planets)) {
        if (planetId === 'earth') continue; // Earth's are logged below, as before
        while ((holesSeenOn[planetId] ?? 0) < (planet.boreholes ?? 0)) {
            holesSeenOn[planetId] = (holesSeenOn[planetId] ?? 0) + 1;
            log(`SIM ${name} HOLE ${planetId} ${holesSeenOn[planetId]} at day ${daysSince(s.tick)}`
                + (holeStartedOn[planetId] ? `, ${((s.tick - holeStartedOn[planetId]) / 3600000).toFixed(2)}h for this one` : '')
                + `, ${allHoles()} in all, bonus +${bonus()}`);
        }
    }
    if (capAt === null && R.boreholeBonus(s).counted >= capTotal) {
        capAt = s.tick;
        log(`SIM ${name} CAP ${capTotal} boreholes counted at day ${daysSince(s.tick)}: ${perPlanet()}, ${allHoles()} in all, bonus +${bonus()}`);
    }
    const holes = earth().boreholes ?? 0;
    if (centreAt === null && earth().depth >= END.earth) {
        centreAt = s.tick;
        holeStarted = s.tick;
        log(`SIM ${name} HOLE 1 after ${hoursSince(s.tick)}h (the centre)`);
        if (P.dump && !target) writeFileSync(new URL(`./${name}.centre.json`, import.meta.url), JSON.stringify(s));
        if (P.after === 'background') clickPlanet = null;
        if (target) {
            clickPlanet = target;
            log(`SIM ${name} ${TARGET} open=${R.planetOpen(s, target)} at day ${daysSince(s.tick)}, Knowledge Level ${R.knowledgeLevel(s)}, Earth's dig factor ${R.digFactor(s, 'earth').toFixed(2)}, ${target}'s ${R.digFactor(s, target).toFixed(2)}`);
        }
    }
    while (holesSeen < holes) {
        holesSeen++;
        if (holesSeen > 1) {
            log(`SIM ${name} HOLE ${holesSeen} after ${hoursSince(s.tick)}h, ${((s.tick - holeStarted) / 3600000).toFixed(2)}h for this one, `
                + `${((s.tick - centreAt) / 86400000).toFixed(2)} days after the centre, bonus +${bonus()}`);
        }
    }
}
// A new borehole on every planet that's done, if the run goes on past the centre
function startHole(at) {
    if (P.after === 'stop') return;
    for (const planetId of Object.keys(s.milkyWay.planets)) {
        if (!R.hasBoreholes(planetId) || !R.planetDone(s, planetId)) continue;
        if (act({ type: 'borehole', planet: planetId, at })) {
            if (planetId === 'earth') holeStarted = s.tick;
            holeStartedOn[planetId] = s.tick;
        }
    }
}

// After "all": the atom's electrons not learned yet, each learned as soon as its price can be paid, and which
// currencies they still need (those planets buy nothing else meanwhile)
let atomAt = null;
const atomLeft = () => Object.keys(R.ELECTRONS).filter((id) => s.milkyWay.electrons[id] === undefined && s.milkyWay.planets[R.ELECTRONS[id].planet]);
function buyAtom(at) {
    for (const electronId of atomLeft()) {
        if (!R.canPay(s, R.ELECTRONS[electronId].cost)) continue;
        if (act({ type: 'electron', id: electronId, at })) log(`SIM ${name} ATOM ${electronId} at day ${daysSince(s.tick)} (${atomLeft().length} left)`);
    }
    if (atomAt === null && atomLeft().length === 0) {
        atomAt = s.tick;
        log(`SIM ${name} ATOM all ${Object.keys(s.milkyWay.electrons).length} electrons at day ${daysSince(s.tick)}`);
    }
}
const savingFor = (planetId) => atomLeft().some((id) => R.ELECTRONS[id].cost[planetId] !== undefined);

// The Moon's milestones: its first drill, a full tree (every node of every drill), its centre
const moonMarks = {};
function moonMark(what) {
    if (moonMarks[what] !== undefined || centreAt === null) return;
    moonMarks[what] = s.tick;
    log(`SIM ${name} ${TARGET} ${what} after ${((s.tick - centreAt) / 3600000).toFixed(2)}h (${((s.tick - centreAt) / 86400000).toFixed(2)} days after the run's start at the last planet's centre, day ${daysSince(s.tick)})`);
}
function moonBought(what) {
    if (what.startsWith('drill ') || what.startsWith('unlock ')) moonMark('first drill');
    const planet = tp();
    if (drillsOf(target).every((drillId) => planet.tree[drillId].length === NODES.length)) moonMark('full tree');
}

// Dust storms: the Dust Shield's uses, and at the end the share of the time a storm stopped the drills, with the shield
// as used and without it (from the run's start at the last planet's centre to its end, or the planet's centre)
const shields = [];
function stormReport() {
    if (target !== 'mars' || centreAt === null) return;
    const from = centreAt;
    const to = s.tick;
    const length = R.stormMs(s); // as it ends (the sim doesn't buy the storm electrons)
    let storm = 0;
    let shielded = 0;
    for (let n = Math.floor(from / R.CONFIG.stormEvery); n * R.CONFIG.stormEvery < to; n++) {
        const start = Math.max(from, R.stormAt(s, n));
        const end = Math.min(to, R.stormAt(s, n) + length);
        if (end <= start) continue;
        storm += end - start;
        for (const at of shields) shielded += Math.max(0, Math.min(end, at + ABILITIES.dustShield.ms) - Math.max(start, at));
    }
    log(`SIM ${name} STORMS ${(storm / (to - from) * 100).toFixed(1)}% of the time, ${((storm - shielded) / (to - from) * 100).toFixed(1)}% with the shield (used ${shields.length} times)`);
}

// The days: sessions spread out over the day, the first starting at 08:00
const sessionMs = P.hours / P.sessions * 3600000;
const gapMs = 24 / P.sessions * 3600000;
log(`SIM ${name} start ${JSON.stringify(P)}`);
const finished = () => (P.after === 'stop' && earth().depth >= END.earth) || (target !== null && (tp()?.depth ?? 0) >= END[target])
    || (allMode && atomAt !== null && capAt !== null && s.tick >= T0 + (P.until ?? 0) * 86400000);
const dayEarned = Object.fromEntries(Object.entries(s.milkyWay.planets).map(([id, planet]) => [id, planet.earned]));
let done = false;
for (let day = Math.ceil((s.tick - T0) / 86400000); day < P.days && !done; day++) {
    for (let session = 0; session < P.sessions && !done; session++) {
        const from = T0 + day * 86400000 + session * gapMs;
        const until = from + sessionMs;
        if (s.tick < from) {
            R.advanceGame(s, from, s.tick + 90000); // away since the last session (offline after 90 s)
            checkLandmarks();
            checkHoles();
        }
        startHole(from);
        for (let at = from; at < until; at += P.step * 1000) {
            if ((at - from) % 30000 === 0) { // a save every 30 s
                maxSaveActions = Math.max(maxSaveActions, savesActions);
                savesActions = 0;
            }
            useAbilities(at, false);
            if (clickPlanet !== null && P.cps > 0) act({ type: 'dig', planet: clickPlanet, count: Math.round(P.cps * P.step), at });
            else R.advanceGame(s, at);
            checkLandmarks();
            checkHoles();
            startHole(at);
            if ((at - from) % (P.decide * 1000) === 0) {
                if (allMode) {
                    buyAtom(at);
                    for (const planetId of Object.keys(s.milkyWay.planets)) if (!savingFor(planetId)) shop(at, planetId);
                } else {
                    shop(at, 'earth');
                    if (target && clickPlanet === target) shop(at, target);
                }
            }
            if (finished()) {
                done = true;
                break;
            }
        }
        useAbilities(s.tick, true); // Night Shift (and Earthshine Shift) on the way out
    }
    if (P.debug) {
        for (const planetId of ['earth', target ?? 'moon']) {
            if (!s.milkyWay.planets[planetId] || R.planetDone(s, planetId)) continue;
            const { list, wait, perSecond } = ranked(planetId);
            log(`DEBUG day ${day + 1} ${planetId} income/h=${(perSecond * 3600).toExponential(2)} `
                + list.slice(0, 4).map((c) => c[3] + ' cost=' + c[0].toExponential(2) + ' wait=' + (wait(c) / 3600).toFixed(1) + 'h').join(' | '));
        }
    }
    if (allMode) {
        log(`SIM ${name} EARN day ${day + 1}: ` + Object.entries(s.milkyWay.planets).map(([id, planet]) =>
            `${PLANETS[id].currency} +${(planet.earned - (dayEarned[id] ?? 0)).toExponential(2)} (${planet.boreholes} holes, at ${R.digDepth(s, id).toFixed(0)} km)`).join(', ')
            + `; ${allHoles()} holes in all, bonus +${bonus()}, ${atomLeft().length} electrons left`);
        for (const [id, planet] of Object.entries(s.milkyWay.planets)) dayEarned[id] = planet.earned;
        if ([30, 60, 90].includes(day + 1)) {
            const holes = R.boreholeBonus(s);
            log(`SIM ${name} SOFT day ${day + 1}: ${holes.extra} holes past the caps, +${(holes.soft * 100).toFixed(2)}% optional; ${perPlanet()}`);
        }
    }
    if (centreAt !== null) {
        const knowledge = R.milkyStat(s, 'knowledge');
        const moonKnowledge = (tp()?.earned ?? 0) * (PLANETS[target ?? 'moon'].knowledgeWeight ?? 1) * (1 + R.milkyEffects(s).knowledge);
        const afterDays = (T0 + (day + 1) * 86400000 - centreAt) / 86400000;
        log(`SIM ${name} HOLES day ${day + 1} (${afterDays.toFixed(1)} after the centre): ${earth().boreholes} finished on Earth (${allHoles()} in all), hole at ${(earth().hole ?? END.earth).toFixed(1)} km, `
            + `bonus +${bonus()}, Human Knowledge ${knowledge.toExponential(3)}, ${((knowledge - dayKnowledge) / 24).toExponential(3)} an hour today`
            + (target ? `, ${((moonKnowledge - dayMoon) / 24).toExponential(3)} of it from ${target}` : ''));
        for (const mark of [30, 90]) {
            if (afterDays >= mark && afterDays - 1 < mark) log(`SIM ${name} BONUS ${mark} days after the centre: ${earth().boreholes} boreholes, +${bonus()}`);
        }
        dayKnowledge = knowledge;
        dayMoon = moonKnowledge;
    } else {
        dayKnowledge = R.milkyStat(s, 'knowledge');
    }
    if (day < 7 || day % 7 === 6 || done) {
        const planet = earth();
        log(`SIM ${name} day ${day + 1}: depth=${planet.depth.toFixed(2)} geo=${currency('earth').toExponential(2)} drills=${JSON.stringify(planet.drills)} nodes=${drillsOf('earth').map((d) => planet.tree[d].length).join('/')} km/h online=${(value('earth') * 3600 / R.drillGeology(s, 'earth', 'auger')).toExponential(2)}`);
        if (tp()) {
            log(`SIM ${name} day ${day + 1} ${TARGET}: depth=${tp().depth.toFixed(2)} cur=${currency(target).toExponential(2)} drills=${JSON.stringify(tp().drills)} nodes=${drillsOf(target).map((d) => tp().tree[d].length).join('/')} `
                + `work/h online=${(value(target) * 3600).toExponential(2)} factor=${R.digFactor(s, target).toFixed(2)} electrons=${JSON.stringify(s.milkyWay.electrons)} leaps=${leaps.count} (${leaps.km.toFixed(1)} km)`);
        }
    }
}
if (target && (tp()?.depth ?? 0) >= END[target]) {
    moonMark('centre');
    if (P.dump) writeFileSync(new URL(`./${name}.centre.json`, import.meta.url), JSON.stringify(s)); // for a run of the next planet
}
stormReport();
if (P.after !== 'stop') {
    log(`SIM ${name} HOLES at the end: ${perPlanet()}`
        + `, ${allHoles()} in all, bonus +${bonus()}` + (capAt !== null ? `, the cap reached at day ${daysSince(capAt)}` : ', the cap not reached'));
}
if (allMode) log(`SIM ${name} ATOM ${atomAt !== null ? 'complete at day ' + daysSince(atomAt) : atomLeft().length + ' electrons never learned: ' + atomLeft().join(', ')}`);
log(`SIM ${name} END ${target ? ((tp()?.depth ?? 0) >= END[target] ? target + '\'s centre' : target + ' at ' + (tp()?.depth ?? 0).toFixed(1) + ' km') : done ? 'centre' : centreAt !== null ? earth().boreholes + ' boreholes' : 'not done'} `
    + `after ${hoursSince(s.tick)}h (${((s.tick - T0) / 86400000).toFixed(1)} days), geology earned ${earth().earned.toExponential(3)}, `
    + (moon() ? `selenology earned ${moon().earned.toExponential(3)}, ` : '')
    + (s.milkyWay.planets.mars ? `areology earned ${s.milkyWay.planets.mars.earned.toExponential(3)}, ` : '')
    + (moon() ? `leaps ${leaps.count} for ${leaps.km.toFixed(1)} km, ` : '')
    + `Human Knowledge ${R.milkyStat(s, 'knowledge').toExponential(3)} (level ${R.knowledgeLevel(s)}), ${counts.actions} actions, ${counts.buys} buys, most actions in a save ${maxSaveActions}`);
