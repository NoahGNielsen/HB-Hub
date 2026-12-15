// The JS half of Ore Mining Inc.'s parity test (tools/miner/parity.sh). Reads what parity.php printed (each fixture's
// saves, with the game each started from as hbHubMinerNormalize() made it), plays every save again from that start
// through the page's own rules (spaceOreMiner.js, loaded by rules.mjs) with a copy of hbHubMinerReplay()'s loop, and
// compares the end game with PHP's exactly: every number must be the same double. Prints the differences and exits 1
// on any. Use: node parity.mjs php-output.json
import { readFileSync } from 'node:fs';
import { loadRules, readConfig } from './rules.mjs';

const R = loadRules(readConfig());
const MAX_ACTIONS = R.CONFIG.maxActions ?? 2000;
const ONLINE_MS = R.CONFIG.onlineMs ?? 90000;
const CLICKS_PER_SECOND = R.CONFIG.clicksPerSecond;

/** hbHubMinerReplay() without recovered actions, on the page's rules (R). given: null, or a list the gifts go in ('give'). */
function replay(R, s, actions, now, given = null) {
    const since = Math.min(R.gameOf(s).tick, now);
    const fullUntil = since + ONLINE_MS;
    let clicksLeft = Math.floor((now - since) / 1000 * CLICKS_PER_SECOND) + CLICKS_PER_SECOND;
    let offlineOre = 0;
    for (let action of actions.slice(0, MAX_ACTIONS)) {
        if (!action || typeof action !== 'object') continue;
        action = { ...action };
        if (action.type === 'click' || action.type === 'dig') {
            action.count = Math.min(Math.trunc(Number(action.count ?? 0)), clicksLeft);
            clicksLeft -= Math.max(0, action.count);
        }
        const at = Number.isFinite(Number(action.at)) ? Math.trunc(Number(action.at)) : now;
        offlineOre += R.advanceGame(s, Math.max(R.gameOf(s).tick, Math.min(at, now)), fullUntil, given);
        if (action.type === 'shard' && R.gameOf(s).tick > fullUntil) continue;
        if (R.apply(s, action, given)) R.checkAchievements(s);
    }
    offlineOre += R.advanceGame(s, now, fullUntil, given);
    R.checkAchievements(s);
    return offlineOre;
}

/** Where a and b differ (PHP's empty array and JS's empty object count as the same), as "path: php vs js" lines. */
function diff(a, b, path, out) {
    const empty = (v) => v && typeof v === 'object' && Object.keys(v).length === 0;
    if (empty(a) && empty(b)) return out;
    if (typeof a === 'number' && typeof b === 'number') {
        if (!Object.is(a, b) && !(a === 0 && b === 0)) out.push(`${path}: ${a} vs ${b}`);
        return out;
    }
    if (a && b && typeof a === 'object' && typeof b === 'object') {
        for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) diff(a[key], b[key], `${path}.${key}`, out);
        return out;
    }
    if (a !== b) out.push(`${path}: ${JSON.stringify(a)} vs ${JSON.stringify(b)}`);
    return out;
}

// What some fixtures must end in, on top of PHP and JS agreeing: fixture => [a check per save, giving the lines wrong]
let marsAtStorm = 0; // Mars's depth as the storm in the mars fixture starts, and once Dust Shield is up
let marsShielded = 0;
// The borehole bonus's counts, and the optional extra from the holes past the caps: the geometric series' sum, under
// its most (CONFIG.boreholeSoft), whatever the number of holes
function holeBonusProblems(bonus, counted, extra) {
    const { boreholeSoft: most, boreholeSoftRatio: ratio } = R.CONFIG;
    const sum = most * (1 - ratio ** extra);
    return [
        ...(bonus.counted === counted ? [] : [`${bonus.counted} boreholes counted, not ${counted}`]),
        ...(bonus.extra === extra ? [] : [`${bonus.extra} boreholes past the caps, not ${extra}`]),
        ...(Math.abs(bonus.soft - sum) < 1e-12 ? [] : [`the optional bonus is ${bonus.soft}, not ${sum}`]),
        ...(R.boreholeBonus({ milkyWay: { planets: { earth: { boreholes: 1e6 } } } }).soft < most ? [] : ['a million holes past the cap reach the most']),
    ];
}

