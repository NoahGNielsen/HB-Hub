// Ore Mining Inc.'s rebirth sim (16 Dec 2026): the reworked Big Bounce (HBHUB_MINER_BOUNCE_*) played by an upper-bound
// bot from a real save, rebirth after rebirth, on the real rules. Not a prediction of a real player: the bot is always
// online, clicks the most that counts (clicksPerSecond), catches every comet, decides every few seconds early in a run
// (every `decideMax` seconds at most later on), buys the building or upgrade that pays back soonest (in bulk once it's
// cheap), buys Dark Matter / Antimatter upgrades and skills cheapest first, Warp Jumps once it gains warpRatio x the Dark
// Matter earned, Big Crunches likewise (crunchRatio), Big Rips at max(ripMin, ripShare x Strange Matter earned), stops
// jumping once the goal is in reach within `finishSeconds` at the current rate, and bounces as soon as the rules allow
// (the goal mined and rebirthMinSeconds since the last). So a run's time here is about the least a person could do.
//
// Logs every line to sim/<name>.log as it happens (CLAUDE.md: long runs log live): RUN lines per rebirth, a `day` line
// per simulated day of a long run, then RESULT {json}.
//
// Use: ./node.sh sim/rebirth.mjs <name> '{"rebirths":12,"set":{"bounceBonus":1e30}}'
// file: a phpMyAdmin JSON export (default sim/saves/alle-saves.json), source: its row's "source" (default main).
// set: CONFIG keys to try (e.g. bounceBonus). runDays: give up on a run after this many days. after: once the last
// rebirth is done, go on auto-bouncing for this many hours (the overnight check), logging every rebirth.
import { appendFileSync, writeFileSync, readFileSync } from 'node:fs';
import { loadRules, readConfig } from '../rules.mjs';

const [name = 'rebirth', json = '{}'] = process.argv.slice(2);
const P = {
    file: 'sim/saves/alle-saves.json', source: 'main', rebirths: 12, runDays: 40, decideMin: 2, decideMax: 120,
    buys: 400, warpRatio: 1, crunchRatio: 1, ripMin: 20, ripShare: 0.02, finishSeconds: 1800, after: 0, set: {},
    ...JSON.parse(json),
};
const logFile = new URL(`./${name}.log`, import.meta.url);
writeFileSync(logFile, '');
const log = (line) => appendFileSync(logFile, line + '\n');

const config = readConfig();
for (const [key, value] of Object.entries(P.set)) config[key] = value;
const R = loadRules(config);
const { UPGRADES, BUILDING_IDS, CONFIG } = R;
const HOUR = 3600000;
const FULL = Number.MAX_SAFE_INTEGER; // always online
const CPS = CONFIG.clicksPerSecond;

const data = JSON.parse(readFileSync(P.file, 'utf8'));
const rows = (Array.isArray(data) ? data.flatMap((t) => (t?.type === 'table' ? t.data : t?.type ? [] : [t])) : [data])
    .filter((row) => row?.saveState && (P.source === null || row.source === P.source));
if (rows.length === 0) throw new Error('no save with source ' + P.source);
// pick: which save of the file (default the first): "mid" (the middle by Strange Matter earned) or a place number by it
function pickRow() {
    if (P.place !== undefined) return rows.find((row) => String(row.place) === String(P.place)); // place: the export's own "place" column
    if (P.pick === undefined) return rows[0];
    const sorted = [...rows].sort((a, b) => JSON.parse(b.saveState).strangeEarned - JSON.parse(a.saveState).strangeEarned);
    return P.pick === 'mid' ? sorted[Math.floor(sorted.length / 2)] : sorted[Number(P.pick) - 1];
}
const s = {
    bounces: 0, bounceStarted: 0, bounceBest: 0, // the fields an older save lacks
    ...JSON.parse(pickRow().saveState), anomaly: null, mods: [],
};
// The main save has never bounced (and a dev copy's old bounces aren't the new ones). startBounces: count it as that many
// already, so the save's own bounce is number startBounces + 1, to time the run after rebirth N straight away (with
// everything the save has: its upgrades stand in for what Dark Memory and Anti Memory would have kept by then)
s.bounces = P.startBounces ?? 0;
// forceFirst: let the save bounce at once even when it is short of the goal, to time a smaller save's runs after it
if (P.forceFirst) s.runOre = Math.max(s.runOre, CONFIG.bounceGoal);
const T0 = s.tick;
const fmt = (n) => (Number.isFinite(n) ? n.toExponential(2) : String(n));
const say = (line) => log(`SIM ${name} t=${((s.tick - T0) / HOUR).toFixed(3)}h ${line}`);
say(`start ${JSON.stringify(P)} SM=${s.strangeEarned} runOre=${fmt(s.runOre)} rate=${fmt(R.rate(s, FULL))} skills=${s.skills.length} `
    + `dark=${s.darkUpgrades.length} anti=${s.antiUpgrades.length} cleared=${(s.cleared ?? []).length}`);


