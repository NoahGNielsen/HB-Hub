// The tabs over the game library on the Games home (games/index.php): All, With friends, Puzzles and Arcade. Each tab
// is a <button data-games-tab="<group>" aria-pressed>, and each game's tile sits in an <li data-games-group="<group>">;
// picking a tab hides the tiles of the other groups and puts the tab's name in the heading (data-games-library-title).
// The tab picked is kept in the address as #<group> (replaced, not pushed, so Back still leaves the page), which is how
// coming Back to the page or reloading it opens the same tab. Nothing is saved anywhere else.
// The tabs are hidden in the HTML and shown here, so without JS every game shows and there are no tabs that do nothing.
(() => {
    const library = document.querySelector('[data-games-library]');
    if (!library) {
        return;
    }
    const tabBar = library.querySelector('[data-games-tabs]');
    const tabs = [...tabBar.querySelectorAll('[data-games-tab]')];
    const tiles = [...library.querySelectorAll('[data-games-group]')];
    const title = library.querySelector('[data-games-library-title]');

    /**
     * Shows the games under the tab for $group ('all' for every game) and marks that tab as picked.
     */
    const show = (group) => {
        const tab = tabs.find((each) => each.dataset.gamesTab === group) ?? tabs[0];
        const picked = tab.dataset.gamesTab;
        tabs.forEach((each) => each.setAttribute('aria-pressed', String(each === tab)));
        tiles.forEach((tile) => {
            tile.hidden = picked !== 'all' && tile.dataset.gamesGroup !== picked;
        });
        // The tab's own name, without the count after it
        title.textContent = picked === 'all' ? 'All games' : tab.firstChild.textContent.trim();
    };

    tabBar.addEventListener('click', (event) => {
        const tab = event.target.closest('[data-games-tab]');
        if (!tab) {
            return;
        }
        show(tab.dataset.gamesTab);
        const hash = tab.dataset.gamesTab === 'all' ? '' : '#' + tab.dataset.gamesTab;
        history.replaceState(history.state, '', location.pathname + location.search + hash);
    });

    // A tab typed into the address, or a link to one
    window.addEventListener('hashchange', () => show(location.hash.slice(1) || 'all'));

    show(location.hash.slice(1) || 'all');
    tabBar.hidden = false;
})();