const EXPECT = {
    overflow: [0, 1, 2, 3].map(() => (end, rules) => { // the production chain's guard (makeFixtures.mjs)
        const problems = [];
        const rate = rules.rate(end, Infinity);
        if (rate !== Number.MAX_VALUE) problems.push(`the rate is ${rate}, not the biggest float`);
        if (rules.production(end, rules.rateParts(end)) !== Number.MAX_VALUE) problems.push('production is not the biggest float');
        const odd = [];
        const walk = (value, at) => {
            if (typeof value === 'number' && !Number.isFinite(value)) odd.push(at);
            else if (value && typeof value === 'object') for (const [key, inner] of Object.entries(value)) walk(inner, at + '.' + key);
        };
        walk(end, 'save');
        if (odd.length) problems.push('not finite: ' + odd.join(', '));
        if (end.allOre !== Number.MAX_VALUE) problems.push(`allOre is ${end.allOre}, not the biggest float`);
        const empty = Object.entries(rules.buildingRates(end)).filter(([id]) => end.buildings[id] === 0);
        if (empty.some(([, value]) => value !== 0)) problems.push('a building owned 0 times mines something');
        return problems;
    }),
    softcap: [ // Strange Matter's softcap (makeFixtures.mjs): the multiplier around the cap, and the save stays finite
        (end, rules) => {
            const cap = rules.CONFIG.strangeSoftcap;
            const at = (strangeEarned, cleared = []) => rules.strangeMultiplier({ strangeEarned, cleared });
            const top = rules.powInt(rules.CONFIG.strangeBase, cap);
            const problems = [];
            if (at(cap - 1000) !== rules.powInt(rules.CONFIG.strangeBase, cap - 1000)) problems.push('below the cap it is not base^Strange Matter');
            if (at(cap) !== top) problems.push(`at the cap ${at(cap)}, not ${top}`);
            if (at(2 * cap) !== top * 2) problems.push(`at twice the cap ${at(2 * cap)}, not ${top * 2}`);
            if (at(4 * cap) !== top * 4) problems.push(`at four times the cap ${at(4 * cap)}, not ${top * 4}`);
            if (!(at(cap + 1) > top && at(cap + 1) < at(cap + 2))) problems.push('it does not keep growing past the cap');
            if (at(2 * cap, ['ironUniverse', 'tier3']) !== rules.powInt(rules.strangeBase({ cleared: ['ironUniverse', 'tier3'] }), cap) * 2) problems.push('the cleared bases are not used past the cap');
            if (at(3) !== 4) problems.push(`3 Strange Matter gives ${at(3)}, not 1 + 3`);
            for (const key of ['ore', 'runOre', 'universeOre', 'allOre']) {
                if (!Number.isFinite(end[key]) || end[key] >= Number.MAX_VALUE) problems.push(`${key} is ${end[key]}`);
            }
            return problems;
        },
    ],
    bounce: [ // the first Big Bounce (makeFixtures.mjs)
        (end) => {
            const problems = [];
            const want = { bounces: 1, bouncePoints: 10 + 20, // + (7000 - 5000) / 100 for the Strange Matter above the softcap
                bounceBest: 0, strangeEarned: 700, darkEarned: 0 };
            for (const [key, value] of Object.entries(want)) if (end[key] !== value) problems.push(`${key} is ${end[key]}, not ${value}`);
            const tree = ['strangeMemory', 'muscleMemory', 'autoRip', 'cometSeason', 'headStartPlus'];
            if (JSON.stringify(end.bounceTree) !== JSON.stringify(tree)) problems.push(`the tree is ${JSON.stringify(end.bounceTree)}`);
            if (end.skills.length !== 6) problems.push('the skills were not kept (Muscle Memory)');
            if (end.darkUpgrades.length || end.antiUpgrades.length) problems.push('Dark Matter or Antimatter upgrades were kept without the nodes');
            if (end.runOre >= 1e130) problems.push('the run did not start over');
            return problems;
        },
    ],
    bounceLater: [ // the third Big Bounce, with most of the tree
        (end, rules) => {
            const problems = [];
            // A bounce a few seconds past 10 days: floor(100 x 14 / 10.00...) = 139 points, x1.5 = 208, then 190 spent
            const want = { bounces: 3, bouncePoints: 30 + 208 + 25 - 120 - 70, // 25: (9000 - 6500) / 100 above the softcap (Wider Cap)
                strangeEarned: 900, strange: 900 };
            for (const [key, value] of Object.entries(want)) if (end[key] !== value) problems.push(`${key} is ${end[key]}, not ${value}`);
            if (!(end.bounceBest > 10 * 86400000 && end.bounceBest < 10 * 86400000 + 60000)) problems.push(`the best time is ${end.bounceBest}`);
            if (end.darkUpgrades.length !== 4 || end.antiUpgrades.length !== 3) problems.push('Dark Memory or Anti Memory did not keep the upgrades');
            if (rules.strangeSoftcap(end) !== rules.CONFIG.strangeSoftcap + 750 * 3) problems.push(`the softcap is ${rules.strangeSoftcap(end)}`);
            if (rules.bounceBonus(end) !== rules.powInt(rules.CONFIG.bounceBonus, 3)) problems.push(`the bonus is ${rules.bounceBonus(end)}`);
            if (rules.bounceKnowledge(end) !== 2 * 6 * rules.CONFIG.bounceKnowledge) problems.push(`Archivist's knowledge is ${rules.bounceKnowledge(end)}`);
            if (!(rules.milkyStat(end, 'knowledge') >= rules.bounceKnowledge(end))) problems.push('the lumps are not in Human Knowledge');
            if (!end.bounceTree.includes('echoes') || !end.bounceTree.includes('autoBuyer')) problems.push('the nodes bought are missing');
            return problems;
        },
    ],
    bounceKeep: [ // Dark Memory and Anti Memory through a Big Crunch and a Big Rip
        (end) => {
            const problems = [];
            if (!(end.crunches > 400) || !(end.rips > 30)) problems.push(`no crunch or rip was made (${end.crunches}, ${end.rips})`);
            if (end.darkUpgrades.length !== 4 || end.antiUpgrades.length !== 3) problems.push('the upgrades were not kept');
            return problems;
        },
    ],
    bounceCap: [ // 7 bounces: the bonus stops at 5, the softcap keeps going
        (end, rules) => {
            const problems = [];
            if (rules.bounceBonus(end) !== rules.powInt(rules.CONFIG.bounceBonus, rules.CONFIG.bounceBonusMax)) problems.push(`the bonus is ${rules.bounceBonus(end)}`);
            if (rules.strangeSoftcap(end) !== rules.CONFIG.strangeSoftcap + 500 * 7) problems.push(`the softcap is ${rules.strangeSoftcap(end)}`);
            return problems;
        },
    ],
    bounceAnomaly: [ // an Anomaly with bounces and nodes in the save: none of it counts in there
        (end, rules) => {
            const problems = [];
            const game = end.anomaly?.state;
            if (!game) return ['the Anomaly did not start'];
            if (rules.bounces(game) !== 0 || rules.bounceBonus(game) !== 1 || rules.bounceNode(game, 'darkMemory')) problems.push('the bounces count in the Anomaly');
            if (rules.strangeSoftcap(game) !== rules.CONFIG.strangeSoftcap) problems.push('the softcap is raised in the Anomaly');
            if (game.darkUpgrades.length || game.antiUpgrades.length) problems.push('Dark Memory or Anti Memory kept upgrades in the Anomaly');
            if (end.bounces !== 3 || end.bouncePoints !== 200) problems.push('a bounce or a node was bought in the Anomaly');
            return problems;
        },
    ],
    bounceGoalSecond: [ // 5e120 mined: the second bounce's goal is 1e120, so it bounces
        (end) => (end.bounces === 2 ? [] : [`bounces is ${end.bounces}, not 2`]),
    ],
    bounceGoalThird: [ // the third needs 1e130, so the same 5e120 doesn't
        (end) => (end.bounces === 2 ? [] : [`bounces is ${end.bounces}, not 2 (bounced short of 1e130)`]),
    ],
    deepMemory: [ // three levels (225 of 300), then a bounce a few seconds past 10 days (139 points) keeping 13 % of 9000, in one save
        (end) => {
            const want = { bounceDeep: 3, bouncePoints: 75 + 139 + 30, // 30: (9000 - 6000) / 100 above the softcap
                bounces: 3, strangeEarned: 1170 };
            return Object.entries(want).filter(([key, value]) => end[key] !== value).map(([key, value]) => `${key} is ${end[key]}, not ${value}`);
        },
    ],
    deepMax: [ // 45 comes back as 40, and no 41st
        (end) => (end.bounceDeep === 40 && end.bouncePoints === 5000 ? [] : [`bounceDeep ${end.bounceDeep}, points ${end.bouncePoints}`]),
    ],
    deepLocked: [ // no levels without Strange Memory
        (end) => ((end.bounceDeep ?? 0) === 0 && end.bouncePoints === 5000 ? [] : [`bounceDeep ${end.bounceDeep}, points ${end.bouncePoints}`]),
    ],
    bounceExcess: [ // a first bounce with 23,743 Strange Matter earned: 100 + 187 for the 18,743 above the softcap of 5,000
        (end, rules) => (end.bounces === 1 && end.bouncePoints === 287 && end.strangeEarned === 2374 ? []
            : [`bounces ${end.bounces}, points ${end.bouncePoints}, Strange Matter ${end.strangeEarned}`]),
    ],
    bounceExcessUnder: [ // 6,400 under the softcap of 6,500 (two bounces and two Echoes): 9 days, so 155 points and none more
        (end) => (end.bounces === 3 && end.bouncePoints === 155 ? [] : [`bounces ${end.bounces}, points ${end.bouncePoints}`]),
    ],
    echoSilence: [ // no Dark Matter or Antimatter upgrades in Echo of Silence
        (end) => {
            const game = end.anomaly?.state;
            if (!game) return ['not in Echo of Silence any more'];
            return game.darkUpgrades.length || game.antiUpgrades.length ? ['an upgrade was bought in Echo of Silence'] : [];
        },
    ],
    echoFinish: [ // finished: 100 Bounce Points, cleared, the softcap +250 each, then Echo of Ages
        (end, rules) => {
            const problems = [];
            if (end.bouncePoints !== 105) problems.push(`bouncePoints is ${end.bouncePoints}, not 105`);
            for (const id of ['echoHands', 'echoSilence']) if (!end.cleared.includes(id)) problems.push(`${id} not in cleared`);
            if (rules.strangeSoftcap(end) !== 6000) problems.push(`the softcap is ${rules.strangeSoftcap(end)}, not 6000`);
            return problems;
        },
        (end) => (end.anomaly?.mods?.[0] === 'echoAges' ? [] : ['Echo of Ages did not start']), // the second save
    ],
    echoAges: [ // 30 hours into Echo of Ages: production at (1 + 99 x 30 / 168) / 100
        (end, rules) => (rules.slowEcho(end.anomaly.state) === (1 + 99 * 30 / 168) / 100 ? [] : [`Slow Echo gives ${rules.slowEcho(end.anomaly.state)}`]),
    ],
    echoAgesLate: [ // past 7 days: all of it
        (end, rules) => (rules.slowEcho(end.anomaly.state) === 1 ? [] : [`Slow Echo gives ${rules.slowEcho(end.anomaly.state)}`]),
    ],
    echoHands: [ // a Warp Jump (4) and a Big Crunch (back to 0), with buildings bought on the way
        (end) => {
            const game = end.anomaly?.state;
            if (!game) return ['not in Echo of Hands any more'];
            const problems = [];
            if (game.echoWarps !== 0) problems.push(`echoWarps is ${game.echoWarps}, not 0 after the Big Crunch`);
            if (game.crunches < 1) problems.push('the Big Crunch was not made');
            return problems;
        },
    ],
    echoLocked: [ // without the Echoes node it can't start
        (end) => (end.anomaly === null ? [] : ['an Echo started without the node']),
    ],
    bounceSkin: [ // the Bounced skin, after a bounce
        (end) => (end.skin === 'bounced' ? [] : [`the skin is ${end.skin}, not bounced`]),
    ],
    bounceSkinLocked: [ // and not before one
        (end) => (end.skin === null ? [] : [`the skin is ${end.skin} without a bounce`]),
    ],
    bounceAutoBuyer: [ // Auto Buyer: Auto Buy's 10, 10 and 100 without the upgrade or Bulk Buying
        (end) => (end.buildings[Object.keys(end.buildings)[0]] === 120 ? [] : [`bought ${end.buildings[Object.keys(end.buildings)[0]]}, not 120`]),
    ],
    bounceNoAutoBuyer: [ // and without the node, none of them
        (end) => (end.buildings[Object.keys(end.buildings)[0]] === 0 ? [] : [`bought ${end.buildings[Object.keys(end.buildings)[0]]} without Auto Buyer`]),
    ],
    levelsPay: [ // the parts each finish gives (makeFixtures.mjs): source 4 rows only, in order
        (end, rules, given) => {
            const weekly = rules.weeklyMods(rules.weekOf(end.tick)).join('+');
            const rows = given.filter((gift) => gift[0] === rules.CONFIG.sourceAnomaly).map((gift) => [gift[2], gift[1], gift[5]]);
            const want = [['inflation', 6, 1], ['bareMetal', 25, 1], ['inflation+bareMetal', 18, 1],
                [weekly, rules.anomalyParts(end, weekly.split('+'), true, 3), 3]];
            const problems = JSON.stringify(rows) === JSON.stringify(want) ? [] : [`gave ${JSON.stringify(rows)}, not ${JSON.stringify(want)}`];
            if (!(end.anomalies.inflation.best < 3600000)) problems.push('a best 5% faster was not kept as the best time');
            const stack = end.anomalies['inflation+bareMetal'];
            if (stack.level !== 3 || stack.bests[1] !== null || !(stack.bests[0] > 0)) problems.push(`Inflation + Bare Metal ${JSON.stringify(stack)}`);
            const week = end.anomalies[weekly];
            if (week?.level !== 3 || week.bests[0] !== null || week.bests[1] !== null) problems.push(`the weekly's record ${JSON.stringify(week)}`);
            return problems;
        },
    ],
    levels: [ // Anomaly levels (makeFixtures.mjs): what each save must end in
        (end, rules) => {
            const weekly = rules.weeklyMods(rules.weekOf(end.tick)).join('+');
            const problems = [];
            const darkSky = end.anomalies.darkSky;
            if (darkSky?.level !== 4 || darkSky.bests.length !== 4 || darkSky.bests[0] !== 3600000) problems.push(`Dark Sky's record ${JSON.stringify(darkSky)}, not level 4`);
            if (end.anomalies['darkSky+inflation']?.level !== 1) problems.push('an old record is not level 1');
            const stack = end.anomalies[weekly];
            if (stack?.level !== 3 || stack.bests[0] !== null || stack.bests[1] !== null || !(stack.bests[2] > 0)) problems.push(`the weekly's record ${JSON.stringify(stack)}, not level 3 with 1 and 2 opened without a time`);
            if (end.weeklies !== 1) problems.push(`${end.weeklies} weeklies`);
            if (end.saved.darkSky?.level !== 5 || end.saved.darkSky.goal !== rules.anomalyGoal(['darkSky'], [], 5)) problems.push('Dark Sky level 5 was not started and saved at 1e12 times the goal');
            if (end.anomaly?.mods.join('+') !== weekly || end.anomaly.level !== 3) problems.push(`the weekly was started at level ${end.anomaly?.level}, not 3 (one below the lowest of its Anomalies)`);
            if (rules.anomalyGoal(['darkSky'], [], 3) !== 3e18 * 1000 * 1000) problems.push('level 3\'s goal is not 1e6 times level 1\'s');
            if (rules.anomalyParts(end, ['darkSky'], false, 3) !== Math.floor(25 * 1.5)) problems.push(`level 3 gives ${rules.anomalyParts(end, ['darkSky'], false, 3)} parts, not 37`);
            if (rules.anomalyParts(end, ['darkSky'], false) !== 25) problems.push('level 1 does not give the tier\'s parts');
            if (rules.anomalyLevelOpen(end, ['nakedSingularity']) !== 1) problems.push('Tier III has levels');
            return problems;
        },
        (end) => (end.anomaly?.mods.join() === 'darkSky' && end.anomaly.level === 5 && !end.saved.darkSky
            ? [] : [`in ${end.anomaly?.mods.join('+')} at level ${end.anomaly?.level}, not Dark Sky's level 5 carried on`]),
    ],
    holesEverywhere: [ // the Moon's second hole finished (25 in all), then new ones open on the Moon and Mars
        (end, rules) => [
            ...(end.milkyWay.planets.moon.boreholes === 2 ? [] : [`the Moon has ${end.milkyWay.planets.moon.boreholes} boreholes, not 2`]),
            ...(end.milkyWay.planets.mars.boreholes === 1 ? [] : [`Mars has ${end.milkyWay.planets.mars.boreholes} boreholes, not 1`]),
            ...(end.milkyWay.planets.moon.hole > 0 ? [] : ['no new hole dug on the Moon']),
            ...(end.milkyWay.planets.mars.hole !== null ? [] : ['no new hole on Mars']),
            ...(end.achievements.includes('boreholes25') ? [] : ['no Hollow Earth at 25 holes on three planets']),
            ...holeBonusProblems(rules.boreholeBonus(end), 5 + 2 + 1, 17), // Earth's 22 holes: 5 count, 17 past its cap
        ],
        () => [],
        (end) => (end.milkyWay.planets.mars.hole > 0 ? [] : ['Mars\'s drills did not dig its new hole away']),
    ],
    newPlanet: [ // a planet only in the test's data reaches its centre and digs a borehole, with no code for it
        (end, rules) => [
            ...(end.milkyWay.planets.testia?.boreholes === 1 ? [] : [`Testia has ${end.milkyWay.planets.testia?.boreholes} boreholes, not 1`]),
            ...(end.milkyWay.planets.testia?.hole > 0 ? [] : ['no borehole dug on Testia']),
            ...(rules.boreholeCap('testia') === rules.CONFIG.boreholeCap ? [] : ['Testia, with no boreholeCap, does not get the default cap']),
        ],
        () => [],
        (end) => (end.milkyWay.planets.testia?.hole > 0.01 ? [] : ['Testia\'s drill did not dig its hole while away']),
    ],
    moonOpen: [ // Earth's centre in the first save: Core Sample's Human Knowledge opens the Moon (Knowledge Level 9)
        (end) => (end.achievements?.includes('openMoon') ? [] : ['the Moon did not open at Earth\'s centre']),
    ],
    knowledge: [ // Human Knowledge passes 1,000,000 in the first save: Knowledge Level 6 and its achievement
        (end) => (end.achievements?.includes('knowledgeLevel6') ? [] : ['Knowledge Level 6 was not reached in the first save']),
    ],
    boreholes: [ // the old save at the centre counts 1, and its new hole is open and dug into
        (end) => {
            const earth = end.milkyWay.planets.earth;
            return earth.boreholes === 1 && earth.hole > 0 && earth.depth === 6371 && end.achievements.includes('boreholes1')
                ? [] : [`boreholes ${earth.boreholes}, hole ${earth.hole}`];
        },
        (end) => (end.skin === 'earth' ? [] : [`Blue Marble couldn't be put on during a borehole (skin ${end.skin})`]),
    ],
    boreholeEnd: [ // the fifth hole is finished in the first save (Swiss Cheese), and the borehole action opens a sixth
        (end) => {
            const earth = end.milkyWay.planets.earth;
            return earth.boreholes === 5 && earth.hole !== null && end.achievements.includes('boreholes3')
                ? [] : [`boreholes ${earth.boreholes}, hole ${earth.hole}`];
        },
    ],
    moonStart: [ // the electron raised past Earth's 5 levels, the Moon put in the save by its first click, no Mars, a Scoop
        (end) => {
            const moon = end.milkyWay.planets.moon;
            const problems = [];
            if (end.milkyWay.electrons.earthDig !== 6) problems.push(`Digging Electron at ${end.milkyWay.electrons.earthDig}, not 6 (the open Moon's levels)`);
            if (!moon || moon.clicks !== 29 * 5 || moon.depth <= 0) problems.push(`the Moon ${JSON.stringify(moon && { clicks: moon.clicks, depth: moon.depth })}`);
            if (Object.keys(end.milkyWay.planets).join() !== 'earth,moon') problems.push('planets ' + Object.keys(end.milkyWay.planets).join());
            if (moon?.drills.scoop !== 1 || !end.achievements.includes('moonDrill')) problems.push(`Scoops ${moon?.drills.scoop}`);
            return problems;
        },
        (end) => (end.milkyWay.planets.moon.drills.scoop === 2 ? [] : [`Scoops ${end.milkyWay.planets.moon.drills.scoop} after the second save`]),
    ],
    moon: [ // Leap through the crust's bottom (once), the node, electron and level, the Core Tube Rig
        (end) => {
            const moon = end.milkyWay.planets.moon;
            const problems = [];
            if (!(moon.depth > 41.5) || !end.achievements.includes('moonMantle') || !end.achievements.includes('moonLeap')) {
                problems.push(`Leap: depth ${moon.depth}, achievements ${end.achievements.filter((id) => id.startsWith('moon')).join()}`);
            }
            if (moon.depth > 44) problems.push(`depth ${moon.depth}: the second Leap wasn't stopped by its cooldown`);
            if (!moon.tree.rover.includes('speed1')) problems.push('no Sharper Bits on the Rover');
            if (end.milkyWay.electrons.moonDig !== 1) problems.push(`Lunar Electron at ${end.milkyWay.electrons.moonDig}`);
            if (moon.drills.coreTube !== 1) problems.push(`Core Tube Rigs ${moon.drills.coreTube}`);
            return problems;
        },
        (end) => (end.milkyWay.planets.earth.clicks > 0 ? [] : ['no clicks on Earth in the second save']),
        (end) => (end.milkyWay.planets.earth.hole > 120 ? [] : [`Earth's borehole didn't move overnight (${end.milkyWay.planets.earth.hole})`]),
    ],
    mars: [ // open at Level 12, the electron; then the storm stops Mars's drills until Dust Shield goes up
        (end) => {
            const problems = [];
            if (!end.achievements.includes('openMars')) problems.push('Mars is not open');
            if (end.milkyWay.electrons.marsDig !== 0) problems.push(`Red Electron ${end.milkyWay.electrons.marsDig}`);
            if (!(end.milkyWay.planets.mars.clicks > 0)) problems.push('no clicks on Mars');
            return problems;
        },
        (end) => {
            marsAtStorm = end.milkyWay.planets.mars.depth;
            return R.stormOn(end, end.tick) ? [] : ['no dust storm at the end of the second save'];
        },
        (end) => (end.milkyWay.planets.mars.depth === marsAtStorm ? []
            : [`Mars was dug in the storm: ${marsAtStorm} to ${end.milkyWay.planets.mars.depth}`]),
        (end) => {
            marsShielded = end.milkyWay.planets.mars.depth;
            return end.milkyWay.planets.mars.depth > marsAtStorm && end.achievements.includes('marsShield') ? []
                : [`with the shield: depth ${end.milkyWay.planets.mars.depth}, achievements ${end.achievements.filter((id) => id.startsWith('mars')).join()}`];
        },
        (end) => (end.milkyWay.planets.mars.depth > marsShielded ? [] : ['Mars wasn\'t dug overnight']),
    ],
    ironGoal: [ // a run started at 2e23 gets the lower goal and finishes, and a new one gets the goal in the game
        (end) => (end.anomalies?.ironUniverse && end.anomaly === null ? [] : ['the Iron Universe started at 2e23 did not finish at the lower goal']),
        (end) => (end.anomaly?.goal === R.CONFIG.anomalies.ironUniverse.goal ? []
            : [`a new Iron Universe's goal is ${end.anomaly?.goal}, not ${R.CONFIG.anomalies.ironUniverse.goal}`]),
    ],
};

