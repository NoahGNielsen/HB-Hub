// Ore Mining Inc.'s Big Bounce sim (December 2026): a real save (sim/saves/, gitignored) played bounce after bounce on
// the real rules (HBHUB_MINER_BOUNCE_*), to tune the goal, the production bonus and the Bounce Points. The player is
// online `hours` a day in `sessions` (away the rest, which mines at the away rate): clicks, comets, the best buy every
// `decide` seconds, Dark Matter and Antimatter upgrades and skills cheapest first, a Warp Jump once it at least doubles
// the Dark Matter earned, a Big Crunch once it doubles the Antimatter, a Big Rip at max(ripMin, ripShare x Strange
// Matter earned), and a Big Bounce as soon as the goal is mined. Within `finishHours` of the goal it stops jumping.
// After each bounce it buys the tree's nodes cheapest first (`tree`: false buys none, so only the free ones count),
// leaving out the ones that only the page uses (Auto Rip, Auto Buyer) and Echoes. Then, with `deep` (default on), as many Deep
// Memory levels as the points left buy. `fresh`: the save starts as if from
// nothing (no Strange Matter, skills, upgrades or bounces). `goals`: a goal per bounce to try instead of the real ones.
//
// Logs every event to sim/<name>.log as it happens (CLAUDE.md: long runs log live): a BOUNCE line per bounce, a day
// line each day, then RESULT {json}.
//
// Use: ./node.sh sim/bounce.mjs <name> '{"pick":"top","bounces":8,"days":150,"tree":true}'
// pick: top (the most Strange Matter earned), mid (the middle save) or a place number.
import { appendFileSync, writeFileSync, readFileSync } from 'node:fs';
import { loadRules, readConfig } from '../rules.mjs';

const [name = 'bounce', json = '{}'] = process.argv.slice(2);
const P = {
    pick: 'top', file: 'sim/saves/HBHub-MinerSaves.json', hours: 4, sessions: 2, cps: 3, days: 60, step: 30, decide: 300,
    buys: 60, warpRatio: 1, crunchRatio: 1, ripMin: 20, ripShare: 0.02, finishHours: 2, bounces: 3, tree: true,
    fresh: false, set: {}, goals: null, deep: true, ...JSON.parse(json),
};
const logFile = new URL(`./${name}.log`, import.meta.url);
writeFileSync(logFile, '');
const log = (line) => appendFileSync(logFile, line + '\n');

const config = readConfig();
for (const [key, value] of Object.entries(P.set)) config[key] = value; // e.g. {"bounceBonus": 1e6}
const R = loadRules(config);
const { UPGRADES, BUILDING_IDS, CONFIG } = R;
const HOUR = 3600000;
const PAGE_ONLY = ['autoRip', 'autoBuyer', 'echoes'];
// goals: a goal per bounce to try instead of HBHUB_MINER_BOUNCE_GOALS (the last one for every bounce after), e.g.
// [1e130] for one goal for all
if (P.goals) CONFIG.bounceGoals = P.goals;

const data = JSON.parse(readFileSync(P.file, 'utf8'));
const rows = (Array.isArray(data) ? data.flatMap((t) => (t?.type === 'table' ? t.data : t?.type ? [] : [t])) : [data])
    .filter((row) => row?.saveState)
    .map((row) => ({ ...row, saveState: typeof row.saveState === 'string' ? JSON.parse(row.saveState) : row.saveState }))
    .sort((a, b) => b.saveState.strangeEarned - a.saveState.strangeEarned);
const row = P.pick === 'top' ? rows[0] : P.pick === 'mid' ? rows[Math.floor(rows.length / 2)] : rows[Number(P.pick) - 1];
const s = {
    bounces: 0, bouncePoints: 0, bounceTree: [], bounceStarted: 0, bounceBest: 0, // the fields an older save lacks
    ...structuredClone(row.saveState), anomaly: null, mods: [],
};
const T0 = s.tick;
const hoursIn = () => (s.tick - T0) / HOUR;
const say = (line) => log(`SIM ${name} t=${hoursIn().toFixed(2)}h ${line}`);
if (P.fresh) {
    Object.assign(s, { strange: 0, strangeEarned: 0, skills: [], dark: 0, darkEarned: 0, darkUpgrades: [], antimatter: 0,
        antimatterEarned: 0, antiUpgrades: [], upgrades: [], bounces: 0, bounceTree: [], bouncePoints: 0 });
    R.newMultiverse(s);
}
say(`start ${JSON.stringify(P)} SM=${s.strangeEarned} rate=${R.rate(s, Infinity).toExponential(3)} runOre=${s.runOre.toExponential(3)}`);

let bounceStart = T0;
const bounceLog = [];
let finishing = false;
const counts = { warps: 0, crunches: 0, rips: 0 };

function bounce() {
    const hours = (s.tick - bounceStart) / HOUR;
    const smBefore = s.strangeEarned;
    const points = R.apply(s, { type: 'bounce' });
    if (!points) return;
    if (P.tree) {
        const nodes = Object.entries(CONFIG.bounceNodes).filter(([id]) => !PAGE_ONLY.includes(id) && !CONFIG.bounceNodes[id].levels).sort((a, b) => a[1].cost - b[1].cost);
        for (const [id] of nodes) R.apply(s, { type: 'bounceBuy', id });
        while (P.deep && R.apply(s, { type: 'bounceBuy', id: 'deepMemory' })) { /* the next level */ }
    }
    bounceLog.push({ bounce: s.bounces, hours: +hours.toFixed(1), days: +(hours / 24).toFixed(1), points, smBefore, ...counts });
    say(`BOUNCE ${s.bounces} after ${hours.toFixed(1)}h (${(hours / 24).toFixed(1)} days) +${points} points SM=${smBefore} `
        + `deep=${s.bounceDeep ?? 0} left=${s.bouncePoints} tree=${s.bounceTree.join(',')} ${JSON.stringify(counts)}`);
    bounceStart = s.tick;
    finishing = false;
    for (const key of Object.keys(counts)) counts[key] = 0;
}

