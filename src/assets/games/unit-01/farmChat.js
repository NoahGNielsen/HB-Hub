// Growth out of hand's chat: the Chat popup (data-farm-popup="chat" in games/growth-out-of-hand/index.php, its look is in
// farmChat.css), and the number of unread messages on its button. One chat for everyone who plays. farm.js opens and closes the
// popup like all the others, and this does the rest, apart from the game: it doesn't need the farm to be loaded.
//
// Its JSON is games/growth-out-of-hand/chat.php, asked every 3 seconds while the popup is open and the page is in view. While
// it's closed, only the number is asked for, along with the nav bar's request every 15 seconds (nav:poll and nav:update,
// navUpdates.js): farmChat= is the newest message seen, and the answer's farmChat is how many there are after it. When one of
// those @mentions the player (farmChatPinged), the button has an @ instead of the number.
// Which message that is, is kept in this browser (localStorage, SEEN_KEY + the player's number).
(() => {
    const root = document.querySelector('[data-farm]');
    const popup = root?.querySelector('[data-farm-popup="chat"]');
    if (!popup) return;

    const CHAT_URL = '/games/growth-out-of-hand/chat';
    const POLL_MS = 3000;
    const UNREAD_MAX = 50; // more than this is shown as 50+ (HBHUB_FARM_CHAT_SHOWN in assets/php/games/farm/chat.php)
    const STATIONS = 8; // the most names on the dial, and how many when it's narrower than STATIONS_WIDTH pixels
    const STATIONS_NARROW = 5;
    const STATIONS_WIDTH = 700;
    const TOGETHER_MS = 5 * 60 * 1000; // messages from the same person are kept together when there's less than this between them
    const SEEN_KEY = 'hbHubFarmChatSeen:' + root.dataset.user;
    const find = (name) => root.querySelector(`[data-farm-chat-${name}]`);
    const list = find('list');
    const empty = find('empty');
    const message = find('message');
    const form = find('form');
    const text = find('text');
    const unread = find('unread');
    const dial = find('dial');
    const stations = find('stations');
    const needle = find('needle');

    let shown = { messages: [], mentions: [] }; // the chat as the server sent it
    let version = ''; // the chat as it's shown, so the server only sends it when it's another one
    let asked = 0; // requests sent, and the newest of them that was answered: an older answer is thrown away
    let answered = 0;
    let isAsking = false;
    let isSending = false;

    // ----- What's been read

    let seenHere = 0; // for a browser without storage

    function seen() {
        try {
            const id = Number(localStorage.getItem(SEEN_KEY));
            return Number.isSafeInteger(id) && id > seenHere ? id : seenHere;
        } catch {
            return seenHere;
        }
    }

    function setSeen(id) {
        if (id <= seen()) return;
        seenHere = id;
        try {
            localStorage.setItem(SEEN_KEY, String(id));
        } catch { /* storage blocked: only until the page is closed */ }
    }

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
        if (!popup.open) event.detail.params.set('farmChat', seen());
    });
    document.addEventListener('nav:update', (event) => {
        // Not one that was asked for before the popup was opened
        if (!popup.open && Number.isInteger(event.detail.farmChat)) showUnread(event.detail.farmChat, event.detail.farmChatPinged === true);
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

    let hasTrouble = false; // the message is about the loading, so it goes when that works again

    async function poll() {
        if (!popup.open || document.hidden || isAsking || isSending) return;
        isAsking = true;
        const params = new URLSearchParams({ v: version });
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
        const data = await request(CHAT_URL, { method: 'POST', body: new URLSearchParams(fields) });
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

    // Only takes out what's gone and puts what's new at the end, so the rest stays as it is while it's read, and a screen reader
    // only reads out the new ones. It stays at the bottom when it was there already (or the newest is the player's own),
    // otherwise where they scrolled to.
    function render(chat) {
        version = chat.v;
        shown = chat;
        text.dataset.mentions = JSON.stringify(chat.mentions); // who the @ list offers (mentions.js)
        empty.hidden = chat.messages.length > 0;

        const atBottom = isAtBottom();
        const ids = new Set(chat.messages.map((entry) => String(entry.id)));
        for (const item of [...list.children]) {
            if (!ids.has(item.dataset.message)) item.remove();
        }
        const last = Number(list.lastElementChild?.dataset.message ?? 0);
        const added = chat.messages.filter((entry) => entry.id > last);
        list.append(...added.map(chatItem));
        arrange();
        tune();
        if (added.length > 0 && (atBottom || last === 0 || added.at(-1).isYou)) {
            list.scrollTop = list.scrollHeight;
            // The first time, the font comes a moment later, and can make them longer
            if (document.fonts.status === 'loading') document.fonts.ready.then(() => { list.scrollTop = list.scrollHeight; });
        }

        if (popup.open && !document.hidden) setSeen(chat.messages.at(-1)?.id ?? 0);
    }

    /**
     * Writes the day over the first message of each day, and marks the ones that go on from the one above, so only the first has the
     * picture and the name. Also done when the chat is opened, as yesterday's messages can still say Today.
     */
    function arrange() {
        const byId = new Map(shown.messages.map((entry) => [String(entry.id), entry]));
        let above = null;
        let dayAbove = null;
        for (const item of list.children) {
            const entry = byId.get(item.dataset.message);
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
            item.classList.toggle('is-more', day === dayAbove && above.name === entry.name
                && new Date(entry.time) - new Date(above.time) < TOGETHER_MS);
            above = entry;
            dayAbove = day;
        }
    }

    // ----- The dial

    /**
     * Puts the names on the dial, from A to Z so they stay where they are, and the needle on whoever wrote last. It's those who have
     * written, the newest first, and then the others who can be mentioned until it's full. Someone who can't be (the player, or
     * someone who's banned now) is only a name, and the rest are buttons that put an @ in the message.
     */
    function tune() {
        const width = dial.clientWidth;
        if (width === 0) return; // closed, or no room for it: done when it's there (the ResizeObserver below)
        const canMention = new Set(shown.mentions.map((person) => person.userName));
        const wrote = shown.messages.map((entry) => entry.name).reverse();
        const you = shown.messages.find((entry) => entry.isYou)?.name;
        const names = [...new Set([...wrote, ...canMention])].slice(0, width < STATIONS_WIDTH ? STATIONS_NARROW : STATIONS)
            .sort((a, b) => a.localeCompare(b));

        const now = [...stations.children].map((station) => station.dataset.name);
        if (now.join('\n') !== names.join('\n')) {
            const focused = stations.contains(document.activeElement) ? document.activeElement.dataset.name : null;
            stations.replaceChildren(...names.map((name, i) => {
                const station = document.createElement(canMention.has(name) ? 'button' : 'span');
                station.className = 'farm-chat-station';
                station.dataset.name = name;
                station.style.gridColumn = i + 1; // the rows take turns (farmChat.css), so each has the room of two
                station.textContent = name === you ? 'You' : name;
                if (canMention.has(name)) {
                    station.type = 'button';
                    station.title = `Mention ${name}`;
                }
                return station;
            }));
            if (focused !== null) [...stations.children].find((station) => station.dataset.name === focused)?.focus();
        }

        let at = 0;
        for (const station of stations.children) {
            const isOn = station.dataset.name === wrote[0];
            station.classList.toggle('is-on', isOn);
            if (isOn) at = station.offsetLeft + station.offsetWidth / 2;
        }
        needle.style.setProperty('--at', `${at}px`);
    }

    new ResizeObserver(tune).observe(dial); // also when the popup is opened
    document.fonts.addEventListener('loadingdone', tune); // the names get another width

    stations.addEventListener('click', (event) => {
        const name = event.target.closest('button')?.dataset.name;
        if (name === undefined) return;
        const start = text.selectionStart;
        const words = (start > 0 && !/\s/.test(text.value[start - 1]) ? ' ' : '') + `@${name} `;
        text.focus();
        if (text.value.length - (text.selectionEnd - start) + words.length > text.maxLength) return;
        text.setRangeText(words, start, text.selectionEnd, 'end');
    });

    // ----- A message

    // Built with textContent, as it's all typed in by users. The text comes cut up into its @mentions (parts), which get a
    // span each, and someone else's message that mentions the player lights up.
    function chatItem(entry) {
        const item = document.createElement('li');
        item.className = 'farm-chat-item' + (!entry.isYou && entry.parts.some((part) => part.isYou) ? ' is-mention' : '');
        item.dataset.message = entry.id;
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

        item.append(name, chatPicture(entry), words);
        if (entry.canDelete) {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'farm-chat-delete';
            button.textContent = 'Delete';
            button.setAttribute('aria-label', `Delete the message from ${entry.isYou ? 'you' : entry.name}`);
            button.addEventListener('click', () => remove(entry));
            item.append(button);
        }
        item.append(time);
        return item;
    }

    /** The profile picture of whoever wrote it, or their first letter. The picture waits its turn (pictureQueue.js). */
    function chatPicture(entry) {
        const picture = document.createElement('span');
        picture.className = 'casino-avatar';
        picture.setAttribute('aria-hidden', 'true');
        if (entry.avatar === null) {
            picture.textContent = [...entry.name][0].toUpperCase();
        } else {
            const img = document.createElement('img');
            img.alt = '';
            img.dataset.queuedPicture = entry.avatar;
            picture.append(img);
        }
        return picture;
    }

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

    // After farm.js's own listener on the button, which opened the popup
    root.querySelector('[data-farm-open="chat"]').addEventListener('click', () => {
        if (!popup.open) return;
        showUnread(0);
        arrange();
        list.scrollTop = list.scrollHeight;
        text.focus();
        poll();
    });

    setInterval(poll, POLL_MS);
    document.addEventListener('visibilitychange', () => {
        if (document.hidden || !popup.open) return;
        arrange();
        setSeen(Number(list.lastElementChild?.dataset.message ?? 0)); // what came just as the page was hidden
        poll();
    });
})();
