(() => {
    const get = id => document.getElementById('fleet-' + id);
    const lobby = get('lobby');
    const game = get('game');
    let error = get('error');
    let sizes = [];
    const shipNames = ['Carrier', 'Battleship', 'Destroyer', 'Submarine', 'Patrol boat'];
    let room = null;
    let watching = null;
    let announced = null;
    const soundButton = get('sound');
    const soundKey = 'hbHubBattleshipsSound';
    let soundOn = true;
    let audio;
    let noise;
    let resultTimer;
    try { soundOn = localStorage.getItem(soundKey) !== 'off'; } catch { /* Storage is optional. */ }

    function renderSound() {
        soundButton.setAttribute('aria-pressed', String(soundOn));
        soundButton.title = soundOn ? 'Mute sound' : 'Enable sound';
    }

    // Audio contexts must start on a user gesture, including after a page reload.
    function unlockAudio() {
        if (!soundOn || audio?.state === 'running') return;
        try {
            audio ??= new AudioContext();
            if (audio.state === 'suspended') audio.resume().catch(() => {});
        } catch { /* The game also works without Web Audio. */ }
    }
    document.addEventListener('pointerdown', unlockAudio, {passive: true});
    document.addEventListener('keydown', unlockAudio);
    soundButton.onclick = () => {
        soundOn = !soundOn;
        try { localStorage.setItem(soundKey, soundOn ? 'on' : 'off'); } catch { /* Session only. */ }
        renderSound();
        if (soundOn) {
            unlockAudio();
            playSound('enabled');
        } else if (audio) {
            audio.close().catch(() => {});
            audio = noise = null;
        }
    };
    renderSound();

    // Short pitch sweeps and filtered noise give each outcome a distinct timbre.
    function playSound(kind, delay = 0) {
        if (!soundOn || !audio || document.hidden) return;
        const start = audio.currentTime + delay / 1000;
        function voice(type, from, to, duration, level, offset = 0) {
            const at = start + offset;
            const gain = audio.createGain();
            gain.gain.setValueAtTime(0, at);
            gain.gain.linearRampToValueAtTime(level, at + .008);
            gain.gain.exponentialRampToValueAtTime(.0001, at + duration);
            gain.connect(audio.destination);
            let source, pitch;
            if (type === 'noise') {
                if (!noise) {
                    noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
                    const samples = noise.getChannelData(0);
                    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
                }
                source = audio.createBufferSource();
                source.buffer = noise;
                const filter = audio.createBiquadFilter();
                filter.type = 'bandpass';
                pitch = filter.frequency;
                source.connect(filter).connect(gain);
            } else {
                source = audio.createOscillator();
                source.type = type;
                pitch = source.frequency;
                source.connect(gain);
            }
            pitch.setValueAtTime(from, at);
            pitch.exponentialRampToValueAtTime(to, at + duration);
            source.start(at);
            source.stop(at + duration);
        }
        if (kind === 'enabled') {
            voice('sine', 540, 810, .16, .08);
        } else if (kind === 'victory') {
            // Rising C-major fanfare with a sustained final chord.
            [392, 523.25, 659.25, 783.99, 1046.5].forEach((note, i) => {
                voice('triangle', note, note, i === 4 ? .95 : .35, .13, i * .13);
            });
            voice('sine', 523.25, 523.25, 1, .09, .52);
            voice('sine', 659.25, 659.25, .95, .06, .52);
        } else if (kind === 'defeat') {
            // A slower descending minor phrase.
            [392, 311.13, 261.63, 196].forEach((note, i) => {
                voice('sine', note, note * .98, i === 3 ? 1 : .55, .15, i * .23);
            });
            voice('triangle', 130.81, 130.81, 1, .07, .69);
        } else if (kind === 'shot') {
            voice('noise', 2400, 170, .22, .32);
            voice('triangle', 210, 48, .24, .24);
        } else if (kind === 'miss') {
            voice('noise', 4700, 650, .46, .22);
            voice('sine', 330, 820, .14, .09, .04);
            voice('sine', 540, 1120, .12, .05, .15);
        } else {
            voice('noise', 1500, 110, .42, .42);
            voice('sine', 146, 44, .45, .26);
            voice('triangle', 940, 510, .18, .07);
            if (kind === 'sunk') {
                voice('noise', 640, 75, .94, .42, .16);
                voice('triangle', 164, 38, 1.15, .26, .12);
                for (let i = 0; i < 4; i++) voice('sine', 290 - i * 44, 500 - i * 62, .2, .07, .35 + i * .12);
            }
        }
    }

    function animateShot(target, kind, delay = 0) {
        if (!target || document.hidden || window.hbHubEffects?.reducedMotion.matches ||
            (!window.hbHubEffects && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
        const effect = document.createElement('span');
        effect.className = 'fleet-fx fx-' + kind;
        effect.setAttribute('aria-hidden', 'true');
        effect.style.animationDelay = delay + 'ms';
        target.append(effect);
        setTimeout(() => effect.remove(), delay + 1200);
    }

    // Only compare consecutive snapshots of the same room. Depth changes and
    // initial loads never replay effects, and observers only use public marks.
    function playChanges(previous, firedHere) {
        if (!previous || document.hidden) return 0;
        let delay = 0;
        for (const own of [false, true]) {
            const key = own ? 'incoming' : 'outgoing';
            const shot = own ? room.lastIncoming : room.lastShot;
            const cell = shot?.cell ?? Object.keys(room[key]).find(i => !(i in previous[key]));
            if (cell == null || cell in previous[key] || !(cell in room[key])) continue;
            const panel = get(own ? 'defense' : 'maps');
            const plane = room.width ** 2;
            const layer = Math.floor(cell / plane);
            const target = layer === layers[own ? 'own' : 'enemy']
                ? panel.querySelector('.sea')?.children[cell % plane]
                : panel.querySelectorAll('.depth-picker button')[layer];
            if (own || !firedHere) playSound('shot', delay);
            animateShot(target, 'shot', delay);
            const outcome = shot?.outcome === 'Sunk!' ? 'sunk' : room[key][cell] === 'hit' ? 'hit' : 'miss';
            playSound(outcome, delay + 160);
            animateShot(target, outcome, delay + 160);
            delay += outcome === 'sunk' ? 800 : 480;
        }
        return delay ? delay + 200 : 0;
    }

    function announceResult(previous, delay) {
        if (room.watching || !room.result || announced === room.id) return;
        announced = room.id;
        const won = room.result === 'You won!';
        const dialog = get('result');
        dialog.classList.toggle('defeat', !won);
        get('result-title').textContent = won ? 'Victory!' : 'Defeat';
        if (!won) {
            get('summary').textContent = room.opponent + ' sank your fleet in ' + Object.keys(room.incoming).length + ' shots.';
        } else {
            get('summary').textContent = Object.keys(room.sunk).length === sizes.length
                ? 'You sank the entire fleet in ' + Object.keys(room.outgoing).length + ' shots!'
                : room.opponent + ' left the game.';
        }
        resultTimer = setTimeout(() => {
            dialog.showModal();
            if (previous && !previous.result) playSound(won ? 'victory' : 'defeat');
        }, delay);
    }

    function listGames(key, entries = []) {
        const list = get(key);
        const prefix = key === 'rooms' ? '' : key + '-';
        list.replaceChildren();
        get(prefix + 'count').textContent = entries.length || '';
        get(prefix + 'empty').hidden = entries.length > 0;
        if (key === 'rooms') get('empty').textContent = 'No public games waiting for players right now.';
        for (const entry of entries) {
            const row = document.createElement('li');
            row.className = 'lobby-room';
            const info = document.createElement('div');
            info.className = 'lobby-room-text';
            const name = document.createElement('strong');
            name.className = 'lobby-room-name';
            name.textContent = key === 'watch' ? entry.userName + ' vs ' + entry.opponent : entry.userName;
            const label = document.createElement('span');
            label.className = 'lobby-hint';
            label.textContent = entry.roomView + (key === 'watch' ? ' · In progress' : ' · 1/2 players');
            info.append(name, label);
            const join = document.createElement('button');
            join.className = 'btn btn-compact btn-game btn-primary';
            join.textContent = key === 'watch' ? 'Watch' : 'Join';
            join.onclick = () => send(key === 'watch' ? 'watch' : 'join', {id: Number(entry.roomId), view: entry.roomView});
            row.append(info, join);
            list.append(row);
        }
    }

    function showLobby() {
        clearTimeout(resultTimer);
        watching = room = null;
        last = '';
        game.hidden = true;
        error = get('error');
        lobby.hidden = false;
        get('join').reset();
        get('invite').reset();
        get('result').close();
    }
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
                    if (action === 'watch' && watching) showLobby();
                    if (action === 'spectators') get('spectators').checked = room.spectators;
                    error.textContent = data.error;
                    return;
                }
                if (action !== 'poll' || error.dataset.network) error.textContent = '';
                delete error.dataset.network;
                const key = JSON.stringify(data);
                if ((action === 'poll' || action === 'watch') && key === last) return;
                last = key;
                if (data.id) {
                    if (room?.id !== data.id) {
                        lines = [];
                        step = 1;
                        layers.own = layers.enemy = 0;
                    }
                    if (data.watching) watching = extra;
                    if (action === 'invite') {
                        error.textContent = 'Invitation sent.';
                        get('invite').reset();
                    }
                    const previous = room?.id === data.id ? room : null;
                    room = data;
                    sizes = data.sizes;
                    view = data.view;
                    lobby.hidden = true;
                    game.hidden = false;
                    error = get('notice');
                    document.getElementById('fleet').classList.toggle('depth', view === '3D' && !(data.depth > 1));
                    render(previous);
                    const delay = playChanges(previous, action === 'move');
                    announceResult(previous, delay);
                } else {
                    if (room) showLobby();
                    for (const key of ['rooms', 'watch', 'invites']) listGames(key, data[key]);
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
        arrow.classList.add('ui-rotate');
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

    function modelName(index) {
        return sizes.length === 5 ? shipNames[index] : ({4: 'Battleship', 3: 'Destroyer', 2: 'Patrol boat'})[sizes[index]];
    }

    // Top-down silhouettes in units of 100 per square. All artwork faces right.
    function hull(model) {
        if (model === 'Carrier') {
            return `<path d="M8 16H178L215 6H417L490 24V76L457 89H22L8 76Z" fill="#8095aa" stroke="#132f46" stroke-width="6"/>
                <path d="M21 27L464 21V72L21 79Z" fill="#344c66"/>
                <path d="M29 33H470M29 72L463 66" stroke="#f9faf3" stroke-width="3"/>
                <path d="M33 53L460 47" stroke="#ffce55" stroke-width="4" stroke-dasharray="17 10"/>
                <path d="M42 37V68M51 37V68M60 37V68M442 32V62M451 32V62" stroke="white" stroke-width="4"/>
                <rect x="232" y="7" width="93" height="23" rx="6" fill="#dbeaf2" stroke="#203b50" stroke-width="4"/>
                <path d="M250 19H305" stroke="#287392" stroke-width="8"/>
                ${[100,160,346,401].map(x => `<path transform="translate(${x} 60) rotate(-24)" d="M-21 -4H-4L-9 -21H-1L9 -4L24 0L9 4L-1 21H-9L-4 4H-21Z" fill="#f3f6f9" stroke="#213848" stroke-width="2"/>`).join('')}`;
        }
        if (model === 'Submarine') {
            return `<path d="M34 50L14 12H39L65 40L80 50L65 60L39 88H14Z" fill="#728596" stroke="#0c2536" stroke-width="4"/>
                <path d="M7 50Q101 5 248 19C305 24 305 76 248 81Q101 95 7 50Z" fill="#16293a" stroke="#9fb4c5" stroke-width="4"/>
                <path d="M46 47Q145 16 251 27Q280 30 284 47Z" fill="#42586c"/>
                <rect x="132" y="34" width="71" height="32" rx="15" fill="#8599aa" stroke="#0d1f2c" stroke-width="4"/>
                <rect x="143" y="41" width="48" height="18" rx="8" fill="#23374a"/>
                <circle cx="181" cy="50" r="5" fill="#ffbc51"/>
                <path d="M237 22Q249 50 237 78" stroke="#ffb751" stroke-width="6" fill="none"/>`;
        }
        if (model === 'Patrol boat') {
            return `<path d="M16 17H115Q160 20 195 50Q160 80 115 83H16Z" fill="#f6eee0" stroke="#10334a" stroke-width="6"/>
                <path d="M128 23L151 31L126 79H101Z" fill="#f35627"/>
                <path d="M10 26V43M10 57V74" stroke="#172733" stroke-width="15"/>
                <rect x="45" y="26" width="63" height="48" rx="9" fill="#ff9a32" stroke="#753d24" stroke-width="4"/>
                <path d="M86 30H101V70H86Z" fill="#164361"/>
                <circle cx="157" cy="50" r="7" fill="#385163"/>`;
        }
        const heavy = model === 'Battleship';
        const length = heavy ? 400 : 300;
        const mid = length / 2;
        return `<g transform="translate(0 ${heavy ? 0 : 11}) scale(1 ${heavy ? 1 : .78})">
            <path d="M12 25L75 11H${length-115}Q${length-40} 15 ${length-5} 50Q${length-40} 85 ${length-115} 89H75L12 75Z"
                fill="${heavy ? '#93a3b2' : '#79c5cc'}" stroke="#102b41" stroke-width="6"/>
            <path d="M21 32L75 19H${length-103}L${length-26} 50H21Z" fill="#dbe4e9"/>
            <rect x="${mid-47}" y="22" width="90" height="56" rx="10" fill="#3c536c"/>
            <rect x="${mid+7}" y="18" width="29" height="64" rx="7" fill="#f4f4ed"/>
            <path d="M${mid+26} 27V73" stroke="#177d94" stroke-width="9"/>
            <circle cx="${mid-20}" cy="50" r="17" fill="#152b3c" stroke="#76899c" stroke-width="6"/>
            ${(heavy ? [57,118,282,341] : [59,236]).map(x => `<g transform="translate(${x} 50) rotate(${x < mid ? 180 : 0})">
                <path d="M0 -7H38M0 7H38" stroke="#283b4c" stroke-width="5"/>
                <rect x="-20" y="-19" width="38" height="38" rx="12" fill="#65798c" stroke="#273d52" stroke-width="4"/>
                <path d="M-11 -9H10" stroke="#bccddc" stroke-width="5"/></g>`).join('')}</g>`;
    }

    function vessel(cells, preview = false, index = lines.length) {
        const w = room.width;
        const angle = [1, w, -1, -w].indexOf(cells[1] - cells[0]) * 90;
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('viewBox', '0 0 ' + w * 100 + ' ' + w * 100);
        svg.setAttribute('aria-hidden', 'true');
        svg.setAttribute('class', preview ? 'vessel preview' : 'vessel');
        const x = (cells[0] % w) * 100 + 50;
        const y = (Math.floor(cells[0] / w) % w) * 100 + 50;
        svg.innerHTML = `<g transform="translate(${x} ${y}) rotate(${angle}) translate(-50 -50)">${hull(modelName(index))}</g>`;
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

    function draw(own, setup, previousShots) {
        const panel = document.createElement('section');
        const heading = document.createElement('h3');
        const shots = own ? room.incoming : room.outgoing;
        const hits = Object.values(shots).filter(value => value === 'hit').length;
        const title = room.watching ? room.players[own ? 0 : 1] : own ? 'Your fleet' : 'Enemy waters';
        heading.textContent = setup ? 'Your fleet' : title + ' · ' + hits + '/' + sizes.reduce((sum, size) => sum + size, 0) + ' hits';
        const ships = setup ? lines.flatMap(parts) : own ? room.ships ?? [] : [];
        const grid = document.createElement('div');
        grid.className = 'sea';
        const w = room.width;
        const cube = room.depth > 1;
        const flat = view === '2D' || cube;
        const side = own ? 'own' : 'enemy';
        const base = layers[side] * w * w;
        let offset = 0;
        const groups = sizes.map((length, index) => {
            if (!own) return room.sunk?.[index] ?? [];
            const group = ships.slice(offset, offset + length);
            offset += length;
            return group;
        });
        const sunk = groups.map(group => group.length > 0 && group.every(i => shots[i] === 'hit'));
        function markWreck(svg, index) {
            if (!sunk[index]) return;
            svg.classList.add('wreck');
            // Animate the final hit only, never a redraw or a depth change.
            if (previousShots && groups[index].some(i => previousShots[i] !== 'hit')) {
                svg.classList.add('sinking');
            }
        }
        if (flat) {
            grid.classList.add('chart');
            grid.style.gridTemplateColumns = 'repeat(' + w + ', 1fr)';
        }
        for (let i = base; i < base + w * w; i++) {
            const result = shots[i];
            const revealed = groups.findIndex(group => group.includes(i));
            const occupied = revealed >= 0;
            const active = setup ? (occupied || lines.length < sizes.length) :
                !room.watching && !own && !room.result && room.turn && room.ready && result === undefined;
            const tile = document.createElement(active ? 'button' : 'span');
            if (setup) {
                tile.dataset.cell = i;
                if (occupied) tile.dataset.ship = groups.findIndex(group => group.includes(i));
            }
            tile.className = result === 'hit' ? 'hit' : occupied ? 'ship' : result !== undefined ? 'miss' : '';
            if (sunk[revealed]) {
                tile.classList.add('sunk');
            } else if (result === 'hit') {
                const fire = document.createElement('span');
                fire.className = 'fleet-fire';
                fire.setAttribute('aria-hidden', 'true');
                fire.textContent = '🔥';
                tile.append(fire);
            } else tile.textContent = result === 'miss' ? '•' : result ?? '';
            tile.title = coordinate(i);
            if (occupied && !setup) {
                tile.title += ' · ' + modelName(revealed);
                if (sunk[revealed]) tile.title += ' · Sunk';
            }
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
            } else if (active) tile.onclick = () => {
                if (pending) return;
                playSound('shot');
                animateShot(tile, 'shot');
                send('move', {cell: i});
            };
            if (occupied && cube) {
                const group = groups.find(cells => cells.includes(i));
                if (Math.abs(group[1] - group[0]) === w * w) {
                    tile.classList.add('shaft');
                    tile.title += ' · Vertical ship';
                }
            }
            grid.append(tile);
        }
        if (flat) {
            groups.forEach((group, index) => {
                if (group.length && group.every(i => i >= base && i < base + w * w)) {
                    const ship = vessel(group, false, index);
                    markWreck(ship, index);
                    grid.append(ship);
                } else if (cube && group.some(i => i >= base && i < base + w * w)) {
                    // A vessel crossing layers occupies only one cell in this slice.
                    const cell = group.find(i => i >= base && i < base + w * w);
                    const icon = vessel(Array.from({length: group.length}, (_, i) => i), false, index);
                    icon.setAttribute('viewBox', '0 0 ' + group.length * 100 + ' 100');
                    icon.setAttribute('class', 'fleet-cross-section');
                    markWreck(icon, index);
                    grid.children[cell - base].append(icon);
                }
            });
        }
        if (setup) groups.forEach((group, index) => attachArrow(grid, group, index, base));
        panel.append(heading);
        if (cube) panel.append(depthPicker(side, own ? ships : [], shots));
        panel.append(grid);
        const secondary = own && (room.watching || (!setup && room.ready && room.ships.length));
        get(secondary ? 'defense' : 'maps').append(panel);
    }

    function render(previous = null) {
        get('host').hidden = !room.host || !!room.result;
        get('invite').hidden = !!room.opponent;
        get('spectators').checked = !!room.spectators;
        get('exit').textContent = room.watching ? 'Stop watching' : room.result ? 'Back to lobby' : 'Leave game';
        get('setup').hidden = true;
        get('maps').replaceChildren();
        get('defense').replaceChildren();
        if (room.watching) {
            game.querySelector('h2').textContent = 'Watching · ' + view;
            get('log').textContent = room.result || room.players[room.turn] + ' to play';
            get('shots').textContent = 'Hits and misses only. Both fleets are hidden.';
            get('rules').textContent = 'Each player takes one shot per turn. The first to sink the opposing fleet wins.';
            draw(false, false);
            draw(true, false);
            return;
        }
        const setup = !room.ships.length && !room.result;
        const status = room.result || (setup ? 'Place your fleet' : !room.opponent ? 'Waiting for a player'
            : !room.ready ? 'Waiting for the other fleet' : room.turn ? 'Your turn' : 'Opponent’s turn');
        game.querySelector('h2').textContent = view + ' · ' + status;
        get('log').textContent = [room.code && 'Code ' + room.code, room.opponent && 'Against ' + room.opponent,
            setup && room.ready && 'Opponent ready'].filter(Boolean).join(' · ');
        get('setup').hidden = !setup;
        const wrecks = Object.keys(room.sunk ?? {}).map(i => modelName(Number(i)));
        if (wrecks.length) get('log').textContent += ' · Sunk: ' + wrecks.join(', ');
        get('shots').textContent = [['You', room.lastShot], ['Opponent', room.lastIncoming]]
            .filter(([, shot]) => shot)
            .map(([who, shot]) => who + ' · ' + coordinate(shot.cell) + ' · ' + shot.outcome).join('\n');
        get('rules').textContent = 'Place ' + sizes.length + ' ships of lengths ' + sizes.join(', ') +
            '. Take one shot per turn. Sink the entire opposing fleet to win.';
        if (setup) {
            const complete = lines.length === sizes.length;
            get('snap').textContent = '';
            const names = sizes.length === 5 ? shipNames : sizes.map(n => n + '-square ship');
            get('roster').replaceChildren(...sizes.map((size, k) => {
                const item = document.createElement('li');
                item.classList.toggle('ui-check', Boolean(lines[k]));
                item.textContent = names[k] + ' · ' + size;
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
            draw(false, false, previous?.outgoing);
        }
        if (setup || room.ships.length) draw(true, setup, previous?.incoming);
    }

    lobby.querySelectorAll('[data-ai]').forEach(button => {
        button.onclick = () => send('create', {type: 'ai', view: button.dataset.ai});
    });
    get('create').onsubmit = event => {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        send('create', {type: fields.get('type'), view: fields.get('view'), spectators: fields.has('spectators')});
    };
    get('join').onsubmit = event => {
        event.preventDefault();
        send(event.submitter?.value === 'watch' ? 'watch' : 'join', {code: get('code').value.trim()});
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
    get('invite').onsubmit = event => {
        event.preventDefault();
        send('invite', {name: get('invite').querySelector('input').value.trim()});
    };
    get('spectators').onchange = event => send('spectators', {on: event.target.checked ? 'on' : 'off'});
    get('return').onclick = () => send('leave');
    get('exit').onclick = () => {
        if (watching) {
            if (!pending) {
                showLobby();
                send('poll');
            }
            return;
        }
        if (room.result || !room.opponent || confirm('Leave this game and concede?')) send('leave');
    };
    send('poll');
    setInterval(() => {
        if (document.hidden) return;
        if (watching && !room.result) send('watch', watching);
        else if (!lobby.hidden || (room && !room.result && room.code)) send('poll');
    }, 2500);
})();
