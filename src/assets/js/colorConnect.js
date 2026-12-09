// Color Connect (games/color-connect/): draws the board, and handles drawing the lines (a drag with the mouse or a
// finger, or the arrow keys), the tools and the clock. The puzzles are made and checked on HB Hub's server
// (assets/php/games/colorConnect/colorConnect.php), so the leaderboard can trust them. It talks to
// games/color-connect/move (form-encoded POSTs with action=):
//   new (a new game on a level), hint (one colour's whole line), pause / resume (the server's clock, so the
//   leaderboard's time leaves out pauses and time away from the page, like the clock here) and solve (the lines,
//   checked once every pair is joined and every square filled).
// The page hands it what the server has in data-cc-state: {current: {game, level, puzzle, hints, ms} or null,
// best: {level: ms}}.
//
// A board is size x size squares, row by row (index = row * size + column). The puzzle is one character per square:
// '.' empty, or 'a', 'b', ... a dot of colour 0, 1, ... (each colour has two). A line ("path") is the list of squares
// it goes through, starting at one of its dots; it's joined when it ends on the other one. The lines you draw are kept
// in localStorage under STORAGE_KEY, so a game can be closed and picked up later in the same browser:
//   {game: {id, level, puzzle, paths: [[squares] per colour], ms: time played, hints, solved, resultText},
//    letters: whether the dots show their letter}
// Undo only lasts as long as the page.
(() => {
    const root = document.querySelector('[data-cc]');
    if (!root) return;

    const STORAGE_KEY = 'hbHubColorConnect';
    const MOVE_URL = '/games/color-connect/move';
    const BOARD_URL = '/games/color-connect/leaderboard';
    const LEVELS = { // HBHUB_COLOR_CONNECT_LEVELS
        easy: { name: 'Easy', size: 5 },
        medium: { name: 'Medium', size: 7 },
        hard: { name: 'Hard', size: 9 },
        expert: { name: 'Expert', size: 12 },
    };
    // The colours' names, for screen readers and the hint message; their looks are --cc-color-0... in colorConnect.css.
    // As many as HBHUB_COLOR_CONNECT_MAX_COLORS.
    const COLOR_NAMES = ['red', 'blue', 'green', 'yellow', 'orange', 'cyan', 'pink', 'purple', 'brown', 'white',
        'lime', 'teal', 'maroon', 'grey'];
    const RESULT = { solved: 1, hinted: 2, tooFast: 4 }; // gameResult in HBHub-ColorConnectGames
    const SAVE_EVERY_MS = 5000;
    const SOLVE_RETRIES = 5;
    const UNDO_LIMIT = 200;

    const board = root.querySelector('[data-cc-board]');
    const cover = root.querySelector('[data-cc-cover]');
    const coverText = root.querySelector('[data-cc-cover-text]');
    const resumeButton = root.querySelector('[data-cc-resume]');
    const timeText = root.querySelector('[data-cc-time]');
    const levelText = root.querySelector('[data-cc-level]');
    const pauseButton = root.querySelector('[data-cc-pause]');
    const message = root.querySelector('[data-cc-message]');
    const pairsText = root.querySelector('[data-cc-pairs]');
    const filledText = root.querySelector('[data-cc-filled]');
    const result = root.querySelector('[data-cc-result]');
    const resultText = root.querySelector('[data-cc-result-text]');
    const resultBoard = root.querySelector('[data-cc-result-board]');
    const leaderboardButton = root.querySelector('[data-cc-leaderboard]');
    const lettersState = root.querySelector('[data-cc-letters-state]');
    const lettersButton = root.querySelector('[data-cc-tool="letters"]');
    const confirmDialog = root.querySelector('[data-cc-confirm]');
    const confirmText = root.querySelector('[data-cc-confirm-text]');

    let serverState = {};
    try {
        serverState = JSON.parse(root.dataset.ccState || '{}') || {};
    } catch {
        // nothing from the server: a new game is started below
    }
    const best = serverState.best && typeof serverState.best === 'object' ? serverState.best : {};

    const boardUrl = (level) => `${BOARD_URL}?level=${encodeURIComponent(level)}`;
    const letterOf = (color) => String.fromCharCode(65 + color); // A, B, C...

    /**
     * A puzzle from the server as {size, dotColor: [per square: colour or -1], dots: [[square, square] per colour]}, or
     * null when it isn't one for that level.
     */
    function readPuzzle(text, level) {
        const size = LEVELS[level]?.size;
        if (!size || typeof text !== 'string' || text.length !== size * size || !/^[a-z.]+$/.test(text)) return null;
        const dotColor = [...text].map((ch) => (ch === '.' ? -1 : ch.charCodeAt(0) - 97));
        const dots = [];
        dotColor.forEach((color, i) => { if (color >= 0) (dots[color] ||= []).push(i); });
        if (dots.length > COLOR_NAMES.length || dots.some((pair) => !pair || pair.length !== 2)) return null;
        return { size, dotColor, dots };
    }

    // ---- The server ----

    /**
     * One POST to games/color-connect/move. Resolves with the answer, or rejects with an Error whose code is the
     * server's error ('gameOver', 'blocked', ...) or 'network'.
     */
    async function post(action, fields = {}, keepalive = false) {
        let response;
        try {
            response = await fetch(MOVE_URL, {
                method: 'POST',
                headers: { Accept: 'application/json' },
                body: new URLSearchParams({ action, ...fields }),
                keepalive,
            });
        } catch {
            throw Object.assign(new Error('network'), { code: 'network' });
        }
        const data = await response.json().catch(() => null);
        if (!response.ok || !data || data.error) {
            const code = data?.error || 'network';
            throw Object.assign(new Error(code), { code });
        }
        return data;
    }

    // Requests go one at a time, in order, so a pause and the carry on after it can't arrive the wrong way round
    let queue = Promise.resolve();
    const send = (action, fields, keepalive) => {
        const request = queue.catch(() => {}).then(() => post(action, fields, keepalive));
        queue = request;
        return request;
    };

    // ---- The saved game ----

    function load() {
        try {
            const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
            if (saved && typeof saved === 'object') return saved;
        } catch {
            // no storage, or something broken in it
        }
        return {};
    }

    const saved = load();
    const store = { game: saved.game ?? null, letters: saved.letters === true };

    function save() {
        if (game) {
            store.game = {
                id: game.id, level: game.level, puzzle: game.puzzle, paths: game.paths, ms: game.ms,
                hints: game.hints, solved: game.solved, resultText: game.resultText,
            };
        }
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
        } catch {
            // no storage: the lines only last as long as the page
        }
    }

    /**
     * Saved lines, checked against the puzzle: each a list of squares on the board, starting on one of its colour's
     * dots, each next to the one before, no square twice, through no other dot. A line that breaks any of that is
     * cut where it does (or dropped), so a broken save can't break the game.
     */
    function cleanPaths(paths, puzzle) {
        const { size, dotColor, dots } = puzzle;
        const used = new Set();
        return dots.map((pair, color) => {
            const path = Array.isArray(paths?.[color]) ? paths[color] : [];
            const clean = [];
            for (const raw of path) {
                const i = Number(raw);
                const last = clean[clean.length - 1];
                const ok = Number.isInteger(i) && i >= 0 && i < size * size && !used.has(i)
                    && (clean.length === 0 ? pair.includes(i) : touching(last, i, size) && !isJoined(clean, pair))
                    && (dotColor[i] === -1 || dotColor[i] === color);
                if (!ok) break;
                clean.push(i);
                used.add(i);
            }
            return clean;
        });
    }

    /**
     * The game to play: the server's game being played, with the lines from this browser when it has the same game
     * saved. Or the last solved game saved here, to show (when nothing is being played). Null for neither.
     */
    function startingGame() {
        const kept = store.game && typeof store.game === 'object' ? store.game : null;
        const current = serverState.current;
        if (current && LEVELS[current.level]) {
            const puzzle = readPuzzle(current.puzzle, current.level);
            if (puzzle) {
                const same = kept && kept.id === current.game && kept.puzzle === current.puzzle;
                return {
                    id: current.game, level: current.level, puzzle: current.puzzle, ...puzzle,
                    paths: cleanPaths(same ? kept.paths : null, puzzle),
                    ms: Math.max(0, Number(current.ms) || 0), hints: Math.max(0, Number(current.hints) || 0),
                    solved: false, resultText: '',
                };
            }
        }
        if (kept && kept.solved === true && LEVELS[kept.level]) {
            const puzzle = readPuzzle(kept.puzzle, kept.level);
            if (puzzle) {
                return {
                    id: kept.id, level: kept.level, puzzle: kept.puzzle, ...puzzle,
                    paths: cleanPaths(kept.paths, puzzle),
                    ms: Math.max(0, Number(kept.ms) || 0), hints: Math.max(0, Number(kept.hints) || 0),
                    solved: true, resultText: typeof kept.resultText === 'string' ? kept.resultText : '',
                };
            }
        }
        return null;
    }

    // ---- Lines ----

    function touching(a, b, size) {
        return (Math.floor(a / size) === Math.floor(b / size) && Math.abs(a - b) === 1) || Math.abs(a - b) === size;
    }

    // Whether a line goes from one of its dots to the other
    const isJoined = (path, pair) => path.length > 1
        && ((path[0] === pair[0] && path[path.length - 1] === pair[1]) || (path[0] === pair[1] && path[path.length - 1] === pair[0]));

    const copyPaths = (paths) => paths.map((path) => path.slice());
    const samePaths = (a, b) => a.length === b.length && a.every((path, c) => path.length === b[c].length && path.every((i, k) => i === b[c][k]));
    const pathsText = () => game.paths.map((path) => path.join(',')).join(';');

    /**
     * Lines $paths with $path put in for $color: every other line is cut just before the first square $path goes
     * through. Drawing never goes onto another line (step()), so only a hint's line cuts anything. Returns the new
     * lines.
     */
    function withPath(paths, color, path) {
        const taken = new Set(path);
        return paths.map((other, c) => {
            if (c === color) return path.slice();
            const cut = other.findIndex((i) => taken.has(i));
            return cut < 0 ? other.slice() : other.slice(0, cut);
        });
    }

    // ---- The game ----

    let game = null;
    let cells = [];
    let cursor = 0; // the square the keyboard is on
    let drag = null; // a line being drawn: {color, before: the lines when it started, path, pointer: the pointer's id or null}
    let lastColor = -1; // the colour drawn last, for the hint
    let paused = false;
    let busy = false; // waiting on the server for a new game, a hint or the check, so nothing else can be done
    let ended = ''; // why the game can't go on (ended in another tab, games closed), shown on the cover
    let undo = []; // the lines before each change
    let runningSince = 0; // performance.now() when the clock last started, 0 while stopped
    let serverRunning = null; // whether the server's clock was last told to run (null: not known yet)
    let lastSave = 0;
    let messageTimer = 0;

    // The squares, made again whenever the board's size changes
    function buildBoard() {
        const size = game.size;
        if (cells.length === size * size) return;
        board.replaceChildren();
        board.className = `cc-board is-size-${size}`;
        cells = [];
        for (let i = 0; i < size * size; i++) {
            if (i % size === 0) {
                const row = document.createElement('div');
                row.className = 'cc-row';
                row.setAttribute('role', 'row');
                board.append(row);
            }
            const cell = document.createElement('div');
            cell.className = 'cc-cell';
            cell.id = `cc-cell-${i}`;
            cell.setAttribute('role', 'gridcell');
            const vertical = document.createElement('span');
            vertical.className = 'cc-pipe-v';
            const horizontal = document.createElement('span');
            horizontal.className = 'cc-pipe-h';
            const node = document.createElement('span');
            node.className = 'cc-node';
            const dot = document.createElement('span');
            dot.className = 'cc-dot';
            cell.append(vertical, horizontal, node, dot);
            board.lastElementChild.append(cell);
            cells.push(cell);
        }
    }

    function say(text, keepFor = 2500) {
        clearTimeout(messageTimer);
        message.textContent = text;
        if (keepFor) messageTimer = setTimeout(() => { message.textContent = ''; }, keepFor);
    }

    const formatTime = (ms) => {
        const seconds = Math.floor(ms / 1000);
        const h = Math.floor(seconds / 3600);
        const m = Math.floor(seconds / 60) % 60;
        const s = String(seconds % 60).padStart(2, '0');
        return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
    };

    const playedMs = () => game.ms + (runningSince ? performance.now() - runningSince : 0);
    const isPlaying = () => game && !game.solved && !ended;
    const canPlay = () => isPlaying() && !paused && !busy;

    /**
     * What to say when the server says no: the game was ended elsewhere, or the games are closed to the user. Returns
     * whether it was one of those (otherwise it's a hiccup to try again).
     */
    function endedBy(error) {
        const reasons = {
            gameOver: 'This game was ended, maybe by a new one in another tab. Pick a level above for a new one.',
            notFound: 'This game is gone. Pick a level above for a new one.',
            blocked: 'Games are blocked for you right now.',
            closed: 'Games aren\'t open right now.',
        };
        if (!reasons[error?.code]) return false;
        ended = reasons[error.code];
        if (game && runningSince) game.ms = playedMs();
        runningSince = 0;
        serverRunning = false;
        busy = false;
        drag = null;
        store.game = null; // nothing to pick up later
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(store)); } catch { /* no storage */ }
        draw();
        return true;
    }

    // The clock runs while a game is being played, the page is on screen and it isn't paused. The server's clock is
    // told to stop and start with it (the stop with keepalive, as it's often sent as the page is being closed).
    function updateClock() {
        const shouldRun = isPlaying() && !busy && !paused && document.visibilityState === 'visible';
        if (shouldRun && !runningSince) runningSince = performance.now();
        if (!shouldRun && runningSince) {
            game.ms = playedMs();
            runningSince = 0;
            save();
        }
        timeText.textContent = formatTime(game ? playedMs() : 0);

        // A check that's under way stops the server's clock by itself, so it isn't paused for that
        if (!isPlaying() || busy || serverRunning === shouldRun) return;
        serverRunning = shouldRun;
        const id = game.id;
        send(shouldRun ? 'resume' : 'pause', { game: id }, !shouldRun)
            .then((answer) => {
                // The server's time is the one that counts, so the clock here follows it
                if (game?.id !== id || !Number.isFinite(answer.ms)) return;
                game.ms = answer.ms;
                if (runningSince) runningSince = performance.now();
                timeText.textContent = formatTime(playedMs());
            })
            .catch((error) => {
                if (game?.id !== id || endedBy(error)) return;
                serverRunning = null; // try again with the next change
            });
    }

    // How far along the board is: joined pairs, and squares with a line (or dot) in them
    function progress() {
        const joined = game.paths.filter((path, c) => isJoined(path, game.dots[c])).length;
        const filled = new Set(game.paths.flat());
        game.dots.forEach((pair) => pair.forEach((i) => filled.add(i)));
        return { joined, filled: filled.size, total: game.size * game.size };
    }

    function draw() {
        drawBest();
        if (!game) {
            cover.hidden = !ended;
            if (ended) { coverText.textContent = ended; resumeButton.hidden = true; }
            return;
        }
        buildBoard();
        const { size } = game;
        // Which colour each square is, and which way its line goes out of it
        const colorAt = new Array(size * size).fill(-1);
        const links = new Array(size * size).fill('');
        const linkTo = (from, to) => ({ [-size]: ' is-up', [size]: ' is-down', [-1]: ' is-left', [1]: ' is-right' })[to - from] || '';
        game.paths.forEach((path, color) => {
            path.forEach((i, k) => {
                colorAt[i] = color;
                if (k > 0) links[i] += linkTo(i, path[k - 1]);
                if (k < path.length - 1) links[i] += linkTo(i, path[k + 1]);
            });
        });
        const joined = game.dots.map((pair, c) => isJoined(game.paths[c], pair));
        const drawing = drag ? drag.color : -1;

        cells.forEach((cell, i) => {
            const dot = game.dotColor[i];
            const color = dot >= 0 ? dot : colorAt[i];
            const path = color >= 0 ? game.paths[color] : null;
            const isHead = !!path && path.length > 0 && path[path.length - 1] === i && !joined[color];
            let name = 'cc-cell';
            if (color >= 0) name += ` cc-c${color}`;
            if (colorAt[i] >= 0) name += ` is-filled${links[i]}`;
            if (dot >= 0) name += ' is-dot';
            if (color >= 0 && joined[color]) name += ' is-joined';
            if (isHead && path.length > 1) name += ' is-head';
            if (color >= 0 && color === drawing) name += ' is-drawing';
            if (i === cursor) name += ' is-cursor';
            cell.className = name;
            cell.lastElementChild.textContent = dot >= 0 && store.letters ? letterOf(dot) : '';

            const where = `Row ${Math.floor(i / size) + 1}, column ${(i % size) + 1}`;
            if (dot >= 0) {
                cell.setAttribute('aria-label', `${where}: ${COLOR_NAMES[dot]} dot ${letterOf(dot)}${joined[dot] ? ', joined' : ''}`);
            } else if (colorAt[i] >= 0) {
                cell.setAttribute('aria-label', `${where}: ${COLOR_NAMES[colorAt[i]]} line`);
            } else {
                cell.setAttribute('aria-label', `${where}: empty`);
            }
        });
        board.setAttribute('aria-activedescendant', `cc-cell-${cursor}`);

        const done = progress();
        pairsText.textContent = `${done.joined}/${game.dots.length}`;
        filledText.textContent = `${Math.floor((done.filled / done.total) * 100)}%`;

        const locked = !isPlaying() || paused || busy;
        root.querySelectorAll('[data-cc-tool]').forEach((button) => { button.disabled = locked && button !== lettersButton; });
        lettersState.textContent = store.letters ? 'on' : 'off';
        lettersButton.setAttribute('aria-pressed', String(store.letters));
        lettersButton.classList.toggle('is-on', store.letters);
        levelText.textContent = `${LEVELS[game.level].name} ${size}×${size}`;
        pauseButton.disabled = !isPlaying() || busy;
        pauseButton.textContent = paused ? 'Carry on' : 'Pause';
        pauseButton.setAttribute('aria-pressed', String(paused));
        if (ended) {
            coverText.textContent = ended;
            resumeButton.hidden = true;
        }
        cover.hidden = !paused && !ended;
        board.classList.toggle('is-paused', paused || !!ended);
        board.classList.toggle('is-solved', game.solved);
        result.hidden = !game.solved;
        if (game.solved) {
            resultText.textContent = game.resultText || `You solved this ${LEVELS[game.level].name} puzzle in ${formatTime(game.ms)}.`;
            resultBoard.href = boardUrl(game.level);
        }
        leaderboardButton?.setAttribute('href', boardUrl(game.level));
    }

    function drawBest() {
        root.querySelectorAll('[data-cc-best]').forEach((span) => {
            const level = span.dataset.ccBest;
            span.textContent = best[level] ? `Best ${formatTime(best[level])}` : 'No wins yet';
            span.closest('.cc-level').classList.toggle('is-active', game?.level === level && isPlaying());
        });
    }

    function remember(paths) {
        undo.push(copyPaths(paths));
        if (undo.length > UNDO_LIMIT) undo.shift();
    }

    // ---- Drawing a line ----

    /**
     * Starts drawing at square $i: from a dot, a new line for its colour (the old one goes); from the middle of a
     * line, that line carries on from there. Returns whether it started (not on an empty square).
     */
    function startDrawing(i, pointer = null) {
        if (!canPlay()) return false;
        const dot = game.dotColor[i];
        let color = dot;
        let path;
        if (dot >= 0) {
            path = [i];
        } else {
            color = game.paths.findIndex((line) => line.includes(i));
            if (color < 0) return false;
            path = game.paths[color].slice(0, game.paths[color].indexOf(i) + 1);
        }
        drag = { color, before: copyPaths(game.paths), path, pointer };
        game.paths = withPath(drag.before, color, path);
        cursor = i;
        draw();
        return true;
    }

    /**
     * The line being drawn goes one step to square $to: back along itself (shorter), or on to a square next to its
     * end. It can't go onto another colour's line: that has to be shortened or cleared first, so a line you've
     * already drawn is never cut by drawing over it. Returns whether it went.
     */
    function step(to) {
        const { color, path } = drag;
        const back = path.indexOf(to);
        if (back >= 0) {
            path.length = back + 1;
        } else {
            const end = path[path.length - 1];
            if (!touching(end, to, game.size) || isJoined(path, game.dots[color])) return false;
            const dot = game.dotColor[to];
            if (dot >= 0 && dot !== color) return false; // another colour's dot is in the way
            if (drag.before.some((line, c) => c !== color && line.includes(to))) return false; // another colour's line is in the way
            path.push(to);
        }
        game.paths = withPath(drag.before, color, path);
        return true;
    }

    // The line being drawn heads for square $target one step at a time (a fast drag can skip squares), stopping where
    // it can't go on
    function drawTo(target) {
        if (!drag) return;
        let moved = false;
        for (let guard = 0; guard < game.size * 2; guard++) {
            const end = drag.path[drag.path.length - 1];
            if (end === target) break;
            if (drag.path.includes(target)) { moved = step(target) || moved; break; }
            const rowDiff = Math.floor(target / game.size) - Math.floor(end / game.size);
            const colDiff = (target % game.size) - (end % game.size);
            // The longer way first; on a diagonal, the other way if that one's blocked
            const down = end + Math.sign(rowDiff) * game.size;
            const across = end + Math.sign(colDiff);
            const [first, second] = Math.abs(rowDiff) >= Math.abs(colDiff) ? [down, across] : [across, down];
            if (!step(first) && !(rowDiff && colDiff && step(second))) break;
            moved = true;
        }
        if (moved) {
            cursor = drag.path[drag.path.length - 1];
            draw();
        }
    }

    // Lets go of the line being drawn: it's an undo step if anything changed, and the board is checked
    function stopDrawing() {
        if (!drag) return;
        const { before, color } = drag;
        drag = null;
        lastColor = color;
        if (samePaths(before, game.paths)) {
            draw();
            return;
        }
        remember(before);
        if (isJoined(game.paths[color], game.dots[color])) say(`${COLOR_NAMES[color][0].toUpperCase()}${COLOR_NAMES[color].slice(1)} joined.`, 1500);
        changed();
    }

    function takeBack() {
        if (!canPlay()) return;
        const last = undo.pop();
        if (!last) { say('Nothing to undo.'); return; }
        game.paths = last;
        changed(false);
    }

    function clearBoard() {
        if (!canPlay() || game.paths.every((path) => path.length === 0)) return;
        remember(game.paths);
        game.paths = game.dots.map(() => []);
        say('Board cleared. Undo brings it back.');
        changed(false);
    }

    // Asks the server for the whole line of the colour drawn last (or a random one if that's right already)
    async function hint() {
        if (!canPlay()) return;
        busy = true;
        draw();
        updateClock();
        const id = game.id;
        try {
            const answer = await send('hint', { game: id, color: lastColor, paths: pathsText() });
            if (game?.id !== id) return;
            busy = false;
            const color = answer.color;
            const path = Array.isArray(answer.path) ? answer.path.map(Number) : [];
            if (!game.dots[color] || !isJoined(path, game.dots[color])) throw Object.assign(new Error('badRequest'), { code: 'badRequest' });
            remember(game.paths);
            game.paths = withPath(game.paths, color, path);
            game.hints = answer.hints;
            lastColor = color;
            say(`Hint: the ${COLOR_NAMES[color]} line is drawn in. A game with a hint doesn't go on the leaderboard.`, 4000);
            changed();
        } catch (error) {
            busy = false;
            if (game?.id === id && !endedBy(error)) {
                say(error.code === 'badRequest' ? 'Every line is right already.' : 'Couldn\'t get a hint from HB Hub. Try again in a moment.', 4000);
                draw();
            }
        } finally {
            if (game?.id === id) updateClock();
        }
    }

    // Every pair is joined and every square filled: the server checks it and ends the game (tries again on a hiccup)
    async function solve(tries = 0) {
        busy = true;
        updateClock(); // stops the clock here; the server stops its own when it checks
        draw();
        const id = game.id;
        try {
            const answer = await send('solve', { game: id, paths: pathsText() });
            if (game?.id !== id) return;
            busy = false;
            game.solved = true;
            game.ms = answer.ms;
            game.hints = answer.hints;
            undo = [];
            if (answer.best) best[game.level] = answer.best;
            const name = LEVELS[game.level].name;
            const time = formatTime(answer.ms);
            if (answer.result === RESULT.tooFast) {
                game.resultText = `You solved it in ${time}, but that's faster than a person can draw the lines, so it doesn't count on the leaderboard. No solvers or scripts, please.`;
            } else if (answer.result === RESULT.hinted) {
                game.resultText = `You solved the ${name} puzzle in ${time} with ${answer.hints} hint${answer.hints === 1 ? '' : 's'}. `
                    + 'A game with a hint doesn\'t go on the leaderboard, so try the next one without.';
            } else {
                game.resultText = `You solved the ${name} puzzle in ${time} without a hint. `
                    + (answer.isBest ? 'That\'s your best time on this level!' : `Your best is ${formatTime(answer.best)}.`)
                    + ` You've solved ${answer.solved} on ${name}.`;
            }
            say('Solved!', 0);
            draw();
            save();
            updateClock();
            result.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest' });
        } catch (error) {
            if (game?.id !== id) return;
            busy = false;
            if (endedBy(error)) return;
            if (error.code === 'notSolved' || error.code === 'badRequest') {
                say('HB Hub didn\'t accept that board. Redraw a line to try again.', 4000);
            } else if (tries < SOLVE_RETRIES) {
                say('Couldn\'t reach HB Hub to check your board. Trying again…', 0);
                busy = true; // still waiting for the check (the board can't change meanwhile)
                setTimeout(() => { if (game?.id === id && !game.solved && !ended) solve(tries + 1); }, 3000);
                return;
            } else {
                say('Couldn\'t reach HB Hub to check your board. Redraw a line to try again.', 0);
            }
            draw();
            updateClock();
        }
    }

    const isSolved = () => {
        const done = progress();
        return done.joined === game.dots.length && done.filled === done.total;
    };

    // After every change: is every pair joined and every square filled? Then it's checked. Draw and save either way
    function changed(checkWin = true) {
        draw();
        save();
        if (checkWin && isSolved()) {
            solve();
            return;
        }
        if (checkWin) {
            const done = progress();
            if (done.joined === game.dots.length) say('Every pair is joined, but some squares are still empty. Fill them all.', 4000);
        }
        updateClock();
    }

    function setGame(answer) {
        const puzzle = readPuzzle(answer.puzzle, answer.level);
        if (!puzzle) throw Object.assign(new Error('network'), { code: 'network' });
        game = {
            id: answer.game, level: answer.level, puzzle: answer.puzzle, ...puzzle,
            paths: puzzle.dots.map(() => []), ms: answer.ms || 0, hints: answer.hints || 0, solved: false, resultText: '',
        };
        runningSince = 0;
        undo = [];
        drag = null;
        lastColor = -1;
        paused = false;
        ended = '';
        cursor = game.dotColor.findIndex((color) => color >= 0);
    }

    async function startGame(level) {
        if (busy && game) return;
        busy = true;
        drag = null;
        coverText.textContent = 'Making a puzzle…';
        resumeButton.hidden = true;
        cover.hidden = false;
        board.classList.add('is-paused');
        if (runningSince) { game.ms = playedMs(); runningSince = 0; }
        try {
            const answer = await send('new', { level });
            busy = false;
            setGame(answer);
            serverRunning = true; // a new game's clock starts running on the server
            coverText.textContent = 'Paused';
            resumeButton.hidden = false;
            message.textContent = '';
            draw();
            save();
            updateClock();
        } catch (error) {
            busy = false;
            if (endedBy(error)) return;
            coverText.textContent = 'Paused';
            resumeButton.hidden = false;
            if (game) { // the game from before carries on
                draw();
                updateClock();
                say('Couldn\'t start a new game, HB Hub didn\'t answer. Try again in a moment.', 5000);
            } else {
                coverText.textContent = 'Couldn\'t start a game, HB Hub didn\'t answer. Pick a level above to try again.';
                cover.hidden = false;
            }
        }
    }

    // A new game, asking first if one with lines in it is being played
    function askNewGame(level) {
        const inProgress = isPlaying() && game.paths.some((path) => path.length > 1);
        if (!inProgress || typeof confirmDialog.showModal !== 'function') {
            startGame(level);
            return;
        }
        confirmText.textContent = `Your ${LEVELS[game.level].name} game will be gone, and a new ${LEVELS[level].name} one starts.`;
        confirmDialog.returnValue = '';
        confirmDialog.addEventListener('close', () => {
            if (confirmDialog.returnValue === 'yes') startGame(level);
        }, { once: true });
        confirmDialog.showModal();
    }

    function setPaused(on) {
        if (!isPlaying() || busy) return;
        if (on) stopDrawing();
        paused = on;
        draw();
        updateClock();
        if (!on) board.focus({ preventScroll: true });
    }

    // ---- Input ----

    // The square under a point on the screen, or -1 off the board
    function squareAt(x, y) {
        const first = cells[0]?.getBoundingClientRect();
        const last = cells[cells.length - 1]?.getBoundingClientRect();
        if (!first || !last) return -1;
        const size = game.size;
        const col = Math.floor(((x - first.left) / (last.right - first.left)) * size);
        const row = Math.floor(((y - first.top) / (last.bottom - first.top)) * size);
        if (col < 0 || row < 0 || col >= size || row >= size) return -1;
        return row * size + col;
    }

    board.addEventListener('pointerdown', (event) => {
        if (!game || event.button > 0 || drag) return;
        const i = squareAt(event.clientX, event.clientY);
        if (i < 0) return;
        event.preventDefault(); // no text selection or focus jumping while dragging
        board.focus({ preventScroll: true });
        if (startDrawing(i, event.pointerId)) {
            // The moves go to the board even off it (a finger's would go to the square it started on otherwise)
            try { board.setPointerCapture(event.pointerId); } catch { /* not a real pointer: the board still has it */ }
        } else if (canPlay()) {
            cursor = i;
            draw();
        }
    });

    board.addEventListener('pointermove', (event) => {
        if (!drag || drag.pointer !== event.pointerId) return;
        const i = squareAt(event.clientX, event.clientY);
        if (i >= 0) drawTo(i);
    });

    const letGo = (event) => {
        if (drag && drag.pointer === event.pointerId) stopDrawing();
    };
    board.addEventListener('pointerup', letGo);
    board.addEventListener('pointercancel', letGo);
    board.addEventListener('lostpointercapture', letGo);

    root.addEventListener('click', (event) => {
        const tool = event.target.closest('[data-cc-tool]');
        if (tool) {
            const name = tool.dataset.ccTool;
            if (name === 'undo') takeBack();
            if (name === 'clear') clearBoard();
            if (name === 'hint') hint();
            if (name === 'letters') { store.letters = !store.letters; save(); draw(); }
            return;
        }
        const newGame = event.target.closest('[data-cc-new]');
        if (newGame) askNewGame(newGame.dataset.ccNew);
    });

    pauseButton.addEventListener('click', () => setPaused(!paused));
    resumeButton.addEventListener('click', () => setPaused(false));

    // The keyboard: the arrows move round the board, Space or Enter on a dot or line starts drawing it with the
    // arrows, and again (or Escape) stops. Ctrl + Z is undo anywhere on the page.
    document.addEventListener('keydown', (event) => {
        if (!game || event.altKey || event.metaKey) return;
        if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable], dialog')) return;
        if (confirmDialog.open) return;
        if (event.ctrlKey) {
            if (event.key.toLowerCase() === 'z' && !drag) { event.preventDefault(); takeBack(); }
            return;
        }
        if (document.activeElement !== board || paused || ended) return;

        const size = game.size;
        const moves = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
        if (event.key in moves) {
            event.preventDefault();
            const [dr, dc] = moves[event.key];
            const from = drag ? drag.path[drag.path.length - 1] : cursor;
            const row = Math.floor(from / size) + dr;
            const col = (from % size) + dc;
            if (row < 0 || col < 0 || row >= size || col >= size) return;
            if (drag) {
                drawTo(row * size + col);
            } else {
                cursor = row * size + col;
                draw();
            }
            return;
        }
        if (event.key === ' ' || event.key === 'Enter') {
            event.preventDefault();
            if (drag) stopDrawing();
            else if (!startDrawing(cursor) && canPlay()) say('Start on a dot or a line.');
            return;
        }
        if (event.key === 'Escape' && drag) {
            event.preventDefault();
            stopDrawing();
        }
    });

    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState !== 'visible') stopDrawing();
        updateClock();
    });
    window.addEventListener('pagehide', () => {
        if (game && runningSince) { game.ms = playedMs(); runningSince = performance.now(); }
        save();
    });

    setInterval(() => {
        if (!game) return;
        timeText.textContent = formatTime(playedMs());
        if (runningSince && performance.now() - lastSave > SAVE_EVERY_MS) {
            lastSave = performance.now();
            game.ms = playedMs();
            runningSince = performance.now();
            save();
        }
    }, 250);

    // ---- Start: the game being played, the last one solved, or a new Medium one ----

    game = startingGame();
    if (game) {
        cursor = Math.max(0, game.dotColor.findIndex((color) => color >= 0));
        if (!game.solved && game.paths.some((path) => path.length > 1)) {
            say('Your game from last time. Pick a level above for a new one.', 4000);
        }
        draw();
        save();
        updateClock(); // tells the server's clock to carry on (it was paused when the page was left)
        // A board that was solved when the page closed, before its check got through
        if (isPlaying() && isSolved()) solve();
    } else {
        draw();
        startGame('medium');
    }
})();
