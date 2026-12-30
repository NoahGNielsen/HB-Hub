// Growth out of hand's picture (games/growth-out-of-hand/): the patch, the crops, the android and the drones on a canvas, in 2.5D. It only draws what it's
// given and says which tile a point is on: the game itself is in farmRules.js, and farm.js is what the player does.
//
// window.hbHubFarmScene(canvas, R, CONFIG, guest) gives back (R is the rules). guest is only there for one of the other farms, when the player visits it
// (farmVisit.js, which has what's in it: see LOOKS there): that farm's colours and what stands on it, with its farmer instead of Niels. The farms behind the start screen are guests too
// (FARMS in farmTitle.js), and their own android (guest.robot) works there instead of the player's (guest.works). Each farm shown has a scene of its own:
//   draw(s, now, options)          draws the game s as it is at that time. options: {hover, area, square, house, point, tool, still, bars, plan, draft, covered, talks, ratio, plain}
//     The drones (s.drones) fly to the tile each one is going to work on, sink down over it while they work, and bits fly
//     when the job is done, or to the charger they're at (see "The drones"). A crow (s.crow) pecks at its crop and flies in and away,
//     with a few more circling over it (see "The crows"), and at night a mole (s.mole) digs under one (see "The moles") and fireflies show the way to it and to a
//     golden crop (see "The fireflies"). The vines of chapter 9 creep over the tiles (see "The vines"), with an arrow at the edge of the
//     picture to each root that's outside it. Trucks come to the loading station by the silo for a contract, and are filled there with what's
//     delivered (see "The trucks"). The greenhouses of chapter 10 stand over the tiles, and glow at night while they have power (see "The greenhouses")
//     hover, area: a tile with an outline (dashed when it's too far away), and the tiles the tool would also work on.
//     square: the top left tile of the 2x2 of a giant sprinkler or a wind turbine, which then has the outline instead of hover, or -1
//     house: where a greenhouse is about to be put down, {at: its first tile, shape: a custom one's (see "Greenhouses" in farmRules.js) or null, isOk: whether it can stand there,
//       bad: the tiles with something in the way of a custom one, moves: the number of the one that's being moved or changed, or -1}, or null. at is -1 when nothing is left of the one that's being changed
//     point: a tile with an arrow over it
//     tool: what the android holds (hand, can, shovel, weeder, sprinkler, giantSprinkler, scarecrow, panel, turbine or fertiliser). still: nothing moves by itself
//     bars: whether growing crops have their bar
//     ratio: how many of the canvas's pixels there are to a CSS pixel. plain: without the grass, the glow, the rain and other things that are only there to look at
//     plan: draws the drone plan instead of what's on the farm now (see "The drone plan"): {area, what, value}, the tiles that
//     are being dragged over and what they'd get, as in the move "l" in farmRules.js
//     draft: the player is drawing a greenhouse on the farm
//     Niels' house is on the other side of the road, and he has done more about it for each of the first chapters (paintHome()), and about the barn (paintBarn()) and the first silo (paintOldSilo()). The mill, the press and the kitchen are ruins until they're bought (paintMillRuin()...)
//     talks: Niels is saying something, so there's a small bubble over him
//     covered: a popup is over the farm, so the truck for a new contract waits with driving in until it can be seen
//   resize(open)                   the canvas has another size on the page. open: {left, top, width, height}, the part of it (CSS
//                                  pixels) with no buttons over it. The camera's middle is the middle of that, not of the canvas
//   tileAt(s, x, y), pointOf(tile) the number of the tile at a point on the canvas (CSS pixels) or -1, and the other way
//   nearestTile(s, x, y)           the same as tileAt(), but the closest tile for a point outside the patch
//   buildingAt(s, x, y)            what can be clicked beside the patch at that point: 'barn', 'silo' (any of them), 'lab' (once it's bought), 'mill', 'press', 'kitchen' (on the player's own farm also before that, when they're ruins), 'powerHouse' (once it's bought), 'station' (the
//                                  loading station or its truck, once the truck is bought), 'home' (Niels' house, while he's in it) or null
//   fit(s, glide, isWhole)         the whole patch in the middle, close enough to work on it, with the loading station and Niels' house beside it once the truck
//                                  is bought, and the DNA Lab behind it (not on a small canvas). The mill, the press and the kitchen are beside the patch, where there's room for them already. glide: moves there instead of
//                                  jumping. isWhole: all of a big patch, however small that makes it
//   zoom(factor, x, y, glide)      zooms, and what's at that point on the canvas stays there. Without a point it's around the middle
//   grab(), pan(x, y), drop()      a drag that moves the picture: a finger or the mouse goes down (true when that stopped a picture that
//                                  was still sliding), moves that far, and lets go. The picture slides on a little when it was let go of in the middle of a move
//   lookAt(tile)                   goes over to that tile, close up
//   stand(s), steer(x, y)          puts the android in the middle of the patch, and which way it walks from now on: right and
//                                  down on the screen, up to 1 in all, and 0, 0 to stop. The camera follows it (see follow()). While the
//                                  player marks tiles (plan or draft) it stands still and the camera moves that way instead
//   walkTo(tile, pace)             the same as steer(), towards that tile. pace: how fast, up to 1. It doesn't stop there by itself
//   isWalking(), standsOn()        whether it walks (or the keys move the camera), and the tile it stands on
//   isMoving()                     whether it walks or the camera is still on its way somewhere, so other tiles come under the mouse,
//                                  or, without the gliding, the picture isn't sharp yet and has to be drawn again
//   middleTile(s)                  the tile in the middle of the open part of the picture, which the keys work on while the player marks tiles
//   distance(tile), canReach(tile) how many tiles away the middle of that tile is, and whether it's close enough to work on
//                                  (further with Long Arms in the game drawn last). It's the same at every zoom
//   face(tile), work(tool)         turns it towards the tile, and a swing with that tool. It shows its back after walking up
//                                  the screen, until it walks another way or works on a tile further down
//   float(tile, text, isGolden, coins, wait)  a text flying up from a tile, with the coins it gave under it when there are any. wait: that many ms from now
//   cropOn(s, tile, now)           what the ripe crop there looks like, asked before it's harvested, for
//   harvest(look, how)             the crop being cut (see "The harvest"), together with work('sickle'). how: {kind: what the golden crop on it gave, isCut: false when that was all, isDrone}.
//                                  A drone in the game that's drawn does it by itself. GIANT_WAIT is how many ms later a giant has fallen apart, for float()'s wait
//   tally(tile, count, coins, fibre, combo)  what a harvest gave, in one text that counts up when they come right after each other. combo: 0 to 1
//   till(tiles), weed(tile)        those tiles were just tilled, or the weeds on that one pulled (see "Tilling and weeding"), together with work('hoe') or work('weeder'). A drone
//                                  in the game that's drawn does it by itself
//   resume(s, now)                 nothing was drawn for a while, as the page was in the background: the next picture is the game
//                                  as it is now, without the drones, the trucks and the rest hurrying there from where they were
//   takeContract(contract)         the player just took that one: its trucks can then be filled even when the silo had all of it,
//                                  so that it's over before it's drawn
//   isFalling()                    whether the heart of the vines is still about falling
//   ownerComes(), ownerLeaves()    Niels, who owns the farm, comes walking to the android from his house (or from outside the picture, when that's closer), or goes home again (see "Niels").
//                                  While he's there he comes along when the android walks away from him
//   ownerOpens()                   he comes out of his house and stops on the path in front of it, when he was in it. ownerComes() and ownerLeaves() go on from there
//   isOwnerHere(), isOwnerAround() whether he stands by the android (or outside his house after ownerOpens()), and whether he's on the farm at all
//   (hbHubFarmScene.androidPicture(canvas, pose) draws just the android, for the Android popup, hatPicture() and paintPicture() its hats and cans of paint, and ownerPicture(canvas, face) Niels' face, for his talks.
//   hbHubFarmScene.siloStage(s) is how far Niels is with fixing the first silo in that game: 0 is a bit broken, 1 patched up and 2 finished, from chapter 3)
//   barnStage(s)                   the same for the barn: 0 is falling apart, 1 patched up, 2 with a new roof and its front painted, and 3 finished (from chapter 4, or once a Bigger Barn is bought)
//   earshot(tile), hum(s, now)     for the sounds (farmSounds.js): how well something on that tile can be heard, and how much there is to hear of the drones and the
//                                  trucks in the game s, as {drones, trucks}. Each is {near, aside}: near is 0 (far outside the picture) to 1, aside -1 (left) to 1
//   burst(tile, kind, id)          bits flying: soil, water, leaf, weed, sick, gold, fruit (of that crop), vine (in the colours of that crop) or fertiliser (of that kind)
//
// Over it all comes the weather at that time (R.weatherFor(), see "Weather" in farmRules.js): rain falling, the sun's glow
// or a drought's haze, on the screen and not in the world, so it's the same at every zoom (see "The weather"). While the sun
// is down (R.sunTimes()) it's dark, with light around the android (unless the player has turned it off) and the buildings, but not the drones (see "Day and night").
//
// The world is in its own pixels: a tile is a diamond TILE_W wide and TILE_H high, and tile 0 is at 0, 0 with the columns
// going down to the right and the rows down to the left. The camera is the world point in the middle and how many CSS
// pixels a world pixel is.
//
// So it runs on a slow school PC: what hardly changes (the meadow, the buildings and the soil) is one picture, a bit bigger
// than the canvas, that's moved and stretched along with the camera and only drawn again now and then (see "The ground").
// Each crop at each stage, and each kind of soil, is drawn once and then copied to every tile (see "Small pictures"). Zoomed
// out there can be thousands of tiles in the picture, so then it takes a few shortcuts that can't be seen from there (see "Far out"). The site's Effects setting comes in as still (no movement and no bits flying),
// and the game's own settings as ratio (how sharp) and plain (a plain meadow, and no glow or rain), which farm.js makes out of both.
(() => {
    const TILE_W = 96;
    const TILE_H = 48;
    const DEPTH = 16; // how thick the patch is, seen from the side
    const SCALE_MIN = 0.25;
    const SCALE_FAR = 0.6; // zoomed out further than this it's drawn with a few shortcuts (see "Far out"), and fit() only goes further out for the whole farm
    const SCALE_FIT = 1.6; // how close fit() goes
    const SCALE_MAX = 2;
    // How soft the camera is: it's halfway there after 1.7 times this long, and there after about 6 times (see glide())
    const GLIDE_MS = 110; // following the android, and moving to a place
    const ZOOM_MS = 60; // zooming, and moving the camera with the keys or the stick
    const SLIDE_MS = 200; // sliding on after a drag. It gets as far as the drag would have in this time
    const DRAG_MS = 80; // how fast a drag was when it was let go of is measured over this long
    const SLIDE_LEAST = 12; // CSS pixels: a slide shorter than this isn't worth it
    const FLOAT_MS = 1000;
    const WORK_MS = 320; // one swing with a tool
    const WALK = 0.26; // world pixels a ms to the side, and half of it up and down, as the ground is seen at an angle: 4 tiles a second
    const BOOTS_WALK = 1.5; // that much faster with Jump Boots ('boots' in HBHUB_FARM_SHOP), which is still a bit slower than a drone, so one that charges at the backpack keeps up
    const HOP = 7; // how high they lift it in each step, in world pixels
    const PAN = 0.6; // CSS pixels a ms the keys and the stick move the camera while the player marks tiles (see walk()), the same at every zoom
    // Tiles, without and with Long Arms ('arms' in HBHUB_FARM_SHOP): the one it stands on and all eight around it, less a far
    // corner or two when it stands near the edge of its tile, and with them the ring of tiles around those too, less the corners
    const REACH = [1.75, 2.75];
    const SMALL = 600; // CSS pixels: a canvas that isn't as wide as this keeps the android in the middle
    const PATCH_EDGE = 0.2; // how far past the middle of the outer tiles it can walk, so it also reaches the ones beside a corner
    const BITS_MAX = 140;
    const MARGIN = 0.2; // how much of the canvas' size the ground's picture has extra on each side, to pan over
    const LAND_PARTS = 12; // after a zoom a sharp picture of the ground is drawn over this many frames,
    const LAND_MS = 250; // or fewer when they're slow, so it takes at most about this long
    const WIDE_SCALE = 0.25; // pixels for a world pixel in the picture of all the ground (see "The ground"), at every sharpness
    const WIDE_PARTS = 24; // it's drawn over this many frames,
    const WIDE_SOIL = 40; // and then this many tiles of it a frame when their soil has changed
    const REDRAWS = 6; // how many small pictures are drawn again in one frame after a zoom
    const SETTLE_MS = 120; // the camera hasn't zoomed for this long: time to draw what was stretched again

    const COLOURS = {
        meadow: '#2c5733', meadowLight: '#34643a', meadowDark: '#274d2e', blade: '#4c8a45',
        grass: '#57984c', grassOther: '#4f8e46', grassBlade: '#79b863',
        dry: '#a5754b', dryRow: '#85592f', dryLight: '#bd8c5e', wet: '#63412b', wetRow: '#452c1d', wetLight: '#7d583d',
        side: '#5b3d28', sideDark: '#432c1d', sideGrass: '#447f3d', sideGrassDark: '#366a33',
        leaf: '#63c04e', leafDark: '#3f9138', leafLight: '#8fdc6e', stem: '#4f9a3f', old: '#b9b04a',
        golden: '#ffd84a', goldenDark: '#e0a81f', goldenLeaf: '#f3e08a', sparkle: '#fffbe0',
        rain: 'rgba(200, 225, 250, 0.6)', rainTint: 'rgba(40, 60, 90, 0.22)', sunGlow: 'rgba(255, 225, 120, 0.45)', sunTint: 'rgba(255, 235, 160, 0.1)',
        droughtTint: 'rgba(225, 140, 50, 0.2)', droughtGlow: 'rgba(255, 160, 60, 0.3)', glowEnd: 'rgba(0, 0, 0, 0)',
        night: 'rgba(12, 20, 56, 0.56)', moonGlow: 'rgba(150, 185, 255, 0.24)', dusk: 'rgba(255, 122, 48, 0.22)',
        unripe: '#9cc75c', unripeDark: '#6e993d', petal: '#f3eefc', squashFlower: '#ffc93c', giantLight: '#ff9c42', giantPale: '#ffd49a', giantGolden: '#ffe98f', // the last three are a giant pumpkin's
        shine: 'rgba(255, 255, 255, 0.55)',
        water: '#8fd3ff', waterDark: '#5fa8d6', waterLight: '#c9ebff', metal: '#c3ccd6', metalDark: '#6e7a88',
        android: '#f1f4f8', androidShade: '#c5cdd8', androidDark: '#8794a4', visor: '#1b2530', eye: '#ff9445', light: '#f0701f', number: '#dc2626',
        straw: '#e9c46a', strawDark: '#c79b3f', band: '#d9542b', wood: '#9b6a3e', woodDark: '#70492a', woodLight: '#b98451',
        barn: '#b5402f', barnDark: '#8f2f23', barnTrim: '#f0e4d4', barnTrimDark: '#cbb9a3', barnLine: '#6f2219', roof: '#5b6472', roofLight: '#717b8a', roofTop: '#8b96a6',
        logEdge: '#3a2416', logCut: '#f3d9a4', logCutDark: '#d9b277', // the vine fence: around each log, and its sharpened tip
        trunk: '#6b4a2f', tree: '#3f7f3a', treeLight: '#58a04d', treeDark: '#2f662f', stone: '#8b929a',
        bar: 'rgba(0, 0, 0, 0.45)', barFill: '#c8f08f', outline: 'rgba(255, 255, 255, 0.9)', area: 'rgba(143, 211, 255, 0.35)',
        reach: 'rgba(255, 255, 255, 0.24)', tooFar: 'rgba(255, 255, 255, 0.5)',
        watcher: '#111a24', watcherEdge: '#2b3b4c', paper: '#dfe6ee', footprint: 'rgba(52, 38, 20, 0.5)', // see "Someone at the fence"
        shirt: '#b5402f', skin: '#eab691', skinDark: '#cf9069', cheek: '#e2906f', hair: '#e9e5dc', hairDark: '#c3bdb0', mouth: '#6e2f2a', // Niels, and then his clothes
        denim: '#3f6594', denimDark: '#2d4a70', denimLight: '#5b82b3', check: '#8f2f23', flatCap: '#77705a', flatCapDark: '#565040', welly: '#3c5a3f', wellyDark: '#2a412d',
        arrow: '#f0701f', arrowEdge: '#ffffff', shadow: 'rgba(0, 0, 0, 0.22)', frame: 'rgba(255, 255, 255, 0.55)',
        text: '#ffffff', textEdge: 'rgba(0, 0, 0, 0.7)',
        weed: '#3d6b26', weedLight: '#5b8f2f', weedFlower: '#f2c94c',
        plan: 'rgba(16, 32, 58, 0.42)', zone: '#e5484d', zoneFill: 'rgba(229, 72, 77, 0.3)',
        hose: '#26313c', hoseLight: '#62717f', brass: '#d9a63c', brassDark: '#9c7226', // the sprinklers' hoses, and their nozzles and couplings
        sick: '#8e44ad', sickDark: '#5b2a73', sickLight: '#c9a2dc', sickTint: 'rgba(74, 44, 62, 0.62)',
        wilted: '#8a6a45', wiltedDark: '#5b4329', wiltedTint: 'rgba(112, 80, 46, 0.78)', label: '#f1f4f8', labelMark: '#2f9fd0', // a wilted crop (and one that's dying of Purge Powder, more and more), and the label on a stick by a modified one
        road: '#8a7c68', roadEdge: '#5f5747', roadRut: '#75684f', dust: 'rgba(196, 180, 150, 0.5)', concrete: '#9aa1a8', concreteEdge: '#747b83',
        gravelEdge: '#776c57', // between the cobblestones
        plaster: '#e6e2d6', plasterDark: '#c5c0b0', plasterEdge: '#b3ad9b', barnLight: '#cf6350', brick: '#c9694a', brickDark: '#a5492f', brickEdge: 'rgba(90, 34, 20, 0.4)', doorGreen: '#3f6b4a', smoke: 'rgba(236, 238, 240, 0.6)', // the mill, the press and the kitchen
        home: '#e8b84f', homeDark: '#c18f34', homeOld: '#c4b68f', homeOldDark: '#9d9170', tile: '#c4553a', tileLight: '#d66d4f', tileShade: '#a84430', tileDark: '#74301f', // Niels' house, and then the old roof and what's over it
        tileOld: '#8f6150', tileOldLight: '#a07261', tileOldDark: '#754c3e', moss: '#6c8240', tarp: '#4a86b8', tarpDark: '#356a96',
        barnOld: '#9a6655', barnOldDark: '#79493c', barnOldLine: '#532f26', trimOld: '#b9ab95', trimOldDark: '#998b77', boardOld: '#8f8474', boardOldDark: '#736959', // the barn before he has painted it, and its boards with no paint left
        rust: '#8a5a40', rustLight: '#a06d4c', rustDark: '#623d2c', steelOld: '#7b7672', steelOldLight: '#918b85', // and its old roof
        ruinWall: '#cdc6b2', ruinWallDark: '#a59e8b', ruinInside: '#5d584d', ruinBrick: '#a8654f', ruinBrickDark: '#84493a', ruinBrickIn: '#6d4034', ruinBrickTop: '#c08a76', // the old mill and kitchen before they're repaired
        cabDark: '#c4520e', // the truck's side, as light is its front
        crow: '#1b2530', beak: '#f0953a', // as the crow in the crowCreek icon in icons.svg
        crowDark: '#0f161e', crowLight: '#38495e', crowShine: '#5f7a99', beakDark: '#c26a1d', // and its far wing, its feathers, the light on them and under its beak
        mole: '#77646e', moleDark: '#4d3f48', moleLight: '#9a8690', moleSkin: '#f0a3ad', mound: '#7a5534', moundDark: '#543820',
        firefly: '#f2ffb0', coldFly: '#c4ecff', moonFlower: '#eef4ff', moonFlowerDark: '#b9c8ea', melonUnripe: '#7f9fc0', melonUnripeDark: '#56749a', crater: '#86b2dc',
        vine: '#47683d', vineDark: '#1b2c24', vineLight: '#8fb163', vineTip: '#c3dc85', thorn: '#efe3b8', husk: '#2c4a37', huskLight: '#557b4c', // the vines of chapter 9, darker than any crop
        spray: '#ffe9df', sprayDark: '#d9542b',
        glass: 'rgba(150, 226, 244, 0.13)', glassTop: 'rgba(170, 234, 248, 0.2)', glassDark: 'rgba(44, 74, 106, 0.32)', glassShine: 'rgba(255, 255, 255, 0.3)', glassBar: 'rgba(240, 228, 212, 0.6)', // the greenhouses of chapter 10, with their frame in the barn's trim
        warm: '255, 176, 72', trickle: 'rgba(214, 238, 255, 0.95)', isOn: '#8ff06a', isOut: '#ff5a48', isOff: '#59636f', refused: 'rgba(229, 72, 77, 0.4)', allowed: 'rgba(143, 240, 106, 0.3)',
        cell: '#234a7d', cellLight: '#3f6ea6', cellLine: '#9db8d6', ceramic: '#f1ece0', // the solar panels, and the power house's insulators
        vineTint: 'rgba(16, 34, 28, 0.42)', vineTile: '#16241f', dried: '#9a8260', driedDark: '#5f4c36', driedLight: '#bfa67c', driedTint: 'rgba(110, 84, 54, 0.8)',
    };
    const FLOWERS = ['#f4f1e6', '#f2c94c', '#d98bd0'];
    const FRUIT = { // each crop's ripe colour and its shaded side
        radish: ['#ee4f77', '#bb2f55'], wheat: ['#f0c552', '#c8962f'], carrot: ['#ff9436', '#d96f1c'], potato: ['#d9b27c', '#ab8250'],
        squash: ['#f0953a', '#c26a1d'], corn: ['#ffe066', '#dcae2c'], tomato: ['#ee4534', '#b92a20'],
        lettuce: ['#a6e06a', '#6fae3f'], onion: ['#f2e3c2', '#c9a56a'], cabbage: ['#9fd8c0', '#62a58a'], peanut: ['#d8a866', '#a3743a'], chili: ['#ff5a2a', '#c23410'],
        pumpkin: ['#f57c1f', '#c4520e'], moonmelon: ['#cfe6fb', '#4c74b4'], strawberry: ['#f0384a', '#b01c34'], vanilla: ['#f3e4a4', '#6b4020'], // vanilla's flowers and its pods
        vineBerry: ['#b45ae6', '#6a2596'],
        // And the goods, for the sacks, bottles and boxes of them in a truck
        flour: ['#f4efe2', '#c9bfa6'], cornmeal: ['#f3d774', '#c9a53c'], oil: ['#f0c53a', '#b98a1c'], juice: ['#ee4534', '#a5281d'], bread: ['#d99a52', '#9c6429'],
        crisps: ['#f2c94c', '#d9542b'], soup: ['#e98a3a', '#8794a4'], pie: ['#e0a04c', '#a5652a'], jam: ['#d3263c', '#f1ece0'], cake: ['#f7d9d3', '#d99a52'],
        rope: ['#e6c892', '#a3743a'], weedkiller: ['#e8efe6', '#d9542b'],
    };
    const FERTILISER = { // each one's grains on the soil, the same colour as on its sack in icons.svg
        waterGel: '#5fa8d6', quickGrow: '#8fdc6e', flavourFeed: '#ee4f77', boneMeal: '#f1f4f8', rootBooster: '#b48ae6', purge: '#e3d33b',
    };
    const DRONE = { // each kind's body (when it isn't painted: CONFIG.droneSkins) and what hangs under it, the same colours as its icon in icons.svg
        drone: ['#f0701f', '#c98a4b'], harvestDrone: ['#d9342b', '#b98451'], plantDrone: ['#3f9138', '#c9a06a'],
        tillDrone: ['#e9c46a', '#c3ccd6'], waterDrone: ['#5fa8d6', '#8fd3ff'], weedDrone: ['#8358bd', '#3d6b26'], feedDrone: ['#d93a64', '#e6e2d6'],
    };
    const DRONE_LIFT = 44; // how high the drones hover over a tile, in world pixels
    const DRONE_MS = 220; // a drone with no job, or on its way to a charger, is two thirds of the way there after this long, and sooner with better blades
    const DRONE_SPEED = 0.4; // but no faster than this, in world pixels a ms: a bit faster than the android walks
    const DRONE_DIP = 20; // how far down from DRONE_LIFT they come over the tile they work on
    const BACK_LOW = 0.35; // how much of that one is down while it hovers at the android's back, on the cable from its backpack
    const DRONE_DIP_MS = 110; // two thirds of the way down, or up again, after this long
    const GRAINS = [[-37, 0], [-30, -4], [-29, 5], [37, 0], [30, -4], [29, 5], [-7, -17], [7, -17], [0, -20]]; // where they lie on a tile, out by its corners
    const RESIDUE = [[-24, 8], [-18, -11], [22, -9], [4, 18]]; // the few grains of Purge Powder left in the soil, where a fertilizer's don't cover them
    const SPOTS = [[0, -12], [-21, 0], [21, 0], [0, 12]]; // where the four plants on a tile stand, back to front
    const WEEDS = [[-34, 2, 1], [33, -1, 0.85], [11, 15, 1.1]]; // where weeds come up on a tile, between the plants: [x, y, size]
    const MOULD = [[-30, 1, 5], [-13, 9, 4], [6, 15, 5.5], [24, 5, 4.5], [13, -10, 4], [-12, -11, 4.5], [0, 1, 3.5]]; // the spots on a sick tile: [x, y, size]
    const WILTING = 8; // the steps a crop wilts in while Purge Powder is killing it
    const STAGES = 3; // while it grows, and the ripe one after them
    const BOX = { left: -48, top: -58, width: 96, height: 84 }; // what a crop's picture covers around the tile's middle
    const GIANT_BOX = { left: -142, top: -116, width: 284, height: 192 }; // and a giant pumpkin's, around the middle of its 3x3
    const TITAN_BOX = { left: -76, top: -142, width: 152, height: 172 }; // and that of a giant of Giant Growth, around its tile's middle
    const TITAN_SIZE = [1.7, 2.2, 2.7, 3.1]; // how many times as big as the others its one plant is, by stage, so it outgrows them more and more
    const RIG_BOX = { left: -72, top: -112, width: 156, height: 150 }; // and a giant sprinkler's, around the middle of its 2x2
    const STAND_BOX = { left: -30, top: -50, width: 76, height: 70 }; // and the small one's, around its tile's middle
    const VINE_BOX = { left: -50, top: -52, width: 100, height: 80 }; // what a vine's picture covers around its tile's middle,
    const ROOT_BOX = { left: -58, top: -104, width: 116, height: 134 }; // a root's,
    const HEART_BOX = { left: -116, top: -262, width: 232, height: 324 }; // and the heart's, around the middle of its 2x2
    // Who watches from outside the fence during the vines (see "Someone at the fence"): how far out, which part of the night's pieces of `piece` ms, in percent,
    // and for how long of one, how near the android can come before it's gone, in tiles, and how far away it has to be when it comes, and how fast it fades
    const WATCHER = { out: -1.32, piece: 240000, often: 45, stays: 130000, shy: 4.2, far: 5.2, fadeMs: 1400, goneMs: 260 };
    // Niels (see "Niels"): world pixels a ms when he walks and when he hurries after the android, how many tiles away it can go before he comes
    // along, how close to the field's edge it has to be for him to stand beside the field and not in it, and in world pixels how far he walks at most when
    // his house is further away than that (close: when they meet), and at least, how far behind it he hurries, and how far from his door he fades in and out
    const OWNER = { walk: 0.15, hurry: 0.32, far: 4.4, beside: 3.4, away: 1270, close: 300, least: 280, behind: 300, fade: 90 };
    const VINE_SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]]; // the tiles a vine can go on to: [columns, rows]
    const VINE_CREEP_MS = 1500; // a new vine is this long about reaching its tile
    const VINE_GONE_MS = 1100; // and a cut one about drying up
    const VINE_LATER_MS = 70; // each vine further from the cut dries up this much later
    const ROOT_UP_MS = 1300; // how long a root is about breaking out of the ground,
    const HEART_UP_MS = 3200; // and the heart
    const HEART_FALL_MS = 5200; // and about falling
    const HIT_MS = 450; // how long one shakes after a hit
    // The two sprinklers: how many arms they have, how high up those turn, how long and how thick they are (1 is the giant's), how far out the
    // water lands, how high it's thrown on the way, how long it takes to turn 1 radian, the water to land, and how many drops
    // are in the air from each arm. The giant one also has how high up its tank starts and ends and half its width
    const RIG = { tank: [30, 76], wide: 30, count: 3, arms: 103, long: 64, thick: 1, reach: 236, hump: 95, turnMs: 1700, fallMs: 800, drops: 60 };
    const SPRINKLER = { count: 2, arms: 43, long: 27, thick: 0.6, reach: 88, hump: 34, turnMs: 1000, fallMs: 600, drops: 22 };
    const SILOS_PER_GIANT = 3; // how many bigger silos are drawn as one giant instead
    const SILOS = [ // a small silo and a giant one: half its width, how high its wall is, how far up the bands around it are, how wide its window is and how far up it goes, and how many tiles it takes in the row
        { wide: 24, high: 70, bands: [22, 46], glass: [10, 60], room: 1.1 },
        { wide: 42, high: 128, bands: [26, 58, 90], glass: [16, 106], room: 1.95, hasLadder: true },
    ];
    const SILO_STAGES = 3; // how many chapters Niels is about fixing the first silo (siloStage()). The ones that are bought are new
    // The pipe along the front of the silos that takes the crops from all of them to the loading station: how far in front of
    // their middle it is, in rows, how high up, and half as thick as it and the short pipe from each silo are
    const SILO_PIPE = { row: 0.76, up: 20, thick: 7, branch: 5.5 };
    const SILO_ROW = -1.75; // the row the silos stand in, and the loading station beside them
    const ROAD = { aside: 0.85, wide: 0.5 }; // how many tiles the middle of the road is past the patch's last column, and half its width
    const ROAD_TO_SILO = -1.2 - ROAD.aside; // the first silo, in columns from the middle of the road
    const TRUCK = { speed: 0.005, pull: 0.000004, stop: SILO_ROW + 0.36, stay: 1500, away: 400, apart: 2.5 }; // tiles a ms at most, how fast it gets there (and brakes), the row it stops at with its bed under the spout, and the ms it stays there at least. away: the ms a full one stays, apart: tiles from the middle of one to the next in line
    // What a truck carries: at most this many crops, then the next one comes. floor, rim: how high up they lie in an empty bed
    // and a full one, heap: how much higher in its middle, slow, fast: how many are poured a ms, fall: the ms one takes down
    const LOAD = { most: 250, floor: 20, rim: 30, heap: 6, slow: 0.011, fast: 0.1, fall: 260 };
    const BED = { side: 0.27, back: -0.94, front: 0.22 }; // the opening of the truck's bed, in columns and rows from its middle
    const HEAP = Array.from({ length: 55 }, (_, n) => { // where the crops you can see lie in the bed, [column, row, how far from under the spout, 0 to 1], the first ones in the middle
        const [across, along] = [n % 5 - 2, Math.floor(n / 5) - 5];
        const [col, row] = [across * 0.105 + ((n * 7) % 5 - 2) * 0.008, -0.36 + along * 0.1 + ((n * 3) % 7 - 3) * 0.009];
        return [col, row, Math.min(1, Math.hypot(across / 2.6, along / 5.6))];
    }).sort((a, b) => a[2] - b[2]);
    const HEAP_ORDER = HEAP.map((_, n) => n).sort((a, b) => HEAP[a][0] + HEAP[a][1] - HEAP[b][0] - HEAP[b][1]); // and from the back to the front
    const ROADSIDE = 4.55 * TILE_W / 2; // how far past the patch's right corner Niels' house goes, in world pixels, which is a bit further than the loading station
    const TRUCK_BOX = { left: -80, top: -82, width: 160, height: 136 }; // what the truck's picture covers around its middle
    const STATION_BOX = { left: -80, top: -200, width: 144, height: 236 }; // and the front of the loading station's, with the pipe from its lift
    // The loading station: how far its legs are from its middle (in columns and rows), how high up its deck, the top of its bin
    // and the top of the bin's roof are, half the bin's width, how high its lift is, how many columns that's from the middle, and half the width and the height of its foot
    const STATION = { legs: [0.6, 0.44], deck: 82, bin: 118, roof: 137, wide: 31, lift: 148, liftAt: -1.18, foot: [0.24, 34] };
    const BARN_ROW = -0.9; // the row the barn's front is in, from the patch's last one,
    const BARN_LEAST = [3.8, 4.4, 4.4]; // but at least this far down for each of BARNS, as the kitchen's ruin is there from the start and a small patch would put the barn on top of it (barnRow())
    const BARNS = [ // the barn before the Bigger Barn and after each one bought: the column its side along the fence is in, its size in tiles, how high its walls, its roof over them and its door are, how many leaves the door has, and where the windows are along its side. wing: the shed on its other side: how wide and long it is, how far its front is behind the barn's, and how high its roof is at the barn and at its outer edge
        { side: -1.45, wide: 1.15, long: 1.2, high: 34, roof: 26, door: 27, leaves: 1, windows: [[0.35, 0.65]] },
        { side: -1.1, wide: 2.3, long: 2.9, high: 76, roof: 59, door: 50, leaves: 2, windows: [[0.1, 0.26], [0.42, 0.58], [0.74, 0.9]], hasVent: true },
    ];
    BARNS.push({ ...BARNS[1], wing: { wide: 1.35, long: 2.45, behind: 0.16, high: [64, 40] } }); // the same barn, as a bigger one would cover the kitchen on a 10x10 farm
    // Its roof is steep at the bottom and flatter from the knee up, as in its icon: how far the knee is from the middle (0.5 is the
    // wall), how much of the roof's height is under it, and how far the roof goes out over the walls, in tiles
    const BARN_ROOF = { knee: 0.34, part: 0.66, out: 0.11 };
    const BARN_STAGES = 4; // how many chapters Niels is about fixing the first barn (barnStage()). A bigger one is new when it's bought
    // The DNA Lab: the column and row of its middle, half as wide and as high as its round house, and its glass tower with the DNA
    // strand: where on the roof it stands, half its width, and how high up its glass starts and ends and its top is. paving: how far
    // from its middle the cobblestones around it go, in tiles
    const LAB = { at: [-3.5, -3.5], paving: 1.5, wide: 60, high: 40, tower: { at: [-13, -7], wide: 23, glass: [53, 105], high: 117 } };
    // The player's own machines (HBHUB_FARM_MACHINES), side by side along the street past the fence on the patch's left side (TOWN), where they can stay when it
    // grows: the column and row of the middle of each. None of them, the lab, the power house, the silos and the barn cover each other, also on a 10x10 farm, the
    // smallest one that can have them all, and there isn't much to spare there, so look at that one, with every silo and power house level, after moving something. In world pixels: half the width of the mill's tower at its foot and top, how high it is, and how high up
    // and how long its sails are. How high the press' barrel, its plate (down and up) and its beam are. In tiles: half the kitchen's
    // size, and in pixels its walls and its roof over them
    const MILL = { at: [-7.1, 0.65], wide: [29, 19], high: 86, hub: 84, sail: 50, turnMs: 1100 };
    const PRESS = { at: [-5, 0.65], barrel: 24, plate: [25, 42], beam: 62, pressMs: 2600 };
    const KITCHEN = { at: [-3, 0.65], half: [0.68, 0.74], high: 40, roof: 30, chimney: [0.3, -0.36], top: 90 };
    // Niels' house, on the other side of the road: the middle of its floor, in columns from the middle of the road and in rows, half its size in tiles, and in
    // pixels its walls and its roof over them, and how high up its chimney's top is. out: how far the roof goes out over the walls, chimney: the column it's in,
    // door: from and to a column, gate: where the path from the door comes to the road, turn: how far from the door's column and the gate's row it starts to turn, waits: the column on that path where he stops when the player taps the house, tiles: how many there are along the roof and up it, and stages: how many
    // chapters he's about fixing it. It's as close to the road as it can be without covering the trucks, and far enough down it not to cover the loading station
    const HOME = { at: [3.05, 1.2], half: [1, 0.66], high: 38, roof: 36, top: 90, out: 0.1, chimney: -0.5, door: [-0.15, 0.15], gate: [-2.2, 1.15], turn: 0.45, waits: -1.3, tiles: [18, 6], stages: 6 };
    const HOME_BOX = { left: -204, top: -114, width: 304, height: 198 }; // what its picture covers around that, with the garden
    // The power house of chapter 10, along the patch's front left side beside the charging stations: the column of its left end and how many rows its middle is past the patch's
    // last one, far enough not to cover the crops, or a drone on the last station in the line, half its size in tiles, which grows away from the stations with each level (more batteries), and in pixels its walls and its roof over them. cells: how many lamps show how full the batteries are
    const POWER_HOUSE = { at: [5.4, 1.85], half: [0.56, 0.62], grows: 0.13, high: 46, roof: 26, cells: 5 };
    // A wind turbine, on its 2x2: how high up its hub is, how long its blades are, and how many ms one that makes 1 kW takes to turn 1 radian
    const TURBINE = { hub: 136, blade: 52, turnMs: 5200 };
    const TURBINE_BOX = { left: -62, top: -166, width: 124, height: 204 }; // and what its tower's picture covers around the middle of its 2x2
    const PANEL_BOX = { left: -48, top: -60, width: 96, height: 92 }; // a solar panel's, around its tile's middle
    // A charging station: half its deck's size in tiles, how high up its top is, and how big the plate the drone lands on is. The cabinet at the back
    // of it: from and to which column and row it stands, how high each kind is, and the window in its front that shows how full the drone's battery is
    // is. apart: how many columns and rows there are from one to the next, so no cabinet stands in front of another one's plate or gets into its drone's rotors.
    // first: where the first one stands, in columns, and in rows past the patch's last one, which is just far enough not to cover the crops or Niels when he stands there. line: how many there are in a line
    const DOCK = { half: 0.44, high: 6, plate: 0.25, cols: [-0.07, 0.29], rows: [-0.42, -0.3], tall: { charger: 34, fastCharger: 40 }, glass: [-0.02, 0.24], cells: 4, apart: [1.1, 1.52], first: [0.2, 1.2], line: 4 };
    const DOCK_BOX = { left: -6, top: -66, width: 50, height: 82 }; // what the picture of its cabinet covers, with the cable
    const POWER_BOX = { left: -150, top: -120, width: 300, height: 190 }; // and the lamps on the power house's
    // The two dirt roads (roadsOf()), in tiles. half: half as wide as they are, fence: the column and row outside the fence where they go along it, behind: the row the back
    // one is in behind the silos, far enough up the big road to come out past the loading station. lines: how many rows past the patch the front one is, with one line of charging stations,
    // with the power house, and with two lines. join: and where it comes to the big road. sway: how far they go to the sides on the way. earth: the colour of worn grass, and lawn: of mown grass
    const ROADS = { half: 0.25, fence: -1.85, behind: -3.8, lines: [2.4, 3.25, 3.9], join: 1.7, sway: 0.34, earth: '132, 117, 94', lawn: '78, 146, 72' };
    const RUIN_BOX = { left: -90, top: -116, width: 180, height: 164 }; // what the picture of a ruin covers around its middle, until that machine is bought (paintMillRuin() and the two after it)
    // The street in front of the machines: the row its middle is in, half its width, the square at its end, the lamps and which of them have flags between them,
    // and what stands along it: [what (TOWN_THINGS), column, row, the machine it belongs to]
    const TOWN = {
        row: 2, half: 0.42, square: [-8.35, 2.05], stones: ['#a3967d', '#b0a48b', '#978b74', '#a99f8b', '#9c9484'],
        lamps: [[-7.35, 2.85], [-5.75, 2.75], [-4.15, 2.75], [-2.6, 2.75], [-2.85, -1.5], [-1.5, -2.85]],
        bunting: [[0, 1], [1, 2], [2, 3], [4, 5]],
        things: [
            ['cart', -6.15, 1.2, 'mill'], ['bench', -6.5, 2.85], ['crates', -5.35, 2.9], ['bush', -7.95, 0.75],
            ['barrels', -4.12, 1.52, 'press'], ['bench', -4.62, 2.85], ['bush', -3.7, 2.85],
            ['flowerBox', -3.36, 1.5, 'kitchen'], ['flowerBox', -3.2, 2.8], ['sign', -1.35, 2.7],
            ['bush', -1.2, -3.35], ['bush', -3.5, -1.55],
        ],
    };
    // The picnic table: its middle in columns from the middle of the road, as HOME, and in rows, how many tiles the lawn around it reaches before it's the meadow again, and the tree beside it
    const PICNIC = { at: [2.75, 5.05], lawn: 2, tree: [1.3, -0.35] };
    // A greenhouse: how far inside the edge of its tiles its walls are, in tiles, and in pixels how high its brick foot, its walls and its roof over them
    // are. The roof is bent as the barn's: that many tiles from the ridge, where two tiles meet, it has come down to that part of its height. It's
    // drawn a tile at a time, so what's in front of it, in it and behind it comes in the right order (see "The greenhouses"). The walls are nearly on the
    // edge, as the soil goes out to 0.485 (paintSoil()) and would stick out under the bricks
    const HOUSE = { inside: 0.01, foot: 12, wall: 46, roof: 48, knee: 1, part: 0.76 };
    const HOUSE_BOX = { left: -60, top: -134, width: 120, height: 166 }; // what one of its parts covers around its tile's middle
    const DOOR_BOX = { left: -74, top: -78, width: 76, height: 104 }; // and its door, which is beside its tile's middle
    // The thin hoses that hang from its roof, one over each tile, and water what grows under them: where it is from the tile's middle (where it would be behind the posts and
    // the lamps), how many pixels long they are, how far to the side their drops land in tiles, how long one takes to fall, which is when the next one comes,
    // and how thick they are (see addDrop()). They're short, as those behind each other look like one long cable otherwise
    const HOSES = { spot: [-0.125, 0.125], long: 19, spread: 0.26, fallMs: 600, thick: 0.6 };
    const HOSE_BOX = { left: -4, top: -3, width: 8, height: 26 }; // what one of them covers around where it hangs from
    const ONE_PLANT = ['squash', 'pumpkin', 'moonmelon', 'vineBerry']; // the crops with one big plant on a tile, instead of four

    /** The small shapes everything is made of, on that canvas. */
    function pen(ctx) {
        const fill = (colour) => { ctx.fillStyle = colour; ctx.fill(); };
        return {
            blob(x, y, width, height, colour, turn = 0) {
                ctx.beginPath();
                ctx.ellipse(x, y, width, height, turn, 0, Math.PI * 2);
                fill(colour);
            },
            line(colour, width, ...points) {
                ctx.strokeStyle = colour;
                ctx.lineWidth = width;
                ctx.beginPath();
                points.forEach(([x, y], n) => (n ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
                ctx.stroke();
            },
            /** A line from one point to another that bends towards a third. */
            bend(colour, width, [fromX, fromY], [byX, byY], [toX, toY]) {
                ctx.strokeStyle = colour;
                ctx.lineWidth = width;
                ctx.beginPath();
                ctx.moveTo(fromX, fromY);
                ctx.quadraticCurveTo(byX, byY, toX, toY);
                ctx.stroke();
            },
            shape(colour, ...points) {
                ctx.beginPath();
                points.forEach(([x, y], n) => (n ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
                ctx.closePath();
                fill(colour);
            },
            box(colour, x, y, width, height, round) {
                ctx.beginPath();
                ctx.roundRect(x, y, width, height, round);
                fill(colour);
            },
            /** A pointed leaf from a point, that long and wide, turned (0 is straight up). */
            leaf(x, y, long, wide, turn, colour) {
                const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
                const at = (side, up) => [x + up * sin + side * cos, y - up * cos + side * sin];
                ctx.beginPath();
                ctx.moveTo(x, y);
                ctx.quadraticCurveTo(...at(-wide, long * 0.45), ...at(0, long));
                ctx.quadraticCurveTo(...at(wide, long * 0.45), x, y);
                fill(colour);
            },
        };
    }

    // ----- The crops: PLANTS[crop](pen, stage, colours) draws one plant standing at 0, 0. stage: 0, 1 and 2 while it
    // grows, 3 ripe. colours: {fruit, fruitDark, leaf, leafDark, leafLight}. The ripe ones are also the crops' icons in
    // icons.svg, so change them together. A crop without one here is drawn as plainPlant(), in its colours from FRUIT, and only has its icon

    function sprout(p, c, size = 1) {
        p.line(c.leafDark, 1.6, [0, 0], [0, -4 * size]);
        p.leaf(0, -3.5 * size, 6.5 * size, 3 * size, -0.95, c.leaf);
        p.leaf(0, -3.5 * size, 6.5 * size, 3 * size, 0.95, c.leafLight);
    }

    /** The plant of a crop that has no drawing of its own yet: a small bush, with three round ones in front when it's ripe. */
    function plainPlant(p, stage, c) {
        if (stage === 0) return sprout(p, c);
        const size = [0, 0.6, 0.95, 1][stage];
        for (const [x, y, colour] of [[-5, -6, c.leafDark], [5, -6, c.leafDark], [0, -11, c.leaf], [0, -6, c.leafLight]]) {
            p.blob(x * size, y * size, 5.6 * size, 4.6 * size, colour);
        }
        if (stage < 3) return;
        for (const [x, y] of [[-5, -3], [5, -4], [0, -10]]) {
            p.blob(x, y, 4, 3.7, c.fruitDark);
            p.blob(x - 0.4, y - 0.5, 3.2, 2.9, c.fruit);
            p.blob(x - 1.4, y - 1.6, 0.9, 0.7, COLOURS.shine);
        }
    }

    /** The pumpkin's vine and its four big leaves around 0, 0, that wide. */
    function vine(p, c, wide) {
        p.bend(c.stem, 2.4, [-30 * wide, 4], [-12, -12 * wide], [2, 0]);
        p.bend(c.stem, 2.4, [30 * wide, 3], [14, 12 * wide], [-2, 0]);
        for (const [x, y, size, colour] of [[-27, 3, 1, c.leaf], [-15, -8, 1.05, c.leafLight], [14, -9, 1, c.leaf], [28, 2, 0.95, c.leafLight]]) {
            p.blob(x * wide, y, 8.5 * size, 6 * size, c.leafDark);
            p.blob(x * wide, y - 1.3, 7.4 * size, 5 * size, colour);
            p.line(c.leafDark, 1, [x * wide - 4 * size, y - 1], [x * wide + 4 * size, y - 1.4]);
        }
    }

    /** A pumpkin standing at 0, 0, that big (1 on a tile): green while it isn't ripe, with its ribs, a shine and a curly stem. */
    function pumpkinFruit(p, c, size, ripe) {
        const [fruit, dark] = ripe ? [c.fruit, c.fruitDark] : [COLOURS.unripe, COLOURS.unripeDark];
        p.blob(0, -12 * size + 1, 16 * size, 14 * size, dark);
        for (const [x, half] of [[-9, 6.5], [9, 6.5], [-4, 6.5], [4.5, 6.5], [0, 5.5]]) p.blob(x * size, -13 * size, half * size, 13 * size, fruit);
        for (const x of [-8, -3, 3, 8]) p.bend(dark, 1.4, [x * 0.5 * size, -26 * size], [x * 1.45 * size, -13 * size], [x * 0.7 * size, 0]);
        p.blob(-6.5 * size, -19 * size, 2.8 * size, 2 * size, COLOURS.shine, -0.6);
        p.line(c.leafDark, 4.4 * size, [0, -24 * size], [1.5 * size, -31 * size]);
        p.bend(c.stem, 1.3, [1.5 * size, -29 * size], [9 * size, -35 * size], [6 * size, -26 * size]);
    }

    const PLANTS = {
        radish(p, stage, c) {
            if (stage === 0) return sprout(p, c);
            const up = stage === 3 ? -8 : stage === 2 ? -2.5 : 0;
            const long = [0, 9, 13, 15][stage];
            if (stage >= 2) {
                p.blob(0, stage === 3 ? -4 : -0.5, stage === 3 ? 7 : 4.5, stage === 3 ? 6.5 : 3, c.fruitDark);
                p.blob(-0.8, stage === 3 ? -4.8 : -1, stage === 3 ? 5.8 : 3.4, stage === 3 ? 5.3 : 2.2, c.fruit);
                if (stage === 3) p.blob(-2.8, -6.8, 1.7, 1.2, COLOURS.shine, -0.5);
            }
            for (const [turn, colour] of [[-0.95, c.leafDark], [0.95, c.leafDark], [-0.4, c.leaf], [0.45, c.leaf], [0, c.leafLight]]) {
                p.leaf(0, up, long * (Math.abs(turn) > 0.9 ? 0.8 : 1), 4.6, turn, colour);
            }
        },
        wheat(p, stage, c) {
            const ripe = stage === 3;
            const tall = [7, 15, 23, 27][stage];
            const stalk = ripe ? c.fruitDark : c.leafDark;
            for (const [side, part] of [[-6, 0.86], [-3, 1], [0.5, 0.92], [3.5, 1.04], [6.5, 0.84]]) {
                const top = [side * 1.5, -tall * part];
                p.bend(stalk, 1.7, [side * 0.5, 0], [side * 0.7, -tall * 0.6], top);
                if (stage < 2) {
                    p.leaf(side * 0.6, -tall * 0.3, tall * 0.6, 1.8, side * 0.1, c.leaf);
                    continue;
                }
                const ear = ripe ? c.fruit : c.leafLight;
                for (let n = 0; n < 4; n++) p.blob(top[0] + (n % 2 ? 1.5 : -1.5) + side * 0.05 * n, top[1] + 4 - n * 2.6, 1.7, 2.5, n % 2 ? ear : stalk);
                p.blob(top[0] + side * 0.2, top[1] - 5.5, 1.3, 2.6, ear);
            }
        },
        carrot(p, stage, c) {
            if (stage === 0) return sprout(p, c, 0.9);
            const up = stage === 3 ? -7 : stage === 2 ? -2 : 0;
            const tall = [0, 9, 14, 16][stage];
            if (stage >= 2) {
                const wide = stage === 3 ? 5.6 : 3.8;
                p.shape(c.fruitDark, [-wide, up + 1], [wide, up + 1], [wide * 0.55, 2], [-wide * 0.55, 2]);
                p.blob(0, up + 1, wide, stage === 3 ? 3.6 : 2, c.fruit);
                if (stage === 3) {
                    p.line(c.fruitDark, 1, [-3.4, -3.6], [0.4, -3.2]);
                    p.line(c.fruitDark, 1, [0.6, -1], [3, -1.2]);
                }
            }
            for (const turn of [-0.85, -0.42, 0, 0.42, 0.85]) { // feathers: a stem with short ones out from it
                const [x, y] = [Math.sin(turn) * tall, up - Math.cos(turn) * tall];
                const colour = turn === 0 ? c.leafLight : Math.abs(turn) > 0.6 ? c.leafDark : c.leaf;
                p.line(colour, 1.5, [0, up], [x, y]);
                for (const part of [0.5, 0.75, 1]) {
                    p.line(colour, 1.4, [x * part - 2.6, up + (y - up) * part - 1.4], [x * part, up + (y - up) * part + 0.6], [x * part + 2.6, up + (y - up) * part - 1.4]);
                }
            }
        },
        potato(p, stage, c) {
            if (stage === 0) return sprout(p, c, 1.1);
            const size = [0, 0.62, 1, 0.94][stage];
            const ripe = stage === 3;
            const leaves = ripe ? [c.leafDark, c.old, c.leaf] : [c.leafDark, c.leaf, c.leafLight];
            for (const [x, y, n] of [[-6, -6, 0], [6, -6, 0], [0, -11, 0], [-4, -9, 1], [5, -10, 1], [0, -6, 1], [-1.5, -12.5, 2], [3.5, -7, 2], [-5.5, -5.5, 2]]) {
                p.blob(x * size, y * size, 5.2 * size, 3.9 * size, leaves[n], x * 0.06);
            }
            if (stage === 2) {
                for (const [x, y] of [[-4, -14], [5, -12.5], [0.5, -16]]) {
                    p.blob(x, y, 2.2, 1.9, COLOURS.petal);
                    p.blob(x, y, 0.9, 0.8, COLOURS.golden);
                }
            }
            if (ripe) {
                for (const [x, y, wide] of [[-6.5, 0.5, 5], [6, 1.5, 4.6], [0, 3.2, 4.8]]) {
                    p.blob(x, y, wide, 3.6, c.fruitDark, x * 0.03);
                    p.blob(x - 0.6, y - 0.7, wide - 1, 2.7, c.fruit, x * 0.03);
                    p.blob(x + 1, y - 0.6, 0.6, 0.5, c.fruitDark);
                }
            }
        },
        squash(p, stage, c) { // one big one on the tile, with its vine around it
            if (stage === 0) return sprout(p, c, 1.8);
            const wide = [0, 0.6, 1, 1][stage];
            p.bend(c.stem, 2.4, [-30 * wide, 4], [-12, -12 * wide], [2, 0]);
            p.bend(c.stem, 2.4, [30 * wide, 3], [14, 12 * wide], [-2, 0]);
            const leaf = (x, y, size, colour) => {
                p.blob(x * wide, y, 8 * size, 5.6 * size, c.leafDark);
                p.blob(x * wide, y - 1.3, 7 * size, 4.6 * size, colour);
                p.line(c.leafDark, 1, [x * wide - 4 * size, y - 1], [x * wide + 4 * size, y - 1.4]);
            };
            leaf(-27, 2, 1, c.leaf);
            leaf(-14, -9, 1.05, c.leafLight);
            leaf(13, -10, 1, c.leaf);
            leaf(28, 1, 0.95, c.leafLight);
            if (stage === 1) {
                for (const turn of [-1.2, -0.6, 0, 0.6, 1.2]) p.leaf(0, -1, 9, 4, turn, COLOURS.squashFlower);
                p.blob(0, -3, 2.2, 1.8, COLOURS.goldenDark);
                return;
            }
            const size = stage === 3 ? 1 : 0.55;
            const [fruit, dark] = stage === 3 ? [c.fruit, c.fruitDark] : [COLOURS.unripe, COLOURS.unripeDark];
            p.blob(0, -9 * size + 1, 19 * size, 13.5 * size, dark);
            for (const [x, half] of [[-11, 7.5], [11, 7.5], [-5, 7.5], [5.5, 7.5], [0, 6]]) p.blob(x * size, -10 * size, half * size, 12 * size, fruit);
            for (const x of [-8.5, -3, 3, 8.5]) p.bend(dark, 1.3, [x * 0.6 * size, -21 * size], [x * 1.5 * size, -10 * size], [x * 0.8 * size, 1 * size]);
            p.blob(-7 * size, -15 * size, 3 * size, 2 * size, COLOURS.shine, -0.6);
            p.bend(c.stem, 4 * size, [0, -20 * size], [0, -26 * size], [5 * size, -27 * size]);
            leaf(-16, 8, 0.85, c.leaf);
            leaf(17, 8, 0.8, c.leafLight);
        },
        pumpkin(p, stage, c) { // one round one on the tile, rounder and taller than the squash, on a vine with a curly tendril
            if (stage === 0) return sprout(p, c, 1.8);
            vine(p, c, [0, 0.6, 1, 1][stage]);
            if (stage === 1) {
                for (const turn of [-1.2, -0.6, 0, 0.6, 1.2]) p.leaf(0, -1, 9, 4, turn, COLOURS.squashFlower);
                p.blob(0, -3, 2.2, 1.8, COLOURS.goldenDark);
                return;
            }
            pumpkinFruit(p, c, stage === 3 ? 1 : 0.55, stage === 3);
        },
        moonmelon(p, stage, c) { // a pale melon that looks like the moon, craters and all. By day it's asleep (c.asleep) with its leaves folded
            if (stage === 0) return sprout(p, c, 1.8);
            const wide = [0, 0.6, 1, 1][stage];
            p.bend(c.stem, 2.4, [-28 * wide, 4], [-12, -10 * wide], [2, 0]);
            p.bend(c.stem, 2.4, [28 * wide, 3], [14, 11 * wide], [-2, 0]);
            for (const [x, y, size, colour] of [[-26, 3, 1, c.leaf], [-16, -8, 1.05, c.leafLight], [15, -9, 1, c.leaf], [27, 2, 0.95, c.leafLight]]) {
                if (c.asleep) {
                    for (const side of [-1, 1]) p.leaf(x * wide, y + 4, 13 * size, 3, side * 0.2, side < 0 ? c.leafDark : colour);
                    continue;
                }
                p.blob(x * wide, y, 8.5 * size, 6 * size, c.leafDark);
                p.blob(x * wide, y - 1.3, 7.4 * size, 5 * size, colour);
                p.line(c.leafDark, 1, [x * wide - 4 * size, y - 1], [x * wide + 4 * size, y - 1.4]);
            }
            if (stage === 1) { // a moonflower, which is open at night and a bud by day
                for (const turn of c.asleep ? [-0.15, 0.15] : [-1.3, -0.65, 0, 0.65, 1.3]) p.leaf(0, -1, 11, 4.4, turn, turn < 0 ? COLOURS.moonFlowerDark : COLOURS.moonFlower);
                if (!c.asleep) p.blob(0, -3, 2.2, 1.8, COLOURS.goldenDark);
                return;
            }
            const size = stage === 3 ? 1 : 0.55;
            const [fruit, dark] = stage === 3 ? [c.fruit, c.fruitDark] : [COLOURS.melonUnripe, COLOURS.melonUnripeDark];
            const crater = stage === 3 && c.fruit === FRUIT.moonmelon[0] ? COLOURS.crater : dark;
            p.blob(0, -13 * size + 1, 17 * size, 15 * size, dark); // its shaded side, a crescent along the left
            p.blob(2.2 * size, -13.6 * size, 14.6 * size, 13.4 * size, fruit);
            for (const [x, y, half] of [[6, -19, 3.2], [-3, -12, 2.6], [8, -8, 3.8], [1, -22, 1.6], [0.5, -4.5, 1.7]]) p.blob(x * size, y * size, half * size, half * 0.8 * size, crater);
            p.blob(-5 * size, -19.5 * size, 2.8 * size, 2 * size, COLOURS.shine, -0.6);
            p.bend(c.stem, 3.4 * size, [0, -26 * size], [0, -32 * size], [6 * size, -33 * size]);
        },
        vineBerry(p, stage, c) { // what's left of the vines, tamed: their dark canes in two arches, with thorns, and heavy purple berries hanging from them
            if (stage === 0) {
                p.bend(COLOURS.vine, 2.6, [0, 2], [-2, -9], [5, -12]);
                p.leaf(0, -4, 9, 4, -1, c.leafDark);
                p.leaf(4, -11, 9, 4, 0.7, c.leaf);
                return;
            }
            const size = [0, 0.6, 0.95, 1][stage];
            const cane = (width, ...points) => { p.bend(COLOURS.vineDark, width + 1.6, ...points); p.bend(COLOURS.vine, width, ...points); };
            const leaf = (x, y, long, turn, colour) => {
                p.leaf(x * size, y * size, long * size, 6 * size, turn, c.leafDark);
                p.leaf(x * size, y * size - 1, long * size * 0.86, 4.6 * size, turn, colour);
            };
            const at = (x, y) => [x * size, y * size];
            leaf(-22, -2, 14, -1.9, c.leaf);
            leaf(22, -1, 14, 1.9, c.leaf);
            cane(3.2, at(-3, 3), at(-20, -46), at(-27, 2));
            cane(3.2, at(3, 3), at(19, -52), at(27, 1));
            cane(3.4, at(0, 4), at(-4, -30), at(6, -35));
            for (const [x, y, side] of [[-9, -17, 1], [-22, -17, -1], [9, -20, -1], [22, -18, 1], [-2, -19, -1]]) p.shape(COLOURS.thorn, at(x, y - 1.6), at(x + side * 4.6, y - 2.6), at(x, y + 1.6));
            leaf(-16, -22, 13, -0.7, c.leafLight);
            leaf(14, -25, 13, 0.75, c.leafLight);
            leaf(5, -34, 13, 1.1, c.leaf);
            leaf(2, -30, 12, -0.6, c.leafLight);
            if (stage === 1) return;
            for (const [x, y, big] of [[-15, -11, 0.95], [15, -13, 1], [0, -8, 1.2]]) {
                if (stage === 2) { // still small and green, under what's left of a flower
                    p.blob(x, y, 4, 4.4, c.leafDark);
                    p.blob(x - 0.6, y - 0.7, 3, 3.3, c.leafLight);
                    for (const turn of [-1, 0, 1]) p.leaf(x, y - 3, 4.6, 2, turn, COLOURS.petal);
                    continue;
                }
                p.blob(x, y, 8.4 * big, 9.6 * big, c.fruitDark);
                for (const [across, down] of [[-3.6, -4.2], [3.4, -4.4], [0, -1.6], [-4.4, 1.2], [4.2, 1], [-1.9, 4.8], [2.4, 4.6]]) {
                    p.blob(x + across * big, y + down * big, 3.2 * big, 3.2 * big, c.fruit);
                    p.blob(x + (across - 1) * big, y + (down - 1.1) * big, 1.05 * big, 0.85 * big, COLOURS.shine);
                }
                for (const turn of [-1.25, -0.4, 0.4, 1.25]) p.leaf(x, y - 7 * big, 6.6 * big, 2.6 * big, turn, turn < 0 ? c.leaf : c.leafLight);
            }
        },
        corn(p, stage, c) {
            const ripe = stage === 3;
            const tall = [8, 17, 29, 33][stage];
            p.line(c.stem, stage ? 2.8 : 2, [0, 0], [0, -tall]);
            for (const [part, side] of [[0.12, -1], [0.22, 1], [0.42, -1], [0.55, 1], [0.75, -1], [0.82, 1]].slice(0, stage ? 6 : 2)) {
                const long = tall * (0.42 - part * 0.16);
                const y = -tall * part;
                p.bend(side < 0 ? c.leafDark : c.leaf, 3, [0, y], [side * long * 0.6, y - long * 0.75], [side * long, y - long * 0.12]);
            }
            if (!stage) return;
            p.leaf(0, -tall, 6, 2.6, -0.3, c.leafLight);
            p.leaf(0, -tall, 6, 2.6, 0.3, c.leafLight);
            if (stage < 2) return;
            for (const turn of [-0.6, -0.2, 0.2, 0.6]) p.line(ripe ? c.fruitDark : c.old, 1.2, [0, -tall], [Math.sin(turn) * 7, -tall - 6]);
            for (const [side, up] of ripe ? [[-4.6, 13], [4.6, 19]] : [[4, 16]]) {
                if (ripe) {
                    p.blob(side, -up, 3.4, 6.6, c.fruitDark, side * 0.05);
                    p.blob(side - 0.5, -up - 0.8, 2.5, 5.6, c.fruit, side * 0.05);
                }
                p.leaf(side * 0.8, -up + 7, ripe ? 9 : 12, 3.6, side * 0.09, c.leafLight);
            }
        },
        tomato(p, stage, c) {
            if (stage === 0) return sprout(p, c, 1.1);
            const tall = [0, 12, 22, 24][stage];
            p.line(COLOURS.woodLight, 2, [1.5, 1], [1.5, -tall - 4]);
            p.bend(c.stem, 2, [0, 0], [-3, -tall / 2], [1, -tall]);
            for (const [x, part, n] of [[-6, 0.3, 0], [6.5, 0.36, 0], [-5.5, 0.62, 0], [6, 0.7, 0], [-3, 0.48, 1], [4, 0.54, 1], [0, 0.9, 1], [-2.5, 0.8, 2], [3, 0.28, 2]]) {
                const size = stage === 1 ? 0.7 : 1;
                p.blob(x * size, -tall * part, 4.9 * size, 3.7 * size, [c.leafDark, c.leaf, c.leafLight][n], x * 0.07);
            }
            if (stage < 2) return;
            const [fruit, dark] = stage === 3 ? [c.fruit, c.fruitDark] : [COLOURS.unripe, COLOURS.unripeDark];
            for (const [x, y] of [[-5.5, -8], [5.5, -10], [0, -14.5], [-4.5, -18], [4.5, -19.5]].slice(0, stage === 3 ? 5 : 3)) {
                p.blob(x, y, 3.8, 3.6, dark);
                p.blob(x - 0.4, y - 0.5, 3, 2.8, fruit);
                p.blob(x - 1.4, y - 1.6, 0.9, 0.7, COLOURS.shine);
            }
        },
        strawberry(p, stage, c) { // a low bush with its leaves in threes, white flowers, and berries that hang out over the soil
            if (stage === 0) return sprout(p, c, 1.1);
            const size = [0, 0.7, 1, 1][stage];
            const three = (x, y, big, colour) => { // one leaf: three round ones on a stem
                p.line(c.stem, 1.3, [0, 0], [x * 0.7, y + 2]);
                for (const [side, up] of [[-3.2, 0.6], [3.2, 0.6], [0, -2.4]]) p.blob(x + side * big, y + up * big, 3.3 * big, 2.7 * big, colour, side * 0.09);
            };
            for (const [x, y, colour] of [[-7, -8, c.leafDark], [7, -8, c.leafDark], [0, -13, c.leafDark], [-4, -10, c.leaf], [5, -11, c.leaf], [0, -7, c.leafLight]]) three(x * size, y * size, size, colour);
            if (stage === 2) {
                for (const [x, y] of [[-6, -4], [6, -5], [1, -13]]) {
                    for (let n = 0; n < 5; n++) p.blob(x + Math.cos(n * 1.257 - 1.57) * 1.7, y + Math.sin(n * 1.257 - 1.57) * 1.5, 1.4, 1.2, COLOURS.petal);
                    p.blob(x, y, 1, 0.9, COLOURS.golden);
                }
            }
            if (stage < 3) return;
            for (const [x, y] of [[-7.5, -1], [7.5, -2], [0.5, 1.5], [-2, -9.5], [5, -8]]) {
                p.bend(c.stem, 1, [x * 0.4, y - 6], [x * 0.9, y - 7], [x, y - 3.4]);
                p.leaf(x, y + 4.6, 9.4, 5.4, 0, c.fruitDark); // pointed at the bottom
                p.blob(x, y - 1.4, 3.7, 3, c.fruitDark);
                p.blob(x - 0.4, y - 1.6, 3.1, 2.6, c.fruit);
                p.leaf(x - 0.3, y + 3.4, 6.6, 3.6, 0, c.fruit);
                for (const [dx, dy] of [[-1.5, -1.6], [1.1, -1.9], [-0.2, 0.3]]) p.blob(x + dx, y + dy, 0.45, 0.6, COLOURS.goldenLeaf);
                for (const turn of [-1.2, 0, 1.2]) p.leaf(x, y - 3.4, 3, 1.4, turn, c.leafLight);
            }
        },
        vanilla(p, stage, c) { // an orchid that climbs a stick, with thick leaves, pale flowers and long brown pods
            const tall = [11, 22, 32, 34][stage];
            p.line(COLOURS.woodDark, 2.6, [0, 1], [0, -tall - 3]);
            p.line(COLOURS.woodLight, 1.2, [-0.6, 1], [-0.6, -tall - 3]);
            for (let up = 2, side = 1; up < tall - 3; up += 6, side = -side) { // the vine, round and round it
                p.bend(c.stem, 2, [side * 2, -up], [side * -4.4, -up - 3], [side * -2, -up - 6]);
                p.leaf(side * 1.6, -up - 2, 9, 3.4, side * 1.15, side < 0 ? c.leafDark : c.leaf);
            }
            p.leaf(0, -tall + 1, 7, 3, 0.35, c.leafLight);
            if (stage < 2) return;
            const flower = (x, y, size) => {
                for (const turn of [-1.9, -0.95, 0, 0.95, 1.9]) p.leaf(x, y, 5.4 * size, 2 * size, turn, turn ? COLOURS.goldenLeaf : c.fruit);
                p.blob(x, y + 0.6 * size, 1.5 * size, 1.6 * size, COLOURS.golden);
            };
            if (stage === 2) {
                flower(-5, -17, 1);
                flower(5.5, -25, 1);
                return;
            }
            for (const [x, y, long] of [[-6.6, -17, 13], [-4.6, -18, 14.5], [-2.8, -17, 12], [4.6, -26, 13], [6.6, -25, 14.5]]) { // the pods, in bunches
                p.bend(c.fruitDark, 2.1, [x * 0.5, y], [x * 1.25, y + 2], [x * 1.1, y + long]);
                p.bend(COLOURS.woodLight, 0.6, [x * 0.5 - 0.5, y + 1], [x * 1.25 - 0.5, y + 3], [x * 1.1 - 0.5, y + long - 2]);
            }
            flower(4, -32, 0.95);
        },
    };

    /** The colours a crop is drawn with (see PLANTS), or a golden one. asleep: it's a crop that only grows at night, by day. */
    function plantColours(crop, golden, asleep = false) {
        const [fruit, fruitDark] = golden ? [COLOURS.golden, COLOURS.goldenDark] : FRUIT[crop];
        const { leaf, leafDark, leafLight, stem, old, goldenLeaf } = COLOURS;
        return golden
            ? { fruit, fruitDark, leaf: goldenLeaf, leafDark: fruitDark, leafLight: COLOURS.sparkle, stem: fruitDark, old: goldenLeaf, asleep }
            : { fruit, fruitDark, leaf, leafDark, leafLight, stem, old, asleep };
    }

    /** Draws a tile's worth of that crop around 0, 0. variant 0 or 1: the plants stand a bit differently. asleep: as in plantColours(). */
    function paintCrop(ctx, crop, stage, golden, variant, asleep = false) {
        const p = pen(ctx);
        const colours = plantColours(crop, golden, asleep);
        const spots = ONE_PLANT.includes(crop) ? [[0, 3]] : SPOTS;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        spots.forEach(([x, y], n) => {
            const flip = (n + variant) % 2 ? -1 : 1;
            const wide = ONE_PLANT.includes(crop) ? 20 : 5 + stage * 1.6;
            p.blob(x, y + 4, wide, wide * 0.42, COLOURS.shadow);
            ctx.save();
            ctx.translate(x + flip * 1.5, y + 4);
            ctx.scale(flip * (0.96 + ((n * 2 + variant) % 3) * 0.05), 0.96 + ((n + variant) % 3) * 0.05);
            (PLANTS[crop] ?? plainPlant)(p, stage, colours);
            ctx.restore();
        });
    }

    /** A giant of Giant Growth around 0, 0, the middle of its one tile: a single plant, far over the others, in soil it has pushed up. */
    function paintTitan(ctx, crop, stage, golden, variant, asleep = false) {
        const p = pen(ctx);
        const size = TITAN_SIZE[stage] * (ONE_PLANT.includes(crop) ? 0.62 : 1); // those are big already
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        p.blob(0, 8, 14 + stage * 7, 6 + stage * 3, COLOURS.shadow);
        for (const [x, y, wide] of [[-13, 6, 8], [13, 7, 9], [0, 11, 11]]) p.blob(x, y, wide, wide * 0.5, x ? COLOURS.dryRow : COLOURS.dry);
        ctx.save();
        ctx.translate(0, 8);
        ctx.scale(variant ? -size : size, size);
        (PLANTS[crop] ?? plainPlant)(p, stage, plantColours(crop, golden, asleep));
        ctx.restore();
    }

    /** What's painted for the crop on a tile, and what that covers: a tile's worth of it, or one giant of Giant Growth. */
    const plantsOn = (tile) => (tile.dna?.titan ? [paintTitan, TITAN_BOX, ' titan'] : [paintCrop, BOX, '']);

    /** One of the giant pumpkin's big leaves, with five lobes and its veins, from where its stalk ends at x, y. turn: where it points (0 is straight up). */
    function giantLeaf(p, c, x, y, size, turn, colour) {
        const far = (aside, long) => [x + Math.sin(turn + aside) * long * size, y - Math.cos(turn + aside) * long * size * 0.72]; // it lies down, so it's flatter than it's wide
        const lobes = [[-1.75, 13], [1.75, 13], [-0.85, 18], [0.85, 18], [0, 22]];
        for (const [grow, paint] of [[1.8, c.leafDark], [0, colour]]) {
            for (const [aside, long] of lobes) p.blob(...far(aside, long), 10.5 * size + grow, 8 * size + grow, paint);
            p.blob(...far(0, 9), 13 * size + grow, 10 * size + grow, paint);
        }
        for (const [aside, long] of lobes) p.line(c.leafDark, 1.3, [x, y], far(aside, long + 3));
    }

    /** One rib of the giant pumpkin, from where they all meet, in the dip around the stem: up over its shoulder and out, and heavy at the bottom, where it has sunk. */
    function giantRib(ctx, colour, [topX, top], [x, bottom], wide) {
        ctx.beginPath();
        ctx.moveTo(topX, top);
        const over = topX + (x - topX) * 0.75;
        ctx.bezierCurveTo(over - wide * 1.2, top - 19, x - wide * 1.5, bottom, x, bottom);
        ctx.bezierCurveTo(x + wide * 1.5, bottom, over + wide * 1.2, top - 19, topX, top);
        ctx.fillStyle = colour;
        ctx.fill();
    }

    /**
     * A giant pumpkin around 0, 0, the middle of its 3x3 (see "Giant pumpkins" in farmRules.js). It isn't a big one of
     * pumpkinFruit(), but like the ones at a show: so heavy that it has sunk and leans to one side, with deep ribs, pale scars
     * where the skin has stretched, and a stem as thick as a branch. The soil has cracked under it, and a small green one (golden with the rest of it) shows its size.
     */
    function paintGiant(ctx, golden) {
        const p = pen(ctx);
        const c = plantColours('pumpkin', golden);
        const [light, pale] = golden ? [COLOURS.giantGolden, COLOURS.sparkle] : [COLOURS.giantLight, COLOURS.giantPale];
        const bark = [c.stem, c.leafDark, c.leafLight];
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        // The soil: cracks out from under it, and what it has pushed up around it
        for (const points of [[[-30, 44], [-36, 50], [-30, 53], [-34, 56]], [[4, 46], [0, 54], [7, 58], [4, 65]], [[24, 44], [28, 52], [36, 53]], [[-92, 14], [-106, 12], [-112, 15]], [[90, 14], [104, 10], [110, 14]]]) {
            p.line(COLOURS.wetRow, 2.4, ...points);
        }
        p.blob(3, 27, 100, 31, COLOURS.shadow);
        mounds(p, 11, [[-84, 20], [88, 17], [-62, 33], [66, 32], [-34, 41], [38, 41], [2, 44]]);
        // Its vine, over the ground to both sides, and the leaves behind it
        limb(p, 6, [-128, 6], [-104, -20], [-60, -8], bark);
        limb(p, 6, [126, 2], [106, -24], [60, -10], bark);
        giantLeaf(p, c, -74, -20, 1.15, -0.75, c.leaf);
        giantLeaf(p, c, 78, -22, 1.2, 0.8, c.leaf);
        giantLeaf(p, c, -98, -2, 1, -1.5, c.leafLight);
        giantLeaf(p, c, 100, -6, 1, 1.45, c.leafLight);
        // The pumpkin: the ribs from the back to the front, each with a dark edge, which is the groove between it and the next
        const ribs = [[-12, -50, -60, 25, 29], [16, -46, 63, 28, 29], [-9, -51, -36, 34, 28], [12, -48, 40, 36, 28], [1, -47, 1, 39, 27]]; // [x and y of its top, x and y of its bottom, how wide]
        for (const [topX, top, x, bottom, wide] of ribs) {
            giantRib(ctx, c.fruitDark, [topX, top - 2], [x, bottom + 2], wide + 2.5);
            giantRib(ctx, c.fruit, [topX, top], [x - 0.5, bottom - 1.5], wide);
            giantRib(ctx, light, [topX + (x - topX) * 0.3 - 2, top + 3], [x - wide * 0.2, bottom - 17], wide * 0.56);
        }
        // The scars, the pale side it has lain on, and the shine
        for (const [from, by, to] of [[[-49, 12], [-44, 4], [-46, -6]], [[-45, 3], [-38, 2], [-35, -5]], [[-52, 5], [-55, 0], [-54, -6]], [[44, 24], [50, 16], [47, 6]], [[49, 14], [57, 13], [59, 5]], [[47, 18], [41, 13], [40, 7]], [[-6, 32], [-3, 25], [-6, 18]], [[-4, 25], [3, 23], [4, 17]]]) {
            p.bend(pale, 1.7, from, by, to);
        }
        p.blob(-45, -37, 9, 5, COLOURS.shine, -0.7);
        p.blob(-60, -23, 3.6, 2.4, COLOURS.shine, -0.95);
        // Its stem, with a foot over the ribs, bent over and cut off
        p.blob(1, -51, 21, 7, c.fruitDark);
        for (const [x, y] of [[-14, -49], [-6, -44], [7, -44], [16, -48]]) p.bend(c.leafDark, 8, [2, -61], [x * 0.5, -54], [x, y]);
        for (const [x, y] of [[-13, -50], [-5.5, -45.5], [7, -45.5], [15, -49]]) p.bend(c.stem, 4.6, [2, -63], [x * 0.5, -55], [x, y]);
        limb(p, 14, [1, -58], [-1, -78], [20, -83], bark);
        p.bend(c.leafDark, 1.5, [4, -56], [4, -72], [20, -79.5]);
        p.blob(22, -83, 4.8, 8, c.leafDark, 0.2);
        p.blob(22.8, -83, 3.1, 5.8, COLOURS.woodLight, 0.2);
        // In front of it: leaves, a flower, and the small one that never got any bigger
        limb(p, 4.5, [-112, 12], [-92, 32], [-54, 37], bark);
        giantLeaf(p, c, -82, 25, 0.8, -1.2, c.leafLight);
        giantLeaf(p, c, -58, 37, 0.7, 1.9, c.leaf);
        for (const turn of [-1.3, -0.65, 0, 0.65, 1.3]) p.leaf(-70, 31, 14, 6, turn, COLOURS.squashFlower);
        p.blob(-70, 28, 3.4, 2.8, COLOURS.goldenDark);
        limb(p, 4, [112, 8], [106, 30], [62, 36], bark);
        giantLeaf(p, c, 88, 24, 0.7, 1.3, c.leaf);
        ctx.save();
        ctx.translate(56, 43);
        p.blob(0, 0, 17, 6, COLOURS.shadow);
        pumpkinFruit(p, c, 0.8, golden);
        ctx.restore();
    }

    // ----- The vines (see "The vines" in farmRules.js): the plant that got out of the DNA Lab. All of it is in a dark green no crop
    // has, with buds, bulbs and leaves of the crop it came from, so it can be seen what it once was

    /** A thick stem from one point to another that bends towards a third: a dark edge, the stem and a light along its top. */
    function limb(p, thick, from, by, to, [colour, dark, light] = [COLOURS.vine, COLOURS.vineDark, COLOURS.vineLight]) {
        const up = ([x, y]) => [x, y - thick * 0.22];
        p.bend(dark, thick + 2.6, from, by, to);
        p.bend(colour, thick, from, by, to);
        p.bend(light, thick * 0.28, up(from), up(by), up(to));
    }

    /** The soil a stem has pushed up where it goes into the ground, at those points. */
    function mounds(p, thick, points) {
        for (const [x, y] of points) {
            p.blob(x, y + thick * 0.35, thick * 1.25, thick * 0.62, COLOURS.dryRow);
            p.blob(x - thick * 0.1, y + thick * 0.2, thick, thick * 0.42, COLOURS.dry);
        }
    }

    /** A tendril that curls up at its end: from a point, so far out, and round with that radius. way: -1 or 1, to the left or the right. */
    function tendril(p, [x, y], [outX, outY], radius, way, colour = COLOURS.vineLight, thick = 1.8) {
        const points = [[x, y], [x + outX * 0.5 - way * 2, y + outY * 0.65]];
        for (let n = 0; n <= 14; n++) {
            const turn = -Math.PI + n / 14 * Math.PI * 3.1;
            const far = radius * (1 - n / 17);
            points.push([x + outX + way * (radius + Math.cos(turn) * far), y + outY + Math.sin(turn) * far * 0.9]);
        }
        p.line(COLOURS.vineDark, thick + 1.8, ...points);
        p.line(colour, thick, ...points);
    }

    /** A bud in the crop's colours, half out of its dark husk. */
    function bud(p, x, y, size, [fruit, fruitDark]) {
        p.blob(x, y, 5.2 * size, 5.4 * size, COLOURS.vineDark);
        p.blob(x, y - 0.6 * size, 4 * size, 4.4 * size, fruitDark);
        p.blob(x - 0.6 * size, y - 1.2 * size, 3 * size, 3.3 * size, fruit);
        p.blob(x - 1.5 * size, y - 2.6 * size, 1 * size, 0.8 * size, COLOURS.shine);
        for (const turn of [-0.9, 0.9]) p.leaf(x, y + 5 * size, 7 * size, 2.4 * size, turn, COLOURS.husk);
    }

    /** Where a vine's stem crosses the edge to the tile on that side (a number in VINE_SIDES). */
    const vineEdge = (side) => { const [col, row] = VINE_SIDES[side]; return [(col - row) * TILE_W / 4, (col + row) * TILE_H / 4]; };

    /** Where it bends on its way in to the middle, so it winds instead of going straight. */
    const vineBend = (side, variant) => { const [x, y] = vineEdge(side); const aside = (side + variant) % 2 ? 7 : -7; return [x * 0.5 + aside, y * 0.5 - aside * 0.55]; };

    /** The stems of a vine around 0, 0: one from each of its sides. isThick: others grow from it, so it takes more than a hit. */
    function paintVine(ctx, crop, sides, isThick, variant) {
        const p = pen(ctx);
        ctx.lineJoin = 'round';
        const thick = isThick ? 8.5 : 5.5;
        for (const side of sides) p.bend(COLOURS.shadow, thick + 5, [vineEdge(side)[0], vineEdge(side)[1] + 5], [vineBend(side, variant)[0], vineBend(side, variant)[1] + 5], [0, 5]);
        for (const side of sides) limb(p, thick, vineEdge(side), vineBend(side, variant), [0, 0]);
        for (const side of sides) { // its thorns
            const [[x, y], [byX, byY]] = [vineEdge(side), vineBend(side, variant)];
            for (const [part, turn] of [[0.3, -0.5], [0.62, 0.6]]) {
                const at = (from, by) => from * (1 - part) * (1 - part) + 2 * by * part * (1 - part);
                p.leaf(at(x, byX), at(y, byY) - thick * 0.3, 7, 1.7, turn, COLOURS.thorn);
            }
        }
        p.blob(0, 0.5, thick * 0.95, thick * 0.72, COLOURS.vineDark);
        p.blob(0, -0.5, thick * 0.75, thick * 0.52, COLOURS.vine);
        p.blob(-1.2, -1.6, thick * 0.32, thick * 0.2, COLOURS.vineLight);
    }

    /** What stands on the stems, and sways: leaves, tendrils that feel their way up over the crop, and a bud or two. */
    function paintVineLeaves(ctx, crop, isThick, variant) {
        const p = pen(ctx);
        ctx.lineJoin = 'round';
        const flip = variant % 2 ? -1 : 1;
        const colours = FRUIT[crop];
        tendril(p, [flip * 5, -2], [flip * 9, -24], 5.5, flip);
        if (!isThick) tendril(p, [-flip * 4, -1], [-flip * 12, -13], 4.2, -flip, COLOURS.vineTip);
        const leaves = isThick ? [[-13, 3, 21, 7.5, -1.15], [12, 5, 20, 7.5, 1.2], [3, -3, 19, 6.5, -0.3], [-3, 6, 15, 6, 2.5]] : [[-9, 2, 17, 6, -1.05], [9, 3, 16, 6, 1.15]];
        for (const [x, y, long, wide, turn] of leaves) {
            p.leaf(x * flip, y, long + 2.5, wide + 1.8, turn * flip, COLOURS.vineDark);
            p.leaf(x * flip, y - 0.6, long, wide, turn * flip, COLOURS.vine);
            p.leaf(x * flip, y - 1, long * 0.8, wide * 0.34, turn * flip, COLOURS.vineLight);
        }
        bud(p, -flip * 7, -7, isThick ? 1.15 : 0.9, colours);
        if (isThick) bud(p, flip * 14, 1, 0.85, colours);
    }

    /** What a root and the heart have in their bulb: the crop's colours, its ribs, and a slit in the front that glows when it's open. */
    function paintBulb(p, x, y, wide, high, [fruit, fruitDark], isOpen) {
        p.blob(x, y, wide + 2.5, high + 2.5, COLOURS.vineDark);
        p.blob(x, y, wide, high, fruitDark);
        p.blob(x - wide * 0.1, y - high * 0.08, wide * 0.84, high * 0.88, fruit);
        for (const part of [-0.72, -0.34, 0.34, 0.72]) p.bend(fruitDark, wide * 0.06, [x + part * wide * 0.4, y - high * 0.92], [x + part * wide * 1.45, y], [x + part * wide * 0.4, y + high * 0.92]);
        const slit = (colour, half, long) => p.leaf(x, y + long, long * 2, half * 1.5, 0, colour);
        slit(COLOURS.vineDark, wide * (isOpen ? 0.62 : 0.2), high * 0.74);
        if (isOpen) {
            slit(COLOURS.light, wide * 0.44, high * 0.62);
            slit(COLOURS.golden, wide * 0.27, high * 0.5);
            slit(COLOURS.sparkle, wide * 0.1, high * 0.36);
        }
        p.blob(x - wide * 0.5, y - high * 0.52, wide * 0.17, high * 0.1, COLOURS.shine, -0.6);
    }

    /** The dark leaves around a bulb that's long high: folded over it while it's shut, and hanging out to the sides when it's open. */
    function paintHusk(p, x, y, wide, long, isOpen, isFront) {
        const leaves = isOpen
            ? (isFront ? [[-0.5, -1.75, 0.62], [0.5, 1.75, 0.62]] : [[-0.55, -0.85, 0.95], [0.55, 0.85, 0.95], [-0.7, -1.4, 0.85], [0.7, 1.4, 0.85]])
            : (isFront ? [[-0.95, 0.22, 1], [0.95, -0.22, 1], [-0.5, 0.1, 1.08], [0.5, -0.1, 1.08], [0, 0, 0.94]] : [[-0.7, -0.05, 1.12], [0.7, 0.05, 1.12]]);
        for (const [aside, turn, size] of leaves) {
            const leaf = (part, narrow, colour) => p.leaf(x + aside * wide * 0.75, y, long * size * part, wide * 0.5 * narrow, turn, colour);
            leaf(1.05, 1.16, COLOURS.vineDark);
            leaf(1, 1, isFront ? COLOURS.husk : COLOURS.vine);
            leaf(0.88, 0.16, isFront ? COLOURS.huskLight : COLOURS.vineLight);
        }
    }

    /** The crop it came from, grown together with the top of a bulb: its ripe plant, that big, in the vines' green. */
    function paintCrown(ctx, crop, x, y, size) {
        const { fruit, fruitDark } = plantColours(crop, false);
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(size * (ONE_PLANT.includes(crop) ? 0.62 : 1), size * (ONE_PLANT.includes(crop) ? 0.62 : 1));
        (PLANTS[crop] ?? plainPlant)(pen(ctx), STAGES, { fruit, fruitDark, leaf: COLOURS.vine, leafDark: COLOURS.vineDark, leafLight: COLOURS.vineLight, stem: COLOURS.vine, old: COLOURS.huskLight, asleep: false });
        ctx.restore();
    }

    // A root around 0, 0 and the heart around the middle of its four tiles, each in three parts so the bulb can beat on its own: what's
    // behind it, the bulb, and what's in front of it. Where the middle of the bulb is, and half its size
    const ROOT = { bulb: [0, -31], half: [19, 22] };
    const HEART = { bulb: [0, -112], half: [50, 60] };

    const ROOT_PARTS = {
        back(ctx, crop, isOpen) {
            const p = pen(ctx);
            p.blob(0, 5, 40, 17, COLOURS.shadow);
            for (const [x, y, wide] of [[-19, 0, 10], [18, 1, 11], [0, 9, 14], [2, -5, 13]]) p.blob(x, y, wide, wide * 0.5, x > 5 ? COLOURS.dryRow : COLOURS.dry); // the soil it pushed up
            for (const [x, y, up] of [[-34, -7, 14], [33, -8, 15], [-38, 5, 12], [38, 6, 12]]) limb(p, 6.5, [x, y], [x * 0.55, y - up], [0, -9]);
            mounds(p, 6.5, [[-34, -7], [33, -8], [-38, 5], [38, 6]]);
            paintHusk(p, 0, -8, 19, 46, isOpen, false);
        },
        bulb: (ctx, crop, isOpen) => paintBulb(pen(ctx), ...ROOT.bulb, ...ROOT.half, FRUIT[crop], isOpen),
        front(ctx, crop, isOpen) {
            const p = pen(ctx);
            paintHusk(p, 0, -7, 19, 46, isOpen, true);
            for (const [x, y, up] of [[-23, 14, 14], [22, 15, 15], [2, 19, 9]]) limb(p, 7.5, [x, y], [x * 0.6, y - up], [0, -8]);
            mounds(p, 7.5, [[-23, 14], [22, 15], [2, 19]]);
            for (const [x, y, turn] of [[-18, 5, -0.7], [18, 6, 0.6], [-30, -3, -0.4], [31, -3, 0.5]]) p.leaf(x, y, 9, 2, turn, COLOURS.thorn);
            paintCrown(ctx, crop, 0, isOpen ? -50 : -52, 1.05);
        },
    };

    /** The stem that feeds an armoured root, around 0, 0: as thick as a leg, up out of the soil and down again, with a thinner one through it. */
    function paintFeeder(ctx, crop) {
        const p = pen(ctx);
        ctx.lineJoin = 'round';
        p.blob(0, 7, 38, 15, COLOURS.shadow);
        limb(p, 8, [-12, -9], [2, -58], [17, 13]);
        limb(p, 15, [-27, 5], [-3, -74], [27, 3]);
        for (const [x, y, turn] of [[-19, -18, -0.9], [-8, -31, -0.4], [9, -33, 0.4], [20, -17, 0.9]]) p.leaf(x, y, 11, 2.6, turn, COLOURS.thorn);
        mounds(p, 11, [[-27, 6], [27, 5], [17, 14]]);
        bud(p, -4, -37, 1.35, FRUIT[crop]);
    }

    /** The armour on a root that's fed: hard scales over its whole bulb, as on a pine cone. */
    function paintArmour(ctx) {
        const p = pen(ctx);
        const [[x, y], [wide, high]] = [ROOT.bulb, ROOT.half];
        p.blob(x, y, wide + 5, high + 5, COLOURS.vineDark);
        for (const [up, count] of [[-0.8, 2], [-0.38, 3], [0.06, 4], [0.5, 3], [0.88, 2]]) { // from the top, each row over the one above it
            for (let n = 0; n < count; n++) {
                const [scaleX, scaleY] = [x + (n - (count - 1) / 2) * wide * 0.62, y + up * high];
                p.blob(scaleX, scaleY, 9.4, 10.6, COLOURS.driedDark);
                p.blob(scaleX, scaleY - 0.8, 7.6, 8.8, COLOURS.dried);
                p.blob(scaleX - 1.6, scaleY - 3.4, 3.6, 3.2, COLOURS.driedLight);
            }
        }
    }

    const HEART_PARTS = {
        back(ctx, crop, isOpen) {
            const p = pen(ctx);
            p.blob(0, 6, 88, 38, COLOURS.shadow);
            for (const [x, y, wide] of [[-46, -2, 24], [44, 0, 25], [0, 20, 34], [4, -12, 30], [-28, 14, 22], [30, 14, 22]]) p.blob(x, y, wide, wide * 0.48, x > 5 ? COLOURS.dryRow : COLOURS.dry);
            for (const [x, y, up] of [[-78, -14, 34], [76, -15, 36], [-40, -32, 24], [40, -33, 24], [-86, 4, 30], [85, 5, 30]]) limb(p, 13, [x, y], [x * 0.5, y - up], [0, -26]);
            mounds(p, 13, [[-78, -14], [76, -15], [-40, -32], [40, -33], [-86, 4], [85, 5]]);
            for (const [low, by, high] of [[-22, 34, -10], [22, -36, 12], [0, 26, 2]]) limb(p, 19, [low, 2], [by, -34], [high, -72]); // its trunk, twisted together
            paintHusk(p, 0, -52, 50, 124, isOpen, false);
            tendril(p, [-34, -52], [-38, -58], 11, -1, COLOURS.vineLight, 4);
            tendril(p, [34, -48], [40, -46], 12, 1, COLOURS.vineLight, 4);
        },
        bulb: (ctx, crop, isOpen) => paintBulb(pen(ctx), ...HEART.bulb, ...HEART.half, FRUIT[crop], isOpen),
        front(ctx, crop, isOpen) {
            const p = pen(ctx);
            paintHusk(p, 0, -50, 50, 124, isOpen, true);
            for (const [x, y, up] of [[-62, 24, 40], [60, 25, 42], [-24, 38, 34], [26, 38, 34]]) limb(p, 14, [x, y], [x * 0.55, y - up], [x * 0.12, -44]);
            mounds(p, 14, [[-62, 24], [60, 25], [-24, 38], [26, 38]]);
            limb(p, 11, [-30, -44], [0, -66], [30, -48]); // and one round the neck
            for (const [x, y, turn] of [[-44, 0, -0.7], [44, 0, 0.7], [-18, 4, -0.4], [20, 4, 0.4], [-66, -14, -0.5], [66, -14, 0.6], [0, -58, 0.1]]) p.leaf(x, y, 17, 3.6, turn, COLOURS.thorn);
            for (const [x, y, size] of [[-52, 12, 1.7], [54, 10, 1.5], [-30, -34, 1.4]]) bud(p, x, y, size, FRUIT[crop]);
            paintCrown(ctx, crop, 0, -164, 2.7);
        },
    };

    /**
     * The picnic table that's set when the heart has fallen (PICNIC says where), around 0, 0: a checked cloth with Ulla's pumpkin pie, two
     * mugs, Unit 02's notebook and a sprig of Vine Berries in a jar. It stands off the patch, along its edge, with a bench on each side.
     */
    function paintPicnic(ctx) {
        const p = pen(ctx);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        const at = (along, out, up = 0) => [(along - out) * TILE_W / 2, (along + out) * TILE_H / 2 - up]; // in tiles from the middle, and pixels up
        const flat = (colour, [from, to], [back, front], up) => p.shape(colour, at(from, back, up), at(to, back, up), at(to, front, up), at(from, front, up));
        const post = (along, out, high) => {
            const [x, y] = at(along, out);
            p.box(COLOURS.woodDark, x - 2.6, y - high, 5.2, high + 1.5, 1.5);
            p.box(COLOURS.wood, x - 2.6, y - high, 2.6, high + 1.5, 1.5);
        };
        /** A top of planks that high up, with the two sides of it that can be seen. */
        const planks = (long, [back, front], up, thick, count) => {
            p.shape(COLOURS.wood, at(-long, front, up), at(long, front, up), at(long, front, up - thick), at(-long, front, up - thick));
            p.shape(COLOURS.woodDark, at(long, back, up), at(long, front, up), at(long, front, up - thick), at(long, back, up - thick));
            flat(COLOURS.woodLight, [-long, long], [back, front], up);
            for (let n = 1; n < count; n++) {
                const out = back + (front - back) * n / count;
                p.line(COLOURS.wood, 1.2, at(-long, out, up), at(long, out, up));
            }
        };
        const bench = (out) => {
            for (const along of [-0.6, 0.6]) post(along, out, 13);
            planks(0.8, [out - 0.11, out + 0.11], 15, 3.5, 2);
        };

        for (const [long, out, half] of [[0.82, -0.6, 0.15], [0.88, 0.03, 0.36], [0.82, 0.66, 0.15]]) flat(COLOURS.shadow, [-long, long + 0.04], [out - half, out + half], 0);
        bench(-0.62);
        for (const out of [-0.24, 0.24]) for (const along of [-0.62, 0.62]) post(along, out, 26);
        const [high, side] = [30, 0.36]; // the table's height, and half its width
        planks(0.84, [-side, side], high, 4.5, 4);

        // The cloth, that hangs down over the side that can be seen
        const [cloth, wide, deep] = [0.56, 10, 6]; // half its length, and how many squares it has each way
        const checks = (n, m) => ((n + m) % 2 ? COLOURS.barnTrim : COLOURS.barn);
        for (let n = 0; n < wide; n++) {
            const [from, to] = [n, n + 1].map((k) => -cloth + 2 * cloth * k / wide);
            for (let m = 0; m < deep; m++) flat(checks(n, m), [from, to], [m, m + 1].map((k) => -side + 2 * side * k / deep), high + 0.6);
            for (const m of [0, 1]) p.shape(checks(n, deep + m), at(from, side, high + 0.6 - m * 5), at(to, side, high + 0.6 - m * 5), at(to, side, high - 4.4 - m * 5), at(from, side, high - 4.4 - m * 5));
        }
        p.shape(COLOURS.shadow, at(-cloth, side, high + 0.6), at(cloth, side, high + 0.6), at(cloth, side, high - 9.4), at(-cloth, side, high - 9.4));

        // The jar with the berries, furthest back
        const [jarX, jarY] = at(-0.36, -0.1, high);
        for (const [x, y] of [[-6, -23], [1, -28], [7, -21]]) p.bend(COLOURS.vine, 1.6, [jarX, jarY - 6], [jarX + x * 0.2, jarY - 16], [jarX + x, jarY + y]);
        for (const [x, y, turn] of [[-3, -15, -1], [3, -17, 0.9], [0, -20, -0.5]]) p.leaf(jarX + x, jarY + y, 9, 3.2, turn, COLOURS.vineLight);
        for (const [x, y] of [[-6, -23], [1, -28], [7, -21], [-2, -22], [4, -25]]) {
            p.blob(jarX + x, jarY + y, 3.3, 3.3, FRUIT.vineBerry[1]);
            p.blob(jarX + x - 0.5, jarY + y - 0.5, 2.5, 2.5, FRUIT.vineBerry[0]);
            p.blob(jarX + x - 1.2, jarY + y - 1.3, 0.8, 0.7, COLOURS.shine);
        }
        p.box(COLOURS.waterDark, jarX - 5, jarY - 11, 10, 13, 3);
        p.box(COLOURS.waterLight, jarX - 5, jarY - 11, 6.5, 13, 3);
        p.blob(jarX, jarY - 11, 5, 1.8, COLOURS.water);

        const [pieX, pieY] = at(0.02, 0.02, high);
        p.blob(pieX, pieY + 1.5, 16, 8, COLOURS.shadow);
        p.blob(pieX, pieY - 1, 14.5, 7.4, FRUIT.pie[1]);
        p.blob(pieX, pieY - 4, 15.5, 7.8, FRUIT.pie[0]);
        p.blob(pieX, pieY - 4.4, 12, 5.7, FRUIT.pumpkin[1]);
        p.blob(pieX - 0.6, pieY - 4.8, 11, 5, FRUIT.pumpkin[0]);
        p.blob(pieX, pieY - 6, 3.6, 2, COLOURS.barnTrim); // a bit of cream

        for (const [along, out] of [[-0.1, 0.25], [0.34, -0.2]]) {
            const [x, y] = at(along, out, high);
            p.bend(COLOURS.androidDark, 1.8, [x + 3.5, y - 7], [x + 9, y - 5], [x + 3.5, y - 2]);
            p.box(COLOURS.androidShade, x - 4, y - 8.5, 8, 10, 2);
            p.box(COLOURS.android, x - 4, y - 8.5, 5, 10, 2);
            p.blob(x, y - 8.5, 4, 1.7, COLOURS.woodDark);
        }

        // The notebook, open, with a pencil on it
        flat(COLOURS.denimDark, [0.3, 0.6], [0.02, 0.29], high + 1);
        flat(COLOURS.paper, [0.32, 0.445], [0.04, 0.27], high + 2);
        flat(COLOURS.paper, [0.455, 0.58], [0.04, 0.27], high + 2);
        for (const page of [0.34, 0.475]) for (const out of [0.09, 0.15, 0.21]) p.line(COLOURS.androidDark, 0.9, at(page, out, high + 2), at(page + 0.085, out, high + 2));
        p.line(COLOURS.light, 1.8, at(0.47, 0.26, high + 3), at(0.6, 0.12, high + 3));

        bench(0.62);
    }

    /**
     * The fence around a root (wide: 1) or the heart (2 tiles), along two of its edges, the back ones or the front ones: a palisade of
     * thick logs with pale, sharpened tips, tied together with rope, and a taller one in each corner. Pale and with dark edges, so it
     * stands out from the soil and the vines. left: how many vines it still holds back, and that many out of `most` of its logs
     * stand. The others are snapped off, and the rope hangs down over them. It looks like the vineFence icon in icons.svg, so change them together.
     */
    function paintStakes(ctx, left, most, isFront, wide) {
        const p = pen(ctx);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        const [side, tip] = [wide * TILE_W / 2 - 5, (isFront ? 1 : -1) * (wide * TILE_H / 2 - 2.5)];
        const count = most * wide;
        const [size, half] = wide > 1 ? [1.4, 4.4] : [1, 3.5]; // the heart's is higher, how thick a log is
        const log = (x, y, high, half) => {
            const top = y - high;
            p.shape(COLOURS.logEdge, [x - half - 1.3, y + 2.6], [x - half - 1.3, top - 0.6], [x, top - half * 2 - 2], [x + half + 1.3, top - 0.6], [x + half + 1.3, y + 2.6]);
            p.shape(COLOURS.woodLight, [x - half, y + 1.4], [x - half, top], [x + half, top], [x + half, y + 1.4]);
            p.shape(COLOURS.wood, [x + half * 0.25, y + 1.4], [x + half * 0.25, top], [x + half, top], [x + half, y + 1.4]);
            p.shape(COLOURS.logCut, [x - half, top], [x, top - half * 2], [x + half, top], [x + half * 0.25, top + 1.8]);
            p.shape(COLOURS.logCutDark, [x + half * 0.25, top + 1.8], [x, top - half * 2], [x + half, top]);
        };
        const stump = (x, y) => {
            const torn = (out, up) => [[x - half - out, y - 5 - up], [x - half * 0.4, y - 10 - up * 2], [x, y - 6 - up], [x + half * 0.5, y - 8.5 - up * 2], [x + half + out, y - 3.5 - up]];
            p.shape(COLOURS.logEdge, [x - half - 1.3, y + 2.6], ...torn(1.3, 0.8), [x + half + 1.3, y + 2.6]);
            p.shape(COLOURS.logCut, [x - half, y + 1.4], ...torn(0, 0), [x + half, y + 1.4]);
            p.shape(COLOURS.wood, [x - half, y + 1.4], [x - half, y - 3], [x, y - 4], [x + half, y - 2], [x + half, y + 1.4]);
        };
        for (const way of [-1, 1]) {
            const at = (part) => [way * side * (1 - part), tip * part];
            const stands = (n) => (n * 3 + (way > 0 ? 1 : 0) + (isFront ? 2 : 0)) % most < left;
            const all = Array.from({ length: count }, (_, n) => ({ at: at((n + 1) / (count + 1)), isUp: stands(n) }));
            for (const { at: [x, y], isUp } of isFront ? all : [...all].reverse()) { // the ones furthest away first
                if (isUp) log(x, y, 17 * size, half);
                else stump(x, y);
            }
            // The rope, from each log that stands to the next one, as the ones in the corners always do
            const ends = [at(0), ...all.filter(({ isUp }) => isUp).map((one) => one.at), at(1)];
            for (let n = 1; n < ends.length; n++) {
                const [[fromX, fromY], [toX, toY]] = [ends[n - 1], ends[n]];
                const sag = Math.abs(toX - fromX) > side / (count + 1) * 1.5 ? 9 : 1.5;
                const up = 11 * size;
                for (const [colour, thick] of [[COLOURS.logEdge, 4.4], [COLOURS.straw, 2.4]]) p.bend(colour, thick, [fromX, fromY - up], [(fromX + toX) / 2, (fromY + toY) / 2 - up + sag], [toX, toY - up]);
            }
        }
        for (const [x, y] of isFront ? [[-side, 0], [side, 0], [0, tip]] : [[0, tip]]) {
            log(x, y, 21 * size, half + 0.9);
            for (const up of [11 * size - 1.5, 11 * size + 1.5]) {
                p.line(COLOURS.logEdge, 3.8, [x - half - 0.7, y - up], [x + half + 0.7, y - up]);
                p.line(COLOURS.straw, 2.2, [x - half - 0.7, y - up], [x + half + 0.7, y - up]);
            }
        }
    }

    /** The round shapes the giant sprinkler, the loading station and the DNA Lab are made of, standing at 0, 0. */
    function roundPen(p) {
        /** The wall of something round, from one height to another, half as wide as that at each: [height, half its width]. */
        const wall = (colour, [low, lowWide], [high, highWide], from = 0, to = Math.PI) => {
            const ring = (up, half) => Array.from({ length: 17 }, (_, n) => {
                const angle = from + (to - from) * n / 16;
                return [Math.cos(angle) * half, Math.sin(angle) * half * 0.5 - up];
            });
            p.shape(colour, ...ring(low, lowWide), ...ring(high, highWide).reverse());
        };
        return {
            wall,
            /** The same with its shaded side and a lid. */
            drum(low, high, [face, shade, lid]) {
                wall(face, low, high);
                wall(shade, low, high, 0, 1.05);
                p.blob(0, -high[0], high[1], high[1] * 0.5, lid);
            },
        };
    }

    /**
     * A giant sprinkler around 0, 0, the middle of its 2x2, without the arms (see drawGiantSprinkler()): a red steel tank on four
     * wooden legs, with a gauge and a glass tube that shows the water in it. A hose fills it from a standpipe in the ground beside it.
     */
    function paintRig(ctx) {
        const p = pen(ctx);
        const { wall, drum } = roundPen(p);
        const { tank: [bottom, top], wide } = RIG;
        const red = [COLOURS.barn, COLOURS.barnDark, COLOURS.barn];
        const steel = [COLOURS.metal, COLOURS.metalDark, COLOURS.metal];
        const around = (angle, half, up) => [Math.cos(angle) * half, Math.sin(angle) * half * 0.5 - up];
        const leg = (angle) => {
            const [hip, foot] = [around(angle, wide, bottom + 3), around(angle, wide + 6, 0)];
            p.blob(foot[0], foot[1] + 1, 8, 4, COLOURS.shadow);
            p.line(COLOURS.woodDark, 8, hip, foot);
            p.line(COLOURS.woodLight, 3.6, [hip[0] - 1.8, hip[1]], [foot[0] - 1.8, foot[1]]);
        };
        /** The two boards crossed between two legs. */
        const brace = (one, other) => {
            p.line(COLOURS.woodDark, 3.6, around(one, wide + 1, bottom - 6), around(other, wide + 5, 5));
            p.line(COLOURS.wood, 3.6, around(other, wide + 1, bottom - 6), around(one, wide + 5, 5));
        };
        const [right, left] = [Math.PI * 0.2, Math.PI * 0.8];

        p.blob(3, 5, 62, 30, COLOURS.shadow);
        leg(-right);
        leg(-left);
        brace(-right, -left);

        // The pipe up into the tank, and the hose to it from the standpipe, which is short and close to the legs so that all of it,
        // also the wheel at its top, is over the sprinkler's own 2x2 and not over the tiles around it
        p.blob(0, 1, 9, 4.5, COLOURS.metalDark);
        p.line(COLOURS.metalDark, 10, [0, 0], [0, -bottom]);
        p.line(COLOURS.metal, 4, [-2, 0], [-2, -bottom]);
        const [pipeX, pipeY] = [50, 11]; // where the standpipe comes out of the ground
        const pipe = (x, up) => [pipeX + x, pipeY - up];
        p.blob(...pipe(0, -1.5), 11, 5.5, COLOURS.concreteEdge); // the concrete it stands in
        p.blob(...pipe(0, 0), 10, 4.9, COLOURS.concrete);
        for (const [colour, thick, up] of [[COLOURS.hose, 6.5, 0], [COLOURS.hoseLight, 2, 1.4]]) {
            p.bend(colour, thick, pipe(-11, 8 + up), [36, 25 - up], [25, 23 - up]);
            p.bend(colour, thick, [25, 23 - up], [14, 21 - up], [6, -5 - up]);
        }
        p.line(COLOURS.brassDark, 8, [8.5, -2.5], [4, -7]);
        p.line(COLOURS.brass, 4.5, [8, -3.8], [4, -7.8]);
        p.line(COLOURS.metalDark, 8, pipe(0, 1), pipe(0, 18));
        p.line(COLOURS.metal, 3.4, pipe(-1.6, 2), pipe(-1.6, 18));
        p.line(COLOURS.metalDark, 7, pipe(0, 12), pipe(-7, 12));
        p.line(COLOURS.brassDark, 8.5, pipe(-8, 12), pipe(-11, 8));
        p.line(COLOURS.brass, 5, pipe(-8.4, 13), pipe(-11.2, 9.4));
        p.line(COLOURS.metalDark, 3, pipe(0, 18), pipe(0, 23));
        p.blob(...pipe(0, 23), 8, 4, COLOURS.barnDark); // the wheel that opens it
        p.blob(...pipe(0, 24.4), 8, 4, COLOURS.barn);
        p.blob(...pipe(0, 24.4), 5, 2.3, COLOURS.barnDark);
        p.line(COLOURS.barn, 1.8, pipe(-6.2, 24.4), pipe(6.2, 24.4));
        p.line(COLOURS.barn, 1.8, pipe(0, 27.6), pipe(0, 21.4));

        // The tank, with a steel band around each end and a pale one on the middle
        wall(COLOURS.barnDark, [bottom - 6, wide - 12], [bottom, wide]);
        drum([bottom, wide], [top, wide], red);
        wall('#cf5a45', [bottom, wide], [top, wide], 2.2, 2.5); // the light on its side
        for (const [low, high, colours] of [[bottom, bottom + 4, steel], [top - 4, top, steel]]) {
            wall(colours[0], [low, wide + 1], [high, wide + 1]);
            wall(colours[1], [low, wide + 1], [high, wide + 1], 0, 1.05);
        }
        brace(right, left);
        leg(right);
        leg(left);

        // The glass tube with the water, and the gauge
        const tube = [-14, 13.5 - bottom - 8]; // its lower end
        p.line(COLOURS.brassDark, 7.5, tube, [tube[0], tube[1] - 27]);
        p.line(COLOURS.waterLight, 4.4, [tube[0], tube[1] - 2], [tube[0], tube[1] - 25]);
        p.line(COLOURS.waterDark, 4.4, [tube[0], tube[1] - 2], [tube[0], tube[1] - 17]);
        const dial = [7, 14.5 - bottom - 22];
        p.blob(...dial, 8, 8.4, COLOURS.brassDark);
        p.blob(...dial, 6.4, 6.8, COLOURS.barnTrim);
        p.line(COLOURS.visor, 1.6, dial, [dial[0] + 3, dial[1] - 4]);
        p.blob(...dial, 1.4, 1.4, COLOURS.visor);

        // The roof, and the post the arms turn on
        const eaves = [top, wide + 3];
        p.blob(0, -top, eaves[1], eaves[1] * 0.5, COLOURS.roofLight);
        wall(COLOURS.roofLight, eaves, [top + 13, 8]);
        wall(COLOURS.roof, eaves, [top + 13, 8], -0.5, 1.05);
        p.blob(0, -top - 13, 8, 4, COLOURS.roofLight);
        drum([top + 12, 6.5], [RIG.arms - 3, 6.5], [COLOURS.metal, COLOURS.metalDark, COLOURS.metalDark]);
    }

    /**
     * A sprinkler around 0, 0, the middle of its tile, without the arms (see drawSprinkler()): the giant one's little brother, a
     * steel pipe held up by four wooden legs with crossed boards, and a hose to it from a tap in the ground beside it. No tank.
     */
    function paintStand(ctx) {
        const p = pen(ctx);
        const { wall, drum } = roundPen(p);
        const [hip, foot] = [30, 17]; // how high up the legs meet the pipe, and how far out they stand
        const around = (angle, half, up) => [Math.cos(angle) * half, Math.sin(angle) * half * 0.5 - up];
        const leg = (angle) => {
            const [top, end] = [around(angle, 6, hip), around(angle, foot, 0)];
            p.blob(end[0], end[1] + 0.6, 4.4, 2.2, COLOURS.shadow);
            p.line(COLOURS.woodDark, 5, top, end);
            p.line(COLOURS.woodLight, 2.2, [top[0] - 1.1, top[1]], [end[0] - 1.1, end[1]]);
        };
        /** The two boards crossed between two legs. */
        const brace = (one, other) => {
            p.line(COLOURS.woodDark, 2.4, around(one, 9, hip - 9), around(other, 15, 5));
            p.line(COLOURS.wood, 2.4, around(other, 9, hip - 9), around(one, 15, 5));
        };
        const [right, left] = [Math.PI * 0.2, Math.PI * 0.8];

        p.blob(2, 2, 27, 13, COLOURS.shadow);
        leg(-right);
        leg(-left);

        // The tap it gets its water from, inside its own tile, and the hose from there to the foot of the pipe
        const tap = (x, up) => [31 + x, 1 - up];
        p.blob(...tap(0, -1), 7, 3.5, COLOURS.concreteEdge);
        p.blob(...tap(0, 0), 6.4, 3.1, COLOURS.concrete);
        for (const [colour, thick, up] of [[COLOURS.hose, 4.4, 0], [COLOURS.hoseLight, 1.4, 1]]) p.bend(colour, thick, tap(-6, 4 + up), [16, 11 - up], [2, -2 - up]);
        p.line(COLOURS.metalDark, 5, tap(0, 0.5), tap(0, 11));
        p.line(COLOURS.metal, 2, tap(-1, 1), tap(-1, 11));
        p.line(COLOURS.brassDark, 5, tap(-1, 7), tap(-6, 4.4));
        p.line(COLOURS.brass, 2.8, tap(-1.4, 7.6), tap(-6, 5.2));
        p.line(COLOURS.metalDark, 2, tap(0, 11), tap(0, 14));
        p.blob(...tap(0, 14), 5, 2.5, COLOURS.barnDark); // the wheel that opens it
        p.blob(...tap(0, 15), 5, 2.5, COLOURS.barn);
        p.blob(...tap(0, 15), 1.6, 0.9, COLOURS.barnDark);

        // The pipe up to the arms, with the steel ring the legs are bolted to
        p.line(COLOURS.metalDark, 7, [0, 0], [0, 4 - SPRINKLER.arms]);
        p.line(COLOURS.metal, 3, [-1.3, 0], [-1.3, 4 - SPRINKLER.arms]);
        p.line(COLOURS.brassDark, 8, [0, -1], [0, -4]);
        p.line(COLOURS.brass, 4, [-1.2, -1.4], [-1.2, -4.4]);
        brace(right, left);
        leg(right);
        leg(left);
        drum([hip - 1, 6.8], [hip + 1.5, 6.8], [COLOURS.metal, COLOURS.metalDark, COLOURS.metal]);
        wall(COLOURS.brassDark, [hip + 1.5, 4.4], [hip + 4, 4.4]);
        p.line(COLOURS.metalDark, 7, [0, -hip - 4], [0, 4 - SPRINKLER.arms]);
        p.line(COLOURS.metal, 3, [-1.3, -hip - 4], [-1.3, 4 - SPRINKLER.arms]);
    }

    /**
     * A block seen from the front, around 0, 0: from one column, row and height to another (in tiles, and world pixels up),
     * with the colours of its top, its front (to the left) and its side (to the right).
     */
    function paintBlock(b, [left, right], [back, front], [low, high], [top, face, side]) {
        const at = (col, row, up) => [(col - row) * TILE_W / 2, (col + row) * TILE_H / 2 - up];
        b.shape(side, at(right, back, low), at(right, front, low), at(right, front, high), at(right, back, high));
        b.shape(face, at(left, front, low), at(right, front, low), at(right, front, high), at(left, front, high));
        b.shape(top, at(left, back, high), at(right, back, high), at(right, front, high), at(left, front, high));
    }

    /** A point beside a building's middle, in tiles, and that high up. */
    const beside = (col, row, up = 0) => [(col - row) * TILE_W / 2, (col + row) * TILE_H / 2 - up];

    /** What lies around a building Niels is fixing: weeds, a pile of planks, a ladder against it and a bucket, each at a column and row from the building's middle. */
    function yardPen(b) {
        const weed = (col, row, size = 1) => {
            const [x, y] = beside(col, row);
            for (const [turn, tall, colour] of [[-0.8, 11, COLOURS.weed], [0.75, 10, COLOURS.weed], [-0.3, 15, COLOURS.weedLight], [0.35, 13, COLOURS.weedLight]]) b.leaf(x, y, tall * size, 2.2 * size, turn, colour);
        };
        /** The shadow of something low that lies on the ground from and to those columns and rows: a narrow one, darkest right by it, as a wide one makes it look like it's floating. size: smaller for something flat. */
        const rest = ([left, right], [back, front], size = 1) => {
            for (const out of [0.065 * size, 0.025 * size]) b.shape(COLOURS.shadow, beside(left, back), beside(right + out, back), beside(right + out, front + out), beside(left, front + out));
        };
        const foot = (col, row) => { // the shadow where a leg or a post stands on the ground
            const [x, y] = beside(col, row);
            b.blob(x + 1, y + 0.8, 4, 2, COLOURS.shadow);
        };
        const planks = (col, row, count) => { // a pile of them along the front
            rest([col, col + 0.64], [row - 0.1, row + 0.12]);
            for (let n = 0; n < count; n++) {
                const start = col + (n % 2) * 0.05;
                paintBlock(b, [start, start + 0.64], [row - 0.1, row + 0.12], [n * 3, n * 3 + 2.4], [COLOURS.woodLight, COLOURS.wood, COLOURS.woodDark]);
            }
        };
        const ladder = (feet, head) => { // feet, head: [column, row, up] of the left side, and how far the right one is from it
            const [[col, row], [toCol, toRow, up], [asideCol, asideRow]] = [feet, head, feet[2]];
            for (const isRight of [0, 1]) foot(col + isRight * asideCol, row + isRight * asideRow);
            const rail = (part, isRight) => beside(col + (toCol - col) * part + isRight * asideCol, row + (toRow - row) * part + isRight * asideRow, up * part);
            for (let n = 1; n < 9; n++) b.line(COLOURS.wood, 1.6, rail(n / 9, 0), rail(n / 9, 1));
            for (const isRight of [0, 1]) b.line(COLOURS.straw, 2.2, rail(0, isRight), rail(1, isRight));
        };
        const bucket = (col, row, colour) => {
            const [x, y] = beside(col, row);
            b.blob(x + 1.2, y + 0.2, 5.2, 2.2, COLOURS.shadow);
            b.shape(COLOURS.metalDark, [x - 4.6, y - 9], [x + 4.6, y - 9], [x + 3.6, y], [x + 1.8, y + 1.1], [x - 1.8, y + 1.1], [x - 3.6, y]);
            b.shape(COLOURS.metal, [x - 4.6, y - 9], [x, y - 9], [x, y + 1.1], [x - 1.8, y + 1.1], [x - 3.6, y]);
            b.blob(x, y - 9, 4.8, 2.4, COLOURS.metal);
            b.blob(x, y - 9, 3.7, 1.7, colour);
        };
        return { weed, rest, foot, planks, ladder, bucket };
    }

    /**
     * The shed on the far side of the biggest barn, from the middle of the barn's front as paintBarn(): open to the front between its
     * posts, with bales of hay and sacks of fertilizer in it, under a steel roof that slopes down from the barn.
     */
    function paintBarnWing(b, barnWide, { wide, long, behind, high: [inner, outer] }) {
        const at = (part, r, up = 0) => beside(-barnWide / 2 - wide * part, r - behind, up); // part: 0 at the barn, 1 at the shed's outer edge
        const under = (part) => inner + (outer - inner) * part; // how high up its roof is there
        const floor = 5;
        const front = (colour, [from, to], [low, up]) => b.shape(colour, at(to, 0, low), at(from, 0, low), at(from, 0, up ?? under(from) - 1), at(to, 0, up ?? under(to) - 1));

        b.shape(COLOURS.shadow, at(1.12, -long, -3), at(0, -long, -3), at(0, 0.24, -3), at(1.12, 0.24, -3));
        paintBlock(b, [-barnWide / 2 - wide - 0.06, -barnWide / 2], [-long - behind, 0.06 - behind], [-2, floor], [COLOURS.concrete, COLOURS.concrete, COLOURS.concreteEdge]);

        // In there it's dark, with boards along the back
        front(COLOURS.barnLine, [0, 1], [floor]);
        for (let n = 1; n < 8; n++) b.line(COLOURS.visor, 1.1, at(n / 8, 0, floor), at(n / 8, 0, under(n / 8) - 1));

        // Bales of hay, two high, and sacks beside them
        const bale = (part, up) => {
            const middle = -barnWide / 2 - wide * part;
            const [left, right, back, over] = [middle - 0.17, middle + 0.17, -behind - 0.2, -behind + 0.04];
            paintBlock(b, [left, right], [back, over], [up, up + 12], [COLOURS.goldenLeaf, COLOURS.straw, COLOURS.strawDark]);
            for (const band of [-0.08, 0.08]) b.line(COLOURS.wood, 1.2, beside(middle + band, back, up + 12), beside(middle + band, over, up + 12), beside(middle + band, over, up));
        };
        bale(0.82, floor);
        bale(0.55, floor);
        bale(0.68, floor + 12);
        for (const [part, up] of [[0.33, 0], [0.17, 0], [0.25, 9]]) {
            const [x, y] = at(part, 0.02, floor + up);
            b.blob(x, y - 5, 8.5, 6, COLOURS.barnTrimDark, 0.3);
            b.blob(x - 1, y - 6, 7.4, 4.8, COLOURS.barnTrim, 0.3);
            b.line(COLOURS.leaf, 2.4, [x - 4, y - 7.6], [x + 2.5, y - 4.6]);
        }

        // The posts, and the red boards over the opening
        for (const part of [0.02, 0.5, 0.98]) b.line(COLOURS.barnTrim, 3.6, at(part, 0, floor), at(part, 0, under(part) - 2));
        b.shape(COLOURS.barn, at(1, 0, outer - 10), at(0, 0, inner - 10), at(0, 0, inner), at(1, 0, outer));
        b.line(COLOURS.barnTrim, 2.4, at(1, 0, outer - 10), at(0, 0, inner - 10));

        // The roof, with the seams between its steel plates, and white boards along its edge as the barn's
        const [out, back, over] = [1.07, -long, 0.12];
        b.shape(COLOURS.roofLight, at(0, back, inner + 3), at(0, over, inner + 3), at(out, over, under(out) + 3), at(out, back, under(out) + 3));
        for (let n = 1; n < 9; n++) {
            const r = back + (over - back) * n / 9;
            b.line(COLOURS.roof, 1.2, at(0, r, inner + 3), at(out, r, under(out) + 3));
        }
        b.shape(COLOURS.barnTrim, at(0, over, inner + 1), at(out, over, under(out) + 1), at(out, over, under(out) - 5), at(0, over, inner - 5));
        b.line(COLOURS.roof, 3, at(0, over, inner + 2), at(out, over, under(out) + 2));
    }

    /**
     * The barn's roof before Niels puts a new one on: rusty plates, some of them gone, so its rafters show, and then a tarpaulin over the biggest hole and a new
     * plate in the small one. on: the point on it from the eave (0) over the bend (1) to the ridge (2), and from the back (0) to the front (1), on the side to the
     * farm, or on the far side with way -1.
     */
    function paintOldRoof(b, isRuin, on) {
        const steps = [0, 0.2, 0.4, 0.6, 0.8, 1];
        const strip = (colour, from, to, way) => b.shape(colour, ...steps.map((along) => on(from, along, way)), ...steps.toReversed().map((along) => on(to, along, way)));
        strip(COLOURS.rustDark, 1, 2, -1);
        strip(COLOURS.visor, 0, 1);
        strip(COLOURS.visor, 1, 2);
        for (let n = 0; n <= 10; n++) b.line(COLOURS.woodDark, 1.8, on(0, n / 10), on(1, n / 10), on(2, n / 10));
        for (const part of [0.5, 1, 1.5]) b.line(COLOURS.wood, 1.5, ...steps.map((along) => on(part, along)));
        // The plates, from the back: [the lower one's colours, the upper one's], as [steel, the rust along its bottom], or null where it's gone
        const [steel, light, rust] = [[COLOURS.steelOld, COLOURS.rust], [COLOURS.steelOldLight, COLOURS.rustLight], [COLOURS.rust, COLOURS.rustDark]];
        const plates = [[steel, light], [isRuin ? null : [COLOURS.roofLight, COLOURS.roofLight], [COLOURS.rustLight, COLOURS.rust]], [rust, null], [null, null], [steel, light]];
        plates.forEach((pair, n) => pair.forEach((colours, part) => {
            if (!colours) return;
            const [from, to] = [n / plates.length + 0.008, (n + 1) / plates.length - 0.008];
            const slips = isRuin && n === 2 ? 0.16 : 0; // it hangs loose at one corner
            b.shape(colours[0], on(Math.max(0, part - slips), from), on(part, to), on(part + 0.98, to), on(part + 0.98 - slips, from));
            const middle = (from + to) / 2;
            b.shape(colours[1], on(Math.max(0, part - slips), from), on(part, to), on(part + 0.32, to), on(part + 0.16, middle), on(part + 0.42 - slips, from)); // the rust has come up from below
        }));
        b.line(COLOURS.rustDark, 2.2, ...steps.map((along) => on(0, along)));
        b.line(COLOURS.rustLight, 1.8, ...steps.map((along) => on(2, along)));
        if (isRuin) return;
        b.shape(COLOURS.tarp, on(0.1, 0.38), on(0.06, 0.84), on(1, 0.85), on(2.02, 0.84), on(2.02, 0.36), on(1, 0.37));
        b.line(COLOURS.tarpDark, 1.3, on(1, 0.37), on(1, 0.85));
        for (const along of [0.52, 0.69]) b.line(COLOURS.tarpDark, 1.1, on(0.1, along), on(1, along), on(1.98, along + 0.02));
        for (const part of [0.45, 1.5]) b.line(COLOURS.woodLight, 2.2, on(part, 0.32), on(part, 0.88)); // laths to hold it down
    }

    /** What lies around the first barn while Niels is fixing it, with the middle of its front at 0, 0. half: half as wide as it is. */
    function paintBarnYard(b, stage, half, long) {
        const { weed, planks, ladder, bucket } = yardPen(b);
        if (stage === 0) {
            for (const [col, row, size] of [[half + 0.16, -0.95, 0.9], [half + 0.17, -0.45, 1.1], [half + 0.15, 0.08, 0.9], [0.42, 0.2, 1], [-0.42, 0.16, 1.1], [-half - 0.14, -0.1, 0.9]]) weed(col, row, size);
            for (const [from, to] of [[[-0.62, 0.34], [-0.2, 0.42]], [[-0.5, 0.52], [-0.14, 0.32]]]) { // boards that fell off the front
                b.line(COLOURS.shadow, 5, beside(...from, -2), beside(...to, -2));
                b.line(COLOURS.barnOldDark, 4.4, beside(...from), beside(...to));
                b.line(COLOURS.barnOld, 2.6, beside(...from, 1), beside(...to, 1));
            }
            b.shape(COLOURS.shadow, beside(0.3, 0.42, -2), beside(0.62, 0.42, -2), beside(0.62, 0.66, -2), beside(0.3, 0.66, -2)); // and a plate off the roof
            b.shape(COLOURS.rust, beside(0.3, 0.4, 1), beside(0.6, 0.36, 3), beside(0.62, 0.6, 1), beside(0.32, 0.64));
            b.line(COLOURS.steelOld, 1.4, beside(0.4, 0.39, 1.6), beside(0.42, 0.63, 0.4));
        } else if (stage === 1) {
            for (const [col, row] of [[half + 0.17, -0.45], [half + 0.16, -0.95]]) weed(col, row, 0.9);
            planks(0.06, 0.54, 4);
        } else {
            ladder([half + 0.23, -0.27, [0, 0.17]], [half + 0.1, -0.27, 27]);
            for (const [col, row] of [[0.34, 0.32], [0.54, 0.26]]) bucket(col, row, COLOURS.barn);
        }
    }

    /**
     * The barn, one of BARNS, with the middle of its front on the ground at 0, 0, as its icon in icons.svg and its popup: red boards on a
     * concrete floor, a door with white crosses, hay in the loft with a hoist over it, and a steel roof. The big one also has a vent with a weathercock, and
     * the biggest a shed on its far side (paintBarnWing()).
     * stage: how far Niels is with fixing the first one. 0: holes in its walls and its rusty roof, and the door hangs from one end of its rail. 1: planks over the
     * holes, a tarpaulin on the roof and the door straight. 2: a new roof, glass in the window and the front painted. 3: the side is too, so it's finished.
     */
    function paintBarn(ctx, { wide, long, high, roof, door, leaves, windows, hasVent, wing }, stage = BARN_STAGES - 1) {
        const b = pen(ctx);
        const [isRuin, hasRoof, isDone] = [stage === 0, stage >= 2, stage >= 3]; // the front is painted along with the roof
        const [red, redDark, redLine, trim] = hasRoof ? [COLOURS.barn, COLOURS.barnDark, COLOURS.barnLine, COLOURS.barnTrim] : [COLOURS.barnOld, COLOURS.barnOldDark, COLOURS.barnOldLine, COLOURS.trimOld]; // of the front
        const [sideRed, sideLine, sideTrim] = isDone ? [COLOURS.barnDark, COLOURS.barnLine, COLOURS.barnTrimDark] : [COLOURS.barnOldDark, COLOURS.barnOldLine, COLOURS.trimOldDark];
        if (wing) paintBarnWing(b, wide, wing); // the barn is in front of it
        const size = high / BARNS[0].high;
        const thin = Math.sqrt(size); // lines and small things don't grow as much as the barn
        const at = (c, r, up = 0) => beside((c - 0.5) * wide, (r - 1) * long, up); // 0 to 1 along the front and the side
        const [outC, outR] = [BARN_ROOF.out * Math.sqrt(size / 2) / wide, BARN_ROOF.out * Math.sqrt(size / 2) / long];
        const { knee, part } = BARN_ROOF;
        const front = (colour, [from, to], [low, up]) => b.shape(colour, at(from, 1, low), at(to, 1, low), at(to, 1, up), at(from, 1, up));
        const side = (colour, [from, to], [low, up]) => b.shape(colour, at(1, from, low), at(1, to, low), at(1, to, up), at(1, from, up));
        const floor = 4 * thin;

        const [slabC, slabR] = [0.06 / wide, 0.06 / long];
        b.shape(COLOURS.shadow, at(-slabC, -slabR, -3), at(1 + 0.24 / wide, -slabR, -3), at(1 + 0.24 / wide, 1 + 0.24 / long, -3), at(-slabC, 1 + 0.24 / long, -3));
        paintBlock(b, [-wide / 2 - 0.06, wide / 2 + 0.06], [-long - 0.06, 0.06], [-2, floor], [COLOURS.concrete, COLOURS.concrete, COLOURS.concreteEdge]);

        // The walls, with their boards, and the shade under the roof
        side(sideRed, [0, 1], [floor, high]);
        const boards = (tiles) => Math.round(tiles * 5.5);
        for (let n = 1; n < boards(long); n++) b.line(sideLine, 1.1, at(1, n / boards(long), floor), at(1, n / boards(long), high));
        // Boards along a wall that aren't as the rest of it: [which one, from how high up, to how high up]
        const some = (wall, count, list, colour, more = 0) => list.forEach(([n, low, up]) => wall(colour, [n / count + 0.012 - more, (n + 1) / count - 0.012 + more], [low, up]));
        const patch = (wall, count, list, [colour, edge]) => { // the holes, and then the planks he has nailed over them
            some(wall, count, list, isRuin ? COLOURS.visor : edge, isRuin ? 0 : 0.022);
            if (!isRuin) some(wall, count, list.map(([n, low, up]) => [n, low + 1, up - 0.6]), colour, 0.012);
        };
        if (!isDone) {
            some(side, boards(long), [[0, 9, 26], [2, floor, 10], [4, floor, 9]], COLOURS.boardOldDark); // no paint left
            patch(side, boards(long), [[1, 7, 21], [5, floor, 17]], [COLOURS.wood, COLOURS.woodDark]);
        }
        side(COLOURS.shadow, [0, 1], [high - 5 * thin, high]);
        const gable = [at(0, 1, floor), at(1, 1, floor), at(1, 1, high), at(0.5 + knee, 1, high + roof * part - 2), at(0.5, 1, high + roof), at(0.5 - knee, 1, high + roof * part - 2), at(0, 1, high)];
        b.shape(red, ...gable);
        ctx.save();
        ctx.clip(); // to the front it just filled
        for (let n = 1; n < boards(wide); n++) b.line(redDark, 1.1, at(n / boards(wide), 1, floor), at(n / boards(wide), 1, high + roof));
        if (!hasRoof) {
            some(front, boards(wide), [[0, floor, 19], [1, 31, high + roof], [4, 38, high + roof], [5, 24, high]], COLOURS.boardOld);
            patch(front, boards(wide), [[5, floor + 2, 19], [1, 37, 47]], [COLOURS.woodLight, COLOURS.woodDark]);
        }
        b.line(COLOURS.shadow, 11 * thin, ...gable.slice(2)); // the shade under the roof's edge
        ctx.restore();
        front(trim, [0, 0.04], [floor, high]); // the corners
        front(trim, [0.96, 1], [floor, high]);
        side(sideTrim, [1 - 0.04 * wide / long, 1], [floor, high - 2]);
        side(sideTrim, [0, 0.04 * wide / long], [floor, high - 2]);
        b.line(trim, 2 * thin, at(0.04, 1, high), at(0.96, 1, high));

        // The windows, with light in them, a frame and a sill: a broken one with boards across it until there's new glass
        for (const [from, to] of windows) {
            const [low, up] = [high - 23 * size, high - 11 * size];
            const edge = 0.045 * thin / long;
            side(hasRoof ? COLOURS.barnTrimDark : COLOURS.trimOldDark, [from - edge, to + edge], [low - 2 * thin, up + 2 * thin]);
            if (!hasRoof) {
                side(COLOURS.visor, [from, to], [low, up]);
                b.shape(COLOURS.waterDark, at(1, from, low), at(1, from + (to - from) * 0.5, low), at(1, from, up - 5));
                b.shape(COLOURS.waterDark, at(1, to, up), at(1, to - (to - from) * 0.4, up), at(1, to, low + 6));
                for (const [start, end, colour] of [[low + 1, up - 5, COLOURS.wood], [up - 4, low + 5, COLOURS.woodLight]]) {
                    b.shape(colour, at(1, from - edge * 1.6, start), at(1, to + edge * 1.6, end), at(1, to + edge * 1.6, end + 3), at(1, from - edge * 1.6, start + 3));
                }
                continue;
            }
            side(COLOURS.golden, [from, to], [low, up]);
            b.shape(COLOURS.sparkle, at(1, from + (to - from) * 0.5, up), at(1, from + (to - from) * 0.85, up), at(1, from + (to - from) * 0.45, low), at(1, from + (to - from) * 0.1, low));
            b.line(COLOURS.barnTrimDark, 1.3 * thin, at(1, (from + to) / 2, low), at(1, (from + to) / 2, up));
            b.line(COLOURS.barnTrimDark, 1.3 * thin, at(1, from, (low + up) / 2), at(1, to, (low + up) / 2));
            b.line(COLOURS.barnTrim, 2 * thin, at(1 + 0.02 / wide, from - edge * 1.6, low - 2 * thin), at(1 + 0.02 / wide, to + edge * 1.6, low - 2 * thin));
        }

        // The door, on a rail it slides along, with a ramp up to it
        const [left, right] = [0.29, 0.71];
        b.shape(COLOURS.concreteEdge, at(left, 1 + 0.06 / long, -2), at(right, 1 + 0.06 / long, -2), at(right, 1 + 0.2 / long, -2), at(left, 1 + 0.2 / long, -2));
        b.shape(COLOURS.concrete, at(left, 1, floor), at(right, 1, floor), at(right, 1 + 0.18 / long, -1), at(left, 1 + 0.18 / long, -1));
        front(hasRoof ? redLine : COLOURS.visor, [left, right], [floor, door]);
        const [drop, swing] = isRuin ? [4.5, 0.075] : [0, 0]; // it has come off the rail at one end, so it hangs from the other
        const leaf = (right - left) / leaves;
        for (let n = 0; n < leaves; n++) {
            const inset = 0.022 / Math.sqrt(leaves);
            const [from, to] = [left + leaf * n + inset, left + leaf * (n + 1) - inset];
            const [low, up] = [floor + 1.5 * thin, door - 1.5 * thin];
            const hung = (c, r, upTo) => at(c + swing * (up - upTo) / (up - low), r, upTo - drop * (c - from) / (to - from));
            b.shape(redDark, hung(from, 1, low), hung(to, 1, low), hung(to, 1, up), hung(from, 1, up));
            const lath = [trim, 2 * thin];
            b.line(...lath, hung(from, 1, low), hung(to, 1, up));
            if (!isRuin) b.line(...lath, hung(to, 1, low), hung(from, 1, up)); // one of them has fallen off
            b.line(...lath, hung(from, 1, low), hung(from, 1, up), hung(to, 1, up), hung(to, 1, low), hung(from, 1, low));
        }
        b.line(hasRoof ? COLOURS.metalDark : COLOURS.rustDark, 2.6 * thin, at(left - 0.07, 1, door + 1.5 * thin), at(right + 0.07, 1, door + 1.5 * thin - drop));
        b.line(hasRoof ? COLOURS.metal : COLOURS.rustLight, 1.1 * thin, at(left - 0.07, 1, door + 2 * thin), at(right + 0.07, 1, door + 2 * thin - drop));

        // The loft's hatch, with hay in it
        const loft = [high + 2 * thin, high + roof * 0.52];
        front(trim, [0.375, 0.625], [loft[0] - 2 * thin, loft[1] + 2 * thin]);
        front(COLOURS.visor, [0.41, 0.59], loft);
        ctx.save();
        ctx.clip(); // to the hatch it just filled
        const hay = 0.09 * wide * TILE_W / 2;
        if (!isRuin) {
            b.blob(...at(0.55, 1, loft[0]), hay * 1.1, hay * 1.1, COLOURS.strawDark);
            b.blob(...at(0.45, 1, loft[0]), hay, hay * 0.9, COLOURS.straw);
        }
        ctx.restore();

        // The roof: the far side's top, and both parts of the side to the farm, with the seams between its steel plates
        const [back, over] = [-outR, 1 + outR];
        const edges = [[0.5 + outC, high - 4 * thin], [knee, high + roof * part], [0, high + roof + 3]]; // from the middle, and how high up
        const [[eaveC, eaveUp], [, bendUp], [, ridgeUp]] = edges;
        const slope = (colour, way, [fromC, fromUp], [toC, toUp]) => b.shape(colour, at(0.5 + way * fromC, back, fromUp), at(0.5 + way * fromC, over, fromUp), at(0.5 + way * toC, over, toUp), at(0.5 + way * toC, back, toUp));
        if (hasRoof) {
            slope(COLOURS.roof, -1, edges[1], edges[2]);
            slope(COLOURS.roofLight, 1, edges[0], edges[1]);
            slope(COLOURS.roofTop, 1, edges[1], edges[2]);
            const plates = Math.round(long * 4);
            for (let n = 1; n < plates; n++) {
                const r = back + (over - back) * n / plates;
                const [eave, bend, ridge] = edges.map(([c, up]) => at(0.5 + c, r, up));
                b.line(COLOURS.roof, 1.2, eave, bend);
                b.line(COLOURS.roofLight, 1.2, bend, ridge);
            }
            b.line(COLOURS.roof, 2.2 * thin, at(0.5 + eaveC, back, eaveUp), at(0.5 + eaveC, over, eaveUp));
            b.line(COLOURS.roof, 1.2, at(0.5 + knee, back, bendUp), at(0.5 + knee, over, bendUp));
        } else {
            paintOldRoof(b, isRuin, (part, along, way = 1) => { // part: 0 at the eave, 1 at the bend and 2 at the ridge. It hangs in the middle
                const low = Math.min(1, Math.floor(part));
                const [c, up] = [0, 1].map((n) => edges[low][n] + (edges[low + 1][n] - edges[low][n]) * (part - low));
                return at(0.5 + way * c, back + (over - back) * along, up - (isRuin ? 2.6 : 2) * part * (1 - (2 * along - 1) ** 2));
            });
        }
        // Its edge over the front: white boards under the steel
        const along = (down) => [[-eaveC, eaveUp], [-knee, bendUp], [0, ridgeUp], [knee, bendUp], [eaveC, eaveUp]].map(([c, up]) => at(0.5 + c, over, up - down));
        const band = (colour, from, to) => b.shape(colour, ...along(from), ...along(to).reverse());
        band(trim, 2 * thin, 6 * thin);
        band(hasRoof ? COLOURS.roof : COLOURS.rustDark, -0.5, 2.4 * thin);
        if (hasRoof) b.line(COLOURS.androidShade, 1.8 * thin, at(0.5, back, ridgeUp), at(0.5, over, ridgeUp));

        // The hoist: a beam out over the hatch, with a rope and a hook
        const beamUp = high + roof * 0.78;
        const beamR = (tiles) => 1 + tiles / long;
        const reach = 0.13 * thin;
        const beam = (c, r, up) => at(0.5 + c * 0.03 * thin / wide, beamR(r), beamUp + up * 1.5 * thin);
        b.shape(COLOURS.woodDark, beam(1, 0, -1), beam(1, reach, -1), beam(1, reach, 1), beam(1, 0, 1));
        b.shape(COLOURS.woodLight, beam(-1, 0, 1), beam(1, 0, 1), beam(1, reach, 1), beam(-1, reach, 1));
        b.shape(COLOURS.wood, beam(-1, reach, -1), beam(1, reach, -1), beam(1, reach, 1), beam(-1, reach, 1));
        const [ropeX, ropeY] = at(0.5, beamR(reach * 0.75), beamUp - 2 * thin);
        if (hasRoof) {
            b.blob(ropeX, ropeY + 1.6 * thin, 1.6 * thin, 1.8 * thin, COLOURS.metalDark);
            b.line(COLOURS.barnTrim, 1.1 * thin, [ropeX, ropeY + 2 * thin], [ropeX, ropeY + 6 * thin]);
            b.bend(COLOURS.metal, 1.3 * thin, [ropeX, ropeY + 6 * thin], [ropeX + 3.6 * thin, ropeY + 9.6 * thin], [ropeX - 1.6 * thin, ropeY + 9.2 * thin]);
        }

        // Bales of hay beside the door
        const bale = (c, r, up) => {
            const [x, y] = [(c - 0.5) * wide, r];
            const [half, deep, tall] = [0.115 * thin, 0.085 * thin, 8.5 * thin];
            paintBlock(b, [x - half, x + half], [y - deep, y + deep], [up, up + tall], [COLOURS.goldenLeaf, COLOURS.straw, COLOURS.strawDark]);
            for (const band of [-0.45, 0.45]) b.line(COLOURS.wood, 0.9 * thin, beside(x + band * half, y - deep, up + tall), beside(x + band * half, y + deep, up + tall), beside(x + band * half, y + deep, up));
        };
        const baleR = 0.06 + 0.1 * thin;
        if (!isRuin) {
            b.shape(COLOURS.shadow, ...[[-0.14, -0.1], [0.17, -0.1], [0.17, 0.13], [-0.14, 0.13]].map(([c, r]) => beside(-0.36 * wide + c * thin, baleR + r * thin, -2)));
            bale(0.14, baleR, -2);
        }
        if (!isDone) paintBarnYard(b, stage, wide / 2, long);
        if (!hasVent) return;

        // The vent on top of the roof: a small house of its own, with slats in its side, and a weathercock on it
        const vent = (c, r, up) => at(0.5 + c * 0.09, 0.5 + r * 0.09, high + roof + up);
        b.shape(COLOURS.barnDark, vent(1, -1, -6), vent(1, 1, -6), vent(1, 1, 16), vent(1, -1, 16));
        b.shape(COLOURS.barn, vent(-1, 1, -6), vent(0, 1, 3), vent(1, 1, -6), vent(1, 1, 16), vent(0, 1, 26), vent(-1, 1, 16));
        b.shape(COLOURS.barnTrimDark, vent(1, -0.75, -1), vent(1, 0.75, -1), vent(1, 0.75, 13), vent(1, -0.75, 13));
        b.shape(COLOURS.visor, vent(1, -0.6, 0.5), vent(1, 0.6, 0.5), vent(1, 0.6, 11.5), vent(1, -0.6, 11.5));
        for (const up of [3, 6, 9]) b.line(COLOURS.barnTrimDark, 1.5, vent(1, -0.6, up), vent(1, 0.6, up));
        b.shape(COLOURS.roof, vent(-1.35, -1.25, 13), vent(-1.35, 1.25, 13), vent(0, 1.25, 28), vent(0, -1.25, 28));
        b.shape(COLOURS.barn, vent(-0.95, 1.05, 14), vent(0.95, 1.05, 14), vent(0, 1.05, 24));
        b.shape(COLOURS.roofTop, vent(1.35, -1.25, 13), vent(1.35, 1.25, 13), vent(0, 1.25, 28), vent(0, -1.25, 28));
        b.line(COLOURS.barnTrim, 2.6, vent(-1.3, 1.25, 12), vent(0, 1.25, 26.5), vent(1.3, 1.25, 12));
        const [x, y] = vent(0, 0, 28);
        b.line(COLOURS.metalDark, 2.4, [x, y + 1], [x, y - 17]);
        b.line(COLOURS.brass, 2, [x - 14, y - 9], [x + 13, y - 9]);
        b.shape(COLOURS.brass, [x - 19, y - 9], [x - 12, y - 13], [x - 12, y - 5]);
        b.shape(COLOURS.brassDark, [x + 11, y - 9], [x + 17, y - 13], [x + 15, y - 9], [x + 17, y - 5]);
        // The cock: its body and breast, the tail behind it, and a red comb
        b.bend(COLOURS.brassDark, 3.4, [x + 3, y - 20], [x + 12, y - 21], [x + 10, y - 31]);
        b.bend(COLOURS.brass, 3, [x + 2, y - 21], [x + 8, y - 24], [x + 6, y - 31]);
        b.blob(x, y - 21, 6.4, 4.6, COLOURS.brass);
        b.line(COLOURS.brass, 4.6, [x - 3.5, y - 22], [x - 5, y - 29]);
        b.blob(x - 5.3, y - 29.5, 3, 2.8, COLOURS.brass);
        b.shape(COLOURS.beak, [x - 7.6, y - 30.8], [x - 11.4, y - 29], [x - 7.6, y - 28]);
        b.bend(COLOURS.band, 2.4, [x - 7.4, y - 32.6], [x - 5, y - 35], [x - 2.8, y - 32]);
    }

    /** The mill's tower without its sails (paintSails()), as its icon in icons.svg: white stone, a red cap, and a door and a window to the farm. */
    function paintMill(ctx) {
        const b = pen(ctx);
        const { wall, drum } = roundPen(b);
        const { wide: [foot, neck], high } = MILL;
        const halfAt = (up) => foot + (neck - foot) * up / high;
        const on = (angle, up) => [Math.cos(angle) * halfAt(up), Math.sin(angle) * halfAt(up) * 0.5 - up];
        b.blob(7, 5, foot + 15, (foot + 15) * 0.5, COLOURS.shadow);
        drum([-2, foot + 6], [3, foot + 5], [COLOURS.concreteEdge, COLOURS.concreteEdge, COLOURS.concrete]);
        drum([3, halfAt(3)], [high, neck], [COLOURS.plaster, COLOURS.plasterDark, COLOURS.plasterDark]);
        for (const [angle, up] of [[2.5, 20], [1.9, 33], [2.7, 47], [2.1, 62], [1.2, 40], [0.7, 58], [0.5, 27], [2.85, 70]]) b.line(COLOURS.plasterEdge, 1.6, on(angle, up), on(angle - 0.24, up));
        // The door, with a sack of flour beside it
        wall(COLOURS.woodDark, [3, halfAt(3)], [28, halfAt(28)], 0.72, 1.32);
        wall(COLOURS.wood, [3, halfAt(3)], [25, halfAt(25)], 0.79, 1.25);
        b.line(COLOURS.woodDark, 1.4, on(1.02, 4), on(1.02, 25));
        wall(COLOURS.visor, [46, halfAt(46)], [58, halfAt(58)], 1.45, 1.85);
        wall(COLOURS.water, [47.5, halfAt(47.5)], [56.5, halfAt(56.5)], 1.51, 1.79);
        for (const [x, y] of [[-9, 24], [1, 27]]) {
            b.blob(x, y, 7, 3.4, COLOURS.shadow);
            b.box(FRUIT.flour[1], x - 5.5, y - 14, 11, 14.5, 4);
            b.box(FRUIT.flour[0], x - 5.5, y - 14, 8, 14, 4);
            b.line(COLOURS.woodDark, 1.4, [x - 3, y - 11.5], [x + 3.5, y - 11.5]);
        }
        // The cap
        drum([high - 3, neck + 3.5], [high + 2, neck + 3.5], [COLOURS.barn, COLOURS.barnDark, COLOURS.barnDark]);
        ctx.beginPath();
        ctx.ellipse(0, -high - 2, neck + 1.5, (neck + 1.5) * 0.5, 0, 0, Math.PI);
        ctx.ellipse(0, -high - 2, neck + 1.5, neck + 3, 0, Math.PI, Math.PI * 2);
        ctx.fillStyle = COLOURS.barn;
        ctx.fill();
        b.bend(COLOURS.barnLight, 4, [-neck + 5, -high - 8], [-neck + 7, -high - 17], [-3, -high - 19]);
    }

    /** The four sails on the side to the farm, turned that far. They stand along the rows, so they're narrower than they're high. */
    function paintSails(p, turn) {
        const at = (angle, out, aside) => {
            const [along, up] = [Math.cos(angle) * out - Math.sin(angle) * aside, Math.sin(angle) * out + Math.cos(angle) * aside];
            return [16 - along * 0.72, 9 + along * 0.36 - up * 0.87 - MILL.hub];
        };
        p.line(COLOURS.metalDark, 6, [6, 4 - MILL.hub], [16, 9 - MILL.hub]);
        for (let n = 0; n < 4; n++) {
            const angle = turn + n * Math.PI / 2;
            const [inner, outer, wide] = [12, MILL.sail, 13];
            p.shape(COLOURS.android, at(angle, inner, 1), at(angle, outer, 1), at(angle, outer, wide), at(angle, inner, wide));
            for (let out = inner; out <= outer; out += (outer - inner) / 4) p.line(COLOURS.woodLight, 1.3, at(angle, out, 0), at(angle, out, wide));
            for (const aside of [wide / 2, wide]) p.line(COLOURS.woodLight, 1.3, at(angle, inner, aside), at(angle, outer, aside));
            p.line(COLOURS.woodDark, 3, at(angle, 0, 0), at(angle, outer + 1, 0));
        }
        p.blob(...at(0, 0, 0), 4.6, 5, COLOURS.cabDark);
        p.blob(...at(0, 0.6, 0.6), 3.4, 3.8, COLOURS.light);
    }

    /** The press without the part that moves (paintPlate()): an open shed behind it, and in front a frame of beams over a barrel with a tub under its tap. */
    function paintPress(ctx) {
        const b = pen(ctx);
        const { drum, wall } = roundPen(b);
        const at = beside;
        b.shape(COLOURS.shadow, at(-0.68, -0.72), at(0.78, -0.72), at(0.78, 0.86), at(-0.68, 0.86));
        paintBlock(b, [-0.64, 0.64], [-0.66, 0.74], [-2, 3], [COLOURS.concrete, COLOURS.concreteEdge, COLOURS.concreteEdge]);
        // The shed: boards at the back, two posts in front and a roof that falls to the farm's side
        paintBlock(b, [-0.58, 0.5], [-0.62, -0.5], [3, 66], [COLOURS.woodLight, COLOURS.wood, COLOURS.woodDark]);
        for (const col of [-0.36, -0.14, 0.08, 0.3]) b.line(COLOURS.woodDark, 1.3, at(col, -0.5, 4), at(col, -0.5, 64));
        for (const [col, fruit] of [[-0.42, 'peanut'], [-0.1, 'tomato']]) { // crates of what it presses
            paintBlock(b, [col, col + 0.26], [-0.44, -0.2], [3, 15], [COLOURS.woodDark, COLOURS.woodLight, COLOURS.wood]);
            for (const [c, w] of [[0.06, -0.38], [0.18, -0.38], [0.12, -0.32], [0.07, -0.26], [0.19, -0.26]]) b.blob(...at(col + c, w, 16.5), 4, 3.4, FRUIT[fruit][c > 0.1 ? 0 : 1]);
        }
        b.shape(COLOURS.barnDark, at(-0.7, -0.1, 62), at(0.62, -0.1, 62), at(0.62, -0.1, 66), at(-0.7, -0.1, 66));
        b.shape(COLOURS.barnDark, at(0.62, -0.78, 78), at(0.62, -0.1, 62), at(0.62, -0.1, 66), at(0.62, -0.78, 82));
        b.shape(COLOURS.barn, at(-0.7, -0.78, 82), at(0.62, -0.78, 82), at(0.62, -0.1, 66), at(-0.7, -0.1, 66));
        for (const col of [-0.44, -0.18, 0.08, 0.34]) b.line(COLOURS.barnDark, 1.4, at(col, -0.78, 82), at(col, -0.1, 66));
        // The barrel, with the staves and bands of its icon, and what comes out of it
        const [x, y] = at(0.02, 0.3, 3);
        ctx.save();
        ctx.translate(x, y);
        drum([0, 25], [4, 25], [COLOURS.metal, COLOURS.metalDark, COLOURS.metalDark]);
        drum([4, 20], [PRESS.barrel, 20], [COLOURS.woodLight, COLOURS.wood, COLOURS.wiltedDark]);
        for (let n = 1; n < 8; n++) {
            const angle = Math.PI * n / 8;
            b.line(COLOURS.woodDark, 1.2, [Math.cos(angle) * 20, Math.sin(angle) * 10 - 4], [Math.cos(angle) * 20, Math.sin(angle) * 10 - PRESS.barrel]);
        }
        for (const up of [7, 18]) wall(COLOURS.metalDark, [up, 20.5], [up + 2.4, 20.5]);
        b.line(COLOURS.metalDark, 4, [8, 11], [15, 14]);
        ctx.restore();
        ctx.save();
        ctx.translate(x + 20, y + 21);
        drum([-2, 8], [7, 9], [COLOURS.metal, COLOURS.metalDark, COLOURS.metalDark]);
        b.blob(0, -7, 7.4, 3.6, FRUIT.oil[0]);
        ctx.restore();
    }

    /** The part of the press that moves, over the barrel: the plate on its screw, that far down (0 to 1), in its frame. */
    function paintPlate(p, down) {
        const [x, y] = beside(0.02, 0.3, 3);
        const [low, high] = PRESS.plate;
        const up = high - (high - low) * down;
        const { beam } = PRESS;
        for (const side of [-1, 1]) p.line(COLOURS.wood, 6, [x + side * 28, y + 1], [x + side * 28, y - beam]);
        p.line(COLOURS.metalDark, 5.5, [x, y - up], [x, y - up - 38]);
        for (let n = 0; n < 6; n++) p.line(COLOURS.metal, 1.4, [x - 2.4, y - up - 7 - n * 5.5], [x + 2.4, y - up - 9 - n * 5.5]);
        p.blob(x, y - up + 3, 17.5, 8.7, COLOURS.metalDark);
        p.blob(x, y - up, 17.5, 8.7, COLOURS.metal);
        p.line(COLOURS.woodDark, 9, [x - 31, y - beam + 1.5], [x + 31, y - beam + 1.5]);
        p.line(COLOURS.woodLight, 6.5, [x - 31, y - beam], [x + 31, y - beam]);
        // The handle, which turns as it goes down
        const turn = Math.cos(down * Math.PI * 3) * 15;
        p.line(COLOURS.light, 4.5, [x - turn, y - up - 38 - Math.abs(turn) * 0.1], [x + turn, y - up - 38 + Math.abs(turn) * 0.1]);
    }

    /** The kitchen's windows, [the wall it's on, from, to] along it in tiles: the farm's side ('side') and the front with the door. */
    const KITCHEN_WINDOWS = [['side', -0.5, -0.12], ['side', 0.16, 0.54], ['front', -0.5, -0.14]];
    const kitchenWindow = ([wall, from, to], [low, high] = [15, 30]) => {
        const at = (along, up) => (wall === 'side' ? beside(KITCHEN.half[0], along, up) : beside(along, KITCHEN.half[1], up));
        return [at(from, low), at(to, low), at(to, high), at(from, high)];
    };

    /** The kitchen, as its icon in icons.svg: a brick house with a slate roof, a green door in its front and a chimney. */
    function paintKitchen(ctx) {
        const b = pen(ctx);
        const at = beside;
        const { half: [wide, long], high, roof, chimney: [chimneyCol, chimneyRow], top } = KITCHEN;
        b.shape(COLOURS.shadow, at(-wide, -long, -3), at(wide + 0.16, -long, -3), at(wide + 0.16, long + 0.16, -3), at(-wide, long + 0.16, -3));
        b.shape(COLOURS.brickDark, at(wide, -long), at(wide, long), at(wide, long, high), at(wide, -long, high));
        b.shape(COLOURS.brick, at(-wide, long), at(wide, long), at(wide, long, high), at(0, long, high + roof), at(-wide, long, high));
        for (let up = 6; up < high; up += 6) { // the bricks
            b.line(COLOURS.brickEdge, 0.9, at(-wide, long, up), at(wide, long, up), at(wide, -long, up));
            for (let n = 0; n < 5; n++) {
                const along = -0.6 + n * 0.28 + (up % 12 ? 0.14 : 0);
                b.line(COLOURS.brickEdge, 0.9, at(along, long, up), at(along, long, up - 6));
                b.line(COLOURS.brickEdge, 0.9, at(wide, along, up), at(wide, along, up - 6));
            }
        }
        // The door, with a step, and the windows with their sills
        b.shape(COLOURS.concrete, at(0.08, long + 0.12), at(0.48, long + 0.12), at(0.48, long), at(0.08, long));
        b.shape(COLOURS.plaster, at(0.08, long), at(0.48, long), at(0.48, long, 31), at(0.08, long, 31));
        b.shape(COLOURS.doorGreen, at(0.12, long), at(0.44, long), at(0.44, long, 28.5), at(0.12, long, 28.5));
        b.blob(...at(0.38, long, 14), 1.5, 1.5, COLOURS.golden);
        for (const one of KITCHEN_WINDOWS) {
            const [wall, from, to] = one;
            b.shape(COLOURS.plaster, ...kitchenWindow([wall, from - 0.05, to + 0.05], [12.5, 32]));
            b.shape(COLOURS.visor, ...kitchenWindow(one));
        }
        paintPanes(b);
        // The roof, and the chimney through the side to the farm
        const [out, over] = [wide + 0.1, long + 0.1];
        b.shape(COLOURS.roof, at(-out, -over, high - 4), at(-out, over, high - 4), at(0, over, high + roof + 2), at(0, -over, high + roof + 2));
        b.shape(COLOURS.brick, at(-wide * 0.93, long, high - 1), at(wide * 0.93, long, high - 1), at(0, long, high + roof - 4));
        b.blob(...at(0, long, high + 9), 4.6, 5.4, COLOURS.plaster);
        b.blob(...at(0, long, high + 9), 3, 3.7, COLOURS.visor);
        b.shape(COLOURS.roofLight, at(out, -over, high - 4), at(out, over, high - 4), at(0, over, high + roof + 2), at(0, -over, high + roof + 2));
        for (const part of [0.25, 0.5, 0.75]) b.line(COLOURS.roof, 1.2, at(out * part, -over, high + roof + 2 - (roof + 6) * part), at(out * part, over, high + roof + 2 - (roof + 6) * part));
        const thick = 0.13;
        paintBlock(b, [chimneyCol - thick, chimneyCol + thick], [chimneyRow - thick, chimneyRow + thick], [high + roof * 0.4, top - 4], [COLOURS.brick, COLOURS.brick, COLOURS.brickDark]);
        paintBlock(b, [chimneyCol - thick - 0.04, chimneyCol + thick + 0.04], [chimneyRow - thick - 0.04, chimneyRow + thick + 0.04], [top - 5, top], [COLOURS.plaster, COLOURS.plaster, COLOURS.plasterDark]);
        b.shape(COLOURS.visor, ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([c, w]) => at(chimneyCol + c * 0.09, chimneyRow + w * 0.09, top)));
    }

    /** The bars across its windows, over the light in them too. */
    function paintPanes(p) {
        for (const one of KITCHEN_WINDOWS) {
            const [low, right, high, left] = kitchenWindow(one);
            const half = (from, to) => [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
            p.line(COLOURS.plaster, 1.5, half(low, right), half(left, high));
            p.line(COLOURS.plaster, 1.5, half(low, left), half(right, high));
        }
    }

    // ----- What's left of those three until the player repairs them: each stands on the farm from the start, on the same foundations as the finished one, so
    // that only has to take its place. Only on the player's own farm (drawMachineHouses())

    /** What the ruins share: stones or bricks that fell off, ivy up a wall and a bush that has grown wild, each in world pixels from the ruin's middle. */
    function ruinPen(b) {
        const stones = (list, light, dark) => {
            for (const [x, y, size = 1] of list) {
                b.blob(x + 1, y + 1.2, 5.2 * size, 2.6 * size, COLOURS.shadow);
                b.shape(dark, [x - 4.4 * size, y + 0.6], [x - 3.4 * size, y - 3.6 * size], [x + 3 * size, y - 4 * size], [x + 4.6 * size, y], [x + 1, y + 2 * size]);
                b.shape(light, [x - 3.4 * size, y - 3.6 * size], [x + 3 * size, y - 4 * size], [x + 1.6 * size, y - 1.4 * size], [x - 3.2 * size, y - 1.2 * size]);
            }
        };
        const ivy = (...spots) => { // [x, y, size], from the ground and up
            for (const [x, y, size = 1] of spots) b.blob(x, y, 5.4 * size, 4.6 * size, COLOURS.treeDark);
            for (const [x, y, size = 1] of spots) b.blob(x - 1.2, y - 1.4, 3.8 * size, 3 * size, COLOURS.tree);
            for (const [x, y, size = 1] of spots) b.blob(x - 2, y - 2.4, 1.5 * size, 1.1 * size, COLOURS.treeLight);
        };
        const shrub = (x, y, size = 1) => {
            b.blob(x + 1.5, y + 1, 12 * size, 5 * size, COLOURS.shadow);
            b.blob(x, y - 6 * size, 11.5 * size, 8 * size, COLOURS.treeDark);
            b.blob(x - 1.5 * size, y - 8 * size, 9.5 * size, 6.4 * size, COLOURS.tree);
            b.blob(x - 4 * size, y - 10.5 * size, 4.6 * size, 3 * size, COLOURS.treeLight);
        };
        return { stones, ivy, shrub, ...yardPen(b) };
    }

    /** The mill's ruin: the top of its tower has fallen down on the far side, and the cap with it. What's left of its sails still hangs on the side to the farm. */
    function paintMillRuin(ctx) {
        const b = pen(ctx);
        const { wall, drum } = roundPen(b);
        const { weed, stones, ivy, shrub } = ruinPen(b);
        const { wide: [foot, neck], high } = MILL;
        const halfAt = (up) => foot + (neck - foot) * up / high;
        const on = (angle, up) => [Math.cos(angle) * halfAt(up), Math.sin(angle) * halfAt(up) * 0.5 - up];
        // How high up the wall still goes, [angle, up]: from the right over the front to the left, and then round the back
        const front = [[0, 68], [0.3, 71], [0.55, 66], [0.8, 69], [1.05, 60], [1.4, 58], [1.46, 46], [1.84, 46], [1.9, 49], [2.2, 41], [2.45, 43], [2.8, 31], [Math.PI, 34]];
        const back = [[3.6, 39], [4, 36], [4.4, 50], [4.8, 53], [5.2, 66], [5.7, 64], [Math.PI * 2, 68]];
        const edge = front.map((at) => on(...at));
        const ring = (from, to) => Array.from({ length: 17 }, (_, n) => on(from + (to - from) * n / 16, 3));

        b.blob(7, 5, foot + 15, (foot + 15) * 0.5, COLOURS.shadow);
        drum([-2, foot + 6], [3, foot + 5], [COLOURS.concreteEdge, COLOURS.concreteEdge, COLOURS.concrete]);
        b.shape(COLOURS.ruinInside, ...edge, ...back.map((at) => on(...at)));
        b.shape(COLOURS.ruinWall, ...ring(Math.PI, 0), ...edge);
        const inShade = front.filter(([angle]) => angle <= 1.05);
        b.shape(COLOURS.ruinWallDark, ...ring(1.05, 0), ...inShade.map((at) => on(...at)));
        b.line(COLOURS.plaster, 1.8, ...edge); // the broken stone along the top
        for (const [angle, up] of [[2.5, 20], [1.9, 33], [1.2, 40], [0.7, 52], [0.5, 27], [2.3, 32], [0.3, 42]]) b.line(COLOURS.ruinInside, 1.4, on(angle, up), on(angle - 0.24, up));
        b.line(COLOURS.ruinInside, 1.3, on(1.6, 46), on(1.72, 38), on(1.55, 31), on(1.7, 22)); // a crack down from the window
        // The door is gone, and somebody nailed two boards over the hole a long time ago
        wall(COLOURS.woodDark, [3, halfAt(3)], [28, halfAt(28)], 0.72, 1.32);
        wall(COLOURS.visor, [3, halfAt(3)], [25, halfAt(25)], 0.79, 1.25);
        b.line(COLOURS.boardOld, 3.4, on(1.4, 19), on(0.68, 13));
        b.line(COLOURS.boardOldDark, 3.4, on(1.36, 7), on(0.98, 11));

        // The sails, where paintSails() has them when they stand still, but further down: one with rags on it, one without, half of one and a stub
        const hub = 55;
        const at = (angle, out, aside) => {
            const [along, up] = [Math.cos(angle) * out - Math.sin(angle) * aside, Math.sin(angle) * out + Math.cos(angle) * aside];
            return [16 - along * 0.72, 9 + along * 0.36 - up * 0.87 - hub];
        };
        b.line(COLOURS.rustDark, 6, [6, 4 - hub], [16, 9 - hub]);
        [[46, 4], [22, 1], [46, 4], [11, 0]].forEach(([long, laths], n) => {
            const angle = 0.72 + n * Math.PI / 2;
            const step = 8.5;
            if (n === 0) b.shape(COLOURS.trimOld, at(angle, 12, 1), at(angle, 36, 1), at(angle, 30, 6), at(angle, 32, 12), at(angle, 22, 9), at(angle, 12, 13));
            if (n === 2) b.shape(COLOURS.trimOldDark, at(angle, 12, 1), at(angle, 21, 1), at(angle, 17, 8), at(angle, 12, 10));
            for (let k = 0; k <= laths; k++) b.line(COLOURS.boardOld, 1.4, at(angle, 12 + k * step, 0), at(angle, 12 + k * step, k === 2 ? 7 : 13));
            if (laths > 1) for (const [aside, to] of [[6.5, 46], [13, n ? 29 : 21]]) b.line(COLOURS.boardOld, 1.4, at(angle, 12, aside), at(angle, to, aside));
            b.line(COLOURS.boardOldDark, 3, at(angle, 0, 0), at(angle, long, 0));
        });
        b.blob(...at(0, 0, 0), 4.6, 5, COLOURS.rustDark);
        b.blob(...at(0, 0.6, 0.6), 3.2, 3.6, COLOURS.rustLight);

        // The cap, on the ground where it landed, with a hole in it
        b.blob(-39, 13, 25, 9, COLOURS.shadow);
        ctx.save();
        ctx.translate(-41, 10);
        ctx.rotate(-0.42);
        ctx.beginPath();
        ctx.ellipse(0, 0, neck + 1.5, neck + 1, 0, Math.PI, Math.PI * 2);
        ctx.ellipse(0, 0, neck + 1.5, 6, 0, 0, Math.PI);
        ctx.fillStyle = COLOURS.barnOld;
        ctx.fill();
        b.shape(COLOURS.visor, [1, -15], [9, -16], [14, -8], [8, -5], [3, -7]);
        b.line(COLOURS.woodDark, 1.6, [6, -16], [8, -5]);
        b.bend(COLOURS.barnOldDark, 3, [-neck - 1, 1], [0, 10], [neck + 1, 1]);
        ctx.restore();

        stones([[-22, 19], [-8, 24, 0.8], [-31, -6, 0.9], [38, 12, 0.7], [-55, 21, 0.7]], COLOURS.ruinWall, COLOURS.ruinWallDark);
        ivy([-24, 8], [-26, 1, 0.9], [-22, -5, 1.1], [-24, -13, 0.9], [-20, -20, 0.8], [-17, -13, 0.7], [-21, -28, 0.7], [27, 3, 0.9], [27, -5, 0.8], [25, -12, 0.7]);
        shrub(-62, 8, 0.8);
        for (const [col, row, size] of [[0.62, 0.02, 1], [0.5, 0.36, 1.1], [0.2, 0.62, 0.9], [-0.1, 0.72, 1], [-0.7, 0.5, 1]]) weed(col, row, size);
    }

    /** The press' ruin: its roof has come down, one of the posts in front has snapped so the beam hangs, and the barrel has lost some of its staves. */
    function paintPressRuin(ctx) {
        const b = pen(ctx);
        const { wall } = roundPen(b);
        const { weed, stones, ivy, shrub } = ruinPen(b);
        const at = beside;
        b.shape(COLOURS.shadow, at(-0.68, -0.72), at(0.78, -0.72), at(0.78, 0.86), at(-0.68, 0.86));
        paintBlock(b, [-0.64, 0.64], [-0.66, 0.74], [-2, 3], [COLOURS.concreteEdge, COLOURS.ruinInside, COLOURS.ruinInside]);
        b.line(COLOURS.ruinInside, 1.4, at(-0.64, 0.1, 3), at(-0.4, 0.2, 3), at(-0.3, 0.05, 3), at(-0.05, 0.12, 3));
        b.line(COLOURS.ruinInside, 1.4, at(0.64, 0.42, 3), at(0.45, 0.36, 3), at(0.4, 0.55, 3));

        // The boards at the back that still stand, and the corner of the roof they carry
        for (const [col, up] of [[-0.58, 64], [-0.4, 63], [-0.22, 58], [-0.04, 27], [0.14, 39], [0.32, 15]]) paintBlock(b, [col, col + 0.165], [-0.62, -0.5], [3, up], [COLOURS.boardOld, COLOURS.boardOld, COLOURS.boardOldDark]);
        ivy([-3, -24], [1, -31, 0.9], [-2, -39, 1], [4, -46, 0.8], [0, -54, 0.7]);
        b.shape(COLOURS.barnOldLine, at(-0.7, -0.14, 52), at(-0.3, -0.2, 47), at(-0.3, -0.2, 50), at(-0.7, -0.14, 56));
        b.shape(COLOURS.barnOld, at(-0.7, -0.78, 80), at(0, -0.78, 72), at(-0.12, -0.6, 66), at(-0.02, -0.45, 60), at(-0.3, -0.2, 50), at(-0.7, -0.14, 56));
        for (const [col, up, down] of [[-0.48, 77.5, 53], [-0.26, 75, 51]]) b.line(COLOURS.barnOldDark, 1.4, at(col, -0.78, up), at(col, -0.2, down));
        b.line(COLOURS.woodDark, 2.6, at(0, -0.74, 70), at(0.3, -0.7, 60)); // a rafter with nothing on it
        // The rest of it lies where it fell, up against the back
        b.shape(COLOURS.shadow, at(0.02, -0.4, 3), at(0.72, -0.4, 3), at(0.74, 0.12, 1), at(0.1, 0.16, 3));
        b.shape(COLOURS.barnOldLine, at(0.08, 0.1, 3), at(0.68, 0.06, 1), at(0.68, 0.06, 5), at(0.08, 0.1, 7));
        b.shape(COLOURS.barnOld, at(0.02, -0.46, 33), at(0.6, -0.46, 24), at(0.68, 0.06, 5), at(0.42, 0.02, 8), at(0.36, 0.09, 6), at(0.08, 0.1, 7));
        for (const [col, up, down] of [[0.2, 30, 7], [0.42, 27, 8]]) b.line(COLOURS.barnOldDark, 1.4, at(col, -0.46, up), at(col + 0.05, 0.04, down));

        // The barrel. A stave each: from one angle to the next, and how high up it goes
        const [x, y] = at(0.02, 0.3, 3);
        ctx.save();
        ctx.translate(x, y);
        b.line(COLOURS.boardOldDark, 6, [-28, 1], [-28, -PRESS.beam]); // the post that still stands, and the other one
        b.shape(COLOURS.boardOldDark, [25, 1], [31, 1], [31, -20], [29, -29], [27.6, -22], [25, -25]);
        b.blob(0, 0, 25, 12.5, COLOURS.rustDark);
        b.blob(0, -1.5, 21, 10.5, COLOURS.visor);
        [24, 21, 24, 8, 12, 24, 23, 17].forEach((up, n) => { // the far side, seen through the holes
            const [from, to] = [Math.PI * (1 + n / 8), Math.PI * (1 + (n + 0.92) / 8)];
            b.shape(COLOURS.woodDark, ...[[from, 1], [to, 1], [to, up], [from, up]].map(([angle, high]) => [Math.cos(angle) * 20, Math.sin(angle) * 10 - high]));
        });
        ctx.save(); // the plate has fallen into it, and its screw leans out
        ctx.rotate(-0.24);
        b.line(COLOURS.rustDark, 5.5, [5, -16], [5, -54]);
        for (let n = 0; n < 6; n++) b.line(COLOURS.rustLight, 1.4, [2.6, -23 - n * 5.5], [7.4, -25 - n * 5.5]);
        b.blob(5, -14, 16, 7, COLOURS.rustDark);
        b.blob(5, -16.5, 16, 7, COLOURS.rust);
        ctx.restore();
        [22, 24, 13, 6, 18, 24, 9, 23].forEach((up, n) => {
            const [from, to] = [Math.PI * n / 8, Math.PI * (n + 0.92) / 8];
            wall(n < 3 ? COLOURS.boardOldDark : COLOURS.boardOld, [1, 20], [up, 20], from, to);
        });
        wall(COLOURS.rustDark, [5, 20.6], [7.4, 20.6]);
        b.bend(COLOURS.rustDark, 2.2, [-20.5, -17], [-11, -2], [9, -8]); // the other hoop has slid down
        // The beam, held by the one post
        b.line(COLOURS.boardOldDark, 9, [-33, 1.5 - PRESS.beam], [31, -26]);
        b.line(COLOURS.boardOld, 6.5, [-33, -PRESS.beam], [31, -27.5]);
        ctx.restore();

        // The tub has tipped over
        b.blob(x + 25, y + 24, 11, 5, COLOURS.shadow);
        b.blob(x + 21, y + 18.5, 8.5, 7.5, COLOURS.rustDark);
        b.blob(x + 26, y + 20, 7, 7.4, COLOURS.rust, 0.25);
        b.blob(x + 27, y + 20.4, 5.2, 5.8, COLOURS.visor, 0.25);
        stones([[-50, 14, 0.8], [-39, 21, 0.7], [57, 6, 0.8]], COLOURS.concrete, COLOURS.concreteEdge);
        ivy([-45, 0], [-44, -8, 0.8]);
        shrub(-61, 3, 0.75);
        for (const [col, row, size] of [[-0.42, 0.62, 1.1], [-0.12, 0.82, 1], [0.72, 0.2, 1], [0.74, -0.3, 1.1], [-0.35, 0.12, 0.8], [0.42, 0.52, 0.8]]) weed(col, row, size);
    }

    /** The kitchen's ruin: the roof is gone but for a corner and a few rafters, half of the walls have come down, and a young tree grows in there. The chimney still stands. */
    function paintKitchenRuin(ctx) {
        const b = pen(ctx);
        const at = beside;
        const { weed, stones, ivy, shrub } = ruinPen(b);
        const { half: [wide, long], high, roof, chimney: [chimneyCol, chimneyRow], top } = KITCHEN;
        const line = (list, spot) => list.map(([along, up]) => spot(along, up)); // along the top of a wall: [how far along it, how high it still is]
        const onSide = (along, up) => at(wide, along, up);
        const onFront = (along, up) => at(along, long, up);

        b.shape(COLOURS.shadow, at(-wide, -long, -3), at(wide + 0.16, -long, -3), at(wide + 0.16, long + 0.16, -3), at(-wide, long + 0.16, -3));
        b.shape(COLOURS.side, at(-wide, -long), at(wide, -long), at(wide, long), at(-wide, long)); // the floor is earth now
        // The two walls at the back, from the inside
        b.shape(COLOURS.ruinBrickIn, at(-wide, -long), at(wide, -long), ...line([[wide, 41], [0.4, 48], [0.2, 45], [0, 52], [-0.15, 43], [-0.4, 39], [-wide, 27]], (along, up) => at(along, -long, up)));
        b.shape(COLOURS.ruinInside, at(-wide, -long), at(-wide, long), ...line([[long, 30], [0.5, 25], [0.3, 28], [0.05, 14], [-0.3, 18], [-long, 27]], (along, up) => at(-wide, along, up)));

        const thick = 0.13;
        const block = (from, to, [left, right] = [-thick, thick]) => paintBlock(b, [chimneyCol + left, chimneyCol + right], [chimneyRow - thick, chimneyRow + thick], [from, to], [COLOURS.visor, COLOURS.ruinBrick, COLOURS.ruinBrickDark]);
        block(0, top - 9);
        block(top - 9, top - 3, [-thick, -0.02]);
        for (let up = 34; up < top - 9; up += 5) b.line(COLOURS.brickEdge, 0.9, at(chimneyCol - thick, chimneyRow + thick, up), at(chimneyCol + thick, chimneyRow + thick, up), at(chimneyCol + thick, chimneyRow - thick, up));

        // The tree, up through where the roof was
        const [x, y] = at(-0.22, 0.06);
        b.line(COLOURS.trunk, 5, [x, y], [x + 1, y - 34], [x - 1, y - 52]);
        b.line(COLOURS.trunk, 2.6, [x + 1, y - 32], [x + 11, y - 46]);
        b.blob(x, y - 60, 19, 15, COLOURS.treeDark);
        b.blob(x + 13, y - 50, 10, 8, COLOURS.treeDark);
        b.blob(x - 2, y - 63, 16, 12.5, COLOURS.tree);
        b.blob(x + 12, y - 52, 7.6, 5.6, COLOURS.tree);
        b.blob(x - 6, y - 68, 8, 5.6, COLOURS.treeLight);

        // The ridge and the rafters that are left, and a corner of the roof on them
        b.line(COLOURS.woodDark, 3, at(0, -long, 52), at(0, 0.02, high + roof - 9));
        for (const [row, to, up] of [[-0.18, wide, high - 3], [0.02, 0.36, 50]]) b.line(COLOURS.boardOldDark, 2.6, at(0, row, high + roof - 11), at(to, row, up));
        b.shape(COLOURS.steelOld, at(wide + 0.1, -long - 0.1, high - 4), at(wide + 0.1, -0.42, high - 5), at(0.56, -0.34, 44), at(0.44, -0.46, 50), at(0.24, -0.4, 57), at(0.1, -0.56, 62), at(0.06, -long - 0.1, 67));
        for (const part of [0.35, 0.62]) b.line(COLOURS.roof, 1.2, at((wide + 0.1) * part, -long - 0.1, high + roof - 34 * part), at((wide + 0.1) * part, -0.52, high + roof - 34 * part));

        // The two walls to the front, with their bricks and how thick they are where they're broken
        const sideTop = [[-long, 38], [-0.56, 40], [-0.44, 36], [-0.12, 37], [-0.04, 30], [0.1, 32], [0.16, 24], [0.3, 15], [0.46, 13], [0.54, 21], [long, 24]];
        const frontTop = [[-wide, 33], [-0.55, 36], [-0.44, 45], [-0.32, 47], [-0.22, 56], [-0.08, 61], [0.02, 58], [0.1, 47], [0.24, 45], [0.4, 39], [0.5, 40], [0.58, 29], [wide, 24]];
        const bricks = (colour, spot, [from, to], tops) => {
            b.shape(colour, spot(from, 0), ...line(tops, spot), spot(to, 0));
            ctx.save();
            ctx.clip(); // to the wall it just filled
            for (let up = 6; up < high + roof; up += 6) {
                b.line(COLOURS.brickEdge, 0.9, spot(from, up), spot(to, up));
                for (let n = 0; n < 5; n++) b.line(COLOURS.brickEdge, 0.9, spot(-0.6 + n * 0.28 + (up % 12 ? 0.14 : 0), up), spot(-0.6 + n * 0.28 + (up % 12 ? 0.14 : 0), up - 6));
            }
            ctx.restore();
            b.line(COLOURS.ruinBrickTop, 2.4, ...line(tops, spot));
        };
        bricks(COLOURS.ruinBrickDark, onSide, [-long, long], sideTop);
        bricks(COLOURS.ruinBrick, onFront, [-wide, wide], frontTop);

        // The holes where its windows and its door were, as KITCHEN_WINDOWS. The second window is where the wall is lowest
        for (const one of [KITCHEN_WINDOWS[0], KITCHEN_WINDOWS[2]]) {
            const [wall, from, to] = one;
            b.shape(COLOURS.trimOldDark, ...kitchenWindow([wall, from - 0.05, to + 0.05], [12.5, 32]));
            b.shape(COLOURS.visor, ...kitchenWindow(one));
        }
        const [low, right, , left] = kitchenWindow(KITCHEN_WINDOWS[2]);
        b.shape(COLOURS.waterDark, low, [low[0] + (right[0] - low[0]) * 0.6, low[1] + (right[1] - low[1]) * 0.6], [left[0], left[1] + 6]); // what's left of the glass
        b.line(COLOURS.boardOld, 3.2, at(wide, -0.56, 19), at(wide, -0.06, 26));
        b.shape(COLOURS.concrete, at(0.08, long + 0.12), at(0.48, long + 0.12), at(0.48, long), at(0.08, long));
        b.shape(COLOURS.trimOld, onFront(0.08, 0), onFront(0.48, 0), onFront(0.48, 31), onFront(0.08, 31));
        b.shape(COLOURS.visor, onFront(0.12, 0), onFront(0.44, 0), onFront(0.44, 28.5), onFront(0.12, 28.5));
        b.shape(COLOURS.doorGreen, onFront(0.17, -2), onFront(0.47, 3), onFront(0.41, 29), onFront(0.12, 24)); // the door hangs from its lower hinge
        b.line(COLOURS.wellyDark, 1, onFront(0.27, 0), onFront(0.22, 25));
        b.line(COLOURS.wellyDark, 1, onFront(0.37, 2), onFront(0.32, 27));

        stones([[59, 2], [50, 9, 0.8], [66, -6, 0.7], [41, 16, 0.9], [-52, 13, 0.8], [-30, 28, 0.7]], COLOURS.ruinBrickTop, COLOURS.ruinBrickDark);
        ivy([-61, 0], [-63, -8, 0.9], [-58, -13, 1], [-62, -21, 0.8], [-54, -20, 0.8], [-52, -6, 0.8], [-55, -29, 0.7], [62, -22, 0.9], [63, -31, 0.8], [57, -28, 0.7], [64, -40, 0.7]);
        shrub(71, -9, 0.75);
        for (const [col, row, size] of [[-0.5, 0.9, 1], [-0.12, 0.92, 1.1], [0.62, 0.86, 1], [0.82, 0.5, 0.9], [0.8, 0.14, 1.1]]) weed(col, row, size);
    }

    // ----- Niels' house, on the other side of the road: yellow walls and a red tile roof. It's a ruin when Unit 01 comes, and he does something about it in
    // each of the first chapters (homeStage()), so what he's working on lies around it until the next one

    /** Its windows, as KITCHEN_WINDOWS: two in the front, with the door between them, and one in the gable. */
    const HOME_WINDOWS = [['front', -0.82, -0.46], ['front', 0.46, 0.82], ['side', -0.2, 0.16]];
    const homeWindow = ([wall, from, to], [low, high] = [14, 28]) => {
        const at = (along, up) => (wall === 'side' ? beside(HOME.half[0], along, up) : beside(along, HOME.half[1], up));
        return [at(from, low), at(to, low), at(to, high), at(from, high)];
    };

    /** How far he is with it in that game: 0 is the ruin, and HOME.stages - 1 the finished house. */
    const homeStage = (s) => Math.min(s.chapter, HOME.stages) - 1;

    /**
     * The path from Niels' door to the road, with the middle of his floor at 0, 0: straight out from the door, round one corner and along the front to the
     * road, where it gets wider and goes over into it. Trodden earth with a stripe worn down the middle, grown over at first, and flat stones in the end.
     */
    function paintHomePath(b, stage) {
        const { half: [, long], gate: [gateCol, lane], turn } = HOME;
        const isDone = stage >= HOME.stages - 1;
        const roadside = ROAD.wide - HOME.at[0]; // the column the road's near side is in
        const start = long + 0.04; // under the step
        const round = lane - start + turn; // how far it is round the corner, about
        const luck = (n, salt) => (n * 37 + salt * 61) % 100 / 100 - 0.5;
        /** The point that many tiles along it from the door, and that far to its left (or right, below 0) as you walk to the road. */
        const along = (far, aside = 0) => {
            const part = Math.min(1, far / round);
            const [col, row] = [-turn * part ** 2 - Math.max(0, far - round), lane - (lane - start) * (1 - part) ** 2];
            const [goCol, goRow] = [-turn * part, (lane - start) * (1 - part)];
            const size = Math.hypot(goCol, goRow);
            return beside(col - goRow / size * -aside, row + goCol / size * -aside);
        };
        const farTo = (col) => round - turn - col; // how far along it that column is, on the straight part
        /** A strip of it to there, as wide to each side as half() says for how far along it is. */
        const strip = (colour, from, to, half) => {
            const fars = Array.from({ length: 81 }, (_, n) => from + (to - from) * n / 80);
            b.shape(colour, ...fars.map((far) => along(far, half(far, 1))), ...fars.reverse().map((far) => along(far, -half(far, -1))));
        };
        const mouth = (far) => 0.24 * Math.max(0, 1 - (farTo(roadside) - far) / 0.65) ** 2.5; // wider at the road
        const uneven = (far, side) => (isDone ? 0 : 0.014 * Math.sin(far * 6 + side) + 0.006 * Math.sin(far * 13 + side * 2));
        const half = (far, side) => 0.17 + mouth(far) + uneven(far, side);
        strip(COLOURS.roadEdge, 0, farTo(roadside + 0.05), (far, side) => half(far, side) + 0.045);
        strip(COLOURS.road, 0, farTo(roadside - 0.01), half); // over the road's own edge, so they're one

        if (isDone) {
            const [first, last] = [0.14, farTo(gateCol + 0.02)];
            const count = Math.round((last - first) / 0.23);
            const step = (last - first) / count;
            for (let n = 0; n < count; n++) {
                const [from, to] = [first + n * step, first + (n + 1) * step - 0.035];
                const [left, right] = [0.125 + luck(n, 1) * 0.03, 0.125 + luck(n, 2) * 0.03];
                const cut = 0.035; // its corners are off
                const stone = [along(from + cut, left), along(to - cut, left), along(to, left - cut), along(to, cut - right), along(to - cut, -right), along(from + cut, -right), along(from, cut - right), along(from, left - cut)];
                b.shape(COLOURS.concreteEdge, ...stone.map(([x, y]) => [x, y + 1.4]));
                b.shape(COLOURS.concrete, ...stone);
            }
            return;
        }
        const end = farTo(roadside) - 0.3;
        strip(COLOURS.roadRut, 0.1, end, (far, side) => (0.065 + uneven(far, side)) * Math.min(1, (end - far) / 0.35));
        for (const [far, aside] of [[0.62, 0.12], [1.2, -0.13], [1.75, 0.11], [2.35, -0.14]]) { // small stones
            const [x, y] = along(far, aside);
            b.blob(x, y + 0.8, 2.6, 1.5, COLOURS.roadEdge);
            b.blob(x, y, 2.4, 1.4, COLOURS.stone);
        }
        const tufts = [[0.95, 0.2], [1.5, -0.2], [2.15, 0.2], [1.3, 0.03], [1.95, -0.05], [2.5, 0.06]]; // grass along it, and in the ruin's also in the middle, as nobody has walked there
        for (const [far, aside] of tufts.slice(0, stage === 0 ? 6 : 3)) {
            const [x, y] = along(far, aside);
            for (const side of [-1, 0, 1]) b.line(COLOURS.blade, 1.6, [x + side * 2, y], [x + side * 4.5, y - 7 + Math.abs(side) * 2]);
        }
    }

    /**
     * The house at that stage, with the middle of its floor at 0, 0. 0: holes in the roof, half a chimney and boards for windows. 1: the door hangs straight and
     * there's a tarpaulin over the biggest hole. 2: a new roof and chimney. 3: glass in the windows and the holes in the walls filled. 4: the front is
     * painted, and the gable is next. 5: all of it is, and there's a garden.
     */
    function paintHome(ctx, stage) {
        const b = pen(ctx);
        const at = beside;
        const { half: [wide, long], high, roof, out, chimney, top, door: [doorFrom, doorTo], tiles: [across, down], gate } = HOME;
        const [isRuin, hasRoof, hasGlass, hasPaint, isDone] = [stage === 0, stage >= 2, stage >= 3, stage >= 4, stage >= 5];
        const front = (colour, [from, to], [low, up]) => b.shape(colour, at(from, long, low), at(to, long, low), at(to, long, up), at(from, long, up));
        const side = (colour, [from, to], [low, up]) => b.shape(colour, at(wide, from, low), at(wide, to, low), at(wide, to, up), at(wide, from, up));
        const luck = (n, salt) => (n * 37 + salt * 61) % 100; // the same every time it's drawn

        paintHomePath(b, stage);

        // The walls. The old paint has gone grey, and the new is on the front first
        b.shape(COLOURS.shadow, at(-wide, -long, -3), at(wide + 0.18, -long, -3), at(wide + 0.18, long + 0.18, -3), at(-wide, long + 0.18, -3));
        b.shape(isDone ? COLOURS.homeDark : COLOURS.homeOldDark, at(wide, -long), at(wide, long), at(wide, long, high), at(wide, 0, high + roof - 2), at(wide, -long, high));
        front(hasPaint ? COLOURS.home : COLOURS.homeOld, [-wide, wide], [0, high]);

        // Where the plaster has come off, so the bricks show, and then where it has been filled
        const scar = ([wall, along, up, size]) => {
            const spot = (dx, dy) => (wall === 'side' ? at(wide, along + dx * size * 0.12, up + dy * size * 5) : at(along + dx * size * 0.12, long, up + dy * size * 5));
            const edge = [[-1, -0.5], [-0.2, -1], [0.8, -0.8], [1.1, 0.2], [0.4, 1], [-0.6, 0.7]].map(([dx, dy]) => spot(dx, dy));
            b.shape(hasGlass ? COLOURS.plaster : COLOURS.brick, ...edge);
            if (hasGlass) return;
            for (const dy of [-0.45, 0.1]) b.line(COLOURS.brickEdge, 0.9, spot(-0.8, dy), spot(0.85, dy));
            for (const [dx, dy] of [[-0.1, -0.7], [0.4, -0.2], [-0.4, -0.2], [0.1, 0.4]]) b.line(COLOURS.brickEdge, 0.9, spot(dx, dy - 0.2), spot(dx, dy + 0.3));
        };
        if (!hasPaint) [['front', -0.87, 9, 1], ['front', 0.31, 27, 1.1], ['front', 0.7, 6, 0.9], ['front', -0.3, 31, 0.7]].forEach(scar);
        if (!isDone) [['side', 0.42, 10, 1.1], ['side', -0.4, 26, 1.2], ['side', 0.12, 47, 1]].forEach(scar);
        if (!hasGlass) {
            b.line(COLOURS.woodDark, 0.9, at(-0.42, long, 37), at(-0.36, long, 30), at(-0.4, long, 24), at(-0.31, long, 15));
            b.line(COLOURS.woodDark, 0.9, at(wide, 0.3, 40), at(wide, 0.36, 32), at(wide, 0.28, 26));
        }
        // Its foot, and with new paint white corners too
        front(isDone ? COLOURS.metalDark : COLOURS.stone, [-wide, wide], [0, 4]);
        side(COLOURS.metalDark, [-long, long], [0, 4]);
        if (hasPaint) for (const from of [-wide, wide - 0.05]) front(COLOURS.barnTrim, [from, from + 0.05], [4, high]);
        if (isDone) for (const from of [-long, long - 0.05]) side(COLOURS.barnTrimDark, [from, from + 0.05], [4, high]);
        front(COLOURS.shadow, [-wide, wide], [high - 5, high]); // the shade under the roof

        // The door, on a step: hanging from one hinge, then in new planks, and then green
        b.shape(COLOURS.concrete, at(doorFrom - 0.05, long + 0.13), at(doorTo + 0.05, long + 0.13), at(doorTo + 0.05, long), at(doorFrom - 0.05, long));
        front(hasPaint ? COLOURS.barnTrim : COLOURS.woodDark, [doorFrom - 0.035, doorTo + 0.035], [0, 32]);
        front(COLOURS.visor, [doorFrom, doorTo], [0, 30]);
        const lean = isRuin ? 1 : 0;
        const plank = (part, up) => at(doorFrom + (doorTo - doorFrom) * part + lean * (0.075 - up * 0.0026), long, up - lean * (part * 4 - 1)); // it has sunk to the right
        b.shape(hasPaint ? COLOURS.doorGreen : isRuin ? COLOURS.wood : COLOURS.woodLight, plank(0, 0), plank(1, 0), plank(1, 29), plank(0, 29));
        for (const part of [0.33, 0.66]) b.line(hasPaint ? COLOURS.wellyDark : COLOURS.woodDark, 0.9, plank(part, 1), plank(part, 28));
        if (!hasPaint) for (const up of [7, 22]) b.line(COLOURS.woodDark, 1.8, plank(0.05, up), plank(0.95, up));
        b.blob(...plank(0.82, 14), 1.4, 1.4, hasPaint ? COLOURS.golden : COLOURS.metalDark);

        // The windows: boards over two of them and a broken pane in the third, until there's glass in them all
        HOME_WINDOWS.forEach((one, n) => {
            const [wall, from, to] = one;
            b.shape(hasGlass ? COLOURS.plaster : COLOURS.woodDark, ...homeWindow([wall, from - 0.04, to + 0.04], [12, 30]));
            b.shape(COLOURS.visor, ...homeWindow(one));
            if (hasGlass) {
                paintHomePanes(b, one);
                return;
            }
            if (n === 0) { // what's left of the glass
                const [low, right, up, left] = homeWindow(one);
                const part = ([x, y], [toX, toY], much) => [x + (toX - x) * much, y + (toY - y) * much];
                b.shape(COLOURS.waterDark, low, part(low, right, 0.55), part(low, left, 0.5));
                b.shape(COLOURS.waterDark, up, part(up, left, 0.5), part(up, right, 0.4));
                return;
            }
            for (const [low, askew] of [[15.5, 2], [20, -1.5], [24.5, 1.5]]) {
                const [start, end, endUp, startUp] = homeWindow([wall, from - 0.06, to + 0.06], [low, low + 3.4]);
                b.shape(low === 20 ? COLOURS.woodLight : COLOURS.wood, start, [end[0], end[1] - askew], [endUp[0], endUp[1] - askew], startUp);
            }
        });

        // The roof: the dark under it, its rafters and laths, and then the tiles that are left on it. It hangs in the middle until it's new
        const sag = [9, 7][stage] ?? 0;
        const over = long + out;
        const end = wide + out;
        const eave = high - 4;
        const ridge = (col) => high + roof + 2 - sag * (1 - (col / end) ** 2);
        const slope = (col, part) => at(col, over * (1 - part), eave + (ridge(col) - eave) * part); // part: from the eave (0) to the ridge (1)
        const ridgeLine = Array.from({ length: 13 }, (_, n) => -end + 2 * end * n / 12);
        b.shape(hasRoof ? COLOURS.tileDark : COLOURS.visor, slope(-end, 0), slope(end, 0), ...ridgeLine.toReversed().map((col) => slope(col, 1)));
        if (!hasRoof) {
            for (let n = 0; n <= 10; n++) b.line(COLOURS.woodDark, 2.2, slope(-end + 2 * end * n / 10, 0), slope(-end + 2 * end * n / 10, 1));
            for (let n = 0; n < down; n++) b.line(COLOURS.wood, 1.2, ...ridgeLine.map((col) => slope(col, n / down)));
        }
        const holes = [[10, 13, 2, 4], [11, 14, 3, 5], [1, 2, 0, 1], [2, 3, 1, 1], [6, 6, 3, 3], [8, 8, 0, 0], [15, 15, 1, 1]]; // from and to a column, and from and to a row, from the eave
        const isGone = (col, row) => !hasRoof && holes.some(([left, right, low, up]) => col >= left && col <= right && row >= low && row <= up);
        const [tile, light, dark] = hasRoof ? [COLOURS.tile, COLOURS.tileLight, COLOURS.tileShade] : [COLOURS.tileOld, COLOURS.tileOldLight, COLOURS.tileOldDark];
        for (let row = 0; row < down; row++) {
            for (let col = 0; col < across; col++) {
                if (isGone(col, row)) continue;
                const [from, to] = [col, col + 1].map((n) => -end + 2 * end * n / across);
                const n = luck(col * 3 + row * 7, row + 1);
                const colour = !hasRoof && n > 88 ? COLOURS.moss : n > 66 ? light : n < 24 ? dark : tile;
                const slips = !hasRoof && n % 9 === 0 ? 0.05 : 0;
                b.shape(colour, slope(from + 0.008, row / down + 0.02 - slips), slope(to - 0.008, row / down + 0.02), slope(to - 0.008, (row + 1) / down), slope(from + 0.008, (row + 1) / down - slips));
            }
        }
        const edgeColour = isDone ? COLOURS.barnTrim : hasRoof ? COLOURS.woodLight : COLOURS.woodDark;
        b.line(edgeColour, 2.4, at(end, over, eave), at(end, 0, ridge(end)), at(end, -long, eave + (ridge(end) - eave) * out / over)); // the board along the gable
        b.line(hasRoof ? COLOURS.tileShade : COLOURS.tileOldDark, 3.4, ...ridgeLine.map((col) => slope(col, 1)));
        if (hasRoof) b.line(COLOURS.tileLight, 1.2, ...ridgeLine.map((col) => { const [x, y] = slope(col, 1); return [x, y - 1]; }));
        if (stage === 1) { // the tarpaulin, with laths to hold it down
            b.shape(COLOURS.tarp, slope(0.06, 0.24), slope(0.88, 0.2), slope(0.9, 0.97), slope(0.46, 1.01), slope(0.04, 0.97));
            for (const col of [0.22, 0.5, 0.74]) b.line(COLOURS.tarpDark, 1.2, slope(col, 0.24), slope(col - 0.03, 0.96));
            for (const part of [0.36, 0.78]) b.line(COLOURS.woodLight, 2.4, slope(-0.02, part), slope(0.95, part));
        }

        // The chimney, through the ridge: the top of the old one has fallen down
        const thick = 0.12;
        const [left, right] = [chimney - thick, chimney + thick];
        const foot = ridge(chimney);
        const low = foot - (foot - eave) * thick / over;
        const upTo = hasRoof ? top - 4 : foot + 6;
        b.shape(COLOURS.brickDark, at(right, thick, low), at(right, 0, foot), at(right, -thick, foot - 2), at(right, -thick, upTo), at(right, thick, upTo));
        b.shape(COLOURS.brick, at(left, thick, low), at(right, thick, low), at(right, thick, upTo), at(left, thick, upTo));
        for (let up = low + 4; up < upTo; up += 4) b.line(COLOURS.brickEdge, 0.9, at(left, thick, up), at(right, thick, up), at(right, -thick, up));
        const lid = (by, up) => [[left - by, -thick - by], [right + by, -thick - by], [right + by, thick + by], [left - by, thick + by]].map(([col, row]) => at(col, row, up));
        if (hasRoof) {
            paintBlock(b, [left - 0.03, right + 0.03], [-thick - 0.03, thick + 0.03], [top - 5, top], [COLOURS.plaster, COLOURS.plaster, COLOURS.plasterDark]);
            b.shape(COLOURS.visor, ...lid(-0.04, top));
        } else {
            b.shape(COLOURS.visor, ...lid(-0.02, upTo));
            paintBlock(b, [left, left + 0.1], [-thick, thick], [upTo - 1, upTo + 7], [COLOURS.brick, COLOURS.brick, COLOURS.brickDark]);
            paintBlock(b, [left + 0.1, left + 0.17], [0, thick], [upTo - 1, upTo + 3], [COLOURS.brick, COLOURS.brick, COLOURS.brickDark]);
        }

        // What lies around it
        const { weed, rest, foot: stand, planks, ladder, bucket } = yardPen(b);
        const stack = (col, row, count, [face, shade, up]) => { // roof tiles on top of each other. The one furthest back is drawn first, or its shadow falls on the one in front
            rest([col - 0.1, col + 0.12], [row - 0.1, row + 0.12]);
            for (let n = 0; n < count; n++) paintBlock(b, [col - 0.1, col + 0.12], [row - 0.1, row + 0.12], [n * 2.4, n * 2.4 + 1.8], [up, face, shade]);
            const high = count * 2.4 - 0.6;
            b.line(shade, 0.7, at(col - 0.1, row + 0.12, high), at(col - 0.1, row - 0.1, high), at(col + 0.12, row - 0.1, high)); // so its top can be told from the stack behind it
        };
        const brick = ([left, right], [back, front], low, n) => { // one brick, a little lighter or darker than the next
            const [face, shade, up] = [[COLOURS.brick, COLOURS.brickDark, COLOURS.tileLight], [COLOURS.tile, COLOURS.tileShade, COLOURS.barnLight], [COLOURS.tileLight, COLOURS.brickDark, COLOURS.tileLight]][n % 3];
            paintBlock(b, [left, right], [back, front], [low, low + 3.7], [up, face, shade]);
        };
        const bricks = (col, row, count) => { // a pile of them, two side by side in each layer and every other layer across the one under it, with dark gaps between them
            const [left, right, back, front] = [col - 0.12, col + 0.14, row - 0.12, row + 0.14];
            rest([left, right], [back, front]);
            for (let n = 0; n < count; n++) {
                paintBlock(b, [left, right], [back, front], [n * 4.3 - (n ? 0.6 : 0), n * 4.3 + 3], [COLOURS.tileDark, COLOURS.tileDark, COLOURS.tileDark]);
                for (const [part, from, to] of [[0, 0, 0.122], [1, 0.138, 0.26]]) {
                    if (n % 2) brick([left + from, left + to], [back, front], n * 4.3, n + part);
                    else brick([left, right], [back + from, back + to], n * 4.3, n + part);
                }
            }
        };
        const post = (col, row, tall, colours = [COLOURS.wood, COLOURS.woodDark], tilt = 0) => {
            const [x, y] = at(col, row);
            stand(col, row);
            b.line(colours[1], 4, [x, y], [x + tilt, y - tall]);
            b.line(colours[0], 2.2, [x - 0.8, y], [x + tilt - 0.8, y - tall]);
        };
        const [sideCol, frontRow, endCol] = [gate[0] + 0.1, 1.5, wide + 0.35]; // the garden's fence: along the road with a gap for the path, and in front

        if (isRuin) {
            for (const [col, row, size] of [[-0.98, 0.74, 1.1], [-0.6, 0.76, 0.8], [0.42, 0.75, 1], [0.86, 0.76, 1.2], [1.08, 0.3, 1], [1.1, -0.35, 1.2], [-1.5, 0.3, 1], [0.6, 1.35, 1.1], [-0.9, 1.5, 0.9]]) weed(col, row, size);
            for (const [col, row] of [[0.24, 0.92], [0.36, 1.06], [0.62, 0.95], [-0.72, 0.95], [-0.5, 0.88], [0.5, 1.12]]) { // tiles that fell down
                rest([col, col + 0.12], [row + 0.01, row + 0.09], 0.5);
                b.shape(COLOURS.tileOldDark, at(col, row), at(col + 0.12, row + 0.02), at(col + 0.12, row + 0.1), at(col, row + 0.08));
                b.shape(COLOURS.tileOld, at(col, row, 1), at(col + 0.12, row + 0.02, 1), at(col + 0.12, row + 0.1, 1), at(col, row + 0.08, 1));
            }
            // What's left of the fence: a few posts, and a rail that has fallen down on one side
            b.line(COLOURS.woodDark, 2.6, at(sideCol, -0.45, 11), at(sideCol, 0.1, 1));
            for (const [col, row, tall, tilt] of [[sideCol, -0.5, 15, 1], [sideCol, 0.1, 13, -5], [-1.2, frontRow, 14, 4], [0.2, frontRow, 10, -2], [endCol, frontRow, 15, 3]]) post(col, row, tall, undefined, tilt);
            b.line(COLOURS.shadow, 3, at(-1.05, frontRow + 0.06, -1.4), at(-0.4, frontRow - 0.03, -1));
            b.line(COLOURS.woodDark, 2.6, at(-1.05, frontRow + 0.06), at(-0.4, frontRow - 0.03, 1));
        } else if (stage === 1) {
            for (const [col, row] of [[1.08, 0.3], [1.1, -0.35], [-1.5, 0.3]]) weed(col, row);
            ladder([0.5, long + 0.5, [0.17, 0]], [0.5, over, eave + 9]);
            planks(0.7, 1.25, 4);
            bricks(-0.94, 0.84, 2); // for the new chimney
            bricks(-0.62, 0.84, 3);
            rest([-0.44, -0.22], [0.74, 0.86], 0.5); // and one that's left over
            brick([-0.44, -0.22], [0.74, 0.86], 0, 1);
        } else if (stage === 2) {
            stack(1.36, 0.05, 5, [COLOURS.tileOld, COLOURS.tileOldDark, COLOURS.tileOldLight]); // the old tiles
            stack(1.36, 0.4, 3, [COLOURS.tileOld, COLOURS.tileOldDark, COLOURS.tileOldLight]);
            planks(0.7, 1.25, 2);
            for (const col of [0.36, 0.44]) { // new window frames against the wall
                const [from, to] = [col, col + 0.3];
                b.line(COLOURS.shadow, 3, at(from, long + 0.2, -1.4), at(to, long + 0.2, -1.4));
                b.line(COLOURS.plaster, 2.2, at(from, long + 0.2), at(to, long + 0.2), at(to, long + 0.06, 17), at(from, long + 0.06, 17), at(from, long + 0.2));
            }
        } else if (stage === 3) {
            // A trestle with a board on it, and mortar
            for (const col of [0.52, 1.02]) {
                for (const row of [1.08, 1.3]) stand(col, row);
                b.line(COLOURS.woodDark, 2, at(col, 1.08), at(col, 1.18, 11), at(col, 1.3));
            }
            paintBlock(b, [0.42, 1.12], [1.09, 1.27], [11, 13], [COLOURS.woodLight, COLOURS.wood, COLOURS.woodDark]);
            bucket(0.24, 1.2, COLOURS.plasterDark);
            const [x, y] = at(0.72, 1.18, 13);
            b.blob(x, y, 5, 2.6, COLOURS.plasterDark);
        } else if (stage === 4) {
            ladder([wide + 0.5, -0.02, [0, 0.17]], [wide + 0.06, -0.02, 46]);
            for (const [col, row] of [[0.62, 1.04], [0.86, 1.12], [1.42, 0.42]]) bucket(col, row, COLOURS.home);
        } else {
            for (const one of HOME_WINDOWS) { // flower boxes
                const [wall, from, to] = one;
                const spot = (along, up) => (wall === 'side' ? at(wide + 0.07, along, up) : at(along, long + 0.07, up));
                b.shape(COLOURS.woodDark, spot(from - 0.03, 8), spot(to + 0.03, 8), spot(to + 0.03, 12.5), spot(from - 0.03, 12.5));
                for (let n = 0; n < 6; n++) {
                    const [x, y] = spot(from + (to - from) * (n + 0.5) / 6, 13.5 + (n % 2) * 1.6);
                    b.blob(x, y + 1.4, 2.8, 2, COLOURS.leafDark);
                    b.blob(x, y - 0.6, 1.9, 1.8, n % 2 ? COLOURS.band : COLOURS.petal);
                }
            }
            // Hollyhocks at the corners, as by every old Danish house
            for (const [col, row, tall, colour] of [[-0.95, 0.78, 25, FLOWERS[2]], [-0.36, 0.76, 21, FLOWERS[0]], [0.3, 0.76, 24, FLOWERS[2]], [0.97, 0.76, 22, FLOWERS[1]]]) {
                const [x, y] = at(col, row);
                b.line(COLOURS.stem, 1.6, [x, y], [x + 1, y - tall]);
                for (const turn of [-1.1, 1.1]) b.leaf(x, y - 2, 8, 2.6, turn, COLOURS.leafDark);
                for (let n = 0; n < 4; n++) b.blob(x + 1 + (n % 2 ? 1.8 : -1.8), y - tall + n * 4.2, 2.8 - (3 - n) * 0.4, 2.5 - (3 - n) * 0.35, colour);
            }
            // A bench under the window, for sitting and looking at the farm
            b.shape(COLOURS.shadow, at(0.42, 1.0, -1), at(0.9, 1.0, -1), at(0.9, 1.22, -1), at(0.42, 1.22, -1));
            for (const col of [0.46, 0.84]) b.line(COLOURS.woodDark, 2, at(col, 1.15), at(col, 1.15, 7));
            paintBlock(b, [0.4, 0.9], [1.02, 1.18], [7, 9], [COLOURS.woodLight, COLOURS.wood, COLOURS.woodDark]);
            // The white fence
            const white = [COLOURS.barnTrim, COLOURS.barnTrimDark];
            const [gapFrom, gapTo] = [gate[1] - 0.24, gate[1] + 0.24];
            const run = (from, to) => {
                const count = Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / 0.17);
                for (const up of [5, 10]) b.line(white[1], 2, at(...from, up), at(...to, up));
                for (let n = 0; n <= count; n++) post(from[0] + (to[0] - from[0]) * n / count, from[1] + (to[1] - from[1]) * n / count, n % 4 ? 12 : 15, white);
            };
            run([sideCol, -long], [sideCol, gapFrom]);
            run([sideCol, gapTo], [sideCol, frontRow]);
            run([sideCol, frontRow], [endCol, frontRow]);
        }
    }

    /** The bars across one of its windows, over the light in it too. */
    function paintHomePanes(p, one) {
        const [low, right, high, left] = homeWindow(one);
        const half = (from, to) => [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
        p.line(COLOURS.plaster, 1.5, half(low, right), half(left, high));
        p.line(COLOURS.plaster, 1.5, half(low, left), half(right, high));
    }

    // ----- What chapter 10 builds: the solar panel, the wind turbine, the power house and the greenhouse, in the wood, brick and steel the rest of the farm has

    /** A solar panel around 0, 0, the middle of its tile: a steel frame with dark blue cells on wooden legs, leaning back, on two bricks. */
    function paintPanel(ctx) {
        const b = pen(ctx);
        ctx.lineJoin = 'round';
        const at = beside;
        const [low, high, out] = [7, 37, 0.4];
        const on = (along, up) => at(-out + along * 2 * out, 0.31 - up * 0.6, low + (high - low) * up); // a point on it, 0 to 1 each way
        b.shape(COLOURS.shadow, at(-0.42, -0.34), at(0.44, -0.34), at(0.44, 0.38), at(-0.42, 0.38));
        for (const along of [0.12, 0.88]) {
            const [foot, top] = [at(-out + along * 2 * out, -0.26), on(along, 0.94)];
            b.blob(foot[0], foot[1], 5, 2.6, COLOURS.brickDark);
            b.line(COLOURS.woodDark, 4.6, foot, top);
            b.line(COLOURS.woodLight, 2, [foot[0] - 1, foot[1]], [top[0] - 1, top[1]]);
            b.line(COLOURS.wood, 3, at(-out + along * 2 * out, -0.24, 3), on(along, 0.1));
        }
        b.shape(COLOURS.metalDark, on(0, 0), on(1, 0), on(1, 1), on(0, 1)); // its edge under it
        const lift = ([x, y]) => [x, y - 2.6];
        b.shape(COLOURS.metal, ...[[0, 0], [1, 0], [1, 1], [0, 1]].map(([along, up]) => lift(on(along, up))));
        const inner = (along, up) => lift(on(0.05 + along * 0.9, 0.05 + up * 0.9));
        b.shape(COLOURS.cell, inner(0, 0), inner(1, 0), inner(1, 1), inner(0, 1));
        b.shape(COLOURS.cellLight, inner(0.5, 1), inner(0.86, 1), inner(0.42, 0), inner(0.06, 0)); // the sky in it
        for (const part of [0.25, 0.5, 0.75]) b.line(COLOURS.cellLine, 1, inner(part, 0), inner(part, 1));
        for (const part of [1 / 3, 2 / 3]) b.line(COLOURS.cellLine, 1, inner(0, part), inner(1, part));
        b.line(COLOURS.android, 1.4, lift(on(0, 1)), lift(on(1, 1)));
    }

    /** A wind turbine's tower around 0, 0, the middle of its 2x2, without its blades (paintBlades()): four steel legs with braces, on brick, with a ladder and a wooden box for the wires. */
    function paintTower(ctx) {
        const b = pen(ctx);
        ctx.lineJoin = 'round';
        const { hub } = TURBINE;
        const [foot, neck, top] = [0.4, 0.07, hub - 8];
        const at = (col, row, up) => { // on the corner of the tower at that height
            const half = foot + (neck - foot) * up / top;
            return beside(col * half, row * half, up);
        };
        b.shape(COLOURS.shadow, beside(-0.5, -0.5), beside(0.66, -0.5), beside(0.66, 0.62), beside(-0.5, 0.62));
        paintBlock(b, [-0.52, 0.52], [-0.52, 0.52], [-1, 7], [COLOURS.concrete, COLOURS.brick, COLOURS.brickDark]);
        for (const n of [-0.3, 0, 0.3]) {
            b.line(COLOURS.brickEdge, 1, beside(n, 0.52, 0), beside(n, 0.52, 6));
            b.line(COLOURS.brickEdge, 1, beside(0.52, n, 0), beside(0.52, n, 6));
        }
        const legs = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
        const levels = [7, 38, 66, 90, 110, top];
        const side = (one, other, colour, thick) => levels.slice(1).forEach((up, n) => {
            b.line(colour, thick, at(...one, levels[n]), at(...other, up));
            b.line(colour, thick, at(...other, levels[n]), at(...one, up));
            b.line(colour, thick, at(...one, up), at(...other, up));
        });
        side(legs[0], legs[1], COLOURS.metalDark, 1.3);
        side(legs[0], legs[2], COLOURS.metalDark, 1.3);
        b.line(COLOURS.metalDark, 3, at(...legs[0], 7), at(...legs[0], top));
        side(legs[2], legs[3], COLOURS.metal, 1.6);
        side(legs[1], legs[3], COLOURS.metalDark, 1.6);
        for (const leg of legs.slice(1)) {
            b.line(COLOURS.metalDark, 4, at(...leg, 7), at(...leg, top));
            b.line(COLOURS.metal, 1.8, [at(...leg, 7)[0] - 0.9, at(...leg, 7)[1]], [at(...leg, top)[0] - 0.9, at(...leg, top)[1]]);
        }
        paintBlock(b, [0.06, 0.36], [0.3, 0.46], [7, 27], [COLOURS.woodLight, COLOURS.wood, COLOURS.woodDark]); // the box, with a sign on it
        const [signX, signY] = beside(0.21, 0.46, 17);
        paintBolt(b, signX, signY, 0.62);
        // The head, and the tail that turns it to the wind
        b.line(COLOURS.metalDark, 3.4, [0, -hub], [26, -hub - 13]);
        b.shape(COLOURS.barn, [22, -hub - 9], [44, -hub - 28], [46, -hub - 13], [30, -hub - 6]);
        b.shape(COLOURS.barnTrim, [29, -hub - 15], [34, -hub - 19.5], [38, -hub - 9.5], [33, -hub - 7.5]);
        b.box(COLOURS.metalDark, -8, -hub - 7, 17, 14, 5);
        b.box(COLOURS.metal, -8, -hub - 7, 15, 10, 5);
    }

    /** Its three blades, turned that far: painted wood with red ends, on the side to the front as the mill's sails. size: of what's drawn, for a smaller one. */
    function paintBlades(p, turn) {
        const at = (angle, out, aside) => {
            const [along, up] = [Math.cos(angle) * out - Math.sin(angle) * aside, Math.sin(angle) * out + Math.cos(angle) * aside];
            return [-9 - along * 0.8, 4 + along * 0.4 - up * 0.92 - TURBINE.hub];
        };
        for (let n = 0; n < 3; n++) {
            const angle = turn + n * Math.PI * 2 / 3;
            const long = TURBINE.blade;
            p.shape(COLOURS.androidShade, at(angle, 3, -2.4), at(angle, 14, -5.4), at(angle, long, -2), at(angle, long, 2), at(angle, 3, 2.4));
            p.shape(COLOURS.android, at(angle, 3, 0), at(angle, 14, -4.4), at(angle, long, -1), at(angle, long, 2), at(angle, 3, 2.4));
            p.shape(COLOURS.band, at(angle, long - 11, -2.8), at(angle, long, -2), at(angle, long, 2), at(angle, long - 11, 2.1));
        }
        const [x, y] = at(0, 0, 0);
        p.blob(x, y, 5.6, 6, COLOURS.cabDark);
        p.blob(x - 0.8, y - 0.8, 4.2, 4.6, COLOURS.light);
    }

    /** The yellow sign with a bolt of lightning, around a point. */
    function paintBolt(b, x, y, size = 1) {
        const at = (dx, dy) => [x + dx * size, y + dy * size];
        b.shape(COLOURS.visor, at(0, -10.5), at(10.5, 8.5), at(-10.5, 8.5));
        b.shape(COLOURS.golden, at(0, -8), at(8.4, 7.2), at(-8.4, 7.2));
        b.shape(COLOURS.visor, at(1.4, -4.6), at(-3.2, 2), at(-0.4, 2), at(-1.4, 6.2), at(3.4, 0.2), at(0.6, 0.2));
    }

    /** The circle on a charging station's deck, that many tiles from the middle to its edge. */
    const dockRing = (part) => [0, -DOCK.high, part * TILE_W * Math.SQRT1_2, part * TILE_H * Math.SQRT1_2];

    /** Where the window in the cabinet of a charging station starts and ends, up from the ground. */
    const dockGlass = (id) => [DOCK.tall[id] - 17.5, DOCK.tall[id] - 4.7];

    /**
     * The deck of a charging station around 0, 0, with a steel plate the drones land on. The slow one is made of wood, and the fast one of
     * concrete. The rest of it is in paintCabinet(), as a drone's light and shadow on the plate go under its cable.
     */
    function paintDeck(ctx, id) {
        const b = pen(ctx);
        const at = beside;
        const { half, high } = DOCK;
        b.shape(COLOURS.shadow, at(-half, -half, -3), at(half + 0.1, -half, -3), at(half + 0.1, half + 0.1, -3), at(-half, half + 0.1, -3));
        if (id === 'fastCharger') {
            paintBlock(b, [-half, half], [-half, half], [-2, high], [COLOURS.concrete, COLOURS.concreteEdge, COLOURS.roof]);
            for (const [col, row] of [[-1, 1], [1, 1], [1, -1]]) { // its painted corners
                const [x, y] = [col * (half - 0.03), row * (half - 0.03)];
                b.shape(COLOURS.light, at(x, y, high), at(x - col * 0.17, y, high), at(x, y - row * 0.17, high));
            }
        } else {
            paintBlock(b, [-half, half], [-half, half], [-2, high], [COLOURS.woodLight, COLOURS.wood, COLOURS.woodDark]);
            for (let n = 1; n < 5; n++) b.line(COLOURS.wood, 1.1, at(-half, -half + n * half * 0.4, high), at(half, -half + n * half * 0.4, high)); // its planks
            b.line(COLOURS.woodDark, 1.1, at(-half, half, 2), at(half, half, 2));
        }
        const [x, y, wide, long] = dockRing(DOCK.plate);
        b.blob(x, y + 1, wide + 1.5, long + 1, COLOURS.roof);
        b.blob(x, y, wide, long, COLOURS.metal);
        b.blob(...dockRing(DOCK.plate * 0.74), COLOURS.metalDark);
        b.blob(...dockRing(DOCK.plate * 0.6), COLOURS.metal);
        b.shape(COLOURS.visor, ...[[0.02, -0.1], [-0.07, 0.03], [-0.005, 0.03], [-0.02, 0.1], [0.07, -0.03], [0.005, -0.03]].map(([col, row]) => at(col + row / 2, row - col / 2, high))); // a bolt painted on it
    }

    /**
     * The cabinet with the power at the back of a charging station's deck, so it can be seen over a drone, and its cable down to the plate. The slow one has a
     * small steel roof, and the fast one is orange, with insulators on it as the power house has.
     */
    function paintCabinet(ctx, id) {
        const b = pen(ctx);
        const at = beside;
        const isFast = id === 'fastCharger';
        const { high, cols: [left, right], rows: [back, front] } = DOCK;
        const tall = DOCK.tall[id];
        const [face, side, trim] = isFast ? [COLOURS.light, COLOURS.cabDark, COLOURS.barnTrim] : [COLOURS.barnTrim, COLOURS.barnTrimDark, COLOURS.roof];
        paintBlock(b, [left - 0.02, right + 0.02], [back - 0.02, front + 0.02], [high, high + 3], [COLOURS.metalDark, COLOURS.metalDark, COLOURS.roof]);
        paintBlock(b, [left, right], [back, front], [high + 3, tall], [COLOURS.roofTop, face, side]);
        const [from, to] = DOCK.glass;
        const [low, top] = dockGlass(id);
        b.shape(trim, at(from - 0.025, front, low - 1.5), at(to + 0.025, front, low - 1.5), at(to + 0.025, front, top + 1.5), at(from - 0.025, front, top + 1.5));
        b.shape(COLOURS.visor, at(from, front, low), at(to, front, low), at(to, front, top), at(from, front, top));
        const [signX, signY] = at((from + to) / 2, front, (low + top) / 2);
        const bolt = (aside) => b.shape(COLOURS.golden, ...[[1.1, -5.6], [-2.9, 0.5], [-0.4, 0.6], [-1.1, 5.4], [2.9, -0.7], [0.5, -0.8]].map(([dx, dy]) => [signX + aside + dx * (isFast ? 0.8 : 1), signY + aside / 2 + dy * (isFast ? 0.85 : 1)]));
        for (const aside of isFast ? [-2.6, 2.6] : [0]) bolt(aside);
        const plug = at(right, (back + front) / 2, high + 8);
        b.bend(COLOURS.visor, 2, plug, at(right + 0.13, -0.02, high - 6), at(DOCK.plate * 0.9, 0, high));
        b.blob(...plug, 2, 2.4, COLOURS.brass);

        if (isFast) {
            paintBlock(b, [left - 0.03, right + 0.03], [back - 0.03, front + 0.03], [tall, tall + 2.5], [COLOURS.roofTop, COLOURS.roofLight, COLOURS.roof]);
            for (const col of [left + 0.09, right - 0.09]) {
                const [topX, topY] = at(col, (back + front) / 2, tall + 2.5);
                for (const [up, size] of [[0, 3], [2.6, 2.5]]) {
                    b.blob(topX, topY - up, size, size * 0.6, COLOURS.plasterEdge);
                    b.blob(topX, topY - up - 1.1, size, size * 0.6, COLOURS.ceramic);
                }
                b.blob(topX, topY - 5.2, 1.6, 1.6, COLOURS.brass);
            }
            return;
        }
        const slope = (row) => tall + (front - row) / (front - back) * 6; // its roof slopes down to the front
        const out = 0.05;
        const edge = (row, down) => [at(left - out, row, slope(row) - down), at(right + out, row, slope(row) - down)];
        const [behind, ahead] = [back - out, front + out];
        b.shape(side, at(right, back, tall - 1), at(right, front, tall - 1), at(right, front, slope(front)), at(right, back, slope(back)));
        b.shape(COLOURS.roof, edge(behind, -2.4)[1], edge(ahead, -2.4)[1], edge(ahead, 0)[1], edge(behind, 0)[1]);
        b.shape(COLOURS.metalDark, ...edge(ahead, -2.4), ...edge(ahead, 0).reverse());
        b.shape(COLOURS.roofTop, ...edge(behind, -2.4), ...edge(ahead, -2.4).reverse());
        for (const part of [0.25, 0.5, 0.75]) {
            const col = left + (right - left) * part;
            b.line(COLOURS.roof, 0.9, at(col, behind, slope(behind) + 2.4), at(col, ahead, slope(ahead) + 2.4));
        }
    }

    /** Half the power house's width along the fence at that level, in tiles. It grows to the right, away from the lab. */
    const powerWide = (level) => POWER_HOUSE.half[0] + POWER_HOUSE.grows * level;

    /** The windows in its front, each with a stack of batteries behind it, by the column they start at. */
    const powerWindows = (level) => Array.from({ length: level + 1 }, (_, n) => -powerWide(level) + 0.12 + n * 0.26);

    /** The power house around 0, 0, its middle: brick with a steel roof, high windows with the batteries behind them, a green double door, and the wires in on insulators under the gutter. */
    function paintPowerHouse(ctx, level) {
        const b = pen(ctx);
        ctx.lineJoin = 'round';
        const at = beside;
        const [wide, long] = [powerWide(level), POWER_HOUSE.half[1]];
        const { high, roof } = POWER_HOUSE;
        b.shape(COLOURS.shadow, at(-wide, -long, -3), at(wide + 0.18, -long, -3), at(wide + 0.18, long + 0.18, -3), at(-wide, long + 0.18, -3));
        paintBlock(b, [-wide - 0.05, wide + 0.05], [-long - 0.05, long + 0.05], [-2, 5], [COLOURS.concrete, COLOURS.concreteEdge, COLOURS.concreteEdge]);
        // The front along the fence, and its end with the gable to the right
        b.shape(COLOURS.brick, at(-wide, long, 5), at(wide, long, 5), at(wide, long, high), at(-wide, long, high));
        b.shape(COLOURS.brickDark, at(wide, -long, 5), at(wide, long, 5), at(wide, long, high), at(wide, 0, high + roof), at(wide, -long, high));
        for (let up = 11; up < high; up += 6) {
            b.line(COLOURS.brickEdge, 0.9, at(-wide, long, up), at(wide, long, up), at(wide, -long, up));
            for (let along = up % 12 === 11 ? 0.1 : 0.24; along < wide * 2; along += 0.28) b.line(COLOURS.brickEdge, 0.9, at(-wide + along, long, up), at(-wide + along, long, up - 6));
            for (const along of [-0.42, -0.14, 0.14, 0.42]) b.line(COLOURS.brickEdge, 0.9, at(wide, along + (up % 12 === 11 ? 0.1 : 0), up), at(wide, along + (up % 12 === 11 ? 0.1 : 0), up - 6));
        }
        // The windows: tall ones in steel, dark until the batteries behind them are lit (drawPowerHouse())
        for (const from of powerWindows(level)) {
            b.shape(COLOURS.plaster, at(from - 0.03, long, 9), at(from + 0.21, long, 9), at(from + 0.21, long, 40), at(from - 0.03, long, 40));
            b.shape(COLOURS.visor, at(from, long, 11), at(from + 0.18, long, 11), at(from + 0.18, long, 38), at(from, long, 38));
        }
        // The door, and the sign over it
        const [doorFrom, doorTo] = [wide - 0.52, wide - 0.1];
        b.shape(COLOURS.concrete, at(doorFrom - 0.04, long + 0.14), at(doorTo + 0.04, long + 0.14), at(doorTo + 0.04, long), at(doorFrom - 0.04, long));
        b.shape(COLOURS.plaster, at(doorFrom - 0.04, long, 0), at(doorTo + 0.04, long, 0), at(doorTo + 0.04, long, 33), at(doorFrom - 0.04, long, 33));
        b.shape(COLOURS.doorGreen, at(doorFrom, long, 0), at(doorTo, long, 0), at(doorTo, long, 30.5), at(doorFrom, long, 30.5));
        const half = (doorFrom + doorTo) / 2;
        b.line(COLOURS.visor, 1.2, at(half, long, 0), at(half, long, 30.5));
        for (const up of [6, 17]) for (const [from, to] of [[doorFrom + 0.04, half - 0.04], [half + 0.04, doorTo - 0.04]]) b.line(COLOURS.metalDark, 1.2, at(from, long, up), at(to, long, up), at(to, long, up + 8), at(from, long, up + 8), at(from, long, up));
        paintBolt(b, ...at(wide, 0.02, 28), 1.1);
        // The insulators on the gable, where the wires from the farm come in through its pole
        const [poleX, poleY] = at(wide + 0.1, long + 0.3);
        b.blob(poleX, poleY, 6, 3, COLOURS.shadow);
        b.line(COLOURS.woodDark, 5, [poleX, poleY], [poleX, poleY - 78]);
        b.line(COLOURS.woodLight, 2, [poleX - 1, poleY], [poleX - 1, poleY - 78]);
        b.line(COLOURS.woodDark, 4, [poleX - 12, poleY - 66], [poleX + 12, poleY - 78]);
        for (const side of [-1, 0, 1]) {
            const [topX, topY] = [poleX + side * 10, poleY - 76 - side * 5];
            const wall = at(wide, -0.3 + (side + 1) * 0.14, high - 4);
            b.bend(COLOURS.visor, 1.1, [topX, topY - 1], [(topX + wall[0]) / 2, Math.max(topY, wall[1]) + 6], wall);
            for (const [x, y] of [[topX, topY], wall]) {
                b.blob(x, y + 1.6, 2.8, 1.8, COLOURS.plasterEdge);
                b.blob(x, y, 2.4, 2, COLOURS.ceramic);
            }
        }
        // The roof: steel sheets, with two cowls that let the warm air out
        const [out, over] = [long + 0.12, wide + 0.1];
        b.shape(COLOURS.roof, at(-over, -out, high - 4), at(over, -out, high - 4), at(over, 0, high + roof + 2), at(-over, 0, high + roof + 2));
        b.shape(COLOURS.roofLight, at(-over, out, high - 4), at(over, out, high - 4), at(over, 0, high + roof + 2), at(-over, 0, high + roof + 2));
        for (let along = -over + 0.16; along < over; along += 0.16) b.line(COLOURS.roof, 1.1, at(along, out, high - 4), at(along, 0, high + roof + 2));
        b.line(COLOURS.roofTop, 3, at(-over, 0, high + roof + 3), at(over, 0, high + roof + 3));
        b.line(COLOURS.metalDark, 2.4, at(-over, out, high - 5), at(over, out, high - 5));
        for (const along of level > 1 ? [-wide * 0.5, wide * 0.4] : [0]) {
            const [x, y] = at(along, 0, high + roof);
            b.box(COLOURS.metalDark, x - 5, y - 13, 10, 15, 1.5);
            b.box(COLOURS.metal, x - 5, y - 13, 6, 14, 1.5);
            b.blob(x, y - 14, 9, 4, COLOURS.roof);
            b.blob(x, y - 16, 7.6, 3.4, COLOURS.roofTop);
        }
    }

    /** How high up a greenhouse's roof is over a point that many tiles from its ridge: steep from its edge to where it bends. half: half as wide as it is. */
    const roofUp = (aside, half) => {
        const { wall, roof, knee, part } = HOUSE;
        const out = Math.min(half, Math.abs(aside));
        return wall + roof * (out < knee ? 1 - (1 - part) * out / knee : part * (half - out) / (half - knee));
    };

    /** A painted beam from one point to another: a dark edge under it, its side in the shade and the light on it. isFar: one at the back, which is thinner and has no light. */
    function paintBeam(b, wide, from, to, isFar = false) {
        const lower = ([x, y]) => [x + 0.5, y + 0.9];
        b.line(COLOURS.woodDark, wide + 1.6, lower(from), lower(to));
        b.line(COLOURS.barnTrimDark, wide, from, to);
        if (!isFar) b.line(COLOURS.barnTrim, wide * 0.62, [from[0] - wide * 0.14, from[1] - wide * 0.16], [to[0] - wide * 0.14, to[1] - wide * 0.16]);
    }

    /** The sky in a pane of glass: a wide stripe and a thin one, across it all the way from its bottom to its top. at(along, up), both from 0 to 1. */
    function paintShine(b, at) {
        b.shape(COLOURS.glassShine, at(0.14, 0), at(0.32, 0), at(0.66, 1), at(0.48, 1));
        b.shape(COLOURS.glassShine, at(0.42, 0), at(0.48, 0), at(0.82, 1), at(0.76, 1));
    }

    /** A greenhouse's brick foot under one tile's wall, from one point on the ground to another, with the sill the timber stands on. */
    function paintBricks(b, [fromX, fromY], [toX, toY], colour) {
        const { foot } = HOUSE;
        const on = (along, up) => [fromX + (toX - fromX) * along, fromY + (toY - fromY) * along - up];
        b.shape(colour, on(0, 0), on(1, 0), on(1, foot), on(0, foot));
        const course = (foot - 2) / 2;
        b.line(COLOURS.brickEdge, 0.9, on(0, course), on(1, course));
        for (let n = 0; n < 4; n++) {
            b.line(COLOURS.brickEdge, 0.9, on(n / 4 + 0.06, 0), on(n / 4 + 0.06, course));
            b.line(COLOURS.brickEdge, 0.9, on(n / 4 + 0.185, course), on(n / 4 + 0.185, course * 2));
        }
        b.line(COLOURS.concreteEdge, 3.4, on(0, foot - 0.6), on(1, foot - 0.6)); // the sill the timber stands on
        b.line(COLOURS.concrete, 2.2, on(0, foot), on(1, foot));
    }

    /**
     * One part of a greenhouse, around the middle of the tile it's over: the barn's little sister in glass, with its bent roof and cream timber on a brick
     * foot. The house stands over size x size tiles, with its ridge along the rows, so its gables are to the back and to the front, where the door is.
     * part: 'back' or 'left' for its walls there, 'roof', 'front' or 'right', and 'footBack', 'footLeft', 'footFront' or 'footRight' for the bricks under those walls.
     * col, row: which of its tiles. light: 'lit', 'dark' without power, or 'ghost' for one that isn't there yet, which looks as a lit one.
     */
    function paintGlass(ctx, part, col, row, size, light) {
        const b = pen(ctx);
        ctx.lineJoin = 'round';
        const { inside, foot, wall } = HOUSE;
        const last = size - 1;
        const edge = (n, from) => (from < 0 ? (n === 0 ? -0.5 + inside : -0.5) : (n === last ? 0.5 - inside : 0.5));
        const [left, right, back, front] = [edge(col, -1), edge(col, 1), edge(row, -1), edge(row, 1)];
        const half = size / 2 - inside;
        const upAt = (c) => roofUp(col - last / 2 + c, half);
        const pane = (colour) => (light === 'dark' ? COLOURS.glassDark : colour);
        const shine = (at) => paintShine(b, at);
        const bricks = (from, to, colour) => paintBricks(b, from, to, colour);
        if (part === 'footFront') return bricks(beside(left, front), beside(right, front), COLOURS.brick);
        if (part === 'footRight') return bricks(beside(right, back), beside(right, front), COLOURS.brickDark);
        if (part === 'footBack') return bricks(beside(left, back), beside(right, back), COLOURS.brickDark);
        if (part === 'footLeft') return bricks(beside(left, back), beside(left, front), COLOURS.brickDark);

        if (part === 'roof') {
            const at = (c, r, up = 0) => beside(c, r, upAt(c) + up);
            const isRight = col > last / 2;
            const isEdge = col === 0 || col === last;
            const [from, to] = [row === 0 ? back - 0.05 : back, row === last ? front + 0.05 : front];
            const [high, low] = isRight ? [left, right] : [right, left]; // its upper and its lower side
            const on = (along, down) => at(high + (low - high) * down, from + (to - from) * along);
            const hasVent = isRight && isEdge && row > 0 && row < last;
            if (!hasVent) b.shape(pane(isRight ? COLOURS.glassTop : COLOURS.glass), on(0, 0), on(1, 0), on(1, 1), on(0, 1));
            if (isRight && !hasVent && (row + col) % 2) shine((along, up) => on(1 - along, 1 - up));
            if (!hasVent) b.line(COLOURS.glassBar, 1.4, on(0.5, 0), on(0.5, 1));
            if (row > 0) paintBeam(b, 2.6, on(0, 0), on(0, 1));
            if (hasVent) { // the whole pane is a window, hinged where the roof bends and open a little: with more, or a smaller one, it no longer looks like a part of the roof
                const [far, near] = [0.05, 0.95];
                const flap = (along, down) => at(high + (low - high) * down * 0.97, from + (to - from) * along, 1 + down * 8);
                for (const along of [0.2, 0.8]) b.line(COLOURS.metalDark, 1.6, on(along, 0.97), flap(along, 1)); // what holds it open
                b.shape(pane(COLOURS.glassTop), flap(far, 0), flap(near, 0), flap(near, 1), flap(far, 1));
                shine((along, up) => flap(near - along * (near - far), 1 - up));
                b.line(COLOURS.glassBar, 1.4, flap(0.5, 0), flap(0.5, 1));
                for (const [one, other] of [[flap(far, 0), flap(far, 1)], [flap(near, 0), flap(near, 1)], [flap(far, 1), flap(near, 1)]]) paintBeam(b, 2.4, one, other);
            }
            if (isEdge) paintBeam(b, 4, on(0, 1), on(1, 1)); // the gutter
            else paintBeam(b, 3, on(0, 1), on(1, 1)); // where it bends
            if (row === 0) paintBeam(b, 3.6, on(0, 0), on(0, 1), true);
            if (row === last) paintBeam(b, 5, on(1, 0), on(1, 1)); // the boards on the front gable
            if (col !== last / 2 + 0.5) return;
            b.line(COLOURS.barnLine, 7, at(left, from, -0.5), at(left, to, -0.5)); // and the ridge, in the barn's red
            b.line(COLOURS.barn, 5, at(left, from, 1), at(left, to, 1));
            b.line(COLOURS.barnLight, 1.6, at(left, from, 2.4), at(left, to, 2.4));
            if (row !== last) return;
            const [x, y] = at(left, to);
            b.line(COLOURS.barnLine, 4, [x, y + 5], [x, y - 9]);
            b.blob(x, y - 11, 3.8, 3.8, COLOURS.barnLine);
            b.blob(x - 0.4, y - 11.5, 2.9, 2.9, COLOURS.barnLight);
            return;
        }

        if (part === 'front' || part === 'back') {
            const isBack = part === 'back';
            const at = (c, up) => beside(c, isBack ? back : front, up);
            b.shape(pane(isBack ? COLOURS.glass : COLOURS.glassTop), at(left, foot), at(right, foot), at(right, upAt(right)), at(left, upAt(left)));
            if (!isBack && (col === 0 || col === last)) shine((along, up) => at(left + (right - left) * along, foot + (wall - foot) * up));
            const thick = isBack ? 2.4 : 3.4;
            if (!isBack) b.line(COLOURS.glassBar, 1.6, at(0, foot + 1), at(0, upAt(0)));
            if (col > 0) paintBeam(b, thick, at(left, foot + 1), at(left, upAt(left)), isBack);
            paintBeam(b, thick, at(left, wall), at(right, wall), isBack);
            paintBeam(b, isBack ? 3.4 : 4, at(left, upAt(left)), at(right, upAt(right)), isBack);
            if (col === 0) paintBeam(b, 5, at(left, foot + 1), at(left, wall), isBack);
            if (col === last) paintBeam(b, 5, at(right, foot + 1), at(right, wall), isBack);
            return;
        }

        const isFar = part === 'left';
        const at = (r, up) => beside(isFar ? left : right, r, up);
        b.shape(pane(COLOURS.glass), at(back, foot), at(front, foot), at(front, wall), at(back, wall));
        if (!isFar && row % 2) shine((along, up) => at(front + (back - front) * along, foot + (wall - foot) * up));
        if (!isFar) b.line(COLOURS.glassBar, 1.6, at(0, foot + 1), at(0, wall));
        if (row > 0) paintBeam(b, isFar ? 2.4 : 3.4, at(back, foot + 1), at(back, wall), isFar);
        paintBeam(b, isFar ? 3.4 : 4, at(back, wall), at(front, wall), isFar);
        if (row === last) paintBeam(b, 5, at(front, foot + 1), at(front, wall));
    }

    // ----- A custom greenhouse, which has whatever shape the player drew. Its roof slopes up from every wall and bends a tile in, as a normal one's
    // does, but from two tiles in it's flat. So any shape gets a roof that fits it: an L has its valley, and a circle gets a dome.
    // Where there's only one tile between two walls, it has a little pyramid of glass over it instead

    const looks = new WeakMap(); // a shape => lookOf() it
    const BENDS = [0, HOUSE.part, 1]; // how much of the roof's height it has at a corner of a tile that's no, one, and two or more tiles from the outside
    const levelUp = (level) => HOUSE.wall + HOUSE.roof * BENDS[level];
    const PEAK = 16; // how many pixels high the little pyramids are
    const LAMP_GAP = 3; // how many tiles its lamps are from each other
    // A tile's sides, to the back, right, front and left: the way to the tile there, and the corners at its ends (corners: back left, back right, front right, front left)
    const SIDES = [[0, -1, 0, 1], [1, 0, 1, 2], [0, 1, 3, 2], [-1, 0, 0, 3]];

    /**
     * Everything needed to draw a custom greenhouse with that shape (see "Greenhouses" in farmRules.js), found once for each shape. All columns and
     * rows are from its first tile.
     * tileAt(c, r): undefined outside it, or {c, r, corners: [level, col, row] of its four corners (level: see BENDS, col and row: from the tile's middle),
     *   walls: for each of SIDES null, or whether the wall there turns at its first and its second end, edges: what the roof has along its back and
     *   its left side (see edgeOf()), door: 'left' or 'middle' when that's where the door is, lamp: how high up the roof is over the lamp there, or 0,
     *   vent: whether there's a window in its roof, name: the same for all tiles that look the same}
     * inOrder: all of them from the back to the front. lamps: where they hang, [column, row]. door: where the middle of it is. front: its corner that's furthest down.
     * ground, outline: Path2Ds from the middle of the first tile, of what it covers and its edge. glass(): the same of its [roof, walls in front], over
     *   the ground. They take a while for a big one, so they're only made when they're needed. fields: the lamps whose light is drawn on the field around it
     */
    function lookOf(shape) {
        if (looks.has(shape)) return looks.get(shape);
        const keyOf = (c, r) => (r + 4) * 1000 + c + 500;
        const tiles = new Map();
        shape.forEach((pieces, r) => pieces.forEach(([from, count]) => { for (let c = from; c < from + count; c++) tiles.set(keyOf(c, r), { c, r }); }));
        const tileAt = (c, r) => tiles.get(keyOf(c, r));
        const has = (c, r) => tiles.has(keyOf(c, r));

        const levels = new Map();
        /** How many tiles the back left corner of that tile is from the outside, up to 2. */
        function levelAt(c, r) {
            const key = keyOf(c, r);
            if (!levels.has(key)) {
                const isFull = (far) => { for (let y = r - far; y < r + far; y++) for (let x = c - far; x < c + far; x++) if (!has(x, y)) return false; return true; };
                levels.set(key, !isFull(1) ? 0 : !isFull(2) ? 1 : 2);
            }
            return levels.get(key);
        }
        const levelsOf = (c, r) => [levelAt(c, r), levelAt(c + 1, r), levelAt(c + 1, r + 1), levelAt(c, r + 1)];

        /** What's on the roof between two tiles, from one corner to another: 'slope' up it, 'bend', 'top' where it's highest, or 'flat'. */
        function edgeOf([level, other], one, two) {
            if (level !== other) return 'slope';
            const beside = [...levelsOf(...one), ...levelsOf(...two)];
            if (level === 0 || Math.max(...beside) > level) return 'bend';
            return Math.min(...beside) === level ? 'flat' : 'top';
        }

        /** Where a corner of a tile is. right, down: -1 or 1. The walls are a bit inside the tiles, also around a corner that goes in. */
        function cornerAt(c, r, right, down) {
            const [aside, ahead, across] = [has(c + right, r), has(c, r + down), has(c + right, r + down)];
            const col = !aside ? 1 : ahead ? (across ? 0 : 1) : across ? -1 : 0;
            const row = !ahead ? 1 : aside ? (across ? 0 : 1) : across ? -1 : 0;
            return [levelAt(c + (right + 1) / 2, r + (down + 1) / 2), right * (0.5 - HOUSE.inside * col), down * (0.5 - HOUSE.inside * row)];
        }

        // The door is in the middle of a long piece of the front, as far to the front as there is one
        let [long, door] = [0, null];
        shape.forEach((pieces, r) => pieces.forEach(([from, count]) => {
            let run = 0;
            for (let c = from; c <= from + count; c++) {
                if (c < from + count && !has(c, r + 1)) {
                    run++;
                    continue;
                }
                if (run > 0 && run >= Math.min(long, 4)) [long, door] = [run, [c - run / 2 - 0.5, r]];
                run = 0;
            }
        }));

        for (const tile of tiles.values()) {
            const { c, r } = tile;
            tile.corners = [cornerAt(c, r, -1, -1), cornerAt(c, r, 1, -1), cornerAt(c, r, 1, 1), cornerAt(c, r, -1, 1)];
            tile.walls = SIDES.map(([right, down]) => {
                if (has(c + right, r + down)) return null;
                const goesOn = (way) => { const [aside, ahead] = [Math.abs(down) * way, Math.abs(right) * way]; return has(c + aside, r + ahead) && !has(c + aside + right, r + ahead + down); };
                return [!goesOn(-1), !goesOn(1)];
            });
            tile.edges = [[0, 1], [0, 3]].map((ends, n) => (tile.walls[n * 3] ? '' : edgeOf(ends.map((end) => tile.corners[end][0]), [c, r], n ? [c - 1, r] : [c, r - 1])));
            tile.door = !door || r !== door[1] || Math.ceil(door[0]) !== c ? '' : c === door[0] ? 'middle' : 'left';
            tile.lamp = 0;
            tile.vent = tile.corners.every(([level]) => level === 2) && c % 3 === 0 && r % 4 === 2;
        }
        // A lamp wherever there's none near yet, and the ones under the highest part of the roof first
        const lamps = [];
        const highest = ({ corners }) => corners.reduce((sum, [level]) => sum + level, 0);
        const near = new Set();
        const byHeight = [[], [], [], [], [], [], [], [], []];
        for (const tile of tiles.values()) byHeight[highest(tile)].push(tile);
        for (const tile of byHeight.reverse().flat()) {
            if (near.has(keyOf(tile.c, tile.r))) continue;
            lamps.push([tile.c, tile.r]);
            tile.lamp = highest(tile) === 0 ? HOUSE.wall + PEAK : tile.corners.reduce((sum, [level]) => sum + levelUp(level), 0) / 4;
            for (let y = 1 - LAMP_GAP; y < LAMP_GAP; y++) for (let x = 1 - LAMP_GAP; x < LAMP_GAP; x++) near.add(keyOf(tile.c + x, tile.r + y));
        }
        for (const tile of tiles.values()) {
            const { c, r, corners, walls, edges, door: isDoor, vent } = tile;
            tile.name = [corners.flat().map((one) => Math.round(one * 100)), walls.map((wall) => (wall ? wall.map(Number).join('') : '-')), edges, isDoor, vent, (c + r) & 1].join(' ');
        }

        const [ground, outline] = [new Path2D(), new Path2D()];
        /** Adds that to a path, always the same way around, so what's over something else in it isn't cut out of it. */
        const add = (path, ...points) => {
            const turn = points.reduce((sum, [x, y], n) => { const [nextX, nextY] = points[(n + 1) % points.length]; return sum + x * nextY - nextX * y; }, 0);
            (turn < 0 ? points.reverse() : points).forEach((point, n) => (n ? path.lineTo(...point) : path.moveTo(...point)));
            path.closePath();
        };
        shape.forEach((pieces, r) => pieces.forEach(([from, count]) => add(ground, ...[[from, r], [from + count, r], [from + count, r + 1], [from, r + 1]].map(([c, y]) => beside(c - 0.5, y - 0.5)))));
        let front = [-Infinity, 0];
        const inOrder = [...tiles.values()].sort((one, other) => one.c + one.r - other.c - other.r || one.c - other.c);
        for (const { c, r, walls: sides } of inOrder) {
            sides.forEach((side, n) => {
                if (!side) return;
                const [right, down] = SIDES[n];
                const [aside, ahead] = [Math.abs(down) / 2, Math.abs(right) / 2];
                outline.moveTo(...beside(c + right / 2 - aside, r + down / 2 - ahead));
                outline.lineTo(...beside(c + right / 2 + aside, r + down / 2 + ahead));
            });
            if (c + r + 1 > front[0] + front[1]) front = [c + 0.5, r + 0.5];
        }
        let made = null;
        const glass = () => {
            if (made) return made;
            made = [new Path2D(), new Path2D()];
            for (const { c, r, corners, walls } of inOrder) {
                const at = ([level, col, row], up = levelUp(level)) => beside(c + col, r + row, up);
                for (const part of roofParts(corners)) add(made[0], ...part.map((corner) => at(corner)));
                for (const n of [1, 2]) {
                    if (!walls[n]) continue;
                    const [from, to] = SIDES[n].slice(2).map((end) => corners[end]);
                    add(made[1], at(from, HOUSE.foot), at(to, HOUSE.foot), at(to), at(from));
                }
            }
            return made;
        };
        const fields = lamps.reduce((all, lamp) => (all.some((one) => Math.max(Math.abs(one[0] - lamp[0]), Math.abs(one[1] - lamp[1])) < 2 * LAMP_GAP) ? all : [...all, lamp]), []);
        const look = { tileAt, inOrder, lamps, fields, door, front, ground, outline, glass };
        looks.set(shape, look);
        return look;
    }

    /** The two triangles the roof over a tile is folded into, by its corners: along the line where it's a ridge or a valley. */
    function roofParts([one, two, three, four]) {
        return two[0] === four[0] ? [[one, two, three], [one, three, four]] : [[two, three, four], [two, four, one]];
    }

    /**
     * One part of a custom greenhouse, around the middle of the tile it's over, in the same glass, timber and brick as a normal one (paintGlass()).
     * part: 'back' or 'left' for its wall there and 'footBack' or 'footLeft' for the bricks under it, 'foot' for the bricks in front of it, and 'over' for its roof and the walls in front. tile: from lookOf(). light: as in paintGlass().
     */
    function paintShape(ctx, part, { c, r, corners, walls, edges, door, vent }, light) {
        const b = pen(ctx);
        ctx.lineJoin = 'round';
        const { foot, wall } = HOUSE;
        const pane = (colour) => (light === 'dark' ? COLOURS.glassDark : colour);
        const at = ([level, col, row], up = levelUp(level)) => beside(col, row, up);
        const between = (one, other, along) => one.map((n, k) => n + (other[k] - n) * along);

        if (part === 'footBack' || part === 'footLeft') {
            const [, , from, to] = SIDES[part === 'footBack' ? 0 : 3];
            return paintBricks(b, at(corners[from], 0), at(corners[to], 0), COLOURS.brickDark);
        }
        if (part === 'foot') {
            if (walls[2]) paintBricks(b, at(corners[3], 0), at(corners[2], 0), COLOURS.brick);
            if (walls[1]) paintBricks(b, at(corners[1], 0), at(corners[2], 0), COLOURS.brickDark);
            return;
        }

        /** The wall along one of SIDES, with a post for each tile and a thick one where it turns. */
        const paintWall = (side) => {
            const [, , from, to] = SIDES[side];
            const isFar = side === 0 || side === 3;
            const on = (along, up) => { const [, col, row] = between(corners[from], corners[to], along); return beside(col, row, up); };
            b.shape(pane(side === 2 ? COLOURS.glassTop : COLOURS.glass), on(0, foot), on(1, foot), on(1, wall), on(0, wall));
            if (!isFar && !door && (c + r) & 1) paintShine(b, side === 2 ? (along, up) => on(along, foot + (wall - foot) * up) : (along, up) => on(1 - along, foot + (wall - foot) * up));
            if (!isFar && !(side === 2 && door === 'middle')) b.line(COLOURS.glassBar, 1.6, on(0.5, foot + 1), on(0.5, wall));
            const [turnsFrom, turnsTo] = walls[side];
            if (turnsFrom) paintBeam(b, isFar ? 3.4 : 5, on(0, foot + 1), on(0, wall), isFar);
            else if (!(side === 2 && door === 'left')) paintBeam(b, isFar ? 2.4 : 3.4, on(0, foot + 1), on(0, wall), isFar);
            if (turnsTo) paintBeam(b, isFar ? 3.4 : 5, on(1, foot + 1), on(1, wall), isFar);
            paintBeam(b, isFar ? 3.4 : 4, on(0, wall), on(1, wall), isFar);
        };
        if (part === 'back') return paintWall(0);
        if (part === 'left') return paintWall(3);

        // The roof: flat, or a slope to one side, or folded along a line from corner to corner. What slopes to the front and to the right has the most light on it
        const [one, two, three, four] = corners;
        const isFlat = corners.every(([level]) => level === one[0]);
        const isEven = one[0] + three[0] === two[0] + four[0];
        const colourOf = (toRight, toFront) => pane(toRight + toFront >= 0 ? COLOURS.glassTop : COLOURS.glass); // how much it falls each way
        if (isFlat && one[0] === 0) {
            const top = beside(0, 0, wall + PEAK);
            corners.forEach((corner, n) => b.shape(pane(n === 1 || n === 2 ? COLOURS.glassTop : COLOURS.glass), at(corner), at(corners[(n + 1) % 4]), top));
            for (const corner of corners) paintBeam(b, 2.2, at(corner), top);
            b.blob(top[0], top[1] - 1, 2.6, 2.6, COLOURS.barn);
        } else if (isEven) {
            if (!vent) {
                b.shape(colourOf(one[0] - two[0], one[0] - four[0]), ...corners.map((corner) => at(corner)));
                const isAcross = one[0] !== four[0]; // it slopes to the back or the front
                if ((c + r) & 1) paintShine(b, (along, up) => spotOn(corners, along, 1 - up));
                const ends = isAcross || isFlat ? [[0.5, 0], [0.5, 1]] : [[0, 0.5], [1, 0.5]];
                b.line(COLOURS.glassBar, 1.4, ...ends.map(([along, down]) => spotOn(corners, along, down)));
            }
        } else {
            for (const [first, second, third] of roofParts(corners)) {
                // which way that half falls, from the two of its sides that follow the grid
                const fall = [0, 0];
                for (const [from, to] of [[first, second], [second, third], [third, first]]) {
                    if (Math.abs(to[1] - from[1]) > 0.5 && Math.abs(to[2] - from[2]) < 0.5) fall[0] = (from[0] - to[0]) * Math.sign(to[1] - from[1]);
                    if (Math.abs(to[2] - from[2]) > 0.5 && Math.abs(to[1] - from[1]) < 0.5) fall[1] = (from[0] - to[0]) * Math.sign(to[2] - from[2]);
                }
                b.shape(colourOf(...fall), at(first), at(second), at(third));
            }
            const [from, to] = two[0] === four[0] ? [one, three] : [two, four];
            paintBeam(b, 3, at(from), at(to));
        }
        if (vent) { // a window that's open a little, hinged at the back
            const flap = (along, down) => { const [x, y] = spotOn(corners, along, down); return [x, y - 1 - down * 8]; };
            const [far, near] = [0.05, 0.95];
            for (const along of [0.2, 0.8]) b.line(COLOURS.metalDark, 1.6, spotOn(corners, along, 0.97), flap(along, 0.97));
            b.shape(pane(COLOURS.glassTop), flap(far, 0.03), flap(near, 0.03), flap(near, 0.97), flap(far, 0.97));
            paintShine(b, (along, up) => flap(far + along * (near - far), 0.97 - up * 0.94));
            b.line(COLOURS.glassBar, 1.4, flap(0.5, 0.03), flap(0.5, 0.97));
            for (const [from, to] of [[flap(far, 0.03), flap(far, 0.97)], [flap(near, 0.03), flap(near, 0.97)], [flap(far, 0.97), flap(near, 0.97)]]) paintBeam(b, 2.4, from, to);
        }
        // The timber between the tiles, and the barn's red where the roof is highest
        edges.forEach((edge, n) => {
            if (!edge) return;
            const [from, to] = [at(one), at(n ? four : two)];
            if (edge !== 'top') {
                paintBeam(b, { slope: 2.6, bend: 3, flat: 2 }[edge], from, to);
                return;
            }
            const over = ([x, y], up) => [x, y - up];
            b.line(COLOURS.barnLine, 6, over(from, -0.5), over(to, -0.5));
            b.line(COLOURS.barn, 4.2, over(from, 1), over(to, 1));
            b.line(COLOURS.barnLight, 1.4, over(from, 2.2), over(to, 2.2));
        });
        for (const side of [0, 3]) if (walls[side]) paintBeam(b, 3.6, at(corners[SIDES[side][2]]), at(corners[SIDES[side][3]]), true);
        for (const side of [1, 2]) if (walls[side]) paintWall(side);
    }

    /** The point on a flat or evenly sloping roof over a tile, by its corners: along from its left to its right side, down from its back to its front. */
    function spotOn([one, two, three, four], along, down) {
        const [back, front] = [[one, two], [four, three]].map(([left, right]) => [levelUp(left[0]), left[1], left[2]].map((n, k) => n + ([levelUp(right[0]), right[1], right[2]][k] - n) * along));
        const [up, col, row] = back.map((n, k) => n + (front[k] - n) * down);
        return beside(col, row, up);
    }

    /** How high up the roof over a tile of a custom one is at that point, in tiles from its middle (see roofParts()). */
    function shapeRoofUp({ corners }, col, row) {
        const [one, two, three, four] = corners.map(([level]) => levelUp(level));
        if (corners.every(([level]) => level === 0)) return HOUSE.wall + PEAK * (1 - 2 * Math.max(Math.abs(col), Math.abs(row))); // the little pyramid
        const [along, down] = [col + 0.5, row + 0.5];
        if (two === four) return along > down ? one + (two - one) * along + (three - two) * down : one + (four - one) * down + (three - four) * along;
        return along + down < 1 ? one + (two - one) * along + (four - one) * down : three + (four - three) * (1 - along) + (two - three) * (1 - down);
    }

    /** One of a greenhouse's hoses with its brass nozzle, under the point it hangs from. */
    function paintHose(ctx) {
        const b = pen(ctx);
        const end = HOSES.long;
        b.line(COLOURS.visor, 2.2, [0, 0], [0, end - 4]);
        b.line(COLOURS.metalDark, 0.8, [-0.5, 0], [-0.5, end - 4]);
        b.line(COLOURS.brassDark, 4, [0, end - 4], [0, end - 1]);
        b.line(COLOURS.brass, 2, [-0.6, end - 4], [-0.6, end - 1.4]);
    }

    const HOUSE_PLATE = 58; // how high up the middle of the plate with its number is

    /**
     * Its door in the middle of the front, which is on the left edge of its tile: two leaves in the barn's red with a low panel at the bottom and clear glass, as in the walls, over it.
     * Over it is the plate with its number and a lamp: green while it has power, red when there isn't enough.
     */
    function paintDoor(ctx, number, lamp) {
        const b = pen(ctx);
        ctx.lineJoin = 'round';
        const at = (c, up) => beside(-0.5 + c, 0.5 - HOUSE.inside, up);
        const box = (colour, [from, to], [low, high]) => b.shape(colour, at(from, low), at(to, low), at(to, high), at(from, high));
        b.shape(COLOURS.concrete, beside(-0.8, 0.5 - HOUSE.inside), beside(-0.2, 0.5 - HOUSE.inside), beside(-0.2, 0.56), beside(-0.8, 0.56)); // the step
        /** A frame with nothing in it, so what's behind the glass is seen: its outside, and how thick its sides, its bottom and its top are. */
        const frame = (colour, [from, to], [low, high], side, under, over = under) => {
            box(colour, [from, from + side], [low, high]);
            box(colour, [to - side, to], [low, high]);
            box(colour, [from, to], [low, low + under]);
            box(colour, [from, to], [high - over, high]);
        };
        frame(COLOURS.woodDark, [-0.33, 0.34], [0, 45], 0.06, 0, 4);
        frame(COLOURS.barnTrim, [-0.32, 0.32], [0, 44], 0.05, 0, 3);
        for (const [from, to] of [[-0.27, -0.003], [0.003, 0.27]]) {
            box(COLOURS.glassTop, [from, to], [12, 40]);
            b.shape(COLOURS.glassShine, at(from + 0.05, 13), at(from + 0.11, 13), at(to - 0.05, 38), at(to - 0.11, 38));
            frame(COLOURS.barnLine, [from, to], [0.5, 41], 0.042, 13.5, 3.6);
            frame(COLOURS.barn, [from, to], [0.5, 41], 0.032, 12.5, 2.6);
            b.line(COLOURS.barnTrim, 1.4, at(from + 0.05, 3.5), at(to - 0.05, 3.5), at(to - 0.05, 10), at(from + 0.05, 10), at(from + 0.05, 3.5));
        }
        b.line(COLOURS.barnLine, 1.2, at(0, 0.5), at(0, 41)); // where they meet
        for (const side of [-1, 1]) b.blob(...at(side * 0.025, 20), 1.3, 1.3, COLOURS.golden);
        ctx.save();
        ctx.transform(1, TILE_H / TILE_W, 0, 1, ...at(0, HOUSE_PLATE)); // along the wall
        b.box(COLOURS.visor, -15, -9.5, 30, 19, 3.5);
        b.box(COLOURS.android, -13.6, -8.1, 27.2, 16.2, 2.5);
        ctx.font = '800 15px Raleway, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = COLOURS.visor;
        ctx.fillText(String(number), -5, 0.8);
        b.blob(6.5, 0, 4, 4, COLOURS.visor);
        b.blob(6.5, 0, 2.9, 2.9, lamp);
        ctx.restore();
    }

    /** The truck, with its middle at 0, 0, driving down to the left: an open wooden bed at the back and an orange cab (paintCab()), as its icon in icons.svg. */
    function paintTruck(ctx) {
        const b = pen(ctx);
        const at = (col, row, up) => [(col - row) * TILE_W / 2, (col + row) * TILE_H / 2 - up];
        const wide = 0.33;
        b.shape(COLOURS.shadow, at(-wide - 0.06, -1.06, 0), at(wide + 0.1, -1.06, 0), at(wide + 0.1, 1.04, 0), at(-wide - 0.06, 1.04, 0));
        b.box(COLOURS.visor, at(-wide, 0.93, 0)[0], at(-wide, 0.93, 0)[1] - 9, 7, 11, 3); // the front wheel on the far side
        paintBlock(b, [-wide + 0.04, wide - 0.04], [-1, 0.96], [6, 11], [COLOURS.metalDark, COLOURS.metalDark, COLOURS.visor]);
        // The bed, open at the top, so the station can fill it
        paintBlock(b, [-wide, wide], [-1, 0.28], [11, 31], [COLOURS.woodLight, COLOURS.wood, COLOURS.woodDark]);
        const [far, near, back, front] = [-BED.side, BED.side, BED.back, BED.front];
        b.shape(COLOURS.wiltedDark, at(far, back, 31), at(near, back, 31), at(near, front, 31), at(far, front, 31));
        ctx.save();
        ctx.clip(); // to the opening it just filled
        b.shape(COLOURS.wood, at(far, back, 31), at(far, front, 31), at(far, front, 23), at(far, back, 23)); // the insides of its two far walls
        b.shape(COLOURS.woodDark, at(far, back, 31), at(near, back, 31), at(near, back, 23), at(far, back, 23));
        ctx.restore();
        for (const up of [17.5, 24]) b.line(COLOURS.wiltedDark, 1.3, at(wide, -1, up), at(wide, 0.28, up));
        for (const row of [-0.99, -0.57, -0.15, 0.27]) b.line(COLOURS.wood, 2.4, at(wide, row, 12), at(wide, row, 30));
    }

    /** The truck's cab and its wheels, in front of what's in its bed: the windscreen to the front and a window in the door. */
    function paintCab(ctx) {
        const b = pen(ctx);
        const at = (col, row, up) => [(col - row) * TILE_W / 2, (col + row) * TILE_H / 2 - up];
        const wide = 0.33;
        paintBlock(b, [-wide, wide], [0.4, 1], [8, 25], [COLOURS.eye, COLOURS.light, COLOURS.cabDark]);
        paintBlock(b, [-wide, wide], [0.4, 0.92], [25, 42], [COLOURS.eye, COLOURS.light, COLOURS.cabDark]);
        b.shape(COLOURS.water, at(-wide + 0.06, 0.92, 26.5), at(wide - 0.06, 0.92, 26.5), at(wide - 0.06, 0.92, 38.5), at(-wide + 0.06, 0.92, 38.5));
        b.shape(COLOURS.waterLight, at(-wide + 0.12, 0.92, 26.5), at(-wide + 0.26, 0.92, 26.5), at(-wide + 0.36, 0.92, 38.5), at(-wide + 0.22, 0.92, 38.5));
        b.shape(COLOURS.waterDark, at(wide, 0.52, 27), at(wide, 0.84, 27), at(wide, 0.84, 38), at(wide, 0.52, 38));
        b.shape(COLOURS.visor, at(-0.17, 1, 12), at(0.17, 1, 12), at(0.17, 1, 19), at(-0.17, 1, 19));
        for (const col of [-0.25, 0.25]) b.blob(...at(col, 1, 15.5), 2.6, 3, COLOURS.sparkle);
        b.line(COLOURS.metal, 3.4, at(-wide + 0.02, 1.02, 9), at(wide, 1.02, 9)); // the bumper
        for (const row of [-0.74, -0.38, 0.7]) {
            b.blob(...at(wide + 0.02, row, 7), 6.4, 7.6, COLOURS.visor, -0.35);
            b.blob(...at(wide + 0.04, row, 7), 2.7, 3.3, COLOURS.metal, -0.35);
        }
    }

    /**
     * A straight steel pipe along the columns or the rows, from one point to another nearer one, half as thick as that. A short
     * one is a ring around another pipe, or on the wall it goes through.
     */
    function paintPipe(b, [x, y], [toX, toY], thick, [lit, body, shade] = [COLOURS.metal, COLOURS.androidDark, COLOURS.metalDark]) {
        const turn = Math.atan2(toY - y, toX - x);
        const way = toX < x ? -1 : 1; // so that up is up
        const [upX, upY] = [Math.sin(turn) * thick * way, -Math.cos(turn) * thick * way];
        const strip = (colour, low, high) => b.shape(colour, [x + upX * low, y + upY * low], [toX + upX * low, toY + upY * low],
            [toX + upX * high, toY + upY * high], [x + upX * high, y + upY * high]);
        b.blob(x, y, thick * 0.6, thick, body, turn);
        strip(body, -1, 1);
        strip(shade, -1, -0.4);
        strip(lit, 0.1, 0.75);
        b.blob(toX, toY, thick * 0.6, thick, shade, turn);
    }

    /** How far Niels is with fixing the first silo in that game: 0 when it's a bit broken, and SILO_STAGES - 1 when it's finished. */
    const siloStage = (s) => Math.min(s.chapter, SILO_STAGES) - 1;

    /**
     * What's wrong with the first silo until Niels has fixed it, painted over the finished one with the middle of its foot at 0, 0. It's never on
     * the window, which has how full the silo is in it. wide, high, bands: as in SILOS.
     * stage: 0: rust, a plate that hangs loose, a hole in the roof and weeds around it. 1: there are new plates over both holes and most of the
     * rust is gone, but his ladder and bucket are still there.
     */
    function paintOldSilo(ctx, { wide, high, bands }, stage) {
        const b = pen(ctx);
        const { weed, ladder, bucket } = yardPen(b);
        const isBroken = stage === 0;
        const on = (part, up) => [part * wide, 10 * (1 - part * part) - up]; // on the wall: from its left side (-1) to its right (1), and how high up
        const roof = (turn, out) => [Math.cos(turn) * out * wide, Math.sin(turn) * out * 17 - high]; // on the roof: which way from its middle (0 is right, and more is towards the front), and how far out (1 is its edge)
        // A plate on either of them bends along with it: its two long sides are drawn in small steps
        const plate = (colour, at, [left, right], [low, up]) => {
            const along = Array.from({ length: 7 }, (_, n) => left + (right - left) * n / 6);
            b.shape(colour, ...along.map((one) => at(one, low)), ...along.toReversed().map((one) => at(one, up)));
        };

        // The rust: it runs down from the bands, thinner and thinner, and comes up from the ground
        const runs = isBroken // [where along the wall, the band it comes from, how far down, how wide]
            ? [[0.84, 1, 9, 3], [0.66, 1, 16, 3.6], [0.42, 1, 7, 2.8], [-0.5, 1, 5, 2.8], [0.76, 0, 8, 3], [0.5, 0, 12, 3.4], [-0.66, 0, 10, 3]]
            : [[-0.76, 0, 7, 2.4], [-0.62, 0, 4, 2], [0.4, 1, 5, 2]];
        const run = (colour, part, up, long, thick) => {
            const [x, y] = on(part, up);
            b.shape(colour, [x - thick / 2, y], [x + thick / 2, y], [x + thick * 0.15, y + long], [x - thick * 0.15, y + long]);
        };
        for (const [part, band, long, thick] of runs) {
            run(COLOURS.rustLight, part, bands[band], long, thick);
            run(COLOURS.rust, part, bands[band], long * 0.6, thick * 0.55);
        }
        if (isBroken) {
            const along = Array.from({ length: 25 }, (_, n) => n / 12 - 1);
            for (const [colour, more] of [[COLOURS.rustLight, 1.8], [COLOURS.rust, 0]]) {
                b.shape(colour, ...along.map((part) => on(part, 1.5 + 3 * part * part + 1.1 * Math.sin(part * 9) + more)), ...along.toReversed().map((part) => [part * wide, 11 * Math.sqrt(1 - part * part)]));
            }
            for (const [from, to, out] of [[2.2, 2.95, 0.84], [0.75, 1.25, 0.88], [-2.3, -1.7, 0.86]]) { // and along the edge of the roof
                plate(COLOURS.rustLight, roof, [from, to], [out, 1]);
                plate(COLOURS.rust, roof, [from + 0.12, to - 0.12], [out + 0.07, 1]);
            }
        }

        // The plate by the ground on the other side, and the one on the roof: off at first, and then new ones
        const [wallHole, wallUp] = [[-0.86, -0.36], [24, 39]];
        const [roofHole, roofOut] = [[-0.6, 0.35], [0.5, 0.88]];
        if (isBroken) {
            plate(COLOURS.visor, on, wallHole, wallUp);
            // It hangs from the one bolt that's left, so its other end has dropped
            const loose = (drop) => (part, up) => on(part, up - drop - 9 * (wallHole[1] - part) / (wallHole[1] - wallHole[0]));
            plate(COLOURS.shadow, loose(2), wallHole, wallUp);
            plate(COLOURS.steelOldLight, loose(0), wallHole, wallUp);
            plate(COLOURS.rustLight, loose(0), wallHole, [wallUp[0], wallUp[0] + 3]);
            b.blob(...loose(0)(wallHole[1] - 0.08, wallUp[1] - 2.4), 1.1, 1.1, COLOURS.visor);
            plate(COLOURS.rustLight, roof, [roofHole[0] - 0.08, roofHole[1] + 0.08], [roofOut[0] - 0.05, roofOut[1] + 0.05]);
            plate(COLOURS.visor, roof, roofHole, roofOut);
        } else {
            for (const [at, across, along, [aside, over]] of [[on, wallHole, wallUp, [0.03, 1]], [roof, roofHole, roofOut, [0.05, 0.04]]]) {
                plate(COLOURS.metalDark, at, [across[0] - aside, across[1] + aside], [along[0] - over, along[1] + over]);
                plate(COLOURS.metal, at, across, along);
                for (const part of [across[0] + aside * 2, across[1] - aside * 2]) for (const one of [along[0] + over * 2, along[1] - over * 2]) b.blob(...at(part, one), 0.7, 0.7, COLOURS.metalDark);
            }
        }

        // What lies around it
        if (isBroken) {
            for (const [col, row, size] of [[-0.42, 0.3, 0.9], [-0.1, 0.42, 0.7], [0.36, 0.34, 1], [0.58, 0.02, 0.9]]) weed(col, row, size);
        } else {
            weed(-0.42, 0.3, 0.8);
            ladder([0.62, -0.1, [0, 0.17]], [0.3, -0.1, high * 0.86]);
            bucket(0.5, 0.42, COLOURS.roofLight);
        }
    }

    /**
     * The pipe that takes the crops from every silo to the lift, with the middle of the loading station at 0, 0. silos: the one by
     * the station first, each with the column it's in from there. It lies on posts in front of them, each silo has a short pipe
     * into it, and at the lift it turns in to the front of its foot.
     */
    function paintSiloPipes(ctx, silos) {
        const b = pen(ctx);
        const at = (col, row, up) => [(col - row) * TILE_W / 2, (col + row) * TILE_H / 2 - up];
        const { row, up, thick, branch } = SILO_PIPE;
        const { liftAt, foot } = STATION;
        const [start, turn] = [silos.at(-1).col - 0.3, 0.2]; // where it starts, and how much of a tile it turns in

        b.line(COLOURS.shadow, thick * 1.6, at(start, row, 0), at(liftAt, row, 0), at(liftAt, foot[0], 0));
        for (const col of [...silos.map((silo) => silo.col), liftAt - turn]) {
            const [x, y] = at(col, row, 0);
            b.blob(x, y, 6, 3, COLOURS.concrete);
            b.line(COLOURS.roof, 4, [x, y], [x, y - up]);
        }

        for (const { col, wide } of silos) {
            const wall = wide * Math.SQRT2 / TILE_W; // rows from its middle
            paintPipe(b, at(col, wall - 0.03, up), at(col, wall + 0.03, up), branch + 1.8);
            paintPipe(b, at(col, wall + 0.03, up), at(col, row, up), branch);
        }

        // Along the front of them from the far end, with a ring at each silo, and each bit over the ring behind it
        ctx.lineCap = 'butt'; // the ends of the bend are flat against its rings
        const joints = [start, ...silos.map((silo) => silo.col).reverse(), liftAt - turn];
        joints.forEach((col, n) => {
            const long = n && n < joints.length - 1 ? 0.13 : 0.035; // half of the ring
            paintPipe(b, at(col - long, row, up), at(col + long, row, up), thick + 1.8);
            if (n < joints.length - 1) paintPipe(b, at(col + long, row, up), at(joints[n + 1], row, up), thick);
        });

        // And round the corner into the lift's foot, which is further back
        paintPipe(b, at(liftAt, foot[0], up), at(liftAt, foot[0] + 0.06, up), thick + 1.8);
        paintPipe(b, at(liftAt, foot[0] + 0.06, up), at(liftAt, row - turn, up), thick);
        paintPipe(b, at(liftAt, row - turn - 0.035, up), at(liftAt, row - turn + 0.035, up), thick + 1.8);
        const [from, corner, to] = [at(liftAt - turn + 0.035, row, up), at(liftAt, row, up), at(liftAt, row - turn + 0.035, up)];
        for (const [end, tilt] of [[from, 0.46], [to, -0.46]]) b.blob(...end, thick * 0.6, thick, COLOURS.androidDark, tilt);
        const higher = (by) => [from, corner, to].map(([x, y]) => [x, y - by]);
        b.bend(COLOURS.metalDark, thick * 2, from, corner, to);
        b.bend(COLOURS.androidDark, thick * 1.4, ...higher(thick * 0.3));
        b.bend(COLOURS.metal, thick * 0.65, ...higher(thick * 0.42));
    }

    /** One of the loading station's four legs, standing at x, y: white as the android, on a steel foot and with an orange joint. */
    function paintStationLeg(b, [x, y]) {
        const { deck } = STATION;
        b.blob(x, y + 1.5, 9, 4.5, COLOURS.metalDark);
        b.blob(x, y, 7.5, 3.7, COLOURS.metal);
        b.box(COLOURS.androidShade, x - 4, y - deck, 8, deck + 1, 2);
        b.box(COLOURS.android, x - 4, y - deck, 4.5, deck, 2);
        b.box(COLOURS.cabDark, x - 5, y - 21, 10, 8, 2.5);
        b.box(COLOURS.light, x - 5, y - 21, 6, 8, 2.5);
    }

    /**
     * The loading station's lift, with the middle of the station at 0, 0: its foot that the pipe from the silos goes into, the shaft with
     * its bands, and the motor on top. It's behind the truck, as the station's back legs are.
     */
    function paintLift(ctx) {
        const b = pen(ctx);
        const at = (col, row, up) => [(col - row) * TILE_W / 2, (col + row) * TILE_H / 2 - up];
        const { lift, liftAt, foot } = STATION;
        const block = (by, low, high, colours) => paintBlock(b, [liftAt - by, liftAt + by], [-by, by], [low, high], colours);
        const orange = [COLOURS.eye, COLOURS.light, COLOURS.cabDark];
        const steel = [COLOURS.metal, COLOURS.metal, COLOURS.metalDark];
        block(foot[0], 0, foot[1], [COLOURS.roofLight, COLOURS.metalDark, COLOURS.roof]);
        const shaft = (from) => block(0.12, from, lift, [COLOURS.android, COLOURS.android, COLOURS.androidShade]);
        shaft(foot[1]);
        for (const up of [46, 78, 110]) {
            block(0.135, up, up + 3, steel);
            shaft(up + 3); // over the band's top, so only its edge shows around the shaft
        }
        block(0.19, lift, lift + 15, orange);
        block(0.12, lift + 15, lift + 19, steel);
    }

    /**
     * What's in front of a truck in the loading station, or over it, with the middle of the station at 0, 0. It's a small grain
     * elevator, as on real farms, built like the android: a white bin on four legs with a funnel over the truck's bed, and
     * between it and the silo a tall lift (paintLift()) that brings the crops up and drops them into the bin through a pipe. The
     * lamps on the edge of its deck are red while a truck stands there (isBusy), and green when there's room for one.
     */
    function paintStation(ctx, isBusy) {
        const b = pen(ctx);
        const { wall, drum } = roundPen(b);
        const at = (col, row, up) => [(col - row) * TILE_W / 2, (col + row) * TILE_H / 2 - up];
        const { legs: [aside, along], deck, bin, wide, roof, lift, liftAt } = STATION;
        const around = (middle, by) => [middle - by, middle + by];

        // The funnel, with a rubber end over the bed
        drum([47, 8], [52, 8], [COLOURS.visor, COLOURS.visor, COLOURS.visor]);
        wall(COLOURS.metal, [54, 10], [deck, wide]);
        wall(COLOURS.metalDark, [54, 10], [deck, wide], 0, 1.05);
        wall(COLOURS.light, [51, 10.5], [56, 11.5]);
        wall(COLOURS.cabDark, [51, 10.5], [56, 11.5], 0, 1.05);

        // The deck on its two front legs, and the lamps
        for (const row of [-along, along]) paintStationLeg(b, at(aside, row, 0));
        paintBlock(b, around(0, aside + 0.08), around(0, along + 0.08), [deck, deck + 7], [COLOURS.roofLight, COLOURS.light, COLOURS.cabDark]);
        const edge = along + 0.08;
        b.shape(COLOURS.visor, at(-0.24, edge, deck - 5), at(0.24, edge, deck - 5), at(0.24, edge, deck + 9), at(-0.24, edge, deck + 9));
        for (const [col, colour] of [[-0.11, isBusy ? COLOURS.number : COLOURS.metalDark], [0.11, isBusy ? COLOURS.metalDark : COLOURS.leaf]]) b.blob(...at(col, edge, deck + 2), 3.4, 4, colour);

        // The bin, with an ear of wheat on it, and its roof
        const floor = deck + 7;
        drum([floor, wide], [bin, wide], [COLOURS.android, COLOURS.androidShade, COLOURS.android]);
        wall(COLOURS.light, [bin - 6, wide + 0.5], [bin, wide + 0.5]);
        wall(COLOURS.cabDark, [bin - 6, wide + 0.5], [bin, wide + 0.5], 0, 1.05);
        const ear = [-9, 11 - floor]; // where its stalk starts
        b.line(COLOURS.strawDark, 1.8, ear, [ear[0], ear[1] - 21]);
        for (let n = 0; n < 3; n++) {
            for (const side of [-1, 1]) b.leaf(ear[0], ear[1] - 5 - n * 5, 8, 2.8, side * 0.7, side < 0 ? FRUIT.wheat[0] : FRUIT.wheat[1]);
        }
        b.leaf(ear[0], ear[1] - 19, 7, 2.8, 0, FRUIT.wheat[0]);
        const eaves = [bin, wide + 3];
        b.blob(0, -bin, eaves[1], eaves[1] * 0.5, COLOURS.roofLight);
        wall(COLOURS.roofLight, eaves, [roof, 7]);
        wall(COLOURS.roof, eaves, [roof, 7], -0.5, 1.05);
        b.blob(0, -roof, 7, 3.5, COLOURS.metal);

        // The pipe from the top of the lift to the middle of the roof
        const [from, bend, down] = [at(liftAt + 0.19, 0, lift + 7), at(0, 0, roof + 11), at(0, 0, roof + 3)];
        paintPipe(b, from, at(liftAt + 0.23, 0, lift + 7), 7);
        b.line(COLOURS.metalDark, 11, from, bend, down);
        b.line(COLOURS.metal, 6, [from[0] + 1, from[1] - 1.5], [bend[0] - 1, bend[1] - 1.2], [down[0] - 1, down[1]]);
        drum([roof - 2, 10], [roof + 4, 10], [COLOURS.light, COLOURS.cabDark, COLOURS.light]);
        b.blob(0, -roof - 4, 7.2, 3.6, COLOURS.visor);
        b.line(COLOURS.metalDark, 11, bend, down);
        b.line(COLOURS.metal, 6, [bend[0] - 1, bend[1] - 1.2], [down[0] - 1, down[1]]);
    }

    /**
     * The DNA Lab, with the middle of its floor at 0, 0: built like the android, a round white house with
     * an orange edge, its door to the left and a dark window with plants under lamps to the right. On its roof is a glass tower
     * with a DNA strand in it as high as the tower, and a glass dome with the plant it's working on.
     */
    function paintLab(ctx) {
        const b = pen(ctx);
        const { wall, drum } = roundPen(b);
        const { wide, high, tower } = LAB;
        const white = [COLOURS.android, COLOURS.androidShade, COLOURS.android];
        const orange = [COLOURS.light, COLOURS.cabDark, COLOURS.eye];
        const on = (angle, up, half = wide) => [Math.cos(angle) * half, Math.sin(angle) * half * 0.5 - up]; // a point on the round wall

        b.blob(6, 6, wide + 18, (wide + 18) * 0.5, COLOURS.shadow);
        drum([-2, wide + 9], [2, wide + 9], [COLOURS.concreteEdge, COLOURS.concreteEdge, COLOURS.concrete]);
        drum([2, wide], [6, wide], [COLOURS.metalDark, COLOURS.androidDark, COLOURS.metalDark]);
        drum([6, wide], [high - 6, wide], white);

        // The window round the front: lamps at the top, plants at the bottom and posts between the panes
        const [left, right] = [1.72, 0.16];
        wall(COLOURS.androidDark, [11, wide], [30, wide], right - 0.05, left + 0.05);
        wall(COLOURS.visor, [12.5, wide], [28.5, wide], right, left);
        wall(COLOURS.sickLight, [26, wide], [28.5, wide], right, left);
        for (let n = 0; n < 11; n++) {
            const angle = right + 0.17 + (left - right - 0.25) * n / 10;
            const [x, y] = on(angle, 13.5);
            const narrow = Math.max(0.35, Math.sin(angle)); // the window turns away from us to the right
            const tall = [8, 10.5, 7][n % 3];
            for (const turn of [-0.6, 0, 0.6]) b.leaf(x, y, tall * (turn ? 0.8 : 1), 3 * narrow, turn * narrow, turn ? COLOURS.leaf : COLOURS.leafLight);
        }
        wall(COLOURS.dryRow, [12.5, wide], [14.5, wide], right, left);
        for (const angle of [0.55, 0.94, 1.33]) b.line(COLOURS.androidDark, 2, on(angle, 12), on(angle, 29));

        // The door
        wall(COLOURS.light, [3, wide], [31, wide], 1.98, 2.54);
        wall(COLOURS.water, [3, wide], [28.5, wide], 2.04, 2.48);
        wall(COLOURS.waterLight, [3, wide], [28.5, wide], 2.32, 2.4);
        b.line(COLOURS.waterDark, 1.6, on(2.26, 3), on(2.26, 28.5));

        // The roof
        drum([high - 6, wide + 3], [high, wide + 3], orange);
        b.blob(0, -high, wide - 2, (wide - 2) * 0.5, COLOURS.android);
        b.blob(0, -high + 1, wide - 5, (wide - 5) * 0.5 - 1, COLOURS.androidShade);

        // The tower: a collar, the glass with the strand in it, and the cap
        const [bottom, top] = tower.glass;
        const glass = tower.wide;
        ctx.save();
        ctx.translate(...tower.at);
        b.blob(3, -high + 3, glass + 12, glass * 0.5 + 6, COLOURS.shadow);
        drum([high, glass + 7], [bottom - 4, glass + 5], white);
        drum([bottom - 4, glass + 5], [bottom, glass + 3], orange);
        wall(COLOURS.water, [bottom, glass], [top, glass]);
        ctx.save();
        ctx.clip(); // to the glass it just filled, as the strand goes on under the floor and up into the cap
        wall(COLOURS.waterDark, [bottom, glass], [top, glass], 0, 0.8);
        // The strand: two that turn round each other, each in front of the other half the time, and the rungs between them
        const STEPS = 48;
        const strandAt = (n, half) => {
            const turn = n / STEPS * Math.PI * 4.2 + half * Math.PI + 0.4;
            return { x: Math.cos(turn) * 13.5, y: -bottom + 15 - (top - bottom + 15) * n / STEPS + Math.sin(turn) * 3, isFront: Math.sin(turn) > 0 };
        };
        const strand = (isFront) => {
            for (const [half, colour, dark] of [[0, COLOURS.leaf, COLOURS.leafDark], [1, COLOURS.light, COLOURS.cabDark]]) {
                for (let n = 0; n < STEPS; n++) {
                    const [from, to] = [strandAt(n, half), strandAt(n + 1, half)];
                    if (from.isFront === isFront) b.line(isFront ? colour : dark, isFront ? 5 : 4, [from.x, from.y], [to.x, to.y]);
                }
            }
        };
        strand(false);
        for (let n = 2; n < STEPS; n += 4) {
            const [one, other] = [strandAt(n, 0), strandAt(n, 1)];
            if (Math.abs(one.x - other.x) > 9) b.line(COLOURS.android, 2.2, [one.x, one.y], [other.x, other.y]);
        }
        strand(true);
        ctx.restore();
        wall(COLOURS.shine, [bottom, glass], [top, glass], 2.3, 2.62);
        drum([top - 1, glass + 3], [top + 3, glass + 3], orange);
        drum([top + 3, glass + 3], [tower.high, glass - 6], white);
        b.line(COLOURS.metalDark, 2.4, [0, -tower.high], [0, -tower.high - 12]);
        b.blob(0, -tower.high - 13, 3.4, 3.4, COLOURS.light);
        b.blob(-0.9, -tower.high - 14, 1.3, 1.3, COLOURS.sparkle);
        ctx.restore();

        // The dome, with a sprout of its own
        ctx.save();
        ctx.translate(31, 4);
        b.blob(2, -high + 2, 22, 11, COLOURS.shadow);
        drum([high, 20], [high + 4, 20], white);
        b.blob(0, -high - 4, 17, 8.5, COLOURS.dryRow);
        for (const turn of [-1, -0.45, 1, 0.45, 0]) b.leaf(0, -high - 3, turn ? 14 : 17, 6, turn, Math.abs(turn) === 1 ? COLOURS.leafDark : turn ? COLOURS.leaf : COLOURS.leafLight);
        ctx.beginPath();
        ctx.ellipse(0, -high - 4, 17.5, 8.8, 0, 0, Math.PI);
        ctx.ellipse(0, -high - 4, 17.5, 21, 0, Math.PI, Math.PI * 2);
        ctx.fillStyle = COLOURS.area;
        ctx.fill();
        ctx.strokeStyle = COLOURS.waterLight;
        ctx.lineWidth = 1.6;
        ctx.stroke();
        b.bend(COLOURS.shine, 3, [-12, -high - 9], [-11, -high - 18], [-4, -high - 21]);
        ctx.restore();
    }

    // The android's hats (CONFIG.androidHats), on a head whose top is at -52 and that goes from -11 to 11. antenna: where it comes out from
    // behind the hat, and where it ends. draw(pen, {body, shade, band}, isBack, the colour of its head)
    const HATS = {
        cap: { // its peak points the way it looks
            antenna: [[-4, -60], [-7, -68]],
            draw(p, { body, shade, band }, isBack, head) {
                if (!isBack) p.blob(11, -51.6, 10, 2.8, shade);
                p.box(body, -11, -62.5, 22, 12, [11, 11, 3, 3]);
                p.box(shade, -11, -62.5, 7, 12, [11, 0, 0, 3]);
                p.blob(0.5, -62.5, 2, 1.3, band);
                if (isBack) { // the gap over its strap
                    p.box(head, -5.5, -55.5, 10, 5, [5, 5, 0, 0]);
                    p.box(shade, -6, -52.4, 11, 2.2, 1);
                } else {
                    p.blob(11, -52.4, 10, 2.3, body);
                    p.blob(4, -57.2, 3.2, 3, band);
                }
            },
        },
        beanie: {
            antenna: [[6, -61], [10, -69]],
            draw(p, { body, shade, band }) {
                p.box(body, -11.5, -64, 23.5, 14, [12, 12, 2, 2]);
                for (const x of [-7, -2.4, 2.4, 7]) p.bend(shade, 1.3, [x * 0.35, -63], [x * 1.1, -61], [x * 1.15, -55]);
                p.box(band, -12.5, -55.5, 25.5, 6, 3);
                for (const x of [-8.5, -4.2, 0.2, 4.6, 9]) p.line(shade, 0.9, [x, -54.3], [x, -50.7]);
                p.blob(0.2, -65.5, 4.4, 4.2, band);
                p.blob(-0.9, -66.7, 1.8, 1.5, COLOURS.shine);
            },
        },
        cowboy: {
            antenna: [[6, -61], [9.4, -68.4]],
            draw(p, { body, shade, band }) {
                p.bend(shade, 5, [-19, -55.6], [0.5, -46], [20, -55.6]); // the brim, turned up at the sides
                p.shape(body, [-9.5, -51.5], [-8.5, -63], [-5, -66], [0.5, -63.4], [6, -66], [9.5, -63], [10.5, -51.5]);
                p.shape(shade, [-9.5, -51.5], [-8.5, -63], [-5, -66], [-4.4, -51.5]);
                p.box(band, -9.6, -56.4, 20.1, 3, 0.8);
                p.box(COLOURS.brass, 3.4, -57, 4, 4.2, 1);
                p.bend(body, 3.4, [-19, -56.4], [0.5, -46.8], [20, -56.4]);
            },
        },
        flowers: {
            antenna: [[4, -51], [8, -66]],
            draw(p, { body, shade, band }) {
                p.bend(shade, 3.4, [-12, -51.5], [0.5, -47.5], [13, -51.5]);
                for (const [x, y] of [[-8.6, -53.4], [4.6, -47.4], [9.6, -53.6], [-3, -47.6]]) p.leaf(x, y, 5, 2.4, x / 7, COLOURS.leaf);
                [[-11.4, -52], [12.2, -52], [-6, -50.4], [6.8, -50.4], [0.4, -50]].forEach(([x, y], n) => {
                    for (let petal = 0; petal < 5; petal++) p.blob(x + Math.sin(petal * 1.257) * 2.3, y - Math.cos(petal * 1.257) * 2.2, 1.75, 1.75, n % 2 ? band : body);
                    p.blob(x, y, 1.5, 1.5, COLOURS.golden);
                });
            },
        },
        hardHat: {
            antenna: [[6, -61], [10, -69]],
            draw(p, { body, shade, band }, isBack) {
                p.blob(isBack ? 0.5 : 2.5, -51.4, isBack ? 14 : 16, 3.2, shade);
                p.box(body, -11.5, -63.5, 23.5, 12.5, [12, 12, 2, 2]);
                p.box(shade, -11.5, -63.5, 6, 12.5, [12, 0, 0, 2]);
                p.box(shade, -2.6, -65.4, 7, 13.4, 3);
                p.box(band, -1.4, -65.4, 4.4, 13, 2);
                p.blob(isBack ? 0.5 : 2.5, -52.2, isBack ? 14 : 16, 2.4, body);
            },
        },
        santa: { // it falls over to the side, with its bobble
            antenna: [[7, -58], [11, -69]],
            draw(p, { body, shade, band }) {
                p.shape(body, [-11.5, -52], [-8.5, -62], [-3.5, -67.4], [3, -67.6], [8, -62], [11.8, -52]);
                p.shape(shade, [-3.5, -67.4], [-11, -67], [-16, -61], [-17.4, -54], [-13.6, -55], [-10.4, -60.4], [-4.6, -62], [1, -64.6], [3, -67.6]);
                p.box(band, -13, -55.6, 26.5, 6.2, 3.1);
                p.blob(-15.8, -52.8, 3.8, 3.8, band);
            },
        },
        topHat: {
            antenna: [[11, -53], [15, -66]],
            draw(p, { body, shade, band }) {
                p.blob(0.5, -51, 16.5, 4.2, shade);
                p.blob(0.5, -52, 16.5, 3.8, body);
                p.box(body, -9, -69.5, 19, 18, [1, 1, 3, 3]);
                p.box(shade, -9, -69.5, 5.5, 18, [1, 0, 0, 3]);
                p.box(band, -9, -57.4, 19, 4.2, 0.8);
                p.blob(0.5, -69.5, 9.5, 2, shade);
            },
        },
        crown: {
            antenna: [[4, -58], [6.4, -68.4]],
            draw(p, { body, shade, band }) {
                p.shape(shade, [-9, -52], [-7, -62], [-1.5, -57], [3, -62], [8, -57], [10, -52]); // the points behind
                p.shape(body, [-11.6, -50], [-13, -62.5], [-6.6, -56.4], [0.5, -65.5], [7.6, -56.4], [14, -62.5], [12.6, -50]);
                p.box(shade, -11.8, -53.2, 24.6, 3.6, 1.2);
                for (const [x, y] of [[-13, -63], [0.5, -66], [14, -63]]) p.blob(x, y, 1.9, 1.9, band);
                for (const x of [-7, 0.5, 8]) p.blob(x, -51.4, 1.4, 1.2, x === 0.5 ? COLOURS.water : band);
            },
        },
    };

    /** The straw hat it comes with, in the same place, with a band in that colour. */
    function strawHat(p, band) {
        p.blob(0.5, -51.5, 18, 5.4, COLOURS.strawDark);
        p.blob(0.5, -52.5, 18, 5, COLOURS.straw);
        p.box(COLOURS.straw, -9, -62, 19, 10, [8, 8, 2, 2]);
        p.box(band, -9, -56, 19, 3.4, 1);
    }

    /** A skin's pattern in its mark colour, inside that box with corners that round: stripes, spots, or a cow's patches. */
    function paintPattern(ctx, { pattern, mark }, x, y, width, high, round) {
        const p = pen(ctx);
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(x, y, width, high, round);
        ctx.clip();
        if (pattern === 'stripes') for (let down = 3; down < high; down += 8) p.box(mark, x, y + down, width, 3.6, 0);
        else if (pattern === 'spots') for (const [dx, dy] of [[3, 4], [10, 2.5], [17, 5], [6, 10], [14, 11], [2.5, 16], [10, 17], [17.5, 16.5]]) p.blob(x + dx, y + dy, 1.5, 1.5, mark);
        else for (const [dx, dy, wide, tall] of [[2, 5, 5, 4], [16, 2, 5.5, 3.6], [17, 14, 4, 5], [5, 18, 5, 3.4]]) p.blob(x + dx, y + dy, wide, tall, mark);
        ctx.restore();
    }

    /**
     * Draws the android on that canvas, with its feet at 0, 0: draw(pose). It's used for the one on the farm and for the pictures in the
     * Android popup (see androidPicture()). pose:
     *   away, isLeft        its back is to the camera, and it's mirrored (the caller does that, but the 01 has to be turned back)
     *   skin                one of CONFIG.androidSkins, or undefined for plain white
     *   boots, backpack     whether it has Jump Boots and the Battery Backpack on
     *   hat, hatLook        the hat's id and it in CONFIG.androidHats, or null for its straw hat
     *   light               whether its light in the dark is on. Only the lamp on its antenna shows it here
     *   step, bob           how far the feet are apart and the body is up. held, swing: the tool in its hand and how far it's swung, 0 to 1
     *   lit                 whether its lamps are on. still, now
     */
    function androidPainter(ctx) {
        const p = pen(ctx);
        const DIGITS = { // the lines of the numbers on their backs. 0 and 2 have bends, see drawDigit()
            1: [[3, -3.6], [6, -6], [6, 6]],
            3: [[2.2, -5.6], [7.8, -5.6], [4.8, -1], [7.6, 0.8], [7.8, 3.8], [5.4, 5.9], [2, 4.8]],
            4: [[6.6, 6], [6.6, -5.8], [1.8, 2.6], [8.8, 2.6]],
            5: [[7.8, -5.7], [3, -5.7], [2.6, -0.8], [6, -1.2], [8, 1.4], [7.4, 4.6], [4.8, 5.9], [2, 5]],
            6: [[7, -5.8], [3.6, -2], [2.3, 2.2], [3.8, 5.6], [6.6, 5.6], [8, 2.8], [6.2, 0.2], [2.8, 1.2]],
            7: [[2, -5.6], [8.2, -5.6], [4.2, 6]],
            8: [[5, -0.4], [2.6, -3], [5, -5.9], [7.5, -3], [5, -0.4], [2.1, 3], [5, 5.9], [8, 3], [5, -0.4]],
            9: [[7.3, -1.6], [4.6, -0.2], [2.4, -2.8], [4.2, -5.8], [7, -5], [7.8, -1.8], [6.6, 3], [3.4, 5.9]],
        };
        const PLAIN = { body: COLOURS.android, shade: COLOURS.androidShade, dark: COLOURS.androidDark, number: COLOURS.number, band: COLOURS.band };
        let look = PLAIN; // the colours it's drawn in now
        let hat = null; // one of HATS, or null for the straw hat, and the colours it has
        let hatLook = null;
        let isLeft = false;

        /** What it holds, with the hand at 0, 0 and the tool hanging or pointing down from there. */
        function drawTool(tool) {
            if (tool === 'can') {
                p.line(COLOURS.metalDark, 3.4, [6, 10], [17, 3]);
                p.blob(17, 3, 3, 2.2, COLOURS.metal);
                p.box(COLOURS.water, -6, 4, 13, 12, 3);
                p.box(COLOURS.waterDark, -6, 11, 13, 5, 3);
                p.line(COLOURS.metalDark, 2, [-4, 4], [0, -1], [5, 4]);
            } else if (tool === 'shovel') {
                p.line(COLOURS.woodLight, 3, [0, -12], [0, 12]);
                p.line(COLOURS.woodDark, 3, [-4, -13], [4, -13]);
                p.shape(COLOURS.metal, [-5, 11], [5, 11], [4, 20], [0, 24], [-4, 20]);
            } else if (tool === 'weeder') { // a short handle and a forked blade
                p.line(COLOURS.woodLight, 4, [0, -7], [0, 5]);
                p.line(COLOURS.metal, 2.4, [0, 5], [0, 16]);
                p.line(COLOURS.metal, 2, [0, 16], [-3, 21]);
                p.line(COLOURS.metal, 2, [0, 16], [3, 21]);
            } else if (tool === 'shears') { // two long handles and a crossed pair of blades
                for (const side of [-1, 1]) {
                    p.line(COLOURS.woodLight, 2.6, [side * 4.5, -7], [0, 7]);
                    p.shape(side < 0 ? COLOURS.metal : COLOURS.metalDark, [side * 2, 6], [-side * 1, 6], [-side * 4.5, 20]);
                }
                p.blob(0, 7, 1.8, 1.8, COLOURS.metalDark);
            } else if (tool === 'hoe') {
                p.line(COLOURS.woodLight, 3, [0, -10], [0, 20]);
                p.shape(COLOURS.metal, [-1.5, 17], [10, 20], [10, 24], [-1.5, 22]);
            } else if (tool === 'sickle') { // a short handle and a blade that hooks around the crop
                p.shape(COLOURS.metal, [-1, 6], [6, 7.5], [10.5, 12], [11, 18], [7, 23.5], [0.5, 25.5], [-7, 23], [0, 22.5], [5, 20], [7, 16.5], [6, 13], [3, 10.5], [-1, 10]);
                p.line(COLOURS.woodLight, 4, [0, -6], [0, 8]);
            } else if (tool === 'sprinkler') { // its pipe on its legs, with the arms on top
                for (const side of [-1, 1]) p.line(COLOURS.woodLight, 2.6, [side * 1.5, 8], [side * 6, 18]);
                p.line(COLOURS.wood, 1.6, [-4, 14], [4, 14]);
                p.line(COLOURS.metalDark, 3.4, [0, 0], [0, 13]);
                p.line(COLOURS.metal, 2.4, [-8, 0], [8, 0]);
                for (const side of [-1, 1]) p.line(COLOURS.brass, 3, [side * 7.5, 0], [side * 10, -1.6]);
                p.blob(0, 0, 2.8, 2.6, COLOURS.barn);
            } else if (tool === 'panel') {
                p.shape(COLOURS.metal, [6, -3], [20, -9], [23, 5], [9, 11]);
                p.shape(COLOURS.cell, [7.6, -2], [18.8, -6.9], [21.3, 4.2], [10, 9]);
                p.line(COLOURS.cellLine, 0.9, [13.2, -4.4], [15.6, 6.6]);
                p.line(COLOURS.cellLine, 0.9, [8.8, 3.4], [20, -1.4]);
            } else if (tool === 'turbine') { // its blades, on a short mast
                p.line(COLOURS.metalDark, 3.4, [10, 12], [13, -10]);
                p.line(COLOURS.metal, 1.4, [9.4, 12], [12.4, -10]);
                for (const turn of [0.2, 2.3, 4.4]) p.leaf(13, -11, 13, 3.2, turn, COLOURS.android);
                p.blob(13, -11, 2.8, 2.8, COLOURS.light);
            } else if (tool === 'giantSprinkler') { // its red tank on its legs, with the arms on top
                for (const side of [-1, 1]) p.line(COLOURS.woodLight, 2.8, [side * 6.5, 10], [side * 7.5, 20]);
                p.line(COLOURS.wood, 1.6, [-6.5, 12.5], [7, 18]);
                p.line(COLOURS.wood, 1.6, [6.5, 12.5], [-7, 18]);
                p.box(COLOURS.barn, -8, 0, 16, 12, 1);
                p.box(COLOURS.barnDark, 3, 0, 5, 12, 1);
                p.box(COLOURS.metal, -8.5, 9.4, 17, 2, 0);
                p.box(COLOURS.water, -5, 2.4, 2.4, 6, 1);
                p.shape(COLOURS.roofLight, [-9.5, 1], [9.5, 1], [2.5, -4], [-2.5, -4]);
                p.line(COLOURS.metalDark, 2.6, [0, -3], [0, -7]);
                p.line(COLOURS.metal, 2.6, [-14, -7], [14, -7]);
                for (const side of [-1, 1]) p.line(COLOURS.brass, 3.4, [side * 13, -7], [side * 16, -8.6]);
                p.blob(0, -7, 3, 2.8, COLOURS.barn);
            } else if (tool === 'scarecrow') { // its post, with the shirt and the head on top
                p.line(COLOURS.woodDark, 3, [0, -6], [0, 20]);
                p.line(COLOURS.woodDark, 2.4, [-8, -2], [8, -2]);
                p.box(COLOURS.band, -5, -4, 10, 10, 2);
                p.blob(0, -9, 4.4, 4.4, COLOURS.straw);
                p.box(COLOURS.trunk, -6, -14, 12, 3.4, 1.5);
            } else if (tool === 'fertiliser') { // a small sack
                p.box(COLOURS.metal, -6, 1, 12, 15, 3);
                p.box(COLOURS.leaf, -6, 6, 12, 5, 0);
            }
        }

        /** The legs and the arm behind, then the body, the head and the arm in front with the tool. */
        function drawFront({ still, now, step, bob, held, swing, lit, light, boots, backpack }) {
            drawLegs(step, bob);
            if (boots) {
                drawBoot(-5 - step * 0.6, -Math.max(0, step), 1);
                drawBoot(6 + step * 0.6, -Math.max(0, -step), 1);
            } else {
                p.line(COLOURS.visor, 4, [-7 - step * 0.6, -Math.max(0, step)], [-3 - step * 0.6, -Math.max(0, step)]);
                p.line(COLOURS.visor, 4, [4 + step * 0.6, -Math.max(0, -step)], [8 + step * 0.6, -Math.max(0, -step)]);
            }
            ctx.translate(0, -bob);
            drawFarArm(step);
            if (backpack) { // what can be seen of it behind the body
                p.box(COLOURS.visor, -18, -34, 12, 20, 4);
                p.box(look.dark, -16.4, -31, 3, 14, 1.5);
                p.line(COLOURS.metal, 2, [-14.5, -34], [-14.5, -37.5]);
            }
            drawBody(-9, 21);
            if (backpack) for (const x of [-6.5, 9.6]) p.line(COLOURS.visor, 2.6, [x, -32], [x, -17]); // its straps
            p.box(COLOURS.visor, -3.5, -28, 11, 8, 2.5);
            p.blob(0, -24, 1.7, 1.7, lit ? COLOURS.leafLight : COLOURS.leafDark);
            p.blob(4.4, -24, 1.7, 1.7, COLOURS.eye);
            drawHead(-8, 19);
            p.box(COLOURS.visor, -4, -48, 14, 8.5, 4);
            const isBlinking = !still && now % 3700 < 130;
            for (const eye of [0, 6.4]) p.box(COLOURS.eye, eye - 1.4, isBlinking ? -44.4 : -46.4, 3, isBlinking ? 1 : 5, 1.4);
            drawHat(lit && light, false);
            drawToolArm(11.5, step, held, swing);
        }

        /**
         * The same from behind, with a big 01 on the back. It's turned a bit to the side like the front is, so there's a back
         * left and a back right too: the back points away from where it's going, and on the other side of it are its side,
         * the edge of the visor and the arm with the tool.
         */
        function drawBack({ step, bob, held, swing, lit, light, boots, backpack }) {
            drawLegs(step, bob);
            if (boots) {
                drawBoot(-5 - step * 0.6, -Math.max(0, step), 0);
                drawBoot(5 + step * 0.6, -Math.max(0, -step), 0);
            } else {
                p.line(COLOURS.visor, 4, [-6 - step * 0.6, -Math.max(0, step)], [-3 - step * 0.6, -Math.max(0, step) - 1.5]);
                p.line(COLOURS.visor, 4, [4 + step * 0.6, -Math.max(0, -step)], [7 + step * 0.6, -Math.max(0, -step) - 1.5]);
            }
            ctx.translate(0, -bob);
            drawFarArm(step);
            drawBody(-12, 18);
            if (backpack) drawBackpack(lit);
            else if (look.pattern) p.box(look.body, -11, -31, 16, 16, 4); // plain under the 01, so it can be read
            drawNumber(-3, -23);
            drawHead(-11, 16);
            p.box(COLOURS.visor, 7, -48, 4, 8.5, [3, 1, 1, 3]);
            if (!look.pattern) for (const y of [-44.5, -41.5]) p.line(look.dark, 1.4, [-7.5, y], [-0.5, y]); // the vents
            drawHat(lit && light, true);
            drawToolArm(9.5, step, held, swing, look.body);
        }

        function drawLegs(step, bob) {
            p.line(look.dark, 5, [-5, -13 - bob], [-5 - step * 0.6, -Math.max(0, step) - 1]);
            p.line(look.dark, 5, [5, -13 - bob], [5 + step * 0.6, -Math.max(0, -step) - 1]);
        }

        function drawFarArm(step) {
            p.line(look.dark, 4.5, [-11, -29], [-14 - step * 0.4, -18 + step * 0.4]);
        }

        /** The body, with the side that's turned to the camera from that x and that wide. The rest of it is in the shade. */
        function drawBody(x, width) {
            p.box(look.shade, -12, -33, 24, 22, 7);
            p.box(look.body, x, -33, width, 20, 7);
            drawPattern(x, -33, width, 20);
        }

        /** What a skin has painted on it, inside that part of the body or the head: stripes, spots, or a cow's patches. */
        function drawPattern(x, y, width, high) {
            if (look.pattern) paintPattern(ctx, look, x, y, width, high, 7);
        }

        /** One of the Jump Boots, with the ground under it at x, y: an orange boot on a spring. toe: how far it points to the side. */
        function drawBoot(x, y, toe) {
            p.line(COLOURS.metalDark, 1.5, [x - 3, y + 1], [x + 3, y - 0.4], [x - 3, y - 1.8], [x + 3, y - 3.2]);
            p.box(COLOURS.light, x - 3.6, y - 11, 7.2, 8, 2);
            p.box(COLOURS.light, x - 3.6, y - 7, 7.2 + toe * 3, 4, 1.8);
            p.box(COLOURS.visor, x - 4, y - 4, 8 + toe * 3, 1.8, 0.9);
            p.line(COLOURS.straw, 1.4, [x - 3, y - 9.4], [x + 3, y - 9.4]);
        }

        /** The Battery Backpack from behind: a dark case with a plate for the 01, three lamps and the plug a drone's cable goes in. */
        function drawBackpack(lit) {
            p.box(COLOURS.visor, -13.5, -36.5, 21, 23.5, 5);
            p.box(look.body, -11.5, -30.5, 17, 15, 3);
            [-8.5, -4.5, -0.5].forEach((x, n) => p.box(n < 2 || lit ? COLOURS.leafLight : COLOURS.leafDark, x, -34.6, 3, 2.2, 1));
            p.line(COLOURS.metal, 2, [-11, -36], [-11, -39.5]);
        }

        /** The neck and the head, the same way. */
        function drawHead(x, width) {
            p.line(look.dark, 4, [0, -33], [0, -36]);
            p.box(look.shade, -11, -52, 22, 17, 7);
            p.box(look.body, x, -52, width, 15.5, 7);
            drawPattern(x, -52, width, 15.5);
        }

        /** Its hat, with the antenna behind it, or through the straw hat. isLit: whether the lamp on the antenna is on. */
        function drawHat(isLit, isBack) {
            if (hat) {
                const [from, to] = hat.antenna;
                p.line(look.dark, 1.8, from, to);
                p.blob(to[0] + 0.4, to[1] - 1, 2.6, 2.6, isLit ? COLOURS.light : look.dark);
                hat.draw(p, hatLook, isBack, look.body);
                return;
            }
            strawHat(p, look.band);
            p.line(look.dark, 1.8, [5, -61], [8, -68]);
            p.blob(8.4, -69, 2.6, 2.6, isLit ? COLOURS.light : look.band);
        }

        /** The arm with the tool, from a shoulder that far to the side. Lighter on the back, where it's in front of the shaded side. */
        function drawToolArm(shoulder, step, held, swing, colour = look.shade) {
            ctx.save();
            ctx.translate(shoulder, -29);
            ctx.rotate(swing * -1.5 + (held ? -0.35 : 0) + step * 0.05);
            p.line(colour, 4.5, [0, 0], [1.5, 11]);
            ctx.translate(1.5, 12);
            if (held) {
                ctx.rotate(0.35 + swing * 0.5);
                drawTool(held);
            }
            p.blob(0, 0, 3, 3, look.dark);
            ctx.restore();
        }

        /** One digit of that number, that far to the side. */
        function drawDigit(digit, aside) {
            ctx.save();
            ctx.translate(aside, 0);
            if (digit === 0) {
                ctx.strokeStyle = look.number;
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.roundRect(1.75, -6, 6.5, 12, 3.2);
                ctx.stroke();
            } else if (digit === 2) {
                p.bend(look.number, 2.6, [2, -3.6], [5.4, -8.6], [7.6, -2.6]);
                p.line(look.number, 2.6, [7.6, -2.6], [2.2, 5.6], [8.4, 5.6]);
            } else p.line(look.number, digit === 1 ? 3 : 2.6, ...DIGITS[digit]);
            ctx.restore();
        }

        /** The red 01 on its back, with its middle there. Turned back when the android is mirrored, so it can always be read. */
        function drawNumber(x, y) {
            ctx.save();
            ctx.translate(x, y);
            ctx.scale(isLeft ? -0.85 : 0.85, 1); // a bit narrow, as the back is turned
            const unit = look.unit ?? 1; // the androids on the other farms have other numbers
            drawDigit(Math.floor(unit / 10), -8.75);
            drawDigit(unit % 10, 0);
            ctx.restore();
        }

        return (pose) => {
            look = pose.skin ? { ...PLAIN, ...pose.skin } : PLAIN;
            hat = HATS[pose.hat] ?? null;
            hatLook = pose.hatLook;
            isLeft = pose.isLeft;
            if (pose.away) drawBack(pose);
            else drawFront(pose);
        };
    }

    /**
     * A picture of the android for the Android popup, as big as the canvas is made (its width and height, with 80 world
     * pixels from top to bottom): its front, or its back with away. pose is androidPainter()'s, with only skin, hat, hatLook, light, boots and
     * backpack needed. isHead: only its head with the hat on, 42 world pixels from top to bottom.
     */
    function androidPicture(canvas, pose) {
        const ctx = canvas.getContext('2d');
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        const scale = canvas.height / (pose.isHead ? 42 : 80);
        ctx.setTransform(scale, 0, 0, scale, canvas.width / 2, canvas.height + (pose.isHead ? 33.5 : -7) * scale);
        pen(ctx).blob(0, 2, 16, 6, COLOURS.shadow);
        androidPainter(ctx)({ now: 0, step: 0, bob: 0, held: null, swing: 0, lit: true, still: true, isLeft: false, away: false, ...pose });
    }

    /** A hat on its own, as it hangs in the Android popup: 32 world pixels from top to bottom. hatLook: as in androidPicture(). band: the one on the straw hat (hat is null), or undefined for its own. */
    function hatPicture(canvas, hat, hatLook, band = COLOURS.band) {
        const ctx = canvas.getContext('2d');
        const scale = canvas.height / 32;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        const isLow = !hat || hat === 'flowers'; // these two are flat, so they're moved up to hang in the middle
        ctx.setTransform(scale, 0, 0, scale, canvas.width / 2 - 0.5 * scale, canvas.height + (isLow ? 40 : 43) * scale);
        ctx.lineCap = ctx.lineJoin = 'round';
        if (hat) HATS[hat].draw(pen(ctx), hatLook, false, hatLook.body);
        else strawHat(pen(ctx), band);
    }

    /**
     * A can of paint for the Android popup, 42 world pixels from top to bottom. skin: one of CONFIG.androidSkins, or undefined for plain white. isOpened: its
     * lid is off, and some has run down its side. hasBrush: the brush lies on it.
     */
    function paintPicture(canvas, skin, isOpened, hasBrush) {
        const ctx = canvas.getContext('2d');
        const scale = canvas.height / 42;
        const p = pen(ctx);
        const { body, shade, pattern, mark } = skin ?? { body: COLOURS.android, shade: COLOURS.androidShade };
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.setTransform(scale, 0, 0, scale, canvas.width / 2, canvas.height - 4.5 * scale);
        ctx.lineCap = ctx.lineJoin = 'round';
        p.blob(0, 0, 15, 4, COLOURS.metalDark);
        p.box(COLOURS.metal, -15, -27, 30, 27, 0);
        p.box(COLOURS.metalDark, 10, -27, 5, 27, 0);
        p.box(COLOURS.shine, -11, -27, 3, 27, 0);
        p.box(body, -15, -22, 30, 18, 0); // its label
        if (pattern) paintPattern(ctx, { pattern, mark }, -13, -22, 24, 18, 0);
        p.box(shade, 10, -22, 5, 18, 0);
        const handle = () => p.bend(COLOURS.visor, 1.3, [-15, -24], [0, -8], [15, -24]); // hangs down in front, also of the paint that has run down
        p.blob(0, -27, 15.6, 4.8, COLOURS.metalDark);
        p.blob(0, -27.8, 15.6, 4.8, COLOURS.metal);
        if (!isOpened) {
            p.blob(0, -28, 12.6, 3.6, COLOURS.metalDark);
            p.blob(0, -28.5, 12.2, 3.3, COLOURS.android);
            handle();
            return;
        }
        p.blob(0, -27.4, 13, 3.7, shade);
        p.blob(0, -27, 12.4, 3.1, body);
        for (const [x, long] of [[-10, 9], [-6.4, 14], [-3, 7]]) p.box(body, x, -25.6, 3.8, long, 1.9);
        handle();
        if (!hasBrush) return;
        p.line(COLOURS.woodDark, 3.4, [6, -30.4], [19, -35]);
        p.line(COLOURS.woodLight, 2, [6, -30.8], [19, -35.4]);
        p.shape(COLOURS.metal, [1.6, -31.8], [6.4, -33.4], [8, -29.4], [3, -27.6]);
        p.shape(body, [-6, -28.6], [1.8, -32], [3.2, -27.4], [-4, -25.8]);
        p.shape(shade, [-6, -28.6], [-2, -30.4], [-1, -26.4], [-4, -25.8]);
    }

    // ----- Niels, who owns the farm: an old man in a flat cap, a checked shirt, dungarees and wellingtons, with a stick for his back

    /**
     * Draws him on that canvas, with his feet at 0, 0: draw({away, step, bob, blinks, lantern}). It looks to the right, and the caller mirrors it.
     * away: his back is to the camera. step, bob: as the android's. blinks: his eyes are shut. lantern: he carries one, in the dark.
     * The farmers of the other farms are drawn the same way, in their own colours (see dressed() in the scene) and with a look of their own: {hat: "cap", "straw"
     * or "beanie", hasBeard, hasStick, hasLongHair}.
     */
    const NIELS = { hat: 'cap', hasBeard: true, hasStick: true, hasLongHair: false };

    function ownerPainter(ctx, look = NIELS) {
        const p = pen(ctx);

        function legs(step) {
            for (const [x, way] of [[-5, -1], [5, 1]]) {
                const [aside, up] = [x + way * step * 0.7, Math.max(0, -way * step)];
                p.line(COLOURS.denimDark, 8.4, [x, -24], [aside, -12 - up]);
                p.box(COLOURS.welly, aside - 4.6, -13 - up, 9.2, 13, 2.4);
                p.box(COLOURS.wellyDark, aside - 4.6, -2.8 - up, 9.2, 2.8, 1.2);
                p.box(COLOURS.wellyDark, aside - 4.9, -13.4 - up, 9.8, 2, 1);
            }
        }

        /** A sleeve from the shoulder to the hand, and the hand. */
        function arm([fromX, fromY], [byX, byY], [toX, toY], colour = COLOURS.shirt) {
            p.bend(colour, 6.4, [fromX, fromY], [byX, byY], [toX, toY]);
            p.blob(toX, toY, 3.3, 3.3, COLOURS.skin);
        }

        /** His shirt with its checks, wider at the bottom, as he has a belly. */
        function shirt() {
            p.shape(COLOURS.shirt, [-9.5, -47], [9.5, -47], [13, -39], [13.4, -28], [-12.4, -28], [-12, -39]);
            for (const x of [-7.4, -1.6, 4.2, 10]) p.line(COLOURS.check, 1.1, [x, -46], [x * 1.12, -29]);
            for (const y of [-43, -38]) p.line(COLOURS.check, 1.1, [-10.6, y], [11.6, y]);
        }

        function stick(x) {
            if (!look.hasStick) return;
            p.line(COLOURS.woodDark, 2.6, [x, -25], [x + 1.6, 0]);
            p.bend(COLOURS.woodDark, 2.6, [x, -25], [x - 0.6, -30.4], [x - 5, -28.4]);
        }

        function lamp(x, y) {
            p.bend(COLOURS.metalDark, 1.2, [x - 3, y + 4], [x, y - 3], [x + 3, y + 4]);
            p.box(COLOURS.metalDark, x - 4, y + 3.4, 8, 2.2, 1);
            p.box(COLOURS.golden, x - 3.2, y + 5.6, 6.4, 7, 1);
            p.box(COLOURS.sparkle, x - 1.4, y + 7, 2.8, 4.4, 1.4);
            p.box(COLOURS.metalDark, x - 4, y + 12.4, 8, 2.2, 1);
        }

        /** What's on the head. isBack: seen from behind. */
        function hat(isBack) {
            if (look.hat === 'straw') {
                p.blob(isBack ? 0 : 1, -62, 16.4, 4.4, COLOURS.strawDark);
                p.blob(isBack ? 0 : 1, -62.8, 15.6, 3.8, COLOURS.straw);
                p.box(COLOURS.straw, isBack ? -8 : -7, -72, 16, 10, [5, 5, 1, 1]);
                p.line(COLOURS.shirt, 2.6, [isBack ? -7.8 : -6.8, -64.4], [isBack ? 7.8 : 8.8, -64.4]);
            } else if (look.hat === 'beanie') {
                p.blob(isBack ? 0 : 0.8, -63.4, 10.4, 8, COLOURS.flatCap);
                p.box(COLOURS.flatCapDark, isBack ? -10.4 : -9.6, -64.4, 20.8, 4.6, 2);
                p.blob(isBack ? 0 : 0.8, -72, 3.2, 3, COLOURS.flatCapDark);
            } else if (isBack) {
                p.shape(COLOURS.flatCap, [-10, -59.4], [-10, -65.4], [-4.4, -69.6], [5, -69.4], [10.6, -65], [10.6, -59.8]);
                p.line(COLOURS.flatCapDark, 1.6, [-9.6, -59.8], [10.2, -60.2]);
            } else {
                p.shape(COLOURS.flatCap, [-9.4, -60.4], [-9.6, -65.4], [-4, -69.6], [5, -69.4], [11.4, -64.6], [11.4, -61.6]);
                p.shape(COLOURS.flatCapDark, [1, -62.4], [11.4, -64], [17, -60.4], [10, -60.6]);
                p.line(COLOURS.flatCapDark, 1.4, [-9.2, -61], [2, -61.8]);
            }
        }

        function front({ step, blinks, lantern }) {
            legs(step);
            if (look.hasLongHair) p.shape(COLOURS.hairDark, [-9.8, -62], [2, -64], [3, -46], [-3, -38.6], [-9.6, -39.6], [-12, -47]); // behind the shoulder
            arm([-10, -43], [-15, -34], [-12.6 - step * 0.4, -26]);
            shirt();
            p.box(COLOURS.denim, -12.2, -33, 25.4, 13, [3, 3, 5, 5]);
            p.box(COLOURS.denim, -5.6, -41, 14, 10, 2);
            for (const [from, to] of [[-7.6, -4.4], [9, 7.2]]) p.line(COLOURS.denim, 2.8, [from, -46.6], [to, -39]);
            for (const x of [-4.2, 7]) p.blob(x, -39.4, 1.2, 1.2, COLOURS.brass);
            p.box(COLOURS.denimLight, -2, -38, 7, 5, 1);
            p.line(COLOURS.denimDark, 1, [-11.6, -27.4], [12.6, -27.4]);
            // The head: the ear behind, then the beard all the way round, the face and the cap
            p.blob(-8.4, -56, 2.4, 3.2, COLOURS.skinDark);
            p.blob(1.4, -56, 9.6, 10.4, COLOURS.skin);
            if (look.hasLongHair) p.shape(COLOURS.hair, [-9.4, -63], [-2.4, -63], [-4, -56], [-4.6, -47], [-8, -40.6], [-11.4, -46], [-11, -56]);
            else if (!look.hasBeard) p.shape(COLOURS.hair, [-9, -63], [-3.4, -63], [-4.6, -57.4], [-7.6, -54.6], [-9.4, -57]);
            if (look.hasBeard) p.shape(COLOURS.hair, [-8.4, -57], [-6.6, -53.4], [2, -52.6], [10.6, -54], [11, -49], [7.4, -43.6], [2, -42], [-4.4, -44], [-8, -49.4]);
            if (look.hasBeard) {
                p.blob(5.6, -52, 5.2, 2.2, COLOURS.hairDark);
                p.blob(5.6, -52.8, 5.2, 2, COLOURS.hair);
            } else p.bend(COLOURS.mouth, 1.2, [2.8, -50.8], [6, -48.6], [9, -51.2]);
            p.blob(7.2, -55.4, 3, 2.5, COLOURS.skinDark);
            p.blob(6.8, -55.8, 2.6, 2.1, COLOURS.cheek);
            for (const x of [2, 9]) {
                if (blinks) p.line(COLOURS.visor, 1.1, [x - 1.2, -58.4], [x + 1.2, -58.4]);
                else p.blob(x, -58.6, 1.2, 1.5, COLOURS.visor);
                p.line(COLOURS.hair, 1.8, [x - 2, -61.4], [x + 1.6, -61.6]);
            }
            hat(false);
            const hand = [15.6 + step * 0.5, -29];
            if (lantern) lamp(-12.6 - step * 0.4, -26);
            stick(hand[0] + 0.6);
            arm([10, -43], [16.6, -38], hand);
        }

        function back({ step, lantern }) {
            legs(step);
            arm([10, -43], [15, -34], [13 + step * 0.4, -26]);
            shirt();
            p.box(COLOURS.denim, -12.6, -33, 25.4, 13, [3, 3, 5, 5]);
            for (const [from, to] of [[-7, 5], [8, -4]]) p.line(COLOURS.denim, 2.8, [from, -46.6], [to, -32]);
            for (const x of [-9, 2]) p.box(COLOURS.denimDark, x, -29.4, 7, 6, 1);
            p.blob(0, -56, 9.6, 10.4, COLOURS.hair);
            p.box(COLOURS.skinDark, -5, -49.6, 10, 4.4, 2);
            p.blob(9.4, -56, 2.2, 3, COLOURS.skin);
            if (look.hasLongHair) p.shape(COLOURS.hair, [-9.6, -58], [9.6, -58], [10.4, -46], [5, -37.6], [-5, -37.6], [-10.4, -46]);
            hat(true);
            const hand = [-15 - step * 0.4, -29];
            if (lantern) lamp(13 + step * 0.4, -26);
            stick(hand[0] - 0.4);
            arm([-10, -43], [-16.6, -38], hand);
        }

        return (pose) => {
            ctx.save();
            ctx.translate(0, -pose.bob);
            if (pose.away) back(pose);
            else front(pose);
            ctx.restore();
        };
    }

    /** The head of the farmer on one of the other farms for the box they talk in, as big as the canvas is made, with their own farm's grass behind. guest: as the scene's. */
    function farmerPicture(canvas, guest) {
        const ctx = canvas.getContext('2d');
        const isRobot = Boolean(guest.robot);
        const scale = canvas.height / 40;
        dress(guest, () => {
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.fillStyle = COLOURS.grass;
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.setTransform(scale, 0, 0, scale, canvas.width / 2 - (isRobot ? 0 : 1.4 * scale), canvas.height + (isRobot ? 33 : 37) * scale);
            ctx.lineCap = ctx.lineJoin = 'round';
            pen(ctx).blob(0, -44, 40, 12, COLOURS.grassOther);
            if (isRobot) androidPainter(ctx)({ now: 0, step: 0, bob: 0, held: null, swing: 0, lit: true, still: true, isLeft: false, away: false, skin: guest.robot, hat: null, hatLook: null, light: true });
            else ownerPainter(ctx, guest.farmer)({ away: false, step: 0, bob: 0, blinks: false, lantern: false });
        });
    }

    /** Draws something in the colours of the farm that's visited, which have the place of the ones in COLOURS until paint() is done. */
    function dress({ colours }, paint) {
        const usual = Object.fromEntries(Object.keys(colours).map((name) => [name, COLOURS[name]]));
        Object.assign(COLOURS, colours);
        try {
            paint();
        } finally {
            Object.assign(COLOURS, usual);
        }
    }

    // How his face looks in each mood: how far his brows go up in the middle and out at the sides, how open his eyes are, and how his mouth bends
    const FACES = {
        happy: { brows: [0, 1], eyes: 0.85, smile: 4 },
        proud: { brows: [-2.4, -2.4], eyes: 0.7, smile: 5.4 },
        sad: { brows: [-4, 2.4], eyes: 0.68, smile: -3 },
        worried: { brows: [-4.6, 1], eyes: 1, smile: -2 },
        surprised: { brows: [-6, -6], eyes: 1.3, smile: 0.6 },
    };

    /**
     * His face and shoulders for the box he talks in, as big as the canvas is made: 100 of its own pixels from top to bottom. face: {mood: one of
     * FACES, mouth: how open it is, 0 to 1, blinks: his eyes are shut, isNight}.
     */
    function ownerPicture(canvas, { mood = 'happy', mouth = 0, blinks = false, isNight = false } = {}) {
        const ctx = canvas.getContext('2d');
        const p = pen(ctx);
        const { brows: [inner, outer], eyes, smile } = FACES[mood] ?? FACES.happy;
        const scale = canvas.height / 100;
        ctx.setTransform(scale, 0, 0, scale, canvas.width / 2, 0);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        // His farm behind him: the sky and the meadow
        p.box(isNight ? '#22335c' : '#a9d8ef', -60, 0, 120, 100, 0);
        p.blob(-30, 84, 52, 26, isNight ? '#1d3b2c' : COLOURS.grassBlade);
        p.blob(36, 88, 50, 26, isNight ? '#18332a' : COLOURS.grass);
        // Shoulders, the shirt and the straps
        p.box(COLOURS.barn, -38, 78, 76, 40, [20, 20, 0, 0]);
        for (const x of [-30, -20, -10, 0, 10, 20, 30]) p.line(COLOURS.check, 1.8, [x, 80], [x, 100]);
        for (const y of [86, 95]) p.line(COLOURS.check, 1.8, [-37, y], [37, y]);
        for (const x of [-1, 1]) p.line(COLOURS.denim, 8, [x * 23, 80], [x * 18, 100]);
        // The head
        for (const x of [-1, 1]) {
            p.blob(x * 26, 48, 5.4, 7.4, COLOURS.skinDark);
            p.blob(x * 25, 48, 4, 5.6, COLOURS.skin);
            p.blob(x * 23.4, 38, 4, 7, COLOURS.hairDark);
        }
        p.blob(0, 46, 25, 28, COLOURS.skin);
        for (const x of [-1, 1]) {
            p.blob(x * 15, 54, 6, 4.4, COLOURS.cheek);
            for (const [y, long] of [[43, 3.4], [46, 2.6]]) p.line(COLOURS.skinDark, 1, [x * 20.4, y], [x * (20.4 + long), y - 1.4]);
        }
        // The beard, with the mouth in it
        ctx.beginPath();
        ctx.moveTo(-25.6, 48);
        ctx.bezierCurveTo(-24, 60, -17, 59, -10, 57.4);
        ctx.quadraticCurveTo(0, 55, 10, 57.4);
        ctx.bezierCurveTo(17, 59, 24, 60, 25.6, 48);
        ctx.bezierCurveTo(29, 72, 17, 90, 0, 91);
        ctx.bezierCurveTo(-17, 90, -29, 72, -25.6, 48);
        ctx.fillStyle = COLOURS.hair;
        ctx.fill();
        for (const [x, y, long] of [[-15, 72, 8], [-7, 79, 8], [0, 81, 8], [7, 79, 8], [15, 72, 8]]) p.bend(COLOURS.hairDark, 1.2, [x, y], [x * 0.9, y + long * 0.6], [x * 0.7, y + long]);
        const open = 1 + mouth * 6;
        ctx.beginPath();
        ctx.moveTo(-8.4, 67.4 - smile * 0.3);
        ctx.quadraticCurveTo(0, 67.4 + smile, 8.4, 67.4 - smile * 0.3);
        ctx.quadraticCurveTo(0, 67.4 + smile + open * 1.7, -8.4, 67.4 - smile * 0.3);
        ctx.fillStyle = ctx.strokeStyle = COLOURS.mouth;
        ctx.lineWidth = 1.6;
        ctx.fill();
        ctx.stroke();
        for (const x of [-1, 1]) { // the moustache
            p.leaf(x * 0.6, 60.4, 17, 6.4, x * 1.98, COLOURS.hairDark);
            p.leaf(x * 0.6, 59.4, 17, 6.2, x * 1.93, '#f6f3ec');
        }
        p.blob(0, 53, 6.4, 5.8, COLOURS.skinDark);
        p.blob(-0.4, 52.2, 5.8, 5.2, COLOURS.cheek);
        p.blob(-2, 50.6, 1.8, 1.4, COLOURS.shine);
        // The eyes and the brows
        for (const x of [-1, 1]) {
            if (blinks) {
                p.bend(COLOURS.skinDark, 1.8, [x * 11 - 4, 42.4], [x * 11, 44.6], [x * 11 + 4, 42.4]);
            } else {
                p.blob(x * 11, 42.4, 4.8, 4.2 * eyes, '#ffffff');
                p.blob(x * 11 - x * 0.6, 42.6, 2.5, Math.min(2.7, 3.8 * eyes), '#4c6f86');
                p.blob(x * 11 - x * 0.6, 42.6, 1.4, 1.5, COLOURS.visor);
                p.blob(x * 11 + 0.4, 41.6, 0.7, 0.7, '#ffffff');
                p.bend(COLOURS.skinDark, 1.4, [x * 11 - 5, 42.4 - 1.6 * eyes], [x * 11, 42.4 - 6 * eyes], [x * 11 + 5, 42.4 - 1.6 * eyes]);
            }
            p.bend(COLOURS.hair, 4, [x * 5.4, 35.4 + inner], [x * 11, 32 + (inner + outer) / 2], [x * 17.6, 36 + outer]);
        }
        // The cap
        ctx.beginPath();
        ctx.moveTo(-28, 32);
        ctx.bezierCurveTo(-34, 12, -16, 5, 0, 5);
        ctx.bezierCurveTo(16, 5, 34, 12, 28, 32);
        ctx.quadraticCurveTo(0, 22, -28, 32);
        ctx.fillStyle = COLOURS.flatCap;
        ctx.fill();
        for (const x of [-16, 0, 16]) p.bend(COLOURS.flatCapDark, 1, [x, 25.6], [x * 1.1, 14], [x * 0.3, 6]);
        p.blob(0, 6, 3.4, 1.8, COLOURS.flatCapDark);
        ctx.beginPath();
        ctx.moveTo(-27, 32.6);
        ctx.quadraticCurveTo(0, 18, 27, 32.6);
        ctx.quadraticCurveTo(0, 25.4, -27, 32.6);
        ctx.fillStyle = COLOURS.flatCapDark;
        ctx.fill();
    }

    globalThis.hbHubFarmScene = (canvas, R, CONFIG, guest = null) => {
        let ctx = canvas.getContext('2d', { alpha: false }); // the canvas, and its pen. Only onField() draws on another one for a moment
        let p = pen(ctx);
        const paintAndroid = androidPainter(ctx);
        const paintOwner = ownerPainter(ctx, guest?.farmer);
        const STRIDE = CONFIG.stride;
        const view = { width: 0, height: 0 }; // the canvas in CSS pixels, kept so it isn't asked for (and laid out) each frame
        let open = { left: 0, top: 0, width: 0, height: 0 }; // the part of it that no buttons are over, see resize()
        let middle = [0, 0]; // the middle of that part, where the camera's point is
        const camera = { x: 0, y: 0, scale: 1 };
        let target = null; // where the camera is gliding to, {x, y, scale, ms}. ms: how soft, GLIDE_MS or one of the others
        const speed = { x: 0, y: 0, zoom: 0 }; // how fast the camera's x, y and 1 / scale change now, a ms
        let drag = null; // while the picture is dragged: {x, y, path}, where the camera would be without an edge to stop at, and where it was lately: [time, x, y] each
        let isStill = false; // nothing glides (the Effects setting)
        const android = { x: 0, y: 0, goX: 0, goY: 0, left: false, away: false, tool: null, workAt: -Infinity, aim: [0, 0], from: [0, 0, 0], isBack: null }; // goX, goY: see steer(). away: its back is to the camera. isBack: which way the sickle goes, null for the first cut (see sickleSwing())
        let floats = []; // {x, y, text, colour, coins, born}, born null until it's drawn the first time
        let bits = []; // {x, y, aside, up, size, colour, born, lasts}, the same, and {turn, spin} when it's a leaf
        let drawn = 0;
        let zoomed = { scale: 0, at: 0 }; // when the scale last changed

        const place = (col, row) => [(col - row) * TILE_W / 2, (col + row) * TILE_H / 2];
        const placeOf = (tile) => place(tile % STRIDE, Math.floor(tile / STRIDE));
        const toWorld = (x, y, from = camera) => [(x - middle[0]) / from.scale + from.x, (y - middle[1]) / from.scale + from.y];

        /** The camera as if its point was in the middle of the whole canvas, for what's drawn over all of it: {x, y, scale}. */
        function centred() {
            const [x, y] = toWorld(view.width / 2, view.height / 2);
            return { x, y, scale: camera.scale };
        }

        let isMapping = false; // the map of the crops is drawn now, which is always as from far out (see drawMap())
        const isFar = () => isMapping || camera.scale < SCALE_FAR; // see "Far out"
        let isMarking = false; // the player marks tiles in the frame being drawn: the drone plan, or the drawing of a greenhouse
        let sight = [-Infinity, -Infinity, Infinity, Infinity]; // the world in the picture this frame (draw()): left, top, right, bottom

        /** Whether what stands on the tile with its middle there can be in the picture: a plant reaches up from its tile. */
        const isSeen = (x, y) => x > sight[0] - TILE_W && x < sight[2] + TILE_W && y > sight[1] - TILE_H && y < sight[3] + TILE_W * 1.5;
        /** The same for the big things on more than one tile, with the water of a giant sprinkler. */
        const isBigSeen = (x, y) => x > sight[0] - RIG.reach - TILE_W && x < sight[2] + RIG.reach + TILE_W && y > sight[1] - RIG.reach && y < sight[3] + HEART_BOX.height;
        let isPlainNow = false; // draw()'s plain, for the frame being drawn
        const isPlain = () => isPlainNow;

        // ----- The camera

        let patch = [1, 1]; // its columns and rows
        let edge = [0, 0, 0, 0]; // the patch's left, top, right and bottom, which the camera's middle stays inside
        let whole = 1; // the scale that shows the whole patch
        let reach = REACH[0]; // how far the android reaches in the game drawn last
        let pace = WALK; // how fast it walks in that game

        /** When buttons come or go (or the chat opens), the picture stays where it is, and glides over to the new middle from there. */
        function resize(part) {
            const isFirst = !view.width;
            view.width = canvas.clientWidth;
            view.height = canvas.clientHeight;
            open = part;
            const [x, y] = middle;
            middle = [open.left + open.width / 2, open.top + open.height / 2];
            if (isFirst || (middle[0] === x && middle[1] === y)) return;
            const to = { ms: GLIDE_MS, ...(target ?? camera) };
            camera.x += (middle[0] - x) / camera.scale;
            camera.y += (middle[1] - y) / camera.scale;
            if (drag) drag = null; // it goes on from here
            else target = to;
        }

        function measure(s) {
            const [cols, rows] = patch = R.size(s);
            reach = REACH[R.has(s, 'arms')];
            pace = R.wears(s, 'boots') ? WALK * BOOTS_WALK : WALK;
            edge = [-rows * TILE_W / 2, -TILE_H / 2, cols * TILE_W / 2, (cols + rows - 1) * TILE_H / 2];
            whole = Math.min(open.width / (edge[2] - edge[0] + TILE_W / 2), open.height / (edge[3] - edge[1] + TILE_H * 2));
        }

        function keepInside(at) {
            at.x = Math.min(edge[2], Math.max(edge[0], at.x));
            at.y = Math.min(edge[3], Math.max(edge[1], at.y));
            return at;
        }

        /** Sends the camera there: gliding, that soft (GLIDE_MS or one of the others), or at once without it. */
        function goTo({ x, y, scale }, ms = 0) {
            drag = null;
            target = ms ? { x, y, scale, ms } : null;
            if (ms) return; // from the speed it has already, so a new place on the way there doesn't give a jerk
            Object.assign(camera, { x, y, scale });
            Object.assign(speed, { x: 0, y: 0, zoom: 0 });
        }

        /**
         * Moves the camera on towards its target, like something on a spring that's just stiff enough not to swing past: it starts
         * softly, and slows down before it's there. It's the same at every frame rate. What moves is 1 / scale and not the scale, as then
         * the point that's zoomed around stays in the same place on the screen all the way.
         */
        function glide(now, still) {
            isStill = still;
            if (!target) return;
            const { ms } = target;
            const time = Math.min(100, Math.max(0, now - drawn));
            const left = Math.exp(-time / ms);
            const next = (key, is, to) => {
                const push = speed[key] + (is - to) / ms;
                speed[key] = (speed[key] - push * time / ms) * left;
                return to + (is - to + push * time) * left;
            };
            const x = next('x', camera.x, target.x);
            const y = next('y', camera.y, target.y);
            const scale = 1 / Math.max(1 / SCALE_MAX, next('zoom', 1 / camera.scale, 1 / target.scale));
            Object.assign(camera, { x, y, scale });
            const isThere = Math.abs(target.scale - scale) < 0.001 && Math.hypot(target.x - x, target.y - y) * scale < 0.3 && Math.hypot(speed.x, speed.y) * scale < 0.01;
            if (still || isThere) goTo(target);
        }

        /** How far down the power house and the picnic table's lawn go, for the ones that are there: on a 10x10 farm that's a bit past its front corner. */
        const frontsOf = (s) => [
            R.has(s, 'powerHouse') ? place(...powerSpot(s).map((at, n) => at + [powerWide(R.has(s, 'powerHouse')), POWER_HOUSE.half[1]][n] + 0.24))[1] - TILE_H / 2 : -Infinity,
            s.vines.won > 0 ? place(patch[0] + ROAD.aside + PICNIC.at[0], PICNIC.at[1])[1] + PICNIC.lawn * TILE_H / 2 - TILE_H / 2 : -Infinity,
        ];

        function fit(s, isGliding = false, isWhole = false) {
            measure(s);
            const right = edge[2] + (R.has(s, 'truck') && view.width >= SMALL ? ROADSIDE : 0);
            const hasLab = R.has(s, 'lab') && view.width >= SMALL;
            const labTop = place(...LAB.at)[1] + LAB.tower.at[1] - LAB.tower.high - TILE_H / 2; // with its antenna
            const front = view.width < SMALL ? edge[3] : Math.max(edge[3], ...frontsOf(s)); // the patch's front corner, or what stands further down than that
            const all = Math.min(whole, open.width / (right - edge[0] + TILE_W / 2), hasLab ? open.height / (front - labTop + TILE_H / 2) : Infinity);
            const scale = Math.min(SCALE_FIT, Math.max(isWhole ? Math.min(SCALE_MIN, all) : SCALE_FAR, all));
            let y = (edge[1] + edge[3]) / 2 - TILE_H / 4;
            // Up to the lab, but no further than the patch's front corner stays in the picture when there isn't room for both
            if (hasLab) y = Math.max(edge[1], (labTop + front) / 2, Math.min(y, edge[3] + TILE_H / 2 - open.height / 2 / scale));
            // Before the truck, the patch is in the middle, and only as far to the left of it as there's room for when that shows more of Niels' house
            const half = open.width / 2 / scale;
            const x = view.width < SMALL || right > edge[2] ? (edge[0] + right) / 2 : Math.max((edge[0] + right) / 2, Math.min(edge[2] + ROADSIDE - half, edge[0] - TILE_W / 4 + half));
            goTo({ x, y, scale }, isGliding ? GLIDE_MS : 0);
        }

        /** How far out it zooms. A small patch doesn't get tiny, and a big one can be seen whole, also when that's further out than SCALE_MIN (a 60x60 farm on a small screen). */
        const leastScale = () => Math.max(Math.min(SCALE_MIN, whole), Math.min(SCALE_FAR * 0.8, whole * 0.5));

        function zoom(factor, x = null, y = null, isGliding = false) {
            const from = target ?? camera; // so a few turns of the wheel add up
            const scale = Math.min(SCALE_MAX, Math.max(leastScale(), from.scale * factor));
            const to = { x: from.x, y: from.y, scale };
            if (x !== null) { // what's under the mouse in the picture now is still there when the zoom is over
                const [worldX, worldY] = toWorld(x, y);
                Object.assign(to, { x: worldX - (x - middle[0]) / scale, y: worldY - (y - middle[1]) / scale });
            }
            goTo(keepInside(to), isGliding ? ZOOM_MS : 0);
        }

        function grab() {
            if (target?.ms !== SLIDE_MS) return false;
            goTo(camera);
            return true;
        }

        /** The picture follows the finger exactly. Past the edge it stands still, and the finger has to come back to where that was before it moves again. */
        function pan(x, y) {
            const { path, ...from } = drag ?? { x: camera.x, y: camera.y, path: [] };
            const at = { x: from.x - x / camera.scale, y: from.y - y / camera.scale };
            goTo(keepInside({ ...at, scale: camera.scale }));
            const now = performance.now();
            drag = { ...at, path: [...path.filter(([time]) => now - time < DRAG_MS), [now, camera.x, camera.y]] };
        }

        function drop() {
            if (!drag) return;
            const now = performance.now();
            const [first] = drag.path.filter(([time]) => now - time < DRAG_MS); // none when the finger lay still before it let go
            drag = null;
            if (!first || isStill) return;
            const part = SLIDE_MS / Math.max(16, now - first[0]);
            const to = keepInside({ x: camera.x + (camera.x - first[1]) * part, y: camera.y + (camera.y - first[2]) * part, scale: camera.scale });
            if (Math.hypot(to.x - camera.x, to.y - camera.y) * camera.scale < SLIDE_LEAST) return;
            goTo(to, SLIDE_MS);
            Object.assign(speed, { x: (to.x - camera.x) / SLIDE_MS, y: (to.y - camera.y) / SLIDE_MS }); // the drag's, so it only slows down from here
        }

        /** Moves the camera that many CSS pixels right and down, the way the keys point. A zoom that's gliding goes on meanwhile. */
        function slide(x, y) {
            const from = target ?? camera;
            goTo(keepInside({ x: from.x + x / from.scale, y: from.y + y / from.scale, scale: from.scale }), ZOOM_MS);
        }

        /** The tile under the cross in the middle of the picture (or the nearest one), which the keys work on while the player marks tiles. */
        const middleTile = (s) => nearestTile(s, ...middle);

        function lookAt(tile) {
            const [x, y] = placeOf(tile);
            goTo({ x, y, scale: Math.max(camera.scale, 1) }, GLIDE_MS);
        }

        /**
         * The camera follows the android while it walks, with the android in the middle, so there's as much to see ahead as behind. It stops
         * where the patch does (and a tile more), so the picture isn't half full of meadow, and the android walks on towards the edge. When
         * there's room for the whole patch, across or down, the camera doesn't move that way at all. On a small picture the android is
         * always in the middle, so the tiles it can reach aren't under the stick.
         */
        function follow() {
            if (drag) return; // the player is looking around
            const { x, y, scale } = target ?? camera;
            const along = (is, to, from, end, room, tile) => {
                if (view.width < SMALL) return to;
                const half = room / 2 / scale;
                const near = half - tile / 4; // the same room beside the patch as in fit(), so the first step doesn't move the picture. That's often exactly enough, hence the bit for rounding
                if (end - from <= near * 2 + 0.01) return Math.min(from + near, Math.max(end - near, is));
                return Math.min(end - half + tile, Math.max(from + half - tile, to));
            };
            const at = { x: along(x, android.x, edge[0], edge[2], open.width, TILE_W), y: along(y, android.y, edge[1], edge[3], open.height, TILE_H * 1.5), scale };
            if (at.x !== x || at.y !== y) goTo(at, GLIDE_MS);
        }

        /** The column and row at a point on the canvas, also outside the patch. */
        function cellAt(x, y) {
            const [worldX, worldY] = toWorld(x, y);
            return [Math.floor(worldX / TILE_W + worldY / TILE_H + 0.5), Math.floor(worldY / TILE_H - worldX / TILE_W + 0.5)];
        }

        function nearestTile(s, x, y) {
            const [col, row] = cellAt(x, y).map((at, n) => Math.min(R.size(s)[n] - 1, Math.max(0, at)));
            return row * STRIDE + col;
        }

        function tileAt(s, x, y) {
            const [col, row] = cellAt(x, y);
            if (col < 0 || row < 0 || col >= STRIDE || row >= STRIDE) return -1;
            return s.tiles[row * STRIDE + col] ? row * STRIDE + col : -1;
        }

        function pointOf(tile) {
            const [x, y] = placeOf(tile);
            return [(x - camera.x) * camera.scale + middle[0], (y - camera.y) * camera.scale + middle[1]];
        }

        // ----- Small pictures, drawn once and copied to every tile that needs them. They're drawn at the size they're shown,
        // as copying one without stretching it is a lot faster. While zooming the ones there are get stretched, and when the
        // zoom is over they're drawn again, a few in each frame

        const pictures = new Map(); // a name => {canvas, scale}
        let pictureScale = 0; // device pixels for a world pixel, the size they should have
        let lens = [1, 0, 0]; // the canvas' own, in this frame
        let redraws = 0; // how many can still be drawn again in this frame
        let mustBeSharp = false; // now they're for a picture that's kept, so there's no later frame to draw them again for
        let isBlurry = false; // something in this frame is still stretched, or not drawn yet

        /** The picture with that name, which covers box (in world pixels around the tile's middle). paint(brush) draws it. */
        function pictureOf(name, box, paint) {
            const kept = pictures.get(name);
            if (kept && (kept.scale === pictureScale || (!mustBeSharp && redraws-- <= 0))) {
                if (kept.scale !== pictureScale) isBlurry = true;
                return kept;
            }
            const picture = { canvas: document.createElement('canvas'), scale: pictureScale };
            picture.canvas.width = Math.ceil(box.width * pictureScale);
            picture.canvas.height = Math.ceil(box.height * pictureScale);
            const brush = picture.canvas.getContext('2d');
            brush.scale(pictureScale, pictureScale);
            brush.translate(-box.left, -box.top);
            brush.lineCap = 'round';
            paint(brush);
            pictures.set(name, picture);
            return picture;
        }

        /** From the world to the pixels of a canvas that size, with that camera in the middle: [scale, right, down]. */
        const lensOf = ({ x, y, scale }, ratio, { width, height }) => [scale * ratio, width / 2 - x * scale * ratio, height / 2 - y * scale * ratio];

        /** The same, moved to the nearest whole pixel, so the ground and all that's copied onto it move together, and not each at its own time. */
        const wholeLens = ([scale, right, down]) => [scale, Math.round(right), Math.round(down)];

        function lookThrough(brush, [scale, right, down]) {
            brush.setTransform(scale, 0, 0, scale, right, down);
        }

        /** The part of the world in that part of a picture with that lens: [left, top, right, bottom] both. */
        const worldIn = ([left, top, right, bottom], [scale, aside, down]) => [(left - aside) / scale, (top - down) / scale, (right - aside) / scale, (bottom - down) / scale];

        /**
         * Keeps a picture that's bigger than the canvas (the ground's or the field's) around where the camera is, as long as it has the camera's scale: what's
         * in it is moved, by whole pixels, and only the strips that are new in it are drawn, with paint([left, top, right, bottom]). So a frame costs what the camera moved in
         * it, and none has to draw it all. one: {canvas, brush, lens}. Its lens is moved along.
         */
        function moveAlong(one, paint) {
            const { canvas: picture, brush } = one;
            const { width, height } = picture;
            const [aside, down] = [[width, canvas.width], [height, canvas.height]].map(([size, seen], n) => {
                const room = (size - seen) / 2;
                const far = Math.round(lens[n + 1] - one.lens[n + 1] + room);
                return Math.abs(far) > room * 0.7 ? far : 0; // a wide strip now and then costs less than thin ones all the time, as moving the picture takes a while without a graphics card
            });
            if (!aside && !down) return;
            one.lens = [one.lens[0], one.lens[1] + aside, one.lens[2] + down];
            if (Math.abs(aside) >= width || Math.abs(down) >= height) {
                paint([0, 0, width, height]);
                return;
            }
            brush.save();
            brush.setTransform(1, 0, 0, 1, 0, 0);
            brush.globalCompositeOperation = 'copy';
            brush.drawImage(picture, aside, down);
            brush.restore();
            if (down) paint(down > 0 ? [0, 0, width, down] : [0, height + down, width, height]);
            const [top, bottom] = [Math.max(0, down), height + Math.min(0, down)];
            if (aside) paint(aside > 0 ? [0, top, aside, bottom] : [width + aside, top, width, bottom]);
        }

        // ----- Far out. Zoomed out (isFar()) it's the same farm, but with thousands of tiles in the picture instead of a few hundred, so
        // it takes shortcuts with what can't be seen from there:
        // - What stands on the tiles is a picture of its own (field), a bit bigger than the canvas, that's moved and stretched along with the camera
        //   as the ground is. A new one is always being drawn, some rows of tiles in each frame (FIELD_PARTS), and takes over when it's done, a few
        //   times a second. A tile the player or a drone changes is drawn again at once (mendField()), and so is what comes into it when the
        //   camera moves (moveAlong()). Where there's nothing of it yet, as when zooming out, the map is shown until there is: a small picture of all the tiles
        //   (MAP_SCALE), that's always being drawn too, but slowly, also up close (drawMap())
        // - Around the android, Niels, a crow, a mole, a golden crop and the roots there's a hole in that picture, where the tiles are drawn
        //   in every frame as they are up close, so those still stand between the crops. Sprinklers' arms and turbines' blades turn on top of it
        // - Tiles that are only small pictures are copied after each other without moving the pen to the world and back for each (goFlat())
        // - All the sprinklers of a kind turn alike, so their water is drawn once in each frame and then copied to them (drawAllWater())
        // - Ripe crops don't hop, no water drips from the hoses in the greenhouses, and no rain runs down their glass: that's less than a pixel

        let isFlat = false; // whether the pen of ctx is on the canvas' own pixels now, and not in the world

        const FIELD_PARTS = 16; // a new picture of the field is drawn over this many frames,
        const FIELD_MS = 1000; // or fewer when they're slow, so it takes at most about this long
        const FIELD_FIRST = 10; // and over this many when the one that's shown is blurry, or doesn't have all there is to see
        const MAP_SCALE = 0.5; // pixels for a world pixel in the map, at every sharpness
        const MAP_FIRST = 60; // the first map is drawn over this many frames,
        const MAP_PARTS = 600; // and each of the next ones over this many
        const FIELD_MARGIN = 0.15; // as MARGIN
        const FIELD_UP = 270; // world pixels: nothing on a tile is higher (that's the heart), and nothing goes
        const FIELD_DOWN = 90; // further down than this

        let field = null; // the picture that's shown: {canvas, brush, pen, lens, sees, key, row, later, ...LISTS}, see startField()
        let next = null; // and the one that's being drawn
        let fieldDrawn = 0; // when it was worked on last
        let map = null; // the map that's shown when it's needed, as field,
        let nextMap = null; // and the one that's being drawn
        let watched = new Map(); // the tiles the player and the drones are at => how they were in the last frame

        /** An empty picture of the field for where the camera is now. sees: the part of the world in it. row: the row across the farm (column + row) to go on from. turning: [RIG, SPRINKLER or TURBINE, x, y, tile] of what turns on top. */
        function startField(ratio, key) {
            const picture = field?.canvas === fields[0] ? fields[1] : fields[0];
            Object.assign(picture, { width: Math.ceil(view.width * (1 + 2 * FIELD_MARGIN) * ratio), height: Math.ceil(view.height * (1 + 2 * FIELD_MARGIN) * ratio) }); // which also clears it
            return emptyField(picture, wholeLens(lensOf(centred(), ratio, picture)), key);
        }

        /** The same for a map, which has all the tiles. */
        function startMap(key) {
            const picture = map?.canvas === maps[0] ? maps[1] : maps[0];
            const [left, top, right, bottom] = [edge[0] - TILE_W, edge[1] - FIELD_UP, edge[2] + TILE_W, edge[3] + FIELD_DOWN];
            Object.assign(picture, { width: Math.ceil((right - left) * MAP_SCALE), height: Math.ceil((bottom - top) * MAP_SCALE) });
            return emptyField(picture, wholeLens([MAP_SCALE, -left * MAP_SCALE, -top * MAP_SCALE]), key);
        }

        function emptyField(picture, own, key) {
            const brush = picture.getContext('2d');
            const sees = worldIn([0, 0, picture.width, picture.height], own);
            Object.assign(brush, { lineCap: 'round', lineJoin: 'round' });
            return { canvas: picture, brush, pen: pen(brush), lens: own, sees, key, row: rowsIn(sees)[0], later: new Map(), stars: [], glows: [], embers: [], titans: new Set(), turning: [], isBlurry: false };
        }

        const fields = [document.createElement('canvas'), document.createElement('canvas')]; // the one that's shown and the one that's being drawn
        const maps = [document.createElement('canvas'), document.createElement('canvas')]; // the same for the map

        /** The first and the last row across the farm with something in that part of the world. */
        const rowsIn = ([, top, , bottom]) => [Math.max(0, Math.floor((top - FIELD_DOWN) / TILE_H * 2)), Math.min(patch[0] + patch[1] - 2, Math.ceil((bottom + FIELD_UP) / TILE_H * 2))];

        /**
         * Does that with everything that's drawn going to that picture of the field, where only what's in the part sees of the world is needed.
         * one.isBlurry: some of the small pictures in it are stretched, as they weren't drawn again yet after a zoom.
         */
        function onField(one, sees, paint) {
            const wasBlurry = isBlurry;
            isBlurry = false;
            const screen = [ctx, p, lens, sight, stars, glows, embers, titans];
            [ctx, p, lens, sight, stars, glows, embers, titans] = [one.brush, one.pen, one.lens, sees, one.stars, one.glows, one.embers, one.titans];
            lookThrough(ctx, lens);
            paint();
            [ctx, p, lens, sight, stars, glows, embers, titans] = screen;
            one.isBlurry ||= isBlurry;
            isBlurry = wasBlurry;
        }

        /** Draws that part (up to 1) of the field's picture, from where it was, and gives back whether it's done. drawTiles: draw()'s. */
        function paintField(one, part, drawTiles) {
            const [first, last] = rowsIn(one.sees);
            if (one.row <= last) {
                const across = (one.sees[2] - one.sees[0]) / TILE_W + 1;
                const tilesIn = (row) => Math.max(1, Math.min(across, row + 1, patch[0] + patch[1] - 1 - row));
                let all = 0;
                for (let row = first; row <= last; row++) all += tilesIn(row);
                const from = one.row;
                for (let left = all * part; one.row <= last && left > 0; one.row++) left -= tilesIn(one.row);
                onField(one, one.sees, () => drawTiles([], { from, to: one.row - 1, later: one.later, turning: one.turning, isField: true }));
                one.sparkles = one.stars.length;
                if (part < 1) return false;
            }
            // Then the sparkles, on top of it all: there can be thousands, so not all in one frame either, but in half as many as the tiles
            const some = one.stars.splice(0, part < 1 ? Math.ceil(one.sparkles * part * 2) : Infinity);
            onField({ ...one, stars: some }, one.sees, drawStars);
            if (one.stars.length) return false;
            one.row = Infinity; // also for what comes into it later
            return true;
        }

        /** Draws that part of the field's picture again, [left, top, right, bottom] in its own pixels: only as far as it has come, when it isn't done. Gives back what turns there, as in startField(). */
        function fillField(one, [left, top, right, bottom], drawTiles) {
            const sees = worldIn([left, top, right, bottom], one.lens);
            const [from, to] = rowsIn(sees);
            const part = { ...one, stars: [], glows: [], embers: [], turning: [] };
            onField(part, sees, () => {
                ctx.save();
                ctx.setTransform(1, 0, 0, 1, 0, 0);
                ctx.beginPath();
                ctx.rect(left, top, right - left, bottom - top);
                ctx.clip();
                ctx.clearRect(left, top, right - left, bottom - top);
                lookThrough(ctx, lens);
                drawTiles([], { from, to: Math.min(to, one.row - 1), turning: part.turning, isField: true });
                drawStars();
                ctx.restore();
            });
            return part;
        }

        /** Tile i has changed: draws what's around it again in the pictures of the field and the maps, as far as they have come. */
        function mendField(i, drawTiles) {
            const [x, y] = placeOf(i);
            for (const one of [field, next, map, nextMap]) {
                if (!one) continue;
                isMapping = one === map || one === nextMap;
                const [scale, right, down] = one.lens;
                const [left, top] = [Math.floor((x - 60) * scale + right), Math.floor((y - 120) * scale + down)];
                const { turning } = fillField(one, [left, top, left + Math.ceil(120 * scale) + 1, top + Math.ceil(160 * scale) + 1], drawTiles);
                one.turning = [...one.turning.filter(([, , , tile]) => tile !== i), ...turning.filter(([, , , tile]) => tile === i && i % STRIDE + Math.floor(i / STRIDE) < one.row)];
            }
            isMapping = false;
        }

        /** The ones in more that aren't in all yet, by where they are: [x, y, ...] each. */
        function newOnes(all, more) {
            const had = new Set(all.map(([x, y]) => `${x} ${y}`));
            return more.filter(([x, y]) => !had.has(`${x} ${y}`));
        }

        /** Moves the field's picture along with the camera (moveAlong()), with what glows and turns in the strips that are new. */
        function moveField(drawTiles) {
            moveAlong(field, (part) => {
                const { glows: glowing, embers: glimmering, turning, isBlurry: isStretched } = fillField(field, part, drawTiles);
                field.isBlurry ||= isStretched;
                field.glows = [...field.glows, ...newOnes(field.glows, glowing)];
                field.embers = [...field.embers, ...newOnes(field.embers, glimmering)];
                const had = new Set(field.turning.map(([, , , tile]) => tile));
                field.turning = [...field.turning, ...turning.filter(([, , , tile]) => !had.has(tile))];
            });
            field.sees = worldIn([0, 0, field.canvas.width, field.canvas.height], field.lens);
        }

        /**
         * The holes in the field's picture, in the canvas' own pixels: [left, top, right, bottom] each. Those that touch are one, so nothing is drawn twice.
         * live: how much of the world each thing that's drawn in every frame can cover, the same way.
         */
        function holesFor(live) {
            const [scale, right, down] = lens;
            const holes = [];
            for (const box of live) {
                let hole = [Math.floor(box[0] * scale + right), Math.floor(box[1] * scale + down), Math.ceil(box[2] * scale + right), Math.ceil(box[3] * scale + down)]
                    .map((at, side) => Math.min([canvas.width, canvas.height][side % 2], Math.max(0, at)));
                if (hole[0] >= hole[2] || hole[1] >= hole[3]) continue; // outside the picture
                for (let n = 0; n < holes.length; n++) {
                    const other = holes[n];
                    if (other[0] > hole[2] || other[2] < hole[0] || other[1] > hole[3] || other[3] < hole[1]) continue;
                    hole = [Math.min(hole[0], other[0]), Math.min(hole[1], other[1]), Math.max(hole[2], other[2]), Math.max(hole[3], other[3])];
                    holes.splice(n, 1);
                    n = -1; // it's bigger now, so it can touch one it didn't before
                }
                holes.push(hole);
            }
            return holes;
        }

        /** Draws the tiles that have changed since the last frame again, of the ones that are watched for it. near: those. */
        function watchTiles(s, near, drawTiles) {
            const isNow = new Map([...near].map((i) => [i, JSON.stringify(s.tiles[i])]));
            for (const [i, tile] of isNow) if (watched.has(i) && watched.get(i) !== tile) mendField(i, drawTiles);
            watched = isNow;
        }

        /** Draws a bit more of the next map, so there's always one that isn't old when the player zooms out. */
        function drawMap(bars, drawTiles) {
            const key = [...patch, bars, isPlain()].join();
            if (map?.key !== key) map = null;
            if (nextMap?.key !== key) nextMap = startMap(key);
            isMapping = true;
            if (paintField(nextMap, 1 / (map ? MAP_PARTS : MAP_FIRST), drawTiles)) [map, nextMap] = [nextMap, null];
            isMapping = false;
        }

        /** What's on the tiles, far out. live: see holesFor(). */
        function drawField(s, now, still, ratio, { bars, live, walkers, drawTiles }) {
            const key = [...patch, bars, ratio, isPlain(), view.width, view.height].join();
            if (field && field.key !== key) field = null;
            if (next && (next.key !== key || next.lens[0] !== lens[0])) next = null;
            if (lens[0] === pictureScale) next ??= startField(ratio, key); // and not in the middle of a zoom
            if (field?.lens[0] === lens[0]) moveField(drawTiles);
            const [left, top, right, bottom] = [Math.max(sight[0], edge[0] - TILE_W), Math.max(sight[1], edge[1] - FIELD_UP), Math.min(sight[2], edge[2] + TILE_W), Math.min(sight[3], edge[3] + FIELD_DOWN)];
            const isAll = () => field && (left >= right || top >= bottom || (field.sees[0] <= left && field.sees[1] <= top && field.sees[2] >= right && field.sees[3] >= bottom));
            if (next && paintField(next, Math.min(1, Math.max(1 / (isAll() && !field.isBlurry ? FIELD_PARTS : FIELD_FIRST), (now - fieldDrawn) / FIELD_MS)), drawTiles)) {
                [field, next] = [next, null];
                moveField(drawTiles); // the camera may have moved while it was drawn
            }
            if (!isAll() && !map) { // the farm was only just opened
                next = null;
                field = startField(ratio, key);
                paintField(field, 1, drawTiles);
            }
            fieldDrawn = now;
            if (field?.lens[0] !== lens[0] || field.isBlurry) isBlurry = true;

            const holes = holesFor(live);
            /** Copies that picture of the tiles to that part of the canvas, and with isAround to all but that. */
            const copy = (one, [fromX, fromY, toX, toY], isAround) => {
                ctx.save();
                ctx.setTransform(1, 0, 0, 1, 0, 0);
                for (const [isOut, boxes] of [[isAround, [[fromX, fromY, toX, toY]]], [true, holes]]) {
                    ctx.beginPath();
                    if (isOut) ctx.rect(0, 0, canvas.width, canvas.height);
                    for (const [x, y, farX, farY] of boxes) ctx.rect(x, y, farX - x, farY - y);
                    ctx.clip('evenodd');
                }
                const [x, y, stretch] = spotOn(one);
                if (stretch === 1) ctx.drawImage(one.canvas, Math.round(x), Math.round(y));
                else ctx.drawImage(one.canvas, x, y, one.canvas.width * stretch, one.canvas.height * stretch);
                ctx.restore();
            };
            const hasAll = isAll();
            let part = [0, 0, canvas.width, canvas.height]; // the part of the canvas that field covers
            if (!hasAll) {
                const [x, y, stretch] = field ? spotOn(field) : [0, 0, 0];
                if (field) part = [Math.max(0, Math.ceil(x)), Math.max(0, Math.ceil(y)), Math.min(canvas.width, Math.floor(x + field.canvas.width * stretch)), Math.min(canvas.height, Math.floor(y + field.canvas.height * stretch))];
                if (!field || part[0] >= part[2] || part[1] >= part[3]) part = [0, 0, 0, 0];
                copy(map, part, true);
            }
            if (part[2]) copy(field, part, false);
            const whole = sight;
            for (const [from, high, to, low] of holes) {
                ctx.save();
                ctx.setTransform(1, 0, 0, 1, 0, 0);
                ctx.beginPath();
                ctx.rect(from, high, to - from, low - high);
                ctx.clip();
                lookThrough(ctx, lens);
                sight = worldIn([from, high, to, low], lens);
                const [first, last] = rowsIn(sight);
                const left = [...walkers];
                drawTiles(left, { from: first, to: last });
                for (const [, drawWalker] of left) drawWalker();
                drawStars();
                ctx.restore();
            }
            sight = whole;
            const full = hasAll ? field : map; // the one with all there is to see now
            [glows, embers, titans] = [full.glows, [...full.embers], full.titans];
            const turning = full.turning.filter(([rig, x, y, i]) => { const tile = s.tiles[i].vine?.under ?? s.tiles[i]; return isBigSeen(x, y) && (rig === SPRINKLER ? tile.sprinkler : rig === RIG ? tile.giantSprinkler === 2 : tile.turbine === 2); });
            for (const [rig, atX, atY, i] of turning) {
                if (rig !== TURBINE) drawArms(rig, atX, atY, whenOn(i, now), still);
                else drawBlades(atX, atY);
            }
            return turning;
        }

        /** From here only pictures and bars are drawn (copyPicture() and drawBar()), until leaveFlat(). */
        function goFlat() {
            if (isFlat) return;
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            isFlat = true;
        }

        function leaveFlat() {
            if (!isFlat) return;
            isFlat = false;
            lookThrough(ctx, lens);
        }

        /** Copies a picture to that point in the world: pixel for pixel when it has the right size. */
        function copyPicture(brush, lens, { canvas: picture, scale }, box, x, y) {
            const [now, right, down] = lens;
            if (isFlat && brush === ctx) {
                const [left, top] = [Math.round((x + box.left) * now + right), Math.round((y + box.top) * now + down)];
                if (scale === now) brush.drawImage(picture, left, top);
                else brush.drawImage(picture, left, top, picture.width * now / scale, picture.height * now / scale);
                return;
            }
            if (scale !== now) {
                brush.drawImage(picture, x + box.left, y + box.top, picture.width / scale, picture.height / scale);
                return;
            }
            brush.setTransform(1, 0, 0, 1, 0, 0);
            brush.drawImage(picture, Math.round((x + box.left) * now + right), Math.round((y + box.top) * now + down));
            lookThrough(brush, lens);
        }

        // ----- The ground: the meadow, what stands on it, and the patch with its soil, on a canvas of its own (land) that
        // every frame starts with. It's a bit bigger than the canvas (MARGIN), and what comes into it when the camera moves is drawn then (moveAlong()).
        // While zooming it's stretched, and when the zoom is over a new one is drawn, a part in each frame (LAND_PARTS), that takes over when it's
        // done. Drawing it all in one frame takes long enough to see. That's only done for the first one, and when something is built or the patch grows.
        // Soil that changes is only drawn over.
        // Zooming out shows more than there is in it. There, all the ground the camera can get to is in a small picture (wide), which is stretched: that's
        // blurry, but it's only for the moment until the sharp one is there

        let land = null; // the one that's shown, see startLand()
        let nextLand = null; // the one that's being drawn after a zoom
        let wide = null; // the one of all of it
        let ground = null; // the pen of the one that's drawn on now (onLand()),
        let g = null; // its small shapes
        let groundAt = null; // and that one itself

        /** An empty picture of the ground: {canvas, brush, pen, lens, key: what it depends on, soil: each tile's, row: how far down it's drawn}. */
        function startLand(width, height, own, key, soil) {
            const picture = Object.assign(document.createElement('canvas'), { width, height });
            const brush = picture.getContext('2d', { alpha: false });
            Object.assign(brush, { lineCap: 'round', lineJoin: 'round' });
            return { canvas: picture, brush, pen: pen(brush), lens: wholeLens(own), key, soil, row: 0 };
        }

        /** Does that with everything that's drawn on the ground going to that picture of it. */
        function onLand(one, paint) {
            [ground, g, groundAt] = [one.brush, one.pen, one];
            lookThrough(ground, one.lens);
            paint();
        }

        /** A whole number from 0 to 999 that's always the same for that spot, so the meadow looks the same every time. */
        const spotLuck = (x, y, salt) => Math.floor(R.random(x * 7919 + y, salt, 77) * 1000);

        /** The meadow in that part of the world. */
        function drawMeadow(cols, rows, bare, [left, top, right, bottom]) {
            // Big soft patches of light and dark grass, and tufts, flowers and stones
            for (const [step, least] of [[240, 300], [58, 450]]) {
                for (let row = Math.floor(top * 2 / step) - 1; row * step / 2 < bottom + step / 2; row++) {
                    for (let col = Math.floor(left / step) - 1; col * step < right + step; col++) {
                        const luck = spotLuck(col, row, step);
                        if (luck < least) continue;
                        const x = (col + spotLuck(col, row, 1) / 1000) * step;
                        const y = (row + spotLuck(col, row, 2) / 1000) * step / 2;
                        if (step > 100) {
                            g.blob(x, y, 90 + luck / 12, 34 + luck / 30, luck % 2 ? COLOURS.meadowLight : COLOURS.meadowDark);
                            continue;
                        }
                        const [tileCol, tileRow] = [x / TILE_W + y / TILE_H, y / TILE_H - x / TILE_W];
                        if (tileCol > -0.8 && tileRow > -0.8 && tileCol < cols && tileRow < rows) continue; // under the patch
                        if (bare.has(bareKey(tileCol, tileRow))) continue; // on a road or half under a building
                        if (luck > 955) {
                            g.blob(x, y + 1, 6, 3.4, COLOURS.meadowDark);
                            g.blob(x, y, 5, 3.4, COLOURS.stone);
                        } else if (luck > (guest?.flowers ?? 840)) {
                            const colour = FLOWERS[luck % FLOWERS.length];
                            for (const [dx, dy] of [[0, 0], [7, 3], [-5, 4]]) {
                                g.line(COLOURS.blade, 1.2, [x + dx, y + dy], [x + dx, y + dy - 5]);
                                g.blob(x + dx, y + dy - 6, 1.9, 1.6, colour);
                            }
                        } else {
                            for (const side of [-1, 0, 1]) g.line(COLOURS.blade, 1.6, [x + side * 2, y], [x + side * 4.5, y - 7 + Math.abs(side) * 2]);
                        }
                    }
                }
            }
        }

        /** A point at that column, row and height, for things with corners. */
        const corner = (col, row, up = 0) => {
            const [x, y] = place(col, row);
            return [x, y - up];
        };

        function drawTree(col, row, size) {
            const [x, y] = place(col, row);
            g.blob(x, y, 24 * size, 10 * size, COLOURS.shadow);
            g.box(COLOURS.trunk, x - 4 * size, y - 24 * size, 8 * size, 25 * size, 3 * size);
            g.blob(x, y - 38 * size, 25 * size, 21 * size, COLOURS.treeDark);
            g.blob(x - 3 * size, y - 43 * size, 21 * size, 18 * size, COLOURS.tree);
            g.blob(x - 8 * size, y - 50 * size, 11 * size, 8.5 * size, COLOURS.treeLight);
        }

        /** What only one of the other farms has around its field, when it's visited: a stream on the left side (between the fence and the picture's edge), rocks and a wood. */
        function drawSurroundings(cols, rows) {
            if (guest.hasStream) {
                const strip = (colour, from, to) => g.shape(colour, corner(-6.4 + from, -120), corner(-6.4 + to, -120), corner(-6.4 + to, rows + 120), corner(-6.4 + from, rows + 120));
                strip(COLOURS.roadEdge, -0.95, 0.95);
                strip(COLOURS.waterDark, -0.85, 0.85);
                strip(COLOURS.water, -0.55, 0.5);
                for (let n = -40; n < rows + 40; n++) g.line(COLOURS.waterLight, 2, corner(-6.4 + spotLuck(n, 0, 5) / 1000 - 0.5, n), corner(-6.4 + spotLuck(n, 0, 5) / 1000 - 0.5, n + 0.5));
            }
            for (const [col, row, size] of guest.rocks ?? []) {
                const [x, y] = place(col < 0 ? col : cols + col, row < 0 ? row : rows + row);
                g.blob(x, y + 3, 25 * size, 10 * size, COLOURS.shadow);
                g.blob(x, y - 6 * size, 22 * size, 15 * size, COLOURS.metalDark);
                g.blob(x - 3 * size, y - 9 * size, 17 * size, 11 * size, COLOURS.stone);
                g.blob(x - 7 * size, y - 13 * size, 7 * size, 4 * size, COLOURS.metal);
            }
            const trees = Array.from({ length: guest.trees ?? 0 }, (_, n) => { // along the two sides at the back, and none where the barn, the silos and the road are
                const [far, along] = [-4.2 - spotLuck(n, 1, 6) / 210, (n % 7 + spotLuck(n, 2, 6) / 1000) / 7];
                return [...(n % 2 ? [along * (cols - 4), far] : [far, along * (rows - 3)]), 0.9 + spotLuck(n, 3, 6) / 2000];
            });
            for (const tree of trees.sort((one, other) => one[0] + one[1] - other[0] - other[1])) drawTree(...tree);
        }

        /** The barn as big as it is now: one of BARNS. */
        const barnOf = (s) => BARNS[Math.min(R.has(s, 'barn'), BARNS.length - 1)];

        /** How far Niels is with fixing it: 0 when it's falling apart, and BARN_STAGES - 1 when it's finished, as a Bigger Barn always is. */
        const barnStage = (s) => (R.has(s, 'barn') ? BARN_STAGES : Math.min(s.chapter, BARN_STAGES)) - 1;

        /** The row its front is in. Only the player's own farm has the kitchen's ruin behind it. */
        const barnRow = (s) => Math.max(R.size(s)[1] + BARN_ROW, guest ? -Infinity : BARN_LEAST[BARNS.indexOf(barnOf(s))]);

        /** The middle of the barn's door, on the ground. */
        function barnDoor(s) {
            const { side, wide } = barnOf(s);
            return place(side - wide / 2, barnRow(s));
        }

        /**
         * Where the charging stations (s.chargers) stand: in their own yard along the patch's front left side, out from the barn's door, in lines
         * of DOCK.line in the order they were bought. 0 is the barn's own plug, at its door.
         */
        const chargerSpots = (s) => s.chargers.map((id, n) => [DOCK.first[0] + n % DOCK.line * DOCK.apart[0], R.size(s)[1] + DOCK.first[1] + Math.floor(n / DOCK.line) * DOCK.apart[1]]); // the column and row of each
        const chargerPlaces = (s) => chargerSpots(s).map((spot) => place(...spot));
        /** Where a drone that charges at that plug (drone.plug) is: the barn's door, a station's plate, or for the Battery Backpack just behind the android. */
        const plugPlace = (s, plug) => (plug === 0 ? barnDoor(s) : plug === CONFIG.backpackPlug ? [android.x + (android.left ? 27 : -27), android.y + 1] : chargerPlaces(s)[plug - 1]);

        /** The part of a charging station that's in the ground's picture: its deck. */
        function drawDeck(id, [x, y]) {
            ground.save();
            ground.translate(x, y);
            paintDeck(ground, id);
            ground.restore();
        }

        /**
         * What stands on the decks of the charging stations, from the back to the front: the cabinets, and the drones that charge (none with onlyCabinets).
         * While one does, the edge of the plate is lit, and in the window is how full the battery is. The part that's filling now blinks.
         */
        function drawDocks(s, now, still, onlyCabinets = false) {
            const places = chargerPlaces(s);
            const order = places.map((_, n) => n).sort((one, other) => places[one][1] - places[other][1]);
            for (const dock of order) {
                const id = s.chargers[dock];
                const [x, y] = places[dock];
                const n = onlyCabinets ? -1 : s.drones.findIndex((drone, one) => drone.plug === dock + 1 && fleet[one].landed); // -1 too when it's still on its way
                if (n !== -1) {
                    const [ringX, ringY, wide, long] = dockRing(DOCK.plate);
                    ctx.strokeStyle = COLOURS.golden;
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.ellipse(x + ringX, y + ringY, wide, long, 0, 0, Math.PI * 2);
                    ctx.stroke();
                }
                copyPicture(ctx, lens, pictureOf(`cabinet ${id}`, DOCK_BOX, (brush) => paintCabinet(brush, id)), DOCK_BOX, x, y);
                if (n === -1) continue;
                const drone = s.drones[n];
                const at = (col, row, up) => beside(col, row, up).map((one, way) => one + [x, y][way]);
                const [from, to] = DOCK.glass;
                const [low, top] = dockGlass(id);
                const front = DOCK.rows[1];
                p.shape(COLOURS.visor, at(from, front, low), at(to, front, low), at(to, front, top), at(from, front, top));
                const full = Math.min(1, (now - drone.chargeFrom) / (drone.chargedAt - drone.chargeFrom)) * DOCK.cells;
                const step = (top - low - 1) / DOCK.cells;
                for (let cell = 0; cell < DOCK.cells; cell++) {
                    const isLit = cell + 1 <= full || (cell < full && (still || now % 1200 < 700));
                    const up = low + 1 + cell * step;
                    p.shape(isLit ? COLOURS.golden : COLOURS.isOff, at(from + 0.03, front, up), at(to - 0.03, front, up), at(to - 0.03, front, up + step - 1), at(from + 0.03, front, up + step - 1));
                }
                drawDrone(drone, n, now, still);
            }
        }

        /**
         * The barn, with its door to the left. It's bigger for each Bigger Barn that's bought (BARNS), but its front is always in
         * the same row: it grows up, back and away from the fence, also with the shed.
         */
        function drawBarn(s) {
            ground.save();
            ground.translate(...barnDoor(s));
            paintBarn(ground, barnOf(s), barnStage(s));
            ground.restore();
        }

        /** The DNA Lab, once it's bought: behind the fence's back corner, where nothing is in front of it and it can stay when the patch grows. */
        function drawLab(s) {
            if (!R.has(s, 'lab')) return;
            ground.save();
            ground.translate(...place(...LAB.at));
            paintLab(ground);
            ground.restore();
        }

        const MACHINES = { mill: [{ ...MILL, at: guest?.mill ?? MILL.at }, paintMill, paintMillRuin], press: [PRESS, paintPress, paintPressRuin], kitchen: [KITCHEN, paintKitchen, paintKitchenRuin] };
        const isRuin = (s, id) => !guest && !R.has(s, id); // it's on the player's own farm from the start, but has to be repaired. The other farms only have what works

        /** The player's own machines, without what moves in them (drawMachines()), and the ruins of those that aren't bought yet: small pictures, so a new farm's ground is as quick to draw as without them. */
        function drawMachineHouses(s) {
            for (const [id, [{ at }, paint, paintRuin]] of Object.entries(MACHINES)) {
                if (isRuin(s, id)) copyPicture(ground, groundAt.lens, pictureOf(`ruin ${id}`, RUIN_BOX, paintRuin), RUIN_BOX, ...place(...at));
                if (!R.has(s, id)) continue;
                ground.save();
                ground.translate(...place(...at));
                paint(ground);
                ground.restore();
            }
        }

        const hasHome = !guest?.robot || Boolean(guest.hasHome); // Unit 02 lives in its lab, but some of the androids behind the start screen have a house

        /** Where something is that far from the middle of Niels' house, in columns and rows. */
        const homePlace = (cols, col = 0, row = 0) => place(cols + ROAD.aside + HOME.at[0] + col, HOME.at[1] + row);

        /** Niels' house as far as he is with it, on the other side of the road. A small picture, as its roof is a lot of tiles to draw each time the ground is. */
        function drawHome(s) {
            if (!hasHome) return;
            const stage = homeStage(s);
            copyPicture(ground, groundAt.lens, pictureOf(`home ${stage}`, HOME_BOX, (brush) => paintHome(brush, stage)), HOME_BOX, ...homePlace(R.size(s)[0]));
        }

        /** The light in its windows at night, once there's glass in them, and the smoke once it has a chimney. */
        function drawHomeLife(s, now, still) {
            const stage = homeStage(s);
            const [x, y] = homePlace(R.size(s)[0]);
            if (stage < 2 || !hasHome || x + 160 < sight[0] || x - 160 > sight[2] || y + 80 < sight[1] || y - 170 > sight[3]) return;
            ctx.save();
            ctx.translate(x, y);
            if (stage >= 3 && !R.isDay(now)) {
                for (const one of HOME_WINDOWS) {
                    p.shape(COLOURS.golden, ...homeWindow(one));
                    paintHomePanes(p, one);
                }
            }
            drawSmoke(...beside(HOME.chimney, 0, HOME.top), now, still);
            ctx.restore();
        }

        /** Smoke from a chimney with its top there. */
        function drawSmoke(x, y, now, still) {
            const puffs = isPlain() ? 0 : 6;
            for (let n = 0; n < puffs; n++) {
                const part = still ? (n + 0.5) / puffs : (now / 4200 + n / puffs) % 1;
                ctx.globalAlpha = Math.min(1, part * 6) * (1 - part);
                p.blob(x + part * part * 26 + Math.sin(part * 7 + n) * 3, y - part * 56, 4.5 + part * 11, 4 + part * 9, COLOURS.smoke);
            }
            ctx.globalAlpha = 1;
        }

        /** The column and row of the power house's middle, once it's bought: as wide as its level, with its left end where it always was. */
        const powerSpot = (s) => [POWER_HOUSE.at[0] + powerWide(R.has(s, 'powerHouse')), R.size(s)[1] + POWER_HOUSE.at[1]];

        function drawPowerHouse(s) {
            const level = R.has(s, 'powerHouse');
            if (!level) return;
            ground.save();
            ground.translate(...place(...powerSpot(s)));
            paintPowerHouse(ground, level);
            ground.restore();
        }

        /** How full the batteries are, in the power house's windows: a lamp for each fifth, from the bottom. The last one is red. */
        function drawCharge(s, now) {
            const level = R.has(s, 'powerHouse');
            if (!level) return;
            const [x, y] = place(...powerSpot(s));
            const part = R.powerAt(s, now).stored / R.batteryCap(s);
            const lit = part <= 0 ? 0 : Math.ceil(part * POWER_HOUSE.cells);
            const picture = pictureOf(`charge ${level} ${lit}`, POWER_BOX, (brush) => {
                const b = pen(brush);
                const long = POWER_HOUSE.half[1];
                for (const from of powerWindows(level)) {
                    for (let n = 0; n < POWER_HOUSE.cells; n++) {
                        const low = 12.5 + n * 5.1;
                        const colour = n >= lit ? COLOURS.isOff : lit === 1 ? COLOURS.isOut : COLOURS.golden;
                        b.shape(colour, beside(from + 0.025, long, low), beside(from + 0.155, long, low), beside(from + 0.155, long, low + 3.7), beside(from + 0.025, long, low + 3.7));
                    }
                }
            });
            copyPicture(ctx, lens, picture, POWER_BOX, x, y);
        }

        // ----- The roads and the town: two dirt roads that start at the big one. One goes behind the silos and along the fence to the DNA Lab, where it becomes the
        // cobbled street in front of the mill, the press and the kitchen. The other goes past the power house and the charging stations to the barn's door.
        // Nothing here has a straight edge: it's worn into the grass, more and more towards the middle

        /** Draws in columns and rows instead of world pixels, for what lies flat: a line as wide as 1 is as wide as a tile, whichever way it goes. */
        function onGround(paint) {
            ground.save();
            ground.transform(TILE_W / 2, TILE_H / 2, -TILE_W / 2, TILE_H / 2, 0, 0);
            paint();
            ground.restore();
        }

        /** A round spot on the ground that fades out into the grass: how far it reaches in columns and in rows, and how much of it there is in the middle, 0 to 1. At Max performance it's the same all over, as fading is slow. */
        function drawWorn(col, row, across, along, colour, most) {
            onGround(() => {
                ground.translate(col, row);
                ground.scale(across, along);
                if (isPlain()) {
                    ground.beginPath();
                    ground.arc(0, 0, 0.75, 0, Math.PI * 2);
                    ground.fillStyle = `rgba(${colour}, ${most * 0.7})`;
                    ground.fill();
                    return;
                }
                const worn = ground.createRadialGradient(0, 0, 0, 0, 0, 1);
                [[0, 1], [0.45, 0.85], [0.75, 0.35], [1, 0]].forEach(([at, part]) => worn.addColorStop(at, `rgba(${colour}, ${most * part})`));
                ground.fillStyle = worn;
                ground.fillRect(-1, -1, 2, 2);
            });
        }

        /** A way through those points, [column, row], with round corners and not quite straight in between, as a lot of points. */
        function wander(points) {
            let way = [points[0]];
            points.slice(1).forEach(([col, row], n) => {
                const [fromCol, fromRow] = points[n];
                const long = Math.hypot(col - fromCol, row - fromRow);
                const parts = Math.max(1, Math.round(long / 1.5));
                for (let k = 1; k <= parts; k++) {
                    const aside = k < parts ? (spotLuck(k, n, 11) / 1000 - 0.5) * ROADS.sway : 0;
                    way.push([fromCol + (col - fromCol) * k / parts - (row - fromRow) / long * aside, fromRow + (row - fromRow) * k / parts + (col - fromCol) / long * aside]);
                }
            });
            for (let round = 0; round < 3; round++) { // each round cuts off the corners
                way = [way[0], ...way.slice(1).flatMap((to, n) => [0.25, 0.75].map((part) => way[n].map((at, axis) => at + (to[axis] - at) * part))), way.at(-1)];
            }
            return way;
        }

        /**
         * The roads in that game, as wander() gives them, or null for those that lead to nothing yet: {back: from the big road to the lab, street: on from there to the
         * mill, front: from the big road to the barn's door, door: from that one to the power house's}.
         */
        function roadsOf(s) {
            const [cols, rows] = R.size(s);
            const road = cols + ROAD.aside;
            const roads = { back: null, street: null, front: null, door: null };
            const isTown = hasTown(s);
            const { fence, behind, join, lines } = ROADS;
            if (isTown || R.has(s, 'lab')) {
                const silo = silosOf(s).pop(); // the one furthest back: the road turns out behind them before it
                const turn = Math.max(fence + 1, spotOf(silo)[0] - silo.room / 2 - 1.7);
                roads.back = wander([[road, behind], [turn + 1.3, behind], [turn, fence], [fence, fence]]);
            }
            if (isTown) roads.street = wander([[fence, fence], [fence, TOWN.row], [TOWN.square[0], TOWN.row]]);
            const level = R.has(s, 'powerHouse');
            if (level || s.chargers.length) {
                const { side, wide } = barnOf(s);
                const door = side - wide / 2;
                const [powerCol, powerRow] = powerSpot(s);
                const past = level ? powerCol + powerWide(level) : DOCK.first[0] + (Math.min(s.chargers.length, DOCK.line) - 1) * DOCK.apart[0] + DOCK.half;
                const row = rows + lines[s.chargers.length > DOCK.line ? 2 : level ? 1 : 0];
                roads.front = wander([[door, barnRow(s) - 0.2], [door, row], [past, row], ...(past + 1.7 < cols ? [[past + 1.05, rows + join]] : []), [road, past + 1.7 < cols ? rows + join : row]]);
                if (level) roads.door = wander([[powerCol + powerWide(level) - 0.3, powerRow + POWER_HOUSE.half[1]], [powerCol + powerWide(level) - 0.4, row]]);
            }
            return roads;
        }

        /** Whether the player has any of the machines the street is for. A visited farm with a mill of its own has it somewhere else. */
        const hasTown = (s) => !guest?.mill && Object.keys(MACHINES).some((id) => R.has(s, id));

        /** The quarter of a tile (each way) that point is in, as a key in bareSpots(). */
        const bareKey = (col, row) => Math.round(col * 4) * 100000 + Math.round(row * 4);

        /** Where nothing grows, for drawMeadow(): the bareKey() of every quarter of a tile that's on a road or by a building. It looks up every tuft, so it's a Set. */
        function bareSpots(s, roads) {
            const spots = Object.values(roads).flatMap((way) => (way ?? []).map((at) => [...at, 0.42])); // [column, row, how far around it]
            for (const at of chargerSpots(s)) spots.push([...at, 0.9]);
            if (R.has(s, 'powerHouse')) for (const aside of [-0.5, 0.5]) spots.push([powerSpot(s)[0] + aside, powerSpot(s)[1], 0.9]);
            if (R.has(s, 'lab')) spots.push([...LAB.at, 1.75]);
            if (roads.street) spots.push([...TOWN.square, 1.1], [-7.1, 1.9, 0.9], [-5, 1.9, 0.9], [-3, 1.9, 0.9], ...Object.values(MACHINES).map(([{ at }]) => [...at, 1.05]));
            for (const [id, [{ at }]] of Object.entries(MACHINES)) if (isRuin(s, id)) spots.push([...at, 0.85]);
            const bare = new Set();
            for (const [col, row, far] of spots) {
                for (let c = Math.ceil((col - far) * 4); c <= (col + far) * 4; c++) {
                    for (let r = Math.ceil((row - far) * 4); r <= (row + far) * 4; r++) {
                        if (Math.hypot(c / 4 - col, r / 4 - row) < far) bare.add(bareKey(c / 4, r / 4));
                    }
                }
            }
            return bare;
        }

        function strokeWay(way, colour, wide) {
            ground.beginPath();
            way.forEach(([col, row], n) => (n ? ground.lineTo(col, row) : ground.moveTo(col, row)));
            ground.strokeStyle = colour;
            ground.lineWidth = wide;
            ground.stroke();
        }

        function drawTuft(x, y, size = 1) {
            for (const side of [-1, 0, 1]) g.line(COLOURS.blade, 1.6, [x + side * 2, y], [x + side * 4.5 * size, y - (7 - Math.abs(side) * 2) * size]);
        }

        /** A dirt road: worn grass at its sides, two ruts, and tufts and small stones along the edges. */
        function drawWay(way, half, hasRuts = true) {
            onGround(() => {
                for (const [more, see] of isPlain() ? [] : [[0.36, 0.22], [0.16, 0.45]]) strokeWay(way, `rgba(${ROADS.earth}, ${see})`, half * 2 + more);
                strokeWay(way, COLOURS.road, half * 2);
                if (!hasRuts) return;
                strokeWay(way, COLOURS.roadRut, half * 1.3);
                strokeWay(way, COLOURS.road, half * 0.6);
            });
            let far = 0;
            for (let n = 1; n < way.length; n++) {
                const [[fromCol, fromRow], [col, row]] = [way[n - 1], way[n]];
                const long = Math.hypot(col - fromCol, row - fromRow);
                far += long;
                if (far < 0.3 || !long) continue;
                far = 0;
                const luck = spotLuck(n, Math.round(way.length), 12);
                const aside = (luck % 2 ? 1 : -1) * (half + 0.03 + luck % 100 / 1100);
                const [x, y] = corner(col - (row - fromRow) / long * aside, row + (col - fromCol) / long * aside);
                if (luck < 560) drawTuft(x, y, 0.8 + luck / 1500);
                else if (luck < 760) {
                    g.blob(x, y + 0.8, 3.2, 1.9, COLOURS.roadEdge);
                    g.blob(x, y, 3, 1.8, COLOURS.stone);
                }
            }
        }

        /** Where a dirt road comes to the big one on its left side: it gets wider and goes over into it. After the big road, as it's over its edge. */
        function drawMouth(edge, row) {
            const half = ROADS.half;
            onGround(() => {
                for (const [colour, more] of [[COLOURS.roadEdge, 0.05], [COLOURS.road, 0]]) {
                    ground.beginPath();
                    ground.moveTo(edge - 0.6, row - half);
                    ground.quadraticCurveTo(edge - 0.1, row - half - more, edge + (more ? -0.04 : 0.03), row - half - 0.38 - more);
                    ground.lineTo(edge + (more ? -0.04 : 0.03), row + half + 0.38 + more);
                    ground.quadraticCurveTo(edge - 0.1, row + half + more, edge - 0.6, row + half);
                    ground.fillStyle = colour;
                    ground.fill();
                }
            });
        }

        /** Cobblestones, [column, row, how far they're turned, a random number] each. All of one colour at once, as that's a lot faster. In columns and rows, so only in onGround(). */
        function drawCobbles(cobbles) {
            TOWN.stones.forEach((colour, n) => {
                ground.beginPath();
                for (const [col, row, turn, luck] of cobbles) {
                    if (luck % TOWN.stones.length !== n) continue;
                    ground.save();
                    ground.translate(col, row);
                    ground.rotate(turn + (luck % 7 - 3) * 0.02);
                    ground.roundRect(-0.088, -0.078, 0.176, 0.156, 0.045);
                    ground.restore();
                }
                ground.fillStyle = colour;
                ground.fill();
            });
        }

        /** A cobbled street. Some of the stones along its edges are gone, so it has no straight sides. */
        function drawStreet(way, half) {
            const most = Math.round(half / 0.18);
            const cobbles = [];
            onGround(() => {
                for (const [more, see] of isPlain() ? [] : [[0.5, 0.26], [0.2, 0.5]]) strokeWay(way, `rgba(${ROADS.earth}, ${see})`, half * 2 + more);
                strokeWay(way, COLOURS.gravelEdge, half * 2 - 0.12);
                let [left, count] = [0, 0];
                for (let n = 1; n < way.length; n++) {
                    const [[fromCol, fromRow], [col, row]] = [way[n - 1], way[n]];
                    const long = Math.hypot(col - fromCol, row - fromRow);
                    const [goCol, goRow] = [(col - fromCol) / long, (row - fromRow) / long];
                    for (; left < long; left += 0.2, count++) {
                        for (let k = -most; k <= most; k++) {
                            const luck = spotLuck(count, k + 20, 13);
                            if (Math.abs(k) === most && luck < 420) continue;
                            const aside = (k + (count % 2 ? 0.25 : -0.25)) * 0.18;
                            cobbles.push([fromCol + goCol * left - goRow * aside, fromRow + goRow * left + goCol * aside, Math.atan2(goRow, goCol), luck]);
                        }
                    }
                    left -= long;
                }
                drawCobbles(cobbles);
            });
        }

        /** Rings of cobblestones around a point, from one radius to another, in tiles. */
        function drawRings([col, row], from, to) {
            drawWorn(col, row, to + 0.75, to + 0.75, ROADS.earth, 0.75);
            onGround(() => {
                ground.beginPath();
                ground.arc(col, row, to - 0.06, 0, Math.PI * 2);
                ground.fillStyle = COLOURS.gravelEdge;
                ground.fill();
                const cobbles = [];
                for (let far = from; far < to + 0.09; far += 0.18) {
                    const count = Math.max(1, Math.round(far * Math.PI * 2 / 0.2));
                    for (let n = 0; n < count; n++) {
                        const luck = spotLuck(n, Math.round(far * 100), 14);
                        if (far + 0.18 >= to + 0.09 && luck < 330) continue;
                        const angle = n / count * Math.PI * 2;
                        cobbles.push([col + Math.cos(angle) * far, row + Math.sin(angle) * far, angle + Math.PI / 2, luck]);
                    }
                }
                drawCobbles(cobbles);
            });
        }

        /** What lies flat: the roads, the street, and the worn ground around what stands beside them. */
        function drawRoads(s, { back, street, front, door }) {
            for (const [n, [col, row]] of chargerSpots(s).entries()) drawWorn(col, row + 0.05, 1.05 + spotLuck(n, 1, 15) / 5000, 0.95 + spotLuck(n, 2, 15) / 5000, ROADS.earth, 0.62);
            const level = R.has(s, 'powerHouse');
            if (level) drawWorn(powerSpot(s)[0], powerSpot(s)[1] + 0.1, powerWide(level) + 0.75, POWER_HOUSE.half[1] + 0.7, ROADS.earth, 0.9);
            if (door) drawWay(door, 0.15, false);
            if (front) drawWay(front, ROADS.half);
            if (back) drawWay(back, ROADS.half);
            if (street) {
                for (const [id, [{ at: [col, row] }]] of Object.entries(MACHINES)) if (R.has(s, id)) drawWorn(col, row + 0.15, 1.35, 1.3, ROADS.earth, 0.85);
                drawStreet(street, TOWN.half);
                drawRings(TOWN.square, 0.36, 0.9);
            }
            if (R.has(s, 'lab')) {
                drawStreet([[ROADS.fence - 0.05, ROADS.fence - 0.05], [LAB.at[0] + 0.8, LAB.at[1] + 0.8]], 0.36);
                drawRings(LAB.at, 1, LAB.paving);
            }
        }

        // What stands along the street. Each at a column and row, drawn from the back to the front

        const LAMP_UP = 47; // how high up the light of a street lamp is
        const lampPosts = (s) => (hasTown(s) ? TOWN.lamps : []);

        const TOWN_THINGS = {
            lamp(x, y) {
                g.blob(x + 2, y + 1, 7, 3.2, COLOURS.shadow);
                g.blob(x, y, 4.4, 2.3, COLOURS.visor);
                g.line(COLOURS.visor, 2.8, [x, y], [x, y - LAMP_UP + 6]);
                g.shape(COLOURS.golden, [x - 4.4, y - LAMP_UP - 6], [x + 4.4, y - LAMP_UP - 6], [x + 3, y - LAMP_UP + 5], [x - 3, y - LAMP_UP + 5]);
                g.line(COLOURS.visor, 1, [x, y - LAMP_UP - 6], [x, y - LAMP_UP + 5]);
                g.shape(COLOURS.visor, [x - 6, y - LAMP_UP - 6], [x, y - LAMP_UP - 12], [x + 6, y - LAMP_UP - 6]);
                g.line(COLOURS.visor, 2.2, [x - 3.4, y - LAMP_UP + 5.4], [x + 3.4, y - LAMP_UP + 5.4]);
            },
            bush(x, y) {
                g.blob(x + 2, y + 1, 14, 6, COLOURS.shadow);
                g.blob(x, y - 6, 13, 9, COLOURS.treeDark);
                g.blob(x - 1.5, y - 8, 11, 7.5, COLOURS.tree);
                g.blob(x - 4, y - 11, 5.5, 3.6, COLOURS.treeLight);
                [[-7, -5], [-1, -3], [5, -7], [1, -11], [8, -3]].forEach(([dx, dy], n) => g.blob(x + dx, y + dy, 1.8, 1.6, FLOWERS[(n + Math.round(x)) % 2 ? 0 : 2]));
            },
            bench(x, y) {
                standing(x, y, (b) => {
                    b.shape(COLOURS.shadow, beside(-0.3, -0.1), beside(0.36, -0.1), beside(0.36, 0.16), beside(-0.3, 0.16));
                    for (const col of [-0.25, 0.19]) paintBlock(b, [col, col + 0.05], [-0.09, 0.09], [0, 8], [COLOURS.metalDark, COLOURS.visor, COLOURS.visor]);
                    paintBlock(b, [-0.3, 0.3], [-0.1, 0.1], [8, 10.4], [COLOURS.woodLight, COLOURS.wood, COLOURS.woodDark]);
                });
            },
            barrels(x, y) {
                for (const [dx, dy] of [[-6, -3], [7, -1], [0, 4]]) {
                    const [left, foot] = [x + dx, y + dy];
                    g.blob(left + 1.5, foot + 1, 7.5, 3.6, COLOURS.shadow);
                    g.box(COLOURS.wood, left - 6, foot - 15, 12, 16.5, 4);
                    g.box(COLOURS.woodLight, left - 4.6, foot - 14, 4, 14.5, 2);
                    for (const up of [4, 11]) g.line(COLOURS.metalDark, 1.5, [left - 6, foot - up], [left + 6, foot - up]);
                    g.blob(left, foot - 14.5, 5.4, 2.5, COLOURS.woodDark);
                }
            },
            crates(x, y) {
                standing(x, y, (b) => {
                    b.shape(COLOURS.shadow, beside(-0.26, -0.2), beside(0.34, -0.2), beside(0.34, 0.26), beside(-0.26, 0.26));
                    for (const [col, row, low, fruit] of [[-0.24, -0.2, 0, null], [0.04, -0.12, 0, 'tomato'], [-0.2, -0.16, 12, 'corn']]) {
                        paintBlock(b, [col, col + 0.25], [row, row + 0.25], [low, low + 11], [COLOURS.woodDark, COLOURS.woodLight, COLOURS.wood]);
                        b.line(COLOURS.woodDark, 1, beside(col, row + 0.25, low + 5.5), beside(col + 0.25, row + 0.25, low + 5.5));
                        if (fruit) for (const [c, w] of [[0.07, 0.07], [0.18, 0.07], [0.12, 0.12], [0.07, 0.18], [0.18, 0.18]]) b.blob(...beside(col + c, row + w, low + 12), 3.4, 2.8, FRUIT[fruit][c > 0.1 ? 0 : 1]);
                    }
                });
            },
            cart(x, y) { // a handcart with sacks of flour on it
                standing(x, y, (b) => {
                    b.shape(COLOURS.shadow, beside(-0.34, -0.18), beside(0.5, -0.18), beside(0.5, 0.24), beside(-0.34, 0.24));
                    b.line(COLOURS.woodDark, 2.4, beside(0.28, 0.17, 9), beside(0.62, 0.17, 3));
                    paintBlock(b, [-0.32, 0.3], [-0.18, 0.18], [8, 13], [COLOURS.woodLight, COLOURS.wood, COLOURS.woodDark]);
                    for (const [col, row, up] of [[-0.2, -0.06, 13], [0.02, -0.06, 13], [-0.18, 0.09, 13], [0.06, 0.09, 13], [-0.07, 0.02, 20]]) {
                        const [sackX, sackY] = beside(col, row, up);
                        b.box(COLOURS.plasterDark, sackX - 5.5, sackY - 9, 11, 11, 4);
                        b.box(COLOURS.plaster, sackX - 5.5, sackY - 9, 8, 10, 4);
                        b.line(COLOURS.woodDark, 1.2, [sackX - 2.5, sackY - 8], [sackX + 2.5, sackY - 8]);
                    }
                    const [wheelX, wheelY] = beside(-0.04, 0.2, 7);
                    b.blob(wheelX, wheelY, 6, 7, COLOURS.woodDark);
                    b.blob(wheelX, wheelY, 4, 5, COLOURS.wood);
                    b.blob(wheelX, wheelY, 1.4, 1.7, COLOURS.visor);
                });
            },
            flowerBox(x, y) {
                standing(x, y, (b) => {
                    paintBlock(b, [-0.24, 0.24], [-0.08, 0.08], [0, 7], [COLOURS.side, COLOURS.woodLight, COLOURS.wood]);
                    for (let n = 0; n < 7; n++) {
                        const [flowerX, flowerY] = beside(-0.2 + n * 0.066, n % 2 ? 0.03 : -0.04, 7);
                        b.blob(flowerX, flowerY - 2, 3.4, 3, n % 2 ? COLOURS.leafDark : COLOURS.leaf);
                        b.blob(flowerX, flowerY - 5, 2.3, 2, [COLOURS.number, COLOURS.flower, FLOWERS[1], FLOWERS[2]][n % 4] ?? FLOWERS[0]);
                    }
                });
            },
            sign(x, y) { // it points to the mill and to the lab
                g.blob(x + 2, y + 1, 5, 2.4, COLOURS.shadow);
                g.line(COLOURS.woodDark, 3.4, [x, y], [x, y - 36]);
                g.shape(COLOURS.woodLight, [x + 5, y - 25], [x + 5, y - 34], [x - 13, y - 34], [x - 18, y - 29.5], [x - 13, y - 25]);
                g.shape(COLOURS.straw, [x - 5, y - 13], [x - 5, y - 22], [x + 13, y - 22], [x + 18, y - 17.5], [x + 13, y - 13]);
                g.line(COLOURS.woodDark, 1.5, [x - 11, y - 29.5], [x + 1, y - 29.5]);
                g.line(COLOURS.woodDark, 1.5, [x - 1, y - 17.5], [x + 11, y - 17.5]);
            },
            tree(x, y) { // in the middle of the square
                g.blob(x, y + 2, 19, 9.5, COLOURS.concreteEdge);
                g.blob(x, y, 19, 9.5, COLOURS.concrete);
                g.blob(x, y, 15, 7.4, COLOURS.side);
                g.box(COLOURS.trunk, x - 3.5, y - 27, 7, 28, 3);
                g.blob(x, y - 40, 22, 19, COLOURS.treeDark);
                g.blob(x - 3, y - 44, 18, 16, COLOURS.tree);
                g.blob(x - 7, y - 50, 9.5, 7.5, COLOURS.treeLight);
            },
        };

        /** Draws something with corners around that point: paint(pen). */
        function standing(x, y, paint) {
            ground.save();
            ground.translate(x, y);
            paint(g);
            ground.restore();
        }

        /** Flags on a string from the top of one lamp to the next. */
        function drawBunting(from, to) {
            const [[x, y], [toX, toY]] = [from, to].map(([col, row]) => corner(col, row, LAMP_UP - 4));
            const [byX, byY] = [(x + toX) / 2, (y + toY) / 2 + 22];
            g.bend(COLOURS.visor, 1, [x, y], [byX, byY], [toX, toY]);
            const count = Math.round(Math.hypot(toX - x, toY - y) / 11);
            const colours = [COLOURS.light, COLOURS.plaster, COLOURS.golden, COLOURS.waterDark, COLOURS.leaf];
            for (let n = 1; n < count; n++) {
                const part = n / count;
                const at = (a, by, b) => (1 - part) ** 2 * a + 2 * part * (1 - part) * by + part ** 2 * b;
                const [flagX, flagY] = [at(x, byX, toX), at(y, byY, toY)];
                g.shape(colours[n % colours.length], [flagX - 3.4, flagY], [flagX + 3.4, flagY + 0.6], [flagX, flagY + 8]);
            }
        }

        function drawTown(s) {
            if (!hasTown(s)) return;
            const things = [...TOWN.things.filter(([, , , id]) => !id || R.has(s, id)), ...TOWN.lamps.map((at) => ['lamp', ...at]), ['tree', ...TOWN.square]];
            things.sort((one, other) => one[1] + one[2] - other[1] - other[2]);
            for (const [what, col, row] of things) TOWN_THINGS[what](...corner(col, row));
            for (const [from, to] of TOWN.bunting) drawBunting(TOWN.lamps[from], TOWN.lamps[to]);
        }

        const isMaking = (s, id) => s.machines[id].doneAt > 0 && !s.machines[id].waits;

        /**
         * What moves while they make something: the mill's sails, the press' plate, and the kitchen's smoke and the light in its
         * windows. They stand still when there's nothing to do, and with still.
         */
        function drawMachines(s, now, still) {
            for (const [id, [{ at }]] of Object.entries(MACHINES)) {
                if (!R.has(s, id)) continue;
                const [x, y] = place(...at);
                if (x + 120 < sight[0] || x - 120 > sight[2] || y + 60 < sight[1] || y - 200 > sight[3]) continue;
                const isOn = isMaking(s, id);
                const moves = isOn && !still;
                ctx.save();
                ctx.translate(x, y);
                if (id === 'mill') paintSails(p, moves ? now / MILL.turnMs % (Math.PI * 2) : 0.5);
                if (id === 'press') paintPlate(p, moves ? 0.5 - 0.5 * Math.cos(now / PRESS.pressMs * Math.PI * 2) : isOn ? 0.8 : 0);
                if (id === 'kitchen' && isOn) {
                    for (const one of KITCHEN_WINDOWS) p.shape(COLOURS.golden, ...kitchenWindow(one));
                    paintPanes(p);
                    drawSmoke(...beside(...KITCHEN.chimney, KITCHEN.top), now, still);
                }
                ctx.restore();
            }
        }

        /**
         * The silos and where they stand, [{x, y, ...one of SILOS}]: the one from the start, a giant one for every
         * SILOS_PER_GIANT bigger silos that are bought, and a small one for each of the rest. The very last one doesn't
         * wait for a third: it turns the last small one into a giant (the owner's idea). They go away from the picture's
         * edge, so a new one is in view.
         */
        function silosOf(s) {
            const bought = R.has(s, 'silo');
            const isLast = R.cost(s, 'silo') === null; // there are no more to buy
            const giants = isLast ? Math.ceil(bought / SILOS_PER_GIANT) : Math.floor(bought / SILOS_PER_GIANT);
            const small = isLast ? 0 : bought % SILOS_PER_GIANT;
            const kinds = [SILOS[0], ...Array(giants).fill(SILOS[1]), ...Array(small).fill(SILOS[0])];
            let col = R.size(s)[0] - 1.2 + SILOS[0].room / 2;
            return kinds.map((kind) => {
                const [x, y] = place(col - kind.room / 2, SILO_ROW);
                col -= kind.room;
                return { x, y, ...kind };
            });
        }

        /** One of silosOf(). stage: how far Niels is with fixing it, which is only for the first one. */
        function drawSilo({ x, y, wide, high, bands, glass: [across, up], hasLadder }, stage = SILO_STAGES - 1) {
            const size = wide / SILOS[0].wide;
            const top = y - high;
            g.blob(x + 4 * size, y + 3 * size, 36 * size, 16 * size, COLOURS.shadow);
            const metal = ground.createLinearGradient(x - wide, 0, x + wide, 0);
            metal.addColorStop(0, COLOURS.metalDark);
            metal.addColorStop(0.35, COLOURS.metal);
            metal.addColorStop(1, COLOURS.metalDark);
            g.blob(x, y, wide, 11 * size, metal);
            g.shape(metal, [x - wide, y], [x + wide, y], [x + wide, top], [x - wide, top]);
            g.blob(x, top, wide, 17 * size, COLOURS.roofLight);
            g.blob(x - 5 * size, top - 4 * size, 14 * size, 10 * size, COLOURS.metal);
            for (const band of bands) g.bend(COLOURS.metalDark, 1.4 * size, [x - wide, y - band], [x, y - band + 20 * size], [x + wide, y - band]);
            if (hasLadder) {
                const [left, right, foot] = [x + wide * 0.5, x + wide * 0.72, y + 6 * size]; // the pipe is on the other side
                for (let rung = 8; rung < high; rung += 8) g.line(COLOURS.visor, 1.6, [left, foot - rung], [right, foot - rung - 1.5]);
                g.line(COLOURS.visor, 2, [left, foot], [left, top + 11 * size]);
                g.line(COLOURS.visor, 2, [right, foot - 1.5], [right, top + 9 * size]);
            }
            if (stage < SILO_STAGES - 1) {
                ground.save();
                ground.translate(x, y);
                paintOldSilo(ground, { wide, high, bands }, stage);
                ground.restore();
            }
            g.box(COLOURS.visor, x - across / 2, y - up, across, up - 4, 4);
        }

        /** The pipe from the silos to the loading station's lift, in front of them both, once the station is there. */
        function drawSiloPipes(s) {
            if (!R.has(s, 'truck')) return;
            const [x, y] = place(R.size(s)[0] + ROAD.aside, SILO_ROW);
            ground.save();
            ground.translate(x, y);
            paintSiloPipes(ground, silosOf(s).map((silo) => ({ ...silo, col: (silo.x - x) / (TILE_W / 2) })));
            ground.restore();
        }

        /**
         * How full the silos are, in the window up their side. They share the crops, so they're always equally full, and they
         * change colour when there's no more room.
         */
        function drawSiloLevels(s) {
            const part = Math.min(1, R.siloCount(s) / R.siloCap(s)); // the last harvest can be a bit more than there's room for
            if (part <= 0) return;
            const colour = part >= 1 ? COLOURS.arrow : COLOURS.golden;
            for (const { x, y, glass: [across, up] } of silosOf(s)) {
                const full = (up - 8) * part;
                p.box(colour, x - across / 2 + 2, y - 6 - full, across - 4, full, 2);
            }
        }

        /**
         * The road: past the patch's right side and the silos, straight on out of the picture both ways, with ruts from the
         * wheels. The loading station comes with the truck, and with it the concrete that it and the first silo stand on.
         * What's behind a truck in the station is in drawStationBack(), and the rest of it is over the truck (drawStation()).
         */
        function drawRoad(s) {
            const [cols, rows] = R.size(s);
            const middle = cols + ROAD.aside;
            const [far, near] = [-120, rows + 120]; // out of the picture at every zoom
            const strip = (colour, from, to) => g.shape(colour, corner(middle + from, far), corner(middle + to, far), corner(middle + to, near), corner(middle + from, near));
            strip(COLOURS.roadEdge, -ROAD.wide - 0.05, ROAD.wide + 0.05);
            strip(COLOURS.road, -ROAD.wide, ROAD.wide);
            for (const side of [-1, 1]) strip(COLOURS.roadRut, side * 0.29 - 0.09, side * 0.29 + 0.09);
            if (!R.has(s, 'truck')) return;
            const slab = (colour, more, down) => {
                const at = (col, row) => corner(middle + col, SILO_ROW + row, -down);
                g.shape(colour, at(ROAD_TO_SILO, -0.36 - more), at(-0.74 - more, -0.36 - more), at(-0.74 - more, -0.66 - more), at(0.74 + more, -0.66 - more),
                    at(0.74 + more, 0.66 + more), at(-0.74 - more, 0.66 + more), at(-0.74 - more, 0.36 + more), at(ROAD_TO_SILO, 0.36 + more));
            };
            slab(COLOURS.concreteEdge, 0.04, 2);
            slab(COLOURS.concrete, 0, 0);
            // The scale the truck is weighed on, with yellow lines to park between
            const plate = (colour, wide, long) => g.shape(colour, ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([col, row]) => corner(middle + col * wide, SILO_ROW + row * long)));
            plate(COLOURS.golden, 0.45, 0.63);
            plate(COLOURS.metalDark, 0.42, 0.6);
            for (const side of [-0.29, 0.29]) g.line(COLOURS.metal, 6, corner(middle + side, SILO_ROW - 0.52), corner(middle + side, SILO_ROW + 0.52));
        }

        /** What's behind a truck in the loading station: its lift, beside the first silo, and its two back legs. */
        function drawStationBack(s) {
            if (!R.has(s, 'truck')) return;
            const middle = R.size(s)[0] + ROAD.aside;
            const [aside, along] = STATION.legs;
            ground.save();
            ground.translate(...place(middle, SILO_ROW));
            paintLift(ground);
            ground.restore();
            for (const row of [-along, along]) paintStationLeg(g, corner(middle - aside, SILO_ROW + row));
        }

        function drawFence(cols, rows) {
            const far = -0.86;
            for (const at of [(n) => [n, far], (n) => [far, n]]) {
                const end = (at(0)[0] === far ? rows : cols) - 0.5;
                for (const up of [9, 16]) {
                    g.line(COLOURS.woodDark, 4, corner(...at(far), up - 1), corner(...at(end), up - 1));
                    g.line(COLOURS.woodLight, 2.4, corner(...at(far), up), corner(...at(end), up));
                }
                const posts = Math.ceil((end - far) / 0.7);
                for (let n = 0; n <= posts; n++) {
                    const [x, y] = corner(...at(far + (end - far) * n / posts));
                    g.box(COLOURS.woodDark, x - 2.8, y - 21, 5.6, 23, 2);
                    g.box(COLOURS.wood, x - 2.8, y - 21, 3.8, 22, 2);
                }
            }
        }

        /** The patch's two front sides, under its edges. */
        function drawSides(cols, rows) {
            const [left, front, right] = [corner(-0.5, rows - 0.5), corner(cols - 0.5, rows - 0.5), corner(cols - 0.5, -0.5)];
            const down = ([x, y], by) => [x, y + by];
            for (const [from, to, colour, grass] of [[left, front, COLOURS.side, COLOURS.sideGrass], [front, right, COLOURS.sideDark, COLOURS.sideGrassDark]]) {
                g.shape(COLOURS.shadow, down(from, DEPTH), down(to, DEPTH), down(to, DEPTH + 7), down(from, DEPTH + 7));
                g.shape(colour, from, to, down(to, DEPTH), down(from, DEPTH));
                g.shape(grass, from, to, down(to, 5), down(from, 5));
            }
        }

        /** A tile around 0, 0. kind: grass, dry or wet. other: every second tile is a bit darker. variant: where its tufts are. */
        function paintSoil(brush, kind, other, variant) {
            const b = pen(brush);
            const tile = (y, size, colour) => b.shape(colour, [0, y - TILE_H / 2 * size], [TILE_W / 2 * size, y], [0, y + TILE_H / 2 * size], [-TILE_W / 2 * size, y]);
            tile(0, 1.01, other ? COLOURS.grass : COLOURS.grassOther);
            if (kind === 'grass') {
                for (const [n, [x, y]] of [[-20, 1], [4, -11], [17, 5], [-4, 10]].entries()) {
                    if (n === variant) continue;
                    for (const side of [-1, 0, 1]) b.line(COLOURS.grassBlade, 1.5, [x + side * 1.5, y], [x + side * 3.5, y - 5]);
                }
                return;
            }
            const [soil, row, light] = kind === 'wet' ? [COLOURS.wet, COLOURS.wetRow, COLOURS.wetLight] : [COLOURS.dry, COLOURS.dryRow, COLOURS.dryLight];
            tile(0, 0.97, row);
            tile(1, 0.91, soil);
            for (const n of [-1.5, -0.5, 0.5, 1.5]) { // the furrows, along the rows
                b.line(row, 3.4, corner(n * 0.22, -0.37, -1), corner(n * 0.22, 0.37, -1));
                b.line(light, 1.5, corner(n * 0.22, -0.37, 2), corner(n * 0.22, 0.37, 2));
            }
        }

        const SOIL_BOX = { left: -TILE_W / 2 - 1, top: -TILE_H / 2 - 1, width: TILE_W + 2, height: TILE_H + 2 };

        /** The picture of tile i with that soil. */
        function soilPicture(i, kind) {
            const [col, row] = [i % STRIDE, Math.floor(i / STRIDE)];
            const other = (row + col) % 2 === 1;
            const variant = kind === 'grass' ? spotLuck(col, row, 3) % 5 : 0;
            return pictureOf(`${kind} ${other} ${variant}`, SOIL_BOX, (brush) => paintSoil(brush, kind, other, variant));
        }

        function drawSoil(i, kind) {
            copyPicture(ground, groundAt.lens, soilPicture(i, kind), SOIL_BOX, ...placeOf(i));
        }

        let ways = { key: '', roads: null, bare: null }; // the roads and where nothing grows (bareSpots()), which take a moment to work out, for the ground with that key

        /** Draws that part of the ground's picture, [left, top, right, bottom] in its own pixels, with the soil as it is in one.soil. */
        function paintLand(one, s, [left, top, right, bottom]) {
            const [cols, rows] = patch;
            if (ways.key !== one.key) {
                const roads = roadsOf(s);
                ways = { key: one.key, roads, bare: isPlain() ? null : bareSpots(s, roads) };
            }
            const { roads, bare } = ways;
            const sees = worldIn([left, top, right, bottom], one.lens);
            mustBeSharp = one !== wide;
            onLand(one, () => {
                ground.save();
                ground.setTransform(1, 0, 0, 1, 0, 0);
                ground.beginPath();
                ground.rect(left, top, right - left, bottom - top);
                ground.clip();
                ground.fillStyle = COLOURS.meadow;
                ground.fillRect(left, top, right - left, bottom - top);
                lookThrough(ground, one.lens);
                if (!isPlain()) drawMeadow(cols, rows, bare, sees);
                drawRoads(s, roads);
                if (guest) drawSurroundings(cols, rows);
                if (guest && !R.has(s, 'mill')) drawTree(-2.9, 0.1, 1.05); // where the player's own farm has the kitchen
                drawTree(0.3, -3, 1.15);
                if (!roads.back) drawTree(-1.9, -1.8, 0.9); // where the road goes
                drawLab(s);
                drawMachineHouses(s);
                drawTown(s);
                drawTree(cols - 0.9, -5, 1); // behind the silos and the loading station, on the far side of the road
                drawTree(-3.9, rows + 2.1, 1.1); // out of the way of the charging stations
                drawBarn(s);
                chargerPlaces(s).forEach((at, n) => drawDeck(s.chargers[n], at));
                drawPowerHouse(s);
                drawRoad(s);
                for (const way of [roads.back, roads.front]) if (way) drawMouth(cols + ROAD.aside - ROAD.wide, (way === roads.back ? way[0] : way.at(-1))[1]);
                drawHome(s);
                silosOf(s).map((silo, n) => [silo, n === 0 ? siloStage(s) : undefined]).reverse().forEach((one) => drawSilo(...one)); // the newest is furthest back
                drawStationBack(s);
                drawSiloPipes(s);
                drawFence(cols, rows);
                drawSides(cols, rows);
                if (s.vines.won > 0) drawPicnic(cols);
                one.soil.forEach((kind, i) => {
                    if (!kind) return;
                    const [x, y] = placeOf(i);
                    if (x > sees[0] - TILE_W && x < sees[2] + TILE_W && y > sees[1] - TILE_H && y < sees[3] + TILE_H) drawSoil(i, kind);
                });
                ground.restore();
            });
            mustBeSharp = false;
        }

        /** Draws the next part of that picture from the top down, 0 to 1 of it, and gives back whether it's done. */
        function paintLandOn(one, s, part) {
            const { width, height } = one.canvas;
            const to = Math.min(height, one.row + Math.ceil(height * part));
            paintLand(one, s, [0, one.row, width, to]);
            one.row = to;
            return to === height;
        }

        /** The soil is like that now: draws the tiles where it wasn't, at most that many. */
        function mendLand(one, soil, most = Infinity) {
            onLand(one, () => {
                for (let i = 0; i < soil.length && most > 0; i++) {
                    if (soil[i] === one.soil[i]) continue;
                    one.soil[i] = soil[i];
                    drawSoil(i, soil[i]);
                    most--;
                }
            });
        }

        /** Where that picture is on the canvas now: [left, top, how much it's stretched]. */
        function spotOn(one) {
            const stretch = lens[0] / one.lens[0];
            return [lens[1] - one.lens[1] * stretch, lens[2] - one.lens[2] * stretch, stretch];
        }

        /** Whether that picture is all over the canvas. */
        function isAllOver(one) {
            const [x, y, stretch] = spotOn(one);
            return x <= 0 && y <= 0 && x + one.canvas.width * stretch >= canvas.width && y + one.canvas.height * stretch >= canvas.height;
        }

        /** An empty picture for all the ground the camera can get to, in this game and with this size of the canvas. */
        function startWide(key, soil) {
            const [aside, down] = [view.width, view.height].map((size, n) => (size / 2 + Math.abs(size / 2 - middle[n])) / leastScale());
            const [left, top] = [edge[0] - aside, edge[1] - down];
            return startLand(Math.ceil((edge[2] + aside - left) * WIDE_SCALE), Math.ceil((edge[3] + down - top) * WIDE_SCALE), [WIDE_SCALE, -left * WIDE_SCALE, -top * WIDE_SCALE], key, [...soil]);
        }

        let soilNow = []; // what each tile's soil is in this picture: grass, dry, wet or null,
        let soilBefore = []; // and what it was in the last one

        /** Keeps the ground's pictures up to date. isSettled: the camera isn't zooming, so land gets sharp. since: ms since the last frame. */
        function drawGround(s, now, ratio, isSettled, since) {
            const [cols, rows] = R.size(s);
            const soil = s.tiles.map((tile, i) => (!tile ? null : !(tile.vine?.under ?? tile).tilled ? 'grass' : R.isWet(s, i, now) ? 'wet' : 'dry'));
            [soilBefore, soilNow] = [soilNow, soil];
            const key = [view.width, view.height, ratio, isPlain(), cols, rows, R.has(s, 'silo'), R.has(s, 'truck'), R.has(s, 'barn'), R.has(s, 'lab'), R.has(s, 'powerHouse'), ...Object.keys(MACHINES).map((id) => R.has(s, id)), s.chargers.join('.'), s.vines.won > 0, homeStage(s)].join();
            const start = () => {
                const [width, height] = [view.width, view.height].map((size) => Math.ceil(size * (1 + 2 * MARGIN) * ratio));
                return startLand(width, height, lensOf(centred(), ratio, { width, height }), key, [...soil]);
            };
            const isWideDone = () => wide?.key === key && wide.row === wide.canvas.height;
            if (land?.key !== key || (lens[0] !== land.lens[0] && !isAllOver(land) && !(isWideDone() && isAllOver(wide)))) {
                [land, nextLand] = [start(), null];
                paintLandOn(land, s, 1);
            } else {
                mendLand(land, soil);
                if (nextLand && (nextLand.lens[0] !== lens[0] || land.lens[0] === lens[0])) nextLand = null;
                if (land.lens[0] !== lens[0] && isSettled) {
                    nextLand ??= start();
                    nextLand.soil = [...soil];
                    if (paintLandOn(nextLand, s, Math.max(1 / LAND_PARTS, since / LAND_MS))) [land, nextLand] = [nextLand, null];
                }
                if (land.lens[0] === lens[0]) moveAlong(land, (part) => paintLand(land, s, part));
                else isBlurry = true;
            }
            if (nextLand || guest?.robot) return; // that one is behind the start screen, where nobody zooms
            if (wide?.key !== key) wide = startWide(key, soil);
            else if (!isWideDone()) paintLandOn(wide, s, 1 / WIDE_PARTS);
            mendLand(wide, soil, WIDE_SOIL);
        }

        /** Puts the ground's picture on the canvas, where it belongs for the camera now. */
        function copyGround() {
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            for (const one of isAllOver(land) ? [land] : [wide, land]) {
                const [x, y, stretch] = spotOn(one);
                // On whole pixels when it isn't stretched, which is faster and as sharp as it was drawn
                if (stretch === 1) ctx.drawImage(one.canvas, Math.round(x), Math.round(y));
                else ctx.drawImage(one.canvas, x, y, one.canvas.width * stretch, one.canvas.height * stretch);
            }
        }

        // ----- What's on the tiles

        function diamond(x, y, size) {
            ctx.beginPath();
            ctx.moveTo(x, y - TILE_H / 2 * size);
            ctx.lineTo(x + TILE_W / 2 * size, y);
            ctx.lineTo(x, y + TILE_H / 2 * size);
            ctx.lineTo(x - TILE_W / 2 * size, y);
            ctx.closePath();
        }

        function fillDiamond(x, y, size, colour, see = 1) {
            diamond(x, y, size);
            ctx.globalAlpha = see;
            ctx.fillStyle = colour;
            ctx.fill();
            ctx.globalAlpha = 1;
        }

        /** The grains of the fertilizer on a tile, or the few of Purge Powder left in its soil (isResidue). */
        function drawFertiliser(id, x, y, isResidue = false) {
            const picture = pictureOf(`${isResidue ? 'residue' : 'fertiliser'} ${id}`, SOIL_BOX, (brush) => {
                const b = pen(brush);
                for (const [dx, dy] of isResidue ? RESIDUE : GRAINS) {
                    b.blob(dx, dy + 1, 3, 2.2, COLOURS.shadow);
                    b.blob(dx, dy, 2.6, 2, FERTILISER[id]);
                }
            });
            copyPicture(ctx, lens, picture, SOIL_BOX, x, y);
        }

        /** One of the three weeds on a tile (n in WEEDS), standing at x, y. */
        function paintWeed(b, n, x, y) {
            const size = WEEDS[n][2];
            for (const [turn, long, colour] of [[-1.25, 10, COLOURS.weed], [1.2, 9, COLOURS.weed], [-0.45, 12, COLOURS.weedLight], [0.5, 11, COLOURS.weedLight], [0, 8, COLOURS.weed]]) {
                b.leaf(x, y, long * size, 2.4 * size, turn, colour);
            }
            if (n === 0) {
                b.line(COLOURS.weedLight, 1.3, [x, y], [x + 2, y - 15 * size]);
                b.blob(x + 2, y - 15 * size, 3 * size, 2.6 * size, COLOURS.weedFlower);
            }
        }

        /** The weeds around a crop, that big: jagged dark leaves, one with a dandelion. */
        function drawWeeds(x, y, size = 1) {
            const picture = pictureOf('weeds', BOX, (brush) => {
                const b = pen(brush);
                WEEDS.forEach(([dx, dy, size], n) => {
                    b.blob(dx, dy + 1, 7 * size, 3 * size, COLOURS.shadow);
                    paintWeed(b, n, dx, dy);
                });
            });
            if (size === 1) copyPicture(ctx, lens, picture, BOX, x, y);
            else stretchPicture(picture, BOX, x, y, { wide: size, high: size });
        }

        const BAR_STEPS = 17;
        const BAR_BOX = { left: 0, top: 0, width: 36, height: 5 };

        /** The bar for how far something is, from 0 to 1. Those on tile i start at barAt(). */
        function drawBar(x, y, part, colour) {
            const full = Math.min(1, Math.max(0, part));
            const paint = (brush, left, top, long) => {
                brush.fillStyle = COLOURS.bar;
                brush.fillRect(left, top, 36, 5);
                brush.fillStyle = colour;
                brush.fillRect(left + 1, top + 1, long, 3);
            };
            if (isFlat) { // a picture for each step, which is about a pixel from there
                const step = Math.round(full * BAR_STEPS);
                copyPicture(ctx, lens, pictureOf(`bar ${colour} ${step}`, BAR_BOX, (brush) => paint(brush, 0, 0, 34 * step / BAR_STEPS)), BAR_BOX, x - 18, y);
            } else paint(ctx, x - 18, y, 34 * full);
        }

        const BAR_UP = 22; // how much higher it is by the front wall of a greenhouse
        let byBricks = new Map(); // the tiles in this frame with the bricks of a greenhouse's front walls in front of them: [whether they're to the right, whether they're to the front]

        /**
         * Where the bar on tile i goes, that far under the tile's middle at y. By the front walls of a greenhouse it's moved up over the bricks,
         * which would hide most of it and leave its end sticking out under them.
         */
        const barAt = (i, y, under) => y + under - (byBricks.has(i) ? BAR_UP : 0);

        /** Draws what grows on tile i, without the leaves that would stick out under the bricks in front of it. */
        function drawBehindBricks(i, x, y, draw) {
            if (!byBricks.has(i)) return draw();
            const [isRight, isFront] = byBricks.get(i);
            const foot = y + TILE_H * (0.5 - HOUSE.inside); // where the two walls would meet, right under the tile's middle
            const [wide, high] = [TILE_W * 2, TILE_H * 8]; // more than anything on a tile covers
            const down = wide * TILE_H / TILE_W; // how much a wall goes down over that
            ctx.save();
            ctx.beginPath();
            ctx.moveTo(x - wide, y - high);
            ctx.lineTo(x + wide, y - high);
            ctx.lineTo(x + wide, foot + (isRight ? -down : down));
            ctx.lineTo(x, foot);
            ctx.lineTo(x - wide, foot + (isFront ? -down : down));
            ctx.closePath();
            ctx.clip();
            draw();
            ctx.restore();
        }

        /** How much of its time a golden crop has left, from 1 to 0. It has more of it at night (goldenBy() in farmRules.js). */
        const goldenPart = (golden, now) => (golden.until - now) / (R.isDay(golden.until - CONFIG.goldenNightMs) ? CONFIG.goldenMs : CONFIG.goldenNightMs);

        let glows = []; // [x, y, how far it reaches] of the crops that glow in the dark, drawn over the night in drawNight()
        let stars = []; // [x, y, size] of the ripe crops' sparkles, all drawn together on top of the crops

        const STARS_AT_ONCE = 50; // one path with thousands of them takes the browser many times as long as short ones

        function drawStars() {
            ctx.fillStyle = COLOURS.sparkle;
            ctx.beginPath();
            for (const [n, [x, y, size]] of stars.entries()) {
                if (n && n % STARS_AT_ONCE === 0) {
                    ctx.fill();
                    ctx.beginPath();
                }
                const thin = size * 0.24;
                ctx.moveTo(x, y - size);
                for (const [dx, dy] of [[thin, -thin], [size, 0], [thin, thin], [0, size], [-thin, thin], [-size, 0], [-thin, -thin]]) ctx.lineTo(x + dx, y + dy);
                ctx.closePath();
            }
            ctx.fill();
            stars = [];
        }

        /**
         * How far the giant pumpkin with that top left tile is at that time: the part of the way of its slowest tile, so the
         * nine grow as one and it's ripe once all of them are. It never is with a sick or wilted tile in it.
         */
        function giantPart(s, corner, now) {
            let part = 1;
            for (let row = 0; row < 3; row++) {
                for (let col = 0; col < 3; col++) {
                    const n = corner + row * STRIDE + col;
                    part = Math.min(part, R.isDead(s.tiles[n]) ? 0.99 : 1, R.grownAt(s, n, whenOn(n, now)) / R.needs(s.tiles[n]));
                }
            }
            return part;
        }

        /** A ripe giant pumpkin, drawn on the middle tile of its 3x3 at x, y. corner: its top left tile. */
        function drawGiant(s, corner, x, y, now, { still, giants }) {
            const golden = s.golden !== null && giants[s.golden.tile] === corner;
            const square = [0, 1, 2].flatMap((row) => [0, 1, 2].map((col) => corner + row * STRIDE + col));
            if (golden) fillDiamond(x, y, 2.9, COLOURS.golden, still ? 0.6 : 0.5 + 0.25 * Math.sin(now / 120));
            const weedy = square.filter((n) => R.hasWeeds(s, n, now));
            const isBehind = (n) => n === corner + STRIDE + 1 || placeOf(n)[1] < y - 1; // or under it
            /** The weeds on one of its tiles, or what's left of them while they're pulled. */
            const drawOn = (n, weedX, weedY, size = 1, isHidden = false) => (weedy.includes(n) ? drawWeeds(weedX, weedY, size) : drawPulled(n, weedX, weedY, size, now, still, isHidden));
            const overgrown = square.filter((n) => weedy.includes(n) || pulled.has(n));
            for (const n of overgrown) if (isBehind(n)) drawOn(n, ...placeOf(n), 1, true);
            const swell = still ? 1 : 1 + 0.018 * Math.sin(now / 480 + corner); // it's too heavy to hop like the small ones
            const picture = pictureOf(`giant ${golden}`, GIANT_BOX, (brush) => paintGiant(brush, golden));
            const [wide, high] = isInHouse(corner) ? [0.86, 0.68] : [1, 1]; // so it's under the roof
            stretchPicture(picture, GIANT_BOX, x, y, { wide, high: high * swell });
            for (const n of overgrown) { // the rest are in front of it, or it would hide them
                if (isBehind(n)) continue;
                const [weedX, weedY] = placeOf(n);
                if (Math.abs(weedX - x) < 1) drawOn(n, weedX, weedY); // the front tile, which it doesn't reach
                else drawOn(n, x + (weedX - x) * (weedY > y + 1 ? 1.3 : 1.1), y + (weedY - y) * 1.4, 0.7); // it reaches over these, so they're moved out to its foot
            }
            if (golden) {
                drawBar(x, barAt(corner + 2 * STRIDE + 2, y, 50), goldenPart(s.golden, now), COLOURS.golden);
            } else {
                const twinkle = (n) => (still ? 0 : 3 * Math.sin(now / 240 + corner + n * 2));
                stars.push([x + 60, y - 56, 7 + twinkle(0)], [x - 58, y - 52, 6 + twinkle(1)], [x + 36, y - 14, 5 + twinkle(2)]);
            }
        }

        /**
         * A sick tile (see "Sickness" in farmRules.js): purple mould on the soil and on the crop, when there is one, which has
         * gone dark, and spores rising from it.
         */
        function drawSick(s, i, x, y, now, { still }) {
            const tile = s.tiles[i];
            const pulse = still ? 0.5 : 0.5 + 0.5 * Math.sin(now / 300);
            fillDiamond(x, y, 0.94, COLOURS.sick, 0.3 + 0.15 * pulse);
            const stage = tile.crop === null ? -1 : Math.min(STAGES, Math.floor(tile.grown / R.needs(tile) * STAGES));
            const [paint, box, size] = plantsOn(tile);
            const picture = pictureOf(`sick ${tile.crop} ${stage} ${i % 2}${size}`, box, (brush) => {
                if (tile.crop !== null) {
                    paint(brush, tile.crop, stage, false, i % 2);
                    brush.globalCompositeOperation = 'source-atop'; // only on the crop itself
                    brush.fillStyle = COLOURS.sickTint;
                    brush.fillRect(box.left, box.top, box.width, box.height);
                    brush.globalCompositeOperation = 'source-over';
                }
                const b = pen(brush);
                for (const [dx, dy, size] of MOULD) {
                    b.blob(dx, dy, size, size * 0.7, COLOURS.sickDark);
                    b.blob(dx - size * 0.2, dy - size * 0.2, size * 0.55, size * 0.4, COLOURS.sickLight);
                }
            });
            copyPicture(ctx, lens, picture, box, x, y);
            if (still) return;
            for (let n = 0; n < 5; n++) {
                const part = (now / 2600 + n / 5 + i * 0.13) % 1;
                p.blob(x + Math.sin(n * 2.4 + part * 3) * 26, y + Math.cos(n * 2.4) * 10 - part * 44, 2.6 * (1 - part), 2.6 * (1 - part), COLOURS.sickLight);
            }
        }

        /**
         * A tile Purge Powder is working on (see "Sickness" in farmRules.js): the powder on the soil and yellow dust rising from
         * it, with a bar for how long is left, while the crop there wilts little by little.
         */
        function drawDying(s, i, x, y, now, { still, bars }) {
            const left = Math.min(1, (s.tiles[i].dying - now) / CONFIG.purgeMs);
            fillDiamond(x, y, 0.94, FERTILISER.purge, 0.15 + 0.3 * left);
            drawFertiliser(CONFIG.purge, x, y);
            if (s.tiles[i].crop !== null) drawWilted(s, i, x, y, Math.floor((1 - left) * WILTING) / WILTING);
            if (bars) drawBar(x, barAt(i, y, 15), left, FERTILISER.purge);
            if (still) return;
            for (let n = 0; n < 5; n++) {
                const part = (now / 2200 + n / 5 + i * 0.13) % 1;
                p.blob(x + Math.sin(n * 2.4 + part * 3) * 28, y + Math.cos(n * 2.4) * 10 - part * 40, 2.6 * (1 - part), 2.6 * (1 - part), FERTILISER.purge);
            }
        }

        /**
         * A crop that has wilted, as a modified one that failed or after Purge Powder: brown and hanging.
         * part: how far it is with that, from 0 to 1.
         */
        function drawWilted(s, i, x, y, part = 1) {
            const tile = s.tiles[i];
            const grown = tile.grown / R.needs(tile);
            const stage = grown >= 1 ? STAGES : Math.min(STAGES - 1, Math.floor(grown * STAGES) + 1); // big enough to see that it's hanging
            const [paint, box, size] = plantsOn(tile);
            const picture = pictureOf(`wilted ${part} ${tile.crop} ${stage} ${i % 2}${tile.dna ? ' modified' : ''}${size}`, box, (brush) => {
                brush.save();
                brush.transform(1, 0, -0.45 * part, 1 - 0.38 * part, 0, 4 * part); // leaning over and lower
                paint(brush, tile.crop, stage, false, i % 2);
                brush.restore();
                brush.globalCompositeOperation = 'source-atop'; // only on the crop itself
                brush.fillStyle = COLOURS.wiltedTint;
                brush.globalAlpha = part;
                brush.fillRect(BOX.left, BOX.top, BOX.width, BOX.height);
                brush.globalAlpha = 1;
                brush.globalCompositeOperation = 'source-over';
                if (tile.dna) paintLabel(brush);
            });
            copyPicture(ctx, lens, picture, box, x, y);
        }

        /** The label on a stick at the front of a modified crop's tile, so it can be told from a plain one. */
        function paintLabel(brush) {
            const b = pen(brush);
            b.line(COLOURS.label, 1.8, [-22, 17], [-22, 7]);
            b.box(COLOURS.label, -28, -1, 12, 9, 2);
            b.line(COLOURS.labelMark, 1.6, [-26, 1.5], [-18, 5.5]);
            b.line(COLOURS.labelMark, 1.6, [-26, 5.5], [-18, 1.5]);
        }

        /** The small picture of what grows on tile i at that stage, and what it covers. */
        function cropPicture(tile, i, stage, golden, asleep) {
            const [paint, box, size] = plantsOn(tile);
            const isStunted = tile.dna?.failed === 'stunted'; // half as many, so it's drawn smaller
            const picture = pictureOf(`${tile.crop} ${stage} ${golden} ${i % 2}${tile.dna ? ' modified' : ''}${isStunted ? ' stunted' : ''}${size}${asleep ? ' asleep' : ''}`, box, (brush) => {
                brush.save();
                if (isStunted) brush.scale(0.6, 0.6);
                paint(brush, tile.crop, stage, golden, i % 2, asleep);
                brush.restore();
                if (tile.dna) paintLabel(brush);
            });
            return [picture, box];
        }

        function drawCrop(s, i, x, y, now, how) {
            const { still, bars, giants, giantParts } = how;
            const tile = s.tiles[i];
            const corner = giants[i];
            if (corner !== -1) { // part of a giant pumpkin: it's drawn once it's ripe, on its middle tile, and grows as one till then
                giantParts[corner] ??= giantPart(s, corner, now);
                if (giantParts[corner] >= 1) {
                    if (i === corner + STRIDE + 1) drawGiant(s, corner, x, y, now, how);
                    return;
                }
            }
            const golden = s.golden?.tile === i;
            const isTitan = Boolean(tile.dna?.titan);
            if (tile.spreads) drawRunners(s, i, x, y, now, still);
            const grown = corner === -1 ? R.grownAt(s, i, now) / R.needs(tile) : giantParts[corner];
            const ripe = grown >= 1;
            const pulse = still ? 0.6 : 0.5 + 0.25 * Math.sin(now / 120);
            if (golden) {
                fillDiamond(x, y, 0.97, COLOURS.golden, pulse);
                if (!still) {
                    for (let n = 0; n < 6; n++) { // light streaming up from it
                        const part = (now / 900 + n / 6) % 1;
                        p.blob(x + Math.sin(n * 2.4) * 34, y + Math.cos(n * 2.4) * 12 - part * 46, 2.4 * (1 - part), 2.4 * (1 - part), COLOURS.sparkle);
                    }
                }
            }
            const bob = ripe && !still && !isFar() ? Math.abs(Math.sin(now / 320 + i)) * 2 : 0;
            const stage = ripe ? STAGES : Math.min(STAGES - 1, Math.floor(grown * STAGES));
            const isStunted = tile.dna?.failed === 'stunted';
            const asleep = R.isAsleep(tile.crop, now) || R.stillBy(s, i) === 'lamps'; // it's never dark under the lamps of a greenhouse
            const [picture, box] = cropPicture(tile, i, stage, golden, asleep);
            if (CONFIG.crops[tile.crop].night && !asleep && stage > 0) glows.push([x, y - (isTitan ? 40 : 14), (isTitan ? 110 : 60) * (isStunted ? 0.6 : 1) * (0.6 + 0.4 * grown)]);
            const bounce = bounceOf(i, now, still);
            if (isTitan && isInHouse(i)) stretchPicture(picture, box, x, y - bob, { wide: 0.72, high: 0.58 }); // the same for a giant of Giant Growth
            else if (bounce) stretchPicture(picture, box, x, y - bob, { wide: bounce[0], high: bounce[1] });
            else copyPicture(ctx, lens, picture, box, x, y - bob);
            if (R.hasWeeds(s, i, now)) drawWeeds(x, y);
            else if (pulled.has(i)) drawPulled(i, x, y, 1, now, still);
            if (golden) {
                drawBar(x, barAt(i, y, 15), goldenPart(s.golden, now), COLOURS.golden);
            } else if (ripe && isTitan) {
                const twinkle = (n) => (still ? 0 : 2.5 * Math.sin(now / 240 + i + n * 2));
                stars.push([x + 30, y - 62, 6.5 + twinkle(0)], [x - 32, y - 40, 5.5 + twinkle(1)], [x + 20, y - 18, 4.5 + twinkle(2)]);
            } else if (ripe) {
                stars.push([x + 25, y - 22, still ? 6 : 4.5 + 3 * Math.sin(now / 240 + i * 2)], [x - 23, y - 12, still ? 4 : 3 + 2 * Math.sin(now / 240 + i * 2 + 2)]);
            } else if (bars) {
                drawBar(x, barAt(i, y, 15), grown, asleep ? COLOURS.moonFlowerDark : COLOURS.barFill);
            }
        }

        /** What a ripe Vine Berry that has waited too long is up to: a runner over the ground to each tile it can spread to, longer the closer it is to doing it. */
        function drawRunners(s, i, x, y, now, still) {
            const at = R.creepsAt(s, i, now);
            if (at === 0) return;
            const part = 1 - Math.max(0, at - now) / ((CONFIG.berryLate + 1) * CONFIG.berryMs);
            if (part < 0.15) return; // it was picked in good time
            for (const n of R.creepsTo(s, i)) {
                const side = VINE_SIDES.findIndex(([col, row]) => R.beside(s, i, col, row) === n);
                const [toX, toY] = vineEdge(side).map((far) => far * 2 * Math.min(1, part));
                const sway = still ? 0 : Math.sin(now / 500 + side + i) * 2;
                const by = [x + toX * 0.5 + sway, y + toY * 0.5 - 7];
                p.bend(COLOURS.vineDark, 5, [x, y], by, [x + toX, y + toY]);
                p.bend(COLOURS.vineLight, 2.6, [x, y], by, [x + toX, y + toY]);
                p.leaf(x + toX * 0.6, y + toY * 0.6 - 3, 9, 4, toX > 0 ? 0.6 : -0.6, COLOURS.vineLight);
                p.blob(x + toX, y + toY, 3.4, 2.8, COLOURS.vineTip);
            }
        }

        // ----- The vines (chapter 9, see "The vines" in farmRules.js). What a vine is on stands still under it, and is drawn as it was
        // then, with the stems and leaves over it. A new one creeps in from the tile it grew from, and when they're cut they dry up one after
        // the other. A root's bulb is open, and glows, when it can be hit, and has its husk folded over it while it can't. The
        // heart is a big one. When it falls that takes a moment, and then a picnic table stands by Niels' house for good

        let covers = new Map(); // each covered tile => when it was covered, in this frame
        let vines = new Map(); // each covered tile => {kind, root, sides: the numbers in VINE_SIDES it goes on to, isThick}, in this frame
        let withering = new Map(); // tiles that were covered in an earlier frame => the same with {crop, from: when it starts to dry up}
        let heartFall = null; // the heart that just fell: {tile, crop, from}
        let vinesAt = 0; // when they were looked at last
        let hadWon = null; // whether the heart had fallen then; null before the first time
        let embers = []; // [x, y, size] of the buds that glow in the dark in this frame, drawn over the night
        let emberLight = null; // the light around a root, {crop, picture}

        /** The time the crop on tile i is drawn at: a covered one stands still. */
        const whenOn = (i, now) => Math.min(now, covers.get(i) ?? now);

        /** The heart's beat, from 0 to 1: two short ones and a pause. quick: how many times as fast. */
        function beat(now, still, quick = 1) {
            if (still) return 0.4;
            const at = (now * quick / 1500) % 1;
            const knock = (from) => Math.max(0, 1 - Math.abs(at - from) / 0.11);
            return Math.max(knock(0.12), knock(0.36) * 0.7);
        }

        /** What's drawn of a picture, stretched, leaning and turned around the point it stands on. */
        function stretchPicture({ canvas: picture }, box, x, y, { wide = 1, high = 1, lean = 0, turn = 0, see = 1 } = {}) {
            ctx.save();
            ctx.translate(x, y);
            if (turn) ctx.rotate(turn);
            ctx.transform(wide, 0, lean, high, 0, 0);
            ctx.globalAlpha = see;
            ctx.drawImage(picture, box.left, box.top, box.width, box.height);
            ctx.restore();
        }

        /** Looks at which tiles are covered now, how the vines on them are joined, and which are gone since the last frame. */
        function watchVines(s, now, still) {
            const before = vines;
            covers = new Map();
            vines = new Map();
            for (const i of s.vines.on) {
                const { kind, root, from, at } = s.tiles[i].vine;
                const one = { kind, root, sides: [], isThick: Boolean(s.tiles[i].vine.feeds), at };
                covers.set(i, at);
                vines.set(i, one);
                const parent = vines.get(from); // always before it in the list
                if (!parent) continue;
                const [cols, rows] = [i % STRIDE - from % STRIDE, Math.floor(i / STRIDE) - Math.floor(from / STRIDE)];
                const side = VINE_SIDES.findIndex(([col, row]) => col === cols && row === rows);
                parent.sides.push(side);
                parent.isThick = true;
                one.sides.push(side ^ 1); // the way back
            }
            const crop = s.vines.plant?.crop;
            const isNew = hadWon !== null && now - vinesAt < 3000 && !still; // not after the page was in the background
            const isWon = s.vines.won > 0;
            if (isNew && crop) {
                const gone = [...before].filter(([i]) => !vines.has(i) && s.tiles[i]);
                const heart = isWon && !hadWon ? before.get(gone.find(([, one]) => one.kind === 'heart')?.[0])?.root ?? -1 : -1;
                if (heart !== -1) heartFall = { tile: heart, crop, from: now };
                const [startCol, startRow] = heart === -1 ? [0, 0] : [heart % STRIDE + 0.5, Math.floor(heart / STRIDE) + 0.5];
                gone.forEach(([i, one], n) => {
                    if (one.kind === 'heart') return;
                    const later = heart === -1 ? Math.min(n, 14) * VINE_LATER_MS
                        : HEART_FALL_MS * 0.36 + Math.min(20, Math.hypot(i % STRIDE - startCol, Math.floor(i / STRIDE) - startRow)) * VINE_LATER_MS * 2;
                    withering.set(i, { ...one, crop, from: now + later });
                    if (n < 6 && heart === -1) burst(i, 'vine', crop);
                });
                for (const [i, one] of vines) if (one.kind !== 'vine' && one.root === i && !before.has(i)) for (const tile of [i, i, i]) burst(tile, 'soil');
            }
            for (const [i, one] of withering) if (still || vines.has(i) || now - one.from > VINE_GONE_MS) withering.delete(i);
            if (still || (heartFall && now - heartFall.from > HEART_FALL_MS)) heartFall = null;
            vinesAt = now;
            hadWon = isWon;
        }

        /** The two pictures of a vine: its stems, and what stands on them. */
        function vinePictures(crop, { sides, isThick }, variant) {
            const key = `${crop} ${[...sides].sort().join('')} ${isThick} ${variant}`;
            return [pictureOf(`vine ${key}`, VINE_BOX, (brush) => paintVine(brush, crop, sides, isThick, variant)),
                pictureOf(`vine leaves ${crop} ${isThick} ${variant}`, VINE_BOX, (brush) => paintVineLeaves(brush, crop, isThick, variant))];
        }

        /** A new vine that's on its way: its stem that far from the edge it comes over to the middle of its tile, with a head that looks about. */
        function drawCreeping(side, variant, x, y, part, now) {
            const [from, by] = [vineEdge(side), vineBend(side, variant)];
            const at = (t) => [0, 1].map((n) => [x, y][n] + from[n] * (1 - t) * (1 - t) + by[n] * 2 * t * (1 - t));
            const points = Array.from({ length: 9 }, (_, n) => at(part * n / 8));
            p.line(COLOURS.vineDark, 8, ...points);
            p.line(COLOURS.vine, 5.5, ...points);
            p.line(COLOURS.vineLight, 1.6, ...points.map(([px, py]) => [px, py - 1.3]));
            const [headX, headY] = at(part);
            const high = 9 + 3 * Math.sin(now / 130);
            p.bend(COLOURS.vineDark, 5.5, [headX, headY], [headX + 2, headY - high], [headX + 6 * Math.cos(now / 170), headY - high - 3]);
            p.bend(COLOURS.vineTip, 3, [headX, headY], [headX + 2, headY - high], [headX + 6 * Math.cos(now / 170), headY - high - 3]);
        }

        /** What's on a covered tile, over what stands there: a vine, or the root or heart it is a part of. */
        function drawVine(s, i, x, y, now, { still }) {
            const one = vines.get(i);
            const { crop } = s.vines.plant;
            const { hits, at, from } = s.tiles[i].vine;
            const variant = (i * 7 + Math.floor(i / STRIDE)) % 2;
            const part = still ? 1 : Math.min(1, (now - at) / VINE_CREEP_MS);
            fillDiamond(x, y, 0.98, COLOURS.vineTile, 0.34 * part);
            if (one.kind === 'heart') return; // drawHeart(), once for its four tiles
            if (one.kind === 'root') {
                drawVineSides(crop, one, variant, x, y);
                drawRoot(s, i, x, y, now, still);
                return;
            }
            // The ones that grow right out of an open root (or the heart) are what keep it shut: they light up
            if (from !== -1 && s.tiles[from].vine.kind !== 'vine' && s.tiles[one.root].vine.shut <= now) fillDiamond(x, y, 0.92, COLOURS.thorn, still ? 0.3 : 0.24 + 0.14 * Math.sin(now / 260));
            const [stems, leaves] = vinePictures(crop, one, variant);
            if (part < 1 && one.sides.length === 1) {
                drawCreeping(one.sides[0], variant, x, y, Math.min(1, part * 1.6), now);
                if (part > 0.55) stretchPicture(leaves, VINE_BOX, x, y, { wide: (part - 0.55) / 0.45, high: (part - 0.55) / 0.45 });
                return;
            }
            copyPicture(ctx, lens, stems, VINE_BOX, x, y);
            if (s.tiles[i].vine.feeds) {
                fillDiamond(x, y, 0.95, COLOURS.thorn, still ? 0.3 : 0.2 + 0.16 * Math.sin(now / 260));
                const high = part * (still ? 1 : 1 + 0.02 * Math.sin(now / 420));
                stretchPicture(pictureOf(`feeder ${crop}`, ROOT_BOX, (brush) => paintFeeder(brush, crop)), ROOT_BOX, x, y, { wide: 0.5 + 0.5 * part, high });
                embers.push([x - 4, y - 38, 4]);
                if (hits > 0) drawBar(x, barAt(i, y, 17), 1 - hits / R.stemHits(s, i), COLOURS.vineTip);
                return;
            }
            if (still || isPlain()) copyPicture(ctx, lens, leaves, VINE_BOX, x, y);
            else stretchPicture(leaves, VINE_BOX, x, y, { lean: 0.09 * Math.sin(now / 780 + i * 1.3), high: 1 + 0.03 * Math.sin(now / 610 + i) });
            embers.push([x - (variant ? -1 : 1) * 7, y - 7.5, 2.4]);
            if (hits > 0) drawBar(x, barAt(i, y, 13), 1 - hits / R.stemHits(s, i), COLOURS.vineTip);
        }

        /** The stems that go out from a root's or the heart's tile, under it. */
        function drawVineSides(crop, { sides }, variant, x, y) {
            if (sides.length) copyPicture(ctx, lens, vinePictures(crop, { sides, isThick: true }, variant)[0], VINE_BOX, x, y);
        }

        /** Whether the root (or the heart) with its first tile at r can be hit at that time. */
        const isOpenAt = (s, r, now) => R.cantStrike({ ...s, time: now }, r) === null;

        /** How hard a root or the heart shakes to the side, after a hit. */
        function shakeOf({ shut, hits }, long, now, still) {
            const since = now - (shut - long);
            return still || hits === 0 || since < 0 || since > HIT_MS ? 0 : Math.sin(since / 22) * 5 * (1 - since / HIT_MS);
        }

        /** The three parts of a root or the heart: {box, parts, bulb}. */
        function headPictures(name, box, parts, crop, isOpen) {
            const of = (part) => pictureOf(`${name} ${part} ${crop} ${isOpen}`, box, (brush) => {
                brush.lineJoin = 'round';
                parts[part](brush, crop, isOpen);
            });
            return [of('back'), of('bulb'), of('front')];
        }

        /**
         * Draws a root or the heart standing at x, y, with its bulb a bit bigger by beating (0 to 1). middle: the middle of the
         * bulb. how: as in stretchPicture(), for all of it.
         */
        function drawHead([back, bulb, front], box, [middleX, middleY], x, y, beating, { wide = 1, high = 1, lean = 0, turn = 0, see = 1 } = {}) {
            const swell = 1 + 0.07 * beating;
            ctx.save();
            ctx.translate(x, y);
            if (turn) ctx.rotate(turn);
            ctx.transform(wide, 0, lean, high, 0, 0);
            ctx.globalAlpha = see;
            ctx.drawImage(back.canvas, box.left, box.top, box.width, box.height);
            ctx.drawImage(bulb.canvas, middleX + (box.left - middleX) * swell, middleY + (box.top - middleY) * swell, box.width * swell, box.height * swell);
            ctx.drawImage(front.canvas, box.left, box.top, box.width, box.height);
            ctx.restore();
        }

        /** How much of its hits a root or the heart has left, and under that how long it stays shut. */
        function drawHeadBars({ hits, needs, shut }, long, x, y, now, colour, wide) {
            for (const [part, low, fill] of [[1 - hits / needs, 0, colour], [(shut - now) / long, 7, COLOURS.metal]]) {
                if (part <= 0) continue;
                ctx.fillStyle = COLOURS.bar;
                ctx.fillRect(x - wide / 2 - 1, y + low, wide + 2, low ? 4 : 6);
                ctx.fillStyle = fill;
                ctx.fillRect(x - wide / 2, y + low + 1, wide * Math.min(1, part), low ? 2 : 4);
            }
        }

        /** The Weedkiller on a root or the heart: drops that run down its bulb. wide and high: half the bulb's size, up: how high its middle is. */
        function drawSoaked(x, y, [wide, high], up, now, still) {
            for (const [aside, start] of [[-0.62, 0.1], [-0.3, 0.55], [0.05, 0.3], [0.38, 0.8], [0.66, 0.45]]) {
                const part = still ? start : (now / 2600 + start) % 1;
                const size = wide * 0.11;
                const [dropX, dropY] = [x + aside * wide * (1 + 0.25 * part), y - up - high * 0.7 + part * high * 1.9];
                ctx.globalAlpha = Math.min(1, (1 - part) * 3) * 0.95;
                p.blob(dropX, dropY, size + 1.2, size * 1.5 + 1.2, COLOURS.sprayDark);
                p.blob(dropX, dropY, size, size * 1.5, COLOURS.spray);
            }
            ctx.globalAlpha = 1;
        }

        function drawRoot(s, i, x, y, now, still) {
            const { crop } = s.vines.plant;
            const { vine } = s.tiles[i];
            const isOpen = isOpenAt(s, i, now);
            const up = still ? 1 : Math.min(1, (now - vine.at) / ROOT_UP_MS);
            const rise = up < 1 ? Math.max(0.05, up * (1 + 0.35 * Math.sin(up * Math.PI))) : 1; // a bit too far, and back
            const beating = beat(now + i * 137, still);
            const size = vine.again ? 0.72 : 1; // one that came back is a small one
            if (isOpen) fillDiamond(x, y, 0.95, FRUIT[crop][0], 0.22 + 0.3 * beating);
            drawStakes(vine, 1, x, y, false);
            drawHead(headPictures('root', ROOT_BOX, ROOT_PARTS, crop, isOpen), ROOT_BOX, ROOT.bulb, x + shakeOf(vine, CONFIG.vineShutMs, now, still), y, beating,
                { high: rise * size, wide: (0.6 + 0.4 * rise) * size, lean: still ? 0 : 0.03 * Math.sin(now / 900 + i) });
            if (up === 1 && R.isArmoured(s, i)) copyPicture(ctx, lens, pictureOf('root armour', ROOT_BOX, paintArmour), ROOT_BOX, x, y);
            if (vine.spray > 0) drawSoaked(x, y, ROOT.half, -ROOT.bulb[1], now, still);
            drawStakes(vine, 1, x, y, true);
            if (isOpen) embers.push([x, y - 31, 7]);
            drawHeadBars(vine, CONFIG.vineShutMs, x, y + 17, now, FRUIT[crop][0], 46);
        }

        /** The heart, over its 2x2 tiles, with x, y in the middle of them. r: its first tile. */
        function drawHeart(s, r, x, y, now, still) {
            const { crop } = s.vines.plant;
            const { vine } = s.tiles[r];
            const isOpen = isOpenAt(s, r, now);
            const beating = beat(now, still, 1 + vine.hits / vine.needs); // quicker as it gets weak
            const up = still ? 1 : Math.min(1, (now - vine.at) / HEART_UP_MS);
            const rise = up * up * (3 - 2 * up);
            const shake = up < 1 ? Math.sin(now / 28) * 3 * (1 - up) : shakeOf(vine, CONFIG.vineHeartShutMs, now, still) * 1.6;
            if (up < 1 && Math.random() < 0.2) burst(r, 'soil');
            fillDiamond(x, y, 2.3, isOpen ? COLOURS.light : FRUIT[crop][0], (isOpen ? 0.2 : 0.08) + 0.22 * beating);
            drawStakes(vine, 2, x, y, false);
            drawHead(headPictures('heart', HEART_BOX, HEART_PARTS, crop, isOpen), HEART_BOX, HEART.bulb, x + shake, y, beating,
                { high: Math.max(0.04, rise), wide: 0.5 + 0.5 * rise, lean: still ? 0 : 0.022 * Math.sin(now / 1300) });
            if (vine.spray > 0) drawSoaked(x, y, HEART.half, -HEART.bulb[1], now, still);
            drawStakes(vine, 2, x, y, true);
            if (isOpen) embers.push([x, y - 112, 20]);
            drawHeadBars(vine, CONFIG.vineHeartShutMs, x, y + 44, now, FRUIT[crop][0], 110);
        }

        /** A vine or a root drying up after it was cut: brown, thinner and thinner, and gone. */
        function drawWithering(i, x, y, now) {
            const { crop, from, kind, ...one } = withering.get(i);
            if (kind === 'heart') return;
            const part = Math.min(1, Math.max(0, (now - from) / VINE_GONE_MS));
            const variant = (i * 7 + Math.floor(i / STRIDE)) % 2;
            const isRoot = kind === 'root';
            const box = isRoot ? ROOT_BOX : VINE_BOX;
            const paint = (brush) => {
                if (isRoot) for (const name of ['back', 'bulb', 'front']) ROOT_PARTS[name](brush, crop, false);
                else {
                    paintVine(brush, crop, one.sides, one.isThick, variant);
                    paintVineLeaves(brush, crop, one.isThick, variant);
                }
            };
            const key = isRoot ? `root ${crop}` : `${crop} ${[...one.sides].sort().join('')} ${one.isThick} ${variant}`;
            const dry = pictureOf(`dried ${key}`, box, (brush) => {
                paint(brush);
                brush.globalCompositeOperation = 'source-atop';
                brush.fillStyle = COLOURS.driedTint;
                brush.fillRect(box.left, box.top, box.width, box.height);
            });
            stretchPicture(dry, box, x, y, { high: 1 - 0.75 * part, wide: 1 - 0.25 * part, lean: 0.4 * part * (variant ? 1 : -1), see: 1 - part * part });
        }

        /** The heart falling, with x, y in the middle of its tiles: it beats itself to pieces, a flash, and then it dries up and goes down. */
        function drawFalling(x, y, now) {
            const { tile, crop, from } = heartFall;
            const part = Math.min(1, (now - from) / HEART_FALL_MS);
            const [torn, down] = [0.36, 0.78]; // when it bursts, and when it's down
            if (part < torn) {
                const rage = part / torn;
                const swell = beat(now, false, 2 + rage * 3) + rage * 1.6;
                fillDiamond(x, y, 2.4 + rage * 2, COLOURS.light, 0.3 + 0.4 * rage);
                drawHead(headPictures('heart', HEART_BOX, HEART_PARTS, crop, true), HEART_BOX, HEART.bulb, x + Math.sin(now / 21) * 7 * rage, y, swell, { lean: Math.sin(now / 90) * 0.05 * rage });
                if (Math.random() < 0.3) burst(tile, 'vine', crop);
            } else {
                const fall = Math.min(1, (part - torn) / (down - torn));
                const dry = pictureOf(`dried heart ${crop}`, HEART_BOX, (brush) => {
                    brush.lineJoin = 'round';
                    for (const name of ['back', 'bulb', 'front']) HEART_PARTS[name](brush, crop, true);
                    brush.globalCompositeOperation = 'source-atop';
                    brush.fillStyle = COLOURS.driedTint;
                    brush.fillRect(HEART_BOX.left, HEART_BOX.top, HEART_BOX.width, HEART_BOX.height);
                });
                stretchPicture(dry, HEART_BOX, x, y, { high: 1 - 0.72 * fall * fall, wide: 1 + 0.12 * fall, lean: -0.5 * fall * fall, see: part < down ? 1 : (1 - part) / (1 - down) });
                if (fall < 0.7 && Math.random() < 0.5) burst([tile, tile + 1, tile + STRIDE, tile + STRIDE + 1][Math.floor(Math.random() * 4)], Math.random() < 0.6 ? 'gold' : 'fruit', crop);
                // The light it held goes out over the farm in rings
                for (const late of [0, 0.09, 0.18]) {
                    const ring = (part - torn - late) / 0.3;
                    if (ring <= 0 || ring >= 1) continue;
                    ctx.globalAlpha = (1 - ring) * 0.8;
                    ctx.strokeStyle = late ? COLOURS.golden : COLOURS.sparkle;
                    ctx.lineWidth = 14 * (1 - ring) + 2;
                    ctx.beginPath();
                    ctx.ellipse(x, y - 60 * (1 - ring), 520 * ring, 260 * ring, 0, 0, Math.PI * 2);
                    ctx.stroke();
                }
                ctx.globalAlpha = 1;
            }
        }

        /** The picnic table, under a tree on the other side of the road, down from Niels' house, from the day the heart fell. */
        function drawPicnic(cols) {
            const [col, row] = [cols + ROAD.aside + PICNIC.at[0], PICNIC.at[1]];
            const [x, y] = place(col, row);
            // Mown grass that gets longer the further out it is, until it's the meadow, with flowers where nobody mows
            drawWorn(col, row, PICNIC.lawn, PICNIC.lawn, ROADS.lawn, 0.85);
            for (let n = 0; n < 34 && !isPlain(); n++) {
                const [angle, far] = [n * 2.4, PICNIC.lawn * (0.62 + spotLuck(n, 1, 16) / 2600)];
                const [tuftX, tuftY] = corner(col + Math.cos(angle) * far, row + Math.sin(angle) * far);
                if (Math.cos(angle) * far + PICNIC.at[0] < ROAD.wide + 0.3) continue; // on the road
                if (n % 3) drawTuft(tuftX, tuftY, 0.9);
                else {
                    g.line(COLOURS.blade, 1.2, [tuftX, tuftY], [tuftX, tuftY - 5]);
                    g.blob(tuftX, tuftY - 6, 1.9, 1.6, FLOWERS[n % FLOWERS.length]);
                }
            }
            drawWorn(col, row, 1.15, 0.95, ROADS.earth, 0.35); // where they have walked around the table
            ground.save();
            ground.translate(x, y);
            paintPicnic(ground);
            ground.restore();
            drawTree(col + PICNIC.tree[0], row + PICNIC.tree[1], 1.35); // in front of the end of the table
        }

        /** The logs of the fence around a root or the heart (wide: 1 or 2 tiles) with its middle at x, y: the ones behind it, or the ones in front of it. */
        function drawStakes({ fence }, wide, x, y, isFront) {
            if (fence === 0) return;
            const box = { left: -wide * 48 - 6, top: -wide * 24 - 44, width: wide * 96 + 12, height: wide * 48 + 50 };
            copyPicture(ctx, lens, pictureOf(`stakes ${fence} ${wide} ${isFront}`, box, (brush) => paintStakes(brush, fence, CONFIG.vineFenceHolds, isFront, wide)), box, x, y);
        }

        /**
         * Over the tiles: beads of light that run from the stem that feeds an armoured root to that root, so it can be found, and where
         * a linked root that was pulled out is on its way back, with a bar that runs out until it's there.
         */
        function drawTricks(s, now, still) {
            if (!s.vines.on.length) return;
            const [fruit, fruitDark] = FRUIT[s.vines.plant.crop];
            for (const i of s.vines.on) {
                const { feeds, root } = s.tiles[i].vine;
                if (!feeds) continue;
                const [[fromX, fromY], [toX, toY]] = [placeOf(i), placeOf(root)];
                const count = Math.max(3, Math.round(Math.hypot(toX - fromX, toY - fromY) / 34));
                for (let n = 0; n < count; n++) {
                    const part = ((still ? 0.5 : now / 2400) * (still ? 1 : 3 / count) + n / count) % 1;
                    const [x, y] = [fromX + (toX - fromX) * part, fromY + (toY - fromY) * part - 5];
                    const size = Math.min(1, 6 * part, 6 * (1 - part));
                    p.blob(x, y, 7.6 * size, 6.2 * size, COLOURS.vineDark);
                    p.blob(x, y, 5.6 * size, 4.5 * size, fruit);
                    p.blob(x - 1.4 * size, y - 1.4 * size, 2 * size, 1.5 * size, COLOURS.sparkle);
                    embers.push([x, y, 3 * size]);
                }
            }
            for (const { tile, at } of s.vines.back) {
                if (vines.has(tile)) continue;
                const [x, y] = placeOf(tile);
                p.blob(x, y + 3, 16, 7, COLOURS.dryRow);
                p.blob(x - 1, y + 1.5, 13, 5, COLOURS.dry);
                bud(p, x, y - 7 - (still ? 0 : 1.5 * Math.sin(now / 240)), 1.3, [fruit, fruitDark]);
                drawBar(x, barAt(tile, y, 13), Math.max(0, Math.min(1, (at - now) / CONFIG.vineLinkMs)), COLOURS.vineTip);
            }
        }

        // The fireflies of the wave that's worst at night: cold blue ones that wind their way up over each root that's open, as smoke would.
        // Nothing like the warm ones around a golden crop, and none of them fly from the android
        const ROOT_FLIES = 9;
        let coldLight = null; // their light

        function drawRootFlies(s, now, still) {
            if (R.vineTrick(s) !== 'night' || R.isDay(now)) return;
            const size = Math.max(1, 0.6 / camera.scale); // far out they're no smaller on the screen
            coldLight ??= makeLamp('120, 205, 255');
            for (const r of R.vineHeads(s)) {
                if (!isOpenAt(s, r, now)) continue;
                const [x, y] = placeOf(r);
                for (let n = 0; n < ROOT_FLIES; n++) {
                    const part = ((still ? 0 : now / 3400) + n / ROOT_FLIES) % 1;
                    const turn = part * 11 + n * 2.1;
                    const wide = 30 - 16 * part;
                    const [flyX, flyY] = [x + Math.cos(turn) * wide * size, y - (6 + part * 96) * size + Math.sin(turn) * wide * 0.4 * size];
                    const bright = Math.min(1, 5 * part, 3 * (1 - part));
                    if (!isPlain()) {
                        ctx.globalAlpha = 0.8 * bright;
                        ctx.drawImage(coldLight, flyX - 17 * size, flyY - 17 * size, 34 * size, 34 * size);
                    }
                    ctx.globalAlpha = 0.3 + 0.7 * bright;
                    p.blob(flyX, flyY, 2.4 * size, 2.4 * size, COLOURS.coldFly);
                }
            }
            ctx.globalAlpha = 1;
        }

        /** What glows of the vines in the dark, over it: the buds, and the light of the roots. */
        function drawEmbers(s, now, still) {
            const how = darkness(now);
            if (!embers.length || !how) return;
            const [fruit] = FRUIT[s.vines.plant.crop];
            if (!isPlain()) {
                if (emberLight?.colour !== fruit) emberLight = { colour: fruit, picture: makeLamp([1, 3, 5].map((at) => parseInt(fruit.slice(at, at + 2), 16)).join(', ')) };
                for (const [x, y, size] of embers) {
                    if (size < 3) continue;
                    const far = size * (9 + 3 * beat(now + x, still));
                    ctx.globalAlpha = 0.5 * how;
                    ctx.drawImage(emberLight.picture, x - far, y - far, far * 2, far * 2);
                }
            }
            ctx.globalAlpha = how * 0.9;
            ctx.beginPath();
            for (const [x, y, size] of embers) {
                const now = Math.min(size, 4);
                ctx.moveTo(x + now, y);
                ctx.arc(x, y, now, 0, Math.PI * 2);
            }
            ctx.fillStyle = fruit;
            ctx.fill();
            ctx.globalAlpha = 1;
        }

        /**
         * An arrow at the edge of the picture towards each root (or the heart) that's outside it. Over the dark, so they're seen at night.
         */
        function drawHeads(s, now, still, ratio) {
            const heads = R.vineHeads(s);
            if (!heads.length) return;
            const { crop } = s.vines.plant;
            const fed = s.vines.on.filter((i) => s.tiles[i].vine.feeds); // each stands in for its armoured root, as that's where to go
            const spots = [...fed, ...heads.filter((r) => !R.isArmoured(s, r))].map((r) => {
                const isHeart = s.tiles[r].vine.kind === 'heart';
                const [col, row] = [r % STRIDE, Math.floor(r / STRIDE)];
                return { isHeart, at: isHeart ? place(col + 0.5, row + 0.5) : place(col, row) };
            });
            ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
            const { left, top, width, height } = open;
            const gap = 26;
            for (const { isHeart, at } of spots) {
                const [x, y] = [(at[0] - camera.x) * camera.scale + middle[0], (at[1] - camera.y) * camera.scale + middle[1]];
                if (x > left && x < left + width && y > top && y < top + height + 30) continue;
                const [dx, dy] = [x - middle[0], y - middle[1]];
                const part = Math.min((width / 2 - gap) / Math.max(1, Math.abs(dx)), (height / 2 - gap) / Math.max(1, Math.abs(dy)));
                const [markX, markY] = [middle[0] + dx * part, middle[1] + dy * part];
                const [size, turn] = [isHeart ? 1.35 : 1, Math.atan2(dy, dx)];
                const out = (far, aside) => [markX + Math.cos(turn + aside) * far * size, markY + Math.sin(turn + aside) * far * size];
                p.shape(COLOURS.thorn, out(25, 0), out(15, 0.75), out(15, -0.75));
                p.blob(markX, markY, 15.5 * size, 15.5 * size, COLOURS.thorn);
                p.blob(markX, markY, 13.5 * size, 13.5 * size, COLOURS.vineDark);
                const swell = size * (1 + 0.12 * beat(now, still));
                p.blob(markX, markY + 1, 7.5 * swell, 8.5 * swell, FRUIT[crop][1]);
                p.blob(markX - 0.8, markY, 6 * swell, 7 * swell, FRUIT[crop][0]);
                p.leaf(markX, markY - 5 * size, 6 * size, 2.4 * size, -0.7, COLOURS.vineLight);
                p.leaf(markX, markY - 5 * size, 6 * size, 2.4 * size, 0.7, COLOURS.vineLight);
            }
            lookThrough(ctx, lens);
        }

        // The sprinklers are off while it rains, as the rain waters every tile: no water, and the arms stand still where they were
        // when it started, and turn on from there when it's over. It's only drawn: the rules needn't know, as it's all wet anyway
        let isRaining = false; // in this frame
        let rained = 0; // how many ms of rain there have been since the page opened, which the arms are behind

        const turnOf = (rig, now, still) => (still ? 0.4 : (now - rained) / rig.turnMs % (Math.PI * 2)); // which way a sprinkler's first arm points
        const armsOf = (rig, turn) => Array.from({ length: rig.count }, (_, n) => turn + n * Math.PI * 2 / rig.count); // and all of them

        /** A sprinkler's arms from the back to the front, and what finds a point that far out along one and that high up. */
        const armsAt = (rig, x, y, now, still) => [
            armsOf(rig, turnOf(rig, now, still)).sort((one, other) => Math.sin(one) - Math.sin(other)),
            (angle, far, high) => [x + Math.cos(angle) * far, y + Math.sin(angle) * far * 0.5 - high],
        ];

        /** The part that turns on top of a sprinkler (RIG or SPRINKLER): steel pipes with brass nozzles on a red hub. The giant one's hang in wires. */
        function drawArms(rig, x, y, now, still) {
            const { arms: up, long, thick } = rig;
            const [arms, at] = armsAt(rig, x, y, now, still);
            const hasWires = rig === RIG;
            const paintArm = (angle) => {
                const bent = at(angle, long * 0.8, up + 2 * thick); // from here the end points up a bit
                p.line(COLOURS.metalDark, 7 * thick, at(angle, 4 * thick, up), bent, at(angle, long * 0.9, up + 7 * thick));
                p.line(COLOURS.metal, 3 * thick, at(angle, 4 * thick, up + 1.2 * thick), [bent[0], bent[1] - 1.2 * thick], at(angle, long * 0.9, up + 8 * thick));
                if (hasWires) p.line(COLOURS.metalDark, 1.4, at(angle, 0, up + 19), at(angle, long * 0.7, up + 3));
                p.line(COLOURS.brassDark, 8 * thick, at(angle, long * 0.88, up + 6 * thick), at(angle, long, up + 12 * thick));
                p.line(COLOURS.brass, 4.6 * thick, at(angle, long * 0.88, up + 7 * thick), at(angle, long, up + 13 * thick));
            };
            const behind = arms.filter((angle) => Math.sin(angle) < 0);
            for (const angle of behind) paintArm(angle);
            if (hasWires) p.line(COLOURS.metalDark, 4, [x, y - up], [x, y - up - 19]); // the mast they hang from
            p.blob(x, y - up + 2 * thick, 10.5 * thick, 7.5 * thick, COLOURS.barnDark);
            p.blob(x, y - up - thick, 10 * thick, 7 * thick, COLOURS.barn);
            for (const angle of arms) if (!behind.includes(angle)) paintArm(angle);
            if (hasWires) p.blob(x, y - up - 20, 3, 3, COLOURS.brass);
            else p.blob(x, y - up - 4, 2.4, 2, COLOURS.brass);
        }

        /** A sprinkler on its tile: paintStand(), and the arms that turn on top. Its water is drawn on its own (drawAllWater()), over the crops around it. */
        function drawSprinkler(x, y, now, still, hasArms = true) {
            copyPicture(ctx, lens, pictureOf('stand', STAND_BOX, paintStand), STAND_BOX, x, y);
            if (hasArms) drawArms(SPRINKLER, x, y, now, still);
        }

        /**
         * A giant sprinkler, on its 2x2 tiles, with x, y in the middle of them: paintRig(), and the three pipes that turn on top.
         * The water they throw is drawn on its own (drawAllWater()), as that's over the crops around it.
         */
        function drawGiantSprinkler(x, y, now, still, hasArms = true) {
            copyPicture(ctx, lens, pictureOf('rig', RIG_BOX, paintRig), RIG_BOX, x, y);
            if (hasArms) drawArms(RIG, x, y, now, still);
        }

        /** Adds drop number k of some falling water to that path, when it's that part of the way down. thick: 1 for the giant sprinkler's, less for smaller drops. */
        function addDrop(brush, x, y, k, part, thick) {
            const size = (1.5 + 1.9 * Math.min(1, part * 2.5)) * (0.6 + 0.4 * ((k * 0.43) % 1)) * Math.min(1, (1 - part) * 8) * (0.4 + 0.6 * thick); // gone as it lands
            brush.moveTo(x + size, y);
            brush.arc(x, y, size, 0, Math.PI * 2);
        }

        /**
         * The water from a sprinkler's arms (RIG or SPRINKLER): drops all the way from the nozzle, close together there and further
         * apart as they fall. They land anywhere from halfway out to as far as it reaches, and trail behind as the arms turn.
         */
        function drawWater(brush, rig, x, y, now, still) {
            const { arms: up, long, thick, reach, hump, turnMs, fallMs, drops } = rig;
            /** Where the water that's thrown that far is when it's that part of the way down, and that far to the side. */
            const fall = (angle, land, part, aside) => {
                const way = angle - part * fallMs / turnMs + aside * part;
                const out = long + 2 + (land - long - 2) * part;
                return [x + Math.cos(way) * out, y + Math.sin(way) * out * 0.5 - (up + 13 * thick) * (1 - part * part) - hump * part * (1 - part)];
            };
            brush.fillStyle = COLOURS.water;
            brush.globalAlpha = 0.85;
            brush.beginPath(); // the drops, all in one go
            for (const [n, angle] of armsOf(rig, turnOf(rig, now, still)).entries()) {
                for (let k = 0; k < drops; k++) {
                    const luck = (k * 0.618 + n * 0.37) % 1; // the same for a drop all the way, and spread out evenly
                    const other = (k * 0.755 + n * 0.21) % 1;
                    const part = still ? (k + 0.5) / drops : (now / fallMs + k / drops + n * 0.21) % 1;
                    addDrop(brush, ...fall(angle, reach * (1 - 0.45 * luck * luck), part, (other - 0.5) * 0.5), k, part, thick);
                }
            }
            brush.fill();
            brush.globalAlpha = 1;
        }

        const waters = new Map(); // RIG and SPRINKLER => the canvas with its water in this frame

        /** The water of all the sprinklers in turning (see startField()). None while it rains. */
        function drawAllWater(turning, now, still) {
            if (isRaining) return;
            for (const rig of [RIG, SPRINKLER]) {
                const all = turning.filter(([one]) => one === rig);
                if (!isFar() || all.length < 3) {
                    for (const [, x, y] of all) drawWater(ctx, rig, x, y, now, still);
                    continue;
                }
                const high = rig.arms + 13 * rig.thick + rig.hump; // the drops never get higher than that over the ground they're thrown from
                const box = { left: -rig.reach - 8, top: -rig.reach / 2 - high - 8, width: 2 * rig.reach + 16, height: rig.reach + high + 16 };
                const [scale] = lens;
                const picture = waters.get(rig) ?? document.createElement('canvas');
                waters.set(rig, picture);
                Object.assign(picture, { width: Math.ceil(box.width * scale), height: Math.ceil(box.height * scale) }); // which also clears it
                const brush = picture.getContext('2d');
                brush.setTransform(scale, 0, 0, scale, -box.left * scale, -box.top * scale);
                drawWater(brush, rig, 0, 0, now, still);
                goFlat();
                for (const [, x, y] of all) copyPicture(ctx, lens, { canvas: picture, scale }, box, x, y);
                leaveFlat();
            }
        }

        /** A solar panel on its tile. A bit of light goes over it now and then while the sun is out. */
        function drawPanel(x, y, now, still) {
            copyPicture(ctx, lens, pictureOf('panel', PANEL_BOX, paintPanel), PANEL_BOX, x, y);
            if (still || !isSunny) return;
            const part = (now / 5200 - (x + y * 2) / 900) % 1; // from one to the next, as a cloud's shadow goes
            const at = part * 5;
            if (at > 1) return;
            const on = (along, up) => { const [aside, down] = beside(-0.36 + along * 0.72, 0.28 - up * 0.54, 11 + 27 * up); return [x + aside, y + down]; };
            ctx.globalAlpha = 0.45 * Math.sin(at * Math.PI);
            p.shape(COLOURS.android, on(Math.max(0, at - 0.14), 0), on(at, 0), on(Math.min(1, at + 0.14), 1), on(at, 1));
            ctx.globalAlpha = 1;
        }

        let isSunny = false; // in this frame, as isRaining
        let bladeTurn = 0.5; // which way the turbines' first blade points: it goes on from where it was, however the wind changes
        let glassAt = 0; // when the last frame was, for that and for the glass that fades

        /** Turns the turbines' blades on since the last frame, as fast as the wind is: each makes that many kW. */
        function turnBlades(s, now, still) {
            const { turbine } = s.power;
            if (turbine && !still) {
                const isDay = R.isDay(now);
                const each = CONFIG.weather[R.weatherFor(s, now)].turbine + (isDay ? 0 : CONFIG.nightWind);
                bladeTurn = (bladeTurn + Math.min(100, Math.max(0, now - glassAt)) * each / TURBINE.turnMs) % (Math.PI * 2);
            }
        }

        /** A wind turbine on its 2x2 tiles, with x, y in the middle of them. */
        function drawTurbine(x, y, hasBlades = true) {
            copyPicture(ctx, lens, pictureOf('tower', TURBINE_BOX, paintTower), TURBINE_BOX, x, y);
            if (hasBlades) drawBlades(x, y);
        }

        function drawBlades(x, y) {
            ctx.save();
            ctx.translate(x, y);
            paintBlades(p, bladeTurn);
            ctx.restore();
        }

        // ----- The greenhouses (see "Greenhouses" in farmRules.js). One stands over its tiles, and what's in it has to be seen and hit
        // as anywhere else. So its glass is almost clear, and fades (see glassSee) while the android is in it or beside it, or the mouse is on one of its tiles.
        // It's drawn a tile at a time by draw(): its back walls before the tiles they're behind, and the roof and the front walls after the ones
        // under them. A hose hangs from its roof over every tile, and waters it while there's power (drawDrips()). All of it fades, except the bricks,
        // which are too low to hide anything.
        // With power its lamps are on, and at night all of it glows, over the dark and out on the field (drawHouseLights()).
        // In the drone plan it's only a frame around its tiles with its number (drawHousesAbove())

        const SIZE = CONFIG.greenhouseSize;
        const glassSee = new Map(); // the top left tile of each => how much of its glass is seen now, from GLASS_LEAST to 1
        const GLASS_LEAST = 0.28;
        const GLASS_MS = 130; // two thirds of the way there after this long
        let housesHere = []; // in this frame: {n, at, col, row, lit, on, see, look: null for a normal one, or lookOf() a custom one's shape}
        let isInHouse = () => false; // whether that tile is in one of them

        /** Whether that spot, from the first tile of a custom one, is in it or beside it. It hides more of what's behind it than of what's in front. */
        function isBeside({ tileAt }, col, row) {
            for (let r = Math.round(row) - 1; r <= Math.round(row) + 2; r++) for (let c = Math.round(col) - 1; c <= Math.round(col) + 1; c++) if (tileAt(c, r)) return true;
            return false;
        }

        /** Finds the greenhouses in the picture, and how clear each one's glass is now. moves: the number of the one that's being moved or changed, which isn't drawn where it was. */
        function lookAtHouses(s, hover, now, still, moves) {
            const [androidCol, androidRow] = spotOf(android);
            const part = still ? 1 : 1 - Math.exp(-Math.min(100, Math.max(0, now - glassAt)) / GLASS_MS);
            const over = hover === -1 ? -1 : R.houseOf(s, hover);
            housesHere = s.greenhouses.map(({ at, lit, on, shape }, n) => {
                const [col, row] = [at % STRIDE, Math.floor(at / STRIDE)];
                const look = shape && lookOf(shape);
                const near = 1.1;
                const isBy = look ? isBeside(look, androidCol - col, androidRow - row)
                    : androidCol > col - near && androidCol < col + SIZE - 1 + near && androidRow > row - near - 1 && androidRow < row + SIZE - 1 + near;
                const before = glassSee.get(at) ?? 1;
                const see = before + ((!isFar() && (isBy || over === n) ? GLASS_LEAST : 1) - before) * part;
                glassSee.set(at, see);
                return { n, at, col, row, lit, on, see, look };
            }).filter(({ n }) => n !== moves);
            isInHouse = s.greenhouses.length ? (i) => R.houseOf(s, i) !== -1 : () => false;
        }

        const doorSee = ({ see }) => Math.min(1, see + 0.35); // how much of its door is seen: its number can always be read
        const lampSee = ({ see }) => Math.min(1, see + 0.3); // and of its lamps under the ridge
        const lampColour = ({ lit, on }) => (lit ? COLOURS.isOn : on ? COLOURS.isOut : COLOURS.isOff);

        /** One part of a greenhouse, over the tile with its middle at x, y (see paintGlass()). */
        function drawGlass(part, col, row, x, y, light) {
            const picture = pictureOf(`glass ${part} ${col} ${row === 0 ? 0 : row === SIZE - 1 ? 2 : 1} ${row % 2} ${light}`, HOUSE_BOX, (brush) => paintGlass(brush, part, col, row, SIZE, light));
            copyPicture(ctx, lens, picture, HOUSE_BOX, x, y);
        }

        /** One part of a custom greenhouse, over that tile of it (see lookOf() and paintShape()). */
        function drawShape(part, tile, x, y, light) {
            copyPicture(ctx, lens, pictureOf(`shape ${part} ${tile.name} ${light}`, HOUSE_BOX, (brush) => paintShape(brush, part, tile, light)), HOUSE_BOX, x, y);
        }

        /** The door of a greenhouse with its number, in the middle of its front wall, which is on the left edge of the tile at x, y. */
        function drawHouseDoor(house, x, y) {
            const lamp = lampColour(house);
            ctx.globalAlpha = doorSee(house);
            copyPicture(ctx, lens, pictureOf(`door ${house.n} ${lamp}`, DOOR_BOX, (brush) => paintDoor(brush, house.n + 1, lamp)), DOOR_BOX, x, y);
            ctx.globalAlpha = 1;
        }

        /** What of a greenhouse is behind the tile in that column and row of it. */
        function drawHouseBack(house, col, row, x, y, light = house.lit ? 'lit' : 'dark') {
            const tile = house.look?.tileAt(col, row);
            const draw = (part) => (tile ? drawShape(part, tile, x, y, light) : drawGlass(part, col, row, x, y, light));
            for (const [isThere, part, foot] of [[tile ? tile.walls[0] : row === 0, 'back', 'footBack'], [tile ? tile.walls[3] : col === 0, 'left', 'footLeft']]) {
                if (!isThere) continue;
                ctx.globalAlpha = house.see;
                draw(part);
                ctx.globalAlpha = 1;
                draw(foot);
            }
        }

        /** How high up a greenhouse's roof is over that tile of it, that far from the tile's middle. */
        const roofOver = ({ look }, col, row, c, r) => (look ? shapeRoofUp(look.tileAt(col, row), c, r) : roofUp(col - (SIZE - 1) / 2 + c, SIZE / 2 - HOUSE.inside));

        /** The hose over a tile of a greenhouse (see HOSES), which fades with the glass. */
        function drawHose(house, col, row, x, y) {
            const picture = pictureOf('hose', HOSE_BOX, paintHose); // a small one, as there can be thousands of them
            const [aside, down] = beside(...HOSES.spot, roofOver(house, col, row, ...HOSES.spot) - 1);
            ctx.globalAlpha = house.see;
            copyPicture(ctx, lens, picture, HOSE_BOX, x + aside, y + down);
            ctx.globalAlpha = 1;
        }

        /**
         * The water from the hose over tile i, in that column and row of the greenhouse, which is why its soil is always wet: the same drops as a
         * sprinkler's (drawWater()), but one at a time, each a bit to its own side. Only with power, as nothing is watered in there without.
         */
        function drawDrips(house, col, row, i, x, y, now, still) {
            if (!house.lit || isFar() || isPlain()) return;
            const { spot, long, spread, fallMs, thick } = HOSES;
            const high = roofOver(house, col, row, ...spot) - long - 1;
            const time = (still ? 0 : now / fallMs) + i * 0.618; // each hose has its own
            const part = time % 1;
            const k = Math.floor(time) % 1000 + i; // which drop it is, as they aren't all the same size and don't land in the same place
            const out = spread * Math.sqrt((k * 0.618) % 1) * part;
            const [aside, down] = beside(spot[0] + Math.cos(k * 2.4) * out, spot[1] + Math.sin(k * 2.4) * out);
            ctx.fillStyle = COLOURS.water;
            ctx.globalAlpha = 0.85 * house.see;
            ctx.beginPath();
            addDrop(ctx, x + aside, y + down - high * (1 - part * part), k, part, thick);
            ctx.fill();
            ctx.globalAlpha = 1;
        }

        /** And what's over it and in front of it. The lamps hang under the ridge, and a hose over every tile. */
        function drawHouseFront(house, col, row, x, y, light = house.lit ? 'lit' : 'dark') {
            drawHose(house, col, row, x, y);
            if (house.look) {
                const tile = house.look.tileAt(col, row);
                if (tile.lamp) drawHouseLamp(house, x, y, tile.lamp);
                if (tile.walls[1] || tile.walls[2]) drawShape('foot', tile, x, y, light);
                ctx.globalAlpha = house.see;
                drawShape('over', tile, x, y, light);
                ctx.globalAlpha = 1;
                if (tile.door && light !== 'ghost') drawHouseDoor(house, ...(tile.door === 'left' ? [x, y] : [x + TILE_W / 4, y + TILE_H / 4]));
                return;
            }
            if (col === SIZE / 2 && row % 2 === 1) drawHouseLamp(house, x - TILE_W / 4, y - TILE_H / 4 - TILE_H / 4);
            if (row === SIZE - 1) drawGlass('footFront', col, row, x, y, light); // the bricks never fade: they're too low to hide anything
            if (col === SIZE - 1) drawGlass('footRight', col, row, x, y, light);
            ctx.globalAlpha = house.see;
            drawGlass('roof', col, row, x, y, light);
            if (row === SIZE - 1) drawGlass('front', col, SIZE - 1, x, y, light);
            if (col === SIZE - 1) drawGlass('right', SIZE - 1, row, x, y, light);
            ctx.globalAlpha = 1;
            if (light === 'ghost' || row !== SIZE - 1 || col !== SIZE / 2) return;
            drawHouseDoor(house, x, y);
        }

        /** A lamp on its wire under the ridge, over that point of the ground. top: how high up the roof is there. */
        function drawHouseLamp(house, x, y, top = HOUSE.wall + HOUSE.roof) {
            const up = Math.min(HOUSE.wall + 12, top - 10);
            leaveFlat();
            ctx.globalAlpha = lampSee(house);
            p.line(COLOURS.visor, 1.2, [x, y - top + 2], [x, y - up]);
            p.shape(COLOURS.doorGreen, [x - 3, y - up - 3], [x + 3, y - up - 3], [x + 11, y - up + 4], [x - 11, y - up + 4]);
            p.blob(x, y - up + 4, 11, 3.6, COLOURS.visor);
            p.blob(x, y - up + 4, 9, 2.7, house.lit ? COLOURS.sparkle : COLOURS.metalDark);
            ctx.globalAlpha = 1;
        }

        /** The rain that runs down the glass: drops that go from the ridge to the gutter, and on down the wall. */
        function drawTrickles(house, now, still) {
            if (!isRaining || isFar() || isPlain()) return;
            const [x, y] = place(house.col + (SIZE - 1) / 2, house.row + (SIZE - 1) / 2);
            const half = SIZE / 2 - HOUSE.inside;
            const long = half + 0.9; // tiles down the roof, and as if the wall was as many more
            const on = (down, along) => beside(Math.min(half, down), along, down < half ? roofUp(down, half) : HOUSE.wall - (HOUSE.wall - HOUSE.foot) * (down - half) / (long - half));
            ctx.strokeStyle = COLOURS.trickle;
            ctx.lineWidth = 2;
            ctx.globalAlpha = Math.min(1, house.see + 0.1);
            ctx.beginPath();
            for (let n = 0; n < 26; n++) {
                const luck = (n * 0.618) % 1;
                const speed = 1 / (1500 + 1300 * ((n * 0.37) % 1));
                const down = (still ? luck : (now * speed + luck) % 1) * long;
                const along = (n / 26 * 2 - 1) * (half - 0.05) + 0.03 * Math.sin(down * 9 + n); // it winds a bit
                const [fromX, fromY] = on(Math.max(0, down - 0.24), along);
                const [toX, toY] = on(down, along);
                ctx.moveTo(x + fromX, y + fromY);
                ctx.lineTo(x + toX, y + toY);
            }
            ctx.stroke();
            ctx.globalAlpha = 1;
        }

        /** The rain on a custom one: down the edge of the roof over that tile and on down the wall under it, where there is one. */
        function drawShapeTrickles(house, tile, x, y, now, still) {
            if (!isRaining || isFar() || isPlain()) return;
            const { corners, walls } = tile;
            ctx.strokeStyle = COLOURS.trickle;
            ctx.lineWidth = 2;
            ctx.globalAlpha = Math.min(1, house.see + 0.1);
            ctx.beginPath();
            for (const [wall, from, to, overFrom, overTo] of [[2, 3, 2, 0, 1], [1, 1, 2, 0, 3]]) {
                if (!walls[wall]) continue;
                const on = (down, along) => { // 0 to 1 is the roof, and 1 to 2 the wall
                    const between = (one, other) => [0, 1, 2].map((n) => { const [a, b] = [corners[one], corners[other]].map(([level, c, r]) => [c, r, levelUp(level)][n]); return a + (b - a) * along; });
                    const [low, high] = [between(from, to), between(overFrom, overTo)];
                    if (down > 1) return beside(low[0], low[1], low[2] - (HOUSE.wall - HOUSE.foot) * (down - 1));
                    return beside(...low.map((one, n) => high[n] + (one - high[n]) * down));
                };
                for (let n = 0; n < 5; n++) {
                    const luck = ((n + house.at + tile.c * 7 + tile.r * 3) * 0.618) % 1;
                    const down = (still ? luck : (now / (1300 + 1100 * luck) + luck) % 1) * 1.98;
                    ctx.moveTo(...((point) => [x + point[0], y + point[1]])(on(Math.max(0, down - 0.24), (n + luck) / 5)));
                    ctx.lineTo(...((point) => [x + point[0], y + point[1]])(on(down, (n + luck) / 5)));
                }
            }
            ctx.stroke();
            ctx.globalAlpha = 1;
        }

        /** Does that with the pen moved to the middle of a custom greenhouse's first tile, where everything in its look is measured from. */
        function fromHouse({ col, row }, paint) {
            const [x, y] = place(col, row);
            ctx.save();
            ctx.translate(x, y);
            paint();
            ctx.restore();
        }

        /** The corners of what the greenhouse with that middle stands over, as wide as that part of it. */
        const houseCorners = ({ col, row }, part = 1) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([c, r]) => corner(col + (SIZE - 1) / 2 + c * SIZE / 2 * part, row + (SIZE - 1) / 2 + r * SIZE / 2 * part));

        /** The greenhouses in the drone plan: a cream frame with the ridge, and the number in the front corner. */
        function drawHousesAbove() {
            for (const house of housesHere) {
                const thick = Math.max(4, 1.8 / camera.scale);
                const floor = 'rgba(222, 241, 244, 0.06)';
                if (house.look) {
                    const { ground, outline, front } = house.look;
                    fromHouse(house, () => {
                        ctx.fillStyle = floor;
                        ctx.fill(ground);
                        for (const [colour, wide] of [[COLOURS.visor, thick * 1.7], [COLOURS.barnTrim, thick]]) {
                            Object.assign(ctx, { strokeStyle: colour, lineWidth: wide });
                            ctx.stroke(outline);
                        }
                    });
                    drawHouseNumber(house, place(house.col + front[0], house.row + front[1]));
                    continue;
                }
                const corners = houseCorners(house, 0.985);
                p.shape(floor, ...corners);
                p.line(COLOURS.visor, thick * 1.7, ...corners, corners[0]);
                p.line(COLOURS.barnTrim, thick, ...corners, corners[0]);
                const middleOf = ([x, y], [toX, toY]) => [(x + toX) / 2, (y + toY) / 2];
                ctx.globalAlpha = 0.55;
                p.line(COLOURS.barnTrim, thick * 0.7, middleOf(corners[0], corners[1]), middleOf(corners[2], corners[3]));
                ctx.globalAlpha = 1;
                drawHouseNumber(house, corners[2]);
            }
        }

        /** Its number on a round plate, with a ring in the colour of its lamp, at a size that can be read. */
        function drawHouseNumber(house, [x, y]) {
            const size = Math.max(14, 9.5 / camera.scale);
            p.blob(x, y - size * 0.6, size * 1.25, size * 1.25, COLOURS.visor);
            p.blob(x, y - size * 0.6, size * 1.1, size * 1.1, lampColour(house));
            p.blob(x, y - size * 0.6, size * 0.86, size * 0.86, COLOURS.android);
            ctx.font = `800 ${size * 1.2}px Raleway, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = COLOURS.visor;
            ctx.fillText(String(house.n + 1), x, y - size * 0.55);
            ctx.textBaseline = 'alphabetic';
        }

        /**
         * Where a new greenhouse would go, or the one that's being moved: its frame on the ground, green or red, and the house itself, see-through.
         * bad: the tiles of a custom one with something in its way, so it can be seen what to draw around.
         */
        function drawHouseGhost({ at, shape = null, isOk, bad = [] }) {
            const [col, row] = [at % STRIDE, Math.floor(at / STRIDE)];
            if (shape) {
                const look = lookOf(shape);
                const ghost = { col, row, look, see: 0.75, lit: false };
                fromHouse(ghost, () => {
                    ctx.fillStyle = isOk || bad.length > 0 ? COLOURS.allowed : COLOURS.refused;
                    ctx.fill(look.ground);
                });
                for (const i of bad) fillDiamond(...placeOf(i), 0.97, COLOURS.zone);
                const seen = look.inOrder.map(({ c, r }) => [c, r, ...place(col + c, row + r)]).filter(([, , x, y]) => isSeen(x, y));
                for (const tile of seen) drawHouseBack(ghost, ...tile, 'ghost');
                for (const tile of seen) drawHouseFront(ghost, ...tile, 'ghost');
                fromHouse(ghost, () => {
                    Object.assign(ctx, { strokeStyle: isOk ? COLOURS.outline : COLOURS.zone, lineWidth: Math.max(3, 2 / camera.scale) });
                    ctx.setLineDash(isOk ? [] : [12, 9]);
                    ctx.stroke(look.outline);
                });
                return;
            }
            const ghost = { col, row, see: 0.75, lit: false };
            const corners = houseCorners(ghost, 0.985);
            p.shape(isOk ? COLOURS.allowed : COLOURS.refused, ...corners);
            const each = (paint) => { for (let n = 0; n < SIZE * SIZE; n++) { const [c, r] = [n % SIZE, Math.floor(n / SIZE)]; paint(c, r, ...place(col + c, row + r)); } };
            each((c, r, x, y) => drawHouseBack(ghost, c, r, x, y, 'ghost'));
            each((c, r, x, y) => drawHouseFront(ghost, c, r, x, y, 'ghost'));
            ctx.setLineDash(isOk ? [] : [12, 9]);
            p.line(isOk ? COLOURS.outline : COLOURS.zone, Math.max(3, 2 / camera.scale), ...corners, corners[0]);
            ctx.setLineDash([]);
        }

        let warmLight = null; // a greenhouse's light, as lampLight

        /** The red lamp on the plate of a greenhouse without enough power, which can be seen in the dark. It fades with the plate. */
        function drawRedLamp(house, x, y) {
            ctx.globalAlpha = doorSee(house);
            p.blob(x, y, 2.9, 2.9, COLOURS.isOut);
            ctx.globalAlpha = 1;
        }

        /**
         * The greenhouses with power glow in the dark: their light lies on the field around them, each side of the glass is warm, and the lamps
         * are bright in it. One without has only the red lamp on its plate. Drawn over the night (drawNight()), so it's as bright as it gets.
         */
        function drawHouseLights(now) {
            const how = darkness(now);
            if (!how) return;
            const half = SIZE / 2 - HOUSE.inside;
            for (const house of housesHere) {
                if (house.look) {
                    drawShapeLights(house, how);
                    continue;
                }
                const [x, y] = place(house.col + (SIZE - 1) / 2, house.row + (SIZE - 1) / 2);
                const at = (c, r, up) => { const [aside, down] = beside(c, r, up); return [x + aside, y + down]; };
                if (!house.lit) {
                    if (house.on) drawRedLamp(house, ...at(0.13, half, HOUSE_PLATE + 0.2));
                    continue;
                }
                if (isPlain()) {
                    ctx.globalAlpha = 0.22 * how;
                    p.shape(COLOURS.golden, ...houseCorners(house));
                    ctx.globalAlpha = 1;
                    continue;
                }
                warmLight ??= makeLamp(COLOURS.warm);
                ctx.globalCompositeOperation = 'screen'; // brighter, but never so bright that the crops can't be seen
                ctx.globalAlpha = 0.2 * how;
                ctx.drawImage(warmLight, x - 400, y - 250, 800, 480); // out on the field
                const { wall, roof, foot, knee, part } = HOUSE;
                const bend = wall + roof * part;
                const warm = (see, ...points) => { // brightest by the lamps at the ridge, and warmer down the wall
                    const light = ctx.createLinearGradient(0, y - wall - roof - TILE_H, 0, y + TILE_H * half);
                    light.addColorStop(0, `rgba(255, 184, 84, ${see * how})`);
                    light.addColorStop(1, `rgba(255, 128, 34, ${see * how * 0.6})`);
                    ctx.fillStyle = light;
                    ctx.beginPath();
                    points.forEach(([pointX, pointY], n) => (n ? ctx.lineTo(pointX, pointY) : ctx.moveTo(pointX, pointY)));
                    ctx.fill();
                };
                const see = 0.35 + 0.65 * house.see;
                ctx.globalAlpha = see;
                warm(0.1, at(-half, -half, wall), at(-knee, -half, bend), at(0, -half, wall + roof), at(0, half, wall + roof), at(-knee, half, bend), at(-half, half, wall));
                warm(0.17, at(half, -half, wall), at(knee, -half, bend), at(0, -half, wall + roof), at(0, half, wall + roof), at(knee, half, bend), at(half, half, wall));
                warm(0.16, at(-half, half, foot), at(half, half, foot), at(half, half, wall), at(knee, half, bend), at(0, half, wall + roof), at(-knee, half, bend), at(-half, half, wall));
                warm(0.1, at(half, -half, foot), at(half, half, foot), at(half, half, wall), at(half, -half, wall));
                for (const row of [-1, 1]) {
                    const [lampX, lampY] = at(0, row, HOUSE.wall + 8);
                    ctx.globalAlpha = 0.3 * how * lampSee(house);
                    ctx.drawImage(warmLight, lampX - 66, lampY - 54, 132, 116);
                }
                ctx.globalCompositeOperation = 'source-over';
                ctx.globalAlpha = 1;
            }
        }

        /** The same for a custom one, with the light of each of its lamps. */
        function drawShapeLights(house, how) {
            const { door, ground, glass, lamps, fields } = house.look;
            if (!house.lit) {
                const [x, y] = place(house.col + door[0], house.row + door[1]);
                const [aside, down] = beside(0.13, 0.5 - HOUSE.inside, HOUSE_PLATE + 0.2);
                if (house.on) drawRedLamp(house, x + aside, y + down);
                return;
            }
            if (isPlain()) {
                fromHouse(house, () => {
                    ctx.globalAlpha = 0.22 * how;
                    ctx.fillStyle = COLOURS.golden;
                    ctx.fill(ground);
                });
                return;
            }
            warmLight ??= makeLamp(COLOURS.warm);
            const placesOf = (all, wide, high) => all.map(([c, r]) => place(house.col + c, house.row + r)).filter(([x, y]) => x > sight[0] - wide && x < sight[2] + wide && y > sight[1] - high && y < sight[3] + high);
            ctx.globalCompositeOperation = 'screen'; // as for a normal one
            ctx.globalAlpha = (fields.length > 1 ? 0.13 : 0.18) * how; // the light of the ones beside each other adds up
            for (const [x, y] of placesOf(fields, 400, 250)) ctx.drawImage(warmLight, x - 400, y - 250, 800, 480); // out on the field
            const [roof, walls] = glass();
            fromHouse(house, () => {
                ctx.globalAlpha = (0.35 + 0.65 * house.see) * how;
                ctx.fillStyle = 'rgba(255, 158, 58, 0.12)';
                ctx.fill(roof);
                ctx.fillStyle = 'rgba(255, 146, 48, 0.15)';
                ctx.fill(walls);
            });
            ctx.globalAlpha = 0.3 * how * lampSee(house);
            const up = HOUSE.wall + 8;
            for (const [x, y] of placesOf(lamps, 66, 180)) ctx.drawImage(warmLight, x - 66, y - up - 54, 132, 116);
            ctx.globalCompositeOperation = 'source-over';
            ctx.globalAlpha = 1;
        }

        /** A post with a straw head and hat, and its arms out in a patched shirt. */
        function drawScarecrow(x, y, now, still) {
            const sway = still ? 0 : Math.sin(now / 900) * 1.5;
            const top = (up) => [x + sway * up / 60, y - up]; // the higher, the more it sways
            p.blob(x, y + 2, 18, 6, COLOURS.shadow);
            p.line(COLOURS.woodDark, 5, [x, y], top(62));
            p.line(COLOURS.wood, 3, [x - 0.8, y], top(62));
            p.line(COLOURS.woodDark, 4, top(44).map((n, k) => n - [24, 0][k]), top(44).map((n, k) => n + [24, 0][k])); // the arms' stick
            p.shape(COLOURS.band, top(50).map((n, k) => n - [8, 0][k]), top(50).map((n, k) => n + [8, 0][k]), top(24).map((n, k) => n + [9, 0][k]), top(24).map((n, k) => n - [9, 0][k]));
            p.shape(COLOURS.band, top(48), top(48).map((n, k) => n + [24, 4][k]), top(42).map((n, k) => n + [24, 0][k]), top(40));
            p.shape(COLOURS.band, top(48), top(48).map((n, k) => n - [24, -4][k]), top(42).map((n, k) => n - [24, 0][k]), top(40));
            p.box(COLOURS.woodLight, ...top(38).map((n, k) => n - [3, 0][k]), 6, 6, 1); // a patch
            for (const side of [-1, 1]) { // straw out of the sleeves
                const [endX, endY] = top(44);
                for (const turn of [-0.5, 0, 0.5]) p.line(COLOURS.straw, 1.6, [endX + side * 23, endY], [endX + side * (29 + Math.cos(turn) * 2), endY + turn * 7]);
            }
            const [headX, headY] = top(60);
            p.blob(headX, headY, 8, 8.5, COLOURS.straw);
            p.blob(headX - 2.5, headY - 1, 1.3, 1.3, COLOURS.woodDark);
            p.blob(headX + 2.5, headY - 1, 1.3, 1.3, COLOURS.woodDark);
            p.line(COLOURS.strawDark, 1.4, [headX - 3, headY + 3.5], [headX + 3, headY + 3.5]);
            p.blob(headX, headY - 7, 13, 3.2, COLOURS.trunk); // the hat's brim
            p.box(COLOURS.trunk, headX - 7, headY - 17, 14, 10, 3);
            p.box(COLOURS.band, headX - 7, headY - 10, 14, 2.5, 1);
        }

        // ----- The android

        function drawAndroid(s, now, { still, tool }) {
            let { x, y } = android;
            const hasSteps = !still && isWalking();
            const boots = R.wears(s, 'boots');
            const hop = hasSteps && boots ? Math.abs(Math.sin(now / 105)) : 0; // from 0 on the ground to 1 at the top
            const step = !hasSteps ? 0 : boots ? Math.sin(now / 105) * 5 : Math.sin(now / 60) * 5;
            const bob = hasSteps && boots ? 0 : hasSteps ? Math.abs(Math.sin(now / 60)) * 1.6 : still ? 0 : Math.sin(now / 700) * 0.8;
            const working = still ? 1 : Math.min(1, (now - android.workAt) / (SWINGS[android.tool]?.at(-1)[0] ?? WORK_MS));
            const held = working < 1 ? android.tool : tool === 'hand' ? null : tool;
            const isCutting = working < 1 && held === 'sickle';
            const [toolSwing, lean, out] = working < 1 && SWINGS[held] ? swingOf(now) : [null, 0, 0];
            const swing = isCutting ? sickleSwing(now) : toolSwing !== null ? toolSwing : working < 1 ? Math.sin(working * Math.PI) : 0;

            if (out) [x, y] = [x + android.aim[0] * out, y + android.aim[1] * out]; // a step into it, and back

            p.blob(x, y + 2, 16 - hop * 3, 7 - hop * 1.4, COLOURS.shadow);
            ctx.save();
            ctx.translate(x, y - hop * HOP);
            if (android.left) ctx.scale(-1, 1);
            if (isCutting) {
                ctx.transform(1, 0, swing * 0.05, 1, 0, 0); // it leans into the cut, with its feet where they are
                if (!isPlain()) drawStroke(now);
            } else if (toolSwing !== null) {
                ctx.transform(1, 0, -lean, 1, 0, 0); // and into the hoe and the weeder
                if (!isPlain()) drawTrail(now);
            }
            paintAndroid({
                still, now, step, bob, held, swing, lit: still || now % 1600 < 1100, away: android.away, isLeft: android.left,
                skin: guest?.works ? guest.robot : CONFIG.androidSkins[s.skin], hat: s.hat, hatLook: CONFIG.androidHats[s.hat], light: R.wears(s, 'light'), boots, backpack: R.wears(s, 'backpack'),
            });
            ctx.restore();
        }

        /** Where it is in columns and rows, with the middle of tile 0 at 0, 0. */
        const spotOf = ({ x, y }) => [x / TILE_W + y / TILE_H, y / TILE_H - x / TILE_W];

        function stand(s) {
            measure(s);
            [android.x, android.y] = place((patch[0] - 1) / 2, (patch[1] - 1) / 2);
        }

        function steer(x, y) {
            const long = Math.max(1, Math.hypot(x, y));
            android.goX = x / long;
            android.goY = y / long;
        }

        function walkTo(tile, pace) {
            const [x, y] = placeOf(tile);
            const [right, down] = [x - android.x, (y - android.y) * 2]; // as steer() takes them: up and down is half as fast in the picture
            const long = Math.hypot(right, down) || 1;
            steer(right / long * pace, down / long * pace);
        }

        // ----- Niels, who owns the farm. He comes out of his house and walks to where the android is, stands there while he talks (farm.js
        // says when, and what), comes along when it walks away, and goes home again. When it's close to one of the two edges at the front he stands
        // beside the field, so he isn't in the way. When the player taps his house he only comes out in front of it (isAtHome). It's only a picture: the rules know nothing about it

        const owner = { is: 'gone', x: 0, y: 0, by: [], to: [0, 0], from: null, left: false, away: false, walks: false, isAtHome: false }; // is: gone, coming, here or leaving. by: the points he walks past on the way to `to`, from: where he came from

        const ownerWay = ([x, y]) => Math.hypot(x - owner.x, (y - owner.y) * 2); // how far he has to walk there, as the ground is seen at an angle

        /** Where he stands to talk to the android. */
        function ownerPlace(s) {
            const [cols, rows] = patch;
            const [col, row] = spotOf(android);
            const inside = (at, most) => Math.min(most - 1, Math.max(0, at));
            const right = cols - col; // to the edge on each side
            const left = rows - row;
            if (Math.min(right, left) <= OWNER.beside) {
                return right <= left ? place(cols - 0.05, inside(row + 0.2, rows)) : place(inside(col + 0.2, cols), rows - 0.05);
            }
            const spots = [[col + 0.9, row - 0.7], [col - 0.7, row + 0.9], [col + 1.2, row + 0.2], [col + 0.2, row + 1.2]];
            const isFree = ([c, r]) => c > -0.4 && r > -0.4 && R.houseOf(s, Math.round(r) * STRIDE + Math.round(c)) === -1;
            return place(...spots.find(isFree) ?? spots[0]);
        }

        /** The path through his garden, as the points he walks by: the gate by the road, round the corner and his door. Each is further right than the one before. */
        const homePath = () => {
            const [door, lane] = [HOME.half[1] + 0.12, HOME.gate[1]];
            return [HOME.gate, [-HOME.turn, lane], [-HOME.turn / 4, lane - (lane - door) / 4], [0, door]].map((at) => homePlace(patch[0], ...at));
        };
        const isInGarden = (x) => x > homePath()[0][0] + 1; // the house is to the right of its gate, and everywhere he talks is to the left

        /**
         * The way home from there, as the points on it: through the gate by the road and in at his door, or only to just outside the picture when that's
         * closer. isClose: no further than that either.
         */
        function wayHome([x, y], isClose = false) {
            const path = homePath();
            const gate = path[0];
            if (isInGarden(x)) return path.filter((at, n) => at[0] > x + 1 || n === path.length - 1);
            const long = Math.hypot(gate[0] - x, (gate[1] - y) * 2);
            const [right, down] = [(gate[0] - x) / long, (gate[1] - y) / long];
            const until = (way, at, least, most) => (way > 0 ? (most - at) / way : way < 0 ? (least - at) / way : Infinity);
            const out = Math.max(OWNER.least, Math.min(until(right, x, sight[0] - 60, sight[2] + 60), until(down, y, sight[1] - 30, sight[3] + 90)));
            const most = Math.min(OWNER.away, isClose ? OWNER.close : out);
            return most < long ? [[x + right * most, y + down * most]] : path;
        }

        /** isClose: from close by, for those who meet him the first time. */
        function ownerComes(isClose = false) {
            const isOut = owner.is === 'here' || owner.is === 'coming';
            if (isOut && !owner.isAtHome) return;
            owner.isNew = owner.is === 'gone' || (isOut && owner.isNew);
            owner.turns = !owner.isNew; // on his way home, or in front of his house
            owner.isClose = isClose;
            owner.isAtHome = false;
            owner.is = 'coming';
        }

        /** Where he stops in front of his house. */
        const doorstep = () => homePlace(patch[0], HOME.waits, HOME.gate[1]);

        /** The camera moves down to him when he's in the lower half of the picture, where the box with what he says would cover him. */
        function ownerOpens() {
            if (owner.is !== 'gone') return;
            Object.assign(owner, { is: 'coming', isNew: true, turns: false, isClose: false, isAtHome: true });
            const from = target ?? camera;
            goTo(keepInside({ x: from.x, y: Math.max(from.y, doorstep()[1]), scale: from.scale }), GLIDE_MS);
        }

        function ownerLeaves() {
            if (owner.is === 'gone' || owner.is === 'leaving') return;
            if (owner.is === 'coming' && owner.isNew) owner.is = 'gone'; // he never set off
            else {
                const way = wayHome([owner.x, owner.y]);
                Object.assign(owner, { is: 'leaving', to: way.pop(), by: way });
            }
        }

        /** Walks on from the last frame. Without movement he's just there, or gone. */
        function moveOwner(s, now, still) {
            owner.walks = false;
            if (owner.is === 'gone') return;
            if (owner.isNew) {
                owner.isNew = false;
                owner.to = owner.isAtHome ? doorstep() : ownerPlace(s);
                owner.by = owner.isAtHome ? homePath().slice(1).reverse() : wayHome(owner.to, owner.isClose).reverse(); // not past the gate
                owner.from = owner.by.shift();
                [owner.x, owner.y] = owner.from;
            }
            if (owner.turns) {
                Object.assign(owner, { turns: false, to: ownerPlace(s), by: homePath().filter(([x]) => x < owner.x - 1 && isInGarden(owner.x)).reverse() });
            }
            const isGoing = owner.is === 'leaving';
            const tilesOff = ([x, y]) => { const [c, r] = spotOf({ x, y }); return fromAndroid([c, r]); };
            if (!isGoing && !owner.isAtHome && tilesOff(owner.to) > OWNER.far) owner.to = ownerPlace(s);
            if (still) owner.by = [];
            const next = owner.by[0] ?? owner.to;
            const long = ownerWay(next);
            const step = still ? long : Math.min(100, Math.max(0, now - drawn)) * (!isGoing && ownerWay(owner.to) > OWNER.behind ? OWNER.hurry : OWNER.walk);
            if (long > step) {
                const [goX, goY] = [next[0] - owner.x, next[1] - owner.y];
                owner.x += goX * step / long;
                owner.y += goY * step / long;
                Object.assign(owner, { walks: true, left: goX < 0, away: goY < 0 && -goY * 2 > Math.abs(goX) * 0.5 });
                return;
            }
            [owner.x, owner.y] = next;
            if (owner.by.length) {
                owner.by.shift();
                owner.walks = true;
                return;
            }
            if (isGoing) {
                owner.is = 'gone';
                return;
            }
            Object.assign(owner, { left: android.x < owner.x, away: false });
            if (owner.is === 'coming' && !isWalking()) Object.assign(android, { left: owner.x < android.x, away: false }); // it looks up at him
            owner.is = 'here';
        }

        function drawOwner(now, still) {
            const { x, y } = owner;
            const isNight = !R.isDay(now);
            const far = owner.is === 'leaving' && !owner.by.length ? ownerWay(owner.to) : owner.is === 'coming' && owner.from ? ownerWay(owner.from) + 12 : Infinity; // from his door, or from what's outside the picture
            ctx.save();
            ctx.globalAlpha = Math.min(1, far / OWNER.fade);
            p.blob(x, y + 1, 17, 7, COLOURS.shadow);
            ctx.translate(x, y);
            if (owner.left) ctx.scale(-1, 1);
            const step = owner.walks ? Math.sin(now / 95) * 4.6 : 0;
            if (guest?.robot) {
                paintAndroid({ still, now, step, bob: 0, held: null, swing: 0, lit: still || now % 1600 > 500, away: owner.away, isLeft: owner.left, skin: guest.robot, hat: null, hatLook: null, light: isNight });
            } else paintOwner({ away: owner.away, step, bob: owner.walks ? Math.abs(Math.sin(now / 95)) * 1.4 : still ? 0 : Math.sin(now / 900) * 0.6, blinks: !still && now % 4300 < 140, lantern: isNight });
            ctx.restore();
        }

        /** The small bubble over his head while he says something. */
        function drawBubble(now, still) {
            const size = Math.max(1, 0.6 / camera.scale);
            const [x, y] = [owner.x, owner.y - 77 - 13 * size]; // its tip is always just over him
            p.shape('#ffffff', [x - 4 * size, y + 6 * size], [x + 4 * size, y + 6 * size], [x, y + 13 * size]);
            p.box('#ffffff', x - 15 * size, y - 9 * size, 30 * size, 17 * size, 8 * size);
            for (const n of [0, 1, 2]) p.blob(x + (n - 1) * 8 * size, y - (still ? 0.5 : 0.5 + Math.max(0, Math.sin(now / 150 - n * 0.9)) * 2.6) * size, 2.2 * size, 2.2 * size, COLOURS.denimDark);
        }

        const isOwnerHere = () => owner.is === 'here';
        const isOwnerAround = () => owner.is !== 'gone';

        // ----- Someone at the fence. While the vines are there (chapter 9), a figure stands outside the fence in some pieces of the night
        // and is gone once the android comes closer. By day there are only footprints, from the meadow up to the fence and back, somewhere else each
        // day. It's only a picture: the rules know nothing about it. Nothing here may say who it is, as the end of the story does

        let watcher = { piece: -1, spot: null, came: 0, went: 0 }; // the piece of the night it was drawn in last, where it stands and since when, and when it left

        /** Where one can stand along the two fences at the back: [column, row] of each place without a building on it. */
        function fencePlaces(s) {
            const [cols, rows] = R.size(s);
            const silo = silosOf(s).at(-1); // the one furthest to the left
            const right = Math.min(cols - 1.5, spotOf(silo)[0] - silo.room / 2 - 0.8);
            const { out } = WATCHER;
            const along = (to, at) => Array.from({ length: Math.max(0, Math.ceil((to - 0.8) * 2)) }, (_, n) => at(0.8 + n / 2));
            const isFree = ([col, row]) => [[0, 0], [-0.45, 0.2], [0.2, -0.45]].every(([c, r]) => !buildingOver(s, place(col + c, row + r)));
            return [...along(right, (n) => [n, out]), ...along(rows - 1.5, (n) => [out, n])].filter(isFree);
        }

        const isWatched = (s) => s.vines.wave > 0 && s.vines.won === 0;
        const fromAndroid = ([col, row]) => { const at = spotOf(android); return Math.hypot(col - at[0], row - at[1]); };

        /** How clearly it's seen now, 0 to 1. It comes to a place that's in the picture, or else nobody would ever see it. */
        function seesWatcher(s, now, still) {
            const piece = Math.floor(now / WATCHER.piece);
            const isTime = isWatched(s) && !R.isDay(now) && now % WATCHER.piece < WATCHER.stays && R.random(s.seed, piece, 78) * 100 < WATCHER.often;
            if (watcher.piece !== piece) watcher = { piece, spot: null, came: 0, went: 0 };
            if (isTime && !watcher.spot && !watcher.went) {
                const places = fencePlaces(s).filter((spot) => {
                    const [x, y] = place(...spot);
                    return fromAndroid(spot) >= WATCHER.far && x > sight[0] + 40 && x < sight[2] - 40 && y - 60 > sight[1] && y < sight[3] - 20;
                });
                if (places.length) Object.assign(watcher, { spot: places[Math.floor(R.random(s.seed, piece, 79) * places.length)], came: now });
            }
            if (!watcher.spot) return 0;
            if (!watcher.went && (!isTime || fromAndroid(watcher.spot) < WATCHER.shy)) watcher.went = now;
            if (watcher.went) return still ? 0 : Math.max(0, 1 - (now - watcher.went) / WATCHER.goneMs);
            return still ? 1 : Math.min(1, (now - watcher.came) / WATCHER.fadeMs);
        }

        /** The figure: only a dark shape with something white in its hand that it looks down at now and then. Its eyes are drawn over the night, by drawWatcherEyes(). */
        function drawWatcher(s, now, still) {
            const see = seesWatcher(s, now, still);
            if (!see) return;
            const [x, y] = place(...watcher.spot);
            const { watcher: dark, watcherEdge: edge, paper } = COLOURS;
            const side = x < 0 ? 1 : -1; // it faces the farm
            ctx.save();
            ctx.globalAlpha = see;
            p.blob(x, y + 1, 15, 6.5, COLOURS.shadow);
            ctx.translate(x, y);
            ctx.scale(side, 1);
            for (const foot of [-5, 5]) p.line(dark, 5.4, [foot, -13], [foot, -1]);
            p.line(dark, 4.6, [-11, -29], [-13, -17]);
            p.box(edge, -12, -34, 24, 22, 7);
            p.box(dark, -12.8, -33.4, 23.4, 22, 7);
            p.line(dark, 4, [0, -33], [0, -37]);
            p.box(edge, -11, -53, 22, 17.5, 7);
            p.box(dark, -11.8, -52.4, 21.6, 17, 7);
            p.line(dark, 1.8, [-5, -52], [-8, -61]);
            p.blob(-8.4, -62, 2.4, 2.4, dark);
            p.line(dark, 4.6, [10, -29], [14, -21], [7, -19]);
            p.shape(paper, [4, -25], [12, -27], [14, -18], [6, -16]);
            ctx.restore();
        }

        /** Its eyes, in the dark. They look down at the paper in between. */
        function drawWatcherEyes(now, still) {
            if (!watcher.spot || watcher.went) return;
            const [x, y] = place(...watcher.spot);
            const side = x < 0 ? 1 : -1;
            const isWriting = !still && now % 5200 < 1700;
            ctx.globalAlpha = 0.75 * (still ? 1 : Math.min(1, (now - watcher.came) / WATCHER.fadeMs));
            for (const eye of [-1, 5.4]) p.box(COLOURS.coldFly, x + side * (eye + 1.2) - 1.3, y - (isWriting ? 43 : 46), 2.6, isWriting ? 1.2 : 3.6, 1.2);
            ctx.globalAlpha = 1;
        }

        /** What it leaves for those who only play by day. */
        function drawFootprints(s, now) {
            if (!isWatched(s) || !R.isDay(now)) return;
            const places = fencePlaces(s);
            if (!places.length) return;
            const day = Math.floor(now / 86400000);
            for (let n = 0; n <= Math.floor(R.size(s)[0] / 20); n++) {
                const [col, row] = places[Math.floor(R.random(s.seed, day, 80 + n) * places.length)];
                const isTop = row === WATCHER.out;
                const print = (out, aside) => {
                    const [x, y] = isTop ? place(col + aside, row - out) : place(col - out, row + aside);
                    if (!isSeen(x, y) || buildingOver(s, [x, y])) return;
                    const turn = isTop ? Math.atan2(TILE_H, -TILE_W) : Math.atan2(TILE_H, TILE_W); // the way it walked: straight at the fence
                    p.blob(x, y, 4.6, 2.3, COLOURS.footprint, turn);
                    p.blob(x - Math.cos(turn) * 5.4, y - Math.sin(turn) * 5.4, 2.1, 1.7, COLOURS.footprint, turn);
                };
                for (const side of [-1, 1]) print(0, side * 0.1); // here it stood
                for (let step = 0; step < 7; step++) print(0.3 + step * 0.25, (step % 2 ? 0.09 : -0.09) + step * step * 0.012);
            }
        }

        const isWalking = () => android.goX !== 0 || android.goY !== 0;
        const isMoving = () => isWalking() || target !== null || (isStill && isBlurry); // without the gliding a frame is only drawn when something moves, so it has to until the picture is sharp

        /**
         * Walks on from the last frame. It stays on the patch, and slides along the edge of it. While the player marks tiles
         * a drag on the canvas doesn't move the picture, so the keys and the stick move the camera instead (see slide()), and the
         * android stays where it is.
         */
        function walk(now) {
            if (!isWalking()) return;
            const time = Math.min(100, Math.max(0, now - drawn));
            if (isMarking) {
                slide(android.goX * PAN * time, android.goY * PAN * time);
                return;
            }
            const far = pace * time;
            const spot = spotOf({ x: android.x + android.goX * far, y: android.y + android.goY * far / 2 });
            const [col, row] = spot.map((at, n) => Math.min(patch[n] - 1 + PATCH_EDGE, Math.max(-PATCH_EDGE, at)));
            [android.x, android.y] = place(col, row);
            if (Math.abs(android.goX) > 0.1) android.left = android.goX < 0;
            // A gap between the two, so a stick that's pushed almost straight to the side doesn't turn it back and forth
            const up = -android.goY / Math.hypot(android.goX, android.goY); // the way only, as a stick can be pushed just a little
            if (up > 0.4) android.away = true;
            else if (up < 0.25) android.away = false;
            follow();
        }

        function standsOn() {
            const [col, row] = spotOf(android).map((at) => Math.floor(at + 0.5));
            return row * STRIDE + col;
        }

        function distance(tile) {
            const [col, row] = spotOf(android);
            return Math.hypot(tile % STRIDE - col, Math.floor(tile / STRIDE) - row);
        }

        const canReach = (tile) => distance(tile) <= reach;

        function face(tile) {
            const [x, y] = placeOf(tile);
            const aside = x - android.x;
            const far = Math.hypot(aside, y - android.y);
            android.aim = far < 1 ? [0, 0] : [aside / far, (y - android.y) / far];
            if (Math.abs(aside) > TILE_W / 8) android.left = aside < 0;
            if (tile !== standsOn() && y > android.y + TILE_H / 4) android.away = false;
        }

        function work(tool) {
            if (tool === 'sickle') {
                const since = android.tool === 'sickle' ? drawn - android.workAt : Infinity;
                if (since < STROKE_MS) return; // the same stroke takes this one along
                android.isBack = since < WORK_MS ? !android.isBack : null;
            }
            if (SWINGS[tool]) {
                const isGoing = android.tool === tool && drawn - android.workAt < SWINGS[tool].at(-1)[0];
                if (isGoing && drawn - android.workAt < HIT_MS[tool]) return; // the same stroke takes this one along
                android.from = isGoing ? swingOf(drawn) : [0, 0, 0]; // in the middle of the last one, the arm goes on from where it is
            }
            android.tool = tool;
            android.workAt = drawn;
        }

        // ----- The crows (see "Crows" in farmRules.js). The crow sitting on a crop (R.hasCrow()) pecks at it,
        // with a red bar for the time it has left. It flies in to its tile when it lands, and away when it's shooed, eats
        // the crop or finds it harvested: that's only drawn, from what changed since the last frame. One that a drone scares
        // off (s.scared) is gone in the game when the drone sets off, but here it sits there until the drone it sees coming
        // is close.
        // A few more (CROWS_ABOVE) come with it and circle over its tile for as long as it sits there, so it's easier to
        // spot. They're only drawn: they don't land or eat anything, and a tap on one is a tap on the tile behind it

        const CROW_FLY_MS = 600; // flying in to its tile, or away from it
        const CROW_SEES = 1.4; // how many tiles away the drone is when it flies off: CONFIG.crowScare, and a bit as the drones hover beside the middle of a tile
        const CROW_SEES_MS = 2500; // or after this long, when the drone has gone another way
        const CROW_SIZE = 1.2; // how many times as big as it's drawn below
        const CROW_PECK_MS = 1900; // it pecks twice, and then looks up for the rest of this
        const CROWS_ABOVE = 4; // how many circle over it
        const CROWS_ROUND_MS = 4000; // once around
        const CROWS_WIDE = 100; // how far from the middle of the tile they are, in world pixels, and half of it up and down
        const CROWS_HIGH = 72; // how high over the tile
        const CROWS_JOIN_MS = 900; // how long they take to get there
        let crowShown = { crows: -1, tile: -1, landed: 0, scared: 0 }; // the crow drawn last: which one (s.crows), since when it's flying in and what s.scared was
        let crowWaits = null; // the one a drone is on its way to: {tile, until, landed}
        let crowsGone = []; // the ones flying away: {x, y, left, born, size}

        /** Where a crow on tile i stands, and which way it looks: to the right on every second tile. */
        const crowSpot = (i) => {
            const [x, y] = placeOf(i);
            return [x + 8, y - 4, i % 2 ? 1 : -1];
        };

        /** The crow's head, its middle at x, y, looking right with a cross eye. open: how far its beak is open, from 0 to 1. */
        function drawCrowHead(x, y, open) {
            p.shape(COLOURS.crow, [x - 1, y - 5.5], [x - 7.5, y - 7], [x - 5.5, y - 4], [x - 9.5, y - 2.5], [x - 5, y + 2]); // ruffled at the back
            p.shape(COLOURS.beakDark, [x + 4, y + 0.5], [x + 12, y + 2 + open * 3], [x + 4, y + 4]);
            p.shape(COLOURS.beak, [x + 4, y - 3], [x + 10, y - 1.8], [x + 15, y + 2], [x + 4, y + 1.6]);
            p.blob(x, y, 6.4, 5.9, COLOURS.crow);
            p.blob(x - 1.5, y - 3.4, 3, 1.3, COLOURS.crowLight, -0.35);
            p.blob(x + 2.4, y - 0.8, 2.3, 2.2, COLOURS.android);
            p.blob(x + 3.1, y - 0.5, 1.1, 1.2, COLOURS.crowDark);
            p.line(COLOURS.crowDark, 1.5, [x - 0.4, y - 3.6], [x + 5, y - 1.8]);
        }

        /** A crow standing at x, y, looking that way (1 is right). It pecks twice, leaning over its feet, and looks up in between. */
        function drawCrow(x, y, way, now, still) {
            const part = (now % CROW_PECK_MS) / CROW_PECK_MS;
            const lean = still || part > 0.5 ? 0 : Math.sin(part * Math.PI * 4) ** 2;
            ctx.save();
            ctx.translate(x, y);
            ctx.scale(way * CROW_SIZE, CROW_SIZE);
            p.blob(-1, 1, 14, 4, COLOURS.shadow);
            for (const [foot, colour] of [[3.5, COLOURS.beakDark], [-1.5, COLOURS.beak]]) { // the far leg and the near one
                p.line(colour, 1.5, [foot - 1.5, -7], [foot, 0]);
                for (const toe of [-3, 2.5, 4.5]) p.line(colour, 1.3, [foot, 0], [foot + toe, toe === 2.5 ? 1.8 : 0.4]);
            }
            ctx.translate(0, -8);
            ctx.rotate(lean * 0.75);
            p.shape(COLOURS.crowDark, [-8, -5], [-24, 1], [-24.5, 3.5], [-20.5, 3.2], [-20, 5.2], [-16, 4], [-7, 2]); // the tail
            ctx.beginPath(); // the body, from the neck down the chest and back along the belly
            ctx.moveTo(10, -13);
            ctx.bezierCurveTo(14, -4, 8, 4, -1, 4);
            ctx.bezierCurveTo(-7, 4, -11, 1, -15, -1);
            ctx.bezierCurveTo(-10, -8, -4, -13, 3, -16);
            ctx.fillStyle = COLOURS.crow;
            ctx.fill();
            p.shape(COLOURS.crowLight, [4, -11], [6, -6.5], [3, -2], [-3, 0.6], [-6, -0.4], [-9, 1.6], [-11.5, 0.2], [-19, 1.6], [-10, -5.5], [-3, -10.5]); // the wing, folded
            p.bend(COLOURS.crowShine, 1.3, [3.4, -10.4], [-5, -9], [-13, -2]);
            p.line(COLOURS.crow, 1, [2, -5], [-6, -1.2]);
            p.line(COLOURS.crow, 1, [-1, -7.6], [-11, -1]);
            drawCrowHead(9.5, -15.5, lean);
            ctx.restore();
        }

        /** One wing of a crow flying to the right, from its shoulder at x, y. lift: how high its tip is, from -1 (down) to 1. ahead: how far forward it leans. */
        function drawCrowWing(x, y, lift, ahead, colour, tips) {
            const at = (back, out) => [x - back + out * ahead, y - out * lift - (1 - Math.abs(lift)) * out * 0.12]; // never quite flat, so it's always there
            p.shape(tips, at(-5, 0), at(-6, 13), at(0, 24), at(7, 31), at(7.5, 26), at(12.5, 28), at(11.5, 22), at(16.5, 22), at(14, 16), at(17.5, 14), at(13, 8), at(8, 0)); // with its feathers spread like fingers
            p.shape(colour, at(-5, 0), at(-6, 13), at(0, 23), at(5, 22), at(9, 16), at(10, 8), at(7, 0));
            p.blob(x - 1, y, 6, 2.6, colour);
        }

        /**
         * A crow in the air at x, y. turn: which way it flies, from -1 (left) to 1, and narrower in between, when it's seen from
         * the front or behind. One that glides holds its wings out between a few flaps.
         */
        function drawCrowInAir(x, y, turn, size, now, still, glides = false) {
            const flaps = glides ? Math.min(1, Math.max(0, 0.5 + 1.6 * Math.sin(now / 420))) : 1;
            const lift = still ? 0.6 : 0.5 * (1 - flaps) + flaps * (0.1 + 0.85 * Math.sin(now / (glides ? 75 : 50)));
            ctx.save();
            ctx.translate(x, y);
            ctx.scale((turn < 0 ? -1 : 1) * size * CROW_SIZE * Math.max(0.7, Math.abs(turn)), size * CROW_SIZE);
            ctx.translate(0, -10 - (still ? 0 : lift * -1.5)); // the body goes down a bit as the wings go up
            drawCrowWing(6, -3, lift * 0.9, 0.4, COLOURS.crow, COLOURS.crowDark);
            p.shape(COLOURS.crowDark, [-8, -3], [-22, -5], [-21, -2], [-24, -1], [-21.5, 1], [-23, 3], [-8, 3]); // the tail, spread
            p.line(COLOURS.beakDark, 1.5, [-3, 3], [-11, 5.5]); // its feet, tucked in
            p.blob(0, 0, 12.5, 5.6, COLOURS.crow, -0.12);
            drawCrowHead(12, -4, 0);
            drawCrowWing(0, -2, lift, -0.12, COLOURS.crowLight, COLOURS.crow);
            ctx.restore();
        }

        /**
         * The ones circling over tile i, whose crow came at landed (0: a while ago): [{x, y, turn, size, now}]. turn is for
         * drawCrowInAir(), and now is their own, so they don't all flap at once.
         */
        function crowsAbove(i, landed, now, still) {
            const [x, y] = placeOf(i);
            const away = still ? 0 : (1 - Math.min(1, (now - landed) / CROWS_JOIN_MS)) ** 2; // further out and higher up while they come
            return Array.from({ length: CROWS_ABOVE }, (_, n) => {
                const at = ((still ? 0.1 : now / CROWS_ROUND_MS) + n / CROWS_ABOVE) % 1 * Math.PI * 2;
                const wide = CROWS_WIDE * (n % 2 ? 0.8 : 1) + away * 300;
                return {
                    x: x + Math.cos(at) * wide,
                    y: y + Math.sin(at) * wide / 2 - CROWS_HIGH - (n % 2) * 10 - away * 160,
                    turn: -Math.sin(at),
                    size: 0.9,
                    now: now + n * 71,
                };
            });
        }

        /**
         * Works out, before the tiles are drawn, which crow sits where now, and starts the flight away of one that left
         * since the last frame. Gives back the one sitting, or null.
         */
        function watchCrows(s, now, still) {
            const sits = s.crow && R.hasCrow(s, s.crow.tile, now) ? s.crow : null;
            const leave = (tile, landed) => { // and the ones over it go on the way they were flying
                const [x, y, way] = crowSpot(tile);
                crowsGone.push({ x, y, left: way, born: now, size: 1 });
                for (const one of crowsAbove(tile, landed, now, still)) crowsGone.push({ x: one.x, y: one.y, left: one.turn < 0 ? 1 : -1, born: now, size: one.size });
            };
            if (crowShown.tile !== -1 && (!sits || s.crows !== crowShown.crows)) { // it left
                if (s.scared > crowShown.scared) crowWaits = { tile: crowShown.tile, until: now + CROW_SEES_MS, landed: crowShown.landed };
                else leave(crowShown.tile, crowShown.landed);
                crowShown = { crows: -1, tile: -1, landed: 0, scared: 0 };
            }
            if (crowWaits && (sits || now > crowWaits.until || s.tiles[crowWaits.tile].crop === null || isDroneBy(crowWaits.tile))) {
                leave(crowWaits.tile, crowWaits.landed);
                crowWaits = null;
            }
            if (sits && crowShown.tile === -1) crowShown = { crows: s.crows, tile: sits.tile, landed: now, scared: s.scared };
            crowsGone = crowsGone.filter((one) => now - one.born < CROW_FLY_MS * 1.5);
            return sits;
        }

        /** Whether a drone in the air is drawn close to tile i now. */
        const isDroneBy = (i) => fleet.some((one) => {
            const [x, y] = placeOf(i);
            const [across, down] = [(one.x - x) / TILE_W, (one.y - y) / TILE_H];
            return !one.landed && Math.max(Math.abs(across + down), Math.abs(down - across)) <= CROW_SEES;
        });

        /** How far the crow sitting there is in flying in, from 0 to 1 when it has landed. */
        const landedPart = (now, still) => (still ? 1 : Math.min(1, (now - crowShown.landed) / CROW_FLY_MS));

        /** The crow that sits on tile i, once it has landed, with its time left. Drawn with its tile, over the crop. */
        function drawSittingCrow(sits, now, still) {
            if (landedPart(now, still) < 1) return;
            const [x, y, way] = crowSpot(sits.tile);
            drawCrow(x, y, way, now, still);
            drawBar(x - 8, y + 18, (sits.until - now) / CONFIG.crowMs, COLOURS.zone);
        }

        /** In the air, after everything on the ground: the crow flying in, the ones circling over its tile and the ones flying away. */
        function drawFlyingCrows(sits, now, still) {
            if (still) crowsGone = [];
            for (const one of crowsGone) {
                const part = (now - one.born) / (CROW_FLY_MS * 1.5);
                drawCrowInAir(one.x - one.left * part * 260, one.y - part * 220, -one.left, one.size, now + one.x, still); // each with its own flapping
            }
            const over = sits ? crowShown : crowWaits; // the one that sits there, or that only looks like it still does
            if (over) for (const one of crowsAbove(over.tile, over.landed, now, still)) drawCrowInAir(one.x, one.y, one.turn, one.size, one.now, still, true);
            const part = landedPart(now, still);
            if (!sits || part === 1) return;
            const [x, y, way] = crowSpot(sits.tile);
            drawCrowInAir(x - way * (1 - part) * 260, y - (1 - part) * 220, way, 1, now, still);
        }

        // ----- The moles (see "Moles" in farmRules.js), which come at night instead of the crows. One pushes up a mound at the
        // front of its tile and digs there, with a red bar for the time it has left, and goes down again when it's chased away, has
        // dug up the crop or finds it gone. As with the crow that's only drawn, from what changed since the last frame. There's a
        // bit of light on it (lampsOf()), so it can be seen in the dark

        const MOLE_RISE_MS = 450; // up out of its mound, or down again
        let moleShown = { moles: -1, tile: -1, since: 0 }; // the mole drawn last: which one (s.moles), and since when it's been there
        let molesGone = []; // the ones going down: {tile, born}

        /** A mole at the front of tile i, up from 0 (only its mound) to 1. */
        function drawMole(i, up, now, still) {
            const [x, y] = [placeOf(i)[0] + 6, placeOf(i)[1] + 8];
            const dig = still || up < 1 ? 0 : Math.sin(now / 90);
            p.blob(x, y + 3, 21, 8, COLOURS.shadow);
            p.blob(x, y + 1, 19, 7.5, COLOURS.moundDark);
            ctx.save(); // only what's over the ground
            ctx.beginPath();
            ctx.rect(x - 30, y - 60, 60, 60);
            ctx.clip();
            const top = y + 20 * (1 - up);
            p.blob(x, top - 5, 10.5, 15, COLOURS.moleDark);
            p.blob(x - 0.8, top - 6, 9.2, 13.6, COLOURS.mole);
            p.blob(x - 3, top - 13, 3.6, 3, COLOURS.moleLight, -0.5);
            for (const side of [-1, 1]) p.line(COLOURS.moleDark, 1.5, [x + side * 5.6, top - 11.5], [x + side * 2.8, top - 11]); // its eyes, which are shut
            p.blob(x, top - 8, 4.6, 3.6, COLOURS.moleLight);
            p.blob(x, top - 9, 2.6, 2.1, COLOURS.moleSkin);
            ctx.restore();
            p.blob(x, y + 3, 17, 5, COLOURS.mound);
            if (up > 0.6) { // the big paws it digs with, on the edge of the mound
                for (const side of [-1, 1]) {
                    const [pawX, pawY] = [x + side * 11, y - 1 + side * dig * 2];
                    p.blob(pawX, pawY, 4.6, 3.4, COLOURS.moleSkin, side * 0.4);
                    for (const claw of [-2.4, 0, 2.4]) p.line(COLOURS.label, 1.2, [pawX + claw, pawY + 1.5], [pawX + claw + side * 0.8, pawY + 4.6]);
                }
            }
            for (const [far, down, size] of [[-15, 4, 2.6], [15, 5, 2.2], [-7, 8, 2.4], [7, 8, 2]]) p.blob(x + far, y + down, size * 1.3, size, COLOURS.moundDark);
            if (!still && up > 0) { // soil thrown out
                for (let n = 0; n < 5; n++) {
                    const part = (now / 520 + n / 5) % 1;
                    const side = n % 2 ? 1 : -1;
                    p.blob(x + side * (8 + part * 20), y - Math.sin(part * Math.PI) * 20, 2.4 * (1 - part * 0.5), 2 * (1 - part * 0.5), n % 3 ? COLOURS.mound : COLOURS.moundDark);
                }
            }
        }

        /** Works out, before the tiles are drawn, which mole digs where now, and lets one that left go down. Gives back the one digging, or null. */
        function watchMoles(s, now) {
            const digs = s.mole && R.hasMole(s, s.mole.tile, now) ? s.mole : null;
            if (moleShown.tile !== -1 && (!digs || s.moles !== moleShown.moles)) {
                molesGone.push({ tile: moleShown.tile, born: now });
                moleShown = { moles: -1, tile: -1, since: 0 };
            }
            if (digs && moleShown.tile === -1) moleShown = { moles: s.moles, tile: digs.tile, since: now };
            molesGone = molesGone.filter(({ born }) => now - born < MOLE_RISE_MS);
            return digs;
        }

        /** The mole on tile i, or one going down there. Drawn with its tile, over the crop. */
        function drawMoles(digs, i, now, still) {
            if (!still) for (const { tile, born } of molesGone) if (tile === i) drawMole(i, 1 - (now - born) / MOLE_RISE_MS, now, still);
            if (digs?.tile !== i) return;
            drawMole(i, still ? 1 : Math.min(1, (now - moleShown.since) / MOLE_RISE_MS), now, still);
            const [x, y] = placeOf(i);
            drawBar(x + 6, y + 20, (digs.until - now) / CONFIG.moleMs, COLOURS.zone);
        }

        // ----- The fireflies. At night they drift about all over the field, more of them the bigger it is. When a crop turns golden
        // or a mole comes up, the ones nearest to it gather around it, and the ones nearest to the android keep flying from there to it,
        // which shows the player the way, also to one that's outside the picture. With both at once each has a flock of its own. The
        // rest go dark meanwhile, so nothing hides those. When it's gone they all go back to their own places. They're drawn over the dark, as they're light. The ones with nothing to show
        // aren't there with reduced motion or with the plain meadow (maxPerformance), and without motion the others hang still in the air

        const FLOCK = 12; // how many of them come to a golden crop or a mole, and how many there are at the least
        const FLY_TILES = 9; // one more of them for each this many tiles
        const FLY_GUIDES = 5; // how many of the flock fly from the android to it
        const FLY_TRIP_MS = 2600; // from the one to the other
        const FLY_NEAR = 150; // closer to it than this many world pixels the player needs no guides
        const FLY_JOIN_MS = 900; // how long a guide takes to get to its place on the way
        const FLY_FADE_MS = 600; // how fast the rest go dark, and light up again
        const FLY_DUSK_MS = 60000; // they light up this long after sunset, and go dark as long before sunrise
        let flies = null; // { at: each one's [x, y, how bright it is from 0 to 1]; goals: what they show, [{tile, since: when it came, flock: Map of the ones there and their number in it}] }
        let fliesAt = 0; // when they were drawn last

        /** The middle of where a firefly drifts about: spread evenly over the field and a tile past its edges, whatever its size. */
        function flyHome(n, cols, rows) {
            const [x, y] = place((0.5 + n * 0.7548776662) % 1 * (cols + 2) - 1.5, (0.5 + n * 0.569840291) % 1 * (rows + 2) - 1.5);
            return [x, y - 26];
        }

        /**
         * The fireflies that go to that tile: the guides from around the android first, then the ones around the tile. None that are at
         * another goal, and the ones past the first `lit`, which are dark on a small field, only when there aren't enough others.
         */
        function flockTo(tile, lit) {
            const left = new Set(flies.at.keys());
            for (const goal of flies.goals) for (const n of goal.flock.keys()) left.delete(n);
            const flock = new Map();
            const add = ([x, y], count) => {
                const far = (n) => Math.hypot(flies.at[n][0] - x, (flies.at[n][1] - y) * 2) + (n < lit ? 0 : 1e6);
                for (const n of [...left].sort((a, b) => far(a) - far(b)).slice(0, count)) {
                    flock.set(n, flock.size);
                    left.delete(n);
                }
            };
            add([android.x, android.y], FLY_GUIDES);
            add(placeOf(tile), FLOCK - FLY_GUIDES);
            return flock;
        }

        /** mole: the one that's digging now, or null, as watchMoles() gives it. */
        function drawFireflies(s, mole, now, still) {
            const isNight = !R.isDay(now);
            const tiles = isNight ? [...new Set([s.golden, mole].filter(Boolean).map(({ tile }) => tile))] : []; // one goal when the mole is at the golden crop
            if (!isNight || (!tiles.length && (still || isPlain()))) {
                flies = null;
                return;
            }
            const passed = Math.min(100, Math.max(0, now - fliesAt));
            fliesAt = now;
            const [cols, rows] = R.size(s);
            const lit = FLOCK + Math.floor(cols * rows / FLY_TILES); // how many drift about. The ones after them are only there so two goals can have a whole flock each
            flies ??= { at: [], goals: [] };
            for (let n = flies.at.length; n < Math.max(lit, 2 * FLOCK); n++) flies.at.push(flyHome(n, cols, rows));
            flies.goals = flies.goals.filter(({ tile }) => tiles.includes(tile));
            for (const tile of tiles) if (!flies.goals.some((goal) => goal.tile === tile)) flies.goals.push({ tile, since: now, flock: flockTo(tile, lit) });
            const rest = tiles.length ? 0 : Math.min(1, Math.max(0, -sunUp(now) / FLY_DUSK_MS)); // how bright the ones with nothing to show are

            const time = still ? 0 : now;
            const jobs = new Map(); // what each one in a flock does: [k: its number there, the goal's x and y, whether it's far from the android, since]
            for (const { tile, since, flock } of flies.goals) {
                const [x, y] = placeOf(tile);
                const isFar = Math.hypot(x - android.x, (y - android.y) * 2) > FLY_NEAR;
                for (const [n, k] of flock) jobs.set(n, [k, x, y, isFar, since]);
            }
            const size = Math.max(1, 0.6 / camera.scale); // far out they're no smaller on the screen, as they show the way
            const near = (ms) => (still ? 1 : 1 - Math.exp(-passed / ms)); // how much of the way to its place it gets in this picture
            flyLight ??= makeLamp('242, 255, 176');
            flies.at.forEach((fly, n) => {
                const [k, goalX, goalY, isFar, since] = jobs.get(n) ?? [-1];
                let bright = still ? 0.9 : 0.6 + 0.4 * Math.sin(now / 310 + n * 1.9);
                let [toX, toY, part] = [0, 0, near(420)];
                if (k === -1) {
                    const [homeX, homeY] = flyHome(n, cols, rows);
                    [toX, toY, part] = [homeX + Math.sin(time / 5300 + n * 2.4) * 60, homeY + Math.cos(time / 4300 + n * 1.7) * 30, near(1200)];
                } else if (isFar && k < FLY_GUIDES) {
                    const trip = (time / FLY_TRIP_MS + k / FLY_GUIDES) % 1;
                    toX = android.x + (goalX - android.x) * trip + Math.sin(trip * 14 + k) * 12;
                    toY = android.y - 34 + (goalY - 26 - android.y + 34) * trip + Math.cos(trip * 11 + k * 2) * 9;
                    if (now - since > FLY_JOIN_MS) part = 1;
                    bright = Math.min(1, 4 * trip, 4 * (1 - trip) + 0.4); // lit as it leaves the android
                } else {
                    const turn = (k % 2 ? 1 : -1) * time / 800 + k * 2.4;
                    [toX, toY] = [goalX + Math.cos(turn) * (30 + k), goalY - 24 + Math.sin(turn) * (12 + k * 0.8)];
                }
                fly[0] += (toX - fly[0]) * part;
                fly[1] += (toY - fly[1]) * part;
                const aim = k !== -1 ? 1 : n < lit ? rest : 0;
                fly[2] = still || isPlain() ? aim : (fly[2] ?? aim) + Math.max(-passed / FLY_FADE_MS, Math.min(passed / FLY_FADE_MS, aim - (fly[2] ?? aim)));
                if (fly[2] === 0 || !isSeen(fly[0], fly[1])) return;
                if (!isPlain()) {
                    ctx.globalAlpha = 0.75 * bright * fly[2];
                    ctx.drawImage(flyLight, fly[0] - 15 * size, fly[1] - 15 * size, 30 * size, 30 * size);
                }
                ctx.globalAlpha = (0.35 + 0.65 * bright) * fly[2];
                p.blob(fly[0], fly[1], 2.3 * size, 2.3 * size, COLOURS.firefly);
            });
            ctx.globalAlpha = 1;
        }

        // ----- What flies up from the tiles

        function float(tile, text, isGolden = false, coins = 0, wait = 0) {
            const [x, y] = placeOf(tile);
            floats.push({ x, y: y - 30, text, colour: isGolden ? COLOURS.golden : COLOURS.text, coins, born: wait ? drawn + wait : null });
            if (floats.length > 40) floats.shift();
        }

        function drawFloats(now, still) {
            moveTally(now, still);
            floats = floats.filter((one) => one.born === null || now - one.born < FLOAT_MS);
            if (!floats.length) return;
            ctx.textAlign = 'center';
            for (const one of floats) {
                one.born ??= now;
                if (still) one.born = Math.min(one.born, now); // nothing leaps, so there's nothing to wait for
                if (one.born > now) continue;
                const size = 17 / camera.scale * (one.big ?? 1); // the same size on the screen at every zoom. big: only the tally's
                ctx.font = `800 ${size}px Raleway, sans-serif`;
                const part = (now - one.born) / FLOAT_MS;
                const y = one.y - (still ? 0 : part * 2.4 * size);
                ctx.globalAlpha = Math.min(1, (1 - part) * 2);
                ctx.strokeStyle = COLOURS.textEdge;
                ctx.lineWidth = size / 4;
                ctx.strokeText(one.text, one.x, y);
                ctx.fillStyle = one.colour;
                ctx.fillText(one.text, one.x, y);
                if (!one.coins) continue;
                const line = `+${one.coins.toLocaleString('en-US')} ${one.coins === 1 ? 'coin' : 'coins'}`;
                ctx.strokeText(line, one.x, y + size * 1.1);
                ctx.fillStyle = COLOURS.golden;
                ctx.fillText(line, one.x, y + size * 1.1);
            }
            ctx.globalAlpha = 1;
        }

        function burst(tile, kind, id) {
            const colours = {
                soil: [COLOURS.dry, COLOURS.dryRow, COLOURS.grassBlade], water: [COLOURS.water, COLOURS.waterLight], leaf: [COLOURS.leaf, COLOURS.leafDark],
                weed: [COLOURS.weed, COLOURS.weedLight, COLOURS.dry],
                vine: [COLOURS.vine, COLOURS.vineDark, COLOURS.vineLight, FRUIT[id]?.[0] ?? COLOURS.vineTip],
                sick: [COLOURS.sick, COLOURS.sickDark, COLOURS.sickLight],
                gold: [COLOURS.golden, COLOURS.sparkle], fruit: [...(FRUIT[id] ?? []), COLOURS.leafLight],
                fertiliser: [FERTILISER[id] ?? COLOURS.dry],
            }[kind];
            const [x, y] = placeOf(tile);
            const count = kind === 'gold' ? 26 : 11;
            for (let n = 0; n < count; n++) {
                bits.push({
                    x: x + (Math.random() - 0.5) * TILE_W * 0.5, y: y + (Math.random() - 0.5) * TILE_H * 0.5 - (kind === 'water' ? 18 : 4),
                    aside: (Math.random() - 0.5) * (kind === 'gold' ? 110 : 60), up: (kind === 'water' ? 10 : 50) + Math.random() * 50,
                    size: 1.6 + Math.random() * 2.2, colour: colours[n % colours.length], born: null, lasts: 380 + Math.random() * 260,
                });
            }
            if (bits.length > BITS_MAX) bits = bits.slice(-BITS_MAX);
        }

        function drawBits(now, still) {
            if (still) bits = [];
            bits = bits.filter((one) => one.born === null || now - one.born < one.lasts);
            for (const one of bits) {
                one.born ??= now;
                const seconds = (now - one.born) / 1000;
                const size = one.size * (1 - (now - one.born) / one.lasts * 0.6);
                const [x, y] = [one.x + one.aside * seconds, one.y - one.up * seconds + (one.fall ?? 190) * seconds * seconds];
                if (one.spin === undefined) p.blob(x, y, size, size, one.colour);
                else p.leaf(x, y, size * 3, size * 1.2, one.turn + one.spin * seconds, one.colour);
            }
        }

        // ----- Tilling and weeding. In the game the tile is tilled, or its weeds are gone, the moment the player taps it, but here that waits for the tool.
        // The hoe chops into the far edge of the tile and pulls it up as a slab of earth, which rolls over towards the android and falls down with the soil up, so hard that
        // dust flies from under it. The weeder is stuck into the ground and pulls: the weeds stretch, all three snap loose with their roots, and the crop
        // bounces as it's free of them. A drone does the same without the arm and with fewer bits.
        // Without movement (still), and far out, the tile only changes

        const SWINGS = { // where the arm is on the way: [ms, how far it's swung (see drawToolArm()), how far the body leans over it, how far it steps towards the tile (world pixels)]. It starts where it is
            hoe: [[65, 2.2, -0.12, -2], [100, 0.5, 0.2, 9], [150, 0.45, 0.2, 9], [240, 0.95, 0.02, 4], [400, 0, 0, 0]],
            weeder: [[45, 1.05, 0.02, 3], [80, 0.4, 0.22, 10], [160, 0.5, 0.2, 9], [220, 1.75, -0.14, -2], [280, 1.6, -0.1, -1], [420, 0, 0, 0]],
        };
        const HIT_MS = { hoe: 100, weeder: 80 }; // when the tool is in the ground
        const TRAILS = { hoe: [65, 150], weeder: [160, 270] }; // when it's so fast that there's light on its way
        const FLIP_MS = 290; // how long a tile takes to roll over
        const SETTLE_TILE_MS = 120; // and how long the edge that came down bounces after that
        const DUST_MS = 330; // how long the dust from under it can be seen
        const NEXT_TILE_MS = 80; // how much later the next tile of the same tap is
        const DAMP_MS = 700; // how long the soil is dark after it has landed
        const THICK = 0.17; // of the slab, in tiles
        const SLAB_HIGH = 38; // how many world pixels up a slab on its edge is: a bit low, or a row of them is a wall
        const TUG_MS = 80; // how long the weeds hold on
        const NEXT_WEED_MS = 22; // and how much later the next one lets go
        const LIFT_OUT_MS = 300; // from then until it's gone
        const HOLE_MS = 420; // how long its hole takes to close
        const BOUNCE_MS = 380; // how long the crop bounces after that
        const WEED_BOX = { left: -16, top: -24, width: 32, height: 38 }; // what the picture of one weed covers around its foot
        const turned = new Map(); // tile => {at: when the hoe gets there, side: the way it rolls over, as [columns, rows], isDrone, isThrown: whether clods flew}
        const pulled = new Map(); // tile => {at: when the weeder gets there, side: -1 or 1, isDrone, isThrown}

        /** Where the arm with the hoe or the weeder is at that time: [how far it's swung, how far the body leans, how far it has stepped]. */
        function swingOf(now) {
            const since = now - android.workAt;
            let [begin, ...last] = [0, ...android.from];
            for (const [end, ...next] of SWINGS[android.tool]) {
                if (since < end) {
                    const part = Math.max(0, since - begin) / (end - begin);
                    return last.map((from, n) => from + (next[n] - from) * part * part * (3 - 2 * part));
                }
                [begin, last] = [end, next];
            }
            return last;
        }

        /** The light on the way of the hoe or the weeder, as drawStroke() has it for the sickle. */
        function drawTrail(now) {
            const since = now - android.workAt;
            const [from, to] = TRAILS[android.tool];
            if (since < from || since > to + 60) return;
            const turnAt = (time) => Math.PI / 2 - 0.2 - swingOf(time)[0] * 1.25; // the tool turns back a little in the hand
            const [head, tail] = [turnAt(now), turnAt(Math.max(android.workAt + from, now - 55))];
            if (Math.abs(head - tail) < 0.02) return;
            ctx.strokeStyle = COLOURS.sparkle;
            ctx.globalAlpha = 0.4 * Math.min(1, 1 - (since - to) / 60);
            for (const [part, width] of [[0, 2.5], [0.35, 5], [0.65, 8]]) { // wider towards the tool
                ctx.beginPath();
                ctx.arc(android.away ? 9.5 : 11.5, -29, 33, tail + (head - tail) * part, head, head < tail);
                ctx.lineWidth = width;
                ctx.stroke();
            }
            ctx.globalAlpha = 1;
        }

        /** When the android's tool is in the ground, or now when it has been there already. */
        const hitsAt = (tool) => (android.tool === tool ? Math.max(drawn, android.workAt + HIT_MS[tool]) : drawn);

        /** Those tiles were grass and are tilled now. isDrone: a drone did it, or else the android, whose hoe is on its way (work()). */
        function till(tiles, isDrone = false) {
            const [col, row] = spotOf(android);
            tiles.forEach((i, n) => {
                const [cols, rows] = [col - i % STRIDE, row - Math.floor(i / STRIDE)]; // the way to the android, which pulls it over
                const side = isDrone || Math.max(Math.abs(cols), Math.abs(rows)) < 0.3 ? [0, 1] : Math.abs(cols) > Math.abs(rows) ? [Math.sign(cols), 0] : [0, Math.sign(rows)];
                if (isSeen(...placeOf(i))) turned.set(i, { side, at: (isDrone ? drawn : hitsAt('hoe')) + n * NEXT_TILE_MS, isDrone, isThrown: false });
            });
        }

        /** The weeds on that tile were pulled. isDrone: as with till(). */
        function weed(tile, isDrone = false) {
            const [x, y] = placeOf(tile);
            if (isSeen(x, y)) pulled.set(tile, { at: isDrone ? drawn : hitsAt('weeder'), side: Math.sign(android.x - x) || 1, isDrone, isThrown: false });
        }

        /** Clods and green bits (tufts or leaves) thrown up from a point, evenly to both sides, which fall down fast. */
        function throwClods(x, y, count, greens, wide) {
            for (let n = 0; n < count; n++) {
                const aside = count === 1 ? 0 : n / (count - 1) * 2 - 1;
                const isGreen = n % 2 === 1;
                if (y < android.y && Math.abs(x + aside * wide * 0.4 - android.x) < 22) continue; // behind the android, which it would be drawn over
                bits.push({
                    x: x + aside * wide * 0.4, y: y + (Math.random() - 0.5) * wide * 0.4, aside: aside * wide * 2 + (Math.random() - 0.5) * 30, up: 85 + Math.random() * 130 - Math.abs(aside) * 25, fall: 640,
                    size: isGreen ? 2.8 : 2.4 + Math.random() * 1.4, colour: isGreen ? greens[n % greens.length] : n % 4 ? COLOURS.wet : COLOURS.dryRow,
                    born: null, lasts: 400 + Math.random() * 90, ...(isGreen ? { turn: aside, spin: aside * 12 } : {}),
                });
            }
            if (bits.length > BITS_MAX) bits = bits.slice(-BITS_MAX);
        }

        /** The grass on the tiles the hoe hasn't got to yet, as the ground's picture has their soil already. isOver: they're only tilled. */
        function drawUntilled(now, isOver) {
            if (isOver) turned.clear();
            for (const [i, { at }] of turned) {
                if (now - at > FLIP_MS + DAMP_MS || soilNow[i] === 'grass' || !soilNow[i]) turned.delete(i);
                else if (now < at) copyPicture(ctx, lens, soilPicture(i, 'grass'), SOIL_BOX, ...placeOf(i));
            }
        }

        /** A tile as a slab of earth around x, y, that's partly turned over. side: the way it rolls, as [columns, rows]. turn: from 0 (grass up) to Math.PI (soil up). thick: of a tile's width. damp: how dark its soil is, 0 to 1. */
        function drawSlab(grass, soil, x, y, { side: [toCol, toRow], turn, thick, isLit, damp }) {
            const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
            const middle = (sin + thick * Math.abs(cos)) / 2; // so its lowest edge is always on the ground
            /** From a point on it (along the way it rolls, across that, and up from its middle when it lies with the grass up) to the world. */
            const at = (along, across, up) => {
                const [far, high] = [along * cos + up * sin, middle - along * sin + up * cos];
                const [col, row] = [far * toCol + across * Math.abs(toRow), far * toRow + across * Math.abs(toCol)];
                return [x + (col - row) * TILE_W / 2, y + (col + row) * TILE_H / 2 - high * SLAB_HIGH];
            };
            /** Whether a side of it that faces that way can be seen: the camera looks from the front, and down. */
            const isFacing = (along, across, up) => {
                const [far, high] = [along * cos + up * sin, -along * sin + up * cos];
                return (far * (toCol + toRow) + across) * 0.61 + high * 0.5 > 0.001;
            };
            const half = thick / 2;
            for (const way of [-1, 1]) {
                if (isFacing(way, 0, 0)) p.shape(toRow ? COLOURS.dryRow : COLOURS.wet, at(way / 2, -0.5, half), at(way / 2, 0.5, half), at(way / 2, 0.5, -half), at(way / 2, -0.5, -half));
                if (isFacing(0, way, 0)) p.shape(toRow ? COLOURS.wet : COLOURS.dryRow, at(-0.5, way / 2, half), at(0.5, way / 2, half), at(0.5, way / 2, -half), at(-0.5, way / 2, -half));
            }
            const isGrass = isFacing(0, 0, 1);
            const [up, flip, picture] = isGrass ? [half, 1, grass] : [-half, -1, soil]; // the soil is the other way around, so it lies as the ground's picture has it in the end
            /** A corner of the side that's seen, by its place in the tile's picture. */
            const on = (col, row) => at((col * toCol + row * toRow) * flip, col * Math.abs(toRow) + row * Math.abs(toCol), up);
            const [[midX, midY], [colX, colY], [rowX, rowY]] = [on(0, 0), on(1, 0), on(0, 1)];
            ctx.save();
            ctx.transform((colX - rowX) / TILE_W, (colY - rowY) / TILE_W, (colX + rowX - 2 * midX) / TILE_H, (colY + rowY - 2 * midY) / TILE_H, midX, midY);
            ctx.drawImage(picture.canvas, SOIL_BOX.left, SOIL_BOX.top, SOIL_BOX.width, SOIL_BOX.height);
            if (isLit) fillDiamond(0, 0, 0.94, COLOURS.reach);
            if (!isGrass && damp > 0) fillDiamond(0, 0, 0.95, COLOURS.wetRow, damp);
            fillDiamond(0, 0, 1, COLOURS.wetRow, 0.28 * sin); // it gets less light the more it's on its edge
            ctx.restore();
        }

        /** The tile the hoe is in: its far edge is pulled up, and it rolls over towards the android and lands. Drawn with its tile, before what stands on it. */
        function drawTurned(i, x, y, now) {
            const one = turned.get(i);
            const since = now - one.at;
            if (since < 0) return;
            const landed = since - FLIP_MS;
            const damp = soilNow[i] === 'dry' ? 0.4 * Math.min(1, 1 - landed / DAMP_MS) : 0; // it's fresh, and dries
            const lies = { side: one.side, isLit: !guest && canReach(i), damp };
            if (landed >= 0) {
                if (landed < SETTLE_TILE_MS && !one.isDrone) { // not under a drone, whose shadow it would cover
                    const up = Math.sin(landed / SETTLE_TILE_MS * Math.PI);
                    fillDiamond(x, y, 0.97, COLOURS.wetRow);
                    drawSlab(soilPicture(i, 'grass'), soilPicture(i, soilNow[i]), x, y, { ...lies, turn: Math.PI - 0.16 * up, thick: 0.05 * up });
                } else if (damp > 0) fillDiamond(x, y, 0.95, COLOURS.wetRow, damp);
                if (landed < DUST_MS && !isPlain()) {
                    const far = landed / DUST_MS;
                    ctx.globalAlpha = 0.5 * (1 - far);
                    for (let n = 0; n < 7; n++) { // from under the edge that comes down
                        const [along, across] = [0.5 + 0.22 * far * (2 - far), (n / 6 - 0.5) * (1 + 0.3 * far)];
                        const [toCol, toRow] = one.side;
                        const [col, row] = [along * toCol + across * Math.abs(toRow), along * toRow + across * Math.abs(toCol)];
                        const size = (n % 2 ? 9 : 6.5) * (0.6 + 0.7 * far);
                        p.blob(x + (col - row) * TILE_W / 2, y + (col + row) * TILE_H / 2 - 9 * far, size, size * 0.66, COLOURS.dryLight);
                    }
                    ctx.globalAlpha = 1;
                }
                return;
            }
            const part = since / FLIP_MS;
            const swing = 2 * part - 1;
            const turn = Math.PI * (0.5 + 0.5 * Math.sign(swing) * Math.abs(swing) ** 1.25); // it slows down a little on its edge, and falls over
            fillDiamond(x, y, 0.97, COLOURS.wet); // the hole it came out of
            fillDiamond(x, y + 1.5, 0.86, COLOURS.wetRow);
            if (!one.isThrown) {
                one.isThrown = true;
                const [col, row] = one.side.map((way) => -way * 0.4); // where the hoe is
                throwClods(x + (col - row) * TILE_W / 2, y + (col + row) * TILE_H / 2, (one.isDrone ? 2 : 5) - (isPlain() ? 1 : 0), [COLOURS.grassBlade, COLOURS.grass], 24);
            }
            drawSlab(soilPicture(i, 'grass'), soilPicture(i, soilNow[i]), x, y, { ...lies, turn, thick: THICK * Math.min(1, part * 6, (1 - part) * 6) });
        }

        /** The weeds on tile i on their way out, where drawWeeds() had them. isHidden: a giant is in front of them, so nothing flies, which would be over it. */
        function drawPulled(i, x, y, size, now, still, isHidden = false) {
            const one = pulled.get(i);
            const { at, side, isDrone } = one;
            if (still || isFar()) return;
            const since = now - at;
            if (since >= TUG_MS && !one.isThrown) {
                one.isThrown = true;
                if (!isHidden) for (const [dx, dy] of WEEDS) throwClods(x + dx * size, y + dy * size, isDrone || isPlain() ? 2 : 4, [COLOURS.weed, COLOURS.weedLight], 11);
            }
            WEEDS.forEach(([dx, dy, own], n) => {
                const [footX, footY] = [x + dx * size, y + dy * size];
                const loose = since - TUG_MS - n * NEXT_WEED_MS;
                const show = (hasRoots, { up = 0, aside = 0, turn = 0, lean = 0, wide = 1, high = 1 } = {}) => {
                    const picture = pictureOf(`weed ${n} ${hasRoots}`, WEED_BOX, (brush) => {
                        const b = pen(brush);
                        if (hasRoots) {
                            for (const [toX, toY] of [[-4, 8], [0.5, 11], [4.5, 7]]) b.line(COLOURS.straw, 1.5, [0, 0], [toX * 0.6, toY * 0.5], [toX * own, toY * own]);
                            b.blob(0, 2, 5 * own, 3.6 * own, COLOURS.wet);
                            b.blob(-1, 1.2, 3.4 * own, 2.2 * own, COLOURS.dryRow);
                        }
                        paintWeed(b, n, 0, 0);
                    });
                    stretchPicture(picture, WEED_BOX, footX + aside, footY - up, { turn, lean, wide: size * wide, high: size * high });
                };
                if (since < 0) {
                    p.blob(footX, footY + 1, 7 * own * size, 3 * own * size, COLOURS.shadow);
                    show(false);
                } else if (loose < 0) { // it's pressed down where the weeder goes in, and then holds on for as long as it can
                    const tug = Math.min(1, since / TUG_MS);
                    const pull = Math.max(0, (tug - 0.25) / 0.75);
                    const press = tug < 0.25 ? Math.sin(tug * 4 * Math.PI) : 0;
                    p.blob(footX, footY + 1, (7 + 2 * pull) * own * size, (3 + pull) * own * size, COLOURS.dryRow); // the soil lifts around it
                    show(false, { wide: 1 + 0.2 * press - 0.3 * pull, high: 1 - 0.25 * press + 0.75 * pull * pull, lean: -side * 0.3 * pull });
                } else {
                    const open = Math.max(0, 1 - loose / HOLE_MS);
                    if (open > 0) {
                        p.blob(footX, footY + 1, 7.5 * own * size * open, 3.6 * own * size * open, COLOURS.dryRow);
                        p.blob(footX, footY + 1.5, 5 * own * size * open, 2.2 * own * size * open, COLOURS.wetRow);
                    }
                    const part = loose / LIFT_OUT_MS;
                    if (part >= 1) return;
                    const snap = Math.max(0, 1 - part * 5); // it was stretched until it let go
                    const swell = 1 + 0.3 * Math.sin(Math.min(1, part / 0.6) * Math.PI / 2);
                    const gone = Math.max(0, (part - 0.6) / 0.4);
                    const rest = swell * (1 - gone * gone * (3 - 2 * gone)); // it shrinks to nothing at the top
                    show(true, { up: (isDrone ? 28 : 38) * part * (2 - part), aside: side * 9 * part, turn: side * part * (n === 1 ? -1.1 : 1.1), wide: (1 - 0.3 * snap) * rest, high: (1 + 0.75 * snap) * rest });
                }
            });
        }

        /** How the crop on tile i is stretched while it bounces, as its weeds have just let go: [wide, high], or null when it stands still. */
        function bounceOf(i, now, still) {
            const since = pulled.has(i) && !still && !isFar() ? now - pulled.get(i).at - TUG_MS : -1;
            if (since < 0 || since > BOUNCE_MS) return null;
            const part = since / BOUNCE_MS;
            const sway = Math.sin(part * Math.PI * 3) * (1 - part) ** 1.5;
            return [1 - 0.16 * sway, 1 + 0.26 * sway];
        }

        /** Forgets the tiles where the weeds are gone, their holes are closed and the crop stands still. */
        function clearPulled(now) {
            for (const [i, { at }] of pulled) if (now - at > TUG_MS + 2 * NEXT_WEED_MS + Math.max(HOLE_MS, BOUNCE_MS)) pulled.delete(i);
        }

        // ----- The harvest. In the game a crop is gone the moment it's cut, but here it stands until the sickle gets to it (CUT_MS), is pressed down, pops up
        // and is gone, with some leaves flying. A giant leaps first, and lands so hard that it falls apart. A golden crop lights up its tile. Several in a
        // row are cut there and back again without lifting the arm in between, and what they gave is one text that counts up. A drone's cut is the
        // same with fewer leaves. Without movement (still) there's only the text, and with the plain meadow there are fewer leaves and less light

        const CUT_MS = 60; // from the tap until the blade is at the crop
        const STROKE_MS = 110; // one stroke with it, from one side to the other
        const LIFT_MS = 30; // of the first one, which the arm is lifted for
        const REST_MS = 70; // how long the arm stays there after it, in case there's another one
        const POP_MS = 190; // how long a crop takes to be gone
        const GIANT_MS = 400; // how long a giant leaps, until it has landed
        const GIANT_GONE_MS = 90; // and is gone after that
        const TALLY_MS = 450; // harvests closer after each other than this are one text
        const SHINE_MS = 900; // the light of a golden crop
        const [ACROSS, OUT] = [-0.75, 1.2]; // how far the arm is swung (see drawToolArm()) at the two ends of a stroke
        const COIN_FALL = 980; // world pixels a second, each second
        let giantsSeen = []; // R.giants() in the last picture
        const cuts = new Map(); // the tile it's drawn with => {look: as cropOn() gives it, x, y, at: when the blade gets there, side: -1 or 1, isDrone, isCut, kind, isOver}
        let shines = []; // {x, y, at, big}
        let coins = []; // {x, y, aside, up, at, turn}
        let tallied = null; // the text that counts up: {one: the one in floats, count, coins, fibre, combo, x, y, at: the last harvest}
        let cutSide = 1; // which way the last one was thrown

        function forgetHarvest() {
            cuts.clear();
            turned.clear();
            pulled.clear();
            [shines, coins, tallied] = [[], [], null];
        }

        /** What the ripe crop on tile i looks like, for harvest(), or null without one. Asked before it's harvested, as it's gone from the game after that. */
        function cropOn(s, i, now) {
            const plant = s.tiles[i];
            if (!plant || plant.crop === null) return null;
            const corner = giantsSeen[i] ?? -1;
            const isGiant = corner !== -1 && giantPart(s, corner, now) >= 1;
            return {
                at: i, tile: isGiant ? corner + STRIDE + 1 : i, plant: { ...plant, dna: plant.dna && { ...plant.dna } }, isGiant, isTitan: !isGiant && Boolean(plant.dna?.titan),
                golden: s.golden !== null && (isGiant ? giantsSeen[s.golden.tile] === corner : s.golden.tile === i), asleep: R.isAsleep(plant.crop, now),
            };
        }

        const isGiantLook = ({ isGiant, isTitan }) => isGiant || isTitan;

        /**
         * That crop (from cropOn()) is harvested. kind: what the golden crop on it gave, or null. isCut: false when only the golden crop was caught and the crop
         * still stands there. isDrone: a drone did it, or else the android, whose blade is on its way (work()).
         */
        function harvest(look, { kind = null, isCut = true, isDrone = false } = {}) {
            if (!look) return;
            const [x, y] = placeOf(look.tile);
            if (!isSeen(x, y)) return;
            cutSide = -cutSide;
            cuts.set(look.tile, { look, x, y, at: drawn + (isDrone ? 0 : CUT_MS), side: isDrone ? cutSide : Math.sign(x - android.x) || cutSide, isDrone, isCut, kind, isOver: false });
        }

        /** What flies when it's cut, or when a giant has landed. */
        function scatter({ look, x, y, isDrone, isCut, kind }, now) {
            const isLight = isPlain() || isFar();
            const wide = look.isGiant ? 2.1 : 1;
            if (look.golden) {
                shines.push({ x, y, at: now, big: look.isGiant ? 2.6 : 1.25 });
                const count = isLight ? 5 : 12;
                if (kind !== 'coins') burst(look.tile, 'gold');
                else for (let n = 0; n < count; n++) {
                    const aside = (n + 0.5) / count * 2 - 1;
                    coins.push({ x: x + aside * 20 * wide, y: y + (Math.random() - 0.5) * 16 * wide, aside: aside * 75 * wide, up: 270 + Math.random() * 90, at: now, turn: Math.random() * 3 });
                }
            }
            if (!isCut) return;
            const isBig = isGiantLook(look);
            const { crop } = look.plant;
            const { leaf, leafLight, leafDark } = plantColours(crop, look.golden);
            const colours = crop === 'wheat' && !look.golden ? [...FRUIT.wheat, COLOURS.straw] : [leaf, leafLight, leafDark];
            const count = Math.ceil((isBig ? 18 : isDrone ? 4 : 7) / (isLight ? 2 : 1));
            for (let n = 0; n < count; n++) {
                bits.push({
                    x: x + (Math.random() - 0.5) * 50 * wide, y: y - 10 + (Math.random() - 0.5) * 20 * wide, aside: (Math.random() - 0.5) * (isBig ? 190 : 110), up: 55 + Math.random() * (isBig ? 90 : 60),
                    size: 2.4 + Math.random() * (isBig ? 1.8 : 1), colour: colours[n % 3], born: null, lasts: 420 + Math.random() * 240, turn: Math.random() * 6, spin: (Math.random() - 0.5) * 12,
                });
            }
            for (let n = 0; n < 16 && isBig && !isLight; n++) { // dust from under it
                const [right, down] = [Math.cos(n / 8 * Math.PI), Math.sin(n / 8 * Math.PI)];
                bits.push({ x: x + right * 42 * wide, y: y + 6 + down * 19 * wide, aside: right * 100, up: 28 - down * 20, size: 5, colour: COLOURS.dryLight, born: null, lasts: 420 });
            }
            if (bits.length > BITS_MAX) bits = bits.slice(-BITS_MAX);
        }

        /** The crop on its way out, drawn with its tile. */
        function drawCut({ look, at, side, isCut }, x, y, now) {
            if (!isCut || isFar()) return;
            const since = now - at;
            const isBig = isGiantLook(look);
            if (since >= (isBig ? GIANT_MS + GIANT_GONE_MS : POP_MS)) return;
            const [picture, box] = look.isGiant ? [pictureOf(`giant ${look.golden}`, GIANT_BOX, (brush) => paintGiant(brush, look.golden)), GIANT_BOX]
                : cropPicture(look.plant, look.tile, STAGES, look.golden, look.asleep);
            const [inWide, inHigh] = !isBig || !isInHouse(look.tile) ? [1, 1] : look.isGiant ? [0.86, 0.68] : [0.72, 0.58]; // as it stood there under the roof
            const show = (wide, high, { up = 0, lean = 0, see = 1 } = {}) => stretchPicture(picture, box, x, y - up, { wide: wide * inWide, high: high * inHigh, lean, see });
            if (since < 0) show(1, 0.96, { lean: -side * 0.12 * (1 + since / CUT_MS) }); // it gives way to the blade
            else if (!isBig) {
                const press = Math.min(1, since / 50);
                const pop = Math.max(0, (since - 50) / (POP_MS - 50));
                show(1 + 0.16 * press - 0.76 * pop, 1 - 0.3 * press + 0.55 * Math.sin(pop * Math.PI) - 0.35 * pop, { up: 20 * pop * (2 - pop), see: 1 - pop ** 3 });
            } else if (since < GIANT_MS * 0.22) {
                const press = Math.sin(since / (GIANT_MS * 0.22) * Math.PI / 2);
                show(1 + 0.12 * press, 1 - 0.2 * press);
            } else if (since < GIANT_MS * 0.82) {
                const leap = Math.sin((since / GIANT_MS - 0.22) / 0.6 * Math.PI);
                p.blob(x, y + 6, (look.isGiant ? 92 : 34) * inWide * (1 - 0.2 * leap), (look.isGiant ? 38 : 13) * inHigh * (1 - 0.2 * leap), COLOURS.shadow); // it stays on the ground
                show(0.96, 1.06, { up: leap * 44, lean: leap * 0.08 * side });
            } else if (since < GIANT_MS) {
                const land = (since / GIANT_MS - 0.82) / 0.18;
                show(1 + 0.18 * land, 1 - 0.34 * land);
            } else {
                const gone = (since - GIANT_MS) / GIANT_GONE_MS;
                show(1.18 + 0.2 * gone, 0.66 - 0.4 * gone, { see: 1 - gone });
            }
        }

        /** How far the sickle is swung now: there, or back again when it's right after another one, and then down to its side. */
        function sickleSwing(now) {
            const since = now - android.workAt;
            const start = android.isBack === null ? LIFT_MS : 0;
            if (since < start) return OUT * since / start;
            const [from, to] = android.isBack ? [ACROSS, OUT] : [OUT, ACROSS];
            const part = Math.min(1, (since - start) / (STROKE_MS - start));
            if (part < 1) return from + (to - from) * part * (2 - part);
            const rest = Math.max(0, (since - STROKE_MS - REST_MS) / (WORK_MS - STROKE_MS - REST_MS));
            return to * (1 - rest * rest * (3 - 2 * rest));
        }

        /** The light on the way of the blade, around the android's shoulder. */
        function drawStroke(now) {
            const since = now - android.workAt;
            if (since > STROKE_MS + 90) return;
            const turnAt = (time) => Math.PI / 2 - 0.35 - sickleSwing(time) * 1.5; // as drawToolArm() turns it
            const head = turnAt(now);
            const tail = turnAt(Math.max(android.workAt + (android.isBack === null ? LIFT_MS : 0), now - 70));
            ctx.strokeStyle = COLOURS.sparkle;
            ctx.globalAlpha = 0.34 * Math.min(1, 1 - (since - STROKE_MS) / 90);
            for (const [from, width] of [[0, 2.5], [0.35, 5], [0.65, 8]]) { // wider towards the blade
                ctx.beginPath();
                ctx.arc(android.away ? 9.5 : 11.5, -29, 32, tail + (head - tail) * from, head, head < tail);
                ctx.lineWidth = width;
                ctx.stroke();
            }
            ctx.globalAlpha = 1;
        }

        /** The light of a golden crop: up from its tile, and in rings over the ground. */
        function drawShine({ x, y, at, big }, now) {
            const part = (now - at) / SHINE_MS;
            if (!isPlain() && !isFar()) {
                for (const [size, see] of [[1, 0.55], [0.55, 0.8]]) {
                    const half = TILE_W * 0.36 * big * size * (1 - part * 0.6);
                    const light = ctx.createLinearGradient(0, y - 190, 0, y);
                    light.addColorStop(0, 'rgba(255, 232, 130, 0)');
                    light.addColorStop(1, `rgba(255, 232, 130, ${see * (1 - part) * Math.min(1, part * 12)})`);
                    ctx.fillStyle = light;
                    ctx.beginPath();
                    ctx.moveTo(x - half * 1.3, y - 190);
                    ctx.lineTo(x + half * 1.3, y - 190);
                    ctx.lineTo(x + half, y);
                    ctx.ellipse(x, y, half, half / 2, 0, 0, Math.PI);
                    ctx.fill();
                }
            }
            ctx.strokeStyle = COLOURS.golden;
            for (const late of isPlain() ? [0] : [0, 0.16]) {
                const ring = (part - late) / 0.6;
                if (ring <= 0 || ring >= 1) continue;
                diamond(x, y, (0.6 + 2 * ring * (2 - ring)) * big);
                ctx.globalAlpha = 1 - ring;
                ctx.lineWidth = 1 + 6 * (1 - ring);
                ctx.stroke();
            }
            ctx.globalAlpha = 1;
        }

        /** In the air, after everything on the ground: the light and the coins of the golden crops. What's cut now lets go of its leaves. */
        function drawHarvest(now, still) {
            if (still) {
                cuts.clear();
                [shines, coins] = [[], []];
                return;
            }
            for (const [i, cut] of cuts) {
                const due = isGiantLook(cut.look) && cut.isCut && !isFar() ? GIANT_MS : 0;
                if (!cut.isOver && now - cut.at >= due) {
                    cut.isOver = true;
                    scatter(cut, now);
                }
                if (now - cut.at > due + POP_MS) cuts.delete(i);
            }
            shines = shines.filter(({ at }) => now - at < SHINE_MS);
            for (const one of shines) drawShine(one, now);
            coins = coins.filter((one) => {
                const seconds = (now - one.at) / 1000;
                const [first, second] = [2 * one.up / COIN_FALL, 0.84 * one.up / COIN_FALL]; // until it's down, and down again after it has bounced
                const left = first + second + 0.16 - seconds;
                if (left <= 0) return false;
                const high = seconds < first ? one.up * seconds - COIN_FALL / 2 * seconds ** 2
                    : Math.max(0, one.up * 0.42 * (seconds - first) - COIN_FALL / 2 * (seconds - first) ** 2);
                const size = 6.4 * Math.min(1, left / 0.11);
                const [x, y] = [one.x + one.aside * Math.min(seconds, first + second), one.y - high];
                const thin = high > 0 ? 0.35 + 0.65 * Math.abs(Math.cos(one.turn + seconds * 11)) : 1; // it turns over in the air
                p.blob(x, y, size * thin, size, COLOURS.goldenDark);
                p.blob(x - 0.4, y - 0.5, size * 0.8 * thin, size * 0.8, COLOURS.golden);
                p.blob(x - 1.6 * thin, y - 2, size * 0.25 * thin, size * 0.18, COLOURS.sparkle);
                return true;
            });
        }

        /**
         * What a harvest on that tile gave, flying up from it as with float(). The ones right after it are added to the same text, which moves along with them, so a
         * drag over a whole field is one number and not one for each tile. combo: how far the combo is, 0 to 1. The text gets bigger with it.
         */
        function tally(tile, count, coins, fibre, combo) {
            const [x, y] = placeOf(tile);
            if (!tallied || drawn - tallied.at > TALLY_MS || !floats.includes(tallied.one)) {
                float(tile, '');
                tallied = { one: floats.at(-1), count: 0, coins: 0, fibre: 0 };
                tallied.one.y = y - 40;
            }
            Object.assign(tallied, { count: tallied.count + count, coins: tallied.coins + coins, fibre: tallied.fibre + fibre, combo, x, y: y - 40, at: drawn });
            Object.assign(tallied.one, { text: `+${tallied.count}${tallied.fibre > 0 ? `, ${tallied.fibre} fibre` : ''}`, coins: tallied.coins, born: null });
        }

        /** Moves that text to the last tile, with a small jump in its size for each harvest. */
        function moveTally(now, still) {
            if (!tallied) return;
            const { one, x, y, combo, at } = tallied;
            const part = still ? 1 : 1 - Math.exp(-Math.max(0, now - tallied.moved) / 55 || 0);
            tallied.moved = now;
            one.x += (x - one.x) * part;
            one.y += (y - one.y) * part;
            one.big = 1 + 0.3 * combo + (still ? 0 : 0.25 * Math.max(0, 1 - (now - at) / 140));
        }

        // ----- The drones: small quadcopters. One with a job (drone.goal) sets off for that tile, gets there when the rules say
        // so (drone.there), however far it is, and sinks down over it to work until the job is done (drone.done changes), when
        // the tile changes and bits fly from it. One with nothing to do hovers over its last tile (drone.tile). A drone bought while the game is
        // on the screen flies out of the barn. One whose battery is flat flies to its charger (drone.plug): it waits in the
        // air around it while others charge there, then lands on the plate with its rotors still, or goes into the barn for
        // the barn's plug. With still nothing bobs or spins

        let fleet = null; // where each drone is drawn, in the order of s.drones: {no, x, y, done, low (how far it has sunk down, 0 to 1), look (the crop it's on its way to harvest, from cropOn()), flight, landed, inside, back: on the cable from the backpack}, flight: {next, x, y, at}, the job it flew out for last, from where and when; null until the first draw
        let flown = 0; // when they last moved
        let titans = new Set(); // the tiles with a giant of Giant Growth in the last picture, to tell when a drone has harvested one

        /** Where the drone with that number hovers over tile i, on the ground: a bit apart from the others, so a few on one tile can be told apart. */
        function hoverOver(i, no) {
            const [x, y] = placeOf(i);
            return [x + Math.cos(no * 2.4) * 12, y + Math.sin(no * 2.4) * 6];
        }

        function flyDrones(s, now, still) {
            const isFirst = fleet === null;
            const before = fleet ?? [];
            fleet = s.drones.map(({ no }) => before.find((one) => one.no === no)); // one that was sold is gone, and the rest stay where they are
            const ms = Math.min(200, now - flown);
            flown = now;
            s.drones.forEach((drone, n) => {
                const { no } = drone;
                const quick = 100 / R.droneLevel(drone, 'blades');
                const part = still ? 1 : 1 - Math.exp(-ms * quick / DRONE_MS);
                const charging = drone.plug !== -1 && drone.chargeFrom <= now;
                const isBusy = drone.goal !== -1;
                const [toX, toY] = drone.plug === -1 ? hoverOver(isBusy ? drone.goal : drone.tile, no)
                    : charging ? plugPlace(s, drone.plug)
                    : plugPlace(s, drone.plug).map((at, way) => at + [Math.cos(no * 2.4) * 30, Math.sin(no * 2.4) * 14][way]); // in line
                if (!fleet[n]) {
                    const [x, y] = !isFirst && !still ? barnDoor(s)
                        : isBusy && !still ? hoverOver(drone.tile, no) : [toX, toY];
                    fleet[n] = { no, x, y, done: drone.done, low: 0, look: null, flight: null };
                }
                const one = fleet[n];
                if (isBusy && one.flight?.next !== drone.next) one.flight = { next: drone.next, x: one.x, y: one.y, at: isFirst ? drone.next - R.droneEvery(drone) : now }; // it sets off, or did before the first picture
                if (isBusy && drone.there > one.flight.at) { // slowly at both ends, and there on time
                    const { x, y, at } = one.flight;
                    const flying = still || now >= drone.there ? 1 : (now - at) / (drone.there - at);
                    const step = flying * flying * (3 - 2 * flying);
                    one.x = x + (toX - x) * step;
                    one.y = y + (toY - y) * step;
                } else {
                    const far = Math.hypot(toX - one.x, toY - one.y);
                    const step = still ? 1 : Math.min(part, DRONE_SPEED * quick * ms / far || 1);
                    one.x += (toX - one.x) * step;
                    one.y += (toY - one.y) * step;
                }
                const isThere = Math.hypot(toX - one.x, toY - one.y) < 6;
                one.low += ((isBusy && isThere && now >= drone.there ? 1 : one.back ? BACK_LOW : 0) - one.low) * (still ? 1 : 1 - Math.exp(-ms / DRONE_DIP_MS));
                const isBack = charging && drone.plug === CONFIG.backpackPlug;
                one.landed = charging && isThere && !isBack;
                one.back = isBack && Math.hypot(toX - one.x, toY - one.y) < (one.back ? 60 : 12); // it stays on its cable while the android walks or turns around
                one.inside = one.landed && drone.plug === 0;
                const { look } = one;
                if (!isBusy) one.look = null;
                else if (look?.at !== drone.goal || drone.done !== one.done) one.look = R.isRipe(s, drone.goal, now) ? cropOn(s, drone.goal, now) : null;
                if (drone.done === one.done) return;
                one.done = drone.done; // only the last job, when there were more since the last frame
                const tile = s.tiles[drone.tile];
                const kind = { t: 'soil', w: 'water', p: 'leaf', h: 'leaf', x: 'weed', f: 'fertiliser', v: 'vine' }[drone.job];
                if (drone.job === 'k') { // on the tile and the 8 around it, but not through the glass of a greenhouse
                    for (const i of R.purgeArea(s, drone.tile)) burst(i, 'fertiliser', CONFIG.purge);
                } else if (drone.job === 'h' && look?.at === drone.tile) {
                    if (isGiantLook(look)) float(look.tile, 'Giant!', true, 0, still ? 0 : GIANT_MS);
                    harvest(look, { isDrone: true });
                } else if (drone.job === 'h' && titans.has(drone.tile)) { // it did more since the last picture, so what it was isn't known
                    float(drone.tile, 'Giant!', true);
                    burst(drone.tile, 'gold');
                } else if (drone.job === 't' && soilBefore[drone.tile] === 'grass') till([drone.tile], true); // or it cleared a wilted crop
                else if (drone.job === 'x') weed(drone.tile, true);
                else burst(drone.tile, kind, kind === 'vine' ? s.vines.plant?.crop : kind === 'fertiliser' ? tile.fed ?? R.fertiliserFor(tile) : tile.crop ?? plainCrop(s, R.cropFor(tile)));
            });
        }

        /** Their shadows, on the ground under them, before the crops are drawn. */
        function drawDroneShadows(now, still) {
            fleet?.forEach((one) => {
                if (one.inside) return;
                const lift = still || one.landed ? 0 : Math.sin(now / 260 + one.no * 1.7);
                p.blob(one.x, one.y - (one.landed ? DOCK.high : 0), 13 - lift, 5.5 - lift * 0.4, COLOURS.shadow);
            });
        }

        /** What a skin has painted on the body, at x, y: stripes over it or spots on it. */
        function drawMarks({ pattern, mark }, x, y) {
            if (pattern === 'stripes') for (const [dx, up] of [[-6, 4], [0, 5.2], [6, 4]]) p.line(mark, 2, [x + dx, y - up], [x + dx, y + up]);
            if (pattern === 'spots') for (const [dx, dy] of [[-4, -3.6], [4, -3.6], [-7, 0], [7, 0], [-4.5, 3.6], [4.5, 3.6]]) p.blob(x + dx, y + dy, 1.5, 1.1, mark);
        }

        /** A drone where it is now: fleet[n]. */
        function drawDrone(drone, n, now, still) {
            const one = fleet[n];
            const [own, under] = DRONE[drone.kind] ?? DRONE.drone;
            const skin = CONFIG.droneSkins[drone.skin]; // undefined for its own colour
            const body = skin?.body ?? own;
            const x = one.x;
            const y = one.landed ? one.y - 12 - DOCK.high : one.y - DRONE_LIFT + one.low * DRONE_DIP + (still ? 0 : Math.sin(now / 260 + one.no * 1.7) * 2.5);
            const turn = still || one.landed ? 0.5 : now / 35 + n;
            if (one.back) { // the cable to the backpack
                const plug = [android.x + (android.left ? 14 : -14), android.y - 38];
                p.bend(COLOURS.visor, 2, [x, y + 6], [(x + plug[0]) / 2, Math.max(y, plug[1]) + 18], plug);
                p.blob(...plug, 2, 2, COLOURS.eye);
            }
            const rotor = ([dx, dy]) => { // an arm out to it, its disc and its blade
                const [rx, ry] = [x + dx, y + dy - 4];
                p.line(COLOURS.metalDark, 2.5, [x, y], [rx, ry + 1]);
                ctx.globalAlpha = 0.45;
                p.blob(rx, ry, 8, 3, COLOURS.metal);
                ctx.globalAlpha = 1;
                p.line(COLOURS.metalDark, 1.6, [rx - Math.cos(turn) * 8, ry - Math.sin(turn) * 3], [rx + Math.cos(turn) * 8, ry + Math.sin(turn) * 3]);
            };
            [[0, -7], [-15, 0], [15, 0]].forEach(rotor); // the back three, then the body, then the front one
            p.box(under, x - 4, y + 3, 8, 6, 2);
            p.blob(x, y, 9.5, 6, body);
            if (skin) drawMarks(skin, x, y);
            p.blob(x - 2.5, y - 2.4, 4.5, 2.2, COLOURS.shine);
            p.blob(x, y + 2.2, 5, 2.2, COLOURS.visor);
            p.blob(x + 1.8, y + 2.2, 1.3, 1, COLOURS.water);
            rotor([0, 7]);
        }

        /** All of them but the ones charging in the barn, and the ones on a station, which drawDocks() has drawn. */
        function drawDrones(s, now, still) {
            s.drones.forEach((drone, n) => {
                if (fleet[n].inside || fleet[n].landed) return;
                drawDrone(drone, n, now, still);
            });
        }

        // ----- The trucks: one drives in from the top right when the player takes a contract, stops under the loading station and
        // stays while it lasts. Each time something is delivered to the contract (its got goes up), the same crops are poured
        // from the station into the truck. It takes LOAD.most of them: then it drives on down the road and out of the
        // picture, and the next one comes for the rest. What's delivered meanwhile waits in the station's bin, and with more
        // there than the truck has room for, the next one already stops in line behind it. When the contract is done the last
        // truck leaves with what was missing, and when it's broken or missed it leaves with what it has. None of it is in the
        // save, and the contract doesn't wait for it: when the game is opened with a contract, its truck is already there with
        // what the ones before it didn't take. With still they only come and go, and what's in them just changes

        let trucks = []; // the first one first: {at: the row it's at, speed: tiles a ms, rested: when it stopped or last got something, leaves, count: the crops in it, top: the crop at each place in HEAP}
        let bin = {}; // {crop: how many wait in the station}
        let falling = []; // the crops on their way down into the truck: {id, born, aside}
        let poured = 0; // the part of the next crop that's out of the spout
        let order = null; // the contract as it was last drawn: {key, wants, got}
        let driven = 0; // when they last moved
        let doneBefore = null; // how many contracts were done then; null until the first draw

        const totalOf = (crops) => Object.values(crops).reduce((sum, count) => sum + count, 0);
        const contractKey = ({ factory, pays }) => `${factory} ${pays}`; // the same for an offer and the contract it becomes
        const newTruck = (at, speed) => ({ at, speed, rested: null, leaves: false, count: 0, top: [] });

        function takeContract(contract) {
            order = { key: contractKey(contract), wants: contract.wants, got: {} };
        }

        /** The truck that's there when a contract is seen for the first time, with what's left of its crops when the full ones have gone. */
        function waitingTruck({ got }) {
            const truck = { ...newTruck(TRUCK.stop, 0), rested: -Infinity };
            const all = totalOf(got);
            truck.count = all % LOAD.most;
            for (let n = 0; n < Math.min(truck.count, HEAP.length); n++) { // as mixed as what was delivered
                let nth = (n * 0.618 % 1) * all;
                truck.top.push(Object.keys(got).find((id) => (nth -= got[id]) < 0));
            }
            return truck;
        }

        /** Puts what was delivered since the last time in the bin, for the trucks. */
        function fillBin(s) {
            const deliver = (now) => {
                for (const id of Object.keys(now)) {
                    const more = now[id] - (order.got[id] ?? 0);
                    if (more > 0) bin[id] = (bin[id] ?? 0) + more;
                }
            };
            const { contract } = s;
            if (order && (!contract || contractKey(contract) !== order.key)) { // it's over
                if (s.contracted.done > doneBefore) deliver(order.wants);
                else bin = {};
                order = null;
            }
            if (!contract) return;
            order ??= { key: contractKey(contract), wants: contract.wants, got: {} };
            deliver(contract.got);
            order.got = { ...contract.got };
        }

        /** How many tiles up the road from the station is out of the picture: at least a few, and not so many that it takes ages. */
        function awayFrom([x, y]) {
            const far = Math.min((sight[2] - x) / (TILE_W / 2), (y - sight[1]) / (TILE_H / 2)) + 1.5;
            return Math.min(30, Math.max(6, far));
        }

        const truckPlace = (s, truck) => place(R.size(s)[0] + ROAD.aside, truck.at);
        const isLoading = (truck) => !truck.leaves && truck.at === TRUCK.stop;

        /** Pours from the bin into the truck under the spout: a few crops one by one, and a lot of them in a stream. */
        function pour(truck, now, ms) {
            falling = falling.filter((crop) => {
                if (now - crop.born < LOAD.fall) return true;
                truck.top[truck.count % HEAP.length] = crop.id; // on top of what's there
                truck.count++;
                truck.rested = now;
                return false;
            });
            const waiting = Math.min(totalOf(bin), LOAD.most - truck.count - falling.length);
            if (waiting <= 0) {
                poured = 0;
                return;
            }
            poured += ms * Math.min(LOAD.fast, Math.max(LOAD.slow, totalOf(bin) / 800));
            const count = Math.min(waiting, Math.floor(poured));
            poured -= Math.floor(poured);
            for (let n = 0; n < count; n++) {
                const id = Object.keys(bin).find((crop) => bin[crop] > 0);
                bin[id]--;
                falling.push({ id, born: now - ms * n / count, aside: Math.random() * 2 - 1 });
            }
        }

        function driveTrucks(s, now, still, covered) {
            const ms = Math.max(0, Math.min(200, now - driven));
            driven = now;
            const isFirst = doneBefore === null;
            if (still || (isFirst && s.contract)) {
                trucks = s.contract ? [waitingTruck(s.contract)] : [];
                [bin, falling] = [{}, []];
                order = s.contract && { key: contractKey(s.contract), wants: s.contract.wants, got: { ...s.contract.got } };
                doneBefore = s.contracted.done;
                return;
            }
            fillBin(s);
            doneBefore = s.contracted.done;

            // One is there while there's a contract or something to load, and one more when that's more than it has room for
            const here = trucks.filter((truck) => !truck.leaves);
            const waiting = totalOf(bin);
            const isWanted = here.length ? here.length < 2 && waiting > LOAD.most - here[0].count - falling.length : s.contract !== null || waiting > 0;
            if (isWanted && (trucks.length || !covered)) {
                const start = TRUCK.stop - awayFrom(place(R.size(s)[0] + ROAD.aside, TRUCK.stop));
                trucks.push(newTruck(Math.min(start, (trucks.at(-1)?.at ?? Infinity) - TRUCK.apart), TRUCK.speed));
            }

            trucks.forEach((truck, n) => {
                if (isLoading(truck)) {
                    truck.speed = 0;
                    truck.rested ??= now;
                    pour(truck, now, ms);
                    const isFull = truck.count >= LOAD.most;
                    const isOver = !s.contract && !falling.length && !totalOf(bin);
                    if ((isFull || isOver) && now - truck.rested > (isFull ? TRUCK.away : TRUCK.stay)) truck.leaves = true;
                    return;
                }
                truck.speed = Math.min(TRUCK.speed, truck.speed + TRUCK.pull * ms);
                if (truck.leaves) {
                    truck.at += truck.speed * ms;
                    return;
                }
                const stop = Math.min(TRUCK.stop, (trucks[n - 1]?.at ?? Infinity) - TRUCK.apart); // under the station, or behind the one in front
                const left = stop - truck.at;
                if (left <= 0) {
                    truck.speed = 0;
                    return;
                }
                truck.speed = Math.min(truck.speed, Math.sqrt(2 * TRUCK.pull * left)); // braking so it stops right there
                truck.at = Math.min(stop, truck.at + Math.max(truck.speed, TRUCK.speed / 50) * ms);
            });
            trucks = trucks.filter((truck) => {
                const [x, y] = truckPlace(s, truck);
                const isOut = x < sight[0] - TILE_W || x > sight[2] + TILE_W || y < sight[1] - TILE_W || y > sight[3] + TILE_W;
                return !truck.leaves || truck.at <= TRUCK.stop + 4 || !(isOut || truck.at > R.size(s)[1] + 30);
            });
        }

        const cropColours = (id) => FRUIT[id] ?? FRUIT.wheat;

        /** How high up in the bed the crops lie, that far from under the spout (0 to 1). */
        function heapUp(count, far) {
            const part = Math.min(1, count / LOAD.most);
            return LOAD.floor + (LOAD.rim - LOAD.floor) * part + LOAD.heap * Math.sqrt(part) * (1 - far * far);
        }

        /** What's in the bed of a truck with its middle at x, y: every crop while there are few, and then the ones on top of the heap. */
        function drawLoad({ count, top }, x, y) {
            if (!count) return;
            const at = (col, row, up) => {
                const [right, down] = place(col, row);
                return [x + right, y + down - up];
            };
            const { side, back, front } = BED;
            const rim = [at(side, back, 31), at(side, front, 31), at(-side, front, 31)]; // the edge of the near sides, which hide what's low behind them
            ctx.save();
            ctx.beginPath();
            for (const [px, py] of [...rim, at(-side, front, 60), at(-side, back, 60), at(side, back, 60)]) ctx.lineTo(px, py);
            ctx.clip();
            if (count >= HEAP.length) {
                const up = heapUp(count, 1);
                p.shape(cropColours(top[0])[1], at(-side, back, up), at(side, back, up), at(side, front, up), at(-side, front, up));
            }
            for (const n of HEAP_ORDER) {
                if (!top[n]) continue;
                const [col, row, far] = HEAP[n];
                const [cropX, cropY] = at(col, row, heapUp(count, far) + 2);
                const [colour, dark] = cropColours(top[n]);
                p.blob(cropX, cropY + 0.8, 4.4, 3.7, dark);
                p.blob(cropX - 0.4, cropY, 3.6, 2.9, colour);
            }
            ctx.restore();
        }

        /** The trucks, with dust behind them while they drive, and over them the front of the loading station. It's all there once the Truck is bought. */
        function drawStation(s, now, still) {
            if (!R.has(s, 'truck')) return;
            const [stationX, stationY] = place(R.size(s)[0] + ROAD.aside, SILO_ROW);
            for (const truck of trucks.toReversed()) { // from the back to the front
                const [x, y] = truckPlace(s, truck);
                const isDriving = !still && truck.speed > 0;
                if (isDriving && !isPlain()) {
                    for (let n = 0; n < 6; n++) {
                        const part = (now / 700 + n / 6) % 1;
                        const [behindX, behindY] = place(n % 2 ? 0.3 : -0.3, -1.05 - part * 1.1);
                        ctx.globalAlpha = (1 - part) * truck.speed / TRUCK.speed;
                        p.blob(x + behindX, y + behindY - part * 9, 4 + part * 8, 3 + part * 5, COLOURS.dust);
                    }
                    ctx.globalAlpha = 1;
                }
                const bounce = isDriving ? Math.abs(Math.sin(now / 70)) * 1.2 * truck.speed / TRUCK.speed : 0;
                copyPicture(ctx, lens, pictureOf('truck', TRUCK_BOX, paintTruck), TRUCK_BOX, x, y - bounce);
                drawLoad(truck, x, y - bounce);
                if (isLoading(truck)) {
                    const land = heapUp(truck.count, 0) + 2;
                    for (const { id, born, aside } of falling) {
                        const part = Math.min(1, (now - born) / LOAD.fall);
                        const [colour, dark] = cropColours(id);
                        const [cropX, cropY] = [stationX + aside * (3 + part * 4), stationY - 50 + (50 - land) * part * part];
                        p.blob(cropX, cropY + 0.8, 4, 3.7, dark);
                        p.blob(cropX - 0.4, cropY, 3.2, 2.9, colour);
                    }
                }
                copyPicture(ctx, lens, pictureOf('cab', TRUCK_BOX, paintCab), TRUCK_BOX, x, y - bounce);
            }
            const isBusy = trucks.some(isLoading);
            copyPicture(ctx, lens, pictureOf(`station ${isBusy}`, STATION_BOX, (brush) => paintStation(brush, isBusy)), STATION_BOX, stationX, stationY);
        }

        /**
         * Whether a point in the world is on a block that stands on those columns and rows and is that high, as paintBlock() draws
         * it: some height on it has to be right over that point.
         */
        function isOnBlock([x, y], [left, right], [back, front], high) {
            const [col, row] = [y / TILE_H + x / TILE_W, y / TILE_H - x / TILE_W]; // of the point on the ground, and each TILE_H up is one more of both
            return Math.max(0, left - col, back - row) <= Math.min(high / TILE_H, right - col, front - row);
        }

        const buildingAt = (s, x, y) => buildingOver(s, toWorld(x, y)) ?? (owner.is === 'gone' && isOnHome(s, toWorld(x, y)) ? 'home' : null);

        /** Whether Niels' house is drawn over that point in the world: its walls, and its roof that gets narrower on its way up. */
        function isOnHome(s, point) {
            const [col, row] = [R.size(s)[0] + ROAD.aside + HOME.at[0], HOME.at[1]];
            const [wide, long] = HOME.half;
            return [0, 0.33, 0.67, 1].some((part) => isOnBlock(point, [col - wide, col + wide], [row - long * (1 - part), row + long * (1 - part)], HOME.high + HOME.roof * part));
        }

        /** The building that's drawn over that point in the world, or null. */
        function buildingOver(s, point) {
            const [cols, rows] = R.size(s);
            const around = (middle, by) => [middle - by, middle + by];
            const road = cols + ROAD.aside;
            if (R.has(s, 'truck')) {
                const { legs: [aside, along], deck, roof: top, lift, liftAt } = STATION;
                const isOnStation = isOnBlock(point, around(road, aside + 0.1), around(SILO_ROW, along + 0.1), deck + 7)
                    || isOnBlock(point, around(road, 0.34), around(SILO_ROW, 0.34), top) // the bin
                    || isOnBlock(point, around(road + liftAt, 0.19), around(SILO_ROW, 0.19), lift + 19);
                if (isOnStation) return 'station';
                if (trucks.some((truck) => isOnBlock(point, around(road, 0.33), around(truck.at, 1), 42))) return 'station';
            }
            const isOnSilo = silosOf(s).some(({ x, y, wide, high }) => {
                const [aside, up] = [(point[0] - x) / wide, y - point[1]];
                const size = wide / SILOS[0].wide;
                const round = Math.sqrt(1 - aside * aside); // NaN beside it, which is never on it. Its foot and its roof are round, as drawSilo() draws them
                return up >= -11 * size * round && up <= high + 17 * size * round;
            });
            if (isOnSilo) return 'silo';
            const { side, wide, long, high, roof, wing } = barnOf(s);
            const end = barnRow(s);
            // The roof gets narrower on its way up, in steps: a little up to the knee, and then the rest
            const roofWide = (up) => (up < BARN_ROOF.part ? 0.5 - (0.5 - BARN_ROOF.knee) * up / BARN_ROOF.part : BARN_ROOF.knee * (1 - up) / (1 - BARN_ROOF.part));
            if ([0, 0.33, BARN_ROOF.part, 0.83, 1].some((up) => isOnBlock(point, around(side - wide / 2, wide * roofWide(up)), [end - long, end], high + roof * up))) return 'barn';
            if (wing) {
                const [inner, outer] = wing.high;
                const edge = side - wide - wing.wide; // its roof gets higher towards the barn, in steps
                if ([0, 0.33, 0.67, 1].some((part) => isOnBlock(point, [edge + wing.wide * part, side - wide], [end - wing.behind - wing.long, end - wing.behind], outer + (inner - outer) * part))) return 'barn';
            }
            if (R.has(s, 'lab')) {
                const [labX, labY] = place(...LAB.at);
                const [aside, up] = [point[0] - labX, labY - point[1]];
                const { wide: half, high: top, tower } = LAB;
                const isOnHouse = Math.hypot(aside, (up - Math.min(top, Math.max(0, up))) * 2) <= half; // round, from the ground to its roof
                const isOnLab = isOnHouse || (Math.abs(aside - tower.at[0]) <= tower.wide + 3 && up >= top && up <= tower.high - tower.at[1] + tower.wide / 2);
                if (isOnLab) return 'lab';
            }
            const level = R.has(s, 'powerHouse');
            const [powerCol, powerRow] = powerSpot(s);
            if (level && [0, 0.5, 0.9].some((part) => isOnBlock(point, around(powerCol, powerWide(level)), around(powerRow, POWER_HOUSE.half[1] * (1 - part)), POWER_HOUSE.high + POWER_HOUSE.roof * part))) return 'powerHouse';
            const isOver = (id, across, along, high, ruinHigh) => { // ruinHigh: how high what's left of it is
                const [col, row] = MACHINES[id][0].at;
                return (R.has(s, id) > 0 || isRuin(s, id)) && isOnBlock(point, around(col, across), around(row, along), isRuin(s, id) ? ruinHigh : high);
            };
            if (isOver('kitchen', ...KITCHEN.half, KITCHEN.high + KITCHEN.roof * 0.6, 50)) return 'kitchen';
            if (isOver('press', 0.64, 0.7, 70, 58)) return 'press';
            if (isOver('mill', 0.36, 0.36, MILL.high + 16, 70)) return 'mill';
            return null;
        }

        // ----- The drone plan (the plan option): what the drones are told to do on each tile instead of what's there now. A
        // planned crop stands there ripe on a tile in its colour, and a planned fertilizer is a sack in its own. What the player
        // only put there by hand, which the drones do again without a plan, is faint. A no-work zone has red stripes, with a
        // dot in the colour of each kind of drone it's for, and none when it's for all of them

        const KINDS = Object.keys(CONFIG.drones).length;

        function drawZone(x, y) {
            const picture = pictureOf('zone', SOIL_BOX, (brush) => {
                const b = pen(brush);
                const corners = [[0, -TILE_H / 2 + 1], [TILE_W / 2 - 2, 0], [0, TILE_H / 2 - 1], [-TILE_W / 2 + 2, 0]];
                b.shape(COLOURS.zoneFill, ...corners);
                brush.save();
                brush.clip(); // to the shape it just filled
                for (let at = -TILE_W; at <= TILE_W; at += 18) b.line(COLOURS.zone, 4, [at - TILE_H / 2, TILE_H / 2], [at + TILE_H / 2, -TILE_H / 2]);
                brush.restore();
                b.line(COLOURS.zone, 2.5, ...corners, corners[0]);
            });
            copyPicture(ctx, lens, picture, SOIL_BOX, x, y);
        }

        /** The dots of the drones a zone is for, three in a row, at the front of the tile. */
        function drawZoneDots(avoid, x, y) {
            const size = Math.max(5, 3.4 / camera.scale); // so they can be told apart on a big farm on a phone
            const rows = Math.ceil(avoid.length / 3);
            avoid.forEach((kind, n) => {
                const row = Math.floor(n / 3);
                const across = Math.min(3, avoid.length - row * 3);
                const at = [x + (n % 3 - (across - 1) / 2) * size * 2.3, y + 8 + (row - (rows - 1) / 2) * size * 2];
                p.blob(...at, size, size, COLOURS.android);
                p.blob(...at, size * 0.7, size * 0.7, (DRONE[kind] ?? DRONE.drone)[0]);
            });
        }

        /** A small sack of that fertilizer, at the tile's right corner. */
        function drawSack(id, x, y) {
            const size = Math.max(1, 0.62 / camera.scale);
            const [left, top] = [x + 27 - 7 * size, y - 10 * size];
            p.box(COLOURS.visor, left - 1.5 * size, top - 1.5 * size, 17 * size, 19 * size, 4 * size);
            p.box(FERTILISER[id] ?? COLOURS.metal, left, top, 14 * size, 16 * size, 3 * size);
            p.line(COLOURS.visor, 1.8 * size, [left + 1.5 * size, top + 4 * size], [left + 12.5 * size, top + 4 * size]);
        }

        /** The crop that seed grows into: a strain's from the DNA Lab, or its own id. undefined without one. */
        const plainCrop = (s, id) => R.seedOf(s, id)?.crop;

        function drawPlan(s, { area, what, value }, hover, now, still) {
            const inArea = new Set(area); // a plan can be the whole farm, 3,600 tiles
            const tiles = s.tiles.map((tile, i) => {
                if (tile?.vine) { // its plan, and what's under the vine
                    const { planCrop, planFed, avoid } = tile;
                    tile = { ...tile.vine.under, planCrop, planFed, avoid };
                }
                return tile && inArea.has(i) ? { ...tile, [what]: value } : tile;
            });
            const each = (paint) => tiles.forEach((tile, i) => { if (tile && isSeen(...placeOf(i))) paint(tile, ...placeOf(i), i); });
            const faintly = (isFaint, paint) => {
                ctx.globalAlpha = isFaint ? 0.4 : 1;
                paint();
                ctx.globalAlpha = 1;
            };
            each((tile, x, y) => {
                const { planCrop, avoid } = tile;
                fillDiamond(x, y, 0.97, COLOURS.plan);
                if (R.isTaken(tile)) return;
                if (planCrop) fillDiamond(x, y, 0.97, FRUIT[plainCrop(s, planCrop)][0], 0.4);
                if (avoid.length) drawZone(x, y);
            });
            if (area.length) {
                const [cols, rows] = [area.map((i) => i % STRIDE), area.map((i) => Math.floor(i / STRIDE))];
                const [left, right, top, bottom] = [Math.min(...cols) - 0.5, Math.max(...cols) + 0.5, Math.min(...rows) - 0.5, Math.max(...rows) + 0.5];
                const corners = [corner(left, top), corner(right, top), corner(right, bottom), corner(left, bottom)];
                p.shape(COLOURS.area, ...corners);
                p.line(COLOURS.outline, Math.max(3, 2 / camera.scale), ...corners, corners[0]);
            } else if (hover !== -1) {
                diamond(...placeOf(hover), 0.96);
                ctx.strokeStyle = COLOURS.outline;
                ctx.lineWidth = Math.max(3, 2 / camera.scale);
                ctx.stroke();
            }
            each((tile, x, y, i) => { // row by row is also from the back to the front
                const crop = plainCrop(s, R.cropFor(tile));
                if (tile.sprinkler) {
                    drawSprinkler(x, y, now, still);
                } else if (tile.giantSprinkler) {
                    if (tile.giantSprinkler === 2) drawGiantSprinkler(x - TILE_W / 2, y, now, still); // as in draw(), without the water
                } else if (tile.turbine) {
                    if (tile.turbine === 2) drawTurbine(x - TILE_W / 2, y);
                } else if (tile.panel) {
                    drawPanel(x, y, now, true);
                } else if (tile.scarecrow) {
                    drawScarecrow(x, y, now, still);
                } else if (crop) {
                    const picture = pictureOf(`${crop} ${STAGES} false ${i % 2}`, BOX, (brush) => paintCrop(brush, crop, STAGES, false, i % 2)); // as in drawCrop(), and a strain as the plain crop
                    faintly(!tile.planCrop, () => copyPicture(ctx, lens, picture, BOX, x, y));
                }
            });
            each((tile, x, y) => {
                const id = R.fertiliserFor(tile);
                if (R.isTaken(tile)) return;
                if (id) faintly(!tile.planFed, () => drawSack(id, x, y));
                if (tile.avoid.length < KINDS) drawZoneDots(tile.avoid, x, y);
            });
            drawHousesAbove(); // so it can be seen where what only grows in one can be planned
        }

        /** An arrow over the tile to tap next. */
        function drawArrow(s, tile, now, still) {
            const [x, tileY] = placeOf(tile);
            const isTall = s.tiles[tile]?.crop || (s.tiles[tile] && R.isTaken(s.tiles[tile]));
            const size = Math.max(1, 0.9 / camera.scale);
            const isUnderAndroid = Math.hypot(android.x - x, (android.y - tileY) * 2) < TILE_W * 0.4;
            const y = tileY - (isUnderAndroid ? 74 : isTall ? 40 : 16) - (still ? 4 : 4 + 5 * Math.sin(now / 200)) * size;
            ctx.lineJoin = 'round';
            const points = [[0, 0], [-11, -13], [-4.5, -13], [-4.5, -27], [4.5, -27], [4.5, -13], [11, -13]].map(([dx, dy]) => [x + dx * size, y + dy * size]);
            p.line(COLOURS.arrowEdge, 4 * size, ...points, points[0]);
            p.shape(COLOURS.arrow, ...points);
        }

        // ----- What can be heard. What's in the picture is heard as well as it's big there, and what's outside it less and less until EARSHOT from its edge

        const EARSHOT = 260; // CSS pixels

        function heardAt(x, y) {
            const [left, top] = [(x - camera.x) * camera.scale + middle[0], (y - camera.y) * camera.scale + middle[1]];
            const [across, down] = [Math.max(open.left - left, 0, left - open.left - open.width), Math.max(open.top - top, 0, top - open.top - open.height)];
            const near = Math.max(0, 1 - Math.hypot(across, down) / EARSHOT) * Math.min(1, 0.2 + 0.8 * camera.scale);
            return { near, aside: Math.max(-1, Math.min(1, (left - middle[0]) / (open.width / 2 || 1))) };
        }

        const earshot = (tile) => heardAt(...placeOf(tile));

        /** The drones together: one that flies is heard best, one at work a bit less and one that only waits in the air hardly. Many of them aren't many times as loud. */
        function hum(s, now) {
            const add = (all, [x, y], loud) => {
                const { near, aside } = heardAt(x, y);
                all.near += near * loud;
                all.aside += near * loud * aside;
            };
            const [drones, going] = [{ near: 0, aside: 0 }, { near: 0, aside: 0 }];
            s.drones.forEach(({ no, goal, there, plug }, n) => {
                const one = fleet?.[n];
                if (one?.no !== no || one.inside || one.landed) return;
                const isFlying = plug === -1 ? goal !== -1 && now < there : !one.back;
                add(drones, [one.x, one.y], isFlying ? 1 : goal !== -1 ? 0.5 : 0.12);
            });
            for (const truck of trucks) if (truck.speed > 0) add(going, truckPlace(s, truck), 0.3 + 0.7 * Math.min(1, truck.speed / TRUCK.speed));
            const all = ({ near, aside }, most) => ({ near: 1 - Math.exp(-near / most), aside: near ? aside / near : 0 });
            return { drones: all(drones, 3), trucks: all(going, 1) };
        }

        // ----- Day and night. It gets dark from DUSK[0] ms before sunset until DUSK[1] ms after it, with an orange light in
        // between, and light again the same way around sunrise. The dark is over the farm, but under the arrow and the texts.
        // It's drawn on a small canvas of its own (shade), one pixel for SHADE_SIZE CSS pixels each way, with a hole for each
        // lamp, and then stretched over the picture: soft edges are free that way, and it costs a slow PC no more than a tint.
        // With the plain meadow (maxPerformance) it's only the tint. The drone plan has no night, as it isn't the farm itself

        const DUSK = [1800000, 2700000];
        const SHADE_SIZE = 6;
        const LAMP_SIZE = 64; // pixels across the picture every lamp's light is stretched from
        const shade = document.createElement('canvas');
        const dark = shade.getContext('2d');
        let lampLight = null; // that picture, made the first time it's needed
        let flyLight = null; // the same in a firefly's colour,
        let moonLight = null; // and in the Moonmelon's

        /** How far into the day it is: the ms since sunrise or until sunset, whichever is less, and below 0 at night. */
        function sunUp(now) {
            const [rise, set] = R.sunTimes(now);
            return Math.min(now - rise, set - now);
        }

        /** How dark it is, from 0 in the day to 1 at night. */
        function darkness(now) {
            const part = Math.min(1, Math.max(0, (DUSK[0] - sunUp(now)) / (DUSK[0] + DUSK[1])));
            return part * part * (3 - 2 * part);
        }

        /** A round soft light in that colour (red, green and blue). */
        function makeLamp(colour = '255, 196, 107') {
            const picture = document.createElement('canvas');
            picture.width = picture.height = LAMP_SIZE;
            const brush = picture.getContext('2d');
            const half = LAMP_SIZE / 2;
            const light = brush.createRadialGradient(half, half, 0, half, half, half);
            [[0, 1], [0.35, 0.72], [0.7, 0.2], [1, 0]].forEach(([at, alpha]) => light.addColorStop(at, `rgba(${colour}, ${alpha})`));
            brush.fillStyle = light;
            brush.fillRect(0, 0, LAMP_SIZE, LAMP_SIZE);
            return picture;
        }

        /** The android's own light, as in lampsOf(), or undefined when the player has turned it off. */
        const ownLamp = (s) => (R.wears(s, 'light') ? [android.x, android.y - 20, 170, 0.8] : undefined);

        /** What gives light in the dark: [x, y, how far it reaches, how bright from 0 to 1], in the world. */
        function lampsOf(s) {
            const [cols, rows] = R.size(s);
            const lamps = [ownLamp(s)].filter(Boolean);
            if (owner.is !== 'gone') lamps.push([owner.x, owner.y - 24, 150, 0.8]); // his lantern
            if (moleShown.tile !== -1) lamps.push([...placeOf(moleShown.tile), 70, 0.7]);
            const stage = homeStage(s);
            const [homeX, homeY] = homePlace(cols);
            for (const one of hasHome ? HOME_WINDOWS : []) { // Niels' windows: a candle behind the broken one until there's glass in them
                if (stage < 3 && one !== HOME_WINDOWS[0]) continue;
                const [[x, y]] = homeWindow(one);
                lamps.push([homeX + x + 8, homeY + y - 6, stage < 3 ? 62 : 80, stage < 3 ? 0.5 : 0.8]);
            }
            const { side, wide, long, high } = barnOf(s);
            const [doorX, doorY] = place(side - wide / 2, barnRow(s));
            const [wallX, wallY] = place(side, barnRow(s) - long / 2);
            lamps.push([doorX, doorY - high * 0.4, 70 + high, 0.7]);
            if (barnStage(s) >= 2) lamps.push([wallX, wallY - high * 0.55, 50 + high, 0.7]); // its window, once it isn't boarded up
            if (R.has(s, 'lab')) {
                const [x, y] = place(...LAB.at);
                lamps.push([x + 12, y - 8, 125, 0.8], [x + LAB.tower.at[0], y - (LAB.tower.glass[0] + LAB.tower.glass[1]) / 2, 80, 0.8]);
            }
            for (const [id, [{ at }]] of Object.entries(MACHINES)) {
                if (!R.has(s, id)) continue;
                const [x, y] = place(...at);
                const bright = isMaking(s, id) ? 0.85 : 0.4;
                if (id === 'kitchen') for (const one of KITCHEN_WINDOWS) lamps.push([x + kitchenWindow(one)[0][0], y + kitchenWindow(one)[0][1] - 8, 62, bright]);
                else lamps.push([x + 8, y - 26, id === 'mill' ? 95 : 90, bright]);
            }
            if (R.has(s, 'powerHouse')) {
                const level = R.has(s, 'powerHouse');
                const [x, y] = place(...powerSpot(s));
                const [doorX, doorY] = beside(powerWide(level) - 0.3, POWER_HOUSE.half[1], 22);
                const [glassX, glassY] = beside(-powerWide(level) + 0.3, POWER_HOUSE.half[1], 24);
                lamps.push([x + doorX, y + doorY, 90, 0.75], [x + glassX, y + glassY, 80, s.power.stored > 0 ? 0.75 : 0.35]);
            }
            for (const { col, row, lit, look } of housesHere) {
                if (!lit) continue;
                if (look) {
                    for (const [c, r] of look.lamps) {
                        const [x, y] = place(col + c, row + r);
                        lamps.push([x, y - 22, 215, 0.8]);
                    }
                    continue;
                }
                const middleAt = (c, r) => place(col + (SIZE - 1) / 2 + c, row + (SIZE - 1) / 2 + r);
                for (const [c, r] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) {
                    const [x, y] = middleAt(c * SIZE / 4, r * SIZE / 4);
                    lamps.push([x, y - 22, 175, 0.8]);
                }
            }
            for (const [col, row] of lampPosts(s)) lamps.push([...corner(col, row, LAMP_UP - 14), 105, 0.72]);
            for (const [x, y] of chargerPlaces(s)) lamps.push([x + 13, y - 22, 66, 0.6]);
            if (R.has(s, 'truck')) {
                const [x, y] = place(cols + ROAD.aside, SILO_ROW);
                lamps.push([x, y - STATION.deck * 0.6, 130, 0.75]);
                for (const truck of trucks) {
                    const [truckX, truckY] = place(cols + ROAD.aside, truck.at + 1.3); // on the road in front of it
                    lamps.push([truckX, truckY, 85, 0.7]);
                }
            }
            for (const r of R.vineHeads(s)) {
                const isHeart = s.tiles[r].vine.kind === 'heart';
                const [x, y] = placeOf(r);
                lamps.push([x, y + (isHeart ? -70 : -25), isHeart ? 260 : 95, 0.75]);
            }
            return lamps.filter(([x, y, far]) => x + far > sight[0] && x - far < sight[2] && y + far > sight[1] && y - far < sight[3]);
        }

        function drawNight(s, now, ratio) {
            const how = darkness(now);
            if (!how) return;
            const { width, height } = view;
            ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
            if (isPlain()) { // only the android's own light, as covering the whole picture with the shade is slow without a graphics card
                const lamp = ownLamp(s);
                ctx.globalAlpha = how;
                ctx.fillStyle = COLOURS.night;
                ctx.beginPath();
                ctx.rect(0, 0, width, height);
                if (lamp) {
                    const from = centred();
                    const cells = Math.ceil(lamp[2] * camera.scale / SHADE_SIZE) + 1; // from its middle to the edge of its square, which is all dark
                    const long = 2 * cells * SHADE_SIZE;
                    const [x, y] = [(lamp[0] - from.x) * camera.scale + width / 2, (lamp[1] - from.y) * camera.scale + height / 2].map((middle) => Math.round((middle - long / 2) * ratio) / ratio); // on whole pixels, so there's no line around it
                    const side = Math.round(long * ratio) / ratio;
                    ctx.rect(x, y, side, side);
                    ctx.fill('evenodd');
                    Object.assign(shade, { width: 2 * cells, height: 2 * cells });
                    dark.fillStyle = COLOURS.night;
                    dark.fillRect(0, 0, shade.width, shade.height);
                    lampLight ??= makeLamp();
                    for (const [way, strength] of [['destination-out', 1], ['source-over', 0.2]]) { // as below
                        dark.globalCompositeOperation = way;
                        dark.globalAlpha = lamp[3] * strength;
                        dark.drawImage(lampLight, 1, 1, 2 * cells - 2, 2 * cells - 2);
                    }
                    ctx.drawImage(shade, x, y, side, side);
                } else ctx.fill();
            } else {
                Object.assign(shade, { width: Math.ceil(width / SHADE_SIZE), height: Math.ceil(height / SHADE_SIZE) }); // which also clears it
                dark.globalAlpha = how;
                dark.fillStyle = COLOURS.night;
                dark.fillRect(0, 0, shade.width, shade.height);
                lampLight ??= makeLamp();
                const from = centred();
                const onShade = (x, y) => [((x - from.x) * camera.scale + width / 2) / SHADE_SIZE, ((y - from.y) * camera.scale + height / 2) / SHADE_SIZE];
                const lamps = lampsOf(s).map(([x, y, far, bright]) => {
                    const size = far * camera.scale / SHADE_SIZE;
                    const [left, top] = onShade(x, y).map((middle) => middle - size);
                    return [left, top, size * 2, bright];
                });
                for (const [way, strength] of [['destination-out', 1], ['source-over', 0.2 * how]]) { // the holes, and then a warm light in them
                    dark.globalCompositeOperation = way;
                    for (const [x, y, size, bright] of lamps) {
                        dark.globalAlpha = bright * strength;
                        dark.drawImage(lampLight, x, y, size, size);
                    }
                }
                if (glows.length) { // on the shade too, as a field of Moonmelons has hundreds of them
                    moonLight ??= makeLamp('150, 200, 255');
                    dark.globalAlpha = 0.2 * how;
                    for (const [x, y, far] of glows) {
                        const [middleX, middleY] = onShade(x, y);
                        const size = far * camera.scale / SHADE_SIZE;
                        dark.drawImage(moonLight, middleX - size, middleY - size * 0.8, size * 2, size * 1.6);
                    }
                }
                // The moon's light goes over that, and the low sun's under it. That's most when it's on the edge of the sky. Clouds take half of it, and rain all of it
                const kind = R.weatherFor(s, now);
                if (kind === 'clearNight') {
                    dark.globalAlpha = how;
                    dark.drawImage(skyLight(kind), 0, 0);
                }
                const low = Math.max(0, 1 - Math.abs(sunUp(now)) / DUSK[0]) * ({ rain: 0, clear: 0.5, cloudyNight: 0.5 }[kind] ?? 1);
                if (low) {
                    dark.globalCompositeOperation = 'destination-over';
                    dark.globalAlpha = low;
                    dark.fillStyle = COLOURS.dusk;
                    dark.fillRect(0, 0, shade.width, shade.height);
                }
                ctx.globalAlpha = 1;
                ctx.drawImage(shade, 0, 0, shade.width * SHADE_SIZE, shade.height * SHADE_SIZE);
            }
            ctx.globalAlpha = 1;
            lookThrough(ctx, lens);
        }

        // ----- The weather, drawn on the screen over everything else. Rain is RAIN_DENSITY streaks to each CSS pixel, each
        // falling RAIN_FALL CSS pixels a ms (faster or slower by up to a third), and standing still with still. With the
        // plain meadow (draw()'s plain) there's only the tint. The sun's light goes out on its way down, the moon's comes when it's dark.
        // Light that fades across the whole picture is slow to work out for every pixel without a graphics card, so it's drawn once on a small
        // canvas, like the shade (see "Day and night"), and stretched. The moon's is drawn on the shade itself, so the night is still one picture

        const RAIN_DENSITY = 1 / 4500;
        const RAIN_FALL = 0.9;
        const RAIN_LENGTH = 14;

        const sky = document.createElement('canvas');
        let skyKey = ''; // the weather and the size it was drawn for

        /** The light in the sky in that weather (sun, drought or clearNight) at its brightest, one pixel for SHADE_SIZE CSS pixels each way. */
        function skyLight(kind) {
            const { width, height } = view;
            const key = `${kind} ${width} ${height}`;
            if (skyKey === key) return sky;
            skyKey = key;
            Object.assign(sky, { width: Math.ceil(width / SHADE_SIZE), height: Math.ceil(height / SHADE_SIZE) }); // which also clears it
            const brush = sky.getContext('2d');
            brush.scale(1 / SHADE_SIZE, 1 / SHADE_SIZE);
            const [tint, glow, x] = { sun: [COLOURS.sunTint, COLOURS.sunGlow, 0], drought: [COLOURS.droughtTint, COLOURS.droughtGlow, width / 2], clearNight: [null, COLOURS.moonGlow, 0] }[kind];
            const light = brush.createRadialGradient(x, 0, 0, x, 0, Math.hypot(width, height) * 0.7);
            light.addColorStop(0, glow);
            light.addColorStop(1, COLOURS.glowEnd);
            for (const colour of [tint, light].filter(Boolean)) {
                brush.fillStyle = colour;
                brush.fillRect(0, 0, width + SHADE_SIZE, height + SHADE_SIZE);
            }
            return sky;
        }

        function drawWeather(s, now, still, ratio) {
            const kind = R.weatherFor(s, now);
            if (kind === 'clear' || kind === 'cloudyNight' || kind === 'clearNight') return; // the moon is in drawNight()
            const how = darkness(now);
            ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
            const { width, height } = view;
            const tint = (colour) => {
                ctx.fillStyle = colour;
                ctx.fillRect(0, 0, width, height);
            };
            if (kind !== 'rain') {
                ctx.globalAlpha = Math.min(1, Math.max(0, sunUp(now) / DUSK[0]));
                if (isPlain()) tint(kind === 'sun' ? COLOURS.sunTint : COLOURS.droughtTint);
                else ctx.drawImage(skyLight(kind), 0, 0, sky.width * SHADE_SIZE, sky.height * SHADE_SIZE);
                ctx.globalAlpha = 1;
                return;
            }
            ctx.globalAlpha = 1 - how * 0.7; // it's dark already
            tint(COLOURS.rainTint);
            ctx.globalAlpha = 1;
            if (isPlain()) return;
            const time = still ? 0 : now;
            ctx.strokeStyle = COLOURS.rain;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            const count = Math.round(width * height * RAIN_DENSITY);
            for (let n = 0; n < count; n++) {
                const luck = R.random(1, n, 1); // where it falls, the same each frame
                const speed = RAIN_FALL * (0.67 + 0.67 * R.random(1, n, 2));
                const y = (luck * 7919 * RAIN_LENGTH + time * speed) % (height + RAIN_LENGTH) - RAIN_LENGTH;
                const x = R.random(1, n, 3) * (width + height * 0.2) - y * 0.2; // slanting a bit, as with a little wind
                ctx.moveTo(x, y);
                ctx.lineTo(x - RAIN_LENGTH * 0.2, y + RAIN_LENGTH);
            }
            ctx.stroke();
        }

        /** The frame while the player marks tiles: the corners of a camera picture, around the part with no buttons over it, and the cross that the keys work under. */
        function drawFrame(ratio) {
            ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
            const { left, top, width, height } = open;
            const [gap, long] = [14, 22];
            for (const [x, aside] of [[left + gap, 1], [left + width - gap, -1]]) {
                for (const [y, down] of [[top + gap, 1], [top + height - gap, -1]]) p.line(COLOURS.frame, 2.5, [x + aside * long, y], [x, y], [x, y + down * long]);
            }
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                p.line(COLOURS.frame, 1.5, [middle[0] + dx * 5, middle[1] + dy * 5], [middle[0] + dx * 11, middle[1] + dy * 11]);
            }
        }

        function draw(s, now, { hover = -1, area = [], square = -1, house = null, point = -1, tool = 'hand', still = false, bars = true, plan = null, draft = false, covered = false, talks = false, ratio = hbHubEffects.canvasRatio(), plain = hbHubEffects.level === 'maxPerformance' } = {}) {
            isPlainNow = plain;
            isMarking = plan !== null || draft;
            const width = Math.round(view.width * ratio);
            const height = Math.round(view.height * ratio);
            if (!width || !height) return;
            if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
            measure(s);
            walk(now);
            moveOwner(s, now, still);
            glide(now, still);
            const weather = R.weatherFor(s, now);
            isRaining = weather === 'rain';
            isSunny = weather === 'sun' || weather === 'drought';
            if (isRaining) rained += now - drawn;
            const since = now - drawn;
            drawn = now;
            if (camera.scale !== zoomed.scale) zoomed = { scale: camera.scale, at: now };
            const isSettled = still || now - zoomed.at > SETTLE_MS;

            lens = lensOf(centred(), ratio, canvas);
            if (zoomed.at !== now) lens = wholeLens(lens); // not in the middle of a zoom, which would shake
            if (isSettled || !pictureScale) pictureScale = lens[0];
            redraws = isFar() ? 4 * REDRAWS : REDRAWS; // they're small then, and there are many
            isBlurry = false;
            drawGround(s, now, ratio, isSettled, since);
            copyGround();
            lookThrough(ctx, lens);
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            sight = [...toWorld(0, 0), ...toWorld(view.width, view.height)]; // so a big farm only draws what's in the picture

            const [cols, rows] = R.size(s);
            flyDrones(s, now, still);
            titans = new Set();
            drawSiloLevels(s);
            drawMachines(s, now, still);
            drawCharge(s, now);
            if (plan) drawDocks(s, now, still, true);
            turnBlades(s, now, still);
            lookAtHouses(s, hover, now, still, house?.moves);
            glassAt = now;
            driveTrucks(s, now, still, covered);
            if (plan) { // without the drones and the android, as they'd be in the way
                drawStation(s, now, still);
                drawHomeLife(s, now, still);
                bits = [];
                drawPlan(s, plan, hover, now, still);
                drawFrame(ratio);
                return;
            }
            watchVines(s, now, still);
            drawFootprints(s, now);
            drawWatcher(s, now, still);
            embers = [];
            let bare = s; // the farm as it is under the vines
            if (vines.size > 0) {
                bare = { ...s, tiles: [...s.tiles] };
                for (const i of vines.keys()) bare.tiles[i] = s.tiles[i].vine.under;
            }
            /** The fertilizer on tile i, or what's left of Purge Powder in its soil: a few yellow grains, until the next harvest. drawDying() has its own while it works. */
            const drawSoiled = (i, tile) => {
                if (tile?.residue && !R.isTaken(tile) && !R.isDying(tile, whenOn(i, now)) && isSeen(...placeOf(i))) drawFertiliser(CONFIG.purge, ...placeOf(i), true);
                if (tile?.fed && isSeen(...placeOf(i))) drawFertiliser(tile.fed, ...placeOf(i));
            };
            const hasField = isFar() && !heartFall; // the tiles are drawn as in "Far out". Not while the heart falls: that's all over the farm
            drawUntilled(now, still || hasField);
            clearPulled(now);
            if (!hasField) bare.tiles.forEach((tile, i) => drawSoiled(i, tile));
            if (!guest) s.tiles.forEach((tile, i) => { if (tile && !draft && canReach(i)) fillDiamond(...placeOf(i), 0.94, COLOURS.reach); });
            for (const tile of area) if (tile !== hover) fillDiamond(...placeOf(tile), 0.94, COLOURS.area);
            if (hover !== -1) {
                if (area.includes(hover)) fillDiamond(...placeOf(hover), 0.94, COLOURS.area);
                if (square === -1) diamond(...placeOf(hover), 0.96);
                else diamond(...place(square % STRIDE + 0.5, Math.floor(square / STRIDE) + 0.5), 1.96);
                const isNear = draft || canReach(hover);
                ctx.strokeStyle = isNear ? COLOURS.outline : COLOURS.tooFar;
                ctx.lineWidth = Math.max(isNear ? 3 : 2, 2 / camera.scale);
                if (!isNear) ctx.setLineDash([7, 7]);
                ctx.stroke();
                ctx.setLineDash([]);
            }
            drawDroneShadows(now, still);
            drawDocks(s, now, still); // over the shadows, as a drone in line hangs over the cabinets

            // What stands on the soil, from the back to the front, with the android in between
            const how = { still, bars, tool, giants: R.giants(s), giantParts: {} }; // giantParts: giantPart() for each giant, by its top left tile
            const howUnder = { ...how, still: true, bars: false }; // for what's under a vine
            giantsSeen = how.giants;
            const crow = watchCrows(s, now, still);
            const mole = watchMoles(s, now);
            glows = [];
            const roofs = new Map(); // the tiles in a greenhouse that's drawn as one: [the house, column, row in it]
            byBricks = new Map();
            for (const one of housesHere) {
                if (one.look) {
                    for (const { c, r, walls } of one.look.inOrder) {
                        roofs.set(one.at + r * STRIDE + c, [one, c, r]);
                        if (walls[1] || walls[2]) byBricks.set(one.at + r * STRIDE + c, [!!walls[1], !!walls[2]]);
                    }
                    continue;
                }
                for (let n = 0; n < SIZE * SIZE; n++) {
                    const [c, r] = [n % SIZE, Math.floor(n / SIZE)];
                    roofs.set(one.at + r * STRIDE + c, [one, c, r]);
                    if (c === SIZE - 1 || r === SIZE - 1) byBricks.set(one.at + r * STRIDE + c, [c === SIZE - 1, r === SIZE - 1]);
                }
            }
            /** What's over and in front of tile i in its greenhouse. */
            const drawOver = (i) => {
                const [one, c, r] = roofs.get(i);
                const [x, y] = placeOf(i);
                if (bare.tiles[i].tilled && !vines.has(i)) drawDrips(one, c, r, i, x, y, now, still);
                drawHouseFront(one, c, r, x, y);
                if (one.look) drawShapeTrickles(one, one.look.tileAt(c, r), x, y, now, still);
                else if (c === SIZE - 1 && r === SIZE - 1) drawTrickles(one, now, still);
            };
            const walkers = [[android.y, () => drawAndroid(s, now, how)]]; // the android, and Niels when he's there, by how far down they stand
            const isPastRoad = spotOf(owner)[0] > cols + ROAD.aside; // in front of the trucks
            if (owner.is !== 'gone' && !isPastRoad) walkers.push([owner.y, () => drawOwner(now, still)]);
            walkers.sort(([one], [other]) => one - other);
            const busy = new Set([crow?.tile, crowWaits?.tile, mole?.tile, ...molesGone.map(({ tile }) => tile), s.golden?.tile]);
            /** Far out: whether all that's drawn on tile i is small pictures and a bar (see goFlat()): a crop that's fine, or nothing, on a tile where nothing else goes on. */
            const isOnlyPictures = (i, { crop, dna, spreads, sick }) => isFar() && !sick && !spreads && !dna?.titan && how.giants[i] === -1 && !busy.has(i) && !byBricks.has(i) && !vines.has(i) && !withering.has(i)
                && !heartFall && (crop !== null || !R.isTaken(bare.tiles[i])) && !R.isDying(bare.tiles[i], whenOn(i, now));
            /**
             * What stands on the tiles from one row across the farm to another, from the back to the front, with the walkers in between, which are taken out of
             * the list. later: the vines on a ripe giant pumpkin or behind a giant sprinkler, by the tile they're drawn after. turning: gets what turns, with its place (see
             * startField()). isField: it's for the field's picture, so without what's drawn on top of that or in its holes.
             */
            const drawTiles = (walkers, { from = 0, to = cols + rows - 2, later = new Map(), turning = [], isField = false } = {}) => {
                let waits = -1; // the left tile of a ripe giant pumpkin, while its drawOver() waits for the giant
                const drawAllSoiled = () => {
                    goFlat();
                    for (let depth = from; depth <= to; depth++) for (let col = Math.max(0, depth - rows + 1); col <= Math.min(cols - 1, depth); col++) drawSoiled((depth - col) * STRIDE + col, bare.tiles[(depth - col) * STRIDE + col]);
                    leaveFlat();
                };
                if (hasField && !isField) drawAllSoiled();
                for (let depth = from; depth <= to; depth++) {
                    if (walkers.length && walkers[0][0] < depth * TILE_H / 2) leaveFlat();
                    while (walkers.length && walkers[0][0] < depth * TILE_H / 2) walkers.shift()[1]();
                    for (let col = Math.max(0, depth - rows + 1); col <= Math.min(cols - 1, depth); col++) {
                        const i = (depth - col) * STRIDE + col;
                        const [x, y] = place(col, depth - col);
                        const tile = bare.tiles[i];
                        const vine = vines.get(i);
                        const isGiant = tile.giantSprinkler === 2;
                        const isTurbine = tile.turbine === 2;
                        const roof = roofs.get(i);
                        if (tile.dna?.titan && !vine) titans.add(i);
                        const heart = vine?.kind === 'heart' ? vine.root : heartFall ? heartFall.tile : -1;
                        const isHeart = heart !== -1 && i === heart + STRIDE + 1; // the last of its four tiles
                        if (!isSeen(x, y) && !((isGiant || isHeart || isTurbine) && (!isFar() || isBigSeen(x, y)))) continue; // the giant sprinkler's water can be in the picture when it isn't itself, and the heart is tall
                        const at = whenOn(i, now);
                        const look = vine ? howUnder : how;
                        if (isOnlyPictures(i, tile) && !later.has(i)) goFlat();
                        else leaveFlat();
                        if (roof) drawHouseBack(...roof, x, y);
                        if (turned.has(i) && !isField) drawTurned(i, x, y, now);
                        if (tile.sprinkler) {
                            drawSprinkler(x, y, at, look.still, !isField || Boolean(vine));
                            if (!vine) turning.push([SPRINKLER, x, y, i]);
                        } else if (isGiant) { // from its top right tile, which is as far back as its middle
                            const isTangled = R.isTangled(s, i);
                            drawGiantSprinkler(x - TILE_W / 2, y, now, still || isTangled, !isField || isTangled);
                            if (!isTangled) turning.push([RIG, x - TILE_W / 2, y, i]);
                        }
                        else if (tile.scarecrow) drawScarecrow(x, y, at, look.still);
                        else if (tile.panel) drawPanel(x, y, at, look.still);
                        else if (isTurbine) {
                            drawTurbine(x - TILE_W / 2, y, !isField);
                            turning.push([TURBINE, x - TILE_W / 2, y, i]);
                        }
                        else if (tile.sick) drawBehindBricks(i, x, y, () => drawSick(bare, i, x, y, at, look));
                        else if (R.isDying(tile, at)) drawBehindBricks(i, x, y, () => drawDying(bare, i, x, y, at, look));
                        else if (R.isDead(tile)) drawBehindBricks(i, x, y, () => drawWilted(bare, i, x, y));
                        else if (tile.crop !== null) drawBehindBricks(i, x, y, () => drawCrop(bare, i, x, y, at, look));
                        if (waits !== -1) {
                            drawOver(waits);
                            waits = -1;
                        }
                        const giant = how.giants[i];
                        if (vine) {
                            const last = tile.giantSprinkler === 1 ? i + 1 // over its tank, which would hide it
                                : giant === -1 || !(how.giantParts[giant] >= 1) ? i : giant + 2 * STRIDE + 2;
                            if (last === i) drawVine(s, i, x, y, now, how);
                            else later.set(last, [...later.get(last) ?? [], i]);
                        }
                        for (const n of later.get(i) ?? []) drawVine(s, n, ...placeOf(n), now, how);
                        later.delete(i);
                        if (withering.has(i)) drawWithering(i, x, y, now);
                        if (cuts.has(i) && !still && !isField) drawCut(cuts.get(i), x, y, now);
                        if (isHeart) {
                            const spot = [x, y - TILE_H / 2]; // the middle of the four
                            if (vine) drawHeart(s, heart, ...spot, now, still);
                            else drawFalling(...spot, now);
                        }
                        if (!isField) {
                            if (crow?.tile === i) drawSittingCrow(crow, now, still);
                            if (crowWaits?.tile === i) drawCrow(...crowSpot(i), now, still);
                            drawMoles(mole, i, now, still);
                        }
                        if (!roof) continue;
                        // A giant pumpkin is drawn on its middle tile, which is the next one after its left tile, and would cover the bricks and glass there
                        if (giant !== -1 && i === giant + 2 * STRIDE && how.giantParts[giant] >= 1 && isSeen(x + TILE_W, y)) waits = i;
                        else drawOver(i);
                    }
                }
                leaveFlat();
                if (to === cols + rows - 2) for (const tiles of later.values()) for (const n of tiles) drawVine(s, n, ...placeOf(n), now, how); // its last tile is outside the picture
                if (!isField) return;
                ctx.globalCompositeOperation = 'destination-over'; // under all that stands there, also on the rows that were drawn before
                drawAllSoiled();
                ctx.globalCompositeOperation = 'source-over';
            };
            const near = new Set(s.drones.map(({ tile }) => tile)); // where a tile can change
            const [col, row] = spotOf(android).map(Math.round);
            for (let n = 0; n < 49; n++) near.add(R.beside(s, row * STRIDE + col, n % 7 - 3, Math.floor(n / 7) - 3));
            near.delete(-1);
            watchTiles(s, near, drawTiles);
            if (!guest?.robot && !heartFall) drawMap(bars, drawTiles);
            let turning = [];
            if (hasField) {
                const around = (x, y, aside, up, down) => [x - aside, y - up, x + aside, y + down];
                const live = walkers.map((_, n) => (n === 0 ? android : owner)).map(({ x, y }) => around(x, y, 66, 130, 16));
                for (const { tile } of [crow, crowWaits, mole, ...molesGone].filter(Boolean)) live.push(around(...placeOf(tile), 64, 70, 36));
                if (s.golden) {
                    const giant = how.giants[s.golden.tile];
                    live.push(giant === -1 ? around(...placeOf(s.golden.tile), 100, 130, 40) : around(...placeOf(giant + STRIDE + 1), 165, 130, 90));
                }
                for (const r of R.vineHeads(s)) {
                    const [x, y] = placeOf(r);
                    live.push(s.tiles[r].vine.kind === 'heart' ? around(x, y + TILE_H / 2, 130, 268, 72) : around(x, y, 66, 112, 36));
                }
                turning = drawField(s, now, still, ratio, { bars, live, walkers, drawTiles });
                walkers.length = 0;
            } else {
                [field, next, fieldDrawn] = [null, null, now];
                drawTiles(walkers, { turning });
            }
            drawTricks(s, now, still);
            for (const [, drawWalker] of walkers) drawWalker();
            if (draft) p.shape(COLOURS.plan, corner(-0.5, -0.5), corner(cols - 0.5, -0.5), corner(cols - 0.5, rows - 0.5), corner(-0.5, rows - 0.5)); // so the drawing stands out from the crops
            if (house && house.at !== -1) drawHouseGhost(house);
            drawStation(s, now, still); // the road is in front of the patch
            drawHomeLife(s, now, still); // and Niels' house in front of that
            if (owner.is !== 'gone' && isPastRoad) drawOwner(now, still);
            drawAllWater(turning, now, still);
            drawFlyingCrows(crow, now, still);
            drawDrones(s, now, still);
            drawStars();
            drawHarvest(now, still);
            drawBits(now, still);
            drawNight(s, now, ratio);
            drawHouseLights(now);
            drawWatcherEyes(now, still);
            drawEmbers(s, now, still);
            drawFireflies(s, mole, now, still);
            drawRootFlies(s, now, still);
            drawHeads(s, now, still, ratio);
            if (point !== -1) drawArrow(s, point, now, still);
            if (talks && owner.is === 'here') drawBubble(now, still);
            drawFloats(now, still);
            drawWeather(s, now, still, ratio);
            if (draft) drawFrame(ratio);
        }

        const isFalling = () => heartFall !== null;

        /** Forgets what was moving in the last picture, as before the first one. A crow or a mole that's there now came a while ago. */
        function resume(s, now) {
            [fleet, bits, floats] = [null, [], []];
            forgetHarvest();
            [trucks, bin, falling, poured, order, doneBefore] = [[], {}, [], 0, null, null];
            [heartFall, hadWon] = [null, null];
            if (target) goTo(target);
            withering.clear();
            if (owner.is === 'leaving') owner.is = 'gone';
            else if (owner.is === 'coming' && !owner.isNew) Object.assign(owner, { x: owner.to[0], y: owner.to[1], by: [] });
            [crowWaits, crowsGone, molesGone] = [null, [], []];
            [field, next, map, nextMap] = [null, null, null, null];
            const sits = s.crow && R.hasCrow(s, s.crow.tile, now);
            crowShown = sits ? { crows: s.crows, tile: s.crow.tile, landed: 0, scared: s.scared } : { crows: -1, tile: -1, landed: 0, scared: 0 };
            const digs = s.mole && R.hasMole(s, s.mole.tile, now);
            moleShown = digs ? { moles: s.moles, tile: s.mole.tile, since: 0 } : { moles: -1, tile: -1, since: 0 };
        }

        return { draw: guest ? (...how) => dress(guest, () => draw(...how)) : draw, resume, isFalling, resize, tileAt, nearestTile, buildingAt, pointOf, fit, zoom, grab, pan, drop, lookAt, stand, steer, walkTo, isWalking, isMoving, standsOn, middleTile, distance, canReach, face, work, float, burst, cropOn, harvest, till, weed, tally, GIANT_WAIT: CUT_MS + GIANT_MS, takeContract, earshot, hum, ownerComes, ownerOpens, ownerLeaves, isOwnerHere, isOwnerAround, barnStage };
    };
    Object.assign(globalThis.hbHubFarmScene, { androidPicture, hatPicture, paintPicture, ownerPicture, farmerPicture, siloStage, droneColour: (kind) => (DRONE[kind] ?? DRONE.drone)[0] });
})();
