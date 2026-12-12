// Loads Ore Mining Inc.'s real game rules from src/assets/js/spaceOreMiner.js into Node, for the parity test and the
// balance sims (tools/miner/). It takes the page script's IIFE from its start (CONFIG, the constants, SALT_*) up to
// "// ----- Numbers and words" (the end of the rules, the same as miner.php), runs that in node:vm with a fake
// root whose data-config is the real hbHubMinerConfig() (tools/miner/dumpConfig.php, through Docker), and hands back every
// function and constant declared in it by name. So a new CONFIG key or SALT_* needs nothing here.
//
// Use: import { loadRules } from './rules.mjs'; const R = loadRules(configObject); R.advance(s, to, ...);
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
export const SCRIPT = path.join(here, '..', '..', 'src', 'assets', 'js', 'spaceOreMiner.js');

/** The rules part of the page script, as the body of a function, and the names declared at its top level. */
export function rulesSource() {
    const lines = readFileSync(SCRIPT, 'utf8').split(/\r?\n/);
    const start = lines.findIndex((line) => line.startsWith('(() => {'));
    const end = lines.findIndex((line) => line.trim() === '// ----- Numbers and words');
    if (start < 0 || end < 0) throw new Error('rules.mjs: could not find the rules block in spaceOreMiner.js');
    const body = lines.slice(start + 1, end).join('\n');
    const names = new Set();
    for (const match of body.matchAll(/^ {4}(?:async )?function\*? ?([A-Za-z_$][\w$]*)\s*\(/gm)) names.add(match[1]);
    for (const match of body.matchAll(/^ {4}(?:const|let) ([A-Za-z_$][\w$]*)\s*=/gm)) names.add(match[1]);
    return { body, names: [...names] };
}

/**
 * Runs the rules with config (the parsed hbHubMinerConfig()) and returns {name: value} for all of them. patches: [from,
 * to] text replacements in the rules first (each must match once), for the sims only (never the parity test), and
 * globals: names the patched code can read (e.g. SIM_ORE_RATE).
 */
export function loadRules(config, { patches = [], globals = {} } = {}) {
    let { body, names } = rulesSource();
    for (const [from, to] of patches) {
        if (body.split(from).length !== 2) throw new Error('rules.mjs: the patch must match once: ' + from);
        body = body.replace(from, () => to);
    }
    const root = { dataset: { config: JSON.stringify(config), save: '/save', tab: 'test', icons: '/icons.svg' } };
    const fakeDocument = { querySelector: () => root };
    const code = '(function (document) {\n' + body + '\nreturn {' + names.join(', ') + '};\n})';
    const context = vm.createContext({ console, Math, JSON, Number, Object, Array, String, Set, Map, Infinity, NaN, isFinite, parseInt, parseFloat, Date, structuredClone, ...globals });
    const factory = vm.runInContext(code, context, { filename: 'spaceOreMiner.rules.js' });
    return factory(fakeDocument);
}

/** The real CONFIG, from tools/miner/config.json (made by config.sh). */
export function readConfig() {
    return JSON.parse(readFileSync(path.join(here, 'config.json'), 'utf8'));
}
