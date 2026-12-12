// Ore Mining Inc.'s leaderboard (games/spaceOreMiner/leaderboard.php): for players who picked scientific numbers in the
// game's Settings popup (localStorage hbHubMinerNotation, see NOTATION_KEY in spaceOreMiner.js), swaps every big number
// for its scientific form (3.90 × 10¹⁴¹), which the page puts in data-miner-scientific next to the usual 1.23 million.
(() => {
    let notation = 'names';
    try {
        notation = localStorage.getItem('hbHubMinerNotation') || 'names';
    } catch {
        return; // no storage: names
    }
    if (notation !== 'scientific') return;
    for (const number of document.querySelectorAll('[data-miner-scientific]')) {
        number.textContent = number.dataset.minerScientific;
    }
})();
