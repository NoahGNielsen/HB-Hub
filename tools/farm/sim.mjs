// Unit 01's balance sim: a slow and a fast player on the real rules (src/assets/js/farmRules.js) with the real prices
// (farm.php), from the first radish until everything in the shop is bought. Step 1.4 in
// docs/plans/farming-game-execution.md wants the first sprinkler after SPRINKLER minutes and the last purchase after LAST.
// The middle game of each player has to be inside, and two games in three: no prices get every game inside, since the
// hot crop alone moves one by 10 minutes or more.
// Use: tools/farm/run.sh node tools/farm/sim.mjs [games per player, 20] [buys]
// "buys" also writes every purchase. Each line is written as it happens, so send it to a file for a long run:
//   tools/farm/run.sh node tools/farm/sim.mjs 200 > sim.txt
//
// The players aren't perfect: they miss taps, take a moment to notice things, look away, and don't always pick the best
// crop. Each game has its own seed and its own day, so the hot crop changes too. All their luck comes from the seed, so
// the same command gives the same games. A player buys what the goal on the page says, in that order.
// "nights" plays the same, but in sessions, with Winter Squash in the ground while away. Its minutes are playing time.
import { loadRules, readConfig } from './rules.mjs';

const SPRINKLER = [3, 8]; // minutes of playing
const LAST = [45, 75];
const GIVE_UP = 240; // minutes
const MINUTE = 60000;
const DAY = 86400000;

// tap and drag: ms between two taps, and between two tiles in a drag. notice: ms before something new is seen (a golden
// crop, or that something can be bought). misses: how many taps in 100 do nothing. lookAway: [how often, how long] in ms.
// picks: how many times in 100 they plant the best crop, instead of just one of those that are open. waters: how many
// times in 100 they water a dry crop. golden: how many golden crops in 100 they see. nights: [minutes in a session,
// hours until the next], or null for one long session
const PLAYERS = {
    'slow': { tap: 900, drag: 250, notice: 4000, misses: 6, lookAway: [60000, 8000], picks: 70, waters: 70, golden: 60, nights: null },
    'fast': { tap: 300, drag: 90, notice: 1200, misses: 3, lookAway: [180000, 5000], picks: 95, waters: 95, golden: 90, nights: null },
    'slow, with nights': { tap: 900, drag: 250, notice: 4000, misses: 6, lookAway: [60000, 8000], picks: 70, waters: 70, golden: 60, nights: [30, 12] },
    'fast, with nights': { tap: 300, drag: 90, notice: 1200, misses: 3, lookAway: [180000, 5000], picks: 95, waters: 95, golden: 90, nights: [30, 12] },
};

const CONFIG = readConfig();
const R = loadRules(CONFIG);
const SPOTS = [11, 14, 41, 44]; // where the four sprinklers reach the whole 6x6 patch
const WANTED = Object.entries(CONFIG.shop).flatMap(([id, { costs }]) => costs.map((cost, n) => [id, n + 1]))
    .filter(([id, count]) => id !== 'sprinkler' || count <= SPOTS.length).length;

