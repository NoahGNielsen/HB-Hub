// Growth out of hand's chat: the panel beside the farm (data-farm-chat in games/growth-out-of-hand/index.php, its look is in
// farmChat.css), and the number of unread messages on its button. One chat for everyone who plays. It's not a popup, so the game goes
// on with it open: .is-chatting on the page makes room for it, and the keys are the chat's while something in it has the focus and
// the farm's otherwise. It's apart from the game and doesn't need the farm to be loaded, but the androids are drawn by farmScene.js.
//
// Its JSON is games/growth-out-of-hand/chat.php, asked every 3 seconds while the chat is open and the page is in view, or every 10
// when it's been quiet for a while, as it can be open for hours. While it's closed, only the number is asked for, along with the nav bar's request every 15 seconds (nav:poll and nav:update,
// navUpdates.js): the answer's farmChat is how many there are after the last one they've read. When one of
// those @mentions the player (farmChatPinged), the button has an @ instead of the number.
// Which message that is, is kept by the server for the account, so it's the same in every browser: every request sent with the chat in
// view has read=1. Someone it knows nothing about yet (data-is-new on the panel) starts at the newest message when the game is opened.
//
// The trade offers that are up now are among the messages, where they were put up, and go away when they're over. They don't count as unread.
// farmTrade.js makes them and does the trades (farm:offer on document, farm:traded on the panel).
(() => {
    const root = document.querySelector('[data-farm]');
    const panel = root?.querySelector('[data-farm-chat]');
    if (!panel) return;

    const CHAT_URL = '/games/growth-out-of-hand/chat';
    const POLL_MS = 3000;
    const QUIET_POLL_MS = 10000; // when nothing new has come for QUIET_MS, and they aren't in the message box
    const QUIET_MS = 2 * 60 * 1000;
    const UNREAD_MAX = 50; // more than this is shown as 50+ (HBHUB_FARM_CHAT_SHOWN in assets/php/games/farm/chat.php)
    const TOGETHER_MS = 5 * 60 * 1000; // messages from the same person are kept together when there's less than this between them
    const ANDROID_PX = 52; // --android in farmChat.css
    const OLD_SEEN_KEY = 'hbHubFarmChatSeen:' + root.dataset.user; // where the browser kept the newest message read, until 30 Dec 2026
    const { androidSkins: PAINTS, androidHats: HATS } = JSON.parse(root.dataset.config);
    const find = (name) => root.querySelector(`[data-farm-chat-${name}]`);
    const list = find('list');
    const empty = find('empty');
    const message = find('message');
    const form = find('form');
    const text = find('text');
    const unread = find('unread');
    const opener = find('open');
    const isOpen = () => !panel.hidden;
    const isReading = () => isOpen() && !panel.classList.contains('is-trading'); // the offers are there instead of the messages (farmTrade.js)

    let shown = []; // the messages and the offers, the oldest first, as the server sent them
    let version = ''; // the chat as it's shown, so the server only sends it when it's another one
    let asked = 0; // requests sent, and the newest of them that was answered: an older answer is thrown away
    let answered = 0;
    let isAsking = false;
    let isSending = false;

    // ----- What's been read

    const isInView = () => isReading() && !document.hidden;

    /**
     * Gives a player the server knows nothing about yet a place to start: what this browser remembered from before, or else the newest message.
     * What the browser remembered is handed over once and then deleted. If it can't be sent, it's tried again the next time the game is opened.
     */
    async function startReading() {
        let old = null;
        try {
            old = localStorage.getItem(OLD_SEEN_KEY);
        } catch { /* storage blocked */ }
        if (old === null && !('isNew' in panel.dataset)) return;
        try {
            const message = /^\d{1,10}$/.test(old ?? '') ? old : '0';
            const response = await fetch(CHAT_URL, {
                method: 'POST',
                headers: { Accept: 'application/json' },
                body: new URLSearchParams({ action: 'read', message }),
            });
            if (response.ok && old !== null) localStorage.removeItem(OLD_SEEN_KEY);
        } catch { /* offline for a moment */ }
    }
    startReading();

    function showUnread(count, isPinged = false) {
        unread.hidden = count === 0;
        unread.replaceChildren();
        if (count === 0) return;
        const number = count > UNREAD_MAX ? UNREAD_MAX + '+' : String(count);
        const label = document.createElement('span');
        label.className = 'games-visually-hidden';
        label.textContent = isPinged ? ` You were mentioned, ${number} unread` : ' unread';
        unread.append(isPinged ? '@' : number, label);
    }

    document.addEventListener('nav:poll', (event) => {
        if (!isReading()) event.detail.params.set('farmChat', '1');
    });
    document.addEventListener('nav:update', (event) => {
        // Not one that was asked for before the chat was opened
        if (!isReading() && Number.isInteger(event.detail.farmChat)) showUnread(event.detail.farmChat, event.detail.farmChatPinged === true);
    });

    // ----- Asking the server

    /** Sends the request and shows the chat it answers with. Gives back the answer, or null when there was none. */
    async function request(url, options = {}) {
        const number = ++asked;
        try {
            const response = await fetch(url, { headers: { Accept: 'application/json' }, ...options });
            if (response.status === 403) { // blocked, or the games were closed: the page says which
                location.reload();
                return null;
            }
            if (!response.ok) return null;
            const data = await response.json();
            if (data.nav) document.dispatchEvent(new CustomEvent('nav:update', { detail: data.nav }));
            if (number > answered) {
                answered = number;
                if (!data.same) render(data);
            }
            return data;
        } catch {
            return null; // offline for a moment, or logged out in another tab (the login page isn't JSON)
        }
    }

    const isAtBottom = () => list.scrollHeight - list.scrollTop - list.clientHeight < 40;

    /** Writes that over the message box. It takes room from the messages, so the newest is kept in view when it was. */
    function tell(words) {
        const atBottom = isAtBottom();
        message.textContent = words;
        if (atBottom) list.scrollTop = list.scrollHeight;
    }

    let polled = 0; // when it was last asked for, and when something new last came
    let stirred = 0;
    let hasTrouble = false; // the message is about the loading, so it goes when that works again

    async function poll() {
        if (!isReading() || document.hidden || isAsking || isSending) return;
        isAsking = true;
        polled = performance.now();
        const params = new URLSearchParams({ v: version, read: '1' });
        const ride = { params: null };
        document.dispatchEvent(new CustomEvent('nav:ride', { detail: ride }));
        if (ride.params !== null) params.set('nav', ride.params);

        const data = await request(`${CHAT_URL}?${params}`);
        isAsking = false;
        if (data === null) {
            hasTrouble = true;
            tell('Couldn\'t load the chat. Trying again…');
        } else if (hasTrouble) {
            hasTrouble = false;
            tell('');
        }
    }

    /** Does something in the chat. Gives back whether it was done, and says why when it wasn't. */
    async function post(fields, failed) {
        isSending = true;
        hasTrouble = false;
        tell('');
        const data = await request(CHAT_URL, { method: 'POST', body: new URLSearchParams({ ...fields, read: isInView() ? '1' : '0' }) });
        isSending = false;
        tell(data === null ? failed : data.error ?? '');
        return data !== null && !data.error;
    }

    // ----- Showing it

    const timeFormat = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' });
    const dayFormat = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

    /** "Today", "Yesterday" or "Wednesday 23 December". */
    function dayOf(at) {
        const day = new Date();
        if (at.toDateString() === day.toDateString()) return 'Today';
        day.setDate(day.getDate() - 1);
        return at.toDateString() === day.toDateString() ? 'Yesterday' : dayFormat.format(at);
    }

    const keyOf = (entry) => (entry.gives ? 'offer' : 'message') + entry.id;

    // Only takes out what's gone and puts what's new in its place, so the rest stays as it is while it's read, and a screen reader
    // only reads out the new ones. It stays at the bottom when it was there already (or the newest is the player's own),
    // otherwise where they scrolled to.
    function render(chat) {
        version = chat.v;
        shown = [...chat.messages, ...chat.offers].sort((a, b) => new Date(a.time) - new Date(b.time));
        text.dataset.mentions = JSON.stringify(chat.mentions); // who the @ list offers (mentions.js)
        empty.hidden = shown.length > 0;

        const atBottom = isAtBottom();
        const hadFocus = list.contains(document.activeElement);
        const keys = new Set(shown.map(keyOf));
        for (const item of [...list.children]) {
            if (!keys.has(item.dataset.entry)) item.remove();
        }
        if (hadFocus && !list.contains(document.activeElement)) list.focus({ preventScroll: true }); // it was on an offer that's gone
        const kept = new Map([...list.children].map((item) => [item.dataset.entry, item]));
        const added = shown.filter((entry) => !kept.has(keyOf(entry)));
        for (const [n, entry] of shown.entries()) {
            const item = kept.get(keyOf(entry)) ?? (entry.gives ? offerItem(entry) : chatItem(entry));
            item.dataset.entry = keyOf(entry);
            if (list.children[n] !== item) list.insertBefore(item, list.children[n] ?? null);
        }
        dress();
        arrange();
        const newest = shown.at(-1);
        if (added.length > 0 && (atBottom || kept.size === 0 || (newest.isYou && added.includes(newest)))) {
            list.scrollTop = list.scrollHeight;
            // The first time, the font comes a moment later, and can make them longer
            if (document.fonts.status === 'loading') document.fonts.ready.then(() => { list.scrollTop = list.scrollHeight; });
        }

        if (added.length > 0) stirred = performance.now();
    }

    /**
     * Writes the day over the first message of each day, and marks the ones that go on from the one above, so only the first has the
     * picture and the name. An offer always has them. Also done when the chat is opened, as yesterday's messages can still say Today.
     */
    function arrange() {
        let above = null;
        let dayAbove = null;
        for (const [n, entry] of shown.entries()) {
            const item = list.children[n];
            const day = dayOf(new Date(entry.time));
            let label = item.querySelector('.farm-chat-day');
            if (day === dayAbove) {
                label?.remove();
            } else {
                if (!label) {
                    label = document.createElement('p');
                    label.className = 'farm-chat-day';
                    item.prepend(label);
                }
                if (label.textContent !== day) label.textContent = day;
            }
            item.classList.toggle('is-more', day === dayAbove && above.name === entry.name && !above.gives && !entry.gives
                && new Date(entry.time) - new Date(above.time) < TOGETHER_MS);
            above = entry;
            dayAbove = day;
        }
    }

    /** Draws everyone's android as it looks now, so a new hat is on their old messages too. Only the ones that have changed. */
    function dress() {
        for (const [n, { look }] of shown.entries()) {
            const item = list.children[n];
            const looks = `${look.skin}/${look.hat}`;
            if (item.dataset.looks === looks) continue;
            item.dataset.looks = looks;
            const skin = PAINTS[look.skin];
            const hat = HATS[look.hat] ? look.hat : null; // one that this page doesn't know yet is the straw hat
            hbHubFarmScene.androidPicture(item.querySelector('.farm-chat-android'), { skin, hat, hatLook: HATS[hat], light: false, isHead: true });
        }
    }

    // ----- A message

    // Built with textContent, as it's all typed in by users. The text comes cut up into its @mentions (parts), which get a
    // span each, and someone else's message that mentions the player lights up.
    function chatItem(entry) {
        const item = document.createElement('li');
        item.className = 'farm-chat-item';
        item.classList.toggle('is-own', entry.isYou);
        item.classList.toggle('is-mention', !entry.isYou && entry.parts.some((part) => part.isYou));
        const name = document.createElement('span');
        name.className = 'farm-chat-name';
        name.textContent = entry.isYou ? 'You' : entry.name;
        const at = new Date(entry.time);
        const time = document.createElement('time');
        time.className = 'farm-chat-time';
        time.dateTime = entry.time;
        time.textContent = timeFormat.format(at);

        const words = document.createElement('p');
        words.className = 'farm-chat-text';
        words.append(...entry.parts.map((part) => {
            if (!part.mention) return part.text;
            const mention = document.createElement('span');
            mention.className = 'chat-mention' + (part.isYou ? ' is-you' : '');
            mention.textContent = part.text;
            return mention;
        }));

        const note = document.createElement('div');
        note.className = 'farm-chat-note';
        note.append(name, words, time);

        const android = document.createElement('canvas'); // drawn by dress()
        android.className = 'farm-chat-android';
        android.width = android.height = 2 * ANDROID_PX;
        android.setAttribute('aria-hidden', 'true');

        item.append(android, note);
        if (entry.canDelete) {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'farm-chat-delete';
            button.textContent = 'Delete';
            button.setAttribute('aria-label', `Delete the message from ${entry.isYou ? 'you' : entry.name}`);
            button.addEventListener('click', () => remove(entry));
            item.append(button);
        }
        return item;
    }

    /** An offer, as farmTrade.js shows it under Trade too. It keeps what's in it up to date, and its button works by itself. */
    function offerItem(offer) {
        const detail = { offer, item: null };
        document.dispatchEvent(new CustomEvent('farm:offer', { detail }));
        return detail.item;
    }

    // An offer in here was taken or taken down, or couldn't be: detail is why not, or ''. A poll that's on its way can be from before it, so this
    // doesn't wait for that (request() throws the older answer away)
    panel.addEventListener('farm:traded', ({ detail }) => {
        hasTrouble = false;
        tell(detail);
        request(`${CHAT_URL}?${new URLSearchParams({ v: version, read: isInView() ? '1' : '0' })}`);
    });

    async function remove(entry) {
        if (isSending || !confirm(entry.isYou ? 'Delete your message?' : `Delete the message from ${entry.name}?`)) return;
        if (await post({ action: 'delete', message: entry.id }, 'Couldn\'t delete it. Please try again.')) text.focus(); // its button is gone
    }

    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        const words = text.value.trim();
        if (words === '' || isSending) return;
        // What's typed while it's on its way stays
        if (await post({ action: 'say', text: words }, 'Couldn\'t send it. Please try again.') && text.value.trim() === words) text.value = '';
    });

    // ----- Opening and closing it

    function open() {
        panel.hidden = false;
        root.classList.add('is-chatting');
        opener.setAttribute('aria-expanded', 'true');
        if (isReading()) read();
        else panel.querySelector('[data-farm-trade-back]').focus({ preventScroll: true }); // it was closed with the offers shown
    }

    /** Shows the newest messages, when the chat is opened or the player comes back from the offers. */
    function read() {
        showUnread(0);
        arrange();
        list.scrollTop = list.scrollHeight;
        stirred = performance.now();
        text.focus({ preventScroll: true }); // or the page scrolls to the panel while it's still coming in
        poll();
    }

    function close() {
        panel.hidden = true;
        root.classList.remove('is-chatting');
        opener.setAttribute('aria-expanded', 'false');
        opener.focus({ preventScroll: true }); // the farm's keys work from there
    }

    opener.addEventListener('click', () => (isOpen() ? close() : open()));
    find('close').addEventListener('click', close);
    panel.addEventListener('farm:chatting', read); // Trade was closed (farmTrade.js)

    // The farm's keys are on the document, and don't hear the ones pressed in here. Escape goes back to the farm with the chat still
    // open, but only closes the list of names when that's there (mentions.js, which takes it first)
    panel.addEventListener('keydown', (event) => {
        event.stopPropagation();
        if (event.key === 'Escape' && !event.defaultPrevented) root.querySelector('[data-farm-keys]').focus({ preventScroll: true });
    });

    setInterval(() => {
        const now = performance.now();
        const isQuiet = now - stirred > QUIET_MS && document.activeElement !== text;
        if (!isQuiet || now - polled >= QUIET_POLL_MS) poll();
    }, POLL_MS);
    document.addEventListener('visibilitychange', () => {
        if (document.hidden || !isReading()) return;
        arrange();
        poll();
    });
})();