const value = (game) => R.rate(game, Infinity) + P.cps * R.clickValue(game, Infinity);
function shop() {
    for (let i = 0; i < P.buys; i++) {
        const base = Math.max(1e-9, value(s));
        let best = null;
        for (const id of BUILDING_IDS) {
            if (!R.canBuild(s, id, 1)) continue;
            const cost = R.buildingCost(s, id, 1);
            s.buildings[id]++;
            const gain = value(s) - base;
            s.buildings[id]--;
            if (gain <= 0) continue;
            const wait = Math.max(0, cost - s.ore) / base + cost / gain;
            if (best === null || wait < best.wait) best = { wait, cost, action: { type: 'buy', building: id, amount: 1 } };
        }
        for (const id of Object.keys(UPGRADES)) {
            if (R.has(s, id) || !R.upgradeUnlocked(s, UPGRADES[id])) continue;
            const cost = R.upgradeCost(s, id);
            s.upgrades.push(id);
            const gain = value(s) - base;
            s.upgrades.pop();
            const wait = gain > 0 ? Math.max(0, cost - s.ore) / base + cost / gain : cost <= 300 * base ? 0 : Infinity;
            if (wait < Infinity && (best === null || wait < best.wait)) best = { wait, cost, action: { type: 'upgrade', id } };
        }
        if (best === null || !R.canAfford(s, best.cost) || !R.apply(s, best.action)) break;
    }
}

function prestige() {
    for (const [kind, list, wallet] of [['dark', CONFIG.darkUpgrades, 'dark'], ['anti', CONFIG.antiUpgrades, 'antimatter']]) {
        const owned = kind === 'dark' ? s.darkUpgrades : s.antiUpgrades;
        for (const [id, upgrade] of Object.entries(list).filter(([id]) => !owned.includes(id)).sort((a, b) => a[1].cost - b[1].cost)) {
            if (s[wallet] < upgrade.cost) break;
            R.apply(s, { type: kind, id });
        }
    }
    for (const [id] of Object.entries(R.SKILLS).filter(([id]) => R.skillOpen(s, id)).sort((a, b) => a[1].cost - b[1].cost)) {
        if (s.strange < R.SKILLS[id].cost) break;
        R.apply(s, { type: 'skill', id });
    }
    if (R.bounceGain(s) > 0) { bounce(); return; }
    if (finishing) return;
    if (s.runOre + R.rate(s, Infinity) * P.finishHours * 3600 >= R.bounceGoal(s)) {
        finishing = true;
        say(`FINISHING runOre=${s.runOre.toExponential(3)} rate=${R.rate(s, Infinity).toExponential(3)}/s`);
        return;
    }
    const rip = R.ripGain(s);
    if (rip >= Math.max(P.ripMin, P.ripShare * s.strangeEarned) && R.apply(s, { type: 'rip' })) {
        counts.rips++;
        say(`RIP +${rip} SM (earned ${s.strangeEarned})`);
        return;
    }
    const crunch = R.crunchGain(s);
    if (crunch >= 1 && crunch >= P.crunchRatio * s.antimatterEarned && R.apply(s, { type: 'crunch' })) {
        counts.crunches++;
        return;
    }
    const warp = R.warpGain(s);
    if (warp >= 1 && warp >= P.warpRatio * s.darkEarned && R.apply(s, { type: 'warp' })) counts.warps++;
}

const sessionMs = P.hours / P.sessions * HOUR;
const gapMs = 24 / P.sessions * HOUR;
const done = () => bounceLog.length >= P.bounces;
for (let day = 0; day < P.days && !done(); day++) {
    for (let session = 0; session < P.sessions && !done(); session++) {
        const from = T0 + day * 86400000 + session * gapMs;
        const until = from + sessionMs;
        while (s.tick < from) R.advanceGame(s, Math.min(from, s.tick + 600000), s.tick);
        const fullUntil = until + CONFIG.onlineMs;
        for (let at = Math.max(from, s.tick); at < until && !done(); at += P.step * 1000) {
            R.advanceGame(s, Math.max(s.tick, at), fullUntil);
            const cometAt = s.comet.at;
            if (cometAt < at + P.step * 1000 && cometAt + 1000 >= s.tick) {
                R.advanceGame(s, Math.max(s.tick, cometAt + 1000), fullUntil);
                R.apply(s, { type: 'comet' });
            }
            R.apply(s, { type: 'click', count: Math.round(P.cps * P.step) });
            if ((at - from) % (P.decide * 1000) === 0) { shop(); prestige(); }
        }
    }
    if (!done()) {
        say(`day ${day + 1}: bounces=${s.bounces} points=${s.bouncePoints} SM=${s.strangeEarned} runOre=${s.runOre.toExponential(3)} `
            + `rate=${R.rate(s, Infinity).toExponential(3)}/s skills=${s.skills.length} ${JSON.stringify(counts)}`);
    }
}
const result = { name, pick: P.pick, tree: P.tree, fresh: P.fresh, set: P.set, bounces: bounceLog,
    unfinished: done() ? null : { hours: +((s.tick - bounceStart) / HOUR).toFixed(1), runOre: s.runOre, sm: s.strangeEarned } };
say('END ' + JSON.stringify(bounceLog));
log('RESULT ' + JSON.stringify(result));
