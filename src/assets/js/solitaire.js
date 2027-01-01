// Solitaire (games/solitaire/): the classic Klondike, draw one, as many times through the deck as you like, but with
// any card (not only a King) allowed on an empty column. Deals the cards (only games that can be won: canBeWon() looks for
// a way through each shuffle first), draws them into data-sol-table and handles the moves: a click (or Enter/Space, as every card you can move is a
// button) sends a card where it fits best, a drag puts it where you drop it, and a click on the stock turns a card. It
// also runs the tools (New game, Undo, Finish), the clock, the pause and full screen (data-sol-play, with the
// Fullscreen API, or covering the window where the browser has none, as on an iPhone).
// It all happens in the browser: nothing goes to the server, and there's no leaderboard. The game being played and the
// stats are kept in localStorage under STORAGE_KEY, so a game can be closed and picked up later in the same browser:
//   {game: {stock, waste, foundations, tableau, moves, ms, started, won}, played, won, bestMs}
// A card is a number from 0 to 51: suit = Math.floor(card / 13) (0 spades, 1 hearts, 2 diamonds, 3 clubs: 1 and 2 are
// red) and rank = card % 13 (0 is the Ace, 12 the King). stock, waste and the four foundations are lists of cards with
// the top one last; each of the seven tableau columns is a list of {c: card, up: whether it's face up}, top last.
// A pile's id (data-sol-pile) is 'stock', 'waste', 'f0'...'f3' (the foundations) or 't0'...'t6' (the columns).
// Undo only lasts as long as the page.
// The cards move: every time the table is drawn again, each card that changed place glides there from where it was
// (and turns over on the way if it was face down), a new game is dealt out of the stock, a card that can't go anywhere
// gives a little shake, and the Kings hop when a game is won. None of it when motion is turned down (the computer's
// prefers-reduced-motion, or the settings' Effects choice: hbHubEffects in effects.js).
(() => {
    const root = document.querySelector('[data-sol]');
    if (!root) return;

    const STORAGE_KEY = 'hbHubSolitaire';
    const SUITS = ['♠', '♥', '♦', '♣']; // the suits' symbols, as in blackjackTable.js
    const SUIT_NAMES = ['spades', 'hearts', 'diamonds', 'clubs'];
    const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
    const RANK_NAMES = ['Ace', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'Jack', 'Queen', 'King'];
    // How far down its column each card sits below the one before it, in card heights (--sol-y in solitaire.css). A
    // face-up card shows enough of itself for its corner's rank and suit (.sol-card-corner) to show
    const FAN_DOWN = 0.1;
    const FAN_UP = 0.3;
    // Where the pips go on a 2 to a 10, laid out as on a real card: [column, row] for each, the column 0 (left), 1
    // (middle) or 2 (right) and the row from 0 (top) to 1 (bottom). They become --sol-pip-x/--sol-pip-y in
    // solitaire.css, and the ones under the middle stand on their heads
    const PIP_LAYOUTS = {
        2: [[1, 0], [1, 1]],
        3: [[1, 0], [1, 0.5], [1, 1]],
        4: [[0, 0], [2, 0], [0, 1], [2, 1]],
        5: [[0, 0], [2, 0], [1, 0.5], [0, 1], [2, 1]],
        6: [[0, 0], [2, 0], [0, 0.5], [2, 0.5], [0, 1], [2, 1]],
        7: [[0, 0], [2, 0], [1, 0.25], [0, 0.5], [2, 0.5], [0, 1], [2, 1]],
        8: [[0, 0], [2, 0], [1, 0.25], [0, 0.5], [2, 0.5], [1, 0.75], [0, 1], [2, 1]],
        9: [[0, 0], [2, 0], [0, 1 / 3], [2, 1 / 3], [1, 0.5], [0, 2 / 3], [2, 2 / 3], [0, 1], [2, 1]],
        10: [[0, 0], [2, 0], [1, 1 / 6], [0, 1 / 3], [2, 1 / 3], [0, 2 / 3], [2, 2 / 3], [1, 5 / 6], [0, 1], [2, 1]],
    };
    // How hard deal() works to give a game that can be won (canBeWon()). Tried on 500 shuffles: with 2,000 positions
    // it found a way through 96% of them, mostly in under a millisecond and at most ~40 ms for one it gave up on
    const SOLVER_NODES = 2000; // the positions it looks at before giving up on a shuffle
    const SOLVER_DEPTH = 400; // and how many moves deep it goes
    const DEAL_TRIES = 20; // shuffles tried before the last one is played anyway
    const DEAL_BUDGET_MS = 1000; // nor any more after this long
    const UNDO_LIMIT = 200;
    const SAVE_EVERY_MS = 5000;
    const DRAG_START_PX = 6; // how far a card has to be pulled before it's a drag instead of a click
    const FINISH_STEP_MS = 90; // the time between cards going up when Finish plays them
    const SLIDE_MS = 250; // a card gliding from one pile to another (as a chess piece does, chessGame.js)
    const TURN_MS = 300; // a card turned over on its way: the same as .sol-card.is-turning's 0.3s in solitaire.css
    const DEAL_STEP_MS = 25; // the time between cards leaving the stock when a new game is dealt
    const NUDGE_MS = 300; // the shake of a card that can't go anywhere
    const IS_REDUCED_MOTION = hbHubEffects.reducedMotion.matches; // the computer's prefers-reduced-motion, or the settings' Effects choice (effects.js)

    const table = root.querySelector('[data-sol-table]');
    const cover = root.querySelector('[data-sol-cover]');
    const resumeButton = root.querySelector('[data-sol-resume]');
    const pauseButton = root.querySelector('[data-sol-pause]');
    const movesText = root.querySelector('[data-sol-moves]');
    const timeText = root.querySelector('[data-sol-time]');
    const message = root.querySelector('[data-sol-message]');
    const wonText = root.querySelector('[data-sol-won]');
    const bestText = root.querySelector('[data-sol-best]');
    const undoButton = root.querySelector('[data-sol-tool="undo"]');
    const finishButton = root.querySelector('[data-sol-tool="finish"]');
    const result = root.querySelector('[data-sol-result]');
    const resultText = root.querySelector('[data-sol-result-text]');
    const confirmDialog = root.querySelector('[data-sol-confirm]');
    const play = root.querySelector('[data-sol-play]');
    const fullscreenButton = root.querySelector('[data-sol-fullscreen]');
    const piles = {};
    table.querySelectorAll('[data-sol-pile]').forEach((element) => { piles[element.dataset.solPile] = element; });

    const suitOf = (card) => Math.floor(card / 13);
    const rankOf = (card) => card % 13;
    const isRed = (card) => suitOf(card) === 1 || suitOf(card) === 2;
    const cardName = (card) => `${RANK_NAMES[rankOf(card)]} of ${SUIT_NAMES[suitOf(card)]}`;

    // ---- A new deal, and the saved one ----

    /**
     * The 52 cards in a random order (Fisher-Yates, with the browser's crypto random numbers).
     */
    function shuffledDeck() {
        const deck = Array.from({ length: 52 }, (_, i) => i);
        const random = new Uint32Array(52);
        crypto.getRandomValues(random);
        for (let i = deck.length - 1; i > 0; i--) {
            const j = random[i] % (i + 1);
            [deck[i], deck[j]] = [deck[j], deck[i]];
        }
        return deck;
    }

    /**
     * One shuffle laid out: 1 to 7 cards in the columns with the last one face up, and the other 24 in the stock.
     */
    function dealOnce() {
        const deck = shuffledDeck();
        const tableau = [];
        for (let column = 0; column < 7; column++) {
            tableau.push(deck.splice(0, column + 1).map((c, i) => ({ c, up: i === column })));
        }
        return {
            stock: deck, waste: [], foundations: [[], [], [], []], tableau,
            moves: 0, ms: 0, started: false, won: false,
        };
    }

    /**
     * A new game that can be won: shuffles until canBeWon() finds a way through one. Most shuffles can be, so it's
     * usually the first or second; if none is found in DEAL_TRIES shuffles or DEAL_BUDGET_MS (a slow phone), the last
     * one is played anyway rather than keep the page waiting.
     */
    function deal() {
        const startedAt = performance.now();
        let dealt = dealOnce();
        for (let tries = 1; tries < DEAL_TRIES && performance.now() - startedAt < DEAL_BUDGET_MS; tries++) {
            if (canBeWon(dealt)) break;
            dealt = dealOnce();
        }
        return dealt;
    }

    // ---- Can a deal be won? ----

    /**
     * Whether the game dealt can be won, looked for with every card known (which is what "can be won" means for a
     * deal: there's a way through, not that it's easy to see). A depth-first search over the positions, with a few
     * shortcuts that keep it quick:
     * - The stock and waste together are one heap you can take any card from: with one card turned at a time and as
     *   many rounds as you like, any of them can be reached by turning cards, and turning changes nothing else.
     * - A card goes up to its foundation at once when no column could still need it (an Ace or a 2, or both cards of
     *   the other colour one rank lower are up already, so nothing is left that could go on it).
     * - Only moves that do something are tried: a run in a column moves from its first face-up card (to turn over the
     *   card under it, or to empty the column) or when the card it uncovers can go up; a whole column never moves to
     *   an empty one; and of several empty columns only the first is tried (they're all the same).
     * - A position seen before (with the columns in any order) isn't looked at again.
     * The shortcuts can miss a way through now and then, and it gives up after SOLVER_NODES positions or SOLVER_DEPTH
     * moves deep, so false means "none found", not "can't be won". That's fine for deal(), which just shuffles again:
     * only true has to be right, and it always is, as every move it makes is one the player could make too.
     */
    function canBeWon(dealt) {
        // A position: each column's face-down cards (down) and face-up run (up), top last, the number of cards on each
        // foundation (found, by suit, which is also the rank of the card that goes there next) and the heap
        const start = {
            down: dealt.tableau.map((column) => column.filter((entry) => !entry.up).map((entry) => entry.c)),
            up: dealt.tableau.map((column) => column.filter((entry) => entry.up).map((entry) => entry.c)),
            found: dealt.foundations.map((foundation) => foundation.length),
            heap: [...dealt.stock, ...dealt.waste],
        };
        const fitsOn = (card, onto) => isRed(card) !== isRed(onto) && rankOf(card) === rankOf(onto) - 1;
        const goesUp = (card, found) => found[suitOf(card)] === rankOf(card);
        const isSafeUp = (card, found) => {
            const rank = rankOf(card);
            if (rank <= 1) return true;
            return isRed(card) ? found[0] >= rank && found[3] >= rank : found[1] >= rank && found[2] >= rank;
        };
        // Positions are never changed, only copied: a copy shares the columns, and a move puts new ones in its place
        const copy = (s) => ({ down: s.down.slice(), up: s.up.slice(), found: s.found.slice(), heap: s.heap });
        // Takes the top count cards off column t in s, turning over the card under them if that empties the run
        const takeFrom = (s, t, count) => {
            const up = s.up[t].slice(0, s.up[t].length - count);
            if (!up.length && s.down[t].length) {
                const down = s.down[t].slice();
                up.push(down.pop());
                s.down[t] = down;
            }
            s.up[t] = up;
        };
        // Puts up every card that's safe to (isSafeUp()), until there are none
        const playSafeCards = (s) => {
            for (let moved = true; moved;) {
                moved = false;
                for (let t = 0; t < 7; t++) {
                    const top = s.up[t][s.up[t].length - 1];
                    if (top !== undefined && goesUp(top, s.found) && isSafeUp(top, s.found)) {
                        s.found[suitOf(top)]++;
                        takeFrom(s, t, 1);
                        moved = true;
                    }
                }
                const card = s.heap.find((c) => goesUp(c, s.found) && isSafeUp(c, s.found));
                if (card !== undefined) {
                    s.found[suitOf(card)]++;
                    s.heap = s.heap.filter((c) => c !== card);
                    moved = true;
                }
            }
        };
        // The heap is whatever isn't in a column or up, so the columns (in any order) and foundations say it all
        const asText = (cards) => String.fromCharCode(...cards.map((c) => c + 48));
        const keyOf = (s) => `${s.found.join(',')};${s.down.map((down, t) => `${asText(down)}/${asText(s.up[t])}`).sort().join(';')}`;

        const seen = new Set();
        let nodes = 0;
        const search = (s, depth) => {
            playSafeCards(s);
            if (s.found.every((n) => n === 13)) return true;
            if (nodes >= SOLVER_NODES || depth >= SOLVER_DEPTH) return false;
            const key = keyOf(s);
            if (seen.has(key)) return false;
            seen.add(key);
            nodes++;

            // Every move worth trying, each with how promising it looks (turning over a card in a long column most)
            const tries = [];
            const firstEmpty = s.up.findIndex((up) => !up.length); // a column with no face-up card has none at all
            for (let t = 0; t < 7; t++) {
                const up = s.up[t];
                if (!up.length) continue;
                const hidden = s.down[t].length;
                const top = up[up.length - 1];
                if (goesUp(top, s.found)) {
                    const next = copy(s);
                    next.found[suitOf(top)]++;
                    takeFrom(next, t, 1);
                    tries.push([up.length === 1 && hidden ? 10 + hidden : 3, next]);
                }
                for (let i = 0; i < up.length; i++) {
                    if (i > 0 && !goesUp(up[i - 1], s.found)) continue;
                    for (let d = 0; d < 7; d++) {
                        if (d === t) continue;
                        const onto = s.up[d];
                        if (onto.length ? !fitsOn(up[i], onto[onto.length - 1]) : d !== firstEmpty || (i === 0 && !hidden)) continue;
                        const next = copy(s);
                        next.up[d] = onto.concat(up.slice(i));
                        takeFrom(next, t, up.length - i);
                        tries.push([i === 0 && hidden ? 10 + hidden : 2, next]);
                    }
                }
            }
            s.heap.forEach((card) => {
                const rest = s.heap.filter((c) => c !== card);
                if (goesUp(card, s.found)) {
                    const next = copy(s);
                    next.found[suitOf(card)]++;
                    next.heap = rest;
                    tries.push([3, next]);
                }
                for (let d = 0; d < 7; d++) {
                    const onto = s.up[d];
                    if (onto.length ? !fitsOn(card, onto[onto.length - 1]) : d !== firstEmpty) continue;
                    const next = copy(s);
                    next.up[d] = onto.concat(card);
                    next.heap = rest;
                    tries.push([onto.length ? 1 : 0, next]);
                }
            });
            tries.sort((a, b) => b[0] - a[0]);
            return tries.some(([, next]) => search(next, depth + 1));
        };
        return search(start, 0);
    }

    /**
     * Whether a saved game is one that can be played: the right shape, and every card exactly once.
     */
    function isValidGame(saved) {
        if (!saved || typeof saved !== 'object') return false;
        const { stock, waste, foundations, tableau } = saved;
        const isCardList = (list) => Array.isArray(list) && list.every((c) => Number.isInteger(c) && c >= 0 && c < 52);
        if (!isCardList(stock) || !isCardList(waste)) return false;
        if (!Array.isArray(foundations) || foundations.length !== 4 || !foundations.every(isCardList)) return false;
        if (!Array.isArray(tableau) || tableau.length !== 7) return false;
        if (!tableau.every((column) => Array.isArray(column) && isCardList(column.map((entry) => entry?.c)))) return false;
        const all = [...stock, ...waste, ...foundations.flat(), ...tableau.flat().map((entry) => entry.c)];
        return all.length === 52 && new Set(all).size === 52
            && Number.isFinite(saved.moves) && Number.isFinite(saved.ms);
    }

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
    const count = (value) => (Number.isInteger(value) && value >= 0 ? value : 0);
    const store = {
        game: null,
        played: count(saved.played),
        won: count(saved.won),
        bestMs: Number.isFinite(saved.bestMs) && saved.bestMs > 0 ? saved.bestMs : null,
    };

    let game = isValidGame(saved.game) ? saved.game : deal();
    game.tableau.forEach((column) => column.forEach((entry) => { entry.up = entry.up === true; }));
    game.started = game.started === true;
    game.won = game.won === true;

    let undo = []; // the game before each move, as JSON
    let paused = false;
    let busy = false; // Finish is playing the cards up, so nothing else can be done
    let runningSince = 0; // performance.now() when the clock last started, 0 while stopped
    let lastSave = 0;
    let messageTimer = 0;
    // How the next draw() brings the cards in, besides gliding each from where it was: 'deal' (all out of the stock),
    // 'reset' (the waste turned back over onto the stock) or a Map of card => DOMRect where dragged cards were let go
    let arrival = null;
    let celebrate = false; // the game was won just now (not before the page opened), so the Kings hop

    const playedMs = () => game.ms + (runningSince ? performance.now() - runningSince : 0);

    function save() {
        if (runningSince) {
            game.ms = playedMs();
            runningSince = performance.now();
        }
        store.game = game;
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
        } catch {
            // no storage: the game only lasts as long as the page
        }
    }

    // ---- The rules ----

    const pileCards = (id) => {
        if (id === 'stock') return game.stock;
        if (id === 'waste') return game.waste;
        if (id[0] === 'f') return game.foundations[Number(id.slice(1))];
        return game.tableau[Number(id.slice(1))];
    };
    const cardAt = (id, index) => (id[0] === 't' ? pileCards(id)[index]?.c : pileCards(id)[index]);
    const topOf = (id) => {
        const cards = pileCards(id);
        return cards.length ? cardAt(id, cards.length - 1) : null;
    };

    /**
     * The cards that would move if the card at index in pile id is picked up (it and everything on it), or null when
     * it can't be: only the top card of the waste or a foundation, and only face-up cards in a column (a face-up run
     * in a column is always in order, as nothing else can be put there).
     */
    function pickUp(id, index) {
        const cards = pileCards(id);
        if (index < 0 || index >= cards.length) return null;
        if (id === 'waste' || id[0] === 'f') return index === cards.length - 1 ? [cards[index]] : null;
        if (id[0] === 't') return cards[index].up ? cards.slice(index).map((entry) => entry.c) : null;
        return null;
    }

    /**
     * Whether cards (the bottom one first) can go on pile to: a foundation takes one card, an Ace when it's empty and
     * otherwise the next one up in its suit; a column takes any card when it's empty (not only a King, as in strict
     * Klondike, so a game can't get stuck on a card buried under its own column) and otherwise the next one down in
     * the other colour.
     */
    function canPlace(cards, to) {
        const top = topOf(to);
        const first = cards[0];
        if (to[0] === 'f') {
            if (cards.length !== 1) return false;
            return top === null ? rankOf(first) === 0 : suitOf(first) === suitOf(top) && rankOf(first) === rankOf(top) + 1;
        }
        if (to[0] === 't') {
            return top === null || (isRed(first) !== isRed(top) && rankOf(first) === rankOf(top) - 1);
        }
        return false;
    }

    /**
     * Where a click on a card sends it: up to a foundation if it's a single card that fits there, otherwise to a column
     * it fits on (one with cards before an empty one, and never a card that's already at the top of its column to
     * another empty one). null when it fits nowhere.
     */
    function bestTarget(id, index) {
        const cards = pickUp(id, index);
        if (!cards) return null;
        if (id[0] !== 'f') {
            for (let f = 0; f < 4; f++) if (canPlace(cards, `f${f}`)) return `f${f}`;
        }
        const columns = [0, 1, 2, 3, 4, 5, 6].map((t) => `t${t}`).filter((to) => to !== id);
        const filled = columns.find((to) => topOf(to) !== null && canPlace(cards, to));
        if (filled) return filled;
        if (id[0] === 't' && index === 0) return null; // already the bottom of its own column
        return columns.find((to) => topOf(to) === null && canPlace(cards, to)) ?? null;
    }

    function rememberForUndo() {
        undo.push(JSON.stringify({
            stock: game.stock, waste: game.waste, foundations: game.foundations, tableau: game.tableau, moves: game.moves,
        }));
        if (undo.length > UNDO_LIMIT) undo.shift();
    }

    // The first move of a game starts the clock and counts it as played
    function startIfNew() {
        if (game.started) return;
        game.started = true;
        store.played++;
    }

    /**
     * Moves the card at index in pile from (and everything on it) to pile to, turning over the card it uncovers.
     */
    function move(from, index, to) {
        rememberForUndo();
        startIfNew();
        const source = pileCards(from);
        const moving = source.splice(index);
        if (to[0] === 't') pileCards(to).push(...moving.map((card) => (from[0] === 't' ? card : { c: card, up: true })));
        else pileCards(to).push(...moving.map((card) => (from[0] === 't' ? card.c : card)));
        if (from[0] === 't' && source.length && !source[source.length - 1].up) source[source.length - 1].up = true;
        game.moves++;
        afterMove();
    }

    // A click on the stock: turns its top card over onto the waste, or, when it's empty, puts the waste back
    function drawStock() {
        if (!game.stock.length && !game.waste.length) return;
        rememberForUndo();
        startIfNew();
        if (game.stock.length) {
            game.waste.push(game.stock.pop());
        } else {
            game.stock = game.waste.reverse().splice(0);
            arrival = 'reset';
        }
        game.moves++;
        afterMove();
    }

    const hasWon = () => game.foundations.every((foundation) => foundation.length === 13);
    const canFinish = () => !game.won && !game.stock.length && !game.waste.length
        && game.tableau.every((column) => column.every((entry) => entry.up));

    function afterMove() {
        if (hasWon()) {
            game.ms = playedMs();
            runningSince = 0;
            game.won = true;
            celebrate = true;
            store.won++;
            const isBest = store.bestMs === null || game.ms < store.bestMs;
            if (isBest) store.bestMs = game.ms;
            undo = [];
            resultText.textContent = `You won in ${formatTime(game.ms)} with ${game.moves} moves. `
                + (isBest ? "That's your best time yet!" : `Your best time is ${formatTime(store.bestMs)}.`);
        }
        save();
        draw();
        updateClock();
    }

    // Finish: every card left goes up to the foundations, one at a time
    function finish() {
        if (!canFinish() || busy || paused) return;
        busy = true;
        const step = () => {
            if (game.won || paused) {
                busy = false;
                // The winning move has drawn the table already: drawing it again would start the Kings' hop over
                if (!game.won) draw();
                return;
            }
            for (let t = 0; t < 7; t++) {
                const column = game.tableau[t];
                if (!column.length) continue;
                const to = [0, 1, 2, 3].map((f) => `f${f}`).find((f) => canPlace([column[column.length - 1].c], f));
                if (to) {
                    move(`t${t}`, column.length - 1, to);
                    setTimeout(step, FINISH_STEP_MS);
                    return;
                }
            }
            busy = false; // can't happen with every card face up, but never get stuck
            draw();
        };
        step();
    }

    function takeBack() {
        if (busy || paused || drag || game.won || !undo.length) return;
        Object.assign(game, JSON.parse(undo.pop()));
        save();
        draw();
    }

    // ---- Drawing ----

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

    // A small span with a class and some text, for the bits of a card's face
    const faceBit = (className, text) => {
        const bit = document.createElement('span');
        bit.className = className;
        bit.textContent = text;
        return bit;
    };

    /**
     * What's printed on a face-up card, as on a classic deck: the rank over the suit in the top corner and again, upside
     * down, in the bottom one, and in the middle one big suit on an Ace, the pips laid out on a 2 to a 10
     * (PIP_LAYOUTS), or a frame with the letter and suit on a Jack, Queen or King. All decoration: the card's
     * aria-label says what it is.
     */
    function cardFace(card) {
        const rank = rankOf(card);
        const suit = SUITS[suitOf(card)];
        const corner = (extra) => {
            const element = faceBit(`sol-card-corner${extra}`, '');
            element.append(faceBit('sol-card-rank', RANKS[rank]), faceBit('sol-card-suit', suit));
            return element;
        };
        const bits = [corner(''), corner(' is-flipped')];
        if (rank === 0) {
            bits.push(faceBit('sol-card-ace', suit));
        } else if (rank >= 10) {
            const court = faceBit('sol-card-court', '');
            court.append(faceBit('sol-card-court-letter', RANKS[rank]), faceBit('sol-card-court-suit', suit));
            bits.push(court);
        } else {
            PIP_LAYOUTS[rank + 1].forEach(([x, y]) => {
                const pip = faceBit(y > 0.5 ? 'sol-card-pip is-flipped' : 'sol-card-pip', suit);
                pip.style.setProperty('--sol-pip-x', x);
                pip.style.setProperty('--sol-pip-y', y);
                bits.push(pip);
            });
        }
        return bits;
    }

    /**
     * One card, printed as a classic deck's are (cardFace()). A card you can do something with is a button (pile and
     * index say where it is), the others are pictures. data-sol-card is the card, face down too, so slideCards() can
     * find it again.
     */
    function cardElement(card, faceUp, pile = null, index = 0) {
        const element = document.createElement(pile !== null ? 'button' : 'span');
        element.className = 'sol-card';
        element.dataset.solCard = card;
        if (pile !== null) {
            element.type = 'button';
            element.dataset.solFrom = pile;
            element.dataset.solIndex = index;
        } else {
            element.setAttribute('role', 'img');
        }
        if (!faceUp) {
            element.classList.add('is-back');
            element.setAttribute('aria-label', 'Face-down card');
            return element;
        }
        element.classList.add(isRed(card) ? 'is-red' : 'is-black');
        element.setAttribute('aria-label', cardName(card));
        element.append(...cardFace(card));
        return element;
    }

    // An empty place on the table: a card-shaped outline on the felt, with a mark of what goes there
    function slotElement(mark, label, isButton = false) {
        const element = document.createElement(isButton ? 'button' : 'span');
        element.className = 'sol-slot';
        if (isButton) element.type = 'button';
        else element.setAttribute('aria-hidden', 'true');
        if (label) element.setAttribute('aria-label', label);
        element.textContent = mark;
        return element;
    }

    function drawPiles() {
        // The stock's top card is a button that draws, not a card you can pick up. Once it's empty, its place is a
        // button that puts the waste back (while there's a waste)
        if (game.stock.length) {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'sol-card is-back';
            button.dataset.solStock = '';
            button.dataset.solCard = game.stock[game.stock.length - 1]; // so it's seen flying over to the waste
            button.setAttribute('aria-label', `Draw a card (${game.stock.length} left)`);
            piles.stock.replaceChildren(button);
        } else if (game.waste.length) {
            const button = slotElement('', 'Turn the waste back over', true);
            button.classList.add('ui-rotate');
            button.dataset.solStock = '';
            piles.stock.replaceChildren(button);
        } else {
            piles.stock.replaceChildren(slotElement('', ''));
        }
        piles.stock.classList.toggle('is-deep', game.stock.length > 1);

        // The waste and the foundations show their top card, with the one under it behind it for when it's dragged
        const drawTopTwo = (id, emptyMark) => {
            const cards = pileCards(id);
            const children = [slotElement(emptyMark, '')];
            if (cards.length > 1) children.push(cardElement(cards[cards.length - 2], true));
            if (cards.length) children.push(cardElement(cards[cards.length - 1], true, id, cards.length - 1));
            piles[id].replaceChildren(...children);
        };
        drawTopTwo('waste', '');
        for (let f = 0; f < 4; f++) drawTopTwo(`f${f}`, 'A');

        game.tableau.forEach((column, t) => {
            const id = `t${t}`;
            const children = [slotElement('', '')]; // any card goes on an empty column, so no mark
            let y = 0;
            column.forEach((entry, i) => {
                const element = cardElement(entry.c, entry.up, entry.up ? id : null, i);
                element.style.setProperty('--sol-y', y);
                children.push(element);
                y += entry.up ? FAN_UP : FAN_DOWN;
            });
            piles[id].replaceChildren(...children);
            piles[id].style.setProperty('--sol-depth', column.length ? y - (column[column.length - 1].up ? FAN_UP : FAN_DOWN) : 0);
        });
    }

    // ---- Motion: the cards are drawn straight where they belong, then each one that moved is sent back to where it
    // was on screen and glides home (measured, not worked out, so it's right whatever the screen's size) ----

    // The middle of an element on screen. Cards are compared by their middles, as one squeezed edge on mid-turn is
    // narrower but still centred on the same place
    const centre = (element) => {
        const rect = element.getBoundingClientRect();
        return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    };

    // Where every card on the table is on screen now (mid-flight ones included), and whether it's face up (one still
    // turning counts as face down, so it turns again rather than its face popping up)
    function cardPositions() {
        const found = new Map();
        table.querySelectorAll('[data-sol-card]').forEach((element) => {
            const up = !element.classList.contains('is-back') && !element.classList.contains('is-turning');
            found.set(element.dataset.solCard, { at: centre(element), up });
        });
        return found;
    }

    /**
     * Makes element (already drawn where it belongs) start dx, dy pixels away and glide home, over the other cards.
     * turn: it was face down, and comes round to its face on the way (squeezed edge on halfway, where its back, the
     * ::after of .is-turning in solitaire.css, drops away). delay: it waits where it starts first, for the deal.
     */
    function fly(element, dx, dy, { turn = false, delay = 0 } = {}) {
        const at = (share, width) => ({ transform: `translate(${dx * share}px, ${dy * share}px) scaleX(${width})`, zIndex: 2 });
        // A turn runs at an even pace with the easing on each half, so it's edge on exactly when the back drops away
        const frames = turn
            ? [{ ...at(1, 1), easing: 'ease-in' }, { ...at(0.5, 0), offset: 0.5, easing: 'ease-out' }, at(0, 1)]
            : [at(1, 1), at(0, 1)];
        if (turn) {
            element.classList.add('is-turning');
            element.style.animationDelay = `${delay}ms`; // the back's own (CSS) animation waits as long
        }
        // A card waiting on the stock to be dealt lets clicks through to it until it's home (any other card in flight
        // is still where a click on it should land)
        if (delay > 0) element.classList.add('is-flying');
        const animation = element.animate(frames, {
            duration: turn ? TURN_MS : SLIDE_MS, delay, easing: turn ? 'linear' : 'ease-out', fill: 'backwards',
        });
        animation.onfinish = () => element.classList.remove('is-turning', 'is-flying');
    }

    /**
     * After the table is drawn: each card glides from where it was before (before, from cardPositions()), or from
     * where arrival says. A card that wasn't on screen before (the one under a pile's top card, the stock's next)
     * is simply there.
     */
    function slideCards(before) {
        // (A pile in the top row is exactly one card, so its middle is a card's middle there)
        if (arrival === 'deal') {
            const stock = centre(piles.stock);
            // Dealt a row at a time, left to right, as at a real table
            game.tableau.forEach((column, t) => {
                piles[`t${t}`].querySelectorAll('[data-sol-card]').forEach((element, i) => {
                    const at = centre(element);
                    const order = i * 7 - (i * (i - 1)) / 2 + (t - i); // the cards dealt before this one
                    fly(element, stock.x - at.x, stock.y - at.y, {
                        turn: !element.classList.contains('is-back'), delay: order * DEAL_STEP_MS,
                    });
                });
            });
            return;
        }
        const letGoAt = arrival instanceof Map ? arrival : null;
        table.querySelectorAll('[data-sol-card]').forEach((element) => {
            const card = element.dataset.solCard;
            const was = before.get(card);
            let from = letGoAt?.get(card) ?? was?.at;
            if (!from && arrival === 'reset' && piles.stock.contains(element)) from = centre(piles.waste);
            if (!from) return;
            const at = centre(element);
            const dx = from.x - at.x;
            const dy = from.y - at.y;
            const turn = was !== undefined && !was.up && !element.classList.contains('is-back');
            if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && !turn) return;
            fly(element, dx, dy, { turn });
        });
    }

    // A card that can't go anywhere shakes its head
    function nudge(element) {
        if (IS_REDUCED_MOTION) return;
        element.animate([
            { transform: 'translateX(0)' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' },
            { transform: 'translateX(-3px)' }, { transform: 'translateX(0)' },
        ], { duration: NUDGE_MS, easing: 'ease-in-out' });
    }

    function draw() {
        // Keyboard focus stays on the same card (or its pile) when the table is drawn again
        const focused = document.activeElement;
        const focusedCard = focused instanceof Element && table.contains(focused) ? focused.getAttribute('aria-label') : null;
        const focusedPile = focused instanceof Element ? focused.closest('[data-sol-pile]')?.dataset.solPile : null;

        const before = IS_REDUCED_MOTION ? null : cardPositions();
        drawPiles();
        if (before) slideCards(before);
        arrival = null;
        table.classList.toggle('is-paused', paused);
        table.classList.toggle('is-won', game.won);
        table.classList.toggle('is-celebrating', game.won && celebrate && !IS_REDUCED_MOTION);
        cover.hidden = !paused;
        movesText.textContent = `${game.moves} ${game.moves === 1 ? 'move' : 'moves'}`;
        timeText.textContent = formatTime(playedMs());
        pauseButton.textContent = paused ? 'Carry on' : 'Pause';
        pauseButton.setAttribute('aria-pressed', String(paused));
        pauseButton.disabled = !game.started || game.won;
        undoButton.disabled = busy || game.won || !undo.length;
        finishButton.disabled = busy || !canFinish();
        result.hidden = !game.won;
        wonText.textContent = `${store.won}/${store.played}`;
        bestText.textContent = store.bestMs === null ? '-' : formatTime(store.bestMs);

        if (focusedCard !== null) {
            const buttons = [...table.querySelectorAll('button')];
            const again = buttons.find((button) => button.getAttribute('aria-label') === focusedCard)
                ?? (focusedPile ? [...piles[focusedPile].querySelectorAll('button')].pop() : null)
                ?? piles.stock.querySelector('button');
            again?.focus({ preventScroll: true });
        }
    }

    // ---- The clock: runs once a game has started, while the page is on screen and it isn't paused ----

    function updateClock() {
        const shouldRun = game.started && !game.won && !paused && document.visibilityState === 'visible';
        if (shouldRun && !runningSince) runningSince = performance.now();
        if (!shouldRun && runningSince) {
            game.ms = playedMs();
            runningSince = 0;
            save();
        }
    }

    function setPaused(on) {
        if (!game.started || game.won || busy) return;
        paused = on;
        updateClock();
        draw();
        if (!on) piles.stock.querySelector('button')?.focus({ preventScroll: true });
    }

    function startGame() {
        if (runningSince) runningSince = 0;
        game = deal();
        undo = [];
        paused = false;
        celebrate = false;
        arrival = 'deal';
        message.textContent = '';
        save();
        draw();
        updateClock();
    }

    // A new game, asking first if one that has been started is being played
    function askNewGame() {
        if (busy) return;
        if (!game.started || game.won || typeof confirmDialog.showModal !== 'function') {
            startGame();
            return;
        }
        confirmDialog.returnValue = '';
        confirmDialog.addEventListener('close', () => {
            if (confirmDialog.returnValue === 'yes') startGame();
        }, { once: true });
        confirmDialog.showModal();
    }

    // ---- Input ----

    const canPlay = () => !game.won && !paused && !busy;
    let drag = null; // a card being pulled: {pointer, from, index, x, y, layer (once it's moving), lifted}
    let ignoreClickUntil = 0;

    // A click (or Enter/Space) on a card sends it where it fits best; on the stock it draws
    table.addEventListener('click', (event) => {
        if (performance.now() < ignoreClickUntil || !canPlay()) return;
        if (event.target.closest('[data-sol-stock]')) {
            drawStock();
            return;
        }
        const card = event.target.closest('[data-sol-from]');
        if (!card) return;
        const from = card.dataset.solFrom;
        const index = Number(card.dataset.solIndex);
        const to = bestTarget(from, index);
        if (to) {
            move(from, index, to);
        } else {
            say(`The ${cardName(cardAt(from, index))} can't go anywhere right now.`);
            nudge(card);
        }
    });

    table.addEventListener('pointerdown', (event) => {
        if (event.button > 0 || drag || !canPlay()) return;
        const card = event.target.closest('[data-sol-from]');
        if (!card) return;
        drag = {
            pointer: event.pointerId, from: card.dataset.solFrom, index: Number(card.dataset.solIndex),
            x: event.clientX, y: event.clientY, layer: null, lifted: [],
        };
    });

    // Once the card has been pulled far enough, it and the cards on it are lifted into a layer that follows the pointer
    function liftCards() {
        const elements = [...piles[drag.from].querySelectorAll('[data-sol-from]')]
            .filter((element) => Number(element.dataset.solIndex) >= drag.index);
        if (!elements.length) return false;
        const first = elements[0].getBoundingClientRect();
        const layer = document.createElement('div');
        layer.className = 'sol-drag';
        layer.setAttribute('aria-hidden', 'true');
        layer.style.setProperty('--sol-card-w', `${first.width}px`);
        layer.style.left = `${first.left}px`;
        layer.style.top = `${first.top}px`;
        elements.forEach((element) => {
            const copy = element.cloneNode(true);
            copy.removeAttribute('style'); // its --sol-y: set again below through the CSSOM, which the CSP allows
            // The same for its pips' places (cardFace()), rather than trusting the cloned style attributes
            const pips = element.querySelectorAll('.sol-card-pip');
            copy.querySelectorAll('.sol-card-pip').forEach((pip, i) => {
                pip.removeAttribute('style');
                pip.style.setProperty('--sol-pip-x', pips[i].style.getPropertyValue('--sol-pip-x'));
                pip.style.setProperty('--sol-pip-y', pips[i].style.getPropertyValue('--sol-pip-y'));
            });
            copy.classList.remove('is-turning'); // picked up mid-turn: the copy is already face up
            copy.tabIndex = -1;
            copy.style.top = `${element.getBoundingClientRect().top - first.top}px`;
            layer.append(copy);
            element.classList.add('is-lifted');
        });
        // In full screen only what's inside the full screen element is shown, so the layer goes in there
        (document.fullscreenElement === play ? play : document.body).append(layer);
        drag.layer = layer;
        drag.lifted = elements;
        try { table.setPointerCapture(drag.pointer); } catch { /* not a real pointer: the table still gets the moves */ }
        return true;
    }

    table.addEventListener('pointermove', (event) => {
        if (!drag || drag.pointer !== event.pointerId) return;
        const dx = event.clientX - drag.x;
        const dy = event.clientY - drag.y;
        if (!drag.layer) {
            if (event.buttons === 0) { drag = null; return; } // let go somewhere else before it was a drag
            if (Math.hypot(dx, dy) < DRAG_START_PX) return;
            if (!liftCards()) { drag = null; return; }
        }
        event.preventDefault();
        drag.layer.style.transform = `translate(${dx}px, ${dy}px)`;
    });

    // The pile under the pointer when the cards are let go (the dragged layer lets the pointer through)
    function pileAt(x, y) {
        const element = document.elementFromPoint(x, y);
        const pile = element?.closest('[data-sol-pile]');
        return pile && table.contains(pile) ? pile.dataset.solPile : null;
    }

    function letGo(event, drop) {
        if (!drag || drag.pointer !== event.pointerId) return;
        const { from, index, layer, lifted } = drag;
        drag = null;
        if (!layer) return; // not pulled far enough: it's a click
        ignoreClickUntil = performance.now() + 100;
        // Where each card was let go, so it glides on from there into its new pile, or back to its old one
        const letGoAt = new Map([...layer.children].map((copy) => [copy.dataset.solCard, centre(copy)]));
        layer.remove();
        lifted.forEach((element) => element.classList.remove('is-lifted'));
        const to = drop ? pileAt(event.clientX, event.clientY) : null;
        const cards = pickUp(from, index);
        if (to && to !== from && cards && canPlace(cards, to)) {
            arrival = letGoAt;
            move(from, index, to);
        } else if (!IS_REDUCED_MOTION) {
            lifted.forEach((element) => {
                const from = letGoAt.get(element.dataset.solCard);
                const at = centre(element);
                if (from) fly(element, from.x - at.x, from.y - at.y);
            });
        }
    }
    table.addEventListener('pointerup', (event) => letGo(event, true));
    table.addEventListener('pointercancel', (event) => letGo(event, false));

    root.addEventListener('click', (event) => {
        const tool = event.target.closest('[data-sol-tool]');
        if (!tool) return;
        const name = tool.dataset.solTool;
        if (name === 'new') askNewGame();
        if (name === 'undo') takeBack();
        if (name === 'finish') finish();
    });

    pauseButton.addEventListener('click', () => setPaused(!paused));
    resumeButton.addEventListener('click', () => setPaused(false));

    // ---- Full screen: the browser's own (the Fullscreen API, which Esc leaves) where it has one, otherwise
    // .sol-play just covers the window (is-fills-window in solitaire.css), which Esc or the button leaves too ----

    const canFullscreen = document.fullscreenEnabled === true && typeof play.requestFullscreen === 'function';
    let fillsWindow = false;

    const isFullscreen = () => document.fullscreenElement === play || fillsWindow;

    // The look and the button follow whichever full screen it's in (and the browser's, when Esc leaves it)
    function showFullscreen() {
        const on = isFullscreen();
        play.classList.toggle('is-fullscreen', on);
        play.classList.toggle('is-fills-window', fillsWindow);
        fullscreenButton.textContent = on ? 'Exit full screen' : 'Full screen';
        fullscreenButton.setAttribute('aria-pressed', String(on));
    }

    function setFullscreen(on) {
        if (on === isFullscreen()) return;
        if (!on) {
            fillsWindow = false;
            if (document.fullscreenElement === play) document.exitFullscreen().catch(() => {});
        } else if (canFullscreen) {
            // Refused (in a frame that doesn't allow it, say): covers the window instead
            play.requestFullscreen().catch(() => {
                fillsWindow = true;
                showFullscreen();
            });
        } else {
            fillsWindow = true;
        }
        showFullscreen();
    }

    fullscreenButton.addEventListener('click', () => setFullscreen(!isFullscreen()));
    document.addEventListener('fullscreenchange', showFullscreen);
    document.addEventListener('keydown', (event) => {
        if (event.key !== 'Escape' || !fillsWindow || confirmDialog.open) return;
        setFullscreen(false);
    });

    // Ctrl + Z is undo anywhere on the page (not while a card is being dragged: takeBack() waits for it)
    document.addEventListener('keydown', (event) => {
        if (!event.ctrlKey || event.altKey || event.metaKey || event.key.toLowerCase() !== 'z') return;
        if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable], dialog')) return;
        if (confirmDialog.open) return;
        event.preventDefault();
        takeBack();
    });

    document.addEventListener('visibilitychange', updateClock);
    window.addEventListener('pagehide', save);

    setInterval(() => {
        timeText.textContent = formatTime(playedMs());
        if (runningSince && performance.now() - lastSave > SAVE_EVERY_MS) {
            lastSave = performance.now();
            save();
        }
    }, 250);

    // ---- Start: the game from last time, or a new deal ----

    if (game.won) {
        resultText.textContent = `You won in ${formatTime(game.ms)} with ${game.moves} moves.`;
    } else if (game.started) {
        say('Your game from last time. Press New game for a new one.', 4000);
    }
    if (!isValidGame(saved.game)) arrival = 'deal'; // a new deal, not the game from last time
    save();
    draw();
    updateClock();
})();
