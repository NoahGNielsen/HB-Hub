// Searches the Milky Way's drill and tree prices with sim/milky.mjs: each candidate is run for a top player (ore 1e125)
// and a new one (1e10), both 3 hours a day in 2 sessions at 3 clicks a second, and scored against the targets (Rotary
// Rig unlocked in the first hour, Deep Bore on day 1, Plasma Lance on days 2-3, the centre in 6-8 weeks for the top
// player and no more than 2.5 times that for the new one). Every candidate's result goes to sim/search-<name>.log as
// it's done. Use: node sim/search.mjs name count [seed]
import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';

const [name = 'search', count = '40', seedText = '7'] = process.argv.slice(2);
const logFile = new URL(`./search-${name}.log`, import.meta.url);
writeFileSync(logFile, '');
let seed = Number(seedText);
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pick = (low, high) => low * (high / low) ** rnd(); // log-uniform
const round2 = (x) => Number(x.toPrecision(2));

function run(tag, ore, set, days) {
    const file = `run-${name}-${tag}`;
    execFileSync(process.execPath, [new URL('./milky.mjs', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1'), file,
        JSON.stringify({ ore, days, set })], { stdio: 'ignore' });
    const lines = readFileSync(new URL(`./${file}.log`, import.meta.url), 'utf8').split('\n');
    const at = (pattern) => {
        const line = lines.find((l) => l.includes(pattern));
        return line ? Number(line.match(/t=([\d.]+)h/)[1]) : null;
    };
    const end = lines.find((l) => l.includes(' END '));
    const centre = end.includes('END centre') ? Number(end.match(/after ([\d.]+)h/)[1]) / 24 : Infinity;
    const nodes = lines.filter((l) => l.includes(' node ')).length;
    return { rig: at('unlock rig'), bore: at('unlock bore'), lance: at('unlock lance'), centre, nodes, maxSave: Number(end.match(/most actions in a save (\d+)/)[1]) };
}

// The hours of the game's clock (3 h a day online): day d starts at (d - 1) * 24
const score = (top, low) => {
    let bad = 0;
    const want = (value, from, to) => { if (value === null || value === Infinity) return 9; return value < from ? Math.log(from / value) : value > to ? Math.log(value / to) : 0; };
    bad += want(top.rig, 0.15, 1);
    bad += want(top.bore, 3, 20);
    bad += want(top.lance, 24, 72);
    bad += 2 * want(top.centre, 42, 56);
    bad += want(low.centre / top.centre, 1.5, 2.5);
    return bad;
};

const candidates = [];
for (let i = 0; i < Number(count); i++) {
    const km = pick(0.003, 0.3);
    const set = {
        'drill.auger.km': round2(2e-6 * km), 'drill.rig.km': round2(2e-5 * km), 'drill.bore.km': round2(5e-5 * km), 'drill.lance.km': round2(1.7e-4 * km),
        'drill.rig.unlock': round2(pick(500, 20000)), 'drill.bore.unlock': round2(pick(1e4, 5e6)), 'drill.lance.unlock': round2(pick(1e5, 2e8)),
        treeCost: round2(pick(300, 3e5)), treeTier: Math.round(pick(4, 30)),
    };
    const top = run('top', 125, set, 150);
    const low = top.centre < 150 ? run('new', 10, set, 400) : { centre: Infinity };
    const bad = score(top, low);
    candidates.push({ bad, set, top, low });
    appendFileSync(logFile, `${bad.toFixed(3)} ${JSON.stringify(set)} top=${JSON.stringify(top)} new centre=${low.centre}\n`);
}
candidates.sort((a, b) => a.bad - b.bad);
appendFileSync(logFile, 'BEST\n' + candidates.slice(0, 5).map((c) => `${c.bad.toFixed(3)} ${JSON.stringify(c.set)} top=${JSON.stringify(c.top)} new centre=${c.low.centre}`).join('\n') + '\n');
