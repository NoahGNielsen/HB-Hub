// Unit 01's rules (games/unit-01/): everything that decides what happens in the game, and nothing about the page, so the
// tests in tools/farm/ load this file as it is. farm.js plays by it, farmScene.js only draws what it says.
//
// window.hbHubFarmRules(CONFIG) takes the numbers from hbHubFarmConfig() in assets/php/games/farm/farm.php and gives back
// the functions at the bottom. The game is one plain object, s, made by newState():
// - time: the last moment it has been played up to. All times are Unix ms
// - coins: to spend. earned: in all, which unlocks crops. rest: hundredths of a coin the combo still owes
// - bought: {shop id: how many}. silo: {crop: how many}. market: {crop: [thousandths off its price, when]}
// - tiles: one for each number up to the stride squared, null for the ones that aren't part of the patch yet:
//   {tilled, sprinkler, wetUntil, crop, grown, at, left}. crop is an id or null, left how many times it can still grow
//   back, and grown how far it was at the time at (see "Growing")
// - combo: {count, until}. golden: {tile, kind, until} or null. goldenAt: when the next one is due. goldens and
//   harvests: how many so far, which the luck is worked out from. caught: how many golden crops were caught
// - growthUntil, priceUntil: the golden crops' two boosts
// - tapTime: the tap limit. played, lastAction: playing time. milestones: {what: the playing time it was bought at}
//
// A move is a short list, like ["h", 12]: see MOVES. apply(s, move, at) does it at that time, and only changes the game
// when it's allowed. The same rules are in farm.php, function for function, where the server plays the moves again when
// the game is saved: a change here goes there too, and tools/farm/parity.mjs checks that both end with exactly the same
// game. So everything is a whole number and rounded down at each step. Speed bonuses are added together, never
// multiplied. Moving the time forward in one go or in many small steps has to give the same game.
(() => {
    const DAY_MS = 86400000;
    const SALT_HOT = 1; // what each bit of luck is for, so they don't follow each other
    const SALT_GOLDEN_WAIT = 2;
    const SALT_GOLDEN_TILE = 3;
    const SALT_GOLDEN_KIND = 4;
    const SALT_COUNT = 5;

    globalThis.hbHubFarmRules = (CONFIG) => {
        const CROPS = CONFIG.crops;
        const CROP_IDS = Object.keys(CROPS);
        const STRIDE = CONFIG.stride;

        // ----- Luck

        /** A number from 0 up to 1, always the same for the same seed, counter and salt (as hbHubMinerRandom()). */
        function random(seed, counter, salt) {
            let hash = (seed ^ Math.imul(counter >>> 0, 0x9E3779B1) ^ Math.imul(salt, 0x85EBCA77)) >>> 0;
            hash ^= hash >>> 16;
            hash = Math.imul(hash, 0x7FEB352D) >>> 0;
            hash ^= hash >>> 15;
            hash = Math.imul(hash, 0x846CA68B) >>> 0;
            hash ^= hash >>> 16;
            return (hash >>> 0) / 4294967296;
        }

        /** A whole number from 0 up to (not including) below. */
        const roll = (seed, counter, salt, below) => Math.floor(random(seed, counter, salt) * below);

        // ----- The patch

        const newTile = () => ({ tilled: false, sprinkler: false, wetUntil: 0, crop: null, grown: 0, at: 0, left: 0 });
        const has = (s, id) => s.bought[id] ?? 0;
        const size = (s) => CONFIG.sizes[has(s, 'land')]; // [columns, rows]

        /** Makes the tiles that are part of the patch now. */
        function openTiles(s) {
            const [cols, rows] = size(s);
            for (let row = 0; row < rows; row++) {
                for (let col = 0; col < cols; col++) s.tiles[row * STRIDE + col] ??= newTile();
            }
        }

        /** The tile that many columns and rows away from tile i, or -1 when that's outside the patch. */
        function beside(s, i, cols, rows) {
            const col = i % STRIDE + cols;
            const row = Math.floor(i / STRIDE) + rows;
            if (col < 0 || row < 0 || col >= STRIDE || row >= STRIDE) return -1;
            return s.tiles[row * STRIDE + col] ? row * STRIDE + col : -1;
        }

        /** Whether one of the 8 tiles around tile i has a sprinkler. */
        function sprinkled(s, i) {
            for (let rows = -1; rows <= 1; rows++) {
                for (let cols = -1; cols <= 1; cols++) {
                    const other = beside(s, i, cols, rows);
                    if (other !== -1 && other !== i && s.tiles[other].sprinkler) return true;
                }
            }
            return false;
        }

        const isWet = (s, i, at) => s.tiles[i].wetUntil > at || sprinkled(s, i);
        const sprinklersPlaced = (s) => s.tiles.filter((tile) => tile?.sprinkler).length;
        const sprinklersSpare = (s) => has(s, 'sprinkler') - sprinklersPlaced(s);

        // ----- Growing. A crop grows by 1 each ms, by 1 more while it's wet and by GROWTH_EXTRA more during a growth
        // boost, and is ripe at twice its growing time (so in that time when it's wet). A tile only keeps how far it was
        // at one moment, and the rest is worked out from there, so anything that changes the speed settles it first.

        const GROWTH_EXTRA = (CONFIG.goldenGrowth - 1) * 2;
        const needs = (tile) => {
            const crop = CROPS[tile.crop];
            return 2 * (crop.regrow && tile.left < crop.times ? crop.regrow : crop.grow);
        };
        const wetEnd = (s, i) => (CROPS[s.tiles[i].crop].noWater || sprinkled(s, i) ? Infinity : s.tiles[i].wetUntil);

        /** How far the crop on tile i is at that time, up to needs(). */
        function grownAt(s, i, at) {
            const tile = s.tiles[i];
            const during = (until) => Math.max(0, Math.min(at, until) - tile.at); // how much of the time since tile.at was before until
            const grown = tile.grown + (at - tile.at) + during(wetEnd(s, i)) + GROWTH_EXTRA * during(s.growthUntil);
            return Math.min(needs(tile), grown);
        }

        /** The first ms the crop on tile i is ripe, if nothing changes until then. */
        function ripeAt(s, i) {
            const tile = s.tiles[i];
            const wet = wetEnd(s, i);
            let left = needs(tile) - tile.grown;
            let at = tile.at;
            while (left > 0) {
                const speed = 1 + (at < wet ? 1 : 0) + (at < s.growthUntil ? GROWTH_EXTRA : 0);
                const next = Math.min(at < wet ? wet : Infinity, at < s.growthUntil ? s.growthUntil : Infinity);
                if (left <= speed * (next - at)) return at + Math.ceil(left / speed);
                left -= speed * (next - at);
                at = next;
            }
            return at;
        }

        const isRipe = (s, i, at) => s.tiles[i].crop !== null && grownAt(s, i, at) >= needs(s.tiles[i]);

        function settle(s, i) {
            const tile = s.tiles[i];
            if (!tile || tile.crop === null) return;
            tile.grown = grownAt(s, i, s.time);
            tile.at = s.time;
        }

        const settleAll = (s) => s.tiles.forEach((tile, i) => settle(s, i));

        function setCrop(s, i, crop, left) {
            Object.assign(s.tiles[i], { crop, left, grown: 0, at: s.time });
        }

        // ----- Golden crops

        /** Sets when the next one is due, counted from that time. */
        function nextGolden(s, from) {
            const [least, most] = CONFIG.goldenWait;
            s.golden = null;
            s.goldenAt = from + least + roll(s.seed, s.goldens, SALT_GOLDEN_WAIT, most - least + 1);
        }

        /**
         * Turns a ripe tile golden when one is due by that time. Nothing ripe then means the first one to get ripe. None
         * come once the player has been away for goldenAwayMs (apply() starts them again).
         */
        function goldenBy(s, time) {
            const to = Math.min(time, s.lastAction + CONFIG.goldenAwayMs);
            if (s.goldenAt > to) return false;
            const ripe = [];
            let at = Infinity;
            s.tiles.forEach((tile, i) => {
                if (!tile || tile.crop === null) return;
                const since = Math.max(s.goldenAt, ripeAt(s, i));
                ripe.push([i, since]);
                at = Math.min(at, since);
            });
            if (at > to) return false;
            const tiles = ripe.filter(([, since]) => since <= at);
            let kind = roll(s.seed, s.goldens, SALT_GOLDEN_KIND, 100);
            s.golden = {
                tile: tiles[roll(s.seed, s.goldens, SALT_GOLDEN_TILE, tiles.length)][0],
                kind: Object.keys(CONFIG.goldenKinds).find((id) => (kind -= CONFIG.goldenKinds[id]) < 0),
                until: at + CONFIG.goldenMs,
            };
            s.goldens++;
            return true;
        }

        /** What a golden crop pays in coins: what the crops in the ground are worth in goldenWorthMs. */
        function goldenCoins(s) {
            let coins = 0;
            for (const tile of s.tiles) {
                if (!tile || tile.crop === null) continue;
                const crop = CROPS[tile.crop];
                const count = Math.floor((crop.count[0] + crop.count[1]) / 2);
                coins += Math.floor(crop.sells * count * CONFIG.goldenWorthMs / (crop.regrow ?? crop.grow));
            }
            return Math.max(CONFIG.goldenLeast, coins);
        }

        /** Gives the golden crop's reward: {kind, coins}. */
        function catchGolden(s) {
            const { kind } = s.golden;
            let coins = 0;
            s.caught++;
            if (kind === 'coins') {
                coins = goldenCoins(s);
                earn(s, coins);
            } else if (kind === 'growth') {
                settleAll(s);
                s.growthUntil = s.time + CONFIG.goldenGrowthMs;
            } else {
                s.priceUntil = s.time + CONFIG.goldenPriceMs;
            }
            nextGolden(s, s.time);
            return { kind, coins };
        }

        // ----- Coins, the silo and the market

        function earn(s, coins) {
            s.coins += coins;
            s.earned += coins;
        }

        const siloCap = (s) => CONFIG.silo[has(s, 'silo')];
        const siloCount = (s) => Object.values(s.silo).reduce((total, count) => total + count, 0);
        const isUnlocked = (s, crop) => s.earned >= CROPS[crop].unlock;

        /** The crop that sells for more that day, the same for everyone. */
        const hotCrop = (at) => CROP_IDS[roll(CONFIG.hotSeed, Math.floor(at / DAY_MS), SALT_HOT, CROP_IDS.length)];

        /** How many thousandths the crop's price is down by at that time. */
        function priceDrop(s, crop, at) {
            const [drop, since] = s.market[crop] ?? [0, 0];
            return Math.max(0, drop - Math.floor((at - since) / CONFIG.priceBackMs));
        }

        /** What the crop sells for in thousandths of its usual price, before the drop: 1000, or more when it's hot or boosted. */
        const priceBonus = (s, crop, at) => 1000 + (hotCrop(at) === crop ? CONFIG.hotBonus : 0) + (s.priceUntil > at ? CONFIG.goldenPriceBonus : 0);

        /** What count of them sell for at that time, the price dropping a bit with each one. */
        function saleValue(s, crop, count, at) {
            const { sells, drop } = CROPS[crop];
            const down = priceDrop(s, crop, at);
            const falling = Math.min(count, Math.ceil((CONFIG.priceMaxDrop - down) / drop)); // the ones sold before it's as low as it goes
            const thousandths = falling * (1000 - down) - drop * (falling * (falling - 1) / 2) + (count - falling) * (1000 - CONFIG.priceMaxDrop);
            return Math.floor(sells * thousandths * priceBonus(s, crop, at) / 1000000);
        }

        /** The price of the next one of that thing in the shop, or null when there are no more. */
        const cost = (s, id) => CONFIG.shop[id].costs[has(s, id)] ?? null;

        // ----- The moves. Each gives back what happened, for the page to show, or why it can't be done: {no: 'why'}

        const no = (why) => ({ no: why });
        const isKey = (list, id) => typeof id === 'string' && Object.hasOwn(list, id); // ["wheat"] would pass for "wheat"

        const MOVES = {
            // ["t", tile]: till it, and with the Better Hoe also the first one next to it that needs it
            t(s, i) {
                const tile = s.tiles[i];
                if (!tile || tile.tilled || tile.sprinkler) return no('cantTill');
                const tiles = [i];
                if (has(s, 'hoe')) {
                    const other = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([cols, rows]) => beside(s, i, cols, rows))
                        .find((n) => n !== -1 && !s.tiles[n].tilled && !s.tiles[n].sprinkler);
                    if (other !== undefined) tiles.push(other);
                }
                for (const n of tiles) s.tiles[n].tilled = true;
                return { tiles };
            },

            // ["p", tile, crop]: plant it
            p(s, i, id) {
                const tile = s.tiles[i];
                const crop = isKey(CROPS, id) ? CROPS[id] : null;
                if (!tile || !tile.tilled || tile.crop !== null || !crop || !isUnlocked(s, id)) return no('cantPlant');
                if (s.coins < crop.seed) return no('coins');
                s.coins -= crop.seed;
                setCrop(s, i, id, crop.times ?? 0);
                return { coins: -crop.seed };
            },

            // ["w", tile]: water it, and with the big can also the ones left and right of it
            w(s, i) {
                if (!s.tiles[i]?.tilled) return no('cantWater');
                const tiles = [i];
                if (has(s, 'can')) {
                    for (const n of [beside(s, i, -1, 0), beside(s, i, 1, 0)]) {
                        if (n !== -1 && s.tiles[n].tilled) tiles.push(n);
                    }
                }
                for (const n of tiles) {
                    settle(s, n);
                    s.tiles[n].wetUntil = s.time + CONFIG.waterMs;
                }
                return { tiles };
            },

            // ["h", tile]: harvest it, and catch the golden crop if it's there. A full silo stops the harvest, not the catch
            h(s, i) {
                const tile = s.tiles[i];
                if (!tile || !isRipe(s, i, s.time)) return no('notRipe');
                const golden = s.golden?.tile === i ? catchGolden(s) : null;
                if (siloCount(s) >= siloCap(s)) return golden ? { golden } : no('siloFull');

                const id = tile.crop;
                const { sells, count: [least, most], regrow } = CROPS[id];
                const count = least + roll(s.seed, s.harvests, SALT_COUNT, most - least + 1);
                s.harvests++;
                s.silo[id] = (s.silo[id] ?? 0) + count; // the last harvest always fits, also when it's a bit more than there's room for

                s.combo.count = s.time < s.combo.until ? s.combo.count + 1 : 0;
                s.combo.until = s.time + CONFIG.comboMs;
                const percent = comboPercent(s);
                const owed = s.rest + sells * count * percent;
                const coins = Math.floor(owed / 100);
                s.rest = owed % 100;
                earn(s, coins);

                if (tile.left > 0) {
                    setCrop(s, i, id, tile.left - 1);
                } else {
                    setCrop(s, i, null, 0);
                    tile.tilled = has(s, 'tiller') > 0;
                }
                return { crop: id, count, percent, coins, golden, again: Boolean(regrow) && tile.crop !== null };
            },

            // ["d", tile]: dig up the crop, or take the sprinkler back to put somewhere else
            d(s, i) {
                const tile = s.tiles[i];
                if (tile?.sprinkler) {
                    settleAll(s);
                    tile.sprinkler = false;
                    return { sprinkler: true };
                }
                if (!tile || tile.crop === null) return no('cantDig');
                if (s.golden?.tile === i) nextGolden(s, s.time);
                setCrop(s, i, null, 0);
                return {};
            },

            // ["s", tile]: put a sprinkler there
            s(s, i) {
                const tile = s.tiles[i];
                if (!tile || tile.sprinkler || tile.crop !== null || sprinklersSpare(s) < 1) return no('cantPlace');
                settleAll(s);
                tile.sprinkler = true;
                tile.tilled = false;
                return {};
            },

            // ["v", crop, how many]: sell them from the silo
            v(s, id, count) {
                if (!isKey(CROPS, id) || !Number.isInteger(count) || count < 1 || count > (s.silo[id] ?? 0)) return no('cantSell');
                const coins = saleValue(s, id, count, s.time);
                s.market[id] = [Math.min(CONFIG.priceMaxDrop, priceDrop(s, id, s.time) + count * CROPS[id].drop), s.time];
                s.silo[id] -= count;
                earn(s, coins);
                return { coins };
            },

            // ["b", id]: buy the next one of it in the shop
            b(s, id) {
                const price = isKey(CONFIG.shop, id) ? cost(s, id) : null;
                if (price === null) return no('soldOut');
                if (s.coins < price) return no('coins');
                s.coins -= price;
                s.bought[id] = has(s, id) + 1;
                s.milestones[id + s.bought[id]] = s.played;
                if (id === 'land') openTiles(s);
                return { coins: -price };
            },
        };

        /** How many percent extra the combo pays now. */
        const comboPercent = (s) => Math.min(CONFIG.comboMax, s.combo.count * CONFIG.comboStep[has(s, 'gloves')]);

        // ----- The game

        function newState(seed, now) {
            const s = {
                version: CONFIG.version, seed, time: now,
                coins: 0, earned: 0, rest: 0,
                bought: {}, silo: {}, market: {},
                tiles: Array(STRIDE * STRIDE).fill(null),
                combo: { count: 0, until: 0 },
                golden: null, goldenAt: 0, goldens: 0, caught: 0, harvests: 0,
                growthUntil: 0, priceUntil: 0,
                tapTime: 0, played: 0, lastAction: now, milestones: {},
            };
            openTiles(s);
            nextGolden(s, now);
            return s;
        }

        /** Plays the game forward to that time. Crops need nothing for it (see "Growing"), only the golden ones do. */
        function advance(s, to) {
            while (s.golden ? s.golden.until <= to : goldenBy(s, to)) {
                if (s.golden.until <= to) nextGolden(s, s.golden.until); // nobody caught it
            }
            s.time = Math.max(s.time, to);
        }

        /** Does a move at that time, and gives back what happened or {no: why it can't be done}. */
        function apply(s, [kind, ...args], at) {
            advance(s, at);
            if (!isKey(MOVES, kind)) return no('unknown');
            const isTap = kind !== 'v' && kind !== 'b'; // on a tile, so a tile's number comes first
            if (isTap && !Number.isInteger(args[0])) return no('unknown');

            // The tap limit: tapTime is when all the taps so far have been worked off
            const isDrag = (kind === 'p' && has(s, 'seedBag')) || (kind === 'h' && has(s, 'wheelbarrow'));
            const tapTime = Math.max(s.tapTime, s.time) + (isDrag ? CONFIG.dragMs : CONFIG.tapMs);
            if (isTap && tapTime - s.time > CONFIG.tapBurstMs) return no('tooFast');

            const before = s.played;
            s.played += Math.min(s.time - s.lastAction, CONFIG.playedGapMs);
            const result = MOVES[kind](s, ...args);
            if (result.no) {
                s.played = before;
                return result;
            }
            if (s.time - s.lastAction > CONFIG.goldenAwayMs && !s.golden && s.goldenAt <= s.time) nextGolden(s, s.time); // back again
            s.lastAction = s.time;
            if (isTap) s.tapTime = tapTime;
            return result;
        }

        // ----- Saving: the moves as they're sent, and playing them again

        /** [{move, at}, ...] as [when the first one was, the moves with the ms since the one before at their end]. */
        function pack(done) {
            return [done[0]?.at ?? 0, done.map(({ move, at }, n) => [...move, n ? at - done[n - 1].at : 0])];
        }

        /**
         * Does moves from pack() on a game, no later than now. A move that isn't newer than the game was already saved, so
         * it's left out: each one has to be at least 1 ms after the one before. The time isn't moved on to now, since
         * advance() gives the same game whenever that happens, and then moves still on their way aren't too old.
         */
        function replay(s, from, moves, now) {
            let at = from;
            for (const packed of moves.slice(0, CONFIG.maxMoves)) {
                if (!Array.isArray(packed)) continue;
                const move = [...packed];
                const ms = move.pop();
                if (!Number.isSafeInteger(ms) || ms < 0) continue;
                at = Math.min(at + ms, now);
                if (at > s.time) apply(s, move, at);
            }
        }

        return {
            newState, advance, apply, pack, replay, random,
            has, size, beside, sprinkled, isWet, sprinklersSpare,
            needs, grownAt, ripeAt, isRipe,
            siloCap, siloCount, isUnlocked, hotCrop, priceDrop, priceBonus, saleValue, cost, comboPercent, goldenCoins,
        };
    };
})();
