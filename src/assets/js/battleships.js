(() => {
    const get = id => document.getElementById('fleet-' + id);
    const lobby = get('lobby');
    const game = get('game');
    let error = get('error');
    let sizes = [];
    const shipNames = ['Carrier', 'Battleship', 'Destroyer', 'Submarine', 'Patrol boat'];
    let room = null;
    let view = '2D';
    let lines = [];
    let step = 1;
    const layers = {own: 0, enemy: 0};
    let pending = false;
    let polling = false;
    let last = '';

    // Queue clicks behind an outstanding poll so an old reply cannot undo a move.
    let queue = Promise.resolve();
    function send(action, extra = {}) {
        if (pending || (polling && action === 'poll')) return;
        if (action === 'poll') polling = true;
        const body = JSON.stringify({action, view, id: room?.id, ...extra});
        if (action !== 'poll') pending = true;
        queue = queue.then(async () => {
            try {
                const response = await fetch('/games/battleships/play', {
                    method: 'POST', headers: {'Content-Type': 'application/json', Accept: 'application/json'}, body,
                    signal: AbortSignal.timeout(12000),
                });
                const data = await response.json();
                if (data.error) {
                    error.textContent = data.error;
                    return;
                }
                if (action !== 'poll' || error.dataset.network) error.textContent = '';
                delete error.dataset.network;
                const key = JSON.stringify(data);
                if (action === 'poll' && key === last) return;
                last = key;
                if (data.id) {
                    if (room?.id !== data.id) {
                        lines = [];
                        step = 1;
                        layers.own = layers.enemy = 0;
                    }
                    room = data;
                    sizes = data.sizes;
                    view = data.view;
                    lobby.hidden = true;
                    game.hidden = false;
                    error = get('notice');
                    document.getElementById('fleet').classList.toggle('depth', view === '3D' && !(data.depth > 1));
                    render();
                } else {
                    if (room) {
                        room = null;
                        game.hidden = true;
                        error = get('error');
                        lobby.hidden = false;
                        get('join').reset();
                    }
                    const list = get('rooms');
                    list.replaceChildren();
                    get('count').textContent = data.rooms.length || '';
                    get('empty').hidden = data.rooms.length > 0;
                    get('empty').textContent = 'No public games waiting for players right now. Open a public game to appear here.';
                    for (const entry of data.rooms) {
                        const row = document.createElement('li');
                        row.className = 'lobby-room';
                        const info = document.createElement('div');
                        info.className = 'lobby-room-text';
                        const name = document.createElement('strong');
                        name.className = 'lobby-room-name';
                        name.textContent = entry.userName;
                        const label = document.createElement('span');
                        label.className = 'lobby-hint';
                        label.textContent = entry.roomView + ' · 1/2 players';
                        info.append(name, label);
                        const join = document.createElement('button');
                        join.className = 'casino-btn casino-btn-primary';
                        join.textContent = 'Join';
                        join.onclick = () => send('join', {id: Number(entry.roomId), view: entry.roomView});
                        row.append(info, join);
                        list.append(row);
                    }
                }
            } catch {
                error.dataset.network = 'true';
                error.textContent = 'Could not load the game. Please try again.';
            } finally {
                if (action === 'poll') polling = false;
                else pending = false;
            }
        });
    }

    function parts([start, direction], index) {
        return Array.from({length: sizes[index]}, (_, k) => start + k * direction);
    }

    function rotate(direction) {
        if (room.depth > 1) {
            const axes = [1, room.width, room.width ** 2, -1, -room.width, -(room.width ** 2)];
            return axes[(axes.indexOf(direction) + 1) % axes.length];
        }
        return Math.abs(direction) === 1 ? direction * room.width : -Math.sign(direction);
    }

    function coordinate(i) {
        const w = room.width;
        const square = 'ABCDEFGHIJ'[i % w] + (Math.floor(i / w) % w + 1);
        return room.depth > 1 ? square + ' · Depth ' + (1 + Math.floor(i / (w * w))) : square;
    }

    // Minimise squared distance from the requested starting cell. Keep the
    // requested axis and direction, preferring the current layer in a tie.
    function nearest(cell, direction, index) {
        const w = room.width;
        const plane = w * w;
        const used = new Set(lines.flatMap((line, k) => k === index ? [] : parts(line, k)));
        const stride = Math.abs(direction);
        const limit = stride === plane ? room.depth : w;
        const delta = Math.sign(direction) * (sizes[index] - 1);
        const z = Math.floor(cell / plane);
        let best = null;
        let distance = Infinity;
        let layerChange = Infinity;
        for (let start = 0; start < plane * room.depth; start++) {
            const end = Math.floor(start / stride) % limit + delta;
            if (end < 0 || end >= limit || used.has(start)) continue;
            const dz = Math.abs(Math.floor(start / plane) - z);
            const dx = start % w - cell % w;
            const dy = Math.floor(start / w) % w - Math.floor(cell / w) % w;
            const score = dx * dx + dy * dy + dz * dz;
            if (score > distance || (score === distance && dz >= layerChange)) continue;
            const candidate = [start, direction];
            if (parts(candidate, index).some(i => used.has(i))) continue;
            if (!score) return candidate;
            best = candidate;
            distance = score;
            layerChange = dz;
        }
        return best;
    }

    // Anchor each control inside an occupied square, so the adjacent water
    // remains available even when two vessels are touching.
    function attachArrow(grid, group, index, base) {
        const w = room.width;
        const visible = group.filter(i => i >= base && i < base + w * w);
        if (!visible.length) return;
        const cell = visible[0] - base;
        const arrow = document.createElement('button');
        arrow.className = 'turn-arrow';
        arrow.dataset.ship = index;
        arrow.textContent = '↻';
        arrow.title = 'Rotate ' + sizes[index] + '-square ship (R)';
        arrow.setAttribute('aria-label', arrow.title);
        arrow.setAttribute('aria-keyshortcuts', 'R');
        arrow.style.left = (cell % w + .5) * 100 / w + '%';
        arrow.style.top = (Math.floor(cell / w) + .05) * 100 / w + '%';
        arrow.onclick = () => place(null, index);
        grid.append(arrow);
    }

    function place(cell, index) {
        if (pending) return;
        const slot = index < 0 ? lines.length : index;
        const line = index < 0 ? nearest(cell, step, slot) : nearest(lines[index][0], rotate(lines[index][1]), index);
        if (!line) return;
        error.textContent = '';
        lines[slot] = line;
        layers.own = Math.floor(line[0] / (room.width ** 2));
        render();
    }

    // One transparent SVG per vessel. The ordered cells preserve orientation even
    // when two ships touch. Only the player's own cells are available here.
    function vessel(cells, preview = false) {
        const w = room.width;
        const d = cells[1] - cells[0];
        const angle = [1, w, -1, -w].indexOf(d) * 90;
        const length = cells.length * 100;
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('viewBox', '0 0 ' + w * 100 + ' ' + w * 100);
        svg.setAttribute('aria-hidden', 'true');
        svg.setAttribute('class', preview ? 'vessel preview' : 'vessel');
        const x = (cells[0] % w) * 100 + 50;
        const y = Math.floor(cells[0] / w) * 100 + 50;
        const deck = length - 60;
        svg.innerHTML = `
            <g transform="translate(${x} ${y}) rotate(${angle}) translate(-50 -50)">
                <path d="M12 19 Q4 50 12 81 H${deck} Q${length-19} 74 ${length-5} 50 Q${length-19} 26 ${deck} 19Z"
                      fill="#7293ab" stroke="#09283c" stroke-width="6"/>
                <path d="M19 26 H${deck} L${length-16} 50 H16Z" fill="#c6dae4"/>
                <path d="M21 32 H${deck} M21 68 H${deck}" stroke="#e5f6ff" stroke-width="3"/>
                <rect x="28" y="37" width="38" height="26" rx="5" fill="#24435b"/>
                <path d="M34 42H60 M34 50H60 M34 58H60" stroke="#9ebed2" stroke-width="3"/>
                ${cells.slice(2).map((_, i) => `<rect x="${90+i*100}" y="34" width="62" height="32" rx="7"
                    fill="#456579" stroke="#d4e6ed" stroke-width="4"/>`).join('')}
                <g transform="translate(${length-100} 50)">
                    <rect x="-24" y="-23" width="45" height="46" rx="9" fill="#ecf7f9" stroke="#426277" stroke-width="4"/>
                    <path d="M10 -16V16" stroke="#14607a" stroke-width="9"/>
                    <circle cx="-8" r="8" fill="#f3a347"/>
                </g>
            </g>`;
        return svg;
    }

    function showNextShip() {
        const length = sizes[lines.length];
        get('dock').hidden = !length;
        if (!length) return;
        const w = room.width;
        const vertical = Math.abs(step) === w;
        const direction = Math.abs(step) === w * w ? 1 : step;
        const origin = direction < 0 ? (1 - length) * direction : 0;
        const svg = vessel(Array.from({length}, (_, i) => origin + i * direction));
        svg.setAttribute('viewBox', vertical ? '0 0 100 ' + length * 100 : '0 0 ' + length * 100 + ' 100');
        svg.style.width = (vertical ? 30 : length * 36) + 'px';
        get('sample').replaceChildren(svg);
    }

    // Project the whole volume beside the depth controls. The selected slice
    // below it is the only board that accepts placements and shots.
    function depthPicker(side, ships, shots) {
        const panel = document.createElement('div');
        panel.className = 'depth-picker';
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('viewBox', '0 0 160 178');
        svg.setAttribute('aria-hidden', 'true');
        const choices = document.createElement('div');
        const w = room.width;
        const plane = w * w;
        const marks = Object.keys(shots).map(Number);
        const points = new Set([...ships, ...marks]);
        const polygons = [];
        for (let z = 0; z < room.depth; z++) {
            const selected = z === layers[side];
            const onLayer = i => Math.floor(i / plane) === z;
            const count = marks.filter(onLayer).length;
            const button = document.createElement('button');
            button.textContent = z + 1;
            button.setAttribute('aria-pressed', String(selected));
            button.title = 'Depth ' + (z + 1) + ' · ' + count + ' explored';
            button.className = marks.some(i => onLayer(i) && shots[i] === 'hit') ? 'damaged' :
                ships.some(onLayer) ? 'occupied' : count ? 'explored' : '';
            button.onclick = () => {
                layers[side] = z;
                error.textContent = '';
                render();
            };
            choices.append(button);
            const y = 33 + z * 12;
            const colour = selected ? '#65f5df' : '#5187a5';
            let slice = `<path d="M5 ${y}l75 -30 75 30 -75 30Z" fill="${colour}" fill-opacity="${selected ? .24 : .04}" stroke="${colour}" stroke-width="${selected ? 2 : .7}"/>`;
            for (const i of points) {
                if (!onLayer(i)) continue;
                const x = i % w;
                const row = Math.floor(i / w) % w;
                const hit = shots[i] === 'hit';
                const ship = ships.includes(i);
                slice += `<circle cx="${80 + 7.5 * (x - row)}" cy="${y - 27 + 3 * (x + row)}" r="${hit || ship ? 3 : 1.4}" fill="${hit ? '#ff935a' : ship ? '#70ffe4' : '#99bad9'}"/>`;
            }
            polygons.unshift(slice);
        }
        svg.innerHTML = polygons.join('');
        const controls = document.createElement('div');
        const label = document.createElement('strong');
        label.textContent = 'Depth ' + (layers[side] + 1) + ' / ' + room.depth;
        controls.append(label, choices);
        panel.append(svg, controls);
        return panel;
    }

    function draw(own, setup) {
        const panel = document.createElement('section');
        const heading = document.createElement('h3');
        const shots = own ? room.incoming : room.outgoing;
        const hits = Object.values(shots).filter(value => value === 'hit').length;
        heading.textContent = setup ? 'Your fleet' : (own ? 'Your fleet' : 'Enemy waters') + ' · ' + hits + '/' + sizes.reduce((sum, size) => sum + size, 0) + ' hits';
        const ships = setup ? lines.flatMap(parts) : room.ships;
        const grid = document.createElement('div');
        grid.className = 'sea';
        const w = room.width;
        const cube = room.depth > 1;
        const flat = view === '2D' || cube;
        const side = own ? 'own' : 'enemy';
        const base = layers[side] * w * w;
        let offset = 0;
        const groups = sizes.map(length => {
            const group = ships.slice(offset, offset + length);
            offset += length;
            return group;
        });
        if (flat) {
            grid.classList.add('chart');
            grid.style.gridTemplateColumns = 'repeat(' + w + ', 1fr)';
        }
        for (let i = base; i < base + w * w; i++) {
            const result = shots[i];
            const occupied = own && ships.includes(i);
            const active = setup ? (occupied || lines.length < sizes.length) :
                !own && !room.result && room.turn && room.ready && result === undefined;
            const tile = document.createElement(active ? 'button' : 'span');
            if (setup) {
                tile.dataset.cell = i;
                if (occupied) tile.dataset.ship = groups.findIndex(group => group.includes(i));
            }
            tile.className = result === 'hit' ? 'hit' : occupied ? 'ship' : result !== undefined ? 'miss' : '';
            tile.textContent = result === 'hit' ? '×' : result ?? '';
            tile.title = coordinate(i);
            if (flat && i < base + w) tile.dataset.col = tile.title[0];
            if (flat && i % w === 0) tile.dataset.row = String(1 + (i - base) / w);
            tile.setAttribute('aria-label', tile.title + ' ' + (tile.className || 'unknown') + ' ' + tile.textContent);
            if (active && setup) {
                const adding = lines.length < sizes.length;
                tile.onclick = () => place(i, adding ? -1 : Number(tile.dataset.ship));
                if (adding) {
                    const clear = () => {
                        grid.querySelector('.preview')?.remove();
                        grid.querySelectorAll('.snap-cell').forEach(node => node.classList.remove('snap-cell'));
                        get('snap').textContent = '';
                    };
                    tile.onmouseenter = tile.onfocus = () => {
                        clear();
                        const line = nearest(i, step, lines.length);
                        if (!line) return;
                        const cells = parts(line, lines.length);
                        get('snap').textContent = coordinate(line[0]) + ' → ' + coordinate(cells.at(-1));
                        if (flat && Math.abs(step) !== w * w) {
                            grid.append(vessel(cells, true));
                        } else {
                            for (const cell of cells) grid.children[cell - base]?.classList.add('snap-cell');
                            if (!grid.querySelector('.snap-cell')) grid.children[line[0] % (w * w)].classList.add('snap-cell');
                        }
                    };
                    tile.onmouseleave = tile.onblur = clear;
                }
            } else if (active) tile.onclick = () => send('move', {cell: i});
            if (occupied && cube) {
                const group = groups.find(cells => cells.includes(i));
                if (Math.abs(group[1] - group[0]) === w * w) {
                    tile.classList.add('shaft');
                    tile.title += ' · Vertical ship';
                }
            }
            grid.append(tile);
        }
        if (flat && own) {
            for (const group of groups) {
                if (group.length && group.every(i => i >= base && i < base + w * w)) grid.append(vessel(group));
            }
        }
        if (setup) groups.forEach((group, index) => attachArrow(grid, group, index, base));
        panel.append(heading);
        if (cube) panel.append(depthPicker(side, own ? ships : [], shots));
        panel.append(grid);
        const secondary = own && !setup && room.ready && room.ships.length;
        get(secondary ? 'defense' : 'maps').append(panel);
    }

    function render() {
        const setup = !room.ships.length && !room.result;
        const status = room.result || (setup ? 'Place your fleet' : !room.opponent ? 'Waiting for a player'
            : !room.ready ? 'Waiting for the other fleet' : room.turn ? 'Your turn' : 'Opponent’s turn');
        game.querySelector('h2').textContent = view + ' · ' + status;
        get('log').textContent = [room.code && 'Code ' + room.code, room.opponent && 'Against ' + room.opponent,
            setup && room.ready && 'Opponent ready'].filter(Boolean).join(' · ');
        get('setup').hidden = !setup;
        get('shots').textContent = [['You', room.lastShot], ['Opponent', room.lastIncoming]]
            .filter(([, shot]) => shot)
            .map(([who, shot]) => who + ' · ' + coordinate(shot.cell) + ' · ' + shot.outcome).join('\n');
        get('rules').textContent = 'Place ' + sizes.length + ' ships of lengths ' + sizes.join(', ') +
            '. Take one shot per turn. Sink the entire opposing fleet to win.';
        get('maps').replaceChildren();
        get('defense').replaceChildren();
        if (setup) {
            const complete = lines.length === sizes.length;
            get('snap').textContent = '';
            const names = sizes.length === 5 ? shipNames : sizes.map(n => n + '-square ship');
            get('roster').replaceChildren(...sizes.map((size, k) => {
                const item = document.createElement('li');
                item.textContent = (lines[k] ? '✓ ' : '') + names[k] + ' · ' + size;
                if (k === lines.length) item.setAttribute('aria-current', 'step');
                return item;
            }));
            const w = room.width;
            const direction = ['right →', 'down ↓', 'left ←', 'up ↑', 'deeper (+Z)', 'shallower (−Z)']
                [[1, w, -1, -w, w * w, -w * w].indexOf(step)];
            get('guide').textContent = complete ? 'Check your layout, then confirm.' :
                'Place ' + names[lines.length] + ' · ' + direction + '. Snaps to the nearest free position.';
            showNextShip();
            get('ready').disabled = !complete;
            get('undo').disabled = !lines.length;
            get('rotate').disabled = complete;
            get('vertical').hidden = !(room.depth > 1) || complete;
        } else if (room.ready && room.ships.length) {
            draw(false, false);
        }
        if (setup || room.ships.length) draw(true, setup);
    }

    lobby.querySelectorAll('[data-ai]').forEach(button => {
        button.onclick = () => send('create', {type: 'ai', view: button.dataset.ai});
    });
    get('create').onsubmit = event => {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        send('create', {type: fields.get('type'), view: fields.get('view')});
    };
    get('join').onsubmit = event => {
        event.preventDefault();
        send('join', {code: get('code').value.trim()});
    };
    document.addEventListener('keydown', event => {
        if (game.hidden || get('setup').hidden || pending || event.defaultPrevented ||
            event.repeat || event.ctrlKey || event.metaKey || event.altKey || event.key.toLowerCase() !== 'r' ||
            event.target.isContentEditable || event.target.closest('input, textarea, select, [role="textbox"]')) return;
        const maps = get('maps');
        const target = maps.querySelector('[data-cell]:hover, [data-ship]:hover') ||
            maps.querySelector('[data-cell]:focus, [data-ship]:focus');
        const index = target?.dataset.ship;
        const cell = target?.dataset.cell;
        const keyboard = target && target === document.activeElement;
        event.preventDefault();
        if (index !== undefined) place(null, Number(index));
        else if (lines.length < sizes.length) get('rotate').click();
        else place(null, lines.length - 1);
        const next = index !== undefined ? maps.querySelector('.turn-arrow[data-ship="' + index + '"]') :
            maps.querySelector('[data-cell="' + cell + '"]');
        if (keyboard) next?.focus({preventScroll: true});
        else if (next?.matches(':hover')) next.onmouseenter?.();
    });
    get('rotate').onclick = () => {
        step = view === '2D' || room.depth > 1 ? rotate(step) : (step === 1 ? 8 : 1);
        error.textContent = '';
        render();
    };
    get('vertical').onclick = () => {
        const plane = room.width ** 2;
        const sign = layers.own + sizes[lines.length] <= room.depth ? 1 : -1;
        step = Math.abs(step) === plane ? -step : sign * plane;
        error.textContent = '';
        render();
    };
    get('undo').onclick = () => { lines.pop(); error.textContent = ''; render(); };
    get('ready').onclick = () => send('place', {lines});
    get('exit').onclick = () => {
        if (room.result || !room.opponent || confirm('Leave this game and concede?')) send('leave');
    };
    send('poll');
    setInterval(() => {
        if (!document.hidden && (!lobby.hidden || (room && !room.result && room.code))) send('poll');
    }, 2500);
})();
