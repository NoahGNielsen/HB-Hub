// Ore Mining Inc.'s Milky Way balance sim, on the real rules (spaceOreMiner.js through ../rules.mjs, with the real
// hbHubMinerConfig()). A player who has just opened the Milky Way digs Earth: online for `hours` a day in `sessions`
// sessions, clicking `cps` times a second, using the abilities when they're ready (Night Shift when leaving), and
// buying whatever gives the most digging for its price (drills, unlocks, tree nodes, the digging electron). The ore
// per second only counts through the dig speed-up, so it's pinned with `ore` (log10) instead of building a real main
// game. Writes every event to sim/<name>.log as it happens (CLAUDE.md: long runs log live), ending with a summary.
//
// Use: node sim/milky.mjs name '{"ore":125,"cps":3,"hours":3,"sessions":2,"days":90,"crunches":0,"warps":1,"set":{...}}'
// crunches, warps: the main game's all-time Big Crunches and Warp Jumps (their Milky Way bonuses, hbHubMinerPrestigeBonus())
// set: changes to CONFIG before the rules load, e.g. {"treeCost":1000,"drill.rig.unlock":2000,"drill.auger.km":3e-6}.
// after: what happens at Earth's centre. "stop" (the default) ends the run; "active" goes on with boreholes, clicking and
// buying as before; "background" goes on with boreholes dug by the drills alone (a player who has moved on to the Moon:
// no clicks on Earth, the Geology still spent on Earth, the abilities still used). A new borehole is started as soon as
// one is finished while online, and at the start of each session. Logs "HOLE n" for each, a line a day after the centre
// (boreholes, the bonus, Human Knowledge an hour that day), and the bonus 30 and 90 days after the centre.
import { appendFileSync, writeFileSync } from 'node:fs';
import { loadRules, readConfig } from '../rules.mjs';

const [name = 'milky', json = '{}'] = process.argv.slice(2);
const P = { ore: 125, cps: 3, hours: 3, sessions: 2, days: 90, step: 5, decide: 30, warps: 1, crunches: 0, after: 'stop', ...JSON.parse(json) };
let cps = P.cps; // 0 once the clicks go elsewhere ("background")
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
    else config[key] = value;
}
const SIM = { oreRate: 10 ** P.ore };
const R = loadRules(config, {
    globals: { SIM },
    patches: [['const perSecond = Math.min(rate(s, Infinity), Number.MAX_VALUE);', 'const perSecond = SIM.oreRate;']],
});
const { PLANETS, TREE, ABILITIES } = R;
const DRILLS = Object.keys(PLANETS.earth.drills);
const NODES = Object.keys(TREE);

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
const earth = () => s.milkyWay.planets.earth;

// How much digging a second the player gets out of it all: clicks while online, the drills online and away (weighted
// by the share of the day each is), Geology counted in (Rich Seams). Only to compare buys with.
const away = 24 - P.hours;
function value() {
    const planet = earth();
    const drillWeight = 1 + P.cfgAway * R.milkyEffects(s).awayDig * away / P.hours;
    let v = cps * R.CONFIG.earthClickKm;
    for (const drillId of DRILLS) {
        const out = R.drillOutput(s, 'earth', drillId);
        if (out > 0) v += out * R.drillGeology(s, 'earth', drillId) * (cps * (1 + R.treeCount(s, 'earth', drillId, 'click')) + drillWeight);
    }
    return v * R.digFactor(s) * (planet.depth >= 0 ? 1 : 0);
}
P.cfgAway = R.CONFIG.drillAway;

