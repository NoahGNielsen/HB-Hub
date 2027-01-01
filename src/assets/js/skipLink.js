// The shared navigation links to the main element in each app or guest game template. The public
// layouts and chat (which replaces its main on every switch) already have the target in their HTML.
(() => {
    const main = document.querySelector('main');
    if (!main || main.id === 'main-content') return;

    main.id ||= 'main-content';
    main.tabIndex = -1;

    // Error pages have no navigation of their own.
    let link = document.querySelector('.skip-link');
    if (!link) {
        link = document.createElement('a');
        link.className = 'skip-link';
        link.textContent = document.documentElement.lang === 'da' ? 'Spring til indhold' : 'Skip to content';
        document.body.prepend(link);
    }
    link.href = '#' + main.id;

    // Settings and Games use the fragment to choose a panel. Skipping the navigation must
    // leave the current panel open.
    link.addEventListener('click', (event) => {
        if (!location.hash || location.hash === link.hash) return;
        event.preventDefault();
        main.focus({ preventScroll: true });
        main.scrollIntoView();
    });
})();
