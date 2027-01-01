// Growth out of hand (games/growth-out-of-hand/): the farm behind the start screen. It's one of FARMS, picked at random each time. Each belongs to another android, with its own hat and paint, and
// it's at work there: it tills, plants and harvests, and its drones do their part. So there's something to look at at once, while farm.js gets the player's own farm.
//
// window.hbHubFarmTitle(canvas, CONFIG) makes it, and gives back:
//   scene                      its own scene on the canvas (farmScene.js), for the camera
//   farm                       the farm as a game of its own, which the scene's functions take
//   draw(passed, how)          does the work since the last picture, and draws it. passed: how many ms that is. how: the scene's draw() options
//   resume()                   nothing was drawn for a while, as the page was in the background
//
// It has a clock of its own, which starts at noon: at night it would be too dark to see anyone at work.
//
// What stays the same on a farm is in FARMS. Which crop grows on each patch of its field, how far that is and how full its silos are is drawn anew every time.
//
// It's only a picture, and never played or saved: the tiles are changed right here and not by a move in farmRules.js, so nothing goes wrong there (no crows, weeds or
// sickness), and nothing is bought, sold or counted. Each tile goes round and round: harvested, tilled, planted, watered, grown.
(() => {
    // The farms. As in LOOKS (farmVisit.js): size, barn, silos, chargers, things, trees, flowers, rocks, hasStream and colours. The meadow has to be dark enough for the menu's words, which are light.
    // unit: the number on its android's back. skin: one of CONFIG.androidSkins, or null for plain white. hat: one of CONFIG.androidHats, or null for the straw hat
    // drones: [what kind, one of CONFIG.droneSkins or null for its own colour], and enough of them to water it where there are no sprinklers
    // patch(col, row): which patch of the field that tile is in. Any numbers will do, and each patch gets one crop. PATH is grass that's left alone
    // sprinklers: enough of them to keep all of it wet
    // has: what else is bought, by its id in the shop. houses: the top left tile of each greenhouse. hasHome: there's a house on the other side of the road
    // look: the farm in LOOKS it is, with everything that isn't said here
    const PATH = -1;
    const FARMS = [
        { // two columns of each, and a lab
            look: 'unit02', unit: 2, hat: null, has: { lab: 1 }, sprinklers: false,
            drones: [['waterDrone', null], ['waterDrone', null]],
            patch: (col) => Math.floor(col / 2),
        },
        { // the red one, with everything in rows
            unit: 3, skin: 'barnRed', hat: 'cap', size: [10, 10], barn: 1, silos: 1, sprinklers: true, trees: 7, hasHome: true,
            drones: [['drone', 'candyCane'], ['drone', 'ladybird']],
            patch: (col, row) => Math.floor(row / 2),
            colours: { barn: '#c52f22', home: '#f1ede2', roof: '#7a2f26', shirt: '#d9342b', hair: '#5b3d28' },
        },
        { // the ranch, in big squares with a path between them
            unit: 4, skin: 'dairyCow', hat: 'cowboy', size: [11, 11], barn: 2, silos: 2, trees: 9, hasHome: true, chargers: ['charger', 'charger'],
            drones: [['waterDrone', 'midnight'], ['waterDrone', 'snow'], ['harvestDrone', 'snow']],
            patch: (col, row) => (col % 4 === 3 || row % 4 === 3 ? PATH : Math.floor(row / 4) * 3 + Math.floor(col / 4)),
            colours: { barn: '#7d5230', home: '#d9bd8c', roof: '#5b4329', shirt: '#9b6a3e', hair: '#5b3d28', meadow: '#3c5a2e', tree: '#5a7f35' },
        },
        { // the flower garden, in rings
            unit: 5, skin: 'lilac', hat: 'flowers', size: [9, 9], barn: 0, silos: 1, trees: 5, flowers: 520, hasHome: true,
            drones: [['waterDrone', 'bubblegum'], ['drone', 'bubblegum'], ['plantDrone', 'mint']],
            patch: (col, row) => Math.min(col, row, 8 - col, 8 - row),
            colours: { barn: '#b5718f', home: '#f6e4ea', roof: '#8a5a74', shirt: '#e58aa8', hair: '#4a3524', meadow: '#305f36' },
        },
        { // the power plant
            unit: 6, skin: 'bumblebee', hat: 'hardHat', size: [12, 12], barn: 1, silos: 2, has: { powerHouse: 3 }, trees: 2, chargers: ['fastCharger', 'fastCharger', 'fastCharger'],
            things: [['turbine', 0, 0], ['turbine', 5, 0], ['turbine', 10, 0], ...[2, 3, 4, 7, 8, 9].map((col) => ['panel', col, 0]), ...[2, 3, 4, 7, 8, 9].map((col) => ['panel', col, 1])],
            drones: [['waterDrone', 'bumblebee'], ['waterDrone', 'bumblebee'], ['waterDrone', 'bumblebee'], ['tillDrone', 'midnight']],
            patch: (col, row) => (row < 2 ? PATH : Math.floor((row - 2) / 5) * 4 + Math.floor(col / 3)),
            colours: { barn: '#e0a030', home: '#c9ced3', roof: '#4c5560', shirt: '#f0953a', hair: '#2b2622', meadow: '#38523a' },
        },
        { // up north, with slanting stripes as on a candy cane
            unit: 7, skin: null, hat: 'santa', size: [10, 10], barn: 1, silos: 2, trees: 16, flowers: 960, hasHome: true,
            drones: [['waterDrone', 'candyCane'], ['waterDrone', 'snow'], ['drone', 'candyCane']],
            patch: (col, row) => Math.floor((col + row) / 2),
            colours: { barn: '#8f2f23', home: '#8794a4', roof: '#39465a', shirt: '#6e7a88', hair: '#f1efe8', meadow: '#3a574f', tree: '#2d5a50' },
        },
        { // the fine old estate, with its own mill, press and kitchen
            unit: 8, skin: 'nightShift', hat: 'topHat', size: [12, 10], barn: 1, silos: 3, has: { mill: 1, press: 1, kitchen: 1 }, sprinklers: true, trees: 3, hasHome: true,
            drones: [['harvestDrone', 'midnight'], ['plantDrone', 'gold']],
            patch: (col, row) => Math.floor(row / 5) * 3 + Math.floor(col / 4),
            colours: { barn: '#4a4f66', home: '#e6e2d6', roof: '#2f3540', shirt: '#38495e', hair: '#1f1a18', meadow: '#2a4f3a' },
        },
        { // the richest of them, where the drones do nearly all of it
            unit: 9, skin: 'gold', hat: 'crown', size: [12, 11], barn: 2, silos: 6, has: { lab: 1 }, things: [['giantSprinkler', 2, 4], ['giantSprinkler', 8, 4]],
            chargers: ['fastCharger', 'fastCharger', 'fastCharger', 'fastCharger'], trees: 2,
            drones: [['harvestDrone', 'gold'], ['tillDrone', 'gold'], ['plantDrone', 'gold'], ['drone', 'gold'], ['feedDrone', 'gold']],
            patch: (col, row) => Math.floor(row / 4) * 4 + Math.floor(col / 3),
            colours: { barn: '#f0ece0', home: '#f4e3a8', roof: '#b98a1c', shirt: '#ffd84a', hair: '#e2b34f' },
        },
        { // the greenhouses
            unit: 10, skin: 'moonlight', hat: 'beanie', size: [11, 8], barn: 0, silos: 2, has: { powerHouse: 2 }, houses: [[1, 1], [6, 1]], trees: 6,
            drones: [['waterDrone', 'mint'], ['harvestDrone', 'mint'], ['drone', 'mint']],
            patch: (col, row) => (row > 5 ? 3 + Math.floor(col / 6) : row === 0 || row === 5 ? 0 : col === 5 ? 1 : 2),
            colours: { barn: '#4f7f9c', home: '#eef0ea', roof: '#48708c', shirt: '#5fa8d6', hair: '#c9c4b8', meadow: '#2b5548' },
        },
        { // the smallest one, which has only just started
            unit: 11, skin: 'field', hat: null, size: [7, 6], barn: 0, silos: 0, things: [['scarecrow', 3, 2]], trees: 8, hasHome: true,
            rocks: [[-3.2, 3.4, 1.3], [-4.6, 4.6, 0.9], [2, -4.4, 1.5], [3.4, -5.2, 0.9]],
            drones: [['waterDrone', null]],
            patch: (col) => col,
            colours: { barn: '#9b6a3e', home: '#e6e2d6', roof: '#6d5a48', shirt: '#8794a4', hair: '#f1efe8' },
        },
        { // long and narrow, by the stream. This one has jump boots
            unit: 12, skin: 'sky', hat: 'beanie', size: [6, 16], barn: 1, silos: 1, has: { boots: 1 }, hasStream: true, trees: 5, hasHome: true,
            drones: [['waterDrone', 'ladybird'], ['waterDrone', 'ladybird'], ['tillDrone', 'ladybird']],
            patch: (col, row) => Math.floor(row / 2),
            colours: { barn: '#5f8fb0', home: '#dfe8ec', roof: '#4d6b85', shirt: '#5fa8d6', hair: '#a5492f' },
        },
        { // where it's always fall, with small squares like a quilt
            unit: 13, skin: null, hat: 'cowboy', size: [12, 9], barn: 1, silos: 1, has: { backpack: 1 }, things: [['scarecrow', 4, 4], ['scarecrow', 7, 4]], trees: 18, hasHome: true,
            drones: [['waterDrone', 'midnight'], ['drone', 'bumblebee'], ['drone', 'midnight']],
            patch: (col, row) => Math.floor(row / 3) * 4 + Math.floor(col / 3),
            colours: { barn: '#8a4a2c', home: '#e8d3ae', roof: '#8f3f28', shirt: '#e8622c', hair: '#3a2416', meadow: '#4b5a30', tree: '#d9622a' },
        },
    ];
    const WIDE = ['turbine', 'giantSprinkler']; // the things that are 2x2
    const SPRINKLER_APART = 3; // a sprinkler waters the 8 tiles around it
    const GROWN = [1.15, -0.2]; // how far the patches have grown in the first picture, spread out evenly from the one that's furthest to the last one: 1 is ripe, and below 0 it isn't planted yet. So there's always something to harvest
    const APART = 0.12; // and how much that differs from tile to tile in a patch
    const GROW_PART = 0.5; // from watered to ripe, for all crops: this part of the time it takes everyone who works there to come round
    const JOBS = ['h', 't', 'p', 'w', 'f']; // what can be done here: see needs
    const FEED = 'quickGrow'; // what the fertilizer drones put on the tiles
    const PACE = 0.6; // how fast it walks, as a part of what the player's android does. It's in no hurry
    const CLOSE = 0.9; // it works on a tile from this many tiles away
    const WORK_MS = 650; // on each tile, with the time to look at it
    const WALK_MS = 300; // and about this long on its way to the next one
    const SWING_MS = { h: 1, t: 1, p: 160 }; // how long into that the tile changes, in the middle of the swing. A harvest and tilling at once, as the scene waits for the sickle and the hoe
    const TOOLS = { h: 'sickle', t: 'hoe', p: 'hand' }; // what it does to a tile, as the moves in farmRules.js, and with what
    const BURSTS = { p: 'leaf' };
    const OTHER_JOB = 4; // a tile with something else to do has to be this many tiles closer, so it does a row of the same first
    const FLY_MS = 1900; // a drone's way to its next tile
    const SPRAY_MS = 700; // and its time over it

    let last = -1; // the farm that was there the last time, when the player comes back to the start screen

    /** The same things in a random order. */
    function shuffled(things) {
        const left = [...things];
        return things.map(() => left.splice(Math.floor(Math.random() * left.length), 1)[0]);
    }

    /** One of FARMS, but not the one that was there the last time. */
    function pickFarm() {
        const others = FARMS.map((_, n) => n).filter((n) => n !== last);
        last = others[Math.floor(Math.random() * others.length)];
        const own = FARMS[last];
        return own.look ? { ...hbHubFarmVisit.lookOf(own.look), ...own } : own;
    }

    globalThis.hbHubFarmTitle = (canvas, CONFIG) => {
        const own = pickFarm();
        const guest = { ...hbHubFarmVisit.dressed(own), works: true, robot: { ...(own.robot ?? CONFIG.androidSkins[own.skin]), unit: own.unit } };
        const [cols, rows] = own.size;
        const R = hbHubFarmRules({ ...CONFIG, sizes: [own.size] }); // the rules with a farm of that size
        const scene = hbHubFarmScene(canvas, R, CONFIG, guest);
        const { stride: STRIDE, crops: CROPS } = CONFIG;

        const DAY_MS = 86400000;
        const today = R.sunTimes(Math.floor(Date.now() / DAY_MS) * DAY_MS);
        let now = Math.floor((today[0] + today[1]) / 2);
        const farm = R.newState(2, now);
        Object.assign(farm, {
            chapter: CONFIG.chapters.length, // so its barn is in order
            bought: { barn: own.barn, silo: own.silos, ...own.has },
            chargers: own.chargers ?? [],
            hat: own.hat,
            greenhouses: (own.houses ?? []).map(([col, row]) => ({ at: row * STRIDE + col, on: true, lit: true, shape: null })),
            crowAt: Infinity,
            goldenAt: Infinity,
        });
        if (own.has?.mill) farm.machines.mill.doneAt = Infinity; // its sails turn all the time
        farm.power.stored = R.batteryCap(farm);

        const things = [...own.things ?? []];
        if (own.sprinklers) for (let row = 1; row < rows; row += SPRINKLER_APART) for (let col = 1; col < cols; col += SPRINKLER_APART) things.push(['sprinkler', col, row]);
        for (const [what, col, row] of things) {
            farm.bought[what] = (farm.bought[what] ?? 0) + 1;
            if (what in farm.power) farm.power[what]++;
            const parts = WIDE.includes(what) ? [[0, 0, 1], [1, 0, 2], [0, 1, 3], [1, 1, 4]] : [[0, 0, true]];
            for (const [right, down, value] of parts) farm.tiles[(row + down) * STRIDE + col + right][what] = value;
        }

        // ----- What grows where, and how far it is

        const patches = new Map(); // which one => its tiles
        farm.tiles.forEach((tile, i) => {
            if (!tile || R.isTaken(tile)) return;
            const house = R.houseOf(farm, i);
            const patch = house === -1 ? own.patch(i % STRIDE, Math.floor(i / STRIDE)) : `house ${house}`;
            if (patch !== PATH) patches.set(patch, [...patches.get(patch) ?? [], i]);
        });
        const field = [...patches.values()].flat(); // the tiles where something grows
        const isWatered = new Set(field.filter((i) => R.isWet(farm, i, now))); // by a sprinkler

        // The crops that can grow there, in a random order and each as often as the others. Moonmelons sleep in the daytime, and the Vine Berry is a surprise of the story
        const cropsFor = (isGlass) => shuffled(Object.keys(CROPS).filter((id) => Boolean(CROPS[id].glass) === isGlass && !CROPS[id].night && !CROPS[id].stump));
        const [outdoors, underGlass] = [cropsFor(false), cropsFor(true)];
        for (const [patch, tiles] of patches) {
            const crops = R.houseOf(farm, tiles[0]) === -1 ? outdoors : underGlass;
            const plant = () => {
                const crop = crops.shift();
                crops.push(crop);
                for (const i of tiles) farm.tiles[i].crop = crop;
            };
            plant();
            if (R.giants(farm).some((corner) => corner !== -1)) plant(); // 3x3 pumpkins would be a giant one, and here each tile is harvested by itself
        }

        const grown = new Map(); // how far the crop on each tile is, 1 when it's ripe
        const [most, least] = GROWN;
        shuffled([...patches.values()]).forEach((tiles, n) => {
            const part = most - (most - least) * n / Math.max(1, patches.size - 1);
            for (const i of tiles) {
                const tile = farm.tiles[i];
                const is = part + (Math.random() - 0.5) * APART;
                Object.assign(tile, { replant: tile.crop, tilled: is > -0.1 });
                if (is <= 0) tile.crop = null;
                else tile.wetUntil = Infinity;
                grown.set(i, Math.max(0, is));
            }
        });
        for (const id of outdoors.slice(0, 3)) farm.silo[id] = Math.floor(R.siloCap(farm) * (0.08 + Math.random() * 0.22));

        // ----- The work

        // What each of JOBS is there for: whether tile i needs it
        const needs = {
            h: (i) => farm.tiles[i].crop !== null && grown.get(i) >= 1,
            t: (i) => farm.tiles[i].crop === null && !farm.tiles[i].tilled,
            p: (i) => farm.tiles[i].crop === null && farm.tiles[i].tilled,
            w: (i) => farm.tiles[i].crop !== null && !isGrowing(i),
            f: (i) => farm.tiles[i].crop !== null && farm.tiles[i].fed === null && grown.get(i) < 1,
        };

        /** Whether the crop on tile i has the water it needs, if it needs any. */
        function isGrowing(i) {
            const { crop, wetUntil } = farm.tiles[i];
            return CROPS[crop].noWater || wetUntil > 0 || isWatered.has(i);
        }

        /** One of JOBS is done on tile i. */
        function finish(job, i) {
            const tile = farm.tiles[i];
            if (job === 'h') Object.assign(tile, { crop: null, tilled: false, wetUntil: 0, fed: null });
            else if (job === 't') tile.tilled = true;
            else if (job === 'p') tile.crop = tile.replant;
            else if (job === 'w') tile.wetUntil = Infinity;
            else if (job === 'f') tile.fed = FEED;
            if (job === 'h' || job === 'p') grown.set(i, 0);
        }

        const does = Object.keys(TOOLS); // what the android does
        const doneBy = (kind) => CONFIG.drones[kind].jobs.filter((job) => JOBS.includes(job)); // and that kind of drone
        // How many tiles they all get done a ms, and from that how long a crop takes, so there's always something to do and something that grows, also on a farm with many drones
        const speed = 1 / (WORK_MS + WALK_MS) + own.drones.filter(([kind]) => doneBy(kind).some((job) => does.includes(job))).length / (FLY_MS + SPRAY_MS);
        const GROW_MS = GROW_PART * field.length * does.length / speed;

        farm.drones = own.drones.map(([kind, skin], n) => ({
            kind, skin, no: n + 1, tile: field[Math.floor(field.length * (n + 1) / (own.drones.length + 1))], goal: -1, there: 0, next: 0, job: doneBy(kind)[0], done: 0,
            charge: CONFIG.droneCharge, plug: -1, chargeFrom: 0, chargedAt: 0, upgrades: { battery: 0, blades: 0, tools: 0 },
        }));

        /** The best tile for someone who can do those jobs, as [tile, job], or null without any: the one with the lowest number. Nobody goes where somebody else already does. */
        function nextJob(jobs, of) {
            const taken = new Set([goal, ...farm.drones.map((drone) => drone.goal)]);
            let [lowest, found] = [Infinity, null];
            for (const i of field) {
                if (taken.has(i)) continue;
                const its = jobs.find((one) => needs[one](i));
                if (!its) continue;
                const is = of(i, its);
                if (is < lowest) [lowest, found] = [is, [i, its]];
            }
            return found;
        }

        let goal = -1; // the tile the android is on its way to or works on
        let job = 'h'; // what it does there, or did last
        let worked = -1; // for how many ms it has worked on that tile, or -1 while it walks there

        function work(passed) {
            if (goal === -1) {
                const next = nextJob(does, (i, its) => scene.distance(i) + (its === job ? 0 : OTHER_JOB));
                if (!next) return; // all of it grows
                [goal, job] = next;
                worked = -1;
            }
            if (worked === -1) {
                if (scene.distance(goal) > CLOSE) {
                    scene.walkTo(goal, PACE);
                    return;
                }
                scene.steer(0, 0);
                scene.face(goal);
                scene.work(TOOLS[job]);
                worked = 0;
                return;
            }
            const before = worked;
            worked += passed;
            if (before < SWING_MS[job] && worked >= SWING_MS[job]) {
                if (job === 'h') scene.harvest(scene.cropOn(farm, goal, now));
                else if (job === 't') scene.till([goal]);
                else scene.burst(goal, BURSTS[job]);
                finish(job, goal);
            }
            if (worked >= WORK_MS) goal = -1;
        }

        function fly() {
            for (const drone of farm.drones) {
                if (drone.goal !== -1) {
                    if (now < drone.next) continue;
                    finish(drone.job, drone.goal);
                    Object.assign(drone, { tile: drone.goal, goal: -1, done: now }); // the scene sees that it's done, and shows it
                }
                const [col, row] = [drone.tile % STRIDE, Math.floor(drone.tile / STRIDE)];
                const next = nextJob(doneBy(drone.kind), (i) => Math.hypot(i % STRIDE - col, Math.floor(i / STRIDE) - row));
                if (next) Object.assign(drone, { goal: next[0], job: next[1], there: now + FLY_MS, next: now + FLY_MS + SPRAY_MS });
            }
        }

        function draw(passed, how) {
            now += passed;
            if (!how.still) { // or else everybody stands where they are
                work(passed);
                fly();
            }
            for (const i of field) {
                const tile = farm.tiles[i];
                if (tile.crop === null) continue;
                if (!how.still && isGrowing(i)) grown.set(i, grown.get(i) + passed / GROW_MS);
                tile.grown = Math.floor(R.needs(tile) * Math.min(1, grown.get(i)));
                tile.at = now;
            }
            scene.draw(farm, now, how);
        }

        scene.stand(farm);
        return { scene, farm, draw, resume: () => scene.resume(farm, now) };
    };
})();