/** Plays one game. Gives back {milestones, end: minutes played} and calls bought(id, count, s) for each purchase. */
function play(player, seed, bought) {
    const start = Date.UTC(2027, 0, 1 + seed % 28, 12);
    const s = R.newState(seed, start);
    let at = start;
    let luckAt = 0;
    const luck = () => R.random(seed, luckAt++, 900);
    const chance = (percent) => luck() * 100 < percent;
    const about = (ms) => Math.round(ms * (0.7 + luck() * 0.6));

    let nextLook = at + about(player.lookAway[0]);
    let goldenSeen = -1; // the number of the golden crop they decided about, and whether they go for it
    let goldenAt = Infinity;
    let canBuyAt = Infinity; // when they notice the next thing can be bought
    let sessionEnd = player.nights ? start + player.nights[0] * MINUTE : Infinity;
    let sessions = 1;
    const skipped = new Map(); // tile => when they'll think about watering it again

    const tiles = () => s.tiles.flatMap((tile, i) => (tile ? [i] : []));
    const tapped = (isDrag = false) => { at += about(isDrag ? player.drag : player.tap); };

    /** A tap (or one tile of a drag) that may miss. */
    function tap(move, isDrag = false) {
        tapped(isDrag);
        if (chance(player.misses)) return null;
        return R.apply(s, move, at);
    }

    const open = () => Object.keys(CONFIG.crops).filter((id) => id !== 'squash' && R.isUnlocked(s, id) && CONFIG.crops[id].seed <= s.coins);

    /** Coins a minute from a patch full of that crop, with the time the hands need and the price now. */
    function worth(id) {
        const crop = CONFIG.crops[id];
        const count = tiles().length;
        const again = crop.times ?? 0;
        const each = crop.sells * (crop.count[0] + crop.count[1]) / 2 * (1000 - R.priceDrop(s, id, at)) / 1000 * R.priceBonus(s, id, at) / 1000;
        const dry = tiles().filter((i) => !R.sprinkled(s, i)).length;
        const plant = R.has(s, 'seedBag') ? player.drag : player.tap;
        const pick = R.has(s, 'wheelbarrow') ? player.drag : player.tap;
        const till = R.has(s, 'tiller') ? 0 : player.tap / (R.has(s, 'hoe') ? 2 : 1);
        const grow = crop.grow + (crop.regrow ?? 0) * again;
        const hands = count * (till + plant + pick * (1 + again)) + dry * player.tap * Math.ceil(grow / CONFIG.waterMs) / (R.has(s, 'can') ? 3 : 1);
        return count * (each * (1 + again) - crop.seed) / Math.max(grow, hands);
    }

    function pickCrop() {
        const ids = open();
        if (chance(player.picks)) return ids.reduce((best, id) => (worth(id) > worth(best) ? id : best), 'radish');
        return ids[Math.floor(luck() * ids.length)];
    }
    let crop = 'radish';
    let cropUntil = 0;

    function sellAll() {
        for (const id of Object.keys(CONFIG.crops)) {
            if (s.silo[id] > 0) R.apply(s, ['v', id, s.silo[id]], at);
        }
        tapped();
    }

    /** What's next on the list: the goals, and then whatever is left in the shop. */
    function nextBuy() {
        const goal = CONFIG.goals.find(([id, count]) => R.has(s, id) < count)?.[0];
        return goal ?? Object.keys(CONFIG.shop).find((id) => id !== 'sprinkler' && R.cost(s, id) !== null);
    }

    function buy(id) {
        tapped();
        if (R.apply(s, ['b', id], at).no) return;
        bought?.(id, R.has(s, id), s);
        if (id !== 'sprinkler') return;
        const spot = SPOTS.find((i) => s.tiles[i] && !s.tiles[i].sprinkler);
        if (s.tiles[spot].crop !== null) R.apply(s, ['d', spot], at += player.tap);
        R.apply(s, ['s', spot], at += player.tap);
    }

    /** The night: the silo is emptied, Winter Squash goes wherever it fits (over what's growing), and it's picked after. */
    function sleep() {
        const canPlant = R.isUnlocked(s, 'squash');
        sellAll();
        for (const i of canPlant ? tiles() : []) {
            if (s.tiles[i].sprinkler || s.coins < CONFIG.crops.squash.seed) continue;
            if (s.tiles[i].crop !== null && !R.isRipe(s, i, at)) continue; // what's growing gets ripe in the night anyway
            if (s.tiles[i].crop !== null) tap(['h', i], R.has(s, 'wheelbarrow') > 0);
            if (!s.tiles[i].tilled) tap(['t', i]);
            tap(['p', i, 'squash'], R.has(s, 'seedBag') > 0);
        }
        at += player.nights[1] * 60 * MINUTE;
        sessionEnd = at + player.nights[0] * MINUTE;
        nextLook = at + about(player.lookAway[0]);
        sessions++;
    }

    while (Object.keys(s.milestones).length < WANTED && s.played < GIVE_UP * MINUTE) {
        R.advance(s, at);
        if (at >= sessionEnd) {
            sleep();
            continue;
        }
        if (at >= nextLook) {
            at += about(player.lookAway[1]);
            nextLook = at + about(player.lookAway[0]);
            continue;
        }

        if (s.golden && goldenSeen !== s.goldens) {
            goldenSeen = s.goldens;
            goldenAt = chance(player.golden) ? at + about(player.notice) : Infinity;
        }
        if (s.golden && at >= goldenAt) {
            if (tap(['h', s.golden.tile]) === null) continue;
            goldenAt = Infinity;
            continue;
        }

        const want = nextBuy();
        if (want && s.coins >= R.cost(s, want)) {
            if (canBuyAt === Infinity) canBuyAt = at + about(player.notice);
            if (at >= canBuyAt) {
                buy(want);
                canBuyAt = Infinity;
                continue;
            }
        } else {
            canBuyAt = Infinity;
        }

        if (R.siloCount(s) >= R.siloCap(s)) {
            sellAll();
            continue;
        }
        const ripe = tiles().find((i) => R.isRipe(s, i, at));
        if (ripe !== undefined) {
            tap(['h', ripe], R.has(s, 'wheelbarrow') > 0);
            continue;
        }
        const raw = tiles().find((i) => !s.tiles[i].tilled && !s.tiles[i].sprinkler);
        if (raw !== undefined) {
            tap(['t', raw]);
            continue;
        }
        const empty = tiles().find((i) => s.tiles[i].tilled && s.tiles[i].crop === null);
        if (empty !== undefined) {
            if (at >= cropUntil || s.coins < CONFIG.crops[crop].seed) {
                if (R.siloCount(s) > 0) sellAll(); // before spending, so there are coins for the good seeds
                crop = pickCrop();
                cropUntil = at + about(20000);
                continue;
            }
            tap(['p', empty, crop], R.has(s, 'seedBag') > 0);
            continue;
        }
        const dry = tiles().find((i) => s.tiles[i].crop !== null && !CONFIG.crops[s.tiles[i].crop].noWater && !R.isWet(s, i, at) && !(skipped.get(i) > at));
        if (dry !== undefined) {
            if (chance(player.waters)) tap(['w', dry]);
            else skipped.set(dry, at + 20000);
            continue;
        }
        if (R.siloCount(s) > 0) {
            sellAll();
            continue;
        }
        at += 400; // nothing to do but wait
    }
    return { milestones: s.milestones, end: s.played / MINUTE, sessions };
}