const geology = () => earth().currency;
// Every buy worth looking at: [cost, gain in value(), action, what]
function candidates() {
    const planet = earth();
    const base = value();
    const out = [];
    const drillGain = (drillId) => {
        planet.drills[drillId]++;
        const gain = value() - base;
        planet.drills[drillId]--;
        return gain;
    };
    for (const drillId of DRILLS) {
        const unlocked = planet.unlocked.includes(drillId);
        if (!unlocked) {
            const cost = PLANETS.earth.drills[drillId].unlock + R.drillCost(s, 'earth', drillId);
            out.push([cost, drillGain(drillId), { type: 'unlock', planet: 'earth', id: drillId }, 'unlock ' + drillId, PLANETS.earth.drills[drillId].unlock]);
            continue;
        }
        const atCap = planet.drills[drillId] >= R.drillCap(s, 'earth', drillId);
        const drillCost = R.drillCost(s, 'earth', drillId);
        const gain = drillGain(drillId);
        if (!atCap) out.push([drillCost, gain, { type: 'drill', planet: 'earth', id: drillId }, 'drill ' + drillId]);
        for (const nodeId of NODES) {
            if (!R.nodeOpen(s, 'earth', drillId, nodeId)) continue;
            const node = TREE[nodeId];
            const cost = R.nodeCost('earth', drillId, nodeId);
            let nodeGain;
            if (node.type === 'cap') {
                if (!atCap) continue; // only worth it once the cap is reached
                out.push([cost + drillCost, gain, { type: 'node', planet: 'earth', drill: drillId, node: nodeId }, `node ${drillId}.${nodeId}`, cost]);
                continue;
            } else if (node.type === 'cheap') {
                let saved = 0; // 10% off the next ten
                for (let k = 0; k < 10; k++) saved += drillCost * R.CONFIG.drillGrowth ** k * (1 - node.value);
                nodeGain = gain / drillCost * saved;
            } else if (node.type === 'ability') {
                nodeGain = base * 0.1;
                if (TREE.ultimate.needs.every((id) => id === 'ability' || planet.tree[drillId].includes(id))) {
                    planet.tree[drillId].push('ability', 'ultimate');
                    nodeGain = value() - base;
                    planet.tree[drillId].splice(-2);
                    out.push([cost + R.nodeCost('earth', drillId, 'ultimate'), nodeGain, { type: 'node', planet: 'earth', drill: drillId, node: nodeId }, `node ${drillId}.${nodeId}`, cost]);
                    continue;
                }
            } else {
                planet.tree[drillId].push(nodeId);
                nodeGain = value() - base;
                planet.tree[drillId].pop();
            }
            out.push([cost, nodeGain, { type: 'node', planet: 'earth', drill: drillId, node: nodeId }, `node ${drillId}.${nodeId}`]);
        }
    }
    // The digging electron, learned and raised
    const level = s.milkyWay.electrons.earthDig;
    if (level === undefined || level < R.exciteMax(s)) {
        const cost = level === undefined ? R.ELECTRONS.earthDig.cost.earth : R.exciteCost('earthDig', level);
        const was = s.milkyWay.electrons.earthDig;
        s.milkyWay.electrons.earthDig = level === undefined ? 0 : level + 1;
        const gain = value() - base;
        if (was === undefined) delete s.milkyWay.electrons.earthDig; else s.milkyWay.electrons.earthDig = was;
        out.push([cost, gain, { type: level === undefined ? 'electron' : 'excite', id: 'earthDig' }, 'electron earthDig']);
    }
    return out.filter(([cost, gain]) => gain > 0 && cost > 0);
}

const counts = { actions: 0, buys: 0, nodes: 0 };
let savesActions = 0;
let maxSaveActions = 0;
let saveStart = 0;
function act(action) {
    R.advanceGame(s, Math.max(s.tick, action.at));
    const ok = R.apply(s, action);
    counts.actions++;
    savesActions++;
    return ok;
}