/**
 * Buys what pays back soonest (cost / gain) of what it can afford now, again and again; a building in the biggest of
 * 100/10/1 that costs at most half the ore. Only affordable things are looked at, which keeps it fast: the bot never
 * saves up, it just decides often.
 */
function shop() {
    for (let i = 0; i < P.buys; i++) {
        // The gains from the rate's parts worked out once (R.production() over cached parts, the synergies recounted
        // for a building), so a decision is one rateParts() instead of one full rate per thing looked at
        const parts = R.rateParts(s);
        const synergies = R.rateSynergies(s);
        const base = Math.max(1e-300, R.production(s, parts));
        let best = null;
        for (const id of BUILDING_IDS) {
            if (!R.canBuild(s, id, 1)) continue;
            const cost = R.buildingCost(s, id, 1);
            if (!(cost <= s.ore)) continue;
            s.buildings[id]++;
            const gain = R.production(s, synergies.has(id) ? R.ratePartsRecounted(s, parts, synergies.get(id)) : parts) - base;
            s.buildings[id]--;
            if (!(gain > 0)) continue;
            const wait = cost / gain;
            if (best === null || wait < best.wait) best = { wait, cost, id, kind: 'building' };
        }
        for (const id of Object.keys(UPGRADES)) {
            if (R.has(s, id) || !R.upgradeUnlocked(s, UPGRADES[id])) continue;
            const cost = R.upgradeCost(s, id);
            if (!(cost <= s.ore)) continue;
            const gain = R.production(s, R.ratePartsWith(s, parts, id)) - base;
            const wait = gain > 0 ? cost / gain : cost <= 300 * base ? 0 : Infinity;
            if (wait < Infinity && (best === null || wait < best.wait)) best = { wait, cost, id, kind: 'upgrade' };
        }
        if (best === null || !R.canAfford(s, best.cost)) break;
        if (best.kind === 'upgrade') {
            if (!R.apply(s, { type: 'upgrade', id: best.id })) break;
            continue;
        }
        let done = false;
        for (const amount of [100, 10, 1]) {
            if (R.canBuild(s, best.id, amount) && R.buildingCost(s, best.id, amount) <= s.ore * (amount === 1 ? 1 : 0.5)
                && R.apply(s, { type: 'buy', building: best.id, amount })) { done = true; break; }
        }
        if (!done) break;
    }
}

const counts = { warps: 0, crunches: 0, rips: 0 };
let finishing = false;
let goalSeconds = null; // when this run first had the goal mined (the run time without the least time between bounces)

/** Upgrades and skills, then a bounce when it can, else (unless finishing) a rip, crunch or warp. Returns true on a bounce. */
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
    if (R.bounceGain(s) > 0) return R.apply(s, { type: 'bounce' }) ? true : false;
    if (s.runOre >= R.bounceGoal(s)) return false; // mined: only waiting for the least time
    if (finishing) return false;
    if (s.runOre + R.rate(s, FULL) * P.finishSeconds >= R.bounceGoal(s)) {
        finishing = true;
        say(`FINISHING runOre=${fmt(s.runOre)} rate=${fmt(R.rate(s, FULL))}/s`);
        return false;
    }
    const rip = R.ripGain(s);
    if (rip >= Math.max(P.ripMin, P.ripShare * s.strangeEarned) && R.apply(s, { type: 'rip' })) { counts.rips++; return false; }
    const crunch = R.crunchGain(s);
    if (crunch >= 1 && crunch >= P.crunchRatio * s.antimatterEarned && R.apply(s, { type: 'crunch' })) { counts.crunches++; return false; }
    const warp = R.warpGain(s);
    if (warp >= 1 && warp >= P.warpRatio * s.darkEarned && R.apply(s, { type: 'warp' })) counts.warps++;
    return false;
}

