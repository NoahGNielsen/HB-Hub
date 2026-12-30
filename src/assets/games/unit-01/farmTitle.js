// Growth out of hand (games/growth-out-of-hand/): the farm behind the start screen. It's Unit 02's, the android that has one of the other farms (LOOKS in farmVisit.js), and
// it's at work there: it tills, plants and harvests, and its drones water. So there's something to look at at once, while farm.js gets the player's own farm.
//
// window.hbHubFarmTitle(canvas, CONFIG) makes it, and gives back:
//   scene                      its own scene on the canvas (farmScene.js), for the camera
//   farm                       the farm as a game of its own, which the scene's functions take
//   draw(passed, how)          does the work since the last picture, and draws it. passed: how many ms that is. how: the scene's draw() options
//   resume()                   nothing was drawn for a while, as the page was in the background
//
// It has a clock of its own, which starts at noon: at night it would be too dark to see anyone at work.
//
// It's only a picture, and never played or saved: the tiles are changed right here and not by a move in farmRules.js, so nothing goes wrong there (no crows, weeds or
// sickness), and nothing is bought, sold or counted. Each tile goes round and round: harvested, tilled, planted, watered, grown.
(() => {
    const OWNER = 'unit02'; // whose farm it is, by its icon in CONFIG.farms
    const STRIPS = ['corn', 'pumpkin', 'wheat', 'tomato', 'cabbage', 'radish']; // the crops, from the barn's side, each on STRIP_WIDE columns. Under 3, as 3x3 pumpkins are a giant one
    const STRIP_WIDE = 2;
    const STARTS = [1.05, 0.55, 0.95, -0.1, 0.75, 0.3]; // how far each strip has grown in the first picture, 1 when it's ripe. Below 0 it isn't planted yet
    const DRONES = ['waterDrone', 'waterDrone'];
    const GROW_MS = 200000; // from watered to ripe, for all of them: about as long as it takes Unit 02 to come round
    const PACE = 0.6; // how fast it walks, as a part of what the player's android does. It's in no hurry
    const CLOSE = 0.9; // it works on a tile from this many tiles away
    const WORK_MS = 650; // on each tile, with the time to look at it
    const SWING_MS = { h: 1, t: 160, p: 160 }; // how long into that the tile changes, in the middle of the swing. A harvest at once, as the scene waits for the sickle
    const TOOLS = { h: 'sickle', t: 'hoe', p: 'hand' }; // what it does to a tile, as the moves in farmRules.js, and with what
    const BURSTS = { t: 'soil', p: 'leaf' };
    const OTHER_JOB = 4; // a tile with something else to do has to be this many tiles closer, so it does a row of the same first
    const FLY_MS = 1900; // a drone's way to its next tile
    const SPRAY_MS = 700; // and its time over it

    globalThis.hbHubFarmTitle = (canvas, CONFIG) => {
        const guest = { ...hbHubFarmVisit.guestOf(OWNER), works: true };
        const R = hbHubFarmRules({ ...CONFIG, sizes: [guest.size] }); // the rules with a farm of that size
        const scene = hbHubFarmScene(canvas, R, CONFIG, guest);
        const STRIDE = CONFIG.stride;

        const DAY_MS = 86400000;
        const today = R.sunTimes(Math.floor(Date.now() / DAY_MS) * DAY_MS);
        let now = Math.floor((today[0] + today[1]) / 2);
        const farm = R.newState(2, now);
        Object.assign(farm, {
            chapter: CONFIG.chapters.length, // so its barn is in order
            bought: { barn: guest.barn, silo: guest.silos, lab: 1 },
            silo: { corn: 60, wheat: 90, pumpkin: 30 },
            chargers: guest.chargers,
            crowAt: Infinity,
            goldenAt: Infinity,
        });
        const field = farm.tiles.flatMap((tile, i) => (tile ? [i] : []));
        const grown = new Map(); // how far the crop on each tile is, 1 when it's ripe
        for (const i of field) {
            const strip = Math.floor(i % STRIDE / STRIP_WIDE) % STRIPS.length;
            const part = STARTS[strip] + (R.random(i, 1, 78) - 0.5) * 0.12;
            farm.tiles[i] = { ...farm.tiles[i], tilled: part > -0.1, replant: STRIPS[strip], crop: part > 0 ? STRIPS[strip] : null, wetUntil: part > 0 ? Infinity : 0 };
            grown.set(i, Math.max(0, part));
        }

        farm.drones = DRONES.map((kind, n) => {
            const tile = field[Math.floor(field.length * (n + 1) / (DRONES.length + 1))];
            return {
                kind, no: n + 1, tile, goal: -1, there: 0, next: 0, job: 'w', done: 0,
                charge: CONFIG.droneCharge, plug: -1, chargeFrom: 0, chargedAt: 0, skin: null, upgrades: { battery: 0, blades: 0, tools: 0 },
            };
        });

        /** What Unit 02 can do on tile i (see TOOLS), or null while it grows. */
        function jobOn(i) {
            const { crop, tilled } = farm.tiles[i];
            if (crop !== null) return grown.get(i) >= 1 ? 'h' : null;
            return tilled ? 'p' : 't';
        }

        const isThirsty = (i) => farm.tiles[i].crop !== null && farm.tiles[i].wetUntil === 0;

        /** The tile of those with the lowest number, or -1 without any. */
        function best(tiles, of) {
            let [least, found] = [Infinity, -1];
            for (const i of tiles) {
                const is = of(i);
                if (is < least) [least, found] = [is, i];
            }
            return found;
        }

        let goal = -1; // the tile it's on its way to or works on
        let job = 'h'; // what it does there, or did last
        let worked = -1; // for how many ms it has worked on that tile, or -1 while it walks there

        function change(i) {
            const tile = farm.tiles[i];
            if (job === 'h') {
                scene.harvest(scene.cropOn(farm, i, now));
                Object.assign(tile, { crop: null, tilled: false, wetUntil: 0 });
            } else scene.burst(i, BURSTS[job]);
            if (job === 't') tile.tilled = true;
            else if (job === 'p') tile.crop = tile.replant;
            grown.set(i, 0);
        }

        function work(passed) {
            if (goal === -1) {
                goal = best(field.filter((i) => jobOn(i) !== null), (i) => scene.distance(i) + (jobOn(i) === job ? 0 : OTHER_JOB));
                if (goal === -1) return; // all of it grows
                job = jobOn(goal);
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
            if (before < SWING_MS[job] && worked >= SWING_MS[job]) change(goal);
            if (worked >= WORK_MS) goal = -1;
        }

        function fly() {
            for (const drone of farm.drones) {
                if (drone.goal !== -1) {
                    if (now < drone.next) continue;
                    if (isThirsty(drone.goal)) farm.tiles[drone.goal].wetUntil = Infinity;
                    Object.assign(drone, { tile: drone.goal, goal: -1, done: now });
                }
                const [col, row] = [drone.tile % STRIDE, Math.floor(drone.tile / STRIDE)];
                const next = best(field.filter((i) => isThirsty(i) && !farm.drones.some((one) => one.goal === i)), (i) => Math.hypot(i % STRIDE - col, Math.floor(i / STRIDE) - row));
                if (next !== -1) Object.assign(drone, { goal: next, there: now + FLY_MS, next: now + FLY_MS + SPRAY_MS });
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
                if (!how.still && tile.wetUntil > 0) grown.set(i, grown.get(i) + passed / GROW_MS);
                tile.grown = Math.floor(R.needs(tile) * Math.min(1, grown.get(i)));
                tile.at = now;
            }
            scene.draw(farm, now, how);
        }

        scene.stand(farm);
        return { scene, farm, draw, resume: () => scene.resume(farm, now) };
    };
})();
