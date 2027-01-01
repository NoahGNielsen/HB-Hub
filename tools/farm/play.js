// A player for Growth out of hand's parity test (parity.py), which does a bit of everything at random. It runs in headless Brave after the game's own
// farmRules.js, so these are the page's real rules. Nothing of the page itself is loaded, and nothing is sent anywhere.
//
// farmPlay(config, start, seed, options) plays one game from that start and gives back {saves: [{from, moves, now, state}], did, counts}: what the page
// would send in each save, and the game as the page has it right after the last move in it. did is how often each move went well and was turned
// down, and counts what happened on the farm. The same start and seed always give the same game, whatever it's split into:
//   moves   how many moves to make (400)
//   quick   a player who stays there and mostly cuts vines, as the waves only end for somebody like that
//   only    play no further than that save, and make every move in it a save of its own, which finds the move that goes wrong
'use strict';
(() => {
    const SECOND = 1000;
    const MINUTE = 60 * SECOND;
    const HOUR = 60 * MINUTE;
    const LATE = 50; // ms from a save's last move until the server has it

    /** Luck that's the same each time (mulberry32). */
    const luckOf = (seed) => () => {
        seed = (seed + 0x6D2B79F5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    // Moves nobody can make with the page: the server has to turn down the same ones
    const NONSENSE = [[], ['t'], ['x', 0.5], ['nope', 1], [null, 0], [['t'], 0], ['toString', 0], ['t', null], ['t', 'length'], ['t', '0'], ['t', -1], ['t', 3600], ['t', 99999], ['t', [0]], ['t', true],
        ['p', 0, null], ['p', 0, '__proto__'], ['p', 0, ['wheat']], ['v', 'wheat', -1], ['v', 'wheat', 0.5], ['v', 'wheat', '1'], ['v', ['wheat'], 1], ['v', 0, 1], ['v', 'wheat', 1e15], ['g', 'wheat', 0], ['g', 'wheat', 1e9],
        ['b', 'toString'], ['b', 0], ['b', null], ['b', { land: 1 }], ['r', 'nope'], ['u', 1, 'nope'], ['u', 'x', 'speed'], ['z', -1], ['a', -1], ['a', '0'], ['a', 99], ['l', [], 'planCrop', null], ['l', 'x', 'avoid', []], ['l', [0], 'avoid', ['nope']],
        ['l', [0], 'nope', 1], ['lab', 'wheat', []], ['lab', 'wheat', { nope: 1 }], ['lab', 'wheat', { speed: 99 }], ['lab', 'wheat', null], ['research', 'nope'], ['make', 'nope', 1], ['make', 'bread', 0], ['make', 'bread', 999], ['cancel', 'x'], ['glass', 0, [[[1, 2]]]],
        ['glass', 0, [[[0, 61]]]], ['glass', 0, 'x'], ['glass', 0, []], ['shift', 0, 99], ['shift', 0, '0'], ['redraw', 0, 99, [[[0, 3]]]], ['raze', -1], ['raze', 0.5], ['lamps', 0, 1], ['rank', 0], ['k', 'nope', 1], ['o', 1e6], ['o', 50, 'nope'], ['reserve', 'nope', 1],
        ['told', 'nope'], ['told', 0], ['help', 99], ['help', 0, 'coins'], ['unlock', 'nope'], ['q', 99], ['q', '0'], ['avoid', 0, ['nope']], ['field', 0, 99, 'wheat'], ['least', 0, -5], ['wear', 'nope', true], ['wear', 'light', 1], ['hat', 'nope'], ['paint', 'nope'], ['i', 1, 'nope'], ['s', 0, 'nope'], ['f', 0, 'nope'], ['e', 'nope']];

    /**
     * What each move could be right now: a function for each that gives back a move that's likely to work, or null when there's nothing to
     * do with it. A move in farmRules.js that isn't here is reported by parity.py, as it was never made.
     */
    function makersOf(C, R, luck) {
        const upTo = (most) => 1 + Math.floor(luck() * most);
        const some = (list) => (list.length ? list[Math.floor(luck() * list.length)] : null);
        const keys = (list) => Object.keys(list);
        const held = (list) => keys(list).filter((id) => list[id] > 0);
        /** One of the farm's tiles that's like that, looked for from a random one on, so it's spread over the whole farm. */
        const tile = (s, isLike) => {
            const [cols, rows] = R.size(s);
            const from = Math.floor(luck() * cols * rows);
            for (let n = 0; n < cols * rows; n++) {
                const place = (from + n) % (cols * rows);
                const i = Math.floor(place / cols) * C.stride + place % cols;
                if (s.tiles[i] && isLike(s.tiles[i], i)) return i;
            }
            return null;
        };
        const on = (kind, i, ...rest) => (i === null ? null : [kind, i, ...rest]);
        const given = (kind, first, ...rest) => (first === null || first === undefined ? null : [kind, first, ...rest]);
        const seeds = (s) => [...keys(C.crops), ...s.strains.map(({ id }) => id)];
        const isBare = (one) => one.crop === null && !one.vine && !C.placed.some((id) => one[id]);
        const glassAt = (s, number = -1, shape = null) => tile(s, (one, i) => (number === -1 || s.greenhouses[number].at !== i) && R.cantGlass(s, i, number, shape) === null);
        const shape = () => some([[[[0, 3]], [[0, 3]], [[0, 3]]], [[[0, 2]], [[0, 4]], [[2, 2]]], [[[0, 5]], [[0, 1], [4, 1]], [[0, 5]]], [[[0, 1]]], [[[0, 6]], [[0, 6]]]]);
        const roots = (s) => R.vineHeads(s);
        const owned = (s) => some(s.owned)?.farm;
        const mine = (s) => some(s.drones)?.no;

        return {
            t: (s) => on('t', tile(s, (one) => !one.tilled && isBare(one))),
            p: (s) => {
                const id = some(held(s.seeds));
                return id && on('p', tile(s, (one, i) => one.tilled && one.crop === null && !one.vine && (!R.needsGlass(s, id) || R.houseOf(s, i) !== -1)), id);
            },
            w: (s) => on('w', tile(s, (one) => one.tilled)),
            h: (s) => on('h', tile(s, (one, i) => one.crop !== null && R.isReady(s, i, s.time))),
            d: (s) => on('d', tile(s, (one) => one.sick || (luck() < 0.02 && (one.crop !== null || C.placed.some((id) => one[id]))))),
            x: (s) => on('x', tile(s, (one, i) => R.hasWeeds(s, i, s.time))),
            m: (s) => given('m', (s.crow ?? s.mole)?.tile),
            s: (s) => {
                const id = some(C.placed.filter((one) => R.spare(s, one) > 0));
                return id && on('s', tile(s, (one, i) => R.hasRoom(s, i, id)), ...(id === 'sprinkler' ? [] : [id]));
            },
            f: (s) => {
                const id = some(held(s.fertilisers));
                return id && on('f', tile(s, (one, i) => R.cantFertilise(s, i) === null), id);
            },
            cut: (s) => { // a root that can be hit, or else what's in the way of one, or else any vine
                const vines = s.vines.on.filter((i) => s.tiles[i].vine.kind === 'vine');
                const near = vines.filter((i) => s.tiles[i].vine.feeds || (s.tiles[i].vine.from !== -1 && s.tiles[s.tiles[i].vine.from].vine?.kind !== 'vine'));
                return on('cut', some(roots(s).filter((i) => R.cantStrike(s, i) === null)) ?? some(near) ?? some(luck() < 0.05 ? s.vines.on : vines));
            },
            fence: (s) => given('fence', some(roots(s)), ...(luck() < 0.5 ? ['fibre'] : [])),
            spray: (s) => given('spray', some(roots(s))),
            glass: (s) => {
                const drawn = luck() < 0.5 ? shape() : null;
                return s.greenhouses.length < 6 || luck() < 0.1 ? on('glass', glassAt(s, -1, drawn), ...(drawn ? [drawn] : [])) : null;
            },
            shift: (s) => {
                const number = Math.floor(luck() * s.greenhouses.length);
                return s.greenhouses.length ? on('shift', glassAt(s, number, s.greenhouses[number].shape), number) : null;
            },
            redraw: (s) => {
                const number = s.greenhouses.findIndex((house) => house.shape);
                const drawn = shape();
                return number === -1 ? null : on('redraw', luck() < 0.5 ? s.greenhouses[number].at : glassAt(s, number, drawn), number, drawn);
            },
            raze: (s) => (s.greenhouses.length > 1 ? ['raze', Math.floor(luck() * s.greenhouses.length)] : null),
            lamps: (s) => {
                const number = Math.floor(luck() * s.greenhouses.length);
                return s.greenhouses.length ? ['lamps', number, !s.greenhouses[number].on] : null;
            },
            rank: (s) => (s.greenhouses.length > 1 ? ['rank', upTo(s.greenhouses.length - 1)] : null),
            back: () => ['back'],
            v: (s) => {
                const list = some([s.silo, s.silo, s.goods, s.loose]);
                const id = some(held(list));
                return id && ['v', id, luck() < 0.3 ? list[id] : upTo(list[id])];
            },
            g: (s) => ['g', some(seeds(s)), upTo(luck() < 0.5 ? 10 : C.seedsAtOnce)],
            c: (s) => ['c', some(keys(C.fertilisers)), upTo(20)],
            j: (s) => {
                const list = some([s.seeds, s.fertilisers]);
                const id = luck() < 0.2 ? some(C.placed.filter((one) => R.spare(s, one) > 0)) : some(held(list));
                return id && ['j', id, C.placed.includes(id) ? 1 : upTo(Math.min(5, list[id]))];
            },
            b: (s) => ['b', some(keys(C.shop))],
            unlock: (s) => ['unlock', some(keys(C.tree).filter((id) => R.cantUnlock(s, id) === null)) ?? some(keys(C.tree))],
            chapter: (s) => (R.isChapterDone(s) || luck() < 0.1 ? ['chapter'] : null),
            seen: () => ['seen'],
            told: (s) => ['told', some(keys(C.story).filter((id) => C.story[id].chapter <= s.chapter && !s.told.includes(id))) ?? some(keys(C.story))],
            r: (s) => (s.drones.length < 14 || luck() < 0.1 ? ['r', some(keys(C.drones).filter((id) => R.isDroneOnSale(s, id))) ?? some(keys(C.drones))] : null),
            z: (s) => (s.drones.length > 3 ? given('z', mine(s)) : null),
            u: (s) => given('u', mine(s), some(keys(C.droneUpgrades))),
            i: (s) => given('i', mine(s), luck() < 0.2 ? null : some(keys(C.droneSkins))),
            e: () => ['e', some(keys(C.chargers))],
            l: (s) => {
                const tiles = Array.from({ length: upTo(12) }, () => tile(s, () => true));
                const what = some(['planCrop', 'planFed', 'avoid']);
                const value = luck() < 0.3 ? (what === 'avoid' ? [] : null) : what === 'planCrop' ? some(seeds(s)) : what === 'planFed' ? some(keys(C.fertilisers)) : keys(C.drones).filter(() => luck() < 0.3);
                return ['l', tiles, what, value];
            },
            paint: () => ['paint', luck() < 0.2 ? null : some(keys(C.androidSkins))],
            hat: () => ['hat', luck() < 0.2 ? null : some(keys(C.androidHats))],
            wear: (s) => {
                const what = some(C.androidWear);
                return ['wear', what, !R.wears(s, what)];
            },
            research: (s) => ['research', some(keys(C.genes).filter((id) => R.researchCost(s, id) && (!C.genes[id].rare || s.vines.won > 0))) ?? some(keys(C.genes))],
            lab: (s) => {
                const known = held(s.researched);
                const genes = Object.fromEntries(known.filter(() => luck() < 0.4).map((id) => [id, upTo(s.researched[id])]));
                return ['lab', some(keys(C.crops)), genes];
            },
            bin: (s) => (s.strains.length > 1 ? given('bin', some(s.strains).id) : null),
            q: () => ['q', Math.floor(luck() * C.farms.length)],
            avoid: (s) => given('avoid', owned(s), keys(C.crops).filter(() => luck() < 0.1)),
            field: (s) => given('field', owned(s), Math.floor(luck() * C.fieldParts), luck() < 0.2 ? null : some(keys(C.crops))),
            house: (s) => given('house', owned(s)),
            crew: (s) => given('crew', owned(s)),
            least: (s) => given('least', owned(s), luck() < 0.3 ? null : upTo(C.farmLeastMost)),
            k: (s) => ['k', some([...seeds(s), ...keys(C.fertilisers)]), luck() < 0.2 ? 0 : upTo(40)],
            o: () => ['o', luck() < 0.3 ? null : Math.floor(luck() * C.traderPercentMost), ...(luck() < 0.4 ? ['goods'] : [])],
            reserve: () => ['reserve', some([...keys(C.crops), ...keys(C.goods)]), luck() < 0.3 ? 0 : upTo(50)],
            make: (s) => ['make', some(keys(C.goods).filter((id) => R.canMake(s, id))) ?? some(keys(C.goods)), upTo(3)],
            cancel: (s) => given('cancel', some(C.machines.flatMap((id) => s.machines[id].queue.slice(1)))?.no),
            a: (s) => (s.offers.length ? ['a', Math.floor(luck() * s.offers.length)] : null),
            n: (s) => (s.contract ? ['n'] : null),
            fresh: (s) => (s.offers.length ? ['fresh'] : null),
            help: (s) => (s.outbreak ? ['help', Math.floor(luck() * s.outbreak.jobs.length), ...(luck() < 0.6 ? ['fibre'] : [])] : null),
        };
    }

    // How much more often than the others, for what a farm is made of
    const OFTEN = { t: 8, p: 14, w: 5, h: 16, x: 5, f: 4, s: 3, d: 2, m: 12, cut: 30, spray: 2, v: 4, g: 5, make: 3, r: 2, a: 3, help: 4, told: 2, glass: 3, rank: 2, redraw: 2, cancel: 4, chapter: 2, research: 2, lab: 2, raze: 0.3, z: 0.4, n: 0.3, j: 0.5 };

    /** How long until the next move: mostly right after the last one, sometimes a while, and now and then a night or a month. */
    function waitOf(luck, quick) {
        const kind = luck() * (quick ? 0.84 : 1);
        if (kind < 0.8) return 1 + Math.floor(luck() * 400);
        if (kind < 0.92) return Math.floor((1 + luck() * 20) * SECOND);
        if (kind < 0.985) return Math.floor((20 + luck() * 200) * SECOND);
        if (kind < 0.998) return Math.floor((5 + luck() * 120) * MINUTE);
        return Math.floor((3 + luck() * luck() * 720) * HOUR);
    }

    self.farmPlay = (config, start, seed, { moves = 400, quick = false, only = null } = {}) => {
        const R = self.hbHubFarmRules(config);
        const [luck, other] = [luckOf(seed), luckOf(seed + 1e6)]; // other: what mustn't change the moves
        const makers = makersOf(config, R, luck);
        const kinds = Object.keys(makers).flatMap((kind) => Array(Math.round(10 * (OFTEN[kind] ?? 1) * (quick && kind === 'cut' ? 6 : 1))).fill(kind));
        const s = structuredClone(start);
        const [did, saves] = [{}, []];
        let [at, waiting, kind, more] = [s.time, [], null, 0];

        const save = () => {
            const [from, packed] = R.pack(waiting);
            saves.push({ from, moves: packed, now: at + LATE, state: structuredClone(s) });
            waiting = [];
        };
        for (let n = 0, left = 20; n < moves; n++) {
            if (more-- <= 0) { // the same again for a while, like somebody going along a row
                kind = kinds[Math.floor(luck() * kinds.length)];
                more = luck() < 0.5 ? 0 : Math.floor(luck() * 12);
            }
            const ms = waitOf(luck, quick);
            // The page moves the game on in every picture, and the server only from move to move: both have to end the same
            if (other() < 0.3) for (const part of [0.2, 0.5, 0.9]) R.advance(s, at + Math.floor(ms * part));
            at += Math.max(1, ms);
            R.advance(s, at); // so the move is picked from what's there by then
            const move = s.power.resting && luck() < 0.5 ? ['back'] : luck() < 0.03 ? NONSENSE[Math.floor(luck() * NONSENSE.length)] : makers[kind](s);
            if (move) {
                const { no } = R.apply(s, move, at);
                waiting.push({ move: structuredClone(move), at });
                const key = typeof move[0] === 'string' ? move[0] : 'nonsense';
                did[key] ??= [0, 0];
                did[key][no ? 1 : 0]++;
                // Only right after a move, as that's how far the server plays it
                const isCloser = only !== null && saves.length >= only;
                if (isCloser || --left <= 0) {
                    save();
                    if (isCloser && saves.length > only + 200) break;
                    left = 1 + Math.floor(other() * 60);
                }
            } else {
                more = 0;
            }
        }
        const { vines, outbreaks, contracted, failures } = s;
        return { saves, did, counts: {
            'hours played': Math.round((at - start.time) / HOUR), 'market rounds': s.rounds - start.rounds, 'golden crops': s.goldens, 'golden crops caught': s.caught - start.caught, 'crows that ate': s.pecked, 'crows shooed': s.shooed, 'moles that dug': s.dugUp, 'moles chased': s.chased,
            'kept off by scarecrows': s.scared, 'sick tiles': s.sickened, 'modified crops that failed': Object.values(failures).reduce((a, b) => a + b, 0), 'drone jobs': Object.values(s.droneDone).reduce((a, b) => a + b, 0) - Object.values(start.droneDone).reduce((a, b) => a + b, 0),
            'titans': s.titans, 'sold by the Auto Trader': s.traded.sold - start.traded.sold, 'batches': s.batches, 'contracts done': contracted.done - start.contracted.done, 'contracts missed': contracted.missed, 'contracts broken': contracted.broken,
            'vines cut': vines.cut - start.vines.cut, 'roots pulled': vines.pulled - start.vines.pulled, 'hearts beaten': Number(vines.won > 0 && !(start.vines.won > 0)), 'Vine Berries': s.berries, 'outbreak jobs': outbreaks.jobs, 'games with a power cut': Number(s.power.ranOut > 0), 'coins from farms': s.owned.reduce((sum, one) => sum + one.got, 0),
        } };
    };
})();