// Buys the best thing for its price while it can be paid (at most 20 at once)
function shop(at) {
    for (let i = 0; i < 20 && !R.planetDone(s, 'earth'); i++) {
        const list = candidates();
        if (list.length === 0) return;
        // Geology a second now (per unit of value()): the layer's currency per km of work, and what value() gives
        const layer = R.layerAt('earth', Math.min(R.digDepth(s, 'earth'), 6370.999));
        const geoPerWork = layer.perKm * layer.hard * (1 + R.milkyEffects(s).currency);
        const income = Math.max(1e-12, value() * geoPerWork);
        // The soonest to pay for itself: the wait for the Geology, then the time its digging takes to make its price back
        const wait = (c) => Math.max(0, c[0] - geology()) / income + c[0] / (c[1] * geoPerWork);
        list.sort((a, b) => wait(a) - wait(b));
        const [cost, , action, what, first] = list[0];
        const pay = first ?? cost; // an unlock or a cap node is paid on its own first
        if (pay > geology() * (1 + 1e-9)) return;
        action.at = at;
        if (!act(action)) { if (!globalThis.warned) { globalThis.warned = 1; log(`SIM ${name} FAILED ${what} ${JSON.stringify(action)} cost=${cost} first=${first} geo=${geology()}`); } return; }
        counts.buys++;
        if (action.type === 'node') counts.nodes++;
        if (action.type === 'unlock' || action.type === 'node' && TREE[action.node].type !== 'cap' || action.type === 'electron') {
            event(what);
        }
    }
}

const LANDMARKS = [12.262, 35, 150, 410, 660, 1000, 1700, 2700, 2890, 5000, 5150, 5800, 6371];
let nextLandmark = 0;
let lastEventAt = T0;
const hoursSince = (t) => ((t - T0) / 3600000).toFixed(2);
function event(what) {
    log(`SIM ${name} t=${hoursSince(s.tick)}h depth=${earth().depth.toFixed(3)} geo=${geology().toExponential(2)} ${what}`);
}
// When Human Knowledge (all the Geology ever dug) passes each power of a few bases: the Knowledge Levels' pacing
const KNOW_BASES = [10, 5, 3, 2];
const knowNext = Object.fromEntries(KNOW_BASES.map((base) => [base, base]));
const knowLevel = Object.fromEntries(KNOW_BASES.map((base) => [base, 0]));
function checkKnowledge() {
    const knowledge = R.milkyStat(s, 'knowledge');
    for (const base of KNOW_BASES) {
        while (knowledge >= knowNext[base]) {
            knowLevel[base]++;
            knowNext[base] *= base;
            event(`KNOW base ${base} level ${knowLevel[base]} (day ${((s.tick - T0) / 86400000).toFixed(2)})`);
        }
    }
}
function checkLandmarks() {
    checkKnowledge();
    while (nextLandmark < LANDMARKS.length && earth().depth >= LANDMARKS[nextLandmark]) {
        const gap = (s.tick - lastEventAt) / 60000;
        lastEventAt = s.tick;
        event(`LANDMARK ${LANDMARKS[nextLandmark]} km (+${gap.toFixed(0)} min since the last)`);
        nextLandmark++;
    }
}

function useAbilities(at, leaving) {
    for (const [abilityId, ability] of Object.entries(ABILITIES)) {
        if (!R.hasNode(s, 'earth', ability.drill, 'ability')) continue;
        const last = s.milkyWay.abilities[abilityId];
        if (last !== undefined && at < last + ability.cooldown) continue;
        if (ability.type === 'away' && !leaving) continue;
        if (ability.type === 'hardness' && (R.layerAt('earth', R.digDepth(s, 'earth'))?.hard ?? 1) >= 1) continue;
        act({ type: 'ability', id: abilityId, at });
    }
}

// Boreholes: when the centre was reached, when the hole being dug was started, and the knowledge at the start of the day
let centreAt = null;
let holeStarted = null;
let holesSeen = 0;
let dayKnowledge = 0;
const bonus = () => Math.round(R.CONFIG.boreholeDig * 100 * Math.min(earth().boreholes ?? 0, R.CONFIG.boreholeCap));
function checkHoles() {
    const holes = earth().boreholes ?? 0;
    if (centreAt === null && earth().depth >= 6371) {
        centreAt = s.tick;
        holeStarted = s.tick;
        log(`SIM ${name} HOLE 1 after ${hoursSince(s.tick)}h (the centre)`);
        if (P.after === 'background') cps = 0;
    }
    while (holesSeen < holes) {
        holesSeen++;
        if (holesSeen > 1) {
            log(`SIM ${name} HOLE ${holesSeen} after ${hoursSince(s.tick)}h, ${((s.tick - holeStarted) / 3600000).toFixed(2)}h for this one, `
                + `${((s.tick - centreAt) / 86400000).toFixed(2)} days after the centre, bonus +${bonus()}%`);
        }
    }
}
// A new borehole, if Earth is done and the run goes on past the centre
function startHole(at) {
    if (P.after === 'stop' || !R.planetDone(s, 'earth')) return;
    if (act({ type: 'borehole', planet: 'earth', at })) holeStarted = s.tick;
}

