// Tunes the Milky Way's drill and tree prices with sim/milky.mjs by local search: from a starting point, every round
// tries each knob times and divided by a step (all at once, in parallel), keeps the best, and halves the step when
// nothing helps. Each point is run for a top player (ore 1e125) and a new one (1e10), 3 hours a day in 2 sessions at 3
// clicks a second, and scored against the targets (Rotary Rig in the first session, Deep Bore on day 1, Plasma Lance on
// days 2-3, the centre in 6-8 weeks for the top player and 1.5-2.5 times that for the new one). Every point tried goes to
// sim/tune-<name>.log as it's done. Use: node sim/tune.mjs name rounds '{"knob": start, ...}'
import { execFile } from 'node:child_process';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { promisify } from 'node:util';

const run = promisify(execFile);
const [name = 'tune', roundsText = '12', startText = '{}'] = process.argv.slice(2);
const logFile = new URL(`./tune-${name}.log`, import.meta.url);
writeFileSync(logFile, '');
const log = (line) => appendFileSync(logFile, line + '\n');
const here = new URL('.', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1');

// The knobs, all >0 and moved in log steps: km scales every drill's km from its value in miner.php
let point = { km: 0.0105, rig: 1700, bore: 16000, lance: 6.7e6, treeCost: 620, treeTier: 5, ...JSON.parse(startText) };
const BASE_KM = { auger: 2e-6, rig: 2e-5, bore: 5e-5, lance: 1.7e-4 };
const round2 = (x) => Number(x.toPrecision(2));
const toSet = (p) => ({
    ...Object.fromEntries(Object.entries(BASE_KM).map(([id, km]) => [`drill.${id}.km`, round2(km * p.km)])),
    'drill.rig.unlock': round2(p.rig), 'drill.bore.unlock': round2(p.bore), 'drill.lance.unlock': round2(p.lance),
    treeCost: round2(p.treeCost), treeTier: Math.max(2, Math.round(p.treeTier)),
});

let runs = 0;
async function simulate(ore, set, days) {
    const file = `tune-${name}-${runs++}`;
    await run(process.execPath, [here + 'milky.mjs', file, JSON.stringify({ ore, days, set })], { maxBuffer: 1e7 });
    const lines = readFileSync(here + file + '.log', 'utf8').split('\n');
    const at = (pattern) => {
        const line = lines.find((l) => l.includes(pattern));
        return line ? Number(line.match(/t=([\d.]+)h/)[1]) : null;
    };
    const end = lines.find((l) => l.includes(' END '));
    return {
        rig: at('unlock rig'), bore: at('unlock bore'), lance: at('unlock lance'),
        centre: end.includes('END centre') ? Number(end.match(/after ([\d.]+)h/)[1]) / 24 : Infinity,
        maxSave: Number(end.match(/most actions in a save (\d+)/)[1]), file,
    };
}

function score(top, low) {
    const want = (value, from, to) => (value === null || value === Infinity ? 6 : value < from ? Math.log(from / value) : value > to ? Math.log(value / to) : 0);
    return want(top.rig, 0.1, 1.5) + want(top.bore, 3, 20) + want(top.lance, 24, 72) + 2 * want(top.centre, 42, 56)
        + want(low.centre / top.centre, 1.5, 2.5);
}

async function evaluate(p) {
    const set = toSet(p);
    const [top, low] = await Promise.all([simulate(125, set, 120), simulate(10, set, 300)]);
    const bad = score(top, low);
    log(`${bad.toFixed(3)} ${JSON.stringify(set)} top=${JSON.stringify(top)} new=${low.centre.toFixed(1)}d`);
    return { p, bad, top, low };
}

let best = await evaluate(point);
let step = 2;
for (let round = 0; round < Number(roundsText) && step > 1.05; round++) {
    const tries = [];
    for (const knob of Object.keys(point)) {
        for (const factor of [step, 1 / step]) tries.push({ ...best.p, [knob]: best.p[knob] * factor });
    }
    const results = await Promise.all(tries.map(evaluate));
    results.sort((a, b) => a.bad - b.bad);
    if (results[0].bad < best.bad - 1e-6) {
        best = results[0];
    } else {
        step = Math.sqrt(step);
    }
    log(`ROUND ${round + 1} step=${step.toFixed(3)} best=${best.bad.toFixed(3)} ${JSON.stringify(toSet(best.p))} top=${JSON.stringify(best.top)} new=${best.low.centre.toFixed(1)}d`);
}
log(`BEST ${best.bad.toFixed(3)} ${JSON.stringify(toSet(best.p))} top=${JSON.stringify(best.top)} new=${best.low.centre.toFixed(1)}d`);
