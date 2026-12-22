// A game of Tetris Climb (games/tetris/climb/game): the user's own well, the tower with everyone on it, the others' wells,
// and the talking to the server (/games/tetris/climb/play, whose JSON is hbHubClimbView() in
// assets/php/games/climb/game.php). The rules are in climbRules.js, loaded before this.
//
// The user's game is played here, on 10 ms ticks that follow the server's clock (never the frames drawn, and it can't be
// paused), so a key press never waits for the server. The server plays the same inputs on its own copy, and that copy is
// the real game:
// - One request at a time (loop()). While the user is up it's a "report" every REPORT_MS, or at once when they've sent
//   rubble or are out: the ticks played, and every input the server hasn't said it has (log, numbered from logFrom). A
//   request that fails is just sent again with whatever has happened since, and the game goes on meanwhile.
// - The answer has the next pieces and the rubble sent to the user, which goes in the well's queue on the tick it's on and
//   is logged like an input ("140G").
// - When the server says its copy is another one ("copy"), that's carried on from, fast-forwarded to the clock. A page
//   that has just been opened starts like that too.
// Otherwise (waiting, out, or watching) it just asks for the game every POLL_MS.
//
// The big well shows the user's own game, or, when they're out or watching, someone else's as the server last saw it:
// whoever is highest, or the one picked in the list of players. The tower's camera follows whoever the well shows.
(() => {
  const root = document.querySelector('[data-climb]');
  const rules = window.hbHubClimbRules;
  if (!root || !rules) {
    return;
  }

  const PLAY_URL = '/games/tetris/climb/play';
  const LOBBY_URL = '/games/tetris/climb/';
  const REPORT_MS = 900;
  const URGENT_MS = 250; // the least between two reports
  const POLL_MS = 1000;
  const IDLE_POLL_MS = 1500; // between rounds
  const HIDDEN_POLL_MS = 4000; // less than the countdown, so a round never starts unseen
  const TIMEOUT_MS = 8000;
  const DAS = 16; // ticks a move key is held before it repeats, as Tetris
  const ARR = 5;
  const SOFT_EVERY = 3;
  const { COLS, ROWS, HIDDEN, TICK_MS, FLOORS, FLOOR_NAMES, WARN_TICKS } = rules;

  const COLOUR = { // as blockfall.js, and the rubble
    I: '#ff6b6b', O: '#ffd166', T: '#06d6a0', S: '#4ea8de', Z: '#9b5de5', J: '#f15bb5', L: '#ff9f1c', X: '#8d91a6',
  };
  // Each seat's colour: their marker on the tower, their name and the rubble they send
  const SEAT_COLOUR = ['', '#ffd166', '#4ea8de', '#ff6b6b', '#06d6a0', '#c77dff', '#ff9f1c'];
  // The sky on the way up: [cm, top colour, bottom colour], mixed in between
  const SKY = [
    [0, [92, 150, 205], [196, 222, 236]], [10000, [58, 116, 190], [150, 198, 230]], [21000, [40, 74, 150], [120, 160, 214]],
    [36000, [26, 34, 92], [70, 88, 160]], [55000, [14, 14, 48], [30, 70, 96]], [70000, [6, 6, 20], [20, 18, 52]],
  ];
  const CLEAR_NAMES = ['', 'Single', 'Double', 'Triple', 'Quad'];
  const KEYS = {
    ArrowLeft: 'L', a: 'L', A: 'L',
    ArrowRight: 'R', d: 'R', D: 'R',
    ArrowDown: 'D', s: 'D', S: 'D',
    ' ': 'F', w: 'F', W: 'F',
    ArrowUp: '+', x: '+', X: '+',
    z: '-', Z: '-',
    c: 'H', C: 'H', Shift: 'H',
  };
  const STATUS_TEXT = { top: 'Topped out', time: 'Time\'s up', gone: 'Lost connection', left: 'Left' };

  const find = (name) => root.querySelector(`[data-climb-${name}]`);
  const out = Object.fromEntries(['message', 'minutes', 'height', 'floor', 'progress', 'next-floor', 'combo', 'sent', 'blocked',
    'time', 'records', 'callout', 'cover', 'cover-title', 'cover-text', 'start', 'incoming', 'pad', 'players', 'players-title',
    'bots', 'feed', 'feed-empty', 'status', 'well', 'settings-dialog', 'settings-text', 'minutes-field', 'leave-dialog',
    'code', 'code-label'].map((name) => [name, find(name)]));
  const canvases = Object.fromEntries(['canvas', 'tower', 'gauge', 'hold', 'next'].map((name) => [name, find(name)]));
  const reducedMotion = hbHubEffects.reducedMotion;
  const watchCode = root.dataset.watch ?? null;

  // The game -----------------------------------------------------------------------------------------------------------

  let view = null; // the server's last answer
  let records = null; // {you, best: {name, height}}, only sent now and then
  let roundId = 0; // the round g is of
  let g = null; // the user's own well, null when they aren't in the round
  let pieces = []; // by number, as far as the server has told
  let log = []; // the inputs the server hasn't said it has, like "120L"
  let logFrom = 0; // the number of the first of them
  let clock = null; // performance.now() when the round starts
  let clockTrip = Infinity; // how long the request took that the clock was set from: the shortest is the most exact
  let following = null; // the seat picked to follow, null for whoever is highest
  let flash = null;
  let cameraCm = 0;
  let lastFrame = 0;
  const held = { dir: null, dirTicks: 0, soft: false, softTicks: 0, pressed: new Set() };

  const isUp = () => g !== null && !g.over;
  const you = () => view?.round?.players.find((player) => player.isYou) ?? null;
  const roundPlayer = (seat) => view?.round?.players.find((player) => player.seat === seat) ?? null;
  const meters = (cm) => (cm / 100).toFixed(1);
  const playedMs = () => (clock === null ? 0 : performance.now() - clock);

  const takePiece = (index) => pieces[index];

  const releaseAll = () => {
    held.dir = null;
    held.soft = false;
    held.pressed.clear();
  };

  /**
   * One input on the tick the game is on, logged for the server.
   */
  const act = (letter) => {
    // Without the next two pieces (a hold and a drop) it waits for the server: only after a long time without a connection
    if (!isUp() || playedMs() < 0 || pieces[g.drawn + 1] === undefined) {
      return;
    }
    log.push(`${g.ticks}${letter}`);
    locked(rules.input(g, letter));
  };

  /**
   * After a piece may have locked: shows what it did, and tells the server at once when it matters to others.
   */
  const locked = (event) => {
    if (event) {
      showLock(event);
      if (event.sent) {
        g.out = [];
        hurry();
      }
    }
    if (g.over) {
      releaseAll();
      hurry();
      if (g.over === 'top' && !reducedMotion.matches) {
        out.well.classList.remove('is-hit');
        void out.well.offsetWidth;
        out.well.classList.add('is-hit');
      }
      show();
    }
  };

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
    if (isUp()) {
      locked(rules.tick(g));
    }
  };

  /**
   * Plays every tick up to the clock. After a while away (a hidden tab, a computer asleep) that's the whole time at once.
   */
  const catchUp = () => {
    if (!isUp() || clock === null) {
      return;
    }
    const to = Math.min(g.limit, Math.floor(playedMs() / TICK_MS));
    if (to - g.ticks > 100) {
      releaseAll();
    }
    while (isUp() && g.ticks < to && pieces[g.drawn + 1] !== undefined) {
      tick();
    }
  };

  // The server ---------------------------------------------------------------------------------------------------------

  let timer = 0;
  let isAsking = false;
  let lastAsked = 0;
  let isHurried = false;
  let failures = 0;
  const actions = []; // what the user has clicked, sent one at a time: {action, ...fields}

  const request = async () => {
    const action = actions.shift() ?? null;
    let fields = action;
    if (!fields && !watchCode && isUp() && playedMs() >= 0) {
      catchUp();
      fields = { action: 'report', round: roundId, ticks: g.ticks, first: logFrom, inputs: log.join(','), check: rules.check(g) };
    } else if (!fields && !watchCode && g?.over && you()?.status === 'playing') {
      fields = { action: 'report', round: roundId, ticks: g.ticks, first: logFrom, inputs: log.join(','), check: rules.check(g) };
    }
    const params = watchCode ? { watch: watchCode } : { room: root.dataset.room };
    // The server's copy of the user's own well: for a round this page hasn't got yet, or one that may be about to start
    if (!view || view.phase !== 'playing' || (view.round?.you && !g)) {
      params.copy = '1';
    }
    const ride = { params: null };
    document.dispatchEvent(new CustomEvent('nav:ride', { detail: ride })); // the nav bar's request comes along (navUpdates.js)
    if (ride.params !== null) {
      params.nav = ride.params;
    }

    const sentAt = performance.now();
    let response;
    let data;
    try {
      response = await fetch(fields ? PLAY_URL : `${PLAY_URL}?${new URLSearchParams(params)}`, {
        method: fields ? 'POST' : 'GET',
        headers: { Accept: 'application/json' },
        body: fields ? new URLSearchParams({ ...params, ...fields }) : undefined,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      data = await response.json();
    } catch {
      response = null;
    }
    if (response?.status === 403) {
      location.reload(); // blocked in settings since: the page says so
      return;
    }
    if (response?.status === 404) {
      location.href = watchCode ? `${LOBBY_URL}?watch=gone` : LOBBY_URL;
      return;
    }
    if (!response?.ok || !data || data.error === 'unknownAction') {
      failures++;
      if (action) {
        actions.unshift(action); // clicked, so it's tried again
      }
      if (failures >= 2) {
        showMessage(isUp() ? 'The connection is gone. Keep playing: it catches up when it\'s back.' : 'The connection is gone. Trying again…');
      }
      return;
    }
    if (failures > 0) {
      failures = 0;
      showMessage('');
    }
    if (data.nav) {
      document.dispatchEvent(new CustomEvent('nav:update', { detail: data.nav }));
    }
    receive(data, sentAt);
  };

  // When to ask next: soon after something others should know, otherwise at the pace of what's going on
  const wait = () => {
    if (actions.length) {
      return 0;
    }
    if (isHurried) {
      return URGENT_MS;
    }
    if (isUp()) {
      return REPORT_MS;
    }
    if (document.hidden) {
      return HIDDEN_POLL_MS;
    }
    return view?.phase === 'playing' ? POLL_MS : IDLE_POLL_MS;
  };

  const schedule = () => {
    clearTimeout(timer);
    if (!isAsking) {
      timer = setTimeout(loop, Math.max(0, wait() - (performance.now() - lastAsked)));
    }
  };

  const loop = async () => {
    isAsking = true;
    isHurried = false;
    lastAsked = performance.now();
    try {
      await request();
    } finally {
      isAsking = false;
      schedule();
    }
  };

  const hurry = () => {
    isHurried = true;
    schedule();
  };

  const send = (action, fields = {}) => {
    actions.push({ action, ...fields });
    schedule();
  };

  /**
   * An answer from the server: the round's clock, the user's own well (see the top), and everything there is to show.
   */
  const receive = (data, sentAt) => {
    const before = view;
    view = data;
    records = data.records ?? records;
    const round = data.round;

    if (round && round.id !== roundId) { // a new round, or the page has just been opened
      roundId = round.id;
      g = null;
      pieces = [];
      log = [];
      logFrom = 0;
      clock = null;
      clockTrip = Infinity;
      following = null;
      flash = null;
      feedSeen = before === null ? Infinity : 0; // on a fresh page, only what happens from now on lights anyone up
      releaseAll();
    }
    if (round) {
      const now = performance.now();
      const trip = now - sentAt;
      const start = now - trip / 2 - (round.now - round.startsAt);
      // The shortest trip so far, or a clock that's clearly off (a computer that slept)
      if (trip <= clockTrip || Math.abs(start - clock) > 1000 + trip) {
        clock = start;
        clockTrip = trip;
      }
    }

    const own = round?.you ?? null;
    if (own) {
      [...own.pieces].forEach((piece, i) => {
        pieces[own.piecesFrom + i] = piece;
      });
      if (own.copy) {
        g = rules.adopt(own.copy, takePiece);
        log = [];
        releaseAll();
      } else {
        log.splice(0, own.played - logFrom);
      }
      logFrom = own.played;
      if (isUp()) {
        own.attacks.forEach(([rows, hole, from], i) => {
          if (own.attacksFrom + i === g.got) { // not taken already, from an answer before
            log.push(`${g.ticks}G`);
            rules.receive(g, rows, hole, from);
          }
        });
      }
      catchUp();
    }
    if (data.phase !== 'playing') {
      releaseAll();
    }
    if (isUp() && before?.phase !== 'playing') { // the bar, the well and the buttons, on a phone too
      root.querySelector('.climb-frame').scrollIntoView({ block: 'start', behavior: reducedMotion.matches ? 'auto' : 'smooth' });
    }
    if (typeof data.error === 'string') {
      showMessage(data.error);
    } else if (failures === 0 && messageIsError) {
      showMessage('');
    }
    show();
  };

  // Showing it ---------------------------------------------------------------------------------------------------------

  let messageIsError = false;
  let messageAt = 0;

  const showMessage = (text) => {
    if (!text && performance.now() - messageAt < 4000 && failures === 0 && messageIsError) {
      return; // long enough to read
    }
    messageIsError = Boolean(text);
    messageAt = performance.now();
    out.message.textContent = text;
    out.message.hidden = !text;
  };

  const element = (tag, className, text) => {
    const node = document.createElement(tag);
    node.className = className;
    if (text !== undefined) {
      node.textContent = text;
    }
    return node;
  };

  // Only what has changed is written, as this runs every frame
  const write = (node, text) => {
    const value = String(text);
    if (node.textContent !== value) {
      node.textContent = value;
    }
  };

  const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

  /**
   * Who the big well, the bar and the camera show: {seat, height, top, floor, ...}, the user themselves while they're up,
   * otherwise whoever is followed.
   */
  const shown = () => {
    if (isUp()) {
      return { ...you(), ...g, isOwn: true };
    }
    const players = view?.round?.players ?? [];
    return roundPlayer(following)
      ?? (view?.phase === 'ended' ? you() : null)
      ?? players.filter((player) => player.status === 'playing').sort((a, b) => b.height - a.height)[0]
      ?? players.find((player) => player.place === 1) ?? players[0] ?? null;
  };

  /**
   * A clear or a spin: the rows flash, and the callout says what it was, how far up it went and what it did to the rubble.
   */
  const showLock = (event) => {
    if (event.rubble) {
      out.well.classList.remove('is-hit');
      void out.well.offsetWidth;
      if (!reducedMotion.matches) {
        out.well.classList.add('is-hit');
      }
    }
    if (!event.rows.length && !event.spin) {
      return;
    }
    if (event.rows.length) {
      flash = { rows: event.rows.map((row) => row - HIDDEN), at: performance.now() };
    }
    const lines = [
      `${[event.backToBack && 'Back-to-back', event.spin && `${event.spin}-spin`, CLEAR_NAMES[event.rows.length]].filter(Boolean).join(' ')} +${meters(event.cm)} m`,
      event.combo > 0 && `Combo ${event.combo}`,
      event.full && 'Full clear!',
      event.blocked > 0 && `Blocked ${event.blocked}`,
      event.sent > 0 && `Sent ${event.sent}`,
    ];
    out.callout.textContent = lines.filter(Boolean).join('\n');
    out.callout.classList.remove('is-shown');
    void out.callout.offsetWidth;
    out.callout.classList.add('is-shown');
  };

  const showRecords = () => {
    const minutes = view.settings.minutes;
    const parts = [];
    if (view.round?.practice && view.phase !== 'lobby') {
      parts.push('Practice: this round doesn\'t count for the records');
    }
    if (records && !watchCode) {
      parts.push(records.you > 0 ? `Your best in ${minutes} min: ${meters(records.you)} m` : `You have no record in ${minutes} min yet`);
    }
    if (records?.best) {
      parts.push(`Record: ${meters(records.best.height)} m by ${records.best.name}`);
    }
    write(out.records, parts.join(' · '));
  };

  /**
   * What's over the well: waiting, out, or how the round ended.
   */
  const showCover = () => {
    const count = view.players.length;
    const own = you();
    let title = '';
    let text = '';
    let start = '';
    if (view.phase === 'playing') {
      if (own && !isUp() && following === null && g) {
        const place = 1 + view.round.players.filter((player) => player.top > g.top).length;
        title = own.status === 'time' || g.over === 'time' ? 'Time\'s up!' : 'You\'re out';
        text = `You got ${meters(g.top)} m up, number ${place} right now. Pick a player in the list to watch them.`;
      }
    } else if (view.phase === 'ended') {
      if (following === null) {
        const winners = view.round.players.filter((player) => player.place === 1);
        const isWinner = own?.place === 1;
        title = isWinner ? 'You win!' : `${winners.map((player) => player.name).join(' and ')} won`;
        text = own ? `You got ${meters(own.top)} m up and came in as number ${own.place} of ${view.round.players.length}.` : '';
        start = 'New round';
      }
    } else {
      title = count < 2 ? 'Waiting for players' : 'Ready to climb';
      text = count < 2 ? 'Give someone the code, or add a bot.' : `${plural(count, 'player')} in.`;
      start = 'Start';
    }
    if (start && !view.isHost) {
      text += watchCode ? '' : ' The host starts the next round.';
    }
    const isShown = title !== '';
    out.cover.hidden = !isShown;
    if (isShown) {
      write(out['cover-title'], title);
      write(out['cover-text'], text);
    }
    out.start.hidden = !start || !view.isHost;
    out.start.disabled = count < 2;
    write(out.start, start);
  };

  const avatar = (player) => {
    const node = element('span', 'climb-avatar', player.avatar ? undefined : [...player.name][0]?.toUpperCase() ?? '?');
    node.setAttribute('aria-hidden', 'true');
    node.style.borderColor = SEAT_COLOUR[player.seat];
    if (player.avatar) {
      const image = document.createElement('img');
      image.src = player.avatar;
      image.alt = '';
      node.append(image);
    }
    return node;
  };

  /**
   * The list of players: who's in between rounds, and everyone's small well during one (and until the next one starts),
   * the highest first. A card is a button, which follows that player.
   */
  let playerCards = new Map(); // seat => {item, ...its parts}, while a round is shown
  let listKey = '';

  const showPlayers = () => {
    const isRound = view.round !== null && view.phase !== 'lobby';
    const key = JSON.stringify([isRound ? view.round.id : 0, isRound ? 0 : view.players, view.isHost,
      isRound ? view.round.players.map((player) => [player.seat, player.avatar, player.name]) : 0]);
    if (key !== listKey) {
      listKey = key;
      playerCards = new Map();
      out.players.replaceChildren(...(isRound ? view.round.players.map(roundItem) : view.players.map((player) => lobbyItem(player))));
    }
    write(out['players-title'], view.phase === 'ended' ? 'Result' : `Players (${view.players.length})`);
    if (isRound) {
      const order = [...view.round.players].sort((a, b) => (a.place ?? 0) - (b.place ?? 0) || b.top - a.top || a.seat - b.seat);
      order.forEach((player, index) => {
        const card = playerCards.get(player.seat);
        if (out.players.children[index] !== card.item) {
          out.players.insertBefore(card.item, out.players.children[index] ?? null);
        }
        showCard(card, player);
      });
    }
    // The people who came after the round began, or left since, and the bots: only between rounds
    const canAdd = view.isHost && view.phase !== 'playing';
    out.bots.hidden = !canAdd;
    out.bots.querySelectorAll('button').forEach((button) => {
      button.disabled = view.players.length >= 6;
    });
    out.lobbyList.hidden = view.phase !== 'ended';
    if (view.phase === 'ended') {
      const next = JSON.stringify([view.players, view.isHost]);
      if (out.lobbyList.dataset.key !== next) {
        out.lobbyList.dataset.key = next;
        out.lobbyList.replaceChildren(element('li', 'casino-label', 'In the next round'), ...view.players.map((player) => lobbyItem(player)));
      }
    }
  };
  out.lobbyList = element('ul', 'climb-players climb-players-next');
  out.players.after(out.lobbyList);

  const lobbyItem = (player) => {
    const item = element('li', 'climb-player');
    const text = element('span', 'climb-player-text');
    text.append(element('strong', '', player.name + (player.isYou ? ' (you)' : '')),
      element('span', 'climb-hint', player.bot ? `${['', 'Easy', 'Medium', 'Hard'][player.bot]} bot` : (player.isHost ? 'Host' : '') + (player.away ? ' Away' : '')));
    item.append(avatar(player), text);
    if (player.bot && view.isHost) {
      const remove = element('button', 'btn btn-compact btn-game btn-secondary', 'Remove');
      remove.type = 'button';
      remove.setAttribute('aria-label', `Remove ${player.name}`);
      remove.addEventListener('click', () => send('removeBot', { seat: player.seat }));
      item.append(remove);
    }
    return item;
  };

  const roundItem = (player) => {
    const item = element('li', 'climb-rival');
    const button = element('button', 'climb-rival-button');
    button.type = 'button';
    const board = document.createElement('canvas');
    board.className = 'climb-rival-board';
    board.width = COLS * 6;
    board.height = (ROWS - HIDDEN) * 6;
    board.setAttribute('aria-hidden', 'true');
    const text = element('span', 'climb-player-text');
    const name = element('strong', '', player.name + (player.isYou ? ' (you)' : ''));
    name.style.setProperty('--climb-seat', SEAT_COLOUR[player.seat]);
    name.className = 'climb-rival-name';
    const height = element('span', 'climb-rival-height');
    const detail = element('span', 'climb-hint');
    const incoming = element('span', 'climb-rival-incoming');
    text.append(name, height, detail, incoming);
    button.append(board, text);
    button.addEventListener('click', () => {
      if (!isUp()) {
        following = following === player.seat ? null : player.seat;
        show();
      }
    });
    item.append(button);
    playerCards.set(player.seat, { item, button, board, height, detail, incoming, drawn: '' });
    return item;
  };

  const showCard = (card, player) => {
    const isOut = player.status !== 'playing';
    write(card.height, `${player.place !== null ? `${player.place}. ` : ''}${meters(isOut ? player.top : player.height)} m`);
    const stats = `${plural(player.lines, 'line')} · sent ${player.sent} · ${plural(player.kos, 'KO')}`;
    let state = STATUS_TEXT[player.status] ?? '';
    if (player.away) {
      state = 'Connection lost…';
    }
    write(card.detail, view.phase === 'ended' || !state ? stats : state);
    write(card.incoming, !isOut && player.incoming > 0 ? `${player.incoming} rubble coming` : '');
    card.item.classList.toggle('is-out', isOut);
    card.item.classList.toggle('is-followed', !isUp() && shown()?.seat === player.seat);
    card.button.disabled = isUp();
    card.button.setAttribute('aria-pressed', String(following === player.seat));
    if (card.drawn !== player.board) {
      card.drawn = player.board;
      const c = card.board.getContext('2d');
      c.clearRect(0, 0, card.board.width, card.board.height);
      [...player.board].forEach((cell, i) => {
        if (cell !== '.') {
          c.fillStyle = COLOUR[cell];
          c.fillRect((i % COLS) * 6, Math.floor(i / COLS) * 6, 5, 5);
        }
      });
    }
  };

  let feedSeen = Infinity; // the newest thing in the feed that has been shown

  /**
   * What happened: who sent what to whom, KOs and checkpoints, the newest at the top. Whoever is hit lights up.
   */
  const showFeed = () => {
    const feed = view.round?.feed ?? [];
    const newest = feed.at(-1)?.id ?? 0;
    out['feed-empty'].hidden = feed.length > 0;
    if (feedSeen === newest && out.feed.childElementCount === feed.length) {
      return;
    }
    const name = (seat) => {
      const player = roundPlayer(seat);
      const node = element('strong', 'climb-rival-name', player?.isYou ? 'You' : player?.name ?? '?');
      node.style.setProperty('--climb-seat', SEAT_COLOUR[seat] ?? '');
      return node;
    };
    const own = you()?.seat;
    out.feed.replaceChildren(...feed.map((event) => {
      const item = element('li', `climb-feed-item is-${event.kind}`);
      item.classList.toggle('is-you', event.to === own && own !== undefined);
      item.append(...{
        attack: () => [name(event.seat), ` sent ${event.rows} to `, name(event.to)],
        ko: () => (event.to ? [name(event.to), ' knocked out ', name(event.seat)] : [name(event.seat), ' topped out']),
        floor: () => [name(event.seat), ` reached ${FLOOR_NAMES[event.floor]}`],
        gone: () => [name(event.seat), ' lost the connection'],
        left: () => [name(event.seat), ' left'],
      }[event.kind]());
      return item;
    }).reverse());

    const fresh = feed.filter((event) => event.id > feedSeen);
    fresh.filter((event) => event.kind === 'attack').forEach((event) => {
      const item = playerCards.get(event.to)?.item;
      if (item) {
        item.classList.remove('is-hit');
        void item.offsetWidth;
        item.style.setProperty('--climb-seat', SEAT_COLOUR[event.seat]);
        item.classList.add('is-hit');
      }
    });
    const spoken = fresh.filter((event) => event.kind !== 'attack' && (event.kind !== 'floor' || event.seat === own)).length;
    if (spoken) { // for screen readers: not every attack, which would never stop
      out.status.textContent = [...out.feed.children].slice(0, fresh.length).filter((item) => !item.classList.contains('is-attack'))
        .map((item) => item.textContent).join('. ');
    }
    feedSeen = newest;
  };

  // Everything but what moves on every frame (that's frame())
  const show = () => {
    if (!view) {
      return;
    }
    write(out.minutes, view.settings.minutes);
    root.querySelector('[data-spectators-note]').hidden = !watchCode && !view.spectators;
    root.classList.toggle('is-playing', isUp());
    showRecords();
    showCover();
    showPlayers();
    showFeed();
    const spectators = out['settings-dialog'].querySelector('[data-spectators]');
    spectators.disabled = !view.isHost;
    spectators.querySelector(`[value="${view.spectators ? 'on' : 'off'}"]`).checked = true;
    out['minutes-field'].disabled = !view.isHost || view.phase === 'playing';
    out['minutes-field'].querySelector(`[value="${view.settings.minutes}"]`).checked = true;
    write(out['settings-text'], view.isHost ? 'Everyone in the game can see these.' : 'Only the host can change these.');
  };

  // Drawing ------------------------------------------------------------------------------------------------------------

  const context = Object.fromEntries(Object.entries(canvases).map(([name, canvas]) => [name, canvas.getContext('2d')]));

  const sharpen = () => {
    const ratio = hbHubEffects.canvasRatio();
    Object.values(canvases).forEach((canvas) => {
      const width = Math.max(1, Math.round(canvas.clientWidth * ratio));
      const height = Math.max(1, Math.round(canvas.clientHeight * ratio));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
    });
  };

  const drawTile = (c, x, y, size, piece, alpha = 1) => {
    const gap = size * 0.06;
    const side = size - gap * 2;
    c.save();
    c.globalAlpha = alpha;
    c.beginPath();
    c.roundRect(x * size + gap, y * size + gap, side, side, side * (piece === 'X' ? 0.1 : 0.22));
    c.fillStyle = COLOUR[piece];
    c.fill();
    const shade = c.createLinearGradient(0, y * size + gap, 0, y * size + gap + side);
    shade.addColorStop(0, 'rgba(255, 255, 255, 0.35)');
    shade.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
    shade.addColorStop(1, 'rgba(0, 0, 0, 0.25)');
    c.fillStyle = shade;
    c.fill();
    c.restore();
  };

  const skyAt = (cm) => {
    const next = Math.max(1, SKY.findIndex(([at]) => at > cm));
    const above = cm >= SKY.at(-1)[0] ? SKY.at(-1) : SKY[next];
    const below = cm >= SKY.at(-1)[0] ? SKY.at(-1) : SKY[next - 1];
    const share = above === below ? 0 : (cm - below[0]) / (above[0] - below[0]);
    return [1, 2].map((part) => `rgb(${below[part].map((from, i) => Math.round(from + (above[part][i] - from) * share)).join(' ')})`);
  };

  /**
   * The well. Its back wall is the tower's: its bricks go down past it as the camera climbs.
   */
  const drawWell = (now, target) => {
    const c = context.canvas;
    const { width, height } = canvases.canvas;
    const size = width / COLS;
    c.fillStyle = '#1b1838';
    c.fillRect(0, 0, width, height);
    c.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    c.lineWidth = Math.max(1, size * 0.04);
    c.beginPath();
    const brick = size * 2;
    const shift = ((cameraCm / 100) * size) % (brick * 2);
    for (let row = -2; row * brick < height + brick; row++) {
      const y = row * brick + shift;
      c.moveTo(0, y);
      c.lineTo(width, y);
      for (let x = (row & 1) * brick; x <= width; x += brick * 2) {
        c.moveTo(x, y);
        c.lineTo(x, y + brick);
      }
    }
    c.stroke();
    if (!target) {
      return;
    }

    const board = target.isOwn ? g.board.slice(HIDDEN * COLS) : [...target.board];
    board.forEach((cell, i) => {
      if (cell !== '.') {
        drawTile(c, i % COLS, Math.floor(i / COLS), size, cell, target.isOwn || target.status === 'playing' ? 1 : 0.45);
      }
    });
    if (target.isOwn && playedMs() >= 0) {
      const cells = rules.CELLS[g.piece][g.rot];
      let landing = g.y;
      while (rules.fits(g, g.piece, g.rot, g.x, landing + 1)) {
        landing++;
      }
      c.strokeStyle = COLOUR[g.piece];
      c.lineWidth = Math.max(1, size * 0.07);
      cells.forEach(([x, y]) => {
        if (landing !== g.y && landing + y >= HIDDEN) {
          c.globalAlpha = 0.55;
          c.beginPath();
          c.roundRect((g.x + x) * size + size * 0.12, (landing + y - HIDDEN) * size + size * 0.12, size * 0.76, size * 0.76, size * 0.18);
          c.stroke();
          c.globalAlpha = 1;
        }
      });
      const fading = rules.resting(g) && !reducedMotion.matches ? 1 - (g.lock / rules.LOCK_TICKS) * 0.35 : 1;
      cells.forEach(([x, y]) => {
        if (g.y + y >= HIDDEN) {
          drawTile(c, g.x + x, g.y + y - HIDDEN, size, g.piece, fading);
        }
      });
    }
    if (flash) {
      const age = (now - flash.at) / 260;
      if (age >= 1 || reducedMotion.matches || !target.isOwn) {
        flash = null;
      } else {
        c.fillStyle = `rgba(255, 255, 255, ${0.75 * (1 - age)})`;
        flash.rows.filter((row) => row >= 0).forEach((row) => c.fillRect(0, row * size, width, size));
      }
    }
    const left = -playedMs();
    if (view.phase === 'playing' && left > 0) {
      c.fillStyle = 'rgba(14, 11, 36, 0.6)';
      c.fillRect(0, 0, width, height);
      c.fillStyle = '#fff';
      c.font = `800 ${size * 4}px Raleway, sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(String(Math.ceil(left / 1000)), width / 2, height / 2);
    }
  };

  /**
   * The rubble on its way, from the bottom of the well up: a block per row in its sender's colour, dim while it waits, and
   * filled with a red edge once it comes up with the next piece that clears nothing.
   */
  const drawGauge = (target) => {
    const c = context.gauge;
    const { width, height } = canvases.gauge;
    c.clearRect(0, 0, width, height);
    const size = height / (ROWS - HIDDEN);
    let row = 0;
    (target?.isOwn ? g.queue : []).forEach(([rows, , readyAt, from]) => {
      const waited = Math.min(1, 1 - (readyAt - g.ticks) / WARN_TICKS);
      for (let i = 0; i < rows; i++, row++) {
        const y = height - (row + 1) * size;
        c.globalAlpha = waited >= 1 ? 1 : 0.35;
        c.fillStyle = SEAT_COLOUR[from];
        c.fillRect(0, y + 1, width, size - 2);
        c.globalAlpha = 1;
        if (waited >= 1) {
          c.fillStyle = '#ff2f45';
          c.fillRect(0, y + 1, width * 0.3, size - 2);
        } else {
          c.fillRect(0, y + 1 + (size - 2) * (1 - waited), width, (size - 2) * waited);
        }
      }
    });
  };

  const VIEW_CM = 3600; // how much of the tower is in view

  /**
   * The tower: the sky and the floors around the one the camera follows, everyone's markers (at the edge with an arrow when
   * they're out of view), and the records.
   */
  const drawTower = (target) => {
    const c = context.tower;
    const { width, height } = canvases.tower;
    const scale = height / VIEW_CM;
    const bottom = Math.max(-400, cameraCm - VIEW_CM * 0.42);
    const yOf = (cm) => height - (cm - bottom) * scale;
    const font = Math.max(9, width * 0.12);
    const sky = c.createLinearGradient(0, 0, 0, height);
    const [top, low] = skyAt(cameraCm);
    sky.addColorStop(0, top);
    sky.addColorStop(1, low);
    c.fillStyle = sky;
    c.fillRect(0, 0, width, height);

    // The tower itself, from the ground up
    const wall = width * 0.3;
    c.fillStyle = 'rgba(22, 19, 47, 0.75)';
    c.fillRect(wall, 0, width - wall, Math.min(height, yOf(0)));
    if (yOf(0) < height) {
      c.fillStyle = '#4c7a4a';
      c.fillRect(0, yOf(0), width, height);
    }
    c.font = `700 ${font}px Raleway, sans-serif`;
    c.textBaseline = 'middle';
    c.textAlign = 'right';
    for (let m = Math.max(0, Math.ceil(bottom / 500) * 5); m * 100 < bottom + VIEW_CM; m += 5) {
      const y = yOf(m * 100);
      c.fillStyle = 'rgba(255, 255, 255, 0.35)';
      c.fillRect(wall, y, width * (m % 10 ? 0.05 : 0.1), 1);
      if (m % 10 === 0) {
        c.fillStyle = '#fff';
        c.fillText(String(m), wall - 3, y);
      }
    }
    const line = (cm, colour, label, isDashed) => {
      const y = yOf(cm);
      if (y < -font || y > height + font) {
        return;
      }
      c.strokeStyle = colour;
      c.lineWidth = Math.max(1, width * 0.015);
      c.setLineDash(isDashed ? [width * 0.05, width * 0.04] : []);
      c.beginPath();
      c.moveTo(wall, y);
      c.lineTo(width, y);
      c.stroke();
      c.setLineDash([]);
      c.fillStyle = colour;
      c.textAlign = 'right';
      c.fillText(label, width - 3, y - font * 0.7, width - wall - 6);
    };
    FLOORS.forEach((cm, index) => index > 0 && line(cm, '#7ef0c5', FLOOR_NAMES[index], false));
    if (records?.best) {
      line(records.best.height, '#ffd166', 'Record', true);
    }
    if (records?.you && records.you !== records.best?.height) {
      line(records.you, '#fff', 'Your best', true);
    }

    const players = view?.round?.players ?? [];
    const radius = width * 0.07;
    [...players].sort((a, b) => (a.seat === target?.seat) - (b.seat === target?.seat)).forEach((player) => {
      const isTarget = player.seat === target?.seat;
      const cm = isTarget ? cameraCm : player.height;
      const x = wall + (width - wall) * ((player.seat - 0.5) / SEAT_COLOUR.slice(1).length);
      const y = Math.min(height - radius * 1.6, Math.max(radius * 1.6, yOf(cm) - radius));
      const offBy = yOf(cm) < 0 ? -1 : Number(yOf(cm) > height + radius);
      c.globalAlpha = player.status === 'playing' ? 1 : 0.4;
      c.fillStyle = SEAT_COLOUR[player.seat];
      c.beginPath();
      if (offBy) {
        c.moveTo(x, y + offBy * radius * 1.4);
        c.lineTo(x - radius, y - offBy * radius * 0.4);
        c.lineTo(x + radius, y - offBy * radius * 0.4);
        c.closePath();
      } else {
        c.arc(x, y, isTarget ? radius * 1.25 : radius, 0, Math.PI * 2);
      }
      c.fill();
      if (!offBy) {
        c.fillStyle = '#16132f';
        c.textAlign = 'center';
        c.fillText([...player.name][0]?.toUpperCase() ?? '', x, y + 1);
      }
      c.globalAlpha = 1;
    });
  };

  const drawLone = (c, piece, top, size, isDim) => {
    const cells = rules.CELLS[piece][0];
    const xs = cells.map(([x]) => x);
    const ys = cells.map(([, y]) => y);
    const left = (4 - (Math.max(...xs) - Math.min(...xs) + 1)) / 2 - Math.min(...xs);
    const over = top + (3 - (Math.max(...ys) - Math.min(...ys) + 1)) / 2 - Math.min(...ys);
    cells.forEach(([x, y]) => drawTile(c, x + left, y + over, size, piece, isDim ? 0.4 : 1));
  };

  const drawSides = () => {
    ['hold', 'next'].forEach((name) => context[name].clearRect(0, 0, canvases[name].width, canvases[name].height));
    if (!isUp()) {
      return;
    }
    if (g.hold) {
      drawLone(context.hold, g.hold, 0, canvases.hold.width / 4, !g.canHold);
    }
    for (let i = 0; i < 3; i++) {
      if (pieces[g.drawn + i]) {
        drawLone(context.next, pieces[g.drawn + i], i * 3, canvases.next.width / 4, false);
      }
    }
  };

  let incomingKey = '';

  /**
   * The rubble on its way in words, under the well: who it's from, how much, and when it's ready to come up.
   */
  const showIncoming = () => {
    const queue = isUp() ? g.queue : [];
    const key = queue.map(([rows, , readyAt, from]) => `${rows},${from},${Math.max(0, Math.ceil((readyAt - g.ticks) / 50))}`).join(';');
    if (key === incomingKey) {
      return;
    }
    incomingKey = key;
    out.incoming.replaceChildren(...queue.map(([rows, , readyAt, from]) => {
      const isReady = readyAt <= g.ticks;
      const item = element('li', `climb-incoming-item${isReady ? ' is-ready' : ''}`);
      item.style.setProperty('--climb-seat', SEAT_COLOUR[from]);
      item.textContent = `${roundPlayer(from)?.name ?? '?'}: ${rows}${isReady ? ' now' : ''}`;
      return item;
    }));
  };

  const formatTime = (ms) => {
    const seconds = Math.ceil(Math.max(0, ms) / 1000);
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  };

  /**
   * One frame: the ticks since the last one, then everything that moves.
   */
  const frame = (now) => {
    requestAnimationFrame(frame);
    if (!view) {
      return;
    }
    catchUp();
    const target = view.phase === 'lobby' ? null : shown();
    const height = target?.height ?? 0;
    const elapsed = Math.min(0.1, (now - lastFrame) / 1000);
    lastFrame = now;
    const gap = height - cameraCm;
    cameraCm = reducedMotion.matches || Math.abs(gap) < 1 ? height : cameraCm + gap * Math.min(1, elapsed * 5);

    write(out.height, meters(height));
    const floor = target?.floor ?? 0;
    const next = FLOORS[floor + 1];
    write(out.floor, FLOOR_NAMES[floor]);
    out.progress.value = next ? (height - FLOORS[floor]) / (next - FLOORS[floor]) : 1;
    write(out['next-floor'], next ? `${FLOOR_NAMES[floor + 1]} at ${next / 100} m` : 'The last checkpoint');
    write(out.combo, isUp() ? Math.max(0, g.combo - 1) : 0);
    write(out.sent, target?.sent ?? 0);
    write(out.blocked, target?.blocked ?? 0);
    const lengthMs = view.phase === 'playing' ? view.round.limit * TICK_MS : view.settings.minutes * 60000;
    write(out.time, formatTime(view.phase === 'playing' ? Math.min(lengthMs, lengthMs - playedMs()) : view.phase === 'ended' ? 0 : lengthMs));

    drawWell(now, target);
    drawGauge(target);
    drawTower(target);
    drawSides();
    showIncoming();
  };

  // Keys and buttons ---------------------------------------------------------------------------------------------------

  const press = (letter) => {
    catchUp();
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

  document.addEventListener('keydown', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const letter = KEYS[event.key];
    if (!letter || !isUp() || event.ctrlKey || event.metaKey || event.altKey || target?.closest('input, select, textarea, dialog')) {
      return;
    }
    event.preventDefault(); // no scrolling, and Space doesn't press the button that has the focus
    if (event.isTrusted && !event.repeat) { // a key press made by code is ignored
      press(letter);
    }
  });
  document.addEventListener('keyup', (event) => {
    if (KEYS[event.key]) {
      release(KEYS[event.key]);
    }
  });
  window.addEventListener('blur', releaseAll);

  const padKey = (event) => (event.target instanceof Element ? event.target.closest('[data-blockfall-key]') : null);
  out.pad?.addEventListener('pointerdown', (event) => {
    const button = padKey(event);
    if (button && event.isTrusted) {
      event.preventDefault();
      button.setPointerCapture?.(event.pointerId);
      press(button.dataset.blockfallKey);
    }
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((type) => {
    out.pad?.addEventListener(type, (event) => {
      const button = padKey(event);
      if (button) {
        release(button.dataset.blockfallKey);
      }
    });
  });
  out.pad?.addEventListener('contextmenu', (event) => event.preventDefault());

  out.start.addEventListener('click', () => {
    out.start.blur();
    send('start');
  });
  out.bots.addEventListener('click', (event) => {
    const button = event.target.closest('[data-climb-add-bot]');
    if (button) {
      send('addBot', { level: button.dataset.climbAddBot });
    }
  });
  find('settings').addEventListener('click', () => out['settings-dialog'].showModal());
  out['settings-dialog'].addEventListener('change', (event) => { // each choice is sent as it's picked
    if (event.target.name === 'minutes') {
      send('settings', { minutes: event.target.value });
    } else if (event.target.name === 'spectators') {
      send('spectators', { spectators: event.target.value });
    }
  });

  const leave = async () => {
    if (!watchCode) {
      const body = new URLSearchParams({ room: root.dataset.room, action: 'leave' });
      await fetch(PLAY_URL, { method: 'POST', headers: { Accept: 'application/json' }, body }).catch(() => {});
    }
    location.href = LOBBY_URL;
  };
  find('leave').addEventListener('click', () => {
    if (isUp()) {
      out['leave-dialog'].showModal();
      find('leave-cancel').focus(); // the safe choice is the one Enter picks
    } else {
      leave();
    }
  });
  find('leave-cancel').addEventListener('click', () => out['leave-dialog'].close());
  find('leave-confirm').addEventListener('click', leave);

  out.code.addEventListener('click', async () => {
    const isCopied = await navigator.clipboard?.writeText(out.code.dataset.climbCode).then(() => true, () => false);
    if (isCopied) {
      out['code-label'].textContent = 'Copied';
      setTimeout(() => {
        out['code-label'].textContent = 'Code';
      }, 2000);
    }
  });

  out.well.addEventListener('animationend', () => out.well.classList.remove('is-hit'));
  out.callout.addEventListener('animationend', () => out.callout.classList.remove('is-shown'));
  document.addEventListener('visibilitychange', () => {
    releaseAll();
    schedule();
  });
  // Frames stop in a hidden tab, but the round doesn't: the well goes on (and fills up), as it does on the server
  setInterval(() => document.hidden && catchUp(), 500);
  new ResizeObserver(sharpen).observe(root);

  sharpen();
  requestAnimationFrame(frame);
  loop();
})();
