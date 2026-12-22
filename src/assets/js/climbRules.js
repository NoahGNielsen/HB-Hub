// The rules of Tetris Climb in the browser: one player's well and how far up they are, as window.hbHubClimbRules. Pure:
// no page, no network and no clock. climbGame.js plays with it.
//
// THE RULES ARE ALSO IN assets/php/games/climb/climb.php (written out at the top of it) and, for moving the pieces,
// assets/php/games/blockfall/blockfall.php, function by function: the server plays every input along on its own copy.
// A change goes in both, and tools/climb/parity.sh checks that they still give the same games. Only whole numbers.
//
// A state is the same as PHP's, but with the board as an array of squares, and it takes its pieces from g.pieces: a
// function that gives piece number n ('T'), which has to be known when it's asked for.
(() => {
  const COLS = 10;
  const ROWS = 22; // the top HIDDEN of them hidden
  const HIDDEN = 2;
  const TICK_MS = 10;
  const SPAWN_X = 3;
  const SPAWN_Y = 2;
  const LOCK_TICKS = 50;
  const MAX_RESETS = 15;
  const GRAVITY = [92, 74, 59, 47, 39, 32, 26, 21, 18, 15, 12, 10, 9, 7, 6, 5, 4, 3, 2, 1];
  const KICKS = [ // as in blockfall.js
    [[[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]], [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]]],
    [[[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]], [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]]],
    [[[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]], [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]]],
    [[[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]], [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]]],
  ];
  const KICKS_I = [
    [[[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]], [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]]],
    [[[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]], [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]]],
    [[[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]], [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]]],
    [[[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]], [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]]],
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

  // The climb (HBHUB_CLIMB_* in climb.php)
  const FLOORS = [0, 2500, 6000, 10000, 15000, 21000, 28000, 36000, 45000, 55000, 70000];
  const FLOOR_NAMES = ['Ground floor', 'The Canteen', 'The Rooftop', 'Treetops', 'The Crane', 'Cloud Line',
    'The Summit', 'Thin Air', 'Jet Stream', 'Northern Lights', 'Orbit'];
  const LINE_CM = [0, 200, 500, 900, 1400];
  const SPIN_CM = [100, 500, 1000, 1600, 2200];
  const COMBO_CM = 100;
  const FULL_CM = 2000;
  const SLIP_CM = 100;
  const LINE_RUBBLE = [0, 0, 1, 2, 4];
  const SPIN_RUBBLE = [0, 2, 4, 6, 8];
  const COMBO_RUBBLE_MAX = 4;
  const FULL_RUBBLE = 6;
  const WARN_TICKS = 150;
  const RISE_MAX = 8;
  const MINUTE_TICKS = 6000;
  const LEVEL_MAX = 20;

  // Every piece's squares at each of its four turns
  const CELLS = {};
  Object.entries(SHAPES).forEach(([piece, shape]) => {
    const size = piece === 'I' ? 4 : 3;
    CELLS[piece] = [shape];
    for (let rot = 1; rot < 4; rot++) {
      CELLS[piece].push(piece === 'O' ? shape : CELLS[piece][rot - 1].map(([x, y]) => [size - 1 - y, x]));
    }
  });

  // Moving a piece (blockfall.php) -------------------------------------------------------------------------------------

  const fits = (g, piece, rot, x, y) => CELLS[piece][rot].every(([cx, cy]) => {
    const col = x + cx;
    const row = y + cy;
    return col >= 0 && col < COLS && row >= 0 && row < ROWS && g.board[row * COLS + col] === '.';
  });

  const resting = (g) => !fits(g, g.piece, g.rot, g.x, g.y + 1);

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
    const piece = g.pieces(g.drawn);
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

  // The climb (climb.php) ----------------------------------------------------------------------------------------------

  const fresh = (pieces, limit) => {
    const g = {
      board: Array(COLS * ROWS).fill('.'),
      piece: '', rot: 0, x: 0, y: 0, hold: '', canHold: true, drawn: 0,
      gravity: 0, lock: 0, resets: 0, lowest: 0, ticks: 0, lines: 0, over: '', spun: false, b2b: 0,
      limit, height: 0, top: 0, floor: 0, combo: 0, queue: [], got: 0, sent: 0, blocked: 0, rubble: 0, by: 0, out: [],
      pieces,
    };
    draw(g);
    return g;
  };

  // The server's copy of a state, as the JSON sends it
  const adopt = (copy, pieces) => ({ ...copy, board: copy.board.split(''), pieces });

  const level = (g) => Math.min(LEVEL_MAX, 1 + g.floor + Math.floor(g.ticks / MINUTE_TICKS));

  const climbUp = (g, cm) => {
    g.height += cm;
    g.top = Math.max(g.top, g.height);
    while (g.floor + 1 < FLOORS.length && g.height >= FLOORS[g.floor + 1]) {
      g.floor++;
    }
  };

  const receive = (g, rows, hole, from) => {
    g.queue.push([rows, hole, g.ticks + WARN_TICKS, from]);
    g.got++;
  };

  const rise = (g) => {
    let room = RISE_MAX;
    while (room > 0 && g.queue.length && g.queue[0][2] <= g.ticks) {
      const [rows, hole, , from] = g.queue[0];
      const take = Math.min(room, rows);
      room -= take;
      g.queue[0][0] -= take;
      if (g.queue[0][0] === 0) {
        g.queue.shift();
      }

      const pushed = g.board.splice(0, take * COLS);
      if (pushed.some((cell) => cell !== '.')) {
        g.over = 'top';
      }
      for (let i = 0; i < take; i++) {
        for (let col = 0; col < COLS; col++) {
          g.board.push(col === hole ? '.' : 'X');
        }
      }
      g.rubble += take;
      g.by = from;
      g.height = Math.max(FLOORS[g.floor], g.height - SLIP_CM * take);
    }
  };

  /**
   * As hbHubClimbLock(). Also returns what happened, for the page to show: {rows: [the cleared rows], spin: piece or '',
   * backToBack, combo, full, cm, sent, blocked, rubble}.
   */
  const lock = (g) => {
    const spin = g.spun && immobile(g);
    const before = { sent: g.sent, blocked: g.blocked, rubble: g.rubble };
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
    const event = { rows: clearedRows, spin: spin ? g.piece : '', backToBack: false, combo: 0, full: false, cm: 0 };

    if (cleared > 0) {
      g.board = [...Array(COLS * cleared).fill('.'), ...kept];
      g.lines += cleared;
      const hard = cleared === 4 || spin;
      let cm = (spin ? SPIN_CM : LINE_CM)[cleared];
      let rows = (spin ? SPIN_RUBBLE : LINE_RUBBLE)[cleared];
      if (hard && g.b2b > 0) {
        cm = Math.floor((cm * 3) / 2);
        rows++;
        event.backToBack = true;
      }
      g.b2b = hard ? g.b2b + 1 : 0;
      cm += COMBO_CM * g.combo;
      rows += Math.min(COMBO_RUBBLE_MAX, Math.floor(g.combo / 2));
      event.combo = g.combo;
      g.combo++;
      if (g.board.every((cell) => cell === '.')) {
        cm += FULL_CM;
        rows += FULL_RUBBLE;
        event.full = true;
      }

      while (rows > 0 && g.queue.length) {
        const take = Math.min(rows, g.queue[0][0]);
        rows -= take;
        g.blocked += take;
        g.queue[0][0] -= take;
        if (g.queue[0][0] === 0) {
          g.queue.shift();
        }
      }
      if (rows > 0) {
        g.sent += rows;
        g.out.push(rows);
      }
      event.cm = cm;
      climbUp(g, cm);
    } else {
      g.combo = 0;
      if (spin) {
        event.cm = SPIN_CM[0];
        climbUp(g, SPIN_CM[0]);
      }
      if (hiddenOnly) {
        g.over = 'top';
      } else {
        rise(g);
      }
    }
    if (!g.over) {
      draw(g);
    }
    Object.keys(before).forEach((key) => {
      event[key] = g[key] - before[key];
    });
    return event;
  };

  // One input. Returns lock()'s event when it locked the piece, otherwise null
  const input = (g, letter) => {
    if (g.over) {
      return null;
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
        return null;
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
        g.gravity = 0;
      }
    } else if (letter === 'F') {
      while (down(g)) {
        // falls until it rests
      }
      return lock(g);
    } else if (letter === 'H' && g.canHold) {
      const held = g.hold;
      g.hold = g.piece;
      if (held === '') {
        draw(g);
      } else {
        spawn(g, held);
      }
      g.canHold = false;
    }
    return null;
  };

  // One tick. Returns lock()'s event when the piece locked, otherwise null
  const tick = (g) => {
    if (g.over) {
      return null;
    }
    let event = null;
    g.gravity++;
    if (g.gravity >= GRAVITY[level(g) - 1]) {
      g.gravity = 0;
      down(g);
    }
    if (resting(g)) {
      g.lock++;
      if (g.lock >= LOCK_TICKS) {
        event = lock(g);
      }
    } else {
      g.lock = 0;
    }
    g.ticks++;
    if (!g.over && g.ticks >= g.limit) {
      g.over = 'time';
    }
    return event;
  };

  const check = (g) => [g.drawn, g.lines, g.height, g.top, g.got, g.rubble, g.over].join(',');

  window.hbHubClimbRules = {
    COLS, ROWS, HIDDEN, TICK_MS, LOCK_TICKS, FLOORS, FLOOR_NAMES, WARN_TICKS, CELLS,
    fits, resting, level, fresh, adopt, receive, input, tick, check,
  };
})();
