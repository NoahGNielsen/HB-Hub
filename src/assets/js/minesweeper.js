// Minesweeper's page (games/minesweeper/): everything around the game. The game itself is in assets/games/minesweeper/js/,
// right on the page (data-minesweeper-game), and is loaded after this file, so these listeners are there for the
// first board's "new".
// It listens for the game's minesweeper:* events on the document (main.js sends them): "new" (a new board, detail
// {size}), "won" ({size, ms, best, isBest}, the server's time and the player's best), "tooFast" (the same, for a win
// the server's anticheat didn't count: faster than a person can click), "lost", "scripted" (the game stopped itself: a
// click on the board was made by code, like from the console) and "error" ({error}, the server's code). A win or an
// error goes in the line above the game (data-minesweeper-result), and the Leaderboard button
// (data-minesweeper-leaderboard) goes to the board being played.
// On the guest Minesweeper (/play/minesweeper, data-minesweeper-guest) there's no Leaderboard button, and a win's line
// links to signing up instead of a best time.
(() => {
  if (!document.querySelector('[data-minesweeper-game]')) {
    return;
  }

  const SIZES = { 9: ['easy', 'Easy'], 16: ['medium', 'Medium'], 30: ['hard', 'Hard'] }; // HBHUB_MINESWEEPER_SIZES
  const ERRORS = {
    gameOver: 'This game was ended because a new one was started in another tab. Click the face for a new game.',
    blocked: "Games are blocked for you right now, so this game can't go on.",
    closed: "Games aren't open right now, so this game can't go on.",
    offline: "Couldn't reach HB Hub. Check your connection and click the square again.",
  };
  const result = document.querySelector('[data-minesweeper-result]');
  const leaderboard = document.querySelector('[data-minesweeper-leaderboard]');

  /**
   * A time in ms like the leaderboard shows it: "12.34 s", or "1:02.50" from a minute (hbHubMinesweeperTime()).
   */
  const formatTime = (ms) => {
    const seconds = Math.floor(ms / 1000);
    const hundredths = String(Math.floor((ms % 1000) / 10)).padStart(2, '0');
    return seconds >= 60
      ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}.${hundredths}`
      : `${seconds}.${hundredths} s`;
  };

  /**
   * Shows a message above the frame (null hides it). link is [text, address] for a link after it.
   */
  const show = (text, isError = false, link = null) => {
    if (!result) {
      return;
    }
    result.hidden = text === null;
    result.classList.toggle('is-error', isError);
    result.textContent = text ?? '';
    if (link) {
      const a = document.createElement('a');
      a.textContent = link[0];
      a.href = link[1];
      result.append(' ', a);
    }
  };

  const boardUrl = (size) => `/games/minesweeper/leaderboard?size=${SIZES[size]?.[0] ?? 'medium'}`;

  document.addEventListener('minesweeper:new', (event) => {
    show(null);
    leaderboard?.setAttribute('href', boardUrl(event.detail?.size));
  });

  document.addEventListener('minesweeper:lost', () => show(null));

  // The guest Minesweeper at /play/minesweeper: where signing up goes, as guests have no best times or leaderboard
  const guestSignup = document.querySelector('[data-minesweeper-guest]')?.dataset.minesweeperGuest ?? null;

  document.addEventListener('minesweeper:won', (event) => {
    const { size, ms, best, isBest } = event.detail ?? {};
    const name = SIZES[size]?.[1] ?? '';
    if (guestSignup !== null) {
      show(`You won ${name} in ${formatTime(ms)}!`, false, ['Sign up free to get on the leaderboard', guestSignup]);
      return;
    }
    show(
      `You won ${name} in ${formatTime(ms)}. ` + (isBest ? "That's your best yet!" : `Your best is ${formatTime(best)}.`),
      false,
      ['See the leaderboard', boardUrl(size)],
    );
  });

  document.addEventListener('minesweeper:tooFast', (event) => {
    const { ms } = event.detail ?? {};
    show(
      `You won in ${formatTime(ms)}, but that's faster than a person can click, so it doesn't count on the leaderboard. `
        + 'No bots or scripts, please.',
      true,
    );
  });

  document.addEventListener('minesweeper:scripted', () => {
    show(
      "This game was stopped: a click on the board came from code (like the console or an auto clicker extension), not from you. "
        + "It counts as played, but not won. Click the face for a new game.",
      true,
    );
  });

  document.addEventListener('minesweeper:error', (event) => {
    show(ERRORS[event.detail?.error] ?? 'Something went wrong. Click the face for a new game.', true);
  });
})();
