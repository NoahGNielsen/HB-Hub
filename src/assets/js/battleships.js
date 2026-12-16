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

    function place(cell) {
        if (pending || lines.length === 3) return;
        const line = [cell, step];
        const used = lines.flatMap(parts);
        const offset = step === 1 ? cell % 8 : Math.floor(cell / 8);
        if (offset + sizes[lines.length] > 8 || parts(line, lines.length).some(i => used.includes(i))) {
            error.textContent = 'Choose a clear space inside the grid.';
            return;
        }
        error.textContent = '';
        lines.push(line);
        render();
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
        for (let i = 0; i < 64; i++) {
            const result = shots[i];
            const occupied = own && ships.includes(i);
            const active = setup ? !occupied && lines.length < 3 :
                !own && !room.result && room.turn && room.ready && result === undefined;
            const tile = document.createElement(active ? 'button' : 'span');
            tile.className = result === 'hit' ? 'hit' : occupied ? 'ship' : result !== undefined ? 'miss' : '';
            tile.textContent = result === 'hit' ? '×' : result ?? '';
            tile.title = 'ABCDEFGH'[i % 8] + (Math.floor(i / 8) + 1);
            tile.setAttribute('aria-label', tile.title + ' ' + (tile.className || 'unknown') + ' ' + tile.textContent);
            if (active) tile.onclick = () => setup ? place(i) : send('move', {cell: i});
            grid.append(tile);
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
            get('guide').textContent = complete ? 'Check your layout, then confirm.' :
                'Select the first square of your ' + sizes[lines.length] + '-square ship. It extends ' + (step === 1 ? 'right →' : 'down ↓');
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
    get('rotate').onclick = () => { step = step === 1 ? 8 : 1; render(); };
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
