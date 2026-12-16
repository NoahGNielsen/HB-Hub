// Loads Unit 01's real rules (src/assets/js/farmRules.js) into Node with the real numbers from farm.php, for the tests and
// sims in tools/farm/. The file has nothing about the page in it, so it's run as it is.
// Use: import { loadRules, loadScene, readConfig } from './rules.mjs'; const R = loadRules(readConfig());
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

/** The real farmScene.js on a canvas that size which draws nothing, to test where things are and that drawing doesn't fail. */
export function loadScene(R, config, width, height) {
    // Every property of the brush is a function that gives itself back (a gradient's addColorStop too)
    const brush = new Proxy(() => brush, { get: (target, name) => (name === Symbol.toPrimitive ? () => '' : brush), set: () => true, apply: () => brush });
    const makeCanvas = () => ({ clientWidth: width, clientHeight: height, width: 0, height: 0, getContext: () => brush });
    globalThis.window ??= globalThis;
    globalThis.document ??= { createElement: makeCanvas };
    globalThis.hbHubEffects ??= { level: 'normal', canvasRatio: () => 1 };
    const file = here('../../src/assets/js/farmScene.js');
    vm.runInThisContext(readFileSync(file, 'utf8'), { filename: file });
    return globalThis.hbHubFarmScene(makeCanvas(), R, config);
}
