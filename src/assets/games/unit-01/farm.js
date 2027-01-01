// Growth out of hand (games/growth-out-of-hand/): the farming game's page. What the player does on the canvas, the tools, the seeds and the
// fertilizer, and the popups: Progress, the Shop, the DNA Lab, the Collection Book, the Market (with a graph of each crop's price), Drones, Contracts, Goods (the mill, the press, the kitchen and the pantry), the Power House (what the greenhouses run on), the silo (with what the Auto Trader sells) and the barn (and throwing things out of it). The rules are in farmRules.js and the drawing in farmScene.js, both loaded before this. The page gives
// the game's numbers in data-config (hbHubFarmConfig() in assets/php/games/farm/farm.php), where its icons are in
// data-icons, this tab's random id in data-tab, the player's number in data-user and which rules it has in data-rules.
//
// The game comes from games/growth-out-of-hand/save with the page's first save, which also claims it for this tab: a game open in
// another tab then stops. Every move is done here at once and kept in a list with its time. The list is sent every 30
// seconds, and when the page is hidden or closed, and the server does the same moves on its own copy (see "Saving").
// Until the player leaves the start screen there is no game to play, so the parts marked data-farm-waits can't be used (inert). The game is loaded meanwhile, and
// the farm behind the start screen is somebody else's (farmTitle.js), so nobody waits for theirs to look at it (see "The menu", which also has the save slots).
//
// On the canvas, a tap uses the chosen tool on the tile. It counts when the finger or the mouse button goes up again, since it may turn into
// a drag (which moves the picture) or a pinch (which zooms). Only a mouse on a tile the tool works on right now counts when the button goes
// down (see worksAtOnce()), so quick clicks feel quick, and such a click never moves the picture, nor does one on any tile right after it (isMidWork()). The right button always waters, and the middle one always moves the picture. With the Seed Bag and the Wheelbarrow, dragging from a tile that can be
// planted, fertilized or harvested does the same to every tile on the way. Sprinklers, scarecrows, solar panels, wind turbines and greenhouses are put down with the Build tool, where one of them is chosen first. A tap on a crow shoos it with any tool, from anywhere. With the keyboard, Enter or Space uses the tool on
// the tile the android stands on, and with the Steady Grip, holding Space does it on every tile it steps on. Space never presses a button on
// the farm, also not the one that was clicked last: Enter does that.
//
// The player walks the android, with WASD, the arrow keys or the stick on a touch screen (see "Walking"), and
// only the tiles close to it can be worked on, however far the picture is zoomed out. That's only checked here: the server isn't told where the android is.
//
// With a drone, the Drone controller swaps the tools for the plan's brushes, and a drag on the canvas then marks
// an area of tiles for the drones instead of working on them (see "The drone plan"). A custom greenhouse is drawn in the same way (see "Drawing a greenhouse").
//
// The farm fills the page and the buttons are on top of it (data-farm-hud), so the camera looks at the part they leave open
// (sizePicture()).
//
// Niels, who owns the farm, comes by and talks in a box over the tools (data-farm-talk): the story, and how to play (see "Niels").
//
// What else the player is told goes in three places: the line over the tools (data-farm-note) says what just happened, what's on
// a tile and what to do next (see "Tips"), the site's .toast at the top of the farm what's worth more than that (a golden crop, a
// new crop or drone, a finished task, welcome back and what the drones did meanwhile), and the line on the picture (data-farm-status) only that the loading or saving has trouble.
(() => {
    const root = document.querySelector('[data-farm]');
    if (!root) return;

    // A phone only gets "Please use a computer" (.farm-phone in farm.css, with the same sizes). It stops before the first
    // save, which would claim the game for this tab and stop it on the computer. A phone that folds out to a tablet's
    // size loads the page again, now with the game.
    const PHONE = matchMedia('(pointer: coarse) and (max-width: 599px), (pointer: coarse) and (max-height: 520px)');
    if (PHONE.matches) {
        PHONE.addEventListener('change', () => location.reload(), { once: true });
        return;
    }

    const CONFIG = JSON.parse(root.dataset.config);
    const CROPS = CONFIG.crops;
    const FERTILISERS = CONFIG.fertilisers;
    const DRONES = CONFIG.drones;
    const CHARGERS = CONFIG.chargers;
    const SHOP = CONFIG.shop;
    const TREE = CONFIG.tree; // what's unlocked under Progress
    const CHAPTERS = CONFIG.chapters;
    const GENES = CONFIG.genes; // what the DNA Lab can change in a crop
    const GOODS = CONFIG.goods; // what the player's own machines make
    const MACHINES = CONFIG.machines; // the mill, the press and the kitchen, which are upgrades in the shop
    const PLACED = CONFIG.placed; // what's bought in the shop and put down on a tile with the Build tool, where the one chosen is the tool then
    const FENCE = 'fence'; // the vine fence of chapter 9, which is under Build too, but goes around a root and is paid for when it's put up (see "The vines")
    const SPRAY = 'weedkiller'; // and what's sprayed on a root, which comes from the pantry
    const HOUSE = 'greenhouse'; // and so is a greenhouse of chapter 10. With this as the tool, moving says whether it's a new one (see "The greenhouses and their power")
    const HOUSE_SIZE = CONFIG.greenhouseSize;
    const CUSTOM = 'customGreenhouse'; // one the player draws. Never the tool: choosing it opens the drawing instead (see "Drawing a greenhouse")
    const R = hbHubFarmRules(CONFIG);
    const find = (name) => root.querySelector(`[data-farm-${name}]`);
    const canvas = find('canvas');
    const scene = hbHubFarmScene(canvas, R, CONFIG);

    const MOVED = 8; // CSS pixels a finger can slide and still be a tap
    const BUSY_MS = 800; // this long after the player worked on a tile, a drag that starts on the field is taken for more work, so it doesn't move the picture
    const KEY_HOLD_MS = 350; // 1 or 5 held down this long opens the row with what there is to choose
    const ZOOM_STEP = 1.3; // one press on the zoom buttons
    const WHEEL_MOST = 0.4; // the most one step of the wheel zooms: e to the power of this, 1.5 times
    const MESSAGE_MS = 4000; // how long say() stays
    const TOAST_MS = 6000; // the same as --toast-duration in farm.css
    const STILL_MS = 200; // how often the picture is drawn when nothing moves by itself (the Effects setting)
    const LONG_MS = 1800000; // a crop that takes longer than this is one to plant before leaving
    const AWAY_MS = 600000; // gone for longer than this gets a welcome back
    const LIST = new Intl.ListFormat('en-GB'); // "wheat, corn and onion"
    const CLOCK = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' }); // "14:30", in this computer's time zone
    const STEADY = 20; // thousandths a price can have moved since the last round and still be called steady
    const PACKS = [1, 10, 100]; // how many each button for seeds and fertilizer in the Shop buys (the rest there has one button), up to HBHUB_FARM_SEEDS_AT_ONCE in farm.php for the seeds
    const RENDER_MS = 250; // how often the numbers that move by themselves are written again

    const SAVE_URL = '/games/growth-out-of-hand/save';
    const TRADE_URL = '/games/growth-out-of-hand/trade';
    const SLOTS_URL = '/games/growth-out-of-hand/slots';
    const COLLECTION_URL = '/games/growth-out-of-hand/collection';
    const TAB = root.dataset.tab;

    let state = null; // the game, with everything done here so far
    let isPlaying = false;
    let isAtStart = location.hash !== '#play'; // the start screen is there, over the farm (see "The menu")

    // The server's time in Unix ms, which all the game's times are in
    let clockOffset = null; // the server's clock minus this computer's
    const clock = () => Date.now() + (clockOffset ?? 0);

    /**
     * Sets the clock from a save's answer. The server wrote its time down somewhere between when the save was sent and now,
     * so the offset can only be between these two. It starts at the lowest, so this clock is never ahead of the server's
     * (which turns away moves from the future), and only moves when it's outside.
     */
    function setClock(serverNow, sentAt) {
        const least = serverNow - Date.now();
        clockOffset = Math.min(Math.max(clockOffset ?? least, least), serverNow - sentAt);
    }

    let tool = 'hand'; // hand (called Omni-tool on the page), can, shovel, weeder, sprinkler, giantSprinkler, scarecrow, panel, turbine, fence, greenhouse or fertiliser
    const hasOwner = () => !R.isFree(state); // whether Niels is there, which he isn't in Free play (see that in farmRules.js)
    const isShown = (what) => R.isShown(state, what); // whether someone new has been told about that yet (see "What a new player is shown" in farmRules.js)
    let seed = null; // what the Omni-tool plants: a crop's or a strain's id, or null when nothing is selected, as when the game starts
    let fertiliser = null; // the one the fertilizer tool puts on
    let mouse = null; // where the mouse is on the canvas, [x, y]
    let isByKeys = false; // the keyboard was used last, so the tile the android stands on has the outline
    let isDirty = true; // something changed that the picture has to show now
    let message = { text: '', until: 0 };

    // ----- Settings: kept in this browser's local storage under SETTINGS_KEY (listed in the privacy policy), with the
    // player's number in the key, so the next one on a school computer gets the tips too. seen: the tips that are done
    // (see "Tips"). performance, sharpness, frames, details, motion and fps: see "Graphics". stickers: the ones they have looked at in the Collection Book, or null before there's been a book in this browser. master, volume (the music's),
    // soundVolume and voiceVolume (0 to 100, and master to 200, where 0 is off): see "The volumes"

    const SETTINGS_KEY = `hbHubFarm:${root.dataset.user}`;
    const settings = {
        tips: true, bars: true, master: 100, volume: 50, soundVolume: 50, voiceVolume: 50, seen: [], stickers: null,
        performance: false, sharpness: 'normal', frames: 'highest', details: true, motion: true, fps: false,
    };
    const CHOICES = { sharpness: ['low', 'normal', 'high'], frames: ['30', '60', 'highest'] }; // the settings that aren't on or off
    try {
        const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY)) ?? {};
        for (const key of Object.keys(settings)) if (typeof settings[key] === 'boolean' && typeof saved[key] === 'boolean') settings[key] = saved[key];
        for (const [key, all] of Object.entries(CHOICES)) if (all.includes(saved[key])) settings[key] = saved[key];
        saved.voiceVolume ??= saved.soundVolume; // from before Niels had his own: he was one of the sound effects
        if (saved.music === false) saved.volume = 0; // and from when they had a switch each
        if (saved.sounds === false) saved.soundVolume = saved.voiceVolume = 0;
        for (const key of ['master', 'volume', 'soundVolume', 'voiceVolume']) if (saved[key] >= 0 && saved[key] <= (key === 'master' ? 200 : 100)) settings[key] = Number(saved[key]);
        if (Array.isArray(saved.seen)) settings.seen = saved.seen;
        if (Array.isArray(saved.stickers)) settings.stickers = saved.stickers;
    } catch {
        // no storage, or it's broken: as if it was the first time
    }

    function saveSettings() {
        try {
            localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
        } catch {
            // no storage: they're back to the start the next time
        }
    }

    // ----- Graphics: how the farm is drawn, from the settings and the site's Effects choice (hbHubEffects), which can only take more away. What it
    // costs without a graphics card is mostly the number of pixels, and what's drawn over the whole picture (the light of the sun and the moon).
    // Performance mode is the lowest sharpness without the details, whatever those two are set to

    const LOW_SHARPNESS = 0.6; // of the screen's own pixels, each way

    /** Nothing sways or flies about, and the camera doesn't glide. */
    const isStill = () => hbHubEffects.reducedMotion.matches || !settings.motion;

    /** Without what's only there to look at: the grass, the sunlight, every light in the dark but the android's own, the rain and the fireflies. */
    const isPlain = () => hbHubEffects.level === 'maxPerformance' || settings.performance || !settings.details;

    /** How many of the canvas's pixels there are to a CSS pixel. */
    function sharpness() {
        const own = hbHubEffects.canvasRatio();
        const how = settings.performance ? 'low' : settings.sharpness;
        return how === 'low' ? own * LOW_SHARPNESS : how === 'high' ? Math.max(own * 1.5, 2) : own;
    }

    const number = (value) => value.toLocaleString('en-US');
    const plural = (count, one) => `${number(count)} ${one}${count === 1 ? '' : 's'}`;
    const COIN = '\u{1FA99}'; // where showCoins() puts the coin icon, right before a number
    const inCoins = (count) => `${COIN}${number(count)}`; // "[the coin] 1,200"
    const lower = (text) => text[0].toLowerCase() + text.slice(1); // in the middle of a sentence
    const aOrAn = (name) => `${/^[AEIOU]/i.test(name) ? 'an' : 'a'} ${name}`;

    /** 45 s, 1 min 30 s, 8 h */
    function duration(ms) {
        const seconds = Math.max(0, Math.ceil(ms / 1000));
        const [big, small, bigName, smallName] = seconds < 3600
            ? [Math.floor(seconds / 60), seconds % 60, 'min', 's']
            : [Math.floor(seconds / 3600), Math.floor(seconds % 3600 / 60), 'h', 'min'];
        return [big ? `${big} ${bigName}` : '', small || !big ? `${small} ${smallName}` : ''].filter(Boolean).join(' ');
    }

    // ----- Seeds: a crop's id, or the id of a strain the player made in the DNA Lab (see "The DNA Lab" in farmRules.js).
    // Everything that's about seeds takes both

    const isCrop = (id) => Object.hasOwn(CROPS, id);
    const isSeed = (id) => !Object.hasOwn(FERTILISERS, id) && !PLACED.includes(id);
    const placedName = (id) => SHOP[id].name.toLowerCase(); // "giant sprinkler", in the middle of a sentence
    const PLACE_BURST = { sprinkler: 'water', giantSprinkler: 'water', scarecrow: 'soil', panel: 'soil', turbine: 'soil' }; // what flies when one is put down or picked up

    /** {crop, genes (null for a plain one), price} of that seed, or null when it's gone or not open. */
    const seedOf = (id) => R.seedOf(state, id);
    const wareName = (id) => (CROPS[id] ?? GOODS[id] ?? CONFIG.loose[id]).name; // a crop's, a good's or the fibre's, as contracts and recipes can ask for all of them

    // Those that are called the same however many there are. The others, and a new crop, get their plural from its last letters
    const UNCOUNTED = ['wheat', 'squash', 'corn', 'vanilla', ...Object.keys(GOODS).filter((id) => !['pie', 'cake'].includes(id)), ...Object.keys(CONFIG.loose)];

    /** Its name for that many: "Pumpkin" or "Pumpkins". */
    function manyName(id, count) {
        const name = wareName(id);
        if (count === 1 || UNCOUNTED.includes(id)) return name;
        return /[^aeiou]y$/.test(name) ? `${name.slice(0, -1)}ies` : `${name}${/(o|sh|ch|s|x)$/.test(name) ? 'es' : 's'}`;
    }

    /** "1 pumpkin" or "140 pumpkins", in the middle of a sentence. */
    const counted = (id, count) => `${number(count)} ${manyName(id, count).toLowerCase()}`;

    const strainIds = () => state.strains.map(({ id }) => id);

    /** "Corn", or "Corn X-3" for the third strain that was made. */
    const seedName = (id) => (isCrop(id) ? CROPS[id].name : `${CROPS[seedOf(id).crop].name} X-${id.slice(1)}`);

    /** The same in the middle of a sentence: "corn" or "corn X-3". */
    const seedCalled = (id) => seedName(id).replace(/^.*?(?= X-|$)/, (name) => name.toLowerCase());

    /** Where that seed is bought, or made when it's a strain's. */
    const seedShop = (id) => (isCrop(id) ? 'the Shop' : 'the DNA Lab');

    /** What the player does to get that seed: a strain's seeds are made in the lab, and not bought. */
    const seedVerb = (id) => (isCrop(id) ? 'buy' : 'make');

    /** How long it takes to get ripe while it's wet. */
    function growTime(id) {
        const { crop, genes } = seedOf(id);
        return CROPS[crop].grow * (100 - (genes?.speed ?? 0) * GENES.speed.gives) / 100;
    }

    /** The same in words: "ripe in 2 min", or "ripe after 3 h of darkness" for a crop that only grows at night. */
    const ripeText = (id) => ripeAfter(seedOf(id).crop, growTime(id));
    const ripeAfter = (crop, ms) => (CROPS[crop].night ? `ripe after ${duration(ms)} of darkness` : `ripe in ${duration(ms)}`);

    /** "Fast Growth 3 and Big Harvest 2" */
    const genesText = (genes) => LIST.format(Object.keys(GENES).filter((id) => genes[id]).map((id) => `${GENES[id].name} ${genes[id]}`));

    // ----- Doing things

    const REFUSED = { // why a move couldn't be done (farmRules.js), for the ones worth telling
        coins: 'You need more coins for that.',
        seeds: 'You have no seeds left for that. Buy some in the Shop.',
        fertilisers: 'You have none of that left. Buy more in the Shop.',
        siloFull: 'The silo is full. Sell some crops in the Market first.',
        barnFull: 'There is no room for that in the barn. Plant or use some of what you have, or throw some out, first.', // also when it isn't full, only too full for that many
        cantThrow: 'You don\'t have that many of it in the barn.',
        cantWater: 'Only tilled soil can be watered.',
        cantFertilise: 'Only tilled soil can be fertilized.',
        onlyDrones: 'Only a Fertilizer Drone can put that on the farm.',
        isFed: 'There is fertilizer here already. It works until the harvest.',
        isRipe: 'This crop is ripe, so fertilizer does nothing for it. Harvest it first.',
        isSick: 'This tile is sick. Dig it up with the shovel first.',
        isWilted: 'This crop has wilted. Dig it up with the shovel first.',
        isDying: 'Purge Powder is still working here. Wait until it is done.',
        sameStrain: 'You have a strain just like that already.',
        labFull: `The DNA Lab has room for ${CONFIG.strainsMost} strains. Throw one out first.`,
        labBusy: 'The DNA Lab can only make one strain at a time.',
        notMade: 'The DNA Lab is still making that strain.',
        noStrain: 'That strain is gone.',
        notResearched: 'You have to research that in the DNA Lab first.',
        researchBusy: 'The DNA Lab can only research one gene at a time.',
        researchNeeds: 'You no longer have everything that research takes.',
        cantPlace: 'That needs a tile with nothing on it.',
        noRoom: 'That needs 2×2 tiles with nothing on them.',
        needsGlass: 'That only grows in a greenhouse.',
        glassEdge: 'All of a greenhouse has to be on your farm.',
        glassApart: 'It has to be one piece: every part of it needs a side that touches the rest.',
        glassOver: 'There is another greenhouse in the way.',
        glassTall: 'A giant sprinkler, a solar panel or a wind turbine is in the way. Take it up with the shovel first.',
        glassGiant: 'A giant crop is in the way: all of it has to be inside, or none of it.',
        underGlass: 'That can\'t stand in a greenhouse. Put it outside.',
        cantShift: 'It stands there already.',
        cantRedraw: 'It looks like that already.',
        noHouse: 'That greenhouse is gone.',
        cantDig: 'There is nothing to dig up here.',
        noWeeds: 'There are no weeds here to pull.',
        noCrow: 'It has gone already.',
        noOffer: 'That contract is gone.',
        noOffers: 'New contracts are on their way already.',
        tooFresh: `You can only ask for new contracts once every ${CONFIG.contractFresh} minutes.`,
        noOutbreak: 'They have got help already.',
        isDelivered: 'You have delivered that already.',
        tooFew: 'You don\'t have enough of that any more.',
        noContract: 'That contract is gone. New ones come in a few minutes.',
        noDrone: 'That drone is gone.',
        cantBuyFarm: 'That farm is yours already.',
        needsHouse: 'That only grows in a greenhouse. Build one there first.',
        chapterNotDone: 'You have not done everything in this chapter yet.',
        cantMake: 'You can\'t make that yet.',
        queueFull: 'There is no room for that many in the queue.',
        makeNeeds: 'You don\'t have what goes in it any more.',
        isStarted: 'That batch is being made already.',
        noBatch: 'That batch is done already.',
        noVines: 'There is no vine there any more.',
        inVines: 'Vines are holding on to it. Cut them first.',
        cantFence: 'That one has a fence already. You can put up a new one when it breaks.',
        fenceNoRoot: 'A fence only goes around a root or the heart.',
        noFibre: 'You don\'t have enough vine fiber for that any more.',
        onlyFibre: 'Fences for an emergency can only be built with vine fiber.',
        noRoot: 'Weedkiller only works on a root or on the heart. Cut the vines instead.',
        noWeedkiller: 'You have no Weedkiller left. Make more in the Kitchen.',
        isSprayed: 'That one is soaked already. Hit it when it opens.',
        isRare: 'That gene is somewhere in the vines. Bring down their heart first.',
    };

    /** Says it on the line over the tools, for a few seconds. */
    function say(text) {
        message = { text, until: clock() + MESSAGE_MS };
    }

    const toasts = []; // the messages for the top of the farm, the first one being shown

    /** Shows it on a wooden sign at the top of the farm, one at a time. It comes and goes like the site's other messages (assets/php/toast.php). */
    function toast(text) {
        toasts.push(text);
        if (toasts.length === 1 && !isAtStart) showToast(); // or else play() does it
    }

    function showToast() {
        // With every effect off the toast's animations are over at once, so then a timer takes it away (farm.css keeps it
        // in view until then)
        const hasTimer = hbHubEffects.level === 'maxPerformance';
        const box = document.createElement('div');
        box.className = 'card toast';
        box.setAttribute('role', 'status');
        box.append(make('p', '', 'toast-message'));
        const done = () => {
            if (!box.isConnected) return;
            box.remove();
            toasts.shift();
            if (toasts.length) showToast();
        };
        box.addEventListener('animationend', (event) => {
            if (event.animationName === 'toast-out' && !hasTimer) done();
        });
        box.addEventListener('click', () => (hasTimer ? done() : box.classList.add('is-dismissed')));
        if (hasTimer) setTimeout(done, TOAST_MS);
        find('clear').append(box);
        sounds.play('toast');
        box.querySelector('.toast-message').textContent = toasts[0]; // once it's on the page, so it's read out
    }

    /** Does a move now and keeps it for the next save. Gives back what happened, or null when it couldn't be done (and says why). */
    function act(...move) {
        if (!isPlaying) return null;
        const at = Math.max(clock(), state.time, lastAt + 1); // always later than the last one, see replay() in farmRules.js
        const result = R.apply(state, move, at);
        if (result.no) {
            if (REFUSED[result.no]) {
                say(REFUSED[result.no]);
                sounds.play('refuse');
            }
            return null;
        }
        soundOf(move, result);
        pending.push({ move, at });
        lastAt = at;
        tipDone(move[0]);
        if (move[0] === 'x') see('weeder');
        if (pending.length >= CONFIG.maxMoves / 2) save();
        return result;
    }

    const GOLDEN = { // kind => [the text flying up, the toast]
        coins: (coins) => [`+${number(coins)}`, `A golden crop! You got ${plural(coins, 'coin')}.`],
        growth: () => [`Growth ×${CONFIG.goldenGrowth}`, `A golden crop! Everything grows ${CONFIG.goldenGrowth} times as fast for ${duration(CONFIG.goldenGrowthMs)}.`],
        price: () => ['Prices ×2', `A golden crop! Everything sells for twice as much for ${duration(CONFIG.goldenPriceMs)}.`],
    };

    /** Harvests that tile, and shows what it gave. */
    function harvest(tile) {
        const { fibre } = state.loose;
        const look = scene.cropOn(state, tile, clock()); // while it's still there
        const result = act('h', tile);
        if (!result) return;
        scene.work('sickle');
        scene.harvest(look, { kind: result.golden?.kind, isCut: Boolean(result.crop) }); // with a full silo only the golden crop is caught
        if (CROPS[result.crop]?.spreads) see('berry');
        if (result.golden) {
            const [short, long] = GOLDEN[result.golden.kind](result.golden.coins);
            scene.float(tile, short, true);
            toast(long);
        } else if (result.giant || result.titans.length) { // all nine tiles of it, or one of Giant Growth
            scene.float(result.giant ? result.tiles[4] : tile, `Giant! +${result.count}`, true, result.coins, isStill() ? 0 : scene.GIANT_WAIT);
        } else {
            const more = state.loose.fibre - fibre; // from a Vine Berry's canes
            scene.tally(tile, result.count, result.coins, more, result.percent / CONFIG.comboMax); // the coins are the combo's
        }
        if (result.titans.length && !result.giant && !settings.seen.includes('titan')) {
            toast(`Your first giant! Some seeds with ${GENES.titan.name} grow into one, and it gives ${CONFIG.titanHarvest / 100} times the harvest.`);
            see('titan');
        }
        if (result.giant && !settings.seen.includes('giant')) {
            const name = CROPS[result.crop].name.toLowerCase();
            toast(`A giant ${name}! Each of its nine tiles gives twice as many as a ${name} on its own: you got ${plural(result.count, name)}.`);
            see('giant');
        }
        if (result.weedy) {
            say(`The weeds took ${result.count ? 'part' : 'all'} of that harvest. Pull them with the Weeder before you harvest.`);
            sawWeedy();
        }
    }

    /** Shoos the crow off that tile, or chases the mole away (see "Crows" and "Moles" in farmRules.js). */
    function shoo(tile) {
        const result = act('m', tile);
        if (!result) return;
        scene.float(tile, `+${number(result.coins)}`);
        say(result.mole ? `Got it! The mole went back down, and you got ${plural(result.coins, 'coin')}.` : `Shoo! The crow flew off, and you got ${plural(result.coins, 'coin')}.`);
    }

    /** Whether there's a crow or a mole to tap on that tile. */
    const hasPest = (tile) => R.hasCrow(state, tile, clock()) || R.hasMole(state, tile, clock());

    const scarecrowHint = () => (R.has(state, 'scarecrow') ? '' : ' A Scarecrow from the shop keeps half of them away.');

    /** A crow ate the crop on that tile: crop is what grew there. */
    function pecked(tile, crop) {
        scene.burst(tile, 'leaf');
        soundAt('peck', tile, PEST_LEAST);
        say(`A crow ate your ${CROPS[crop].name.toLowerCase()}! Tap a crow to shoo it away before it eats.${scarecrowHint()}`);
    }

    /** A mole dug up the crop on that tile: crop is what grew there. */
    function dugUp(tile, crop) {
        scene.burst(tile, 'soil');
        soundAt('dugUp', tile, PEST_LEAST);
        say(`A mole dug up your ${CROPS[crop].name.toLowerCase()}! Moles come at night. Tap one to chase it away before it's done, as Scarecrows don't scare them.`);
    }

    // The vines of chapter 9 (see "The vines" in farmRules.js). Any tool cuts them, as there's nothing else to do with a tile they cover

    /** What got out, by name: "Tomato X-3", also when that strain has been thrown out, or "Tomato" for someone who never made one. */
    const plantName = () => {
        const { id, crop } = state.vines.plant;
        return `${CROPS[crop].name}${id ? ` X-${id.slice(1)}` : ''}`;
    };

    /** The same in the middle of a sentence. */
    const plantCalled = () => lower(plantName());

    const vineOn = (tile) => state.tiles[tile].vine ?? null;
    /** Whether the game says anything about them: they're a surprise until their chapter, and never come in Free play. */
    const knowsVines = () => !R.isFree(state) && (state.chapter >= CONFIG.vineChapter || state.vines.won > 0);
    const canFence = () => R.isReached(state, FENCE) && state.vines.plant !== null && state.vines.won === 0;
    const canSpray = () => (state.goods[SPRAY] ?? 0) > 0 && state.vines.plant !== null && state.vines.won === 0;
    /** What a fence is paid for with now: fibre when there's enough of it, as that's the cheap way, or coins. */
    const payFor = () => (state.loose.fibre >= CONFIG.vineFenceFibre ? 'fibre' : 'coins');
    const fenceCosts = () => (payFor() === 'fibre' ? `${number(CONFIG.vineFenceFibre)} vine fiber` : plural(CONFIG.vineFenceCost, 'coin'));

    /** Why the root or the heart on that tile can't be hit now, and what to do about it, or '' when it can. */
    function whyShut(tile) {
        const { root: r, kind } = vineOn(tile);
        const { shut } = vineOn(r);
        const it = kind === 'heart' ? 'heart' : 'root';
        return {
            hasRoots: 'The heart hides while another root is up. Pull out the roots first.',
            isArmoured: 'The root is armored. Cut the thick stem that feeds it: the beads of light come from there.',
            isShut: `The ${it} has shut itself. It opens again in ${duration(shut - state.time)}, so cut some vines meanwhile.`,
            isShielded: `Vines grow right out of the ${it} and shield it. Cut those first.`,
        }[R.cantStrike(state, r)] ?? '';
    }

    /** Hits what's on that tile: a vine, a root or the heart. */
    function cut(tile) {
        const vine = vineOn(tile);
        const { crop } = state.vines.plant;
        const isHead = vine.kind !== 'vine';
        const why = isHead ? whyShut(tile) : '';
        if (why) {
            say(why);
            return;
        }
        const { hits, needs } = vineOn(vine.root ?? tile) ?? vine;
        const { fibre } = state.loose;
        const isAgain = Boolean(vine.again);
        const result = act('cut', tile);
        if (!result) return;
        message.until = 0; // it may still say why the last hit did nothing
        scene.work(isHead ? 'shovel' : R.has(state, 'shears') ? 'shears' : 'weeder');
        for (const n of new Set([...result.tiles, ...result.free])) scene.burst(n, 'vine', crop);
        if (isHead && !result.free.length) scene.float(tile, plural(needs - hits - 1, 'hit') + ' left');
        else if (state.loose.fibre > fibre) scene.float(tile, `+${number(state.loose.fibre - fibre)} fiber`);
        else if (!result.free.length && !isHead) scene.float(tile, 'A thick stem');
        if (result.free.length && vine.kind === 'root') say(`You pulled out the root, and everything that grew from it let go. ${rootsLeft() || 'That was the last one for now.'}${!isAgain && state.vines.back.length ? ` It comes back in ${duration(CONFIG.vineLinkMs)} if the others aren't out by then.` : ''}`);
        if (result.free.length && vine.feeds) say('That was the stem that fed a root. Its armor has fallen off!');
        if (result.free.length && vine.kind === 'heart') scene.lookAt(vine.root); // nobody should miss this
    }

    /** Sprays Weedkiller on the root or the heart on that tile. */
    function spray(tile) {
        const result = act('spray', tile);
        if (!result) return;
        scene.work('can');
        for (const n of result.kind === 'heart' ? R.under(state, result.root, 'giantSprinkler') : [tile]) scene.burst(n, 'water');
        const left = state.goods[SPRAY];
        say(`Soaked! It opens again sooner after your next ${CONFIG.vineSpray} hits.${left ? '' : ' That was your last Weedkiller.'}`);
        if (!left) tool = 'hand';
    }

    /** Puts a fence around the root or the heart on that tile. */
    function putFence(tile) {
        const pay = payFor();
        const result = act('fence', tile, ...(pay === 'fibre' ? [pay] : []));
        if (!result) return;
        scene.work('hoe');
        for (const n of result.kind === 'heart' ? R.under(state, result.root, 'giantSprinkler') : [tile]) scene.burst(n, 'soil');
        scene.float(tile, pay === 'fibre' ? `−${number(CONFIG.vineFenceFibre)} fiber` : `−${number(CONFIG.vineFenceCost)}`);
        say(`Fenced in! It holds back the next ${plural(vineOn(result.root).fence, 'vine')} the ${result.kind} sends out.`);
    }

    /** "2 roots left", or '' without any. */
    const rootsLeft = () => {
        const count = R.vineHeads(state).filter((r) => vineOn(r).kind === 'root').length;
        return count ? `${plural(count, 'root')} left.` : '';
    };

    /** What a tile with a vine on it says, with what's under it. */
    function describeVine(tile) {
        const { kind, hits, root: r, under } = vineOn(tile);
        const what = under.crop !== null ? CROPS[under.crop].name.toLowerCase() : PLACED.find((id) => under[id]);
        const below = kind !== 'heart' && what ? ` There is ${aOrAn(PLACED.includes(what) ? placedName(what) : `${what} plant`)} under it, which is safe but stands still.` : '';
        if (kind === 'vine') {
            const left = R.isStem(state, tile) ? Math.max(1, R.stemHits(state, tile) - hits) : 1;
            if (vineOn(tile).feeds) return `The thick stem that feeds one of the roots. ${plural(left, 'more cut')}, and the root's armor falls off.${below}`;
            return `A vine of the ${plantCalled()}.${left > 1 ? ` It's a thick stem: ${plural(left, 'more cut')}, and everything that grew from it withers.` : ' One cut takes it.'}${below}`;
        }
        const { hits: done, needs, spray: soaked, fence, again } = vineOn(r);
        return `${kind === 'heart' ? `The heart of the ${plantCalled()}` : again ? `A root of the ${plantCalled()} that came back` : `A root of the ${plantCalled()}`}: ${plural(needs - done, 'more hit')}. ${whyShut(tile) || 'It is open. Hit it!'}${soaked ? ` The Weedkiller works for ${plural(soaked, 'more hit')}.` : ''}${fence ? ` Its fence holds back ${plural(fence, 'more vine')}.` : ''}${below}`;
    }

    /** What the Omni-tool does on that tile: ["t"], ["p", seed] or ["h"], or null when it's only to look at, as tilled soil is while no seed is chosen. */
    function handMove(tile) {
        const { crop, tilled } = state.tiles[tile];
        if (R.isDead(state.tiles[tile]) || R.isDying(state.tiles[tile], clock()) || R.isTaken(state.tiles[tile])) return null;
        if (crop !== null) return R.isReady(state, tile, clock()) ? ['h'] : null;
        if (!tilled) return ['t'];
        return seed === null ? null : ['p', seed];
    }

    /** Whether that's soil to plant on, but no seed is chosen. Sick soil has something else to say. */
    const lacksSeed = (tile) => {
        const { crop, tilled, sick } = state.tiles[tile];
        return seed === null && tilled && crop === null && !sick && !R.isTaken(state.tiles[tile]) && !R.isDying(state.tiles[tile], clock());
    };

    /** Whether the chosen seed only grows in a greenhouse, and that tile isn't in one. */
    const isWrongPlace = (tile, id = seed) => R.needsGlass(state, id) && R.houseOf(state, tile) === -1;

    /** What the chosen tool would do on that tile when it's dragged over it: as handMove(), or ["f"]. */
    function dragged(tile) {
        if (tool === 'fertiliser') return R.cantFertilise(state, tile) ? null : ['f'];
        if (tool !== 'hand') return null;
        const move = handMove(tile);
        return move?.[0] === 'p' && isWrongPlace(tile) ? null : move; // a tap says why
    }

    /** What's on a tile, for a tap the Omni-tool can't do anything with and for the arrow keys. */
    function describe(tile) {
        if (vineOn(tile)) return describeVine(tile);
        return describeTile(tile);
    }

    const WEED_HELP = [' Dig it all up with the shovel, or get a Weeder in the Shop.', ' Pull them with the Weeder.']; // without one, and with

    function describeTile(tile) {
        const { crop, sprinkler, giantSprinkler, scarecrow, panel, turbine, tilled, fed, sick, dying, residue, dna } = state.tiles[tile];
        const off = R.weatherFor(state, clock()) === 'rain' ? ' It is off while it rains, as the rain waters every tile.' : ''; // farmScene.js draws it like that
        if (sprinkler) return `A sprinkler: The 8 tiles around it stay wet.${off}`;
        if (giantSprinkler) return `A giant sprinkler: the tiles up to 3 away from it stay wet, except in the corners.${off}`;
        if (panel) return `A solar panel: it makes ${madeBy('panel')} kW now, ${R.isDay(clock()) ? `and nothing after the sun sets at ${CLOCK.format(R.sunTurn(clock()))}` : `and starts when the sun rises at ${CLOCK.format(R.sunTurn(clock()))}`}.`;
        if (turbine) return `A wind turbine: it makes ${madeBy('turbine')} kW now. It blows the most in the rain, and a bit more at night.`;
        if (scarecrow) return `A scarecrow: half as many crows come to the tiles up to ${CONFIG.scarecrowRange} away from it.`;
        if (sick) {
            return crop === null ? 'Sick soil: nothing can grow here, and it makes the crops next to it sick. Dig it up with the shovel.'
                : `${CROPS[crop].name}: sick! It can't be harvested, and it makes the crops next to it sick too. Dig it up with the shovel.`;
        }
        const now = clock();
        const slower = `grows ${CONFIG.residueSlow / 10}% slower and is low quality, which sells for ${CONFIG.poorLoss / 10}% less`;
        if (R.isDying(state.tiles[tile], now)) {
            return crop === null ? `Soil with Purge Powder on it: it can be used again in ${duration(dying - now)}. The next crop here ${slower}.`
                : `${CROPS[crop].name}: Purge Powder is killing it. It wilts in ${duration(dying - now)}, and then a Tiller Drone or the shovel can clear it.`;
        }
        if (R.isDead(state.tiles[tile])) {
            const what = dna?.failed === 'wilted' ? `Modified ${CROPS[crop].name.toLowerCase()}: it failed and wilted` : `${CROPS[crop].name}: wilted`;
            return `${what}. It can't be harvested, so dig it up with the shovel, or let a Tiller Drone do it.`;
        }
        const isWet = R.isWet(state, tile, now);
        const huge = dna?.titan ? ` It's a giant: it gives ${CONFIG.titanHarvest / 100} times as many, and it's too big for the crows.` : '';
        const modified = dna ? `${huge} Modified: ${genesText(dna.genes)}.${dna.failed === 'stunted' ? ' It failed and is stunted, so it only gives half the harvest.' : ''}` : '';
        const left = residue ? ` There is Purge Powder left in the soil: ${crop === null ? 'the next crop' : 'this crop'} ${slower}.` : '';
        const glass = glassText(tile);
        const added = (fed ? ` Fertilizer: ${FERTILISERS[fed].name}.` : '') + modified + left + glass;
        if (crop === null) return tilled ? `Tilled soil, ${isWet ? 'wet' : 'dry'}. Ready to plant.${added}` : `Grass. It can be tilled.${left}`;
        if (R.hasCrow(state, tile, now)) return `${CROPS[crop].name}: a crow is about to eat it! Tap it to shoo it away.`;
        if (R.hasMole(state, tile, now)) return `${CROPS[crop].name}: a mole is digging it up! Tap it to chase it away.`;
        if (state.golden?.tile === tile) return `${CROPS[crop].name}: golden! Harvest it before it fades.`;
        const weeds = R.hasWeeds(state, tile, now) ? ` Weeds drink its water and take half the harvest.${WEED_HELP[Number(R.has(state, 'weeder') > 0)]}` : '';
        const giant = R.giantOf(state, tile);
        if (giant) { // the nine of them are one, ripe once all of them are
            const name = `Giant ${CROPS[crop].name.toLowerCase()}`;
            if (giant.some((n) => state.tiles[n].sick)) return `${name}: one of its nine tiles is sick, so it can't be harvested. Dig the sick one up with the shovel.`;
            if (giant.some((n) => R.isDead(state.tiles[n]))) return `${name}: one of its nine tiles has wilted, so it can't be harvested. Dig the wilted one up with the shovel.`;
            if (R.isReady(state, tile, now)) return `${name}: ripe. Harvest it to get all nine tiles at once, with twice as many from each.${weeds}`;
            const waits = R.isRipe(state, tile, now) ? ' This tile is ripe, and waits for the rest of it.' : '';
            const readyAt = R.readyAt(state, tile);
            return `${name}: ${readyAt === Infinity ? 'it stands still' : `ripe in ${duration(readyAt - now)}, once all nine tiles are`}.${waits}${weeds}${added}`;
        }
        const alone = CROPS[crop].giant ? ` Plant nine of them in a 3×3 square and they grow into a giant one, with twice as many from each tile.` : '';
        if (R.isRipe(state, tile, now)) {
            const creeps = R.creepsAt(state, tile, now);
            const soon = creeps === 0 || !R.creepsTo(state, tile).length ? '' : ` Harvest it, or it spreads to the free tilled soil next to it ${creeps > now ? `in ${duration(creeps - now)}` : 'soon'}.`;
            return `${CROPS[crop].name}: ripe.${soon}${weeds}${modified}${left}${alone}`;
        }
        if (R.stillBy(state, tile)) return `${CROPS[crop].name}: it stands still.${weeds}${added}`; // glassText() says why
        const isThirsty = !CROPS[crop].noWater && !isWet && !weeds;
        if (CROPS[crop].night) { // its time counts the days it has to sleep through
            const ripeAt = R.ripeAt(state, tile);
            const when = `ripe in ${duration(ripeAt - now)}, at ${CLOCK.format(ripeAt)}`;
            return `${CROPS[crop].name}: ${R.isAsleep(crop, now) ? `asleep until the sun sets at ${CLOCK.format(R.sunTurn(now))}, as it only grows in the dark, and ${when}` : `it grows while it's dark, and is ${when}`}.${weeds}${added}`;
        }
        return `${CROPS[crop].name}: ripe in ${duration(R.ripeAt(state, tile) - now)}.${isThirsty ? ' It only grows at half speed while it is dry.' : ''}${weeds}${added}${alone}`;
    }

    /** That tile is in a greenhouse, and whether it has power, or '' when it isn't. With a crop there that stands still because of it, why. */
    function glassText(tile) {
        const { crop } = state.tiles[tile];
        const n = R.houseOf(state, tile);
        const still = crop === null ? null : R.stillBy(state, tile);
        if (n === -1) return still ? ' It only grows in a greenhouse. Move one over it, or dig it up.' : '';
        const where = ` It is under glass, in greenhouse ${n + 1}`;
        if (still === 'lamps') return `${where}, where the lamps are never out. It only grows in the dark, so switch them off under Power.`;
        if (state.greenhouses[n].lit) return `${where}, which has power: it is always sunny and wet in there.`;
        const why = state.greenhouses[n].on ? 'which has no power now' : 'which is switched off';
        if (still) return `${where}, ${why}. It goes on when the lamps do.`;
        return `${where}, ${why}${crop === null || CROPS[crop].noWater ? '.' : ', so it has to be watered.'}`;
    }

    const IS_TOUCH = matchMedia('(hover: none) and (pointer: coarse)').matches; // as in farm.css
    const HOW_TO_WALK = IS_TOUCH ? 'the stick on the farm' : 'WASD or the arrow keys';

    const TOO_FAR = [ // one of them at random, and they all have to say that you must get closer
        "That's too far away. Walk closer!",
        'Your arms are metal, not elastic. Walk closer!',
        'Arm extension not included. Walk closer!',
        'Error 403: arm not long enough. Walk closer!',
        'You have legs. Walk closer!',
        "The crops can't hear you from here. Walk closer!",
        'Telekinesis is not installed. Walk closer!',
        "Nice try, but farming from home isn't a thing. Walk closer!",
        "You wave at the tile. It doesn't wave back. Walk closer!",
        'Unit 01 reaches out and grabs some air. Walk closer!',
        'So close! Well, not really. Walk closer!',
        'That tile is in another time zone. Walk closer!',
    ];

    /** Says that a tile is too far away, never the same way twice in a row. */
    function sayTooFar() {
        const others = TOO_FAR.filter((text) => text !== message.text);
        say(others[Math.floor(Math.random() * others.length)]);
        sounds.play('refuse');
    }

    function use(tile, withTool = tool) {
        R.advance(state, clock()); // so a golden crop is there or gone when it's asked about
        isDirty = true;
        if (isPlanning) {
            planTiles([tile], false);
            return;
        }
        if (isDrafting) { // from the keyboard: a tile that's drawn already is taken out again
            draftTiles([tile], brush === 'erase' || drawing.has(tile));
            return;
        }
        // A crow or a mole is shooed with whatever is in the hand, from anywhere: a shout carries further than the arms
        if (hasPest(tile)) {
            scene.face(tile);
            scene.work('hand');
            shoo(tile);
            render();
            return;
        }
        const isGolden = state.golden?.tile === tile;
        const isVine = vineOn(tile) !== null;
        // What's on a tile can be seen from anywhere, so a tap that only asks about it works
        const isOnlyLooking = withTool === 'hand' && !isGolden && !isVine && !handMove(tile);
        if (!scene.canReach(tile) && !isOnlyLooking) {
            sayTooFar();
            render();
            return;
        }
        if (TOO_FAR.includes(message.text)) message.until = 0;
        scene.face(tile);
        if (isVine && withTool === SPRAY && vineOn(tile).kind !== 'vine') {
            spray(tile);
        } else if (isVine && withTool === FENCE && vineOn(tile).kind !== 'vine') {
            putFence(tile);
        } else if (isVine) {
            cut(tile);
        } else if (withTool === SPRAY) {
            say(REFUSED.noRoot);
        } else if (withTool === FENCE) {
            say(REFUSED.fenceNoRoot);
        } else if (withTool === HOUSE) {
            putHouse(tile);
        } else if (isGolden && withTool !== 'shovel') {
            harvest(tile);
        } else if (withTool === 'can') {
            const result = act('w', tile);
            if (result) scene.work('can');
            result?.tiles.forEach((n) => scene.burst(n, 'water'));
        } else if (withTool === 'weeder') {
            if (act('x', tile)) {
                scene.work('weeder');
                scene.weed(tile);
            }
        } else if (withTool === 'shovel') {
            const result = act('d', tile);
            if (result) {
                scene.work('shovel');
                const kind = result.took ? PLACE_BURST[result.took] : result.wasSick ? 'sick' : 'leaf';
                (result.tiles ?? [tile]).forEach((n) => scene.burst(n, kind));
            }
            if (result?.wasSick && state.sickAt === 0) say('That was the last of it. Your farm is healthy again.');
            if (result?.took) say(`The ${placedName(result.took)} is under Build, so you can put it somewhere else.`);
        } else if (PLACED.includes(withTool)) {
            const result = act('s', CONFIG.wide.includes(withTool) ? wideSpot(tile, withTool) : tile, ...(withTool === 'sprinkler' ? [] : [withTool]));
            if (result) {
                scene.work(withTool);
                result.tiles.forEach((n) => scene.burst(n, PLACE_BURST[withTool]));
                if (R.spare(state, withTool) === 0) tool = 'hand';
            }
        } else if (withTool === 'fertiliser') {
            const result = act('f', tile, fertiliser);
            if (result) {
                scene.work('fertiliser', fertiliser);
                scene.burst(tile, result.sick ? 'sick' : 'fertiliser', fertiliser);
                if (!state.fertilisers[fertiliser]) {
                    tool = 'hand';
                    say(`That was your last ${FERTILISERS[fertiliser].name}. Buy more in the Shop.`);
                }
                if (result.sick && warnsOfSick() && !isPurged(state.tiles[tile])) say(`That fertilizer was bad! It made ${state.tiles[tile].crop === null ? 'the soil' : `your ${CROPS[state.tiles[tile].crop].name.toLowerCase()}`} sick. Dig it up with the shovel before it spreads.`);
            }
        } else {
            useHand(tile);
        }
        render();
    }

    function useHand(tile) {
        const move = handMove(tile);
        if (!move) {
            say(lacksSeed(tile) ? noSeedChosen() : describe(tile));
            return;
        }
        if (move[0] === 'h') {
            harvest(tile);
            return;
        }
        const result = act(move[0], tile, ...move.slice(1));
        if (move[0] === 'p' && !result && !R.hasSeed(state, seed)) say(outOfSeeds());
        if (!result) return;
        // Its card goes away now, but it stays the chosen one, so a drag doesn't go on with another crop
        if (move[0] === 'p' && !R.hasSeed(state, seed)) say(`That was your last ${seedCalled(seed)} seed. Choose another crop, or ${seedVerb(seed)} more in ${seedShop(seed)}.`);
        scene.work(move[0] === 't' ? 'hoe' : 'hand');
        if (move[0] === 't') scene.till(result.tiles);
        else scene.burst(tile, 'leaf');
    }

    /** The seeds the player has, as ids: the crops' first, and then the strains'. */
    const seedsInBag = () => [...Object.keys(CROPS).filter((id) => R.isUnlocked(state, id)), ...strainIds()].filter((id) => R.hasSeed(state, id));

    /** What to do on tilled soil with nothing selected. */
    const noSeedChosen = () => (seedsInBag().length ? 'Nothing selected. Press the Omni-tool and choose a seed to plant.' : 'You have no seeds to plant. Get some in the Shop. Wheat seeds are free.');

    /** What to do without seeds for the chosen crop. */
    function outOfSeeds() {
        const { price } = seedOf(seed);
        let how = `One costs ${plural(price, 'coin')} in ${seedShop(seed)}. Wheat seeds are free.`;
        if (state.coins >= price) how = price ? `${isCrop(seed) ? 'Buy' : 'Make'} some in ${seedShop(seed)}.` : 'Get some in the Shop. They are free.';
        return `You have no ${seedCalled(seed)} seeds. ${how}`;
    }

    /**
     * The top left tile a giant sprinkler or a wind turbine (id) gets when it's put down on that one: the tapped tile, or one further left or up when
     * only that has room for all of it, as by the edges of the farm.
     */
    function wideSpot(tile, id) {
        const spots = [[0, 0], [-1, 0], [0, -1], [-1, -1]].map(([cols, rows]) => R.beside(state, tile, cols, rows))
            .filter((n) => n !== -1 && !R.under(state, n, id).includes(-1));
        return spots.find((n) => R.hasRoom(state, n, id)) ?? spots[0];
    }

    /** The top left tile of the giant sprinkler, the wind turbine or the heart of the vines under the mouse, or of where the one in the hand would go. -1 when it's neither. */
    function squareAt(tile) {
        if (tile === -1 || isMarking()) return -1;
        if (vineOn(tile)) return vineOn(tile).kind === 'heart' ? vineOn(tile).root : -1;
        if (state.tiles[tile].giantSprinkler || state.tiles[tile].turbine) return R.cornerOf(state, tile);
        return CONFIG.wide.includes(tool) && !R.isTaken(state.tiles[tile]) ? wideSpot(tile, tool) : -1;
    }

    /** The tiles the tool would work on from that one: all around a sprinkler, a scarecrow's range, or the big can's three in a row. */
    function areaOf(tile) {
        if (tile === -1 || isMarking() || !scene.canReach(tile)) return [];
        const around = (range) => Array.from({ length: (2 * range + 1) ** 2 }, (_, n) => [n % (2 * range + 1) - range, Math.floor(n / (2 * range + 1)) - range]);
        if (vineOn(tile)) { // the Shears take the ones around it too
            const isWide = vineOn(tile).kind === 'vine' && R.has(state, 'shears');
            return isWide ? around(1).map(([cols, rows]) => R.beside(state, tile, cols, rows)).filter((n) => n !== -1 && vineOn(n)?.kind === 'vine') : [];
        }
        const square = squareAt(tile);
        if (square !== -1 && (state.tiles[tile].turbine || (tool === 'turbine' && !state.tiles[tile].giantSprinkler))) return []; // it does nothing for the tiles around it
        if (square !== -1) { // the 8x8 around it without the corners, as giantSprinkled() in farmRules.js
            const far = (n) => n === -3 || n === 4;
            const spots = Array.from({ length: 64 }, (_, n) => [n % 8 - 3, Math.floor(n / 8) - 3]).filter(([cols, rows]) => !far(cols) || !far(rows));
            return spots.map(([cols, rows]) => R.beside(state, square, cols, rows)).filter((n) => n !== -1);
        }
        const { sprinkler, scarecrow, panel } = state.tiles[tile];
        if (panel) return [];
        let reach = [];
        if (scarecrow || (tool === 'scarecrow' && !sprinkler)) reach = around(CONFIG.scarecrowRange);
        else if (sprinkler || tool === 'sprinkler') reach = around(1);
        else if (tool === 'can' && R.has(state, 'can')) reach = [[-1, 0], [0, 0], [1, 0]];
        return reach.map(([cols, rows]) => R.beside(state, tile, cols, rows)).filter((n) => n !== -1);
    }

    // ----- The canvas

    // pointerId => {x, y, fromX, fromY, from, moved, does, isDone, stays}. from: the tile it went down on. moved: it's not a tap any more. does: what
    // it does to every tile it's dragged over ("h", "p" or "f"), or null. isDone: it already counted. stays: it's there to work, so it doesn't move the picture
    const fingers = new Map();
    let workedAt = -Infinity; // when a finger or the mouse last worked on a tile
    let swept = null; // what the last drag over the tiles did to them, as does

    /** Whether the player is in the middle of working on the field, so a press that just misses is no wish to move the picture. */
    const isMidWork = () => performance.now() - workedAt < BUSY_MS;

    const POPUP_OF = { barn: ['barn'], silo: ['silo'], lab: ['lab'], station: ['contracts'], powerHouse: ['power'], ...Object.fromEntries(MACHINES.map((id) => [id, ['goods', id]])) }; // what a click on each building opens, the same as its button, and the tab in it
    let tapped = null; // the building the last tap was on

    /** The building at that point on the canvas that a click does something on, or null. */
    function clickableAt(x, y) {
        const building = scene.buildingAt(state, x, y);
        return building === 'home' && !canCallOwner() ? null : building;
    }

    // While the player visits another farm (see "Visiting a farm") the picture is of that one, so the camera and the walking are its scene's. So it is with the one behind the start screen
    const sceneShown = () => title?.scene ?? visit?.scene ?? scene;

    const spot = (event) => {
        const box = canvas.getBoundingClientRect();
        return [event.clientX - box.left, event.clientY - box.top];
    };

    /** What a drag that starts on that tile does to the tiles, or null when it moves the picture. */
    function dragMove(tile) {
        if (tile === -1 || !scene.canReach(tile)) return null;
        const kind = dragged(tile)?.[0];
        return R.has(state, { h: 'wheelbarrow', p: 'seedBag', f: 'seedBag' }[kind]) ? kind : null;
    }

    /** Does what that finger does to every tile from there to where it is now, so a fast drag doesn't skip any. */
    function dragFrom(fromX, fromY, finger) {
        const { x, y, does } = finger;
        const steps = Math.max(1, Math.ceil(Math.hypot(x - fromX, y - fromY) / 10));
        for (let n = 1; n <= steps; n++) {
            const tile = scene.tileAt(state, fromX + (x - fromX) * n / steps, fromY + (y - fromY) * n / steps);
            if (tile === -1 || dragged(tile)?.[0] !== does || !scene.canReach(tile)) continue;
            use(tile);
            finger.isDone = true;
            workedAt = performance.now();
            swept = does;
            tipDone({ h: 'dragHarvest', p: 'dragPlant' }[does]);
        }
    }

    /**
     * Whether a click on that tile counts already when the button goes down. Not where the tool has nothing to do or can't reach, as the
     * player may want to drag the picture from there, and not for what a drag shouldn't do by accident: digging up and building.
     */
    function worksAtOnce(tile) {
        if (hasPest(tile)) return true;
        if (!scene.canReach(tile) || tool === 'shovel' || isBuild(tool)) return false;
        return worksOn(tile);
    }

    canvas.addEventListener('mousedown', (event) => { if (event.button === 1) event.preventDefault(); }); // no scrolling by itself
    canvas.addEventListener('pointerdown', (event) => {
        const [x, y] = spot(event);
        const tile = scene.tileAt(state, x, y);
        tapped = null;
        isByKeys = false;
        isDirty = true;
        const isMouse = event.pointerType === 'mouse';
        const caught = sceneShown().grab(); // it stopped a picture that was sliding, so it's no tap on what's there
        if (isMouse && event.button === 1) { // moves the picture from anywhere, whatever the tool or the plan would do there
            canvas.setPointerCapture(event.pointerId);
            fingers.set(event.pointerId, { x, y, fromX: x, fromY: y, moved: true, does: null, isDone: false });
            return;
        }
        if (visit) { // there's nothing to do on their field, only to look at
            if (isMouse && event.button !== 0) return;
            canvas.setPointerCapture(event.pointerId);
            fingers.set(event.pointerId, { x, y, fromX: x, fromY: y, moved: false, does: null, isDone: false });
            return;
        }
        if (isMarking()) {
            if (isMouse && event.button !== 0 && event.button !== 2) return;
            canvas.setPointerCapture(event.pointerId);
            // A second finger is there to zoom, and a drag from outside the farm moves the picture
            planDrag = fingers.size === 0 && tile !== -1 ? { id: event.pointerId, from: tile, to: tile, isErasing: isMouse && event.button === 2 } : null;
            fingers.set(event.pointerId, { x, y, fromX: x, fromY: y, moved: false, does: null, isDone: false });
            if (planDrag) message.until = 0; // the line says what the drag will do
            renderNote();
            return;
        }
        if (isMouse && event.button === 2 && tile !== -1 && isShown('can')) use(tile, 'can');
        if (isMouse && event.button !== 0) return;
        canvas.setPointerCapture(event.pointerId);
        const isFirst = fingers.size === 0;
        for (const one of fingers.values()) if (!one.isDone) Object.assign(one, { does: null, stays: false }); // two fingers are there to zoom
        let does = isFirst ? dragMove(tile) : null;
        const isDone = does !== null || (isMouse && tile !== -1 && worksAtOnce(tile));
        const stays = isDone || (isFirst && tile !== -1 && isMidWork());
        if (does) swept = does;
        else if (isDone) swept = null;
        else if (stays) does = swept; // the next row, from a tile that's done already or just too far away: it goes on where there's something to do
        fingers.set(event.pointerId, { x, y, fromX: x, fromY: y, from: tile, moved: caught, does, isDone, stays });
        if (!isDone) return;
        use(tile);
        workedAt = performance.now();
    });

    canvas.addEventListener('pointermove', (event) => {
        const [x, y] = spot(event);
        isDirty = true;
        mouse = event.pointerType === 'mouse' ? [x, y] : null;
        const finger = fingers.get(event.pointerId);
        if (!finger) return;
        const { x: lastX, y: lastY } = finger;
        Object.assign(finger, { x, y });
        if (planDrag?.id !== event.pointerId && Math.hypot(x - finger.fromX, y - finger.fromY) > MOVED) finger.moved = true;

        if (finger.does) {
            dragFrom(lastX, lastY, finger);
            return;
        }
        if (planDrag?.id === event.pointerId) {
            planDrag.to = scene.nearestTile(state, x, y);
            renderNote();
            return;
        }
        if (!finger.moved || finger.stays) return;
        const other = [...fingers.values()].find((one) => one !== finger);
        if (other) {
            other.moved = true;
            const before = Math.hypot(lastX - other.x, lastY - other.y);
            const after = Math.hypot(x - other.x, y - other.y);
            if (before > 0) sceneShown().zoom(after / before, (x + other.x) / 2, (y + other.y) / 2);
            sceneShown().pan((x - lastX) / 2, (y - lastY) / 2);
        } else {
            sceneShown().pan(x - lastX, y - lastY);
        }
        renderView();
    });

    /** The last one lets go of the picture, if that's what it moved. */
    function liftFinger(event) {
        fingers.delete(event.pointerId);
        isDirty = true; // or the closed hand would stay for up to STILL_MS more
        if (!fingers.size) sceneShown().drop();
    }

    canvas.addEventListener('pointerup', (event) => {
        const finger = fingers.get(event.pointerId);
        liftFinger(event);
        if (visit) return;
        if (isMarking()) {
            if (planDrag?.id !== event.pointerId) return;
            const { isErasing } = planDrag;
            const tiles = isDrafting ? draftArea() : planArea();
            planDrag = null;
            if (isDrafting) draftTiles(tiles, isErasing || brush === 'erase');
            else planTiles(tiles, isErasing);
            return;
        }
        if (!finger || finger.isDone) return;
        const tile = scene.tileAt(state, finger.x, finger.y);
        if (finger.moved && !(finger.stays && tile === finger.from)) return; // a quick click can slide a bit on its tile
        if (tile !== -1) {
            const isWork = scene.canReach(tile) && worksOn(tile);
            use(tile);
            if (isWork) {
                workedAt = performance.now();
                swept = null;
            }
        } else tapped = clickableAt(finger.x, finger.y);
    });
    // Not already on pointerup: the click that comes after it on a touch screen would land beside the popup and close it again
    canvas.addEventListener('click', () => {
        if (tapped === 'home' && isPlaying) callOwner();
        else if (tapped && isPlaying) openPopup(...POPUP_OF[tapped]);
        tapped = null;
    });
    canvas.addEventListener('pointercancel', (event) => {
        liftFinger(event);
        if (planDrag?.id === event.pointerId) planDrag = null;
    });
    canvas.addEventListener('pointerleave', () => {
        mouse = null;
        isDirty = true;
    });
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
    canvas.addEventListener('wheel', (event) => {
        event.preventDefault();
        // Firefox counts in lines, and two fingers on a touchpad come as a wheel with Ctrl held down, in much smaller steps
        const far = -event.deltaY * (event.deltaMode === 1 ? 0.04 : event.ctrlKey ? 0.01 : 0.0015);
        sceneShown().zoom(Math.exp(Math.min(WHEEL_MOST, Math.max(-WHEEL_MOST, far))), ...spot(event), true);
        renderView();
    }, { passive: false });

    for (const [name, factor] of [['zoom-in', ZOOM_STEP], ['zoom-out', 1 / ZOOM_STEP]]) {
        find(name).addEventListener('click', () => {
            sceneShown().zoom(factor, undefined, undefined, true);
            renderView();
        });
    }

    /** Writes the text in that part of the page, when it's new. */
    function put(name, text) {
        setText(find(name), text);
    }

    function renderView() {
        isDirty = true;
        put('view', visit ? `Visiting ${CONFIG.farms[visit.n].name}` : isPlanning ? 'Drone controller' : isDrafting ? (editing === -1 ? 'Drawing a greenhouse' : `Editing greenhouse ${editedPlace() + 1}`) : 'Your farm');
    }

    // While Niels talks, Enter is his Next button, unless another button has the focus. Before the keys below, where it uses the tool
    document.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter' || !talk || talkBox.hidden || visit || event.target.closest('button, a, input, select, textarea, summary') || document.querySelector('dialog[open]')) return;
        event.preventDefault();
        event.stopPropagation();
        if (!event.repeat) nextLine();
    }, true);

    // ----- Walking: WASD and the arrow keys, the way they point on the screen, or the stick on a touch screen. Enter and Space
    // use the tool on the tile the android stands on (and on the next ones while Space is held, with the Steady Grip), + and - zoom. The keys work right away on the page, and from every
    // button on the farm, so a tool can be chosen or a popup closed without finding the way back. Only Enter presses the button that has the
    // focus: Space is always the tool, except in a popup. For someone who can't see the farm, what's on the
    // tile is said when the android stops there. In the Drone controller and while a greenhouse is drawn, the keys and the stick move the camera instead (walk() in
    // farmScene.js), as a drag marks tiles then, and they work on the tile under the cross in the middle

    const WALK_KEYS = { // by where they are on the keyboard
        KeyW: [0, -1], KeyA: [-1, 0], KeyS: [0, 1], KeyD: [1, 0],
        ArrowUp: [0, -1], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowRight: [1, 0],
    };
    const keys = find('keys');
    const held = new Set(); // the ones that are down now
    let stickWay = [0, 0]; // how far the stick is pushed, up to 1 each way
    let gripTile = null; // with the Steady Grip, while Space is down: the last tile the android stepped on, or else null

    /** The tile the keys work on: the one the android stands on, or while the player marks tiles the one in the middle of the picture. */
    const keyTile = () => isMarking() ? scene.middleTile(state) : scene.standsOn();

    function steer() {
        // Two keys for the same way (W and up) count as one
        const way = (n) => Math.sign([...held].reduce((sum, code) => sum + WALK_KEYS[code][n], 0)) + stickWay[n];
        sceneShown().steer(way(0), way(1));
        isDirty = true;
    }

    function letGo() {
        held.clear();
        gripTile = null;
        steer();
    }

    /** Whether the chosen tool can do something on that tile. When not, holding Space goes past it without a word. */
    function worksOn(tile) {
        const { crop, tilled, sick } = state.tiles[tile];
        const isTaken = R.isTaken(state.tiles[tile]);
        if (hasPest(tile)) return true; // every tool shoos it, see use()
        if (vineOn(tile)?.kind === 'vine') return true; // and cuts these
        if (tool === FENCE || tool === SPRAY || tool === HOUSE) return false; // so a walk with Space held down doesn't cost a fence, a Weedkiller or a greenhouse
        if (vineOn(tile)) return !whyShut(tile);
        if (state.golden?.tile === tile && tool !== 'shovel') return true; // every other tool harvests it
        if (tool === 'can') return tilled;
        if (tool === 'weeder') return R.hasWeeds(state, tile, clock());
        if (tool === 'shovel') return isTaken || crop !== null || sick;
        if (CONFIG.wide.includes(tool)) return R.hasRoom(state, wideSpot(tile, tool), tool);
        if (PLACED.includes(tool)) return !isTaken && crop === null && !sick;
        return dragged(tile) !== null; // the Omni-tool and the fertilizer
    }

    /** Space is held with the Steady Grip: uses the tool when the android has stepped on another tile. */
    function gripStep() {
        const tile = scene.standsOn();
        if (tile === gripTile) return;
        gripTile = tile;
        if (!worksOn(tile)) return;
        const before = tool;
        use(tile);
        tipDone('grip');
        if (tool !== before) gripTile = null; // that was the last one, and the Omni-tool shouldn't go on by itself
    }

    document.addEventListener('keydown', (event) => {
        if (!isPlaying || event.ctrlKey || event.metaKey || event.altKey || document.querySelector('dialog[open]')) return;
        const isHere = event.target === keys;
        const isOnPage = event.target === document.body;
        const isOnFarm = isHere || isOnPage || event.target.closest('[data-farm-hud]') !== null;
        if (event.key === ' ' && gripTile !== null) {
            event.preventDefault(); // still held: it doesn't scroll, or press a button that was clicked meanwhile
        } else if (WALK_KEYS[event.code] && isOnFarm) {
            event.preventDefault(); // the page stays where it is
            if (!isHere && !isOnPage) keys.focus({ preventScroll: true }); // the button that was clicked is done with
            held.add(event.code);
            isByKeys = true;
            steer();
        } else if (visit && (event.key === ' ' || event.key === 'Enter')) {
            if (event.key === ' ' && (isHere || isOnPage)) event.preventDefault(); // no tool to use there, so on a button it presses that
        } else if ((event.key === ' ' && isOnFarm) || (event.key === 'Enter' && (isHere || (isOnPage && isByKeys)))) {
            event.preventDefault();
            if (!isHere) keys.focus({ preventScroll: true }); // before Space goes up again, which is what presses a button
            if (event.repeat) return;
            isByKeys = true;
            mouse = null; // until it moves again
            const tile = keyTile();
            const before = tool;
            use(tile);
            if (event.key === ' ' && !isMarking() && R.has(state, 'grip') && tool === before) gripTile = tile; // goes on in gripStep()
        } else if (isHere && (event.key === '+' || event.key === '-')) {
            find(event.key === '+' ? 'zoom-in' : 'zoom-out').click();
        }
    });
    document.addEventListener('keyup', (event) => {
        if (event.key === ' ' && gripTile !== null) {
            event.preventDefault();
            gripTile = null;
        }
        if (!held.delete(event.code)) return;
        steer();
        if (!isPlaying || visit || held.size || mouse || document.activeElement !== keys) return;
        const tile = keyTile();
        R.advance(state, clock());
        const there = isPlanning ? describePlan(tile) || 'Nothing is planned here.' : `${drawing.has(tile) && isDrafting ? 'In your drawing. ' : ''}${describe(tile)}`;
        say(`Row ${Math.floor(tile / CONFIG.stride) + 1}, column ${tile % CONFIG.stride + 1}. ${there}`);
        render();
    });
    addEventListener('blur', letGo); // a key that goes up in another window is never heard of here
    keys.addEventListener('blur', () => {
        isByKeys = false;
        isDirty = true;
    });

    // The ring around the farm is only for someone who gets here with Tab, see .farm-view in farm.css
    let isTabbing = false; // Tab was pressed just now, and the browser is about to move the focus
    const noRing = () => keys.classList.remove('is-tabbed-to');
    document.addEventListener('keydown', (event) => {
        noRing();
        if (event.key !== 'Tab' || event.ctrlKey || event.metaKey || event.altKey) return;
        isTabbing = true;
        setTimeout(() => {
            isTabbing = false;
        });
    }, true);
    document.addEventListener('pointerdown', noRing, true);
    keys.addEventListener('focus', () => keys.classList.toggle('is-tabbed-to', isTabbing));
    keys.addEventListener('blur', noRing);

    const stick = find('stick');
    const STICK_REST = 0.15; // pushed less than this part of the way, it's still

    /** Follows the finger on the stick, or goes back to the middle without one. */
    function pushStick(event) {
        const box = stick.getBoundingClientRect();
        const full = box.width / 3; // how far the knob can go
        const [x, y] = event ? [event.clientX - box.left - box.width / 2, event.clientY - box.top - box.height / 2] : [0, 0];
        const part = Math.min(1, full / (Math.hypot(x, y) || 1));
        find('stick-knob').style.transform = `translate(${x * part}px, ${y * part}px)`;
        stickWay = Math.hypot(x, y) < full * STICK_REST ? [0, 0] : [x * part / full, y * part / full];
        steer();
    }

    let stickFinger = null; // its pointerId
    stick.addEventListener('pointerdown', (event) => {
        if (stickFinger !== null) return;
        stickFinger = event.pointerId;
        stick.setPointerCapture(event.pointerId);
        isByKeys = false;
        pushStick(event);
    });
    stick.addEventListener('pointermove', (event) => { if (event.pointerId === stickFinger) pushStick(event); });
    for (const name of ['pointerup', 'pointercancel']) {
        stick.addEventListener(name, (event) => {
            if (event.pointerId !== stickFinger) return;
            stickFinger = null;
            pushStick(null);
        });
    }
    stick.addEventListener('contextmenu', (event) => event.preventDefault()); // a long press

    // ----- The tools

    const toolButtons = [...root.querySelectorAll('[data-farm-tool]')];

    const weederButton = toolButtons.find((one) => one.dataset.farmTool === 'weeder');
    const WEEDER_TITLE = weederButton.title;

    function setTool(name) {
        if (name === 'weeder' && !R.has(state, 'weeder')) { // it's greyed out, see renderTools()
            if (R.isOpen(state, 'weeder')) openPopup('shop', 'farm', 'weeder');
            else say('There are no weeds to pull yet. When they come up, you can get a Weeder in the Shop.');
            return;
        }
        if (name === CUSTOM) { // it's drawn first
            setDrafting(true);
            return;
        }
        setPlanning(false); // it's there to be used
        setDrafting(false);
        closeRows();
        sounds.play('tool');
        tool = name;
        moving = aim = -1;
        if (name === HOUSE) message.until = 0; // what to do with it is said right away
        if (['can', 'shovel', 'weeder', 'fertiliser'].includes(name)) openTip(name);
        render();
    }

    for (const button of toolButtons) {
        if (button.dataset.farmTool !== 'hand') button.addEventListener('click', () => setTool(button.dataset.farmTool)); // the Omni-tool opens a row too, see makeRow()
    }

    document.addEventListener('keydown', (event) => {
        if (visit || event.ctrlKey || event.metaKey || event.altKey || event.target.closest('input, select, textarea') || document.querySelector('dialog[open]')) return;
        if (event.repeat && (event.key === '1' || event.key === '5')) return; // held down, see holdKey()
        const button = toolButtons.find((one) => one.getAttribute('aria-keyshortcuts') === event.key); // 5 is Build's, 6 the Drone controller's and F the fertilizer's
        const isF = event.key.toLowerCase() === 'f';
        if (isPlaying && (event.key === '5' || isF)) setPlanning(false); // also when there's none to choose. setTool() does it for the others
        if (isPlaying && isF) setDrafting(false);
        if (isPlaying && event.key === '1' && seedRow.hidden) holdKey(event.code, openSeeds); // before setTool(), which closes the row
        if (isPlaying && button && !button.hidden) setTool(button.dataset.farmTool);
        if (isPlaying && event.key === '5' && !buildButton.hidden) {
            if (buildRow.hidden) holdKey(event.code, openBuild, nextBuild);
            else nextBuild();
        }
        if (isPlaying && event.key === '6' && state.drones.length) setPlanning(!isPlanning);
        if (isPlaying && isF) nextFertiliser();
    });

    // Held down, 1 and 5 open the same row as a click on their button, and it stays open when the key goes up. 5 doesn't
    // take the next thing to build until then, as what's in the hand shouldn't change when it's the row that's wanted
    let heldKey = null; // the one that's down and hasn't opened its row yet: {code, timer, onTap}

    /** open: the row's, from makeRow(). onTap(): what the key does when it goes up before the row opens. */
    function holdKey(code, open, onTap = () => {}) {
        const timer = setTimeout(() => {
            heldKey = null;
            if (!isPlaying || visit || document.querySelector('dialog[open]')) return;
            setDrafting(false); // the tools aren't there while a greenhouse is drawn
            closeRows();
            open(true);
        }, KEY_HOLD_MS);
        heldKey = { code, timer, onTap };
    }

    /** The key is done with before its row opened. isTap: it still does what a short press does. */
    function endHold(isTap) {
        if (!heldKey) return;
        const { timer, onTap } = heldKey;
        clearTimeout(timer);
        heldKey = null;
        if (isTap && isPlaying && !visit && !document.querySelector('dialog[open]')) onTap();
    }

    document.addEventListener('keyup', (event) => {
        if (event.code === heldKey?.code) endHold(true);
    });
    // Something else is pressed before it goes up: it was a short press, and comes first
    document.addEventListener('keydown', (event) => {
        if (event.code !== heldKey?.code) endHold(true);
    }, true);
    document.addEventListener('pointerdown', () => endHold(true), true);
    addEventListener('blur', () => endHold(false)); // it's never heard of when it goes up in another window

    /** Someone new only has the Omni-tool, and gets the others from Niels one at a time. */
    function renderTools() {
        const has = { can: isShown('can'), shovel: isShown('shovel'), weeder: R.has(state, 'weeder') > 0 };
        for (const button of toolButtons) button.hidden = has[button.dataset.farmTool] === false;
        buildButton.hidden = !isShown('build') && buildsLeft().length === 0;
        // Without a Weeder, its place is kept as soon as there's a tool after it, so no number is skipped and no tool changes its key
        weederButton.hidden = !has.weeder && buildButton.hidden && !state.drones.length;
        weederButton.classList.toggle('is-locked', !has.weeder);
        weederButton.title = has.weeder ? WEEDER_TITLE : 'You don\'t have a Weeder yet (4)';
        if (has[tool] === false) tool = 'hand'; // the game was reset
        for (const button of toolButtons) button.setAttribute('aria-pressed', String(button.dataset.farmTool === tool));
        renderHand();
        renderBuild();
    }

    // What there's more than one of is only shown while choosing: the seeds and the fertilizer, and what can be built. The
    // The Omni-tool and Build say which is in use, and open the row with all of them over the tools. Choosing one closes it again, and
    // so does anything else that's pressed

    // The things in those rows, and in the drone plan's, are squares like the tools (makePick()), with a line over the row that says the rest about one of them: the
    // one that's pointed at, or that has the focus, or else the chosen one. On a touch screen it's the one under the finger, until it's let go

    const pickTips = new WeakMap(); // what the line says about each square: [text, class or ''] for each part, see writePick()

    /** A square to choose: its picture, how many there are in the corner, and its name. writePick() fills it in. */
    function makePick(picture, onClick) {
        return makeButton('farm-pick', picture, ['farm-pick-hot', 'farm-pick-count', 'farm-pick-name'], onClick);
    }

    /** count: a short number for the corner, or ''. says: what the line over the row says after the name, as [text, class or ''] for each part. isHot: the hot crop. */
    function writePick(button, { name, count = '', says, isOn, isHot = false }) {
        button.setAttribute('aria-pressed', String(isOn));
        button.setAttribute('aria-label', sayCoins([name, ...says.map(([text]) => text)].join(', ')));
        write(button, { 'farm-pick-hot': isHot ? '×2' : '', 'farm-pick-count': count, 'farm-pick-name': name });
        pickTips.set(button, [[name, 'farm-picks-name'], ...says]);
    }

    /**
     * Puts a round button in each end of a row that scrolls, for while there's more that way, and lets a mouse's wheel scroll it.
     * Gives back [the two buttons, a function that shows the ones there's a use for].
     */
    function makeEnds(row, scroll) {
        const ends = [-1, 1].map((way) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = `farm-picks-more${way < 0 ? ' is-back' : ''}`;
            button.tabIndex = -1; // with the keys, the row scrolls along by itself
            button.setAttribute('aria-hidden', 'true');
            button.innerHTML = '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>';
            button.addEventListener('click', () => scroll.scrollBy({ left: way * scroll.clientWidth * 0.75, behavior: isStill() ? 'auto' : 'smooth' }));
            return button;
        });
        row.append(...ends);
        scroll.addEventListener('wheel', (event) => { // a mouse's wheel only goes up and down
            if (event.ctrlKey || Math.abs(event.deltaY) <= Math.abs(event.deltaX) || scroll.scrollWidth <= scroll.clientWidth) return;
            event.preventDefault();
            scroll.scrollLeft += event.deltaY * (event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 30 : 1);
        }, { passive: false });
        return [ends, () => {
            const most = scroll.scrollWidth - scroll.clientWidth;
            const hasMore = [scroll.scrollLeft > 2, scroll.scrollLeft < most - 2];
            ends.forEach((button, n) => { button.hidden = !hasMore[n]; });
            scroll.classList.toggle('has-back', hasMore[0]);
            scroll.classList.toggle('has-more', hasMore[1]);
        }];
    }

    /** Makes a row of cards work, on another farm: only the buttons in its ends. */
    function makeBelt(belt) {
        const [, updateEnds] = makeEnds(belt.parentElement, belt);
        belt.addEventListener('scroll', updateEnds, { passive: true });
        const watch = new ResizeObserver(updateEnds);
        for (const element of [belt, ...belt.children]) watch.observe(element); // also when there are more cards, or longer words on them
    }

    /**
     * Makes a row of squares work: the line over it, and a round button in each end that's there while there's more that way.
     * Gives back update(), for when what's in it has changed, and roll(from), which rolls the squares out from the middle of that button.
     */
    function makePicks(row) {
        const ROLL_MS = 320;
        const scroll = row.querySelector('[data-farm-picks-scroll]');
        const tip = document.createElement('p');
        tip.className = 'farm-picks-tip';
        tip.setAttribute('aria-hidden', 'true'); // each square's own name says the same
        row.append(tip);
        const [ends, updateEnds] = makeEnds(row, scroll);
        let pointed = null;
        let told = null; // the square the line is about
        let glide = null; // the line on its way to another one

        const chosen = () => scroll.querySelector('.farm-pick[aria-pressed="true"]');

        function update() {
            if (scroll.clientWidth === 0) return; // it isn't open
            updateEnds();

            const focused = scroll.contains(document.activeElement) && document.activeElement.matches('.farm-pick') ? document.activeElement : null;
            const about = (pointed?.isConnected ? pointed : null) ?? focused ?? chosen();
            const [box, square] = [row, about ?? row].map((element) => element.getBoundingClientRect());
            const middle = square.left + square.width / 2 - box.left;
            const isNext = about !== told && told !== null && !tip.hidden && !isStill() && hbHubEffects.level !== 'maxPerformance';
            const from = isNext ? tip.getBoundingClientRect().left + parseFloat(tip.style.getPropertyValue('--at')) - box.left : 0; // it can still be on its way
            told = about;
            tip.hidden = !about || middle < 0 || middle > box.width; // the chosen one can be scrolled out of sight
            if (tip.hidden) return;
            const parts = pickTips.get(about);
            const said = JSON.stringify(parts);
            if (tip.dataset.said !== said) {
                tip.dataset.said = said;
                tip.replaceChildren(...parts.flatMap(([text, className], n) => {
                    const span = document.createElement('span');
                    span.className = className;
                    setText(span, text);
                    return n ? [', ', span] : [span];
                }));
            }
            const left = Math.max(0, Math.min(box.width - tip.offsetWidth, middle - tip.offsetWidth / 2));
            tip.style.left = `${left}px`;
            const at = Math.max(14, Math.min(tip.offsetWidth - 14, middle - left));
            tip.style.setProperty('--at', `${at}px`);
            if (isNext) { // it glides over there
                glide?.cancel();
                glide = tip.animate([{ translate: `${from - left - at}px` }, { translate: '0px' }], { duration: 160, easing: 'cubic-bezier(0.3, 0.7, 0.2, 1)' });
            }
        }

        function roll(from) {
            pointed = null; // the mouse may have been on one when the row closed
            told = null;
            const start = from.getBoundingClientRect();
            const about = chosen();
            if (about) { // in the middle, when there's more than fits
                const [view, square] = [scroll.getBoundingClientRect(), about.getBoundingClientRect()];
                scroll.scrollLeft += square.left + square.width / 2 - view.left - view.width / 2;
            }
            update();
            if (isStill() || hbHubEffects.level === 'maxPerformance') return;
            const view = scroll.getBoundingClientRect();
            for (const button of scroll.querySelectorAll('.farm-pick')) {
                const square = button.getBoundingClientRect();
                if (square.right < view.left || square.left > view.right) continue;
                const away = start.left + start.width / 2 - square.left - square.width / 2;
                button.animate([
                    { transform: `translate(${away}px, 60px) scale(0.6)`, opacity: 0 },
                    { transform: `translate(${away}px, 0)`, opacity: 1, offset: 0.3 },
                    { transform: 'none', opacity: 1 },
                ], { duration: ROLL_MS, easing: 'cubic-bezier(0.3, 0.7, 0.2, 1)' });
            }
            for (const element of [tip, ...ends]) element.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 140, delay: ROLL_MS - 80, fill: 'backwards' });
        }

        const point = (button) => {
            if (button === pointed) return;
            pointed = button;
            update();
        };
        scroll.addEventListener('pointerover', (event) => point(event.target.closest('.farm-pick')));
        scroll.addEventListener('pointerleave', () => point(null));
        scroll.addEventListener('focusin', update);
        scroll.addEventListener('scroll', update, { passive: true });
        new ResizeObserver(update).observe(scroll);
        return { update, roll };
    }

    /** Makes the button open and close the row, after onPress() if there's one. picks: the row's makePicks(). Gives back open(isOpen), which does the same. */
    function makeRow(row, button, picks, onPress = () => {}) {
        const open = (isOpen) => {
            if (row.hidden !== isOpen) return;
            const hadFocus = row.contains(document.activeElement);
            row.hidden = !isOpen;
            button.setAttribute('aria-expanded', String(isOpen));
            if (isOpen) {
                picks.roll(button);
                (row.querySelector('[aria-pressed="true"]') ?? row.querySelector('.farm-pick'))?.focus({ preventScroll: true });
            }
            else if (hadFocus) button.focus({ preventScroll: true }); // the square that was pressed is gone
        };
        button.addEventListener('click', () => {
            const isOpening = row.hidden; // before onPress(), as setTool() closes it
            onPress();
            open(isOpening);
        });
        const isChoosing = (element) => row.contains(element) || button.contains(element);
        document.addEventListener('pointerdown', (event) => {
            if (!isChoosing(event.target)) open(false);
        });
        row.addEventListener('focusout', (event) => {
            if (event.relatedTarget && !isChoosing(event.relatedTarget)) open(false); // tabbed or walked away from it
        });
        document.addEventListener('keydown', (event) => {
            if (event.key === 'Escape' && !document.querySelector('dialog[open]')) open(false);
        });
        return open;
    }

    const seedRow = find('seed-row');
    const handButton = toolButtons.find((button) => button.dataset.farmTool === 'hand');
    const buildRow = find('build-row');
    const buildButton = find('build-open');
    const seedPicks = makePicks(seedRow);
    const buildPicks = makePicks(buildRow);
    const openSeeds = makeRow(seedRow, handButton, seedPicks, () => setTool('hand'));
    const openBuild = makeRow(buildRow, buildButton, buildPicks);

    function closeRows() {
        openSeeds(false);
        openBuild(false);
    }

    /** Makes the button show that icon from icons.svg. */
    function setPicture(button, name) {
        const picture = `${root.dataset.icons}#${name}`;
        const use = button.querySelector('use');
        if (use.getAttribute('href') !== picture) use.setAttribute('href', picture);
    }

    /** The Omni-tool's button: what it plants now, or the fertilizer when that's what it puts on, and how many there are left. */
    function renderHand() {
        const isFed = tool === 'fertiliser';
        setPicture(handButton, isFed ? fertiliser : 'hand');
        const count = (isFed ? state.fertilisers[fertiliser] : state.seeds[seed]) ?? 0;
        const isNothing = !isFed && seed === null;
        put('held', isFed ? FERTILISERS[fertiliser].name : isNothing ? 'No seed' : seedName(seed));
        put('held-count', isNothing ? '' : `(${number(count)})`); // on its own, as only a long name is cut off
        handButton.classList.toggle('is-used', isFed); // no tool is, then
    }

    // The Build tool: the sprinklers and the scarecrows (PLACED) bought in the Shop and not put down, as squares that choose
    // which one to put down (5 on the keyboard goes through them, and held down it opens the row). While there are vines it has the fence too, with what one costs,
    // and the Weedkiller from the pantry, which both go on a root. From chapter 10 it has the next greenhouse, and one to draw

    const buildsLeft = () => [...PLACED.filter((id) => R.spare(state, id) > 0), ...(canFence() ? [FENCE] : []), ...(canSpray() ? [SPRAY] : []), ...(canBuildHouse() ? [HOUSE] : []), ...(canDraft() ? [CUSTOM] : [])];
    const isPaidFor = (id) => id === FENCE || id === HOUSE || id === CUSTOM; // when it's put down, so there are none left to count
    const isBuild = (id) => id === FENCE || id === SPRAY || id === HOUSE || PLACED.includes(id);
    const buildCount = (id) => (isPaidFor(id) ? 0 : id === SPRAY ? state.goods[SPRAY] : R.spare(state, id));
    const BUILD_LABELS = { giantSprinkler: 'Giant', panel: 'Panel', turbine: 'Turbine' }; // on the button, when the whole name is too long for it

    /** {name, text, icon} of something to build. */
    const aboutBuild = (id) => (id === FENCE || id === CUSTOM ? TREE[id] : id === SPRAY ? { name: GOODS[id].name, text: 'Tap a root or the heart with it, and it opens again sooner after a hit', icon: id } : { ...SHOP[id], icon: id });

    /** Takes the first one, or the one after when there's already one in the hand. With none, it says where to get them, as the row does. */
    function nextBuild() {
        const left = buildsLeft();
        if (left.length) {
            setTool(left[(left.indexOf(isDrafting ? CUSTOM : tool) + 1) % left.length]);
        } else {
            say(find('build-empty').textContent);
            render();
        }
    }

    /** Its button, with what's in the hand (BUILD_LABELS) or how many there are to put down in all, and the squares in its row. */
    function renderBuild() {
        if ((tool === FENCE && !canFence()) || (tool === SPRAY && !canSpray())) tool = 'hand'; // the vines are gone
        if (tool === HOUSE && moving === -1 && !canBuildHouse()) tool = 'hand'; // that was the last one
        const left = buildsLeft();
        const isBuilding = isBuild(tool);
        setPicture(buildButton, isBuilding ? aboutBuild(tool).icon : 'build');
        const count = (isBuilding ? [tool] : left).reduce((sum, id) => sum + buildCount(id), 0);
        put('building', `${isBuilding ? BUILD_LABELS[tool] ?? aboutBuild(tool).name : 'Build'}${count ? ` (${number(count)})` : ''}`);
        buildButton.classList.toggle('is-used', isBuilding);
        find('build-empty').hidden = left.length > 0;
        find('builds').hidden = left.length === 0;
        const buildPrice = (id) => {
            if (id === FENCE) return payFor() === 'fibre' ? `${number(CONFIG.vineFenceFibre)} fiber` : inCoins(CONFIG.vineFenceCost);
            if (id === HOUSE) return inCoins(R.cost(state, HOUSE));
            return id === CUSTOM ? `From ${inCoins(R.customCost([[[0, 1]]]))}` : `${number(buildCount(id))} left`;
        };
        fillList(find('builds'), left, (id) => makePick(icon(aboutBuild(id).icon), () => setTool(id)), (button, id) => {
            button.dataset.farmHint = `build-${id}`;
            const { name, text } = aboutBuild(id);
            writePick(button, { name, count: isPaidFor(id) ? '' : number(buildCount(id)), says: [[buildPrice(id).replace(/^From/, 'from'), ''], [inLine(text), '']], isOn: tool === id });
        });
        buildPicks.update();
    }

    // ----- Lists of buttons: the seeds, the fertilizer, the silo and the Shop. The buttons stay the same ones while the list changes, so
    // a click is never lost because the button was swapped under it

    // The coins, over the farm and in the popups. They count up or down to what the player has, so a sale or a purchase can be
    // seen, and are green for a moment when some came in. When coins came in and were spent at once, as when the Auto Trader sells crops and
    // buys seeds, they go up by all that came in first, and then down. Only what's shown: everything else goes by state.coins
    const COUNT_MS = 600;
    const GREEN_MS = 1200; // also how long it waits before it goes down again
    const counting = { from: 0, to: 0, since: 0, shown: null, coins: null, earned: 0 }; // coins and earned: the state's the last time. null before the first

    /** Goes on counting, every frame. time: the frame's. */
    function countCoins(time, still) {
        const { coins: has, earned } = state;
        const isFirst = counting.coins === null; // shown right away
        const count = (to, isUp) => {
            Object.assign(counting, { from: counting.shown ?? to, to: still ? has : to, since: time, coins: has, earned });
            find('coins').parentElement.classList.toggle('is-up', isUp);
        };
        if (isFirst) count(has, false);
        else if (counting.coins !== has || counting.earned !== earned) {
            const got = Math.max(0, earned - counting.earned);
            count(Math.max(has, counting.coins + got), got > 0 || has > counting.coins); // some coins don't count as earned, such as a drone's that was sold
        } else if (time - counting.since >= GREEN_MS) {
            if (counting.to !== has) count(has, false);
            else find('coins').parentElement.classList.remove('is-up');
        }
        const part = still ? 1 : Math.min(1, Math.max(0, time - counting.since) / COUNT_MS);
        const coins = Math.round(counting.from + (counting.to - counting.from) * (1 - (1 - part) ** 3)); // slower at the end
        if (coins === counting.shown) return;
        counting.shown = coins;
        for (const name of ['', 'shop-', 'lab-', 'progress-', 'silo-', 'market-', 'goods-', 'contracts-', 'power-', 'android-', 'buyout-', 'drones-']) {
            put(`${name}coins`, number(coins));
            put(`${name}coins-unit`, coins === 1 ? 'coin' : 'coins');
        }
    }

    /** A sentence as the end of a line: "Keeps the..." as "keeps the...". */
    const inLine = (text) => text.charAt(0).toLowerCase() + text.slice(1);

    /** Makes the list have one button for each key, in that order. make(key) makes one, update(button, key) fills it in. */
    function fillList(list, keys, make, update) {
        const items = new Map([...list.children].map((item) => [item.dataset.key, item]));
        keys.forEach((key, n) => {
            let item = items.get(key);
            if (!item) {
                item = document.createElement('li');
                item.dataset.key = key;
                item.append(make(key));
            }
            items.delete(key);
            if (list.children[n] !== item) list.insertBefore(item, list.children[n] ?? null);
            update(item.firstElementChild, key);
        });
        for (const item of items.values()) item.remove();
    }

    /** One of the drawn icons in icons.svg. Only decoration: the text next to it says what it is. */
    function icon(name) {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('class', 'farm-icon');
        svg.setAttribute('aria-hidden', 'true');
        const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
        use.setAttribute('href', `${root.dataset.icons}#${name}`);
        svg.append(use);
        return svg;
    }

    /** A crop's icon, named as the crop. */
    const cropIcon = (id) => icon(id);

    /** A seed's icon: its crop's, and for a strain with the DNA Lab's mark in the corner. */
    function seedIcon(id) {
        const svg = cropIcon(seedOf(id).crop);
        if (!isCrop(id)) svg.append(icon('dna').firstChild);
        return svg;
    }

    /** A <button> with a picture and a <span> for each of the classes, which write() fills in. */
    function makeButton(className, picture, parts, onClick) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = className;
        button.append(picture);
        for (const part of parts) {
            const span = document.createElement('span');
            span.className = part;
            button.append(span);
        }
        button.addEventListener('click', onClick);
        return button;
    }

    /** Fills in the <span>s of a button or a row: {class: text}. A part with no text is hidden. */
    function write(button, texts) {
        for (const span of button.querySelectorAll('span')) {
            if (span.closest('.farm-price')) continue; // what showCoins() made
            const text = texts[span.className] ?? '';
            setText(span, text);
            span.hidden = text === '';
        }
    }

    /** What it costs: the coin icon and the number, or "Free". */
    const priceTag = (price) => (price ? inCoins(price) : 'Free');

    /**
     * Writes words with prices in them: each COIN and its number become the icon and the number, and "coins" for screen readers. Every price on a
     * button, a tag or a list is written like this. Only whole sentences (say(), toasts, what Niels says) have the word. put(), putIn() and write() do it by themselves.
     */
    function showCoins(part, words) {
        if ((part.dataset.shows ?? '') === words) return;
        part.dataset.shows = words;
        part.replaceChildren(...words.split(new RegExp(`(${COIN}\\d(?:[\\d.,]*\\d)?)`, 'u')).filter(Boolean).map((piece) => {
            if (!piece.startsWith(COIN)) return piece;
            const amount = piece.slice(COIN.length);
            const price = make('span', '', 'farm-price');
            price.append(icon('coin'), amount, make('span', amount === '1' ? ' coin' : ' coins', 'games-visually-hidden'));
            return price;
        }));
    }

    /** The same, and with no words the part is hidden. */
    function writeCoins(part, words) {
        part.hidden = words === '';
        showCoins(part, words);
    }

    /** The same text where there can't be an icon, such as in an aria-label: "14 coins". */
    const sayCoins = (words) => words.replace(new RegExp(`${COIN}(\\d(?:[\\d.,]*\\d)?)`, 'gu'), (_, amount) => `${amount} coin${amount === '1' ? '' : 's'}`);

    /** Writes a text in that part, if it isn't there already. It can have prices in it (coins()). */
    function setText(part, text) {
        if (text.includes(COIN) || part.dataset.shows !== undefined) showCoins(part, text);
        else if (part.textContent !== text) part.textContent = text;
    }

    /** What one of that crop sells for now, in thousandths of its usual price, with everything that counts. */
    const priceNow = (id, now) => R.marketPrice(state, id) * R.priceBonus(state, id, now) / 1000;

    /** 'rising', 'falling' or 'steady': how the market's best price has moved since right before its last round. */
    function wayOf(id) {
        const moved = R.marketPrice(state, id) - state.pricesBefore[id];
        if (Math.abs(moved) < STEADY) return 'steady';
        return moved > 0 ? 'rising' : 'falling';
    }

    /** "120%, rising": what it sells for now, and which way that goes. */
    function priceText(id, now) {
        return `${Math.round(priceNow(id, now) / 10)}%, ${wayOf(id)}`;
    }

    /** What one of the crop sells for at that price (in thousandths of the usual one), in coins: 9.6 or 14. */
    function coinsAt(id, price) {
        const coins = CROPS[id].sells * price / 1000;
        return coins < 10 ? Math.round(coins * 10) / 10 : Math.round(coins);
    }

    /**
     * What one of it sells for now, in coins: "9.6" or "14". Only small numbers have a decimal, so it fits on the seeds.
     * price: in thousandths, when it's not the best one.
     */
    function coinsForOne(id, now, price = priceNow(id, now)) {
        return number(coinsAt(id, price));
    }

    /** What one harvest of it sells for now: the same, or "2-4 × 9.6" when a harvest gives more than one. coin: COIN, for writeCoins(). */
    function sellsFor(id, now, coin = '') {
        const { count } = CROPS[id];
        return `${count[1] > 1 ? `${count.join('-')} × ` : ''}${coin}${coinsForOne(id, now)}`;
    }

    /**
     * What's special about a crop, for its marks in the Shop (makeMarks()) and for seedText(): [{icon, says, count}]. It's read from
     * what the crop has in CROPS, so a new crop gets its marks by itself. says: a few words. count: the number on the mark on the shelf, if any.
     */
    function traitsOf(crop) {
        const { count, times, noWater, night, giant, glass, fibre, spreads } = CROPS[crop];
        return [
            times && { icon: 'markAgain', says: `regrow (${times + 1} times)`, count: times + 1 },
            count[1] > 1 && { icon: 'markMany', says: `${count.join('-')} per harvest` },
            noWater && !glass && { icon: 'markDry', says: 'needs no water' }, // a greenhouse waters what grows in it anyway
            night && { icon: 'markNight', says: 'night crop' },
            giant && { icon: 'markGiant', says: 'grows giant (3×3)' },
            glass && { icon: 'markGlass', says: 'greenhouse crop' },
            fibre && { icon: 'markFibre', says: 'leaves vine fiber' },
            spreads && { icon: 'markSpreads', says: 'spreads if left ripe' },
        ].filter(Boolean);
    }

    /** Everything about a crop in one line, for when its seed is chosen. */
    function seedText(id) {
        const { crop, genes, price } = seedOf(id);
        const { noWater, glass } = CROPS[crop];
        const grow = growTime(id);
        if (genes) {
            return `${seedName(id)}: ${plural(price, 'coin')} a seed, ${ripeText(id)}, and ${R.strainRisk(genes)}% of the seeds fail. Modified: ${genesText(genes)}.${glass ? ' It only grows in a greenhouse with power.' : ''}`;
        }
        return [
            `${seedName(id)}: ${price ? `${plural(price, 'coin')} a seed` : 'free seeds'}, ${ripeText(id)}${noWater ? '' : ' (slower when it is dry)'}`,
            `sells for ${sellsFor(crop, clock())} coins right now`,
            ...traitsOf(crop).filter(({ icon: mark }) => mark !== 'markMany').map(({ says }) => says), // how many a harvest gives is in what it sells for
            grow >= LONG_MS ? 'good to plant before you leave' : '',
        ].filter(Boolean).join(', ') + '.';
    }

    const NOTHING = 'Nothing selected';
    const NO_SEED = 'none'; // its square's key in the row

    /** Chooses what the Omni-tool plants. id: null for nothing. */
    function chooseSeed(id) {
        seed = id;
        say(id === null ? `${NOTHING}: the Omni-tool still tills and harvests, but it doesn't plant.` : seedText(id));
        setTool('hand');
    }

    /** Nothing, and the crops and the strains there are seeds for. The others, and what opens next, are in the Shop and the DNA Lab. */
    function renderSeeds() {
        const now = clock();
        const hot = R.hotCrop(now, state);
        const inBag = seedsInBag();
        find('seeds-empty').hidden = inBag.length > 0;
        find('seeds').hidden = inBag.length === 0 && seed === null; // with a seed that has run out in the hand, it can still be put away
        fillList(find('seeds'), [NO_SEED, ...inBag], (id) => makePick(id === NO_SEED ? icon('hand') : seedIcon(id), () => chooseSeed(id === NO_SEED ? null : id)), (button, id) => {
            if (id === NO_SEED) {
                writePick(button, { name: NOTHING, says: [['only tills and harvests', '']], isOn: tool !== 'fertiliser' && seed === null });
                return;
            }
            button.dataset.farmHint = `seed-${id}`;
            const { crop } = seedOf(id);
            writePick(button, {
                name: seedName(id),
                count: number(state.seeds[id]),
                says: [
                    ...(hot === crop ? [['hot ×2', 'farm-picks-hot']] : []),
                    [plural(state.seeds[id], 'seed'), ''],
                    [`ripe in ${duration(growTime(id))}${CROPS[crop].night ? ' of night' : ''}`, ''],
                    [`sells for ${sellsFor(crop, now, COIN)} at ${priceText(crop, now)}`, `is-${wayOf(crop)}`],
                ],
                isOn: tool !== 'fertiliser' && seed === id,
                isHot: hot === crop,
            });
        });
        seedPicks.update();
    }

    // The fertilizer the player has, as squares that choose it like a tool (F on the keyboard goes through them)

    const handFertilisers = Object.keys(FERTILISERS).filter((id) => id !== CONFIG.purge); // Purge Powder is only for the drones
    const fertilisersLeft = () => handFertilisers.filter((id) => state.fertilisers[id] > 0);

    function chooseFertiliser(id) {
        fertiliser = id;
        say(`${FERTILISERS[id].name}: ${FERTILISERS[id].text.toLowerCase()}.`);
        setTool('fertiliser');
    }

    /** Takes the first one, or the one after when there's already one in the hand. */
    function nextFertiliser() {
        const left = fertilisersLeft();
        if (left.length) chooseFertiliser(left[tool === 'fertiliser' ? (left.indexOf(fertiliser) + 1) % left.length : 0]);
    }

    function renderFertilisers() {
        const left = fertilisersLeft();
        find('fertilisers').hidden = left.length === 0;
        fillList(find('fertilisers'), left, (id) => makePick(icon(id), () => chooseFertiliser(id)), (button, id) => {
            const { name, text } = FERTILISERS[id];
            const count = number(state.fertilisers[id]);
            writePick(button, { name, count, says: [[`${count} left`, ''], [inLine(text), '']], isOn: tool === 'fertiliser' && fertiliser === id });
        });
        seedPicks.update();
    }

    // ----- The Shop: one popup with a tab for the seeds, the fertilizer, the farm (land, sprinklers and scarecrows) and the drones (data-farm-shop-tab).
    // What's on sale stands on shelves, each with its price tag, and how many they have under its name (makeWare()). The one that's pressed is on the counter under them (shopPicks), with what it does and
    // a button for each of PACKS, or one button when the next one costs more. With the Auto Trader, the seeds and the fertilizer have a field there too (addKeep()).
    // What it sells is unlocked under Progress, and the next one to unlock is there too. Only the tab that's open is written, and only while the popup is. The
    // tips and Progress open it with what they're about on the counter (openPopup()). In Free play there's no Progress, and what's bought there is under Farm instead

    /**
     * The tabs of a popup: data-farm-<popup>-tab on each and data-farm-<popup>-tabs around them. onShow(name) is called when one
     * is opened. Gives back the function that opens one.
     */
    function makeTabs(popup, onShow) {
        const tabs = [...root.querySelectorAll(`[data-farm-${popup}-tab]`)];
        const nameOf = (tab) => tab.getAttribute(`data-farm-${popup}-tab`);
        const show = (name) => {
            for (const tab of tabs) {
                const isOn = nameOf(tab) === name;
                tab.setAttribute('aria-selected', String(isOn));
                tab.tabIndex = isOn ? 0 : -1; // the arrow keys go to the others
                document.getElementById(tab.getAttribute('aria-controls')).hidden = !isOn;
            }
            find(`${popup}-scroll`).scrollTop = 0;
            onShow(name);
        };
        for (const tab of tabs) tab.addEventListener('click', () => show(nameOf(tab)));
        find(`${popup}-tabs`).addEventListener('keydown', (event) => {
            const there = tabs.filter((tab) => !tab.hidden);
            const now = there.findIndex((tab) => tab.getAttribute('aria-selected') === 'true');
            const last = there.length - 1;
            const next = { ArrowRight: now === last ? 0 : now + 1, ArrowLeft: now === 0 ? last : now - 1, Home: 0, End: last }[event.key];
            if (next === undefined) return;
            event.preventDefault();
            show(nameOf(there[next]));
            there[next].focus();
        });
        return show;
    }

    let shopTab = 'seeds';
    const shopPicks = {}; // tab => the id of what's on the counter there. Without one it's the seed in the hand, or the first on the shelf
    const shopPopup = find('shop-tabs').closest('dialog');
    const showShopTab = makeTabs('shop', (name) => {
        shopTab = name;
        shopPopup.dataset.wall = name; // each has its own colour
        if (isPlaying) renderShop();
    });

    function buySeeds(id, count) {
        if (act('g', id, count)) {
            const isFirst = seed === null && state.sown === 0; // someone new learns to choose a seed (firstStep())
            if (!isFirst) seed = id; // what was just bought is what's planted next
            say(`You got ${plural(count, `${seedCalled(id)} seed`)}.${isFirst ? ` Press the Omni-tool to choose ${count === 1 ? 'it' : 'them'}.` : ''}`);
        }
        render();
    }

    const canPurge = () => state.drones.some(({ kind }) => DRONES[kind].jobs.includes('k')); // whether there's a drone for the Purge Powder

    function buyFertiliser(id, count) {
        if (id === CONFIG.purge) {
            if (act('c', id, count)) {
                tipDone('purgePowder');
                say(`You got ${number(count)} ${FERTILISERS[id].name}. ${canPurge() ? 'Your Fertilizer Drones use it' : 'You need a Fertilizer Drone to use it'} when a tile gets sick.`);
            }
        } else if (act('c', id, count)) {
            fertiliser = id; // and it's in the hand, ready to use
            say(`You got ${number(count)} ${FERTILISERS[id].name}.`);
            setTool('fertiliser');
        }
        render();
    }

    /** A button that buys. What it says is written by writeBuy(). */
    function makeBuy(count, onBuy) {
        const button = make('button', '', 'farm-buy');
        button.type = 'button';
        button.dataset.count = count;
        button.append(make('span', '', 'farm-buy-count'), make('span', '', 'farm-buy-price'));
        button.addEventListener('click', () => onBuy(count));
        return button;
    }

    /** label: what's on the button over the price. called: what's bought, for screen readers. verb: "Make" for what isn't bought. */
    function writeBuy(button, label, called, price, verb = 'Buy') {
        const cost = price ? plural(price, 'coin') : 'Free';
        button.dataset.price = price;
        button.setAttribute('aria-label', `${verb} ${called} for ${cost.toLowerCase()}`);
        writeCoins(button.querySelector('.farm-buy-count'), label);
        writeCoins(button.querySelector('.farm-buy-price'), priceTag(price));
    }

    /** One thing on sale. counts: how many each button buys. */
    function makeShopItem(picture, onBuy, counts = [1]) {
        const item = make('div', '', 'farm-item');
        const stand = make('div', '', 'farm-item-picture');
        stand.append(picture);
        const about = make('div', '', 'farm-item-about');
        about.append(...['farm-item-name', 'farm-item-own', 'farm-item-more', 'farm-item-text'].map((part) => make('span', '', part)));
        const buttons = make('div', '', 'farm-item-buy');
        buttons.append(...counts.map((count) => makeBuy(count, onBuy)));
        item.append(stand, about, buttons);
        return item;
    }

    /**
     * Fills one in. own: how many there are, in words, as on the shelf. ownMore: what else there is to say about them. price: of one, or null when there are no more. called(count): what that
     * many are called, for screen readers. inBarn: it's kept in the barn, so a button that buys more than there's room for can't
     * be pressed. A thing that isn't open yet only says what it is and what opens it (opens, see howToOpen()).
     */
    function writeShopItem(item, {
        name, own, ownMore = '', text, price, called, isOpen = true, inBarn = false, opens = '',
    }) {
        item.classList.toggle('is-locked', !isOpen);
        item.querySelector('.farm-item-buy').hidden = !isOpen || price === null;
        item.classList.toggle('is-none', own === youHave(0));
        const buttons = item.querySelectorAll('.farm-buy');
        const room = R.barnRoom(state);
        for (const button of price === null ? [] : buttons) {
            const count = Number(button.dataset.count);
            writeBuy(button, buttons.length > 1 ? `Buy ${count}` : 'Buy for', called(count), price * count);
            button.disabled = state.coins < price * count || (inBarn && room < count);
        }
        for (const [part, words] of [['name', name], ['own', isOpen ? own : ''], ['more', isOpen ? ownMore : ''], ['text', isOpen ? text : opens]]) {
            writeCoins(item.querySelector(`.farm-item-${part}`), words);
        }
    }

    /** What opens that thing in the shop, crop, fertilizer...: "Unlock it under Progress". In Free play all that isn't there from the start is bought. */
    function howToOpen(id) {
        if (CROPS[id]?.stump) return state.chapter < CONFIG.vineChapter ? `Opens in chapter ${CONFIG.vineChapter}, under Progress` : 'It is somewhere in the vines';
        if (R.isFree(state)) return 'Buy it in the Shop, under Farm';
        const { needs } = FERTILISERS[id] ?? {}; // the upgrade it comes with, instead of being in the tree itself
        const { chapter } = TREE[needs ?? id];
        if (chapter > state.chapter) return `Opens in chapter ${chapter}, under Progress`;
        return needs ? `Comes with the ${SHOP[needs].name}, under Progress` : 'Unlock it under Progress';
    }

    /** The ones of them that are open, and the next one. */
    function onShelf(ids, isOpen) {
        const next = ids.find((id) => !isOpen(id));
        return ids.filter((id) => id === next || isOpen(id)); // not always the first ones, as an upgrade can open one before its turn
    }

    /** What that drone does. There are no vines to cut in Free play. */
    const droneText = (id) => (R.isFree(state) && DRONES[id].freeText) || DRONES[id].text;

    const youHave = (count = 0) => `You have ${number(count)}`;

    const SHELVES = { // what each tab of the Shop has on sale: {id, picture, onBuy, packs, canKeep: for the Auto Trader, traits: a crop's, for its marks, and the rest for writeShopItem()}
        seeds(now) {
            const isOpen = (id) => R.isUnlocked(state, id);
            const known = Object.keys(CROPS).filter((id) => R.isTraded(state, id) || knowsVines());
            return onShelf(known, isOpen).map((id) => {
                const { name, seed: price, grow } = CROPS[id];
                return {
                    id, name, price, picture: () => cropIcon(id), onBuy: (count) => buySeeds(id, count), packs: PACKS, canKeep: true, traits: traitsOf(id),
                    isOpen: isOpen(id), own: youHave(state.seeds[id]), inBarn: true,
                    called: (count) => plural(count, `${name.toLowerCase()} seed`),
                    text: `Ripe in ${duration(grow)}, sells for ${sellsFor(id, now, COIN)}`,
                };
            });
        },
        fertiliser() {
            const isOpen = (id) => R.isOnSale(state, id);
            return onShelf(Object.keys(FERTILISERS), isOpen).map((id) => {
                const { name, price, text } = FERTILISERS[id];
                return {
                    id, name, price, picture: () => icon(id), onBuy: (count) => buyFertiliser(id, count), packs: PACKS, canKeep: true,
                    isOpen: isOpen(id), own: youHave(state.fertilisers[id]), inBarn: true,
                    called: (count) => `${number(count)} ${name}`,
                    text: id === CONFIG.purge ? text : `${text}. One for each tile`,
                };
            });
        },
        farm() {
            const upgrades = R.isFree(state) ? Object.keys(TREE).filter((id) => R.isUpgrade(id) && R.cantUnlock(state, id) !== 'soldOut') : [];
            const isOpen = (id) => !TREE[id] || upgrades.includes(id) || R.isReached(state, id);
            return onShelf(['land', ...(R.isOpen(state, 'weeder') ? ['weeder'] : []), ...upgrades, ...PLACED].filter((id) => R.cost(state, id) !== null), isOpen).map((id) => {
                const { name, text, costs } = SHOP[id];
                const owned = R.has(state, id);
                const isPlaced = PLACED.includes(id); // it goes in the barn, and can be thrown out again
                const isUpgrade = upgrades.includes(id);
                const bought = !owned ? '' : isUpgrade ? `Level ${number(owned)} of ${number(costs.length)}` : `Bought ${number(owned)}`;
                return {
                    id, name, text, price: R.cost(state, id), picture: () => icon(isUpgrade ? aboutThing(id).icon : id), onBuy: () => (isUpgrade ? unlock(id) : buy(id)),
                    isOpen: isOpen(id), own: isPlaced ? youHave(owned) : bought, inBarn: isPlaced,
                    called: () => (isPlaced ? aOrAn(name) : name),
                };
            });
        },
        drones(now) { // and the charging stations after them
            const allOfThem = (price) => (price === null ? '. That\'s all of them' : '');
            const drones = onShelf(Object.keys(DRONES), (id) => R.isDroneOnSale(state, id)).map((id) => {
                const { name, every } = DRONES[id];
                const price = R.droneCost(state, id);
                const has = R.droneCount(state, id);
                return {
                    id, name, price, picture: () => icon(id), onBuy: () => buyDrone(id),
                    isOpen: R.isDroneOnSale(state, id), own: youHave(has), ownMore: has ? shiftText(now) : '', called: () => aOrAn(name),
                    text: `${droneText(id)}. One job every ${shortTime(every)}, until ${duration(CONFIG.droneShiftMs)} after your last move${allOfThem(price)}`,
                };
            });
            const chargers = onShelf(Object.keys(CHARGERS), (id) => R.isChargerOnSale(state, id)).map((id) => {
                const { name, text, chargeMs } = CHARGERS[id];
                const price = R.chargerCost(state, id);
                const has = R.chargerCount(state, id);
                return {
                    id, name, price, picture: () => icon(id), onBuy: () => buyCharger(id),
                    isOpen: R.isChargerOnSale(state, id), own: youHave(has), ownMore: chargingText(now), called: () => aOrAn(name),
                    text: `${text}. Full in ${duration(chargeMs)}${allOfThem(price)}`,
                };
            });
            return [...drones, ...chargers];
        },
    };

    /** A sticker for each thing that's special about a crop: on the shelf only its icon and number, and on the counter (isLong) with the words. */
    function makeMarks(traits, isLong) {
        const list = make(isLong ? 'ul' : 'span', '', `farm-marks${isLong ? ' is-long' : ''}`);
        list.append(...traits.map(({ icon: name, says, count = '' }) => {
            const mark = make(isLong ? 'li' : 'span', '', 'farm-mark');
            mark.dataset.farmMark = name;
            mark.append(icon(name), isLong ? says[0].toUpperCase() + says.slice(1) : String(count));
            return mark;
        }));
        return list;
    }

    /** One thing on the shelf, that puts it on the counter. */
    function makeWare({ id, picture, traits = [] }) {
        const button = make('button', '', 'farm-ware');
        button.type = 'button';
        button.dataset.farmWare = id;
        const stand = make('span', '', 'farm-ware-picture');
        stand.append(picture());
        button.append(stand, ...['farm-ware-price', 'farm-ware-name', 'farm-ware-own', 'farm-ware-keep'].map((part) => make('span', '', part)));
        if (traits.length) button.append(makeMarks(traits, false));
        button.addEventListener('click', () => pickWare(id));
        return button;
    }

    /** What's on its price tag (for writeCoins()), or in which chapter it opens. */
    function tagOf({ id, isOpen, price }) {
        if (isOpen) return price === null ? 'All bought' : priceTag(price);
        const { chapter = 0 } = TREE[FERTILISERS[id]?.needs ?? id] ?? {};
        return chapter > state.chapter ? `Chapter ${chapter}` : 'Locked';
    }

    function writeWare(button, ware, isPicked) {
        const { id, name, isOpen, price, own, ownMore = '', canKeep, traits = [] } = ware;
        const kept = canKeep && isOpen && R.has(state, 'trader') && R.canKeep(state, id) ? state.keep[id] ?? 0 : 0;
        const tag = tagOf(ware);
        button.classList.toggle('is-locked', !isOpen);
        button.classList.toggle('is-none', own === youHave(0));
        button.classList.toggle('is-dear', isOpen && price !== null && state.coins < price);
        button.setAttribute('aria-pressed', String(isPicked));
        button.tabIndex = isPicked ? 0 : -1; // the arrow keys go to the others
        const label = [name, isOpen && price ? plural(price, 'coin') : tag, ...(isOpen ? [own, ownMore] : []), kept ? `auto buy up to ${number(kept)}` : '', ...(isOpen ? traits.map(({ says }) => says) : [])].filter(Boolean).join(', ');
        if (button.getAttribute('aria-label') !== label) button.setAttribute('aria-label', label);
        if (traits.length) button.querySelector('.farm-marks').hidden = !isOpen;
        for (const [part, words] of [['price', tag], ['name', name], ['own', isOpen ? own : ''], ['keep', kept ? `Auto ${number(kept)}` : '']]) {
            writeCoins(button.querySelector(`.farm-ware-${part}`), words);
        }
    }

    function pickWare(id) {
        shopPicks[shopTab] = id;
        renderShop();
    }

    /** Where that key goes from the nth of all these, which stand in rows: a number that can be outside them, or undefined for any other key. */
    function stepInRows(all, n, key) {
        const perRow = all.filter((one) => one.offsetTop === all[0].offsetTop).length;
        return { ArrowRight: n + 1, ArrowLeft: n - 1, ArrowDown: n + perRow, ArrowUp: n - perRow, Home: 0, End: all.length - 1 }[key];
    }

    // The arrow keys go from one thing to the next on the shelves, up and down too, and put it on the counter
    find('shop-scroll').addEventListener('keydown', (event) => {
        const from = event.target.closest('.farm-ware');
        if (!from) return;
        const all = [...from.closest('ul').querySelectorAll('.farm-ware')];
        const next = stepInRows(all, all.indexOf(from), event.key);
        if (next === undefined) return;
        event.preventDefault();
        if (!all[next]) return;
        pickWare(all[next].dataset.farmWare);
        all[next].focus();
    });

    /** isOpening: it's about to be shown, so the browser only has to work out the page once. */
    function renderShop(isOpening = false) {
        if (!shopPopup.open && !isOpening) return;
        writeWindowHead('shop');
        const wares = new Map(SHELVES[shopTab](clock()).map((ware) => [ware.id, ware]));
        const picked = wares.get(shopPicks[shopTab] ?? seed) ?? wares.values().next().value;
        fillList(find(`shop-${shopTab}`), [...wares.keys()], (id) => makeWare(wares.get(id)), (button, id) => writeWare(button, wares.get(id), id === picked.id));
        const counter = find('shop-counter');
        const hadFocus = counter.contains(document.activeElement);
        fillList(counter, [picked.id], () => {
            const item = makeShopItem(picked.picture(), picked.onBuy, picked.packs);
            if (picked.traits?.length) item.querySelector('.farm-item-about').append(makeMarks(picked.traits, true));
            return picked.canKeep ? addKeep(item, picked.id) : item;
        }, (item) => {
            if (picked.canKeep) writeKeep(item, picked.id);
            if (picked.traits?.length) item.querySelector('.farm-marks').hidden = !picked.isOpen;
            writeShopItem(item, { ...picked, opens: picked.isOpen ? '' : howToOpen(picked.id) });
        });
        if (hadFocus && !counter.contains(document.activeElement)) find(`shop-${shopTab}`).querySelector('[aria-pressed="true"]').focus(); // the last one was bought, such as the Weeder
    }

    /** The coins and how full the barn is, at the top of the Shop and the DNA Lab. */
    function writeWindowHead(name) {
        const [count, cap] = [R.barnCount(state), R.barnCap(state)];
        put(`${name}-barn-count`, `${number(count)} / ${number(cap)}`);
        find(`${name}-barn-fill`).style.width = `${Math.min(100, count / cap * 100)}%`;
        find(`${name}-barn-fill`).classList.toggle('is-full', count >= cap);
    }

    // ----- The DNA Lab ('lab' in the shop, see "The DNA Lab" in farmRules.js): its button by the Shop shows once it's bought.
    // Its popup is a scanner (farm.css, and hbHubFarmScanner() in farm.php), with its tabs in the order they're used in. In each of the first three the scanner is in
    // the middle, with what grows in its soil: the strand of the gene that's looked at, or the crop. What it is and does is on the screen to the left,
    // what it takes and the button for it on the one to the right, and what there is to choose from is in the row at the bottom. Research: a cartridge for each
    // gene, with a light for each level. New strain: the same ones, with - and + for how much of it goes in, up to what's researched. Strains: a small
    // dome for each strain (and a place for each there's room for), and on the right the buttons that make its seeds, or how long it takes until it's
    // done. Only the tab that's open is written, and only while the popup is

    let labTab = 'strains';
    const showLabTab = makeTabs('lab', (name) => {
        labTab = name;
        if (isPlaying) renderLab();
    });

    /** What that many levels of a gene do: "Grows 30% faster". */
    function geneDoes(id, level) {
        const { text, gives, risk } = GENES[id];
        const amounts = { weather: level * gives / 60000, stable: level * -risk };
        return text.replace('{n}', amounts[id] ?? level * gives);
    }

    const draft = { crop: 'wheat', genes: {} }; // the strain that's being made: genes is {gene: its level}, also 0

    /** The genes of the draft that are used, as the move "lab" takes them. */
    const draftGenes = () => Object.fromEntries(Object.entries(draft.genes).filter(([, level]) => level > 0));

    /** Whether that gene does anything for that crop: one that never needs water has no use for growing on dry soil. */
    const suits = (gene, crop) => gene !== 'weather' || !CROPS[crop].noWater;

    let pickedGene = null; // the one that's looked at, under Research and New strain. Without one it's pickGene()'s

    function chooseGene(id) {
        pickedGene = id;
        render();
    }

    function setGene(id, by) {
        pickedGene = id;
        draft.genes[id] = Math.min(R.researched(state, id), Math.max(0, (draft.genes[id] ?? 0) + by));
        render();
    }

    function chooseDraftCrop(id) {
        draft.crop = id;
        for (const gene of Object.keys(draft.genes)) if (!suits(gene, id)) draft.genes[gene] = 0;
        render();
    }

    /** Why the draft can't be made, or '' when it can. */
    function draftTrouble() {
        const genes = draftGenes();
        if (state.strains.length >= CONFIG.strainsMost) return `There's room for ${CONFIG.strainsMost} strains. Throw one out first.`;
        if (R.inLab(state)) return `The lab is busy making ${seedName(R.inLab(state).id)}.`; // not for how long: it's read aloud each time it changes
        if (R.researchedLevels(state) === 0) return R.inResearch(state) ? 'Your first gene is still being researched.' : 'Research a gene first.';
        if (Object.keys(genes).length === 0) return 'Give it at least one gene.';
        const isSame = (one) => one.crop === draft.crop && Object.keys(GENES).every((id) => (one.genes[id] ?? 0) === (genes[id] ?? 0));
        if (state.strains.some(isSame)) return REFUSED.sameStrain;
        return state.coins < R.makeCost(genes) ? REFUSED.coins : '';
    }

    find('lab-make').addEventListener('click', () => {
        const result = act('lab', draft.crop, draftGenes());
        if (result) {
            draft.genes = {};
            say(`The DNA Lab is making ${seedName(result.id)}.`);
        }
        render();
        if (!result) return;
        showLabTab('strains'); // to how long it takes, and its seeds after that
        chooseStrain(result.id);
        focusStrain(); // the button just pressed is gone
    });

    let chosenStrain = null; // the one in the scanner. The first one when it's gone, see renderStrains()

    function chooseStrain(id) {
        chosenStrain = id;
        render();
    }

    /** To the chosen strain in the row, or the place for a new one. */
    const focusStrain = () => find('lab-bays').querySelector('[aria-pressed="true"], button')?.focus({ preventScroll: true });

    function binStrain(id) {
        const count = state.seeds[id] ?? 0;
        const seeds = count ? ` Your ${plural(count, 'seed')} of it go with it, for no coins.` : '';
        const what = R.isMade(state, id) ? `${seeds} What's already growing isn't touched.` : ` It isn't done yet, and you don't get the ${plural(R.makeCost(seedOf(id).genes), 'coin')} back.`;
        if (!confirm(`Throw out ${seedName(id)}?${what}`)) return;
        const name = seedName(id);
        if (act('bin', id)) say(`You threw out ${name}.`);
        render();
        focusStrain(); // the button just pressed is gone
    }

    /** The genes of a strain as small round marks in their colours. Only decoration: the screens say what they are. <i>s, as they're in buttons that write() fills in. */
    function makeGeneMarks(genes) {
        const marks = make('i', '', 'farm-bay-genes');
        marks.append(...Object.keys(GENES).filter((id) => genes[id]).map((id) => {
            const mark = make('i', '', 'farm-gene-mark');
            mark.dataset.key = id;
            mark.append(icon(`gene-${id}`));
            return mark;
        }));
        return marks;
    }

    /** What's in one of the places in the row. key: a strain's id, "new" for the first empty one, which opens New strain, or "empty3". */
    function makeBay(key) {
        if (key.startsWith('empty')) {
            const bay = make('div', '', 'farm-bay');
            bay.setAttribute('aria-hidden', 'true');
            return bay;
        }
        const isNew = key === 'new';
        const dome = make('i', isNew ? '+' : '', 'farm-bay-dome');
        if (!isNew) dome.append(cropIcon(seedOf(key).crop));
        const bay = makeButton('farm-bay', dome, ['farm-bay-name', 'farm-bay-count'], () => {
            if (!isNew) return chooseStrain(key);
            showLabTab('new');
            document.getElementById('farm-lab-tab-new').focus();
        });
        bay.classList.toggle('is-new', isNew);
        if (!isNew) bay.append(makeGeneMarks(seedOf(key).genes));
        return bay;
    }

    function writeBay(bay, key) {
        if (key.startsWith('empty')) return;
        if (key === 'new') return write(bay, { 'farm-bay-name': 'New strain', 'farm-bay-count': '' });
        const left = state.strains.find((one) => one.id === key).madeAt - state.time;
        point(bay, key === chosenStrain, 'farm-lab-strain');
        bay.classList.toggle('is-making', left > 0);
        write(bay, { 'farm-bay-name': seedName(key), 'farm-bay-count': left > 0 ? `Ready in\n${duration(left)}` : plural(state.seeds[key] ?? 0, 'seed') });
    }

    /** Whether that button's thing is the one in the scanner, and which screen says what it is. */
    function point(button, isChosen, screen) {
        button.setAttribute('aria-pressed', String(isChosen));
        if (isChosen) button.setAttribute('aria-describedby', screen);
        else button.removeAttribute('aria-describedby');
    }

    /** How much of a strain is made when there's that long left, from 0 to 1. */
    const madeSoFar = (left, genes) => Math.min(1, Math.max(0, 1 - left / R.makeMs(genes)));

    /** What's on the right screen for a strain: how many seeds there are, its strand, the buttons that make more, and one to throw it out. */
    function makeStrainItem(id) {
        const item = make('div', '', 'farm-lab-strain');
        const strand = makeShape('svg', { class: 'farm-strand', 'aria-hidden': 'true' });
        drawStrand(strand, geneCells(seedOf(id).genes));
        const bar = make('div', '', 'farm-bar');
        bar.setAttribute('aria-hidden', 'true');
        bar.append(make('div', '', 'farm-bar-fill'));
        const buttons = make('div', '', 'farm-item-buy');
        buttons.append(...PACKS.map((count) => makeBuy(count, () => buySeeds(id, count))));
        const bin = make('button', 'Throw out…', 'farm-lab-bin');
        bin.type = 'button';
        bin.setAttribute('aria-label', `Throw out ${seedName(id)}`);
        bin.addEventListener('click', () => binStrain(id));
        item.append(make('p', '', 'farm-lab-lead'), strand, bar, buttons, bin);
        return addKeep(item, id);
    }

    function writeStrainItem(item, id) {
        const { genes, price } = seedOf(id);
        const left = state.strains.find((one) => one.id === id).madeAt - state.time;
        const lead = item.querySelector('.farm-lab-lead');
        const words = left > 0 ? `Ready in ${duration(left)}` : `You have ${plural(state.seeds[id] ?? 0, 'seed')}`;
        if (lead.textContent !== words) lead.textContent = words;
        item.querySelector('.farm-bar').hidden = left <= 0;
        item.querySelector('.farm-bar-fill').style.width = `${madeSoFar(left, genes) * 100}%`;
        item.querySelector('.farm-item-buy').hidden = left > 0;
        writeKeep(item, id);
        for (const button of item.querySelectorAll('.farm-buy')) {
            const count = Number(button.dataset.count);
            writeBuy(button, `Make ${count}`, plural(count, `${seedCalled(id)} seed`), price * count, 'Make');
            button.disabled = state.coins < price * count || R.barnRoom(state) < count;
        }
    }

    // What a crop with genes comes to, on the left screen under New strain and Strains: a bar for each of these, and a line for each of its other genes
    const TRAITS = {
        speed: ['Growth', (level) => `${level * GENES.speed.gives}% faster`],
        yield: ['Harvest', (level) => `${level * GENES.yield.gives}% more`],
        health: ['Sickness', (level) => `${level * GENES.health.gives}% less`],
    };
    const TRAIT_USUAL = 30; // how many percent of its bar is full without the gene
    const RISK_FULL = 40; // the percent of the seeds that fail which fills that bar. Nothing 10 points can be used on is over it

    function makeTrait() {
        const trait = make('div', '', 'farm-lab-trait');
        const bar = make('div', '', 'farm-bar');
        bar.setAttribute('aria-hidden', 'true');
        bar.append(make('div', '', 'farm-bar-fill'));
        trait.append(make('span', '', 'farm-trait-name'), make('span', '', 'farm-trait-is'), bar);
        return trait;
    }

    /** part: the tab, "new" or "strains". */
    function writeTraits(part, genes) {
        const hasGenes = Object.keys(genes).length > 0;
        fillList(find(`lab-${part}-bars`), [...Object.keys(TRAITS), 'risk'], makeTrait, (trait, id) => {
            const level = genes[id] ?? 0;
            const risk = hasGenes ? R.strainRisk(genes) : 0;
            const [name, says] = TRAITS[id] ?? ['Seeds that fail'];
            write(trait, { 'farm-trait-name': name, 'farm-trait-is': says ? (level ? says(level) : 'As usual') : risk ? `${risk}%` : 'None' });
            const full = says ? TRAIT_USUAL + (100 - TRAIT_USUAL) * level / GENES[id].most : Math.min(100, risk / RISK_FULL * 100);
            trait.querySelector('.farm-bar-fill').style.width = `${full}%`;
        });
        const others = Object.keys(GENES).filter((id) => genes[id] && !TRAITS[id]);
        fillList(find(`lab-${part}-extras`), others, (id) => {
            const line = make('div', '', 'farm-lab-extra');
            const mark = make('i', '', 'farm-gene-mark');
            mark.append(icon(`gene-${id}`));
            line.append(mark, make('span', '', 'farm-extra-does'));
            return line;
        }, (line, id) => write(line, { 'farm-extra-does': id === 'titan' ? `${giantsIn(genes)}% of all the seeds grow into giants` : geneDoes(id, genes[id]) }));
    }

    const PLANT_BIG = 7.4; // how big the icons, 32 by 32, are in the scanner
    const PLANT_WIDE = { squash: 0.9, vineBerry: 0.9, cabbage: 0.9, carrot: 0.9 }; // and how much of that those are that wouldn't fit in the ring
    const PLANT_STEMS = ['wheat', 'corn', 'tomato', 'vanilla']; // those that stand on a stem, with the heap of soil in front of its end. The others lie on top of it

    /**
     * Draws a crop in that <g>. Its icon is as wide as its leaves (viewBox), so what's in it is put here instead, once the file is here, and every crop has the same ground.
     * The page has loaded it already, so that's at once (loadIconFile()).
     */
    async function drawPlant(plant, crop) {
        if (plant.dataset.drawn === crop) return;
        plant.dataset.drawn = crop;
        const drawn = () => new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${iconMarkup(crop)}</svg>`, 'image/svg+xml').documentElement.childNodes;
        if (crop && !iconText) {
            plant.replaceChildren(makeShape('use', { href: `${root.dataset.icons}#${crop}`, width: 32, height: 32 }));
            try {
                await loadIconFile();
            } catch {
                return; // the icon will do
            }
            if (plant.dataset.drawn !== crop) return; // another one was chosen meanwhile
        }
        plant.replaceChildren(...(crop ? drawn() : []));
    }

    /** Puts a crop in the soil of that tab's scanner, or nothing (''). grown: how much of it there is, from 0 to 1. isWorking: the ring goes up and down it. */
    function plantInScanner(part, crop, grown = 1, isWorking = false) {
        const plant = find(`lab-${part}-plant`);
        drawPlant(plant, crop);
        const at = `translate(170 324) scale(${(PLANT_BIG * (PLANT_WIDE[crop] ?? 1) * (0.3 + 0.7 * grown)).toFixed(2)}) translate(-16 -27.52)`; // where the plants stand in their icons
        if (plant.getAttribute('transform') !== at) plant.setAttribute('transform', at);
        const mound = find(`lab-${part}-mound`);
        const isStem = PLANT_STEMS.includes(crop);
        if (isStem !== (plant.nextElementSibling === mound)) plant[isStem ? 'after' : 'before'](mound);
        const scanner = find(`lab-${part}-scanner`);
        scanner.classList.toggle('is-planted', crop !== '');
        scanner.classList.toggle('is-working', isWorking);
    }

    // A strand of DNA: two waves that cross, with a rung for each of its cells (a gene's id, or '' for an empty one). It lies down on the screens, with a rung for each
    // point there is, and stands up in the scanner under Research, with one for each level of the gene and the gene's mark on those that are researched

    function makeShape(tag, attributes) {
        const shape = document.createElementNS('http://www.w3.org/2000/svg', tag);
        for (const [name, value] of Object.entries(attributes)) shape.setAttribute(name, value);
        return shape;
    }

    /** Draws it in that <svg> or <g>, if it isn't there already. isUp: it stands on 0, 0. next: that rung blinks, as it's being researched. */
    function drawStrand(into, cells, { isUp = false, next = -1 } = {}) {
        const key = `${cells} ${next}`;
        if (into.dataset.drawn === key) return;
        into.dataset.drawn = key;
        const [apart, middle, reach, half] = isUp ? [38, 0, 44, 4] : [28, 16, 11, 2.5]; // half: how many rungs there are from one side to the other. Not a whole number of rungs and a half, where a rung would have no length
        const across = (n, from = 0) => middle + reach * Math.cos(Math.PI * (n + from) / half);
        const point = (n, side) => (isUp ? `${side.toFixed(1)} ${(-n * apart).toFixed(1)}` : `${(n * apart).toFixed(1)} ${side.toFixed(1)}`);
        const wave = (className, from) => makeShape('path', {
            class: className, d: Array.from({ length: cells.length * 6 + 1 }, (_, n) => `${n ? 'L' : 'M'}${point(n / 6, across(n / 6, from))}`).join(''),
        });
        const parts = cells.map((id, n) => {
            const rung = makeShape('path', { class: `farm-rung${n === next ? ' is-next' : ''}`, d: `M${point(n + 0.5, across(n + 0.5))}L${point(n + 0.5, across(n + 0.5, half))}` });
            if (id) rung.dataset.key = id;
            return rung;
        });
        parts.push(wave('farm-wave is-behind', half), wave('farm-wave', 0));
        if (isUp) {
            // Two leaves at the foot, as it grows in the soil too
            parts.unshift(makeShape('path', { class: 'farm-strand-leaf', d: 'M4 2Q14 -26 58 -22Q42 4 4 2ZM-4 2Q-16 -20 -54 -12Q-38 8 -4 2Z' }));
            cells.forEach((id, n) => {
                if (!id) return;
                const mark = makeShape('g', { class: 'farm-strand-mark', transform: `translate(0 ${-(n + 0.5) * apart})` });
                mark.dataset.key = id;
                mark.append(makeShape('circle', { r: 15 }), makeShape('use', { href: `${root.dataset.icons}#gene-${id}`, x: -9, y: -9, width: 18, height: 18 }));
                parts.push(mark);
            });
        } else into.setAttribute('viewBox', `-4 0 ${cells.length * apart + 8} 32`);
        into.replaceChildren(...parts);
    }

    /** What each point of a strain is used on: one cell for each there is, '' for those that are left. */
    function geneCells(genes) {
        const used = Object.keys(GENES).flatMap((id) => Array((genes[id] ?? 0) * GENES[id].points).fill(id));
        return Array.from({ length: CONFIG.genePoints }, (_, n) => used[n] ?? '');
    }

    /** A light for each level of a gene. Only decoration: the text by it says the same. Not <span>s, which write() fills in. */
    function makeLevels(id) {
        const levels = make('i', '', 'farm-levels');
        levels.setAttribute('aria-hidden', 'true');
        levels.append(...Array.from({ length: GENES[id].most }, () => make('i', '')));
        return levels;
    }

    /** lit: how many are on. open: how many can be, and the rest are dark until they're researched. */
    function writeLevels(item, lit, open) {
        [...item.querySelector('.farm-levels').children].forEach((part, n) => {
            part.classList.toggle('is-lit', n < lit);
            part.classList.toggle('is-open', n >= lit && n < open);
        });
    }

    /** A gene's cartridge, which chooses it, with its name and a line under that. */
    function makeCartridge(id) {
        const face = make('i', '', 'farm-gene-face');
        face.append(icon(`gene-${id}`), makeLevels(id));
        return makeButton('farm-gene-pick', face, ['farm-gene-start', 'farm-gene-name', 'farm-gene-is'], () => chooseGene(id));
    }

    /** One gene under New strain: its cartridge, and - and + around its level. */
    function makeGeneRow(id) {
        const row = make('div', '', 'farm-gene');
        const steps = make('div', '', 'farm-gene-steps');
        steps.setAttribute('role', 'group');
        steps.setAttribute('aria-label', GENES[id].name);
        const [less, more] = [[-1, '−', 'less'], [1, '+', 'more']].map(([by, sign, word]) => {
            const button = make('button', sign, 'farm-gene-step');
            button.type = 'button';
            button.dataset.by = by;
            button.setAttribute('aria-label', `One level ${word} of ${GENES[id].name}`);
            button.addEventListener('click', () => {
                setGene(id, by);
                if (button.disabled) steps.querySelector('button:enabled')?.focus(); // there's no more of it that way, and the keyboard needs somewhere to be
            });
            return button;
        });
        steps.append(less, make('b', '', 'farm-gene-level'), more);
        row.append(makeCartridge(id), steps);
        return row;
    }

    /** left: how many points there are left. isPicked: it's the one the screen tells about. */
    function writeGeneRow(row, id, left, isPicked) {
        const { points } = GENES[id];
        const researched = R.researched(state, id);
        const level = draft.genes[id] ?? 0;
        row.classList.toggle('is-none', level === 0);
        point(row.querySelector('.farm-gene-pick'), isPicked, 'farm-lab-about');
        write(row, { 'farm-gene-start': '', 'farm-gene-name': GENES[id].name, 'farm-gene-is': researched ? plural(points, 'point') : 'Not researched' });
        const count = row.querySelector('.farm-gene-level');
        const words = `${level}/${researched}`;
        if (count.textContent !== words) count.textContent = words;
        writeLevels(row, level, researched);
        const [minus, plus] = row.querySelectorAll('.farm-gene-step');
        minus.disabled = level === 0;
        plus.disabled = !suits(id, draft.crop) || level >= researched || points > left;
    }

    /** What the gene that's looked at would do in the new strain, under the bars: at its level there, or its first one. */
    function writeGeneAbout(id) {
        const { name, points, risk, most } = GENES[id];
        const level = draft.genes[id] ?? 0;
        const researched = R.researched(state, id);
        put('lab-about-name', level ? `${name} ${level}` : name);
        put('lab-about-does', suits(id, draft.crop) ? geneDoes(id, Math.max(1, level)) : `${CROPS[draft.crop].name} never needs water, so it has no use for this`);
        const unstable = risk ? `, ${Math.abs(risk)}% ${risk > 0 ? 'more' : 'fewer'} seeds fail` : '';
        put('lab-about-uses', researched ? `${plural(points, 'point')} a level${unstable}${researched < most ? '. More with research' : ''}` : 'Not researched yet');
    }

    /** How many percent of a strain's seeds grow into giants: those that fail never do. */
    const giantsIn = (genes) => Math.round((genes.titan ?? 0) * GENES.titan.gives * (100 - R.strainRisk(genes)) / 100);

    /** What a strain's bars don't say. */
    const strainText = (id, { crop }) => `${ripeText(id).replace('r', 'R')}, sells for ${sellsFor(crop, clock(), COIN)}`;

    function research(id) {
        const result = act('research', id);
        if (result) say(`The DNA Lab is researching ${GENES[id].name} level ${result.level}.`);
        render();
        if (result) find('lab-researching').focus({ preventScroll: true }); // the button just pressed is gone
    }

    /** The flask of a gene, empty, for its sticker in the Collection Book. fillFlask() fills it. */
    function makeFlask() {
        const flask = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        flask.setAttribute('class', 'farm-flask');
        flask.setAttribute('viewBox', '1.5 1.5 29 29.5');
        flask.setAttribute('aria-hidden', 'true');
        flask.append(...[
            ['glass', 'M12.5 4V12L4.5 25.5Q3 29.5 7 29.5H25Q29 29.5 27.5 25.5L19.5 12V4Z'], ['liquid', ''], ['rim', 'M11 3.500H21'], ['shine', 'M14.300 7V12.300L9.500 20.500'],
        ].map(([part, d]) => {
            const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            path.setAttribute('class', `farm-flask-${part}`);
            path.setAttribute('d', d);
            return path;
        }));
        return flask;
    }

    /** part: how full, from 0 to 1. The liquid goes from the bottom up to where the neck starts, a bit inside the glass. */
    function fillFlask(flask, part) {
        const up = 13 * part; // over 25.5, where the sides start to go in
        const side = 5.4 + up * 8 / 13.5;
        const liquid = flask.querySelector('.farm-flask-liquid');
        const d = part ? `M${side} ${25.5 - up}L5.4 25.5Q4.2 28.700 7 28.700H25Q27.800 28.700 26.6 25.5L${32 - side} ${25.5 - up}Z` : '';
        if (liquid.getAttribute('d') !== d) liquid.setAttribute('d', d); // or else the browser draws all the flasks again each time they're written
    }

    /** Whether they have what the next level of a gene takes. */
    function canResearch(id) {
        const cost = R.researchCost(state, id);
        return cost !== null && state.coins >= cost.coins && Object.entries({ ...cost.crops, ...cost.fertilisers }).every(([one, count]) => inStock(one) >= count);
    }

    /** What they have of a crop or a fertilizer that research takes. */
    const inStock = (id) => (isCrop(id) ? state.silo[id] : state.fertilisers[id]) ?? 0;

    /** How to get what a level takes, when it isn't on sale or open yet, or ''. */
    function researchHint(crops, fertilisers) {
        const crop = crops.find((id) => !R.isUnlocked(state, id));
        if (crop) return `${CROPS[crop].name}: ${lower(howToOpen(crop))}`;
        const closed = fertilisers.find((id) => !R.isOnSale(state, id));
        return closed ? `${FERTILISERS[closed].name}: ${lower(howToOpen(closed))}` : '';
    }

    /** Whether that gene has to be found under the vines first. */
    const isLost = (id) => Boolean(GENES[id].rare) && state.vines.won === 0;

    /** The gene to look at when they haven't chosen one that's there: the one being researched, or else the first they can research, or the first of all. */
    function pickGene(ids) {
        if (ids.includes(pickedGene)) return pickedGene;
        const busy = R.inResearch(state)?.gene;
        return ids.includes(busy) ? busy : ids.find((id) => !isLost(id) && canResearch(id)) ?? ids[0];
    }

    /** How far a gene is researched, in few words. */
    function researchedText(id) {
        const level = R.researched(state, id);
        const busy = R.inResearch(state);
        if (isLost(id)) return 'Not found yet';
        if (busy?.gene === id) return duration(busy.doneAt - state.time); // its bar on the screen says "Ready in"
        if (level === GENES[id].most) return 'Fully researched';
        return level ? `Level ${level} of ${GENES[id].most}` : 'Not researched';
    }

    function renderResearch() {
        // The rare gene is a surprise until the chapter it's found in
        const known = Object.keys(GENES).filter((id) => !GENES[id].rare || knowsVines());
        const picked = pickGene(known);
        const busy = R.inResearch(state);
        const isFirst = R.researchedLevels(state) === 0 && !busy;
        fillList(find('lab-research'), known, makeCartridge, (button, id) => {
            const level = R.researched(state, id);
            button.classList.toggle('is-none', level === 0 && busy?.gene !== id);
            button.classList.toggle('is-busy', busy?.gene === id);
            point(button, id === picked, 'farm-lab-gene');
            write(button, { 'farm-gene-start': isFirst && id === picked && canResearch(id) ? 'Start here' : '', 'farm-gene-name': GENES[id].name, 'farm-gene-is': researchedText(id) });
            writeLevels(button, level, level);
        });
        writeGene(picked, busy);
        find('lab-selling').hidden = !R.has(state, 'trader') || state.sellAt === null;
    }

    /** The gene in the scanner, with what its next level does on the left screen and what that takes on the right one. */
    function writeGene(id, busy) {
        const { name, most, points, risk } = GENES[id];
        const level = R.researched(state, id);
        const left = busy?.gene === id ? busy.doneAt - state.time : 0; // of the level being researched, which is paid for already
        const next = isLost(id) ? null : R.researchCost(state, id);
        const cost = left ? null : next;
        put('lab-gene-name', name);
        put('lab-gene-level', isLost(id) ? 'Not found yet' : next ? (level ? `Level ${level} of ${most} researched` : 'Not researched yet') : 'Fully researched');
        put('lab-gene-now', level ? `${next ? `Level ${level}` : 'Now'}: ${geneDoes(id, level)}` : '');
        put('lab-gene-next', isLost(id) ? 'Nobody has made this gene. It is in the heart of the vines, so you have to bring that down first' : next ? `Level ${level + 1}: ${geneDoes(id, level + 1)}` : '');
        const unstable = risk > 0 ? `, and ${risk}% more of its seeds fail` : '';
        put('lab-gene-uses', isLost(id) ? '' : `Each level uses ${points} of a strain's ${plural(CONFIG.genePoints, 'point')}${unstable}.`);
        drawStrand(find('lab-research-shoot'), Array.from({ length: most }, (_, n) => (n < level ? id : '')), { isUp: true, next: left ? level : -1 });
        find('lab-research-shoot').dataset.key = id; // the colour of the rung that blinks
        plantInScanner('research', '', 1, left > 0);

        put('lab-researching', busy ? `The lab is researching ${GENES[busy.gene].name} level ${R.researched(state, busy.gene) + 1}.${left ? '' : ' You can start the next one when it\'s done.'}`
            : !next && !isLost(id) ? 'There is nothing more to research in this gene.' : R.researchedLevels(state) || isLost(id) ? 'The lab is ready to research.' : 'Research a gene, and you can use it in a strain of your own.');
        find('lab-research-wait').hidden = !left;
        put('lab-research-left', left ? `Ready in ${duration(left)}` : '');
        find('lab-research-fill').style.width = `${left ? Math.min(100, Math.max(0, 100 - left / R.researchMs(state, id) * 100)) : 0}%`;
        const { crops = {}, fertilisers = {} } = cost ?? {};
        const all = { ...crops, ...fertilisers };
        fillList(find('lab-needs'), Object.keys(all), (one) => {
            const need = make('div', '', 'farm-lab-need');
            need.append(isCrop(one) ? cropIcon(one) : icon(one), make('span', '', 'farm-need-what'), make('span', '', 'farm-need-count'));
            return need;
        }, (need, one) => {
            need.classList.toggle('is-enough', inStock(one) >= all[one]);
            write(need, { 'farm-need-what': isCrop(one) ? CROPS[one].name : FERTILISERS[one].name, 'farm-need-count': `${number(inStock(one))} / ${number(all[one])}` });
        });
        put('lab-hint', researchHint(Object.keys(crops), Object.keys(fertilisers)));
        const button = find('lab-research-go');
        button.hidden = !cost;
        put('lab-research-time', cost ? `Takes ${duration(R.researchMs(state, id))}, also while the game is closed` : '');
        if (!cost) return;
        put('lab-research-go', `Research for ${inCoins(cost.coins)}`);
        button.setAttribute('aria-label', `Research ${name} level ${level + 1} for ${plural(cost.coins, 'coin')}, takes ${duration(R.researchMs(state, id))}`);
        button.disabled = busy !== null || !canResearch(id);
        button.dataset.gene = id;
    }

    find('lab-research-go').addEventListener('click', ({ currentTarget }) => research(currentTarget.dataset.gene));

    const labPopup = find('lab-strains').closest('dialog');
    const LAB_TABS = { strains: renderStrains, new: renderDraft, research: renderResearch, notes: renderNotes };

    /** isOpen: also true right before it's shown. */
    function renderLab(isOpen = labPopup.open) {
        const hasLab = R.has(state, 'lab') > 0;
        find('lab-open').hidden = !hasLab;
        find('lab-tab-notes').hidden = state.vines.notes === 0;
        // The steps there's nothing to do in yet are dimmed
        document.getElementById('farm-lab-tab-new').classList.toggle('is-later', R.researchedLevels(state) === 0 && state.strains.length === 0);
        document.getElementById('farm-lab-tab-strains').classList.toggle('is-later', state.strains.length === 0);
        if (hasLab && isPlaying) readyLab();
        if (!isOpen || !hasLab) return;
        writeWindowHead('lab');
        put('lab-count', state.strains.length ? `${state.strains.length} / ${CONFIG.strainsMost}` : '');
        LAB_TABS[labTab]();
    }

    // The first time something is drawn, the graphics card has to make a program for each kind of drawing in it: each mix of a round corner, a
    // gradient, a shadow, an icon's shape and so on. The DNA Lab has dozens, and with all of them made when it was opened, that took most of a second. So
    // they're made ahead: once the farm is played, a copy of each tab is on the page for a moment, too see-through to be seen (.farm-unseen in
    // farm.css), and its parts are shown a few at a time, so the farm doesn't stop meanwhile. It's a copy of the popup
    // as it is, so nothing here has to be changed when the lab gets another look

    const UNSEEN_PARTS = 2; // how many are shown at a time
    const READY_AFTER = 3000; // ms from when it's played, as the farm itself has a lot to draw for the first time too
    let isLabReady = false; // or on its way to be

    /** Waits for the next frame, and until the browser has nothing better to do and no popup covers the page: what's covered isn't drawn. */
    async function whenIdle() {
        do {
            await new Promise((done) => requestAnimationFrame(() => (window.requestIdleCallback ? requestIdleCallback(done, { timeout: 50 }) : setTimeout(done))));
        } while (isPlaying && document.querySelector('dialog[open]'));
    }

    /** A copy of the lab with that tab open, that nothing can find or press. A <div>, as an open <dialog> is taken for a popup. */
    function copyLab(tab) {
        const copy = make('div', '', `${labPopup.className} farm-unseen`);
        copy.setAttribute('open', ''); // what farm.css shows a popup by
        copy.setAttribute('aria-hidden', 'true');
        copy.inert = true;
        copy.append(...labPopup.cloneNode(true).childNodes);
        for (const panel of copy.querySelectorAll('[role="tabpanel"]')) panel.hidden = panel.id !== `farm-lab-${tab}`;
        for (const part of copy.querySelectorAll('*')) {
            for (const { name } of [...part.attributes]) if (name === 'id' || name.startsWith('data-farm-')) part.removeAttribute(name);
        }
        return copy;
    }

    /** Fills in all the tabs and draws them where they can't be seen, once per visit, so that the lab opens right away. */
    async function readyLab() {
        if (isLabReady) return;
        isLabReady = true;
        await new Promise((done) => setTimeout(done, READY_AFTER));
        const drawn = new Set(); // the kinds of parts that have been shown
        for (const tab of Object.keys(LAB_TABS)) {
            await whenIdle();
            if (!isPlaying) return;
            if (find(`lab-tab-${tab}`)?.hidden) continue; // no pages have been found yet
            LAB_TABS[tab]();
            const copy = copyLab(tab);
            labPopup.after(copy);
            // Two parts are drawn the same way when they and what they're in have the same class and so on. Only the first of each kind is shown
            const kindOf = (part) => ['class', 'href', 'aria-pressed', 'aria-selected', 'disabled'].reduce((kind, name) => `${kind} ${part.getAttribute(name)}`, part.localName);
            const parts = [...copy.querySelectorAll('*')].filter((part) => part.getClientRects().length); // without the hidden ones
            const fresh = parts.filter((part) => {
                const kind = `${kindOf(part.parentNode)} > ${kindOf(part)}`;
                part.style.visibility = 'hidden';
                return !drawn.has(kind) && drawn.add(kind);
            });
            while (fresh.length) {
                await whenIdle();
                for (const part of fresh.splice(0, UNSEEN_PARTS)) part.style.visibility = 'visible';
            }
            await whenIdle();
            for (const part of parts) part.style.visibility = ''; // some are drawn in another way beside each other
            await whenIdle();
            await whenIdle(); // that has been drawn too
            copy.remove();
        }
    }

    /** The pages found under the vines (CONFIG.vineNotes), and how many are still down there. */
    function renderNotes() {
        const { notes } = state.vines;
        if (!notes) return showLabTab('strains'); // the game was reset with them open
        const all = CONFIG.vineNotes;
        find('lab-notes-found').hidden = notes >= all.length; // there's nothing left to say once they have them all
        put('lab-notes-found', `You have found ${notes} of ${all.length} pages. There is one under the last root of each wave, and one in the heart.`);
        fillRows('lab-notes', all.map(({ title, text, by }, n) => (n < notes ? { title, text: storyText({ text }), by } : { missing: n + 1 })), ({ title, text, by, missing }) => {
            if (missing) {
                const gap = make('li', '', 'farm-note-page is-missing');
                gap.append(make('p', `Page ${missing} is still out there.`));
                return gap;
            }
            // Without a title it's written by hand, by the one who signed it
            const page = make('li', '', `farm-note-page${title ? '' : ' is-handwritten'}${by ? ' is-signed' : ''}`);
            page.append(...(title ? [make('h3', title)] : []), make('p', text), ...(by ? [make('p', by, 'farm-note-by')] : []));
            return page;
        });
    }

    /** Says that a page has been found. The one in the heart is in the popup of the end instead (see watchVines()), but those who had that popup before there were pages hear of all of them here. */
    function watchNotes() {
        const { notes, won } = state.vines;
        if (!notes || settings.seen.includes(`noteSaid${notes}`) || (won && !settings.seen.includes(`vines${STORY_END}`))) return;
        see(`noteSaid${notes}`);
        if (won) return toast(`Someone left ${notes} pages about how your ${plantCalled()} got out. You can read them in the DNA Lab, under Found pages.`);
        toast(`There was a page under the last root: "${CONFIG.vineNotes[notes - 1].title}". You can read it in the DNA Lab, under Found pages.`);
    }

    function renderStrains() {
        const ids = strainIds();
        if (!ids.includes(chosenStrain)) chosenStrain = ids[0] ?? null;
        const places = [...ids, 'new', ...Array.from({ length: CONFIG.strainsMost }, (_, n) => `empty${n}`)].slice(0, CONFIG.strainsMost);
        fillList(find('lab-bays'), places, makeBay, writeBay);
        fillList(find('lab-strains'), ids.filter((id) => id === chosenStrain), makeStrainItem, writeStrainItem);
        find('lab-empty').hidden = ids.length > 0;
        document.getElementById('farm-lab-strain').hidden = ids.length === 0;
        if (!chosenStrain) return plantInScanner('strains', '');
        const one = seedOf(chosenStrain);
        const left = state.strains.find(({ id }) => id === chosenStrain).madeAt - state.time;
        put('lab-strains-name', seedName(chosenStrain));
        put('lab-strains-text', strainText(chosenStrain, one));
        writeTraits('strains', one.genes);
        plantInScanner('strains', one.crop, left > 0 ? madeSoFar(left, one.genes) : 1, left > 0);
    }

    /** The crops a strain can be made of. */
    const draftCrops = () => Object.keys(CROPS).filter((id) => R.isUnlocked(state, id));

    // All of them on a panel for those who know which one they want, and a button on each side of it that goes round them
    const cropPanel = find('lab-crops');
    const cropButton = find('lab-crop-open'); // opens and closes the panel by itself (popovertarget)

    /** Puts the panel over the button, or under it when there's more room there. */
    function placeCropPanel() {
        const { left, top, width, bottom } = cropButton.getBoundingClientRect();
        const isOver = top > innerHeight - bottom;
        cropPanel.style.left = `${left + width / 2}px`;
        cropPanel.style.top = isOver ? 'auto' : `${bottom}px`;
        cropPanel.style.bottom = isOver ? `${innerHeight - top}px` : 'auto';
        cropPanel.style.setProperty('--farm-room', `${isOver ? top : innerHeight - bottom}px`);
    }

    cropPanel.addEventListener('beforetoggle', ({ newState }) => {
        if (newState === 'open') placeCropPanel();
    });
    cropPanel.addEventListener('toggle', ({ newState }) => {
        if (newState === 'open') cropPanel.querySelector('[aria-pressed="true"]')?.focus();
    });
    for (const [target, type] of [[window, 'resize'], [cropButton.closest('dialog'), 'scroll']]) {
        target.addEventListener(type, () => {
            if (cropPanel.matches(':popover-open')) placeCropPanel();
        }, { capture: true, passive: true });
    }
    cropPanel.addEventListener('keydown', (event) => {
        const all = [...cropPanel.querySelectorAll('button')];
        const next = stepInRows(all, all.indexOf(event.target), event.key);
        if (next === undefined) return;
        event.preventDefault();
        all[next]?.focus();
    });

    const makeDraftCrop = (id) => makeButton('farm-lab-crop-pick', cropIcon(id), ['farm-lab-crop-called'], () => {
        cropPanel.hidePopover();
        chooseDraftCrop(id);
    });

    function writeDraftCrop(button, id) {
        button.setAttribute('aria-pressed', String(id === draft.crop));
        write(button, { 'farm-lab-crop-called': CROPS[id].name });
    }

    for (const button of root.querySelectorAll('[data-farm-lab-crop]')) {
        button.addEventListener('click', () => {
            const open = draftCrops();
            chooseDraftCrop(open.at((open.indexOf(draft.crop) + Number(button.dataset.farmLabCrop)) % open.length));
        });
    }

    function renderDraft() {
        const open = draftCrops();
        if (!open.includes(draft.crop)) chooseDraftCrop(open[0]);
        fillList(cropPanel, open, makeDraftCrop, writeDraftCrop);
        cropPanel.style.setProperty('--farm-across', Math.min(open.length, 5));
        setPicture(cropButton, draft.crop);
        put('lab-crop-name', CROPS[draft.crop].name);
        cropButton.setAttribute('aria-label', `Crop: ${CROPS[draft.crop].name}`);
        const genes = draftGenes();
        const points = R.genePoints(genes);
        const known = Object.keys(GENES).filter((id) => !GENES[id].rare || state.vines.won > 0);
        const picked = known.includes(pickedGene) ? pickedGene : known.find((id) => R.researched(state, id)) ?? known[0];
        fillList(find('lab-genes'), known, makeGeneRow, (row, id) => writeGeneRow(row, id, CONFIG.genePoints - points, id === picked));
        put('lab-new-name', `New ${CROPS[draft.crop].name.toLowerCase()}`);
        writeTraits('new', genes);
        writeGeneAbout(picked);
        plantInScanner('new', draft.crop);

        put('lab-points', `${points} of ${plural(CONFIG.genePoints, 'point')} used`);
        drawStrand(find('lab-new-strand'), geneCells(genes));
        const price = R.strainPrice(draft.crop, genes);
        put('lab-price', priceTag(price));
        put('lab-time', points ? duration(R.makeMs(genes)) : '-');
        const trouble = draftTrouble();
        put('lab-trouble', trouble);
        put('lab-make', points ? `Make strain for ${inCoins(R.makeCost(genes))}` : 'Make strain');
        find('lab-make').disabled = trouble !== '';
    }

    let labSeen = null; // the strain that was being made in the last frame
    let researchSeen = null; // and the gene that was being researched

    /** Tells when a strain or a level of a gene is done. It waits for its turn when the line says something else. */
    function watchLab() {
        const gene = R.inResearch(state)?.gene ?? null;
        if (researchSeen !== null && gene === null && R.researched(state, researchSeen)) { // not when the game was reset
            if (message.until > clock()) return;
            sounds.play('ready', HERE);
            say(`${GENES[researchSeen].name} level ${R.researched(state, researchSeen)} is researched. You can use it in a strain now.`);
        }
        researchSeen = gene;
        const making = R.inLab(state)?.id ?? null;
        if (labSeen !== null && labSeen !== making && seedOf(labSeen)) { // not one that was thrown out
            if (message.until > clock()) return;
            sounds.play('ready', HERE);
            say(`${seedName(labSeen)} is ready. Make its seeds in the DNA Lab.`);
        }
        labSeen = making;
    }

    // ----- The Collection Book (see "The Collection Book" in farmRules.js, and HBHUB_FARM_STICKERS in farm.php for the numbers): its button by the
    // Shop shows from the first sticker. Its popup is an album (farm.css) with a bookmark for each part: a row of stickers for each crop, then
    // the genes, the night life, the vines and the greenhouses. The crops take more than the two pages there's room for, so the buttons at the bottom turn them,
    // on through the other parts too. A sticker they don't have is only its shape, printed on the page, and the line at the bottom says how to get
    // the chosen one. A sticker is called "corn.tasty", "gene.speed", "night.mole", "vine.heart" or "glass.power". Which ones they have looked at is in
    // settings.stickers, and the rest are counted on the button and the bookmarks until their page has been open. The parts after the crops only
    // come once the player knows about what they're for, and until then nothing in the book says that they're there (HAS_PAGE)
    //
    // The Global Collection is the same book, opened from the start screen, with the stickers of all the player's farms, also the ones that are gone
    // (assets/php/games/farm/collection.php). globalBook is what the server said is in it, while it's open. The functions that a book is made with take it as `book`,
    // and it's null for the farm's own. So nothing in them may look at the farm (state) when there's a book: it may not be here yet

    const STICKERS = CONFIG.stickers;
    const BOOK_ROWS = 4; // how many crops there's room for on a page, and one less on the first, which has the title
    const BOOK_NAMES = 4; // a message about more new ones than this only says how many

    /** An even shape with that many points, which are far from the middle, and with what's between them near it. */
    const evenShape = (points, far, near) => `M${Array.from({ length: points * 2 }, (_, n) => {
        const turn = Math.PI * n / points - Math.PI / 2;
        const from = n % 2 ? near : far;
        return `${(32 + from * Math.cos(turn)).toFixed(1)} ${(32 + from * Math.sin(turn)).toFixed(1)}`;
    }).join('L')}Z`;

    // What each kind is cut out like, 64 by 64, and what's printed on it behind the picture
    const CUTS = {
        harvested: ['M32 6A26 26 0 1 1 31.9 6Z'],
        lots: ['M13 8H51Q56 8 56 13V51Q56 56 51 56H13Q8 56 8 51V13Q8 8 13 8Z', 'M8 24H56M8 40H56'],
        tasty: ['M23.2 10.8A9.3 9.3 0 0 1 40.8 10.8A9.3 9.3 0 0 1 53.2 23.2A9.3 9.3 0 0 1 53.2 40.8A9.3 9.3 0 0 1 40.8 53.2A9.3 9.3 0 0 1 23.2 53.2A9.3 9.3 0 0 1 10.8 40.8A9.3 9.3 0 0 1 10.8 23.2A9.3 9.3 0 0 1 23.2 10.8Z'],
        golden: [evenShape(14, 28, 23), 'M13 21v8M9 25h8M50 36v8M46 40h8M46 12v5M43.500 14.500h5'],
        strain: [evenShape(3, 28, 28)],
        titan: ['M10 8H54V36Q54 50 32 58Q10 50 10 36Z', 'M10 42H54'],
        patch: ['M32 5L59 32L32 59L5 32Z', 'M23 14L50 41M14 23L41 50M41 14L14 41M50 23L23 50'],
        gene: [evenShape(4, 28, 28)],
        night: ['M9 57V31A23 23 0 0 1 55 31V57Z', 'M20 20v5M17.500 22.500h5M45 17v4M43 19h4M48 32v3M46.500 33.500h3'],
        glass: ['M32 5L58 24V56H6V24Z', 'M6 24H58M32 5V56M19 14.500V56M45 14.500V56'],
        vine: ['M32 4Q42 14 51 24Q60 36 52 48Q44 59 32 59Q20 59 12 48Q4 36 13 24Q22 14 32 4Z'],
    };

    const bookPopup = find('book-count').closest('dialog');
    let bookTab = 'crops';
    let bookPart = 0; // which two pages of the crops
    let chosenSticker = null;
    let bookShown = null; // the spread the open book shows, as its place in bookSpreads(), or null while it's closed
    let stickersHad = null; // the ones they had the last time it was looked at, to tell of new ones
    const freshStickers = new Set(); // the ones that are new until the book is closed again

    let globalBook = null; // {stickers, parts}, each a Set, while the open book is the Global Collection
    let opensAt = 0; // the bookPart that the next bookmark opens at
    const showBookTab = makeTabs('book', (name) => {
        bookTab = name;
        bookPart = opensAt;
        opensAt = 0;
        chosenSticker = null;
        if (isPlaying || globalBook) renderBook();
    });

    /** Whether each part of the book is there yet: the genes and the greenhouses from their chapters, and the night life once they've heard of the moles. */
    const HAS_PAGE = {
        crops: () => true,
        genes: () => state.chapter >= TREE.lab.chapter,
        night: () => isShown('mole'),
        vines: () => knowsVines(),
        glass: () => state.chapter >= TREE[HOUSE].chapter,
    };
    const BOOK_PARTS = Object.keys(HAS_PAGE); // in the order they're in
    const hasPart = (part, book) => (book ? part === 'crops' || book.parts.has(part) : HAS_PAGE[part]());

    /** The crops with a row in it. What grows in the vines is a surprise here too. */
    const bookCrops = (book) => Object.keys(CROPS).filter((id) => (book ? !CROPS[id].stump : R.isTraded(state, id)) || hasPart('vines', book));

    /** The stickers there are, for each part of the book, and none for a part that isn't there yet. The rare gene isn't there before the vines are either. */
    function bookStickers(book) {
        const all = {
            crops: bookCrops(book).flatMap((crop) => R.rowOf(crop).map((id) => `${crop}.${id}`)),
            genes: Object.keys(GENES).filter((id) => !GENES[id].rare || hasPart('vines', book)).map((id) => `gene.${id}`),
            night: Object.keys(CONFIG.nightStickers).map((id) => `night.${id}`),
            vines: Object.keys(CONFIG.vineStickers).map((id) => `vine.${id}`),
            glass: Object.keys(CONFIG.glassStickers).map((id) => `glass.${id}`),
        };
        return Object.fromEntries(BOOK_PARTS.map((part) => [part, hasPart(part, book) ? all[part] : []]));
    }

    /** The crops on each page. */
    function cropPages(book) {
        const crops = bookCrops(book);
        const pages = [crops.splice(0, BOOK_ROWS - 1)];
        while (crops.length) pages.push(crops.splice(0, BOOK_ROWS));
        return pages;
    }

    /** What the book opens at, two pages at a time: [the part, which two of its pages]. */
    const bookSpreads = (book) => BOOK_PARTS.filter((part) => hasPart(part, book))
        .flatMap((part) => Array.from({ length: part === 'crops' ? Math.ceil(cropPages(book).length / 2) : 1 }, (_, n) => [part, n]));

    /** Everything about a sticker: {kind: its shape, name, of: the crop's name or '', text: how to get it, got and needs: how far they are, has}. The Global Collection only knows whether they have it. */
    function aboutSticker(sticker, book) {
        const [page, id] = sticker.split('.');
        const isThere = Boolean(book?.stickers.has(sticker));
        if (page === 'gene') {
            const { name, most, rare } = GENES[id];
            const got = book ? (isThere ? most : 0) : R.researched(state, id);
            const text = rare && (book ? !isThere : state.vines.won === 0) ? 'Nobody has made this gene. Bring down the heart of the vines to find it, and then research it' : `Research ${most > 1 ? `all ${most} levels of it` : 'it'} in the DNA Lab`;
            return { kind: 'gene', name, of: '', text, got, needs: most, has: got >= most };
        }
        if (['night', 'vine', 'glass'].includes(page)) {
            const { name, text, count: needs = 1 } = CONFIG[`${page}Stickers`][id];
            const [got, has] = book ? [isThere ? needs : 0, isThere] : {
                night: () => [R.nightCount(state, id), R.hasNightSticker(state, id)], vine: () => [R.vineCount(state, id), R.hasVineSticker(state, id)], glass: () => [R.glassCount(state, id), R.hasGlassSticker(state, id)],
            }[page]();
            return { kind: page, name, of: '', text: text.replace('{n}', number(needs)), got, needs, has };
        }
        const { name, text } = STICKERS[id];
        const has = book ? isThere : R.hasSticker(state, page, id);
        const needs = id === 'lots' ? CONFIG.stickerLots[page] : 1;
        return { kind: id, name, of: CROPS[page].name, text: text.replace('{n}', number(needs)), got: id === 'lots' && !book ? state.picked[page] ?? 0 : has ? needs : 0, needs, has };
    }

    /** "Tasty (corn)", or "Peekaboo" */
    const stickerCalled = ({ name, of }) => (of ? `${name} (${of.toLowerCase()})` : name);

    // The stickers are drawn on small canvases by the processor, not shown as <svg>s. The graphics card has to make a program for each new way of drawing a shape, and
    // the stickers have so many of them that opening the book for the first time took a second. A canvas is only a picture to
    // it. The shapes are still the ones in icons.svg and CUTS. Each picture is drawn once, the first time it's needed, and copied
    // onto every sticker that has it

    // How many of the canvas's pixels there are to each of the drawing's, on an ordinary screen. A bit more than are shown, as the stickers lie askew,
    // but not many more, as a picture that's made much smaller gets blurred
    const SHARPNESS = { small: 1.5, big: 2 }; // seven in a row on a page, and the ones with a name or on a page as wide as the book
    const pagesBeside = matchMedia('(min-width: 861px)'); // as farm.css has them
    const drawings = new Map(); // their pixels, by what's on them and how big they are
    let iconFile = null; // a promise of the text in icons.svg, which the page has already loaded, so it comes from the browser's cache
    let iconText = null; // and the text, once it's here

    function loadIconFile() {
        iconFile ??= fetch(root.dataset.icons).then(async (response) => {
            if (!response.ok) throw new Error('HTTP ' + response.status);
            iconText = await response.text();
        });
        return iconFile;
    }

    /** What's in that icon, as text. Only once loadIconFile() is done. */
    function iconMarkup(name) {
        const from = iconText.indexOf('>', iconText.indexOf(`<symbol id="${name}"`)) + 1;
        return iconText.slice(from, iconText.indexOf('</symbol>', from));
    }

    /** Its viewBox, [left, top, width]: most are 0, 0 and 32 by 32, and a few are bigger, so nothing of them is cut off. */
    const iconFrame = (name) => iconText.slice(iconText.indexOf(`<symbol id="${name}"`)).match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);

    /** Puts a drawing on the canvas, if it isn't there already. units: how wide the drawing is. draw(context) draws it, in those units. */
    function putDrawing(canvas, name, units, draw, isSmall = canvas.closest('.farm-sticker-row') !== null) {
        const size = Math.round(units * SHARPNESS[isSmall && pagesBeside.matches ? 'small' : 'big'] * devicePixelRatio);
        const key = `${name} ${size}`;
        if (canvas.dataset.drawn === key) return;
        canvas.width = canvas.height = size;
        const context = canvas.getContext('2d', { willReadFrequently: true }); // which is what keeps it off the graphics card
        if (drawings.has(key)) context.putImageData(drawings.get(key), 0, 0);
        else {
            context.scale(size / units, size / units);
            draw(context);
            drawings.set(key, context.getImageData(0, 0, size, size));
        }
        canvas.dataset.drawn = key;
    }

    /** Draws a part of an icon with everything in it. look: the attributes it has from the parts it's in. Only knows what the icons on the stickers use. */
    function drawIconPart(context, part, look) {
        const own = { ...look };
        for (const { name, value } of part.attributes) own[name] = value;
        const num = (name) => Number(part.getAttribute(name));
        context.save();
        for (const [, how, numbers] of (part.getAttribute('transform') ?? '').matchAll(/(\w+)\(([^)]*)\)/g)) {
            const [x, y, z] = numbers.trim().split(/[\s,]+/).map(Number);
            if (how === 'translate') context.translate(x, y ?? 0);
            if (how === 'scale') context.scale(x, y ?? x);
            if (how === 'rotate') {
                context.translate(y ?? 0, z ?? 0);
                context.rotate(x * Math.PI / 180);
                context.translate(-(y ?? 0), -(z ?? 0));
            }
        }
        const path = new Path2D(part.localName === 'path' ? part.getAttribute('d') : '');
        if (part.localName === 'rect') path.roundRect(num('x'), num('y'), num('width'), num('height'), num('rx'));
        if (part.localName === 'circle') path.arc(num('cx'), num('cy'), num('r'), 0, Math.PI * 2);
        if (part.localName === 'ellipse') path.ellipse(num('cx'), num('cy'), num('rx'), num('ry'), 0, 0, Math.PI * 2);
        const opacity = Number(part.getAttribute('opacity') ?? 1);
        if (own.fill !== 'none') {
            context.globalAlpha = opacity * Number(own['fill-opacity'] ?? 1);
            context.fillStyle = own.fill ?? '#000';
            context.fill(path);
        }
        if ((own.stroke ?? 'none') !== 'none') {
            Object.assign(context, {
                globalAlpha: opacity, strokeStyle: own.stroke, lineWidth: Number(own['stroke-width'] ?? 1),
                lineCap: own['stroke-linecap'] ?? 'butt', lineJoin: own['stroke-linejoin'] ?? 'miter', miterLimit: 4,
            });
            context.stroke(path);
        }
        const inherited = Object.fromEntries(Object.entries(own).filter(([name]) => /^(fill|stroke)/.test(name)));
        for (const child of part.children) drawIconPart(context, child, inherited);
        context.restore();
    }

    /** Draws the icons in canvas.dataset.icons over each other. */
    function drawIcons(canvas, isSmall) {
        const names = canvas.dataset.icons;
        putDrawing(canvas, names, 32, (context) => {
            for (const name of names.split(' ')) {
                const [left, top, width] = iconFrame(name);
                context.save();
                context.scale(32 / width, 32 / width);
                context.translate(-left, -top);
                drawIconPart(context, new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${iconMarkup(name)}</svg>`, 'image/svg+xml').documentElement, {});
                context.restore();
            }
        }, isSmall);
    }

    /** Draws the paper of a sticker, or the dashed outline that's in its place when it's missing. Its colours are the canvas's fill and stroke in farm.css. */
    function drawPaper(canvas, { dataset: { kind, key = '' } }, isMissing) {
        putDrawing(canvas, `paper ${kind} ${key} ${isMissing}`, 64, (context) => {
            const [cut, print = ''] = CUTS[kind].map((d) => new Path2D(d));
            context.lineJoin = 'round';
            const lay = (fill, stroke, width) => {
                Object.assign(context, { fillStyle: fill, strokeStyle: stroke, lineWidth: width });
                context.fill(cut);
                context.stroke(cut);
            };
            if (isMissing) {
                context.setLineDash([3.5, 3]);
                lay('rgba(74, 52, 26, 0.07)', 'rgba(74, 52, 26, 0.5)', 1.4);
                return;
            }
            const { fill, stroke } = getComputedStyle(canvas);
            lay('#fff', '#fff', 7);
            lay(fill, fill, 1);
            if (!print) return;
            Object.assign(context, { strokeStyle: stroke, lineWidth: 1.6, lineCap: 'round', lineJoin: 'miter', miterLimit: 4 });
            context.stroke(print);
        });
    }

    /** A picture on a sticker, of those icons over each other. */
    function stickerPicture(...names) {
        const canvas = make('canvas', '', 'farm-icon');
        canvas.dataset.icons = names.join(' ');
        if (!iconText) { // or else writeSticker() draws it
            loadIconFile().then(() => drawIcons(canvas), () => { // the file couldn't be loaded: the icons themselves then, and it's tried again for the next ones
                iconFile = null;
                const svg = icon(names[0]);
                for (const name of names.slice(1)) svg.append(icon(name).firstChild);
                canvas.replaceWith(svg);
            });
        }
        return canvas;
    }

    /** A copy of a page of the book, with what's on its canvases too. */
    function copyPage(page) {
        const copy = page.cloneNode(true);
        for (const canvas of copy.querySelectorAll('canvas[data-drawn]')) { // the others are still waiting for the icons
            canvas.getContext('2d', { willReadFrequently: true }).putImageData(drawings.get(canvas.dataset.drawn), 0, 0);
        }
        return copy;
    }

    /** The same, but with the page's own rows of stickers, which are quicker to move than to copy. For a page that gets new ones. */
    function takePage(page) {
        const copy = page.cloneNode(false);
        for (const part of page.children) copy.append(part.cloneNode(false));
        [...page.children].forEach((part, n) => copy.children[n].append(...(part.matches('ul') ? part.children : part.cloneNode(true).childNodes)));
        return copy;
    }

    /** The pictures on a sticker, but for a gene's: for each, the icons that are over each other in it. The kinds of the crops' are different by them too, not only by their shape and colour. */
    function stickerIcons(sticker) {
        const [page, id] = sticker.split('.');
        if (['night', 'vine', 'glass'].includes(page)) return [[CONFIG[`${page}Stickers`][id].icon]];
        return {
            strain: [[page, 'dna']], // with the DNA Lab's mark, as on a strain's seeds
            lots: [[page], [page], [page]], // a pile
            titan: [[page], [page]], // a big one, with an ordinary one in front of it
            tasty: [[page], ['flavourFeed']],
        }[id] ?? [[page]];
    }

    function stickerPictures(sticker, kind) {
        if (kind !== 'gene') return stickerIcons(sticker).map((names) => stickerPicture(...names));
        const flask = makeFlask();
        fillFlask(flask, 1);
        return [flask];
    }

    /** A sticker, or the empty place for it. isBig: with its name under it. */
    function makeSticker(sticker, isBig = false) {
        const { kind, name } = aboutSticker(sticker, globalBook);
        const button = make('button', '', 'farm-sticker');
        button.type = 'button';
        button.dataset.kind = kind;
        if (kind === 'gene') button.dataset.key = sticker.split('.')[1]; // its colour
        const picture = make('i', '', 'farm-sticker-picture');
        picture.append(...stickerPictures(sticker, kind));
        const both = make('i', '', 'farm-sticker-both');
        both.append(make('canvas', '', 'farm-sticker-cut'), picture); // writeSticker() draws the paper
        button.append(both);
        if (isBig) button.append(make('b', name));
        button.addEventListener('click', () => {
            chosenSticker = sticker;
            renderBook();
        });
        return button;
    }

    function writeSticker(button, sticker) {
        const about = aboutSticker(sticker, globalBook);
        const isNew = freshStickers.has(sticker);
        button.classList.toggle('is-missing', !about.has);
        button.classList.toggle('is-new', isNew);
        drawPaper(button.querySelector('.farm-sticker-cut'), button, !about.has);
        if (iconText) button.querySelectorAll('canvas[data-icons]').forEach((canvas) => drawIcons(canvas));
        button.setAttribute('aria-pressed', String(sticker === chosenSticker));
        const label = `${stickerCalled(about)}, ${about.has ? (globalBook ? 'collected' : 'in your book') : 'missing'}${isNew ? ', new' : ''}`;
        if (button.getAttribute('aria-label') !== label) button.setAttribute('aria-label', label);
    }

    /** A crop's row: its name, how many of its stickers they have, or a stamp when that's all of them, and the stickers. */
    function makeStickerRow(crop) {
        const row = make('div', '', 'farm-sticker-row');
        const head = make('p', '', 'farm-sticker-row-head');
        head.append(make('b', CROPS[crop].name), make('span', '', 'farm-sticker-row-count'), make('span', '', 'farm-stamp'));
        const list = make('ul', '');
        list.setAttribute('aria-label', CROPS[crop].name);
        row.append(head, list);
        return row;
    }

    function writeStickerRow(row, crop) {
        const ids = R.rowOf(crop);
        const has = ids.filter((id) => aboutSticker(`${crop}.${id}`, globalBook).has).length;
        const isFull = has === ids.length;
        write(row.querySelector('.farm-sticker-row-head'), {
            'farm-sticker-row-count': isFull ? '' : `${has} of ${ids.length}`,
            'farm-stamp': !isFull ? '' : globalBook ? 'All collected' : `Sells for ${CONFIG.stickerBonus / 10}% more`,
        });
        fillList(row.querySelector('ul'), ids.map((id) => `${crop}.${id}`), (sticker) => makeSticker(sticker), writeSticker);
    }

    /** Which part of the book it's in. */
    const partOf = (sticker) => ({ gene: 'genes', night: 'night', vine: 'vines', glass: 'glass' })[sticker.split('.')[0]] ?? 'crops';

    /** The stickers they have. */
    const ownStickers = (book) => Object.values(bookStickers(book)).flat().filter((sticker) => aboutSticker(sticker, book).has);

    /** Tells of the ones they got since the last time, all of them in one message, once there's no other one being shown. */
    function tellStickers(own) {
        if (toasts.length || own.every((sticker) => stickersHad.has(sticker))) return;
        const got = own.filter((sticker) => !stickersHad.has(sticker));
        stickersHad = new Set([...stickersHad, ...own]);
        const names = LIST.format(got.map((sticker) => stickerCalled(aboutSticker(sticker))));
        const what = got.length === 1 ? `A new sticker for your Collection Book: ${names}!`
            : `${number(got.length)} new stickers for your Collection Book${got.length > BOOK_NAMES ? '' : `: ${names}`}!`;
        const full = Object.keys(CROPS).filter((crop) => got.some((sticker) => sticker.startsWith(`${crop}.`)) && R.isRowFull(state, crop));
        const bonus = full.length ? ` You have the whole row for ${LIST.format(full.map((crop) => CROPS[crop].name.toLowerCase()))} now, and sell ${full.length === 1 ? 'it' : 'them'} for ${CONFIG.stickerBonus / 10}% more from now on.` : '';
        toast(what + bonus);
    }

    /** The stickers on the two pages at that place in the book. */
    function stickersOn([tab, part], book) {
        if (tab !== 'crops') return bookStickers(book)[tab];
        return cropPages(book).slice(part * 2, part * 2 + 2).flat().flatMap((crop) => R.rowOf(crop).map((id) => `${crop}.${id}`));
    }

    let drawAheadNow = 0; // the last time it was asked for something else

    /**
     * Draws what's on the pages that are likely to be shown next, a picture at a time, so that they're shown without a wait.
     * isSoon: they can be there any moment, so it doesn't wait for the browser to have nothing else to do.
     */
    async function drawAhead(place, book, isSoon = false) {
        const now = ++drawAheadNow;
        const icons = new Set(stickersOn(place, book).filter((sticker) => !sticker.startsWith('gene.')).flatMap(stickerIcons).map((names) => names.join(' ')));
        try {
            await loadIconFile();
        } catch {
            return; // stickerPicture() takes care of it
        }
        const spare = document.createElement('canvas');
        for (const names of icons) {
            await new Promise((done) => (window.requestIdleCallback && !isSoon ? requestIdleCallback(done, { timeout: 100 }) : setTimeout(done)));
            if (now !== drawAheadNow) return;
            spare.dataset.icons = names;
            drawIcons(spare, place[0] === 'crops');
        }
    }

    /** Where the first new sticker is, as a place in bookSpreads(), or null when there's none. */
    function newestPlace() {
        const first = ownStickers().find((sticker) => !settings.stickers.includes(sticker));
        if (!first) return null;
        const [crop] = first.split('.');
        return [partOf(first), Math.max(0, Math.floor(cropPages().findIndex((page) => page.includes(crop)) / 2))];
    }

    // On the way to the button already, so the pictures are there as soon as the book is
    for (const type of ['pointerenter', 'pointerdown', 'focus']) {
        find('book-open').addEventListener(type, () => {
            if (state && !bookPopup.open) drawAhead(newestPlace() ?? [bookTab, bookPart], null, true);
        });
        find('menu-collection').addEventListener(type, () => loadIconFile().catch(() => {}));
    }

    /** Opens it where the first new sticker is, or else where it was. */
    function openBook() {
        const place = newestPlace();
        if (place) {
            [, opensAt] = place;
            showBookTab(place[0]);
        }
        renderBook(true); // before it's shown, so the browser only has to work out the page once
        bookPopup.showModal();
    }

    /** Opens the Global Collection, with what the server says is in it: {stickers, parts}. */
    function openGlobalBook({ stickers, parts }) {
        globalBook = { stickers: new Set(stickers), parts: new Set(parts) };
        showBookTab('crops');
        renderBook(true);
        bookPopup.showModal();
    }

    bookPopup.addEventListener('close', () => {
        freshStickers.clear();
        bookShown = null;
        drawAheadNow++; // nothing more is drawn while it's closed
        if (globalBook) showBookTab('crops'); // the farm's own may not have the part it was at
        globalBook = null;
    });

    /** Turns to the next two pages, or the ones before. */
    function turnTo(by) {
        const next = bookSpreads(globalBook)[bookShown + by];
        if (!next) return;
        [, opensAt] = next;
        showBookTab(next[0]);
        const [back, on] = [find('book-back'), find('book-on')];
        if (back.disabled) on.focus(); // so the focus isn't lost at the first page and the last
        if (on.disabled) back.focus();
    }

    find('book-back').addEventListener('click', () => turnTo(-1));
    find('book-on').addEventListener('click', () => turnTo(1));

    const pagesOf = (tab) => [...document.getElementById(`farm-book-${tab}`).querySelectorAll(':scope > .farm-page')];

    /** The page that turns, over the ones that are there already. from: copies of the two pages before. way: 1 for on, -1 for back. */
    function turnLeaf(from, way) {
        const to = pagesOf(bookTab);
        if (hbHubEffects.reducedMotion.matches || to[0].offsetTop !== to[1].offsetTop) return; // under each other, there's no page to turn
        const [stays, front, back] = way === 1 ? [from[0], from[1], copyPage(to[0])] : [from[1], from[0], copyPage(to[1])];
        const turn = make('div', '', `farm-leaf-over ${way === 1 ? 'is-on' : 'is-back'}`);
        turn.setAttribute('aria-hidden', 'true');
        turn.inert = true;
        const leaf = make('div', '', 'farm-leaf');
        leaf.append(front, back);
        turn.append(stays, leaf);
        leaf.addEventListener('animationend', (event) => {
            if (event.target === leaf) turn.remove();
        });
        for (const other of bookPopup.querySelectorAll('.farm-leaf-over')) other.remove(); // turned faster than it moves
        to[0].parentElement.append(turn);
    }

    /** The count on the button and on each bookmark of the stickers they haven't looked at. */
    function markNew(where, count) {
        const mark = root.querySelector(`[data-farm-book-new="${where}"]`);
        mark.hidden = count === 0;
        if (mark.dataset.count === String(count)) return;
        mark.dataset.count = count;
        mark.replaceChildren(count > 99 ? '99+' : String(count), make('span', ' new', 'games-visually-hidden'));
    }

    /** isOpen: also true right before it's shown. */
    function renderBook(isOpen = bookPopup.open) {
        const book = globalBook;
        if (!hasPart(bookTab, book)) { // the game was reset with the book open there
            bookShown = null;
            showBookTab('crops');
        }
        const all = bookStickers(book);
        const own = ownStickers(book);
        if (!book) {
            if (stickersHad && isShown('book')) tellStickers(own); // someone new hears about the first ones once Niels has told them what the book is
            find('book-open').hidden = own.length === 0 || !isShown('book');
        }
        if (isOpen) {
            const spreads = bookSpreads(book);
            const at = spreads.findIndex(([tab, part]) => tab === bookTab && part === bookPart);
            const before = bookShown !== null && bookShown !== at ? pagesOf(spreads[bookShown][0]).map(spreads[bookShown][0] === 'crops' && bookTab === 'crops' ? takePage : copyPage) : null;
            const way = Math.sign(at - bookShown);
            const isTurned = bookShown !== at;
            bookShown = at;

            const crops = cropPages(book).slice(bookPart * 2, bookPart * 2 + 2);
            const half = Math.ceil(all[bookTab].length / 2);
            const shown = stickersOn([bookTab, bookPart], book);
            const unseen = book ? [] : shown.filter((sticker) => own.includes(sticker) && !settings.stickers.includes(sticker));
            if (unseen.length) {
                for (const sticker of unseen) freshStickers.add(sticker);
                settings.stickers.push(...unseen);
                saveSettings();
            }
            pagesOf(bookTab).forEach((page, n) => {
                page.dataset.page = at * 2 + n + 1;
                if (bookTab === 'crops') {
                    page.classList.toggle('is-later', bookPart > 0); // the title is only on the first one
                    fillList(page.querySelector('.farm-sticker-rows'), crops[n] ?? [], makeStickerRow, writeStickerRow);
                } else fillList(page.querySelector('.farm-stickers'), n ? all[bookTab].slice(half) : all[bookTab].slice(0, half), (sticker) => makeSticker(sticker, true), writeSticker);
            });
            if (before) turnLeaf(before, way);

            put('book-title', book ? 'Global Collection' : 'Collection Book');
            put('book-crops-about', book ? 'The stickers of all your farms together. They stay here when a farm is gone.' : `Fill a row, and you sell that crop for ${CONFIG.stickerBonus / 10}% more from then on.`);
            put('book-count', `${number(own.length)} of ${plural(Object.values(all).flat().length, 'sticker')}`);
            find('book-back').disabled = at === 0;
            find('book-on').disabled = at === spreads.length - 1;
            writeAbout();
            if (isTurned && spreads[at + 1]) drawAhead(spreads[at + 1], book);
        }
        const unseen = book ? [] : own.filter((sticker) => !settings.stickers.includes(sticker)); // nothing is marked as new in the global one
        if (!book) markNew('all', unseen.length);
        for (const tab of Object.keys(all)) markNew(tab, unseen.filter((sticker) => partOf(sticker) === tab).length);
        for (const part of BOOK_PARTS) root.querySelector(`[data-farm-book-tab="${part}"]`).hidden = !hasPart(part, book);
    }

    /** The line at the bottom: what the chosen sticker is, how to get it and how far they are. */
    function writeAbout() {
        if (!chosenSticker) {
            put('book-name', '');
            put('book-hint', 'Choose a sticker to read about it, or an empty place to see how to fill it.');
            put('book-has', '');
            return;
        }
        const about = aboutSticker(chosenSticker, globalBook);
        const [crop] = chosenSticker.split('.');
        const isLocked = !globalBook && about.of !== '' && !R.isUnlocked(state, crop);
        put('book-name', about.of ? `${about.of}: ${lower(about.name)}` : about.name);
        put('book-hint', `${about.text}.${isLocked ? ` ${about.of}: ${lower(howToOpen(crop))}.` : ''}`);
        const missing = about.needs > 1 && !globalBook ? `${number(about.got)} / ${number(about.needs)}` : 'Not yet';
        put('book-has', about.has ? (globalBook ? 'Collected' : 'In your book') : missing);
        find('book-has').classList.toggle('is-missing', !about.has);
    }

    // A sick tile is always warned about while there's no Purge Powder, whether it has run out or the Purge Tank isn't unlocked, as
    // nothing but the player stops it then. With powder it's only until the first sickness is gone: after that they know what the
    // purple mould is, and what to do about it. A tile still says it's sick when it's pointed at or tapped. One that a drone takes
    // care of isn't warned about at all (isPurged()): then they're only told once what it is

    const isSicknessNew = () => !settings.seen.includes('sick');

    /** Whether the player is warned about the sick tiles that no drone takes care of (sickToDig()). */
    const warnsOfSick = () => isSicknessNew() || !(state.fertilisers[CONFIG.purge] > 0);

    /** The drones that would put Purge Powder on that sick tile: none without powder, in a no-work zone for them or under a vine. The same as canPurge() in farmRules.js. */
    const purgersOf = (tile) => (state.fertilisers[CONFIG.purge] > 0 && !tile.vine
        ? state.drones.filter(({ kind }) => DRONES[kind].jobs.includes('k') && !tile.avoid.includes(kind)) : []);

    /** Whether one of them can do it now, and isn't at a charger. One that's resting counts too, as the next move wakes it. */
    const isPurged = (tile) => purgersOf(tile).some(({ plug, chargedAt }) => plug === -1 || chargedAt <= clock());

    /** The sick tiles that the player has to do something about. */
    const sickToDig = () => state.tiles.filter((tile) => tile?.sick && !isPurged(tile));

    let isSickWarned = false; // whether they've been warned since the page was loaded, and so know about the shovel
    let isSickTold = false; // and whether they've been told what it is, by that or by tellSickness()

    /**
     * Remembers that they've been through a sickness. It's worked out from the farm, so it's also right in another browser. One
     * that only the drones dealt with doesn't count: the first time they can't, it's still new to the player.
     */
    function watchSickness() {
        if (state.sickened > 0 && state.sickAt === 0 && (isSickWarned || state.droneDone.k === 0)) see('sick');
    }

    /** The first sickness: nextStep() warns about it, or when the drones take care of it all, this tells once what it is. */
    function tellSickness() {
        if (state.sickAt === 0 || !isSicknessNew()) return;
        if (sickToDig().length) {
            isSickWarned = true;
            isSickTold = true;
        } else if (!isSickTold && state.droneDone.k === 0) { // after the first purge they know, see watchPurges()
            isSickTold = true;
            toast('That purple mold is a sickness. What\'s sick can\'t be harvested, and it spreads to the crops next to it. Your Fertilizer Drones stop it with Purge Powder, so you don\'t have to do anything.');
        }
    }

    // A modified crop that fails says so, with bits flying from its tile

    const FAILED = { // kind => [the bits, what happened]
        wilted: ['soil', 'it wilted. Dig it up with the shovel, or let a Tiller Drone do it.'],
        stunted: ['leaf', 'it\'s stunted, and only gives half the harvest.'],
        wild: ['weed', 'it ran wild, and weeds came up all around it.'],
        sick: ['sick', 'it got sick. Dig it up with the shovel before it spreads.'],
    };
    let failsSeen = { count: 0, at: 0, text: '' }; // how many had failed in the last frame, when that was, and what was said about it

    /** Tells about the ones that failed since the last frame, which can be in any R.advance(). It never takes the line from another message. */
    function watchFailures() {
        const count = R.sumOf(state.failures);
        if (count > failsSeen.count) {
            const failed = state.tiles.flatMap((tile, i) => (tile?.dna?.failed && tile.dna.failsAt > failsSeen.at ? [i] : []));
            for (const i of failed) scene.burst(i, FAILED[state.tiles[i].dna.failed][0]);
            if (failed.length) soundAt('sick', failed[0]);
            const isKnown = failed.every((i) => state.tiles[i].dna.failed === 'sick') // see warnsOfSick()
                && (!warnsOfSick() || !failed.some((i) => state.tiles[i].sick && !isPurged(state.tiles[i])));
            if (failed.length && !isKnown && (message.until <= clock() || message.text === failsSeen.text)) {
                const { crop, dna } = state.tiles[failed[0]];
                failsSeen.text = failed.length === 1 ? `Your modified ${CROPS[crop].name.toLowerCase()} failed: ${FAILED[dna.failed][1]}` : `${number(failed.length)} of your modified crops failed.`;
                say(failsSeen.text);
            }
        }
        failsSeen = { ...failsSeen, count, at: state.time };
    }

    // The first time a drone purges a sick tile (the job "k") the game says so, as it kills the healthy crops around it as well, and
    // what's to do after that. Later it's only told when that was the last of the powder, and what's still sick then

    let purgesSeen = null; // how many there had been in the last frame
    let burnsSeen = 0; // and how many hits the roots and the heart had taken, as the powder is for them too

    function watchPurges() {
        const count = state.droneDone.k;
        const burns = R.vineHeads(state).reduce((sum, r) => sum + vineOn(r).hits, 0);
        const left = state.fertilisers[CONFIG.purge];
        const { name } = FERTILISERS[CONFIG.purge];
        const sick = state.tiles.filter((tile) => tile?.sick).length;
        const still = sick ? ` ${plural(sick, 'tile')} ${sick === 1 ? 'is' : 'are'} still sick: dig ${sick === 1 ? 'it' : 'them'} up with the shovel, or buy more in the Shop.` : '';
        const ranOut = left ? '' : ` That was your last ${name}${still ? `.${still}` : ': buy more in the Shop.'}`;
        if (purgesSeen !== null && count > purgesSeen && burns > burnsSeen) {
            say(`A Fertilizer Drone put ${name} on a root: that's a hit, and the vines around it are gone. The crops there wilt.${ranOut}`);
        } else if (purgesSeen === 0 && count > 0) {
            const healthy = state.sickAt === 0 ? ' Your farm is healthy again.' : '';
            const clearing = state.drones.some(({ kind }) => DRONES[kind].clears) ? 'your Tiller Drone clears it' : 'it has to be dug up, by you or a Tiller Drone';
            say(`A Fertilizer Drone purged a sick tile. What grows there and around it wilts in ${duration(CONFIG.purgeMs)}, and then ${clearing}. The next crop there grows slower and is low quality.${healthy}${ranOut}`);
        } else if (purgesSeen !== null && count > purgesSeen && !left) {
            say(`A Fertilizer Drone purged a sick tile.${ranOut}`);
        }
        purgesSeen = count;
        burnsSeen = burns;
    }

    // The drones and their charging stations

    function buyDrone(id) {
        const isFirst = state.dronesMade === 0;
        if (act('r', id)) {
            say(`You got ${aOrAn(DRONES[id].name)}. It starts work in a moment.`);
            if (isFirst) {
                const { jobs } = DRONES[id];
                let how = ` ${droneText(id)}.`;
                if (jobs.includes('p')) how = ' On each tile it plants the crop you last planted there again, with your seeds.';
                else if (jobs.includes('f')) how = ' On each tile it puts the fertilizer you last put there again after the harvest, from yours.';
                openTip('plan');
                toast(`Your first drone is at work!${how} It works until ${duration(CONFIG.droneShiftMs)} after your last move, and charges in the barn after ${number(CONFIG.droneCharge)} jobs.`);
                openTip('drones');
            }
        }
        render();
    }

    function buyCharger(id) {
        if (act('e', id)) say(`You got ${aOrAn(CHARGERS[id].name)}. Drones with a flat battery can charge there now.`);
        render();
    }

    /** The shift: how long the drones go on, or that they wait for the next move. */
    function shiftText(now) {
        const left = state.lastAction + CONFIG.droneShiftMs - now;
        return left > 0 ? `The shift lasts ${duration(left)} more` : 'The shift is over, and your next move starts another';
    }

    /** How many drones are at a charger, and in line for one: whether another would help. Nothing when none are. */
    function chargingText(now) {
        const away = state.drones.filter((drone) => drone.plug !== -1);
        const waiting = away.filter((drone) => drone.chargeFrom > now).length;
        const parts = [away.length > waiting ? `${plural(away.length - waiting, 'drone')} charging` : '', waiting ? `${number(waiting)} waiting for a free charger` : ''].filter(Boolean);
        return LIST.format(parts);
    }

    // ----- The drone plan (see "The drone plan" in farmRules.js): what the drones plant and fertilize on each tile, and where
    // they don't work. The Drone controller, the last of the tools, shows once there's a drone. While planning, the picture shows the
    // plan (drawPlan() in farmScene.js), and the tools and seeds make way for the three parts of it (data-farm-plan-layer)
    // and the brushes for the chosen one. A drag on the farm marks the tiles from corner to corner, and letting go plans all
    // of them in one move ("l"). The right mouse button clears them instead, and Enter does the tile the android stands on.
    // A drag from outside the farm, or two fingers, moves the picture

    const ALL_DRONES = Object.keys(DRONES);
    let isPlanning = false;
    let planDrag = null; // the drag that marks tiles now, for the plan or for the drawing of a greenhouse: {id: its pointerId, from, to: the tiles in two of its corners, isErasing}
    let layer = 'planCrop'; // the part of the plan being drawn: planCrop, planFed or avoid, as on the tiles
    // The brush in each of them: an id, or null to clear. For avoid, the kinds of drones to keep out
    const brushes = { planCrop: 'wheat', planFed: Object.keys(FERTILISERS)[0], avoid: ALL_DRONES };

    const isForAll = (kinds) => kinds.length === ALL_DRONES.length;
    const droneNames = (kinds) => LIST.format(kinds.map((id) => `${DRONES[id].name}s`)); // "Farm Drones and Water Drones"
    const hasDroneFor = (job) => state.drones.some(({ kind }) => DRONES[kind].jobs.includes(job));
    const planName = (id) => (layer === 'planCrop' ? seedCalled(id) : FERTILISERS[id].name);

    /** What the brush puts on the tiles, as the move "l" takes it. */
    function brushValue(isErasing = false) {
        const brush = isErasing ? null : brushes[layer];
        return brush === null && layer === 'avoid' ? [] : brush;
    }

    /** The tiles in the drag now: all of them from one corner to the other. */
    function planArea() {
        if (!planDrag) return [];
        const span = (one, other) => [Math.min(one, other), Math.max(one, other)];
        const [left, right] = span(planDrag.from % CONFIG.stride, planDrag.to % CONFIG.stride);
        const [top, bottom] = span(Math.floor(planDrag.from / CONFIG.stride), Math.floor(planDrag.to / CONFIG.stride));
        return state.tiles.flatMap((tile, i) => {
            const [col, row] = [i % CONFIG.stride, Math.floor(i / CONFIG.stride)];
            return tile && col >= left && col <= right && row >= top && row <= bottom ? [i] : [];
        });
    }

    function planTiles(all, isErasing) {
        const value = brushValue(isErasing);
        isDirty = true;
        // What only grows in a greenhouse is only planned on the tiles that are in one, so a drag can go past its edge
        const tiles = layer === 'planCrop' && value !== null ? all.filter((tile) => !isWrongPlace(tile, value)) : all;
        if (all.length && !tiles.length) {
            say(REFUSED.needsGlass);
        } else if (act('l', tiles, layer, value)) {
            const where = plural(tiles.length, 'tile');
            if (layer === 'avoid') {
                if (value.length) say(`${isForAll(value) ? 'All drones' : droneNames(value)} stay away from ${where} now.`);
                else say(`Every drone can work on ${where} now.`);
            } else if (value === null) {
                say(layer === 'planCrop' ? `The drones plant nothing on ${where} now.` : `The drones put no fertilizer on ${where} now.`);
            } else if (layer === 'planCrop') {
                say(`The drones plant ${planName(value)} on ${where} now.${R.hasSeed(state, value) ? '' : ` You have no seeds for it: get some in ${seedShop(value)}.`}`);
            } else {
                say(`The drones put ${planName(value)} on ${where} now.${state.fertilisers[value] > 0 ? '' : ' You have none of it: buy some in the Shop.'}`);
            }
        }
        render();
    }

    /** What the drones are told about that tile, or '' when it's nothing. */
    function describePlan(tile) {
        const { planCrop, planFed, replant, refeed, avoid } = state.tiles[tile];
        const taken = PLACED.find((id) => state.tiles[tile][id]);
        if (taken) return `A ${placedName(taken)} stands here, so the drones leave this tile alone.`;
        const names = (crop, fed) => LIST.format([crop ? seedCalled(crop) : '', fed ? FERTILISERS[fed].name : ''].filter(Boolean));
        const planned = names(planCrop, planFed);
        const byHand = names(planCrop ? null : replant, planFed ? null : refeed);
        let zone = '';
        if (avoid.length) zone = isForAll(avoid) ? 'No drones work here.' : `These don't work here: ${droneNames(avoid)}.`;
        const isOut = !zone && (planCrop ?? replant) && seedOf(planCrop ?? replant) && isWrongPlace(tile, planCrop ?? replant); // the greenhouse was moved
        if (isOut) zone = `The drones don't plant the ${seedCalled(planCrop ?? replant)}, as it only grows in a greenhouse.`;
        return [planned ? `Planned: ${planned}.` : '', byHand ? `Not planned, but put here by you last: ${byHand}.` : '', zone].filter(Boolean).join(' ');
    }

    /** The line by the brushes when nothing else is said there: the drag, the tile under the mouse, or how the brush works. */
    function planHint() {
        const brush = brushes[layer];
        if (planDrag) {
            const value = brushValue(planDrag.isErasing);
            const where = plural(planArea().length, 'tile');
            if (value === null || value.length === 0) return `Let go to clear ${where}.`;
            return `Let go to ${layer === 'avoid' ? 'make a no-work zone of' : `plan ${planName(value)} on`} ${where}.`;
        }
        const hover = mouse ? scene.tileAt(state, ...mouse) : -1;
        const there = hover === -1 ? '' : describePlan(hover);
        if (there) return there;
        if (layer === 'avoid') {
            if (brush === null) return 'Drag over a no-work zone to let the drones back in.';
            if (isForAll(brush)) return 'Drag over the tiles where no drones should work. You can still work there yourself.';
            const isFarmDroneLeft = !brush.includes('drone') && R.droneCount(state, 'drone') > 0 && brush.some((id) => DRONES.drone.jobs.includes(DRONES[id].jobs[0]));
            return `Drag over the tiles where ${droneNames(brush)} shouldn't work.${isFarmDroneLeft ? ' Your Farm Drones do that job too, so choose them as well to stop it.' : ''}`;
        }
        if (layer === 'planCrop') {
            if (brush === null) return 'Drag over the tiles where the drones should plant nothing, until you plan or plant something there again.';
            if (hasDroneFor('p')) return `Drag over the tiles where the drones should plant ${planName(brush)}.${R.needsGlass(state, brush) ? ' It only grows in a greenhouse.' : ''}`;
            return 'You have no drone that plants yet. A Farm Drone or a Planter Drone does.';
        }
        if (brush === null) return 'Drag over the tiles that should get no fertilizer, until you plan or put some there again.';
        return hasDroneFor('f') ? `Drag over the tiles that should always get ${planName(brush)}.` : 'Only a Fertilizer Drone puts fertilizer down, and you have none yet. You can plan for it already.';
    }

    /** Chooses a brush: an id, "all" or "clear". One kind of drone joins the others that are chosen, or leaves them again. */
    function chooseBrush(id) {
        if (id === 'clear') {
            brushes[layer] = null;
        } else if (layer !== 'avoid') {
            brushes[layer] = id;
        } else {
            const before = brushes.avoid === null || isForAll(brushes.avoid) ? [] : brushes.avoid;
            const kinds = id === 'all' ? [] : ALL_DRONES.filter((kind) => (kind === id) !== before.includes(kind));
            brushes.avoid = kinds.length ? kinds : ALL_DRONES;
        }
        message.until = 0; // so the line says how this one works
        render();
    }

    /** One brush: its picture, name and how many the player has. key: the part of the plan, then the id, "all" or "clear". */
    function makeBrush(key) {
        const id = key.split(':')[1];
        const picture = seedOf(id) ? seedIcon(id) : icon({ clear: 'eraser', all: 'noWork' }[id] ?? id);
        return makePick(picture, () => chooseBrush(id));
    }

    /** What writePick() fills a brush in with: its name, how many the player has, and whether it's chosen. */
    function brushText(id) {
        const brush = brushes[layer];
        const some = (name, count, text, isOn) => ({ name, count: number(count), says: [[text, '']], isOn });
        if (id === 'clear') return { name: layer === 'avoid' ? 'Clear zone' : 'Clear', says: [], isOn: brush === null };
        if (id === 'all') return { name: 'All drones', says: [], isOn: brush !== null && isForAll(brush) };
        if (layer === 'planCrop') return some(seedName(id), state.seeds[id] ?? 0, plural(state.seeds[id] ?? 0, 'seed'), brush === id);
        if (layer === 'planFed') return some(FERTILISERS[id].name, state.fertilisers[id] ?? 0, `${number(state.fertilisers[id] ?? 0)} left`, brush === id);
        const count = R.droneCount(state, id);
        return some(DRONES[id].name, count, `you have ${number(count)}`, brush !== null && !isForAll(brush) && brush.includes(id));
    }

    const planPicks = makePicks(find('plan-row'));

    function renderPlan() {
        find('plan-open').hidden = state.drones.length === 0;
        if (!isPlanning) return;
        if (state.drones.length === 0) { // the last one was sold, so there's nobody to plan for
            setPlanning(false);
            return;
        }
        for (const button of layerButtons) button.setAttribute('aria-pressed', String(button.dataset.farmPlanLayer === layer));
        const open = {
            planCrop: [...Object.keys(CROPS).filter((id) => R.isUnlocked(state, id)), ...strainIds()],
            planFed: handFertilisers.filter((id) => R.isOnSale(state, id)),
            avoid: ['all', ...ALL_DRONES.filter((id) => R.isDroneOnSale(state, id))],
        }[layer];
        fillList(find('plan-brushes'), [...open, 'clear'].map((id) => `${layer}:${id}`), makeBrush, (button, key) => writePick(button, brushText(key.split(':')[1])));
        planPicks.update();
    }

    function setPlanning(isOn) {
        if (isOn === isPlanning) return;
        if (isOn) goHome();
        if (isOn) setDrafting(false);
        isPlanning = isOn;
        if (isOn) {
            tipDone('plan');
            if (seedOf(seed)) brushes.planCrop = seed; // what's in the hand is most likely what's planned first
            if (fertiliser) brushes.planFed = fertiliser;
        }
        const layerButton = layerButtons.find((button) => button.dataset.farmPlanLayer === layer);
        swapTools(['plan-tools', 'plan'], isOn, () => (isOn ? layerButton : find('plan-open')));
        if (isOn) planPicks.roll(layerButton);
    }

    /**
     * Shows those parts of the page (by their data-farm- name) instead of the tools, or the tools again, with the whole farm in the picture while they
     * aren't there. For the drone plan and the drawing of a greenhouse, where a drag marks tiles. newFocus(): what gets the focus when the button that had it is gone.
     */
    function swapTools(parts, isOn, newFocus) {
        closeRows(); // which gives the focus back to the button that opened one
        const hadFocus = (isOn ? ['tools'] : parts).some((name) => find(name).contains(document.activeElement));
        planDrag = null;
        gripTile = null; // the grip is for the tools
        message.until = 0;
        root.classList.toggle('is-planning', isOn);
        find('tools').hidden = isOn;
        for (const name of parts) find(name).hidden = !isOn;
        render();
        sizePicture(); // they don't take the same room as the tools
        scene.fit(state, true, isOn);
        if (hadFocus) newFocus().focus({ preventScroll: true });
    }

    const layerButtons = [...root.querySelectorAll('[data-farm-plan-layer]')];
    for (const button of layerButtons) {
        button.addEventListener('click', () => {
            const isOther = layer !== button.dataset.farmPlanLayer;
            layer = button.dataset.farmPlanLayer;
            message.until = 0;
            render();
            if (isOther) planPicks.roll(button);
        });
    }
    find('plan-open').addEventListener('click', () => setPlanning(true));
    find('plan-done').addEventListener('click', () => setPlanning(false));
    find('drones-plan').addEventListener('click', () => { // in Drones
        find('drones-plan').closest('dialog').close();
        setPlanning(true);
    });
    document.addEventListener('keydown', (event) => {
        if (event.key !== 'Escape' || !isMarking() || document.querySelector('dialog[open]')) return;
        if (!planDrag) {
            setPlanning(false);
            setDrafting(false);
            return;
        }
        planDrag = null; // nothing is planned or drawn when it's let go now
        render();
        isDirty = true;
    });

    // ----- Drawing a greenhouse: a custom one (see "Greenhouses" in farmRules.js) is drawn on the farm before it's built, in the same way as the drone
    // plan. The brushes draw a rectangle or a circle from corner to corner, one drag after the other, so an L is two rectangles, and the eraser and the
    // right mouse button take tiles out again. Nothing is paid for before Build is pressed. The picture shows it as it would stand there, with what's in the way
    // in red, and the line what it costs and uses. A drawing that isn't built is kept while the page is open.
    // One that stands already is changed in the same way (Edit under Power): it's in the drawing from the start, and Build is Rebuild

    let isDrafting = false;
    let brush = 'box'; // or 'round' or 'erase'
    const drawing = new Set(); // the tiles that are drawn
    let drawn = null; // what lookAtDraft() found the last time
    let editing = -1; // the first tile of the greenhouse that's being changed, or -1 for a new one. Not its number, as that changes when one is moved up or taken down
    let kept = []; // the drawing of a new one, while another is being changed
    const editedPlace = () => (editing === -1 ? -1 : state.greenhouses.findIndex((house) => house.at === editing));
    const isMarking = () => isPlanning || isDrafting; // a drag on the farm marks tiles now

    const canDraft = () => R.isOpen(state, CUSTOM) && R.customCount(state) < CONFIG.customGlass.most;

    /** The tiles in the drag now. A circle has the ones with their middle inside it, so it goes up in steps. */
    function draftArea() {
        const tiles = planArea();
        if (brush !== 'round' || !planDrag) return tiles;
        const [wide, high, left, top] = dragSize();
        const isIn = (n, long) => (((n + 0.5) * 2 - long) / long) ** 2;
        return tiles.filter((tile) => isIn(tile % CONFIG.stride - left, wide) + isIn(Math.floor(tile / CONFIG.stride) - top, high) <= 1);
    }

    /** How many tiles the drag is across and down, and the column and row it starts at. */
    function dragSize() {
        const [cols, rows] = [(tile) => tile % CONFIG.stride, (tile) => Math.floor(tile / CONFIG.stride)].map((of) => [of(planDrag.from), of(planDrag.to)]);
        return [cols, rows].map(([one, other]) => Math.abs(one - other) + 1).concat(Math.min(...cols), Math.min(...rows));
    }

    /** Those tiles as a greenhouse: its first tile and its shape, as the rules have them. */
    function shapeOf(tiles) {
        const rows = [];
        const sorted = [...tiles].sort((one, other) => one - other);
        const [at] = sorted;
        const [firstCol, firstRow] = [at % CONFIG.stride, Math.floor(at / CONFIG.stride)];
        for (const tile of sorted) {
            const [col, row] = [tile % CONFIG.stride - firstCol, Math.floor(tile / CONFIG.stride) - firstRow];
            while (rows.length <= row) rows.push([]);
            const last = rows[row].at(-1);
            if (last && last[0] + last[1] === col) last[1]++;
            else rows[row].push([col, 1]);
        }
        return { at, shape: rows };
    }

    /** The tiles with something in the way of a greenhouse there. number: the one that's being moved, or -1. */
    function inTheWay(at, number, shape) {
        const tiles = R.glassTiles(state, at, shape).filter((tile) => tile !== -1);
        const inside = new Set(tiles);
        const giants = R.giants(state);
        const isCut = (corner) => [0, 1, 2].some((rows) => [0, 1, 2].some((cols) => !inside.has(R.beside(state, corner, cols, rows))));
        return tiles.filter((tile) => {
            const { vine } = state.tiles[tile];
            return vine || ![-1, number].includes(R.houseOf(state, tile)) || CONFIG.outdoors.some((id) => state.tiles[tile][id]) || (giants[tile] !== -1 && isCut(giants[tile]));
        });
    }

    /**
     * Looks at the drawing as it is now, with the drag that's going on: null when there's nothing, or {at, shape, count: its tiles, cost, uses: kW,
     * why: what's wrong with it, or null, bad: the tiles in the way, isSame: whether the one that's being changed looks like that now}. cost is less
     * than 0 when that one gives coins back. The shape is the same one until it changes, as the picture works out how to draw it only once.
     */
    function lookAtDraft() {
        const tiles = new Set(drawing);
        const isErasing = planDrag?.isErasing || brush === 'erase';
        for (const tile of draftArea()) {
            if (isErasing) tiles.delete(tile);
            else tiles.add(tile);
        }
        if (!tiles.size) {
            drawn = null;
            return;
        }
        const { at, shape } = shapeOf(tiles);
        const same = JSON.stringify(shape) === JSON.stringify(drawn?.shape) ? drawn.shape : shape;
        const isApart = same.some((pieces) => !pieces.length); // a whole row with nothing in it, which the rules don't take as a shape at all
        const place = editedPlace();
        const house = state.greenhouses[place];
        const why = isApart ? R.cantGlass(state, at, place, same) ?? 'glassApart' : R.cantDraw(state, at, same, place);
        const cost = house ? R.redrawCost(house, same) : R.customCost(same);
        const isSame = house?.at === at && JSON.stringify(house.shape) === JSON.stringify(same);
        drawn = { at, shape: same, count: tiles.size, cost, uses: R.usesOf({ shape: same }), why, bad: why ? inTheWay(at, place, same) : [], isSame };
    }

    function draftTiles(tiles, isErasing) {
        isDirty = true;
        for (const tile of tiles) {
            if (isErasing) drawing.delete(tile);
            else drawing.add(tile);
        }
        message.until = 0; // the line says what it is now
        render();
    }

    /** The line while drawing: what letting go does, what's drawn and what's wrong with it, or how the brush works. */
    function draftHint() {
        lookAtDraft();
        const isNew = editing === -1;
        const name = `greenhouse ${editedPlace() + 1}`;
        const size = drawn && `${plural(drawn.count, 'tile')} and ${number(drawn.uses)} kW`;
        const all = !drawn ? 'nothing' : isNew ? `${plural(drawn.count, 'tile')}, ${plural(drawn.cost, 'coin')} and ${number(drawn.uses)} kW`
            : `${size}, ${drawn.cost > 0 ? `for ${plural(drawn.cost, 'coin')}` : drawn.cost < 0 ? `and you get ${plural(-drawn.cost, 'coin')} back` : 'for free'}`;
        if (planDrag) {
            const [wide, high] = dragSize();
            const isErasing = planDrag.isErasing || brush === 'erase';
            return `Let go to ${isErasing ? 'erase' : 'draw'} ${wide}×${high}${brush === 'round' ? ' in a circle' : ''}. That makes it ${all}.`;
        }
        if (!drawn && !isNew) return `Nothing is left of ${name}. Draw it again, or press Start over to get it back as it was.`;
        if (!drawn) {
            if (brush === 'erase') return 'There is nothing to erase yet. Choose Rectangle or Circle and draw your greenhouse first.';
            return `Drag on the farm to draw ${brush === 'round' ? 'a circle' : 'a rectangle'}. Draw more over it or beside it for other shapes, and what grows there stays.`;
        }
        if (drawn.why) return REFUSED[drawn.why];
        if (drawn.isSame) return `This is ${name} now: ${size}. Draw more onto it, or take tiles out with the Eraser. What grows there stays.`;
        const missing = drawn.cost - state.coins;
        return `${isNew ? 'Your' : 'The new'} greenhouse: ${all}.${missing > 0 ? ` You need ${plural(missing, 'more coin')}.` : ''}`;
    }

    const draftBrushes = [...root.querySelectorAll('[data-farm-draft-brush]')];

    function renderDrawing() {
        if (!isDrafting) return;
        if (editing === -1 ? !canDraft() : editedPlace() === -1) { // the game was reset, or that greenhouse was taken down
            setDrafting(false);
            return;
        }
        for (const tile of drawing) if (!state.tiles[tile]) drawing.delete(tile);
        lookAtDraft();
        for (const button of draftBrushes) button.setAttribute('aria-pressed', String(button.dataset.farmDraftBrush === brush));
        find('draft-clear').disabled = editing === -1 ? drawing.size === 0 : Boolean(drawn?.isSame);
        find('draft-build').disabled = !drawn || drawn.why !== null || drawn.isSame || state.coins < drawn.cost;
        put('draft-build', editing === -1 ? 'Build' : 'Rebuild');
        find('draft-tools').setAttribute('aria-label', editing === -1 ? 'Draw a greenhouse' : `Edit greenhouse ${editedPlace() + 1}`);
    }

    /** Puts those tiles in the drawing instead of what's there. */
    function redraw(tiles) {
        drawing.clear();
        for (const tile of tiles) drawing.add(tile);
    }

    /** The tiles of the greenhouse that's being changed, as it stands. */
    function editedTiles() {
        const { at, shape } = state.greenhouses[editedPlace()];
        return R.glassTiles(state, at, shape);
    }

    /** at: the first tile of the custom greenhouse to change, or -1 to draw a new one. */
    function setDrafting(isOn, at = -1) {
        if (isOn === isDrafting && (!isOn || at === editing)) return;
        if (isOn) setPlanning(false);
        if (editing !== -1) redraw(kept);
        editing = isOn ? at : -1;
        if (editing !== -1) {
            kept = [...drawing];
            redraw(editedTiles());
        }
        isDrafting = isOn;
        if (isOn) {
            tool = 'hand';
            moving = aim = -1;
            brush = 'box';
        }
        swapTools(['draft-tools'], isOn, () => (isOn ? draftBrushes[0] : buildButton));
    }

    /** Builds what's drawn, or changes the greenhouse that's being changed to it. */
    function buildDraft() {
        lookAtDraft();
        const place = editedPlace();
        const isNew = editing === -1;
        const result = drawn && (isNew ? act('glass', drawn.at, drawn.shape) : act('redraw', drawn.at, place, drawn.shape));
        if (!result) {
            render();
            return;
        }
        if (isNew) drawing.clear();
        setDrafting(false);
        scene.work('hoe');
        const step = Math.ceil(result.tiles.length / 60); // a big one would be a storm of soil
        result.tiles.forEach((tile, n) => { if (n % step === 0) scene.burst(tile, 'soil'); });
        const n = isNew ? state.greenhouses.length - 1 : place;
        if (result.coins) scene.float(middleTile(state.greenhouses[n]), `${result.coins > 0 ? '+' : '−'}${number(Math.abs(result.coins))}`);
        sayStands(n, isNew, 'has its new shape');
        render();
    }

    for (const button of draftBrushes) {
        button.addEventListener('click', () => {
            brush = button.dataset.farmDraftBrush;
            message.until = 0;
            render();
        });
    }
    find('draft-clear').addEventListener('click', () => {
        redraw(editing === -1 ? [] : editedTiles()); // or as it stands
        message.until = 0;
        render();
        draftBrushes[0].focus({ preventScroll: true }); // this one can't be pressed now
    });
    find('draft-build').addEventListener('click', buildDraft);
    find('draft-close').addEventListener('click', () => setDrafting(false));

    // Drones: its button by the Market shows while there's a drone. Its popup is like choosing a character in a game: the chosen one is big in the
    // middle (hero), with how it's doing, its upgrades and its paint around it, and all of them are squares under it, a group for each kind (the moves
    // "u", "i" and "z", see "One drone" in farmRules.js). A colour is only tried on until Paint is pressed at the bottom, as it's paid each time and
    // what's under it is lost, and selling asks there first. Only written while it's open

    const UPGRADES = CONFIG.droneUpgrades;
    const SKINS = CONFIG.droneSkins;
    const JOBS = [['h', 'Harvested'], ['t', 'Tilled'], ['p', 'Planted'], ['x', 'Weeded'], ['f', 'Fertilized'], ['w', 'Watered'], ['k', 'Purged'], ['v', 'Vines cut']]; // in the order they're shown
    // What grows on the tile under the big one, from the first crops, so nothing the player hasn't met yet. The rest of the tile is farm.css', by its kind
    const UNDER = { drone: ['wheat', 'carrot', 'radish', 'wheat'], harvestDrone: ['wheat', 'wheat', 'wheat', 'wheat'], waterDrone: ['carrot', 'radish', 'carrot', 'radish'], weedDrone: ['wheat', 'carrot', 'wheat', 'carrot'], feedDrone: ['radish', 'carrot', 'radish', 'carrot'] };
    let chosenDrone = null; // the number of the one that's shown
    let droneAsk = null; // what the bottom asks about: {sell: true}, or {skin} for the one that's tried on (null: its own colour), or null for nothing
    let droneSaid = ''; // or what was just done, until something else is pressed

    const droneName = (drone) => `${DRONES[drone.kind].name} #${drone.no}`;
    const theDrone = () => state.drones.find((drone) => drone.no === chosenDrone);
    const skinName = (skin) => SKINS[skin]?.name ?? 'Own color';
    const isTryingPaint = () => droneAsk !== null && !droneAsk.sell;
    const dronePopup = find('drones').closest('dialog');

    /** 1.5 s: a time that's shorter than duration() can tell apart. */
    const shortTime = (ms) => `${number(Math.round(ms / 10) / 100)} s`;

    /** A drone's icon, painted in that skin (null for its own colour). */
    function droneIcon(kind, skin) {
        const svg = icon(kind);
        const { body, pattern, mark } = SKINS[skin] ?? {};
        if (body) svg.style.setProperty('--drone-body', body);
        if (pattern) {
            svg.style.setProperty('--drone-mark', mark);
            svg.append(icon(pattern === 'stripes' ? 'droneStripes' : 'droneSpots').firstChild);
        }
        return svg;
    }

    /**
     * What a drone is doing: [how full its battery is, 0 to 1, a few words for its square, the line by its name, "out", "resting", "charging" or "line"].
     */
    function droneDoing(drone, now) {
        const { plug, chargeFrom, chargedAt } = drone;
        if (plug === -1) {
            const left = drone.charge / R.droneBattery(drone);
            const isResting = state.lastAction + CONFIG.droneShiftMs <= now;
            return [left, `${Math.round(left * 100)}% battery`, isResting ? 'Its shift is over. Your next move starts another.' : 'Out working.', isResting ? 'resting' : 'out'];
        }
        const where = plug === 0 ? 'the barn' : plug === CONFIG.backpackPlug ? 'your Battery Backpack' : `a ${CHARGERS[state.chargers[plug - 1]].name}`;
        if (chargeFrom > now) return [0, 'in line to charge', `In line to charge in ${where}. Its turn is in ${duration(chargeFrom - now)}.`, 'line'];
        if (chargedAt <= now) return [1, 'fully charged', 'Fully charged, and out again in a moment or with your next move.', 'charging'];
        const full = (now - chargeFrom) / (chargedAt - chargeFrom);
        return [full, `charging, ${Math.floor(full * 100)}%`, `Charging in ${where}. Full in ${duration(chargedAt - now)}.`, 'charging'];
    }

    /** What that level of an upgrade gives the drone. */
    function upgradeGives(drone, id, level) {
        const percent = UPGRADES[id].levels[level];
        if (id === 'battery') return plural(Math.floor(CONFIG.droneCharge * percent / 100), 'job');
        return shortTime(DRONES[drone.kind].every / 2 * percent / 100);
    }

    function upgradeText(drone, id) {
        const level = drone.upgrades[id];
        const what = { battery: 'on a full battery', blades: 'to fly there', tools: 'to do the job' }[id];
        const next = level + 1 < UPGRADES[id].levels.length ? ` → ${upgradeGives(drone, id, level + 1)}` : '';
        return `${upgradeGives(drone, id, level)}${next} ${what}`;
    }

    /** How fast the drone is, from 0 to 1, where 1 is one of its kind with every upgrade. */
    function droneSpeed(drone) {
        const { every } = DRONES[drone.kind];
        const best = ['blades', 'tools'].reduce((ms, id) => ms + Math.floor(Math.floor(every / 2) * UPGRADES[id].levels.at(-1) / 100), 0);
        return Math.min(1, best / R.droneEvery(drone));
    }

    const droneSquare = () => find('drones').querySelector('[aria-pressed="true"]');
    const paintButton = (skin) => [...find('drone-skins').children].find((item) => item.dataset.key.split(':')[1] === (skin ?? ''))?.firstElementChild;

    /** Shows that drone. What the bottom asked about the one before is forgotten, so it's never answered for this one. */
    function chooseDrone(no) {
        chosenDrone = no;
        droneAsk = null;
        droneSaid = '';
        render();
        droneSquare()?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }

    function upgradeDrone(id, button) {
        const drone = theDrone();
        if (drone && act('u', drone.no, id)) {
            droneSaid = `${droneName(drone)} got: ${UPGRADES[id].name}.`;
            say(droneSaid);
        }
        render();
        if (button.hidden || button.disabled) droneSquare()?.focus(); // it can't be pressed again
    }

    /** Tries that skin on (null: its own colour). The same one again, or the one it already has, takes it off again. */
    function tryPaint(skin) {
        const drone = theDrone();
        if (!drone) return;
        const isAgain = isTryingPaint() && droneAsk.skin === skin;
        droneAsk = isAgain || drone.skin === skin ? null : { skin };
        droneSaid = '';
        render();
    }

    /** The bottom's question is answered with no: the focus goes back to where it came from, as its button goes away. */
    function dropDroneAsk() {
        const before = droneAsk;
        droneAsk = null;
        render();
        (before?.sell ? find('drone-sell') : paintButton(before?.skin ?? null))?.focus();
    }

    /** And with yes. */
    function doDroneAsk() {
        const drone = theDrone();
        if (!drone || !droneAsk) return;
        const { sell: isSelling, skin } = droneAsk;
        const n = state.drones.indexOf(drone);
        const result = isSelling ? act('z', drone.no) : act('i', drone.no, skin);
        if (!result) return render();
        droneAsk = null;
        droneSaid = isSelling ? `You sold ${droneName(drone)} for ${plural(result.coins, 'coin')}.` : `${droneName(drone)} is painted: ${skin === null ? 'its own color' : skinName(skin)}.`;
        say(droneSaid);
        if (isSelling) chosenDrone = (state.drones[n] ?? state.drones.at(-1))?.no ?? null; // the one after it, so a few can be sold in a row
        render();
        (isSelling ? droneSquare() ?? find('drones-shop') : paintButton(skin))?.focus();
    }

    find('drone-sell').addEventListener('click', () => {
        droneAsk = { sell: true };
        droneSaid = '';
        render();
        find('drone-no').focus(); // Enter once more keeps it
    });
    find('drone-no').addEventListener('click', dropDroneAsk);
    find('drone-yes').addEventListener('click', doDroneAsk);
    find('drones-shop').addEventListener('click', () => {
        dronePopup.close();
        openPopup('shop', 'drones');
    });
    dronePopup.addEventListener('close', () => {
        droneAsk = null;
        droneSaid = '';
    });

    // The arrow keys go from one square to the next, up and down to the closest one in the row over or under it, and show that drone
    find('drones').addEventListener('keydown', (event) => {
        const from = event.target.closest('.farm-fleet-one');
        if (!from) return;
        const all = [...find('drones').querySelectorAll('.farm-fleet-one')];
        const n = all.indexOf(from);
        const way = { ArrowDown: 1, ArrowUp: -1 }[event.key];
        let to = { ArrowRight: all[n + 1], ArrowLeft: all[n - 1], Home: all[0], End: all.at(-1) }[event.key];
        if (way) {
            const at = (one) => one.getBoundingClientRect();
            const [left, top] = [at(from).left, at(from).top];
            const far = (one) => Math.abs(at(one).top - top) * 10 + Math.abs(at(one).left - left); // the closest row first
            to = all.filter((one) => (at(one).top - top) * way > 4).sort((a, b) => far(a) - far(b))[0];
        } else if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        if (!to) return;
        chooseDrone(Number(to.dataset.no));
        droneSquare()?.focus();
    });

    /** The group of squares for that kind, with its name over it. */
    function makeTeam(kind) {
        const team = make('div', '', 'farm-fleet-team');
        const name = `${DRONES[kind].name}s`;
        const list = document.createElement('ul');
        list.setAttribute('aria-label', name);
        team.append(make('h4', DRONES[kind].name.replace(/ Drone$/, '')), list);
        team.firstChild.title = name;
        return team;
    }

    function makeDroneSquare(drone) {
        const button = makeButton('farm-fleet-one', droneIcon(drone.kind, drone.skin), ['farm-fleet-no'], () => chooseDrone(drone.no));
        const bar = make('i', '', 'farm-fleet-charge');
        bar.append(make('i', ''));
        button.append(bar);
        button.dataset.no = drone.no;
        button.querySelector('.farm-fleet-no').textContent = drone.no;
        return button;
    }

    function writeDroneSquare(button, drone, now) {
        const [battery, words, , how] = droneDoing(drone, now);
        const isChosen = drone.no === chosenDrone;
        const label = `${droneName(drone)}, ${words}`;
        const look = how === 'out' && battery < 0.25 ? 'low' : how;
        const width = `${Math.round(battery * 100)}%`;
        if (button.dataset.how !== look) button.dataset.how = look;
        if (button.title !== label) {
            button.title = label;
            button.setAttribute('aria-label', label);
        }
        const fill = button.querySelector('.farm-fleet-charge > i');
        if (fill.style.width !== width) fill.style.width = width;
        button.setAttribute('aria-pressed', String(isChosen));
        button.tabIndex = isChosen ? 0 : -1; // the arrow keys go to the others
    }

    function makeUpgrade(id) {
        const row = make('div', '', 'farm-fleet-upgrade');
        const about = document.createElement('div');
        const levels = make('b', '', 'farm-fleet-levels');
        levels.setAttribute('role', 'img');
        levels.append(...UPGRADES[id].costs.map(() => document.createElement('i')));
        about.append(make('strong', UPGRADES[id].name), ' ', levels, make('p', ''));
        const button = make('button', '', 'casino-btn');
        button.type = 'button';
        button.append(make('b', ''));
        button.addEventListener('click', () => upgradeDrone(id, button));
        row.append(icon(id), about, button, make('span', 'Best there is', 'farm-fleet-best'));
        return row;
    }

    function writeUpgrade(row, id, drone) {
        const [level, price] = [drone.upgrades[id], R.upgradeCost(drone, id)];
        const levels = row.querySelector('.farm-fleet-levels');
        levels.setAttribute('aria-label', `Level ${level} of ${UPGRADES[id].costs.length}`);
        [...levels.children].forEach((dot, n) => dot.classList.toggle('is-had', n < level));
        const text = upgradeText(drone, id);
        const line = row.querySelector('p');
        if (line.textContent !== text) line.textContent = text;
        const button = row.querySelector('button');
        button.hidden = price === null;
        row.querySelector('.farm-fleet-best').hidden = price !== null;
        if (price === null) return;
        button.disabled = state.coins < price;
        button.setAttribute('aria-label', `${plural(price, 'coin')}: buy ${UPGRADES[id].name} for ${droneName(drone)}`);
        setText(button.firstChild, inCoins(price));
    }

    function makePaint(kind, skin) {
        const { body = hbHubFarmScene.droneColour(kind), pattern = '', mark = '' } = SKINS[skin] ?? {};
        const pot = make('i', '', `farm-fleet-colour ${pattern && `is-${pattern}`}`);
        pot.style.setProperty('--colour', body);
        if (mark) pot.style.setProperty('--mark', mark);
        return makeButton('farm-fleet-paint', pot, ['farm-fleet-tag'], () => tryPaint(skin));
    }

    /** The bottom of the popup: what it asks, or else a hint, or what was just done. */
    function writeDroneFoot(drone) {
        const [no, yes, sell] = [find('drone-no'), find('drone-yes'), find('drone-sell')];
        const name = droneName(drone);
        no.hidden = yes.hidden = droneAsk === null;
        sell.hidden = Boolean(droneAsk?.sell);
        const worth = inCoins(R.droneValue(state, drone));
        put('drone-sell', `Sell for ${worth}…`);
        if (!droneAsk) {
            put('drone-asking', droneSaid);
            put('drone-ask-text', droneSaid ? '' : `Press a color to see it on ${name}. It costs nothing until you paint it.`);
        } else if (droneAsk.sell) {
            const percent = R.droneWorth(state, drone);
            const drops = percent > CONFIG.droneValueLeast ? `It drops 1% for every ${duration(CONFIG.droneValueStepMs)} you play, down to ${CONFIG.droneValueLeast}%.` : 'It doesn\'t drop any more.';
            put('drone-asking', `Sell ${name}?`);
            put('drone-ask-text', `Its upgrades and its paint go with it. It's worth ${percent}% of the ${plural(drone.paid, 'coin')} you paid for it. ${drops}`);
            put('drone-no', 'Keep it');
            put('drone-yes', `Sell it for ${worth}`);
            yes.disabled = false;
        } else {
            const cost = SKINS[droneAsk.skin]?.cost ?? 0;
            const short = cost - state.coins;
            put('drone-asking', skinName(droneAsk.skin));
            put('drone-ask-text', short > 0 ? `You're only trying it on. You need ${plural(short, 'more coin')}.`
                : `You're only trying it on. It's only for the looks.${drone.skin === null ? '' : ` It covers ${skinName(drone.skin)}, which costs coins to get back.`}`);
            put('drone-no', 'Put it back');
            put('drone-yes', cost ? `Paint for ${inCoins(cost)}` : 'Paint it for free');
            yes.disabled = short > 0;
        }
    }

    /** isOpening: it's about to be shown, so the browser only has to work out the page once. */
    function renderDrones(isOpening = false) {
        find('drones-open').hidden = state.drones.length === 0;
        if (!dronePopup.open && !isOpening) return;
        const isEmpty = state.drones.length === 0; // the last one was sold
        for (const part of ['drone-about', 'drone-kit', 'drones-all', 'drone-foot']) find(part).hidden = isEmpty;
        find('drones-none').hidden = !isEmpty;
        const hero = find('drone-hero');
        if (isEmpty) {
            Object.assign(hero.dataset, { kind: '', how: 'none' });
            find('drones').replaceChildren();
            find('drone-crops').replaceChildren();
            find('drone-picture').replaceChildren();
            delete find('drone-crops').dataset.shows; // as fillRows() would think they're still there
            delete find('drone-picture').dataset.shows;
            return;
        }
        const now = clock();
        const drone = theDrone() ?? state.drones[0];
        const { kind, no } = drone;
        chosenDrone = no;

        const teams = new Map();
        for (const one of state.drones) teams.set(one.kind, [...(teams.get(one.kind) ?? []), one]);
        fillList(find('drones'), Object.keys(DRONES).filter((id) => teams.has(id)), makeTeam, (team, id) => {
            const ones = new Map(teams.get(id).map((one) => [`${one.no}:${one.skin}`, one])); // painted, it gets a new square with a new picture
            fillList(team.lastChild, [...ones.keys()], (key) => makeDroneSquare(ones.get(key)), (button, key) => writeDroneSquare(button, ones.get(key), now));
        });
        const count = (...hows) => state.drones.filter((one) => hows.includes(droneDoing(one, now)[3])).length;
        put('drones-sum', [[count('out'), 'out working'], [count('resting'), 'resting'], [count('charging'), 'charging'], [count('line'), 'in line']]
            .filter(([some]) => some).map(([some, what]) => `${number(some)} ${what}`).join(', '));

        const [battery, , doing, how] = droneDoing(drone, now);
        const skin = isTryingPaint() ? droneAsk.skin : drone.skin;
        const picture = find('drone-picture');
        const [shown, looked] = [`${no}`, picture.dataset.shows];
        Object.assign(hero.dataset, { kind, how });
        fillRows('drone-picture', [[kind, skin]], ([id, paint]) => droneIcon(id, paint));
        fillRows('drone-tried', isTryingPaint() ? [[kind, skin]] : [], ([id, paint]) => droneIcon(id, paint)); // on small screens
        fillRows('drone-crops', UNDER[kind] ?? [], icon);
        if (picture.dataset.no === shown && looked !== picture.dataset.shows && !isStill() && hbHubEffects.level !== 'maxPerformance') { // a small hop in its new colour
            picture.animate([{ transform: 'none' }, { transform: 'scale(1.06, 0.92)' }, { transform: 'translateY(-12px) scale(0.98, 1.04)' }, { transform: 'none' }], { duration: 340, easing: 'ease-out' });
        }
        picture.dataset.no = shown;
        put('drone-name', DRONES[kind].name);
        put('drone-number', `#${no}`);
        put('drone-status', doing);
        const full = R.droneBattery(drone);
        put('drone-charge', `${number(Math.floor(battery * full))} / ${plural(full, 'job')}`);
        find('drone-fill').style.width = `${battery * 100}%`;
        put('drone-speed', `${shortTime(R.droneEvery(drone))} a job`);
        find('drone-speed-fill').style.width = `${droneSpeed(drone) * 100}%`;
        const did = JOBS.filter(([job]) => Object.hasOwn(drone.did, job) && (job !== 'k' || R.has(state, 'purgeTank') > 0) && (job !== 'v' || drone.did.v > 0));
        fillRows('drone-stats', [
            ['Jobs done', number(R.sumOf(drone.did))],
            ...(did.length > 1 ? did.map(([job, label]) => [label, number(drone.did[job]), true]) : []),
            ['Last job', drone.job ? `${JOBS.find(([job]) => job === drone.job)[1]} ${duration(now - drone.done)} ago` : 'None yet'],
            ['Bought', `after ${playingTime(drone.since)}`],
        ], ([what, much, isHalf]) => {
            const row = make('div', '', isHalf ? 'is-half' : '');
            row.append(make('dt', what), make('dd', much));
            return row;
        });

        fillList(find('drone-upgrades'), Object.keys(UPGRADES), makeUpgrade, (row, id) => writeUpgrade(row, id, drone));
        const skinOf = (key) => key.split(':')[1] || null;
        fillList(find('drone-skins'), [null, ...Object.keys(SKINS)].map((id) => `${kind}:${id ?? ''}`), (key) => makePaint(kind, skinOf(key)), (button, key) => {
            const id = skinOf(key);
            const cost = SKINS[id]?.cost ?? 0;
            const [isOn, isTried] = [drone.skin === id, isTryingPaint() && skin === id];
            const label = `${skinName(id)}, ${isOn ? 'on now' : cost ? plural(cost, 'coin') : 'free'}`;
            button.setAttribute('aria-pressed', String(skin === id));
            button.classList.toggle('is-dear', !isOn && state.coins < cost);
            if (button.title !== label) {
                button.title = label;
                button.setAttribute('aria-label', label);
            }
            write(button, { 'farm-fleet-tag': isOn ? 'On now' : isTried ? 'Trying' : priceTag(cost) });
        });
        writeDroneFoot(drone);
    }

    // The android: its button by the Market shows once its paint jobs are unlocked. Its popup is the workshop where it gets dressed: it
    // stands there from the front, and from behind in the mirror, with a hook for each thing it can have on or off (the move "wear"), a peg for each hat
    // (the move "hat") and a can for each paint job (the move "paint"). What's the player's goes on when it's pressed. What isn't is only tried on, which
    // costs nothing and nobody else sees, until Buy is pressed at the bottom. Only written while it's open

    const PAINTS = CONFIG.androidSkins;
    const HATS = CONFIG.androidHats;
    const CHEAPEST_LOOK = Math.min(...[...Object.values(PAINTS), ...Object.values(HATS)].map(({ cost }) => cost));
    // What it can have on or off: its picture and name, what it does, and what's said when it's put on and taken off
    const WEAR = {
        light: {
            icon: 'nightLight', name: 'Light at night', text: 'Your android lights up the farm around it in the dark',
            said: ['Your android lights up in the dark again.', 'Your android doesn\'t light up in the dark any more.'],
        },
        boots: {
            icon: 'boots', name: SHOP.boots.name, text: SHOP.boots.text,
            said: ['Your Jump Boots are on. You walk 50% faster.', 'Your Jump Boots are off. You walk at the usual speed.'],
        },
        backpack: {
            icon: 'backpack', name: SHOP.backpack.name, text: SHOP.backpack.text,
            said: ['Your Battery Backpack is on. The drones can charge at your back.', 'Your Battery Backpack is off. The drones only charge at the other chargers now.'],
        },
    };
    // The hats and the paint jobs, by their move. list: where they are in the page. all: their names and prices. own: what the one it comes with is
    // called (its id is null). now, mine: the one that's on, and the ones that have been bought. said: what's said when it's put on
    const WARDROBE = {
        hat: { list: 'android-hats', all: HATS, own: 'Straw Hat', now: () => state.hat, mine: () => state.hats, said: (hat) => `Your android has a new look: ${HATS[hat]?.name ?? 'Straw Hat'}.` },
        paint: { list: 'android-skins', all: PAINTS, own: 'Plain white', now: () => state.skin, mine: () => state.skins, said: (skin) => (skin === null ? 'Your android is plain white again.' : `Your android is painted: ${PAINTS[skin].name}.`) },
    };
    let fitting = null; // what was pressed last, which the line at the bottom is about: {kind: "wear", "hat" or "paint", id}
    let isTrying = false; // and whether that's only tried on

    /** Whether that hat or paint job is the player's. */
    const isLookMine = (kind, id) => id === null || WARDROBE[kind].mine().includes(id);

    /** The hat or the paint job it has on in the popup: the one that's tried on, or else its own. */
    const lookShown = (kind) => (isTrying && fitting.kind === kind ? fitting.id : WARDROBE[kind].now());

    /** Draws on that canvas when what it shows (key) has changed, and gives back whether it had. */
    function drawOnce(canvas, key, draw) {
        const shows = JSON.stringify(key);
        if (canvas.dataset.shows === shows) return false;
        canvas.dataset.shows = shows;
        draw(canvas);
        return true;
    }

    /** Draws the android on that canvas with what it has on in the popup, from the front or from behind. */
    function drawAndroidOn(canvas, away) {
        const [skin, hat] = [lookShown('paint'), lookShown('hat')];
        const [light, boots, backpack] = Object.keys(WEAR).map((what) => R.wears(state, what));
        return drawOnce(canvas, [skin, hat, light, boots, backpack], () => hbHubFarmScene.androidPicture(canvas, { skin: PAINTS[skin], hat, hatLook: HATS[hat], light, boots, backpack, away }));
    }

    function wear(what) {
        const isOn = !R.wears(state, what);
        if (act('wear', what, isOn)) say(WEAR[what].said[isOn ? 0 : 1]);
        fitting = { kind: 'wear', id: what };
        isTrying = false;
        render();
    }

    /** Puts on that hat or that paint job, which buys it when it isn't the player's yet. Gives back whether it's on. */
    function putOnLook(kind, id) {
        const { now, said } = WARDROBE[kind];
        if (now() !== id && act(kind, id)) say(said(id));
        return now() === id;
    }

    /** One of them was pressed: it's put on, or only tried on when it isn't the player's. Pressed again, that one is put back. */
    function pickLook(kind, id) {
        const isAgain = isTrying && fitting.kind === kind && fitting.id === id;
        fitting = isAgain ? null : { kind, id };
        isTrying = !isAgain && !isLookMine(kind, id);
        if (fitting && !isTrying) putOnLook(kind, id);
        render();
    }

    /** The one that was tried on is bought or put back, so its button at the bottom goes away: the focus goes to its place on the wall. */
    function endTrying(isBought) {
        if (!isTrying) return;
        const { kind, id } = fitting;
        if (isBought && !putOnLook(kind, id)) return render();
        isTrying = false;
        if (!isBought) fitting = null;
        render();
        [...find(WARDROBE[kind].list).children].find((item) => item.dataset.key === (id ?? ''))?.firstElementChild.focus();
    }

    find('android-buy').addEventListener('click', () => endTrying(true));
    find('android-undo').addEventListener('click', () => endTrying(false));
    find('android-front').closest('dialog').addEventListener('close', () => {
        fitting = null;
        isTrying = false;
    });

    /** What the line at the bottom says: [the name, the rest]. */
    function fittingText() {
        if (!fitting) return ['Unit 01', 'Press a hat or a can of paint to see how it looks. It costs nothing until you press Buy.'];
        const { kind, id } = fitting;
        if (kind === 'wear') return [WEAR[id].name, WEAR[id].said[R.wears(state, id) ? 0 : 1]];
        const { all, own } = WARDROBE[kind];
        if (!isTrying) return [all[id]?.name ?? own, id === null ? 'It came with your android, so you can always change back to it.' : 'It\'s yours, so you can change back to it for free.'];
        const short = all[id].cost - state.coins;
        return [all[id].name, short > 0 ? `You're only trying it on. You need ${plural(short, 'more coin')} to buy it.` : 'You\'re only trying it on. It\'s only for the looks.'];
    }

    function renderAndroid() {
        const isOpen = R.isPaintOpen(state) && (state.hats.length + state.skins.length > 0 || isInReach(CHEAPEST_LOOK));
        if (isOpen && find('android-open').hidden && !hasOwner()) openTip('paintShop'); // in Story mode it comes with the unlock
        find('android-open').hidden = !isOpen;
        const front = find('android-front');
        if (!isOpen || !front.closest('dialog').open) return;
        find('android-stage').classList.toggle('is-lit', R.wears(state, 'light'));
        drawAndroidOn(find('android-mirror'), true);
        const isStill = hbHubEffects.reducedMotion.matches || hbHubEffects.level === 'maxPerformance';
        if (drawAndroidOn(front, false) && !isStill) { // a small hop in what's new
            front.animate([{ transform: 'none' }, { transform: 'scale(1.05, 0.92)' }, { transform: 'translateY(-14px) scale(0.98, 1.03)' }, { transform: 'scale(1.04, 0.95)' }, { transform: 'none' }], { duration: 380, easing: 'ease-out' });
        }
        fillList(find('android-wear'), Object.keys(WEAR).filter((what) => what === 'light' || R.has(state, what)), (what) => {
            const button = makeButton('farm-look', icon(WEAR[what].icon), ['farm-look-name', 'farm-look-tag'], () => wear(what));
            button.setAttribute('role', 'switch');
            button.title = WEAR[what].text;
            return button;
        }, (button, what) => {
            const isOn = R.wears(state, what);
            button.setAttribute('aria-checked', String(isOn));
            write(button, { 'farm-look-name': WEAR[what].name, 'farm-look-tag': isOn ? 'On' : 'Off' });
        });
        fillLooks('hat', [168, 111], (canvas, hat) => {
            const band = PAINTS[lookShown('paint')]?.band; // the straw hat's goes with the paint
            drawOnce(canvas, [hat, hat === null && band], () => hbHubFarmScene.hatPicture(canvas, hat, HATS[hat], band));
        });
        fillLooks('paint', [168, 126], (canvas, skin) => {
            const [isMine, isOn] = [isLookMine('paint', skin), lookShown('paint') === skin];
            drawOnce(canvas, [isMine, isOn], () => hbHubFarmScene.paintPicture(canvas, PAINTS[skin], isMine || isOn, isOn));
        });

        const [name, text] = fittingText();
        put('android-name', name);
        put('android-text', text);
        const buy = find('android-buy');
        buy.hidden = find('android-undo').hidden = !isTrying;
        if (!isTrying) return;
        const { cost } = WARDROBE[fitting.kind].all[fitting.id];
        put('android-buy', `Buy for ${inCoins(cost)}`);
        buy.disabled = state.coins < cost;
    }

    /**
     * Draws the androids in Credits, each with the paint and the hat it has on in their own game (assets/php/games/farm/credits.php): who made
     * the game with the remote, and each tester under a drone in the colour of one of the shop's. Where they hang is up to farm.css, from
     * --aside (-1 for the one furthest to the left, 1 to the right) and --turn (0, 1, 2 ... from the left).
     */
    function drawCredits() {
        const draw = (canvas, pose) => {
            const { skin, hat } = canvas.dataset;
            return drawOnce(canvas, [skin, hat], () => hbHubFarmScene.androidPicture(canvas, { skin: PAINTS[skin], hat, hatLook: HATS[hat], ...pose }));
        };
        draw(find('credits-maker'), { light: true, held: 'remote', swing: 0.5, turn: 0 });
        const kinds = Object.keys(DRONES);
        [...root.querySelectorAll('[data-farm-tester]')].forEach((canvas, n, all) => {
            if (!draw(canvas, { light: false })) return;
            const drone = icon('liftDrone');
            drone.style.setProperty('--drone-body', hbHubFarmScene.droneColour(kinds[n % kinds.length]));
            canvas.before(drone);
            const { style } = canvas.closest('li');
            style.setProperty('--aside', all.length > 1 ? 2 * n / (all.length - 1) - 1 : 0);
            style.setProperty('--turn', n);
        });
    }

    /** Fills in the hats or the paint jobs, each with a picture that big that draw(canvas, id) draws. */
    function fillLooks(kind, [width, height], draw) {
        const { list, all, own, now } = WARDROBE[kind];
        fillList(find(list), ['', ...Object.keys(all)], (key) => makeButton('farm-look', Object.assign(make('canvas', ''), { width, height }), ['farm-look-name', 'farm-look-tag'], () => pickLook(kind, key || null)), (button, key) => {
            const id = key || null;
            const isOn = lookShown(kind) === id;
            const isMine = isLookMine(kind, id);
            draw(button.querySelector('canvas'), id);
            button.setAttribute('aria-pressed', String(isOn));
            button.classList.toggle('is-dear', !isMine && state.coins < all[key].cost);
            write(button, { 'farm-look-name': all[key]?.name ?? own, 'farm-look-tag': now() === id && isOn ? 'On now' : isMine ? 'Yours' : isOn ? 'Trying it on' : priceTag(all[key].cost) });
        });
    }

    // The Auto Trader ('trader' in the shop, see "The Auto Trader" in farmRules.js): once it's unlocked,
    // what it sells at is under the crops in the Silo popup, and how many it keeps of each seed and fertilizer is a field on
    // that one in the Shop, or in the DNA Lab for a strain's seeds. A change is a move ("o" and "k"), sent when the field is
    // left or Enter is pressed. Only written while its popup is open, and a field being typed in is left alone

    const TRADER_SELL_AT = 120; // the percent in the field before one has been chosen
    // What it sells, and where: the start of the parts' names in the page, the percent in the game, what the move "o" ends with, and
    // what they're called. choice: the percent in the field, also while selling is off
    const SELLING = [
        { part: 'trader', key: 'sellAt', move: [], one: 'crop', all: 'crops', choice: null },
        { part: 'goods-trader', key: 'sellGoodsAt', move: ['goods'], one: 'good', all: 'goods', choice: null },
    ];

    /** A whole number from the field, from 0 up to most, or null when it isn't one. */
    function fieldNumber(field, most) {
        const value = Math.round(Number(field.value));
        return field.value.trim() === '' || !Number.isFinite(value) ? null : Math.min(most, Math.max(0, value));
    }

    function setSellAt(selling) {
        const { part, key, move, one, all } = selling;
        const field = find(`${part}-sell-at`);
        selling.choice = fieldNumber(field, CONFIG.traderPercentMost) ?? selling.choice;
        field.value = String(selling.choice);
        const sellAt = find(`${part}-selling`).checked ? selling.choice : null;
        if (sellAt !== state[key] && act('o', sellAt, ...move)) {
            say(sellAt === null ? `The Auto Trader sells no ${all} now.` : `The Auto Trader sells a ${one} when it pays ${sellAt}% of its usual price or more.`);
        }
        render();
    }

    for (const selling of SELLING) for (const name of ['selling', 'sell-at']) find(`${selling.part}-${name}`).addEventListener('change', () => setSellAt(selling));

    function setKeep(id, field) {
        const count = fieldNumber(field, CONFIG.traderKeepMost);
        if (count !== null && count !== (state.keep[id] ?? 0)) act('k', id, count);
        field.value = String(state.keep[id] ?? 0);
        render();
    }

    /** The name of a seed or a fertilizer, as the barn's rows and the field for how many to keep call it. */
    const keepName = (id) => (isSeed(id) ? `${seedName(id)} seeds` : FERTILISERS[id].name);

    /** Puts the field for how many the Auto Trader keeps of that seed or fertilizer over the buttons of its item in the Shop. */
    function addKeep(item, id) {
        const words = isSeed(id) && !isCrop(id) ? 'Auto make up to' : 'Auto buy up to'; // a strain's seeds are made
        const label = make('label', `${words} `, 'farm-item-keep');
        label.title = 'Your Auto Trader gets what is missing once a minute, if there are coins and room in the barn for it';
        const field = document.createElement('input');
        Object.assign(field, { type: 'number', className: 'casino-input', min: 0, max: CONFIG.traderKeepMost, step: 1, inputMode: 'numeric' });
        field.setAttribute('aria-label', `${words} this many ${keepName(id)}`);
        field.addEventListener('change', () => setKeep(id, field));
        label.append(field);
        item.querySelector('.farm-item-buy').before(label);
        return item;
    }

    /** Fills it in. It's only there with the Auto Trader, and when that can be bought. */
    function writeKeep(item, id) {
        const label = item.querySelector('.farm-item-keep');
        label.hidden = !R.has(state, 'trader') || !R.canKeep(state, id);
        const field = label.querySelector('input');
        if (document.activeElement !== field) field.value = String(state.keep[id] ?? 0);
    }

    /** What it sells at, in the Silo popup and with the goods in the pantry. */
    function renderAutoSell(now) {
        for (const selling of SELLING) {
            const { part, key } = selling;
            const section = find(`${part}-selling`).closest('section');
            section.hidden = !R.has(state, 'trader');
            if (section.hidden || !section.closest('dialog').open) continue;
            selling.choice ??= state[key] ?? TRADER_SELL_AT;
            find(`${part}-selling`).checked = state[key] !== null;
            const field = find(`${part}-sell-at`);
            if (document.activeElement !== field) field.value = String(state[key] ?? selling.choice);
            put(`${part}-next`, state.lastAction + CONFIG.marketAwayMs > now
                ? `It trades next in ${duration(state.roundAt - now)}.`
                : 'It waits for your next move, like the market.');
        }
    }

    // How many of a crop or a good the player keeps back (state.reserve, "Goods" in farmRules.js), which the Auto Trader and all the
    // buttons that sell leave alone. The kitchen and contracts can still use them. It's a field on the crop's plate in the Silo and
    // on the good's shelf in the pantry, once there's something to keep them from or for

    const canReserve = () => R.has(state, 'trader') > 0 || R.hasMachine(state);

    function setReserve(id, field) {
        const count = fieldNumber(field, CONFIG.reserveMost);
        if (count !== null && count !== (state.reserve[id] ?? 0) && act('reserve', id, count)) {
            say(count ? `You keep ${counted(id, count)} back. They aren't sold.` : `You keep no ${manyName(id, 0).toLowerCase()} back any more.`);
        }
        field.value = String(state.reserve[id] ?? 0);
        render();
    }

    /** "Keep [ ]" for that crop or good. */
    function makeReserve(id) {
        const label = make('label', 'Keep ', 'farm-reserve');
        const field = document.createElement('input');
        Object.assign(field, { type: 'number', className: 'casino-input', min: 0, max: CONFIG.reserveMost, step: 10, inputMode: 'numeric' });
        field.setAttribute('aria-label', `Keep this many ${manyName(id, 2).toLowerCase()} back from being sold`);
        field.addEventListener('change', () => setReserve(id, field));
        label.append(field);
        return label;
    }

    function writeReserve(item, id) {
        const label = item.querySelector('.farm-reserve');
        label.hidden = !canReserve();
        const field = label.querySelector('input');
        if (document.activeElement !== field) field.value = String(state.reserve[id] ?? 0);
    }

    // Contracts ('truck' in the shop, see "Contracts" in farmRules.js): its button by the Market shows once the truck is
    // bought. Its popup is the loading station, with three tabs. In the first is a delivery note for each contract to choose from, with a
    // Take button, or only the one the player took: how long it has left, Break, and the truck, with a part for each thing it asks
    // for that fills as they come in, which they do by themselves. While there are neither, it says when the next ones come. New contracts under the
    // notes swaps them all for others, and counts down until it can do that again. In the last tab is
    // each factory with its reputation (see "Reputation" in farmRules.js): a bar, what it does to its contracts and when it falls.
    // Between them is Emergency, from the first outbreak on (see "Outbreaks" in farmRules.js): the farm that needs help, with a note for each job to deliver.
    // Only the tab that's open is written, and only while the popup is

    const PILE = { all: 24, rows: 4 }; // how many of the crops' pictures there's room for across the whole bed, and on top of each other

    let contractsTab = 'orders';
    const showContractsTab = makeTabs('contracts', (name) => {
        contractsTab = name;
        if (isPlaying) renderContracts();
    });

    let contractedBefore = null; // state.contracted the last time render() looked, to tell when a contract is done or has run out
    let lastContract = null; // the contract render() last saw, or that was just taken, to tell about it when it's over

    /** When the market's round number `round` is, as far as can be told now: null while the market stands still. */
    function roundTime(round, now) {
        return state.lastAction + CONFIG.marketAwayMs > now ? state.roundAt + (round - state.rounds - 1) * CONFIG.marketMs : null;
    }

    /** "12 corn, 30 wheat and 8 potatoes", or "5/12 corn, ..." with how much of it is in once it's taken. */
    function contractText({ wants, got }) {
        return LIST.format([...Object.keys(CROPS), ...Object.keys(GOODS)].filter((id) => Object.hasOwn(wants, id))
            .map((id) => `${got ? `${number(got[id])}/` : ''}${counted(id, wants[id])}`));
    }

    /** Thousandths as a percent, rounded down, so a reputation is only 100% when it's full. */
    const percentDown = (thousandths) => `${Math.floor(thousandths / 10)}%`;

    /** What a contract from factory n running out did to its reputation, for the messages, or nothing when it isn't known. */
    const ranOut = (n) => (n === null || n === undefined ? '' : ` Your reputation with ${CONFIG.factories[n].name} is ${percentDown(R.reputation(state, n))} now.`);

    /** What a done contract paid at the end and did to the reputation, for the messages: "The contract from ... is done! ..." */
    const doneText = (contract) => `${contract ? `The contract from ${CONFIG.factories[contract.factory].name}` : 'Your contract'} is done!`
        + (contract ? ` You got the last ${plural(contract.pays - R.contractUpfront(contract), 'coin')}, and your reputation there is ${percentDown(R.reputation(state, contract.factory))} now.` : '');

    function contractMove(kind, n) {
        const contract = kind === 'a' ? state.offers[n] : state.contract;
        if (!contract) return;
        const name = CONFIG.factories[contract.factory].name; // as the Market's tables call them
        if (kind === 'n' && !confirm(`Break the contract from ${name}? It costs a fine of ${plural(R.contractFine(contract), 'coin')} and takes ${percentDown(CONFIG.reputationLoss)} off your reputation there, and what you delivered is gone.`)) return;
        const result = act(...(kind === 'a' ? [kind, n] : [kind]));
        if (result && kind === 'a') {
            lastContract = contract; // it can be done already, from what was in the silo
            scene.takeContract(contract); // so its trucks still come for it then
            const isGoods = Object.keys(contract.wants).some(R.isGood); // it's never both
            const gave = LIST.format(Object.keys(contract.wants).filter((id) => result.gave[id]).map((id) => counted(id, result.gave[id])));
            say(`You took the contract from ${name} and got ${plural(result.coins, 'coin')} upfront. ${gave ? `${gave} went in from your ${isGoods ? 'pantry' : 'silo'}.` : `What ${isGoods ? 'your machines make' : 'you harvest'} for it goes straight in.`}`);
        }
        if (result && kind === 'a' && state.contract) find('contracts-lorry').classList.add('is-arriving');
        if (result && kind === 'n') say(`You broke the contract from ${name} and paid a fine of ${plural(-result.coins, 'coin')}. Your reputation there fell to ${percentDown(R.reputation(state, contract.factory))}. New ones come in a few minutes.`);
        render();
        // The button that was pressed is gone, so what came instead has the focus
        if (result && find('contracts').closest('dialog').open) find(state.contract ? 'contracts-name' : 'contracts-none-title').focus({ preventScroll: true });
    }

    find('contracts-break').addEventListener('click', () => contractMove('n'));
    find('contracts-fresh').addEventListener('click', () => {
        if (act('fresh')) {
            say(`The factories sent ${number(state.offers.length)} new contracts.`);
            find('contracts-scroll').scrollTop = 0;
        }
        render();
        if (find('contracts').closest('dialog').open) root.querySelector('[data-farm-contracts-tab="orders"]').focus({ preventScroll: true }); // the button has to wait now, and can't have the focus
    });
    find('contracts-lorry').addEventListener('animationend', (event) => event.currentTarget.classList.remove('is-arriving'));

    /** Writes the text in that part of the card, when it's new. */
    function putIn(card, part, text) {
        setText(card.querySelector(`.${part}`), text);
    }

    /** What a contract asks for, in the order of the Shop. */
    const wantedIn = ({ wants }) => [...Object.keys(CROPS), ...WARES].filter((id) => Object.hasOwn(wants, id));

    /** A contract to choose: a delivery note, with what it pays and Take on the stub. key: "offer", its number and the factory. */
    function makeOrder(key) {
        const [, n, factory] = key.split(':');
        const card = make('div', '', 'farm-order');
        const head = make('div', '', 'farm-order-head');
        head.append(icon(CONFIG.factories[factory].icon), make('h3', CONFIG.factories[factory].name), make('p', '', 'farm-order-known'));
        const stub = make('div', '', 'farm-order-stub');
        const button = make('button', 'Take', 'casino-btn');
        button.type = 'button';
        button.addEventListener('click', () => contractMove('a', Number(n)));
        stub.append(make('p', '', 'farm-order-pays'), make('p', '', 'farm-order-terms'), button);
        card.append(head, make('ul', '', 'farm-order-wants'), stub);
        return card;
    }

    function writeOrder(card, offer) {
        const ids = wantedIn(offer);
        putIn(card, 'farm-order-known', `Reputation ${percentDown(R.reputation(state, offer.factory))}`);
        putIn(card, 'farm-order-pays', inCoins(offer.pays));
        putIn(card, 'farm-order-terms', `${inCoins(R.contractUpfront(offer))} upfront, ${plural(offer.rounds, 'minute')}`);
        fillList(card.querySelector('.farm-order-wants'), ids, (id) => {
            const row = make('div', '');
            row.append(icon(id), make('span', '', 'farm-order-want'), make('span', '', 'farm-order-have'));
            return row;
        }, (row, id) => {
            putIn(row, 'farm-order-want', counted(id, offer.wants[id]));
            putIn(row, 'farm-order-have', `you have ${number(inStore(id))}`);
            row.classList.toggle('is-enough', inStore(id) >= offer.wants[id]);
        });
        const button = card.querySelector('button');
        button.classList.toggle('casino-btn-primary', ids.every((id) => inStore(id) >= offer.wants[id])); // it's done as soon as it's taken
        const label = `Take the contract from ${CONFIG.factories[offer.factory].name} for ${contractText(offer)}`;
        if (button.getAttribute('aria-label') !== label) button.setAttribute('aria-label', label);
    }

    /** One part of the truck's bed: a pile of what goes in it, and its name and how much is in on the side of the bed. key: "hold:" and what it is. */
    function makeHold(key) {
        const hold = make('div', '', 'farm-hold');
        const pile = make('div', '', 'farm-hold-pile');
        pile.setAttribute('aria-hidden', 'true');
        const side = make('div', '', 'farm-hold-side');
        side.append(make('span', wareName(key.split(':')[1]), 'farm-hold-name'), make('span', '', 'farm-hold-count'));
        hold.append(pile, side);
        return hold;
    }

    function writeHold(hold, id, { wants, got }) {
        const across = Math.floor(PILE.all / Object.keys(wants).length);
        const most = across * PILE.rows;
        const isFull = got[id] >= wants[id];
        const shown = isFull ? most : Math.min(most - 1, Math.ceil(got[id] / wants[id] * most)); // it only looks full when it is
        const pile = hold.querySelector('.farm-hold-pile');
        pile.style.setProperty('--across', across);
        while (pile.children.length > shown) pile.lastChild.remove();
        while (pile.children.length < shown) {
            const n = pile.children.length;
            const row = Math.floor(n / across); // from the bottom up
            const one = icon(id);
            one.style.gridArea = `${PILE.rows - row} / ${n % across + 1}`;
            one.style.translate = `${row % 2 ? 26 : -10}% ${(n * 29) % 17 - 8}%`; // so they lie between the ones under them
            one.style.rotate = `${(n * 47) % 50 - 25}deg`;
            pile.append(one);
        }
        hold.classList.toggle('is-full', isFull);
        putIn(hold, 'farm-hold-count', `${number(got[id])} / ${number(wants[id])}`);
    }

    /** New contracts: only there with the contracts to choose from, and it says how long it is until it can be pressed again. */
    function writeFresh(now) {
        const button = find('contracts-fresh');
        button.hidden = contractsTab !== 'orders' || state.offers.length === 0;
        const rounds = state.freshAt - state.rounds;
        const at = roundTime(state.freshAt, now);
        button.disabled = rounds > 0;
        put('contracts-fresh', rounds > 0 ? `New contracts in ${duration(at === null ? rounds * CONFIG.marketMs : at - now)}` : 'New contracts');
    }

    /** The one that was taken: its note, with the time that's left, and the truck. */
    function writeContract(contract, now) {
        const { name, icon: picture } = CONFIG.factories[contract.factory];
        const at = roundTime(contract.until, now);
        const fine = R.contractFine(contract);
        const box = find('contracts-icon');
        if (box.dataset.icon !== picture) box.replaceChildren(icon(picture));
        box.dataset.icon = picture;
        put('contracts-name', name);
        put('contracts-pays', `Pays ${inCoins(contract.pays - R.contractUpfront(contract))} more when all of it is in`);
        put('contracts-left', at === null ? 'The time stands still until your next move' : `${duration(at - now)} left`);
        const left = at === null ? contract.until - state.rounds : (at - now) / CONFIG.marketMs;
        find('contracts-time').style.width = `${Math.min(100, Math.max(0, left / (contract.rounds ?? CONFIG.contractRounds) * 100))}%`;
        const stop = find('contracts-break');
        put('contracts-break', `Break for ${inCoins(fine)}`);
        stop.disabled = state.coins < fine;
        stop.setAttribute('aria-label', `Break the contract from ${name} for a fine of ${plural(fine, 'coin')}`);
        fillList(find('contracts-holds'), wantedIn(contract).map((id) => `hold:${id}`), makeHold, (hold, key) => writeHold(hold, key.split(':')[1], contract));
    }

    /** A factory's reputation: its picture, name and number, the bar, with a part for each contract it takes to fill, and what it does. key: "reputation:" and the factory. */
    function makeStanding(key) {
        const { name, icon: picture } = CONFIG.factories[key.split(':')[1]];
        const card = make('div', '', 'farm-standing');
        const bar = make('div', '', 'farm-bar');
        bar.setAttribute('aria-hidden', 'true'); // the number says it
        bar.append(make('div', '', 'farm-bar-fill'));
        card.append(icon(picture), make('h3', name), make('p', '', 'farm-standing-known'), bar, make('p', '', 'farm-standing-does'), make('p', '', 'farm-standing-falls'));
        return card;
    }

    /** A factory's card. Its reputation falls with playing time (state.played), which only moves with the player's moves, so it's said in that. */
    function writeStanding(card, n) {
        const known = R.reputation(state, n);
        const [was, at] = state.reputation[n];
        const pay = CONFIG.contractPay + Math.floor(known * CONFIG.reputationPay / 1000);
        const bigger = Math.floor(known * CONFIG.reputationSize / 1000);
        let falls = 'Do a contract for it to get a better one'; // nothing to fall from at 0
        if (known > 0) {
            const minutes = (ms) => duration(Math.ceil(ms / 60000) * 60000);
            const emptyAt = at + Math.ceil(was * CONFIG.reputationFallMs / 1000);
            falls = state.played < at ? `Starts falling after ${minutes(at - state.played)} of play` : `Falling: empty after ${minutes(emptyAt - state.played)} of play`;
        }
        card.classList.toggle('is-falling', known > 0 && state.played >= at);
        putIn(card, 'farm-standing-known', percentDown(known));
        putIn(card, 'farm-standing-does', bigger >= 10 ? `Contracts ${percentDown(bigger)} bigger, paying ${percentDown(pay)}` : `Contracts paying ${percentDown(pay)}`);
        putIn(card, 'farm-standing-falls', falls);
        card.querySelector('.farm-bar-fill').style.width = `${known / 10}%`;
    }

    // ----- Emergency: what the farm with the outbreak needs

    let outbreakBefore = { made: 0, farm: null, whole: 0 }; // what render() last saw, to tell when one comes and when it's over
    let lookedAt = 0; // the number of the last outbreak they've had the tab open for

    const isFenceJob = ({ id }) => !R.isGood(id) && !R.isLoose(id);

    /** Where more fibre comes from now: the vines, or the Vine Berries once they're gone. */
    const fibreFrom = () => (state.vines.won ? 'Harvest Vine Berries to get it.' : 'Cut vines to get it.');

    function deliver(n, isFence) {
        const result = act('help', n, ...(isFence ? ['fibre'] : []));
        if (result) {
            const { name } = CONFIG.farms[result.farm];
            if (result.isWhole) toast(`That was all ${name} needed! You got ${plural(result.pays, 'coin')} with the bonus.`);
            else say(`${name} got it, and paid ${plural(result.pays, 'coin')}.`);
        }
        render();
        if (result && find('contracts').closest('dialog').open) find(state.outbreak ? 'contracts-help-name' : 'contracts-help-none-title').focus({ preventScroll: true });
    }

    /** A job: a delivery note with what it is, what there is of it, what it pays and Deliver, or the fibre to build fences with. key: "job", which outbreak it is, its number and what it asks for. */
    function makeJob(key) {
        const [, , n, id] = key.split(':');
        const isFence = isFenceJob({ id });
        const card = make('div', '', 'farm-order farm-job');
        const head = make('div', '', 'farm-order-head');
        head.append(icon(isFence ? 'vineFence' : id), make('h3', '', 'farm-job-name'), make('p', '', 'farm-job-have'));
        const stub = make('div', '', 'farm-order-stub');
        const button = make('button', '', 'casino-btn');
        button.type = 'button';
        button.addEventListener('click', () => deliver(Number(n), isFence));
        stub.append(make('p', '', 'farm-order-pays'), make('p', '', 'farm-order-terms'), button);
        card.append(head, stub);
        return card;
    }

    function writeJob(card, job) {
        const { id, count, pays, done } = job;
        const isFence = isFenceJob(job);
        const takes = isFence ? CONFIG.vineFenceFibre * count : count; // of the fibre, or of the thing itself
        const has = isFence ? state.loose.fibre : inStore(id);
        const what = isFence ? plural(count, 'fence') : counted(id, count);
        putIn(card, 'farm-job-name', isFence ? `Build ${what}` : what);
        putIn(card, 'farm-job-have', done ? 'Done, thank you!' : !isFence ? `You have ${number(has)}`
            : has < takes ? `You need ${number(takes - has)} more vine fiber. ${fibreFrom()}` : `You have ${number(has)} vine fiber`);
        putIn(card, 'farm-order-pays', inCoins(pays));
        putIn(card, 'farm-order-terms', done ? 'paid' : 'paid at once');
        card.classList.toggle('is-done', done);
        const button = card.querySelector('button');
        const words = isFence ? `For ${number(takes)} fiber` : 'Deliver';
        if (button.textContent !== words) button.textContent = words;
        const label = isFence ? `Build ${what} for ${number(takes)} fiber` : `Deliver ${what}`;
        if (button.getAttribute('aria-label') !== label) button.setAttribute('aria-label', label);
        button.hidden = done;
        button.disabled = has < takes;
        button.classList.toggle('casino-btn-primary', !button.disabled);
    }

    /** Tells when a farm needs help and when it's too late, and keeps the button by the Market and the tab up to date. */
    function watchOutbreak(now) {
        const { outbreak, outbreakAt, outbreaks: { made, whole } } = state;
        const at = outbreak ? roundTime(outbreak.until, now) : null;
        const left = at === null ? 'Waiting for you' : `${duration(Math.max(0, at - now))} left`;
        if (outbreak && made !== outbreakBefore.made) toast(`${CONFIG.farms[outbreak.farm].name} has an outbreak! They need help in the next ${plural(outbreak.until - state.rounds, 'minute')}: look under Contracts.`);
        if (!outbreak && outbreakBefore.farm !== null && whole === outbreakBefore.whole) say(`${CONFIG.farms[outbreakBefore.farm].name} got help from somebody else.`);
        outbreakBefore = { made, farm: outbreak?.farm ?? null, whole };
        const urgent = find('contracts-urgent');
        urgent.hidden = !outbreak;
        put('contracts-urgent', outbreak ? CONFIG.farms[outbreak.farm].name : '');
        root.querySelector('[data-farm-contracts-tab="help"]').hidden = outbreakAt === 0 && !outbreak;
        return left;
    }

    function writeOutbreak(left, now) {
        const { outbreak, outbreaks: { made } } = state;
        lookedAt = made;
        find('contracts-help-head').hidden = !outbreak;
        find('contracts-help-none').hidden = outbreak !== null;
        find('contracts-jobs').hidden = !outbreak;
        fillList(find('contracts-jobs'), (outbreak?.jobs ?? []).map(({ id }, n) => `job:${made}:${n}:${id}`), makeJob, (card, key) => writeJob(card, outbreak.jobs[Number(key.split(':')[2])]));
        if (!outbreak) return;
        const { name, icon: picture } = CONFIG.farms[outbreak.farm];
        const box = find('contracts-help-icon');
        if (box.dataset.shows !== picture) {
            box.dataset.shows = picture;
            box.replaceChildren(icon(picture));
        }
        put('contracts-help-name', `${name} has an outbreak!`);
        const done = outbreak.jobs.filter((job) => job.done).length;
        put('contracts-help-bonus', `${number(done)} of ${number(outbreak.jobs.length)} done. All of them pays ${inCoins(outbreak.bonus)} more`);
        put('contracts-help-left', left);
        const at = roundTime(outbreak.until, now);
        const rounds = at === null ? outbreak.until - state.rounds : (at - now) / CONFIG.marketMs;
        find('contracts-help-time').style.width = `${Math.min(100, Math.max(0, rounds / CONFIG.outbreakRounds * 100))}%`;
    }

    function renderContracts() {
        const hasTruck = R.has(state, 'truck') > 0;
        find('contracts-open').hidden = !hasTruck;
        const { done, missed, broken, got, fines } = state.contracted;
        if (contractedBefore && done > contractedBefore.done) {
            sounds.play('done');
            toast(doneText(lastContract));
        }
        if (contractedBefore && missed > contractedBefore.missed) toast(`Your contract ran out, and what you got upfront was paid back.${ranOut(lastContract?.factory)}`);
        contractedBefore = { done, missed };
        lastContract = state.contract ?? lastContract;
        const helpLeft = hasTruck ? watchOutbreak(clock()) : '';
        if (!find('contracts').closest('dialog').open || !hasTruck) return;
        const now = clock();
        const { offers, contract } = state;
        find('contracts-deck').classList.toggle('is-busy', contract !== null); // its lamps, as on the farm
        put('contracts-title', contract ? 'Your contract' : offers.length ? 'Choose a contract' : 'Contracts');
        const failed = LIST.format([missed ? `${number(missed)} missed` : '', broken ? `${number(broken)} broken` : ''].filter(Boolean));
        put('contracts-done', !done && !failed ? 'No contracts done yet'
            : `${plural(done, 'contract')} done${got ? ` for ${inCoins(got)}` : ''}${failed ? `, ${failed}` : ''}${fines ? ` for ${inCoins(fines)} in fines` : ''}`);
        find('contracts-pantry-row').hidden = !R.hasMachine(state);
        put('contracts-pantry', `${number(R.goodsCount(state))} / ${number(R.pantryCap(state))}`);
        writeFresh(now);
        if (contractsTab === 'help') {
            const { outbreaks: { jobs, whole, got: paid } } = state;
            put('contracts-done', jobs ? `${plural(jobs, 'emergency job')} done for ${inCoins(paid)}, and ${plural(whole, 'outbreak')} stopped` : 'No emergency jobs done yet');
            writeOutbreak(helpLeft, now);
            return;
        }
        if (contractsTab === 'reputation') {
            fillList(find('contracts-reputation'), CONFIG.factories.map((factory, n) => `reputation:${n}`), makeStanding,
                (card, key) => writeStanding(card, Number(key.split(':')[1])));
            return;
        }
        for (const part of ['taken', 'lorry']) find(`contracts-${part}`).hidden = !contract;
        find('contracts-none').hidden = contract !== null || offers.length > 0;
        find('contracts').hidden = offers.length === 0;
        // Another factory gets a new note, so its picture is the right one
        fillList(find('contracts'), offers.map(({ factory }, n) => `offer:${n}:${factory}`), makeOrder, (card, key) => writeOrder(card, offers[Number(key.split(':')[1])]));
        if (contract) writeContract(contract, now);
        const at = roundTime(Math.max(state.offersAt, state.rounds + 1), now); // a game from before the offers has no round for them yet
        put('contracts-next', at === null ? 'They wait for your next move, like the market.' : `They come in about ${duration(Math.ceil((at - now) / 60000) * 60000)}.`);
    }

    // Buying farms (see "Buying farms" in farmRules.js): its button by the Market shows once they can be bought. Its popup is a wall with a portrait of each
    // farmer, a button that chooses their farm, with the crop it grows and what a load of it pays the player now. Under the wall the chosen one says something,
    // and there's what to know about the farm: how long it takes to pay for itself and a Buy button, or what it has paid back since it was bought and a
    // Visit button (see "Visiting a farm"). All farms cost the same, the next price. Only written while the popup is open

    const COMMISSION = `${CONFIG.commission / 100}%`; // 17.25%
    const PORTRAIT_SIZE = 224; // the farmers' pictures on the wall, in pixels: twice as big as they're shown

    const loadPays = (n) => R.loadPays(state, n); // what farm n's next load would pay the player now

    /** The crops farm n sells now, as pictures and names: the farmer's own pick, or what the player has chosen there. */
    const farmSells = (n) => R.cropsOf(state, n).map(seedName).join(', ');

    function buyFarm(n) {
        const result = act('q', n);
        if (result) say(`You bought ${CONFIG.farms[n].name} for ${plural(-result.coins, 'coin')}. From now on you get ${COMMISSION} of what each of its loads sells for. Press Visit to go there.`);
        render();
    }

    let chosenFarm = null; // its number in CONFIG.farms
    let facedFarm = null; // whose farmer is drawn under the wall

    function chooseFarm(n) {
        chosenFarm = n;
        renderBuyout();
    }

    /** A farmer's portrait, with the farm's name, the crop it grows and what a load pays beside it. key: its number in CONFIG.farms. */
    function makePortrait(key) {
        const n = Number(key);
        const button = make('button', '', 'farm-portrait');
        button.type = 'button';
        const face = document.createElement('canvas');
        face.width = face.height = PORTRAIT_SIZE;
        face.setAttribute('aria-hidden', 'true');
        hbHubFarmVisit.drawFarmer(face, CONFIG.farms[n].icon);
        const frame = make('span', '', 'farm-portrait-frame');
        frame.append(face, make('span', 'Yours', 'farm-portrait-yours'));
        const load = make('span', '', 'farm-portrait-load');
        load.append(icon(state.farms[n]), make('span', '', 'games-visually-hidden'), make('span', '', 'farm-portrait-pays'));
        button.append(frame, make('b', CONFIG.farms[n].name), load);
        button.addEventListener('click', () => chooseFarm(n));
        return button;
    }

    /** What there is to know about the chosen farm: [what, value, {picture: its icon, note: a line under it, part: how full its bar is, 0 to 1}]. owned: its part of state.owned, or undefined. */
    function farmFacts(n, owned, price) {
        const facts = [
            ['Sells now', farmSells(n), { picture: R.cropsOf(state, n)[0] }],
            [owned ? 'A load pays you' : 'A load would pay', owned && loadPays(n) === 0 ? `nothing under ${owned.sellAt}%` : `about ${inCoins(loadPays(n))}`],
        ];
        if (!owned) {
            // They're all worth the same in the long run, as each changes its crop with the prices. So it's from all of their loads, not from the one it brings now
            // (an ordinary one from each, not what the player's own bring with what they've built there)
            const average = state.farms.reduce((sum, crop) => sum + R.commissionOf(R.loadWorth(state, crop, R.marketPrice(state, crop))), 0) / CONFIG.farms.length;
            const hours = Math.max(1, Math.round(price / Math.max(1, average) * CONFIG.farmHarvest * CONFIG.marketMs / 3600000));
            return [...facts, ['Pays for itself in', `${plural(hours, 'hour')} of play`]];
        }
        const at = roundTime(state.rounds + 1, clock()) === null ? null : R.nextLoad(state, n);
        const part = owned.got / owned.paid;
        return [...facts,
            ['Next load', at === null ? 'waits for your next move' : `in ${duration(at - clock())}`],
            ['Paid back', `${number(Math.floor(part * 100))}%`, { part, note: `${inCoins(owned.got)} of ${inCoins(owned.paid)}` }],
        ];
    }

    /** Writes those in the <dl>, a <div> for each. The ones that are there stay, so a text that's being read or marked isn't swapped under the player. */
    function writeFacts(list, facts) {
        while (list.children.length > facts.length) list.lastElementChild.remove();
        facts.forEach(([what, value, { picture = '', note = '', part = null } = {}], k) => {
            let row = list.children[k];
            if (!row) {
                row = make('div');
                const bar = make('dd', '', 'farm-bar');
                bar.setAttribute('aria-hidden', 'true');
                bar.append(make('div', '', 'farm-bar-fill'));
                row.append(make('dt'), make('dd'), bar, make('dd', '', 'farm-neighbour-note'));
                list.append(row);
            }
            const [name, text, bar, more] = row.children;
            if (name.textContent !== what) name.textContent = what;
            setText(more, note);
            more.hidden = !note;
            bar.hidden = part === null;
            if (part !== null) bar.firstElementChild.style.width = `${Math.min(100, part * 100)}%`;
            if (text.dataset.value === value && text.dataset.icon === picture) return;
            Object.assign(text.dataset, { value, icon: picture });
            const words = make('span', '');
            setText(words, value);
            text.replaceChildren(...(picture ? [icon(picture)] : []), words);
        });
    }

    /**
     * In Free play everything is unlocked from the start, so the buttons at the side for what costs a lot wait until the player could have
     * paid for it: {price} coins in the hand, or earned in all, so the button stays when they're spent. In Story mode Progress decides.
     */
    const isInReach = (price) => hasOwner() || Math.max(state.coins, state.earned) >= price;

    function renderBuyout() {
        const isOpen = R.isBuyoutOpen(state) && (state.owned.length > 0 || isInReach(CONFIG.buyoutCosts[0]));
        const opener = find('buyout-open');
        if (isOpen && opener.hidden) openTip('buyout'); // it's just been unlocked, or got within reach in Free play
        opener.hidden = !isOpen;
        if (!find('buyout').closest('dialog').open || !isOpen) return;
        chosenFarm ??= Math.max(0, CONFIG.farms.findIndex((farm, n) => !R.isFarmOwned(state, n)));
        const price = R.buyoutCost(state);
        fillList(find('buyout'), CONFIG.farms.map((farm, n) => String(n)), makePortrait, (button, key) => {
            const n = Number(key);
            const [crop] = R.cropsOf(state, n);
            const isYours = R.isFarmOwned(state, n);
            button.classList.toggle('is-yours', isYours);
            button.querySelector('.farm-portrait-yours').hidden = !isYours;
            button.setAttribute('aria-pressed', String(n === chosenFarm));
            const picture = button.querySelector('use');
            const link = `${root.dataset.icons}#${crop}`;
            if (picture.getAttribute('href') !== link) picture.setAttribute('href', link);
            write(button.querySelector('.farm-portrait-load'), { 'games-visually-hidden': `, sells ${cropList(R.cropsOf(state, n))}, a load pays `, 'farm-portrait-pays': inCoins(loadPays(n)) });
        });

        const { name, icon: look } = CONFIG.farms[chosenFarm];
        const owned = state.owned.find((one) => one.farm === chosenFarm);
        const { hello, pitch } = hbHubFarmVisit.lookOf(look);
        if (facedFarm !== chosenFarm) hbHubFarmVisit.drawFarmer(find('buyout-face'), look);
        facedFarm = chosenFarm;
        put('buyout-name', name);
        put('buyout-says', owned ? hello : pitch);
        put('buyout-whose', !owned ? '' : !R.isAsBefore(owned) ? 'Run the way you want it' : owned.avoids.length ? `Stays out of ${cropList(owned.avoids)} for you` : 'Visit to choose how it\'s run');
        writeFacts(find('buyout-facts'), farmFacts(chosenFarm, owned, price));
        const count = state.owned.length;
        const left = price === null ? 0 : price - state.coins;
        find('buyout-buy').hidden = Boolean(owned);
        find('buyout-visit').hidden = !owned;
        if (!owned) {
            put('buyout-buy', `Buy for ${inCoins(price)}`);
            find('buyout-buy').disabled = left > 0;
        }
        put('buyout-why', !owned && left > 0 ? `You need ${plural(left, 'more coin')}` : '');
        put('buyout-count', count === 0 ? 'You don\'t own any of their farms yet'
            : `You own ${count === CONFIG.farms.length ? `all ${number(count)}` : `${number(count)} of ${number(CONFIG.farms.length)}`} farms · ${count === 1 ? 'it has' : 'they have'} paid you ${inCoins(state.owned.reduce((sum, one) => sum + one.got, 0))}`);
    }

    find('buyout-buy').addEventListener('click', () => {
        buyFarm(chosenFarm);
        if (R.isFarmOwned(state, chosenFarm)) find('buyout-visit').focus(); // it has the other button's place now
    });
    find('buyout-visit').addEventListener('click', (event) => {
        if (event.detail < 2) visitFarm(chosenFarm); // not the second half of a double click on Buy
    });

    // ----- Visiting a farm: the player can go to each of the other farms they've bought, from the Farms popup. The picture is of that farm then (farmVisit.js has
    // what's on it, and it has a scene of its own), and in the place of the tools there's a box with what its farmer says, what the farm is about, and a
    // how it's run ("Running a bought farm" in farmRules.js): a card for each part of its field, one for the crops to stay out of, the greenhouses and
    // drones to buy for it, and its lowest price. Under them there's a card for each crop, for the part that's chosen (the move "field"), which is lit up in the field, or to
    // stay out of (the move "avoid"). The android walks around there as at home, but there's nothing to do in the field by hand.
    // The player's own farm goes on meanwhile, and only isn't drawn. Escape goes home too, and so does what only works at home, as the Drone controller

    const FADE_MS = 350; // how long the new farm is about coming into the picture
    const BUBBLE_MS = 3500; // how long the farmer has a bubble over the head after saying something

    const LEAST_AT = 120; // the percent in the field for the lowest price before one has been chosen
    const PARTS = Array.from({ length: CONFIG.fieldParts }, (_, part) => String(part));

    let visit = null; // what hbHubFarmVisit() gave back, with {says, talksUntil, pick, least}, or null at home. pick: the part of the field the crops are for, or 'avoid'. least: the percent in the field for the lowest price

    /** Those crops in the middle of a sentence: "corn and pumpkin". */
    const cropList = (ids) => LIST.format(ids.map(seedCalled));

    /** What the farmer there says now. */
    function farmerSays(text) {
        visit.says = text;
        visit.talksUntil = performance.now() + BUBBLE_MS;
    }

    /** Another farm comes into the picture. */
    function fadeIn() {
        if (!hbHubEffects.reducedMotion.matches) canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FADE_MS, easing: 'ease-out' });
    }

    /** Shows the tools or what's there on a visit, with the whole farm in the picture. */
    function showFarm() {
        root.classList.toggle('is-visiting', visit !== null);
        find('tools').hidden = visit !== null;
        find('visit').hidden = visit === null;
        render();
        sizePicture(); // they don't take the same room
        if (visit) visit.scene.fit(visit.farm);
        else {
            scene.resume(state, clock()); // nothing has been drawn for a while
            scene.fit(state, true);
        }
        renderView();
        fadeIn();
    }

    function visitFarm(n) {
        if (!isPlaying || !R.isFarmOwned(state, n)) return;
        find('buyout').closest('dialog').close();
        setPlanning(false);
        setDrafting(false);
        closeRows();
        letGo(); // so the android at home doesn't walk on
        fingers.clear();
        chosenFarm = n; // the popup is at the one they've been to when it's opened again
        sounds.stopSpeaking(); // Niels waits at home
        visit = hbHubFarmVisit(canvas, CONFIG, state, n);
        Object.assign(visit, { pick: PARTS[0], least: state.owned.find((one) => one.farm === n).sellAt ?? LEAST_AT });
        farmerSays(visit.hello);
        visit.drawFarmer(find('visit-face'));
        put('visit-name', CONFIG.farms[n].name);
        showFarm();
    }

    function goHome() {
        if (!visit) return;
        const hadFocus = find('visit').contains(document.activeElement);
        letGo();
        fingers.clear();
        visit = null;
        showFarm();
        if (hadFocus) keys.focus({ preventScroll: true });
    }

    /** Asks the farm to stay out of that crop, or lets it grow it again when it does already. */
    function askToAvoid(id) {
        const avoids = R.avoidsOf(state, visit.n);
        const isBack = avoids.includes(id);
        const name = seedCalled(id);
        if (!isBack && avoids.length >= CONFIG.avoidsMost) {
            farmerSays(`We already stay out of ${cropList(avoids)} for you. Let us grow one of those again first.`);
        } else if (act('avoid', visit.n, isBack ? avoids.filter((one) => one !== id) : [...avoids, id])) {
            farmerSays(isBack ? `All right. We'll grow ${name} again when it pays well.`
                : state.farms[visit.n] === id ? `No more ${name}, then. We'll plant something else within a minute.`
                    : `${seedName(id)} is all yours. We'll stay out of it.`);
        }
        render();
    }

    const visited = () => state.owned.find((one) => one.farm === visit.n);

    /** Has that crop on the chosen part of the field from now on, or what the farmer picks with null. */
    function sowPart(crop) {
        const part = Number(visit.pick);
        const why = R.cantSow(state, visited(), part, crop);
        if (visited().field[part] === crop) return;
        if (why === 'needsHouse' && CROPS[state.farms[visit.n]].glass && visited().field[part] === null && visited().glass < CONFIG.farmHouseCosts.length) {
            farmerSays(`The greenhouse on part ${number(part + 1)} is my own, for what I pick myself. Shall we build you one?`);
        } else if (why === 'needsHouse') farmerSays(`${seedName(crop)} only grows in a greenhouse, and there's none on part ${number(part + 1)}. ${visited().glass < CONFIG.farmHouseCosts.length ? 'Shall we build one?' : 'Use one of the parts that have one.'}`);
        else if (act('field', visit.n, part, crop)) farmerSays(crop === null ? `Then I'll choose what pays well for part ${number(part + 1)}.` : `${seedName(crop)} on part ${number(part + 1)}. We'll get to it.`);
        render();
    }

    /** Buys the next greenhouse ('house') or drone ('crew') for the farm. */
    function fitFarm(move) {
        if (!act(move, visit.n)) return;
        const { glass, drones } = visited();
        if (move === 'house') {
            visit.pick = PARTS[glass - 1]; // it stands there, so that's what to choose a crop for now
            farmerSays(`Look at that! Part ${number(glass)} is under glass now. What do you want in there?`);
        } else farmerSays(drones === 1 ? `A drone of our own! Our loads are ${CONFIG.farmDroneMore}% bigger from now on.` : `Another drone. Now our loads are ${number(drones * CONFIG.farmDroneMore)}% bigger.`);
        render();
    }

    function setLeast() {
        const field = find('visit-sell-at');
        visit.least = Math.max(1, fieldNumber(field, CONFIG.farmLeastMost) ?? visit.least);
        field.value = String(visit.least);
        const sellAt = find('visit-selling').checked ? visit.least : null;
        if (sellAt !== visited().sellAt && act('least', visit.n, sellAt)) {
            farmerSays(sellAt === null ? 'All right, we sell at any price.' : `Nothing leaves the farm under ${number(sellAt)}%. The silo holds ${number(CONFIG.farmKeeps)} loads.`);
        }
        render();
    }

    for (const name of ['selling', 'sell-at']) find(`visit-${name}`).addEventListener('change', setLeast);
    for (const belt of root.querySelectorAll('[data-farm-belt]')) makeBelt(belt);

    /** The line about the farm in its farmer's box. */
    function visitFacts(one, now) {
        const { n } = visit;
        const pays = loadPays(n);
        const isMoving = roundTime(state.rounds + 1, now) !== null;
        const when = isMoving ? ` in ${duration(R.nextLoad(state, n) - now)}` : '';
        const kept = R.keptPart(one);
        return [
            `Grows ${cropList(R.cropsOf(state, n))}`,
            pays === 0 && one.sellAt !== null ? `nothing pays ${number(one.sellAt)}% now` : `the next load pays you about ${inCoins(pays)}${when}`,
            ...(one.sellAt !== null || kept > 0 ? [`the silo is ${number(Math.round(kept * 100))}% full`] : []),
        ].join(' · ') + (isMoving ? '' : ', but the market waits for your next move');
    }

    /** The cards for how the farm is run. */
    function renderRun(one) {
        fillList(find('visit-parts'), [...PARTS, 'avoid'], (key) => makeButton('farm-fertiliser', icon('greenAcres'), ['farm-fertiliser-name', 'farm-fertiliser-count'], () => {
            visit.pick = key;
            render();
        }), (button, key) => {
            const crop = key === 'avoid' ? null : one.field[key];
            button.setAttribute('aria-pressed', String(visit.pick === key));
            const picture = key === 'avoid' ? 'scarecrow' : crop ?? state.farms[one.farm];
            setPicture(button, picture);
            write(button, key === 'avoid'
                ? { 'farm-fertiliser-name': 'Stay out of', 'farm-fertiliser-count': one.avoids.length ? one.avoids.map(seedName).join(', ') : 'Nothing' }
                : { 'farm-fertiliser-name': `Part ${number(Number(key) + 1)}${key < one.glass ? ' · glass' : ''}`, 'farm-fertiliser-count': crop === null ? 'Farmer\'s pick' : seedName(crop) });
        });
        const things = {
            house: { name: 'Greenhouse', has: one.glass, most: CONFIG.farmHouseCosts.length, cost: R.farmHouseCost(one), isLocked: !R.isHouseOnSale(state), title: 'Stands over the next part of the field, for what only grows under glass' },
            crew: { name: 'Drone', has: one.drones, most: CONFIG.farmDroneCosts.length, cost: R.farmDroneCost(one), isLocked: false, title: `Every load is ${CONFIG.farmDroneMore}% bigger` },
        };
        fillList(find('visit-fit'), Object.keys(things), (key) => makeButton('farm-fertiliser', icon(key === 'house' ? 'greenhouse' : 'harvestDrone'), ['farm-fertiliser-name', 'farm-fertiliser-count'], () => fitFarm(key)), (button, key) => {
            const { name, has, most, cost, isLocked, title } = things[key];
            button.disabled = cost === null || isLocked || state.coins < cost;
            button.title = isLocked ? 'Unlock a crop that grows in a greenhouse under Progress first' : title;
            write(button, { 'farm-fertiliser-name': `${name} ${number(has)}/${number(most)}`, 'farm-fertiliser-count': cost === null ? 'You have them all' : isLocked ? 'Not unlocked yet' : `Buy for ${inCoins(cost)}` });
        });
        find('visit-selling').checked = one.sellAt !== null;
        const field = find('visit-sell-at');
        if (document.activeElement !== field) field.value = String(one.sellAt ?? visit.least);
    }

    function renderVisit() {
        if (!visit) return;
        const { n, pick } = visit;
        if (!R.isFarmOwned(state, n)) { // the game was reset
            goHome();
            return;
        }
        const now = clock();
        const one = visited();
        const { avoids } = one;
        const isAvoid = pick === 'avoid';
        put('visit-says', visit.says);
        put('visit-facts', visitFacts(one, now));
        renderRun(one);
        put('visit-ask', !isAvoid ? `Part ${number(Number(pick) + 1)}: choose what grows there. A slow crop fills less of a load`
            : avoids.length // the cards of the ones that are chosen can be out of sight
                ? `The farmer stays out of ${cropList(avoids)} for you · ${number(avoids.length)} of ${number(CONFIG.avoidsMost)}`
                : `Choose up to ${number(CONFIG.avoidsMost)} crops for the farmer to stay out of, so you can sell those yourself`);
        find('visit-next').hidden = state.owned.length < 2;
        const crops = Object.keys(CROPS).filter((id) => R.isTraded(state, id) && (isAvoid || !CROPS[id].glass || R.isOpen(state, id)));
        fillList(find('visit-crops'), isAvoid ? crops : ['own', ...crops],
            (id) => makeButton('farm-fertiliser', id === 'own' ? icon('greenAcres') : seedIcon(id), ['farm-fertiliser-name', 'farm-fertiliser-count'], () => (visit.pick === 'avoid' ? askToAvoid(id) : sowPart(id === 'own' ? null : id))), (button, id) => {
                const crop = id === 'own' ? null : id;
                const isShut = !isAvoid && R.cantSow(state, one, Number(pick), crop) !== null;
                button.setAttribute('aria-pressed', String(isAvoid ? avoids.includes(id) : one.field[pick] === crop));
                button.setAttribute('aria-disabled', String(isShut));
                if (id === 'own') setPicture(button, state.farms[n]);
                write(button, {
                    'farm-fertiliser-name': id === 'own' ? 'Farmer\'s pick' : seedName(id),
                    'farm-fertiliser-count': isShut ? 'Needs a greenhouse' : !isAvoid ? `About ${inCoins(R.partPays(state, one, crop))} a load`
                        : R.sellers(state, id) === 1 ? '1 farm sells it' : `${number(R.sellers(state, id))} farms sell it`,
                });
            });
    }

    find('visit-home').addEventListener('click', goHome);
    find('visit-next').addEventListener('click', () => {
        const farms = state.owned.map((one) => one.farm).sort((one, other) => one - other); // as they hang on the wall
        visitFarm(farms[(farms.indexOf(visit.n) + 1) % farms.length]);
    });
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && visit && !document.querySelector('dialog[open]')) goHome();
    });

    // ----- The silo: how full it is on its button, and in its popup a layer for each crop in the window up its side (in the same order as
    // the plates beside it, which sell them). The popup is only written while it's open

    const sell = (id) => (R.forSale(state, id) ? act('v', id, R.forSale(state, id)) : null); // all but what the player keeps back
    const SILO_MARKS = [1, 0.75, 0.5, 0.25, 0]; // the parts of what there's room for that are written up the side of the window

    // Every crop has its layer all the time, so one that's sold can sink to nothing
    find('silo-layers').append(...Object.keys(CROPS).map((id) => {
        const layer = make('div', '', 'farm-layer is-none');
        layer.dataset.key = id;
        layer.append(cropIcon(id));
        return layer;
    }));

    /** A crop's plate: its picture, how many there are and the price now, and the button that sells them all. */
    function makePlate(id) {
        const plate = make('div', '', 'farm-plate');
        const about = make('div', '', 'farm-plate-about');
        about.append(...['farm-plate-name', 'farm-plate-hot', 'farm-plate-price', 'farm-plate-quality'].map((part) => make('span', '', part)));
        const button = make('button', '', 'farm-plate-sell');
        button.type = 'button';
        button.append(make('span', '', 'farm-plate-verb'), make('span', '', 'farm-plate-total'));
        button.addEventListener('click', () => {
            sell(id);
            render();
        });
        plate.append(cropIcon(id), about, button, makeReserve(id));
        return plate;
    }

    function renderSilo() {
        const now = clock();
        const cap = R.siloCap(state);
        const count = R.siloCount(state);
        put('silo-count', `${number(count)} / ${number(cap)}`);
        find('silo-fill').style.width = `${Math.min(100, count / cap * 100)}%`;
        find('silo-fill').classList.toggle('is-full', count >= cap);

        const inSilo = Object.keys(CROPS).filter((id) => state.silo[id] > 0);
        const toSell = inSilo.filter((id) => R.forSale(state, id) > 0);
        const worth = (id) => R.saleValue(state, id, R.forSale(state, id), now);
        const sellAll = toSell.length ? `Sell all for ${inCoins(toSell.reduce((total, id) => total + worth(id), 0))}` : 'Sell all';
        for (const name of ['sell-all', 'market-sell-all']) {
            find(name).disabled = toSell.length === 0;
            put(name, sellAll);
        }
        if (!find('silo').closest('dialog').open) return;

        find('silo').closest('dialog').dataset.stage = hbHubFarmScene.siloStage(state); // it's as broken as the silo on the farm (farm.css)
        renderAutoSell(now);
        put('silo-popup-count', `${number(count)} / ${number(cap)}`);
        find('silo-full').hidden = count < cap;
        find('silo-empty').hidden = inSilo.length > 0;
        const kept = inSilo.reduce((sum, id) => sum + state.silo[id] - R.forSale(state, id), 0);
        find('silo-kept').hidden = kept === 0;
        put('silo-kept', `You keep ${plural(kept, 'crop')} back, which ${kept === 1 ? 'isn\'t' : 'aren\'t'} sold.`);
        fillRows('silo-marks', SILO_MARKS.map((part) => Math.round(cap * part)), (mark) => make('li', number(mark)));
        for (const layer of find('silo-layers').children) {
            const has = state.silo[layer.dataset.key] ?? 0;
            layer.style.height = `${has / Math.max(cap, count) * 100}%`; // the last harvest can be a bit more than there's room for
            layer.classList.toggle('is-none', has === 0);
        }
        const hot = R.hotCrop(now, state);
        fillList(find('silo'), inSilo, makePlate, (plate, id) => {
            const price = priceText(id, now);
            const [tasty, poor] = [R.tasty(state, id), R.poor(state, id)];
            write(plate, {
                'farm-plate-name': `${number(state.silo[id])} ${manyName(id, state.silo[id])}`,
                'farm-plate-hot': hot === id ? 'Hot ×2' : '',
                'farm-plate-price': `Price ${price}`,
                'farm-plate-quality': [tasty ? `${number(tasty)} tasty` : '', poor ? `${number(poor)} low quality` : ''].filter(Boolean).join(', '),
                'farm-plate-verb': R.forSale(state, id) ? `Sell${R.forSale(state, id) < state.silo[id] ? ` ${number(R.forSale(state, id))}` : ''} for` : 'All kept',
                'farm-plate-total': R.forSale(state, id) ? inCoins(worth(id)) : '',
            });
            for (const way of ['rising', 'falling']) plate.classList.toggle(`is-${way}`, price.endsWith(way));
            const button = plate.querySelector('button');
            button.disabled = R.forSale(state, id) === 0;
            button.setAttribute('aria-label', button.disabled ? `You keep all ${counted(id, state.silo[id])}` : `Sell ${counted(id, R.forSale(state, id))} for ${plural(worth(id), 'coin')}`);
            writeReserve(plate, id);
        });
    }

    /** The barn's button: how full it is. Buying stops when it's full (see "The barn" in farmRules.js). */
    function renderBarn() {
        const cap = R.barnCap(state);
        const count = R.barnCount(state);
        put('barn-count', `${number(count)} / ${number(cap)}`);
        find('barn-fill').style.width = `${Math.min(100, count / cap * 100)}%`;
        find('barn-fill').classList.toggle('is-full', count >= cap);
    }

    // ----- Goods (see "Goods" in farmRules.js): the mill, the press and the kitchen, and the pantry with what they made. Its button by the
    // Barn shows once there's one of the machines, and says how full the pantry is. In the popup the machines stand on the worktop
    // and are the tabs (data-farm-goods-tab), each with what it's making, how long it has left and how far it is, whichever is open. A
    // machine's tab has its queue, as a ticket for each batch on a rail, and a card for each recipe: what goes in, and what a batch sells
    // for now against the same crops sold raw now. The pantry's has a shelf for each good, sold like the crops in the Silo. Only the
    // tab that's open is written, and only while the popup is

    const goodsPopup = find('goods-tabs').closest('dialog');
    const WARES = Object.keys(GOODS);
    let goodsTab = MACHINES[0];
    const showGoodsTab = makeTabs('goods', (name) => {
        goodsTab = name;
        if (isPlaying) renderGoods();
    });

    for (const id of MACHINES) root.querySelector(`[data-farm-goods-unlock="${id}"]`).addEventListener('click', () => {
        goodsPopup.close();
        openProgress(id);
    });

    /** What a batch of the good's crops and goods would sell for now without making anything of them. */
    const rawWorth = (id, now) => Object.entries(GOODS[id].needs).reduce((sum, [need, count]) => sum
        + (R.isGood(need) ? R.goodsValue(state, need, count) : R.isLoose(need) ? CONFIG.loose[need].sells * count : R.saleValue(state, need, count, now)), 0);

    const inStore = (id) => R.keptIn(state, id)[id] ?? 0;

    /** How many batches of it can go in the queue now: as many as there's room and ingredients for. */
    function mostBatches(id) {
        const { machine, needs } = GOODS[id];
        const room = R.queueMost(state, machine) - state.machines[machine].queue.length;
        return Math.max(0, Math.min(room, ...Object.entries(needs).map(([need, count]) => Math.floor(inStore(need) / count))));
    }

    function cook(id, batches) {
        const { machine, name, makes } = GOODS[id];
        if (act('make', id, batches)) say(`${counted(id, makes * batches)} on the way in the ${SHOP[machine].name}.`);
        render();
    }

    function cancelBatch(no) {
        const result = act('cancel', no);
        if (result) say(`You took the ${wareName(result.id).toLowerCase()} out of the queue. What was in it is back.`);
        render();
    }

    /** What the machine is doing, in a few words under its name. farm.css puts it on one line again on low screens. */
    function machineDoes(id, now) {
        const { queue, doneAt, waits } = state.machines[id];
        if (!R.has(state, id)) return 'Not built yet';
        if (waits) return 'Waits for room';
        if (!queue.length) return 'Nothing to do';
        return `${wareName(queue[0].id)},\n${duration(Math.max(1000, Math.ceil((doneAt - now) / 1000) * 1000))}`;
    }

    /** How far it is with the batch it's on, from 0 to 1. */
    function batchPart(id, now) {
        const { from, doneAt, waits } = state.machines[id];
        return waits ? 1 : doneAt ? Math.min(1, Math.max(0, (now - from) / (doneAt - from))) : 0;
    }

    /** One batch in the queue: a paper ticket. The first is being made, and the rest can be taken out again. */
    function makeTicket(no) {
        const ticket = make('div', '', 'farm-ticket');
        const { id } = MACHINES.flatMap((machine) => state.machines[machine].queue).find((batch) => String(batch.no) === no);
        const button = make('button', 'Cancel', 'farm-ticket-cancel');
        button.type = 'button';
        button.setAttribute('aria-label', `Take ${counted(id, GOODS[id].makes)} out of the queue`);
        button.addEventListener('click', () => cancelBatch(Number(no)));
        const bar = make('div', '', 'farm-bar');
        bar.append(make('div', '', 'farm-bar-fill'));
        ticket.append(icon(id), make('span', `${number(GOODS[id].makes)} ${manyName(id, GOODS[id].makes)}`, 'farm-ticket-name'), make('span', '', 'farm-ticket-time'), bar, button);
        return ticket;
    }

    /** A recipe's card. */
    function makeRecipe(id) {
        const card = make('div', '', 'farm-recipe');
        const head = make('div', '', 'farm-recipe-head');
        head.append(icon(id), ...['farm-recipe-name', 'farm-recipe-makes'].map((part) => make('span', '', part)));
        const needs = make('ul', '', 'farm-recipe-needs');
        needs.append(...Object.entries(GOODS[id].needs).map(([need, count]) => {
            const item = make('li', '');
            item.dataset.need = need;
            item.append(icon(need), make('span', counted(need, count), 'farm-recipe-need'), make('span', '', 'farm-recipe-have'));
            return item;
        }));
        const pays = make('dl', '', 'farm-recipe-pays');
        for (const [part, text] of [['now', 'Sells for'], ['raw', 'Its ingredients']]) {
            const row = make('div', '');
            row.append(make('dt', text), make('dd', '', `farm-recipe-${part}`));
            pays.append(row);
        }
        const buttons = make('div', '', 'farm-recipe-go');
        for (const kind of ['one', 'most']) {
            const button = make('button', kind === 'one' ? 'Make 1' : '', 'casino-btn');
            button.type = 'button';
            button.dataset.kind = kind;
            button.addEventListener('click', () => cook(id, kind === 'one' ? 1 : Math.max(1, mostBatches(id))));
            buttons.append(button);
        }
        card.append(head, needs, pays, make('p', '', 'farm-recipe-why'), buttons);
        return card;
    }

    function writeRecipe(card, id, now) {
        const { name, machine, makes, needs } = GOODS[id];
        const isOpen = R.canMake(state, id);
        const most = mostBatches(id);
        const [worth, raw] = [R.goodsValue(state, id, makes), rawWorth(id, now)];
        const more = raw ? Math.round((worth / raw - 1) * 100) : 0;
        card.classList.toggle('is-locked', !isOpen);
        card.classList.toggle('is-better', more > 0);
        card.classList.toggle('is-worse', more < 0);
        const set = (part, text) => {
            const node = card.querySelector(`.farm-recipe-${part}`);
            setText(node, text);
        };
        set('name', name);
        set('makes', `${number(makes)} in ${duration(R.batchMs(state, id))}`);
        set('now', `${inCoins(worth)}${more ? ` (${more > 0 ? '+' : '−'}${number(Math.abs(more))}%)` : ''}`);
        set('raw', inCoins(raw));
        for (const item of card.querySelectorAll('[data-need]')) {
            const { need } = item.dataset;
            const has = inStore(need);
            item.classList.toggle('is-short', has < needs[need]);
            const text = `you have ${number(has)}`;
            if (item.lastElementChild.textContent !== text) item.lastElementChild.textContent = text;
        }
        const crops = Object.keys(needs).filter((need) => !R.isLoose(need) && !(R.isGood(need) ? R.canMake(state, need) : R.isUnlocked(state, need)));
        let why = '';
        if (TREE[id] && !R.isOpen(state, id)) why = howToOpen(id);
        else if (crops.length && R.isFree(state)) why = `Buy the ${LIST.format([...new Set(crops.map((need) => SHOP[GOODS[need].machine].name))])} in the Shop first`; // every crop is open there
        else if (crops.length) why = `Unlock ${LIST.format(crops.map((need) => manyName(need, 2).toLowerCase()))} under Progress first`;
        set('why', why);
        card.querySelector('.farm-recipe-why').hidden = why === '';
        card.querySelector('.farm-recipe-go').hidden = !isOpen;
        const [one, all] = card.querySelectorAll('button');
        one.disabled = most < 1;
        all.hidden = most < 2;
        const label = `Make ${most}`;
        if (all.textContent !== label) all.textContent = label;
        for (const [button, count] of [[one, 1], [all, most]]) button.setAttribute('aria-label', `Make ${plural(count, 'batch').replace('batchs', 'batches')} of ${name.toLowerCase()}: ${number(makes * count)}`);
        one.title = isOpen && most < 1 ? (state.machines[machine].queue.length >= R.queueMost(state, machine) ? 'The queue is full' : 'You need more of what goes in it') : '';
    }

    function renderMachine(id, now) {
        const isBuilt = R.has(state, id) > 0;
        find(`goods-none-${id}`).hidden = isBuilt;
        find(`goods-work-${id}`).hidden = !isBuilt;
        if (!isBuilt) {
            put(`goods-why-${id}`, `${SHOP[id].text.split('. ')[0]}. ${howToOpen(id)}.`);
            setText(root.querySelector(`[data-farm-goods-unlock="${id}"]`), R.isFree(state) ? 'Open the Shop' : 'Open Progress');
            return;
        }
        const { queue, doneAt, waits } = state.machines[id];
        put(`goods-room-${id}`, `${number(queue.length)} / ${number(R.queueMost(state, id))}`);
        find(`goods-full-${id}`).hidden = !waits;
        put(`goods-more-${id}`, R.isFree(state) ? 'in the Shop' : 'under Progress');
        find(`goods-idle-${id}`).hidden = queue.length > 0;
        let at = doneAt; // when each of them is done, if there's room for it all
        const doneTimes = new Map(queue.map((batch, n) => {
            if (n) at += R.batchMs(state, batch.id);
            return [String(batch.no), at];
        }));
        fillList(find(`goods-queue-${id}`), [...doneTimes.keys()], makeTicket, (ticket, no) => {
            const isFirst = doneTimes.keys().next().value === no;
            const left = duration(Math.max(1000, Math.ceil((doneTimes.get(no) - now) / 1000) * 1000));
            const text = isFirst ? (waits ? 'Done' : `${left} left`) : waits ? 'Waits' : `Done in ${left}`;
            const time = ticket.querySelector('.farm-ticket-time');
            if (time.textContent !== text) time.textContent = text;
            ticket.classList.toggle('is-on', isFirst);
            ticket.querySelector('.farm-bar').hidden = !isFirst;
            ticket.querySelector('.farm-bar-fill').style.width = `${isFirst ? batchPart(id, now) * 100 : 0}%`;
            ticket.querySelector('button').hidden = isFirst;
        });
        fillList(find(`goods-recipes-${id}`), WARES.filter((one) => GOODS[one].machine === id && !(TREE[one] && R.isGone(state, one))), makeRecipe, (card, one) => writeRecipe(card, one, now));
    }

    const SELL_SOME = 10; // the button beside the one that sells them all, as each one sold lowers the price

    function sellGoods(id, count) {
        const result = act('v', id, count);
        if (result) say(`You sold ${counted(id, count)} for ${plural(result.coins, 'coin')}.`);
        render();
    }

    /** A good's place on the pantry's shelves: the same as a crop's plate in the Silo, with a button more. The fibre has one too, but nothing sells that by itself, so there's nothing to keep. */
    function makeShelf(id) {
        const shelf = make('div', '', 'farm-good');
        const about = make('div', '', 'farm-good-about');
        about.append(...['farm-good-name', 'farm-good-price'].map((part) => make('span', '', part)));
        const buttons = make('div', '', 'farm-good-sell');
        for (const kind of ['some', 'all']) {
            const button = make('button', '', 'casino-btn');
            button.type = 'button';
            button.dataset.kind = kind;
            button.addEventListener('click', () => sellGoods(id, kind === 'some' ? SELL_SOME : R.isLoose(id) ? state.loose[id] : R.forSale(state, id)));
            buttons.append(button);
        }
        shelf.append(icon(id), about, ...(R.isLoose(id) ? [] : [makeReserve(id)]), buttons);
        return shelf;
    }

    /** The fibre's: it always pays the same, and takes up no room. */
    function writeLoose(shelf, id) {
        const { name, sells } = CONFIG.loose[id];
        const count = state.loose[id];
        write(shelf, { 'farm-good-name': `${number(count)} ${name}`, 'farm-good-price': `${inCoins(sells)} each. Takes up no room here` });
        const [some, all] = shelf.querySelectorAll('button');
        some.hidden = count <= SELL_SOME;
        for (const [button, n] of [[some, SELL_SOME], [all, count]]) {
            const text = `Sell ${number(n)} for ${inCoins(sells * n)}`;
            setText(button, text);
            button.setAttribute('aria-label', `Sell ${number(n)} ${name.toLowerCase()} for ${plural(sells * n, 'coin')}`);
        }
    }

    function renderPantry() {
        const [count, cap] = [R.goodsCount(state), R.pantryCap(state)];
        find('goods-full-pantry').hidden = count < cap;
        const has = [...Object.keys(CONFIG.loose).filter((id) => state.loose[id] > 0), ...WARES.filter((id) => state.goods[id] > 0)];
        find('goods-empty').hidden = has.length > 0;
        fillList(find('goods-jars'), has, makeShelf, (shelf, id) => {
            if (R.isLoose(id)) return writeLoose(shelf, id);
            const price = R.goodPrice(state, id);
            const toSell = R.forSale(state, id);
            const each = GOODS[id].sells * price / 1000;
            write(shelf, {
                'farm-good-name': `${number(state.goods[id])} ${manyName(id, state.goods[id])}`,
                'farm-good-price': `Price ${Math.round(price / 10)}%, ${inCoins(each < 10 ? Math.round(each * 10) / 10 : Math.round(each))} each`,
            });
            shelf.classList.toggle('is-low', price < 1000);
            const [some, all] = shelf.querySelectorAll('button');
            some.hidden = toSell <= SELL_SOME;
            all.disabled = toSell === 0;
            for (const [button, n] of [[some, SELL_SOME], [all, toSell]]) {
                const text = n ? `Sell ${number(n)} for ${inCoins(R.goodsValue(state, id, Math.min(n, toSell)))}` : 'All kept';
                setText(button, text);
                button.setAttribute('aria-label', n ? `Sell ${counted(id, n)} for ${plural(R.goodsValue(state, id, Math.min(n, toSell)), 'coin')}` : `You keep all ${counted(id, state.goods[id])}`);
            }
            writeReserve(shelf, id);
        });
    }

    function renderGoods() {
        find('goods-open').hidden = !R.hasMachine(state);
        const [count, cap] = [R.goodsCount(state), R.pantryCap(state)];
        put('goods-count', `${number(count)} / ${number(cap)}`);
        find('goods-fill').style.width = `${Math.min(100, count / cap * 100)}%`;
        find('goods-fill').classList.toggle('is-full', count >= cap);
        if (!goodsPopup.open) return;
        const now = clock();
        for (const id of MACHINES) {
            const isBuilt = R.has(state, id) > 0;
            const tab = document.getElementById(`farm-goods-tab-${id}`);
            tab.classList.toggle('is-locked', !isBuilt);
            tab.classList.toggle('is-on', isBuilt && state.machines[id].doneAt > 0 && !state.machines[id].waits);
            tab.classList.toggle('is-waiting', state.machines[id].waits);
            put(`goods-doing-${id}`, machineDoes(id, now));
            find(`goods-part-${id}`).style.width = `${batchPart(id, now) * 100}%`;
        }
        put('goods-doing-pantry', `${number(count)} / ${number(cap)}`);
        find('goods-part-pantry').style.width = `${Math.min(100, count / cap * 100)}%`;
        find('goods-part-pantry').classList.toggle('is-full', count >= cap);
        if (goodsTab === 'pantry') renderPantry();
        else renderMachine(goodsTab, now);
        renderAutoSell(now);
    }

    let queuesSeen = null; // how many batches each machine had the last frame, and the good in the last one, to tell when a queue is empty

    /** Says so when a machine has made the last batch in its queue. Not what happened while the page was closed: welcomeBack() has that. */
    function watchMachines() {
        const now = MACHINES.map((id) => [state.machines[id].queue.length, state.machines[id].queue.at(-1)?.id]);
        MACHINES.forEach((id, n) => {
            if (!queuesSeen?.[n][0] || now[n][0]) return;
            sounds.play('ready', HERE);
            say(`The ${SHOP[id].name} is done with the ${wareName(queuesSeen[n][1]).toLowerCase()} and has nothing left to do.`);
        });
        queuesSeen = now;
    }

    // ----- The greenhouses and their power (see "Greenhouses" and "Power" in farmRules.js). A greenhouse is built and moved with the Build tool:
    // the picture shows where it would stand, and on a touch screen, where nothing shows that before the tap, the first tap only marks the place.
    // New ones, normal and custom, are only built from there.
    // The popup is the inside of the Power House (farm.css), and is there from the first greenhouse, also without the building: a switchboard with
    // what the sun and the wind make, what's in the batteries and what the greenhouses use, a line that says when that changes, the
    // next hours, and a switch for each greenhouse with its number, which is on its front too. The order is who keeps the light the longest

    let moving = -1; // with HOUSE as the tool: the number (from 0) of the greenhouse that's being moved, or -1 for a new one
    let aim = -1; // where the first tap was on a touch screen: the top left tile of the house there, or -1

    const canBuildHouse = () => R.isReached(state, HOUSE) && R.cost(state, HOUSE) !== null;
    const missingForHouse = () => (moving === -1 ? Math.max(0, R.cost(state, HOUSE) - state.coins) : 0); // how many more coins the one in the hand takes. Moving one is free

    /** The shape of the greenhouse in the hand: null for a normal one. */
    const shapeInHand = () => state.greenhouses[moving]?.shape ?? null;

    /** The first tile of the greenhouse that goes over that one, with its middle there: always on the farm. */
    function houseSpot(tile) {
        const [cols, rows] = R.size(state);
        const shape = shapeInHand();
        const left = shape ? Math.min(...shape.map(([[from]]) => from)) : 0; // a custom one can go further left than its first tile
        const wide = shape ? Math.max(...shape.map((pieces) => pieces.at(-1)[0] + pieces.at(-1)[1])) - left : HOUSE_SIZE;
        const high = shape ? shape.length : HOUSE_SIZE;
        const fit = (n, long, most) => Math.min(Math.max(n - Math.floor((long - 1) / 2), 0), most - long);
        return fit(Math.floor(tile / CONFIG.stride), high, rows) * CONFIG.stride + fit(tile % CONFIG.stride, wide, cols) - left;
    }

    /** The tile of a greenhouse that's closest to the middle of it. */
    function middleTile({ at, shape }) {
        const tiles = R.glassTiles(state, at, shape);
        const [col, row] = [(tile) => tile % CONFIG.stride, (tile) => Math.floor(tile / CONFIG.stride)].map((of) => tiles.reduce((sum, tile) => sum + of(tile), 0) / tiles.length);
        const far = (tile) => (tile % CONFIG.stride - col) ** 2 + (Math.floor(tile / CONFIG.stride) - row) ** 2;
        return tiles.reduce((best, tile) => (far(tile) < far(best) ? tile : best));
    }

    /** Says that a greenhouse stands now, and what's up with its power. number: counted from 0. what: what happened to one that isn't new. */
    function sayStands(number, isNew, what = 'stands here now') {
        if (state.greenhouses[number].lit) say(isNew ? 'It has power: it is always sunny and wet in there.' : `Greenhouse ${number + 1} ${what}.`);
        else say(`${isNew ? 'Your greenhouse is up, but it' : `Greenhouse ${number + 1} ${what}. It`} has no power. ${makers() ? 'Open Power to see why.' : 'It needs solar panels or a wind turbine.'}`);
    }

    /** Where the picture shows it before it's put down, for scene.draw(), or null. */
    function ghostAt(tile) {
        if (isDrafting) return drawn ? { ...drawn, isOk: drawn.why === null, moves: editedPlace() } : editing === -1 ? null : { at: -1, moves: editedPlace() };
        if (tool !== HOUSE || isPlanning) return null;
        const at = tile === -1 ? aim : houseSpot(tile);
        if (at === -1) return null;
        const shape = shapeInHand();
        const why = R.cantGlass(state, at, moving, shape);
        return { at, shape, isOk: !why && (tile === -1 || scene.canReach(tile)), bad: why && shape ? inTheWay(at, moving, shape) : [], moves: moving };
    }

    /** Builds a greenhouse over that tile, or moves the one that's being moved there. */
    function putHouse(tile) {
        const at = houseSpot(tile);
        if (!mouse && !isByKeys && aim !== at && !missingForHouse() && !R.cantGlass(state, at, moving, shapeInHand())) {
            aim = at;
            say(`Tap there again to ${moving === -1 ? 'build' : 'move'} it there.`);
            return;
        }
        const isNew = moving === -1;
        const result = isNew ? act('glass', at) : act('shift', at, moving);
        if (!result) return;
        scene.work('hoe');
        for (const n of result.tiles.slice(0, 60)) scene.burst(n, 'soil');
        if (isNew) scene.float(tile, `−${number(-result.coins)}`);
        sayStands(isNew ? state.greenhouses.length - 1 : moving, isNew);
        tool = 'hand';
        moving = aim = -1;
    }

    /** Takes down greenhouse n (from 0), for some of the coins it cost, when the player is sure. */
    function takeDown(n) {
        const house = state.greenhouses[n];
        const isGlass = growsIn(house).some(([crop]) => CROPS[crop].glass);
        const stays = `What grows there stays${isGlass ? ', but strawberries and vanilla stand still until they are under glass again' : ''}.`;
        if (!confirm(`Take down greenhouse ${n + 1}? You get ${plural(R.houseValue(state, house), 'coin')} back. ${stays}`)) return;
        const result = act('raze', n);
        if (result) {
            if (moving !== -1) { // the numbers are others now
                tool = 'hand';
                moving = aim = -1;
            }
            say(`Greenhouse ${n + 1} is gone, and you got ${plural(result.coins, 'coin')} back.`);
        }
        render();
        if (result) (find('power-houses').children[Math.min(n, state.greenhouses.length - 1)]?.querySelector('[data-farm-show]') ?? find('power-title').closest('dialog').querySelector('[data-farm-close]')).focus(); // the button that was pressed is gone
    }

    /** The lamps rest while the player is away for long: they go on again when they're back, before anything else is done. */
    function wakeLamps() {
        if (!isPlaying || !state.power.resting || !state.greenhouses.length) return;
        act('back');
        render();
    }

    for (const name of ['pointermove', 'pointerdown', 'keydown']) addEventListener(name, wakeLamps, { passive: true });

    const inKwh = (power) => number(Math.floor(power / CONFIG.kwh)); // whole ones, as the batteries never have more than there's power for
    const makers = () => state.power.panel + state.power.turbine; // how many panels and turbines there are on the farm

    /** How many kW one solar panel or wind turbine makes now. */
    function madeBy(id, at = clock()) {
        const made = CONFIG.weather[R.weatherFor(state, at)][id];
        if (R.isDay(at)) return made;
        return id === 'panel' ? 0 : made + CONFIG.nightWind;
    }

    const isShort = ({ on, lit }) => on && !lit && !state.power.resting; // there isn't enough for it
    let houseLights = null; // what the last frame saw: the top left tile of each => whether it was lit
    let darkToldAt = -Infinity;
    const DARK_AGAIN_MS = 600000; // the least time between two messages about it

    /** Says so when one goes dark because there isn't enough power. */
    function watchPower() {
        const now = new Map(state.greenhouses.map((house) => [house.at, house.lit]));
        const dark = state.greenhouses.flatMap((house, n) => (isShort(house) && houseLights?.get(house.at) ? [n + 1] : []));
        houseLights = now;
        if (!dark.length || clock() - darkToldAt < DARK_AGAIN_MS) return;
        darkToldAt = clock();
        toast(`There isn't enough power, so greenhouse ${LIST.format(dark.map(String))} went dark. Nothing in it dies. Open Power to see when it comes back.`);
    }

    /** What the welcome back message says about the power. ranOutBefore: state.power.ranOut from before they left. */
    function backToPower(ranOutBefore) {
        const { ranOut } = state.power;
        const cap = R.batteryCap(state);
        if (!state.greenhouses.length) return '';
        const after = ranOut - state.lastAction;
        const ran = ranOut > ranOutBefore ? ` ${after < 60000 ? 'Right' : duration(Math.floor(after / 60000) * 60000)} after you left, there wasn't enough power for all your greenhouses any more.` : '';
        return `${ran}${cap ? ` There are ${inKwh(R.powerAt(state, clock()).stored)} of ${inKwh(cap)} kWh in your batteries.` : ''}`;
    }

    const powerPopup = find('power-title').closest('dialog');
    const AHEAD_MS = 43200000; // how far ahead the popup looks for when the batteries are full or empty

    /** What the next hours make, in pieces that are the same all through: [{at, kind, gives, turn: 'rise', 'set' or null}]. */
    function powerHours(now) {
        const hours = [];
        for (let at = now; at < now + CONFIG.forecastMs; at = R.weatherEnd(at)) {
            const [kind, gives, before] = [R.weatherFor(state, at), R.givesAt(state, at), hours.at(-1)];
            const turn = at > now && R.isDay(at) !== R.isDay(at - 1) ? (R.isDay(at) ? 'rise' : 'set') : null;
            if (before?.kind !== kind || before.gives !== gives || turn) hours.push({ at, kind, gives, turn });
        }
        return hours;
    }

    /** The line under the switchboard: what happens next with the power. */
    function powerLine(now, ahead) {
        const [gives, uses, cap] = [R.givesAt(state, now), R.usedNow(state), R.batteryCap(state)];
        const { stored } = R.powerAt(state, now);
        const isAny = state.greenhouses.some(({ on }) => on);
        if (!state.greenhouses.length) return 'Choose a greenhouse under Build first: it is what the power is for.';
        if (!makers()) return `Nothing makes power${stored ? '' : ' yet'}. Put solar panels or a wind turbine on the farm.`;
        if (state.power.resting) return 'The lamps rest while you are away, and the batteries charge.';
        if (state.greenhouses.some(isShort)) {
            const when = ahead.lightAt ? `, at about ${CLOCK.format(ahead.lightAt)}` : '';
            return `There isn't enough power for every greenhouse. The next one gets its light back when there is more${when}.`;
        }
        if (gives > uses) {
            if (!cap) return `You make ${gives - uses} kW more than you use, and without batteries that is lost.`;
            if (stored >= cap) return `The batteries are full, and you make ${gives - uses} kW more than you use.`;
        }
        if (ahead.darkAt) return `If you stay, the power runs out at about ${CLOCK.format(ahead.darkAt)}, and the last greenhouse goes dark first.`;
        if (ahead.fullAt && gives > uses) return `The batteries charge, and are full at about ${CLOCK.format(ahead.fullAt)}.`;
        return isAny ? `There is enough power for the next ${duration(AHEAD_MS)}, also at night.` : 'Every greenhouse is switched off, so nothing uses the power.';
    }

    /** How many kW those greenhouses use when the ones that are switched on are all lit. */
    const wantedBy = (houses) => houses.reduce((sum, house) => sum + (house.on ? R.usesOf(house) : 0), 0);

    /** Why that greenhouse is lit or dark, for its row. place: counted from 0. */
    function houseState(place, ahead) {
        const house = state.greenhouses[place];
        if (house.lit) return `Has power, and uses ${number(R.usesOf(house))} kW`;
        if (!house.on) return 'Switched off';
        if (state.power.resting) return 'The lamps rest while you are away';
        const makes = `you make ${number(wantedBy(state.greenhouses.slice(0, place + 1)))} kW`;
        const needs = R.comesOnAt(state, place);
        const isNext = !state.greenhouses.slice(0, place).some(isShort) && ahead.lightAt;
        const when = isNext ? ` (at about ${CLOCK.format(ahead.lightAt)})` : '';
        return `Not enough power. It gets light when ${R.batteryCap(state) < needs ? makes : `there are ${inKwh(needs)} kWh in the batteries or ${makes}`}${when}`;
    }

    /** What grows in it, the most of it first: [[crop, how many tiles]]. */
    function growsIn({ at, shape }) {
        const counts = {};
        for (const i of R.glassTiles(state, at, shape)) {
            const { crop } = state.tiles[i];
            if (crop !== null) counts[crop] = (counts[crop] ?? 0) + 1;
        }
        return Object.entries(counts).sort(([, one], [, other]) => other - one);
    }

    /** One greenhouse on the switchboard. key: its first tile, as its number changes when it's moved up. */
    function makeBreaker(key) {
        const row = make('div', '', 'farm-breaker');
        const plate = make('b', '', 'farm-breaker-number');
        const text = make('p', '', 'farm-breaker-text');
        text.append(make('span', '', 'farm-breaker-name'), make('span', '', 'farm-breaker-state'));
        const crops = make('p', '', 'farm-breaker-crops');
        const does = make('div', '', 'farm-breaker-does');
        const at = Number(key);
        const placeOf = () => state.greenhouses.findIndex((house) => house.at === at);
        const press = (name, onClick) => {
            const button = make('button', name, 'casino-btn');
            button.type = 'button';
            button.addEventListener('click', () => onClick(placeOf()));
            return button;
        };
        const up = press('Move up', (n) => {
            act('rank', n);
            render();
            if (up.disabled) row.querySelector('input').focus();
        });
        const show = press('Show', (n) => {
            powerPopup.close();
            scene.lookAt(middleTile(state.greenhouses[n]));
            render();
        });
        show.dataset.farmShow = '';
        does.append(up, show, press('Move', (n) => {
            powerPopup.close();
            setTool(HOUSE);
            moving = n;
            scene.lookAt(middleTile(state.greenhouses[n]));
            render();
        }), press('Edit', () => { // only a custom one
            powerPopup.close();
            setDrafting(true, at);
        }), press('Take down', takeDown));
        const label = make('label', '', 'farm-breaker-switch');
        const box = document.createElement('input');
        box.type = 'checkbox';
        box.addEventListener('change', () => {
            act('lamps', placeOf(), box.checked);
            render();
        });
        label.append(make('span', 'Lamps', 'games-visually-hidden'), box);
        row.append(plate, text, crops, does, label);
        return row;
    }

    function writeBreaker(row, key, ahead) {
        const n = state.greenhouses.findIndex((house) => String(house.at) === key);
        const house = state.greenhouses[n];
        row.classList.toggle('is-lit', house.lit);
        row.classList.toggle('is-short', isShort(house));
        const plate = row.querySelector('.farm-breaker-number');
        if (plate.textContent !== String(n + 1)) plate.textContent = n + 1;
        write(row.querySelector('.farm-breaker-text'), { 'farm-breaker-name': `Greenhouse ${n + 1}${house.shape ? `, ${plural(R.glassSize(house), 'tile')}` : ''}`, 'farm-breaker-state': houseState(n, ahead) });
        const crops = growsIn(house);
        const list = row.querySelector('.farm-breaker-crops');
        const shows = JSON.stringify(crops);
        if (list.dataset.shows !== shows) {
            list.dataset.shows = shows;
            list.replaceChildren(...(crops.length ? crops.slice(0, 4).map(([crop, count]) => {
                const one = make('span', '');
                one.title = `${CROPS[crop].name} on ${plural(count, 'tile')}`;
                one.append(cropIcon(crop), String(count), make('span', ` ${CROPS[crop].name.toLowerCase()}`, 'games-visually-hidden'));
                return one;
            }) : [document.createTextNode('Nothing grows here')]));
        }
        const box = row.querySelector('input');
        box.checked = house.on;
        box.previousElementSibling.textContent = `The lamps in greenhouse ${n + 1}`;
        const [up, show, move, edit, down] = row.querySelectorAll('button');
        up.disabled = n === 0;
        up.setAttribute('aria-label', `Move greenhouse ${n + 1} up, so it keeps its light longer`);
        show.setAttribute('aria-label', `Show greenhouse ${n + 1} on the farm`);
        move.setAttribute('aria-label', `Move greenhouse ${n + 1} to another place`);
        edit.hidden = !house.shape;
        edit.setAttribute('aria-label', `Edit the shape of greenhouse ${n + 1}`);
        down.setAttribute('aria-label', `Take down greenhouse ${n + 1}`);
    }

    /** A gauge's needle and its number. part: from 0 to 1. */
    function writeDial(name, part, value, below) {
        const needle = find(`power-${name}-needle`);
        needle.style.transform = `rotate(${Math.round(-90 + 180 * Math.min(1, part))}deg)`;
        needle.closest('.farm-dial').style.setProperty('--part', Math.round(100 * Math.min(1, part)));
        put(`power-${name}`, value);
        put(`power-${name}-text`, below);
    }

    const CELLS = 10; // the batteries in the rack

    function renderPower() {
        // In Free play the greenhouse is unlocked from the start, so there it waits for the first thing that makes, keeps or uses power
        const isHere = hasOwner() ? R.isReached(state, HOUSE) : state.greenhouses.length > 0 || ['panel', 'turbine', 'powerHouse'].some((id) => R.has(state, id) > 0);
        find('power-open').hidden = !isHere;
        if (!isHere) return;
        const now = clock();
        const { stored } = R.powerAt(state, now);
        const [gives, uses, cap] = [R.givesAt(state, now), R.usedNow(state), R.batteryCap(state)];
        const dark = state.greenhouses.filter(isShort).length;
        put('power-count', dark ? `${number(dark)} dark` : cap ? `${inKwh(stored)} / ${inKwh(cap)} kWh` : `${number(gives)} kW`);
        find('power-open').classList.toggle('is-short', dark > 0);
        const part = cap ? stored / cap : 0;
        find('power-fill').style.width = `${(cap ? part : gives ? Math.min(1, gives / Math.max(uses, CONFIG.greenhouseUses)) : 0) * 100}%`;
        if (!powerPopup.open) return;

        const { panel, turbine } = state.power;
        const [sun, wind] = [panel * madeBy('panel', now), turbine * madeBy('turbine', now)];
        const mostWind = Math.max(...Object.values(CONFIG.weather).map((kind) => kind.turbine)) + CONFIG.nightWind;
        const wanted = wantedBy(state.greenhouses);
        const custom = R.customCount(state);
        writeDial('sun', panel ? sun / (panel * CONFIG.weather.sun.panel) : 0, `${number(sun)} kW`, panel ? plural(panel, 'solar panel') : 'No solar panels');
        writeDial('wind', turbine ? wind / (turbine * mostWind) : 0, `${number(wind)} kW`, turbine ? plural(turbine, 'wind turbine') : 'No wind turbines');
        writeDial('used', wanted ? uses / wanted : 0, `${number(uses)} kW`, state.greenhouses.length ? `${number(state.greenhouses.filter(({ lit }) => lit).length)} of ${plural(state.greenhouses.length, 'greenhouse')} lit` : 'No greenhouses');
        const board = find('power-board');
        for (const [name, isLive] of [['sun', sun > 0], ['wind', wind > 0], ['used', uses > 0]]) board.classList.toggle(`has-${name}`, isLive);
        board.classList.toggle('is-charging', gives > uses && stored < cap);
        board.classList.toggle('is-draining', gives < uses && stored > 0);
        const cells = find('power-cells');
        while (cells.children.length < CELLS) cells.append(make('i', ''));
        const full = part * CELLS;
        [...cells.children].forEach((cell, n) => cell.style.setProperty('--full', `${Math.round(Math.min(1, Math.max(0, full - n)) * 100)}%`));
        cells.classList.toggle('is-low', part < 0.15);
        cells.classList.toggle('is-none', !cap);
        put('power-stored', cap ? `${inKwh(stored)} / ${inKwh(cap)} kWh` : 'No batteries');
        find('power-more').hidden = R.cantUnlock(state, 'powerHouse') === 'soldOut';
        put('power-more', cap ? 'More batteries' : 'Get batteries');

        const ahead = R.powerAhead(state, AHEAD_MS);
        put('power-line', powerLine(now, ahead));
        const hours = powerHours(now);
        const most = Math.max(1, wanted, ...hours.map((one) => one.gives));
        const plot = find('power-hours');
        plot.style.setProperty('--wanted', `${wanted / most * 100}%`);
        fillRows('power-hours', hours.map(({ at, kind, gives: makes, turn }, n) => [n ? at : 0, kind, makes, turn, Math.round(makes / most * 100), makes >= wanted]), ([at, kind, makes, turn, high, isEnough]) => {
            const item = make('li', '', isEnough ? 'is-enough' : '');
            const bar = make('span', '', 'farm-hour-bar');
            const fill = make('i', '');
            fill.style.height = `${high}%`;
            bar.append(fill);
            const when = make('span', at ? CLOCK.format(at) : 'Now', 'farm-hour-time');
            item.title = `${WEATHER[kind].name}${at ? ` from ${CLOCK.format(at)}` : ''}: ${number(makes)} kW`;
            item.append(make('b', `${number(makes)} kW`), bar, icon(kind), when);
            if (turn) item.append(make('span', turn === 'rise' ? 'Sunrise' : 'Sunset', 'farm-hour-turn'));
            return item;
        });
        const turnAt = R.sunTurn(now);
        put('power-turns', `The sun ${R.isDay(now) ? 'sets' : 'rises'} at ${CLOCK.format(turnAt)} and ${R.isDay(now) ? 'rises' : 'sets'} at ${CLOCK.format(R.sunTurn(turnAt))}.${wanted ? ` The dashed line is the ${number(wanted)} kW your greenhouses use.` : ''}`);

        find('power-none').hidden = state.greenhouses.length > 0;
        find('power-order').hidden = state.greenhouses.length < 2;
        fillList(find('power-houses'), state.greenhouses.map(({ at }) => String(at)), makeBreaker, (row, key) => writeBreaker(row, key, ahead));
        put('power-houses-count', `${number(state.greenhouses.length - custom)} of ${number(SHOP[HOUSE].costs.length)} built${R.isOpen(state, CUSTOM) ? `, and ${number(custom)} of ${number(CONFIG.customGlass.most)} custom ones` : ''}`);
        find('power-shop').hidden = !['panel', 'turbine'].some((id) => R.isReached(state, id));
        find('power-unlock').hidden = !find('power-shop').hidden;
    }

    find('power-shop').addEventListener('click', () => {
        powerPopup.close();
        openPopup('shop', 'farm', R.isReached(state, 'panel') ? 'panel' : 'turbine');
    });
    for (const [name, id] of [['power-more', 'powerHouse'], ['power-unlock', 'panel']]) {
        find(name).addEventListener('click', () => {
            powerPopup.close();
            openProgress(id);
        });
    }

    // ----- The weather (see "Weather" in farmRules.js): the corner of the picture says what it is now, for how long, and
    // when the next CONFIG.forecastMs change it, and a toast says what it does when it turns to sun, rain or drought.
    // Day and night are in it too, as sunrise and sunset change the weather, and its tooltip says when the next one is

    const WEATHER = CONFIG.weather;

    const isPlainWeather = (kind) => WEATHER[kind].text === WEATHER.clear.text; // it does nothing: cloudy, and a dry night

    const SPELL_MOST = 86400000; // how far forecast() looks for the end of a spell: never that far, but then it can't go on for ever

    /** The spells of weather from now until the forecast's end: [{kind, until}], the first one the weather now. Each one goes on until it really ends, also past the forecast. */
    function forecast(now) {
        const spells = [];
        for (let at = now; at < now + CONFIG.forecastMs || spells.length === 0;) {
            const kind = R.weatherFor(state, at);
            let until = R.weatherEnd(at);
            while (R.weatherFor(state, until) === kind && until < now + SPELL_MOST) until = R.weatherEnd(until);
            spells.push({ kind, until });
            at = until;
        }
        return spells;
    }

    let shownWeather = null; // the weather when it was last written, to tell when it turns

    /** The time left, in whole minutes as it's on the picture all the time: "25 min", "1 h 5 min". */
    const minutesLeft = (ms) => duration(Math.max(60000, Math.ceil(ms / 60000) * 60000));

    function renderWeather() {
        const time = clock();
        const [now, ...later] = isShown('weather') ? forecast(time) : [{ kind: R.weatherFor(state, time), until: R.sunTurn(time) }]; // it stays dull for someone new, until chapter 2
        const { name, text } = WEATHER[now.kind];
        const head = find('weather-now');
        const turn = R.sunTurn(time);
        if (head.dataset.shows !== `${now.kind} ${turn}`) {
            head.dataset.shows = `${now.kind} ${turn}`;
            const sun = `the sun ${R.isDay(time) ? 'sets' : 'rises'} at ${CLOCK.format(turn)}`;
            // what it does is the tooltip (the pill takes the mouse for it, farm.css), and read out to screen readers
            head.replaceChildren(icon(now.kind), make('span', name), make('span', `: ${text.toLowerCase()}, `, 'games-visually-hidden'), make('span', '', 'farm-weather-left'), make('span', `, ${sun}`, 'games-visually-hidden'));
            head.title = `${text}, and ${sun}`;
        }
        const left = head.querySelector('.farm-weather-left');
        const leftText = `for ${minutesLeft(now.until - time)}`; // "for", as the boosts beside it
        if (left.textContent !== leftText) left.textContent = leftText;
        fillRows('forecast', later.map(({ kind }, n) => [n ? later[n - 1].until : now.until, kind]), ([at, kind]) => {
            const item = make('li', '');
            item.title = `${WEATHER[kind].name} from ${CLOCK.format(at)}: ${WEATHER[kind].text.toLowerCase()}`;
            item.append(icon(kind), make('span', `${WEATHER[kind].name} from `, 'games-visually-hidden'), CLOCK.format(at));
            return item;
        });
        if (shownWeather !== null && shownWeather !== now.kind && !isPlainWeather(now.kind)) toast(`${name}: ${text.toLowerCase()} until ${CLOCK.format(now.until)}.`);
        shownWeather = now.kind;
    }

    // ----- The Barn popup: a shelf for each kind of thing in it, with a crate for each seed and fertilizer, and for the sprinklers and
    // scarecrows not put down. The chosen crate is at the bottom, with the buttons that throw some of it out (the move "j"). Only written while the popup is open

    const THROWS = [1, 10, 'all']; // how many each button throws out

    /** How many of a seed, a fertilizer or something in PLACED there are in the barn. */
    const inBarn = (id) => (PLACED.includes(id) ? R.spare(state, id) : (isSeed(id) ? state.seeds : state.fertilisers)[id] ?? 0);

    /** What each shelf can have on it, in the order of the Shop. The names are the ones in data-farm-barn-<shelf>. */
    const SHELF_IDS = {
        seeds: () => [...Object.keys(CROPS), ...strainIds()],
        sacks: () => Object.keys(FERTILISERS),
        things: () => PLACED,
    };

    let crate = null; // the chosen one: a seed, a fertilizer or something in PLACED

    /** "10 wheat seeds", "10 Quick Grow" or "10 sprinklers", for the message and screen readers. */
    const throwName = (id, count) => (PLACED.includes(id) ? plural(count, placedName(id)) : isSeed(id) ? plural(count, `${seedCalled(id)} seed`) : `${number(count)} ${FERTILISERS[id].name}`);

    function throwOut(id, count) {
        if (act('j', id, count)) say(`You threw out ${throwName(id, count)}.`);
        if (PLACED.includes(tool) && R.spare(state, tool) === 0) tool = 'hand'; // its card is gone
        render();
        // The pressed button can be gone or greyed out now, which would lose the keyboard's place
        if (crate !== null && document.activeElement?.matches(':enabled')) return;
        (root.querySelector('.farm-crate[aria-pressed="true"]') ?? root.querySelector('.farm-crate') ?? root.querySelector('.farm-barn [data-farm-close]')).focus();
    }

    for (const count of THROWS) {
        const button = make('button', count === 'all' ? 'All' : String(count));
        button.type = 'button';
        button.dataset.count = count;
        button.addEventListener('click', () => throwOut(crate, count === 'all' ? inBarn(crate) : count));
        find('barn-throws').append(button);
    }

    function makeCrate(id) {
        const front = make('span', '', 'farm-crate-front');
        const button = make('button', '', 'farm-crate');
        button.type = 'button';
        front.append(make('span', '', 'farm-crate-name'), make('span', '', 'farm-crate-count'));
        button.append(isSeed(id) ? seedIcon(id) : icon(id), front);
        button.addEventListener('click', () => {
            crate = crate === id ? null : id;
            render();
        });
        return button;
    }

    /** The bottom of the popup: the chosen crate, or what to do when there's none. */
    function renderCrate() {
        for (const name of ['icon', 'about', 'throws']) find(`barn-${name}`).hidden = crate === null;
        find('barn-hint').hidden = crate !== null || R.barnCount(state) === 0;
        if (crate === null) return;
        const owned = inBarn(crate);
        const keep = R.has(state, 'trader') ? state.keep[crate] ?? 0 : 0;
        const picture = find('barn-icon');
        if (picture.dataset.shows !== crate) {
            picture.dataset.shows = crate;
            picture.replaceChildren(isSeed(crate) ? seedIcon(crate) : icon(crate));
        }
        put('barn-name', `${number(owned)} ${PLACED.includes(crate) ? `${SHOP[crate].name}${owned === 1 ? '' : 's'}` : keepName(crate)}`);
        let text = 'What you throw out is gone for good, and you get nothing back for it.';
        if (PLACED.includes(crate)) text = 'You get nothing back for one you throw out, but the next one in the Shop gets cheaper again.';
        else if (keep) text = `The Auto Trader keeps ${number(keep)}, so it ${isSeed(crate) && !isCrop(crate) ? 'makes' : 'buys'} them again. You get nothing back for what you throw out.`;
        put('barn-text', text);
        for (const button of find('barn-throws').querySelectorAll('button')) {
            const count = button.dataset.count === 'all' ? owned : Number(button.dataset.count);
            button.disabled = owned < count;
            button.setAttribute('aria-label', `Throw out ${throwName(crate, count)}`);
        }
    }

    function renderBarnPopup() {
        const popup = find('barn-throws').closest('dialog');
        if (!popup.open) return;
        popup.dataset.stage = scene.barnStage(state); // it's as broken as the barn on the farm (farm.css)
        const [count, cap] = [R.barnCount(state), R.barnCap(state)];
        put('barn-popup-count', `${number(count)} / ${number(cap)}`);
        find('barn-full').hidden = count < cap;
        find('barn-empty').hidden = count > 0;
        if (crate !== null && !(inBarn(crate) > 0)) crate = null; // all of it is gone
        for (const [shelf, idsOf] of Object.entries(SHELF_IDS)) {
            const ids = idsOf().filter((id) => inBarn(id) > 0);
            const has = ids.reduce((sum, id) => sum + inBarn(id), 0);
            find(`barn-${shelf}`).hidden = has === 0;
            find(`barn-${shelf}-part`).style.width = `${has / Math.max(cap, count) * 100}%`; // it can have more than there's room for
            put(`barn-${shelf}-count`, number(has));
            fillList(find(`barn-${shelf}-list`), ids, makeCrate, (button, id) => {
                button.setAttribute('aria-pressed', String(crate === id));
                button.querySelector('.farm-crate-name').textContent = isSeed(id) ? seedName(id) : (FERTILISERS[id] ?? SHOP[id]).name;
                button.querySelector('.farm-crate-count').textContent = number(inBarn(id));
            });
        }
        renderCrate();
    }

    // The button in the Silo popup, and the one in the Market
    for (const name of ['sell-all', 'market-sell-all']) find(name).addEventListener('click', () => {
        const coins = Object.keys(CROPS).filter((id) => R.forSale(state, id) > 0).reduce((total, id) => total + (sell(id)?.coins ?? 0), 0);
        say(`Sold for ${plural(coins, 'coin')}.`);
        render();
        if (!document.activeElement?.matches(':enabled')) document.querySelector('dialog[open] [data-farm-close]')?.focus(); // the button is greyed out now
    });

    /** An element with that text. */
    function make(tag, text, className = '') {
        const part = document.createElement(tag);
        part.textContent = text;
        part.className = className;
        return part;
    }

    /** Puts the rows in that part of the page, made by build(row), when they aren't the ones it already has. */
    function fillRows(name, rows, build) {
        const part = find(name);
        const key = JSON.stringify(rows);
        if (part.dataset.shows === key) return;
        part.dataset.shows = key;
        part.replaceChildren(...rows.map(build));
    }

    // ----- The Market: its popup is the market's price board. The list has every crop with a small graph and what it sells for, and
    // the rest is about the one that's chosen there (quote): the graph of its best price (state.prices), what now is like compared with that, the
    // factories that buy it, what's about to move the price, what planting it pays, and the buttons that sell it. The
    // percentages here are the market's own prices, as only they are in the graph, so the hot crop's ×2 is written beside
    // them. It's only written while the popup is open, and each part only when something in it changed

    const RANGES = [[30, '30 min'], [60, '1 hour'], [CONFIG.pricesKept, `${CONFIG.pricesKept / 60} hours`]]; // rounds, which are a minute each
    const QUOTE_ROUNDS = 30; // how far back the small graphs go
    const GRAPH = { least: 400, most: 1900, lines: [500, 1000, 1500], left: 46, right: 14, top: 8, bottom: 24 }; // thousandths of the usual price, which are never outside this, and the room round the graph
    const GOOD = 0.7; // now is a good time to sell when the price is higher than this part of the graph, and a bad one when it's lower than as much
    const VERDICT_ROUNDS = 5; // with a graph shorter than this, there's nothing to compare with
    const ROOM_MOST = 20000; // how many crops to try selling, to see how many it takes before the price is under the usual one

    let quote = null; // the chosen crop, or null until the popup has been open
    let range = 60; // one of RANGES
    let pointed = null; // the point in the graph that's pointed at, as how many rounds ago it was, or null
    const marketPopup = find('market').closest('dialog');
    const graph = find('graph');
    const percent = (thousandths) => `${Math.round(thousandths / 10)}%`;

    /** One of the shapes in an <svg>. */
    function shape(tag, attributes, className = '') {
        const part = document.createElementNS('http://www.w3.org/2000/svg', tag);
        for (const [name, value] of Object.entries(attributes)) part.setAttribute(name, value);
        if (className) part.setAttribute('class', className);
        return part;
    }

    /** The crop's best price before each of the last rounds, the oldest first, and what it is now at the end. */
    const pricesOf = (id, rounds) => [...state.prices[id].slice(-rounds), R.marketPrice(state, id)];

    /** The line through those points, for a <path>. */
    const lineOf = (points) => `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}`;

    /** A crop in the list, which is chosen with a click. */
    function makeQuote(id) {
        const button = make('button', '', 'farm-quote');
        button.type = 'button';
        const small = shape('svg', { viewBox: '0 0 72 28', 'aria-hidden': 'true' }, 'farm-quote-line');
        small.append(shape('path', { d: 'M0 16.6H72' }, 'is-usual'), shape('path', {}, 'is-price'));
        const about = make('span', '', 'farm-quote-about');
        about.append(make('span', CROPS[id].name, 'farm-quote-crop'), make('span', '', 'farm-quote-more'));
        const pays = make('span', '', 'farm-quote-pays');
        pays.append(make('span', '', 'farm-quote-coins'), make('span', '', 'farm-quote-percent'));
        button.append(cropIcon(id), about, small, pays);
        button.addEventListener('click', () => {
            quote = id;
            pointed = null;
            find('market').scrollTop = 0;
            render();
        });
        return button;
    }

    function writeQuote(button, id, now) {
        const way = wayOf(id);
        const has = state.silo[id] ?? 0;
        const isHot = R.hotCrop(now, state) === id;
        const prices = pricesOf(id, QUOTE_ROUNDS);
        const key = [prices, way, has, isHot, quote === id, coinsForOne(id, now)].join();
        if (button.dataset.shows === key) return;
        button.dataset.shows = key;
        button.setAttribute('aria-pressed', String(quote === id));
        const small = prices.map((price, n) => [70 - (prices.length - 1 - n) * 68 / QUOTE_ROUNDS, 27 - (price - GRAPH.least) * 26 / (GRAPH.most - GRAPH.least)]);
        button.querySelector('.is-price').setAttribute('d', lineOf(small));
        const more = button.querySelector('.farm-quote-more');
        more.textContent = [isHot ? 'Hot ×2' : '', has ? `${number(has)} in silo` : ''].filter(Boolean).join(' · ');
        more.classList.toggle('is-hot', isHot);
        setText(button.querySelector('.farm-quote-coins'), `${COIN}${coinsForOne(id, now)}`);
        const part = button.querySelector('.farm-quote-percent');
        part.className = `farm-quote-percent is-${way}`;
        part.replaceChildren(percent(R.marketPrice(state, id)), make('span', `, ${way}`, 'games-visually-hidden'));
    }

    /** Draws the graph of those prices, which end now. The colour between it and the usual price says which side of it it's on. */
    function drawGraph(prices) {
        const plot = find('graph-plot');
        const [width, height] = [plot.clientWidth, plot.clientHeight];
        const key = [quote, range, width, height, pointed, ...prices].join();
        if (!width || plot.dataset.shows === key) return;
        plot.dataset.shows = key;
        const { least, most, lines, left, right, top, bottom } = GRAPH;
        const xOf = (ago) => width - right - ago * (width - left - right) / range;
        const yOf = (price) => top + (most - price) * (height - top - bottom) / (most - least);
        const points = prices.map((price, n) => [xOf(prices.length - 1 - n), yOf(price)]);
        const usual = yOf(1000);
        const svg = shape('svg', { viewBox: `0 0 ${width} ${height}`, 'aria-hidden': 'true' });
        const label = (x, y, text, anchor) => {
            const part = shape('text', { x, y, 'text-anchor': anchor });
            part.textContent = text;
            return part;
        };
        for (const price of lines) {
            const y = Math.round(yOf(price)) + 0.5;
            svg.append(shape('path', { d: `M${left} ${y}H${width - right}` }, price === 1000 ? 'is-usual' : 'is-grid'), label(left - 8, y + 4, percent(price), 'end'));
        }
        for (const [ago, anchor] of [[range, 'start'], [range / 2, 'middle'], [0, 'end']]) svg.append(label(xOf(ago), height - 6, ago ? `${ago} min ago` : 'Now', anchor));
        if (points.length > 1) {
            const area = `${lineOf(points)}L${points.at(-1)[0].toFixed(1)} ${usual}L${points[0][0].toFixed(1)} ${usual}Z`;
            for (const [name, y, high] of [['over', top, usual - top], ['under', usual, height - bottom - usual]]) {
                const clip = shape('clipPath', { id: `farm-graph-${name}` });
                clip.append(shape('rect', { x: 0, y, width, height: high }));
                svg.append(clip, shape('path', { d: area, 'clip-path': `url(#farm-graph-${name})` }, `is-${name}`));
            }
            svg.append(shape('path', { d: lineOf(points) }, 'is-price'));
        }
        const at = points.length - 1 - (pointed ?? 0);
        if (pointed !== null) svg.append(shape('path', { d: `M${points[at][0].toFixed(1)} ${top}V${height - bottom}` }, 'is-pointed'));
        svg.append(shape('circle', { cx: points[at][0], cy: points[at][1], r: 5 }, 'is-dot'));
        plot.replaceChildren(svg);

        const tip = find('graph-tip');
        tip.hidden = pointed === null;
        if (pointed !== null) {
            const words = make('span', '');
            setText(words, ` ${inCoins(coinsAt(quote, prices[at]))}, ${agoText(pointed)}`);
            tip.replaceChildren(make('strong', percent(prices[at])), words);
            const half = tip.offsetWidth / 2;
            tip.style.left = `${Math.min(width - half, Math.max(half, points[at][0]))}px`;
            tip.style.top = points[at][1] > height / 2 ? `${top}px` : `${height - bottom - tip.offsetHeight}px`; // away from the line
        }
    }

    const agoText = (rounds) => (rounds ? `${rounds} min ago` : 'now');

    /** Points at that many rounds ago in the graph, as far as it goes. */
    function pointAtRound(rounds) {
        pointed = Math.max(0, Math.min(pricesOf(quote, range).length - 1, rounds));
        renderMarket();
    }

    graph.addEventListener('pointermove', (event) => {
        if (!isPlaying) return;
        const { left, width } = find('graph-plot').getBoundingClientRect();
        pointAtRound(Math.round((left + width - GRAPH.right - event.clientX) * range / (width - GRAPH.left - GRAPH.right)));
    });
    for (const event of ['pointerleave', 'blur']) graph.addEventListener(event, () => {
        pointed = null;
        if (isPlaying) renderMarket();
    });
    graph.addEventListener('keydown', (event) => {
        const now = pointed ?? 0;
        const to = { ArrowLeft: now + 1, ArrowDown: now + 1, ArrowRight: now - 1, ArrowUp: now - 1, PageDown: now + 10, PageUp: now - 10, Home: range, End: 0 }[event.key];
        if (to === undefined || !isPlaying) return;
        event.preventDefault();
        pointAtRound(to);
    });

    for (const [rounds, name] of RANGES) {
        const button = make('button', name);
        button.type = 'button';
        button.setAttribute('aria-pressed', String(rounds === range));
        button.addEventListener('click', () => {
            range = rounds;
            pointed = null;
            for (const one of find('quote-ranges').children) one.setAttribute('aria-pressed', String(one === button));
            render();
        });
        find('quote-ranges').append(button);
    }

    /** What the price now is like compared with those before it: [the verdict, what it's from]. */
    function verdict(prices) {
        const before = prices.slice(0, -1);
        if (before.length < VERDICT_ROUNDS) return ['The graph has just started.', 'It gets a new point every minute.'];
        const now = prices.at(-1);
        const lower = before.filter((price) => price < now).length / before.length;
        const higher = before.filter((price) => price > now).length / before.length;
        let text = 'An average time to sell.';
        if (lower >= GOOD) text = 'A good time to sell.';
        if (higher >= GOOD) text = 'A bad time to sell.';
        const average = before.reduce((sum, price) => sum + price, 0) / before.length;
        return [text, `In the last ${before.length} min the price was ${percent(Math.min(...before))} to ${percent(Math.max(...before))}, and ${percent(average)} on average.`];
    }

    /** What a tile with the crop pays each minute at the price now, while it's wet and harvested right away: all its harvests, less the seed. */
    function tilePays(id, now) {
        const { seed: price, grow, regrow = 0, times = 0, count: [least, most] } = CROPS[id];
        const bonus = R.priceBonus({ ...state, priceUntil: 0 }, id, now); // not a golden crop's, which is gone before it's ripe
        const coins = (least + most) / 2 * (1 + times) * CROPS[id].sells * R.marketPrice(state, id) * bonus / 1000000 - price;
        return coins / ((grow + times * regrow) / 60000);
    }

    /** What's about to move the price, and what the crop pays to plant: [[an icon, the text], ...] */
    function quoteFacts(id, now) {
        const facts = [];
        if (!R.isTraded(state, id)) return [['progress', `Nobody buys or sells it yet, and you can't plant it. ${howToOpen(id)}.`]];
        const farms = CONFIG.farms.flatMap((farm, n) => (R.cropsOf(state, n).includes(id) ? [n] : []));
        if (farms.length) {
            const names = LIST.format(farms.map((n) => CONFIG.farms[n].name + (R.isFarmOwned(state, n) ? ' (yours)' : '')));
            const next = Math.min(...farms.map((n) => R.nextLoad(state, n)));
            const when = isMoving(now) ? ` The next load comes in ${duration(next - now)}, and then the price usually falls.` : '';
            facts.push([CONFIG.farms[farms[0]].icon, `${names} ${farms.length === 1 ? 'sells' : 'sell'} it too.${when}`]);
        } else facts.push(['greenAcres', 'None of the other farms sell it now, so the price can go up.']);
        const uses = CONFIG.factories.filter((factory, n) => state.factories[n].includes(id));
        if (uses.length) facts.push([uses[0].icon, `${LIST.format(uses.map(({ name }) => name))} ${uses.length === 1 ? 'is' : 'are'} making something with it, and ${uses.length === 1 ? 'uses' : 'use'} up the stock faster.`]);
        else facts.push(['bakery', 'No factory is making something with it now, so the stock lasts longer.']);
        if (R.isRowFull(state, id)) facts.push(['book', `You sell it for ${CONFIG.stickerBonus / 10}% more, as its row in your Collection Book is full.`]);
        if (R.isUnlocked(state, id)) {
            const open = Object.keys(CROPS).filter((crop) => R.isUnlocked(state, crop));
            const pays = tilePays(id, now);
            const place = open.filter((crop) => tilePays(crop, now) > pays).length + 1;
            facts.push(['seedBag', `Planting it earns about ${inCoins(pays < 10 ? Math.round(pays * 10) / 10 : Math.round(pays))} a minute on each tile at this price${open.length > 1 ? `, which is no. ${place} of the ${open.length} crops you can plant` : ''}.`]);
        } else facts.push(['progress', `You can't plant it yet. ${CROPS[id].stump ? `${howToOpen(id)}.` : 'It\'s unlocked under Progress.'}`]);
        return facts;
    }

    /** Whether the market moves now: it stands still a while after the last move. */
    const isMoving = (now) => state.lastAction + CONFIG.marketAwayMs > now;

    /** How many of them can be sold while the price is at least the usual one. */
    const goodSale = (id, count, now) => R.trySale(state, id, count, now, 1000 * R.priceBonus(state, id, now)).sold;

    function sellQuote(count) {
        const done = count > 0 ? act('v', quote, count) : null;
        if (done) say(`Sold for ${plural(done.coins, 'coin')}.`);
        render();
        if (!document.activeElement?.matches(':enabled') || document.activeElement.hidden) root.querySelector('.farm-quote[aria-pressed="true"]').focus(); // the button is gone or greyed out now
    }
    find('quote-all').addEventListener('click', () => sellQuote(R.forSale(state, quote)));
    find('quote-some').addEventListener('click', () => sellQuote(goodSale(quote, R.forSale(state, quote), clock())));

    /** The bottom: how many of the chosen crop there are, what selling them does to the price, and the buttons. */
    function renderQuoteSale(now) {
        const inSilo = state.silo[quote] ?? 0;
        const has = R.forSale(state, quote); // without what the player keeps back
        const price = R.marketPrice(state, quote);
        const [all, some] = [find('quote-all'), find('quote-some')];
        put('quote-have', inSilo ? `${number(inSilo)} ${manyName(quote, inSilo)} in your silo${has < inSilo ? `, and you keep ${number(inSilo - has)}` : ''}` : `No ${manyName(quote, 0)} in your silo`);
        const sale = R.trySale(state, quote, has, now);
        const good = goodSale(quote, has || ROOM_MOST, now);
        const [from, to] = [percent(price), percent(sale.price)];
        let room = `Selling ${has === 1 ? 'it' : 'them all'} ${from === to ? 'doesn\'t change the price' : `takes the price from ${from} to ${to}`}.`;
        if (!has) {
            room = 'It pays less than usual now.';
            if (good > 0) room = good < ROOM_MOST ? `You could sell ${number(good)} before the price is under 100%.` : 'You could sell a lot before the price is under 100%.';
        }
        put('quote-room', room);
        all.hidden = has === 0 || Object.keys(CROPS).every((id) => id === quote || R.forSale(state, id) === 0); // Sell all does the same when it's the only crop
        put('quote-all', `Sell ${number(has)} ${manyName(quote, has)} for ${inCoins(sale.coins)}`);
        some.hidden = good === 0 || good >= has;
        if (!some.hidden) {
            put('quote-some', `Sell ${number(good)} for ${inCoins(R.saleValue(state, quote, good, now))}`);
            some.title = 'As many as you can sell before the price is under 100%';
        }
    }

    /** The factories that buy the chosen crop, the one that pays the most first, as that's where the player's go. */
    function renderBuyers(now) {
        const buyers = CONFIG.factories.flatMap(({ name, icon: picture, uses }, n) => (uses.includes(quote) ? [{ n, name, picture, price: R.factoryPrice(state, n, quote) }] : []));
        const best = R.bestFactory(state, quote);
        buyers.sort((a, b) => (b.n === best) - (a.n === best) || b.price - a.price || a.n - b.n);
        const bonus = R.priceBonus(state, quote, now) / 1000;
        fillRows('buyers', buyers.map(({ n, name, picture, price }) => [name, picture, n === best, Math.round(state.stores[n][quote][0] / 10), coinsForOne(quote, now, price * bonus), percent(price)]), ([name, picture, isBest, stock, each, price]) => {
            const row = make('tr', '', isBest ? 'is-best' : '');
            const buyer = make('th', '');
            buyer.scope = 'row';
            const both = make('span', '', 'farm-buyer');
            both.append(icon(picture), make('span', name));
            if (isBest) both.append(make('span', 'Buys yours', 'farm-buyer-best'));
            buyer.append(both);
            const has = make('td', '');
            const bar = make('span', '', 'farm-bar');
            const fill = make('span', '', 'farm-bar-fill');
            fill.style.width = `${stock}%`;
            bar.append(fill);
            has.append(bar, make('span', `${stock}%`));
            const pays = make('td', '');
            setText(pays, `${COIN}${each}`);
            pays.append(make('span', price));
            row.append(buyer, has, pays);
            return row;
        });
    }

    function renderMarket() {
        if (!marketPopup.open) return;
        const now = clock();
        const ids = Object.keys(CROPS).filter((id) => R.isTraded(state, id) || knowsVines()); // what grows in the vines is a surprise until then
        // The first time, it's the crop in the silo that's worth the most, or else the one that's planted now, or the first one
        quote ??= ids.filter((id) => state.silo[id] > 0).map((id) => [id, R.saleValue(state, id, state.silo[id], now)]).sort(([, a], [, b]) => b - a)[0]?.[0] ?? seedOf(seed)?.crop ?? ids[0];
        put('market-next', isMoving(now) ? `Prices move in ${duration(state.roundAt - now)}` : 'Prices move again after your next move');

        const isOpen = (id) => R.isUnlocked(state, id) || state.silo[id] > 0;
        fillList(find('quotes'), ids.filter(isOpen), makeQuote, (button, id) => writeQuote(button, id, now));
        fillList(find('quotes-later'), ids.filter((id) => !isOpen(id)), makeQuote, (button, id) => writeQuote(button, id, now));
        find('quotes-locked').hidden = ids.every(isOpen);

        const { name, sells } = CROPS[quote];
        const picture = find('quote-icon');
        if (picture.dataset.shows !== quote) {
            picture.dataset.shows = quote;
            picture.replaceChildren(cropIcon(quote));
            graph.dataset.key = quote; // its colour
        }
        put('quote-name', name);
        const bonus = R.priceBonus(state, quote, now) / 1000;
        const times = bonus > 1 ? `, ×${bonus} now` : '';
        put('quote-coins', `${inCoins(coinsAt(quote, R.marketPrice(state, quote) * bonus))}:`);
        put('quote-price', `${percent(R.marketPrice(state, quote))} of the usual ${inCoins(sells)}${times}, ${wayOf(quote)}`);

        const prices = pricesOf(quote, range);
        if (pointed !== null) pointed = Math.min(pointed, prices.length - 1);
        drawGraph(prices);
        const at = pointed ?? 0;
        graph.setAttribute('aria-valuemax', prices.length - 1);
        graph.setAttribute('aria-valuenow', prices.length - 1 - at);
        graph.setAttribute('aria-valuetext', `${percent(prices.at(-1 - at))}, ${agoText(at)}`);
        const [text, from] = verdict(prices);
        put('quote-verdict', text);
        put('quote-range', from);
        renderBuyers(now);
        fillRows('quote-facts', quoteFacts(quote, now), ([sign, fact]) => {
            const item = make('li', '');
            const words = make('span', '');
            setText(words, fact);
            item.append(icon(sign), words);
            return item;
        });
        renderQuoteSale(now);
    }

    function buy(id) {
        if (act('b', id)) {
            message.until = 0; // what it's for is more use than what was said before
            if (id === 'weeder') say('You got: Weeder. It is with your tools.'); // Niels says how it works, and there may be no weeds to try it on yet
            else if (!openTip(id) && !PLACED.includes(id)) say(`You got: ${SHOP[id].name}.`);
            if (id === 'sprinkler') openTip('market');
            if (PLACED.includes(id)) setTool(id);
            if (id === 'land') scene.fit(state, true, isMarking());
        }
        render();
    }

    // ----- Progress (see "Progress" in farmRules.js; the chapters and the tree are HBHUB_FARM_CHAPTERS and HBHUB_FARM_TREE in farm.php).
    // Its popup is the ground under the farm, with a layer of soil for each chapter, and turf on top where a plant for each chapter
    // grows (the crop it's about): the finished ones' are full-grown, and the one the player is in grows with its tasks. It has two tabs.
    // Chapter: the one the player is in on a wooden sign, with its text and the button that starts the next one, its tasks as seed packets
    // under it, and then all the layers with what the chapters are called and their texts.
    // Unlock: the tree, with a part for each chapter, which opens at the one that's chosen in it. Each thing is a button (data-thing)
    // that only chooses it: what it does, a small description, what it costs and the button that unlocks it are at the bottom all the time. What's locked is
    // stuck in a rock. The roots from each thing to the ones it opens are drawn behind them (drawRoots()), but not on a small screen, where the things in a chapter are
    // just after each other (farm.css). The goal over the farm is the first task that isn't done. A finished task gets a toast, and
    // starting the next chapter pays the reward and opens a popup of its own (data-farm-popup="chapter-done", nextChapter())

    const tree = find('tree');
    const roots = find('roots');
    const progressPopup = tree.closest('dialog');
    const NO_MORE_CHAPTERS = 'There are no more chapters so far. Keep growing: the farm can still get bigger.';
    let chosenThing = null; // its id in TREE, or null until the tree is shown, which then chooses one
    let treeWidth = 0; // 0 while it isn't shown
    let doneBefore = null; // {chapter: its number, tasks: the ones that were done the last time it was drawn, isDone: whether all were}, to tell when one is

    const showProgressTab = makeTabs('progress', (name) => {
        find('progress-foot').hidden = name !== 'unlock';
        if (isPlaying) renderProgress();
    });
    progressPopup.addEventListener('close', () => {
        chosenThing = null; // there may be something better to unlock the next time
    });

    /** Opens Progress, at that thing in the tree, or at the chapter without one. In Free play that thing is in the Shop. */
    function openProgress(id = null) {
        if (R.isFree(state)) {
            openPopup('shop', 'farm', id);
            return;
        }
        showProgressTab(id ? 'unlock' : 'chapter');
        chosenThing = id;
        if (!progressPopup.open) progressPopup.showModal();
        tipDone('openProgress');
        const asked = lookWanted();
        if (asked) see(LOOKS[asked].seen);
        if (isPlaying) render();
    }

    /** What the game says about that thing in the tree: a crop, a fertilizer, a drone, something in the shop...: {name, text, icon}. */
    function aboutThing(id) {
        const { name, text, icon: picture = id } = TREE[id].name ? TREE[id] : CROPS[id] ?? FERTILISERS[id] ?? DRONES[id] ?? CHARGERS[id] ?? SHOP[id] ?? { ...TREE[id], name: GOODS[id].name }; // a recipe's text is in the tree
        return { name, icon: picture, text: isCrop(id) ? `${ripeAfter(id, CROPS[id].grow).replace('r', 'R')}, sells for about ${inCoins(CROPS[id].sells)}` : text };
    }

    /** Where to go with it once it's unlocked: [what it says, the button's text, what that does], or null for an upgrade. */
    function whereToGet(id) {
        if (R.isUpgrade(id)) return null;
        if (GOODS[id]) return [`Unlocked. Make it in the ${SHOP[GOODS[id].machine].name}.`, `Open the ${SHOP[GOODS[id].machine].name}`, () => openInstead('goods', GOODS[id].machine)];
        if (id === 'buyout') return ['Unlocked. Buy them under Farms.', 'Open Farms', () => openInstead('buyout')];
        if (id === FENCE) return [state.vines.won ? 'Unlocked, but the vines are gone.' : 'Unlocked. Choose it under Build.', 'Back to the farm', () => {
            progressPopup.close();
            if (canFence()) setTool(FENCE);
        }];
        if (id === HOUSE) return [canBuildHouse() ? 'Unlocked. Choose it under Build.' : 'You have built all of them.', 'Back to the farm', () => {
            progressPopup.close();
            if (canBuildHouse()) setTool(HOUSE);
        }];
        if (id === CUSTOM) return [canDraft() ? 'Unlocked. Choose it under Build and draw it.' : 'You have built as many as there can be.', canDraft() ? 'Draw one' : 'Back to the farm', () => {
            progressPopup.close();
            if (canDraft()) setDrafting(true);
        }];
        if (id === 'paintShop') return ['Unlocked. Buy them under Android.', 'Open Android', () => openInstead('android')];
        const tab = Object.entries({ seeds: CROPS, fertiliser: FERTILISERS, farm: SHOP }).find(([, list]) => list[id])?.[0] ?? 'drones';
        return [isCrop(id) ? 'Unlocked. Buy its seeds in the Shop.' : 'Unlocked. Buy it in the Shop.', 'Open the Shop', () => openInstead('shop', tab, id)];
    }

    /** Closes Progress and opens that popup, the Shop at that tab with that thing on the counter. */
    function openInstead(name, tab, ware) {
        progressPopup.close();
        openPopup(name, tab, ware);
    }

    /** Why it can't be unlocked now, for the line at the bottom, or nothing when it can. */
    function whyNot(id) {
        const why = R.cantUnlock(state, id);
        if (why === 'soldOut') return R.isUpgrade(id) ? 'You have this.' : whereToGet(id)[0];
        if (why === 'laterChapter') return `Opens in chapter ${TREE[id].chapter}`;
        if (why === 'needsOther') return `Unlock ${LIST.format(TREE[id].needs.filter((one) => !R.isReached(state, one)).map((one) => aboutThing(one).name))} first`;
        return why === 'coins' ? `You need ${plural(R.unlockCost(state, id) - state.coins, 'more coin')}` : '';
    }

    function unlock(id) {
        const isNew = !R.isReached(state, id); // and not an upgrade's next level
        if (act('unlock', id)) {
            message.until = 0;
            if (isNew) remarkOn(id);
            if (['paintShop', FENCE, SPRAY, HOUSE, CUSTOM, 'panel', 'turbine'].includes(id) && openTip(id)) say(`Unlocked: ${aboutThing(id).name}.`);
            else if (!R.isUpgrade(id)) say(`Unlocked: ${aboutThing(id).name}.`);
            else if (!openTip(id === 'can' ? 'bigCan' : id)) say(`You got: ${SHOP[id].name}.`);
            if (['truck', 'lab', 'powerHouse', ...MACHINES].includes(id)) scene.fit(state, true, isMarking()); // the loading station is beside the farm, and the others behind it
            const thing = things.get(id);
            thing.classList.remove('is-new');
            void thing.offsetWidth; // so it jumps again for the next level
            thing.classList.add('is-new');
        }
        render();
    }

    /** Shows the popup about the chapter the player is in now: what comes and what can be unlocked. reward: the coins for the last one, or none. */
    function showChapter(title, reward = '') {
        const next = CHAPTERS[state.chapter - 1];
        put('done-title', title);
        find('done-reward').hidden = !reward;
        put('done-reward', reward);
        put('done-number', next ? `Chapter ${state.chapter} of ${CHAPTERS.length}` : 'Every chapter is done');
        put('done-name', next ? next.name : 'You made it all the way');
        put('done-text', next ? next.text : NO_MORE_CHAPTERS);
        const opened = Object.keys(TREE).filter((id) => TREE[id].chapter === state.chapter);
        find('done-opened').hidden = opened.length === 0;
        find('done-things').replaceChildren(...opened.map((id, n) => {
            const { name, icon: picture } = aboutThing(id);
            const thing = makeButton('farm-thing', icon(picture), ['farm-thing-name', 'farm-thing-state'], () => leaveDone(id));
            write(thing, { 'farm-thing-name': name, 'farm-thing-state': priceTag(R.unlockCost(state, id) ?? 0) });
            thing.classList.toggle('is-ready', R.cantUnlock(state, id) === null);
            const item = document.createElement('li');
            item.style.setProperty('--n', n); // they come one after the other (farm.css)
            item.append(thing);
            return item;
        }));
        put('done-go', next ? 'See what you can unlock' : 'Back to the farm');
        progressPopup.close();
        donePopup.showModal();
    }

    /** Starts the next chapter, and shows the popup about it. */
    function nextChapter() {
        const result = act('chapter');
        if (result) {
            showChapter(`Chapter ${state.chapter - 1} is done!`, `+${inCoins(result.coins)}`);
            // The toast that said to go on isn't needed any more, whether it's shown now or waits for another one
            const isOver = (text) => text.startsWith(`Chapter ${state.chapter - 1} is done!`);
            for (let n = toasts.length - 1; n > 0; n--) if (isOver(toasts[n])) toasts.splice(n, 1);
            if (toasts.length && isOver(toasts[0])) find('clear').querySelector('.toast')?.click();
        }
        render();
    }

    /**
     * Someone who had finished every chapter there was is in the next one as soon as the game gets it, without having pressed
     * anything. They get the same popup about it the first time they're back, and the move "seen" remembers that, on every computer.
     */
    function tellChapter() {
        if (state.chapter > CHAPTERS.length || state.chapterSeen >= state.chapter) return;
        showChapter('There is a new chapter!');
        act('seen');
    }

    const donePopup = find('done-title').closest('dialog');

    /** Closes the popup about a finished chapter, and goes on to that thing in the tree when there is one. */
    function leaveDone(id) {
        donePopup.close();
        if (id) openProgress(id);
    }

    // The first thing there that can be unlocked with the coins the player has now, or else the cheapest
    find('done-go').addEventListener('click', () => {
        const [first] = Object.keys(TREE).filter((id) => TREE[id].chapter === state.chapter && !R.isReached(state, id))
            .sort((one, other) => (R.cantUnlock(state, one) !== null) - (R.cantUnlock(state, other) !== null) || R.unlockCost(state, one) - R.unlockCost(state, other));
        leaveDone(first);
    });

    /** One thing in the tree. Its place there is its column and row in the config, which small screens don't use. */
    function makeThing(id) {
        const { name, icon: picture } = aboutThing(id);
        const button = makeButton('farm-thing', icon(picture), ['farm-thing-name', 'farm-thing-state'], () => {
            chosenThing = id;
            renderProgress();
        });
        button.dataset.thing = id;
        write(button, { 'farm-thing-name': name, 'farm-thing-state': '' });
        return button;
    }

    // One part for each chapter, which stay the same: only what's written in them changes
    CHAPTERS.forEach(({ name }, n) => {
        const part = make('section', '', 'farm-tree-chapter');
        const title = make('h3', '', 'farm-tree-title');
        title.append(make('span', `Chapter ${n + 1}: ${name}`), make('span', '', 'farm-tree-state'));
        const list = make('ul', '', 'farm-tree-things');
        for (const [id, { chapter, place: [column, row] }] of Object.entries(TREE)) {
            if (chapter !== n + 1) continue;
            const item = make('li', '');
            item.style.gridArea = `${row} / ${column}`;
            item.append(makeThing(id));
            list.append(item);
        }
        part.append(title, list);
        tree.append(part);
    });

    const things = new Map([...tree.querySelectorAll('[data-thing]')].map((button) => [button.dataset.thing, button]));

    /** One path in an SVG. */
    function makePath(className, d) {
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('class', className);
        path.setAttribute('d', d);
        return path;
    }

    /** A root straight down from y to end, as the rest of a path: it bends a bit to one side and then the other on the way. */
    function rootDown(x, y, end) {
        const bends = Math.max(1, Math.round((end - y) / 44));
        const step = (end - y) / bends;
        return Array.from({ length: bends }, (_, n) => `Q${x + (n % 2 ? -7 : 7)} ${y + (n + 0.5) * step} ${x} ${y + (n + 1) * step}`).join('');
    }

    /**
     * Draws the roots, from where the things are now: down from each to the ones under it, or straight across to one beside it.
     * What needs nothing has its root from the turf, beside its column when there's something else in it higher up. Each root is
     * a <g> with the dead root, the thin ones on its sides, and the living one that grows along it (farm.css).
     */
    function drawRoots() {
        const from = tree.getBoundingClientRect();
        if (!from.width) return;
        const at = (id) => {
            const box = things.get(id).getBoundingClientRect();
            return { x: (box.left + box.right) / 2 - from.left, wide: box.width, top: box.top - from.top + 6, bottom: box.bottom - from.top };
        };
        const drawn = Object.entries(TREE).flatMap(([id, { chapter, needs, place: [column, row] }]) => (needs.length ? needs : [null]).map((other) => {
            const to = at(id);
            let line;
            let [x, y] = [to.x, 0];
            if (other && TREE[other].chapter === chapter && TREE[other].place[1] === row) {
                const one = at(other);
                y = to.top + 30; // the middle of the picture
                line = `M${one.x} ${y}C${one.x + 60} ${y + 14} ${to.x - 60} ${y - 14} ${to.x} ${y}`;
            } else {
                if (other) [x, y] = [at(other).x, at(other).bottom];
                else if (Object.values(TREE).some((one) => one.place[0] === column && one.chapter < chapter)) x += to.wide / 2 + 2;
                const turn = x === to.x ? to.top : Math.max(y, to.top - 60); // where it leaves its column for the other one
                line = `M${x} ${y}${turn > y ? rootDown(x, y, turn) : ''}${turn < to.top ? `C${x} ${turn + 40} ${to.x} ${to.top - 40} ${to.x} ${to.top}` : ''}`;
            }
            let hairs = '';
            for (let down = y + 30, side = 1; down < to.top - 34; down += 37, side = -side) hairs += `M${x} ${down}q${side * 5} 3 ${side * 13} 13`;
            const root = document.createElementNS('http://www.w3.org/2000/svg', 'g');
            root.dataset.to = id;
            if (other) root.dataset.from = other;
            root.append(makePath('farm-root', line), makePath('farm-root-hairs', hairs), makePath('farm-root-alive', line));
            root.lastChild.setAttribute('pathLength', '1');
            return root;
        }));
        roots.setAttribute('viewBox', `0 0 ${from.width} ${from.height}`);
        roots.replaceChildren(...drawn);
    }

    new ResizeObserver(() => { // also when the tree is shown
        drawRoots();
        if (isPlaying) renderProgress();
        const isShown = treeWidth === 0 && tree.clientWidth > 0;
        treeWidth = tree.clientWidth;
        if (isShown && chosenThing) { // it starts at the chapter of what's chosen, not at the first one
            const scroll = find('progress-scroll');
            scroll.scrollTop += things.get(chosenThing).closest('.farm-tree-chapter').getBoundingClientRect().top - scroll.getBoundingClientRect().top - 12;
        }
    }).observe(tree);

    /** The crop that chapter is about, which grows for it on the turf: its own (plant), or the first its tasks ask for. */
    const cropOf = ({ tasks, plant }) => plant ?? tasks.find(({ what }) => what === 'picked')?.id ?? 'wheat';

    // What's on a task's seed packet when it isn't about something with an id
    const TASK_ICONS = { caught: 'wheat', drones: 'drone', jobs: 'harvestDrone', contracts: 'truck', traded: 'trader', research: 'lab', strains: 'testTube', farms: 'greenAcres', dishes: 'soup', goodsContracts: 'truck', sprout: 'vine', vines: 'vines', roots: 'vineRoot', heart: 'vineHeart', power: 'power' };

    /** That thing on its bit of the farm: soil for what's planted or spread, and grass for the rest. */
    const onGround = (id, picture) => [icon(isCrop(id) || FERTILISERS[id] ? 'plotSoil' : 'plotGrass'), icon(picture)];

    /** Marks a chapter's part as finished, or as one that's still to come. */
    function markChapter(part, n) {
        part.classList.toggle('is-done', n < state.chapter);
        part.classList.toggle('is-here', n === state.chapter);
        part.classList.toggle('is-later', n > state.chapter);
    }

    function renderProgress() {
        const chapter = CHAPTERS[state.chapter - 1];
        const isDone = R.isChapterDone(state);
        const finished = chapter ? chapter.tasks.filter((task) => R.chapterCount(state, task) >= task.count) : [];
        if (doneBefore?.chapter !== state.chapter) { // the first time, or a new chapter: what's done already isn't news
            doneBefore = { chapter: state.chapter, tasks: new Set(finished), isDone };
        } else if (isDone && !doneBefore.isDone) {
            doneBefore.isDone = true;
            sounds.play('done');
            toast(`Chapter ${state.chapter} is done! Press Go on to get ${plural(chapter.reward, 'coin')} and see what comes next.`);
        } else if (!isDone) {
            for (const task of finished) {
                if (doneBefore.tasks.has(task)) continue;
                doneBefore.tasks.add(task);
                sounds.play('done');
                toast(`Task done: ${lower(task.text)}. That's ${finished.length} of ${chapter.tasks.length} in this chapter.`);
            }
        }
        const doneTasks = chapter ? finished.length : 1;
        find('progress-open').hidden = !isShown('progress') || R.isFree(state);
        put('progress-count', chapter ? `Chapter ${state.chapter}` : 'All chapters');
        find('progress-fill').style.width = `${doneTasks / (chapter?.tasks.length ?? 1) * 100}%`;
        if (!progressPopup.open) return;

        const grown = chapter ? chapter.tasks.reduce((sum, task) => sum + Math.min(1, R.chapterCount(state, task) / task.count), 0) / chapter.tasks.length : 1;
        fillList(find('turf'), CHAPTERS.map((one, n) => String(n + 1)), (key) => {
            const plant = make('span', '', 'farm-turf-plant');
            plant.append(cropIcon(cropOf(CHAPTERS[key - 1])));
            return plant;
        }, (plant, key) => {
            markChapter(plant, Number(key));
            plant.style.setProperty('--grown', key < state.chapter ? 1 : grown);
        });
        put('chapter-number', chapter ? `Chapter ${state.chapter} of ${CHAPTERS.length}` : 'Every chapter is done');
        put('chapter-name', chapter ? chapter.name : 'You made it all the way');
        put('chapter-text', chapter ? chapter.text : NO_MORE_CHAPTERS);
        find('chapter-reward').hidden = !chapter;
        put('chapter-reward', chapter ? `Reward: ${inCoins(chapter.reward)}` : '');
        fillList(find('tasks'), (chapter?.tasks ?? []).map((task, n) => String(n)), () => {
            const row = make('div', '', 'farm-task');
            const bar = make('div', '', 'farm-bar');
            bar.append(make('div', '', 'farm-bar-fill'));
            row.append(make('div', '', 'farm-task-picture'), make('span', '', 'farm-task-text'), make('span', '', 'farm-task-count'), bar);
            return row;
        }, (row, key) => {
            const task = chapter.tasks[key];
            const count = Math.min(task.count, R.chapterCount(state, task));
            const picture = row.querySelector('.farm-task-picture');
            const about = task.id ?? task.what;
            if (picture.dataset.of !== about) { // the packets are the same ones in every chapter
                picture.dataset.of = about;
                picture.replaceChildren(...(about === 'land' ? [icon('land')] : onGround(task.what === 'caught' ? 'wheat' : task.id, task.id ?? TASK_ICONS[task.what])));
            }
            row.classList.toggle('is-done', count === task.count);
            write(row, { 'farm-task-text': task.text, 'farm-task-count': count === task.count ? 'Done' : `${number(count)} / ${number(task.count)}` });
            row.querySelector('.farm-bar-fill').style.width = `${count / task.count * 100}%`;
        });
        const button = find('chapter-next');
        find('chapter-go').hidden = !chapter;
        button.disabled = !isDone;
        put('chapter-left', chapter ? `${doneTasks} of ${chapter.tasks.length} tasks done` : '');
        put('chapter-next', state.chapter < CHAPTERS.length ? `Start chapter ${state.chapter + 1}` : 'Finish the last chapter');

        const stateOf = (n) => (n < state.chapter ? 'Done' : n === state.chapter ? 'You are here' : `Opens after chapter ${n - 1}`);
        fillList(find('chapters'), CHAPTERS.map((one, n) => String(n + 1)), (key) => {
            const row = make('div', '', 'farm-chapter-row');
            const root = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            root.setAttribute('class', 'farm-taproot');
            root.setAttribute('viewBox', '0 0 20 100');
            root.setAttribute('preserveAspectRatio', 'none');
            root.setAttribute('aria-hidden', 'true');
            root.append(makePath('', 'M10 0Q17 25 10 50T10 100'));
            const knot = make('div', '', 'farm-knot');
            knot.append(cropIcon(cropOf(CHAPTERS[key - 1])));
            row.append(root, knot, make('span', '', 'farm-chapter-title'), make('span', '', 'farm-tree-state'), make('span', '', 'farm-chapter-story'));
            return row;
        }, (row, key) => {
            const { name, text } = CHAPTERS[key - 1];
            markChapter(row, Number(key));
            write(row, { 'farm-chapter-title': `Chapter ${key}: ${name}`, 'farm-tree-state': stateOf(Number(key)), 'farm-chapter-story': text });
        });

        if (!tree.clientWidth) return; // the other tab is open
        tree.querySelectorAll('.farm-tree-state').forEach((span, n) => {
            if (span.textContent !== stateOf(n + 1)) span.textContent = stateOf(n + 1);
            markChapter(tree.children[n], n + 1);
        });
        const isHere = (id) => Number(TREE[id].chapter === state.chapter);
        const ids = Object.keys(TREE).sort((one, other) => isHere(other) - isHere(one)); // this chapter's before the rest
        chosenThing ??= ids.find((id) => R.cantUnlock(state, id) === null) ?? ids.find((id) => R.cantUnlock(state, id) === 'coins') ?? ids[0];
        for (const [id, thing] of things) {
            const why = R.cantUnlock(state, id);
            const price = R.unlockCost(state, id);
            const isReached = R.isReached(state, id);
            thing.setAttribute('aria-pressed', String(id === chosenThing));
            thing.classList.toggle('is-reached', isReached);
            thing.classList.toggle('is-ready', why === null);
            thing.classList.toggle('is-locked', !isReached && (why === 'laterChapter' || why === 'needsOther'));
            const levels = R.isUpgrade(id) && isReached && SHOP[id].costs.length > 1 ? `Level ${R.has(state, id)} of ${SHOP[id].costs.length}` : '';
            write(thing, { 'farm-thing-name': aboutThing(id).name, 'farm-thing-state': levels || (isReached ? 'Unlocked' : priceTag(price)) });
        }
        // A root is alive once what it comes from is unlocked, and one from the turf once its chapter has started
        for (const { classList, dataset } of roots.children) classList.toggle('is-alive', dataset.from ? R.isReached(state, dataset.from) : TREE[dataset.to].chapter <= state.chapter);

        const about = aboutThing(chosenThing);
        const price = R.unlockCost(state, chosenThing);
        const why = R.cantUnlock(state, chosenThing);
        const get = why === 'soldOut' ? whereToGet(chosenThing) : null;
        const isNext = R.isReached(state, chosenThing); // a level after the first
        const picture = find('thing-icon');
        if (picture.dataset.of !== chosenThing) {
            picture.dataset.of = chosenThing;
            picture.replaceChildren(...onGround(chosenThing, about.icon));
        }
        put('thing-name', about.name);
        put('thing-text', about.text);
        put('thing-about', TREE[chosenThing].about);
        put('thing-why', whyNot(chosenThing));
        const doIt = find('thing-unlock');
        doIt.hidden = price === null && !get;
        doIt.disabled = !get && why !== null;
        put('thing-unlock', get ? get[1] : price === null ? '' : `${isNext ? 'Upgrade' : 'Unlock'} for ${inCoins(price)}`);
    }

    find('thing-unlock').addEventListener('click', () => {
        if (R.cantUnlock(state, chosenThing) === 'soldOut') whereToGet(chosenThing)?.[2]();
        else unlock(chosenThing);
    });
    find('chapter-next').addEventListener('click', nextChapter);

    // Where the tasks that aren't about something with an id are done: [what has to be unlocked first, the popup, what's on the button, which of the Shop's tabs, and what's on its counter]
    const TASK_PLACES = {
        drones: ['drone', 'shop', 'Shop', 'drones', 'drone'], contracts: ['truck', 'contracts', 'Contracts'], traded: ['trader', 'silo', 'Silo'],
        research: ['lab', 'lab', 'DNA Lab'], strains: ['lab', 'lab', 'DNA Lab'], farms: ['buyout', 'buyout', 'Farms'],
        dishes: ['kitchen', 'goods', 'Goods', 'kitchen'], goodsContracts: ['mill', 'contracts', 'Contracts'], power: [HOUSE, 'power', 'Power'],
        ...Object.fromEntries(['sprout', 'vines', 'roots', 'heart'].map((what) => [what, [undefined, 'vines', 'Vines']])),
    };

    /** The same for a good to make: its recipe, or the machine when it comes with it. */
    const makePlace = (id) => [TREE[id] ? id : GOODS[id].machine, 'goods', 'Goods', GOODS[id].machine];

    /**
     * The goal over the farm: {text, percent, button: what's on it, isOff: whether it can't be pressed, does: what it does}. It's the
     * first task of the chapter that isn't done, or starting the next chapter. When the task is to buy something the Shop sells,
     * it's to save up for that, and the button buys it. Else the button opens where the task is done, or what has to be unlocked for it. After the last chapter and in Free play it's the cheapest of More Land and Bigger Silo.
     */
    function goal() {
        const saveUp = (id, price, does) => {
            const percent = price ? Math.min(100, Math.floor(state.coins / price * 100)) : 100; // the first sprinkler is free
            return { percent, button: 'Buy', isOff: state.coins < price, does, text: percent === 100 ? `You can buy: ${SHOP[id].name}` : `Next: ${SHOP[id].name}, ${percent}% of ${inCoins(price)}` };
        };
        const chapter = CHAPTERS[state.chapter - 1];
        if (!chapter) {
            const [id] = ['land', 'silo'].filter((one) => R.cost(state, one) !== null).sort((one, other) => R.cost(state, one) - R.cost(state, other));
            if (!id) return { text: 'You have reached every goal so far', percent: 100, button: 'Buy', isOff: true, does: () => {} };
            return saveUp(id, R.cost(state, id), () => (TREE[id] ? unlock(id) : buy(id)));
        }
        if (R.isChapterDone(state)) return { text: `Chapter ${state.chapter} is done! Reward: ${inCoins(CHAPTERS[state.chapter - 1].reward)}`, percent: 100, button: 'Go on', isOff: false, does: nextChapter };
        const task = chapter.tasks.find((one) => R.chapterCount(state, one) < one.count);
        if (task.id === HOUSE && R.isReached(state, HOUSE)) { // built with the tool, and not bought in the Shop
            const goal = saveUp(HOUSE, R.cost(state, HOUSE), () => setTool(HOUSE));
            const built = R.chapterCount(state, task);
            // Once there are coins enough it's like the other tasks, as a full bar would look like it's done already
            return { ...goal, ...(goal.isOff ? {} : { text: `${task.text}: ${number(built)} / ${number(task.count)}`, percent: built / task.count * 100 }), button: 'Build' };
        }
        if (task.what === 'bought' && (!TREE[task.id] || R.isReached(state, task.id))) return saveUp(task.id, R.cost(state, task.id), () => buy(task.id));
        const count = R.chapterCount(state, task);
        const [needs = task.id, popup, button, tab, ware] = (task.what === 'made' ? makePlace(task.id) : TASK_PLACES[task.what]) ?? [];
        const isPowerless = task.what === 'power' && !['panel', 'turbine'].some((id) => R.isReached(state, id));
        const toUnlock = isPowerless ? 'panel' : TREE[needs] && !R.isReached(state, needs) ? needs : null; // what it's about has to be unlocked first
        const isThere = popup && !toUnlock;
        return {
            text: `${task.text}: ${number(count)} / ${number(task.count)}`, percent: count / task.count * 100,
            button: isThere ? button : 'Progress', isOff: false, does: () => {
                if (!isThere) return openProgress(toUnlock);
                openInstead(popup, tab, ware);
            },
        };
    }

    function renderGoal() {
        find('goal').hidden = !isShown('progress'); // what it says and opens is from there
        const { text, percent, button, isOff } = goal();
        put('goal-text', text);
        find('goal-fill').style.width = `${percent}%`;
        put('goal-buy', button);
        find('goal-buy').disabled = isOff;
    }

    find('goal-buy').addEventListener('click', () => goal().does());

    // ----- The vines of chapter 9: the panel under the goal (how much they cover, how many roots there are, a button that shows the next one)
    // and the story (CONFIG.vineStory), one part for each wave, then the heart and the end. The sprout, the heart and the end
    // get the popup (data-farm-popup="vines"), and the waves between them a toast. The popup can be opened again from the goal,
    // with the parts before it. Which ones they've had is in settings.seen as "vines1", "vines2"...

    const vinePopup = find('vines-title').closest('dialog');
    const STORY_HEART = CONFIG.vineStory.length - 1; // its number, counted from 1. The last one is the end
    const STORY_END = CONFIG.vineStory.length;

    /** How many percent of the farm they cover. */
    const coveredNow = () => {
        const [cols, rows] = R.size(state);
        return Math.ceil(state.vines.on.length / (cols * rows) * 100);
    };

    const storyText = ({ text }) => text.replaceAll('{name}', plantCalled()).replaceAll('{crop}', CROPS[state.vines.plant.crop].name.toLowerCase())
        .replaceAll('{night}', CONFIG.vineNight).replaceAll('{link}', duration(CONFIG.vineLinkMs)).replaceAll('{again}', CONFIG.vineAgain);

    /** What the player has to know about how the vines behave right now, for the panel: the wave's trick and the weather. */
    function vineNow() {
        const { back } = state.vines;
        const now = clock();
        const weather = R.weatherFor(state, now);
        const soonest = Math.min(...back.map(({ at }) => at));
        return [
            {
                greedy: 'They go for your best crops',
                night: R.isDay(now) ? 'They get faster after dark' : `${CONFIG.vineNight}% faster in the dark`,
                linked: back.length ? `A root is back ${soonest > now ? `in ${duration(soonest - now)}` : 'soon'}` : `Pull all out in ${duration(CONFIG.vineLinkMs)}`,
                armoured: R.vineHeads(state).some((r) => R.isArmoured(state, r)) ? 'Cut the stems that feed them' : '',
            }[R.vineTrick(state)] ?? '',
            { rain: 'Faster in the rain', drought: 'Drought: one cut each' }[weather] ?? '',
        ].filter(Boolean).join(' · ');
    }

    /** The part of the story they're in: its number, or 0 before the first. */
    const storyPart = () => (state.vines.won ? STORY_END : state.vines.wave);

    const FALL_MS = 1200; // the least time from the last hit to the end of the story. It also waits for the heart to have fallen
    let partSeen = { part: 0, at: 0 }; // the part the last frame was in, and since when

    /** Tells the next part once it's there, but not in the middle of something else, and the end only when the heart has fallen in the picture. */
    function watchVines() {
        const part = storyPart();
        if (!part || settings.seen.includes(`vines${part}`)) return;
        const now = performance.now();
        if (partSeen.part !== part) partSeen = { part, at: now };
        if (part === STORY_END && now - partSeen.at < FALL_MS) return;
        if (scene.isFalling() || document.querySelector('dialog[open]')) return;
        const isFirst = !settings.seen.some((what) => what.startsWith('vines')); // also for someone on another computer: they need to know how it works
        for (let n = 1; n <= part; n++) see(`vines${n}`);
        if (part === STORY_END && state.chapter > CONFIG.vineChapter) return; // they've read that already
        if (part === STORY_END) see(`noteSaid${CONFIG.vineNotes.length}`); // the popup tells about the last page
        if (isFirst || part === 1 || part >= STORY_HEART) {
            letGo();
            openPopup('vines');
        } else {
            const { name, trick } = CONFIG.vineStory[part - 1];
            toast(`${name}! ${storyText(CONFIG.vineStory[part - 1])}`);
            if (trick) toast(storyText({ text: trick }));
        }
    }

    let found = -1; // the root the button showed last

    /** Shows the next root, the closest first, or the heart. For an armoured one it's the stem that feeds it, as that's what to cut. */
    function findRoot() {
        const heads = R.vineHeads(state).map((r) => state.vines.on.find((i) => vineOn(i).feeds && vineOn(i).root === r) ?? r).sort((one, other) => scene.distance(one) - scene.distance(other));
        if (!heads.length) return;
        found = heads[(heads.indexOf(found) + 1) % heads.length];
        // The heart is so tall that the tile behind it is in the middle of it
        const behind = vineOn(found).kind === 'heart' ? R.beside(state, found, -1, -1) : -1;
        scene.lookAt(behind === -1 ? found : behind);
        render();
    }

    /** What the panel says: {name, text, part: how full its bar is, 0 to 1, isBar}. */
    function vineState() {
        const { on, next, wave } = state.vines;
        const heads = R.vineHeads(state);
        const now = clock();
        if (!heads.length) {
            const isWaiting = state.lastAction + CONFIG.vineBackMs < next; // they don't come while nobody is there
            const when = isWaiting || next <= now ? '' : ` in ${duration(next - now)}`;
            return { name: wave ? 'Quiet for now' : 'Something is moving', text: wave ? `More roots come up${when || ' soon'}` : `Under the edge of the farm${when && `,${when}`}`, bar: 0 };
        }
        const covered = `${coveredNow()}% of the farm covered`;
        const heart = heads.find((r) => vineOn(r).kind === 'heart');
        const roots = heads.length - (heart === undefined ? 0 : 1);
        const isResting = state.lastAction + CONFIG.vineAwayMs <= now ? ' · resting' : '';
        if (heart === undefined) return { name: plural(roots, 'root') + ' left', text: covered + isResting, bar: on.length / R.vinesMost(state) };
        const { hits, needs } = vineOn(heart);
        return { name: `The heart: ${plural(needs - hits, 'hit')} left`, text: `${roots ? `${plural(roots, 'root')} to pull first · ` : ''}${covered}${isResting}`, bar: (needs - hits) / needs };
    }

    function renderVines() {
        const { plant, won, on, wave } = state.vines;
        const isOn = plant !== null && won === 0;
        find('vines').hidden = !isOn;
        if (isOn) {
            const { name, text, bar } = vineState();
            put('vines-name', name);
            put('vines-text', text);
            const now = on.length ? vineNow() : '';
            put('vines-now', now);
            find('vines-now').hidden = !now;
            put('vines-fibre-count', number(state.loose.fibre));
            find('vines-fibre').hidden = state.loose.fibre === 0;
            find('vines-fill').style.width = `${Math.min(1, bar) * 100}%`;
            find('vines-find').hidden = on.length === 0;
            setPicture(find('vines'), wave === STORY_HEART ? 'vineHeart' : 'vineRoot');
        }
        if (!vinePopup.open || plant === null) return;
        const part = storyPart();
        const isHeart = part >= STORY_HEART;
        const { name, text } = part ? CONFIG.vineStory[part - 1] : { name: 'Something is moving', text: CHAPTERS[CONFIG.vineChapter - 1].text };
        put('vines-title', won ? 'The vines are gone' : 'The vines');
        put('vines-part', part ? `Part ${part} of ${STORY_END}` : 'It starts soon');
        put('vines-story-name', name);
        put('vines-story', storyText({ text }));
        setPicture(find('vines-picture'), won ? 'wildRoots' : isHeart ? 'vineHeart' : part > 1 ? 'vineRoot' : 'vine');
        put('vines-ways-title', won ? 'What you found' : 'How to fight them');
        fillRows('vines-ways', vineWays(part), ([picture, words]) => {
            const row = make('li', '');
            row.append(icon(picture), make('p', words));
            return row;
        });
        find('vines-strain').hidden = won > 0;
        put('vines-strain-title', `What your ${plantCalled()} is like`);
        fillRows('vines-strain-rows', strainWays(), (words) => {
            const row = make('li', '');
            row.append(icon('lab'), make('p', words));
            return row;
        });
        const before = CONFIG.vineStory.slice(0, Math.max(0, part - 1));
        find('vines-before').hidden = before.length === 0;
        fillRows('vines-parts', before, (one) => {
            const row = make('div', '');
            row.append(make('h4', one.name), make('p', storyText(one)));
            return row;
        });
        put('vines-go', on.length ? 'Show me where' : 'Back to the farm');
    }

    /** What the genes of the plant that got out do in the fight, a line for each. */
    function strainWays() {
        const { genes } = state.vines.plant;
        const does = Object.entries(CONFIG.vineGenes).filter(([id]) => genes?.[id]).map(([id, one]) => {
            const n = R.vineGene(state, one.does); // no gene is there twice, so this is its own part, within what they can do together
            return n ? `${GENES[id].name}: ${lower(one.text.replace('{n}', n))}.` : '';
        }).filter(Boolean);
        return does.length ? does : [genes ? 'None of its genes help it here, so it fights like any plant would.' : 'It has no genes of its own, so there is nothing more to it.'];
    }

    const TRICK_ICONS = { greedy: 'market', night: 'clearNight', linked: 'roots', armoured: 'vines' };

    /** [icon, text] for each thing worth knowing in that part of the story. */
    function vineWays(part) {
        if (part === STORY_END) {
            const berry = Object.keys(CROPS).find((id) => CROPS[id].stump);
            const { name, stump, spreads } = CROPS[berry];
            return [
                ['wildRoots', `${GENES.wildRoots.name}: ${lower(geneDoes('wildRoots', 1))}. You can research it in the DNA Lab now, and use it in a strain.`],
                [berry, `${name}: the stump had ${stump} seeds in it, and the Shop sells them now. It pays well and leaves fiber.`],
                ['labNote', `There was a page in the stump too, written by hand. All ${CONFIG.vineNotes.length} pages are in the DNA Lab, under Found pages.`],
                ['vine', `Harvest ${name} soon after it's ripe. After ${duration(CONFIG.berryLate * CONFIG.berryMs)} or so it spreads to free tilled soil next to it, up to ${spreads} times from each one you plant. It never takes a tile with something on it, and stops while you are away.`],
            ];
        }
        const drones = state.drones.some(({ kind }) => DRONES[kind].jobs.includes('v'));
        const shut = (ms) => duration(ms * (100 + R.vineGene(state, 'shut')) / 100);
        const { trick } = CONFIG.vineStory[part - 1] ?? {};
        return [
            ...(trick ? [[TRICK_ICONS[R.vineTrick(state)], storyText({ text: trick })]] : []),
            ['vines', `Tap a vine to cut it. A thick stem takes ${CONFIG.vineStem} cuts, and then everything that grew from it withers.`],
            part === STORY_HEART
                ? ['vineHeart', `The heart can't be hit while another root is up or while vines grow right out of it, and it shuts for ${shut(CONFIG.vineHeartShutMs)} after each hit. It calls new roots when it gets weak.`]
                : ['vineRoot', `A root can't be hit while vines grow right out of it, and it shuts for ${shut(CONFIG.vineShutMs)} after each hit. When it's out, all of its vines let go.`],
            ['fibre', `What you cut leaves fiber, and a thick stem leaves ${CONFIG.fibre[1] + R.vineGene(state, 'fibre')}. Pay for fences with it, press it into rope or sell it in your pantry under Goods.`],
            ['weedDrone', drones ? 'Your Weeder Drones cut vines by themselves, but leave the roots to you.' : 'A Weeder Drone would cut vines for you, but not the roots.'],
            ...(R.has(state, 'purgeTank') ? [['purge', 'With Purge Powder, your Fertilizer Drones hit the open roots and clear 3×3 tiles, with the crops there. The last hit is yours.']] : []),
            ...(R.isReached(state, SPRAY) ? [[SPRAY, 'Weedkiller from the Kitchen makes a root open again sooner. It is under Build when you have some.']] : []),
            ['vineFence', `A fence around a root holds back the next ${CONFIG.vineFenceHolds - R.vineGene(state, 'fence')} vines it sends out. Crops with ${GENES.weeds.name} hold them back too.${['fence', 'shears'].every((id) => R.isReached(state, id)) ? '' : ' Fences and Shears are under Progress.'}`],
            ['drought', `In a drought the stems are brittle, and one cut takes any of them. Rain makes the vines spread ${CONFIG.vineRain + R.vineGene(state, 'rain')}% faster.`],
            ['scarecrow', `What's under the vines is safe, and only stands still. They never take more than a quarter of the farm, and rest ${duration(CONFIG.vineAwayMs)} after your last move.`],
        ];
    }

    find('vines-find').addEventListener('click', findRoot);
    find('vines-go').addEventListener('click', () => {
        vinePopup.close();
        found = -1;
        findRoot();
    });

    // ----- Niels, who owns the farm (CONFIG.owner, and what he says in CONFIG.story). He comes walking to the android when there's something
    // to say in the chapter the player is in, says it a line at a time in the box over the tools, and goes home again. The game goes on meanwhile. Someone new
    // has him by the field through the first lessons in chapter 1, and then the tips for them (see "Tips") are his too. A talk that was said to the end is a move
    // ("told"), so nobody hears it twice, on any computer, and a game that's reset starts the story over. It's also what gives someone new their tools, and lets
    // the weeds, the crows and the rest begin (`opens`, see "What a new player is shown" in farmRules.js). Under Progress the player can ask him about
    // the task they're on, which has his answer (help), and a tap on his house has him come out and say so. He also has a comment on everything they get there (says in the tree), and in the first chapters on a harvest with weeds
    // around it (CONFIG.weedyTalk), which aren't in the save. And he talks them into more than the chapters ask for: see "More than the list" below. In Free play he isn't there at all

    const STORY = CONFIG.story;
    const talkBox = find('talk');
    const talkFace = find('talk-face');
    const TYPE_MS = 24; // a letter
    const BREATH_MS = 1000; // he mumbles while his words come, and draws breath at a comma or a full stop when he has been talking for this long
    const BREATH_LEAST_MS = 350; // but not for the last word or two
    const BREATH_GAP_MS = 80; // how long that takes
    const COMES_MS = 9000; // the most the box waits for him to get there
    const GOES_MS = 1200; // how long he stays after the last thing he said
    const LOOKS_MS = 250; // how often there's a look at whether there's something to say
    const FACE_MS = 70; // and how often his face is drawn while he talks
    const TEMPT_MS = 180000; // how long he has been quiet before he comes by with something they could get
    const TEMPT_TIMES = 2; // and how many times its price they have by then, so there's still something for seeds

    let talk = null; // what he's saying or on his way to say: {id: in STORY, or null for an answer or a comment, lines: [[mood, text], ...], n: the line, from: when he set off or the line began, isTyped, faceAt, isAtHome: he says it in front of his house}
    let remarks = []; // his comments on what the player has just got under Progress, as lines, until the popup is closed and he can say them
    let isWeedy = false; // the player harvested a crop with weeds around it, and he hasn't said anything about it yet
    let weedyTalks = 0; // how many times he has, so it isn't the same words each time
    let quietAt = 0; // when the last one was over
    let lookedForTalk = 0;

    const hasTold = (id) => state.told.includes(id);

    // In the first two chapters he goes through the chapter's tasks with someone new, one at a time. In these talks he asks them to look at the tasks under
    // Progress, and he goes on when they have. That they have is in settings.seen, and next is what he only says after it, so it also counts on another computer
    const GUIDED = 2; // the last of those chapters
    const LOOKS = {
        sold: { seen: 'chapter1', next: ['wheat', 'radishes', 'radish'] },
        wheatDone: { seen: 'wheatDone', next: ['radishes'] },
        water: { seen: 'chapter2', next: ['carrots', 'carrotsKnown'] },
    };
    const hasLooked = (id) => settings.seen.includes(LOOKS[id].seen) || LOOKS[id].next.some(hasTold);
    const isLastLine = (id) => talk?.id === id && talk.n === talk.lines.length - 1;
    /** The talk where he asked them to look at Progress, or is just doing it, when they haven't yet. */
    const lookWanted = () => Object.keys(LOOKS).find((id) => STORY[id].chapter === state.chapter && (hasTold(id) || isLastLine(id)) && !hasLooked(id));
    /** Whether they've looked at Progress since that task was the one to do. */
    const hasSeenTask = (id) => hasLooked(state.chapter === GUIDED ? 'water' : id !== 'wheat' && hasTold('wheat') ? 'wheatDone' : 'sold');
    /** The task about that thing in the chapter the player is in, when it isn't done yet. */
    const taskLeft = (id) => CHAPTERS[state.chapter - 1]?.tasks.find((task) => task.id === id && R.chapterCount(state, task) < task.count);
    const isGrowing = (crop) => state.tiles.some((tile) => tile?.crop === crop && !R.isDead(tile));
    const isWheatFirst = () => state.chapter === 1 && Boolean(taskLeft('wheat')); // the first task of all, so nothing else is asked for yet
    /** Whether that crop, the radish of chapter 1 or the carrot of chapter 2, is what to plant now. */
    const isNext = (crop) => state.chapter <= GUIDED && !isWheatFirst() && R.isUnlocked(state, crop) && Boolean(taskLeft(crop));

    const STORY_COUNTS = { // what a talk can wait for besides what a chapter's task can (R.taskCount())
        tilled: () => Number(state.sown > 0 || state.tiles.some((tile) => tile?.tilled)),
        planted: () => state.sown,
        room: () => Number(hasWatered() && state.tiles.some((tile) => tile && tile.crop === null && !R.isTaken(tile))), // they've watered their first crop, and there's more to plant
        ripe: ({ id }) => Number(state.tiles.some((tile, i) => tile && (!id || tile.crop === id) && R.isReady(state, i, clock()))), // id: only that crop
        harvested: () => state.harvests,
        sold: () => Number(state.harvests > 0 && R.siloCount(state) === 0),
        opened: ({ id }) => Number(R.isReached(state, id)),
        done: () => Number(R.isChapterDone(state)),
        told: ({ id }) => Number(hasTold(id)),
        wants: ({ id }) => Number(hasSeenTask(id) && (id === 'wheat' || !isWheatFirst()) && Boolean(taskLeft(id))), // they've seen the tasks, and that one is still to do
        isNext: ({ id }) => Number(isNext(id)),
        isOn: ({ id }) => Number(hasSeenTask(id) && (isGrowing(id) || !taskLeft(id))), // they're growing it for the task, or are done with it
        finished: ({ id }) => Number(hasSeenTask(id) && !taskLeft(id)),
        weeds: () => Number(hasWeedy()),
        weedsGone: () => Number(isShown('shovel') && !hasWeedy()),
        day: () => Number(isPestTime(true) && state.tiles.some((tile, i) => tile && R.isRipe(state, i, clock()))), // there's something for a crow to land on
        night: () => Number(isPestTime(false) && state.tiles.some((tile) => tile && tile.crop !== null && !R.isDead(tile))), // or for a mole to dig up
    };
    const hasWatered = () => state.tiles.some((tile) => tile?.wetUntil > 0); // it never rains in chapter 1, so it was them
    const hasWeedy = () => state.tiles.some((tile, i) => tile && R.hasWeeds(state, i, clock()));
    const isPestTime = (isDay) => isShown('weeds') && R.isDay(clock()) === isDay; // the weeds come first, as one new thing at a time is enough
    const isReachedBy = (goal) => (STORY_COUNTS[goal.what] ? STORY_COUNTS[goal.what](goal) : R.taskCount(state, goal)) >= goal.count;

    // More than the list: most of the tree isn't needed for any task, so he tells the player what's in it for them (tempts in the tree). Once for each
    // thing, when they can easily afford it (which ones is in settings.seen), at the end of a chapter (`more` in STORY) and when they ask him then

    const TASK_NEEDS = { drones: 'drone', jobs: 'drone', contracts: 'truck', traded: 'trader', research: 'lab', strains: 'lab', farms: 'buyout', dishes: 'kitchen', power: 'panel' }; // what in the tree a task takes, when it isn't its id

    /** What the chapter's tasks that aren't done yet take from the tree, with all that has to be unlocked before it. */
    function neededNow() {
        const needed = new Set();
        const add = (id) => {
            if (!TREE[id] || needed.has(id)) return;
            needed.add(id);
            TREE[id].needs.forEach(add);
        };
        for (const task of CHAPTERS[state.chapter - 1]?.tasks ?? []) if (R.chapterCount(state, task) < task.count) add(task.id ?? TASK_NEEDS[task.what]);
        return needed;
    }

    /** What the player could unlock now if they had the coins, and doesn't have to: ids, the cheapest first. */
    function extras() {
        const needed = neededNow();
        const isUseful = (id) => (id !== 'grip' || !IS_TOUCH) && (TREE[id].chapter !== CONFIG.vineChapter || state.vines.on.length > 0); // it takes a keyboard, and those take vines
        return Object.keys(TREE).filter((id) => TREE[id].tempts && !needed.has(id) && !R.isReached(state, id) && [null, 'coins'].includes(R.cantUnlock(state, id)) && isUseful(id))
            .sort((one, other) => R.unlockCost(state, one) - R.unlockCost(state, other));
    }

    /** Their names in a sentence, the first three of them. */
    function leftNames() {
        const names = extras().map((id) => aboutThing(id).name);
        const some = names.length > 3 ? [...names.slice(0, 3), `${number(names.length - 3)} more`] : names;
        return LIST.format(some);
    }

    /** What he could talk them into now, or undefined. In the first two chapters not before his lessons are over, as they need their coins for those. */
    function nextTempt() {
        const isLearning = !isShown('book') || (state.chapter === GUIDED && Boolean(taskLeft('sprinkler') || taskLeft('carrot')));
        if (!hasOwner() || !settings.tips || isLearning || performance.now() - quietAt < TEMPT_MS) return undefined;
        return extras().find((id) => !settings.seen.includes(`tempt.${id}`) && state.coins >= R.unlockCost(state, id) * TEMPT_TIMES);
    }

    /** Whether it's time for that talk (not hello and late), and he hasn't said it yet. */
    function isDue(id) {
        if (!hasOwner()) return false;
        const { chapter, when, unless, after, anytime, more } = STORY[id];
        if ((anytime ? chapter > state.chapter : chapter !== state.chapter) || id === 'hello' || id === 'late' || hasTold(id)) return false;
        if (after && !hasTold(after)) return false;
        if (more && !extras().length) return false;
        if (when?.what === 'heart' && !settings.seen.includes(`vines${STORY_END}`)) return false; // the vines' own end comes first
        return (!when || isReachedBy(when)) && !(unless && isReachedBy(unless));
    }

    /** What there is to say now: its id in STORY, or null. The first time they meet it's hello, or late when they have played for a while. */
    function nextTalk() {
        const isOver = state.chapter > CHAPTERS.length;
        if (hasOwner() && !isOver && !hasTold('hello') && !hasTold('late')) return state.chapter === 1 && state.harvests === 0 ? 'hello' : 'late';
        return Object.keys(STORY).find(isDue) ?? null;
    }

    /** Whether he stands by the field between two talks: in the first lessons in chapter 1, while there are tips to give. From chapter 2 he only comes when he has something to say. */
    function isStaying() {
        const last = state.told.filter((id) => STORY[id]?.chapter === state.chapter).at(-1); // the crow and the mole can come in between
        return Boolean(settings.tips && STORY[last]?.stays);
    }

    /** He comes over, and says those lines when he's there. isAtHome: he only comes out in front of his house. */
    function startTalk(id, texts, isAtHome = false) {
        const lines = texts.map(([mood, text]) => [mood, text.replaceAll('{left}', leftNames).replaceAll('{bonus}', CONFIG.stickerBonus / 10)]); // now, as it can change while he talks
        talk = { id, lines, n: -1, from: performance.now(), isTyped: false, faceAt: 0, isAtHome };
        if (isAtHome) scene.ownerOpens();
        else scene.ownerComes(id === 'hello' || id === 'late');
    }

    /** He has something to say about that thing in the tree, which the player just got. Not when the story has a talk about it, as that comes now anyway. */
    function remarkOn(id) {
        const hasTalk = Object.keys(STORY).some((talkId) => STORY[talkId].when?.what === 'opened' && STORY[talkId].when.id === id && isDue(talkId));
        if (hasOwner() && !hasTalk) remarks.push(TREE[id].says);
    }

    /** The player harvested a crop with weeds around it. Not before he has told what weeds are, and a whole row of them while he's on about it is one time. */
    function sawWeedy() {
        const knowsWeeds = isShown('shovel') || talk?.id === 'weeds';
        if (hasOwner() && state.chapter <= CONFIG.weedyTalk.until && knowsWeeds && !talk?.isWeedy) isWeedy = true;
    }

    /** He asks them to remember the Weeder, or to get one. */
    function startWeedyTalk() {
        const { lines, noWeeder } = CONFIG.weedyTalk;
        isWeedy = false;
        startTalk(null, [R.has(state, 'weeder') ? lines[weedyTalks++ % lines.length] : noWeeder]);
        talk.isWeedy = true;
    }

    const spoken = (text) => text.replaceAll('{strain}', state.strains.length ? seedName(state.strains.at(-1).id) : 'This one');

    /** When he talks and when he draws breath while that text is written, for sounds.speak(): [[from, to], ...] in seconds. */
    function breathsOf(text) {
        const ends = [...text.matchAll(/[.,!?:;](?=\s)/g)].map(({ index }) => index + 1);
        const breaths = [];
        let from = 0;
        for (const end of [...ends, text.length]) {
            const isLast = end === text.length;
            if (!isLast && ((end - from) * TYPE_MS < BREATH_MS || (text.length - end) * TYPE_MS < BREATH_LEAST_MS)) continue;
            breaths.push([from * TYPE_MS / 1000, (end * TYPE_MS - BREATH_GAP_MS) / 1000]);
            from = end;
        }
        return breaths;
    }

    /** The next line, or the rest of this one when it's still being written. After the last one the talk is over. */
    function nextLine() {
        if (talk.n >= 0 && !talk.isTyped) {
            typeTo(Infinity);
            sounds.stopSpeaking();
            return;
        }
        if (talk.n === talk.lines.length - 1) {
            endTalk();
            return;
        }
        talk.n++;
        Object.assign(talk, { from: performance.now(), isTyped: false, faceAt: 0 });
        const isLast = talk.n === talk.lines.length - 1;
        talkBox.hidden = false;
        put('talk-said', spoken(talk.lines[talk.n][1])); // all of it at once for a screen reader
        put('talk-next', isLast ? 'Got it' : 'Next');
        find('talk-skip').hidden = isLast;
        find('talk-count').hidden = talk.lines.length === 1;
        put('talk-count', `${talk.n + 1} / ${talk.lines.length}`);
        typeTo(hbHubEffects.reducedMotion.matches ? Infinity : 0);
        const [mood, text] = talk.lines[talk.n];
        if (mood === 'sad') sounds.stopSpeaking(); // the mumbling is funny, and these lines aren't, so they're quiet
        else sounds.speak(breathsOf(spoken(text)));
        drawFace(0);
        renderNote();
    }

    /** Shows that many letters of the line. The rest is there too but can't be seen, so the box has its size from the start and no word jumps to the next line. */
    function typeTo(count) {
        const text = spoken(talk.lines[talk.n][1]);
        talk.isTyped = count >= text.length;
        put('talk-typed', text.slice(0, count));
        put('talk-rest', text.slice(count));
    }

    /** What he said is over, or the player skipped the rest. */
    function endTalk() {
        const { id } = talk;
        const hadFocus = talkBox.contains(document.activeElement);
        talk = null;
        sounds.stopSpeaking();
        quietAt = performance.now();
        talkBox.hidden = true;
        put('talk-said', '');
        if (hadFocus) keys.focus({ preventScroll: true });
        if (id && isPlaying) act('told', id);
        for (const what of ['progress', 'book']) if (STORY[id]?.opens?.includes(what)) openTip(what); // where the new button is
        renderNote();
    }

    function drawFace(time) {
        const now = performance.now();
        if (talk.faceAt && now - talk.faceAt < FACE_MS) return;
        talk.faceAt = now;
        const letter = talk.isTyped ? '' : find('talk-rest').textContent[0] ?? '';
        hbHubFarmScene.ownerPicture(talkFace, {
            mood: talk.lines[talk.n][0], isNight: !R.isDay(clock()), blinks: time > 0 && now % 3900 < 150,
            mouth: /[a-z0-9]/i.test(letter) ? 0.35 + 0.65 * Math.abs(Math.sin(now / 70)) : 0,
        });
    }

    /** Every frame: he starts on what there is to say, goes on with it, and goes home. Nothing starts while a popup is open or the drones are planned. */
    function watchTalk(time) {
        const now = performance.now();
        if (visit) return; // he waits at home
        if (talk && talk.n >= 0) {
            if (!talk.isTyped) typeTo(Math.floor((now - talk.from) / TYPE_MS));
            if (!hbHubEffects.reducedMotion.matches) drawFace(time);
            return;
        }
        const isBusy = isMarking() || document.querySelector('dialog[open]') !== null;
        if (talk) {
            if (!isBusy && (scene.isOwnerHere() || now - talk.from > COMES_MS)) nextLine();
            return;
        }
        if (now - lookedForTalk < LOOKS_MS) return;
        lookedForTalk = now;
        const id = nextTalk();
        const tempt = nextTempt();
        if (id && !isBusy) startTalk(id, STORY[id].lines);
        else if (remarks.length && !isBusy) startTalk(null, remarks.splice(0)); // all of them in one talk, when they got more than one thing
        else if (isWeedy && !isBusy && R.isOpen(state, 'weeder')) startWeedyTalk(); // the shop has it once he has told about it, which comes first
        else if (tempt && !isBusy) {
            see(`tempt.${tempt}`);
            startTalk(null, [TREE[tempt].tempts]);
        } else if (isStaying()) scene.ownerComes();
        else if (now - quietAt > GOES_MS) scene.ownerLeaves();
    }

    /** The player asks him what to do: he explains the first task that isn't done, or what more they could get when they all are. */
    function askOwner() {
        progressPopup.close();
        goHome(); // he's there
        if (talk?.isAtHome) endTalk(); // they did what he's saying, so he comes over
        if (talk) return; // he's on his way with something already
        const chapter = CHAPTERS[state.chapter - 1];
        const task = chapter?.tasks.find((one) => R.chapterCount(state, one) < one.count);
        const line = !chapter ? ['proud', 'You\'re asking me? You own the place now. But I\'d buy more land. You can never have enough of it.']
            : task ? ['happy', task.help]
                : ['proud', 'You\'ve done all of it! Press Go on at the top when you\'re ready, and we\'ll see what comes next.'];
        const [extra] = task ? [] : extras();
        if (extra && chapter) line[1] = 'You\'ve done all of it! You can press Go on at the top when you\'re ready. But first, there\'s something I think you\'d like.';
        startTalk(null, extra ? [line, TREE[extra].tempts] : [line]);
    }

    const AT_HOME = [ // what he says when the player taps his house, one of them each time
        `Can I help you? Open Progress and tap Ask ${CONFIG.owner.name}, and I'll come over.`,
        `There you are! If you need help, open Progress and tap Ask ${CONFIG.owner.name}. I'm glad to come over.`,
    ];
    let calls = 0; // how many times they have

    /** Whether a tap on his house, while he's in it, gets him out: not before they have Progress, where the button to ask him is. */
    const canCallOwner = () => hasOwner() && isShown('progress') && !talk;

    /** The player taps his house: he comes out and says how to ask him. */
    function callOwner() {
        if (canCallOwner()) startTalk(null, [['happy', AT_HOME[calls++ % AT_HOME.length]]], true);
    }

    find('talk-next').addEventListener('click', nextLine);
    find('talk-skip').addEventListener('click', endTalk);
    find('talk-text').addEventListener('click', () => { if (!talk.isTyped) nextLine(); });
    find('ask').addEventListener('click', askOwner);
    hbHubFarmScene.ownerPicture(find('ask-face'));

    // ----- Tips, on the line over the tools when nothing else is said there. Someone new is taken through the game one step at
    // a time until their first sprinkler is in the ground and chapter 2 is done, with an arrow over the tile to tap or a ring around the button to
    // press (data-farm-hint). After that, each tool and each upgrade has a tip the first time, which stays until
    // it has been used. They can be turned off under Settings, apart from what to do with a sickness (warnsOfSick()), a full
    // silo, a sprinkler and a scarecrow

    const TIPS = { // what => [the tip, what has to be done once: a move in farmRules.js, a drag or opening the market, the button to press for it]
        can: ['Tap tilled soil to water it. It stays wet for a minute, and dry crops only grow at half speed.', 'w'],
        shovel: ['Tap a crop to dig it up, also a sick one, or a sprinkler or scarecrow to pick it up again.', 'd'],
        weeder: ['Tap weeds to pull them. They come up around some crops, more often with fertilizer, drink their water and take half the harvest.', 'x'],
        fertiliser: ['Tap tilled soil or a growing crop to put the fertilizer on it. One works until the harvest. Now and then one is bad and makes the tile sick.', 'f'],
        land: ['Your farm got bigger. Till the new tiles to plant on them.', 't'],
        hoe: ['Better Hoe: tilling a tile now also tills one next to it.', 't'],
        bigCan: ['Big Watering Can: it now also waters the tile on each side.', 'w'],
        gloves: ['Gloves: your combo grows twice as fast now. Harvest quickly one after another.', 'h'],
        arms: ['Long Arms: you reach the tiles two steps away now, so you can work on more of the farm without walking.', 'h'],
        silo: ['Your silo holds more now, so you can wait for better prices.', 'v'],
        barn: ['Your barn holds more now, so you can keep more seeds, fertilizer and things to build.', 'g'],
        seedBag: ['Seed Bag: hold down on tilled soil and drag to plant. Walk along while you do it to plant a whole row. It works with fertilizer too.', 'dragPlant'],
        grip: ['Steady Grip: hold Space and walk. The tool you have chosen is used on every tile you step on.', 'grip'],
        wheelbarrow: ['Wheelbarrow: hold down on a ripe crop and drag to harvest. Walk along while you do it to harvest a whole row.', 'dragHarvest'],
        purgeTank: ['Purge Tank: buy Purge Powder in the Shop, under Fertilizer. Your Fertilizer Drones put it on a tile as soon as it gets sick, and a Tiller Drone can clear what wilts from it.', 'purgePowder'],
        tiller: ['Hand Tiller: the soil is tilled again by itself, so you can plant right after a harvest.', 'h'],
        boots: ['Jump Boots: you walk 50% faster now. Try a lap around the farm.', 'h'],
        backpack: ['Battery Backpack: a drone with a flat battery can charge at your back now. It finds you by itself, wherever you are.', 'h'],
        paintShop: ['Paint jobs: open Android by the Market to give your android new colors and hats, or to take off what it has on.', 'android', 'android'],
        lab: ['DNA Lab: open it by the Shop. Research a gene with coins, crops and fertilizer, and when it is done, modify a crop with it, so it grows faster, gives more or stays well.', 'openLab', 'lab'],
        progress: ['Open Progress by the Shop to see what to do in this chapter, and what you can unlock.', 'openProgress', 'progress'],
        book: ['Collection Book: open it by the Shop to see the stickers you have, and how to get the rest. A full row makes a crop sell for more.', 'book', 'book'],
        market: ['Prices move all the time. Open Market to see how, and when it is a good time to sell.', 'market', 'market'],
        trader: ['Auto Trader: open the Silo to choose when it sells your crops. How many seeds and fertilizer it buys for you is on each of them in the Shop.', 'trader', 'silo'],
        drones: ['Your first drone is at work. Open Drones by the Market to see how it is doing, upgrade it or give it a new skin.', 'drones', 'drones'],
        plan: ['Drone controller: choose it with your tools to draw what your drones plant where, and where they stay away.', 'plan', 'plan'],
        truck: ['Truck: open Contracts by the Market and take one of the orders there. You get part of the money right away.', 'contracts', 'contracts'],
        mill: ['Mill: open Goods by the Barn and put some flour in its queue. It grinds by itself, also while you are away.', 'make', 'goods'],
        press: ['Press: open Goods by the Barn to press peanuts into oil and tomatoes into juice.', 'openPress', 'goods'],
        kitchen: ['Kitchen: open Goods by the Barn to bake bread from flour and cornmeal. Each recipe says what it earns.', 'openKitchen', 'goods'],
        pantry: ['Your pantry holds more now, so your machines can work longer before they have to wait.', 'make'],
        buyout: ['You can buy the other farms now. Open Farms by the Market to see what each one would pay you.', 'buyout', 'buyout'],
        fence: [`Vine fence: choose it under Build and tap a root. Each costs ${plural(CONFIG.vineFenceCost, 'coin')} or ${CONFIG.vineFenceFibre} vine fiber and holds back the next ${CONFIG.vineFenceHolds} vines the root sends out.`, 'fence', 'build'],
        weedkiller: ['Weedkiller: make it from chili and onion in the Kitchen under Goods. Then it is under Build, for the roots.', 'spray', 'goods'],
        shears: ['Shears: a cut now also takes the vines on the 8 tiles around it.', 'cut'],
        greenhouse: [`Greenhouse: choose it under Build and tap where it goes, over ${HOUSE_SIZE}×${HOUSE_SIZE} tiles. What grows there stays, and you can move it later.`, 'glass', 'build-greenhouse'],
        customGreenhouse: ['Custom Greenhouse: choose it under Build and draw it on the farm, in any shape and size. What grows there stays.', 'glass', 'build-customGreenhouse'],
        panel: ['Solar panels: buy some in the Shop, under Farm, and put them on tiles outside. Each makes power while the sun is up.', 's', 'shop'],
        turbine: ['Wind turbine: buy one in the Shop, under Farm. It takes up 2×2 tiles outside and makes power day and night.', 's', 'shop'],
        powerHouse: ['Power House: its batteries keep what you make for the night. Open Power by the Barn to see how much there is.', 'openPower', 'power'],
        vineBlades: ['Vine Blades: your Weeder Drones cut thick stems at once now.', 'cut'],
    };
    let openTips = []; // the ones to show, the newest first

    /** Remembers that this one is done, so it isn't shown again. */
    function see(what) {
        if (settings.seen.includes(what)) return;
        settings.seen.push(what);
        saveSettings();
    }

    /** Shows that tip until it has been done. Gives back whether there was one to show. */
    function openTip(what) {
        if (!settings.tips || !TIPS[what] || settings.seen.includes(what)) return false;
        openTips = [what, ...openTips.filter((other) => other !== what)];
        return true;
    }

    function tipDone(did) {
        for (const what of openTips) if (TIPS[what][1] === did) see(what);
        openTips = openTips.filter((what) => TIPS[what][1] !== did);
    }

    /** The closest tile to the android that's right, or -1. */
    const closestTile = (isRight) => state.tiles.reduce((best, tile, i) => {
        if (!tile || !isRight(tile, i)) return best;
        return best === -1 || scene.distance(i) < scene.distance(best) ? i : best;
    }, -1);

    const closestDry = (now) => closestTile((tile, i) => tile.crop !== null && !R.isDead(tile) && !CROPS[tile.crop].noWater && !R.isWet(state, i, now));

    /** What to do next: {text, tile: the one to tap, press: the data-farm-hint of the button to press, tab: which of the Shop's it's for, ware: what to put on its counter, anywhere: the tile can be tapped from afar}. */
    function nextStep() {
        const isNew = settings.tips && !R.isFree(state) && !Object.hasOwn(state.milestones, 'sprinkler2') && closestTile((tile) => tile.sprinkler) === -1;
        if (tool === 'sprinkler') {
            return { text: 'Tap the tile to put the sprinkler on. It keeps the 8 tiles around it wet.', tile: isNew ? bestForSprinkler() : -1 };
        }
        if (tool === 'giantSprinkler') return { text: 'Tap where to put the giant sprinkler. It takes up 2×2 tiles and keeps the ones up to 3 away wet, except in the corners.' };
        if (tool === 'scarecrow') return { text: `Tap the tile to put the scarecrow on. Half as many crows come to the tiles up to ${CONFIG.scarecrowRange} away from it.` };
        if (tool === 'panel') return { text: `Tap the tile to put the solar panel on. It makes up to ${CONFIG.weather.sun.panel} kW while the sun is up, and nothing at night.` };
        if (tool === 'turbine') return { text: 'Tap where to put the wind turbine. It takes up 2×2 tiles, and makes power day and night.' };
        if (tool === HOUSE) {
            const missing = missingForHouse();
            if (missing) return { text: `A greenhouse costs ${plural(R.cost(state, HOUSE), 'coin')}. You need ${plural(missing, 'more coin')}.` };
            return { text: moving === -1 ? `Tap where to build the greenhouse, over ${HOUSE_SIZE}×${HOUSE_SIZE} tiles. It costs ${plural(R.cost(state, HOUSE), 'coin')}, and what grows there stays.`
                : `Tap where to move greenhouse ${moving + 1}. The crops stay where they are, so what only grows under glass stands still until it's covered again.` };
        }
        if (tool === FENCE) return { text: `Tap a root or the heart to put a fence around it for ${fenceCosts()}. It holds back the next ${CONFIG.vineFenceHolds - R.vineGene(state, 'fence')} vines it sends out.` };
        if (tool === SPRAY) return { text: `Tap a root or the heart to soak it in Weedkiller. After each of the next ${CONFIG.vineSpray} hits it opens again in half the time.` };
        const sick = state.sickAt > 0 && warnsOfSick() ? sickToDig() : [];
        if (sick.length) { // the longer it's left, the more there is to dig up
            const isCharging = sick.every((tile) => purgersOf(tile).length > 0);
            const [them, it] = sick.length === 1 ? ['A tile is', 'it'] : [`${number(sick.length)} tiles are`, 'them'];
            const text = `${them} sick, and it spreads! ${isCharging ? `Your Fertilizer Drones purge ${it} once they have charged, or dig ${it} up yourself` : `Dig ${it} up`} with the shovel.`;
            return { text, tile: closestTile((tile) => sick.includes(tile)), press: tool === 'shovel' ? undefined : 'shovel' };
        }
        if (R.siloCount(state) >= R.siloCap(state)) {
            if (Object.keys(CROPS).some((id) => R.forSale(state, id) > 0)) return { text: REFUSED.siloFull, press: 'sell' };
            return { text: 'The silo is full of crops you keep back. Keep fewer of them in the Silo, or use some for goods.', press: 'silo' };
        }
        if (!settings.tips) return { text: '' };
        if (state.crow && state.shooed === 0 && R.hasCrow(state, state.crow.tile, clock())) {
            return { text: 'A crow! Tap it to shoo it away before it eats your crop. You can do it from anywhere.', tile: state.crow.tile, anywhere: true };
        }
        if (state.mole && state.chased === 0 && R.hasMole(state, state.mole.tile, clock())) {
            return { text: 'A mole! Tap it to chase it away before it digs up your crop. You can do it from anywhere.', tile: state.mole.tile, anywhere: true };
        }
        if (state.golden && state.caught === 0) return { text: 'A golden crop! Tap it before it fades.', tile: state.golden.tile };
        if (state.vines.pulled === 0 && state.vines.on.length) return sproutStep();
        const weedy = settings.seen.includes('weeder') || !isShown('shovel') ? -1 : closestTile((tile, i) => R.hasWeeds(state, i, clock()));
        if (weedy !== -1 && !R.has(state, 'weeder')) { // the first ones, or someone who never bought it
            return isShown('weeds') && state.coins >= R.cost(state, 'weeder') ? { text: 'Weeds have come up. Get a Weeder in the Shop, and you can pull them without losing the crop.', press: 'shop', tab: 'farm', ware: 'weeder' }
                : withTool('shovel', weedy, 'Tap the weeds to dig them up, and the crop with them.', 'Choose the shovel to dig the weeds up.');
        }
        if (weedy !== -1) {
            return withTool('weeder', weedy, 'Weeds! They drink the crop\'s water and take half its harvest. Tap them to pull them.',
                'Weeds have come up. Choose the Weeder: they drink the crop\'s water and take half its harvest.');
        }
        const late = settings.seen.includes('berry') || state.berryAt === 0 ? -1 : closestTile((tile, i) => tile.late > 0 && tile.spreads > 0 && R.isRipe(state, i, clock()));
        if (late !== -1) return { text: 'This one is getting restless. Harvest it, or it spreads to free tilled soil next to it.', tile: late };
        if (isNew && state.harvests === 0) return firstStep();
        if (!isNew && R.isChapterDone(state)) return chapterStep(); // someone new may have a sprinkler to put down first: newStep()
        if (isNew && (lookWanted() || (state.chapter === GUIDED && !hasLooked('water')))) return { text: TIPS.progress[0], press: TIPS.progress[2] }; // he waits for it
        if (openTips.length) return { text: TIPS[openTips[0]][0], press: TIPS[openTips[0]][2], ...(TIPS[openTips[0]][2] === 'shop' ? { tab: 'farm', ware: openTips[0] } : {}) };
        return isNew || state.chapter === GUIDED ? newStep() : { text: '' };
    }

    /** How the first root of the vines is pulled out. */
    function sproutStep() {
        const [r] = R.vineHeads(state);
        const why = R.cantStrike(state, r);
        if (why === null) return { text: 'The sprout is open. Hit it now!', tile: r };
        const shields = state.vines.on.filter((i) => vineOn(i).kind === 'vine' && (why === 'isShut' || vineOn(i).from === r)); // the ones to cut now
        const tile = shields.reduce((best, i) => (best === -1 || scene.distance(i) < scene.distance(best) ? i : best), -1);
        if (why === 'isShielded') return { text: 'Cut the vines that grow right out of the sprout. Only then can you hit it.', tile };
        return { text: `The sprout has shut itself, and opens in ${duration(vineOn(r).shut - state.time)}.${tile === -1 ? '' : ' Cut some vines meanwhile.'}`, tile };
    }

    /** To the next chapter, which there's a ring around the button for. */
    const chapterStep = () => ({ text: `Chapter ${state.chapter} is done. Go on to the next one, which opens new things to unlock.`, press: 'goal' });

    /** Something to do on a tile with that tool, or to choose the tool first. */
    const withTool = (name, tile, text, choose) => (tool === name ? { text, tile } : { text: choose, press: name });

    /** Whether Niels is about to say what to do next, so the arrow doesn't get there before him. It's there for his last line about the rest of the field, which is what it points at. */
    const isNielsFirst = () => isDue('planted') || (isDue('rest') && !isLastLine('rest'));

    /** To choose a seed, for someone new with nothing selected: the wheat, or what they have. Or to get some first. */
    function seedStep() {
        const [id] = seedsInBag(); // wheat is the first
        if (!id) return { text: 'Now you need seeds. Get some wheat in the Shop: it is free.', press: 'shop', tab: 'seeds', ware: 'wheat' };
        const name = seedCalled(id);
        return { text: seedRow.hidden ? `Press the Omni-tool to choose the ${name}, so it knows what to plant.` : `Choose the ${name}.`, press: `seed-${id}` };
    }

    /** Up to the first harvest. */
    function firstStep() {
        const now = clock();
        const bare = closestTile((tile) => tile.tilled && tile.crop === null);
        const grass = closestTile((tile) => !tile.tilled && !R.isTaken(tile));
        const ripe = closestTile((tile, i) => R.isReady(state, i, now));
        const dry = closestDry(now);
        if (closestTile((tile) => tile.crop !== null) === -1) {
            if (bare === -1) return withTool('hand', grass, 'Tap a tile to till the soil.', 'Choose the Omni-tool to till the soil.');
            if (seed === null) return seedStep();
            if (!R.hasSeed(state, seed)) return { text: 'Now you need seeds. Get some wheat in the Shop: it is free.', press: 'shop', tab: 'seeds', ware: 'wheat' };
            return withTool('hand', bare, 'Tap the tilled soil to plant wheat.', 'Choose the Omni-tool to plant.');
        }
        if (ripe !== -1) return withTool('hand', ripe, 'Ripe crops sparkle. Tap it to harvest it.', 'Ripe crops sparkle. Choose the Omni-tool to harvest.');
        if (isNielsFirst()) return { text: '' };
        if (dry !== -1 && isShown('can') && !hasWatered()) {
            return withTool('can', dry, 'Tap your crop to water it.', 'Choose the watering can: dry crops only grow at half speed.');
        }
        if (bare !== -1 && seed === null) return seedStep();
        if (bare !== -1 && !R.hasSeed(state, seed)) return { text: 'Get more wheat seeds in the Shop, so you can plant the rest.', press: 'shop', tab: 'seeds', ware: 'wheat' };
        if (bare !== -1) return withTool('hand', bare, 'Plant this one too while you wait.', 'Choose the Omni-tool again to plant some more.');
        if (grass !== -1) return withTool('hand', grass, 'Till and plant the rest while you wait.', 'Choose the Omni-tool again to plant some more.');
        if (dry !== -1 && isShown('can')) return withTool('can', dry, 'Water the rest too.', 'Choose the watering can again and water the rest.');
        return { text: 'Now they grow. They sparkle when they are ripe.' };
    }

    /** The cheapest thing someone new could unlock, or buy for the chapter's tasks: a step for newStep(), with its price. Only what Niels asks for, while he goes through the tasks. */
    function nextWish() {
        const isAboutToAsk = isDue('radishes') && !isLastLine('radishes'); // the ring waits for him, as the arrow does (isNielsFirst())
        const isWanted = (id) => {
            if (state.chapter === GUIDED) return taskLeft(id);
            return state.chapter !== 1 || (!isWheatFirst() && (!taskLeft('radish') || (id === 'radish' && hasSeenTask(id) && !isAboutToAsk)));
        };
        const unlocks = Object.keys(TREE).filter((id) => isWanted(id) && [null, 'coins'].includes(R.cantUnlock(state, id))).map((id) => {
            const { name, text } = aboutThing(id);
            return { price: R.unlockCost(state, id), does: `unlock: ${name}`, text: `You can unlock ${name} under Progress. ${sayCoins(text)}.`, press: 'progress', thing: id };
        });
        const buys = (CHAPTERS[state.chapter - 1]?.tasks ?? []).filter((task) => task.what === 'bought' && R.chapterCount(state, task) < task.count && (!TREE[task.id] || R.isReached(state, task.id)))
            .map(({ id }) => ({ price: R.cost(state, id), does: `buy: ${SHOP[id].name}`, text: `You can buy ${SHOP[id].name} in the Shop. ${SHOP[id].text}.`, press: 'shop', tab: 'farm', ware: id }));
        if (R.isOpen(state, 'weeder') && !R.has(state, 'weeder')) {
            buys.push({ price: R.cost(state, 'weeder'), does: 'buy: Weeder', text: 'Buy the Weeder in the Shop, under Farm. Then you can pull weeds and keep the crop.', press: 'shop', tab: 'farm', ware: 'weeder' });
        }
        return [...unlocks, ...buys].sort((one, other) => one.price - other.price)[0] ?? { price: Infinity, does: '', text: '' };
    }

    /** Getting the radishes of chapter 1 or the carrots of chapter 2 in the ground, or null when some are growing already or there's something else to do first. */
    function cropStep(worth) {
        const crop = ['radish', 'carrot'].find(isNext);
        if (!crop || isGrowing(crop)) return null;
        const name = seedCalled(crop);
        if (!R.hasSeed(state, crop)) {
            const price = CROPS[crop].seed * 3; // enough to be worth going to the Shop for
            if (state.coins >= price) return { text: `Buy ${name} seeds in the Shop, and plant as many as you can.`, press: 'shop', tab: 'seeds', ware: crop };
            return state.coins + worth >= price ? { text: `Sell your crops in the Market, so you can buy ${name} seeds.`, press: 'sell' } : null;
        }
        if (seed !== crop) return { text: `You have ${name} seeds. Choose them to plant them.`, press: `seed-${crop}` };
        const bare = closestTile((tile) => tile.tilled && tile.crop === null);
        if (bare !== -1) return withTool('hand', bare, `Tap the tilled soil to plant your ${name} seeds.`, `Choose the Omni-tool to plant your ${name} seeds.`);
        const grass = closestTile((tile) => !tile.tilled && !R.isTaken(tile));
        return grass === -1 ? null : withTool('hand', grass, `Till the soil, so you can plant your ${name} seeds.`, `Choose the Omni-tool to till the soil for your ${name} seeds.`);
    }

    /** From the first harvest to the first sprinkler, and to the end of chapter 2. */
    function newStep() {
        const now = clock();
        if (R.spare(state, 'sprinkler') > 0) return { text: 'You have a sprinkler. Choose it under Build to put it down.', press: 'build-sprinkler' };
        if (R.isChapterDone(state)) return chapterStep();
        if (!isShown('progress') && R.siloCount(state) > 0) return { text: 'Your crops are in the silo. Open the Market and press Sell all to get coins for them.', press: 'sell' };
        const worth = Object.keys(CROPS).reduce((total, id) => total + (R.forSale(state, id) ? R.saleValue(state, id, R.forSale(state, id), now) : 0), 0);
        const planting = cropStep(worth);
        if (planting) return planting;
        const next = isShown('progress') ? nextWish() : { price: Infinity };
        const missing = next.price - state.coins;
        if (missing <= 0) return next;
        if (worth >= missing) return { text: `Sell your crops in the Market, and you can ${next.does}.`, press: 'sell' };
        const radishCoins = CROPS.radish.seed * 3; // enough to be worth choosing it for
        const hasRadish = R.isUnlocked(state, 'radish');
        if (hasRadish && state.coins < radishCoins && worth >= radishCoins) return { text: 'Your crops are in the silo. Sell them in the Market, so you can buy better seeds.', press: 'sell' };
        if (closestTile((tile, i) => R.isReady(state, i, now)) !== -1) {
            if (tool !== 'hand') return { text: 'Ripe crops sparkle. Choose the Omni-tool to harvest.', press: 'hand' };
            if (state.harvests < 12) return { text: 'Harvest quickly one after another for a combo: it pays extra.' };
        } else if (state.harvests < 12) {
            const dry = closestDry(now);
            if (dry !== -1 && isShown('can')) return withTool('can', dry, 'Water them while you wait.', 'Choose the watering can: dry crops only grow at half speed.');
        }
        const isRadishNext = (seed === null || seed === 'wheat') && hasRadish && !isNext('carrot');
        if (isRadishNext && R.hasSeed(state, 'radish')) return { text: 'You have radish seeds. Choose them to plant them.', press: 'seed-radish' };
        if (isRadishNext && state.coins >= radishCoins) {
            return { text: `You can afford radish seeds now. Radishes usually sell for ${CROPS.radish.sells} coins each, wheat for ${CROPS.wheat.sells}. Open the Shop.`, press: 'shop', tab: 'seeds', ware: 'radish' };
        }
        const hasBare = closestTile((tile) => tile.tilled && tile.crop === null) !== -1;
        if (hasBare && seed === null) return seedStep();
        if (hasBare && !R.hasSeed(state, seed)) {
            return { text: outOfSeeds(), press: state.coins < seedOf(seed).price && R.hasSeed(state, 'wheat') ? 'seed-wheat' : 'shop', tab: 'seeds', ware: state.coins < seedOf(seed).price ? 'wheat' : seed };
        }
        if (closestTile((tile) => tile.crop !== null) === -1) {
            const bare = closestTile((tile) => tile.tilled);
            return bare !== -1 ? withTool('hand', bare, 'Plant something again.', 'Choose the Omni-tool to plant something again.')
                : withTool('hand', closestTile((tile) => !R.isTaken(tile)), 'The soil has to be tilled again after a harvest.', 'Choose the Omni-tool to till the soil again.');
        }
        return { text: '' };
    }

    /** The empty tile where a sprinkler waters the most others, or -1 when something grows everywhere. */
    function bestForSprinkler() {
        const reach = (i) => [-1, 0, 1].flatMap((rows) => [-1, 0, 1].map((cols) => R.beside(state, i, cols, rows))).filter((n) => n !== -1).length;
        return state.tiles.reduce((best, tile, i) => {
            if (!tile || tile.crop !== null || tile.sick || R.isTaken(tile)) return best;
            return best === -1 || reach(i) > reach(best) ? i : best;
        }, -1);
    }

    let step = { text: '' }; // what nextStep() gave the last time
    let pressed = null; // the button it had the ring around then

    function renderNote() {
        step = visit ? { text: '' } : isPlanning ? { text: planHint() } : isDrafting ? { text: draftHint() } : nextStep();
        if ((step.tile ?? -1) !== -1 && !step.anywhere && !scene.canReach(step.tile)) step.text = `Walk to the arrow with ${HOW_TO_WALK}. ${step.text}`;
        const isSaid = message.until > clock();
        const isTalking = talk !== null && (!talkBox.hidden || Boolean(STORY[talk.id]?.isLesson)); // or he's on his way to say it
        put('note', isSaid ? message.text : isTalking ? '' : step.text); // he says it himself
        const isHis = !isSaid && !isTalking && step.text !== '' && isStaying() && scene.isOwnerHere();
        const face = find('note-face');
        if (isHis && face.hidden) hbHubFarmScene.ownerPicture(face);
        face.hidden = !isHis;
        let { press } = step;
        if (seedRow.hidden && press?.startsWith('seed-')) press = 'hand'; // the row has to be opened first
        if (buildRow.hidden && press?.startsWith('build-')) press = 'build';
        if (press === 'sell' && !root.querySelector('[data-farm-popup][open] [data-farm-hint="sell"]')) press = 'market'; // Sell all is in there, and in the Silo
        for (const button of root.querySelectorAll('[data-farm-hint]')) button.classList.toggle('is-hinted', button.dataset.farmHint === press);
        if (pressed === press) return;
        pressed = press;
        // It may be further along in a row that scrolls
        root.querySelector('[data-farm-hud] .is-hinted')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }

    /** The line on the picture, about loading and saving. It's in the menu too, which may have one of its own. */
    function setStatus(text, isError = false) {
        put('status', text);
        find('status').classList.toggle('is-error', isError);
        put('menu-status', menuNote || text);
        find('menu-status').classList.toggle('is-error', !menuNote && isError);
    }

    /** Whether the last save got there. */
    function renderSaving() {
        if (saveFailures) setStatus(needsReload ? 'Couldn\'t save. Reload the page to carry on.' : 'Couldn\'t save, trying again soon. Don\'t close the tab yet.', true);
        else setStatus('');
    }

    function render() {
        const now = clock();
        if (seed !== null && !seedOf(seed)) seed = null; // its strain was thrown out
        if (brushes.planCrop !== null && !seedOf(brushes.planCrop)) brushes.planCrop = 'wheat';
        const combo = state.combo.until > now ? R.comboPercent(state) : 0;
        put('buffs', [
            combo ? `Combo +${combo}%` : '',
            state.growthUntil > now ? `Growth ×${CONFIG.goldenGrowth} for ${duration(state.growthUntil - now)}` : '',
            state.priceUntil > now ? `Prices ×2 for ${duration(state.priceUntil - now)}` : '',
        ].filter(Boolean).join(' · '));
        renderSaving();
        renderTools();
        renderSeeds();
        renderFertilisers();
        renderSilo();
        renderBarn();
        renderGoods();
        renderPower();
        renderWeather();
        renderBarnPopup();
        renderShop();
        renderLab();
        renderBook();
        renderProgress();
        renderGoal();
        renderMarket();
        renderDrones();
        renderAndroid();
        renderContracts();
        renderBuyout();
        renderVisit();
        renderPlan();
        renderDrawing();
        renderVines();
        renderView();
        renderNote();
    }

    // ----- The popups

    /** 4:07, or 1:04:07 from an hour up */
    function playingTime(ms) {
        const [hours, minutes, seconds] = [Math.floor(ms / 3600000), Math.floor(ms / 60000) % 60, Math.floor(ms / 1000) % 60];
        const two = (value) => String(value).padStart(2, '0');
        return hours ? `${hours}:${two(minutes)}:${two(seconds)}` : `${minutes}:${two(seconds)}`;
    }

    // ----- Stats: the most fun numbers big at the top, and under them a layer of soil for each part of the farm (.farm-tally in farm.css). A new
    // farm only has the first ones: what the player hasn't met yet, like the golden crops, the moles or the drones, isn't there until they have

    /** The numbers at the top: [name, icon, number]. */
    const topStats = () => [
        ['Coins earned', 'coin', number(state.earned)],
        ['Harvests', 'wheat', number(state.harvests)],
        ...(isShown('golden') || state.caught ? [['Golden crops caught', 'pumpkin', number(state.caught)]] : []),
        ['Playing time', 'sun', duration(state.played)],
    ];

    /** The layers under them, from the top: [name, icon, [name of the number, number]...]. One without any numbers isn't there. */
    function statGroups() {
        const { droneDone, failures, contracted, outbreaks, traded, goodsSold, vines, owned, made } = state;
        const [hasTrader, hasTruck, hasLab] = ['trader', 'truck', 'lab'].map((id) => R.has(state, id) > 0);
        const hasGoods = R.sumOf(made) > 0;
        const knowsCrows = isShown('crow') || state.shooed + state.pecked > 0;
        const knowsMoles = isShown('mole') || state.chased + state.dugUp > 0;
        const coinsOf = (key) => inCoins(owned.reduce((sum, one) => sum + one[key], 0));
        const when = (isThere, ...rows) => (isThere ? rows : []);
        return [
            ['On the field', 'wheat',
                ...when(R.researched(state, 'titan') || state.titans, ['Giants harvested', number(state.titans)]),
                ...when(state.sickened, ['Tiles that got sick', number(state.sickened)]),
                ...when(state.greenhouses.length, ['Greenhouses', number(state.greenhouses.length)], ['Power made', `${inKwh(R.powerAt(state, clock()).made)} kWh`])],
            [knowsMoles ? 'Crows and moles' : 'Crows', knowsMoles ? 'mole' : 'scarecrow',
                ...when(knowsCrows, ['Crows shooed', number(state.shooed)]),
                ...when(state.dronesMade, ['Crows scared off by drones', number(state.scared)]),
                ...when(knowsCrows, ['Crops eaten by crows', number(state.pecked)]),
                ...when(knowsMoles, ['Moles chased away', number(state.chased)], ['Crops dug up by moles', number(state.dugUp)])],
            ['Money', 'market',
                ...when(hasTruck, ['From contracts', inCoins(contracted.got)]),
                ...when(outbreaks.made, ['From emergency jobs', inCoins(outbreaks.got)]),
                ...when(hasGoods, ['From goods', inCoins(goodsSold.got)]),
                ...when(owned.length, ['From your farms', coinsOf('got')]),
                ...when(hasTrader, ['From the Auto Trader', inCoins(traded.got)], ['Spent by the Auto Trader', inCoins(traded.spent)]),
                ...when(owned.length, ['Spent on farms', coinsOf('paid')]),
                ...when(contracted.broken, ['Fines for broken contracts', inCoins(contracted.fines)])],
            ['Drones', 'drone', ...when(state.dronesMade,
                ['Harvested', number(droneDone.h)], ['Planted', number(droneDone.p)], ['Watered', number(droneDone.w)],
                ['Fertilized', number(droneDone.f)], ['Weeded', number(droneDone.x)], ['Tilled', number(droneDone.t)],
                ...when(R.has(state, 'purgeTank'), ['Sick tiles purged', number(droneDone.k)]),
                ...when(droneDone.v, ['Vines cut', number(droneDone.v)]))],
            ['Auto Trader', 'trader', ...when(hasTrader, ['Crops sold', number(traded.sold)], ...when(traded.goods, ['Goods sold', number(traded.goods)]))],
            ['Goods', 'kitchen', ...when(hasGoods, ['Goods sold', number(goodsSold.count)], ...WARES.filter((id) => made[id]).map((id) => [`${GOODS[id].name} made`, number(made[id])]))],
            ['Contracts', 'truck', ...when(hasTruck,
                ['Done', number(contracted.done)],
                ...when(R.hasMachine(state), ['Of those for goods', number(contracted.goods)]),
                ['Missed', number(contracted.missed)], ['Broken', number(contracted.broken)],
                ...when(outbreaks.made, ['Emergency jobs done', number(outbreaks.jobs)], ['Outbreaks stopped', `${number(outbreaks.whole)} of ${number(outbreaks.made)}`]))],
            ['DNA Lab', 'lab', ...when(hasLab,
                ['Strains made', number(state.strainsMade)], ['Gene levels researched', number(R.researchedLevels(state))],
                ['Modified crops that ran wild', number(failures.wild)], ['Modified crops that wilted', number(failures.wilted)],
                ['Modified crops stunted', number(failures.stunted)], ['Modified crops that got sick', number(failures.sick)])],
            ['The vines', 'vines', ...when(vines.wave,
                ['Vines cut', number(vines.cut)], ['Roots pulled out', number(vines.pulled)], ['The heart of the vines', vines.won ? 'Destroyed' : 'Still out there'])],
            ['Farms', 'greenAcres', ...when(owned.length, ['Farms bought', number(owned.length)])],
        ].filter(([, , ...rows]) => rows.length);
    }

    function renderStats() {
        const make = (tag, className, ...inside) => {
            const element = document.createElement(tag);
            if (className) element.className = className;
            element.append(...inside);
            return element;
        };
        const dd = (text) => {
            const element = make('dd', '');
            setText(element, text);
            return element;
        };
        const groups = statGroups();
        find('stats-top').replaceChildren(...topStats().map(([name, picture, count]) => make('li', '', icon(picture), make('b', '', count), make('span', '', name))));
        find('stats-more').hidden = groups.length > 2;
        find('stats').replaceChildren(...groups.map(([name, picture, ...rows]) => make('section', 'farm-tally-group',
            make('h3', '', icon(picture), name),
            make('dl', '', ...rows.map(([what, count]) => make('div', '', make('dt', '', what), dd(count)))))));
    }

    /** Opens that popup. tab and ware: which of the Shop's to show and what to put on its counter, or what the tips sent them there for, or else what it had there. */
    function openPopup(name, tab, ware) {
        if (name === 'stats') renderStats();
        if (name === 'settings') renderSettings();
        if (name === 'drones') renderDrones(true);
        if (name === 'contracts' && state.outbreak && lookedAt !== state.outbreaks.made) showContractsTab('help'); // the first time it's there
        if (name === 'shop') {
            const wanted = tab || step.press !== 'shop' ? { tab, ware } : step;
            if (wanted.ware) shopPicks[wanted.tab] = wanted.ware;
            if (wanted.tab) showShopTab(wanted.tab);
            renderShop(true);
        }
        if (name === 'goods') {
            showGoodsTab(tab ?? goodsTab);
            if (goodsTab === 'press') tipDone('openPress');
            if (goodsTab === 'kitchen') tipDone('openKitchen');
        }
        if (name === 'progress') return openProgress(step.press === 'progress' ? step.thing : null);
        if (name === 'book') openBook();
        if (name === 'credits') drawCredits();
        if (name === 'lab' && R.researchedLevels(state) === 0) showLabTab('research'); // there's nothing to make a strain with yet
        else if (name === 'lab' && labTab === 'strains' && state.strains.length === 0) showLabTab('new'); // and the cabinet is empty
        if (name === 'lab') renderLab(true); // before it's shown, so the browser only has to work out the page once
        if (name !== 'book') root.querySelector(`[data-farm-popup="${name}"]`).showModal();
        if (name === 'market') tipDone('market');
        if (name === 'book') tipDone('book');
        if (name === 'silo') tipDone('trader');
        if (name === 'lab') tipDone('openLab');
        if (name === 'power') tipDone('openPower');
        if (name === 'drones') tipDone('drones');
        if (name === 'android') tipDone('android');
        if (name === 'contracts') tipDone('contracts');
        if (name === 'buyout') tipDone('buyout');
        if (isPlaying && name !== 'lab') render(); // most of the popups are only written while they're open. The rest of the page can wait for the next time
        if (name === 'shop') root.querySelector(`[data-farm-shop-${shopTab}] [aria-pressed="true"]`)?.scrollIntoView({ block: 'nearest' });
        if (name === 'market') root.querySelector('.farm-quote[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }

    for (const button of root.querySelectorAll('[data-farm-open]')) button.addEventListener('click', () => openPopup(button.dataset.farmOpen));
    for (const popup of root.querySelectorAll('[data-farm-popup]')) {
        popup.addEventListener('click', (event) => {
            if (event.target === popup || event.target.closest('[data-farm-close]')) popup.close();
        });
    }

    const switches = [...root.querySelectorAll('[data-farm-setting]')];
    const choices = [...root.querySelectorAll('[data-farm-choice]')];

    /** Shows the settings as they work now: Performance mode and the site's Effects choice hold some of them down, and those can't be changed meanwhile. */
    function renderSettings() {
        const { matches: isCalm } = hbHubEffects.reducedMotion;
        const isBare = hbHubEffects.level === 'maxPerformance';
        const held = { details: settings.performance || isBare, motion: isCalm };
        for (const box of switches) {
            const name = box.dataset.farmSetting;
            box.checked = settings[name] && !held[name];
            box.disabled = Boolean(held[name]);
        }
        for (const one of choices) {
            const name = one.dataset.farmChoice;
            const isLow = name === 'sharpness' && settings.performance;
            one.checked = one.value === (isLow ? 'low' : settings[name]);
            one.disabled = isLow;
        }
        find('effects-note').hidden = !isCalm && !isBare;
        find('fps').hidden = !settings.fps;
        root.classList.toggle('is-plain', isPlain());
        root.classList.toggle('is-still', isStill());
        isDirty = true;
    }
    renderSettings();

    for (const box of switches) {
        const name = box.dataset.farmSetting;
        box.addEventListener('change', () => {
            settings[name] = box.checked;
            if (name === 'tips' && box.checked) settings.seen = settings.seen.filter((what) => what.startsWith('vines')); // turned on again: all of them, from the start. The story isn't told twice
            saveSettings();
            renderSettings();
            if (isPlaying) render();
        });
    }
    for (const one of choices) {
        one.addEventListener('change', () => {
            settings[one.dataset.farmChoice] = one.value;
            saveSettings();
            renderSettings();
        });
    }
    document.addEventListener('effects:lowered', renderSettings);

    // ----- The music (farmMusic.js, and the songs in assets/php/games/farm/music.php): what kind of song fits the farm now. When a song may be
    // stopped for another one, and how long it's quiet between them, is up to farmMusic.js

    const music = hbHubFarmMusic(JSON.parse(root.dataset.music));
    const ENDING = 'keys'; // the talk where he gives the farm away, in STORY

    /** How loud that one of the volumes is with the master volume on top, 0 to 200. */
    const loudnessOf = (name) => settings[name] * settings.master / 100;

    /** What the music should be like: a mood in HBHUB_FARM_MUSIC. */
    function musicMood() {
        if (talk?.id === ENDING && talk.n >= 0) return 'ending';
        if (state.vines.on.length) return R.vineHeads(state).some((r) => vineOn(r).kind === 'heart') ? 'heart' : 'vines';
        return R.isDay(clock()) ? 'day' : 'night';
    }

    /** Tells it what to play, and how loud. Without a game to play, as before it's there or when it's played somewhere else, that's nothing. On the start screen it's always day (farmTitle.js). */
    function playMusic() {
        if (isAtStart) music.update('day', loudnessOf('volume'));
        else if (isPlaying) music.update(musicMood(), loudnessOf('volume'));
        else music.update(null, 0);
    }
    playMusic();

    // ----- The sounds (farmSounds.js, which makes them and says how many can be heard at once): which one belongs to what happens. What the player does has its
    // sound in act(), as every move goes through there, and a tap on a button that does nothing else has one too. What happens on the farm by itself
    // is looked for a few times a second (listen()), and is heard from where it is in the picture. The drones are in it all the time, so theirs are quiet

    const sounds = hbHubFarmSounds(root.dataset.sounds);
    const HERE = { near: 1, aside: 0 }; // for what happens by itself but isn't anywhere in the picture
    const PEST_LEAST = 0.35; // how well a crow or a mole can be heard at the least, as somebody has to come and chase it away
    const COVERED = 0.4; // how much is heard of the farm behind a popup
    const LISTEN_MS = 100;
    const CROW_AGAIN_MS = [3000, 5000]; // the least and the most time between two of a crow's caws
    const MOLE_AGAIN_MS = [1100, 1600]; // and between a mole's scratches
    const DRONE_WORK = 0.22; // how loud a drone's work is next to the player's own
    const RAIN = 0.6;
    const STEP_MS = [330, 260]; // from one step to the next, without and with the Jump Boots

    /** Tells it how loud the sound effects and Niels are. */
    function playSounds() {
        sounds.update(loudnessOf('soundVolume'), loudnessOf('voiceVolume'));
    }
    playSounds();

    // ----- The volumes: a slider each in the settings (data-farm-volume, with its name in settings), and the master volume, which turns all of them down, or up when it's over 100%

    const SAMPLE = [[0, 1.2]]; // what Niels mumbles to show how loud he is, as for sounds.speak()

    for (const slider of root.querySelectorAll('[data-farm-volume]')) {
        const name = slider.dataset.farmVolume;
        const show = () => {
            root.querySelector(`[data-farm-volume-text="${name}"]`).textContent = `${settings[name]}%`;
            slider.style.setProperty('--farm-volume', `${settings[name] / slider.max * 100}%`); // how far the groove is filled
        };
        slider.value = settings[name];
        show();
        slider.addEventListener('input', () => {
            settings[name] = Number(slider.value);
            show();
            playMusic();
            playSounds();
        });
        slider.addEventListener('change', () => { // when it's let go of: so they hear how loud that is. The music can be heard already
            saveSettings();
            if (name === 'master' || name === 'soundVolume') sounds.play('harvest');
            if (name === 'voiceVolume' && !(talk?.n >= 0 && !talk.isTyped)) sounds.speak(SAMPLE); // not in the middle of what he's saying
        });
    }

    const paid = ({ coins }) => (coins < 0 ? 'buy' : 'take'); // some of it is free
    const MOVE_SOUNDS = { // the move => its sound, or what says which one from what happened and the move
        t: 'till', p: 'plant', w: 'water', x: 'weed',
        h: ({ golden, giant, titans }) => (golden ? 'golden' : giant || titans.length ? 'giant' : 'harvest'),
        d: ({ took }) => (took ? 'lift' : 'dig'),
        f: ({ sick }) => (sick ? 'sick' : 'feed'),
        s: 'place', m: ({ mole }) => (mole ? 'chase' : 'shoo'),
        cut: ({ kind, free }) => (!free.length ? (kind === 'vine' ? 'cut' : 'hit') : kind === 'heart' ? 'heart' : 'root'),
        fence: 'build', spray: 'spray', glass: 'glass', shift: 'glass', redraw: 'glass', raze: 'raze',
        v: 'sell', z: 'sell', g: paid, c: paid, b: paid, u: paid, e: paid, crew: 'drone', house: 'glass', field: 'plant', least: 'tool', r: 'drone', q: 'unlock', unlock: 'unlock', chapter: 'chapter',
        i: 'spray', paint: 'spray', wear: 'wear', hat: 'wear', research: 'lab', lab: 'lab', bin: 'throw', j: 'throw',
        make: 'cook', cancel: 'take', lamps: 'switch', l: 'tool', a: 'stamp', n: 'throw', fresh: 'stamp', help: ({ isWhole }) => (isWhole ? 'done' : 'sell'),
    };

    function soundOf([kind], result) {
        const what = MOVE_SOUNDS[kind];
        if (what) sounds.play(typeof what === 'function' ? what(result) : what);
    }

    /** Plays a sound from that tile. least: how well it's heard also from far away. isBack: see farmSounds.js. */
    function soundAt(name, tile, least = 0, isBack = false) {
        if (visit) return; // it's on their own farm
        const { near, aside } = scene.earshot(tile);
        const covered = document.querySelector('dialog[open]') ? COVERED : 1;
        sounds.play(name, { near: Math.max(near, least) * covered * (isBack ? DRONE_WORK : 1), aside }, isBack);
    }

    const DRONE_SOUNDS = { t: 'till', w: 'water', p: 'plant', h: 'harvest', x: 'weed', f: 'feed', k: 'spray', v: 'cut' };
    const within = ([least, most]) => least + Math.random() * (most - least);
    let listened = 0;
    let steppedAt = 0;
    let heard = null; // the farm as it was the last time: {pest, again: when the crow or the mole is heard next, golden, vines, jobs: how many each drone has done}

    /** What the farm sounds like now. */
    function listen(time) {
        if (time - listened < LISTEN_MS) return;
        listened = time;
        const now = clock();
        const { crow, mole, golden, vines } = state;
        const pest = crow && R.hasCrow(state, crow.tile, now) ? crow : mole && R.hasMole(state, mole.tile, now) ? mole : null;
        const pestName = pest && (pest === crow ? `crow${state.crows}` : `mole${state.moles}`);
        const before = heard;
        heard = {
            pest: pestName, again: before?.again ?? 0, tile: pest?.tile ?? -1, shooed: state.shooed, golden: golden?.tile ?? -1, vines: vines.on.length,
            jobs: new Map(state.drones.map(({ no, done }) => [no, done])),
        };
        if (!loudnessOf('soundVolume')) return;

        if (before) {
            if (pest && (pestName !== before.pest || time > before.again)) {
                heard.again = time + within(pest === crow ? CROW_AGAIN_MS : MOLE_AGAIN_MS);
                soundAt(pest === crow ? 'crow' : 'mole', pest.tile, PEST_LEAST);
            } else if (!pest && before.pest?.startsWith('crow') && state.shooed === before.shooed) soundAt('flap', before.tile); // it ate, or a drone came
            if (golden && golden.tile !== before.golden) soundAt('sparkle', golden.tile);
            if (vines.on.length > before.vines) soundAt('creep', vines.on.at(-1));
            let best = null; // only the closest of the drones that got something done
            for (const { no, done, tile, job } of state.drones) {
                if (done === (before.jobs.get(no) ?? done) || !DRONE_SOUNDS[job]) continue;
                const { near } = scene.earshot(tile);
                if (near > (best?.near ?? 0)) best = { near, tile, job };
            }
            if (best) soundAt(DRONE_SOUNDS[best.job], best.tile, 0, true);
        }

        const covered = document.querySelector('dialog[open]') ? COVERED : 1;
        const { drones, trucks } = visit ? visit.scene.hum(visit.farm, now) : scene.hum(state, now);
        sounds.loop('drones', { ...drones, near: drones.near * covered });
        sounds.loop('truck', { ...trucks, near: trucks.near * covered });
        sounds.loop('rain', { near: R.weatherFor(state, now) === 'rain' ? RAIN * covered : 0, aside: 0 });
        if (!isMarking() && sceneShown().isWalking() && time - steppedAt >= STEP_MS[R.wears(state, 'boots') ? 1 : 0] - LISTEN_MS / 2) {
            steppedAt = time;
            sounds.play('step', HERE);
        }
    }

    /** The farm isn't played any more, so nothing goes on being heard from it. */
    function quietFarm() {
        for (const name of ['drones', 'truck', 'rain']) sounds.loop(name, { near: 0, aside: 0 });
        sounds.stopSpeaking();
        heard = null;
    }

    // A tap on anything on the page. What it does comes first, so a button that buys something is heard buying (ANSWER_MS in farmSounds.js)
    root.addEventListener('click', ({ target }) => {
        const pressed = target.closest('button, a[href], select, input:is([type="checkbox"], [type="radio"])');
        if (pressed) sounds.play(pressed.type === 'checkbox' ? 'switch' : 'click');
    });
    const popupsTurned = new MutationObserver((turned) => sounds.play(turned.at(-1).target.open ? 'open' : 'close'));
    for (const popup of root.querySelectorAll('dialog')) popupsTurned.observe(popup, { attributeFilter: ['open'] });

    // ----- The menu: the logo and a list of words (data-farm-menu), with the farm beside it. The game starts at it, with another android at work on its own farm there (title, farmTitle.js), while the
    // player's is on its way from the server. Theirs is shown when they press Continue or New game (play()). While playing, Escape opens the same one, and so does the Menu button on touch screens.
    // A game can't be stopped for a while, so the farm goes on behind the menu, as it does behind the popups.
    // Quit asks where to go then: to the start screen (quitToTitle()) or to the Games page. On the start screen it's a link to the Games page. New game
    // asks how to play: in story mode or in Free play (see that in farmRules.js), which is locked until they've finished chapter CONFIG.freeAfter on one of their farms
    //
    // The Global Collection is a small book in the corner, only on the start screen, and opens the book with the stickers of all their farms (see "The Collection Book").
    //
    // Save and Load open the save slots, which are copies of the farm on the server (assets/php/games/farm/slots.php). The farm they play is saved by itself
    // (see "Saving"), and is what Continue goes on with. About once a minute the server also puts it in the slot it was last saved in or loaded
    // from (state.slot). Loading a slot or starting over puts another farm in its place there, and then the page loads
    // again, with #play in the address so it goes straight to the farm: nothing here has to forget the old one
    //
    // Nobody has to wait for the farm before they can press something on the start screen: what it and the slots were like the last time is kept in this browser's local storage, under
    // MENU_KEY (known). The words and the slots go by that until the server has answered, and what's pressed before then is done as soon as the farm
    // is here (whenLoaded()). It's only a guess, as they may have played on another computer since, so everything is checked again then

    const menu = find('menu');
    const slotRows = [...find('slots').children];
    const slotsPopup = find('slots').closest('dialog');
    const SAVED_AT = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); // "27 Dec, 14:30"
    let menuNote = ''; // what the menu has to say itself: that it's on its way to another farm, or that it couldn't
    const MENU_KEY = `hbHubFarmMenu:${root.dataset.user}`;
    const known = { farm: null, slots: null, isFreeOpen: false }; // farm: what farmNow() says. slots and isFreeOpen: as below
    try {
        const kept = JSON.parse(localStorage.getItem(MENU_KEY)) ?? {};
        if (kept.farm && ['chapter', 'coins', 'slot'].every((key) => Number.isSafeInteger(kept.farm[key]))) known.farm = kept.farm;
        if (kept.slots && Object.values(kept.slots).every((one) => ['chapter', 'coins', 'played'].every((key) => Number.isSafeInteger(one[key])) && !Number.isNaN(Date.parse(one.saved)))) known.slots = kept.slots;
        known.isFreeOpen = kept.isFreeOpen === true;
    } catch {
        // no storage, or it's broken: they wait for the server, as the first time
    }
    let slots = known.slots; // {number: what's in it} as the server said it last, or null when it never has in this browser
    let isFreeOpen = known.isFreeOpen; // whether they can start a game in Free play, also as the server said it last
    let wanted = null; // what to do once the farm is here, when something was pressed before that
    let slotsFor = 'load'; // or 'save': what the slots were opened for
    let isBusy = false; // saving in a slot, or on the way to another farm
    let asking = null; // the question that's there instead of the words: "where" after Quit was pressed while playing, "mode" after New game, or null
    const QUESTIONS = { where: 'menu-quit', mode: 'menu-new' }; // and the word that asks it

    /** Nothing has been done on this farm yet, so there's nothing to continue and nothing to lose. */
    const isUntouched = () => state.told.length === 0 && state.sown === 0 && state.coins === 0 && (state.chapter === 1 || R.isFree(state)); // the last two for one an admin has moved forward

    /** What the menu has to know about their farm: as it is, or as it was the last time in this browser until it's here. null when that isn't known either. */
    const farmNow = () => (state ? { mode: state.mode, chapter: state.chapter, coins: state.coins, slot: state.slot, isNew: isUntouched() } : known.farm);

    /** Whether they can start a game in Free play. The server only knows about the chapter they've just finished once it's saved. */
    const canPlayFree = () => isFreeOpen || Boolean(state && !R.isFree(state) && state.chapter > CONFIG.freeAfter);

    /** How far a farm is, as the server and this page both know it: "Chapter 3", or that it has no chapters. */
    const farOf = ({ mode, chapter }) => (mode === 'free' ? 'Free play' : chapter > CHAPTERS.length ? 'Every chapter done' : `Chapter ${chapter}`);

    /** Keeps what the menu shows for the next time. */
    function keepKnown() {
        if (!state || !(isPlaying || isAtStart)) return; // played somewhere else, which knows better
        try {
            localStorage.setItem(MENU_KEY, JSON.stringify({ farm: farmNow(), slots, isFreeOpen: canPlayFree() }));
        } catch {
            // no storage: the next time they wait for the server
        }
    }

    /** Does that now, or once the farm is here. Then it's the only thing they can choose, but Leaderboard, Settings, Credits and Quit. */
    function whenLoaded(what) {
        slotsPopup.close();
        if (state) {
            what();
            return;
        }
        wanted = what;
        menuNote = '';
        renderMenu();
        setStatus('Loading your farm…');
    }

    function renderMenu() {
        const farm = farmNow();
        const isNew = isAtStart && farm !== null && farm.isNew;
        put('menu-go-text', isAtStart ? 'Continue' : 'Resume');
        put('menu-now', farm && !isNew ? `${farOf(farm)} · ${inCoins(farm.coins)}` : '');
        find('menu-go').closest('li').hidden = isNew;
        for (const name of ['menu-save-plank', 'menu-quit-plank']) find(name).hidden = isAtStart;
        for (const name of ['menu-credits-plank', 'menu-leave-plank', 'menu-corner', 'menu-maker']) find(name).hidden = !isAtStart;
        menu.classList.toggle('is-asking', asking !== null);
        for (const name of Object.keys(QUESTIONS)) find(`menu-${name}`).classList.toggle('is-asked', asking === name);
        const isFreeLocked = !canPlayFree();
        find('menu-free').setAttribute('aria-disabled', String(isFreeLocked)); // it can still be pointed at, so its reason is read aloud too
        put('menu-free-more', isFreeLocked ? `Finish chapter ${CONFIG.freeAfter} to unlock it` : 'Everything unlocked, no story');
        for (const name of ['menu-go', 'menu-new', 'menu-load', 'menu-collection']) find(name).disabled = isBusy || wanted !== null;
        for (const name of ['menu-save', 'menu-title', 'menu-story', 'menu-free']) find(name).disabled = isBusy;
        find('menu-go').classList.toggle('is-first', !isNew);
        find('menu-new').classList.toggle('is-first', isNew);
        pointAt(pointedWord); // the first one can be another now
    }

    const wood = find('menu-wood');
    let pointedWord = null; // the word it's on, or null for the first one
    const firstWord = () => find(asking ? `menu-${asking}` : 'menu-words').querySelector('.is-first');

    const GLIDE_MS = 260; // how long the plank is on its way
    const GLIDE_PULL = 0.03; // how hard the word pulls at it, per ms: half of the way is done in 56 ms
    const GLIDE_STEP_MS = 13;
    let glide = null; // the plank's last way: { from, speed, to, start, run }, with a place as [middle x, middle y, width, height]. start is on the page's own clock for animations

    /** Puts the plank on that word, or on the first one with null (.farm-plank-wood in farm.css). It glides there from another one. */
    function pointAt(word) {
        pointedWord = word;
        const on = word ?? firstWord();
        if (!on || on.classList.contains('is-on')) return;
        for (const one of menu.querySelectorAll('.farm-plank')) one.classList.toggle('is-on', one === on);
        placeWood(true);
    }

    /** Where the plank is that many ms into a glide, and how fast it goes: pulled to its word by a spring that doesn't swing past it. */
    function glideAt({ from, speed, to }, ms) {
        const fade = Math.exp(-GLIDE_PULL * ms);
        const parts = to.map((goal, n) => {
            const off = from[n] - goal;
            const push = speed[n] + GLIDE_PULL * off;
            return [goal + (off + push * ms) * fade, (speed[n] - GLIDE_PULL * push * ms) * fade];
        });
        return { place: parts.map(([place]) => place), speed: parts.map((part) => part[1]) };
    }

    /**
     * Gives the plank the place and size of the word it's on. On its way to one it can be sent to another, and goes on from where it is with the speed it has.
     * Only translate and scale move, all worked out beforehand, so the browser does it without the page and it's smooth while the farm is being drawn.
     */
    function placeWood(isGliding) {
        const on = menu.querySelector('.is-on');
        if (!on) return;
        const [left, top, width, height] = [on.offsetLeft, on.offsetTop, on.offsetWidth, on.offsetHeight];
        const to = [left + width / 2, top + height / 2, width, height];
        const start = document.timeline.currentTime;
        const now = glide && (start - glide.start < GLIDE_MS ? glideAt(glide, start - glide.start) : { place: glide.to, speed: [0, 0, 0, 0] });
        glide?.run?.cancel();
        wood.classList.toggle('is-big', on.classList.contains('is-first'));
        wood.style.translate = `${left}px ${top}px`;
        wood.style.width = `${width}px`;
        wood.style.height = `${height}px`;
        const isMoving = isGliding && now && now.place[2] && width && !isStill() && hbHubEffects.level !== 'maxPerformance';
        glide = { from: isMoving ? now.place : to, speed: isMoving ? now.speed : [0, 0, 0, 0], to, start: isMoving ? start : -GLIDE_MS, run: null };
        if (!isMoving) return;
        const steps = [];
        for (let ms = 0; ms < GLIDE_MS; ms += GLIDE_STEP_MS) {
            const [x, y, wide, high] = glideAt(glide, ms).place;
            steps.push({ translate: `${x - width / 2}px ${y - height / 2}px`, scale: `${wide / width} ${high / height}` });
        }
        steps.push({ translate: `${left}px ${top}px`, scale: '1 1' });
        glide.run = wood.animate(steps, GLIDE_MS);
        glide.run.startTime = start; // or it stands still for two frames first, while the browser gets it ready
    }

    // Also when the menu opens. Then it's there at once
    const wordsResized = new ResizeObserver(() => placeWood(false));
    for (const part of [menu.firstElementChild, ...menu.querySelectorAll('.farm-plank')]) wordsResized.observe(part);

    function openMenu() {
        menuNote = '';
        asking = null;
        pointedWord = null;
        mouseMoved = 0;
        renderMenu();
        if (!isAtStart) menu.showModal();
        else {
            menu.show(); // over the farm only, so the site's own menu can be used
            firstWord().focus({ preventScroll: true }); // so Enter starts the game
        }
    }

    /** Asks one of QUESTIONS, or goes back to the menu's own words with null. */
    function ask(question) {
        const word = !question ? find(QUESTIONS[asking]) : question === 'where' && isBusy ? find('menu-leave') // while another farm is on its way there's only one of them
            : find(`menu-${question}`).querySelector('.is-first');
        asking = question;
        pointedWord = word;
        renderMenu();
        word.focus({ preventScroll: true });
    }

    /**
     * Stops playing and shows the start screen again. The farm is saved right away, and if that goes wrong it's tried again from there (canSave()). Until then
     * it's in this page and in the browser's storage, so Continue goes on with it as it is.
     */
    function quitToTitle() {
        if (!isPlaying || isBusy) return;
        // What the farm shouldn't be in the middle of when they're back
        setPlanning(false);
        setDrafting(false);
        goHome();
        closeRows();
        seed = null; // as whenever the game starts
        letGo();
        fingers.clear();
        if (root.classList.contains('is-chatting')) root.querySelector('[data-farm-chat-close]').click(); // or what's written there would count as read
        for (const box of find('clear').querySelectorAll('.toast')) box.remove(); // it's still the first of toasts, so play() shows it again
        menu.close();
        isPlaying = false;
        isAtStart = true;
        quietFarm();
        root.classList.add('is-at-start');
        for (const part of root.querySelectorAll('[data-farm-waits]')) part.inert = true;
        title = hbHubFarmTitle(canvas, CONFIG);
        openMenu();
        sizePicture();
        title.scene.fit(title.farm);
        fadeIn();
        keepKnown();
        sendRest().then(() => save({ closing: true })); // without waiting for retryAt
        readSlots();
    }

    /** Leaves the start screen. */
    function play() {
        const isFromStart = isAtStart; // and not straight here, when start() places the farm
        isAtStart = false;
        isPlaying = true;
        root.classList.remove('is-at-start');
        for (const part of root.querySelectorAll('[data-farm-waits]')) part.inert = false;
        menu.close();
        if (isFromStart) { // from the other android's farm to theirs, which has the whole picture
            title = null;
            sizePicture();
            scene.resume(state, clock());
            scene.fit(state);
            fadeIn();
        }
        if (toasts.length) showToast(); // what came meanwhile, as welcomeBack()
        wakeLamps();
        tellChapter();
        if (state.drones.length) openTip('plan');
        if (R.has(state, 'sprinkler') && ownStickers().length) openTip('book');
        if (R.has(state, 'sprinkler')) openTip('market'); // before that, someone new has enough to look at
        render();
    }

    /** Puts another farm in place of this one: fields says which, as slots.php takes them. The page loads again when it's there. */
    async function changeFarm(fields) {
        if (isBusy) return;
        isBusy = true;
        menuNote = 'Loading your farm…';
        slotsPopup.close();
        renderMenu();
        setStatus('');
        try {
            if (!await sendRest()) throw new Error('a save is on its way');
            if (state.slot && pending.length && !await saveWith(SAVE_URL, {})) throw new Error('not saved'); // its slot gets it with all that was done
            isSending = true; // no save from now on, as it would be of the old farm
            const response = await fetch(SLOTS_URL, { method: 'POST', headers: { Accept: 'application/json' }, body: new URLSearchParams({ ...fields, tab: TAB }) });
            const data = await response.json().catch(() => ({}));
            if (response.status === 409 && data.error === 'otherTab') {
                isSending = false;
                stop();
                return;
            }
            if (!response.ok || !data.ok) throw new Error(data.error || 'HTTP ' + response.status);
            isPlaying = false;
            pending = [];
            inflight = [];
            writeRun();
            location.hash = 'play';
            location.reload();
        } catch (error) {
            isSending = false;
            isBusy = false;
            const isGone = error.message === 'emptySlot'; // what was known about the slots is old
            const isLocked = error.message === 'freeLocked';
            menuNote = isGone ? 'There is no farm in that slot any more.' : isLocked ? `Finish chapter ${CONFIG.freeAfter} in story mode to unlock Free play.` : 'Couldn\'t load that farm. Please try again.';
            if (isGone || isLocked) readSlots();
            renderMenu();
            setStatus('');
        }
    }

    /** Whether the farm they have now would be gone for good, which it isn't when it's in a slot of its own. */
    const wouldLose = () => farmNow() !== null && !farmNow().isNew && farmNow().slot === 0;

    /** Does that, which puts another farm in place of the one they have now. Asks first when that one would be lost: right away, and only once the farm is here when it isn't known before. */
    function replaceFarm(question, change) {
        const asks = () => confirm(`${question} It replaces the farm you have now. To keep that one, ${isAtStart ? 'press Continue and save it' : 'save it'} in a slot first.`);
        const isAsked = wouldLose();
        if (isAsked && !asks()) return;
        whenLoaded(() => {
            if (isAsked || !wouldLose() || asks()) change();
        });
    }

    /** What the slots say at the top: where the farm saves itself. */
    function aboutSlots() {
        const own = farmNow()?.slot;
        if (slotsFor === 'load') return `The farm in a slot has gone on since it was saved, as when the game is closed.${own ? ` The one you have now is saved in slot ${own} first.` : ''}`;
        if (own) return `Your farm saves itself in slot ${own} while you play. Save it in another slot to go on in that one, and slot ${own} stays as it is.`;
        return 'Choose a slot for your farm. It saves itself there from then on, while you play.';
    }

    function renderSlots() {
        put('slots-about', aboutSlots());
        for (const [n, row] of slotRows.entries()) {
            const one = slots?.[n + 1];
            const chapter = one && CHAPTERS[one.chapter - 1];
            const button = row.querySelector('button');
            const isOwn = Boolean(one) && farmNow()?.slot === n + 1;
            row.classList.toggle('is-empty', !one);
            row.querySelector('.farm-slot-now').hidden = !isOwn || isAtStart;
            row.querySelector('h3').textContent = slots === null ? '…' : !one ? 'Empty' : `${farOf(one)}${chapter && one.mode !== 'free' ? `: ${chapter.name}` : ''}`;
            setText(row.querySelector('p'), one ? `${inCoins(one.coins)} · played ${duration(Math.floor(one.played / 60000) * 60000)} · saved ${SAVED_AT.format(new Date(one.saved))}` : '');
            button.textContent = slotsFor === 'load' ? (isOwn ? 'Continue' : 'Load') : isOwn ? 'Save now' : one ? 'Save over' : 'Save here';
            button.setAttribute('aria-label', `${button.textContent}: slot ${n + 1}`);
            button.hidden = slotsFor === 'load' && (!one || (isOwn && !isAtStart));
            button.disabled = slots === null || isBusy || wanted !== null;
        }
    }

    async function readSlots() {
        try {
            const response = await fetch(SLOTS_URL, { headers: { Accept: 'application/json' } });
            if (!response.ok) throw new Error('HTTP ' + response.status);
            const answer = await response.json();
            slots = Object.fromEntries(answer.slots.map((one) => [one.slot, one]));
            isFreeOpen = answer.isFreeOpen;
            keepKnown();
            if (asking === 'mode') renderMenu();
        } catch {
            put('slots-status', 'Couldn\'t get your save slots. Close this and try again.');
        }
        renderSlots();
    }

    function openSlots(what) {
        slotsFor = what;
        put('slots-title', what === 'load' ? 'Load' : 'Save');
        put('slots-status', '');
        renderSlots();
        slotsPopup.showModal();
        readSlots();
    }

    async function saveInSlot(slot) {
        const isOwn = state.slot === slot;
        if (slots[slot] && !isOwn && !confirm(`Save over slot ${slot}? The farm that's in it now is gone then.`)) return;
        isBusy = true;
        put('slots-status', 'Saving…');
        renderSlots();
        const answer = await saveWith(SLOTS_URL, { action: 'save', slot });
        isBusy = false;
        renderMenu(); // the slots may have been closed meanwhile
        put('slots-status', answer ? `Saved in slot ${slot}.${isOwn ? '' : ' Your farm saves itself there from now on.'}` : 'Couldn\'t save. Please try again.');
        if (answer) await readSlots();
        else renderSlots();
        slotRows[slot - 1].querySelector('button').focus(); // it was off for a moment, which takes the focus from it
    }

    for (const [n, row] of slotRows.entries()) {
        row.querySelector('button').addEventListener('click', () => {
            if (slotsFor === 'save') saveInSlot(n + 1);
            else replaceFarm(`Load slot ${n + 1}?`, () => (isAtStart && state.slot === n + 1 ? play() : changeFarm({ action: 'load', slot: n + 1 }))); // the farm they have is the one in its own slot, only newer
        });
    }
    // ----- The Global Collection (openGlobalBook() shows it). It doesn't need the farm, so it can be opened while that's still on its way

    let isCollecting = false; // it's on its way from the server

    async function getCollection() {
        if (isCollecting) return;
        isCollecting = true;
        menuNote = 'Getting your collection…'; // as what's in setStatus() goes away with every save
        setStatus('');
        let collection = null;
        try {
            if (state && pending.length + inflight.length) { // just back from the farm: what was done there last can have given a sticker
                await sendRest();
                await save({ closing: true });
            }
            const response = await fetch(COLLECTION_URL, { headers: { Accept: 'application/json' } });
            if (!response.ok) throw new Error('HTTP ' + response.status);
            collection = await response.json();
        } catch {
            // said below
        }
        isCollecting = false;
        if (!isAtStart || isBusy || wanted) return; // they went on to something else meanwhile
        menuNote = collection ? '' : 'Couldn\'t get your Global Collection. Please try again.';
        setStatus('');
        if (collection && !document.querySelector('dialog:modal')) openGlobalBook(collection);
    }

    find('menu-collection').addEventListener('click', getCollection);
    find('menu-open').addEventListener('click', openMenu);
    find('menu-go').addEventListener('click', () => (isAtStart ? whenLoaded(play) : menu.close()));

    /** Starts a new farm in that mode. */
    function newFarm(mode) {
        replaceFarm('Start a new farm?', () => {
            if (asking) ask(null); // back to the words, which say that it's on its way
            if (isUntouched() && state.mode === mode) find('menu-go').click(); // they have a new one
            else changeFarm({ action: 'new', mode });
        });
    }

    find('menu-new').addEventListener('click', () => ask('mode'));
    find('menu-story').addEventListener('click', () => newFarm('story'));
    find('menu-free').addEventListener('click', () => {
        if (canPlayFree()) newFarm('free');
    });
    find('menu-save').addEventListener('click', () => openSlots('save'));
    find('menu-load').addEventListener('click', () => openSlots('load'));
    menu.addEventListener('click', (event) => {
        if (event.target !== menu || isAtStart) return;
        if (asking) ask(null); // beside the words
        else menu.close();
    });
    menu.addEventListener('keydown', (event) => { // the key itself, as the browser doesn't always let a page stop a dialog's cancel event
        if (event.key !== 'Escape' || !asking) return;
        event.preventDefault();
        ask(null);
    });
    find('menu-quit').addEventListener('click', () => ask('where'));
    find('menu-title').addEventListener('click', quitToTitle);
    for (const button of menu.querySelectorAll('[data-farm-menu-back]')) button.addEventListener('click', () => ask(null));
    menu.addEventListener('focusin', (event) => {
        if (!find('menu-corner').contains(event.target)) pointAt(event.target.closest('.farm-plank')); // the trophy and the book in the corner aren't words, so the plank stays where it is
    });

    // The mouse and the keys can both choose a word, and the last one that's used has it. A mouse that lies still doesn't take it back when a word turns under it
    // or the menu opens there, and neither does a small bump
    const BUMP = 6; // px
    let mouseMoved = 0; // since a key was pressed or the menu opened
    for (const type of ['pointermove', 'pointerover']) {
        menu.addEventListener(type, (event) => {
            if (event.pointerType === 'mouse') {
                if (type === 'pointerover') return; // comes without the mouse moving too
                mouseMoved += Math.abs(event.movementX) + Math.abs(event.movementY);
                if (mouseMoved < BUMP) return;
            }
            const word = event.target.closest('.farm-plank:enabled, a.farm-plank');
            if (!word) return; // between two words it stays on the last one
            pointAt(word); // the focus doesn't come before the page itself has it
            if (document.activeElement !== word) word.focus({ preventScroll: true }); // so Enter does what's on the plank
        });
    }

    // The arrow keys, Home and End go through the words. On the start screen the page itself can have the focus
    document.addEventListener('keydown', (event) => {
        if (!menu.open || event.ctrlKey || event.metaKey || event.altKey || document.querySelectorAll('dialog[open]').length > 1) return;
        if (event.target !== document.body && !menu.contains(event.target)) return;
        mouseMoved = 0;
        const words = [...firstWord().closest('.farm-planks').querySelectorAll('li:not([hidden]) > :is(.farm-plank:enabled, a.farm-plank)')];
        const now = words.indexOf(menu.querySelector('.is-on'));
        const next = { ArrowDown: now + 1, ArrowUp: now - 1, Home: 0, End: words.length - 1 }[event.key];
        if (next === undefined) return;
        event.preventDefault(); // the page stays where it is
        words[Math.max(0, Math.min(words.length - 1, next))]?.focus();
    });

    // Escape opens it when there's nothing else it closes: a row of seeds, the drone plan, a drawing, a visit or a popup, and in the chat it goes back to the farm.
    // Before all of those, while they're still open
    document.addEventListener('keydown', (event) => {
        if (event.key !== 'Escape' || event.repeat || !isPlaying || document.querySelector('dialog[open]')) return;
        if (!seedRow.hidden || !buildRow.hidden || isMarking() || visit || event.target.closest('[data-farm-chat]')) return;
        event.preventDefault(); // or the browser closes the menu again at once
        openMenu();
    }, true);

    // Playing somewhere else: there's no way back to the game here but the button, which loads the page again
    const otherTab = find('other-tab');
    otherTab.addEventListener('cancel', (event) => event.preventDefault());
    find('reload').addEventListener('click', () => {
        location.hash = 'play';
        location.reload();
    });

    // ----- Saving, the same way as Ore Mining Inc. The moves done since the last save go to the server, which does them on
    // its own copy and answers with the game. That should be the game the page already has, and the page carries on from
    // it, with what was done while the save was on its way done again on top.
    //
    // What isn't saved yet is also kept in this browser's local storage, under RUN_KEY + this tab's id (written every
    // second, and when a save is sent or answered). A page that's closed or crashes before its last save got there leaves
    // it behind, and the next page sends it with its first save. Moves that did get there don't count twice, since they
    // aren't newer than the game (replay() in farmRules.js). The player's number is in the key, so someone else who logs
    // in on the same computer never gets them.

    const KEEPALIVE_BYTES = 60000; // a bit under the 64 KB a browser lets a closing page send
    const RETRY_MS = 10000; // after a save that failed none is sent for this long, then twice as long after each one more
    const RETRY_MAX_MS = 120000;
    const RUN_KEY = `hbHubFarmRun:${root.dataset.user}:`;

    let pending = []; // [{move, at}] done since the last save was sent
    let inflight = []; // the ones on their way
    let lastAt = 0; // when the last move was
    let isSending = false;
    let lastSentAt = 0;
    let saveFailures = 0; // in a row
    let retryAt = 0; // no save before this (performance.now())
    let needsReload = false; // the hosting's bot protection turned the last save away

    /** Whether there's a farm to save: while playing, and on the start screen once it's here, as what's left from before can still be on its way. */
    const canSave = () => isPlaying || (isAtStart && state !== null);

    /** What earlier pages never got to save: [their keys, the moves]. */
    function readRuns() {
        const keys = [];
        const moves = [];
        try {
            for (let n = 0; n < localStorage.length; n++) {
                const key = localStorage.key(n);
                if (key.startsWith(RUN_KEY) && key !== RUN_KEY + TAB) keys.push(key);
            }
        } catch {
            // no storage: nothing was left
        }
        for (const key of keys) {
            try {
                let [at, packed] = JSON.parse(localStorage.getItem(key));
                for (const move of packed) {
                    at += move.at(-1);
                    if (Number.isSafeInteger(at)) moves.push({ move: move.slice(0, -1), at });
                }
            } catch {
                // broken: it's taken away like the others
            }
        }
        return [keys, moves.sort((a, b) => a.at - b.at)];
    }

    function writeRun() {
        try {
            const unsaved = inflight.concat(pending);
            if (unsaved.length) localStorage.setItem(RUN_KEY + TAB, JSON.stringify(R.pack(unsaved)));
            else localStorage.removeItem(RUN_KEY + TAB);
        } catch {
            // no storage, or it's full: nothing is kept
        }
    }

    /** Carries on from the game the server sent, with what it doesn't have yet done again on top. */
    function adopt(saved) {
        state = saved;
        for (let n = 0; n < pending.length; n += CONFIG.maxMoves) {
            R.replay(state, ...R.pack(pending.slice(n, n + CONFIG.maxMoves)), Infinity);
        }
        lastAt = state.time;
    }

    /**
     * No save for a while after one that failed. Up to a quarter more at random, so everyone playing doesn't come back at
     * the same moment when the server does.
     */
    function pauseSaves() {
        const wait = Math.min(RETRY_MS * 2 ** saveFailures, RETRY_MAX_MS) * (1 + Math.random() / 4);
        saveFailures++;
        retryAt = performance.now() + wait;
        return wait;
    }

    /**
     * claim: the page's first save, which gets the game and takes it over from any other tab. closing: the page is going
     * away, so it doesn't wait for retryAt. evenEmpty: also with nothing to save, to find out if another tab has the game. extra: something the server does right
     * after these moves (see saveWith()). Gives back the server's answer, or null when there was none.
     */
    async function save({ claim = false, closing = false, evenEmpty = false, extra = null } = {}) {
        if (isSending || (!canSave() && !claim)) return null;
        if (!claim && !closing && !extra && performance.now() < retryAt) return null;
        if (!claim && !evenEmpty && !extra && pending.length === 0) return null;
        let answer = null;
        isSending = true;
        inflight = pending.slice(0, CONFIG.maxMoves); // the rest goes with the next one
        pending = pending.slice(CONFIG.maxMoves);
        writeRun();
        const [from, moves] = R.pack(inflight);
        const body = new URLSearchParams({ action: 'sync', tab: TAB, from, moves: JSON.stringify(moves) });
        if (claim) body.set('claim', '1');
        for (const [name, value] of Object.entries(extra?.fields ?? {})) body.set(name, value);
        const sentAt = Date.now();
        lastSentAt = sentAt;
        let turnedAway = false;
        try {
            const response = await fetch(extra?.url ?? SAVE_URL, {
                method: 'POST', headers: { Accept: 'application/json' }, body,
                keepalive: (closing || document.hidden) && body.toString().length <= KEEPALIVE_BYTES,
            });
            const data = await response.json().catch(() => ({}));
            if (response.status === 409 && data.error === 'otherTab') {
                stop();
                return null;
            }
            if (response.status === 403) { // blocked, or the games were closed: the page says which
                location.reload();
                return null;
            }
            // A 429 that isn't save.php's own is the hosting's bot protection, which only opening a page gets through. What
            // isn't saved is sent by the page after the reload.
            turnedAway = response.status === 429 && data.error !== 'tooFast';
            if (!response.ok || !data.state) throw new Error(data.error || 'HTTP ' + response.status);

            // The game was updated while this page was open, so its rules may not fit the game it just got. These moves are
            // saved, and the ones done since are sent by the page after the reload.
            if (data.rules && data.rules !== root.dataset.rules) {
                inflight = [];
                if (isPlaying) location.hash = 'play'; // not back to the start screen in the middle of it
                location.reload();
                return null;
            }

            answer = data;
            setClock(data.now, sentAt);
            // Without any moves it's the game this page has already, only as it was at the last move: going back to that would
            // mean playing everything since then once more, which took so long that the picture stood still
            const isNew = claim || extra !== null || data.trades?.length > 0 || inflight.length > 0;
            inflight = [];
            if (isNew) adopt(data.state);
            keepKnown();
            for (const done of data.trades ?? []) toast(tradeText(done));
            saveFailures = 0;
            retryAt = 0;
            needsReload = false;
            if (claim) start();
        } catch {
            pending = inflight.concat(pending); // they go with the next save
            inflight = [];
            needsReload = turnedAway;
            const wait = pauseSaves();
            if (claim) {
                setStatus(needsReload ? 'Couldn\'t load your farm. Reload the page to carry on.' : 'Couldn\'t load your farm. Trying again…', true);
                setTimeout(() => save({ claim: true }), wait);
            }
        } finally {
            isSending = false;
            writeRun();
        }
        // More was done while it was on its way, and nothing else will send it soon enough
        if (!saveFailures && (document.hidden || pending.length >= CONFIG.maxMoves / 2)) save();
        return answer;
    }

    /** Sends what the next save can't have in it too: waits for one that's on its way, and there may be more moves than fit in one. Gives back whether that went well. */
    async function sendRest() {
        for (let n = 0; (isSending || pending.length > CONFIG.maxMoves) && n < 100; n++) {
            save();
            await new Promise((done) => { setTimeout(done, 100); });
        }
        return !isSending && pending.length <= CONFIG.maxMoves;
    }

    /**
     * Saves with something for the server to do right after the moves, at that address with those fields: a trade, or putting the game in a slot. The page
     * carries on from the game it gets back. Gives back the answer, or null when it couldn't be done.
     */
    async function saveWith(url, fields) {
        if (!await sendRest() || !canSave()) return null;
        lastAt = Math.max(clock(), state.time, lastAt + 1); // so what's done from now on comes after it
        return save({ extra: { url, fields: { ...fields, at: lastAt } } });
    }

    /** The game was opened somewhere else. What wasn't saved here never will be, since that page has the game now. */
    function stop() {
        isPlaying = false;
        isAtStart = false;
        pending = [];
        inflight = [];
        playMusic();
        quietFarm();
        setStatus('Stopped: playing somewhere else.', true);
        otherTab.showModal();
    }

    // ----- Trading with other players. farmTrade.js has what's on the page for it, and asks with these events (they're explained there).
    // The rules are only on the server (assets/php/games/farm/trade.php), as a trade is between two saved games: it's sent with the moves that aren't saved
    // yet, and the page carries on from the game it gets back.

    /** What can be traded, as hbHubFarmTradeWorth(), hbHubFarmTradeHas() and hbHubFarmCanTradeFor() in trade.php say it. */
    function tradeItems() {
        const all = (list, ones, about) => Object.entries(ones).map(([id, one]) => ({
            item: `${list}.${id}`, list, name: one.name, many: list === 'silo' || list === 'goods' ? manyName(id, 2) : one.name, icon: id, worth: one.sells, has: state[list][id] ?? 0, ...about(id, one),
        }));
        return [
            ...all('silo', CROPS, (id) => ({ has: Math.max(0, (state.silo[id] ?? 0) - R.poor(state, id) - R.tasty(state, id)), canGet: R.isUnlocked(state, id) })),
            ...all('goods', GOODS, (id) => ({ canGet: R.canMake(state, id) })),
            ...all('loose', CONFIG.loose, () => ({ canGet: state.vines.plant !== null })),
            ...all('seeds', CROPS, (id, { name, seed }) => ({ name: `${name} Seeds`, many: `${name} Seeds`, worth: seed, canGet: R.isUnlocked(state, id) })),
            ...all('fertilisers', FERTILISERS, (id, { price }) => ({ worth: price, canGet: R.isOnSale(state, id) })),
        ].filter(({ worth }) => worth > 0);
    }

    /** What to tell the player about an offer of theirs that's over (hbHubFarmTradesDone()). */
    function tradeText({ by, gives, wants, coins }) {
        const names = new Map(tradeItems().map(({ item, name }) => [item, name.toLowerCase()]));
        const many = (item, count) => { // the seeds are in the plural already, and a fertilizer has none
            const [list, id] = item.split('.');
            return ['silo', 'goods', 'loose'].includes(list) && names.has(item) ? counted(id, count) : `${number(count)} ${names.get(item) ?? item}`;
        };
        const [items, extra] = by === null ? [gives, -coins] : [wants, coins];
        const got = LIST.format([...Object.entries(items).map(([item, count]) => many(item, count)), ...(extra > 0 ? [plural(extra, 'coin')] : [])]);
        if (by === null) return `Nobody took your offer, so you got ${got} back.`;
        return `${by} took your offer. You got ${got}.`;
    }

    document.addEventListener('farm:stock', ({ detail }) => {
        if (!isPlaying) return;
        detail.stock = {
            coins: state.coins,
            truck: R.has(state, 'truck') ? null : {
                why: `You need a Truck to trade with other players. ${isShown('progress') ? howToOpen('truck') : 'You can get one later'}.`,
                canOpen: isShown('progress'),
                label: R.isFree(state) ? 'Open the Shop' : 'Open Progress',
            },
            items: tradeItems(),
            room: {
                silo: Math.max(0, R.siloCap(state) - R.siloCount(state)),
                pantry: Math.max(0, R.pantryCap(state) - R.goodsCount(state)),
                barn: R.barnRoom(state),
            },
        };
    });
    document.addEventListener('farm:trade', async ({ detail: { fields, then } }) => then(await saveWith(TRADE_URL, fields)));
    document.addEventListener('farm:truck', () => {
        if (isPlaying) openProgress('truck');
    });
    document.addEventListener('farm:settle', () => save({ evenEmpty: true }));
    document.addEventListener('farm:toast', ({ detail }) => toast(detail));

    setInterval(() => {
        if (!canSave()) return;
        writeRun();
        if (document.hidden) R.advance(state, clock()); // no frames in the background, so this is what keeps the game going, and there's nothing to catch up with after
        if (!document.hidden && (saveFailures || Date.now() - lastSentAt >= CONFIG.saveSeconds * 1000)) save();
    }, 1000);
    document.addEventListener('visibilitychange', () => save({ evenEmpty: isPlaying && !document.hidden }));
    addEventListener('pagehide', () => {
        if (isPlaying) keepKnown(); // not on the way to another farm
        save({ closing: true });
    });

    // ----- Running

    const BACK_MS = 1000; // no frame for longer than this: the page was in the background
    let framed = 0;
    let frameDue = 0; // when the next one may be drawn, with a frame rate chosen in the settings
    const frames = { since: 0, count: 0 }; // for the frame rate on the screen
    const GIVE_WAY_MS = 130; // the menu's plank does nearly all of its way in this
    const GIVE_WAY_MOST_MS = 150; // the farm never stands still for longer than this
    const SLOW_MS = 5; // a farm that takes this much longer a frame than it should is slow
    const pace = { last: 0, drawn: false, ms: 0 }; // how long a frame with the farm takes, about
    let rendered = 0;
    let painted = 0;
    let title = null; // the farm behind the start screen, or null while it isn't there

    /** Tells the scene how big the picture is, and which part of it has no buttons over it. */
    function sizePicture() {
        const whole = canvas.getBoundingClientRect();
        const { left, top, width, height } = find('clear').getBoundingClientRect();
        for (const one of new Set([scene, sceneShown()])) one.resize({ left: left - whole.left, top: top - whole.top, width, height });
        isDirty = true;
    }

    let pestSeen = { pecked: 0, dug: 0, tile: -1, crop: null }; // the crow or the mole as the last frame saw it, to tell when it took something

    /** Says so when a crow ate a crop or a mole dug one up since the last frame, which can be in any R.advance(), and remembers where it is now. */
    function watchPests() {
        if (state.pecked > pestSeen.pecked && pestSeen.crop !== null) pecked(pestSeen.tile, pestSeen.crop);
        else if (state.dugUp > pestSeen.dug && pestSeen.crop !== null) dugUp(pestSeen.tile, pestSeen.crop);
        const tile = (state.crow ?? state.mole)?.tile ?? -1;
        pestSeen = { pecked: state.pecked, dug: state.dugUp, tile, crop: tile === -1 ? null : state.tiles[tile].crop };
    }

    /** Counts a frame, and writes how many there are a second, twice a second. */
    function countFrame(time) {
        frames.count++;
        const passed = time - frames.since;
        if (passed < 500) return;
        if (settings.fps) put('fps', `${Math.round(frames.count * 1000 / passed)} FPS`);
        Object.assign(frames, { since: time, count: 0 });
    }

    /** The other android's farm. It has a clock of its own, so it doesn't need the server's time. */
    function drawTitle(time) {
        const passed = time - framed;
        framed = time;
        if (state) R.advance(state, clock()); // theirs goes on meanwhile
        if (passed > BACK_MS) title.resume();
        const still = isStill();
        if (!still || isDirty || time - painted > STILL_MS) {
            const since = Math.min(time - painted, BACK_MS);
            painted = time;
            isDirty = false;
            title.draw(since, { still, bars: false, ratio: sharpness(), plain: isPlain() });
        }
        if (time - rendered > RENDER_MS) {
            rendered = time;
            if (state) renderSaving();
            playMusic();
        }
    }

    /** Looks at the whole farm that's shown again when the picture gets another size. */
    function watchSize() {
        let fitted = canvas.clientWidth;
        const resized = new ResizeObserver(() => {
            sizePicture();
            if (canvas.clientWidth === fitted) return;
            fitted = canvas.clientWidth;
            title?.scene.fit(title.farm);
            if (!state) return;
            scene.fit(state, false, isMarking());
            visit?.scene.fit(visit.farm);
            renderView();
        });
        for (const part of [canvas, find('clear')]) resized.observe(part);
    }

    /**
     * Whether the farm isn't drawn in this frame, so the menu's plank gets to its word smoothly: a big farm can take all the graphics card can do. Only one that's
     * slow gives way, and only for a moment. What moves on it goes by the time, so it's where it should be in the next picture.
     */
    function givesWay(time) {
        if (pace.drawn && time - pace.last < BACK_MS) pace.ms += (time - pace.last - pace.ms) * 0.1;
        const should = settings.frames === 'highest' ? 1000 / 60 : 1000 / Number(settings.frames);
        const isGivingWay = menu.open && glide !== null && time - glide.start < GIVE_WAY_MS && time - framed < GIVE_WAY_MOST_MS && pace.ms > should + SLOW_MS;
        Object.assign(pace, { last: time, drawn: !isGivingWay });
        return isGivingWay;
    }

    function frame(time) {
        if (!isPlaying && !isAtStart) return;
        if (settings.frames !== 'highest') { // no more of them a second than that, also when the screen's own number doesn't fit in it
            if (time < frameDue - 1) {
                requestAnimationFrame(frame);
                return;
            }
            frameDue = Math.max(frameDue + 1000 / Number(settings.frames), time);
        }
        if (givesWay(time)) {
            requestAnimationFrame(frame);
            return;
        }
        countFrame(time);
        if (title) {
            drawTitle(time);
            requestAnimationFrame(frame);
            return;
        }
        const now = clock();
        R.advance(state, now);
        if (time - framed > BACK_MS) { // everything is shown as it is now, and doesn't move there from where it was
            scene.resume(state, now);
            visit?.scene.resume(visit.farm, now);
            Object.assign(counting, { coins: null, shown: null });
            sounds.hush();
        }
        framed = time;
        if (isPlaying) { // on the start screen nobody is told anything yet
            watchPests();
            watchSickness();
            tellSickness();
            watchFailures();
            watchLab();
            watchMachines();
            watchPurges();
            watchVines();
            watchTalk(time);
            watchNotes();
            watchPower();
            listen(time);
        }
        const still = isStill();
        countCoins(time, still);
        if (visit?.scene.isMoving()) isDirty = true;
        if (scene.isMoving()) {
            isDirty = true;
            // Holding down and walking goes on to the tiles that come under the finger or close enough
            for (const finger of fingers.values()) if (finger.does) dragFrom(finger.x, finger.y, finger);
            // and the keys move the farm under a drag that's drawing the plan, so its area grows with it
            const planFinger = planDrag && fingers.get(planDrag.id);
            if (planFinger) {
                const to = scene.nearestTile(state, planFinger.x, planFinger.y);
                if (to !== planDrag.to) {
                    planDrag.to = to;
                    renderNote();
                }
            }
        }
        if (gripTile !== null) gripStep();
        if (!still || isDirty || time - painted > STILL_MS) {
            painted = time;
            isDirty = false;
            const isCovered = document.querySelector('dialog[open]') !== null;
            const hover = mouse && !visit ? scene.tileAt(state, ...mouse) : -1;
            canvas.classList.toggle('is-on-tile', hover !== -1); // the pointing hand, only while the mouse marks a tile (farm.css)
            const tile = hover === -1 && isByKeys ? keyTile() : hover;
            canvas.classList.toggle('is-dragged', [...fingers.values()].some((finger) => finger.moved && !finger.does && !finger.stays));
            canvas.classList.toggle('is-on-building', Boolean(mouse) && !visit && hover === -1 && !isMarking() && clickableAt(...mouse) !== null);
            const plan = isPlanning ? { area: planArea(), what: layer, value: brushValue(planDrag?.isErasing) } : null;
            const looks = { still, bars: settings.bars, ratio: sharpness(), plain: isPlain() };
            if (visit) visit.draw(state, now, { ...looks, area: visit.pick === 'avoid' ? [] : visit.tilesOf(Number(visit.pick)), covered: isCovered, talks: time < visit.talksUntil });
            else scene.draw(state, now, { hover: tile, area: areaOf(tile), square: squareAt(tile), house: ghostAt(tile), point: step.tile ?? -1, tool, fed: fertiliser, ...looks, plan, draft: isDrafting, covered: isCovered, talks: talk !== null && !talkBox.hidden });
        }
        if (time - rendered > RENDER_MS) {
            rendered = time;
            if (isPlaying) render();
            playMusic();
        }
        requestAnimationFrame(frame);
    }

    /** The first save's answer is here: the farm is played, unless the start screen is still there (then play() comes later, or now when they've pressed something already). */
    function start() {
        for (const key of leftKeys) localStorage.removeItem(key); // only there when storage works
        if (hasOwner() && !state.told.length && !state.sown) { // a new game, or one that was reset: the lessons start over, and so do the tips. Free play has no lessons, so there it's only the tips they haven't had yet
            settings.seen = [];
            saveSettings();
        }
        scene.stand(state);
        const had = ownStickers();
        stickersHad = new Set(had);
        // The first time with a book in this browser, only what comes from now on is new. Later, a game that was reset has lost some
        settings.stickers = settings.stickers ? settings.stickers.filter((sticker) => had.includes(sticker)) : had;
        saveSettings();
        welcomeBack();
        pestSeen = { pecked: state.pecked, dug: state.dugUp, tile: -1, crop: null }; // one that ate while the page was closed isn't news
        failsSeen = { count: R.sumOf(state.failures), at: state.time, text: '' }; // nor is a modified crop that failed: welcomeBack() counts them
        if (!isAtStart) play();
        else render();
        sizePicture(); // after the first render(), as the buttons it shows take room from the farm
        scene.fit(state);
        if (!isAtStart) {
            watchSize();
            keepKnown();
            requestAnimationFrame(frame);
            return;
        }
        const what = wanted;
        wanted = null;
        setStatus('');
        renderMenu();
        renderSlots();
        if (document.activeElement === document.body || document.activeElement === menu || document.activeElement.closest('[hidden]')) firstWord().focus({ preventScroll: true }); // the first one can be another now
        what?.();
        readSlots(); // so they're known the next time, and up to date when Load is pressed
    }

    /** For someone who was away for a while: how long, what the drones, the machines and the Auto Trader did meanwhile, what the farms paid, whether the power ran out, whether the contract was done or ran out, and what's waiting. */
    function welcomeBack() {
        const now = clock();
        const away = now - state.lastAction;
        const before = { ...state.droneDone };
        const traded = { ...state.traded };
        const madeBefore = { ...state.made };
        const { done, missed } = state.contracted;
        const failedBefore = R.sumOf(state.failures);
        const ranOutBefore = state.power.ranOut;
        const { contract } = state;
        const paidBefore = state.owned.reduce((sum, one) => sum + one.got, 0);
        watchSickness(); // before one that came while they were away
        R.advance(state, now); // the drones' and the Auto Trader's work until now, which the server doesn't do until a move comes
        if (state.harvests === 0 || away < AWAY_MS) return;
        const did = [['h', 'harvested'], ['t', 'tilled'], ['p', 'planted'], ['x', 'weeded'], ['f', 'fertilized'], ['w', 'watered'], ['k', 'used Purge Powder'], ['v', 'cut vines']]
            .filter(([job]) => state.droneDone[job] > before[job]).map(([job, verb]) => `${verb} ${plural(state.droneDone[job] - before[job], 'time')}`);
        const drones = did.length ? ` Your drones ${LIST.format(did)}.` : '';
        const made = WARES.filter((id) => (state.made[id] ?? 0) > (madeBefore[id] ?? 0)).map((id) => counted(id, state.made[id] - (madeBefore[id] ?? 0)));
        const stopped = MACHINES.filter((id) => state.machines[id].waits).map((id) => SHOP[id].name);
        const goods = `${made.length ? ` Your machines made ${LIST.format(made)}.` : ''}${stopped.length ? ` The pantry is full, so the ${LIST.format(stopped)} ${stopped.length === 1 ? 'waits' : 'wait'}.` : ''}`;
        const [sold, soldGoods, got, spent] = ['sold', 'goods', 'got', 'spent'].map((key) => state.traded[key] - traded[key]);
        const deals = [sold || soldGoods ? `sold ${LIST.format([sold ? plural(sold, 'crop') : '', soldGoods ? `${number(soldGoods)} goods` : ''].filter(Boolean))} for ${plural(got, 'coin')}` : '', spent ? `spent ${plural(spent, 'coin')} on seeds and fertilizer` : ''].filter(Boolean);
        const trader = deals.length ? ` Your Auto Trader ${LIST.format(deals)}.` : '';
        const paid = state.owned.reduce((sum, one) => sum + one.got, 0) - paidBefore;
        const farms = paid ? ` Your farms paid you ${plural(paid, 'coin')}.` : '';
        const failed = R.sumOf(state.failures) - failedBefore;
        const failures = failed ? ` ${plural(failed, 'modified crop')} failed.` : '';
        const power = backToPower(ranOutBefore);
        let contracts = state.contracted.missed > missed ? ` Your contract ran out, and what you got upfront was paid back.${ranOut(contract?.factory)}` : '';
        if (state.contracted.done > done) contracts = ` ${doneText(contract)}`;
        const ripe = state.tiles.filter((tile, i) => tile && R.isReady(state, i, now)).length;
        const growing = state.tiles.filter((tile) => tile && tile.crop !== null && !R.isDead(tile)).length - ripe;
        const sick = state.tiles.filter((tile) => tile?.sick).length;
        let waiting = 'Your soil is ready for something new.';
        if (ripe) waiting = `${plural(ripe, 'crop')} got ripe while you were away.`;
        else if (growing) waiting = `${plural(growing, 'crop')} ${growing === 1 ? 'is' : 'are'} still growing.`;
        const wilted = state.tiles.filter((tile) => tile && R.isDead(tile)).length - sick;
        if (wilted) waiting += ` ${plural(wilted, 'crop')} wilted: dig ${wilted === 1 ? 'it' : 'them'} up to use the soil again.`;
        const toDig = sickToDig().length;
        if (toDig && warnsOfSick()) waiting += ` ${plural(toDig, 'tile')} ${toDig === 1 ? 'is' : 'are'} sick: dig ${toDig === 1 ? 'it' : 'them'} up before it spreads.`;
        if (state.vines.on.length) waiting += ` The vines stood still, and cover ${coveredNow()}% of your farm.`;
        toast(`Welcome back after ${duration(Math.floor(away / 60000) * 60000)}!${drones}${goods}${trader}${farms}${contracts}${failures}${power} ${waiting} ${CROPS[R.hotCrop(now, state)].name} sells for twice as much today.`);
    }

    if (isAtStart) {
        title = hbHubFarmTitle(canvas, CONFIG);
        openMenu();
        sizePicture();
        title.scene.fit(title.farm);
        watchSize();
        requestAnimationFrame(frame);
    }
    else {
        root.classList.remove('is-at-start');
        history.replaceState(null, '', location.pathname + location.search); // so loading the page again later starts at the start screen
    }

    const [leftKeys, left] = readRuns();
    pending = left;
    save({ claim: true });
})();
