// The 3-hour tasks (assets/php/casino/tasks.php), on every page for those who get them (navPanel.php loads it):
// - the number on Tasks in the side bar: tasks done but not collected yet
// - where the round's card is (casino/tasksSection.php: the tasks page and the top of the casino home), each task's
//   progress, what it gives and its Collect button, how many have been collected, the bonus for collecting all, and the
//   countdown to the next round. When that runs out it asks /casino/task-chips for the new round's tasks and makes their
//   rows from the empty one in the card's <template>, and on the tasks page swaps in the round after for "Next round".
// The tasks come along with navUpdates.js's request every 15 seconds, so this never polls on its own: tasks=1 on
// nav:poll asks for just the number ({ ready }), and tasks=full where the card is for all of it, the same as
// hbHubTasksState() gives: { round, seconds, tasks: [{ key, kind, kindName, title, link, goal, progress, chips, done,
// collected }], ready, bonus: { chips, collected }, next: [{ key, kind, kindName, title }] }. Neither is asked for
// while the page is hidden (the request still goes for browser notifications then). Collect posts action=collect&task=<key> to /casino/task-chips and passes the new chips on as casino:wallet,
// for the chip count in the top bar (casino.js).
(() => {
    const navCount = document.querySelector('[data-nav-count="tasks"]');
    const navLink = navCount?.closest('a');
    const navLabel = navLink?.querySelector('.nav-side-label').textContent;
    const section = document.querySelector('[data-tasks]');
    const list = section?.querySelector('[data-tasks-list]');
    const template = section?.querySelector('[data-tasks-template]');
    const timer = section?.querySelector('[data-tasks-timer]');
    const progress = section?.querySelector('[data-tasks-progress]');
    const progressText = section?.querySelector('[data-tasks-progress-text]');
    const total = section?.querySelector('[data-tasks-total]');
    const bonus = section?.querySelector('[data-tasks-bonus]');
    const bonusText = section?.querySelector('[data-tasks-bonus-text]');
    const message = section?.querySelector('[data-tasks-message]');
    const nextList = document.querySelector('[data-tasks-next]');

    const collecting = new Set(); // keys of the tasks being collected right now
    let roundEndsAt = null; // Date.now() when the round ends
    let timerId = null;
    let isRefreshing = false;

    const formatChips = (amount) => amount.toLocaleString('en-US');

    // The same as hbHubTasksCountdown() in tasks.php
    function formatCountdown(ms) {
        const seconds = Math.max(0, Math.ceil(ms / 1000));
        const minutes = Math.floor(seconds / 60);
        return Math.floor(minutes / 60) + ':' + String(minutes % 60).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
    }

    // Like chatUnread.js does it for Chat
    function showCount(ready) {
        if (!navCount || typeof ready !== 'number') return;
        navCount.hidden = ready === 0;
        navCount.textContent = ready > 9 ? '9+' : String(ready);
        if (ready > 0) {
            navLink.setAttribute('aria-label', navLabel + ' (' + ready + ' ready to collect)');
        } else {
            navLink.removeAttribute('aria-label');
        }
    }

    // A task's row, the same as hbHubTasksRowHtml() in tasks.php makes it
    function fillRow(row, task) {
        row.dataset.task = task.key;
        row.className = 'casino-task is-' + task.kind + (task.done ? ' is-done' : '') + (task.collected ? ' is-collected' : '');
        row.querySelector('[data-task-kind]').textContent = task.kindName;
        const title = row.querySelector('[data-task-title]');
        title.textContent = task.title;
        title.href = task.link;
        row.querySelector('[data-task-chips]').textContent = formatChips(task.chips);
        const bar = row.querySelector('[data-task-bar]');
        bar.max = task.goal;
        bar.value = task.progress;
        row.querySelector('[data-task-count]').textContent = formatChips(task.progress) + ' / ' + formatChips(task.goal);
        const button = row.querySelector('[data-task-collect]');
        button.disabled = !task.done || task.collected || collecting.has(task.key);
        button.textContent = task.collected ? 'Collected' : 'Collect';
    }

    // "Next round" on the tasks page, the same as casino/tasks.php makes it
    function showNext(next) {
        if (!nextList) return;
        nextList.replaceChildren(...next.map((task) => {
            const item = document.createElement('li');
            item.className = 'is-' + task.kind;
            const kind = document.createElement('span');
            kind.className = 'casino-task-kind';
            kind.textContent = task.kindName;
            const title = document.createElement('span');
            title.textContent = task.title;
            item.append(kind, title);
            return item;
        }));
    }

    function showMessage(text, isError = false) {
        message.textContent = text;
        message.classList.toggle('is-error', isError);
    }

    function tick() {
        const left = roundEndsAt - Date.now();
        timer.textContent = 'New tasks in ' + formatCountdown(left);
        if (left <= 0) refresh(); // the server says when the new round has really started, in case this clock is off
    }

    function show(state) {
        if (!state) return;
        showCount(state.ready);
        if (!section || !Array.isArray(state.tasks)) return;

        const rows = [...list.children];
        const isSameRound = Number(section.dataset.round) === state.round && rows.length === state.tasks.length
            && rows.every((row, i) => row.dataset.task === state.tasks[i].key);
        if (isSameRound) {
            rows.forEach((row, i) => fillRow(row, state.tasks[i]));
        } else {
            // A new round: new rows, and the last round's message and "Next round" go
            list.replaceChildren(...state.tasks.map((task) => {
                const row = template.content.firstElementChild.cloneNode(true);
                fillRow(row, task);
                return row;
            }));
            section.dataset.round = String(state.round);
            showMessage('');
            showNext(state.next);
        }

        const collected = state.tasks.filter((task) => task.collected).length;
        if (progress) {
            progress.max = state.tasks.length;
            progress.value = collected;
        }
        if (progressText) progressText.textContent = String(collected);
        if (total) total.textContent = String(state.tasks.length);
        // The same as casino/tasksSection.php writes it
        bonus.classList.toggle('is-collected', state.bonus.collected);
        bonusText.textContent = state.bonus.collected
            ? 'All done! You got the +' + formatChips(state.bonus.chips) + ' extra chips.'
            : 'Collect all ' + state.tasks.length + ' for +' + formatChips(state.bonus.chips) + ' extra chips.';

        // The server sends how many seconds are left instead of a time, so the countdown is right even when this
        // device's clock isn't
        roundEndsAt = Date.now() + state.seconds * 1000;
        clearInterval(timerId);
        timerId = setInterval(tick, 1000);
        tick();
    }

    async function request(options) {
        try {
            const response = await fetch('/casino/task-chips', { headers: { Accept: 'application/json' }, ...options });
            return response.ok ? await response.json() : null;
        } catch {
            return null; // offline for a moment, or logged out in another tab
        }
    }

    async function refresh() {
        if (isRefreshing) return;
        isRefreshing = true;
        clearInterval(timerId); // until the answer comes, so it doesn't ask every second meanwhile
        const answer = await request();
        isRefreshing = false;
        if (answer !== null) {
            show(answer.tasks);
        } else {
            setTimeout(refresh, 15000); // try again in a while, the countdown stays at 0:00:00 meanwhile
        }
    }

    list?.addEventListener('click', async (event) => {
        const button = event.target.closest('[data-task-collect]');
        if (!button) return;
        const key = button.closest('[data-task]').dataset.task;
        collecting.add(key);
        button.disabled = true;
        showMessage('');

        const answer = await request({ method: 'POST', body: new URLSearchParams({ action: 'collect', task: key }) });
        collecting.delete(key);
        if (answer === null) {
            button.disabled = false;
            showMessage('Could not collect your chips. Please try again.', true);
            return;
        }

        show(answer.tasks);
        document.dispatchEvent(new CustomEvent('casino:wallet', { detail: { chips: answer.chips } }));
        if (!answer.claimed) {
            showMessage('This task was already collected, or its round is over.');
        } else if (answer.bonusAmount > 0) {
            showMessage('You collected ' + formatChips(answer.claimedAmount) + ' chips, and '
                + formatChips(answer.bonusAmount) + ' extra chips for doing every task!');
        } else {
            showMessage('You collected ' + formatChips(answer.claimedAmount) + ' chips!');
        }
    });

    document.addEventListener('nav:poll', (event) => {
        if (document.visibilityState === 'visible') event.detail.params.set('tasks', section ? 'full' : '1');
    });
    document.addEventListener('nav:update', (event) => show(event.detail.tasks));

    // The page was made with the round's state, so this only starts the countdown
    if (section) {
        roundEndsAt = Date.now() + Number(section.dataset.seconds) * 1000;
        timerId = setInterval(tick, 1000);
    }
})();
