// The 3-hour tasks (assets/php/casino/tasks.php), on every page for those who get them (navPanel.php loads it):
// - Tasks in the top bar: the red number (tasks done but not collected yet), the ring around it that fills as the
//   round's tasks do (gold once all are collected), and the panel it opens, like the bell's
// - every view of the tasks ([data-tasks], hbHubTasksViewHtml(): the panel, and the card on the tasks page and the
//   casino home): the countdown, the streak, the round's meter and its words, each task's ring, count and Collect
//   button. The panel's view is empty (data-tasks-lazy) until it's opened, when it asks /casino/task-chips for the
//   tasks, the same way the bell loads its list. When the countdown runs out it asks again for the new round's tasks,
//   makes their rows from the empty one in each view's <template>, and on the tasks page swaps in the round after for
//   "Next round".
// - Collect posts action=collect&task=<key> to /casino/task-chips. The row pops and chips fly from the button to the
//   chip count in the top bar (or to Tasks, on pages without it), more of them when the round's bonus comes with it,
//   and the new chips are passed on as casino:wallet when they land, for the chip count (casino.js). None of that moves
//   with less motion (window.hbHubEffects, effects.js).
// The tasks come along with navUpdates.js's request every 15 seconds, so this never polls on its own: tasks=1 on
// nav:poll asks for what Tasks in the top bar needs ({ ready, progress, complete }, hbHubTasksSummary()), and
// tasks=full, while a view is showing (the card, or the panel while it's open), for all of it, the same as
// hbHubTasksState() gives: { round, seconds, tasks: [{ key, kind, kindName, title, link, goal, progress, chips, done,
// collected }], ready, bonus: { chips, collected }, streak: { days, today }, next: [{ key, kind, kindName, title }] }.
// Neither is asked for while the page is hidden (the request still goes for browser notifications then).
(() => {
    const menu = document.querySelector('[data-tasks-menu]');
    const toggle = menu?.querySelector('[data-tasks-toggle]');
    const panel = menu?.querySelector('[data-tasks-panel]');
    const navCount = toggle?.querySelector('[data-nav-count="tasks"]');
    const navRing = toggle?.querySelector('[data-nav-tasks-ring]');
    const nextList = document.querySelector('[data-tasks-next]');
    const views = [...document.querySelectorAll('[data-tasks]')].map((root) => ({
        root,
        isLazy: root.hasAttribute('data-tasks-lazy'),
        list: root.querySelector('[data-tasks-list]'),
        template: root.querySelector('[data-tasks-template]'),
        timer: root.querySelector('[data-tasks-timer]'),
        streak: root.querySelector('[data-tasks-streak]'),
        streakText: root.querySelector('[data-tasks-streak-text]'),
        meter: root.querySelector('[data-tasks-meter]'),
        steps: root.querySelector('[data-tasks-steps]'),
        bonus: root.querySelector('[data-tasks-bonus]'),
        bonusChips: root.querySelector('[data-tasks-bonus-chips]'),
        goal: root.querySelector('[data-tasks-goal]'),
        message: root.querySelector('[data-tasks-message]'),
    }));

    const collecting = new Set(); // keys of the tasks being collected right now
    let roundEndsAt = null; // Date.now() when the round ends
    let timerId = null;
    let isRefreshing = false;
    let lastReady = null; // the red number last shown, to wiggle Tasks when it goes up

    const formatChips = (amount) => amount.toLocaleString('en-US');
    const lessMotion = () => window.hbHubEffects?.reducedMotion?.matches
        ?? window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isPanelOpen = () => panel !== undefined && panel !== null && !panel.hidden;
    // Every task is only asked for while something shows them: a card on the page, or the panel while it's open
    const wantsFull = () => views.some((view) => !view.isLazy) || isPanelOpen();

    // The same as hbHubTasksCountdown() in tasks.php
    function formatCountdown(ms) {
        const seconds = Math.max(0, Math.ceil(ms / 1000));
        const minutes = Math.floor(seconds / 60);
        return Math.floor(minutes / 60) + ':' + String(minutes % 60).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
    }

    // A ring's fill (hbHubTasksRingSvg() in tasks.php), 0 to 1 of the way round
    function setRing(circle, share) {
        if (!circle) return;
        const dash = Math.round(Math.max(0, Math.min(1, share)) * 1000) / 10;
        circle.setAttribute('stroke-dasharray', dash + ' 100');
    }

    // The same as hbHubTasksSummaryOf() in tasks.php
    function summaryOf(state) {
        const share = state.tasks.reduce((sum, task) => sum + (task.collected ? 1 : Math.min(1, task.progress / task.goal)), 0);
        return {
            ready: state.ready,
            progress: state.tasks.length === 0 ? 0 : share / state.tasks.length,
            complete: state.bonus.collected,
        };
    }

    // Tasks in the top bar: the red number like the bell's, the ring, and a little wiggle when a task gets ready
    function showNav(summary) {
        if (!toggle || typeof summary?.ready !== 'number') return;
        const { ready } = summary;
        navCount.hidden = ready === 0;
        navCount.textContent = ready > 9 ? '9+' : String(ready);
        toggle.setAttribute('aria-label', ready > 0 ? 'Tasks (' + ready + ' ready to collect)' : 'Tasks');
        setRing(navRing, summary.progress);
        toggle.classList.toggle('is-complete', summary.complete === true);
        if (lastReady !== null && ready > lastReady) {
            toggle.classList.remove('is-nudged');
            void toggle.offsetWidth; // so the animation starts over
            toggle.classList.add('is-nudged');
        }
        lastReady = ready;
    }

    // The same as hbHubTasksCountText() in tasks.php
    function countText(task) {
        if (task.collected) return 'Collected';
        if (task.done) return 'Done!';
        return formatChips(task.progress) + ' / ' + formatChips(task.goal) + ' · ' + formatChips(task.goal - task.progress) + ' to go';
    }

    // The same as hbHubTasksGoalText() in tasks.php
    function goalText(state) {
        const total = state.tasks.length;
        const left = total - state.tasks.filter((task) => task.collected).length;
        const bonus = '+' + formatChips(state.bonus.chips) + ' extra chips';
        if (state.bonus.collected) return 'All done! You got the ' + bonus + '.';
        if (left === 1) return 'Just 1 more to collect for ' + bonus + '!';
        if (left === total) return 'Collect all ' + total + ' for ' + bonus + '.';
        return left + ' more to collect for ' + bonus + '.';
    }

    // The same as hbHubTasksStreakText() in tasks.php
    function streakText(streak) {
        if (streak.days === 0) return 'Finish a round to start a streak';
        const days = streak.days === 1 ? '1-day streak' : streak.days + '-day streak';
        return streak.today ? days : days + ' · finish a round today to keep it';
    }

    // A task's row, the same as hbHubTasksRowHtml() in tasks.php makes it
    function fillRow(row, task) {
        row.dataset.task = task.key;
        row.classList.remove('is-casino', 'is-solo', 'is-multi', 'is-chat');
        row.classList.add('is-' + task.kind);
        row.classList.toggle('is-done', task.done);
        row.classList.toggle('is-collected', task.collected);
        row.querySelector('[data-task-kind]').textContent = task.kindName;
        row.querySelector('[data-task-count]').textContent = countText(task);
        const title = row.querySelector('[data-task-title]');
        title.textContent = task.title;
        title.href = task.link;
        setRing(row.querySelector('[data-task-ring]'), task.progress / task.goal);
        row.querySelector('[data-task-chips]').textContent = formatChips(task.chips);
        row.querySelector('[data-task-collect-label]').textContent = task.collected ? 'Collected' : 'Collect';
        row.querySelector('[data-task-collect]').disabled = !task.done || task.collected || collecting.has(task.key);
    }

    // "Next round" on the tasks page, the same as casino/tasks.php makes it
    function showNext(next) {
        if (!nextList || !Array.isArray(next)) return;
        nextList.replaceChildren(...next.map((task) => {
            const item = document.createElement('li');
            item.className = 'tasks-next is-' + task.kind;
            const kind = document.createElement('span');
            kind.className = 'tasks-task-kind';
            kind.textContent = task.kindName;
            const title = document.createElement('span');
            title.textContent = task.title;
            item.append(kind, title);
            return item;
        }));
    }

    function showMessage(view, text, isError = false) {
        view.message.textContent = text;
        view.message.classList.toggle('is-error', isError);
    }

    // One view of the tasks, the same as hbHubTasksViewHtml() in tasks.php makes it
    function showView(view, state) {
        view.root.classList.remove('is-loading');
        const rows = [...view.list.children];
        const isSameRound = Number(view.root.dataset.round) === state.round && rows.length === state.tasks.length
            && rows.every((row, i) => row.dataset.task === state.tasks[i].key);
        if (isSameRound) {
            rows.forEach((row, i) => fillRow(row, state.tasks[i]));
        } else {
            // A new round (or the panel's first time): new rows, and the last round's message goes
            view.list.replaceChildren(...state.tasks.map((task) => {
                const row = view.template.content.firstElementChild.cloneNode(true);
                fillRow(row, task);
                return row;
            }));
            view.root.dataset.round = String(state.round);
            showMessage(view, '');
        }

        // The meter: a step for each task, lit once collected and glowing while it's ready to be
        view.steps.replaceChildren(...state.tasks.map((task) => {
            const step = document.createElement('li');
            step.className = 'tasks-step' + (task.collected ? ' is-collected' : (task.done ? ' is-done' : ''));
            return step;
        }));
        view.meter.classList.toggle('is-complete', state.bonus.collected);
        view.bonusChips.textContent = formatChips(state.bonus.chips);
        view.goal.textContent = goalText(state);

        // The streak, which gives a little hop when it has just grown (the bonus of the day's first whole round)
        const hadDays = view.streak.dataset.days === undefined ? null : Number(view.streak.dataset.days);
        view.streak.dataset.days = String(state.streak.days);
        view.streak.classList.toggle('is-on', state.streak.days > 0);
        view.streak.classList.toggle('is-today', state.streak.today);
        view.streakText.textContent = streakText(state.streak);
        if (hadDays !== null && state.streak.days > hadDays && !lessMotion()) replay(view.streak, 'is-growing');
    }

    function tick() {
        const left = roundEndsAt - Date.now();
        views.forEach((view) => {
            if (view.root.dataset.round) view.timer.textContent = 'New tasks in ' + formatCountdown(left);
        });
        if (left > 0) return;
        clearInterval(timerId);
        // The server says when the new round has really started, in case this clock is off. With nothing showing the
        // tasks, the next nav poll brings the new round's number for Tasks in the top bar anyway.
        if (wantsFull()) refresh();
    }

    // state is either all of it (hbHubTasksState()) or just what Tasks in the top bar needs (hbHubTasksSummary())
    function show(state) {
        if (!state) return;
        if (!Array.isArray(state.tasks)) {
            showNav(state);
            return;
        }
        showNav(summaryOf(state));
        views.forEach((view) => {
            if (!view.isLazy || view.root.dataset.round || isPanelOpen()) showView(view, state);
        });
        showNext(state.next);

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
            return;
        }
        // The panel that hasn't loaded yet says so, like the bell's list does
        views.forEach((view) => {
            if (view.root.classList.contains('is-loading')) view.timer.textContent = 'Could not load your tasks';
        });
        if (wantsFull()) setTimeout(refresh, 15000); // try again in a while, the countdown stays at 0:00:00 meanwhile
    }

    // --- The celebration when a task is collected ---

    // Where flying chips land: the chip count in the top bar on casino pages, or Tasks everywhere else
    function landingSpot() {
        const chips = document.querySelector('.nav-chips-icon');
        return chips && chips.getClientRects().length > 0 ? chips : toggle;
    }

    const centre = (rect) => ({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });

    // A few chips fly in an arc from `from` (a rect) to the landing spot, one after another. Calls landed() as the
    // first one arrives, which is when the chip count goes up.
    function flyChips(from, count, landed) {
        const target = landingSpot();
        if (!target) {
            landed();
            return;
        }
        const start = centre(from);
        const end = centre(target.getBoundingClientRect());
        let hasLanded = false;
        for (let i = 0; i < count; i++) {
            const chip = document.createElement('img');
            chip.className = 'tasks-fly';
            chip.src = '/assets/images/icons/chip.svg';
            chip.alt = '';
            chip.style.left = (start.x - 11) + 'px';
            chip.style.top = (start.y - 11) + 'px';
            document.body.append(chip);
            const spread = (i - (count - 1) / 2) * 14;
            const dx = end.x - start.x;
            const dy = end.y - start.y;
            const flight = chip.animate([
                { transform: 'translate(0, 0) scale(0.6) rotate(0deg)', opacity: 0 },
                { transform: `translate(${spread}px, -28px) scale(1.15) rotate(90deg)`, opacity: 1, offset: 0.2 },
                { transform: `translate(${dx * 0.55 + spread}px, ${Math.min(dy, 0) * 0.6 - 70}px) scale(1) rotate(200deg)`, opacity: 1, offset: 0.55 },
                { transform: `translate(${dx}px, ${dy}px) scale(0.55) rotate(360deg)`, opacity: 0.9 },
            ], { duration: 820, delay: i * 70, easing: 'cubic-bezier(0.45, 0, 0.55, 1)', fill: 'backwards' });
            flight.onfinish = () => {
                chip.remove();
                if (!hasLanded) {
                    hasLanded = true;
                    landed();
                }
                target.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.25)' }, { transform: 'scale(1)' }],
                    { duration: 220, easing: 'ease-out' });
            };
        }
    }

    // "+400" rising from where the chips left
    function floatText(from, text, isBig = false) {
        const label = document.createElement('span');
        label.className = 'tasks-float' + (isBig ? ' is-big' : '');
        label.textContent = text;
        const { x, y } = centre(from);
        label.style.left = x + 'px';
        label.style.top = y + 'px';
        document.body.append(label);
        label.animate([
            { transform: 'translate(-50%, -50%) scale(0.7)', opacity: 0 },
            { transform: 'translate(-50%, -110%) scale(1.1)', opacity: 1, offset: 0.25 },
            { transform: 'translate(-50%, -260%) scale(1)', opacity: 0 },
        ], { duration: isBig ? 1500 : 1100, easing: 'ease-out' }).onfinish = () => label.remove();
    }

    // Restarts a one-off CSS animation class (the row's pop, the meter's burst)
    function replay(element, className) {
        element.classList.remove(className);
        void element.offsetWidth;
        element.classList.add(className);
        element.addEventListener('animationend', () => element.classList.remove(className), { once: true });
    }

    function celebrate(view, key, from, answer) {
        const passOnChips = () => document.dispatchEvent(new CustomEvent('casino:wallet', { detail: { chips: answer.chips } }));
        if (lessMotion()) {
            passOnChips();
            return;
        }
        views.forEach((each) => {
            const row = each.list.querySelector(`[data-task="${CSS.escape(key)}"]`);
            if (row) replay(row, 'is-popping');
        });
        floatText(from, '+' + formatChips(answer.claimedAmount));
        flyChips(from, answer.bonusAmount > 0 ? 6 : 4, passOnChips);

        if (answer.bonusAmount > 0) {
            // The bonus: the meter lights up gold, and its chip sends a second, bigger shower
            replay(view.meter, 'is-bursting');
            const bonusRect = view.bonus.getBoundingClientRect();
            setTimeout(() => {
                floatText(bonusRect, '+' + formatChips(answer.bonusAmount), true);
                flyChips(bonusRect, 10, () => {});
            }, 450);
        }
    }

    // Collect, in whichever view it was pressed
    views.forEach((view) => view.list.addEventListener('click', async (event) => {
        const button = event.target.closest('[data-task-collect]');
        if (!button) return;
        const key = button.closest('[data-task]').dataset.task;
        const from = button.getBoundingClientRect();
        collecting.add(key);
        button.disabled = true;
        views.forEach((each) => showMessage(each, ''));

        const answer = await request({ method: 'POST', body: new URLSearchParams({ action: 'collect', task: key }) });
        collecting.delete(key);
        if (answer === null) {
            button.disabled = false;
            showMessage(view, 'Could not collect your chips. Please try again.', true);
            return;
        }

        show(answer.tasks);
        if (!answer.claimed) {
            document.dispatchEvent(new CustomEvent('casino:wallet', { detail: { chips: answer.chips } }));
            showMessage(view, 'This task was already collected, or its round is over.');
            return;
        }
        celebrate(view, key, from, answer);
        if (answer.bonusAmount > 0) {
            showMessage(view, 'You collected ' + formatChips(answer.claimedAmount) + ' chips, and '
                + formatChips(answer.bonusAmount) + ' extra chips for doing every task!');
        } else {
            showMessage(view, 'You collected ' + formatChips(answer.claimedAmount) + ' chips!');
        }
    }));

    // --- The panel under Tasks in the top bar, opened and closed like the bell's (notificationBell.js) ---

    function openPanel() {
        panel.hidden = false;
        toggle.setAttribute('aria-expanded', 'true');
        refresh(); // fresh every time, like the bell's list
    }

    function closePanel() {
        panel.hidden = true;
        toggle.setAttribute('aria-expanded', 'false');
    }

    if (toggle && panel) {
        toggle.addEventListener('click', () => (panel.hidden ? openPanel() : closePanel()));
        // Clicking anywhere else or pressing Escape closes it (but not a click on the chips flying out of it)
        document.addEventListener('click', (event) => {
            if (isPanelOpen() && !menu.contains(event.target) && event.target.isConnected) closePanel();
        });
        document.addEventListener('keydown', (event) => {
            if (event.key === 'Escape' && isPanelOpen()) {
                closePanel();
                toggle.focus();
            }
        });
    }

    document.addEventListener('nav:poll', (event) => {
        if (document.visibilityState === 'visible') event.detail.params.set('tasks', wantsFull() ? 'full' : '1');
    });
    document.addEventListener('nav:update', (event) => show(event.detail.tasks));

    // The page was made with the round's state, so this only starts the countdown
    const madeView = views.find((view) => !view.isLazy);
    if (madeView) {
        roundEndsAt = Date.now() + Number(madeView.root.dataset.seconds) * 1000;
        timerId = setInterval(tick, 1000);
    }
    if (navCount) lastReady = navCount.hidden ? 0 : Number.parseInt(navCount.textContent, 10) || 0;
})();
