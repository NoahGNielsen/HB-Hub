// Trading in Growth out of hand: the part of the chat's panel (data-farm-trade in games/growth-out-of-hand/index.php, its look is in farmChat.css)
// that Trade opens instead of the messages. It shows the offers other players have put up, and the player's own, and makes new ones. The rules are in
// assets/php/games/farm/trade.php: both sides are always worth the same, and the server works out the coins that make up the difference.
// The sums here only show what it will say.
//
// Trading takes the Truck. Without it the offers are shown all the same, but with a button that opens Progress (or the Shop, in Free play) at the Truck instead of the ones that
// trade. The player's own offers, from before it was needed, can still be taken down.
//
// The offers are among the messages in the chat too. farmChat.js puts them there: it asks for each one's item with farm:offer on document
// (detail.offer, and detail.item is filled in here), and is told with farm:traded on the panel when something was done with one there.
//
// The offers come from games/growth-out-of-hand/trade.php, asked every POLL_MS while they're shown. While they aren't, the nav bar's request
// asks how many there are (farmTrade=1 on nav:poll, navUpdates.js), for the number on Trade.
//
// farm.js has the game, so this asks it with events on document:
// - farm:stock fills in detail.stock: {coins, truck, items: [{item, list, name, many (the name for more than one), icon, worth, has, canGet}], room: {silo, pantry, barn}}, or leaves
//   it null while the farm isn't loaded. item is as in trade.php ("silo.corn"). truck is null when they have it, and else {why: what to tell them,
//   canOpen: whether they have Progress yet, label: what the button that opens it says}
// - farm:truck opens Progress at the Truck, or the Shop in Free play
// - farm:trade does detail.fields (the POST to trade.php) after the moves that aren't saved yet, and calls detail.then with the answer,
//   or null when there was none
// - farm:settle saves, so the game gets what came of the player's own offers. farm.js says what it was
// - farm:toast shows detail over the farm
(() => {
    const root = document.querySelector('[data-farm]');
    const panel = root?.querySelector('[data-farm-chat]');
    const view = panel?.querySelector('[data-farm-trade]');
    if (!view) return;

    const TRADE_URL = '/games/growth-out-of-hand/trade';
    const POLL_MS = 5000;
    const GOOD_MS = 6000;
    const ANDROID_PX = 52; // --android in farmChat.css
    const GROUPS = { silo: 'Crops', goods: 'Goods', loose: 'Goods', seeds: 'Seeds', fertilisers: 'Fertilizer' };
    const ROOMS = { silo: 'silo', goods: 'pantry', seeds: 'barn', fertilisers: 'barn' }; // what's kept where. Fibre takes up no room
    const { androidSkins: PAINTS, androidHats: HATS } = JSON.parse(root.dataset.config);
    const find = (name) => root.querySelector(`[data-farm-trade-${name}]`);
    const opener = find('open');
    const list = find('list');
    const chatList = root.querySelector('[data-farm-chat-list]');
    const form = find('form');
    const message = find('message');
    const to = find('to');
    const isShown = () => !panel.hidden && !view.hidden;

    let offers = [];
    let version = '';
    let isAsking = false;
    let isBusy = false; // a trade is on its way
    const number = (value) => value.toLocaleString('en-US');
    const plural = (count, one) => `${number(count)} ${one}${count === 1 ? '' : 's'}`;

    function make(tag, text = '', className = '') {
        const element = document.createElement(tag);
        element.textContent = text;
        if (className) element.className = className;
        return element;
    }

    function icon(name) {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('class', 'farm-icon');
        svg.setAttribute('aria-hidden', 'true');
        const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
        use.setAttribute('href', `${root.dataset.icons}#${name}`);
        svg.append(use);
        return svg;
    }

    /** A price as the game writes them (showCoins() in farm.js): the coin icon and the number, and "coins" for screen readers. */
    function price(count) {
        const box = make('span', '', 'farm-price');
        box.append(icon('coin'), number(count), make('span', count === 1 ? ' coin' : ' coins', 'games-visually-hidden'));
        return box;
    }

    let goodUntil = 0; // when the message goes away by itself. Only one that says it went well does

    function tell(words, isGood = false) {
        message.textContent = words;
        message.classList.toggle('is-good', isGood);
        goodUntil = isGood ? performance.now() + GOOD_MS : 0;
    }

    // ----- What the player has

    let stock = null;
    let things = new Map(); // item => what farm:stock says about it

    function look() {
        const detail = { stock: null };
        document.dispatchEvent(new CustomEvent('farm:stock', { detail }));
        stock = detail.stock;
        if (stock) things = new Map(stock.items.map((one) => [one.item, one]));
    }

    const worthOf = (items) => Object.entries(items).reduce((sum, [item, count]) => sum + (things.get(item)?.worth ?? 0) * count, 0);

    const openTruck = () => document.dispatchEvent(new CustomEvent('farm:truck'));

    /** Why the player can't take that offer now, or '' when they can. The server checks it all again. */
    function whyNot(offer) {
        if (!stock) return 'Your farm is still loading.';
        if (stock.truck) return 'You need a Truck to trade.';
        const locked = Object.keys(offer.gives).find((item) => !things.get(item)?.canGet);
        if (locked) return `You haven't unlocked ${nameOf(locked)} yet.`;
        for (const [item, count] of Object.entries(offer.wants)) {
            const { has } = things.get(item);
            if (has < count) return `You need ${number(count - has)} more ${nameOf(item, count - has)}.`;
        }
        if (offer.coins > stock.coins) return `You need ${plural(offer.coins - stock.coins, 'more coin')}.`;
        const room = { ...stock.room };
        for (const [item, count] of Object.entries(offer.wants)) room[ROOMS[item.split('.')[0]]] += count;
        for (const [item, count] of Object.entries(offer.gives)) room[ROOMS[item.split('.')[0]]] -= count;
        const full = Object.keys(room).find((name) => room[name] < 0 && Object.keys(offer.gives).some((item) => ROOMS[item.split('.')[0]] === name));
        return full ? `There's no room for it in your ${full}.` : '';
    }

    const nameOf = (item, count = 2) => ((count === 1 ? things.get(item)?.name : things.get(item)?.many) ?? item).toLowerCase();

    // ----- The offers

    async function poll() {
        if (!isShown() || document.hidden || isAsking || isBusy) return;
        isAsking = true;
        const params = new URLSearchParams({ v: version });
        const ride = { params: null };
        document.dispatchEvent(new CustomEvent('nav:ride', { detail: ride }));
        if (ride.params !== null) params.set('nav', ride.params);
        try {
            const response = await fetch(`${TRADE_URL}?${params}`, { headers: { Accept: 'application/json' } });
            if (response.status === 403) { // blocked, or the games were closed: the page says which
                location.reload();
                return;
            }
            if (!response.ok) throw new Error('HTTP ' + response.status);
            const data = await response.json();
            if (data.nav) document.dispatchEvent(new CustomEvent('nav:update', { detail: data.nav }));
            if (!data.same && !isBusy) { // not one from before a trade that's on its way now
                version = data.v;
                offers = data.offers;
                showPeople(data.people);
                showCount(offers.filter((offer) => !offer.isYou).length);
                for (const offer of offers) if (offer.isForYou) told.add(offer.id);
                if (data.isDone) document.dispatchEvent(new CustomEvent('farm:settle'));
            }
            if (hasTrouble) tell('');
            hasTrouble = false;
            render();
        } catch {
            hasTrouble = true;
            tell('Couldn\'t load the offers. Trying again…');
        } finally {
            isAsking = false;
        }
    }
    let hasTrouble = false; // the message is about the loading, so it goes when that works again

    /** "2 hours left". */
    function leftOf(offer) {
        const minutes = Math.max(1, Math.round((new Date(offer.until) - Date.now()) / 60000));
        return minutes < 60 ? `${plural(minutes, 'minute')} left` : `${plural(Math.round(minutes / 60), 'hour')} left`;
    }

    /** One side of an offer: a title and what's in it, with the coins last. */
    function side(title, items, coins) {
        const box = make('div', '', 'farm-trade-side');
        const rows = make('ul');
        for (const [item, count] of Object.entries(items)) {
            const row = make('li');
            const thing = things.get(item);
            if (thing) row.append(icon(thing.icon));
            row.append(make('span', `${number(count)} ${(count === 1 ? thing?.name : thing?.many) ?? item}`));
            rows.append(row);
        }
        if (coins > 0) {
            const row = make('li', '', 'farm-trade-coins');
            row.append(price(coins));
            rows.append(row);
        }
        box.append(make('h3', title), rows);
        return box;
    }

    const offerOf = new WeakMap(); // item => the offer it shows

    function offerItem(offer) {
        const item = make('li', '', 'farm-chat-item');
        item.dataset.offer = offer.id;
        offerOf.set(item, offer);
        item.classList.toggle('is-own', offer.isYou);
        item.classList.toggle('is-mention', offer.isForYou);
        const android = make('canvas', '', 'farm-chat-android');
        android.width = android.height = 2 * ANDROID_PX;
        android.setAttribute('aria-hidden', 'true');
        const hat = HATS[offer.look.hat] ? offer.look.hat : null;
        hbHubFarmScene.androidPicture(android, { skin: PAINTS[offer.look.skin], hat, hatLook: HATS[hat], light: false, isHead: true });

        const note = make('div', '', 'farm-chat-note farm-trade-offer');
        const title = offer.isYou ? `Your offer to ${offer.to ?? 'anyone'}` : offer.name + (offer.isForYou ? ', only for you' : '');
        const button = make('button', offer.isYou ? 'Take down' : '', offer.isYou ? 'casino-btn' : 'casino-btn casino-btn-primary');
        button.type = 'button';
        button.addEventListener('click', () => {
            if (offer.isYou) send({ action: 'cancel', trade: offer.id }, 'You took your offer down, and got your things back.');
            else if (stock?.truck) openTruck();
            else send({ action: 'take', trade: offer.id }, `You traded with ${offer.name}.`);
        });
        const foot = make('div', '', 'farm-trade-foot');
        foot.setAttribute('aria-live', 'off'); // in the chat, which is read out, it would be every time their coins change
        foot.append(make('span', '', 'farm-trade-why'), button);
        note.append(make('h3', title, 'farm-trade-name'), make('div', '', 'farm-trade-sides'), foot);
        item.append(android, note);
        refresh(item);
        return item;
    }

    /** Writes what can change in an offer's item: whether they can take it, or how long it's up, and the names, which come with the farm. */
    function refresh(item) {
        const offer = offerOf.get(item);
        const isNamed = String(stock !== null);
        if (item.dataset.isNamed !== isNamed) {
            item.dataset.isNamed = isNamed;
            const [theirs, yours] = [side(offer.isYou ? 'You give' : 'You get', offer.gives, -offer.coins), side(offer.isYou ? 'You get' : 'You give', offer.wants, offer.coins)];
            item.querySelector('.farm-trade-sides').replaceChildren(...(offer.isYou ? [yours, theirs] : [theirs, yours])); // what the player gets is first
        }
        const why = offer.isYou ? '' : whyNot(offer);
        const words = why || leftOf(offer);
        const text = item.querySelector('.farm-trade-why');
        if (text.textContent !== words) text.textContent = words;
        const button = item.querySelector('button');
        const truck = offer.isYou ? null : stock?.truck;
        if (!offer.isYou) {
            const label = truck ? truck.label : 'Trade';
            if (button.textContent !== label) {
                button.textContent = label;
                button.setAttribute('aria-label', truck ? `${label} to get a Truck` : `Trade with ${offer.name}`);
            }
            button.hidden = Boolean(truck) && !truck.canOpen;
        }
        const isOff = why !== '' && !truck;
        if (isOff && button === document.activeElement) item.parentElement.focus({ preventScroll: true }); // the keys don't work from one that's turned off
        button.disabled = isOff;
    }

    document.addEventListener('farm:offer', ({ detail }) => {
        look();
        if (detail.offer.isForYou) told.add(detail.offer.id);
        detail.item = offerItem(detail.offer);
    });

    // Only makes the ones that are new, so the rest keep the focus. Also done every second, as what the player has changes while they play
    function render() {
        if (panel.hidden) return;
        if (!isShown()) {
            const items = chatList.querySelectorAll('[data-offer]');
            if (items.length > 0) look();
            items.forEach(refresh);
            return;
        }
        if (goodUntil && performance.now() > goodUntil) tell('');
        look();
        find('have').textContent = stock ? `You have ${plural(stock.coins, 'coin')}.` : '';
        if (!form.hidden) return;
        const kept = new Map([...list.children].map((item) => [item.dataset.sign, item]));
        const focused = list.contains(document.activeElement) ? document.activeElement.closest('[data-offer]').dataset.offer : null;
        const items = offers.map((offer) => {
            const sign = JSON.stringify(offer);
            const item = kept.get(sign) ?? offerItem(offer);
            item.dataset.sign = sign;
            refresh(item);
            return item;
        });
        if (items.length !== list.children.length || items.some((item, n) => list.children[n] !== item)) {
            list.replaceChildren(...items);
            if (focused) (list.querySelector(`[data-offer="${focused}"] button:enabled`) ?? find('new')).focus({ preventScroll: true });
        }
        const truck = stock?.truck;
        const [empty, words, label] = truck
            ? ['There are no offers right now.', truck.why, truck.label]
            : ['There are no offers right now. Make one, and the other farmers can take it.', '', 'New offer'];
        find('empty').hidden = version === '' || offers.length > 0;
        for (const [name, text] of [['empty', empty], ['truck', words], ['new', label]]) if (find(name).textContent !== text) find(name).textContent = text;
        find('new').disabled = !stock || isBusy;
        find('new').hidden = Boolean(truck) && !truck.canOpen;
    }

    /** Has farm.js do that with the server. Gives back whether it was done, and says so, or why not: here, or for an offer in the chat, there and over the farm. */
    async function send(fields, done) {
        if (isBusy) return false;
        isBusy = true;
        view.setAttribute('aria-busy', 'true');
        tell('');
        const data = await new Promise((then) => {
            document.dispatchEvent(new CustomEvent('farm:trade', { detail: { fields, then } }));
        });
        isBusy = false;
        view.removeAttribute('aria-busy');
        hasTrouble = false;
        const isDone = data !== null && !data.error;
        const words = data === null ? 'Couldn\'t reach the server. Look if it was done before you try again.' : data.error ?? done;
        version = '';
        if (!isShown()) {
            if (isDone) document.dispatchEvent(new CustomEvent('farm:toast', { detail: words }));
            panel.dispatchEvent(new CustomEvent('farm:traded', { detail: isDone ? '' : words }));
            return isDone;
        }
        tell(words, isDone);
        poll();
        return isDone;
    }

    // ----- A new offer

    let draft = { gives: {}, wants: {} };

    function showPeople(people) {
        const sign = JSON.stringify(people);
        if (to.dataset.sign === sign) return;
        to.dataset.sign = sign;
        const chosen = to.value;
        to.replaceChildren(new Option('Anyone', ''), ...people.map(({ id, name }) => new Option(name, id)));
        to.value = people.some(({ id }) => String(id) === chosen) ? chosen : '';
    }

    /** The list to add something to that side from: what they have, or what they could get. */
    function fillAdd(side) {
        const select = find(`add-${side}`);
        const other = side === 'gives' ? 'wants' : 'gives';
        const groups = new Map();
        for (const { item, list: from, name, worth, has, canGet } of stock.items) {
            if (item in draft[side] || item in draft[other] || !(side === 'gives' ? has > 0 : canGet)) continue;
            const label = GROUPS[from];
            if (!groups.has(label)) groups.set(label, Object.assign(document.createElement('optgroup'), { label }));
            groups.get(label).append(new Option(`${name} (${side === 'gives' ? `you have ${number(has)}` : `worth ${plural(worth, 'coin')}`})`, item));
        }
        const isFull = Object.keys(draft[side]).length >= Number(form.dataset.kinds);
        const hint = isFull ? 'That\'s all there\'s room for' : groups.size ? 'Add something…' : 'You have nothing to trade yet';
        select.replaceChildren(new Option(hint, ''), ...(isFull ? [] : groups.values()));
        select.disabled = isFull || groups.size === 0;
    }

    function draftRow(side, item) {
        const thing = things.get(item);
        const row = make('li', '', 'farm-trade-row');
        const words = make('span', thing.name, 'farm-trade-thing');
        const each = make('small');
        each.append(price(thing.worth), side === 'gives' ? ` each, you have ${number(thing.has)}` : ' each');
        words.append(each);
        const input = make('input', '', 'casino-input');
        input.type = 'number';
        input.min = 1;
        input.max = side === 'gives' ? thing.has : form.dataset.most;
        input.required = true;
        input.value = draft[side][item];
        input.setAttribute('aria-label', `How many ${nameOf(item)}`);
        input.addEventListener('input', () => {
            draft[side][item] = input.validity.valid ? input.valueAsNumber : 0;
            renderSums();
        });
        const button = make('button', '×', 'farm-trade-remove');
        button.type = 'button';
        button.setAttribute('aria-label', `Leave out ${nameOf(item)}`);
        button.addEventListener('click', () => {
            delete draft[side][item];
            renderDraft();
            find(`add-${side}`).focus({ preventScroll: true });
        });
        row.append(icon(thing.icon), words, input, button);
        return row;
    }

    function renderDraft() {
        look();
        if (!stock) return;
        for (const side of ['gives', 'wants']) {
            find(side).replaceChildren(...Object.keys(draft[side]).map((item) => draftRow(side, item)));
            fillAdd(side);
        }
        renderSums();
    }

    /** What each side is worth, and the coins that make them the same. */
    function renderSums() {
        const [gives, wants] = [worthOf(draft.gives), worthOf(draft.wants)];
        find('worth-gives').replaceChildren(...(gives ? ['Worth ', price(gives)] : []));
        find('worth-wants').replaceChildren(...(wants ? ['Worth ', price(wants)] : []));
        const isEmpty = gives + wants === 0;
        const isShort = wants - gives > stock.coins;
        let words = 'Choose what to trade, and the coins are worked out for you.';
        if (!isEmpty) words = gives === wants ? 'Both sides are worth the same.' : gives > wants ? `You also get ${plural(gives - wants, 'coin')}.` : `You also pay ${plural(wants - gives, 'coin')}.`;
        if (isShort) words += ` You have ${number(stock.coins)}.`;
        find('coins').textContent = words;
        find('put').disabled = isEmpty || isShort || isBusy || [draft.gives, draft.wants].some((side) => Object.values(side).includes(0));
    }

    for (const side of ['gives', 'wants']) {
        find(`add-${side}`).addEventListener('change', (event) => {
            const item = event.target.value;
            if (!item) return;
            draft[side][item] = side === 'gives' ? Math.min(10, things.get(item).has) : 10;
            renderDraft();
            const input = find(side).lastElementChild.querySelector('input');
            input.focus();
            input.select();
        });
    }

    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        find('put').disabled = true;
        const isDone = await send({ action: 'make', gives: JSON.stringify(draft.gives), wants: JSON.stringify(draft.wants), to: to.value }, 'Your offer is up.');
        if (isDone) closeForm();
        else renderDraft(); // what they have may be something else now
    });

    function openForm() {
        draft = { gives: {}, wants: {} };
        form.hidden = false;
        view.classList.add('is-making');
        tell('');
        renderDraft();
        find('add-gives').focus({ preventScroll: true });
    }

    function closeForm() {
        form.hidden = true;
        view.classList.remove('is-making');
        render();
        find('new').focus({ preventScroll: true });
    }

    find('new').addEventListener('click', () => (stock?.truck ? openTruck() : openForm()));
    find('cancel').addEventListener('click', () => {
        tell('');
        closeForm();
    });

    // ----- Opening and closing it, and what's new while it isn't open

    opener.addEventListener('click', () => {
        view.hidden = false;
        panel.classList.add('is-trading');
        tell('');
        render();
        find('back').focus({ preventScroll: true });
        poll();
    });
    find('back').addEventListener('click', () => {
        view.hidden = true;
        panel.classList.remove('is-trading');
        opener.focus({ preventScroll: true });
        panel.dispatchEvent(new CustomEvent('farm:chatting')); // farmChat.js
    });
    find('close').addEventListener('click', () => root.querySelector('[data-farm-chat-close]').click());

    function showCount(count) {
        const badge = find('count');
        badge.hidden = count === 0;
        badge.replaceChildren(String(count), make('span', count === 1 ? ' offer' : ' offers', 'games-visually-hidden'));
    }

    const told = new Set(); // the offers for the player that they've been told about, or have seen
    document.addEventListener('nav:poll', (event) => event.detail.params.set('farmTrade', '1'));
    document.addEventListener('nav:update', ({ detail: { farmTrade: news } }) => {
        if (!news) return;
        showCount(news.count);
        if (news.isDone) document.dispatchEvent(new CustomEvent('farm:settle'));
        for (const { id, name } of news.forYou) {
            if (told.has(id)) continue;
            told.add(id);
            document.dispatchEvent(new CustomEvent('farm:toast', { detail: `${name} has an offer for you. It's in the Chat.` }));
        }
    });

    setInterval(render, 1000);
    setInterval(poll, POLL_MS);
    document.addEventListener('visibilitychange', poll);
})();