// The days: sessions spread out over the day, the first starting at 08:00
const sessionMs = P.hours / P.sessions * 3600000;
const gapMs = 24 / P.sessions * 3600000;
log(`SIM ${name} start ${JSON.stringify(P)}`);
let done = false;
for (let day = 0; day < P.days && !done; day++) {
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
            if (cps > 0) act({ type: 'dig', planet: 'earth', count: Math.round(cps * P.step), at });
            else R.advanceGame(s, at);
            checkLandmarks();
            checkHoles();
            startHole(at);
            if ((at - from) % (P.decide * 1000) === 0) shop(at);
            if (earth().depth >= 6371 && P.after === 'stop') {
                done = true;
                break;
            }
        }
        useAbilities(s.tick, true); // Night Shift on the way out
    }
    if (P.debug) {
        const list = candidates();
        const layer = R.layerAt('earth', Math.min(earth().depth, 6370.999));
        const geoPerWork = layer.perKm * layer.hard * (1 + R.milkyEffects(s).currency);
        const income = Math.max(1e-12, value() * geoPerWork);
        const wait = (c) => Math.max(0, c[0] - geology()) / income + c[0] / (c[1] * geoPerWork);
        list.sort((a, b) => wait(a) - wait(b));
        log('DEBUG day ' + (day + 1) + ' income/h=' + (income * 3600).toExponential(2) + ' ' + list.slice(0, 4).map((c) => c[3] + ' cost=' + c[0].toExponential(2) + ' wait=' + (wait(c) / 3600).toFixed(1) + 'h').join(' | '));
    }
    if (centreAt !== null) {
        const knowledge = R.milkyStat(s, 'knowledge');
        const afterDays = (T0 + (day + 1) * 86400000 - centreAt) / 86400000;
        log(`SIM ${name} HOLES day ${day + 1} (${afterDays.toFixed(1)} after the centre): ${earth().boreholes} finished, hole at ${(earth().hole ?? 6371).toFixed(1)} km, `
            + `bonus +${bonus()}%, Human Knowledge ${knowledge.toExponential(3)}, ${((knowledge - dayKnowledge) / 24).toExponential(3)} an hour today`);
        for (const mark of [30, 90]) {
            if (afterDays >= mark && afterDays - 1 < mark) log(`SIM ${name} BONUS ${mark} days after the centre: ${earth().boreholes} boreholes, +${bonus()}%`);
        }
        dayKnowledge = knowledge;
    } else {
        dayKnowledge = R.milkyStat(s, 'knowledge');
    }
    if (day < 7 || day % 7 === 6 || done) {
        const planet = earth();
        log(`SIM ${name} day ${day + 1}: depth=${planet.depth.toFixed(2)} geo=${geology().toExponential(2)} drills=${JSON.stringify(planet.drills)} nodes=${DRILLS.map((d) => planet.tree[d].length).join('/')} km/h online=${(value() * 3600 / R.drillGeology(s, 'earth', 'auger')).toExponential(2)}`);
    }
}
log(`SIM ${name} END ${done ? 'centre' : centreAt !== null ? earth().boreholes + ' boreholes' : 'not done'} after ${hoursSince(s.tick)}h (${((s.tick - T0) / 86400000).toFixed(1)} days), geology earned ${earth().earned.toExponential(3)}, Human Knowledge ${R.milkyStat(s, 'knowledge').toExponential(3)}, ${counts.actions} actions, ${counts.buys} buys, most actions in a save ${maxSaveActions}`);