const php = JSON.parse(readFileSync(process.argv[2], 'utf8'));
let failed = 0;
for (const [name, rows] of Object.entries(php)) {
    if (name.startsWith('@')) continue; // '@configs': the patched fixtures' config, below
    const fixture = JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), 'utf8'));
    // a fixture with a 'patch' (parity.php) runs on the rules with its config, the patched one
    const rules = php['@configs']?.[name] ? loadRules(php['@configs'][name]) : R;
    rows.forEach((row, i) => {
        const s = structuredClone(row.start);
        const given = fixture.give ? [] : null;
        const offline = replay(rules, s, structuredClone(fixture.saves[i].actions), fixture.saves[i].now, given);
        // JSON both ways, so -0, 1.0 and the like look the same as in PHP's output
        const lines = diff(row.end, JSON.parse(JSON.stringify(s)), 'state', []);
        if (fixture.give) diff(row.given, JSON.parse(JSON.stringify(given)), 'given', lines);
        const phpOffline = row.offline ? row.offline.ore : 0;
        if (!Object.is(phpOffline, offline) && !(phpOffline === 0 && offline === 0)) lines.push(`offline ore: ${phpOffline} vs ${offline}`);
        lines.push(...(row.storage ?? []).map((problem) => 'storage: ' + problem)); // the save read back from the database, checked in parity.php
        lines.push(...(EXPECT[name]?.[i]?.(row.end, rules, row.given ?? []) ?? []));
        if (lines.length) {
            failed++;
            console.log(`FAIL ${name} save ${i + 1}: ${lines.length} differences`);
            lines.slice(0, 25).forEach((line) => console.log('  ' + line));
        } else {
            console.log(`ok   ${name} save ${i + 1}`);
        }
    });
}
console.log(failed ? `${failed} saves differ` : 'all the same');
process.exit(failed ? 1 : 0);
