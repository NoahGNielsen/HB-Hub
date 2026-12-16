// Unit 01's picture (games/unit-01/): the patch, the crops and the android on a canvas, in 2.5D. It only draws what it's
// given and says which tile a point is on: the game itself is in farmRules.js, and farm.js is what the player does.
//
// window.hbHubFarmScene(canvas, R, CONFIG) gives back (R is the rules):
//   draw(s, now, {hover, still})   draws the game s as it is at that time. still: nothing moves by itself
//   tileAt(s, x, y)                the number of the tile at a point on the canvas (CSS pixels), or -1
//   fit(s)                         the whole patch in the middle, in android view
//   zoom(factor, x, y), pan(x, y)  moves the camera, zooming around that point
//   lookAt(tile)                   android view, over that tile
//   isDrone()                      whether it's zoomed out to drone view
//   walkTo(tile), float(tile, text, colour)   the android's next stop, and a text flying up from a tile
//
// The world is in its own pixels: a tile is a diamond TILE_W wide and TILE_H high, and tile 0 is at 0, 0 with the columns
// going down to the right and the rows down to the left. The camera is the world point in the middle and how many CSS
// pixels a world pixel is. These are phase 1's simple drawings: the finished ones come in step 1.8 of
// docs/plans/farming-game-execution.md.
(() => {
    const TILE_W = 96;
    const TILE_H = 48;
    const DEPTH = 16; // how thick the patch is, seen from the side
    const SCALE_MIN = 0.25;
    const SCALE_DRONE = 0.6; // zoomed out further than this is drone view: a tile is too small to work on by hand
    const SCALE_FIT = 1.6; // how close fit() goes
    const SCALE_MAX = 2;
    const FLOAT_MS = 1000;
    const WALK = 0.5; // world pixels a ms

    const COLOURS = {
        ground: '#25402c', grass: '#4c8a45', grassEdge: '#3c7138', dry: '#9a6a43', dryRow: '#85592f', wet: '#5d3d29', wetRow: '#4b301f',
        side: '#4a3222', sideDark: '#38261a', leaf: '#5fbf4a', leafDark: '#3e8f38', golden: '#ffd84a', sparkle: '#fffbe0',
        water: '#8fd3ff', metal: '#b9c3cf', metalDark: '#6e7a88', android: '#e9edf2', androidDark: '#9aa5b3', eye: '#f0701f',
        bar: 'rgba(0, 0, 0, 0.35)', barFill: '#c8f08f', outline: 'rgba(255, 255, 255, 0.85)', shadow: 'rgba(0, 0, 0, 0.22)',
        text: '#ffffff', textEdge: 'rgba(0, 0, 0, 0.7)',
    };
    // Each crop's ripe colour, how tall it gets in world pixels, and whether it's stalks or one big one instead of four
    const LOOKS = {
        radish: { fruit: '#e2486d', tall: 11 }, wheat: { fruit: '#ecc04c', tall: 24, stalks: true }, carrot: { fruit: '#f58a2c', tall: 13 },
        potato: { fruit: '#c9a06a', tall: 12 }, squash: { fruit: '#e0892f', tall: 16, big: true },
        corn: { fruit: '#ffe05c', tall: 28, stalks: true }, tomato: { fruit: '#e33b2e', tall: 20 },
    };
    const ROOT_CROP = 18; // shorter ones than this have their fruit on the ground, taller ones on the plant
    const SPOTS = [[0, -11], [-20, 0], [20, 0], [0, 11]]; // where the four plants on a tile stand, back to front

    globalThis.hbHubFarmScene = (canvas, R, CONFIG) => {
        const ctx = canvas.getContext('2d');
        const STRIDE = CONFIG.stride;
        const camera = { x: 0, y: 0, scale: 1 };
        const android = { x: 0, y: 0, toX: 0, toY: 0, left: false };
        let floats = []; // {x, y, text, colour, born}, born null until it's drawn the first time
        let drawn = 0;

        const place = (col, row) => [(col - row) * TILE_W / 2, (col + row) * TILE_H / 2];
        const placeOf = (tile) => place(tile % STRIDE, Math.floor(tile / STRIDE));
        const toWorld = (x, y) => [(x - canvas.clientWidth / 2) / camera.scale + camera.x, (y - canvas.clientHeight / 2) / camera.scale + camera.y];
        const isDrone = () => camera.scale < SCALE_DRONE;

        // ----- The camera

        let edge = [0, 0, 0, 0]; // the patch's left, top, right and bottom, which the camera's middle stays inside
        function measure(s) {
            const [cols, rows] = R.size(s);
            edge = [-rows * TILE_W / 2, -TILE_H / 2, cols * TILE_W / 2, (cols + rows - 1) * TILE_H / 2];
        }

        function keepInside() {
            camera.x = Math.min(edge[2], Math.max(edge[0], camera.x));
            camera.y = Math.min(edge[3], Math.max(edge[1], camera.y));
        }

        function fit(s) {
            measure(s);
            const whole = Math.min(canvas.clientWidth / (edge[2] - edge[0] + TILE_W / 2), canvas.clientHeight / (edge[3] - edge[1] + TILE_H * 2));
            camera.scale = Math.min(SCALE_FIT, Math.max(SCALE_DRONE, whole));
            camera.x = (edge[0] + edge[2]) / 2;
            camera.y = (edge[1] + edge[3]) / 2 - TILE_H / 4;
        }

        function zoom(factor, x = canvas.clientWidth / 2, y = canvas.clientHeight / 2) {
            const before = toWorld(x, y);
            camera.scale = Math.min(SCALE_MAX, Math.max(SCALE_MIN, camera.scale * factor));
            const after = toWorld(x, y);
            camera.x += before[0] - after[0];
            camera.y += before[1] - after[1];
            keepInside();
        }

        function pan(x, y) {
            camera.x -= x / camera.scale;
            camera.y -= y / camera.scale;
            keepInside();
        }

        function lookAt(tile) {
            [camera.x, camera.y] = placeOf(tile);
            camera.scale = Math.max(camera.scale, 1);
        }

        function tileAt(s, x, y) {
            const [worldX, worldY] = toWorld(x, y);
            const col = Math.floor(worldX / TILE_W + worldY / TILE_H + 0.5);
            const row = Math.floor(worldY / TILE_H - worldX / TILE_W + 0.5);
            if (col < 0 || row < 0 || col >= STRIDE || row >= STRIDE) return -1;
            return s.tiles[row * STRIDE + col] ? row * STRIDE + col : -1;
        }

        // ----- Drawing

        function diamond(x, y, size = 1) {
            ctx.beginPath();
            ctx.moveTo(x, y - TILE_H / 2 * size);
            ctx.lineTo(x + TILE_W / 2 * size, y);
            ctx.lineTo(x, y + TILE_H / 2 * size);
            ctx.lineTo(x - TILE_W / 2 * size, y);
            ctx.closePath();
        }

        function blob(x, y, width, height, colour) {
            ctx.fillStyle = colour;
            ctx.beginPath();
            ctx.ellipse(x, y, width, height, 0, 0, Math.PI * 2);
            ctx.fill();
        }

        function line(colour, width, ...points) {
            ctx.strokeStyle = colour;
            ctx.lineWidth = width;
            ctx.beginPath();
            points.forEach(([x, y], n) => (n ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
            ctx.stroke();
        }

        /** The patch seen from the side, under its two front edges. */
        function drawSides(s) {
            const [cols, rows] = R.size(s);
            const left = place(-0.5, rows - 0.5);
            const front = place(cols - 0.5, rows - 0.5);
            const right = place(cols - 0.5, -0.5);
            for (const [from, to, colour] of [[left, front, COLOURS.side], [front, right, COLOURS.sideDark]]) {
                ctx.fillStyle = colour;
                ctx.beginPath();
                ctx.moveTo(from[0], from[1]);
                ctx.lineTo(to[0], to[1]);
                ctx.lineTo(to[0], to[1] + DEPTH);
                ctx.lineTo(from[0], from[1] + DEPTH);
                ctx.fill();
            }
        }

        function drawSoil(x, y, tile, wet) {
            diamond(x, y);
            ctx.fillStyle = !tile.tilled ? COLOURS.grass : wet ? COLOURS.wet : COLOURS.dry;
            ctx.fill();
            ctx.strokeStyle = COLOURS.grassEdge;
            ctx.lineWidth = 2;
            ctx.stroke();
            if (!tile.tilled || isDrone()) return;
            for (const n of [-1, 0, 1]) { // the furrows, along the rows
                const [left, top] = place(n * 0.27, -0.36);
                const [right, bottom] = place(n * 0.27, 0.36);
                line(wet ? COLOURS.wetRow : COLOURS.dryRow, 4, [x + left, y + top], [x + right, y + bottom]);
            }
        }

        /** One plant standing at that point. stage: 0 to 1, 1 is ripe. */
        function drawPlant(x, y, look, stage, golden) {
            const size = look.big ? 2.2 : 1;
            const tall = look.tall * (0.25 + 0.75 * stage);
            const wide = (3 + 4 * stage) * size;
            const ripe = stage === 1;
            const fruit = golden ? COLOURS.golden : look.fruit;
            if (look.stalks) {
                for (const side of [-1, 0, 1]) line(ripe ? COLOURS.leafDark : COLOURS.leaf, 2.5, [x, y], [x + side * wide * 0.7, y - tall]);
                if (ripe) for (const side of [-1, 0, 1]) blob(x + side * wide * 0.7, y - tall, 3, 6, fruit);
                return;
            }
            const onGround = ripe && look.tall < ROOT_CROP;
            if (onGround) blob(x, y - 3 * size, 7 * size, 5.5 * size, fruit);
            const top = onGround ? y - 7 * size : y;
            blob(x - wide * 0.6, top - tall * 0.4, wide * 0.75, tall * 0.4, COLOURS.leafDark);
            blob(x + wide * 0.6, top - tall * 0.45, wide * 0.75, tall * 0.42, COLOURS.leaf);
            if (ripe && !onGround) for (const [side, up] of [[-5, 5], [5, 8], [0, 14]]) blob(x + side, y - up, 3.6, 3.6, fruit);
        }

        function drawCrop(s, i, x, y, now, still) {
            const tile = s.tiles[i];
            const look = LOOKS[tile.crop];
            const golden = s.golden?.tile === i;
            const grown = R.grownAt(s, i, now) / R.needs(tile);
            const ripe = grown >= 1;
            if (isDrone()) {
                diamond(x, y, golden ? 0.9 : 0.35 + 0.35 * grown);
                ctx.fillStyle = golden ? COLOURS.golden : ripe ? look.fruit : COLOURS.leafDark;
                ctx.fill();
                return;
            }
            if (golden) {
                diamond(x, y, 0.95);
                ctx.globalAlpha = still ? 0.6 : 0.5 + 0.25 * Math.sin(now / 120);
                ctx.fillStyle = COLOURS.golden;
                ctx.fill();
                ctx.globalAlpha = 1;
            }
            const bob = ripe && !still ? Math.abs(Math.sin(now / 260 + i)) * 2.5 : 0;
            const stage = ripe ? 1 : 0.2 + Math.floor(grown * 3) * 0.28; // three stages while it grows, and ripe
            for (const [dx, dy] of look.big ? [[0, 4]] : SPOTS) drawPlant(x + dx, y + dy + 4 - bob, look, stage, golden);
            if (ripe) {
                const size = still ? 6 : 5 + 2 * Math.sin(now / 180 + i * 2);
                const [starX, starY] = [x + 22, y - 20];
                line(COLOURS.sparkle, 2, [starX - size, starY], [starX + size, starY]);
                line(COLOURS.sparkle, 2, [starX, starY - size], [starX, starY + size]);
            } else {
                ctx.fillStyle = COLOURS.bar;
                ctx.fillRect(x - 18, y + 14, 36, 4);
                ctx.fillStyle = COLOURS.barFill;
                ctx.fillRect(x - 18, y + 14, 36 * grown, 4);
            }
        }

        function drawSprinkler(x, y, now, still) {
            blob(x, y + 2, 13, 6, COLOURS.metalDark);
            line(COLOURS.metal, 6, [x, y], [x, y - 22]);
            line(COLOURS.metal, 5, [x - 11, y - 22], [x + 11, y - 22]);
            if (isDrone()) return;
            const turn = still ? 0.6 : now / 500 % (Math.PI * 2);
            for (let n = 0; n < 6; n++) {
                const angle = turn + n * Math.PI / 3;
                for (const far of [18, 32]) blob(x + Math.cos(angle) * far, y - 22 + Math.sin(angle) * far / 2 + far * far / 60, 2.4, 2.4, COLOURS.water);
            }
        }

        function drawAndroid(now, still) {
            const { x, y } = android;
            const moving = !still && Math.hypot(android.toX - x, android.toY - y) > 1;
            const step = moving ? Math.sin(now / 60) * 4 : 0;
            const face = android.left ? -1 : 1;
            blob(x, y + 2, 14, 6, COLOURS.shadow);
            line(COLOURS.androidDark, 5, [x - 5, y - 12], [x - 5, y - Math.max(0, step)]);
            line(COLOURS.androidDark, 5, [x + 5, y - 12], [x + 5, y - Math.max(0, -step)]);
            ctx.fillStyle = COLOURS.android;
            ctx.beginPath();
            ctx.roundRect(x - 11, y - 32, 22, 21, 6);
            ctx.roundRect(x - 9, y - 49, 18, 15, 6);
            ctx.fill();
            line(COLOURS.androidDark, 4, [x - 13, y - 28], [x - 14, y - 17 + step]);
            line(COLOURS.androidDark, 4, [x + 13, y - 28], [x + 14, y - 17 - step]);
            line(COLOURS.androidDark, 2, [x, y - 49], [x, y - 55]);
            blob(x, y - 56, 2.5, 2.5, COLOURS.eye);
            ctx.fillStyle = COLOURS.eye;
            ctx.fillRect(x + face * 2 - 5, y - 44, 4, 4);
            ctx.fillRect(x + face * 2 + 1, y - 44, 4, 4);
        }

        function walk(now, still) {
            const far = Math.hypot(android.toX - android.x, android.toY - android.y);
            // Faster when it's further away, so it keeps up with a quick player
            const part = still || far < 1 ? 1 : Math.min(1, WALK * Math.max(1, far / 60) * Math.min(100, now - drawn) / far);
            android.x += (android.toX - android.x) * part;
            android.y += (android.toY - android.y) * part;
            drawn = now;
        }

        /** Walks to the side of the tile, so the crop on it can still be seen. */
        function walkTo(tile) {
            const [x, y] = placeOf(tile);
            android.left = x < android.x;
            android.toX = x + (android.left ? 1 : -1) * TILE_W * 0.3;
            android.toY = y - TILE_H * 0.12;
        }

        function float(tile, text, colour = COLOURS.text) {
            const [x, y] = placeOf(tile);
            floats.push({ x, y: y - 30, text, colour, born: null });
            if (floats.length > 40) floats.shift();
        }

        function drawFloats(now, still) {
            floats = floats.filter((one) => one.born === null || now - one.born < FLOAT_MS);
            ctx.textAlign = 'center';
            ctx.lineJoin = 'round';
            const size = 17 / camera.scale; // the same size on the screen at every zoom
            ctx.font = `800 ${size}px Raleway, sans-serif`;
            for (const one of floats) {
                one.born ??= now;
                const part = (now - one.born) / FLOAT_MS;
                const y = one.y - (still ? 0 : part * 2.4 * size);
                ctx.globalAlpha = Math.min(1, (1 - part) * 2);
                ctx.strokeStyle = COLOURS.textEdge;
                ctx.lineWidth = size / 4;
                ctx.strokeText(one.text, one.x, y);
                ctx.fillStyle = one.colour;
                ctx.fillText(one.text, one.x, y);
            }
            ctx.globalAlpha = 1;
        }

        function draw(s, now, { hover = -1, still = false } = {}) {
            const ratio = hbHubEffects.canvasRatio();
            const width = Math.round(canvas.clientWidth * ratio);
            const height = Math.round(canvas.clientHeight * ratio);
            if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
            measure(s);
            walk(now, still);

            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.fillStyle = COLOURS.ground;
            ctx.fillRect(0, 0, width, height);
            const scale = camera.scale * ratio;
            ctx.setTransform(scale, 0, 0, scale, width / 2 - camera.x * scale, height / 2 - camera.y * scale);
            ctx.lineCap = 'round';

            drawSides(s);
            const [cols, rows] = R.size(s);
            for (let row = 0; row < rows; row++) {
                for (let col = 0; col < cols; col++) {
                    const i = row * STRIDE + col;
                    drawSoil(...place(col, row), s.tiles[i], R.isWet(s, i, now));
                }
            }
            if (hover !== -1) {
                diamond(...placeOf(hover), 0.96);
                ctx.strokeStyle = COLOURS.outline;
                ctx.lineWidth = 3;
                ctx.stroke();
            }

            // What stands on the soil, from the back to the front, with the android in between
            let androidDrawn = false;
            for (let depth = 0; depth <= cols + rows - 2; depth++) {
                if (!androidDrawn && android.y < depth * TILE_H / 2) {
                    drawAndroid(now, still);
                    androidDrawn = true;
                }
                for (let col = Math.max(0, depth - rows + 1); col <= Math.min(cols - 1, depth); col++) {
                    const i = (depth - col) * STRIDE + col;
                    const [x, y] = place(col, depth - col);
                    if (s.tiles[i].sprinkler) drawSprinkler(x, y, now, still);
                    else if (s.tiles[i].crop !== null) drawCrop(s, i, x, y, now, still);
                }
            }
            if (!androidDrawn) drawAndroid(now, still);
            drawFloats(now, still);
        }

        return { draw, tileAt, fit, zoom, pan, lookAt, isDrone, walkTo, float };
    };
})();
