// Unit 01 (games/unit-01/): the farming game's page. What the player does on the canvas, the tools, the seeds, the silo
// and the shop. The rules are in farmRules.js and the drawing in farmScene.js, both loaded before this. The page gives
// the game's numbers in data-config (hbHubFarmConfig() in assets/php/games/farm/farm.php).
//
// This is the rough version from docs/plans/farming-game-execution.md (step 1.2): the game only lives in this page.
// Nothing is saved or sent, so reloading starts over, and the browser asks before that happens.
//
// On the canvas, a tap uses the chosen tool on the tile. With a mouse it counts when the button goes down, and the right
// button always waters. On a touch screen it counts when the finger goes up again, since it may turn into a drag (which
// moves the picture) or a pinch (which zooms). With the Seed Bag and the Wheelbarrow, dragging from a tile that can be
// planted or harvested does the same to every tile on the way. In drone view the hands can't reach: only golden crops
// and sprinklers work there, and a tap on anything else goes down to it.
(() => {
    const root = document.querySelector('[data-farm]');
    if (!root) return;

    const CONFIG = JSON.parse(root.dataset.config);
    const CROPS = CONFIG.crops;
    const SHOP = CONFIG.shop;
    const R = hbHubFarmRules(CONFIG);
    const find = (name) => root.querySelector(`[data-farm-${name}]`);
    const canvas = find('canvas');
    const scene = hbHubFarmScene(canvas, R, CONFIG);

    const MOVED = 8; // CSS pixels a finger can slide and still be a tap
    const ZOOM_STEP = 1.3; // one press on the zoom buttons
    const MESSAGE_MS = 4000;
    const RENDER_MS = 250; // how often the numbers that move by themselves are written again
    const WATER_COLOUR = '#8fd3ff';
    const GOLD_COLOUR = '#ffd84a';

    // Whole ms, and not the computer's clock, which can be set back while the page is open
    const started = Date.now() - performance.now();
    const clock = () => Math.round(started + performance.now());
    const state = R.newState(crypto.getRandomValues(new Uint32Array(1))[0], clock());

    let tool = 'hand'; // hand, can, shovel or sprinkler
    let seed = 'radish';
    let hover = -1;
    let caught = 0; // golden crops, for the Stats popup
    let message = { text: '', until: 0 };

    const number = (value) => value.toLocaleString('en-US');
    const plural = (count, one) => `${number(count)} ${one}${count === 1 ? '' : 's'}`;

    /** 45 s, 1 min 30 s, 8 h */
    function duration(ms) {
        const seconds = Math.max(0, Math.ceil(ms / 1000));
        const [big, small, bigName, smallName] = seconds < 3600
            ? [Math.floor(seconds / 60), seconds % 60, 'min', 's']
            : [Math.floor(seconds / 3600), Math.floor(seconds % 3600 / 60), 'h', 'min'];
        return [big ? `${big} ${bigName}` : '', small || !big ? `${small} ${smallName}` : ''].filter(Boolean).join(' ');
    }

    // ----- Doing things

    const REFUSED = { // why a move couldn't be done (farmRules.js), for the ones worth telling
        coins: 'You need more coins for that.',
        siloFull: 'The silo is full. Sell some crops first.',
        cantWater: 'Only tilled soil can be watered.',
        cantPlace: 'A sprinkler needs a tile with nothing growing on it.',
        cantDig: 'There is nothing to dig up here.',
    };

    function say(text) {
        message = { text, until: clock() + MESSAGE_MS };
    }

    /** Does a move now. Gives back what happened, or null when it couldn't be done (and says why). */
    function act(...move) {
        const result = R.apply(state, move, clock());
        if (!result.no) return result;
        if (REFUSED[result.no]) say(REFUSED[result.no]);
        return null;
    }

    const GOLDEN = { // kind => [the text flying up, the line under the canvas]
        coins: (coins) => [`+${number(coins)}`, `A golden crop! You got ${plural(coins, 'coin')}.`],
        growth: () => [`Growth ×${CONFIG.goldenGrowth}`, `A golden crop! Everything grows ${CONFIG.goldenGrowth} times as fast for ${duration(CONFIG.goldenGrowthMs)}.`],
        price: () => ['Prices ×2', `A golden crop! Everything sells for twice as much for ${duration(CONFIG.goldenPriceMs)}.`],
    };

    function harvest(tile) {
        const result = act('h', tile);
        if (!result) return;
        if (result.golden) {
            const [short, long] = GOLDEN[result.golden.kind](result.golden.coins);
            caught++;
            scene.float(tile, short, GOLD_COLOUR);
            say(long);
        } else {
            scene.float(tile, `+${result.count}`);
        }
    }

    /** What the hand does on that tile: ["t"], ["p", seed] or ["h"], or null when it's only to look at. */
    function handMove(tile) {
        const { crop, tilled, sprinkler } = state.tiles[tile];
        if (sprinkler) return null;
        if (crop !== null) return R.isRipe(state, tile, clock()) ? ['h'] : null;
        return tilled ? ['p', seed] : ['t'];
    }

    /** What the hand says about a tile it can't do anything to. */
    function describe(tile) {
        const { crop, sprinkler } = state.tiles[tile];
        if (sprinkler) return 'A sprinkler: the 8 tiles around it stay wet. The shovel picks it up again.';
        const now = clock();
        const isThirsty = !CROPS[crop].noWater && !R.isWet(state, tile, now);
        return `${CROPS[crop].name}: ripe in ${duration(R.ripeAt(state, tile) - now)}.${isThirsty ? ' It grows twice as fast when it is wet.' : ''}`;
    }

    function use(tile, withTool = tool) {
        R.advance(state, clock()); // so a golden crop is there or gone when it's asked about
        const isGolden = state.golden?.tile === tile;
        if (scene.isDrone() && !isGolden && withTool !== 'sprinkler' && !state.tiles[tile].sprinkler) {
            scene.lookAt(tile);
            render();
            return;
        }
        scene.walkTo(tile);
        if (isGolden && withTool !== 'shovel') {
            harvest(tile);
        } else if (withTool === 'can') {
            act('w', tile)?.tiles.forEach((n) => scene.float(n, 'Wet', WATER_COLOUR));
        } else if (withTool === 'shovel') {
            if (act('d', tile)?.sprinkler) say('Choose the sprinkler to put it somewhere else.');
        } else if (withTool === 'sprinkler') {
            if (act('s', tile) && R.sprinklersSpare(state) === 0) tool = 'hand';
        } else {
            const move = handMove(tile);
            if (!move) say(describe(tile));
            else if (move[0] === 'h') harvest(tile);
            else act(move[0], tile, ...move.slice(1));
        }
        render();
    }

    // ----- The canvas

    // pointerId => {x, y, fromX, fromY, moved, does, isDone}. moved: it's not a tap any more. does: what it does to every
    // tile it's dragged over ("h" or "p"), or null. isDone: it already counted when it went down, so it doesn't pan
    const fingers = new Map();

    const spot = (event) => {
        const box = canvas.getBoundingClientRect();
        return [event.clientX - box.left, event.clientY - box.top];
    };

    /** What a drag that starts on that tile does to the tiles, or null when it moves the picture. */
    function dragMove(tile) {
        if (tile === -1 || tool !== 'hand' || scene.isDrone()) return null;
        const kind = handMove(tile)?.[0];
        return (kind === 'h' && R.has(state, 'wheelbarrow')) || (kind === 'p' && R.has(state, 'seedBag')) ? kind : null;
    }

    canvas.addEventListener('pointerdown', (event) => {
        const [x, y] = spot(event);
        const tile = scene.tileAt(state, x, y);
        const isMouse = event.pointerType === 'mouse';
        if (isMouse && event.button === 2 && tile !== -1) use(tile, 'can');
        if (isMouse && event.button !== 0) return;
        canvas.setPointerCapture(event.pointerId);
        const does = fingers.size === 0 ? dragMove(tile) : null;
        const isDone = tile !== -1 && (isMouse || does !== null);
        fingers.set(event.pointerId, { x, y, fromX: x, fromY: y, moved: false, does, isDone });
        if (isDone) use(tile);
    });

    canvas.addEventListener('pointermove', (event) => {
        const [x, y] = spot(event);
        hover = event.pointerType === 'mouse' ? scene.tileAt(state, x, y) : -1;
        const finger = fingers.get(event.pointerId);
        if (!finger) return;
        const { x: lastX, y: lastY } = finger;
        Object.assign(finger, { x, y });

        if (finger.does) {
            // Every tile between the last point and this one, so a fast drag doesn't skip any
            const steps = Math.ceil(Math.hypot(x - lastX, y - lastY) / 10);
            for (let n = 1; n <= steps; n++) {
                const tile = scene.tileAt(state, lastX + (x - lastX) * n / steps, lastY + (y - lastY) * n / steps);
                if (tile !== -1 && handMove(tile)?.[0] === finger.does) use(tile);
            }
            return;
        }
        if (Math.hypot(x - finger.fromX, y - finger.fromY) > MOVED) finger.moved = true;
        if (!finger.moved || finger.isDone) return;
        const other = [...fingers.values()].find((one) => one !== finger);
        if (other) {
            other.moved = true;
            const before = Math.hypot(lastX - other.x, lastY - other.y);
            const after = Math.hypot(x - other.x, y - other.y);
            if (before > 0) scene.zoom(after / before, (x + other.x) / 2, (y + other.y) / 2);
            scene.pan((x - lastX) / 2, (y - lastY) / 2);
        } else {
            scene.pan(x - lastX, y - lastY);
        }
        renderView();
    });

    canvas.addEventListener('pointerup', (event) => {
        const finger = fingers.get(event.pointerId);
        fingers.delete(event.pointerId);
        if (!finger || finger.moved || finger.isDone) return;
        const tile = scene.tileAt(state, finger.x, finger.y);
        if (tile !== -1) use(tile);
    });
    canvas.addEventListener('pointercancel', (event) => fingers.delete(event.pointerId));
    canvas.addEventListener('pointerleave', () => { hover = -1; });
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
    canvas.addEventListener('wheel', (event) => {
        event.preventDefault();
        scene.zoom(Math.exp(-event.deltaY * (event.deltaMode === 1 ? 0.04 : 0.0015)), ...spot(event)); // Firefox counts in lines
        renderView();
    }, { passive: false });

    for (const [name, factor] of [['zoom-in', ZOOM_STEP], ['zoom-out', 1 / ZOOM_STEP]]) {
        find(name).addEventListener('click', () => {
            scene.zoom(factor);
            renderView();
        });
    }

    function renderView() {
        const text = scene.isDrone() ? 'Drone view' : 'Android view';
        if (find('view').textContent !== text) find('view').textContent = text;
    }

    // ----- The tools

    const toolButtons = [...root.querySelectorAll('[data-farm-tool]')];

    function setTool(name) {
        tool = name;
        render();
    }

    for (const button of toolButtons) button.addEventListener('click', () => setTool(button.dataset.farmTool));

    document.addEventListener('keydown', (event) => {
        if (event.ctrlKey || event.metaKey || event.altKey || event.target.closest('input, select, textarea, dialog')) return;
        const button = toolButtons[Number(event.key) - 1];
        if (button && !button.hidden) setTool(button.dataset.farmTool);
    });

    function renderTools() {
        const spare = R.sprinklersSpare(state);
        for (const button of toolButtons) {
            button.setAttribute('aria-pressed', String(button.dataset.farmTool === tool));
            if (button.dataset.farmTool === 'sprinkler') button.hidden = spare === 0;
        }
        find('spare').textContent = String(spare);
    }

    // ----- Lists of buttons: the seeds, the silo and the shop. The buttons stay the same ones while the list changes, so
    // a click is never lost because the button was swapped under it

    /** Makes the list have one button for each key, in that order. make(key) makes one, update(button, key) fills it in. */
    function fillList(list, keys, make, update) {
        const items = new Map([...list.children].map((item) => [item.dataset.key, item]));
        keys.forEach((key, n) => {
            let item = items.get(key);
            if (!item) {
                item = document.createElement('li');
                item.dataset.key = key;
                item.append(make(key));
            }
            items.delete(key);
            if (list.children[n] !== item) list.insertBefore(item, list.children[n] ?? null);
            update(item.firstElementChild, key);
        });
        for (const item of items.values()) item.remove();
    }

    /** A <button> with a <span> for each of the classes, which write() fills in. */
    function makeButton(className, parts, onClick) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = className;
        for (const part of parts) {
            const span = document.createElement('span');
            span.className = part;
            button.append(span);
        }
        button.addEventListener('click', onClick);
        return button;
    }

    /** {class: text}. A part with no text is hidden. */
    function write(button, texts) {
        for (const span of button.children) {
            const text = texts[span.className];
            if (span.textContent !== text) span.textContent = text;
            span.hidden = text === '';
        }
    }

    function seedText({ seed: price, grow, count, sells, times }) {
        return [
            price ? plural(price, 'coin') : 'Free',
            duration(grow),
            `sells for ${count[1] > 1 ? `${count.join('-')} × ` : ''}${sells}`,
            times ? `regrows ${times} times` : '',
        ].filter(Boolean).join(' · ');
    }

    function renderSeeds() {
        const ids = Object.keys(CROPS);
        const open = ids.filter((id) => R.isUnlocked(state, id));
        const next = ids.slice(open.length, open.length + 1); // they open in the order they're listed
        const hot = R.hotCrop(clock());
        fillList(find('seeds'), [...open, ...next], (id) => makeButton('farm-seed', ['farm-seed-name', 'farm-seed-hot', 'farm-seed-text'], () => {
            seed = id;
            setTool('hand');
        }), (button, id) => {
            button.disabled = !open.includes(id);
            button.setAttribute('aria-pressed', String(seed === id));
            write(button, {
                'farm-seed-name': CROPS[id].name,
                'farm-seed-hot': hot === id ? 'Hot today ×2' : '',
                'farm-seed-text': button.disabled ? `Opens at ${number(CROPS[id].unlock)} coins earned` : seedText(CROPS[id]),
            });
        });
    }

    const sell = (id) => act('v', id, state.silo[id]);

    function renderSilo() {
        const now = clock();
        const cap = R.siloCap(state);
        const count = R.siloCount(state);
        find('silo-count').textContent = `${number(count)} / ${number(cap)}`;
        find('silo-fill').style.width = `${Math.min(100, count / cap * 100)}%`;
        find('silo-fill').classList.toggle('is-full', count >= cap);

        const inSilo = Object.keys(CROPS).filter((id) => state.silo[id] > 0);
        const worth = (id) => R.saleValue(state, id, state.silo[id], now);
        find('silo-empty').hidden = inSilo.length > 0;
        find('sell-all').disabled = inSilo.length === 0;
        find('sell-all').textContent = inSilo.length ? `Sell all for ${number(inSilo.reduce((total, id) => total + worth(id), 0))}` : 'Sell all';
        fillList(find('silo'), inSilo, (id) => makeButton('farm-sale', ['farm-sale-name', 'farm-sale-price', 'farm-sale-total'], () => {
            sell(id);
            render();
        }), (button, id) => {
            const percent = Math.round((1000 - R.priceDrop(state, id, now)) * R.priceBonus(state, id, now) / 10000);
            write(button, {
                'farm-sale-name': `${number(state.silo[id])} ${CROPS[id].name}`,
                'farm-sale-price': `Price ${percent}%`,
                'farm-sale-total': `Sell for ${number(worth(id))}`,
            });
        });
    }

    find('sell-all').addEventListener('click', () => {
        const coins = Object.keys(CROPS).filter((id) => state.silo[id] > 0).reduce((total, id) => total + (sell(id)?.coins ?? 0), 0);
        say(`Sold for ${plural(coins, 'coin')}.`);
        render();
    });

    function buy(id) {
        if (act('b', id)) {
            say(id === 'sprinkler' ? 'You got a sprinkler. Tap the tile to put it on.' : `You got: ${SHOP[id].name}.`);
            if (id === 'sprinkler') tool = 'sprinkler';
            if (id === 'land') scene.fit(state);
        }
        render();
    }

    function renderShop() {
        const left = Object.keys(SHOP).filter((id) => R.cost(state, id) !== null);
        find('shop-empty').hidden = left.length > 0;
        fillList(find('shop'), left, (id) => makeButton('farm-item', ['farm-item-name', 'farm-item-cost', 'farm-item-text'], () => buy(id)), (button, id) => {
            const price = R.cost(state, id);
            const owned = R.has(state, id);
            button.classList.toggle('is-affordable', state.coins >= price);
            write(button, {
                'farm-item-name': SHOP[id].name + (owned ? ` (${owned} bought)` : ''),
                'farm-item-cost': plural(price, 'coin'),
                'farm-item-text': SHOP[id].text,
            });
        });

        const goal = CONFIG.goals.find(([id, count]) => R.has(state, id) < count)?.[0];
        if (!goal) { // the line stays, so the farm under it doesn't jump
            find('goal-text').textContent = 'You have everything on the list';
            find('goal-fill').style.width = '100%';
            return;
        }
        const price = R.cost(state, goal);
        const percent = Math.min(100, Math.floor(state.coins / price * 100));
        find('goal-text').textContent = percent === 100 ? `You can buy: ${SHOP[goal].name}` : `Next: ${SHOP[goal].name}, ${percent}% of ${plural(price, 'coin')}`;
        find('goal-fill').style.width = `${percent}%`;
    }

    // ----- The line under the canvas: what just happened, or what to do next for someone new

    function hint() {
        const now = clock();
        const some = (isRight) => state.tiles.some((tile, i) => tile && isRight(tile, i));
        if (tool === 'sprinkler') return 'Tap the tile to put the sprinkler on. It waters the 8 tiles around it.';
        if (R.siloCount(state) >= R.siloCap(state)) return REFUSED.siloFull;
        if (R.siloCount(state) > 0 && state.earned < 20) return 'Your crops are in the silo. Sell them for coins.';
        if (state.harvests > 0) return '';
        if (some((tile, i) => R.isRipe(state, i, now))) return 'Ripe crops sparkle. Harvest them quickly one after another for a combo.';
        if (some((tile, i) => tile.crop !== null && !R.isWet(state, i, now))) return 'Pick the watering can and water them: wet crops grow twice as fast.';
        if (some((tile) => tile.crop !== null)) return 'Now they grow. Plant the rest while you wait.';
        if (some((tile) => tile.tilled)) return 'Tap a tilled tile to plant a radish. The seeds are free.';
        return 'Tap a tile to till the soil.';
    }

    function render() {
        const now = clock();
        find('coins').textContent = number(state.coins);
        const combo = state.combo.until > now ? R.comboPercent(state) : 0;
        find('buffs').textContent = [
            combo ? `Combo +${combo}%` : '',
            state.growthUntil > now ? `Growth ×${CONFIG.goldenGrowth} for ${duration(state.growthUntil - now)}` : '',
            state.priceUntil > now ? `Prices ×2 for ${duration(state.priceUntil - now)}` : '',
        ].filter(Boolean).join(' · ');
        const text = message.until > now ? message.text : hint();
        if (find('status').textContent !== text) find('status').textContent = text; // only when it's new, since it's read out
        renderTools();
        renderSeeds();
        renderSilo();
        renderShop();
        renderView();
    }

    // ----- The popups

    const playingTime = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;

    function renderStats() {
        const bought = Object.entries(state.milestones).map(([milestone, played]) => {
            const [, id, count] = milestone.match(/^(\D+)(\d+)$/); // "sprinkler2"
            return [SHOP[id].name + (SHOP[id].costs.length > 1 ? ` ${count}` : ''), `after ${playingTime(played)}`];
        });
        const rows = [
            ['Playing time', playingTime(state.played)], ['Coins earned in all', number(state.earned)],
            ['Harvests', number(state.harvests)], ['Golden crops caught', number(caught)], ...bought,
        ];
        find('stats').replaceChildren(...rows.flatMap((row) => row.map((text, n) => {
            const cell = document.createElement(n ? 'dd' : 'dt');
            cell.textContent = text;
            return cell;
        })));
    }

    for (const button of root.querySelectorAll('[data-farm-open]')) {
        button.addEventListener('click', () => {
            renderStats();
            root.querySelector(`[data-farm-popup="${button.dataset.farmOpen}"]`).showModal();
        });
    }
    for (const popup of root.querySelectorAll('[data-farm-popup]')) {
        popup.addEventListener('click', (event) => {
            if (event.target === popup || event.target.closest('[data-farm-close]')) popup.close();
        });
    }

    // Nothing is saved yet, so the browser asks before the farm is gone
    addEventListener('beforeunload', (event) => {
        if (state.harvests > 0) event.preventDefault();
    });

    // ----- Running

    let rendered = 0;
    function frame(time) {
        const now = clock();
        R.advance(state, now);
        scene.draw(state, now, { hover, still: hbHubEffects.reducedMotion.matches });
        if (time - rendered > RENDER_MS) {
            rendered = time;
            render();
        }
        requestAnimationFrame(frame);
    }

    let fitted = 0;
    new ResizeObserver(() => {
        if (canvas.clientWidth === fitted) return;
        fitted = canvas.clientWidth;
        scene.fit(state);
        renderView();
    }).observe(canvas);
    scene.fit(state);
    scene.walkTo(0);
    render();
    requestAnimationFrame(frame);
})();
