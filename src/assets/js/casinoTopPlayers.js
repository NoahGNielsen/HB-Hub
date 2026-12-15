// The top players on the casino home (casino/index.php): fills the card down to the bottom of "Good to know" beside it.
// The page sends the first 5 players and up to 10 more hidden (<li data-top-player-extra hidden>, in order), and when
// the user is below the first 5, their own row once more at the end under a "···" (both data-top-pin). This shows the
// hidden ones one by one for as long as the card doesn't get taller from it, so it ends exactly as tall as the facts
// next to it (in one column, under 960px wide, nothing fits, so it stays at 5). Once the user's own row in the list
// shows, the copy at the end goes. Done again when the window changes size and once the fonts have loaded. Without JS
// the page shows the first 5 and the user's own row, as before.
(() => {
    const list = document.querySelector('[data-top-players]');
    const card = list?.closest('.casino-home-top');
    if (!card) return;
    const extras = [...list.querySelectorAll('[data-top-player-extra]')];
    const pins = list.querySelectorAll('[data-top-pin]');
    if (extras.length === 0) return;

    const showPins = (show) => pins.forEach((pin) => { pin.hidden = !show; });

    /**
     * Back to the first 5, then one more row at a time until one makes the card taller (and so the row of both cards,
     * which the facts' card sets as long as this one is shorter): that one goes again and it stops there.
     */
    function fit() {
        extras.forEach((row) => { row.hidden = true; });
        showPins(true);
        for (const row of extras) {
            const height = card.getBoundingClientRect().height;
            const isMe = row.classList.contains('is-you');
            row.hidden = false;
            if (isMe) showPins(false);
            if (card.getBoundingClientRect().height > height + 0.5) {
                row.hidden = true;
                if (isMe) showPins(true);
                break;
            }
        }
    }

    let queued = false;
    const fitSoon = () => {
        if (queued) return;
        queued = true;
        requestAnimationFrame(() => {
            queued = false;
            fit();
        });
    };

    fit();
    document.fonts?.ready.then(fitSoon);
    window.addEventListener('resize', fitSoon);
})();
