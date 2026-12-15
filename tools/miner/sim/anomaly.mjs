// Ore Mining Inc.'s Anomaly balance sim, on the real rules (spaceOreMiner.js through ../rules.mjs, with the real
// hbHubMinerConfig()). A player goes into an Anomaly with the real anomalyStart() and plays it only through apply() and
// advanceGame(), so everything the Anomaly does (Entropy, Inflation, Dead Hands, Dark Sky, no Warp Jumps, the offline
// rate, its goal) is the game's own. What the player keeps going in (a Tier III one starts from nothing) is what the save
// gives it: the Engine's perks (engineStage), the Milky Way's (innerCore: Geomagnetic Field reached) and the finished
// Anomalies' rewards (cleared). Written for Iron Universe's goal, calibrated on The Gauntlet (December 2026).
//
// The player: online `hours` a day in `sessions` sessions (the first at `startHour` UTC), away the rest (the Engine's
// offline rate). While online it clicks `cps` times a second, catches the share `comets` of the comets, and every
// `decide` seconds buys whatever pays for itself soonest (buildings and ore upgrades; the upgrades that add no ore, like
// the comet ones, once they cost at most `utility` seconds of what it makes). In an Anomaly with Warp Jumps it jumps as
// soon as a jump takes its Dark Matter earned to the next number in `warpAt`.
//
// Writes every event to sim/<name>.log as it happens (CLAUDE.md: long runs log live): upgrades, Warp Jumps, each ore
// mark the run passes (`marks`, and 85% of each, for The Gauntlet's lower goals) and a line a day, then RESULT {json}.
//
// Use: node sim/anomaly.mjs name '{"anomaly":"gauntlet","engineStage":14,"hours":4,"days":40,"set":{...}}'
// set: changes to CONFIG before the rules load, by path, e.g. {"anomalies.ironUniverse.goal":1e30} (so the run goes on
// past every mark). Also importable: runAnomaly(params, log) returns the RESULT object (calibrate.mjs uses it).
import { appendFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadRules, readConfig } from '../rules.mjs';

export const DEFAULTS = {
    anomaly: 'gauntlet', engineStage: 0, innerCore: false, cleared: [], hours: 3, sessions: 2, startHour: 8, cps: 3,
    comets: 1, days: 40, step: 5, decide: 30, utility: 300, seed: 1234, warpAt: [1, 2, 3], marks: [], set: {}, quiet: false,
    prestige: false, warpRatio: 1, crunchRatio: 1, start: null, mods: null, level: 1, maxHours: Infinity, bounceTree: [],
};
const HOUR = 3600000;
const AWAY_CHUNK = 600000; // time away goes by 10 minutes at a time, so a mark passed while away is timed closely enough

