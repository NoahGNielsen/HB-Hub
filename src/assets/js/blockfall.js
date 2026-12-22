// Tetris (games/tetris/): the whole game, in the browser. HB Hub's falling-block puzzle, built on the ideas in
// larprad's tetris on GitHub (the speeds, with more levels put in between, a hold slot and a preview; credited on the credits page). Loaded
// by games/tetris/index.php, which has the bar (score, lines, level, time, best, pause), the well's
// [data-blockfall-canvas], the hold and next pieces' canvases, the cover over the well ([data-blockfall-cover], for
// "ready", "paused" and "game over") and the buttons for phones ([data-blockfall-pad]).
//
// THE RULES ARE ALSO IN assets/php/games/blockfall/blockfall.php, which plays every game along with this one for the
// leaderboard: the "Rules" part below is the same as its "Rules" part, function by function, and a change to one goes
// in the other, or every game ends as "bad moves". They're only whole numbers, so both sides always agree. The
// rules themselves are written out at the top of blockfall.php. climbRules.js (Tetris Climb) has a copy of how pieces move.
//
// The game moves on in ticks of TICK_MS (10 ms), however fast the screen draws: each frame plays the ticks the time
// since the last one covers (at most 250 ms of them, so a hidden or frozen tab doesn't race to catch up). A key press is
// made at once, on the tick the game is on, and logged with it ("120L"); a held key's repeats (DAS/ARR below, and the
// soft drop) are made at the start of a tick, before the tick itself, just as the server makes a tick's inputs first.
//
// The leaderboard (as Snake's, see snake.js): the page comes with the next game (data-blockfall-game: its id and the
// first pieces) and the best score (data-blockfall-best-score). When the first piece comes in it sends "start";
// then it reports the ticks played and the inputs since the last report, every REPORT_MS, sooner when it's running low
// on pieces, when it's paused or carries on, and with "finish" when it's over. Each answer brings the next pieces, and
// the answer to "finish" has the best and the next game. A game stops counting (unrank()) when the server says so, a
// request fails, the page runs out of pieces, or a key press or tap wasn't made by a person (event.isTrusted false).
// Then it's played on as normal, the pieces coming from Math.random, and [data-blockfall-note] says why.
//
// The guest Tetris (/play/tetris, data-blockfall-guest) has no server game: its pieces come from Math.random and
// its best score is kept in localStorage (hbHubBlockfall, in the privacy policy) as {"guestBest": score}. Members' pages
// don't use localStorage.
(() => {
  const root = document.querySelector('[data-blockfall]');
  if (!root) {
    return;
  }

  // Rules (as HBHUB_BLOCKFALL_* in blockfall.php) -------------------------------------------------------------------

  const COLS = 10;
  const ROWS = 22; // the top HIDDEN of them hidden
  const HIDDEN = 2;
  const TICK_MS = 10;
  const SPAWN_X = 3;
  const SPAWN_Y = 2;
  const LOCK_TICKS = 50;
  const LOCK_FROM = 20;
  const LOCK_STEP = 3;
  const LOCK_MIN = 25;
  const MAX_RESETS = 15;
  const GRAVITY = [92, 74, 59, 47, 39, 32, 26, 21, 18, 15, 12, 10, 9, 7, 6, 5, 4, 3, 2, 1, 0]; // ticks a row at level 1-21+ (0: all the way)
  const LINE_POINTS = [0, 100, 300, 500, 800];
  const SPIN_POINTS = [100, 800, 1200, 1600, 2600];
  const FULL_CLEAR_POINTS = [0, 800, 1200, 1800, 2000];
  // The SRS wall kicks, y down: [the turn it's at][0 clockwise, 1 anticlockwise] => [x, y] moves to try in order
  const KICKS = [
    [[[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]], [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]]], // 0->R, 0->L
    [[[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]], [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]]], // R->2, R->0
    [[[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]], [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]]], // 2->L, 2->R
    [[[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]], [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]]], // L->0, L->2
  ];
  const KICKS_I = [ // the I piece's own
    [[[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]], [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]]], // 0->R, 0->L
    [[[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]], [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]]], // R->2, R->0
    [[[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]], [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]]], // 2->L, 2->R
    [[[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]], [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]]], // L->0, L->2
  ];
  const SHAPES = {
    I: [[0, 1], [1, 1], [2, 1], [3, 1]],
    O: [[1, 0], [2, 0], [1, 1], [2, 1]],
    T: [[1, 0], [0, 1], [1, 1], [2, 1]],
    S: [[1, 0], [2, 0], [0, 1], [1, 1]],
    Z: [[0, 0], [1, 0], [1, 1], [2, 1]],
    J: [[0, 0], [0, 1], [1, 1], [2, 1]],
    L: [[2, 0], [0, 1], [1, 1], [2, 1]],
  };
  const BAG = 'IOTSZJL';
  const LINES_PER_LEVEL = 10;

  // The page's own (not rules: how held keys repeat into inputs)
  const DAS = 16; // ticks a move key is held before it repeats
  const ARR = 5; // ticks between its repeats
  const SOFT_EVERY = 3; // ticks between soft drops while Down is held
  const STORAGE_KEY = 'hbHubBlockfall';

  // The server's side (blockfall.php)
  const MOVE_URL = '/games/tetris/move';
  const REPORT_MS = 4000;
  const LOW_PIECES = 16; // fewer pieces than this left ahead and it reports straight away (at most once a second)
  const MAX_PAUSES = 10; // HBHUB_BLOCKFALL_MAX_PAUSES
  const FINISHED = 1; // HBHUB_BLOCKFALL_FINISHED
  const NOT_COUNTED = 'This game doesn\'t count for the leaderboard';
  const WHY = {
    2: `${NOT_COUNTED}: a new game was started in another tab.`,
    3: `${NOT_COUNTED}: a key press or tap came from code, not from you, so it was ignored.`,
    4: `${NOT_COUNTED}: it didn't keep time with HB Hub's clock (was the game slowed down or sped up?).`,
    5: `${NOT_COUNTED}: HB Hub couldn't play the same game.`,
    6: `${NOT_COUNTED}: it was paused more than ${MAX_PAUSES} times.`,
    noGame: `${NOT_COUNTED}: HB Hub couldn't be reached in time when it started.`,
    connection: `${NOT_COUNTED}: the connection to HB Hub was lost.`,
    error: `${NOT_COUNTED}: something went wrong on HB Hub.`,
  };

  // Each piece's colour: the game's own, picked to sit well on the dark well
  const COLOUR = {
    I: '#ff6b6b', O: '#ffd166', T: '#06d6a0', S: '#4ea8de', Z: '#9b5de5', J: '#f15bb5', L: '#ff9f1c',
    well: '#1b1838',
    dot: 'rgba(255, 255, 255, 0.07)',
  };
  const CLEAR_NAMES = ['', 'Single', 'Double', 'Triple', 'Quad'];

  // Keys => inputs (see the top of blockfall.php). Space and W hard drop, Up and X turn clockwise, Z anticlockwise
  const KEYS = {
    ArrowLeft: 'L', a: 'L', A: 'L',
    ArrowRight: 'R', d: 'R', D: 'R',
    ArrowDown: 'D', s: 'D', S: 'D',
    ' ': 'F', w: 'F', W: 'F',
    ArrowUp: '+', x: '+', X: '+',
    z: '-', Z: '-',
    c: 'H', C: 'H', Shift: 'H',
  };

  const canvas = root.querySelector('[data-blockfall-canvas]');
  const ctx = canvas.getContext('2d');
  const holdCanvas = root.querySelector('[data-blockfall-hold]');
  const holdCtx = holdCanvas.getContext('2d');
  const nextCanvas = root.querySelector('[data-blockfall-next]');
  const nextCtx = nextCanvas.getContext('2d');
  const well = root.querySelector('[data-blockfall-well]');
  const cover = root.querySelector('[data-blockfall-cover]');
  const coverTitle = root.querySelector('[data-blockfall-cover-title]');
  const coverText = root.querySelector('[data-blockfall-cover-text]');
  const playButton = root.querySelector('[data-blockfall-play]');
  const pauseButton = root.querySelector('[data-blockfall-pause]');
  const scoreOut = root.querySelector('[data-blockfall-score]');
  const linesOut = root.querySelector('[data-blockfall-lines]');
  const levelOut = root.querySelector('[data-blockfall-level]');
  const timeOut = root.querySelector('[data-blockfall-time]');
  const bestOut = root.querySelector('[data-blockfall-best]');
  const callout = root.querySelector('[data-blockfall-callout]');
  const note = root.querySelector('[data-blockfall-note]');
  const pad = root.querySelector('[data-blockfall-pad]');
  const reducedMotion = hbHubEffects.reducedMotion; // the computer's prefers-reduced-motion, or the settings' Effects choice (effects.js)
  const guest = 'blockfallGuest' in root.dataset;

  const readJson = (text) => {
    try {
      return JSON.parse(text || 'null');
    } catch {
      return null;
    }
  };

  // Storage (in try/catch: it can be blocked, and the game works without it) ----------------------------------------

  // A guest's best score (0 before one). It used to be {"enduro": score, ...}, from when there were three modes.
  const loadGuestBest = () => {
    try {
      const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      const value = stored.guestBest?.enduro ?? stored.guestBest;
      return Number.isInteger(value) && value > 0 ? value : 0;
    } catch {
      return 0;
    }
  };

  const saveGuestBest = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ guestBest: best }));
    } catch {
      // Blocked or full: the best just isn't kept
    }
  };

  // The best score: the server's, or a guest's
  let best = guest ? loadGuestBest() : Number(root.dataset.blockfallBestScore) || 0;

  // Rules (the same as blockfall.php's, function by function) --------------------------------------------------------

  // Every piece's squares at each of its four turns, worked out once: (x, y) => (size - 1 - y, x) per clockwise turn
  const CELLS = {};
  Object.entries(SHAPES).forEach(([piece, shape]) => {
    const size = piece === 'I' ? 4 : 3;
    CELLS[piece] = [shape];
    for (let rot = 1; rot < 4; rot++) {
      CELLS[piece].push(piece === 'O' ? shape : CELLS[piece][rot - 1].map(([x, y]) => [size - 1 - y, x]));
    }
  });

  const fits = (g, piece, rot, x, y) => CELLS[piece][rot].every(([cx, cy]) => {
    const col = x + cx;
    const row = y + cy;
    return col >= 0 && col < COLS && row >= 0 && row < ROWS && g.board[row * COLS + col] === '.';
  });

  const resting = (g) => !fits(g, g.piece, g.rot, g.x, g.y + 1);

  const level = (g) => 1 + Math.floor(g.lines / LINES_PER_LEVEL);

  const gravity = (g) => GRAVITY[Math.min(level(g), GRAVITY.length) - 1];

  const lockTicks = (g) => Math.max(LOCK_MIN, LOCK_TICKS - LOCK_STEP * Math.max(0, level(g) - LOCK_FROM));

  const immobile = (g) => !fits(g, g.piece, g.rot, g.x - 1, g.y)
    && !fits(g, g.piece, g.rot, g.x + 1, g.y)
    && !fits(g, g.piece, g.rot, g.x, g.y - 1);

  const spawn = (g, piece) => {
    g.piece = piece;
    g.rot = 0;
    g.x = SPAWN_X;
    g.y = SPAWN_Y;
    g.gravity = 0;
    g.lock = 0;
    g.resets = 0;
    g.lowest = SPAWN_Y;
    g.canHold = true;
    g.spun = false;
    if (!fits(g, piece, 0, g.x, g.y)) {
      g.over = 'top';
    }
  };

  const draw = (g) => {
    const piece = takePiece(g.drawn);
    g.drawn++;
    spawn(g, piece);
  };

  const down = (g) => {
    if (resting(g)) {
      return false;
    }
    g.y++;
    g.spun = false;
    if (g.y > g.lowest) {
      g.lowest = g.y;
      g.resets = 0;
    }
    return true;
  };

  const moved = (g) => {
    if (resting(g) && g.resets < MAX_RESETS) {
      g.lock = 0;
      g.resets++;
    }
  };

  const lock = (g) => {
    const spin = g.spun && immobile(g);
    let hiddenOnly = true;
    CELLS[g.piece][g.rot].forEach(([cx, cy]) => {
      const row = g.y + cy;
      g.board[row * COLS + g.x + cx] = g.piece;
      hiddenOnly = hiddenOnly && row < HIDDEN;
    });

    const kept = [];
    const clearedRows = [];
    for (let row = 0; row < ROWS; row++) {
      const cells = g.board.slice(row * COLS, (row + 1) * COLS);
      if (cells.includes('.')) {
        kept.push(...cells);
      } else {
        clearedRows.push(row);
      }
    }
    const cleared = clearedRows.length;
    const lvl = level(g);
    let points = (spin ? SPIN_POINTS : LINE_POINTS)[cleared] * lvl;
    let backToBack = false;
    let fullClear = false;
    if (cleared > 0) {
      g.board = [...Array(COLS * cleared).fill('.'), ...kept];
      const hard = cleared === 4 || spin;
      backToBack = hard && g.b2b > 0;
      if (backToBack) {
        points = Math.floor((points * 3) / 2);
      }
      g.b2b = hard ? g.b2b + 1 : 0;
      fullClear = g.board.every((cell) => cell === '.');
      if (fullClear) {
        points += FULL_CLEAR_POINTS[cleared] * lvl;
      }
      g.lines += cleared;
    }
    g.score += points;
    // The page's own: the flash and the callout, nothing to do with the rules
    onLock(clearedRows, points, spin ? g.piece : '', backToBack, fullClear);

    if (cleared === 0 && hiddenOnly) {
      g.over = 'top';
    } else {
      draw(g);
    }
  };

  const input = (g, letter) => {
    if (g.over) {
      return;
    }
    if (letter === 'L' || letter === 'R') {
      const dx = letter === 'L' ? -1 : 1;
      if (fits(g, g.piece, g.rot, g.x + dx, g.y)) {
        g.x += dx;
        g.spun = false;
        moved(g);
      }
    } else if (letter === '+' || letter === '-') {
      if (g.piece === 'O') {
        return;
      }
      const rot = (g.rot + (letter === '+' ? 1 : 3)) % 4;
      for (const [dx, dy] of (g.piece === 'I' ? KICKS_I : KICKS)[g.rot][letter === '+' ? 0 : 1]) {
        if (fits(g, g.piece, rot, g.x + dx, g.y + dy)) {
          g.rot = rot;
          g.x += dx;
          g.y += dy;
          g.spun = true;
          if (g.y > g.lowest) {
            g.lowest = g.y;
            g.resets = 0;
          }
          moved(g);
          break;
        }
      }
    } else if (letter === 'D') {
      if (down(g)) {
        g.score += 1;
        g.gravity = 0;
      }
    } else if (letter === 'F') {
      let rows = 0;
      while (down(g)) {
        rows++;
      }
      g.score += 2 * rows;
      lock(g);
    } else if (letter === 'H') {
      if (!g.canHold) {
        return;
      }
      if (g.hold === '') {
        g.hold = g.piece;
        draw(g);
      } else {
        const held = g.hold;
        g.hold = g.piece;
        spawn(g, held);
      }
      g.canHold = false;
    }
  };

  const advance = (g) => {
    if (g.over) {
      return;
    }
    g.gravity++;
    const every = gravity(g);
    if (every === 0) {
      g.gravity = 0;
      while (down(g)) {
        // falls until it rests
      }
    } else if (g.gravity >= every) {
      g.gravity = 0;
      down(g);
    }
    if (resting(g)) {
      g.lock++;
      if (g.lock >= lockTicks(g)) {
        lock(g);
      }
    } else {
      g.lock = 0;
    }
    g.ticks++;
  };

  // An empty well, before its first piece (hbHubBlockfallFresh() without the draw, which start() makes)
  const fresh = () => ({
    board: Array(COLS * ROWS).fill('.'),
    piece: '', rot: 0, x: 0, y: 0, hold: '', canHold: true, drawn: 0,
    gravity: 0, lock: 0, resets: 0, lowest: 0, ticks: 0, score: 0, lines: 0, over: '',
    spun: false, b2b: 0,
  });

  // The game on the page -----------------------------------------------------------------------------------------------

  let state = 'ready'; // ready | playing | paused | over
  let g = fresh();
  let known = []; // the pieces by number: the server's while the game counts, otherwise (and after them) made here
  let acc = 0; // ms played but not ticked yet
  let lastFrame = 0;
  let frameId = 0;
  let flash = null; // {rows: [visible row], at}: the lines just cleared, drawn fading
  let newBest = false;
  const held = { dir: null, dirTicks: 0, soft: false, softTicks: 0, pressed: new Set() };

  // The leaderboard (as Snake's)
  let nextGame = readJson(root.dataset.blockfallGame); // {game, piecesFrom, pieces}, or null
  let ranked = null; // this round's server game while it counts: {game: id, started}
  let why = '';
  let counted = false;
  let finishing = false;
  let fetching = false;
  let inputs = []; // since the last report, like "120L"
  let pauses = 0;
  let lastReport = 0;
  let requests = Promise.resolve();

  /**
   * A shuffled bag of the seven pieces, for when the server's don't count (a guest, or a game that stopped counting).
   */
  const randomBag = () => {
    const order = BAG.split('');
    for (let i = 6; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    return order;
  };

  /**
   * Piece number `index`. While the game counts it has to be one of the server's; when it isn't here (a slow
   * connection fell behind), the game stops counting and goes on with pieces made here.
   */
  const takePiece = (index) => {
    if (known[index] === undefined && ranked) {
      unrank(ranked, 'connection');
    }
    if (!ranked) {
      fillKnown(index + 3); // and the preview's three after it
    }
    known[index] ??= BAG[Math.floor(Math.random() * 7)]; // a gap a lost answer left
    return known[index];
  };

  // Bags made here, until piece number `index` is known
  const fillKnown = (index) => {
    while (known.length <= index) {
      known.push(...randomBag());
    }
  };

  // The server -------------------------------------------------------------------------------------------------------

  const post = async (action, fields, keepalive) => {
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
      throw Object.assign(new Error('server'), { code: data?.error || 'server' });
    }
    return data;
  };

  // One at a time, in order
  const send = (action, fields = {}, keepalive = false) => {
    const request = requests.then(() => post(action, fields, keepalive));
    requests = request.catch(() => {});
    return request;
  };

  const failure = (error) => ({ network: 'connection', gameOver: 2 })[error.code] || 'error';

  // The pieces in an answer ({piecesFrom, pieces}), while it's still this round's game
  const addPieces = (game, data) => {
    if (game === ranked && data && typeof data.pieces === 'string') {
      data.pieces.split('').forEach((piece, i) => {
        known[data.piecesFrom + i] = piece;
      });
    }
  };

  const showNote = () => {
    note.hidden = !why;
    note.textContent = why ? WHY[why] : '';
  };

  const unrank = (game, reason) => {
    if (!game || ranked !== game) {
      return;
    }
    ranked = null;
    why = reason in WHY ? reason : 'error';
    showNote();
    showStats();
    showCover();
  };

  /**
   * Takes the server's next game for this round, or plays this one without (and asks for one for the next).
   */
  const adopt = () => {
    ranked = null;
    why = '';
    known = [];
    if (!guest) {
      if (nextGame) {
        ranked = { game: nextGame.game, started: false };
        addPieces(ranked, nextGame);
        nextGame = null;
      } else {
        why = 'noGame';
        if (!finishing) {
          fetchNew();
        }
      }
    }
    if (!ranked) {
      fillKnown(3); // so the preview has its pieces before the first comes in
    }
    showNote();
  };

  // The next game is here: a round that hasn't started takes it, otherwise it waits for the next round
  const gotNext = (data) => {
    nextGame = data;
    if (!ranked && state === 'ready' && !finishing) {
      adopt();
    }
  };

  const fetchNew = () => {
    if (guest || nextGame || fetching) {
      return;
    }
    fetching = true;
    send('new')
      .then(gotNext, () => {})
      .finally(() => {
        fetching = false;
      });
  };

  /**
   * Reports the ticks played so far and the inputs since the last report ('tick', 'pause', 'resume' or 'finish').
   * Resolves with the answer, or {failed: a key of WHY}.
   */
  const report = (action, keepalive = false) => {
    const game = ranked;
    if (!game || !game.started) {
      return Promise.resolve({ failed: 'error' });
    }
    const fields = { game: game.game, ticks: g.ticks, inputs: inputs.join(',') };
    inputs = [];
    lastReport = performance.now();
    return send(action, fields, keepalive).then(
      (data) => {
        addPieces(game, data);
        if (action !== 'finish' && data.result !== 0 && data.result !== FINISHED) {
          unrank(game, data.result);
        }
        return data;
      },
      (error) => {
        unrank(game, failure(error));
        return { failed: failure(error) };
      },
    );
  };

  /**
   * An empty well for a new round, with the server's next game when there is one.
   */
  const reset = () => {
    g = fresh();
    acc = 0;
    inputs = [];
    pauses = 0;
    counted = false;
    flash = null;
    releaseAll();
    if (!ranked) {
      adopt();
    }
    showStats();
  };

  /**
   * Starts a round: the first piece comes in, and a game that counts tells the server, which starts its clock.
   */
  const start = () => {
    if (state === 'over') {
      reset();
    }
    draw(g);
    setState('playing');
    if (ranked && !ranked.started) {
      ranked.started = true;
      lastReport = performance.now();
      const game = ranked;
      send('start', { game: game.game }).catch((error) => unrank(game, failure(error)));
    }
  };

  /**
   * The game is over (topped out). A game that counts tells the server, whose answer has the best score and the next
   * game.
   */
  const finish = () => {
    const game = ranked && ranked.started ? ranked : null;
    newBest = false;
    counted = false;
    if (guest) {
      counted = true;
      if (g.score > best) {
        best = g.score;
        newBest = true;
        saveGuestBest();
      }
      document.dispatchEvent(new CustomEvent('guest:prompt'));
    }
    finishing = Boolean(game);
    const sent = report('finish');
    ranked = null;
    releaseAll();
    setState('over');
    showStats();
    if (!reducedMotion.matches && g.over === 'top') {
      well.classList.remove('is-hit');
      void well.offsetWidth;
      well.classList.add('is-hit');
    }
    if (!game) {
      fetchNew();
      return;
    }

    sent.then((data) => {
      finishing = false;
      if (data.result === FINISHED) {
        counted = true;
        best = data.best;
        newBest = data.isBest;
      } else {
        why = data.failed || (data.result in WHY ? data.result : 'error');
        showNote();
      }
      if (data.next) {
        nextGame = data.next;
      } else {
        fetchNew();
      }
      if (state === 'over') {
        showCover();
      }
      showStats();
    });
  };

  const pause = () => {
    if (state === 'playing') {
      pauses++;
      releaseAll();
      report('pause', true);
      setState('paused');
    } else if (state === 'paused') {
      setState('playing');
      report('resume');
    }
  };

  /**
   * One input, made now on the tick the game is on (and logged for the server while the game counts).
   */
  const act = (letter) => {
    if (state !== 'playing') {
      return;
    }
    if (ranked) {
      inputs.push(`${g.ticks}${letter}`);
    }
    input(g, letter);
    if (g.over) {
      finish();
    }
  };

  /**
   * One tick: the held keys' repeats first, then the tick itself.
   */
  const tick = () => {
    if (held.dir) {
      held.dirTicks++;
      if (held.dirTicks >= DAS && (held.dirTicks - DAS) % ARR === 0) {
        act(held.dir);
      }
    }
    if (held.soft) {
      held.softTicks++;
      if (held.softTicks % SOFT_EVERY === 0) {
        act('D');
      }
    }
    if (state === 'playing') {
      advance(g);
      if (g.over) {
        finish();
      }
    }
  };

  /**
   * Lines cleared (or a spin): they flash, and the callout over the well says what it was and what it scored, like
   * "Back-to-back Z-spin Double +1,800". `spin` is the piece that spun ('' for none).
   */
  const onLock = (rows, points, spin, backToBack, fullClear) => {
    if (!rows.length && !spin) {
      return;
    }
    if (rows.length) {
      flash = { rows: rows.map((row) => row - HIDDEN), at: performance.now() };
    }
    const name = [backToBack && 'Back-to-back', spin && `${spin}-spin`, CLEAR_NAMES[rows.length]].filter(Boolean).join(' ');
    callout.textContent = `${name} +${points.toLocaleString('en')}${fullClear ? '\nFull clear!' : ''}`;
    callout.classList.remove('is-shown');
    void callout.offsetWidth;
    callout.classList.add('is-shown');
  };

  // Keys and buttons -------------------------------------------------------------------------------------------------

  /**
   * A key or button went down: the input is made at once, and a move or soft drop keeps repeating while it's held.
   */
  const press = (letter) => {
    if (letter === 'L' || letter === 'R') {
      held.pressed.add(letter);
      held.dir = letter;
      held.dirTicks = 0;
    } else if (letter === 'D') {
      held.soft = true;
      held.softTicks = 0;
    }
    act(letter);
  };

  // ...and came back up. Letting go of one way while the other is still held goes that way again
  const release = (letter) => {
    if (letter === 'L' || letter === 'R') {
      held.pressed.delete(letter);
      if (held.dir === letter) {
        held.dir = held.pressed.size ? [...held.pressed][0] : null;
        held.dirTicks = 0;
      }
    } else if (letter === 'D') {
      held.soft = false;
    }
  };

  // Everything let go (a pause, the tab hidden, game over: the key-ups could be missed)
  function releaseAll() {
    held.dir = null;
    held.soft = false;
    held.pressed.clear();
  }

  /**
   * A key press or tap that wasn't made by a person: ignored, and the game stops counting.
   */
  const caught = () => {
    const game = ranked;
    if (game) {
      if (game.started) {
        send('scripted', { game: game.game }).catch(() => {});
      }
      unrank(game, 3);
    }
  };

  // Showing it -------------------------------------------------------------------------------------------------------

  // ms as "1:05"
  const formatTime = (ms) => {
    const whole = Math.max(0, ms);
    const minutes = Math.floor(whole / 60000);
    const seconds = Math.floor((whole % 60000) / 1000);
    return `${minutes}:${String(seconds).padStart(2, '0')}`;
  };

  const bestText = () => Number(best || 0).toLocaleString('en');

  // Only what has changed is written, as this runs every frame
  const write = (out, text) => {
    const value = String(text);
    if (out.textContent !== value) {
      out.textContent = value;
    }
  };

  const showStats = () => {
    write(scoreOut, g.score.toLocaleString('en'));
    write(linesOut, g.lines);
    write(levelOut, level(g));
    write(timeOut, formatTime(g.ticks * TICK_MS));
    write(bestOut, bestText());
  };

  const showCover = () => {
    const left = MAX_PAUSES - pauses;
    let pauseText = '';
    if (ranked) {
      pauseText = left > 0
        ? ` You can pause ${left} more ${left === 1 ? 'time' : 'times'} and keep this game on the leaderboard.`
        : ' Pause again and this game won\'t count for the leaderboard.';
    }
    const result = `You scored ${g.score.toLocaleString('en')} with ${g.lines} ${g.lines === 1 ? 'line' : 'lines'}.`;
    let bestLine = '';
    if (counted && newBest) {
      bestLine = ' That\'s a new best!';
    } else if (counted) {
      bestLine = ` Your best is ${bestText()}.`;
    }
    const texts = {
      ready: ['Ready?', `Keep going until the blocks reach the top. It gets faster every ${LINES_PER_LEVEL} lines. Press Space or Enter, or the button, to start.`, 'Play'],
      paused: ['Paused', 'Press P or Esc, or the button, to carry on.' + pauseText, 'Carry on'],
      over: ['Game over', result + bestLine, 'Play again'],
    };

    cover.hidden = state === 'playing';
    cover.dataset.state = state;
    if (texts[state]) {
      [coverTitle.textContent, coverText.textContent, playButton.textContent] = texts[state];
    }
    pauseButton.disabled = state !== 'playing' && state !== 'paused';
    pauseButton.textContent = state === 'paused' ? 'Carry on' : 'Pause';
  };

  const setState = (next) => {
    state = next;
    // The guest's sign-up popup (guestPrompt.js) waits while a game is going
    root.toggleAttribute('data-guest-prompt-wait', guest && state === 'playing');
    showCover();
  };

  // Drawing ----------------------------------------------------------------------------------------------------------

  const sharpen = (target, cols, rows) => {
    const ratio = hbHubEffects.canvasRatio();
    const width = Math.max(1, Math.round(target.clientWidth * ratio));
    target.width = width;
    target.height = Math.round((width * rows) / cols);
  };

  const resize = () => {
    sharpen(canvas, COLS, ROWS - HIDDEN);
    sharpen(holdCanvas, 4, 3);
    sharpen(nextCanvas, 4, 9);
  };

  /**
   * One square of a piece at (x, y) in squares of `size`: a rounded tile in its colour, lighter at the top and darker
   * at the bottom, with a little shine. `alpha` fades it (the ghost uses an outline instead, see drawGhost()).
   */
  const drawTile = (c, x, y, size, piece, alpha = 1) => {
    const gap = size * 0.06;
    const left = x * size + gap;
    const top = y * size + gap;
    const side = size - gap * 2;
    const radius = side * 0.22;
    c.save();
    c.globalAlpha = alpha;
    c.beginPath();
    c.roundRect(left, top, side, side, radius);
    c.fillStyle = COLOUR[piece];
    c.fill();
    const shade = c.createLinearGradient(0, top, 0, top + side);
    shade.addColorStop(0, 'rgba(255, 255, 255, 0.35)');
    shade.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
    shade.addColorStop(1, 'rgba(0, 0, 0, 0.25)');
    c.fillStyle = shade;
    c.fill();
    c.beginPath();
    c.ellipse(left + side * 0.3, top + side * 0.27, side * 0.13, side * 0.08, -0.5, 0, Math.PI * 2);
    c.fillStyle = 'rgba(255, 255, 255, 0.5)';
    c.fill();
    c.restore();
  };

  const drawWell = (size) => {
    ctx.fillStyle = COLOUR.well;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = COLOUR.dot;
    for (let y = 0; y <= ROWS - HIDDEN; y++) {
      for (let x = 0; x <= COLS; x++) {
        ctx.beginPath();
        ctx.arc(x * size, y * size, Math.max(1, size * 0.05), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  };

  // Where the piece would land, as an outline
  const drawGhost = (size) => {
    let y = g.y;
    while (fits(g, g.piece, g.rot, g.x, y + 1)) {
      y++;
    }
    if (y === g.y) {
      return;
    }
    ctx.save();
    ctx.strokeStyle = COLOUR[g.piece];
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = Math.max(1, size * 0.07);
    CELLS[g.piece][g.rot].forEach(([cx, cy]) => {
      const row = y + cy - HIDDEN;
      if (row >= 0) {
        const gap = size * 0.12;
        ctx.beginPath();
        ctx.roundRect((g.x + cx) * size + gap, row * size + gap, size - gap * 2, size - gap * 2, size * 0.18);
        ctx.stroke();
      }
    });
    ctx.restore();
  };

  const drawBoard = (now) => {
    const size = canvas.width / COLS;
    drawWell(size);
    for (let row = HIDDEN; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        const piece = g.board[row * COLS + col];
        if (piece !== '.') {
          drawTile(ctx, col, row - HIDDEN, size, piece);
        }
      }
    }
    if (g.piece && !g.over && state !== 'ready') {
      drawGhost(size);
      // The lock delay shows as the piece dimming a little as it's about to lock
      const fading = resting(g) && !reducedMotion.matches ? 1 - (g.lock / lockTicks(g)) * 0.35 : 1;
      CELLS[g.piece][g.rot].forEach(([cx, cy]) => {
        if (g.y + cy >= HIDDEN) {
          drawTile(ctx, g.x + cx, g.y + cy - HIDDEN, size, g.piece, fading);
        }
      });
    }
    if (flash) {
      const age = (now - flash.at) / 260;
      if (age >= 1 || reducedMotion.matches) {
        flash = null;
      } else {
        ctx.fillStyle = `rgba(255, 255, 255, ${0.75 * (1 - age)})`;
        flash.rows.forEach((row) => {
          if (row >= 0) {
            ctx.fillRect(0, row * size, canvas.width, size);
          }
        });
      }
    }
  };

  /**
   * A piece on its own, in the middle of the box (x, y, 4 by 3 squares) of a side canvas.
   */
  const drawLone = (c, piece, top, size, dim) => {
    const cells = CELLS[piece][0];
    const xs = cells.map(([x]) => x);
    const ys = cells.map(([, y]) => y);
    const width = Math.max(...xs) - Math.min(...xs) + 1;
    const height = Math.max(...ys) - Math.min(...ys) + 1;
    const offsetX = (4 - width) / 2 - Math.min(...xs);
    const offsetY = top + (3 - height) / 2 - Math.min(...ys);
    cells.forEach(([x, y]) => drawTile(c, x + offsetX, y + offsetY, size, piece, dim ? 0.4 : 1));
  };

  const drawSides = () => {
    const holdSize = holdCanvas.width / 4;
    holdCtx.clearRect(0, 0, holdCanvas.width, holdCanvas.height);
    if (g.hold) {
      drawLone(holdCtx, g.hold, 0, holdSize, !g.canHold);
    }
    const nextSize = nextCanvas.width / 4;
    nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
    for (let i = 0; i < 3; i++) {
      // Before the first piece is in, the next ones are numbers 0-2; after that, the ones after the one in play
      const piece = known[g.drawn + i];
      if (piece) {
        drawLone(nextCtx, piece, i * 3, nextSize, false);
      }
    }
  };

  const render = (now) => {
    drawBoard(now);
    drawSides();
    showStats();
  };

  /**
   * One frame: plays the ticks the time since the last frame covers, reports when it's time, and draws.
   */
  const frame = (now) => {
    frameId = requestAnimationFrame(frame);
    const elapsed = Math.min(now - (lastFrame || now), 250);
    lastFrame = now;
    if (state === 'playing') {
      acc += elapsed;
      while (state === 'playing' && acc >= TICK_MS) {
        acc -= TICK_MS;
        tick();
      }
      const low = known.length - g.drawn < LOW_PIECES && now - lastReport >= 1000;
      if (state === 'playing' && ranked && ranked.started && (now - lastReport >= REPORT_MS || low)) {
        report('tick');
      }
    }
    render(now);
  };

  const run = () => {
    if (!frameId) {
      lastFrame = 0;
      frameId = requestAnimationFrame(frame);
    }
  };

  const stop = () => {
    cancelAnimationFrame(frameId);
    frameId = 0;
  };

  // Listeners --------------------------------------------------------------------------------------------------------

  document.addEventListener('keydown', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (event.ctrlKey || event.metaKey || event.altKey || target?.closest('input, select, textarea, dialog')) {
      return;
    }
    const letter = KEYS[event.key];
    const isPause = event.key === 'p' || event.key === 'P' || event.key === 'Escape';
    if (!event.isTrusted && (letter || isPause || event.key === 'Enter')) {
      caught();
      return;
    }
    const onButton = target?.closest('button, a');

    if ((state === 'ready' || state === 'over') && (event.key === ' ' || event.key === 'Enter') && !onButton) {
      event.preventDefault();
      if (!event.repeat) {
        start();
      }
      return;
    }
    if (isPause) {
      pause();
      return;
    }
    if (letter && state === 'playing') {
      event.preventDefault(); // no scrolling on the arrows or Space
      if (!event.repeat) {
        press(letter); // a held key's repeats are the game's own (DAS/ARR), not the keyboard's
      }
    }
  });

  document.addEventListener('keyup', (event) => {
    const letter = KEYS[event.key];
    if (letter) {
      release(letter);
    }
  });

  // The buttons for phones: pressed on pointerdown (a tap shouldn't wait for the finger to lift), held to repeat
  pad.addEventListener('pointerdown', (event) => {
    const button = event.target instanceof Element ? event.target.closest('[data-blockfall-key]') : null;
    if (!button) {
      return;
    }
    event.preventDefault();
    if (!event.isTrusted) {
      caught();
      return;
    }
    button.setPointerCapture?.(event.pointerId);
    if (state === 'ready' || state === 'over') {
      start();
      return;
    }
    press(button.dataset.blockfallKey);
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((type) => {
    pad.addEventListener(type, (event) => {
      const button = event.target instanceof Element ? event.target.closest('[data-blockfall-key]') : null;
      if (button) {
        release(button.dataset.blockfallKey);
      }
    });
  });
  pad.addEventListener('contextmenu', (event) => event.preventDefault()); // a long press would open it

  playButton.addEventListener('click', () => {
    if (state === 'paused') {
      pause();
    } else {
      start();
    }
  });

  pauseButton.addEventListener('click', pause);

  well.addEventListener('animationend', () => well.classList.remove('is-hit'));
  callout.addEventListener('animationend', () => callout.classList.remove('is-shown'));

  // Away from the page: pause (which counts as one of its pauses) and stop drawing. Leaving the window without hiding
  // it only lets go of the keys, as their key-ups go elsewhere.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (state === 'playing') {
        pause();
      }
      stop();
    } else {
      run();
    }
  });
  window.addEventListener('blur', releaseAll);

  new ResizeObserver(() => {
    resize();
    render(performance.now());
  }).observe(canvas);

  reset();
  resize();
  showCover();
  if (!document.hidden) {
    run();
  }
})();
