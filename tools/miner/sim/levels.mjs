// Ore Mining Inc.'s Anomaly level sim (December 2026): how far a real player gets up the Anomaly levels
// (HBHUB_MINER_ANOMALY_LEVEL_GOAL) of the Tier I and II Anomalies, and what that's worth in Engine Parts. It starts from a
// real save (sim/saves/, from anomalySaves.sql, gitignored) and plays each Anomaly level after level with anomaly.mjs's
// player (prestige: Warp Jumps, Big Crunches and the Dark Matter and Antimatter upgrades, as the Tier I and II goals
// count Antimatter), online the whole time, until a level isn't done in `maxHours`. Every level starts from the same
// save, with the levels below it already in its record, so it's the player as they are now, not after hours of it.
//
// Writes a line per level to sim/<name>.log as it goes (CLAUDE.md: long runs log live), and every line of the runs
// themselves to sim/<name>.detail.log:
//   LEVEL <anomaly> <level> <hours> parts=<parts> perHour=<parts an hour, with a minute between runs>
//   WALL <anomaly> ...: the levels done in under a minute (skipped), the last one done and its hours and parts an hour
//   WEEKLY <stack> level <n> <hours> parts=...: the save's week's weekly Anomaly, at the level the game would give it
//   (the highest wall of the Anomalies in it, as if the player had climbed each to its wall), as a stack, or "weekly"
//   in anomalies to play only that
//   SOURCES: the other Engine Part sources for this save (Shifts, ore and Strange Matter donations), and today's
//   repeats of level 1 (the repeat share, with a minute between runs)
//
// Use: ./node.sh sim/levels.mjs <name> '{"who":"top","anomalies":["deadHands"],"maxHours":12,"set":{"anomalyLevelGoal":1000}}'
// who: top (the most Strange Matter earned), mid (the middle one), new (the least, just past Tier I's 250), or a place
// number. anomalies: left out for every Tier I and II one the save has open. set: changes to CONFIG, as in anomaly.mjs.
import { appendFileSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { loadRules, readConfig } from '../rules.mjs';
import { runAnomaly } from './anomaly.mjs';

const HOUR = 3600000;
const BETWEEN_MS = 60000; // between one run and the next: the dialog, the toast, going in again

/** The saves in sim/saves/: phpMyAdmin's JSON export of anomalySaves.sql, or a list of its rows. Strongest first. */
function readSaves() {
    const dir = new URL('./saves/', import.meta.url);
    const rows = [];
    for (const file of readdirSync(dir).filter((name) => name.endsWith('.json'))) {
        const data = JSON.parse(readFileSync(new URL(file, dir), 'utf8'));
        const list = Array.isArray(data) ? data.flatMap((item) => (item?.type === 'table' ? item.data : item?.type ? [] : [item])) : [data];
        for (const row of list) {
            if (row?.saveState) rows.push({ ...row, saveState: typeof row.saveState === 'string' ? JSON.parse(row.saveState) : row.saveState });
        }
    }
    if (rows.length === 0) throw new Error('levels.mjs: no saves in sim/saves/ (anomalySaves.sql)');
    return rows.sort((a, b) => Number(b.saveState.strangeEarned) - Number(a.saveState.strangeEarned));
}

const [name = 'levels', json = '{}'] = process.argv.slice(2);
const P = { who: 'top', anomalies: null, maxHours: 12, cps: 3, comets: 1, step: 5, decide: 30, set: {}, ...JSON.parse(json) };
const logFile = new URL(`./${name}.log`, import.meta.url);
const detailFile = new URL(`./${name}.detail.log`, import.meta.url);
writeFileSync(logFile, '');
writeFileSync(detailFile, '');
const log = (line) => appendFileSync(logFile, line + '\n');
const detail = (line) => appendFileSync(detailFile, line + '\n');

const config = readConfig();
for (const [key, value] of Object.entries(P.set)) { // the same as anomaly.mjs does, for the numbers worked out here
    const parts = key.split('.');
    let node = config;
    for (const part of parts.slice(0, -1)) node = node[part];
    node[parts.at(-1)] = value;
}
const R = loadRules(config);
const saves = readSaves();
const pick = typeof P.who === 'number' ? saves[P.who - 1]
    : P.who === 'top' ? saves[0] : P.who === 'new' ? saves[saves.length - 1] : saves[Math.floor(saves.length / 2)];
const save = pick.saveState;
const engine = R.engineEffects(save);
log(`START ${name} ${JSON.stringify({ ...P })} save: strangeEarned=${save.strangeEarned} skills=${save.skills.length} `
    + `engineStage=${save.engineStage} anomalies=${Object.keys(save.anomalies).length} of ${saves.length} saves`);

// The other sources, for this save: the day's Shifts (none hard, and one hard), ore donations a day, and Strange Matter
// earned an hour over the account's life at engineStrangePart a part
const shiftDay = config.shiftCount * config.shiftParts + config.shiftBonus;
const shiftDayHard = (config.shiftCount - 1) * config.shiftParts + config.shiftPartsHard + config.shiftBonus;
const oreDay = config.engineOreParts + (engine.oreParts ?? 0);
const lifeHours = Math.max(1, (save.tick - save.started) / HOUR);
const strangeHour = save.strangeEarned / lifeHours / config.engineStrangePart;
log(`SOURCES shifts=${shiftDay}-${shiftDayHard}/day ore=${oreDay}/day strange=${strangeHour.toFixed(1)}/h `
    + `(${save.strangeEarned} Strange Matter over ${(lifeHours / 24).toFixed(0)} days) anomalyParts×${engine.anomalyParts}`);

const ids = (P.anomalies ?? Object.keys(config.anomalies).filter((id) => R.anomalyHasLevels([id]) && R.anomalyTierOpen(save, config.anomalies[id].tier)))
    .filter((id) => id !== 'weekly');
const walls = {}; // anomaly => the last level done
for (const id of ids) {
    let skipped = 0;
    let wall = null;
    let firstHours = null;
    for (let level = 1; level <= config.anomalyLevelMax; level++) {
        // The save with this level open: the levels below it finished (a second each, so their times don't matter)
        const start = structuredClone(save);
        delete start.anomalies[id];
        if (level > 1) start.anomalies[id] = { done: level - 1, best: 1000, engine: R.engineNumber(save), level: level - 1, bests: Array(level - 1).fill(1000) };
        const result = runAnomaly({
            name: `${name} ${id} L${level}`, start, mods: [id], level, prestige: true, hours: 24, sessions: 1,
            days: Math.ceil(P.maxHours / 24) + 1, maxHours: P.maxHours, cps: P.cps, comets: P.comets, step: P.step,
            decide: P.decide, set: P.set, quiet: true,
        }, detail);
        if (!result.finished) {
            log(`LEVEL ${id} ${level} not done in ${P.maxHours}h (${result.reached?.toExponential(3)} of ${result.goal.toExponential(3)})`);
            break;
        }
        const parts = R.anomalyParts(save, [id], false, level);
        const perHour = parts / ((result.finishedHours * HOUR + BETWEEN_MS) / HOUR);
        log(`LEVEL ${id} ${level} ${result.finishedHours.toFixed(3)}h parts=${parts} perHour=${perHour.toFixed(1)}`);
        if (level === 1) firstHours = result.finishedHours;
        if (result.finishedHours * HOUR < 60000) skipped++;
        wall = { level, hours: result.finishedHours, parts, perHour };
    }
    walls[id] = wall?.level ?? 0;
    const repeat = firstHours === null ? null
        : Math.floor(R.anomalyParts(save, [id], false) * config.anomalyRepeat) / ((firstHours * HOUR + BETWEEN_MS) / HOUR);
    log(`WALL ${id} skipped=${skipped} ` + (wall ? `last=${wall.level} hours=${wall.hours.toFixed(2)} parts=${wall.parts} perHour=${wall.perHour.toFixed(1)}` : 'none')
        + (repeat !== null ? ` todayRepeatPerHour=${repeat.toFixed(1)}` : ''));
}
// The weekly Anomaly of the save's week at the level the game gives it: the highest level finished of the Anomalies in
// it, here each one's wall (P.walls can give them, for a run of the weekly alone)
const weekly = R.weeklyMods(R.weekOf(save.tick));
if ((P.anomalies === null || P.anomalies.includes('weekly')) && weekly.every((id) => R.anomalyTierOpen(save, config.anomalies[id].tier))) {
    const known = { ...walls, ...(P.walls ?? {}) };
    const top = weekly.reduce((best, id) => ((known[id] ?? 0) > (known[best] ?? 0) ? id : best), weekly[0]);
    const level = Math.max(1, known[top] ?? 0);
    const start = structuredClone(save);
    delete start.anomalies[weekly.join('+')]; // its old record has level 1's time only, from before levels
    if (level > 1) start.anomalies[top] = { done: level, best: 1000, engine: R.engineNumber(save), level, bests: Array(level).fill(1000) };
    const result = runAnomaly({
        name: `${name} weekly L${level}`, start, mods: weekly, level, prestige: true, hours: 24, sessions: 1,
        days: Math.ceil(P.maxHours / 24) + 1, maxHours: P.maxHours, cps: P.cps, comets: P.comets, step: P.step,
        decide: P.decide, set: P.set, quiet: true,
    }, detail);
    const parts = R.anomalyParts(save, weekly, true, level);
    log(`WEEKLY ${weekly.join('+')} level ${level} ` + (result.finished
        ? `${result.finishedHours.toFixed(3)}h parts=${parts} perHour=${(parts / ((result.finishedHours * HOUR + BETWEEN_MS) / HOUR)).toFixed(1)}`
        : `not done in ${P.maxHours}h (${result.reached?.toExponential(3)} of ${result.goal.toExponential(3)}) parts=${parts}`));
}
log('END');
