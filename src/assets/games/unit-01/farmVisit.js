// Growth out of hand (games/growth-out-of-hand/): what the other farms look like when the player visits one they've bought (see "Buying farms" in farmRules.js).
// farm.js has the buttons and what the player does there ("Visiting a farm"), and farmScene.js draws it, as it draws the player's own.
//
// window.hbHubFarmVisit(canvas, CONFIG, state, n) makes the farm with that number in CONFIG.farms, and gives back:
//   scene                  its own scene on the canvas (farmScene.js), for the camera and the walking. The player's own farm keeps its scene
//   farm                   the farm as a game of its own, which the scene's functions take. It's only a picture: it's never played or saved
//   hello                  what its farmer says when the player gets there
//   draw(state, now, how)  draws it as it is now in the player's game, state. how: the scene's draw() options
//   drawFarmer(canvas)     the farmer's face, for the box they talk in
//   tilesOf(part)          the tiles of that part of the field, 0 to CONFIG.fieldParts - 1 (see "Running a bought farm" in farmRules.js), to show which one is meant
// hbHubFarmVisit.lookOf(icon) is that farm's part of LOOKS, and hbHubFarmVisit.drawFarmer(canvas, icon) draws its farmer's face: both for the Farms popup.
// hbHubFarmVisit.guestOf(icon) is what its scene takes as guest, and hbHubFarmVisit.dressed(look) the same for a look that isn't in LOOKS: the farms behind the start screen (farmTitle.js).
//
// Nothing about the field's tiles is in the save, only the crop the farm picks, when its next load is and what the player has chosen there (state.owned): the crop
// on each part of the field, the greenhouses, the drones and what's in the silo. So everything here follows those: the field grows
// from the last load to the next one, all of it is harvested when the load comes, and it changes with the crops. How each farm looks
// is in LOOKS, by its icon in CONFIG.farms.
(() => {
    /** That colour with some of another one in it, both as "#rrggbb". part: how much, 0 to 1. */
    function mix(colour, other, part) {
        const [one, two] = [colour, other].map((hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)));
        return `#${one.map((value, n) => Math.round(value + (two[n] - value) * part).toString(16).padStart(2, '0')).join('')}`;
    }
    const darker = (colour, part = 0.22) => mix(colour, '#000000', part);
    const lighter = (colour, part = 0.2) => mix(colour, '#ffffff', part);

    /** The names in COLOURS (farmScene.js) that a farm's few colours are for, with their light and dark sides. */
    function coloursOf({ barn, home, roof, shirt, trousers = '#3f6594', hat = '#77705a', hair, skin = '#eab691', meadow, tree }) {
        return {
            barn, barnDark: darker(barn), barnLine: darker(barn, 0.4), barnLight: lighter(barn),
            home, homeDark: darker(home, 0.18), tile: roof, tileLight: lighter(roof, 0.14), tileShade: darker(roof, 0.14), tileDark: darker(roof, 0.42),
            shirt, check: darker(shirt), denim: trousers, denimDark: darker(trousers), denimLight: lighter(trousers), flatCap: hat, flatCapDark: darker(hat, 0.26),
            hair, hairDark: darker(hair, 0.16), skin, skinDark: darker(skin, 0.15), cheek: mix(skin, '#d9502f', 0.24),
            ...(meadow ? { meadow, meadowLight: lighter(meadow, 0.06), meadowDark: darker(meadow, 0.13), blade: lighter(meadow, 0.22) } : {}),
            ...(tree ? { tree, treeLight: lighter(tree, 0.17), treeDark: darker(tree, 0.24) } : {}),
        };
    }

    const [OLD, YOUNG, WOMAN] = [{ hasBeard: true, hasStick: true }, {}, { hasLongHair: true }];

    // What each farm has. size: its field's columns and rows. barn: how many Bigger Barns, silos: how many bigger silos. things: what stands in the field, [what, column, row],
    // with the top left tile of the two that are 2x2. sprinklers: a sprinkler for every 4 tiles each way. mill: the column and row it stands on, where it's in the picture too. trees, rocks, hasStream, flowers: around the field (drawSurroundings()
    // in farmScene.js). colours: see coloursOf(). farmer: see NIELS in farmScene.js, or robot: an android's colours.
    // pitch, hello: what the farmer says in the Farms popup before the player has bought it, and after that, also when they visit
    const LOOKS = {
        greenAcres: {
            size: [12, 10], barn: 1, silos: 2, sprinklers: true, trees: 6, farmer: { hat: 'cap', ...OLD },
            colours: { barn: '#3c7138', home: '#e6dfc8', roof: '#5b6472', shirt: '#57984c', hat: '#4d6b3f', hair: '#8a6a4a' },
            pitch: 'My father ran this place, and his father before him. Buy it, and I\'ll keep it running for you.',
            hello: 'Welcome to Green Acres. We work as hard as we always did, and now you get a share of it.',
        },
        sunnySide: {
            size: [10, 10], barn: 1, silos: 1, things: [0, 2, 4, 6, 8].map((col) => ['panel', col, 0]), trees: 3, flowers: 700, farmer: { hat: 'straw', ...WOMAN },
            colours: { barn: '#e0a030', home: '#f4e3a8', roof: '#d9702f', shirt: '#f0953a', trousers: '#5d7f4a', hair: '#e2b34f' },
            pitch: 'Sun from morning to evening, and a view too. You could do a lot worse.',
            hello: 'Hello there! The sun always gets to us first. What can we do for you?',
        },
        oldMill: {
            size: [10, 8], barn: 0, silos: 0, mill: [6.4, -2.1], trees: 5, farmer: { hat: 'cap', ...OLD },
            colours: { barn: '#9b6a3e', home: '#e6e2d6', roof: '#6d5a48', shirt: '#8794a4', trousers: '#5b4a3a', hat: '#8a7a60', hair: '#f1efe8' },
            pitch: 'The mill still turns, and so do I. Mostly.',
            hello: 'Mind the sails. That mill is older than I am, and I\'m not young.',
        },
        windyHill: {
            size: [12, 10], barn: 1, silos: 1, things: [['turbine', 1, 1], ['turbine', 9, 1], ['turbine', 1, 7]], trees: 2, farmer: { hat: 'beanie', ...WOMAN },
            colours: { barn: '#5f8fb0', home: '#dfe8ec', roof: '#4d6b85', shirt: '#5fa8d6', hat: '#d9542b', hair: '#a5492f' },
            pitch: 'It never stops blowing up here. The turbines love it, and so will you.',
            hello: 'Hold on to your hat! It\'s always like this up here.',
        },
        redBarn: {
            size: [10, 10], barn: 2, silos: 3, sprinklers: true, trees: 4, farmer: { hat: 'straw', hasBeard: true },
            colours: { barn: '#c52f22', home: '#f1ede2', roof: '#7a2f26', shirt: '#d9342b', hair: '#5b3d28' },
            pitch: 'The barn needs a coat of paint. Buy the place, and I\'ll get it done.',
            hello: 'I painted the barn when I heard you were coming. It\'s red again.',
        },
        mapleFarm: {
            size: [10, 8], barn: 1, silos: 1, sprinklers: true, trees: 16, farmer: { hat: 'cap', ...WOMAN },
            colours: { barn: '#8a4a2c', home: '#e8d3ae', roof: '#8f3f28', shirt: '#e8622c', hat: '#a83a1c', hair: '#3a2416', skin: '#b67d55', meadow: '#4b5a30', tree: '#d9622a' },
            pitch: 'It\'s prettiest in the fall. Luckily, it\'s always fall here.',
            hello: 'Don\'t mind the leaves. I stopped raking them years ago.',
        },
        riverside: {
            size: [12, 8], barn: 0, silos: 2, hasStream: true, trees: 4, farmer: { hat: 'straw', ...OLD },
            colours: { barn: '#4f7f9c', home: '#eef0ea', roof: '#48708c', shirt: '#5fa8d6', trousers: '#4a5a48', hair: '#c9c4b8' },
            pitch: 'You can hear the stream from the porch. Whoever buys it, I\'m not going anywhere.',
            hello: 'Listen to the water for a minute. That\'s why I stayed when you bought the place.',
        },
        stonyField: {
            size: [8, 10], barn: 0, silos: 1, trees: 2, farmer: { hat: 'cap', hasBeard: true },
            rocks: [[-3.2, 3.4, 1.3], [-4.6, 4.6, 0.9], [-5.6, 2.2, 1.6], [2, -4.4, 1.5], [3.4, -5.2, 0.9], [-5, 7, 1.2], [2.6, 6.2, 1.1], [3.6, 7.2, 0.8]],
            colours: { barn: '#7d858e', home: '#c9ced3', roof: '#565e68', shirt: '#6e7a88', trousers: '#4c4f56', hat: '#4c4f56', hair: '#2b2622', meadow: '#4a5a42' },
            pitch: 'The soil is good. There are just a few stones in it.',
            hello: 'I\'ve picked stones out of this field for thirty years. There are plenty left if you want one.',
        },
        oakHollow: {
            size: [8, 8], barn: 1, silos: 0, sprinklers: true, trees: 22, farmer: { hat: 'beanie', hasBeard: true },
            colours: { barn: '#6b4a2f', home: '#cdb78c', roof: '#3f5a34', shirt: '#3f9138', trousers: '#5b4329', hat: '#6b4a2f', hair: '#a5602f', meadow: '#24492b', tree: '#2f6b31' },
            pitch: 'Buy it if you like, but the oaks stay.',
            hello: 'The oaks were here before any of us, so we plant around them.',
        },
        foxRun: {
            size: [12, 10], barn: 1, silos: 2, things: [['giantSprinkler', 5, 4]], trees: 8, farmer: { hat: 'cap', ...YOUNG },
            colours: { barn: '#d9641f', home: '#f1e6d6', roof: '#5b3d28', shirt: '#f0701f', trousers: '#5b3d28', hat: '#5b3d28', hair: '#d9702f' },
            pitch: 'There\'s a fox that comes with the place. I can\'t sell you one without the other.',
            hello: 'Have you seen the fox? No? Then the fox has seen you.',
        },
        longMeadow: {
            size: [6, 18], barn: 1, silos: 1, sprinklers: true, trees: 4, flowers: 560, farmer: { hat: 'straw', ...WOMAN },
            colours: { barn: '#b5718f', home: '#f6e4ea', roof: '#8a5a74', shirt: '#e58aa8', trousers: '#6a7fae', hair: '#4a3524', skin: '#8f5d3f', meadow: '#3a6b36' },
            pitch: 'It\'s long, it\'s narrow, and it could be all yours.',
            hello: 'It\'s a long walk from one end to the other. I sleep well at night.',
        },
        cloverFarm: {
            size: [10, 10], barn: 0, silos: 1, sprinklers: true, trees: 5, flowers: 640, farmer: { hat: 'cap', ...YOUNG },
            colours: { barn: '#f0ece0', home: '#cfe6b8', roof: '#3f9138', shirt: '#63c04e', hat: '#3f9138', hair: '#e2b34f', meadow: '#2f7038' },
            pitch: 'They say clover brings luck. So far it has mostly brought me clover.',
            hello: 'I looked for a four-leaf clover all morning, and then you came. That\'s close enough.',
        },
        northField: {
            size: [10, 10], barn: 1, silos: 2, trees: 12, flowers: 940, farmer: { hat: 'beanie', ...OLD },
            colours: { barn: '#8f2f23', home: '#8794a4', roof: '#3b4653', shirt: '#6e7a88', trousers: '#39465a', hat: '#dc2626', hair: '#f1efe8', meadow: '#4b665f', tree: '#2d5a50' },
            pitch: 'It\'s a bit fresh up here, but you get used to it. It only took me twenty years.',
            hello: 'Do you think it\'s cold? This is nothing. Come back in February.',
        },
        crowCreek: {
            size: [10, 8], barn: 0, silos: 1, hasStream: true, things: [['scarecrow', 2, 2], ['scarecrow', 7, 2], ['scarecrow', 2, 5], ['scarecrow', 7, 5]], trees: 7, farmer: { hat: 'straw', ...YOUNG },
            colours: { barn: '#4a4f5c', home: '#b9b4a4', roof: '#2f3540', shirt: '#38495e', trousers: '#3a3a40', hair: '#1f1a18', skin: '#c98f66', meadow: '#34543f' },
            pitch: 'The crows come with the farm. Nobody has told them it\'s for sale.',
            hello: 'The crows were here first. We have a deal, but only one of us keeps it.',
        },
        unit02: {
            size: [12, 12], barn: 1, silos: 3, sprinklers: true, hasLab: true, chargers: ['fastCharger', 'fastCharger'], drones: ['harvestDrone', 'plantDrone', 'waterDrone', 'tillDrone', 'feedDrone'],
            robot: { body: '#d3dbe4', shade: '#9fabb8', dark: '#6e7a88', number: '#2f7fb8', band: '#5fa8d6', unit: 2 },
            colours: { barn: '#8794a4', home: '#c5cdd8', roof: '#6e7a88', shirt: '#5fa8d6', hair: '#6e7a88' },
            pitch: 'I have calculated a fair price. It is the same as everyone else\'s.',
            hello: 'Hello, Unit 01. This farm runs at 100 percent. How is yours doing?',
        },
    };

    const WIDE = ['turbine', 'giantSprinkler']; // the things that are 2x2
    const CREW = ['harvestDrone', 'plantDrone', 'waterDrone']; // what the 1st, 2nd and 3rd drone the player buys for a farm look like
    const JOB = { harvestDrone: 'h', plantDrone: 'p', waterDrone: 'w', tillDrone: 't', feedDrone: 'f' }; // what each kind of drone does there
    const FLIGHT = [6000, 2600]; // the ms a drone is about each tile, and the part of that it's on its way
    const BURSTS = 14; // on how many tiles something flies up when the field is harvested

    const lookOf = (name) => LOOKS[name] ?? LOOKS.greenAcres; // for a new farm that has no look yet
    const dressed = (look) => ({ ...look, colours: coloursOf(look.colours) });
    const guestOf = (name) => dressed(lookOf(name));

    globalThis.hbHubFarmVisit = (canvas, CONFIG, state, n) => {
        const look = lookOf(CONFIG.farms[n].icon);
        const R = hbHubFarmRules({ ...CONFIG, sizes: [look.size] }); // the rules with a farm of that size
        const guest = guestOf(CONFIG.farms[n].icon);
        const scene = hbHubFarmScene(canvas, R, CONFIG, guest);
        const STRIDE = CONFIG.stride;
        const [cols, rows] = look.size;

        const farm = R.newState(state.seed, state.time);
        Object.assign(farm, {
            chapter: CONFIG.chapters.length, // so its barn and its house are in order
            shown: state.shown, skin: state.skin, hat: state.hat, off: state.off, // the player's own android, as it looks at home
            bought: { ...Object.fromEntries(['boots', 'backpack'].map((id) => [id, state.bought[id] ?? 0])), barn: look.barn, silo: look.silos, mill: look.mill ? 1 : 0, lab: look.hasLab ? 1 : 0 },
            chargers: look.chargers ?? [],
        });
        if (look.mill) farm.machines.mill.doneAt = Infinity; // its sails turn all the time
        const empty = farm.tiles.find(Boolean);

        let laid = null; // what the field is laid out for now: its beds as text
        let planted = []; // the tiles something grows on: [tile, how much sooner than the slowest it's ripe, 0 to 1, crop]
        let got = null; // what the farm had paid the player in the last picture, to tell when a load is sold

        /** The columns and rows of a part of the field, as [left, top, how many columns, how many rows]: the first two are at the back, where a greenhouse hides nothing. */
        function placeOf(part) {
            const [halfCols, halfRows] = [Math.ceil(cols / 2), Math.ceil(rows / 2)];
            const [right, down] = [part % 2, Math.floor(part / 2) % 2];
            return [right * halfCols, down * halfRows, right ? cols - halfCols : halfCols, down ? rows - halfRows : halfRows];
        }

        const tilesIn = ([left, top, wide, high]) => Array.from({ length: wide * high }, (_, k) => (top + Math.floor(k / wide)) * STRIDE + left + k % wide);

        /**
         * What grows where: [{place, crop, glass}], one bed for the whole field, or one for each part when the player has chosen something for them.
         * glass: whether one of the greenhouses the player has built stands over it.
         */
        function bedsOf(game) {
            const one = game.owned.find(({ farm: number }) => number === n);
            const own = game.farms[n];
            if (!one || (one.glass === 0 && one.field.every((crop) => crop === null))) return [{ place: [0, 0, cols, rows], crop: own, glass: false }];
            return one.field.map((crop, part) => ({ place: placeOf(part), crop: crop ?? own, glass: part < one.glass }));
        }

        /** The greenhouses over a bed: one over all of it, or the farmer's own of the usual size when it only grows there, as many as there's room for. */
        function housesOver({ place: [left, top, wide, high], crop, glass }) {
            const house = (col, row, shape) => ({ at: row * STRIDE + col, on: true, lit: true, shape });
            const size = CONFIG.greenhouseSize;
            if (!glass && !CONFIG.crops[crop].glass) return [];
            if (glass || wide < size || high < size) return [house(left, top, Array.from({ length: high }, () => [[0, wide]]))];
            const houses = [];
            for (let row = 0; row + size <= high; row += size) for (let col = 0; col + size <= wide; col += size) houses.push(house(left + col, top + row, null));
            return houses;
        }

        /** The field with those beds, and what else stands there where there's no greenhouse in the way. */
        function layOut(beds) {
            farm.greenhouses = beds.flatMap(housesOver);
            const isInside = (i) => R.houseOf(farm, i) !== -1;
            const things = new Map();
            for (const [what, col, row] of look.things ?? []) {
                const parts = WIDE.includes(what) ? [[0, 0, 1], [1, 0, 2], [0, 1, 3], [1, 1, 4]] : [[0, 0, true]];
                const at = parts.map(([right, down, value]) => [(row + down) * STRIDE + col + right, value]);
                if (!at.some(([i]) => isInside(i))) for (const [i, value] of at) things.set(i, [what, value]);
            }
            if (look.sprinklers) {
                for (let row = 1; row < rows; row += 4) for (let col = 1; col < cols; col += 4) if (!isInside(row * STRIDE + col)) things.set(row * STRIDE + col, ['sprinkler', true]);
            }
            farm.power.turbine = [...things.values()].filter(([what, value]) => what === 'turbine' && value === 1).length;
            planted = [];
            for (const { place, crop } of beds) {
                for (const i of tilesIn(place)) {
                    const thing = things.get(i);
                    const grows = !thing && (!CONFIG.crops[crop].glass || isInside(i));
                    farm.tiles[i] = { ...empty, tilled: grows, wetUntil: grows ? Infinity : 0, crop: grows ? crop : null, ...(thing ? { [thing[0]]: thing[1] } : {}) };
                    if (grows) planted.push([i, R.random(i, 1, 78), crop]);
                }
            }
        }

        /** The drones go from tile to tile, each at its own time. */
        function fly(now, bought) {
            const [each, on] = FLIGHT;
            farm.drones = [...(look.drones ?? []), ...CREW.slice(0, bought)].map((kind, no) => {
                const turn = Math.floor(now / each + no * 0.37);
                const from = Math.round((turn - no * 0.37) * each);
                const spot = (count) => planted[Math.floor(R.random(count, no + 1, 79) * planted.length)][0];
                return {
                    kind, no: no + 1, tile: spot(turn - 1), goal: spot(turn), there: from + on, next: from + each, job: JOB[kind], done: from,
                    charge: CONFIG.droneCharge, plug: -1, chargeFrom: 0, chargedAt: 0, skin: null, upgrades: { battery: 0, blades: 0, tools: 0 },
                };
            });
        }

        function draw(now, how, game) {
            const one = game.owned.find(({ farm: number }) => number === n);
            const paid = one?.got ?? 0;
            const isSold = got !== null && paid > got;
            if (isSold) { // the crops that were there go with the load, also when the farm picks another one in the same round
                const step = Math.max(1, Math.ceil(planted.length / BURSTS));
                planted.forEach(([i, , crop], k) => { if (k % step === 0) scene.burst(i, 'fruit', crop); });
                scene.float(Math.floor(rows / 2) * STRIDE + Math.floor(cols / 2), `+${(paid - got).toLocaleString('en-US')} ${paid - got === 1 ? 'coin' : 'coins'}`, true);
            }
            got = paid;
            const beds = bedsOf(game);
            const text = JSON.stringify(beds);
            if (text !== laid) {
                const before = new Map(planted.map(([i, , crop]) => [i, crop]));
                const isFirst = laid === null;
                laid = text;
                layOut(beds);
                if (!isFirst && !isSold) planted.filter(([i, , crop]) => before.get(i) !== crop).forEach(([i], k) => { if (k % 6 === 0) scene.burst(i, 'soil'); });
            }
            const kept = one ? R.keptPart(one) : 0;
            // With a full silo nothing is harvested, so all of it stands there ripe
            const part = kept >= 1 ? 1 : Math.min(1, Math.max(0, 1 - (R.nextLoad(game, n) - now) / (CONFIG.farmHarvest * CONFIG.marketMs)));
            for (const [i, luck] of planted) {
                const tile = farm.tiles[i];
                tile.grown = Math.floor(R.needs(tile) * Math.min(1, part * (1.08 + luck * 0.3)));
                tile.at = now;
            }
            // Its silo has what it keeps when it waits for a better price, and else it only fills up towards the next load
            const waits = one && (one.sellAt !== null || one.kept.length > 0);
            farm.silo = { [one?.kept[0]?.[0] ?? game.farms[n]]: Math.floor(R.siloCap(farm) * (waits ? kept : part * 0.9)) };
            fly(now, one?.drones ?? 0);
            scene.draw(farm, now, how);
        }

        const beds = bedsOf(state);
        laid = JSON.stringify(beds);
        layOut(beds);
        scene.stand(farm);
        scene.ownerComes(true);
        return { n, scene, farm, hello: look.hello, tilesOf: (part) => tilesIn(placeOf(part)), draw: (game, now, how) => draw(now, how, game), drawFarmer: (face) => hbHubFarmScene.farmerPicture(face, guest) };
    };
    Object.assign(globalThis.hbHubFarmVisit, { lookOf, guestOf, dressed, drawFarmer: (face, name) => hbHubFarmScene.farmerPicture(face, guestOf(name)) });
})();