/** Plays one run, from now until a bounce (or runDays). Returns its seconds, or null when it gave up. */
function playRun() {
    const from = s.tick;
    const wall = Date.now();
    let nextDay = from + 86400000;
    let nextNote = from + 600000; // a line every 10 simulated minutes, then hourly after the first hour
    let lastRunOre = s.runOre;
    finishing = false;
    goalSeconds = null;
    for (const key of Object.keys(counts)) counts[key] = 0;
    while (s.tick - from < P.runDays * 86400000) {
        const decide = Math.min(P.decideMax, Math.max(P.decideMin, (s.tick - from) / 1000 / 30));
        const until = s.tick + decide * 1000;
        if (s.comet.at < until && s.comet.at + 1000 >= s.tick) {
            R.advanceGame(s, Math.max(s.tick, s.comet.at + 500), FULL);
            R.apply(s, { type: 'comet' });
        }
        R.advanceGame(s, until, FULL);
        R.apply(s, { type: 'click', count: Math.round(CPS * decide) });
        shop();
        if (goalSeconds === null && s.runOre >= R.bounceGoal(s)) goalSeconds = (s.tick - from) / 1000;
        if (prestige()) return (s.tick - from) / 1000;
        if (s.tick >= nextNote) {
            say(`  ${((s.tick - from) / 60000).toFixed(0)} min in (${((Date.now() - wall) / 1000).toFixed(0)}s real): runOre=${fmt(s.runOre)} `
                + `rate=${fmt(R.rate(s, FULL))}/s SM=${s.strangeEarned} AM=${fmt(s.antimatterEarned)} DM=${fmt(s.darkEarned)} ${JSON.stringify(counts)}`);
            nextNote += s.tick - from < HOUR ? 600000 : HOUR;
            lastRunOre = s.runOre;
        }
        if (s.tick >= nextDay) {
            say(`day ${Math.round((s.tick - from) / 86400000)}: SM=${s.strangeEarned} runOre=${fmt(s.runOre)} rate=${fmt(R.rate(s, FULL))}/s ${JSON.stringify(counts)}`);
            nextDay += 86400000;
        }
    }
    return null;
}

const runs = [];
const snapshot = (seconds) => ({
    rebirth: s.bounces, goalSeconds: goalSeconds === null ? null : +goalSeconds.toFixed(1), seconds: seconds === null ? null : +seconds.toFixed(1), minutes: seconds === null ? null : +(seconds / 60).toFixed(2),
    smKept: s.strangeEarned, bonus: R.bounceBonus(s), milkyDig: R.bounceMilkyDig(s), 
    knowledge: R.bounceKnowledge(s), dark: s.darkUpgrades.length, anti: s.antiUpgrades.length, skills: s.skills.length, ...counts,
});

// The save itself: bounce at once when it's past the goal, else play to it
if (!R.apply(s, { type: 'bounce' })) {
    const seconds = playRun();
    runs.push({ ...snapshot(seconds), from: 'save' });
    say(`RUN 0 (from the save) ${seconds === null ? 'gave up' : (seconds / 3600).toFixed(2) + 'h'}`);
    if (seconds === null) { log('RESULT ' + JSON.stringify({ name, P, runs })); process.exit(0); }
} else {
    say('RUN 0: the save was past the goal, bounced at once');
}
say(`REBIRTH ${s.bounces} SM kept=${s.strangeEarned} bonus=${fmt(R.bounceBonus(s))}`);

const endAt = () => (P.after > 0 && s.bounces >= P.rebirths ? afterUntil : Infinity);
let afterUntil = Infinity;
while (s.bounces < P.rebirths || (P.after > 0 && s.tick < afterUntil)) {
    if (s.bounces === P.rebirths && afterUntil === Infinity && P.after > 0) {
        afterUntil = s.tick + P.after * HOUR;
        say(`AFTER: auto-bouncing for ${P.after}h`);
    }
    const seconds = playRun();
    const row = snapshot(seconds);
    runs.push(row);
    say(`RUN ${row.rebirth - (seconds === null ? 0 : 1)} -> rebirth ${s.bounces}: ${seconds === null ? 'gave up after ' + P.runDays + ' days' : (seconds / 60).toFixed(2) + ' min'} `
        + `${JSON.stringify(row)}`);
    if (seconds === null || s.tick >= endAt()) break;
}
say(`END rebirths=${s.bounces} milkyDig=${R.bounceMilkyDig(s)} knowledge=${fmt(R.bounceKnowledge(s))} `
    + `SM=${s.strangeEarned} skills=${s.skills.length} rate=${fmt(R.rate(s, FULL))}`);
log('RESULT ' + JSON.stringify({ name, P, runs }));
