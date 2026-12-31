// The trailer's test farms and shots (the shot list is docs/plans/growth-out-of-hand-trailer.md). record.py puts this in the game's page after
// inject.js, and it runs there.
//
// TRAILER_SHOTS has each shot by its name, in the order they come in the 60 seconds:
//   at           when it is in the game, in UTC. The sun follows it (Denmark's), and so does the luck
//   seconds      how long it is
//   still        the moment its still is from, in seconds. Halfway without it
//   zoom         how many pixels of the picture there are to a CSS pixel, 1 without it: 2 is twice as close as the player can get, and just as sharp
//   hud          true to show the game's buttons, or 'popup' for only the popup. Without it there's only the farm
//   farm(tools)  the save it opens with. tools: {R: the game's rules (farmRules.js), CONFIG: its numbers, now}
//   setup(t)     once, when the farm is there. t is window.trailer (inject.js)
//   frame(t, ms) before each picture, ms into the shot: the camera, and what the player does (t.cues())
//
// Every farm is made up here. None of them is a player's. What happens on them is the game's own: the clicks, the drones and the vines go by its rules.
(() => {
    const DAY = '2027-06-01T10:00:00Z';
    const DUSK = '2027-06-01T20:08:00Z'; // the sun has just set, so the moles are out, and it's not dark yet
    const NIGHT = '2027-06-01T20:36:00Z'; // nearly as dark as it gets, but the crops can still be told apart in a small player

    // ----- Farms

    /** A farm in story mode with the buildings as they are in that chapter, and everything he had to say said. bought: ids in the shop => how many. */
    function farmOf({ R, CONFIG, now }, { size, chapter = 8, bought = {}, coins = 0, seed = 7, told = Object.keys(CONFIG.story) }) {
        const s = R.newState(seed, now);
        const land = CONFIG.sizes.findIndex(([cols, rows]) => cols === size[0] && rows === size[1]);
        if (land === -1) throw new Error(`No farm is ${size.join('x')}`);
        const empty = JSON.stringify(s.tiles.find(Boolean));
        Object.assign(s, {
            chapter, chapterSeen: chapter, told, shown: [...CONFIG.shown], coins, earned: coins, harvests: 500, sown: 500,
            goldenAt: Infinity, crowAt: Infinity, bought: { weeder: 1, land, ...bought },
        });
        for (const [id, thing] of Object.entries(CONFIG.tree)) if (thing.cost !== undefined && thing.chapter <= chapter) s.opened[id] = 0;
        for (let row = 0; row < size[1]; row++) for (let col = 0; col < size[0]; col++) s.tiles[row * CONFIG.stride + col] = JSON.parse(empty);
        return s;
    }

    const STRIDE = 60; // CONFIG.stride
    const at = (col, row) => row * STRIDE + col;
    const luck = (col, row) => { const n = Math.sin(col * 12.9898 + row * 78.233) * 43758.5453; return n - Math.floor(n); }; // 0 to 1, the same every time

    /** That crop grows on a tile, part of the way to ripe: 0 to 1. */
    function plant(s, R, i, crop, part) {
        const tile = s.tiles[i];
        if (!tile || R.isTaken(tile)) return;
        Object.assign(tile, { tilled: true, crop, replant: crop, wetUntil: s.time + 7200000, at: s.time, weeds: 100, left: 0 });
        tile.grown = Math.floor(R.needs(tile) * part);
    }

    /** Something from the shop stands on a tile (or on 2x2). */
    function put(s, what, col, row) {
        const parts = ['turbine', 'giantSprinkler'].includes(what) ? [[0, 0, 1], [1, 0, 2], [0, 1, 3], [1, 1, 4]] : [[0, 0, true]];
        for (const [right, down, value] of parts) Object.assign(s.tiles[at(col + right, row + down)], { crop: null, tilled: false, [what]: value });
        s.bought[what] = (s.bought[what] ?? 0) + 1;
        if (what in s.power) s.power[what]++;
    }

    function house(s, col, row) {
        s.greenhouses.push({ at: at(col, row), on: true, lit: true, shape: null });
        s.bought.greenhouse = s.housesMost = s.greenhouses.length;
    }

    const PAINT = ['candyCane', 'mint', 'bumblebee', 'bubblegum', null, 'ladybird', 'snow', 'gold', 'midnight'];

    /** Buys a drone in the shop, as the player does, painted, with every upgrade when isBest. from: the tile it's at, or null for the barn's door. */
    function buyDrone(s, R, kind, from = null, isBest = false) {
        s.coins += 1e7;
        const result = R.apply(s, ['r', kind], s.time);
        s.coins -= 1e7;
        if (result?.no) throw new Error(`Can't buy ${kind}: ${result.no}`);
        const drone = s.drones.at(-1);
        drone.skin = PAINT[(s.drones.length - 1) % PAINT.length];
        if (isBest) for (const [id, { levels }] of Object.entries(trailer.CONFIG.droneUpgrades)) drone.upgrades[id] = levels.length - 1;
        if (from !== null) drone.tile = from;
        return drone;
    }

    const NIELS_MS = 333; // his box opens 833 ms after the farm is ready
    const FIELDS = ['corn', 'pumpkin', 'cabbage', 'tomato', 'wheat', 'chili', 'carrot', 'radish', 'lettuce'];

    /** The finished farm: 60x60 with fields of 9x9 between grass paths, greenhouses, turbines, panels and as many drones as there are. */
    function bigFarm({ R, CONFIG, now }, { middle }) {
        const s = farmOf({ R, CONFIG, now }, { size: [60, 60], chapter: 11, coins: 48250000, bought: { barn: 2, silo: 8, truck: 1, lab: 1, mill: 3, press: 3, kitchen: 3, powerHouse: 4, backpack: 1, boots: 1, arms: 1, trader: 1 } });
        s.vines.won = 0;
        for (let row = 0; row < 60; row++) for (let col = 0; col < 60; col++) {
            if (col % 10 === 9 || row % 10 === 9) { // the paths, which the drones are told to stay away from
                s.tiles[at(col, row)].avoid = Object.keys(CONFIG.drones);
                continue;
            }
            const patch = Math.floor(col / 10) + Math.floor(row / 10) * 6;
            const crop = FIELDS[(patch * 4 + Math.floor(row / 10)) % FIELDS.length];
            const isRipe = crop === 'pumpkin' || (row >= 30 && row < 40 && col >= 20 && col < 40) || luck(Math.floor(col / 3), Math.floor(row / 3) + patch) < 0.82;
            plant(s, R, at(col, row), crop, isRipe ? 1 : 0.6);
        }
        const clear = (col, row, wide) => { for (let y = 0; y < wide; y++) for (let x = 0; x < wide; x++) Object.assign(s.tiles[at(col + x, row + y)], { crop: null, tilled: false }); };
        for (const [x, y] of [[20, 20], [30, 20]]) for (let n = 0; n < 81; n++) s.tiles[at(x + n % 9, y + Math.floor(n / 9))].avoid = Object.keys(CONFIG.drones);
        clear(20, 20, 9); // the greenhouses, in a patch by the middle
        for (const [col, row] of [[20, 20], [25, 20], [20, 25], [25, 25]]) {
            house(s, col, row);
            for (let n = 0; n < 16; n++) plant(s, R, at(col + n % 4, row + Math.floor(n / 4)), n % 4 < 2 ? 'strawberry' : 'vanilla', 1);
        }
        clear(30, 20, 9); // and the power beside them
        for (let n = 0; n < 8; n++) put(s, 'turbine', 30 + (n % 4) * 2, 20 + Math.floor(n / 4) * 3);
        for (let n = 0; n < 40; n++) if (n % 9 < 8) put(s, 'panel', 30 + n % 9, 26 + Math.floor(n / 9) % 3);
        for (const [col, row] of [[13, 33], [33, 33], [43, 13], [23, 43], [43, 43], [13, 13]]) put(s, 'giantSprinkler', col, row);
        s.power.stored = R.batteryCap(s);
        s.chargers = ['fastCharger', 'fastCharger', 'fastCharger', 'charger', 'charger', 'charger', 'charger'];
        // They start around what the camera looks at, or 36 of them would hardly be seen on 3,600 tiles
        let n = 0;
        for (const [kind, { costs }] of Object.entries(CONFIG.drones)) for (const _ of costs) {
            const [col, row] = [n % 7 * 3 - 9 + luck(n, 1) * 2, Math.floor(n / 7) * 3 - 8 + luck(n, 2) * 2].map((off, way) => Math.round(Math.min(58, Math.max(1, middle[way] + off))));
            buyDrone(s, R, kind, at(col, row), true);
            n++;
        }
        for (const drone of s.drones) { // something for each of them to do right where it is
            const { jobs } = CONFIG.drones[drone.kind];
            for (let x = 0; x < 4; x++) {
                const i = drone.tile + x;
                const tile = s.tiles[i];
                if (!tile?.crop || tile.crop === 'pumpkin' || R.houseOf(s, i) !== -1) continue;
                if (jobs[0] === 'h') plant(s, R, i, tile.crop, 1);
                else if (jobs[0] === 'w') { plant(s, R, i, tile.crop, 0.4); tile.wetUntil = 0; }
                else if (jobs[0] === 't') Object.assign(tile, { crop: null, tilled: false });
                else if (jobs[0] === 'p') tile.crop = null;
            }
            for (const id of FIELDS) s.seeds[id] = 200;
        }
        return s;
    }

    /** The small farm of the first chapters: rows of crops, one kind each. */
    function smallFarm(tools, size, chapter, crops, options = {}) {
        const s = farmOf(tools, { size: [size, size], chapter, coins: 40, ...options });
        for (let row = 0; row < size; row++) for (let col = 0; col < size; col++) plant(s, tools.R, at(col, row), crops[Math.floor(row * crops.length / size)], 0.75 + luck(col, row) * 0.4);
        return s;
    }

    /** 15x15 in five broad rows. */
    function middleFarm(tools, crops = ['corn', 'tomato', 'wheat', 'carrot', 'cabbage'], options = {}) {
        const s = farmOf(tools, { size: [15, 15], chapter: 8, coins: 212400, bought: { barn: 1, silo: 5, truck: 1, lab: 1, mill: 1, press: 1, kitchen: 1, arms: 1 }, ...options });
        for (let row = 0; row < 15; row++) for (let col = 0; col < 15; col++) plant(s, tools.R, at(col, row), crops[Math.floor(row / 3)], 1);
        s.chargers = ['charger', 'charger'];
        for (const id of Object.keys(tools.CONFIG.crops)) s.seeds[id] = 50;
        return s;
    }

    // ----- What's used by more than one shot

    const mix = (from, to, part) => from + (to - from) * part;
    const ease = (part) => { const n = Math.min(1, Math.max(0, part)); return n * n * (3 - 2 * n); };

    /** The camera from one place to another over the shot: [column, row, how wide a tile is]. The width goes by how many times bigger, so a zoom is even. */
    function glide(t, ms, from, to, how = (part) => part) {
        const part = how(Math.min(1, ms / (t.shot.seconds * 1000)));
        t.camera(mix(from[0], to[0], part), mix(from[1], to[1], part), from[2] * (to[2] / from[2]) ** part);
    }

    // The close-ups are one long zoom, and so is the farm growing: each shot goes on from where the camera was in the one before. This is when each
    // one's own start is, in seconds into its zoom. It has to fit the 60 seconds in edit.py: when the shot begins there, less where in it that is
    const CLOSE_ZOOM = { from: [1.15, 1.2, 146], to: [1.3, 1.45, 191], seconds: 5, begins: { till: -0.1, plant: 1.1, water: 2.3, harvest: 3.6 } };
    const GROW_ZOOM = { from: [5.1, 4.2, 102], to: [5.1, 4.2, 113], seconds: 6, begins: { grow4: 0, grow6: 1.5, grow9: 3, grow12: 4.5 } };

    /** The camera in a shot that's a part of one of those. */
    function longZoom(t, ms, { from, to, seconds, begins }) {
        const part = (begins[t.name] + ms / 1000) / seconds;
        t.camera(mix(from[0], to[0], part), mix(from[1], to[1], part), from[2] * (to[2] / from[2]) ** part);
    }

    const CLOSE = (setup, cues) => ({ // the four close-ups: a 3x3 field, one tile
        at: DAY, seconds: 2.2, still: 0.75, zoom: 3,
        farm(tools) {
            const s = farmOf(tools, { size: [3, 3], chapter: 1, coins: 12, bought: { land: 0 } });
            s.seeds.wheat = 20;
            for (let n = 0; n < 9; n++) plant(s, tools.R, at(n % 3, Math.floor(n / 3)), 'wheat', n % 3 === 2 || n === 8 ? 0.35 : 0.7);
            setup(s, tools.R);
            return s;
        },
        setup(t) {
            t.walk(at(2, 1));
            t.scenes[0].face(SPOT);
            cues.before?.(t);
        },
        frame(t, ms) {
            longZoom(t, ms, CLOSE_ZOOM);
            t.cues(ms, cues.does(t));
        },
    });

    const SPOT = at(1, 2); // the tile that's worked on in the close-ups
    const jump = (size, chapter, crops, options) => ({
        at: DAY, seconds: 2,
        farm: (tools) => smallFarm(tools, size, chapter, crops, options),
        frame: (t, ms) => longZoom(t, ms, GROW_ZOOM),
    });

    /** The lab's strain, and the vines are what became of it. */
    const STRAIN = { crop: 'carrot', genes: { titan: 3, speed: 1 } };

    /**
     * A field with the strain that got out, in chapter 9, and its first root at the front edge, away from the buildings. turns: how many turns
     * the vines have had, by the game's own rules. crops: one for each three rows. Where the root comes up is luck, so it tries one seed after another.
     */
    function vineFarm(tools, wide, turns, crops) {
        const { R, CONFIG } = tools;
        for (let seed = 1; ; seed++) {
            const s = farmOf(tools, { size: [wide, wide], chapter: 9, coins: 340000, seed, bought: { barn: 1, silo: 4, truck: 1, lab: 1, mill: 1, press: 1, kitchen: 1, arms: 1, shears: 1 } });
            for (let row = 0; row < wide; row++) for (let col = 0; col < wide; col++) plant(s, R, at(col, row), crops[Math.floor(row / 3) % crops.length], 0.8 + luck(col, row) * 0.3);
            s.strains.push({ id: 'x1', ...structuredClone(STRAIN), madeAt: s.time - 1 });
            s.strainsMade = 1;
            s.vines.plant = { id: 'x1', ...structuredClone(STRAIN) };
            spreadNow(s, R);
            const [col, row] = spotOf(R.vineHeads(s)[0]);
            if (row !== wide - 1 || Math.abs(col - wide * 0.45) > 3) continue;
            for (let n = 1; n < turns; n++) spreadNow(s, R);
            s.vines.next = s.time + CONFIG.vineMs * 1000; // the next turn is when the shot says so
            s.vines.wave = 0; // then nothing in the picture gives away who writes the found pages (their footprints by day), and the vines spread just the same
            trailer.root = [col, row];
            return s;
        }
    }

    /** The vines' next turn comes now, and not in 20 seconds. */
    function spreadNow(s, R) {
        s.lastAction = s.time;
        s.vines.next = s.time + 1;
        R.advance(s, s.time + 2);
    }

    /** Takes the vines off the field again but for the first ones, so they can come one tile at a time in the shot, in the order they grew. */
    function takeOff(t, kept) {
        const { tiles, vines } = t.state;
        t.grown = vines.on.slice(kept).map((i) => [i, tiles[i]]);
        for (const [i, tile] of t.grown) tiles[i] = tile.vine.under;
        vines.on = vines.on.slice(0, kept);
    }

    /** The cues that bring them back. when(n): how far into the shot the nth comes, in ms. */
    const putBack = (t, when) => t.grown.map(([i, tile], n) => [when(n), () => {
        tile.vine.at = t.state.time;
        t.state.tiles[i] = tile;
        t.state.vines.on.push(i);
    }]);

    const spotOf = (i) => [i % STRIDE, Math.floor(i / STRIDE)];

    // ----- The shots

    window.TRAILER_SHOTS = {
        big: { // 0:00 the finished farm
            at: DAY, seconds: 5, zoom: 1.3,
            farm: (tools) => bigFarm(tools, { middle: [29, 33] }),
            setup: (t) => t.pass(500),
            frame: (t, ms) => glide(t, ms, [25, 35, 104], [30, 29, 90]),
        },
        nine: { // 0:03 the nine tiles
            at: DAY, seconds: 5, zoom: 1.5,
            farm: (tools) => farmOf(tools, { size: [3, 3], chapter: 1 }),
            setup: (t) => t.walk(at(2, 2)),
            frame: (t, ms) => glide(t, ms, [0.7, 1.1, 152], [0.9, 1.3, 164]),
        },
        niels: { // 0:06 he comes over and says hello
            at: DAY, seconds: 5, zoom: 1.75, hud: true,
            farm({ R, now }) { return R.newState(7, now); }, // a new game
            setup(t) {
                t.camera(1.4, 1.2, 150);
                t.pass(NIELS_MS); // he's on his way, and his box opens half a second into the shot
            },
            frame: (t) => t.camera(1.4, 1.2, 150),
        },
        till: CLOSE((s) => Object.assign(s.tiles[SPOT], { crop: null, tilled: false }), { does: (t) => [[350, () => t.tap(SPOT)]] }),
        plant: CLOSE((s) => Object.assign(s.tiles[SPOT], { crop: null }), {
            before: (t) => t.press('[data-farm-seeds] button', 'Wheat'),
            does: (t) => [[350, () => t.tap(SPOT)]],
        }),
        water: CLOSE((s, R) => {
            for (let n = 0; n < 9; n++) plant(s, R, at(n % 3, Math.floor(n / 3)), 'wheat', 0.45);
            s.tiles[SPOT].wetUntil = 0;
        }, { does: (t) => [[350, () => t.tap(SPOT, 2)]] }),
        harvest: CLOSE((s, R) => { for (let n = 0; n < 9; n++) plant(s, R, at(n % 3, Math.floor(n / 3)), 'wheat', n % 3 === 2 ? 0.35 : 1); }, { does: (t) => [[300, () => t.tap(SPOT)]] }),
        grow4: jump(4, 1, ['wheat', 'radish']), // 0:14 the farm jumps in size, and the buildings are repaired
        grow6: jump(6, 2, ['wheat', 'carrot', 'radish']),
        grow9: jump(9, 3, ['wheat', 'potato', 'carrot'], { bought: { silo: 1 } }),
        grow12: jump(12, 5, ['corn', 'tomato', 'wheat', 'carrot'], { bought: { silo: 3, barn: 1, truck: 1 } }),
        drone1: { // 0:20 the first one leaves the barn
            at: DAY, seconds: 3.5, zoom: 1.8,
            farm: (tools) => middleFarm(tools),
            setup: (t) => t.walk(at(4, 11)),
            frame(t, ms) {
                t.cues(ms, [[0, () => { buyDrone(t.state, t.R, 'harvestDrone').tile = at(1, 11); }]]);
                glide(t, ms, [0.6, 12, 148], [1.8, 11.2, 136], ease);
            },
        },
        drone3: {
            at: DAY, seconds: 3.5, zoom: 1.8,
            farm(tools) {
                const s = middleFarm(tools);
                for (const [n, kind] of ['harvestDrone', 'drone', 'harvestDrone'].entries()) buyDrone(s, tools.R, kind, at(3 + n * 2, 10 - n), true);
                return s;
            },
            setup: (t) => t.pass(400),
            frame: (t, ms) => glide(t, ms, [5, 9, 122], [6.2, 8.4, 114]),
        },
        drone10: {
            at: DAY, seconds: 5, zoom: 1.4,
            farm(tools) {
                const s = middleFarm(tools);
                const kinds = [...Array(5).fill('harvestDrone'), ...Array(5).fill('drone')];
                kinds.forEach((kind, n) => buyDrone(s, tools.R, kind, at(2 + (n * 5) % 13, 1 + Math.floor(n * 1.4)), true));
                return s;
            },
            setup: (t) => t.pass(400),
            frame: (t, ms) => glide(t, ms, [6.4, 7.6, 126], [7.2, 7, 112]),
        },
        giant: { // 0:28 nine pumpkins are one, and then it's harvested. The thumbnail is from here
            at: DAY, seconds: 4, zoom: 1.8,
            farm(tools) {
                const { R } = tools;
                const s = middleFarm(tools, ['corn', 'cabbage', 'tomato', 'wheat', 'carrot']);
                for (let n = 0; n < 9; n++) plant(s, R, at(6 + n % 3, 6 + Math.floor(n / 3)), 'pumpkin', 0.7);
                for (let n = 0; n < 48; n++) { // young ones around it, for the drones to water
                    const i = at(4 + n % 7, 4 + Math.floor(n / 7));
                    if (s.tiles[i].crop === 'pumpkin') continue;
                    plant(s, R, i, s.tiles[i].crop, 0.45);
                    s.tiles[i].wetUntil = 0;
                }
                for (let n = 0; n < 5; n++) buyDrone(s, R, 'waterDrone', at(5 + n, n % 2 ? 9 : 5), true);
                for (let n = 0; n < 2; n++) buyDrone(s, R, 'plantDrone', at(6 + n * 2, 7), true);
                return s;
            },
            setup(t) {
                t.walk(at(8, 9));
                for (let n = 0; n < 9; n++) { // ripe half a second into the shot
                    const tile = t.state.tiles[at(6 + n % 3, 6 + Math.floor(n / 3))];
                    Object.assign(tile, { at: t.state.time, grown: t.R.needs(tile) - 1500 });
                }
            },
            frame(t, ms) {
                glide(t, ms, [6.7, 6.9, 158], [6.7, 6.7, 178]);
                t.cues(ms, [[2050, () => t.tap(at(7, 8))]]);
            },
        },
        golden: {
            at: DAY, seconds: 2, zoom: 2,
            farm(tools) {
                const s = middleFarm(tools);
                s.golden = { tile: at(7, 5), kind: 'coins', until: s.time + 60000 };
                return s;
            },
            setup: (t) => t.walk(at(7, 7)),
            frame(t, ms) {
                glide(t, ms, [7, 5.6, 170], [7, 5.4, 186]);
                t.cues(ms, [[650, () => t.tap(at(7, 5))]]);
            },
        },
        mole: { // they only come when the sun is down
            at: DUSK, seconds: 2, still: 0.7, zoom: 2.6,
            farm(tools) {
                const s = middleFarm(tools);
                s.crowAt = Infinity;
                return s;
            },
            setup(t) {
                t.walk(at(8, 12));
                t.state.mole = { tile: at(7, 10), until: t.state.time + 9000 };
                t.state.moles++;
                t.pass(700);
            },
            frame(t, ms) {
                glide(t, ms, [7.3, 10.6, 170], [7.2, 10.5, 186]);
                t.cues(ms, [[750, () => t.tap(at(7, 10))]]);
            },
        },
        truck: {
            at: DAY, seconds: 2, zoom: 1.6,
            farm(tools) {
                const s = middleFarm(tools);
                const factory = tools.CONFIG.factories.findIndex(({ uses }) => uses.includes('corn') && uses.includes('tomato'));
                s.contract = { factory: Math.max(0, factory), wants: { corn: 900, tomato: 900 }, got: { corn: 70, tomato: 50 }, pays: 250000, rounds: 45, until: 45 };
                return s;
            },
            frame(t, ms) {
                glide(t, ms, [15.4, 0.4, 170], [15.3, 0.5, 184]);
                t.cues(ms, [0, 300, 600, 900, 1200, 1500].map((when) => [when, () => { // what the drones bring in goes straight to the contract
                    t.state.contract.got.corn += 20;
                    t.state.contract.got.tomato += 20;
                }]));
            },
        },
        pie: {
            at: DAY, seconds: 2.5, still: 1.15, zoom: 1.45, hud: 'popup',
            farm(tools) {
                const s = middleFarm(tools);
                s.bought.pantry = 2;
                Object.assign(s.silo, { pumpkin: 400, wheat: 900, corn: 300, carrot: 200, tomato: 200, onion: 200 });
                Object.assign(s.goods, { flour: 240, cornmeal: 60, pie: 90, bread: 40 });
                Object.assign(s.made, { flour: 800, pie: 90, bread: 40 });
                for (const id of ['pie', 'pie', 'bread']) {
                    const result = tools.R.apply(s, ['make', id, 1], s.time);
                    if (result.no) throw new Error(`Can't bake: ${result.no}`);
                }
                return s;
            },
            setup(t) {
                t.camera(7, 7, 110);
                t.press('[data-farm-open="goods"]');
                t.press('[data-farm-goods-tab="kitchen"]');
                t.pass(700);
                const { state } = t; // the first pies are nearly done, and come out 1.4 seconds into the shot
                const { kitchen } = state.machines;
                const early = kitchen.doneAt - state.time - 1400;
                kitchen.from -= early;
                kitchen.doneAt -= early;
            },
        },
        lab: { // 0:35 a new strain
            at: DAY, seconds: 5, zoom: 1.25, hud: 'popup',
            farm(tools) {
                const s = middleFarm(tools);
                Object.assign(s.researched, { speed: 5, yield: 3, titan: 3, taste: 3, health: 2, weeds: 2, stable: 1 });
                s.coins = 480000;
                return s;
            },
            setup(t) {
                t.press('[data-farm-open="lab"]');
                t.press('[data-farm-lab-tab="new"]');
                const list = document.querySelector('[data-farm-lab-crops]');
                list.value = STRAIN.crop;
                list.dispatchEvent(new Event('change'));
                t.pass(900);
            },
            frame(t, ms) {
                const more = (name) => () => {
                    const row = [...document.querySelectorAll('[data-farm-lab-genes] .farm-gene')].find((one) => one.textContent.includes(name));
                    row.querySelector('[data-by="1"]').click();
                };
                const { titan, speed } = t.CONFIG.genes;
                t.cues(ms, [[500, more(titan.name)], [1000, more(titan.name)], [1500, more(titan.name)], [2000, more(speed.name)], [3000, () => t.press('[data-farm-lab-make]')]]);
            },
        },
        strain: { // and a field of it
            at: DAY, seconds: 3, zoom: 1.3,
            farm(tools) {
                const { R } = tools;
                const s = middleFarm(tools);
                s.strains.push({ id: 'x1', ...structuredClone(STRAIN), madeAt: s.time - 1 });
                for (let row = 0; row < 15; row++) for (let col = 0; col < 15; col++) {
                    const i = at(col, row);
                    plant(s, R, i, STRAIN.crop, 1);
                    s.tiles[i].dna = { genes: { ...STRAIN.genes }, fails: null, failsAt: 0, failed: null, titan: luck(col, row) < 0.45 };
                    plant(s, R, i, STRAIN.crop, 1);
                }
                return s;
            },
            frame: (t, ms) => glide(t, ms, [6, 8, 140], [8, 6, 124]),
        },
        sprout: { // 0:41 night, and something comes up at the edge
            at: NIGHT, seconds: 5, still: 2.6, zoom: 2.2,
            farm: (tools) => vineFarm(tools, 18, 1, ['carrot', 'wheat', 'cabbage', 'wheat', 'carrot', 'cabbage']),
            setup(t) {
                takeOff(t, 0);
                t.walk(at(t.root[0] + 5, 12));
            },
            frame(t, ms) {
                const [col, row] = t.root;
                glide(t, ms, [col + 0.3, row - 0.9, 150], [col + 0.3, row - 1.1, 186]);
                t.cues(ms, putBack(t, (n) => (n === 0 ? 500 : 1500 + 900 * Math.log2(n)))); // slow, and then faster and faster
            },
        },
        vines: { // and then they're everywhere
            at: '2027-06-01T20:22:00Z', seconds: 4.5, zoom: 1.6,
            farm: (tools) => vineFarm(tools, 26, 40, ['cabbage', 'wheat', 'cabbage', 'radish']),
            setup(t) {
                takeOff(t, 9);
                t.walk(at(t.root[0] + 2, t.root[1] - 5));
            },
            frame(t, ms) { // in the game this takes some minutes, a turn every 20 seconds
                const [col, row] = t.root;
                glide(t, ms, [col + 1, row - 3.2, 158], [col + 0.5, row - 4, 122]);
                t.cues(ms, putBack(t, (n) => 3300 * (n / t.grown.length) ** 0.62));
            },
        },
        cut: { // 0:48 day again
            at: DAY, seconds: 5, zoom: 1.7,
            farm: (tools) => vineFarm(tools, 26, 40, ['cabbage', 'wheat', 'cabbage', 'radish']),
            setup(t) {
                t.goal = [t.root[0], t.root[1] - 3];
                t.walk(at(...t.goal));
            },
            frame(t, ms) {
                const [col, row] = t.goal;
                glide(t, ms, [col, row - 1.5, 128], [col, row - 1.5, 112]);
                const drones = [[-6, 3], [6, -3], [-7, 5], [7, -5], [-5, 5]].map(([cols, rows], n) => [n * 160, () => { buyDrone(t.state, t.R, 'weedDrone', at(col + cols, Math.min(25, row + rows)), true); }]);
                t.cues(ms, [...drones, ...[300, 950, 1600, 2250, 2900, 3550, 4200].map((when) => [when, () => { // the closest vine it can reach
                    const [scene] = t.scenes;
                    const { tiles, vines } = t.state;
                    const next = vines.on.filter((i) => tiles[i].vine.kind === 'vine' && scene.canReach(i)).sort((one, other) => scene.distance(one) - scene.distance(other))[0];
                    if (next !== undefined) t.tap(next);
                }])]);
            },
        },
        out: { // 0:52 the long zoom out, and the logo comes over the end of it at 0:57
            at: DAY, seconds: 10, still: 2.4,
            farm: (tools) => bigFarm(tools, { middle: [26, 28] }),
            setup: (t) => { t.walk(at(26, 29)); },
            frame(t, ms) {
                const part = ease(ms / 5000);
                t.camera(mix(26, 30, part), mix(29, 29, part), 190 * (28.5 / 190) ** part);
            },
        },
    };
})();