/** Plays one Anomaly. log(line) gets every line; returns the RESULT object. */
export function runAnomaly(params, log) {
    const P = { ...DEFAULTS, ...params };
    const config = readConfig();
    for (const [key, value] of Object.entries(P.set ?? {})) {
        const parts = key.split('.');
        let node = config;
        for (const part of parts.slice(0, -1)) node = node[part];
        node[parts.at(-1)] = value;
    }
    const R = loadRules(config);
    const { UPGRADES, BUILDING_IDS, CONFIG } = R;
    const ONLINE_MS = CONFIG.onlineMs;

    // The player's own game: nothing in it matters but what an Anomaly keeps (and the Theory of Everything, which opens
    // Tier II and III)
    // With `start` (a real save, levels.mjs) the player is that save instead, from its own time
    const T0 = P.start ? P.start.tick : Date.UTC(2026, 11, 7, P.startHour, 0, 0);
    const s = P.start ? { ...structuredClone(P.start), anomaly: null, saved: {}, mods: [] } : {
        seed: P.seed, tick: T0, started: T0, runStarted: T0, ore: 0, runOre: 0, universeOre: 0, allOre: 0, clickOre: 0,
        buildings: Object.fromEntries(BUILDING_IDS.map((id) => [id, 0])), upgrades: [], dark: 0, darkEarned: 0,
        darkUpgrades: [], warps: 1, flights: 1, antimatter: 0, antimatterEarned: 0, antiUpgrades: [], crunches: 0, strange: 0,
        strangeEarned: 250, skills: ['theory'], rips: 1, clicks: 0, crits: 0, comets: 0, diamonds: 0, comet: { n: 0, at: T0 + 1e12 },
        buffs: {}, achievements: [], engineStage: P.engineStage, engineOpen: false, engineDay: 0, donatedToday: 0,
        shifts: [0, 0, 0], anomaly: null, anomalies: {}, saved: {}, mods: [], destroyed: [], engineOreRest: 0,
        engineIgnited: 0, crews: [], crewsChecked: 0, engineGiven: 0, shiftDays: 0, weeklies: 0, skin: null, shiftSwap: -1,
        lastAnomaly: null, afterglow: 0, backdrop: null, sparks: true, shards: 0, shardsCaught: 0, shardSlot: -1, boosts: {},
        bought: [], effect: null, diamondPity: 0, milkyWay: R.newMilkyWay(), cleared: [...P.cleared],
        // Echoes (Tier IV) open with the Bounce tree's far node: `bounceTree`, e.g. ["echoes"]
        bounces: P.bounceTree.length > 0 ? 1 : 0, bouncePoints: 0, bounceTree: [...P.bounceTree], bounceStarted: T0, bounceBest: 0,
    };
    if (P.innerCore) s.milkyWay.planets.earth.depth = 5150; // Geomagnetic Field: comets stay longer
    // `mods`: a stack instead of `anomaly`; `level`: the Anomaly level, which the save must have open
    const mods = P.mods ?? [P.anomaly];
    if (!R.apply(s, { type: 'anomalyStart', mods, level: P.level })) throw new Error('anomaly.mjs: could not start ' + mods.join('+') + ' at level ' + P.level);
    const key = mods.join('+');
    const started = s.anomaly.started;
    const doneBefore = s.anomalies[mods.join('+')]?.done ?? 0; // so an old best time in the save doesn't count as this run
    let lastReached = 0; // the stat when the run ended without finishing (Speed of Light's 2 hours end it)
    const goal = s.anomaly.goal;
    const stat = R.anomalyStat(mods);
    const g = () => s.anomaly?.state ?? null;
    const hoursIn = (t) => (t - started) / HOUR;
    const say = (line) => log(`SIM ${P.name ?? key} t=${hoursIn(g()?.tick ?? s.tick).toFixed(2)}h ${line}`);
    say(`start ${JSON.stringify({ ...P, set: P.set })} goal=${goal.toExponential(3)} stat=${stat}`);

    // The ore marks to time (and 85% of each, The Gauntlet's lower goal)
    const marks = [...new Set(P.marks.flatMap((mark) => [mark, mark * config.clearedGoal]))].sort((a, b) => a - b);
    const passed = {};
    const checkMarks = () => {
        const game = g();
        if (game === null) return;
        for (const mark of marks) {
            if (passed[mark] === undefined && game.runOre >= mark) {
                passed[mark] = hoursIn(game.tick);
                say(`MARK ${mark.toExponential(3)} runOre`);
            }
        }
    };

    // What the player gets out of it a second while online: the buildings and auto-clickers, and its clicks
    const value = (game) => R.rate(game, Infinity) + P.cps * R.clickValue(game, Infinity);
    const counts = { buildings: 0, upgrades: 0, warps: 0, comets: 0, clicks: 0 };

    // Buys the best thing for its price while it can be paid
    function shop() {
        let bought = 0;
        for (let i = 0; i < 2000; i++) {
            const game = g();
            if (game === null) return;
            const base = Math.max(1e-9, value(game));
            let best = null;
            let utility = null;
            for (const id of BUILDING_IDS) {
                if (!R.canBuild(game, id, 1)) continue;
                const cost = R.buildingCost(game, id, 1);
                game.buildings[id]++;
                const gain = value(game) - base;
                game.buildings[id]--;
                if (gain <= 0) continue;
                const wait = Math.max(0, cost - game.ore) / base + cost / gain;
                if (best === null || wait < best.wait) best = { wait, cost, action: { type: 'buy', building: id, amount: 1 }, what: id };
            }
            for (const id of Object.keys(UPGRADES)) {
                if (R.has(game, id) || !R.upgradeUnlocked(game, UPGRADES[id])) continue;
                const cost = R.upgradeCost(game, id);
                game.upgrades.push(id);
                const gain = value(game) - base;
                game.upgrades.pop();
                if (gain > 0) {
                    const wait = Math.max(0, cost - game.ore) / base + cost / gain;
                    if (best === null || wait < best.wait) best = { wait, cost, action: { type: 'upgrade', id }, what: 'upgrade ' + id };
                } else if (cost <= P.utility * base && (utility === null || cost < utility.cost)) {
                    utility = { cost, action: { type: 'upgrade', id }, what: 'upgrade ' + id + ' (no ore)' };
                }
            }
            const pick = utility !== null && R.canAfford(game, utility.cost) ? utility : best;
            if (pick === null || !R.canAfford(game, pick.cost)) break;
            if (!R.apply(s, pick.action)) {
                say(`FAILED ${pick.what} ${JSON.stringify(pick.action)}`);
                break;
            }
            bought++;
            if (pick.action.type === 'upgrade') {
                counts.upgrades++;
                say(`bought ${pick.what} for ${pick.cost.toExponential(2)}, now ${R.rate(g() ?? game, Infinity).toExponential(3)}/s`);
            } else {
                counts.buildings++;
            }
        }
        return bought;
    }

    // With `prestige` (for Hands Only and Naked Singularity, whose goals need it): Warp Jumps once a jump gives at least
    // `warpRatio` times the Dark Matter earned so far, Big Crunches on the same rule for Antimatter (only where the goal
    // counts Antimatter, as a Big Crunch empties the Dark Matter earned), and buys the Dark Matter and Antimatter
    // upgrades it can pay for, cheapest first
    function buyPrestige() {
        for (const [kind, list, wallet] of [['dark', config.darkUpgrades, 'dark'], ['anti', config.antiUpgrades, 'antimatter']]) {
            const game = g();
            if (game === null) return;
            const owned = kind === 'dark' ? game.darkUpgrades : game.antiUpgrades;
            const open = Object.entries(list).filter(([id]) => !owned.includes(id)).sort((a, b) => a[1].cost - b[1].cost);
            for (const [id, upgrade] of open) {
                if (g() === null || g()[wallet] < upgrade.cost) break;
                if (R.apply(s, { type: kind, id })) say(`bought ${kind} ${id} for ${upgrade.cost}`);
            }
        }
    }

    function maybePrestige() {
        const game = g();
        if (game === null) return;
        const warp = R.warpGain(game);
        if (warp >= 1 && warp >= P.warpRatio * game.darkEarned) {
            const runHours = (game.tick - game.runStarted) / HOUR;
            if (R.apply(s, { type: 'warp' })) {
                counts.warps++;
                say(`WARP +${warp} Dark Matter (earned ${g()?.darkEarned ?? 'done'}) after a run of ${runHours.toFixed(2)}h`);
            }
        }
        if (g() !== null && stat === 'antimatterEarned') {
            const crunch = R.crunchGain(g());
            if (crunch >= 1 && crunch >= P.crunchRatio * g().antimatterEarned && R.apply(s, { type: 'crunch' })) {
                counts.crunches = (counts.crunches ?? 0) + 1;
                say(`CRUNCH +${crunch} Antimatter (earned ${g()?.antimatterEarned ?? 'done'})`);
            }
        }
        buyPrestige();
    }

    function maybeWarp() {
        if (P.prestige) return maybePrestige();
        const game = g();
        if (game === null || R.mod(game, 'ironUniverse')) return;
        const next = P.warpAt.find((at) => at > game.darkEarned);
        if (next === undefined || game.darkEarned + R.warpGain(game) < next) return;
        const gain = R.warpGain(game);
        const runHours = (game.tick - game.runStarted) / HOUR;
        if (R.apply(s, { type: 'warp' })) {
            counts.warps++;
            say(`WARP +${gain} Dark Matter (earned ${g()?.darkEarned ?? 'done'}) after a run of ${runHours.toFixed(2)}h`);
        }
    }

    // The days
    const sessionMs = P.hours / P.sessions * HOUR;
    const gapMs = 24 / P.sessions * HOUR;
    let done = false;
    const finish = () => {
        if (g() !== null) lastReached = Number(g()[stat]);
        if (s.anomaly === null || (g() !== null && hoursIn(g().tick) > P.maxHours)) done = true; // done, or given up at maxHours
        return done;
    };
    for (let day = 0; day < P.days && !done; day++) {
        for (let session = 0; session < P.sessions && !done; session++) {
            const from = T0 + day * 86400000 + session * gapMs;
            const until = from + sessionMs;
            // Away since the last session
            while (!finish() && g().tick < from) {
                R.advanceGame(s, Math.min(from, g().tick + AWAY_CHUNK), g().tick); // all of it away
                checkMarks();
            }
            if (finish()) break;
            const fullUntil = until + ONLINE_MS;
            for (let at = from; at < until && !finish(); at += P.step * 1000) {
                const stepEnd = at + P.step * 1000;
                R.advanceGame(s, Math.max(g().tick, at), fullUntil);
                if (finish()) break;
                // A comet on screen in this step: caught a second after it shows up (or flown past)
                const game = g();
                const cometAt = game.comet.at;
                if (P.comets > 0 && !R.mod(game, 'darkSky') && cometAt < stepEnd && cometAt + 1000 >= game.tick) {
                    R.advanceGame(s, Math.max(game.tick, cometAt + 1000), fullUntil);
                    if (finish()) break;
                    const roll = ((counts.comets * 2654435761) % 1000) / 1000; // the same share every run
                    if (roll < P.comets && R.apply(s, { type: 'comet' })) counts.comets++; // otherwise it flies past
                    if (finish()) break;
                }
                if (P.cps > 0 && !R.mod(g(), 'deadHands')) {
                    const count = Math.round(P.cps * P.step);
                    if (count > 0 && R.apply(s, { type: 'click', count })) counts.clicks += count;
                    if (finish()) break;
                }
                if ((at - from) % (P.decide * 1000) === 0) shop();
                if (finish()) break;
                maybeWarp();
                checkMarks();
            }
            if (!done) checkMarks();
        }
        if (!done && !P.quiet) {
            const game = g();
            say(`day ${day + 1}: ${stat}=${Number(game[stat]).toExponential(3)} runOre=${game.runOre.toExponential(3)} `
                + `rate=${R.rate(game, Infinity).toExponential(3)}/s buildings=${Object.values(game.buildings).reduce((a, b) => a + b, 0)} `
                + `upgrades=${game.upgrades.length} darkEarned=${game.darkEarned} antimatterEarned=${game.antimatterEarned} clicks=${counts.clicks} comets=${counts.comets}`);
        }
    }

    // The time at this level, once it's finished (a save from levels.mjs has the levels below it in its record already)
    const record = s.anomalies[key];
    // (an old record without bests only has level 1's; a level opened by a weekly one is null until it has a time)
    const best = (record?.bests ? record.bests[P.level - 1] : P.level === 1 ? record?.best : undefined) ?? undefined;
    const finished = best !== undefined && (record.done ?? 0) > doneBefore;
    const result = {
        name: P.name ?? key, anomaly: key, engineStage: P.engineStage, hours: P.hours, sessions: P.sessions, cps: P.cps,
        comets: P.comets, seed: P.seed, goal, finished, finishedHours: finished ? best / HOUR : null, level: P.level,
        reached: finished ? null : g() !== null ? Number(g()[stat]) : lastReached, marks: passed, ...counts,
    };
    say('END ' + (result.finished ? `finished in ${result.finishedHours.toFixed(1)}h` : `not finished after ${P.days} days, ${stat}=${result.reached}`));
    log('RESULT ' + JSON.stringify(result));
    return result;
}

// Run from the command line
if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const [name = 'anomaly', json = '{}'] = process.argv.slice(2);
    const logFile = new URL(`./${name}.log`, import.meta.url);
    writeFileSync(logFile, '');
    runAnomaly({ name, ...JSON.parse(json) }, (line) => appendFileSync(logFile, line + '\n'));
}
