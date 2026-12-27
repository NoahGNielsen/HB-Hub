// Growth out of hand (games/growth-out-of-hand/): the map in the Farms popup, with the player's farm in the middle of the other ones ("Buying farms" in farm.js).
//
// window.hbHubFarmMap(svg, CONFIG) draws it in that empty <svg>, and gives back:
//   order            the farms' numbers in CONFIG.farms, as they lie on the map: row by row from the top left
//   boxOf(n)         where farm n is, or the player's own, 'home', for what's put over it: {left, top, width, height}, in percent of the map
//   show(n, how)     how: {crop, isYours, isChosen}. Its fields get the crop's colours, and its edge says whose it is
//
// It's seen from right above, and everything on it is from the farm's own look in farmVisit.js: the colours of its barn and house, its silos and trees, and
// what's special about it, as the mill or the stones. The fields' colours are --crop and --crop-dark in farm.css, by data-key.
(() => {
    const [WIDE, HIGH] = [640, 500];
    // The corners of the farms: five in each of five rows. The edges between them are the roads, the stream and the hedges
    const CORNERS = [
        [[14, 16], [168, 10], [322, 18], [472, 11], [627, 16]],
        [[10, 130], [158, 139], [331, 125], [483, 137], [631, 127]],
        [[16, 251], [173, 243], [315, 257], [473, 245], [625, 254]],
        [[11, 367], [157, 375], [329, 361], [485, 376], [630, 365]],
        [[16, 485], [170, 490], [318, 483], [476, 490], [626, 485]],
    ];
    // Which farm lies where, by its icon in CONFIG.farms: a new farm needs a place here, or it can't be bought. home is the player's own. Crow Creek and Riverside are by the stream
    const PLACES = [
        ['oakHollow', 'crowCreek', 'northField', 'windyHill'],
        ['mapleFarm', 'cloverFarm', 'home', 'unit02'],
        ['riverside', 'oldMill', 'redBarn', 'sunnySide'],
        ['foxRun', 'longMeadow', 'greenAcres', 'stonyField'],
    ];
    const HOME = { barn: 1, silos: 3, trees: 6, colours: { barn: '#c52f22', roof: '#7a4a2f' } };
    const HOME_CROPS = ['wheat', 'carrot', 'lettuce']; // the player grows a bit of everything
    const [PAD_X, PAD_Y] = [0.055, 0.075]; // how much of a farm's place is the edge around it

    function node(name, attributes = {}, ...inside) {
        const one = document.createElementNS('http://www.w3.org/2000/svg', name);
        for (const [key, value] of Object.entries(attributes)) one.setAttribute(key, value);
        one.append(...inside);
        return one;
    }
    const round = (value) => Math.round(value * 10) / 10;
    const pointsOf = (points) => points.map((point) => point.map(round).join()).join(' ');

    /** A soft line through all of the points. */
    function lineThrough(points) {
        const middle = (one, other) => one.map((value, k) => round((value + other[k]) / 2)).join();
        const last = points.length - 1;
        return `M${points[0]}${points.slice(1, last).map((point, k) => `Q${point} ${middle(point, points[k + 2])}`).join('')}L${points[last]}`;
    }

    /** What each kind of thing looks like from above, in the middle of 0,0. */
    const THINGS = {
        panel: () => [node('path', { d: 'M-6-4H6V4H-6Z', fill: '#2f5f9e', stroke: '#dfe8ec', 'stroke-width': 1.2 }), node('path', { d: 'M0-4V4M-6 0H6', stroke: '#8fb8e0', 'stroke-width': 0.8 })],
        turbine: () => [node('path', { d: 'M0 0V-12M0 0L10.400 6M0 0L-10.400 6', stroke: '#fff', 'stroke-width': 3.4, 'stroke-linecap': 'round' }), node('circle', { r: 2.6, fill: '#6e7a88' })],
        mill: () => [node('circle', { r: 9, fill: '#c9a06a', stroke: '#6d4a2a', 'stroke-width': 1.4 }), node('path', { d: 'M-13-13L13 13M13-13L-13 13', stroke: '#fffdf4', 'stroke-width': 5 }), node('path', { d: 'M-14-14L14 14M14-14L-14 14', stroke: '#6d5a48', 'stroke-width': 1.4 }), node('circle', { r: 2.8, fill: '#3b2a1c' })],
        giantSprinkler: () => [node('circle', { r: 19, fill: '#bfe6f7', 'fill-opacity': 0.55, stroke: '#eaf7fd', 'stroke-width': 1.6, 'stroke-dasharray': '3 3' }), node('circle', { r: 4, fill: '#2f7fb8' })],
        scarecrow: () => [node('path', { d: 'M-6 0H6M0-3V6', stroke: '#5b3d28', 'stroke-width': 2.4, 'stroke-linecap': 'round' }), node('circle', { cy: -3, r: 3.4, fill: '#e2b34f' })],
        rock: (size) => [node('path', { d: 'M-7 2L-4-5L3-6L7 0L4 5L-4 5Z', fill: '#aab2ba', stroke: '#6e7780', 'stroke-width': 1.2, transform: `scale(${size})` })],
        lab: () => [node('circle', { r: 10, fill: '#eef3f7', stroke: '#8794a4', 'stroke-width': 1.4 }), node('path', { d: 'M-5-3Q0 3 5-3M-5 3Q0-3 5 3', fill: 'none', stroke: '#2f7fb8', 'stroke-width': 1.8, 'stroke-linecap': 'round' })],
    };

    /** The things a farm is known for: [what, how far across its big field, how far down, size]. */
    function specialsOf(look) {
        const kinds = (look.things ?? []).map(([what]) => what);
        const count = (kind) => kinds.filter((one) => one === kind).length;
        const specials = [];
        for (let k = 0; k < count('panel'); k++) specials.push(['panel', (k + 0.5) / count('panel'), 0.14]);
        for (let k = 0; k < count('turbine'); k++) specials.push(['turbine', 0.2 + k * 0.3, k % 2 ? 0.66 : 0.36]);
        for (let k = 0; k < count('scarecrow'); k++) specials.push(['scarecrow', k % 2 ? 0.75 : 0.25, k < 2 ? 0.25 : 0.75]);
        if (count('giantSprinkler')) specials.push(['giantSprinkler', 0.5, 0.5]);
        if (look.mill) specials.push(['mill', 0.5, 0.48]);
        if (look.hasLab) specials.push(['lab', 0.5, 0.5]);
        for (const [k, [, , size]] of (look.rocks ?? []).entries()) specials.push(['rock', 0.08 + (k * 0.37) % 0.86, 0.12 + (k * 0.53) % 0.78, size]);
        return specials;
    }

    globalThis.hbHubFarmMap = (svg, CONFIG) => {
        svg.setAttribute('viewBox', `0 0 ${WIDE} ${HIGH}`);
        svg.setAttribute('preserveAspectRatio', 'none'); // the buttons over it are placed in percent, so both take any shape

        /** The point that's that part of the way across and down the farm in that place, 0 to 1, inside of its edge. */
        function pointIn(col, row, across, down) {
            const [u, v] = [PAD_X + across * (1 - 2 * PAD_X), PAD_Y + down * (1 - 2 * PAD_Y)];
            const [[a, b], [d, c]] = [CORNERS[row], CORNERS[row + 1]].map((line) => [line[col], line[col + 1]]);
            return [0, 1].map((k) => (a[k] * (1 - u) + b[k] * u) * (1 - v) + (d[k] * (1 - u) + c[k] * u) * v);
        }

        // The country between the farms. Two roads cross by the player's farm, and the stream runs down past Crow Creek and Riverside
        const across = CORNERS[2].map(([x, y], k) => [[0, WIDE][k / 4] ?? x, y]);
        const down = CORNERS.map((line, k) => [line[3][0], [0, HIGH][k / 4] ?? line[3][1]]);
        const stream = CORNERS.map((line, k) => [line[1][0], [0, HIGH][k / 4] ?? line[1][1]]);
        svg.append(
            node('rect', { width: WIDE, height: HIGH, fill: '#5f9246' }),
            node('path', { d: lineThrough(stream), class: 'farm-map-bank' }), node('path', { d: lineThrough(stream), class: 'farm-map-stream' }),
            ...['farm-map-verge', 'farm-map-road'].flatMap((name) => [across, down].map((line) => node('path', { d: lineThrough(line), class: name }))),
        );

        const places = new Map(); // a farm's number: {parcel, col, row}
        const order = [];

        /** Draws one farm in its place. key: what its patterns are named after, as ids can't be the same twice. */
        function drawFarm(col, row, look, key, crops) {
            const isFlipped = (col + row) % 2 === 1; // the yard is on the other side
            const at = (x, y) => pointIn(col, row, isFlipped ? 1 - x : x, y);
            const box = (left, top, right, bottom) => pointsOf([at(left, top), at(right, top), at(right, bottom), at(left, bottom)]);
            const { colours } = look;
            const parcel = node('g', { class: 'farm-map-farm' });
            parcel.append(node('polygon', { points: box(0, 0, 1, 1), class: 'farm-map-ground' }));
            const turn = (col * 37 + row * 61) % 50 - 25;
            const fields = [[0.04, 0.06, 0.62, 0.7, turn], [0.67, 0.46, 0.96, 0.7, turn + 90], ...(crops.length > 2 ? [[0.36, 0.06, 0.62, 0.7, turn + 90]] : [])];
            fields.forEach(([left, top, right, bottom, angle], k) => {
                const id = `farm-map-${key}-${k}`;
                const rows = node('pattern', { id, width: 8, height: 8, patternUnits: 'userSpaceOnUse', patternTransform: `rotate(${angle})` },
                    node('rect', { width: 8, height: 8, class: 'farm-map-soil' }), node('rect', { width: 5.4, height: 8, class: 'farm-map-row' }));
                const field = node('g', {}, rows, node('polygon', { points: box(left, top, right, bottom), fill: `url(#${id})`, class: 'farm-map-field' }));
                if (crops[k]) field.dataset.key = crops[k];
                parcel.append(field);
            });

            const put = (x, y, tilt, ...parts) => parcel.append(node('g', { transform: `translate(${at(x, y).map(round)}) rotate(${tilt})` }, ...parts));
            const roof = (wide, high, colour) => [
                node('rect', { x: -wide / 2 + 2, y: -high / 2 + 3, width: wide, height: high, rx: 1, fill: '#12240f', 'fill-opacity': 0.32 }),
                node('rect', { x: -wide / 2, y: -high / 2, width: wide, height: high, rx: 1, fill: colour }),
                node('rect', { x: -wide / 2, y: -high / 2, width: wide, height: high / 2, rx: 1, fill: '#fff', 'fill-opacity': 0.24 }),
            ];
            const tilt = turn / 3;
            const size = 22 + look.barn * 4;
            put(0.79, 0.15, tilt, ...roof(size, size * 0.66, colours.barn));
            if (!look.robot) put(0.91, 0.34, tilt, ...roof(13, 11, colours.roof));
            for (let k = 0; k < look.silos; k++) put(0.7 + k * 0.065, 0.36, 0, node('circle', { r: 4.2, fill: '#dbe2e8', stroke: '#7d8a97', 'stroke-width': 1.4 }));
            for (const [what, x, y, big] of specialsOf(look)) put(0.04 + x * 0.58, 0.06 + y * 0.64, 0, ...THINGS[what](big));
            const trees = Math.min(11, Math.round(look.trees / 2) + 1);
            for (let k = 0; k < trees; k++) { // along the far side first, and then down the side with the big field
                const [x, y] = k < 7 ? [0.02 + k * 0.155 + (k * 7 % 3) * 0.012, 0.005] : [0.005, 0.2 + (k - 7) * 0.19];
                const r = 5 + (k * 5 + col) % 3;
                put(x, y, 0, node('circle', { cx: 1.5, cy: 2, r, fill: '#12240f', 'fill-opacity': 0.3 }), node('circle', { r, fill: colours.tree ?? '#3f7a35' }), node('circle', { cx: -r / 3, cy: -r / 3, r: r / 2, fill: '#fff', 'fill-opacity': 0.16 }));
            }
            parcel.append(node('polygon', { points: box(0, 0, 1, 1), class: 'farm-map-edge' }));
            svg.append(parcel);
            return parcel;
        }

        PLACES.forEach((line, row) => line.forEach((name, col) => {
            if (name === 'home') {
                drawFarm(col, row, HOME, 'home', HOME_CROPS).classList.add('is-yours');
                places.set('home', { col, row });
                return;
            }
            const n = CONFIG.farms.findIndex((farm) => farm.icon === name);
            if (n === -1) return;
            order.push(n);
            places.set(n, { col, row, parcel: drawFarm(col, row, hbHubFarmVisit.lookOf(name), n, []) });
        }));

        return {
            order,
            boxOf(n) {
                const { col, row } = places.get(n);
                const corners = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([x, y]) => pointIn(col, row, x, y));
                const [lefts, tops] = [0, 1].map((k) => corners.map((corner) => corner[k]));
                const [left, top] = [Math.min(...lefts), Math.min(...tops)];
                return { left: left / WIDE * 100, top: top / HIGH * 100, width: (Math.max(...lefts) - left) / WIDE * 100, height: (Math.max(...tops) - top) / HIGH * 100 };
            },
            show(n, { crop, isYours, isChosen }) {
                const { parcel } = places.get(n);
                for (const field of parcel.querySelectorAll('g:has(> pattern)')) if (field.dataset.key !== crop) field.dataset.key = crop;
                parcel.classList.toggle('is-yours', isYours);
                parcel.classList.toggle('is-chosen', isChosen);
            },
        };
    };
})();
