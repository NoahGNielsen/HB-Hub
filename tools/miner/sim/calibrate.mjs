// Calibrates anomaly.mjs's player on a real time and uses it on another Anomaly (December 2026: The Gauntlet's 353 hours
// for August, then Iron Universe's goal). First it searches the hours online a day at which the median time over
// `starts` (the hour UTC the first session starts) of `calibrate` comes to `target` hours, then plays `then` with that
// player for each comet share in `comets`, timing the ore marks, and works out the goal that takes `want` hours (log
// between the marks), without and with The Gauntlet's lower goal. Every point tried and every result goes to
// sim/calibrate-<name>.log as it happens (CLAUDE.md: long runs log live), then RESULT {json}.
//
// Use: node sim/calibrate.mjs name '{"calibrate":{"anomaly":"gauntlet","engineStage":0,"warpAt":[3]},"target":353,
//      "then":{"anomaly":"ironUniverse","engineStage":14},"comets":[1,0.5],"want":225}'
import { appendFileSync, writeFileSync } from 'node:fs';
import { runAnomaly } from './anomaly.mjs';

const [name = 'calibrate', json = '{}'] = process.argv.slice(2);
const P = {
    calibrate: { anomaly: 'gauntlet', engineStage: 0, warpAt: [3] }, target: 353, lo: 0.25, hi: 16, rounds: 12, starts: [8, 14, 20],
    then: { anomaly: 'ironUniverse', engineStage: 14 }, comets: [1, 0.5], want: 225, wantRange: [200, 250], days: 40,
    marks: [1e19, 2e19, 5e19, 1e20, 2e20, 5e20, 1e21, 2e21, 5e21, 1e22, 2e22, 5e22, 1e23, 2e23, 5e23, 1e24, 2e24, 5e24, 1e25, 2e25, 5e25, 1e26],
    ...JSON.parse(json),
};
const logFile = new URL(`./calibrate-${name}.log`, import.meta.url);
writeFileSync(logFile, '');
const log = (line) => appendFileSync(logFile, line + '\n');
const quiet = () => {}; // the single runs' own lines aren't kept, only what they come to
const median = (list) => { const sorted = [...list].sort((a, b) => a - b); return sorted[Math.floor(sorted.length / 2)]; };
log(`CAL ${name} start ${JSON.stringify(P)}`);

// 1. The hours a day that give the target time (fewer hours, longer), searched on a log scale
function timeAt(hours) {
    const times = P.starts.map((startHour) => {
        const result = runAnomaly({ ...P.calibrate, hours, startHour, days: 120, quiet: true }, quiet);
        return result.finished ? result.finishedHours : Infinity;
    });
    const time = median(times);
    log(`CAL ${name} ${P.calibrate.anomaly} at ${hours.toFixed(3)} h a day: ${times.map((t) => t.toFixed(1)).join(', ')} -> median ${time.toFixed(1)} h`);
    return time;
}
let lo = P.lo;
let hi = P.hi;
const atLo = timeAt(lo);
const atHi = timeAt(hi);
let hours;
if (atLo < P.target || atHi > P.target) {
    log(`CAL ${name} CANNOT reach ${P.target} h between ${lo} and ${hi} h a day (${atLo.toFixed(1)} h .. ${atHi.toFixed(1)} h)`);
    log('RESULT ' + JSON.stringify({ name, calibrated: false, atLo, atHi }));
    process.exit(0);
}
for (let round = 0; round < P.rounds; round++) {
    const mid = Math.sqrt(lo * hi);
    if (timeAt(mid) > P.target) lo = mid; else hi = mid;
}
hours = Math.sqrt(lo * hi);
const calibratedTime = timeAt(hours);
log(`CAL ${name} CALIBRATED ${hours.toFixed(3)} h a day -> ${calibratedTime.toFixed(1)} h (target ${P.target})`);

// 2. That player in the other Anomaly, its goal out of the way so the run goes past every mark
const goalKey = `anomalies.${P.then.anomaly}.goal`;
const results = {};
for (const comets of P.comets) {
    const marks = {};
    for (const startHour of P.starts) {
        const result = runAnomaly({ ...P.then, hours, startHour, comets, days: P.days, marks: P.marks, quiet: true, set: { ...(P.then.set ?? {}), [goalKey]: 1e300 } }, quiet);
        for (const [mark, time] of Object.entries(result.marks)) (marks[mark] ??= []).push(time);
        log(`CAL ${name} ${P.then.anomaly} comets ${comets} start ${startHour}: ` + Object.entries(result.marks)
            .filter(([mark]) => P.marks.includes(Number(mark))).map(([mark, time]) => `${Number(mark).toExponential(0)}=${time.toFixed(0)}h`).join(' '));
    }
    // Median time to each mark (Infinity when a start didn't get there)
    const curve = Object.entries(marks).map(([mark, times]) => [Number(mark), median([...times, ...Array(P.starts.length - times.length).fill(Infinity)])])
        .sort((a, b) => a[0] - b[0]);
    const timeFor = (goal) => { // log-linear between the marks around it
        for (let i = 1; i < curve.length; i++) {
            const [m0, t0] = curve[i - 1];
            const [m1, t1] = curve[i];
            if (goal >= m0 && goal <= m1 && Number.isFinite(t1)) return t0 + (t1 - t0) * Math.log(goal / m0) / Math.log(m1 / m0);
        }
        return null;
    };
    // The goal for `want` hours, and the round goals (1, 2, 3 or 5 times a power of ten) in the range
    let goal = null;
    for (let i = 1; i < curve.length && goal === null; i++) {
        const [m0, t0] = curve[i - 1];
        const [m1, t1] = curve[i];
        if (t0 <= P.want && t1 >= P.want && Number.isFinite(t1)) goal = t1 === t0 ? m0 : m0 * (m1 / m0) ** ((P.want - t0) / (t1 - t0));
    }
    const round = [];
    for (let power = 15; power <= 30; power++) {
        for (const step of [1, 2, 3, 5]) {
            const candidate = step * 10 ** power;
            const time = timeFor(candidate);
            if (time !== null && time >= P.wantRange[0] && time <= P.wantRange[1]) {
                round.push({ goal: candidate, hours: Number(time.toFixed(1)), withGauntlet: Number((timeFor(candidate * 0.85) ?? NaN).toFixed(1)) });
            }
        }
    }
    const now = Number(1e21);
    results[comets] = { goalFor: goal, round, currentGoalHours: timeFor(now), currentGoalWithGauntlet: timeFor(now * 0.85) };
    log(`CAL ${name} ${P.then.anomaly} comets ${comets}: ${P.want} h at ${goal === null ? 'none' : goal.toExponential(2)}, `
        + `round goals in ${P.wantRange.join('-')} h: ${JSON.stringify(round)}; 1e21 now takes ${timeFor(now)?.toFixed(1)} h`);
}
log('RESULT ' + JSON.stringify({ name, calibrated: true, hours, calibratedTime, calibrate: P.calibrate, then: P.then, results }));
