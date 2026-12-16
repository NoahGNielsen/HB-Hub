(() => {
    const get = id => document.getElementById('fleet-' + id);
    const menu = get('menu');
    const lobby = get('lobby');
    const game = get('game');
    const error = get('error');
    const sizes = [4, 3, 2];
    let room = null;
    let view = '2D';
    let lines = [];
    let step = 1;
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
                    }
                    room = data;
                    view = data.view;
                    menu.hidden = lobby.hidden = true;
                    game.hidden = false;
                    document.getElementById('fleet').classList.toggle('depth', view === '3D');
                    render();
                } else {
                    if (room) {
                        room = null;
                        game.hidden = true;
                        menu.hidden = false;
                    }
                    const list = get('rooms');
                    list.textContent = data.rooms.length ? '' : 'No public games waiting.';
                    for (const entry of data.rooms) {
                        const join = document.createElement('button');
                        join.textContent = 'Join ' + entry.userName;
                        join.onclick = () => send('join', {id: Number(entry.roomId)});
                        list.append(join);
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
        return Math.abs(direction) === 1 ? direction * room.width : -Math.sign(direction);
    }

    function fits(line, index) {
        const [cell, direction] = line;
        const w = room.width;
        const offset = Math.abs(direction) === 1 ? cell % w : Math.floor(cell / w);
        const end = offset + Math.sign(direction) * (sizes[index] - 1);
        const used = lines.flatMap((other, k) => k === index ? [] : parts(other, k));
        return end >= 0 && end < w && parts(line, index).every(i => !used.includes(i));
    }

    function place(cell, index) {
        if (pending) return;
        const line = index < 0 ? [cell, step] : [lines[index][0], rotate(lines[index][1])];
        const slot = index < 0 ? lines.length : index;
        if (!fits(line, slot)) {
            error.textContent = 'Not enough space. Try another direction or undo the placement.';
            return;
        }
        error.textContent = '';
        lines[slot] = line;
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

    function draw(own, setup) {
        const panel = document.createElement('section');
        const heading = document.createElement('h3');
        const shots = own ? room.incoming : room.outgoing;
        const hits = Object.values(shots).filter(value => value === 'hit').length;
        heading.textContent = setup ? 'Your fleet' : (own ? 'Your fleet' : 'Enemy waters') + ' · ' + hits + '/9 hits';
        const ships = setup ? lines.flatMap(parts) : room.ships;
        const grid = document.createElement('div');
        grid.className = 'sea';
        const w = room.width;
        const flat = view === '2D';
        const groups = [ships.slice(0, 4), ships.slice(4, 7), ships.slice(7, 9)];
        if (flat) {
            grid.classList.add('chart');
            grid.style.gridTemplateColumns = 'repeat(' + w + ', 1fr)';
        }
        for (let i = 0; i < w * w; i++) {
            const result = shots[i];
            const occupied = own && ships.includes(i);
            const active = setup ? (occupied ? flat : lines.length < 3) :
                !own && !room.result && room.turn && room.ready && result === undefined;
            const tile = document.createElement(active ? 'button' : 'span');
            tile.className = result === 'hit' ? 'hit' : occupied ? 'ship' : result !== undefined ? 'miss' : '';
            tile.textContent = result === 'hit' ? '×' : result ?? '';
            tile.title = 'ABCDEFGHIJ'[i % w] + (Math.floor(i / w) + 1);
            if (flat && i < w) tile.dataset.col = tile.title[0];
            if (flat && i % w === 0) tile.dataset.row = String(1 + i / w);
            tile.setAttribute('aria-label', tile.title + ' ' + (tile.className || 'unknown') + ' ' + tile.textContent);
            if (active && setup) {
                tile.onclick = () => place(i, groups.findIndex(group => group.includes(i)));
                if (flat && !occupied) {
                    const line = [i, step];
                    tile.onmouseenter = tile.onfocus = () => {
                        grid.querySelector('.preview')?.remove();
                        if (fits(line, lines.length)) grid.append(vessel(parts(line, lines.length), true));
                        else tile.classList.add('blocked');
                    };
                    tile.onmouseleave = tile.onblur = () => {
                        grid.querySelector('.preview')?.remove();
                        tile.classList.remove('blocked');
                    };
                }
            } else if (active) tile.onclick = () => send('move', {cell: i});
            grid.append(tile);
        }
        if (flat && own) {
            for (const group of groups) if (group.length) grid.append(vessel(group));
        }
        panel.append(heading, grid);
        get('maps').append(panel);
    }

    function render() {
        const setup = !room.ships.length && !room.result;
        const status = room.result || (setup ? 'Place your fleet' : !room.opponent ? 'Waiting for a player'
            : !room.ready ? 'Waiting for the other fleet' : room.turn ? 'Your turn' : 'Opponent’s turn');
        game.querySelector('h2').textContent = view + ' · ' + status;
        get('log').textContent = [room.code && 'Code ' + room.code, room.opponent && 'Against ' + room.opponent,
            setup && room.ready && 'Opponent ready'].filter(Boolean).join(' · ');
        get('setup').hidden = !setup;
        get('maps').replaceChildren();
        if (setup) {
            const complete = lines.length === 3;
            const direction = ['right →', 'down ↓', 'left ←', 'up ↑'][[1, room.width, -1, -room.width].indexOf(step)];
            get('guide').textContent = complete ? 'Check your layout, then confirm.' :
                'Select the first square of your ' + sizes[lines.length] + '-square ship. It extends ' + direction;
            if (view === '2D') get('guide').textContent += ' Tap a placed ship to rotate it.';
            get('ready').disabled = !complete;
            get('undo').disabled = !lines.length;
            get('rotate').disabled = complete;
        } else if (room.ready && room.ships.length) {
            draw(false, false);
        }
        if (setup || room.ships.length) draw(true, setup);
    }

    menu.querySelectorAll('button').forEach(button => {
        button.onclick = () => {
            if (pending) return;
            view = button.dataset.view;
            error.textContent = '';
            if (button.dataset.ai === 'yes') return send('create', {type: 'ai'});
            menu.hidden = true;
            lobby.hidden = false;
            lobby.querySelector('h2').textContent = view + ' · Online lobby';
            get('rooms').textContent = 'Loading…';
            last = '';
            send('poll');
        };
    });
    lobby.querySelectorAll('[data-type]').forEach(button => {
        button.onclick = () => send('create', {type: button.dataset.type});
    });
    lobby.querySelector('form').onsubmit = event => {
        event.preventDefault();
        send('join', {code: lobby.querySelector('input').value});
    };
    get('back').onclick = () => {
        lobby.hidden = true;
        menu.hidden = false;
        error.textContent = '';
    };
    get('rotate').onclick = () => { step = view === '2D' ? rotate(step) : (step === 1 ? 8 : 1); error.textContent = ''; render(); };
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