const minutes = (ms) => (ms / MINUTE).toFixed(1).padStart(5);
const middle = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
const range = (list) => `${minutes(Math.min(...list))} -${minutes(middle(list))} -${minutes(Math.max(...list))}`;

const games = Number(process.argv[2]) || 20;
const showBuys = process.argv.includes('buys');
let isRight = true;
for (const [name, player] of Object.entries(PLAYERS)) {
    const all = [];
    for (let seed = 1; seed <= games; seed++) {
        const { milestones, end, sessions } = play(player, seed, !showBuys ? null : (id, count, s) => {
            console.log(`    ${minutes(s.played)}  ${id} ${count}, ${s.coins} coins left, ${s.earned} earned`);
        });
        const last = Math.max(...Object.values(milestones));
        all.push({ ...milestones, last: end >= GIVE_UP ? Infinity : last });
        console.log(`${name}, game ${seed}: first sprinkler ${minutes(milestones.sprinkler1)}, Hand Tiller ${minutes(milestones.tiller1 ?? NaN)}, last ${minutes(last)}`
            + `${player.nights ? `, ${sessions} sessions` : ''}${end >= GIVE_UP ? `  GAVE UP after ${GIVE_UP} minutes` : ''}`);
    }
    const check = (what, [least, most]) => {
        const times = all.map((one) => one[what]);
        const outside = times.filter((ms) => !(ms >= least * MINUTE && ms <= most * MINUTE)).length;
        const isFine = middle(times) >= least * MINUTE && middle(times) <= most * MINUTE && outside * 3 <= games;
        if (!isFine && !player.nights) isRight = false;
        return `${range(times)}  (${isFine ? 'fine' : 'WRONG'}: wanted ${least}-${most}, ${outside} of ${games} outside)`;
    };
    console.log(`== ${name}: shortest - middle - longest of ${games} games, in minutes of playing`);
    console.log(`   first sprinkler  ${check('sprinkler1', SPRINKLER)}`);
    console.log(`   last purchase    ${check('last', LAST)}`);
    console.log(`   Hand Tiller      ${range(all.map((one) => one.tiller1 ?? Infinity))}`);
}
console.log(isRight ? 'the prices are fine for both players' : 'the prices are WRONG');
process.exitCode = isRight ? 0 : 1;
