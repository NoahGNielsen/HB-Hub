// Loads Unit 01's real rules (src/assets/js/farmRules.js) into Node with the real numbers from farm.php, for the tests and
// sims in tools/farm/. The file has nothing about the page in it, so it's run as it is.
// Use: import { loadRules, readConfig } from './rules.mjs'; const R = loadRules(readConfig());
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const here = (file) => fileURLToPath(new URL(file, import.meta.url));

/** hbHubFarmConfig(), straight from PHP (which has to be installed, see README.md). */
export const readConfig = () => JSON.parse(execFileSync('php', [here('dumpConfig.php')], { encoding: 'utf8' }));

export function loadRules(config) {
    const file = here('../../src/assets/js/farmRules.js');
    vm.runInThisContext(readFileSync(file, 'utf8'), { filename: file });
    return globalThis.hbHubFarmRules(config);
}
