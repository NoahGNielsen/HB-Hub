// The admin panel's Feedback page (admin/feedback.php, drawn by assets/php/feedbackExplorer.php): makes the folders and
// the feedback work without reloading. The server always draws the HTML, this only swaps it in ([data-feedback-explorer]):
// - Every form in it is sent with fetch, and the answer is how everything looks afterwards, with a message
//   ([data-feedback-message]). The ones with a popup (delete, done...) go through admin.js first, which sends them again.
// - Feedback is dragged by its handle, and folders by themselves, to any folder: in the tree, in the way to the
//   open folder, or in the list of folders. Dragging feedback that's selected takes all the selected ones along. On a
//   phone or with a keyboard, Move selected and the folder's own Move do the same.
// - Every POLL_MS, while the page is visible, it asks if something has changed, so the other admin's Start shows up here
//   by itself. Not while something is being typed, picked or dragged: that would be lost. Then it's the next time.
//   The nav bar's request comes along (nav:ride, navUpdates.js).
(() => {
    const explorer = document.querySelector('[data-feedback-explorer]');
    if (!explorer) return;
    const main = explorer.closest('main');
    const message = document.querySelector('[data-feedback-message]');
    const menuCount = main.querySelector('.settings-menu-link[aria-current="page"] .settings-menu-count');
    const POLL_MS = 8000;

    let version = explorer.dataset.version;
    let address = location.pathname + location.search; // what's shown now
    let isSending = false;
    let isPolling = false;
    let sent = 0; // counts the forms sent, so a poll from before one doesn't bring the old state back
    let drag = null; // { feedback: [ids] } or { folder: id } while dragging
    let quiet = 0; // the timer that takes the message away

    // What the server can't draw, as it only works with this script
    function ready() {
        explorer.querySelectorAll('[data-drag-feedback]').forEach((grip) => {
            grip.hidden = false;
            grip.draggable = true;
        });
        explorer.querySelectorAll('form[data-reply-to]').forEach((form) => { form.hidden = false; });
    }

    function say(text, isError = false) {
        message.textContent = text;
        message.classList.toggle('is-error', isError);
        clearTimeout(quiet);
        quiet = setTimeout(() => { message.textContent = ''; }, isError ? 15000 : 5000);
    }

    // Puts in the new HTML, and keeps what's selected, who's picked but not sent yet, and the focus
    function swap(answer) {
        if (menuCount) {
            menuCount.textContent = answer.new.toLocaleString('en-US');
            menuCount.classList.toggle('is-new', answer.new > 0);
        }
        if (answer.html === undefined) return;
        const picked = [...explorer.querySelectorAll('input[name="feedback[]"]:checked')].map((box) => box.id);
        const chosen = [...explorer.querySelectorAll('select[id]')].map((select) => ({
            id: select.id,
            value: select.value,
            was: select.querySelector('option[selected]')?.value,
        })).filter(({ value, was }) => value !== was);
        const focused = explorer.contains(document.activeElement) ? document.activeElement.id : '';

        explorer.innerHTML = answer.html;
        version = answer.version;
        ready();
        for (const id of picked) {
            const box = document.getElementById(id);
            if (box) box.checked = true;
        }
        for (const { id, value, was } of chosen) {
            const select = document.getElementById(id);
            // Not when it was changed on the server too, or when what was picked is gone
            if (select?.querySelector('option[selected]')?.value === was
                && [...select.options].some((option) => option.value === value)) select.value = value;
        }
        if (focused) document.getElementById(focused)?.focus({ preventScroll: true });
        // The open folder was deleted: this is the one it was in
        if (answer.url !== address) {
            address = answer.url;
            history.replaceState(history.state, '', address);
        }
    }

    function isBusy() {
        return isSending || drag !== null || document.hidden || main.querySelector('dialog[open]') !== null
            || explorer.querySelector('details[open]') !== null || document.activeElement?.matches('select');
    }

    async function poll() {
        if (isPolling || isBusy()) return;
        isPolling = true;
        const sentBefore = sent;
        const url = new URL(address, location.origin);
        url.searchParams.set('version', version);
        const ride = { params: null };
        document.dispatchEvent(new CustomEvent('nav:ride', { detail: ride })); // the nav bar's request comes along (navUpdates.js)
        if (ride.params !== null) url.searchParams.set('nav', ride.params);
        try {
            const response = await fetch(url, { headers: { Accept: 'application/json' } });
            if (response.ok) {
                const answer = await response.json();
                if (answer.nav) document.dispatchEvent(new CustomEvent('nav:update', { detail: answer.nav }));
                if (sentBefore === sent && !isBusy()) swap(answer);
            }
        } catch {
            // Offline for a moment, or logged out in another tab (the login page isn't JSON)
        }
        isPolling = false;
    }

    async function send(body) {
        if (isSending) return;
        isSending = true;
        sent++;
        explorer.setAttribute('aria-busy', 'true');
        try {
            const response = await fetch(address, { method: 'POST', body, headers: { Accept: 'application/json' } });
            const answer = await response.json();
            // Moved feedback isn't selected any more
            if (!answer.error && body.get('action') === 'move') {
                explorer.querySelectorAll('input[name="feedback[]"]:checked').forEach((box) => { box.checked = false; });
            }
            // The menus: what was picked in them has been used
            if (!answer.error) explorer.querySelectorAll('select').forEach((select) => {
                if (select.form?.elements.action.value === body.get('action')
                    && (body.get('action') === 'move' || select.form.elements.feedback?.value === body.get('feedback'))) {
                    select.value = select.querySelector('option[selected]')?.value ?? select.value;
                }
            });
            swap(answer);
            say(answer.message, Boolean(answer.error));
        } catch {
            say('That didn\'t go through. Check your connection, then reload the page to see how things are now.', true);
        }
        explorer.removeAttribute('aria-busy');
        isSending = false;
    }

    // admin.js stops the forms with a popup first, and sends them again once it's been answered
    document.addEventListener('submit', (event) => {
        const form = event.target;
        if (event.defaultPrevented || !explorer.contains(form) || form.method !== 'post') return;
        event.preventDefault();
        send(new FormData(form, event.submitter));
    });

    // ---------- Dragging ----------

    // The folder under the mouse, when what's dragged can go there
    function dropTarget(event) {
        const target = drag !== null && event.target instanceof Element ? event.target.closest('[data-drop-folder]') : null;
        if (!target || !explorer.contains(target)) return null;
        if (drag.folder !== undefined) {
            // Not into itself or a folder in it. The server checks it too.
            const own = explorer.querySelector(`[data-tree-folder="${drag.folder}"]`);
            if (own?.querySelector(`[data-drop-folder="${target.dataset.dropFolder}"]`)) return null;
        }
        return target;
    }

    function mark(target) {
        explorer.querySelectorAll('.is-drop').forEach((folder) => { if (folder !== target) folder.classList.remove('is-drop'); });
        target?.classList.add('is-drop');
    }

    explorer.addEventListener('dragstart', (event) => {
        const grip = event.target instanceof Element ? event.target.closest('[data-drag-feedback]') : null;
        const folder = event.target instanceof Element ? event.target.closest('[data-drag-folder]') : null;
        if (isSending || (!grip && !folder)) return;
        if (grip) {
            const id = grip.dataset.dragFeedback;
            const picked = [...explorer.querySelectorAll('input[name="feedback[]"]:checked')].map((box) => box.value);
            drag = { feedback: picked.includes(id) ? picked : [id] };
            for (const item of explorer.querySelectorAll('[data-feedback]')) {
                item.classList.toggle('is-dragged', drag.feedback.includes(item.dataset.feedback));
            }
            event.dataTransfer.setDragImage(grip.closest('[data-feedback]'), 0, 0);
        } else {
            drag = { folder: folder.dataset.dragFolder };
            folder.classList.add('is-dragged');
        }
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', ''); // some browsers don't start without any data
    });

    explorer.addEventListener('dragover', (event) => {
        const target = dropTarget(event);
        mark(target);
        if (!target) return;
        event.preventDefault(); // it can be dropped here
        event.dataTransfer.dropEffect = 'move';
    });

    explorer.addEventListener('dragleave', (event) => {
        if (!explorer.contains(event.relatedTarget)) mark(null);
    });

    explorer.addEventListener('drop', (event) => {
        const target = dropTarget(event);
        if (!target) return;
        event.preventDefault();
        const body = new FormData();
        if (drag.feedback) {
            body.set('action', 'move');
            drag.feedback.forEach((id) => body.append('feedback[]', id));
        } else {
            body.set('action', 'folderMove');
            body.set('folder', drag.folder);
        }
        body.set('to', target.dataset.dropFolder);
        endDrag();
        send(body);
    });

    function endDrag() {
        drag = null;
        mark(null);
        explorer.querySelectorAll('.is-dragged').forEach((item) => item.classList.remove('is-dragged'));
    }
    document.addEventListener('dragend', endDrag);

    ready();
    setInterval(poll, POLL_MS);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) poll(); });
    window.addEventListener('pageshow', (event) => { if (event.persisted) poll(); });
})();
