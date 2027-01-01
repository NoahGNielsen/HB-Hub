// Growth out of hand's rules (games/growth-out-of-hand/): everything that decides what happens in the game, and nothing about the page, so the
// tests in tools/farm/ load this file as it is. farm.js plays by it, farmScene.js only draws what it says.
//
// window.hbHubFarmRules(CONFIG) takes the numbers from hbHubFarmConfig() in assets/php/games/farm/farm.php and gives back
// the functions at the bottom. The game is one plain object, s, made by newState():
// - mode: 'story' or 'free' (see "Free play"). It never changes
// - time: the last moment it has been played up to. All times are Unix ms
// - coins: to spend. earned: in all. rest: hundredths of a coin the combo still owes
// - income: {n, now, before}, what the farm earned lately, which golden crops pay by (see incomeNow())
// - chapter: the number of the one the player is in, from 1. chapterSeen: the last one the player has been told about, which is one
//   less when a new chapter was added after they had finished all the others (the move "seen"). since: what they had done of the chapter's tasks
//   when it began, {what it counts, like "picked.carrot" or "drones": how many}, only the ones that weren't 0 (see chapterCount()). told: the ids of what the owner has said (CONFIG.story).
//   shown: what a new player has been shown so far of the tools, the pests and the rest that isn't there from the start (see "What a new player is shown"). opened: {id: the playing time it was unlocked at}, for what the
//   tree has besides upgrades. picked: {crop: how many have been harvested} (see "Progress")
// - bought: {shop id: how many}, without the sprinklers and scarecrows thrown out. seeds: {crop or strain: how many are left to plant}.
//   fertilisers: {fertilizer: how many are left to use}. silo: {crop: how many}. tasty: {crop: how many of those are tasty}.
//   poor: {crop: how many of them are low quality} (see "Sickness")
//   The seeds, the fertilizer and the sprinklers and scarecrows not put down are kept in the barn (see "The barn")
// - tiles: one for each number up to the stride squared, null for the ones that aren't part of the patch yet:
//   {tilled, sprinkler, giantSprinkler, scarecrow, panel, turbine, wetUntil, crop, grown, at, left, fed, replant, refeed, planCrop, planFed, avoid, weeds, weedsAt, sick, dying, residue, dna, spreads, late}. crop is an id or null, left how many
//   times it can still grow back, grown how far it was at the time at (see "Growing"), fed the fertilizer on it or null,
//   replant the seed (a crop's or a strain's id) the player last planted there, which the drones plant again, or null, refeed the same for the
//   fertilizer the player last put there, planCrop and planFed the crop and the fertilizer the plan has for it, or null, avoid
//   the kinds of drones that don't work there, [] for none (see "The drone plan"), and weeds and weedsAt whether
//   and when weeds come up around the crop (see "Weeds"), sick whether it's sick and dying until when Purge
//   Powder is killing what's there, or 0, residue whether there's powder left in the soil for the next crop (see "Sickness"), and dna what the DNA
//   Lab did to the crop on it, or null for a plain one: {genes, fails, failsAt, failed, titan}, and regrown once Wild Roots has brought it back (see "The DNA Lab"). giantSprinkler is 0,
//   or which of the giant sprinkler's four tiles it is (see under()), and turbine the same for a wind turbine. spreads: how many times the Vine Berry on it can still spread, and late how many turns it has waited ripe
// - combo: {count, until}. golden: {tile, kind, until} or null. goldenAt: when the next one is due. goldens and
//   harvests: how many so far, which the luck is worked out from. caught: how many golden crops were caught. titans: how
//   many giants of Giant Growth were harvested. sown: how
//   many crops have started growing, which the weeds' luck is worked out from
// - growthUntil, priceUntil: the golden crops' two boosts
// - crow: {tile, until} or null. crowAt: when the next one is due. crows: how many have come, which their luck is worked
//   out from. shooed, scared and pecked: how many the player shooed away, how many a drone scared off and how many ate a
//   crop (see "Crows")
// - skin and skins: how the android is painted (an id in CONFIG.androidSkins, or null for its own colour), and the ones that have been bought
// - off: what the android has taken off or turned off, of CONFIG.androidWear. hat and hats: the hat it has on (an id in CONFIG.androidHats,
//   or null for its straw hat), and the ones that have been bought
// - stickers: {"<crop>.<sticker>": true} for the ones in the Collection Book that can't be counted from the rest of the save, and
//   "night.moonmelon". nightCaught: how many of the caught golden crops were at night (see "The Collection Book")
// - mole: {tile, until} or null, as a crow, which it takes turns with: crowAt is also when the next mole is due. moles, chased
//   and dugUp: how many have come, how many the player chased away and how many dug up a crop (see "Moles")
// - sickAt: when the sickness spreads next, or 0 while nothing is sick. sickRolls: how many times luck has decided whether
//   something gets sick, which the next time is worked out from. sickened: how many tiles have got sick (see "Sickness")
// - researched: {gene: how many of its levels the player has researched in the DNA Lab}, without the ones with none. The one
//   being researched is in it too, so ask researched(). researching: {gene, doneAt} of the last level that was started, which
//   may be done, or null before the first
// - strains: the seeds the player made in the DNA Lab, [{id, crop, genes, madeAt}], where madeAt is when it's done
//   being made. strainsMade: how many there have been, also the thrown out ones, which the next one's id is made from.
//   failsAt: when a modified crop fails next (or a bit before that, when it's been harvested since), or 0 for none.
//   failures: {kind: how many have} (see "The DNA Lab")
// - weatherAt: when the weather is looked at next, sunUntil: until when the sun makes the crops grow faster (see "Weather")
// - farms: the crop each of the other farms sells. factories: the crops each factory makes something with now, the one it
//   has used the longest first. stores: what each factory has of each crop it uses, {crop: [stock, waited, raise, drift, part]}:
//   how full its storage is, how much it wants on top since it has waited, what it pays over its own price to outbid the
//   others, how much more or less (under 0) it wants just now, and what the player's last crop left over (see deliverOne()).
//   pricesBefore: {crop: the best price right before the last round}. prices: {crop: the same for each of the last
//   CONFIG.pricesKept rounds, the oldest first}, for the graph in the Market popup. rounds: how many the market has had. roundAt: when
//   the next one is (see "The market")
// - drones: the ones the player has, in the order they were bought: {kind, next, tile, goal, there, job, done, charge, plug,
//   chargeFrom, chargedAt, no, paid, since, skin, did, upgrades}.
//   next: when it's done with the job it's on or looks for work again, tile: where it is, goal and there: the tile it's
//   flying to or working on and when it gets there, or -1 and 0 (goal is -1 with nothing to do), job and done: what it did last ("h", "t", "p", "x", "f" or "w")
//   and when, or null and 0. charge: how many jobs its battery has left. plug: the charger it's at or in line for (0 the
//   barn's, 1, 2... the charging stations, CONFIG.backpackPlug the android's Battery Backpack), or -1 when it's out working, and chargeFrom and chargedAt: when it starts
//   charging there and when its battery is full. no: its own number, which its moves say, as it keeps that when others are
//   sold. paid and since: what it cost with its upgrades, and the playing time it was bought at. skin: how it's painted, or
//   null for its own colour. did: {job: how many it has done}. upgrades: {upgrade: its level} (see "One drone").
//   dronesMade: how many have been bought, also the sold ones. droneDone: {job: how many times the drones have done it}. chargers: the
//   charging stations bought, in the order they were (see "Drones")
// - goods: {good: how many are in the pantry}. made: {good: how many have been made in all}. goodsWant: {good: how much the
//   shops want of it, in thousandths}. goodsSold: {count, got}: how many have been sold and the coins for them. machines: {machine:
//   {queue, from, doneAt, waits}}, all of them, also the ones the player hasn't got. queue: its batches, the one it's making first, each {no,
//   id, poor, tasty}: its own number, the good, and how many of each thing that went in were low quality and tasty, in the
//   order of its needs. from and doneAt: when it started on the first one and when that's done, or 0 and 0. waits: whether
//   that one is done but there's no room for it. batches: how many have been put in a queue, which the next one's number is
//   made from (see "Goods"). reserve: {crop or good: how many the Auto Trader and Sell all leave}. sellGoodsAt: as sellAt, for the goods
// - loose: {fibre}, what has a counter of its own and takes up no room (CONFIG.loose). fibre is what's left of the vines that were cut
// - vines: the plant that got out in chapter 9 (see "The vines"): {plant, wave, next, on, back, luck, cut, pulled, won, notes}.
//   plant: what it was: {id (the player's strain, or null for the fallback), crop, genes}, or null until it starts. wave: which
//   wave of roots has come, one more than CONFIG.vineWaves has once the heart has. next: when something happens next, or 0
//   before it starts and after it's won. on: the tiles that are covered, in the order they were, so a vine always comes after
//   the one it grows from. back: [{tile, at}], the linked roots that were pulled out and when they come back. luck: how many times luck
//   has decided something. cut and pulled: how many vines and roots are gone. won: when the heart fell, or 0.
//   notes: how many of CONFIG.vineNotes they have found, in that order: one under the last root of each wave, and one in the stump.
//   A covered tile is another one than the tile under it: a new tile with the plan and `vine`, which no other tile has:
//   {kind ("vine", "root" or "heart"), root, from, hits, needs, shut, spray, fence, again, feeds, at, under}. root: the tile of the root it belongs to
//   (its own for a root, the top left one for the heart's four), from: the tile it grows from, or -1, hits and needs: how many
//   it has taken and how many a root or the heart takes, shut: until when that can't be hit, spray: how many more hits it opens again sooner after, fence: how many more of its vines the fence around it holds back, or 0 without one, again: whether that root came back, feeds: whether that vine is the thick stem that feeds an armoured root, at: when it came, under: the tile as it was
// - berryAt: when the Vine Berries have their next turn, or 0 with none that can spread. berries: how many times they have spread (see "The Vine Berry")
// - outbreak: what one of the other farms needs help with now, {farm, jobs: [{id, count, pays, done}], bonus, until: the round of the market it's over at}, or null. outbreakAt: the
//   round the next one comes at, or 0 before the first is on its way. outbreaks: {made, jobs, whole, got}: how many there have been, how many jobs were done, how many times all of
//   them were, and the coins for it (see "Outbreaks")
// - greenhouses: the ones the player has built, in the order they keep their light: {at, on, lit, shape}. at: the first of the tiles
//   it stands over (the leftmost one of its top row), on: whether the player has it switched on, lit: whether it has power, shape: null for a
//   normal one, or else what the player drew (see "Greenhouses")
// - housesMost: the most of them the player had when one was taken down, for the tasks and the stickers (see taskCount())
// - power: {stored, made, gives, at, next, resting, ranOut, panel, turbine} (see "Power"). stored: what's in the batteries and made: what
//   has been made in all, both in kW times ms, as they were at the time at. gives: how many kW the panels and turbines have made since then.
//   next: when something about it changes next, or 0 for not before the player does something. resting: whether the lamps are out as
//   nobody has been there for a while. ranOut: when a greenhouse last went dark as there wasn't enough. panel and
//   turbine: how many of each stand on the farm
// - keep, sellAt, traded: the Auto Trader's (see "The Auto Trader"). offers, offersAt, freshAt, contract, contracted: the
//   contracts to choose from, when the next ones come and can be asked for, the one the player took and what came of them (see "Contracts"). reputation: each
//   factory's, [thousandths of a full one, the playing time it falls from] (see "Reputation")
// - owned: the other farms the player has bought, in the order they were: {farm, paid, got, avoids, field, glass, drones, sellAt, kept}, its number in CONFIG.farms,
//   what it cost (with what has been built there), the coins its commission has paid so far and the crops the player asked it to stay out of (see "Buying farms").
//   How the player has it run: field: the crop on each part of its field, null for what the farmer picks. glass and drones: how many greenhouses and
//   drones it has. sellAt: the percent of the usual price it sells at, or null for any price. kept: [[crop, how much]], what's in its silo (see "Running a bought farm")
// - tapTime: the tap limit. played, lastAction: playing time. milestones: {what: the playing time it was bought at}. loadedAt: when the player last started over or
//   loaded it from a save slot, or 0. Only the server uses it: moves from before that were done on another farm (hbHubFarmSync() in farm.php).
//   slot: the number of the save slot it saves itself in, which is the last one it was saved in or loaded from, or 0 (slots.php). Only the server changes it
//
// A move is a short list, like ["h", 12]: see MOVES. apply(s, move, at) does it at that time, and only changes the game
// when it's allowed. The same rules are in farm.php, function for function, where the server plays the moves again when
// the game is saved: a change here goes there too, and tools/farm/parity.py checks that both end with exactly the same
// game. So everything is a whole number and rounded down at each step. Speed bonuses are added together, never
// multiplied. Moving the time forward in one go or in many small steps has to give the same game.
(() => {
    const DAY_MS = 86400000;
    const SALT_HOT = 1; // what each bit of luck is for, so they don't follow each other
    const SALT_GOLDEN_WAIT = 2;
    const SALT_GOLDEN_TILE = 3;
    const SALT_GOLDEN_KIND = 4;
    const SALT_COUNT = 5;
    const SALT_MARKET_START = 6;
    const SALT_FACTORY = 7;
    const SALT_FACTORY_CROP = 8;
    const SALT_FARM = 9;
    const SALT_FARM_CROP = 10;
    const SALT_DRIFT = 11;
    const SALT_RUSH = 12;
    const SALT_WEEDS = 13;
    const SALT_WEEDY_HARVEST = 14;
    const SALT_CONTRACT = 15;
    const SALT_CONTRACT_KINDS = 16;
    const SALT_CONTRACT_CROP = 17;
    const SALT_CONTRACT_SIZE = 18;
    const SALT_CONTRACT_WAIT = 19;
    const SALT_WEATHER = 20;
    const SALT_WEATHER_STAY = 21;
    const SALT_CROW_WAIT = 22;
    const SALT_CROW_TILE = 23;
    const SALT_BAD_FERTILISER = 25;
    const SALT_SPREAD = 26;
    const SALT_SCARECROW = 24;
    const SALT_SICK_JUMP = 27;
    const SALT_SICK_JUMP_TILE = 28;
    const SALT_FAILS = 29;
    const SALT_FAIL_KIND = 30;
    const SALT_FAIL_WHEN = 31;
    const SALT_RESIST = 32;
    const SALT_YIELD = 33;
    const SALT_STUNTED = 34;
    const SALT_TASTE = 35;
    const SALT_CROW_GENE = 36;
    const SALT_TITAN = 37;
    const SALT_MOLE_TILE = 38;
    const SALT_FOR_GOODS = 39;
    const SALT_GOODS_FACTORY = 40;
    const SALT_GOODS_KINDS = 41;
    const SALT_GOODS_WHICH = 42;
    const SALT_GOODS_BATCHES = 43;
    const SALT_GOODS_BACK = 44;
    const SALT_VINE_GROW = 45;
    const SALT_VINE_RESIST = 46;
    const SALT_VINE_ROOT = 47;
    const SALT_VINE_HEART = 48;
    const SALT_WILD_ROOTS = 49;
    const SALT_VINE_FEEDER = 50;
    const SALT_BERRY = 51;
    const SALT_OUTBREAK = 52;
    const SALT_OUTBREAK_JOBS = 53;
    const SALT_OUTBREAK_ASK = 54;
    const SALT_OUTBREAK_SIZE = 55;
    const SALT_OUTBREAK_WAIT = 56;
    const SURE_WEEDS = -1; // and when they come up whatever the chance is, around a crop that has run wild (HBHUB_FARM_SURE_WEEDS)
    const NO_WEEDS = 100; // a tile's weeds when they're pulled or nothing grows there: more than any roll (HBHUB_FARM_NO_WEEDS)
    const OPEN = 0; // what's over a tile (roofOf()): the sky, a greenhouse without power, or one with
    const GLASS = 1;
    const LAMPS = 2;

    globalThis.hbHubFarmRules = (CONFIG) => {
        const CROPS = CONFIG.crops;
        const CROP_IDS = Object.keys(CROPS);
        const FIRST_CROPS = CROP_IDS.filter((id) => !CROPS[id].stump); // the ones every market has from the start
        const FERTILISERS = CONFIG.fertilisers;
        const WEATHER = CONFIG.weather;
        const GENES = CONFIG.genes;
        const GENE_IDS = Object.keys(GENES);
        const GOODS = CONFIG.goods;
        const GOOD_IDS = Object.keys(GOODS);
        const STRIDE = CONFIG.stride;

        // ----- Luck

        /** A number from 0 up to 1, always the same for the same seed, counter and salt (as hbHubMinerRandom()). */
        function random(seed, counter, salt) {
            let hash = (seed ^ Math.imul(counter >>> 0, 0x9E3779B1) ^ Math.imul(salt, 0x85EBCA77)) >>> 0;
            hash ^= hash >>> 16;
            hash = Math.imul(hash, 0x7FEB352D) >>> 0;
            hash ^= hash >>> 15;
            hash = Math.imul(hash, 0x846CA68B) >>> 0;
            hash ^= hash >>> 16;
            return (hash >>> 0) / 4294967296;
        }

        /** A whole number from 0 up to (not including) below. */
        const roll = (seed, counter, salt, below) => Math.floor(random(seed, counter, salt) * below);

        // ----- The patch

        const newTile = () => ({ tilled: false, sprinkler: false, giantSprinkler: 0, scarecrow: false, panel: false, turbine: 0, wetUntil: 0, crop: null, grown: 0, at: 0, left: 0, fed: null, replant: null, refeed: null, planCrop: null, planFed: null, avoid: [], weeds: NO_WEEDS, weedsAt: 0, sick: false, dying: 0, residue: false, dna: null, spreads: 0, late: 0 });
        const has = (s, id) => s.bought[id] ?? 0;
        const wears = (s, what) => !s.off.includes(what) && (what === 'light' || has(s, what) > 0); // whether the android has that on: one of CONFIG.androidWear
        const size = (s) => CONFIG.sizes[has(s, 'land')]; // [columns, rows]

        // ----- Free play: a new game in it has no chapters, no story and no vines (explained at HBHUB_FARM_MODES in farm.php). What's in the tree is unlocked from the
        // start, and its upgrades are bought in the Shop with the move "unlock", whatever they need in the tree. s.chapter is always past the last one, so what
        // comes with a chapter is there, but the vines never come (startVines()). So nobody finds the Vine Berry, the gene in the heart or fibre,
        // and no farm has an outbreak: all of those wait for the vines. isGone() is what's in the tree for them.

        const isFree = (s) => s.mode === 'free';
        const isGone = (s, id) => isFree(s) && CONFIG.tree[id].chapter === CONFIG.vineChapter;

        /** Gives a new farm in Free play all it has from the start. The server also does it each time one is loaded. */
        function freePlay(s) {
            s.chapterSeen = CONFIG.chapters.length;
            s.chapter = s.chapterSeen + 1;
            s.shown = [...CONFIG.shown];
            for (const [id, { cost: price }] of Object.entries(CONFIG.tree)) if (price !== undefined && !isGone(s, id)) s.opened[id] ??= 0;
            for (const id of CONFIG.freeStart) s.bought[id] ??= 1;
        }

        // ----- What a new player is shown. A new game starts with only the Omni-tool and nothing that goes wrong, and the rest comes one thing
        // at a time as the owner tells about it (the talks in CONFIG.story with `opens`, the move "told"). s.shown has what has come:
        // - can, shovel: those tools. Without them "w" and "d" do nothing. weeder: the Shop sells it, and "x" takes having bought it
        // - weeds: they come up by luck. Before that they only come up as part of the lesson (weedsRoll())
        // - crow, mole, golden, weather: none of those come before it. The weather is as when it's cloudy until then
        // - progress, book, build: only the page asks for those, which hides their buttons
        // Starting the next chapter shows all that the talks of the ones before it would have, so nobody misses anything by being quick.

        const isShown = (s, what) => s.shown.includes(what);

        /** From now on the player has that, and it can happen. */
        function show(s, what) {
            if (isShown(s, what)) return;
            s.shown.push(what);
            if ((what === 'crow' || what === 'mole') && !s.crow && !s.mole) s.crowAt = s.time; // the first one comes right away
            if (what === 'golden') s.goldenAt = s.time; // and so does the first golden crop, as he has just said it's there
            if (what === 'weather') weatherTurn(s);
        }

        /** Until when the rain that's falling now keeps a tile wet, or 0 without any (see "Weather"). */
        const rainWet = (s) => (isShown(s, 'weather') && s.weatherAt > s.time && weatherOf(s.time) === 'rain' ? dryAt(weatherEnd(s.time), CONFIG.waterMs) : 0);

        /** Makes the tiles that are part of the patch now. In the rain they're as wet as the others (see "Weather"). */
        function openTiles(s) {
            const [cols, rows] = size(s);
            const wet = rainWet(s);
            for (let row = 0; row < rows; row++) {
                for (let col = 0; col < cols; col++) s.tiles[row * STRIDE + col] ??= { ...newTile(), wetUntil: wet };
            }
        }

        /** The tile that many columns and rows away from tile i, or -1 when that's outside the patch. */
        function beside(s, i, cols, rows) {
            const col = i % STRIDE + cols;
            const row = Math.floor(i / STRIDE) + rows;
            if (col < 0 || row < 0 || col >= STRIDE || row >= STRIDE) return -1;
            return s.tiles[row * STRIDE + col] ? row * STRIDE + col : -1;
        }

        /** Whether one of the 8 tiles around tile i has a sprinkler, or a giant one reaches it. */
        function sprinkled(s, i) {
            const col = i % STRIDE;
            const row = Math.floor(i / STRIDE);
            const [left, right, bottom] = [Math.max(0, col - 1), Math.min(STRIDE - 1, col + 1), Math.min(STRIDE - 1, row + 1)];
            for (let other = Math.max(0, row - 1); other <= bottom; other++) {
                for (let n = other * STRIDE + left; n <= other * STRIDE + right; n++) {
                    if (n !== i && s.tiles[n]?.sprinkler) return true;
                }
            }
            return giantSprinkled(s, i);
        }

        /**
         * Whether a giant sprinkler reaches tile i: it waters the 8x8 tiles with itself in the middle, but not the four in the
         * corners. As it's 2x2, looking at every second tile finds each one that's close enough once. The tiles furthest out to
         * a corner only find one that has tile i in its own corner when it's the part of it closest to tile i.
         */
        function giantSprinkled(s, i) {
            if (!has(s, 'giantSprinkler')) return false;
            const isCut = s.vines.on.length > 0; // then one of them can have a vine on some of its tiles, and doesn't work
            const col = i % STRIDE;
            const row = Math.floor(i / STRIDE);
            for (const rows of [-3, -1, 1, 3]) {
                for (const cols of [-3, -1, 1, 3]) {
                    if (col + cols < 0 || col + cols >= STRIDE) continue;
                    const part = s.tiles[(row + rows) * STRIDE + col + cols]?.giantSprinkler;
                    if (!part) continue;
                    const closest = (rows < 0 ? 3 : 1) + (cols < 0 ? 1 : 0);
                    if ((rows * cols % 9 !== 0 || part !== closest) && !(isCut && isTangled(s, (row + rows) * STRIDE + col + cols))) return true;
                }
            }
            return false;
        }

        /** Whether vines are on some of the tiles of the giant sprinkler on tile i (see "The vines"). */
        const isTangled = (s, i) => under(s, cornerOf(s, i), 'giantSprinkler').some((n) => s.tiles[n].vine);

        /** What the fertilizer on that tile does of that kind (speed, wet, more...): 0 without one, or when it does something else. */
        const fed = (tile, does) => (tile.fed === null ? 0 : Number(FERTILISERS[tile.fed][does] ?? 0));

        const isWet = (s, i, at) => s.tiles[i].wetUntil > at || fed(s.tiles[i], 'wet') > 0 || roofOf(s, i) === LAMPS || sprinkled(s, i);

        // What's bought in the shop and put down on a tile (CONFIG.placed): the sprinklers, the scarecrow, the solar panels
        // and the wind turbines. Each has its id on the tile it stands on, and nothing else can be done there until the shovel takes it back. The
        // ones in CONFIG.wide, a giant sprinkler and a wind turbine, stand on 2x2 tiles, which have a number each instead: 1 and 2, and
        // 3 and 4 in the row under them. A vine is in the way too

        const isTaken = (tile) => tile.sprinkler || tile.scarecrow || tile.giantSprinkler > 0 || tile.panel || tile.turbine > 0 || tile.vine !== undefined;

        /** How many of that thing to put down (id, one of CONFIG.placed) have been bought but not put down. The ones under the vines are. */
        const spare = (s, id) => has(s, id) - s.tiles.filter((tile) => Number(tile?.[id]) === 1).length // true, or a wide one's first tile
            - s.vines.on.filter((i) => Number(s.tiles[i].vine.under[id]) === 1).length;

        /** The tiles it stands on with tile i as its top left one: just that one, or the four of a wide one. -1 for one outside the patch. */
        const under = (s, i, id) => (CONFIG.wide.includes(id) ? [[0, 0], [1, 0], [0, 1], [1, 1]] : [[0, 0]]).map(([cols, rows]) => beside(s, i, cols, rows));

        /** Whether there's nothing in the way for it there. */
        const hasRoom = (s, i, id) => under(s, i, id).every((n) => n !== -1 && !isTaken(s.tiles[n]) && s.tiles[n].crop === null);

        /** The top left tile of the giant sprinkler or the wind turbine on tile i, or tile i itself without one. */
        function cornerOf(s, i) {
            const part = Math.max(0, s.tiles[i].giantSprinkler - 1, s.tiles[i].turbine - 1);
            return i - part % 2 - Math.floor(part / 2) * STRIDE;
        }

        // ----- Growing. A crop grows by 1 each ms, by 1 more while it's wet, by GROWTH_EXTRA more during a growth boost, by
        // sunSpeed more in the sun (see "Weather") and by what a fertilizer for it gives, and is ripe at twice its growing time (so in that time when it's wet). With Purge Powder left in the soil it needs residueSlow thousandths more. A tile only keeps how far it was
        // at one moment, and the rest is worked out from there, so anything that changes the speed settles it first. In a greenhouse
        // with power it's always wet and always in the sun, and in one without the sun does nothing (see "Greenhouses").

        const GROWTH_EXTRA = (CONFIG.goldenGrowth - 1) * 2;
        const needs = (tile) => {
            const crop = CROPS[tile.crop];
            let time = crop.regrow && tile.left < crop.times ? crop.regrow : crop.grow;
            if (tile.dna?.regrown && !crop.regrow) time = Math.floor(time * CONFIG.wildRootsGrow / 1000); // Wild Roots brought it back
            const needed = Math.floor(2 * time * (100 - gene(tile, 'speed')) / 100);
            return tile.residue ? Math.floor(needed * (1000 + CONFIG.residueSlow) / 1000) : needed;
        };
        const wetEnd = (s, i) => (CROPS[s.tiles[i].crop].noWater || fed(s.tiles[i], 'wet') || roofOf(s, i) === LAMPS || sprinkled(s, i) ? Infinity : s.tiles[i].wetUntil + gene(s.tiles[i], 'weather'));

        // ----- The DNA Lab ('lab' in the shop; the numbers are explained at HBHUB_FARM_GENES in farm.php). There the player
        // makes strains of a crop (the move "lab"): s.strains, each {id, crop, genes, madeAt}, where genes is {gene: its level}. Each
        // level uses up some of the genePoints there are for one strain. A strain has seeds of its own, which are bought,
        // kept, planted, planned and traded by its id as a crop's are by the crop's (seedOf() knows both), and cost more
        // the more points it has (strainPrice()). What's harvested is the plain crop.
        // Making one costs coins and takes time, more of both the more points it has (makeCost(), makeMs()), and there's only
        // one in the lab at a time (inLab()). Until madeAt its seeds can't be bought, by the player or the Auto Trader, but
        // nothing happens at that moment, so advance() doesn't stop there.
        //
        // The crop that grows from one has its genes on the tile (tile.dna), so it stays as it is when its strain is thrown
        // out. What a gene does is where that's worked out: look for gene(). Most genes also make the strain more unstable:
        // strainRisk() is the chance in percent that a seed of it fails. That's drawn when it's planted (sow()), with how and
        // when, and advance() lets it happen at tile.dna.failsAt (failBy()), unless the crop is ripe by then or gone. The
        // kinds (CONFIG.failKinds), which stay on the tile as dna.failed:
        // - wilted: it's dead. It can't be harvested and has to be dug up, or tilled by a Tiller Drone, but it doesn't
        //   spread, and the drones plant there again after that.
        // - stunted: it grows on, but gives stuntedHarvest thousandths of the harvest, also when it grows back.
        // - wild: weeds come up around it and the crops on the 8 tiles around it, at once and whatever their luck was.
        // - sick: the tile gets sick, and that spreads (see "Sickness"). One that resists it wilts instead.
        //
        // A seed that doesn't fail can grow into a giant with Giant Growth, which is drawn when it's planted too: tile.dna.titan
        // ("giant" is the pumpkins' 3x3, see "Giant pumpkins", and has nothing to do with it). It stands on its one tile and
        // gives titanHarvest percent of a plain harvest, and Big Harvest's percent is added to that. In a giant pumpkin
        // it gives that instead of what the others give extra, not both. It's too big for a crow (isSafe()), and one that
        // grows back is only a giant the first time (setCrop()).

        /** What the genes of the crop on that tile give of that kind: its level times what each gives, 0 for a plain crop. */
        const gene = (tile, id) => (tile.dna?.genes[id] ?? 0) * GENES[id].gives;

        /** Whether what's on that tile is dead: it's sick, or it has wilted. It doesn't grow and can't be harvested. */
        const isDead = (tile) => tile.sick || isWilted(tile);

        /** Whether what's on that tile is a crop that has wilted, and isn't sick: it failed, or Purge Powder killed it, also while it's still dying of that (isDying()). */
        const isWilted = (tile) => !tile.sick && tile.crop !== null && (tile.dying > 0 || tile.dna?.failed === 'wilted');

        /** Whether Purge Powder is still working on that tile at that time (see "Sickness"), with a crop on it or not. */
        const isDying = (tile, at) => tile.dying > at;

        // A level of a gene has to be researched (the move "research") before a strain can have it, one level after the other.
        // Each costs coins, crops from the silo and, for most genes, a fertilizer from the barn (research in CONFIG.genes).
        // Then it takes a while (researchMs()), one level in the lab at a time (inResearch()), beside the strain it's making. It's in
        // s.researched from the start, but doesn't count until doneAt. As with a strain, advance() doesn't stop there.

        /** What the DNA Lab is researching now, {gene, doneAt}, or null. */
        const inResearch = (s) => (s.researching && s.researching.doneAt > s.time ? s.researching : null);

        /** How many levels of that gene the player has researched, which is the highest a new strain can have. Not the one being researched. */
        const researched = (s, id) => (s.researched[id] ?? 0) - (inResearch(s)?.gene === id ? 1 : 0);

        /** How many levels the player has researched of all the genes. */
        const researchedLevels = (s) => sumOf(s.researched) - (inResearch(s) ? 1 : 0);

        /** What its next level costs to research: {coins, crops, fertilisers (left out when it takes none)}, or null when there are no more. */
        const researchCost = (s, id) => GENES[id].research[researched(s, id)] ?? null;

        /** How long its next level takes to research, or the one being researched, in ms. */
        const researchMs = (s, id) => CONFIG.researchMs[researched(s, id)];

        /** How many points those genes use. */
        const genePoints = (genes) => GENE_IDS.reduce((sum, id) => sum + (genes[id] ?? 0) * GENES[id].points, 0);

        /** The chance in percent that a seed with those genes fails. */
        const strainRisk = (genes) => Math.max(CONFIG.riskLeast, GENE_IDS.reduce((sum, id) => sum + (genes[id] ?? 0) * GENES[id].risk, CONFIG.riskBase));

        /** What one seed of that crop with those genes costs: more for each point than for the one before, more for a crop that's worth more, and at least a coin for each. */
        function strainPrice(crop, genes) {
            const { seed, sells, count: [least, most], times = 0 } = CROPS[crop];
            const points = genePoints(genes);
            const worth = sells * Math.floor((least + most) / 2) * (1 + times); // of all it gives before it's gone
            return seed + Math.max(points, Math.ceil(worth * (CONFIG.genePrice[0] * points + CONFIG.genePrice[1] * points * points) / 1000));
        }

        /** What it costs to make a strain with those genes. */
        const makeCost = (genes) => CONFIG.makeCost[0] + CONFIG.makeCost[1] * genePoints(genes) ** 2;

        /** How long it takes to make a strain with those genes, in ms. */
        const makeMs = (genes) => CONFIG.makeMs[0] + CONFIG.makeMs[1] * genePoints(genes) ** 2;

        /** The strain the DNA Lab is making now, or null. */
        const inLab = (s) => s.strains.find((one) => one.madeAt > s.time) ?? null;

        /** Whether the DNA Lab isn't still making that seed. A plain crop's are always made. */
        const isMade = (s, id) => (s.strains.find((one) => one.id === id)?.madeAt ?? 0) <= s.time;

        /** What that seed is, a crop's or a strain's: {crop, genes (null for a plain one), price}, or null when the player can't have it. Also a strain that's still being made, which has no seeds to buy yet (isMade()). */
        function seedOf(s, id) {
            if (isKey(CROPS, id)) return isUnlocked(s, id) ? { crop: id, genes: null, price: CROPS[id].seed } : null;
            const strain = s.strains.find((one) => one.id === id);
            return strain ? { crop: strain.crop, genes: strain.genes, price: strainPrice(strain.crop, strain.genes) } : null;
        }

        /** Plants one of the player's seeds on tile i, and draws whether it will fail when it's a strain's. */
        function sow(s, i, id) {
            const { crop, genes } = seedOf(s, id);
            const tile = s.tiles[i];
            const luck = s.sown;
            s.seeds[id]--;
            tile.dna = genes ? { genes: { ...genes }, fails: null, failsAt: 0, failed: null, titan: false } : null;
            setCrop(s, i, crop, CROPS[crop].times ?? 0);
            if (CROPS[crop].spreads) {
                tile.spreads = CROPS[crop].spreads;
                s.berryAt ||= s.time + CONFIG.berryMs;
            }
            if (!genes) return;
            if (roll(s.seed, luck, SALT_FAILS, 100) >= strainRisk(genes)) {
                tile.dna.titan = roll(s.seed, luck, SALT_TITAN, 100) < gene(tile, 'titan');
                return;
            }
            const [least, most] = CONFIG.failWhen;
            let kind = roll(s.seed, luck, SALT_FAIL_KIND, 100);
            tile.dna.fails = Object.keys(CONFIG.failKinds).find((one) => (kind -= CONFIG.failKinds[one]) < 0);
            tile.dna.failsAt = s.time + Math.floor(Math.floor(needs(tile) / 2) * (least + roll(s.seed, luck, SALT_FAIL_WHEN, most - least + 1)) / 1000);
            s.failsAt = s.failsAt === 0 ? tile.dna.failsAt : Math.min(s.failsAt, tile.dna.failsAt);
        }

        /** At s.failsAt: the crops that fail now do, and s.failsAt moves on to the next one. */
        function failBy(s) {
            let next = 0;
            s.tiles.forEach((tile, i) => {
                if (!tile?.dna?.fails) return;
                if (tile.dna.failsAt > s.time) {
                    next = next === 0 ? tile.dna.failsAt : Math.min(next, tile.dna.failsAt);
                    return;
                }
                const kind = tile.dna.fails;
                tile.dna.fails = null;
                if (!isDead(tile) && !isRipe(s, i, s.time)) fail(s, i, kind);
            });
            s.failsAt = next;
        }

        /** The crop on tile i fails that way now. */
        function fail(s, i, kind) {
            const { dna } = s.tiles[i];
            const resists = kind === 'sick' && roll(s.seed, s.sickRolls++, SALT_RESIST, 100) < gene(s.tiles[i], 'health');
            const what = resists ? 'wilted' : kind;
            settle(s, i);
            dna.failed = what;
            s.failures[what]++;
            if (what === 'sick') {
                sicken(s, i);
                callPurge(s);
            }
            if (what === 'wilted') s.drones.forEach((drone) => { if (CONFIG.drones[drone.kind].clears) wake(drone, s.time + 1); }); // it's work for them now
            if (what !== 'wild') return;
            for (const rows of [-1, 0, 1]) {
                for (const cols of [-1, 0, 1]) {
                    const n = beside(s, i, cols, rows);
                    if (n === -1 || s.tiles[n].crop === null || isDead(s.tiles[n]) || hasWeeds(s, n, s.time)) continue;
                    settle(s, n);
                    s.tiles[n].weeds = SURE_WEEDS;
                    s.tiles[n].weedsAt = s.time;
                }
            }
            s.drones.forEach((drone) => wake(drone, s.time + 1)); // there are weeds to pull now
        }

        // ----- Weeds. Each crop that starts growing (planted, or growing back after a harvest) rolls a number from 0 to 99,
        // and weeds come up around it when that's under the chance for its tile: CONFIG.weeds[1] percent with fertilizer on
        // it, CONFIG.weeds[0] without. They come up at weedsAt, weedsAfter thousandths of its growing time after it started,
        // or right away when fertilizer put on after that makes them due. They drink the water, so the crop grows as if it
        // was dry (also with a sprinkler, Water Gel or when it needs no water), and the harvest gives weedyHarvest thousandths
        // of what it would have, rounded up or down by luck. The Weeder pulls them (the move "x"), which sets weeds to
        // NO_WEEDS. Only a move or the crop getting sick (then they don't matter any more) changes whether they're due, and
        // both settle the crop first, so weedsAt works like the time the soil dries.
        //
        // Someone new learns about them first (see "What a new player is shown"). Once they have Progress and firstWeeds harvests, the next crop
        // gets weeds for sure, and they dig those up with the shovel. No more come until they have bought the Weeder. Then the next
        // crop gets some for sure again, and once they've pulled those it's all up to luck.

        /** The number that a crop that starts growing now gets for its weeds. */
        function weedsRoll(s) {
            if (isShown(s, 'weeds')) return roll(s.seed, s.sown, SALT_WEEDS, 100);
            const isLesson = isShown(s, 'progress') && s.harvests >= CONFIG.firstWeeds && (has(s, 'weeder') > 0 || !isShown(s, 'shovel'));
            return isLesson && !s.tiles.some((tile) => tile && weedsDue(tile)) ? SURE_WEEDS : NO_WEEDS; // on one crop at a time
        }

        /** Whether weeds come up around the crop on that tile, now or later. */
        const weedsDue = (tile) => tile.crop !== null && !isDead(tile) && tile.weeds < Math.floor(CONFIG.weeds[tile.fed === null ? 0 : 1] * (100 - gene(tile, 'weeds')) / 100);

        /** Whether there are weeds on tile i at that time. */
        const hasWeeds = (s, i, at) => weedsDue(s.tiles[i]) && at >= s.tiles[i].weedsAt;

        /** Until when the crop on tile i grows as a wet one: until the soil dries, or the weeds come up. */
        const wetGrowthEnd = (s, i) => (weedsDue(s.tiles[i]) ? Math.min(wetEnd(s, i), s.tiles[i].weedsAt) : wetEnd(s, i));

        // A crop with `night` (the Moonmelon) sleeps while the sun is up (isDay()), and nothing makes it grow then: not
        // fertilizer, and not a growth boost, which goes to waste on it by day. At night it grows like any other. So of all the
        // time it's grown for, only the part when the sun was down counts (nightMs()), and ripeAt() goes from one night to the
        // next. The weeds and a strain's failures come after so much time as for other crops, also by day.

        /** How many ms of the time from one moment to another the sun is down. It stops counting once it has got to most. */
        function nightMs(from, to, most) {
            let ms = 0;
            for (let at = from, turn; at < to && ms < most; at = turn) {
                turn = Math.min(to, sunTurn(at));
                ms += isDay(at) ? 0 : turn - at;
            }
            return ms;
        }

        /** Whether a crop is asleep at that time. */
        const isAsleep = (crop, at) => Boolean(CROPS[crop].night) && isDay(at);

        /** How far the crop on tile i is at that time, up to needs(). A sick or wilted one has stopped, and so has one that stands still in the wrong light. */
        function grownAt(s, i, at) {
            const tile = s.tiles[i];
            const roof = roofOf(s, i);
            if (isDead(tile) || standsStill(tile.crop, roof)) return tile.grown;
            const during = CROPS[tile.crop].night ? (until) => nightMs(tile.at, Math.min(at, until), needs(tile))
                : (until) => Math.max(0, Math.min(at, until) - tile.at); // how much of the time since tile.at was before until
            const long = CROPS[tile.crop].night ? during(at) : at - tile.at;
            const grown = tile.grown + (1 + fed(tile, 'speed')) * long + during(wetGrowthEnd(s, i)) + GROWTH_EXTRA * during(s.growthUntil) + CONFIG.sunSpeed * during(sunFor(s, roof));
            return Math.min(needs(tile), grown);
        }

        /** The first ms the crop on tile i is ripe, if nothing changes until then: never for a sick or wilted one, or one that stands still before it's ripe. */
        function ripeAt(s, i, known = null) { // known: wetGrowthEnd(), when it's worked out already
            const tile = s.tiles[i];
            if (tile.crop === null || isDead(tile)) return Infinity; // no crop: a giant's tile with a vine on it
            const wet = known ?? wetGrowthEnd(s, i);
            const roof = roofOf(s, i);
            const sun = sunFor(s, roof);
            let left = needs(tile) - tile.grown;
            let at = tile.at;
            if (left > 0 && standsStill(tile.crop, roof)) return Infinity;
            const base = 1 + fed(tile, 'speed');
            const sleeps = Boolean(CROPS[tile.crop].night);
            while (left > 0) {
                if (sleeps && isDay(at)) at = sunTurn(at); // nothing happens until the sun is down
                const speed = base + (at < wet ? 1 : 0) + (at < s.growthUntil ? GROWTH_EXTRA : 0) + (at < sun ? CONFIG.sunSpeed : 0);
                const next = Math.min(at < wet ? wet : Infinity, at < s.growthUntil ? s.growthUntil : Infinity, at < sun ? sun : Infinity, sleeps ? sunTurn(at) : Infinity);
                if (left <= speed * (next - at)) return at + Math.ceil(left / speed);
                left -= speed * (next - at);
                at = next;
            }
            return at;
        }

        const isRipe = (s, i, at) => s.tiles[i].crop !== null && !isDead(s.tiles[i]) && grownAt(s, i, at) >= needs(s.tiles[i]);

        function settle(s, i) {
            const tile = s.tiles[i];
            if (!tile || tile.crop === null) return;
            tile.grown = grownAt(s, i, s.time);
            tile.at = s.time;
        }

        const settleAll = (s) => s.tiles.forEach((tile, i) => settle(s, i));

        /**
         * A new crop on the tile, or none. A crop rolls for its weeds (see "Weeds"). One that grows back keeps its genes and
         * how it failed, but hasn't got anything to fail with any more, and isn't a giant. A mole that was digging there has
         * nothing left to dig up, and goes. sow() is what plants a seed.
         */
        function setCrop(s, i, crop, left) {
            if (s.mole?.tile === i) nextCrow(s, s.time);
            Object.assign(s.tiles[i], { crop, left, grown: 0, at: s.time, weeds: NO_WEEDS, weedsAt: 0, dying: 0, spreads: 0, late: 0 });
            if (s.tiles[i].dna) Object.assign(s.tiles[i].dna, { fails: null, titan: false });
            if (crop === null) s.tiles[i].dna = null;
            if (crop === null) return;
            s.tiles[i].weeds = weedsRoll(s);
            s.tiles[i].weedsAt = s.time + Math.floor(needs(s.tiles[i]) / 2 * CONFIG.weedsAfter / 1000);
            s.sown++;
        }

        // ----- Sickness (the numbers are explained at HBHUB_FARM_SICK_CHANCE in farm.php). Now and then the fertilizer put on a
        // tile, by the player or a drone, is bad (spoil()), and makes the tile sick. A sick crop stops growing, also a ripe
        // one, and can't be harvested, so a giant pumpkin with a sick tile can't either, and golden crops and crows want
        // nothing to do with it. When there was only soil the soil is sick, and nothing can be planted or put there. Every
        // sickSpreadMs all the sick tiles, also the ones with only soil, can make the crops right next to them sick
        // (spread()), so bare soil, grass, sprinklers and scarecrows keep it from getting any further that way. But each time there's
        // also a small chance (sickJump, one for the whole field, however much of it is sick) that it jumps to a random tile
        // anywhere on the farm, with a crop or only tilled soil. It never goes away by itself: the shovel (the move "d") takes
        // it away, with the crop and its fertilizer, and so does a Fertilizer Drone with Purge Powder (purge()), once the
        // player has bought the Purge Tank and some of the powder. The other drones leave a sick tile alone.
        // The powder ends the sickness at once, but takes purgeMs to kill what grows there: tile.dying is when it's done.
        // Until then nothing can be planted, put or dug up on the tile and it can't get sick. After that the crop has
        // wilted, as a modified one that failed, so a Tiller Drone or the shovel has to clear it before the next one is
        // planted. Nothing happens at that moment itself: tile.dying stays until the crop is cleared, and says it's dead.
        // Some of the powder stays in the soil (tile.residue) for the next crop that grows there. That one needs residueSlow
        // thousandths more to get ripe (needs()), and its harvest is low quality (s.poor, reap()): the opposite of a tasty
        // one, which sells for poorLoss thousandths less. One that's both is an ordinary harvest. The crop takes the powder
        // with it when it's harvested or eaten by a crow (harvested()), also when it grows back, but not when it's dug up.
        // The spreading stands still sickAwayMs after the last move, so a night away doesn't cost the farm, and goes on from
        // the next one. A drone's bad fertilizer can still make its tile sick meanwhile. A modified crop can also get sick by
        // failing, and one with the gene for it gets sick less often, whichever way (see "The DNA Lab").

        /** Makes tile i sick. A golden crop on it, or on the giant it's part of, is lost. */
        function sicken(s, i) {
            if (s.golden && (giantOf(s, i) ?? [i]).includes(s.golden.tile)) nextGolden(s, s.time);
            settle(s, i);
            s.tiles[i].sick = true;
            s.sickened++;
            if (s.sickAt === 0) s.sickAt = s.time + CONFIG.sickSpreadMs; // the first one
        }

        /** That chance of getting sick, for what's on that tile: less when its genes resist it. */
        const sickChance = (tile, chance) => Math.floor(chance * (100 - gene(tile, 'health')) / 100);

        /** Fertilizer was just put on tile i: gives back whether it was bad, and made the tile sick. */
        function spoil(s, i) {
            const isBad = roll(s.seed, s.sickRolls++, SALT_BAD_FERTILISER, 1000) < sickChance(s.tiles[i], CONFIG.sickChance);
            if (isBad) sicken(s, i);
            return isBad;
        }

        /**
         * At s.sickAt: each sick tile can make the crops right next to it sick, and then a random tile can get sick too. The
         * new ones wait for the next time.
         */
        function spread(s) {
            const sick = s.tiles.flatMap((tile, i) => (tile?.sick ? [i] : []));
            for (const i of sick) {
                for (const [cols, rows] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                    const n = beside(s, i, cols, rows);
                    if (n === -1 || s.tiles[n].crop === null || isDead(s.tiles[n])) continue;
                    if (roll(s.seed, s.sickRolls++, SALT_SPREAD, 1000) < sickChance(s.tiles[n], CONFIG.sickSpread)) sicken(s, n);
                }
            }
            const luck = s.sickRolls++;
            const well = s.tiles.flatMap((tile, i) => (tile?.tilled && !isDead(tile) && !isDying(tile, s.time) ? [i] : []));
            if (well.length > 0 && roll(s.seed, luck, SALT_SICK_JUMP, 1000) < CONFIG.sickJump) {
                const n = well[roll(s.seed, luck, SALT_SICK_JUMP_TILE, well.length)];
                if (roll(s.seed, luck, SALT_RESIST, 100) >= gene(s.tiles[n], 'health')) sicken(s, n);
            }
            s.sickAt = s.time + CONFIG.sickSpreadMs;
            callPurge(s);
        }

        /** Something got sick outside a move and a drone's turn, which wake the drones themselves: the ones that can purge it look for it now. */
        function callPurge(s) {
            if (!hasPurge(s)) return;
            for (const drone of s.drones) if (CONFIG.drones[drone.kind].jobs.includes('k')) wake(drone, s.time + 1);
        }

        /** Whether the player has any Purge Powder (CONFIG.purge). It can only be bought with the Purge Tank, so that's all it takes. */
        const hasPurge = (s) => (s.fertilisers[CONFIG.purge] ?? 0) > 0;

        /**
         * The tiles Purge Powder on tile i reaches: that one and the 8 around it, but not through the glass of a greenhouse. From
         * outside it doesn't get into one, and from inside it doesn't get out, or into the greenhouse next door.
         */
        function purgeArea(s, i) {
            const house = houseOf(s, i);
            return [-1, 0, 1].flatMap((rows) => [-1, 0, 1].map((cols) => beside(s, i, cols, rows))).filter((n) => n !== -1 && houseOf(s, n) === house);
        }

        /**
         * A drone puts Purge Powder on tile i: everything on it and the 8 tiles around it (purgeArea()) starts dying, also what's healthy
         * (see "Sickness"). The fertilizer and the sickness are gone at once, and so is a golden crop on one of them or on a
         * giant that reaches in. What's dying or has wilted there already stays as it is. Soil with nothing on it stays
         * tilled, and so do sprinklers and scarecrows, and once it's cleared the drones plant and fertilize there again. All of
         * the soil has some of the powder left in it for the next crop. Vines on them are gone first, so what was under them gets
         * it as well, and a root or the heart there takes a hit (see "The vines").
         */
        function purge(s, i) {
            burn(s, i);
            const area = purgeArea(s, i).filter((n) => s.tiles[n].tilled);
            s.fertilisers[CONFIG.purge]--;
            if (s.golden && (giantOf(s, s.golden.tile) ?? [s.golden.tile]).some((n) => area.includes(n))) nextGolden(s, s.time);
            for (const n of area) {
                const tile = s.tiles[n];
                settle(s, n); // before the fertilizer goes, which changes how fast it grew
                tile.fed = null;
                tile.sick = false;
                if (!isWilted(tile) && !isDying(tile, s.time)) tile.dying = s.time + CONFIG.purgeMs;
                if (!tile.residue && tile.crop !== null) tile.grown = Math.floor(tile.grown * (1000 + CONFIG.residueSlow) / 1000); // needs() goes up as much, so what's dying looks as big as it was
                tile.residue = true;
            }
            if (!s.tiles.some((tile) => tile?.sick)) s.sickAt = 0; // that was the last of it
        }

        // ----- The vines (chapter 9; the numbers are explained at HBHUB_FARM_VINE_CHAPTER in farm.php). One of the player's own
        // strains (escaped()) has got out of the DNA Lab, and comes back over the edge of the farm. It starts by itself with the
        // first move in the chapter (startVines()), so also for a player who was in it already when it was added.
        // They come in waves: first one root, the strange sprout, and then more at a time, each on a tile at the edge of the
        // patch (putRoots()), with vineCalmMs of peace after the last root of a wave is gone. They break out with a part of what they
        // can cover at once, and then every vineMs each root sends out a few
        // new vines (vineTurn()), to a tile beside one of its own, first where they don't touch any other, so they creep in
        // as long arms. Together they never cover more than vinesMost() tiles. After the last wave, once the chapter's other tasks are done,
        // the heart comes, on 2x2 tiles, and when that falls the vines are gone for good.
        // A tile with a vine on it is covered (cover()): there's another tile in s.tiles as long as that lasts, with nothing on it that
        // the rest of the rules could find, and the real one is kept in it, standing still: it doesn't grow, dry, get sick, spread
        // a sickness, get weeds or fail. A sprinkler or scarecrow there does nothing, nor does a giant sprinkler with a vine on one of its four tiles, and a giant pumpkin has to wait. Then
        // uncover() puts it back as it was, and moves its times on. The plan for the drones is on the covering tile, so it can still be changed.
        // Nothing covers a golden crop, or the giant one is on. A crow or a mole on a tile that's covered leaves.
        //
        // Ways to fight them (the move "cut" is the player's own):
        // - A vine comes off with one hit, but one that others grow from is a thick stem and takes vineStem. When it's gone,
        //   all that grew from it withers with it (strip()), and what was under them is free. With Shears a hit also
        //   takes the ones on the 8 tiles around, and the next level cuts stems at once.
        // - A root takes many hits, and shuts for vineShutMs after each. It also can't be hit while a vine grows right out
        //   of it (cantStrike()), so its vines have to be cut there first,
        //   and each hit makes it send out vineLash new ones. When it's gone, all of its vines wither.
        // - A Weedkiller (the move "spray") makes a root or the heart open again sooner, after its next vineSpray hits.
        // - What's cut leaves fibre (s.loose), a stem more than a tip. What withers doesn't, so cutting near the root is quick, and the
        //   tips are what pays. It's sold, put in a fence instead of coins, or made into rope.
        // - Weeder Drones cut vines ("v"), one hit each time, or a stem at once with Vine Blades. Never a root or the heart.
        // - A drone that can purge goes to a root or the heart when it's open, and the powder takes the vines on the 3x3 tiles too, so it doesn't matter
        //   whether they shield it. But the last hit is always the player's.
        // - A fence around a root or the heart (the move "fence") holds back the next vineFenceHolds vines it sends out, wherever they
        //   would have grown, and then it's broken. It goes with the root. New roots, and the stem that feeds one, come up anyway.
        // - A vine that would grow onto a crop with Weed Resistance only does it as often as weeds would. That costs the root its turn too.
        // - The heart fights back: each hit makes it send out vineHeartLash vines at once, and at some of them (vineCalls) it calls
        //   new roots, and can't be hit until they're gone.
        // Tricks (CONFIG.vineTricks, one for each wave, but none for the first two and the heart's):
        // - greedy: a new vine goes to the crop that's worth the most (lure()) of the tiles it could have gone to.
        // - night: they spread vineNight percent faster while the sun is down.
        // - linked: a root that's pulled out while others are up comes back after vineLinkMs, once, with vineAgain hits, unless
        //   the others are gone by then (comeBack()). It has been counted already, so it isn't when it's pulled out again.
        // - armoured: each root has a thick stem somewhere else on the farm that feeds it (putFeeder()), and can't be hit until that's
        //   cut. It takes as many hits as other stems, has nothing it grows from, and the root's vines can grow from it too.
        //
        // The genes of what got out (CONFIG.vineGenes, vineGene()) and the weather change the fight a bit: in a drought a stem takes one hit, and rain
        // makes them spread faster. All that makes them faster is added together (vineSpeed()).
        // They stand still vineAwayMs after the last move, and start again vineBackMs after the next one. A new wave only comes
        // when somebody is there to see it: up to vineBackMs after the last move.

        /** The most tiles the vines can cover: a quarter of the farm, with roots and all. */
        const vinesMost = (s) => {
            const [cols, rows] = size(s);
            return Math.min(CONFIG.vineMost, Math.max(CONFIG.vineLeast, Math.floor(cols * rows / CONFIG.vinePart)));
        };

        /** The tiles with a root on them, and the heart's first one. */
        const vineHeads = (s) => s.vines.on.filter((i) => s.tiles[i].vine.root === i);

        /** Whether other vines grow from the one on tile i, or it feeds an armoured root, which makes it a stem. */
        const isStem = (s, i) => s.tiles[i].vine.feeds || s.vines.on.some((n) => s.tiles[n].vine.from === i);

        /** The trick of the wave there is now (in CONFIG.vineTricks), or null when it has none. */
        const vineTrick = (s) => CONFIG.vineTricks[s.vines.wave - 1] ?? null;

        /** How much the genes of what got out give of that (`does` in CONFIG.vineGenes). */
        function vineGene(s, does) {
            const sums = { thick: 0, shut: 0, [does]: 0 };
            for (const [id, one] of Object.entries(CONFIG.vineGenes)) {
                const level = s.vines.plant?.genes?.[id] ?? 0;
                if (level > 0 && one.does in sums) sums[one.does] += one.gives[Math.min(level, one.gives.length) - 1];
            }
            sums.thick = Math.min(sums.thick, CONFIG.vineGenesMost);
            sums.shut = Math.min(sums.shut, CONFIG.vineGenesMost - sums.thick);
            return sums[does];
        }

        /** Whether that's the weather now. None is while the player is away for so long that it stands still. */
        const isWeather = (s, kind) => s.weatherAt > s.time && weatherOf(s.time) === kind;

        /** How many percent faster the vines spread now. */
        const vineSpeed = (s) => (vineTrick(s) === 'night' && !isDay(s.time) ? CONFIG.vineNight : 0)
            + (isWeather(s, 'rain') ? CONFIG.vineRain + vineGene(s, 'rain') : 0) + vineGene(s, 'fast');

        /** How many hits a thick stem on tile i takes now. Which ones are tougher goes by the tile, so it doesn't change. */
        function stemHits(s, i) {
            if (isWeather(s, 'drought')) return 1;
            const [col, row] = spotOf(i);
            return CONFIG.vineStem + ((col + 2 * row) % 4 < vineGene(s, 'stem') ? 1 : 0);
        }

        /** How many hits a root or the heart takes, when it takes that many from a plant with no genes. */
        const rootHits = (s, needs) => needs + Math.floor(needs * vineGene(s, 'thick') / 100);

        /** What got out: {id, crop, genes} of the player's strain with the most points, or the crop they've harvested most of when they have none. */
        function escaped(s) {
            let best = null;
            for (const one of s.strains) if (one.madeAt <= s.time && (best === null || genePoints(one.genes) > genePoints(best.genes))) best = one;
            if (best) return { id: best.id, crop: best.crop, genes: { ...best.genes } };
            let crop = CROP_IDS[0];
            for (const id of CROP_IDS) if ((s.picked[id] ?? 0) > (s.picked[crop] ?? 0)) crop = id;
            return { id: null, crop, genes: null };
        }

        /** The first move in the chapter: something is on its way. */
        function startVines(s) {
            s.vines.plant = escaped(s);
            s.vines.next = s.time + CONFIG.vineFirstMs;
        }

        /** Puts a vine, a root or a part of the heart on tile i. What was there stays under it, and stands still. */
        function cover(s, i, vine) {
            const tile = s.tiles[i];
            if (tile.sprinkler || tile.giantSprinkler > 0) settleAll(s); // it stops watering
            settle(s, i);
            if (s.crow?.tile === i || s.mole?.tile === i) nextCrow(s, s.time);
            const { wetUntil, planCrop, planFed, avoid } = tile;
            s.tiles[i] = { ...newTile(), wetUntil, planCrop, planFed, avoid, vine: { hits: 0, needs: 0, shut: 0, spray: 0, fence: 0, again: false, feeds: false, ...vine, at: s.time, under: tile } };
            s.vines.on.push(i);
            if (tile.sick && !s.tiles.some((one) => one?.sick)) s.sickAt = 0; // nothing spreads until it's back
        }

        /** Takes what's on tile i away, and gives back the tile as it was, with its times moved on by how long it was covered. */
        function uncover(s, i) {
            const { wetUntil, planCrop, planFed, avoid, vine: { at, under: tile } } = s.tiles[i];
            const ms = s.time - at;
            if (tile.sprinkler || tile.giantSprinkler > 0) settleAll(s); // it waters again
            Object.assign(tile, { wetUntil: Math.max(tile.wetUntil, wetUntil), planCrop, planFed, avoid }); // it can have rained
            if (tile.crop !== null) {
                tile.at = s.time;
                if (tile.weedsAt > at) tile.weedsAt += ms;
            }
            if (tile.dna?.fails) {
                tile.dna.failsAt += ms;
                s.failsAt = s.failsAt === 0 ? tile.dna.failsAt : Math.min(s.failsAt, tile.dna.failsAt);
            }
            if (tile.sick && s.sickAt === 0) s.sickAt = s.time + CONFIG.sickSpreadMs;
            s.tiles[i] = tile;
            s.vines.on.splice(s.vines.on.indexOf(i), 1);
        }

        /** Takes what's on those tiles away, and all that grew from it withers. Gives back all the tiles that are free now. */
        function strip(s, tiles) {
            const gone = new Set(tiles);
            for (const i of s.vines.on) if (gone.has(s.tiles[i].vine.from)) gone.add(i); // each comes after the one it grows from
            const free = s.vines.on.filter((i) => gone.has(i));
            for (const i of free) {
                if (s.tiles[i].vine.kind === 'vine') s.vines.cut++;
                uncover(s, i);
            }
            return free;
        }

        /** Hits the vines on those tiles, and gives back the tiles that are free after it: see strip(). The ones that are cut leave their fibre. */
        function chop(s, tiles, hits) {
            const cut = tiles.filter((i) => s.tiles[i].vine.hits + hits >= (isStem(s, i) ? stemHits(s, i) : 1));
            for (const i of cut) s.loose.fibre += isStem(s, i) ? CONFIG.fibre[1] + vineGene(s, 'fibre') : CONFIG.fibre[0];
            for (const i of tiles) s.tiles[i].vine.hits += hits;
            return strip(s, cut);
        }

        /** The tiles nothing may cover now: the one with the golden crop, with the rest of its giant. */
        const goldenTiles = (s) => (s.golden ? giantOf(s, s.golden.tile) ?? [s.golden.tile] : []);

        /** What the crop on that tile is worth to the vines of a greedy root: 0 for none, or a dead one. */
        function lure(tile) {
            if (tile.crop === null || isDead(tile)) return 0;
            const { sells, count: [least, most] } = CROPS[tile.crop];
            return sells * (least + most);
        }

        /** The root on tile r (or the heart) sends out that many vines, as long as there's room for them. The fence around it holds the first ones back. */
        function sprawl(s, r, count) {
            const head = s.tiles[r].vine;
            const golden = goldenTiles(s);
            const isGreedy = vineTrick(s) === 'greedy';
            const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]];
            for (let n = 0; n < count && s.vines.on.length < vinesMost(s); n++) {
                let all = [];
                let alone = []; // where it would touch no other vine than the one it grows from
                for (const from of s.vines.on) {
                    if (s.tiles[from].vine.root !== r) continue;
                    for (const [cols, rows] of sides) {
                        const i = beside(s, from, cols, rows);
                        if (i === -1 || s.tiles[i].vine || golden.includes(i)) continue;
                        all.push([from, i]);
                        const touches = sides.filter(([x, y]) => { const other = beside(s, i, x, y); return other !== -1 && s.tiles[other].vine; });
                        if (touches.length === 1) alone.push([from, i]);
                    }
                }
                if (isGreedy && all.length > 0) {
                    const best = Math.max(...all.map(([, i]) => lure(s.tiles[i])));
                    const isBest = ([, i]) => lure(s.tiles[i]) === best;
                    all = all.filter(isBest);
                    alone = alone.filter(isBest);
                }
                const spots = alone.length > 0 ? alone : all;
                if (spots.length === 0) return;
                if (head.fence > 0) {
                    head.fence--;
                    continue;
                }
                const luck = s.vines.luck++;
                const [from, i] = spots[roll(s.seed, luck, SALT_VINE_GROW, spots.length)];
                if (roll(s.seed, luck, SALT_VINE_RESIST, 100) < gene(s.tiles[i], 'weeds')) continue;
                cover(s, i, { kind: 'vine', root: r, from });
            }
        }

        /** That many new roots come up at the edge of the patch, each taking so many hits, and vineApart tiles from the others when there's room for that. */
        function putRoots(s, count, needs) {
            const [cols, rows] = size(s);
            const golden = goldenTiles(s);
            for (let n = 0; n < count && s.vines.on.length < vinesMost(s); n++) {
                const heads = vineHeads(s).map(spotOf);
                const free = [...s.tiles.keys()].filter((i) => {
                    const [col, row] = spotOf(i);
                    return s.tiles[i] && !s.tiles[i].vine && !golden.includes(i) && (col === 0 || row === 0 || col === cols - 1 || row === rows - 1);
                });
                const apart = free.filter((i) => heads.every(([col, row]) => Math.max(Math.abs(col - i % STRIDE), Math.abs(row - Math.floor(i / STRIDE))) >= CONFIG.vineApart));
                const spots = apart.length > 0 ? apart : free;
                if (spots.length === 0) return;
                const i = spots[roll(s.seed, s.vines.luck++, SALT_VINE_ROOT, spots.length)];
                cover(s, i, { kind: 'root', root: i, from: -1, needs: rootHits(s, needs) });
            }
        }

        /** The thick stem that feeds the root on tile r comes up, as far from it as CONFIG.vineFeeder says when there's room for that. Without any room it has none, and no armour. */
        function putFeeder(s, r) {
            if (s.vines.on.length >= vinesMost(s)) return;
            const [least, most] = CONFIG.vineFeeder;
            const [col, row] = spotOf(r);
            const golden = goldenTiles(s);
            const free = [];
            const good = [];
            for (const [i, tile] of s.tiles.entries()) {
                if (!tile || tile.vine || golden.includes(i)) continue;
                const [x, y] = spotOf(i);
                const far = Math.max(Math.abs(x - col), Math.abs(y - row));
                if (far >= 2) free.push(i);
                if (far >= least && far <= most) good.push(i);
            }
            const spots = good.length > 0 ? good : free;
            if (spots.length === 0) return;
            const i = spots[roll(s.seed, s.vines.luck++, SALT_VINE_FEEDER, spots.length)];
            cover(s, i, { kind: 'vine', root: r, from: -1, feeds: true });
        }

        /** The linked roots that were pulled out while the others weren't come back, once their time is up and when there's room on their tile. */
        function comeBack(s) {
            const golden = goldenTiles(s);
            s.vines.back = s.vines.back.filter(({ tile: i, at }) => {
                if (at > s.time || s.tiles[i].vine || golden.includes(i) || s.vines.on.length >= vinesMost(s)) return true;
                cover(s, i, { kind: 'root', root: i, from: -1, needs: CONFIG.vineAgain, again: true });
                sprawl(s, i, CONFIG.vineLash);
                return false;
            });
        }

        /** The heart comes up, on four tiles somewhere on the farm. */
        function putHeart(s) {
            const golden = goldenTiles(s);
            const squareOf = (i) => under(s, i, 'giantSprinkler');
            const spots = [...s.tiles.keys()].filter((i) => s.tiles[i] && squareOf(i).every((n) => n !== -1 && !s.tiles[n].vine && !golden.includes(n)));
            const corner = spots[roll(s.seed, s.vines.luck++, SALT_VINE_HEART, spots.length)];
            for (const n of squareOf(corner)) cover(s, n, { kind: 'heart', root: corner, from: -1, needs: rootHits(s, CONFIG.vineHeartHits) });
        }

        /** At s.vines.next: the next wave comes, or the roots there are send out new vines. */
        function vineTurn(s) {
            const { vines } = s;
            const heads = vineHeads(s);
            if (heads.length === 0) {
                const isReady = CONFIG.chapters[CONFIG.vineChapter - 1].tasks.every((task) => task.what === 'heart' || taskCount(s, task) >= task.count);
                if (vines.wave >= CONFIG.vineWaves.length && isReady) {
                    vines.wave = CONFIG.vineWaves.length + 1;
                    putHeart(s);
                } else { // the last wave comes again when that wasn't enough
                    vines.wave = Math.min(vines.wave + 1, CONFIG.vineWaves.length);
                    putRoots(s, ...CONFIG.vineWaves[vines.wave - 1]);
                }
                const fresh = vineHeads(s);
                if (vineTrick(s) === 'armoured') for (const r of fresh) putFeeder(s, r);
                for (const r of fresh) sprawl(s, r, Math.floor(vinesMost(s) / (CONFIG.vineBurst * fresh.length))); // they break out with some vines already
            } else {
                comeBack(s);
                const now = vineHeads(s);
                const each = Math.max(1, Math.floor(vinesMost(s) / (CONFIG.vinePace * now.length)));
                for (const r of now) sprawl(s, r, each);
            }
            vines.next = s.time + Math.floor(CONFIG.vineMs * 100 / (100 + vineSpeed(s)));
            for (const drone of s.drones) if (CONFIG.drones[drone.kind].jobs.some((job) => job === 'v' || job === 'k')) wake(drone, s.time + 1); // it's work for them now
        }

        /** Whether the thick stem that feeds the root on tile r is still there. */
        const isArmoured = (s, r) => s.vines.on.some((i) => s.tiles[i].vine.feeds && s.tiles[i].vine.root === r);

        /** Why the root (or the heart) with its first tile at r can't be hit now, or null when it can. */
        function cantStrike(s, r) {
            const { kind, shut } = s.tiles[r].vine;
            if (kind === 'heart' && s.vines.on.some((i) => s.tiles[i].vine.kind === 'root')) return 'hasRoots';
            if (isArmoured(s, r)) return 'isArmoured';
            if (shut > s.time) return 'isShut';
            return s.vines.on.some((i) => s.tiles[i].vine.root === r && s.tiles[i].vine.from !== -1 && s.tiles[s.tiles[i].vine.from].vine.kind !== 'vine') ? 'isShielded' : null;
        }

        /** A hit on the root (or the heart) with its first tile at r. The last one ends it: gives back the tiles that are free after that. */
        function strike(s, r) {
            const { vines } = s;
            const head = s.tiles[r].vine;
            const isHeart = head.kind === 'heart';
            head.hits++;
            if (head.hits < head.needs) {
                let shut = isHeart ? CONFIG.vineHeartShutMs : CONFIG.vineShutMs;
                shut += Math.floor(shut * vineGene(s, 'shut') / 100);
                head.shut = s.time + (head.spray > 0 ? Math.floor(shut * CONFIG.vineSprayShut / 1000) : shut);
                head.spray = Math.max(0, head.spray - 1);
                if (isHeart && CONFIG.vineCalls.includes(head.needs - head.hits)) putRoots(s, ...CONFIG.vineCalled);
                sprawl(s, r, isHeart ? CONFIG.vineHeartLash : CONFIG.vineLash);
                return [];
            }
            if (isHeart) {
                const free = strip(s, vines.on.filter((i) => s.tiles[i].vine.kind !== 'vine'));
                Object.assign(vines, { next: 0, won: s.time, notes: CONFIG.vineNotes.length });
                stumpSeeds(s);
                return free;
            }
            const free = strip(s, [r]);
            if (!head.again) { // one that came back was counted the first time
                vines.pulled++;
                if (vineHeads(s).every((i) => s.tiles[i].vine.again)) vines.back = [];
                else if (vineTrick(s) === 'linked') vines.back.push({ tile: r, at: s.time + CONFIG.vineLinkMs });
            }
            if (vines.on.length === 0) {
                vines.next = s.time + CONFIG.vineCalmMs;
                vines.notes = Math.max(vines.notes, Math.min(vines.wave, CONFIG.vineWaves.length)); // there was a page under it
            }
            return free;
        }

        /** Whether powder does something to the root or the heart on that tile: it's open, and it isn't the last hit, which is the player's. */
        function canBurn(s, tile) {
            if (!tile.vine || tile.vine.kind === 'vine') return false;
            const { hits, needs } = s.tiles[tile.vine.root].vine;
            const why = cantStrike(s, tile.vine.root);
            return hits + 1 < needs && (why === null || why === 'isShielded');
        }

        /** Purge Powder on tile i does this to the vines on it and the 8 tiles around (purgeArea()): they're gone, and one root or the heart takes a hit. */
        function burn(s, i) {
            if (s.vines.on.length === 0) return;
            const area = purgeArea(s, i).filter((n) => s.tiles[n].vine);
            const head = canBurn(s, s.tiles[i]) ? s.tiles[i].vine.root : -1;
            strip(s, area.filter((n) => s.tiles[n].vine.kind === 'vine'));
            if (head !== -1) strike(s, head);
        }

        // ----- The Vine Berry: the crop that opens when the heart has fallen (CROPS with `stump`), which leaves the first seeds of it in
        // its stump (stumpSeeds()). It pays well and gives fibre, but one that isn't harvested in time spreads (berryTurn()): every
        // berryMs a ripe one has waited a turn more, and after more than berryLate of them it goes on to a free tilled tile next to it, never one with something
        // in it or on it (canCreep()). One that's planted can do that `spreads` times, and each new one once less than the one it came
        // from, so a tile becomes 2 to the power of that at most. The ones that come back after a harvest don't spread. They stand still berryAwayMs after the last move.

        /** At s.berryAt: the ripe ones have waited one turn more, and the ones that have waited too long spread. With none left that can, it stops until the next one is planted. */
        function berryTurn(s) {
            s.berryAt = 0;
            const berries = s.tiles.flatMap((tile, i) => (tile?.spreads ? [i] : [])); // as they were before this turn, so a new one waits for the next
            for (const i of berries) {
                s.berryAt = s.time + CONFIG.berryMs;
                const tile = s.tiles[i];
                if (tile.sick || tile.dying > 0 || !isRipe(s, i, s.time)) continue;
                tile.late++;
                if (tile.late <= CONFIG.berryLate) continue;
                const free = creepsTo(s, i);
                if (free.length === 0) continue;
                const n = free[roll(s.seed, s.sown, SALT_BERRY, free.length)];
                tile.spreads--;
                tile.late = 0;
                s.tiles[n].dna = null;
                setCrop(s, n, tile.crop, 0);
                s.tiles[n].spreads = tile.spreads;
                s.berries++;
                for (const drone of s.drones) wake(drone, s.time + 1); // there's something new to water
            }
        }

        /** Whether a Vine Berry can spread to that tile: tilled, with nothing in it or on it, and not planned for another crop. */
        const canCreep = (tile, crop) => tile.tilled && tile.crop === null && tile.fed === null && !tile.sick && !isTaken(tile) && (tile.planCrop === null || tile.planCrop === crop);

        /** The tiles next to it the Vine Berry on tile i can spread to now. */
        const creepsTo = (s, i) => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([cols, rows]) => beside(s, i, cols, rows)).filter((n) => n !== -1 && canCreep(s.tiles[n], s.tiles[i].crop));

        /** When the ripe Vine Berry on tile i spreads, with somewhere to go, or 0 if it doesn't. Only the page asks. */
        const creepsAt = (s, i, at) => {
            const { spreads, late, sick, dying } = s.tiles[i];
            return spreads > 0 && !sick && !dying && s.berryAt > 0 && isRipe(s, i, at) ? s.berryAt + Math.max(0, CONFIG.berryLate - late) * CONFIG.berryMs : 0;
        };

        /** The stump of the heart: the first seeds of the crop that was in it, on top of what's in the barn. */
        function stumpSeeds(s) {
            for (const id of CROP_IDS) if (CROPS[id].stump) s.seeds[id] = (s.seeds[id] ?? 0) + CROPS[id].stump;
        }

        // ----- Giant pumpkins. Nine tiles of a crop with `giant` (the pumpkin) in a 3x3 square grow into one giant: it can
        // only be harvested once all nine are ripe (readyAt()), harvesting any of them harvests all nine (gather()), and
        // each of them gives `giant` times as many. A golden crop on one of them is caught with it, and the drones leave it
        // alone while it's there, as they do a golden crop. The squares are looked for from the top left, a row at a time,
        // and a tile is only in the first one it fits in, so a bigger field of them is cut into whole giants and the rest
        // grow on their own. Only what's planted counts, not how far it is, so a giant is the same from the 9th planted to
        // its harvest, and nothing about it is saved: it's worked out from the tiles each time. A vine on one of them
        // doesn't split it up: it just isn't ripe before that's gone. But the wall of a greenhouse does: all nine have to be in the
        // same one, or outside, and none can be put down where its wall would go through a giant (cantGlass()).

        /** The 9 tiles of the square with that tile in its top left corner, a row at a time. */
        const giantSquare = (corner) => GIANT.map((past) => corner + past);
        const GIANT = [0, 1, 2, STRIDE, STRIDE + 1, STRIDE + 2, 2 * STRIDE, 2 * STRIDE + 1, 2 * STRIDE + 2];

        /** For each tile, the top left tile of the giant it's part of, or -1. */
        function giants(s) {
            const of = new Array(s.tiles.length).fill(-1);
            const crops = []; // the crop on each tile that can be one, or null, up to the last of them
            for (let i = 0; i < s.tiles.length; i++) {
                const crop = (s.tiles[i]?.vine ? s.tiles[i].vine.under : s.tiles[i])?.crop ?? null;
                if (crop === null || !CROPS[crop].giant) continue;
                while (crops.length < i) crops.push(null);
                crops.push(crop);
            }
            for (let corner = 0; corner < crops.length; corner++) {
                const crop = crops[corner];
                if (crop === null || of[corner] !== -1 || corner % STRIDE > STRIDE - 3) continue;
                if (!GIANT.every((past) => crops[corner + past] === crop && of[corner + past] === -1)) continue;
                if (s.greenhouses.length && !GIANT.every((past) => houseOf(s, corner + past) === houseOf(s, corner))) continue;
                for (const past of GIANT) of[corner + past] = corner;
            }
            return of;
        }

        /** The tiles of the giant that tile i is part of, or null. of: giants(), when it's known already. */
        function giantOf(s, i, of = null) {
            if (!of) {
                const crop = (s.tiles[i].vine ? s.tiles[i].vine.under : s.tiles[i]).crop;
                if (crop === null || !CROPS[crop].giant) return null; // most crops can't be one, so there's no need to look for them
                of = giants(s);
            }
            return of[i] === -1 ? null : giantSquare(of[i]);
        }

        /** The first ms the crop on tile i can be harvested, if nothing changes until then: when it's ripe, and all of its giant too. */
        function readyAt(s, i, of = giants(s)) {
            const giant = giantOf(s, i, of);
            return giant ? Math.max(...giant.map((n) => ripeAt(s, n))) : ripeAt(s, i);
        }

        /** Whether the crop on tile i can be harvested at that time. */
        function isReady(s, i, at) {
            const giant = giantOf(s, i);
            return giant ? giant.every((n) => isRipe(s, n, at)) : isRipe(s, i, at);
        }

        // ----- Greenhouses (chapter 10; the numbers are explained at HBHUB_FARM_GREENHOUSE_SIZE in farm.php). One stands over
        // greenhouseSize x greenhouseSize of the farm's tiles, which are used as before: nothing about it is on the tiles, only the top
        // left one of them in s.greenhouses, as there are so few that looking through those is quick (houseOf()). It's built with the move "glass"
        // and moved with "shift", for free, and what grows there stays where it is. What it does to the tiles in it (roofOf()):
        // - With power (LAMPS) the soil stays wet, and it's always as light as in the sun.
        // - Without (GLASS) it's only a shelter: crops grow as they do outside when it's cloudy, and have to be watered.
        // - Rain, sun and drought don't reach the soil and the crops in it either way, and neither do crows and moles
        //   (isSafe()). Sprinklers do, from both sides of the glass, and so do weeds, sickness and what's wrong with a strain.
        //   Purge Powder stays on its own side of the glass (purgeArea()).
        // - A crop with `glass` can only be planted in one (needsGlass()), and only grows when it has power: without, or when the greenhouse has been moved
        //   away, it stands still (standsStill()), but nothing happens to it. The drones don't plant it outside either (canReplant()).
        // - A crop that sleeps by day (the Moonmelon) stands still under the lamps, as it never gets dark there.
        // What's in CONFIG.outdoors, a giant sprinkler and what makes the power, is too tall for one or needs the sky, so they can't stand in one. The
        // rest can, also a giant pumpkin, but not with the wall through it (see "Giant pumpkins").
        //
        // A custom one has a shape of the player's own instead, any number of tiles that are all joined side by side: an L, a ring, a circle. It's a list
        // of its rows from the top, each a list of the pieces of glass in it from the left, [how many columns to the right of the tile at it starts, how many
        // tiles long it is], as [[[0, 4]], [[0, 4]]] for 4x2. The first piece starts at 0, so at is always one of its own tiles and no two have
        // the same. It's paid for by the tile (customCost()), uses more power the bigger it is (usesOf()), and is the same as a normal one in everything else.
        // It can also be changed to any other shape afterwards, with the move "redraw": the new tiles are paid for, and part of what the ones that are gone cost comes
        // back (redrawCost()). Any greenhouse can be taken down with "raze", which gives the same part of its price back (houseValue()).

        /** How many tiles that greenhouse, or anything else with a shape, stands over. */
        const glassSize = ({ shape }) => (shape ? shape.reduce((sum, row) => row.reduce((all, [, count]) => all + count, sum), 0) : CONFIG.greenhouseSize ** 2);

        /** The greenhouse over tile i, its place in s.greenhouses, or -1 for none. */
        function houseOf(s, i) {
            for (let n = 0; n < s.greenhouses.length; n++) {
                const { at, shape } = s.greenhouses[n];
                if (shape) {
                    const col = i % STRIDE - at % STRIDE;
                    const row = shape[Math.floor(i / STRIDE) - Math.floor(at / STRIDE)];
                    if (row?.some(([from, count]) => col >= from && col < from + count)) return n;
                    continue;
                }
                const past = i - at;
                if (past >= 0 && past < CONFIG.greenhouseSize * STRIDE && past % STRIDE < CONFIG.greenhouseSize) return n; // it never stands over the edge
            }
            return -1;
        }

        /** What's over tile i: OPEN, GLASS or LAMPS. */
        function roofOf(s, i) {
            const n = houseOf(s, i);
            return n === -1 ? OPEN : s.greenhouses[n].lit ? LAMPS : GLASS;
        }

        /** The tiles a greenhouse with tile i as its first one stands over, a row at a time. -1 for one outside the patch. shape: null for a normal one. */
        function glassTiles(s, i, shape = null) {
            if (!shape) return Array.from({ length: CONFIG.greenhouseSize ** 2 }, (_, n) => beside(s, i, n % CONFIG.greenhouseSize, Math.floor(n / CONFIG.greenhouseSize)));
            return shape.flatMap((pieces, row) => pieces.flatMap(([from, count]) => Array.from({ length: count }, (_, n) => beside(s, i, from + n, row))));
        }

        /** Whether that's a shape, written the one way it can be: whole numbers, with the pieces of a row from the left and a gap between them, and the first of all at 0. */
        function isShape(shape) {
            if (!Array.isArray(shape) || shape.length < 1 || shape.length > STRIDE) return false;
            return shape.every((pieces, row) => {
                if (!Array.isArray(pieces) || pieces.length < 1) return false;
                let past = -STRIDE; // the first column a piece can start in
                return pieces.every((piece, n) => {
                    if (!Array.isArray(piece) || piece.length !== 2 || !piece.every(Number.isInteger)) return false;
                    const [from, count] = piece;
                    if (from < past || count < 1 || from + count > STRIDE || (row === 0 && n === 0 && from !== 0)) return false;
                    past = from + count + 1;
                    return true;
                });
            });
        }

        /** Whether those tiles, all of them on the farm, are joined side by side to one piece. */
        function isJoined(s, tiles) {
            const left = new Set(tiles);
            const found = tiles.slice(0, 1);
            left.delete(tiles[0]);
            while (found.length > 0) {
                const i = found.pop();
                for (const [cols, rows] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                    const n = beside(s, i, cols, rows);
                    if (left.delete(n)) found.push(n);
                }
            }
            return left.size === 0;
        }

        /** What a custom greenhouse with that shape costs: always more than the dearest normal one, and more for each tile. */
        const customCost = (shape) => CONFIG.customGlass.cost + CONFIG.customGlass.tile * glassSize({ shape });

        /** What the player gets for taking that greenhouse down. The normal ones are the same, so it's always the last one they bought that goes. */
        const houseValue = (s, { shape }) => Math.floor((shape ? customCost(shape) : CONFIG.shop.greenhouse.costs[has(s, 'greenhouse') - 1] ?? 0) * CONFIG.greenhouseBack / 100);

        /** What it costs to change a custom greenhouse to that shape: less than 0 when the player gets coins back. */
        function redrawCost(house, shape) {
            const more = customCost(shape) - customCost(house.shape);
            return more > 0 ? more : 0 - Math.floor(-more * CONFIG.greenhouseBack / 100);
        }

        /** How many custom greenhouses the player has. */
        const customCount = (s) => s.greenhouses.filter((house) => house.shape).length;

        /** How many kW a greenhouse uses while its lamps are on. A custom one that's bigger than a normal one uses 1 more for each customGlass.perKw tiles, or part of that. */
        const usesOf = (house) => CONFIG.greenhouseUses + Math.ceil(Math.max(0, glassSize(house) - CONFIG.greenhouseSize ** 2) / CONFIG.customGlass.perKw);

        /** Whether that seed, a crop's or a strain's, only grows in a greenhouse. */
        const needsGlass = (s, id) => Boolean(CROPS[seedOf(s, id)?.crop]?.glass);

        /** Whether that good has something in it that only grows in a greenhouse. */
        const usesGlass = (id) => Object.keys(GOODS[id].needs).some((need) => (isGood(need) ? usesGlass(need) : Boolean(CROPS[need].glass)));

        /** Whether that crop stands still under that roof: it needs the lamps, or it needs the dark. */
        const standsStill = (crop, roof) => (roof === LAMPS ? Boolean(CROPS[crop].night) : Boolean(CROPS[crop].glass));

        /** Until when a crop under that roof grows as in the sun. */
        const sunFor = (s, roof) => (roof === LAMPS ? Infinity : roof === GLASS ? 0 : s.sunUntil);

        /** Why the crop on tile i stands still: 'noGlass' (it needs a greenhouse), 'noPower' or 'lamps' (it's too light for it), or null. Only here, for the page. */
        function stillBy(s, i) {
            const roof = roofOf(s, i);
            return !standsStill(s.tiles[i].crop, roof) ? null : roof === LAMPS ? 'lamps' : roof === GLASS ? 'noPower' : 'noGlass';
        }

        /** Why no greenhouse with that shape (null for a normal one) can stand with tile i as its first one, or null when it can. number: the one that's being moved, which isn't in its own way. */
        function cantGlass(s, i, number = -1, shape = null) {
            const tiles = glassTiles(s, i, shape);
            if (tiles.includes(-1)) return 'glassEdge';
            if (tiles.some((n) => ![-1, number].includes(houseOf(s, n)))) return 'glassOver';
            if (tiles.some((n) => s.tiles[n].vine)) return 'inVines';
            if (tiles.some((n) => CONFIG.outdoors.some((id) => s.tiles[n][id]))) return 'glassTall';
            const of = giants(s);
            const inside = new Set(tiles);
            const isCut = (corner) => !giantSquare(corner).every((n) => inside.has(n));
            return tiles.some((n) => of[n] !== -1 && isCut(of[n])) ? 'glassGiant' : null;
        }

        /** The same for a new custom one, before it's paid for: also when there can't be more of them, or it's in more than one piece. number: the one that's being changed to that shape, or -1. */
        function cantDraw(s, i, shape, number = -1) {
            if (!isOpen(s, 'customGreenhouse') || (number === -1 && customCount(s) >= CONFIG.customGlass.most) || !isShape(shape)) return 'soldOut';
            return cantGlass(s, i, number, shape) ?? (isJoined(s, glassTiles(s, i, shape)) ? null : 'glassApart');
        }

        /** Those tiles had a greenhouse over them: where there's none now, it rains again. */
        function rainOn(s, tiles) {
            for (const n of tiles) if (houseOf(s, n) === -1) s.tiles[n].wetUntil = Math.max(s.tiles[n].wetUntil, rainWet(s));
        }

        /** A crow or a mole on a tile that has a greenhouse over it now leaves. */
        function shutOut(s) {
            const pest = s.crow ?? s.mole;
            if (pest && houseOf(s, pest.tile) !== -1) nextCrow(s, s.time);
        }

        // ----- Power (the numbers are explained at HBHUB_FARM_GREENHOUSE_USES in farm.php). Solar panels and wind turbines, which stand on
        // the farm's tiles, give a number of kW that goes by the weather and whether the sun is up (givesAt()). Each greenhouse that
        // has light uses some of them (usesOf()), what's left over goes into the batteries in the power house (batteryCap()) and what's missing comes out of
        // them. It's counted in kW times ms, so in whole numbers: CONFIG.kwh of those is a kWh.
        // When there isn't enough, the greenhouses go dark one at a time, the last one in s.greenhouses first (the player can move one up, the move "rank").
        // Each has a reserve, what its lamps use in the same time as powerReserve is for a normal one (reserveOf()).
        // Of the ones that are switched on, one stays lit as long as what's made right now is enough for it and all the ones before it, or
        // there's more than the reserves of the ones before it in the batteries. So the later ones leave the last of it to the first. A dark one
        // gets its light back when there's its own reserve more than it went dark at, so it doesn't blink on and off, or enough is made for it.
        // That makes the lit ones always the first ones in the list.
        // Between two moments nothing about it changes, so powerTurn() is one event in advance(), however big the farm is: when the weather (or day and night) changes, when
        // the batteries get down or up to where a greenhouse changes, and right after the player has built or switched something. Only then are the crops
        // in the greenhouses that change settled, and the drones woken. That the batteries get full needs no event: chargeUp() counts no further than that.
        // The lamps go out lampsAwayMs after the last move, when the drones stop too, and on again with the next one, so the batteries
        // charge for when the player is back. It all stands still powerAwayMs after the last move, or once the batteries are full by
        // then, so a year away costs no more to play again than a week.

        /** How much the batteries hold, in kW times ms. */
        const batteryCap = (s) => CONFIG.battery[has(s, 'powerHouse')] * CONFIG.kwh;

        /** How many kW the panels and turbines make at that time. */
        function givesAt(s, at) {
            const { panel, turbine } = s.power;
            if (panel + turbine === 0) return 0;
            const kind = WEATHER[weatherOf(at)];
            return isDay(at) ? panel * kind.panel + turbine * kind.turbine : turbine * (kind.turbine + CONFIG.nightWind);
        }

        /** How many kW the greenhouses with light use now. */
        const usedNow = (s) => s.greenhouses.reduce((sum, house) => sum + (house.lit ? usesOf(house) : 0), 0);

        /** What a greenhouse's lamps use in the time a normal one uses powerReserve in, in kW times ms. */
        const reserveOf = (house) => usesOf(house) * CONFIG.powerReserve * CONFIG.kwh / CONFIG.greenhouseUses;

        /**
         * What's in the batteries at that time and what has been made in all by then, {stored, made}, if nothing changes until then. What's
         * made when they're full and nobody uses it is lost, and doesn't count. Not after power.next: from there it has stood still.
         */
        function powerAt(s, at) {
            const { stored, made, gives, at: from, next } = s.power;
            const ms = Math.max(0, (next > 0 ? Math.min(at, next) : at) - from);
            const all = stored + (gives - usedNow(s)) * ms;
            const lost = Math.max(0, all - batteryCap(s));
            return { stored: Math.max(0, all - lost), made: made + gives * ms - lost };
        }

        /** Writes down what's in the batteries now, before something about the power changes. */
        function chargeUp(s) {
            Object.assign(s.power, powerAt(s, s.time), { at: s.time });
        }

        /** The power's turn at s.time: which greenhouses have light now, and when that can change next. */
        function powerTurn(s) {
            const { power, greenhouses } = s;
            chargeUp(s);
            power.gives = givesAt(s, s.time);
            power.resting = s.time >= s.lastAction + CONFIG.lampsAwayMs;
            let [uses, before] = [0, 0]; // what the ones that are switched on so far use, and their reserves
            let [used, lastBefore, darkAt] = [0, 0, 0]; // what the lit ones use, what's before the last of them, and what the first dark one gets its light back at
            const isLit = greenhouses.map((house) => {
                if (!house.on || power.resting) return false;
                const reserve = reserveOf(house);
                uses += usesOf(house);
                const lit = uses <= power.gives || power.stored >= before + reserve || (house.lit && power.stored > before);
                if (lit) [used, lastBefore] = [used + usesOf(house), before];
                else if (darkAt === 0) darkAt = before + reserve;
                before += reserve;
                return lit;
            });
            if (greenhouses.some((house, n) => house.on && !power.resting && house.lit && !isLit[n])) power.ranOut = s.time;
            const changed = greenhouses.filter((house, n) => house.lit !== isLit[n]);
            for (const house of changed) for (const i of glassTiles(s, house.at, house.shape)) settle(s, i); // before their light changes
            greenhouses.forEach((house, n) => { house.lit = isLit[n]; });
            if (changed.length > 0) s.drones.forEach((drone) => wake(drone, s.time + 1)); // crops can be ripe sooner now, or need water

            const more = power.gives - used;
            const isIdle = uses === 0 && power.stored === batteryCap(s); // then nothing happens before the player does something
            power.next = isIdle || power.panel + power.turbine === 0 ? 0 : weatherEnd(s.time);
            let at = 0;
            if (more < 0) at = s.time + Math.ceil((power.stored - lastBefore) / -more); // the last one with light goes dark
            else if (more > 0 && darkAt > 0 && darkAt <= batteryCap(s)) at = s.time + Math.ceil((darkAt - power.stored) / more); // or the first one without gets it back
            if (at > 0) power.next = power.next === 0 ? at : Math.min(power.next, at);
        }

        /** When the power has its next turn, by that time: at power.next, or when nobody has been there for so long that the lamps go out. Infinity for not before that. */
        function powerNext(s, to) {
            const { next, resting } = s.power;
            const rests = s.lastAction + CONFIG.lampsAwayMs;
            const restAt = !resting && rests <= to && s.greenhouses.some((house) => house.on) ? rests : Infinity;
            return next > 0 && next <= Math.min(to, s.lastAction + CONFIG.powerAwayMs) ? Math.min(next, restAt) : restAt;
        }

        /** How much has to be in the batteries before greenhouse n, which is on but dark, gets its light back, in kW times ms, or 0 when it's off or has light. Only here, for the page. */
        function comesOnAt(s, n) {
            const house = s.greenhouses[n];
            return house.on && !house.lit ? s.greenhouses.slice(0, n + 1).reduce((sum, one) => sum + (one.on ? reserveOf(one) : 0), 0) : 0;
        }

        /**
         * What the power does from now on, if the player stays and changes nothing (only here: the page shows it): {fullAt, darkAt, lightAt}, when the
         * batteries are full, when the first greenhouse goes dark and when one that's dark gets its light, or null for the ones that don't
         * happen within that many ms. The weather to come is known, so this is what will happen.
         */
        function powerAhead(s, ms) {
            const ahead = { ...s, tiles: [], drones: [], lastAction: s.time + ms, power: { ...s.power }, greenhouses: s.greenhouses.map((house) => ({ ...house })) };
            const found = { fullAt: null, darkAt: null, lightAt: null };
            const cap = batteryCap(s);
            powerTurn(ahead);
            for (let turns = 0; turns < 500 && ahead.power.next > 0 && ahead.time < s.time + ms; turns++) {
                const more = ahead.power.gives - usedNow(ahead);
                const full = more > 0 ? ahead.time + Math.ceil((cap - ahead.power.stored) / more) : Infinity;
                if (cap > 0 && full <= ahead.power.next) found.fullAt ??= full;
                const lit = ahead.greenhouses.filter((house) => house.lit).length;
                ahead.time = ahead.power.next;
                powerTurn(ahead);
                const now = ahead.greenhouses.filter((house) => house.lit).length;
                if (now < lit) found.darkAt ??= ahead.time;
                if (now > lit) found.lightAt ??= ahead.time;
            }
            return found;
        }

        // ----- Weather (the numbers are explained at HBHUB_FARM_WEATHER in farm.php). It's the same for everyone, like the hot
        // crop: the time is cut into weatherMs pieces, and each one has its weather by luck, or else the one before it, so it
        // comes in spells. So the page can show what's coming. Three kinds do something:
        // - Drought: watered soil dries droughtDry times as fast. That's worked out when it's watered (dryAt()), as the
        //   weather to come is known, so nothing has to happen when one starts.
        // - Rain: every tile is wet until the rain is over, and then dries as if it was watered right then. At the start of
        //   each piece of rain (weatherTurn()) every tile gets that, and a tile that's new then gets it too (openTiles()). Not
        //   the ones in a greenhouse, where drought and sun don't do anything either.
        // - Sun: crops grow sunSpeed more each ms. At the start of each sunny piece the crops are settled and sunUntil is
        //   set to its end, which grownAt() and ripeAt() count like the growth boost.
        // Rain and sun change how fast crops grow, so advance() takes each piece's start in turn with the drones and the
        // market, and wakes the drones. It stands still weatherAwayMs after the last move (a year away would be 17,520 turns),
        // and goes on from the next move with the weather then.
        // Day and night are the real ones in Denmark (CONFIG.sun), also for someone who isn't there, as it's the same for everyone.
        // While the sun is down each kind of weather is its atNight instead, so there's no sun or drought then, and a piece of
        // weather that's going on at sunrise or sunset is cut in two there. farmScene.js draws the dark.

        const sunKept = new Map(); // each day's sunTimes(), as they're asked for all the time while a long time away is played

        /** When the sun comes up and goes down on the day (in UTC) of that time: [rise, set], both on whole minutes. */
        function sunTimes(at) {
            const day = Math.floor(at / DAY_MS) * DAY_MS;
            if (!sunKept.has(day)) sunKept.set(day, sunTimesOf(day));
            return sunKept.get(day);
        }

        function sunTimesOf(day) {
            const rows = CONFIG.sun.length;
            const part = Math.floor(CONFIG.yearMs / rows);
            const into = (day + DAY_MS / 2) % CONFIG.yearMs; // at noon
            const row = Math.floor(into / part);
            const past = into % part;
            return CONFIG.sun[row].map((from, n) => day + 60000 * Math.floor((from * (part - past) + CONFIG.sun[(row + 1) % rows][n] * past) / part));
        }

        /** Whether the sun is up at that time. */
        function isDay(at) {
            const [rise, set] = sunTimes(at);
            return at >= rise && at < set;
        }

        /** When the sun comes up or goes down next after that time. */
        function sunTurn(at) {
            const [rise, set] = sunTimes(at);
            return at < rise ? rise : at < set ? set : sunTimes(at + DAY_MS)[0];
        }

        const WEATHER_IDS = Object.keys(WEATHER);

        /** The weather at that time: an id of CONFIG.weather. A piece keeps the weather of the one before it weatherStay times in 100, up to weatherSpell pieces back, and at night it's what that kind is then. */
        function weatherOf(at) {
            let piece = Math.floor(at / CONFIG.weatherMs);
            for (let back = 0; back < CONFIG.weatherSpell && roll(CONFIG.weatherSeed, piece, SALT_WEATHER_STAY, 100) < CONFIG.weatherStay; back++) piece--;
            let left = roll(CONFIG.weatherSeed, piece, SALT_WEATHER, 100);
            const kind = WEATHER_IDS.find((id) => (left -= WEATHER[id].chance) < 0);
            return isDay(at) ? kind : WEATHER[kind].atNight ?? kind;
        }

        /** The weather as that player has it: as when it's cloudy, until they have been shown there's more than that. */
        const weatherFor = (s, at) => (isShown(s, 'weather') ? weatherOf(at) : isDay(at) ? 'clear' : WEATHER.clear.atNight);

        /** When the piece of weather at that time is over: the start of the next one, or sunrise or sunset when that comes first. */
        const weatherEnd = (at) => Math.min((Math.floor(at / CONFIG.weatherMs) + 1) * CONFIG.weatherMs, sunTurn(at));

        /** When soil that's wet for ms from that time dries, with a drought taking it droughtDry times as fast. */
        function dryAt(from, ms) {
            let at = from;
            let left = ms;
            for (;;) {
                const end = weatherEnd(at);
                const speed = weatherOf(at) === 'drought' ? CONFIG.droughtDry : 1;
                if (left <= speed * (end - at)) return at + Math.ceil(left / speed);
                left -= speed * (end - at);
                at = end;
            }
        }

        /** Waters tile i now. Soil that's wetter already, from the rain, stays so. */
        function water(s, i) {
            settle(s, i);
            s.tiles[i].wetUntil = Math.max(s.tiles[i].wetUntil, roofOf(s, i) === OPEN && isShown(s, 'weather') ? dryAt(s.time, CONFIG.waterMs) : s.time + CONFIG.waterMs);
        }

        /** The weather's turn at s.time: the start of a piece, or the first move after it stood still. */
        function weatherTurn(s) {
            const kind = weatherOf(s.time);
            const end = weatherEnd(s.time);
            s.weatherAt = end;
            if (!isShown(s, 'weather')) return;
            if (kind !== 'rain' && kind !== 'sun') return;
            settleAll(s);
            if (kind === 'sun') {
                s.sunUntil = end;
            } else {
                const wet = dryAt(end, CONFIG.waterMs);
                s.tiles.forEach((tile, i) => { if (tile && roofOf(s, i) === OPEN) tile.wetUntil = Math.max(tile.wetUntil, wet); });
            }
            s.drones.forEach((drone) => wake(drone, s.time + 1)); // crops can be ripe sooner
        }

        // ----- Golden crops

        /** Sets when the next one is due, counted from that time. */
        function nextGolden(s, from) {
            const [least, most] = CONFIG.goldenWait;
            s.golden = null;
            s.goldenAt = from + least + roll(s.seed, s.goldens, SALT_GOLDEN_WAIT, most - least + 1);
        }

        /**
         * Turns a ripe tile golden when one is due by that time. Nothing ripe then means the first one to get ripe. A tile
         * of a giant pumpkin is ripe once the whole giant is (readyAt()). None come once the player has been away for
         * goldenAwayMs (apply() starts them again). look: lookOf().
         */
        function goldenBy(s, time, look) {
            if (!isShown(s, 'golden')) return false;
            const to = Math.min(time, s.lastAction + CONFIG.goldenAwayMs);
            if (s.goldenAt > to || (look.first ?? 0) > to) return false;
            const ripe = [];
            let at = Infinity;
            look.first = Infinity;
            s.tiles.forEach((tile, i) => {
                if (!tile || tile.crop === null) return;
                const ready = readyBy(s, i, look);
                look.first = Math.min(look.first, ready);
                const since = Math.max(s.goldenAt, ready);
                ripe.push([i, since]);
                at = Math.min(at, since);
            });
            if (at > to) return false;
            const tiles = ripe.filter(([, since]) => since <= at);
            let kind = roll(s.seed, s.goldens, SALT_GOLDEN_KIND, 100);
            s.golden = {
                tile: tiles[roll(s.seed, s.goldens, SALT_GOLDEN_TILE, tiles.length)][0],
                kind: Object.keys(CONFIG.goldenKinds).find((id) => (kind -= CONFIG.goldenKinds[id]) < 0),
                until: at + (isDay(at) ? CONFIG.goldenMs : CONFIG.goldenNightMs), // at night the fireflies show the way to it, which takes a bit longer
            };
            s.goldens++;
            return true;
        }

        /** What a golden crop pays in coins: what the player earns in goldenWorthMs, or what the crops in the ground are worth in that time when it's more. */
        function goldenCoins(s) {
            let coins = 0;
            for (const tile of s.tiles) {
                if (!tile || tile.crop === null || isDead(tile)) continue;
                const crop = CROPS[tile.crop];
                const count = Math.floor((crop.count[0] + crop.count[1]) / 2);
                coins += Math.floor(crop.sells * count * CONFIG.goldenWorthMs / (crop.regrow ?? crop.grow));
            }
            return Math.max(CONFIG.goldenLeast, coins, income(s, CONFIG.goldenWorthMs));
        }

        /** Gives the golden crop's reward: {kind, coins}. */
        function catchGolden(s) {
            const { kind } = s.golden;
            let coins = 0;
            s.caught++;
            s.nightCaught += isDay(s.time) ? 0 : 1;
            stick(s, s.tiles[s.golden.tile].crop, 'golden');
            if (kind === 'coins') {
                coins = goldenCoins(s);
                gain(s, coins);
            } else if (kind === 'growth') {
                settleAll(s);
                s.growthUntil = s.time + CONFIG.goldenGrowthMs;
            } else {
                s.priceUntil = s.time + CONFIG.goldenPriceMs;
            }
            nextGolden(s, s.time);
            return { kind, coins };
        }

        // ----- Crows (the numbers are explained at HBHUB_FARM_CROW_WAIT in farm.php). Like the golden crops, one lands on a
        // ripe tile when it's due (crowBy()), at crowAt or the first moment after it that something is ripe, and none come
        // once the player has been away for crowAwayMs. It sits there until crow.until, and the player
        // can shoo it away before then (the move "m") for a few coins. Otherwise it eats the crop then (peck(), which
        // advance() does at that time, as it changes the tile): it's gone as if it was harvested, but nothing goes in the
        // silo. If the crop has been harvested or dug up before that, the crow only flies off (hasCrow() is false then). The
        // next one is due crowWait after that, whichever way it left. A giant pumpkin is too big for a crow: none land on
        // one, and one sitting on a pumpkin that has become part of a giant since only flies off too (isSafe()). A giant of
        // Giant Growth is too big for them as well, and neither crows nor moles get into a greenhouse.
        //
        // Three things keep crows away, and each time the next one is due crowWait later, as after any other:
        // - A scarecrow: of the crows that would land on a tile up to scarecrowRange tiles from one (isGuarded()),
        //   scarecrowStops in 100 turn back, by luck. More of them close to the same tile don't help more, and a crow that
        //   has landed isn't afraid of one that's put down.
        // - A drone in the air: one that flies within crowScare tiles of the crow scares it off (flew()), on its way to a job
        //   or to and from the barn, where the chargers are. A crow doesn't land that close to one hovering over its last
        //   tile, or to the tile one is on its way to, either. The crop is safe, but nobody gets the coins for shooing it.
        // - The crop itself, when it has the gene for it (see "The DNA Lab"): it turns back as many as a scarecrow, or all.

        //
        // ----- Moles come instead of the crows while the sun is down (isDay()), so there's one pest at a time: crowAt is
        // when the next one of either is due, and what time of day it is then decides which it is (pestBy()). The wait is moleWait
        // when the last one left at night, which is longer than crowWait, and crowWait when it left by day (nextCrow()). A mole
        // comes up at any crop that isn't dead or a giant, also one that isn't ripe, and digs it up at mole.until (digUp())
        // unless the player taps it before that (the move "m" too, for the same coins). Then the soil is as after the shovel, and
        // the drones plant there again. It doesn't care for scarecrows, drones or Bitter Leaves. When the crop goes away
        // under it, so does the mole (setCrop()). One that's there when the sun comes up or goes down finishes what it came for,
        // as a crow does, and one that's due but finds nothing before then is the other kind after it.

        /** Sets when the next crow is due, or the next mole when that's at night, counted from that time. The wait is a mole's when the sun is down at that time. */
        function nextCrow(s, from) {
            const [least, most] = isDay(from) ? CONFIG.crowWait : CONFIG.moleWait;
            s.crow = null;
            s.mole = null;
            s.crowAt = from + least + roll(s.seed, s.crows + s.moles, SALT_CROW_WAIT, most - least + 1);
        }

        /** Whether no crow or mole can get what's on tile i: it's in a greenhouse, or too big for them, as a giant of Giant Growth or part of a giant pumpkin. look: {of}, giants() once it's needed, kept for the next tile. */
        const isSafe = (s, i, look = {}) => houseOf(s, i) !== -1 || Boolean(s.tiles[i].dna?.titan) || (Boolean(CROPS[s.tiles[i].crop].giant) && (look.of ??= giants(s))[i] !== -1);

        /**
         * Lands a crow on a ripe tile when one is due by that time. Nothing ripe then means the first one to get ripe. Gives
         * back whether one came, also when it was kept away.
         */
        function crowBy(s, to) {
            const ripe = [];
            const look = {};
            let at = Infinity;
            s.tiles.forEach((tile, i) => {
                if (!tile || tile.crop === null || isSafe(s, i, look)) return;
                const since = Math.max(s.crowAt, ripeAt(s, i));
                ripe.push([i, since]);
                at = Math.min(at, since);
            });
            if (at > to) return false;
            const tiles = ripe.filter(([, since]) => since <= at);
            const tile = tiles[roll(s.seed, s.crows, SALT_CROW_TILE, tiles.length)][0];
            const turnsBack = (isGuarded(s, tile) && roll(s.seed, s.crows, SALT_SCARECROW, 100) < CONFIG.scarecrowStops)
                || roll(s.seed, s.crows, SALT_CROW_GENE, 100) < gene(s.tiles[tile], 'crows');
            s.crows++;
            if (turnsBack) {
                nextCrow(s, at);
            } else if (s.drones.some((drone) => drone.plug === -1 && passes(droneSpot(drone), droneSpot(drone), tile))) {
                s.scared++;
                nextCrow(s, at);
            } else {
                s.crow = { tile, until: at + CONFIG.crowMs };
            }
            return true;
        }

        /** Whether what's on tile i is something a mole digs up: any crop that's alive, not too big for it and not in a greenhouse. look: as in isSafe(). */
        const isDiggable = (s, i, look = {}) => Boolean(s.tiles[i]) && s.tiles[i].crop !== null && !isDead(s.tiles[i]) && !isSafe(s, i, look);

        /** A mole comes up at a crop, when one is due by that time and there's a crop. Gives back whether it did. */
        function moleBy(s, to) {
            const at = Math.max(s.crowAt, s.time + 1); // later when it had to wait for something to grow
            if (at > to) return false;
            const look = {};
            const tiles = [...s.tiles.keys()].filter((i) => isDiggable(s, i, look));
            if (tiles.length === 0) return false;
            s.mole = { tile: tiles[roll(s.seed, s.moles, SALT_MOLE_TILE, tiles.length)], until: at + CONFIG.moleMs };
            s.moles++;
            return true;
        }

        /**
         * The next crow or mole comes when it's due by that time: a crow by day and a mole at night. One that finds nothing
         * before the sun goes down or comes up is the other kind from then on, and so is one the player hasn't been told about yet.
         */
        function pestBy(s, time) {
            const to = Math.min(time, s.lastAction + CONFIG.crowAwayMs);
            while (!s.crow && !s.mole && s.crowAt <= to) { // again after one that was kept away
                const turn = sunTurn(s.crowAt);
                const by = Math.min(to, turn - 1);
                const isCrow = isDay(s.crowAt);
                if (isShown(s, isCrow ? 'crow' : 'mole') && (isCrow ? crowBy(s, by) : moleBy(s, by))) continue;
                if (turn > to) return;
                s.crowAt = turn;
            }
        }

        /** Whether a mole is digging at tile i at that time. */
        const hasMole = (s, i, at) => s.mole?.tile === i && s.mole.until > at && isDiggable(s, i);

        /** At mole.until: it digs up the crop on its tile, and a golden one with it. Only the soil is left, as after the shovel. */
        function digUp(s) {
            const i = s.mole.tile;
            nextCrow(s, s.time);
            if (!isDiggable(s, i)) return; // sick, wilted or part of a giant by now
            s.dugUp++;
            if (s.golden?.tile === i) nextGolden(s, s.time);
            setCrop(s, i, null, 0);
            s.drones.forEach((drone) => wake(drone, s.time + 1)); // the tile is work for them now
        }

        /** Whether tile i is in a scarecrow's range: up to scarecrowRange tiles from one, also diagonally, so in a square around it. */
        function isGuarded(s, i) {
            const range = CONFIG.scarecrowRange;
            for (let rows = -range; rows <= range; rows++) {
                for (let cols = -range; cols <= range; cols++) {
                    const n = beside(s, i, cols, rows);
                    if (n !== -1 && s.tiles[n].scarecrow) return true;
                }
            }
            return false;
        }

        const spotOf = (i) => [i % STRIDE, Math.floor(i / STRIDE)]; // [column, row]
        const droneSpot = (drone) => spotOf(drone.goal === -1 ? drone.tile : drone.goal); // the tile it's on, or on its way to
        const barnSpot = (s) => [-2, size(s)[1] - 1]; // where the barn's door and the chargers are, about (plugPlace() in farmScene.js)

        /**
         * Whether the straight line between two spots comes within crowScare tiles of tile i, so into the square that far
         * around it. In whole numbers: it doesn't when it's all on one side of the square, or passes outside its corners.
         */
        function passes(from, to, i) {
            const near = CONFIG.crowScare;
            const [col, row] = spotOf(i);
            const [x, y, toX, toY] = [from[0] - col, from[1] - row, to[0] - col, to[1] - row];
            if (Math.min(x, toX) > near || Math.max(x, toX) < -near || Math.min(y, toY) > near || Math.max(y, toY) < -near) return false;
            return Math.abs(x * toY - toX * y) <= near * (Math.abs(toX - x) + Math.abs(toY - y));
        }

        /** A drone flies from one spot to another now, which scares off a crow it comes close to. */
        function flew(s, from, to) {
            if (!s.crow || !passes(from, to, s.crow.tile)) return;
            if (!isRipe(s, s.crow.tile, s.time) || isSafe(s, s.crow.tile)) return; // it's leaving already, see peck()
            s.scared++;
            nextCrow(s, s.time);
        }

        /** Whether a crow sits on tile i at that time, on a crop it can eat. */
        const hasCrow = (s, i, at) => s.crow?.tile === i && s.crow.until > at && isRipe(s, i, at) && !isSafe(s, i);

        /** What shooing the crow off tile i pays: crowShare thousandths of what its crop sells for, and at least crowLeast. */
        function crowCoins(s, i) {
            const { sells, count: [least, most] } = CROPS[s.tiles[i].crop];
            return Math.max(CONFIG.crowLeast, Math.floor(sells * Math.floor((least + most) / 2) * CONFIG.crowShare / 1000));
        }

        /** At crow.until: the crow eats the crop it sits on, and a golden one with it. */
        function peck(s) {
            const i = s.crow.tile;
            nextCrow(s, s.time);
            if (!isRipe(s, i, s.time) || isSafe(s, i)) return; // harvested, dug up or part of a giant already
            s.pecked++;
            if (s.golden?.tile === i) nextGolden(s, s.time);
            harvested(s, i);
            s.drones.forEach((drone) => wake(drone, s.time + 1)); // the tile can be work for them now
        }

        // ----- Coins, the silo and selling

        /** Gives the player coins that aren't part of what the farm earns: a golden crop's, or they would make the next one pay more, and a chapter's reward. */
        function gain(s, coins) {
            s.coins += coins;
            s.earned += coins;
        }

        /** Gives the player coins the farm earned, which count for income(). */
        function earn(s, coins) {
            gain(s, coins);
            s.income = incomeNow(s);
            s.income.now += coins;
        }

        /**
         * s.income as it is at this time: the time is cut into pieces of incomeMs, and it has the number of the one it is now
         * (n), what has been earned in it (now), and what was in the one before.
         */
        function incomeNow(s) {
            const n = Math.floor(s.time / CONFIG.incomeMs);
            if (s.income.n === n) return { ...s.income };
            return { n, now: 0, before: s.income.n === n - 1 ? s.income.now : 0 };
        }

        /** What the player earns in ms, going by the last incomeMs: all of the piece it is now, and as much of the one before as is needed to fill it up. */
        function income(s, ms) {
            const { now, before } = incomeNow(s);
            const last = now + Math.floor(before * (CONFIG.incomeMs - s.time % CONFIG.incomeMs) / CONFIG.incomeMs);
            return Math.floor(last * ms / CONFIG.incomeMs);
        }

        const sumOf = (list) => Object.values(list).reduce((sum, count) => sum + count, 0);
        const siloCap = (s) => CONFIG.silo[has(s, 'silo')];
        const siloCount = (s) => sumOf(s.silo);

        // The barn: the seeds, the fertilizer and the sprinklers and scarecrows that aren't put down, together up to barnCap().
        // Buying stops at that, in the Shop and the Auto Trader. A sprinkler or scarecrow picked up again always fits,
        // like the silo's last harvest, and a game from before the barn can have more in it than there's room for: then
        // nothing more can be bought until it's used. All of it can be thrown out to make room (the move "j").
        const barnCap = (s) => CONFIG.barn[has(s, 'barn')];
        const barnCount = (s) => sumOf(s.seeds) + sumOf(s.fertilisers) + CONFIG.placed.reduce((sum, id) => sum + spare(s, id), 0);
        const barnRoom = (s) => Math.max(0, barnCap(s) - barnCount(s));
        const isUnlocked = (s, crop) => isOpen(s, crop) && (!CROPS[crop].stump || s.vines.won > 0); // that one opens when the heart has fallen
        const hasSeed = (s, crop) => (s.seeds[crop] ?? 0) > 0;
        /** Whether the Shop sells that fertilizer now: it has been unlocked, or the upgrade it needs has been bought. */
        const isOnSale = (s, fertiliser) => isOpen(s, fertiliser) && (!FERTILISERS[fertiliser].needs || has(s, FERTILISERS[fertiliser].needs) > 0);
        const tasty = (s, crop) => s.tasty[crop] ?? 0; // how many of them in the silo are (Flavour Feed)
        const poor = (s, crop) => s.poor[crop] ?? 0; // and how many are low quality (what's left of Purge Powder)

        /** Whether the market trades that crop: every one of them, but the one from the heart's stump only once the heart has fallen. */
        const isTraded = (s, crop) => !CROPS[crop].stump || s.vines.won > 0;

        /**
         * The crop that sells for more that day, the same for everyone. Only someone the market doesn't trade it with yet (isTraded())
         * has another one instead, when their game s is given.
         */
        function hotCrop(at, s = null) {
            const day = Math.floor(at / DAY_MS);
            const crop = CROP_IDS[roll(CONFIG.hotSeed, day, SALT_HOT, CROP_IDS.length)];
            return s === null || isTraded(s, crop) ? crop : FIRST_CROPS[roll(CONFIG.hotSeed, day, SALT_BERRY, FIRST_CROPS.length)];
        }

        /** What factory n pays for the crop, in thousandths of its usual price. */
        const factoryPrice = (s, n, crop) => Math.min(CONFIG.priceMost, ownPrice(s, n, crop) + s.stores[n][crop][2]);

        /** The factory that pays the most for the crop, which is the one that gets it. */
        function bestFactory(s, crop) {
            let best = -1;
            let most = -1;
            CONFIG.factories.forEach(({ uses }, n) => {
                const price = uses.includes(crop) ? factoryPrice(s, n, crop) : -1;
                if (price > most) [best, most] = [n, price];
            });
            return best;
        }

        /** The best price for the crop on the market, in thousandths of its usual one: what the other farms look at. */
        const marketPrice = (s, crop) => factoryPrice(s, bestFactory(s, crop), crop);

        // ----- The Collection Book (the numbers and what each sticker takes are at HBHUB_FARM_STICKERS in farm.php). Each crop
        // has a row of stickers. The first two are counted from s.picked, so an old save has them already, and the rest are
        // put in s.stickers the first time it happens, by the player or a drone: reap() gives tasty (when it really is
        // tasty in the silo), strain and titan, gather() gives patch (a giant pumpkin) and catchGolden() golden. With all
        // of its row, the crop sells for more from then on (priceBonus()). The page for the genes shows the ones
        // that are researched to the top, and the night's are counted from other parts of the save, but for the Moonmelon
        // harvested at night. Which of them are new to the player is only known by the page.

        /** Gives the player that crop's sticker, when it isn't in the book yet. */
        function stick(s, crop, id) {
            s.stickers[`${crop}.${id}`] = true;
        }

        /** The stickers that crop has in its row. */
        const rowOf = (crop) => Object.keys(CONFIG.stickers).filter((id) => !CONFIG.stickers[id].only || CROPS[crop][CONFIG.stickers[id].only] !== undefined);

        /** Whether the player has that sticker in the crop's row. */
        const hasSticker = (s, crop, id) => (id === 'harvested' ? (s.picked[crop] ?? 0) > 0
            : id === 'lots' ? (s.picked[crop] ?? 0) >= CONFIG.stickerLots[crop]
                : s.stickers[`${crop}.${id}`] !== undefined);

        /** Whether the player has every sticker in the crop's row, so that it sells for more. */
        const isRowFull = (s, crop) => rowOf(crop).every((id) => hasSticker(s, crop, id));

        /** How far the player is with a sticker of the night's page, and whether it's in the book. */
        const nightCount = (s, id) => (CONFIG.nightStickers[id].what ? s[CONFIG.nightStickers[id].what] : s.stickers[`night.${id}`] ? 1 : 0);
        const hasNightSticker = (s, id) => nightCount(s, id) >= (CONFIG.nightStickers[id].count ?? 1);

        /** The same for the page about the plant that got out, which is counted as the chapters' tasks are. */
        const vineCount = (s, id) => taskCount(s, CONFIG.vineStickers[id]);
        const hasVineSticker = (s, id) => vineCount(s, id) >= CONFIG.vineStickers[id].count;

        /** And for the page about the greenhouses. */
        const glassCount = (s, id) => taskCount(s, CONFIG.glassStickers[id]);
        const hasGlassSticker = (s, id) => glassCount(s, id) >= CONFIG.glassStickers[id].count;

        /** What the player gets in thousandths of the market's price: 1000, or more when the crop is hot or boosted, or its row in the Collection Book is full. */
        const priceBonus = (s, crop, at) => 1000 + (hotCrop(at, s) === crop ? CONFIG.hotBonus : 0) + (s.priceUntil > at ? CONFIG.goldenPriceBonus : 0)
            + (isRowFull(s, crop) ? CONFIG.stickerBonus : 0);

        /**
         * Sells up to count of them at that time, each one to the factory that pays the most by then, and gives back [the
         * coins, how many were sold]. The tasty ones go first, while the price is best, and the low quality ones last. least: it stops before one whose
         * price times the player's bonus (both in thousandths, priceBonus()) is under that, so 0 sells them all. The player
         * doesn't get the coins here, and nothing leaves the silo: that's sold(). Once the factory that pays the most is
         * full, one more changes nothing there, so all the rest sell at that price and are counted at once: a big silo holds
         * 100,000, and the page works out what it's worth all the time.
         */
        function sale(s, crop, count, at, least = 0) {
            const { sells } = CROPS[crop];
            const bonus = priceBonus(s, crop, at);
            const inSilo = s.silo[crop] ?? 0;
            const good = inSilo - poor(s, crop); // how many go before the low quality ones
            let thousandths = 0;
            let sold = 0;
            for (; sold < count; sold++) {
                const n = bestFactory(s, crop);
                const price = factoryPrice(s, n, crop);
                if (price * bonus < least) break;
                const extra = Math.floor(price * CONFIG.tastyBonus / 1000); // for a tasty one
                const less = Math.floor(price * CONFIG.poorLoss / 1000); // and for a low quality one
                const [stock, , , drift] = s.stores[n][crop];
                if (stock === CONFIG.stockFull && drift <= 0) {
                    const rest = count - sold;
                    thousandths += price * rest + extra * Math.max(0, Math.min(rest, tasty(s, crop) - sold)) - less * Math.max(0, Math.min(count, inSilo) - Math.max(sold, good));
                    sold = count;
                    break;
                }
                thousandths += price + (sold < tasty(s, crop) ? extra : 0) - (sold >= good && sold < inSilo ? less : 0);
                deliverOne(s, n, crop);
            }
            return [Math.floor(sells * thousandths * bonus / 1000000), sold];
        }

        /** Takes count of the crop that sale() sold out of the silo, the tasty ones first and the low quality ones last, and gives the player the coins. */
        function sold(s, crop, count, coins) {
            s.silo[crop] -= count;
            if (tasty(s, crop) > 0) s.tasty[crop] = Math.max(0, s.tasty[crop] - count);
            if (poor(s, crop) > s.silo[crop]) s.poor[crop] = s.silo[crop];
            earn(s, coins);
        }

        /** After count of the crop left the silo for something that doesn't care how good they are: the low quality ones went first, and the tasty ones last. */
        function takeWorst(s, crop, count) {
            if (poor(s, crop) > 0) s.poor[crop] = Math.max(0, s.poor[crop] - count);
            if (tasty(s, crop) > s.silo[crop]) s.tasty[crop] = s.silo[crop];
        }

        /**
         * What selling up to count of them at that time would do, without selling them (only here: the server doesn't need
         * it): {coins, sold: how many, price: the best price after it}. least: as in sale().
         */
        function trySale(s, crop, count, at, least = 0) {
            const after = { ...s, stores: structuredClone(s.stores) };
            const [coins, sold] = sale(after, crop, count, at, least);
            return { coins, sold, price: marketPrice(after, crop) };
        }

        /** What count of them would sell for at that time. */
        const saleValue = (s, crop, count, at) => trySale(s, crop, count, at).coins;

        /**
         * When that farm brings its next load, if it doesn't choose another crop before that: the time of one of the next
         * CONFIG.farmHarvest rounds, as in marketRound(). Only here too.
         */
        function nextLoad(s, n) {
            const { farmHarvest } = CONFIG;
            return s.roundAt + (farmHarvest - (s.rounds + n) % farmHarvest) % farmHarvest * CONFIG.marketMs;
        }

        /** The price of the next one of that thing in the shop, or null when there are no more. */
        const cost = (s, id) => CONFIG.shop[id].costs[has(s, id)] ?? null;

        /** The player has one more of that thing in the shop. */
        function get(s, id) {
            s.bought[id] = has(s, id) + 1;
            s.milestones[id + s.bought[id]] ??= s.played; // not again after one was thrown out
        }

        // ----- Progress (CONFIG.chapters and CONFIG.tree, explained at HBHUB_FARM_CHAPTERS and HBHUB_FARM_TREE in farm.php). The
        // game is in chapters, and each has tasks: once they're all done, the player can start the next one (the move
        // "chapter"), which opens more of the tree. What's in the tree is unlocked for coins (the move "unlock"), after what
        // it needs. Some of it is upgrades, which the player then has (s.bought), and the rest is what the Shop sells from
        // then on (s.opened): seeds, fertilizer, drones, and things to put down on the farm. The tasks are counted from the rest
        // of the game, and only what's done after the chapter began counts, so all that's saved about them is what it was then (s.since). After the last chapter, s.chapter is one more than there are, so
        // a player who has done everything goes on in the next one that's added.

        /** Whether the player can have that thing in the shop, crop, fertilizer, kind of drone...: it has been unlocked, or it isn't in the tree. Not for an upgrade, which isn't opened but bought (has()). The Weeder comes when the player has been told about it. */
        const isOpen = (s, id) => (id === 'weeder' ? isShown(s, 'weeder') : isKey(s.opened, id) || !isKey(CONFIG.tree, id));

        /** Whether that part of the tree is an upgrade, with a price for each level in the shop. */
        const isUpgrade = (id) => CONFIG.tree[id].cost === undefined;

        /** Whether that part of the tree has been unlocked, an upgrade by buying its first level. */
        const isReached = (s, id) => (isUpgrade(id) ? has(s, id) > 0 : isKey(s.opened, id));

        /** What unlocking that part of the tree costs, or an upgrade's next level. null when there's nothing more to get. */
        function unlockCost(s, id) {
            if (isUpgrade(id)) return cost(s, id);
            return isKey(s.opened, id) ? null : CONFIG.tree[id].cost;
        }

        /** Why that part of the tree can't be unlocked now, or null when it can. */
        function cantUnlock(s, id) {
            const price = unlockCost(s, id);
            if (price === null || isGone(s, id)) return 'soldOut';
            if (CONFIG.tree[id].chapter > s.chapter) return 'laterChapter';
            if (!isFree(s) && !CONFIG.tree[id].needs.every((other) => isReached(s, other))) return 'needsOther';
            return s.coins < price ? 'coins' : null;
        }

        /** How much the player has ever done of what a task, a sticker or a talk counts. For a chapter's tasks it's chapterCount(). */
        const taskCount = (s, { what, id }) => ({
            picked: () => s.picked[id] ?? 0,
            bought: () => has(s, id),
            caught: () => s.caught,
            drones: () => s.dronesMade,
            jobs: () => sumOf(s.droneDone),
            contracts: () => s.contracted.done,
            traded: () => s.traded.sold,
            research: () => researchedLevels(s),
            strains: () => s.strainsMade,
            farms: () => s.owned.length,
            made: () => s.made[id] ?? 0,
            dishes: () => GOOD_IDS.reduce((sum, one) => sum + (GOODS[one].dish ? s.made[one] ?? 0 : 0), 0),
            goodsContracts: () => s.contracted.goods,
            sprout: () => Math.min(1, s.vines.pulled),
            vines: () => s.vines.cut,
            roots: () => s.vines.pulled,
            heart: () => (s.vines.won > 0 ? 1 : 0),
            gene: () => researched(s, id),
            greenhouses: () => Math.max(s.greenhouses.length, s.housesMost), // one that's taken down still counts
            power: () => Math.floor(powerAt(s, s.time).made / CONFIG.kwh),
        })[what]();

        /** What the save calls a task in s.since: what it counts, and of what. */
        const taskKey = ({ what, id }) => (id ? `${what}.${id}` : what);

        /** How far the player is with a task of the chapter they're in: what they've done since it began, which can be more than it takes. */
        const chapterCount = (s, task) => Math.max(0, taskCount(s, task) - (s.since[taskKey(task)] ?? 0));

        /** The chapter the player is in begins: remembers what they had done of its tasks before it, which doesn't count. */
        function beginChapter(s) {
            s.since = {};
            for (const task of CONFIG.chapters[s.chapter - 1]?.tasks ?? []) {
                const count = taskCount(s, task);
                if (count > 0) s.since[taskKey(task)] = count;
            }
        }

        /** Whether every task of the chapter the player is in is done. Never after the last chapter, where there are none. */
        const isChapterDone = (s) => CONFIG.chapters[s.chapter - 1]?.tasks.every((task) => chapterCount(s, task) >= task.count) ?? false;

        // ----- The market: the factories, the other farms and the prices. The numbers are explained at HBHUB_FARM_MARKET_MS
        // in farm.php

        /** How big every storage is by now, in thousandths of its size in a new game: it grows with each round. */
        const marketSize = (s) => Math.min(CONFIG.marketMost, 1000 + s.rounds * CONFIG.marketGrows);

        /**
         * How much factory n wants of the crop, in thousandths: what's missing in its storage, more when it has waited long,
         * and more or less as its demand drifts.
         */
        function demand(s, n, crop) {
            const [stock, waited, , drift] = s.stores[n][crop];
            return Math.max(0, Math.min(CONFIG.stockFull, CONFIG.stockFull - stock + waited + drift));
        }

        /** What factory n would pay for the crop if it was the only one: as little as its demand lets it. */
        const ownPrice = (s, n, crop) => CONFIG.priceLeast + Math.floor(CONFIG.priceDemand * demand(s, n, crop) / CONFIG.stockFull);

        /**
         * Puts that many thousandths of the crop in factory n's storage. What there's no room for goes to its big order, and
         * is gone when it has none.
         */
        function deliver(s, n, crop, amount) {
            const store = s.stores[n][crop];
            const over = Math.max(0, store[0] + amount - CONFIG.stockFull);
            store[0] += amount - over;
            if (store[3] > 0) store[3] = Math.max(0, store[3] - over);
        }

        /**
         * Puts one of the crop from the player in factory n's storage. In a market that has grown it can fill less than a
         * thousandth, so what's left over is kept for the next one: selling one at a time fills as much as selling them all.
         */
        function deliverOne(s, n, crop) {
            const size = marketSize(s);
            const store = s.stores[n][crop];
            const part = store[4] + CROPS[crop].fills * 1000;
            store[4] = part % size;
            deliver(s, n, crop, Math.floor(part / size));
        }

        /** How many of the other farms sell the crop. */
        const sellers = (s, crop) => s.farms.filter((id, n) => cropsOf(s, n).includes(crop)).length;

        /** The market of a new game: the farms spread evenly, and every storage as full as the others, so every price is the usual one. */
        function openMarket(s) {
            const first = roll(s.seed, 0, SALT_MARKET_START, FIRST_CROPS.length);
            s.farms = CONFIG.farms.map((farm, n) => FIRST_CROPS[(first + n) % FIRST_CROPS.length]);
            s.factories = CONFIG.factories.map(({ uses: all }, n) => {
                const uses = all.filter((id) => FIRST_CROPS.includes(id));
                const start = roll(s.seed, n + 1, SALT_MARKET_START, uses.length);
                return Array.from({ length: CONFIG.factoryNeeds }, (_, need) => uses[(start + need) % uses.length]);
            });
            s.stores = CONFIG.factories.map(({ uses }) => Object.fromEntries(uses.map((id) => [id, [CONFIG.stockStart, 0, 0, 0, 0]])));
            s.pricesBefore = Object.fromEntries(CROP_IDS.map((id) => [id, marketPrice(s, id)]));
            s.prices = Object.fromEntries(CROP_IDS.map((id) => [id, []]));
        }

        /** Moves every factory's demand for each of its crops a bit away from what's missing in its storage, or back towards it. */
        function drift(s, counter) {
            let luck = counter; // one number for each storage, in the order of CONFIG.factories: a save's own order can be another
            CONFIG.factories.forEach(({ uses }, n) => {
                for (const id of uses) {
                    const store = s.stores[n][id];
                    const back = Math.floor(Math.abs(store[3]) * CONFIG.driftBack / 1000);
                    let moved = store[3] + (store[3] > 0 ? -back : back);
                    moved += roll(s.seed, luck, SALT_DRIFT, 2 * CONFIG.driftStep + 1) - CONFIG.driftStep;
                    moved += [CONFIG.rush, -CONFIG.rush][roll(s.seed, luck, SALT_RUSH, 2 * CONFIG.rushRounds)] ?? 0;
                    store[3] = Math.max(-CONFIG.rush, Math.min(CONFIG.rush, moved));
                    luck++;
                }
            });
        }

        /**
         * The end of a round: how long each factory has waited for its crops, and what it pays over its own price to get
         * them before the others do. They all look at the prices from before any of them changes.
         */
        function outbid(s) {
            const prices = s.stores.map((store, n) => Object.fromEntries(Object.keys(store).map((id) => [id, factoryPrice(s, n, id)])));
            s.stores.forEach((list, n) => {
                for (const [id, store] of Object.entries(list)) {
                    store[1] = Math.min(CONFIG.waitMax, Math.max(0, store[1] + (store[0] < CONFIG.stockLow ? CONFIG.waitStep : -CONFIG.waitStep)));
                    if (demand(s, n, id) < CONFIG.demandHigh) {
                        store[2] = Math.floor(store[2] / 2);
                        continue;
                    }
                    const own = ownPrice(s, n, id);
                    const others = Math.max(0, ...prices.map((one, other) => (other === n ? 0 : one[id] ?? 0)));
                    store[2] = others > own ? others + CONFIG.priceOutbid - own : 0;
                }
            });
        }

        /**
         * One round, at s.roundAt. The farms pick a crop by the prices from before it, and the ones with a harvest bring it
         * one at a time, so each one sees what the last one did to the prices.
         */
        function marketRound(s) {
            const counter = s.rounds * CONFIG.marketStride;
            s.pricesBefore = Object.fromEntries(CROP_IDS.map((id) => [id, marketPrice(s, id)]));
            for (const id of CROP_IDS) {
                s.prices[id].push(s.pricesBefore[id]);
                if (s.prices[id].length > CONFIG.pricesKept) s.prices[id].shift();
            }
            const chances = CROP_IDS.map((id) => (isTraded(s, id) ? Math.max(1, s.pricesBefore[id] - CONFIG.farmLeast) ** 2 : 0));

            CONFIG.factories.forEach(({ uses }, n) => {
                if (roll(s.seed, counter + n, SALT_FACTORY, CONFIG.factoryRounds) !== 0) return;
                const needs = s.factories[n];
                const others = uses.filter((id) => !needs.includes(id) && isTraded(s, id));
                const next = others[roll(s.seed, counter + n, SALT_FACTORY_CROP, others.length)];
                s.factories[n] = [...needs.slice(1), next]; // it has what it needed of the one it has needed the longest
            });
            s.stores.forEach((list, n) => {
                for (const [id, store] of Object.entries(list)) {
                    if (!isTraded(s, id)) continue; // or its price would only go up until the market opens for it
                    store[0] -= Math.floor(store[0] * CONFIG.factoryUses[s.factories[n].includes(id) ? 1 : 0] / 1000);
                }
            });

            drift(s, counter);

            CONFIG.farms.forEach((farm, n) => {
                const avoids = avoidsOf(s, n);
                const hasToChange = avoids.includes(s.farms[n]); // it was asked to stay out of what it grows
                if (!hasToChange && roll(s.seed, counter + n, SALT_FARM, CONFIG.farmRounds) !== 0) return;
                const own = chances.map((chance, k) => (avoids.includes(CROP_IDS[k]) ? 0 : chance));
                let left = roll(s.seed, counter + n, SALT_FARM_CROP, own.reduce((sum, chance) => sum + chance, 0));
                s.farms[n] = CROP_IDS[own.findIndex((chance) => (left -= chance) < 0)];
            });
            s.farms.forEach((id, n) => {
                if ((s.rounds + n) % CONFIG.farmHarvest !== 0) return;
                const owned = s.owned.find((one) => one.farm === n);
                if (owned && !isAsBefore(owned)) {
                    bringLoad(s, owned);
                    return;
                }
                const factory = bestFactory(s, id);
                if (owned) { // the player's part, at the price from before the load lowers it
                    const coins = commissionOf(loadWorth(s, id, factoryPrice(s, factory, id)));
                    owned.got += coins;
                    earn(s, coins);
                }
                deliver(s, factory, id, CONFIG.farmLoad);
            });

            outbid(s);
            goodsRound(s, counter);
            s.rounds++;
            s.roundAt += CONFIG.marketMs;
        }

        // ----- Buying farms (the move "q"; the numbers are explained at HBHUB_FARM_BUYOUT_COSTS in farm.php). Once the
        // player has unlocked it under Progress (isBuyoutOpen()), the other farms can be bought, each for the next of buyoutCosts, and s.owned
        // has the ones that are. A bought farm goes on as before: it picks its crop and brings its loads to the factory that
        // pays the most, like the others. For each load the player gets commission ten-thousandths of what it sells for, in
        // marketRound(), so it stands still with the market. The coins count as earned, as they're the farm's harvest. The
        // player can ask each bought farm to stay out of up to CONFIG.avoidsMost crops (the move "avoid"), so it doesn't sell what they live off
        // themselves: it never picks those, and if it grows one of them, it picks another in the next round, before its next load.

        const isFarmOwned = (s, n) => s.owned.some((one) => one.farm === n);
        const isBuyoutOpen = (s) => isOpen(s, 'buyout');

        /** The crops farm n stays out of, as the player asked it to: none for one they haven't bought. */
        const avoidsOf = (s, n) => s.owned.find((one) => one.farm === n)?.avoids ?? [];
        const isPaintOpen = (s) => isOpen(s, 'paintShop'); // the android's paint jobs

        /** The price of the next farm bought, or null when there are no more. */
        const buyoutCost = (s) => CONFIG.buyoutCosts[s.owned.length] ?? null;

        /** What a load of the crop sells for at that price, in thousandths of its usual one: as many of them as farmLoad fills, which is more as the market grows. */
        const loadWorth = (s, crop, price) => Math.floor(CROPS[crop].sells * Math.floor(CONFIG.farmLoad * marketSize(s) / (CROPS[crop].fills * 1000)) * price / 1000);

        /** The player's part of what a bought farm's load sold for. */
        const commissionOf = (worth) => Math.floor(worth * CONFIG.commission / 10000);

        // ----- Running a bought farm (the moves "field", "house", "crew" and "least"; the numbers are explained at HBHUB_FARM_FIELD_PARTS in farm.php).
        // It's run by what the player has chosen, not by hand: nothing about its tiles is saved, and it only does something when it brings a load, in marketRound().
        // Its field has CONFIG.fieldParts parts, each with a crop the player chose or the one the farmer picks (s.farms, which goes on as before). A
        // farmer's part brings its part of an ordinary load, and a chosen one no more than what would really have grown there since the last load.
        // Greenhouses stand on the first parts, one on each, and what only grows under glass can only be chosen there. Each drone makes all of it a bit more.
        // With sellAt the farm keeps what pays less than that in its silo, up to CONFIG.farmKeeps loads of it, and then leaves the rest in the field.
        // What it keeps is sold a load at a time, so each one sees what the last did to the price. A farm where nothing has been
        // chosen goes on exactly as before (isAsBefore()). Amounts are in millionths of a storage, as a slow crop's part is a tiny bit of one.

        const isAsBefore = ({ field, drones, sellAt, kept }) => drones === 0 && sellAt === null && kept.length === 0 && field.every((crop) => crop === null);

        /** What a part of a farm's field brings at most each time. */
        const partMost = ({ drones }) => Math.floor(Math.floor(CONFIG.farmLoad * 1000 / CONFIG.fieldParts) * (100 + drones * CONFIG.farmDroneMore) / 100);

        /** What that part of the bought farm brings with that crop, or with the farmer's own pick when it's null. */
        function partLoad(one, crop) {
            const most = partMost(one);
            if (crop === null) return most;
            const { grow, count: [least, highest], fills, regrow = 0, times = 1 } = CROPS[crop];
            const grown = Math.floor(CONFIG.fieldTiles * (least + highest) * times * CONFIG.farmHarvest * CONFIG.marketMs * fills * 1000 / (2 * (grow + (times - 1) * regrow)));
            return Math.min(most, Math.floor(grown * (100 + one.drones * CONFIG.farmDroneMore) / 100));
        }

        /** What the bought farm harvests for its next load: [[crop, how much], ...], with the parts that have the same crop as one. */
        function fieldLoad(s, one) {
            const load = [];
            for (const crop of one.field) {
                const id = crop ?? s.farms[one.farm];
                const same = load.find(([other]) => other === id);
                if (same) same[1] += partLoad(one, crop);
                else load.push([id, partLoad(one, crop)]);
            }
            return load;
        }

        /** What that much of the crop sells for at that price, in thousandths of its usual one. */
        const amountWorth = (s, crop, amount, price) => Math.floor(Math.floor(Math.floor(CROPS[crop].sells * amount / CROPS[crop].fills) * marketSize(s) / 1000) * price / 1000000);

        /** The bought farm's turn to bring a load: it sells what pays enough, both the new harvest and what it kept, and keeps the rest. */
        function bringLoad(s, one) {
            const lots = one.kept.map(([crop, amount]) => [crop, amount, amount, 0]); // [crop, how much, how much of it that can be kept, how much is new]
            for (const [crop, amount] of fieldLoad(s, one)) {
                let lot = lots.find(([other]) => other === crop);
                if (!lot) lots.push(lot = [crop, 0, 0, 0]);
                lot[1] += amount;
                lot[2] = Math.max(lot[2], amount * CONFIG.farmKeeps);
                lot[3] = amount;
            }
            let coins = 0;
            for (const lot of lots) {
                const [crop, , , fresh] = lot;
                const load = Math.max(fresh, partMost(one));
                while (lot[1] > 0) {
                    const factory = bestFactory(s, crop);
                    const price = factoryPrice(s, factory, crop);
                    if (one.sellAt !== null && price < one.sellAt * 10) break;
                    const amount = Math.min(load, lot[1]);
                    coins += commissionOf(amountWorth(s, crop, amount, price));
                    deliver(s, factory, crop, Math.floor(amount / 1000));
                    lot[1] -= amount;
                }
            }
            one.got += coins;
            earn(s, coins);
            let room = partMost(one) * CONFIG.fieldParts * CONFIG.farmKeeps;
            one.kept = [];
            for (const [crop, left, most] of lots) {
                const amount = Math.min(left, most, room);
                if (amount > 0) one.kept.push([crop, amount]);
                room -= amount;
            }
        }

        /** How full the silo of a bought farm is, 0 to 1. Only here: it's for the picture and the popup. */
        const keptPart = (one) => Math.min(1, one.kept.reduce((sum, [, amount]) => sum + amount, 0) / (partMost(one) * CONFIG.fieldParts * CONFIG.farmKeeps));

        /** The crops farm n sells now: the farmer's own pick, or what the player chose for a bought one. */
        const cropsOf = (s, n) => [...new Set((s.owned.find((one) => one.farm === n)?.field ?? [null]).map((crop) => crop ?? s.farms[n]))];

        /** What that part of the bought farm would pay the player a load with that crop, at the price now. Only here. */
        const partPays = (s, one, crop) => commissionOf(amountWorth(s, crop ?? s.farms[one.farm], partLoad(one, crop), marketPrice(s, crop ?? s.farms[one.farm])));

        /** What farm n's next harvest pays the player, or would if they had bought it, at the prices now: 0 when nothing in it pays the lowest price. Only here. */
        function loadPays(s, n) {
            const one = s.owned.find(({ farm }) => farm === n);
            if (!one || isAsBefore(one)) return commissionOf(loadWorth(s, s.farms[n], marketPrice(s, s.farms[n])));
            return fieldLoad(s, one).reduce((sum, [crop, amount]) => {
                const price = marketPrice(s, crop);
                return one.sellAt !== null && price < one.sellAt * 10 ? sum : sum + commissionOf(amountWorth(s, crop, amount, price));
            }, 0);
        }

        /** Whether a bought farm can have greenhouses: once the player has unlocked something that only grows in one. */
        const isHouseOnSale = (s) => CROP_IDS.some((id) => CROPS[id].glass && isOpen(s, id));

        /** What the next greenhouse or drone there costs, or null when there are no more. */
        const farmHouseCost = (one) => CONFIG.farmHouseCosts[one.glass] ?? null;
        const farmDroneCost = (one) => CONFIG.farmDroneCosts[one.drones] ?? null;

        /** Why that crop can't be on that part of the bought farm's field, or null when it can. */
        function cantSow(s, one, part, crop) {
            if (!Number.isInteger(part) || part < 0 || part >= CONFIG.fieldParts) return 'cantSow';
            if (crop === null) return null;
            if (!isKey(CROPS, crop) || !isTraded(s, crop) || (CROPS[crop].glass && !isOpen(s, crop))) return 'cantSow';
            return CROPS[crop].glass && part >= one.glass ? 'needsHouse' : null;
        }

        // ----- The Auto Trader ('trader' in the shop). Right after each round of the market it sells what's in the silo of
        // every crop that pays at least s.sellAt percent of its usual price (null: it sells nothing), with the hot crop and a
        // golden crop's better prices but not tasty or low quality, one at a time, so it stops once its own selling has taken the price
        // under that. It leaves what the player keeps back of each (s.reserve), and sells the goods in the pantry the same way, at s.sellGoodsAt. Then it buys what's missing of each seed and fertilizer the player wants kept (s.keep: {id: how
        // many}), in the order of the Shop, as many as the coins and the room in the barn go to. s.traded counts what it did: {sold: crops, goods, got:
        // coins for both, spent: coins on seeds and fertilizer}. It changes the silo, the seeds and the fertilizer the drones
        // use, so advance() takes the rounds and the drones' turns in the order they happen, and the drones wake when it
        // did something. As it comes with the market's rounds, it stops when the market does, an hour after the last move.

        const keeps = (s) => [...CROP_IDS, ...s.strains.map(({ id }) => id), ...Object.keys(FERTILISERS)]; // what it can keep, in the order it buys them

        /** Whether that seed or fertilizer can be bought now, and so kept by the Auto Trader. */
        const canKeep = (s, id) => (isKey(FERTILISERS, id) ? isOnSale(s, id) : seedOf(s, id) !== null && isMade(s, id));

        /** The Auto Trader's turn, at s.time: sell, then buy. */
        function trade(s) {
            if (!has(s, 'trader')) return;
            let did = false;
            if (s.sellAt !== null) {
                for (const id of CROP_IDS) {
                    if (forSale(s, id) < 1) continue;
                    const [coins, count] = sale(s, id, forSale(s, id), s.time, s.sellAt * 10000);
                    if (count === 0) continue;
                    sold(s, id, count, coins);
                    s.traded.sold += count;
                    s.traded.got += coins;
                    did = true;
                }
            }
            if (s.sellGoodsAt !== null) {
                for (const id of GOOD_IDS) {
                    if (forSale(s, id) < 1) continue;
                    const [coins, count] = goodsSale(s, id, forSale(s, id), s.sellGoodsAt * 10);
                    if (count === 0) continue;
                    goodsSold(s, id, count, coins);
                    s.traded.goods += count;
                    s.traded.got += coins;
                }
                unload(s); // there may be room in the pantry now
            }
            for (const id of keeps(s)) {
                const isSeed = !isKey(FERTILISERS, id);
                const list = isSeed ? s.seeds : s.fertilisers;
                const missing = (s.keep[id] ?? 0) - (list[id] ?? 0);
                if (missing < 1 || !canKeep(s, id)) continue;
                const price = isSeed ? seedOf(s, id).price : FERTILISERS[id].price;
                const count = Math.min(price > 0 ? Math.min(missing, Math.floor(s.coins / price)) : missing, barnRoom(s));
                if (count === 0) continue;
                s.coins -= price * count;
                list[id] = (list[id] ?? 0) + count;
                s.traded.spent += price * count;
                did = true;
            }
            if (did) s.drones.forEach((drone) => wake(drone, s.time + 1)); // a silo with room, or new seeds or fertilizer, can be work for them
        }

        // ----- Goods (CONFIG.goods; the numbers are explained at HBHUB_FARM_GOODS in farm.php). The mill, the press and the
        // kitchen (CONFIG.machines, upgrades in the shop) each make one batch at a time, from a queue of their own that the
        // player fills (the move "make"). What a batch needs leaves the silo and the pantry when it's put in the queue, so nothing
        // that happens later can stop it. The machines go on while the player is away, until their queues are empty, and as a batch is
        // one time for advance() to stop at, it costs the same on any farm. How long it takes is worked out when it starts, so an upgrade
        // counts from the next one. A batch that hasn't started can be cancelled (the move "cancel"), and all of it comes back.
        // What's made goes in the pantry, which has a room of its own, or into a contract that needs it. Like the silo's last harvest, the last
        // batch always fits. When the pantry is full, the machine keeps the batch and stops (waits) until there's room: unload() is
        // called after everything that can make some, which is a move and the Auto Trader's sale.
        // The goods are sold with "v" as the crops are, but not to the factories: the shops want each of them by s.goodsWant, which a sale
        // takes down and each round of the market brings up again.

        const isGood = (id) => isKey(GOODS, id);
        const isLoose = (id) => isKey(CONFIG.loose, id);
        /** The list in the game that a crop, a good or something with a counter of its own (CONFIG.loose) is kept in. */
        const keptIn = (s, id) => (isGood(id) ? s.goods : isLoose(id) ? s.loose : s.silo);

        /** Takes count of that crop or good out for something that doesn't care how good they are, and gives back [how many of them were low quality, how many were tasty]. */
        function takeOut(s, id, count) {
            keptIn(s, id)[id] -= count;
            if (!isKey(CROPS, id)) return [0, 0];
            const before = [poor(s, id), tasty(s, id)];
            takeWorst(s, id, count);
            return [before[0] - poor(s, id), before[1] - tasty(s, id)];
        }

        const pantryCap = (s) => CONFIG.pantry[has(s, 'pantry')];
        const goodsCount = (s) => sumOf(s.goods);

        /** Whether there's somewhere to put a batch of the good: room for the first of it in the pantry, or a contract that still needs it. */
        const canShelve = (s, id) => goodsCount(s) < pantryCap(s) || contractNeeds(s, id) > 0;

        /** Whether the player can make that good: they have the machine and the recipe, and can grow, make or cut all that goes in it. */
        const canMake = (s, id) => has(s, GOODS[id].machine) > 0 && isOpen(s, id)
            && Object.keys(GOODS[id].needs).every((need) => (isGood(need) ? canMake(s, need) : isLoose(need) ? s.vines.plant !== null : isUnlocked(s, need)));

        /** Whether the player has any of the machines. */
        const hasMachine = (s) => CONFIG.machines.some((id) => has(s, id) > 0);

        /** How many batches there's room for in that machine's queue, with the one it's making. 0 without the machine. */
        const queueMost = (s, machine) => CONFIG.machineQueue[has(s, machine) - 1] ?? 0;

        /** How long a batch of the good takes now, in ms. */
        const batchMs = (s, id) => Math.floor(GOODS[id].ms * CONFIG.machineSpeed[Math.max(1, has(s, GOODS[id].machine)) - 1] / 100);

        /** The machine starts on the first batch in its queue, when it has nothing to do and there is one. */
        function startBatch(s, machine) {
            const it = s.machines[machine];
            if (it.doneAt !== 0 || !it.queue.length) return;
            it.from = s.time;
            it.doneAt = s.time + batchMs(s, it.queue[0].id);
        }

        /**
         * The batch that machine made is done: it goes on the shelf in the pantry, or into the contract, and the next one starts.
         * Without room for it, it waits in the machine (waits), until unload() finds some.
         */
        function finishBatch(s, machine) {
            const it = s.machines[machine];
            const { id } = it.queue[0];
            if (!canShelve(s, id)) {
                it.waits = true;
                return;
            }
            it.queue.shift();
            Object.assign(it, { from: 0, doneAt: 0, waits: false });
            s.goods[id] = (s.goods[id] ?? 0) + GOODS[id].makes; // the last batch always fits, as the last harvest in the silo
            s.made[id] = (s.made[id] ?? 0) + GOODS[id].makes;
            if (contractNeeds(s, id) > 0) fillContract(s);
            startBatch(s, machine);
        }

        /** The machines with a finished batch in them put it on the shelf, as far as there's room now. */
        function unload(s) {
            for (const machine of CONFIG.machines) if (s.machines[machine].waits) finishBatch(s, machine);
        }

        /**
         * The machine whose batch is done first, by that time, or null. One that waits for room isn't looked at here. At the
         * same moment the first in the list goes first.
         */
        function nextMachine(s, to) {
            let first = null;
            let at = to + 1;
            for (const machine of CONFIG.machines) {
                const { doneAt, waits } = s.machines[machine];
                if (doneAt !== 0 && !waits && doneAt < at) [first, at] = [machine, doneAt];
            }
            return first;
        }

        /** What the shops pay for the good now, in thousandths of its usual price. */
        const goodPrice = (s, id) => CONFIG.goodsLeast + Math.floor(CONFIG.goodsWanted * s.goodsWant[id] / CONFIG.goodsFull);

        /**
         * Sells up to count of the good, each one for what it pays by then, and gives back [the coins, how many were sold].
         * least: it stops before the price (in thousandths) is under that, so 0 sells them all. As sale(), it only changes what the
         * shops want: the rest is goodsSold(). Once they want no more, the rest sell at the lowest price.
         */
        function goodsSale(s, id, count, least = 0) {
            const { sells, fills } = GOODS[id];
            let thousandths = 0;
            let sold = 0;
            for (; sold < count; sold++) {
                const price = goodPrice(s, id);
                if (price < least) break;
                if (s.goodsWant[id] === 0) {
                    thousandths += price * (count - sold);
                    sold = count;
                    break;
                }
                thousandths += price;
                s.goodsWant[id] = Math.max(0, s.goodsWant[id] - fills);
            }
            return [Math.floor(sells * thousandths / 1000), sold];
        }

        /** Takes count of the good that goodsSale() sold out of the pantry, and gives the player the coins. */
        function goodsSold(s, id, count, coins) {
            s.goods[id] -= count;
            s.goodsSold.count += count;
            s.goodsSold.got += coins;
            earn(s, coins);
        }

        /** What count of them would sell for now, without selling them (only here: the server doesn't need it). */
        const goodsValue = (s, id, count) => goodsSale({ ...s, goodsWant: { ...s.goodsWant } }, id, count)[0];

        /** A round of the market: the shops want a bit more of every good again. counter is the round's luck. */
        function goodsRound(s, counter) {
            const [least, most] = CONFIG.goodsBack;
            GOOD_IDS.forEach((id, n) => {
                s.goodsWant[id] = Math.min(CONFIG.goodsFull, s.goodsWant[id] + least + roll(s.seed, counter + n, SALT_GOODS_BACK, most - least + 1));
            });
        }

        /** How many of that crop or good the Auto Trader and Sell all may sell: what there is, less what the player keeps back. */
        const forSale = (s, id) => Math.max(0, (keptIn(s, id)[id] ?? 0) - (s.reserve[id] ?? 0));

        // ----- Contracts ('truck' in the shop; the numbers are explained at HBHUB_FARM_CONTRACT_OFFERS in farm.php). With
        // the truck, the factories offer contractOffers contracts at a time, s.offers, each {factory, wants, pays, rounds}:
        // the factory's number, {crop: how many it orders}, the coins it pays in all and how many rounds it lasts. They stay
        // until the player takes one of them (the move "a"): it becomes s.contract, with {got, until} more: {crop: how many
        // have been delivered} and the round of the market it runs out at, the others are gone, and contractUpfront of its
        // coins are paid at once.
        // What the silo has of what it asks for goes straight into it when it's taken, and so does what the player and the
        // drones harvest from then on (reap()), until it has enough: only the rest goes in the silo, so a full one doesn't
        // stop those harvests (canStore()). The silo never has a crop the contract still needs. The rest of the coins are
        // paid once got is all of wants (fillContract()). A contract can ask for goods instead of crops, once the player can make some (newGoodsOffer()): they
        // go in from the pantry and the machines in the same way. Breaking it (the move "n") costs contractFine, and one that runs out only
        // has to pay back the upfront part. Either way what was delivered is gone. After it's over, s.offersAt is the round
        // the next offers come at. The player can also swap the offers for new ones (the move "fresh"), and s.freshAt is the
        // round they can do that again from, contractFresh after the last time. offersAt is looked at after each round of the market, before the Auto Trader, so it all
        // stands still with the market. s.contracted counts
        // them: {made, done, goods: how many of those were for goods, missed, broken, got: coins from the done ones, fines: coins paid for the broken ones}, where
        // made is how many have been drawn, which a new one's luck is worked out from.
        //
        // Reputation (the numbers are explained at HBHUB_FARM_REPUTATION_STEP in farm.php): each factory has its own,
        // s.reputation[n] = [was, at]: how full it was, in thousandths, from s.played = at on, the playing time it starts
        // falling at (or the last time it went down, when it was already falling). It goes up with each contract done for
        // that factory, and down when one of its contracts is broken or runs out. Its contracts are drawn bigger, longer
        // and better paid the fuller it is, so an offer keeps what it was drawn with. As it's counted in playing time, it
        // only falls while the player plays: time away doesn't count.

        /** How full factory n's reputation is now, in thousandths of a full one: what it was from playing time at on, less what it has fallen since. */
        function reputation(s, n) {
            const [was, at] = s.reputation[n];
            return Math.max(0, was - Math.floor(Math.max(0, s.played - at) * 1000 / CONFIG.reputationFallMs));
        }

        /**
         * Adds by to factory n's reputation (under 0 takes it off), from what it is now. Going up is a contract done for
         * it, so it waits reputationWaitMs of playing time again before it falls. Going down keeps what's left of that wait, or it
         * falls on from the new number.
         */
        function addReputation(s, n, by) {
            const now = reputation(s, n);
            const at = s.reputation[n][1];
            s.reputation[n] = by > 0 ? [Math.min(1000, now + by), s.played + CONFIG.reputationWaitMs] : [Math.max(0, now + by), Math.max(at, s.played)];
        }

        /** The crops a contract from factory n can ask for now, in the order it uses them: the ones the player can plant that aren't too slow. The ones that only grow in a greenhouse take one. */
        const contractCrops = (s, n) => CONFIG.factories[n].uses.filter((id) => isUnlocked(s, id) && CROPS[id].grow <= CONFIG.contractGrowMost && (!CROPS[id].glass || s.greenhouses.length > 0));

        /**
         * Draws a contract: from a factory that has crops to ask for (wheat is always open, so there is one), with 1 to
         * contractKinds of them, as big, as long and as well paid as that factory's reputation makes it. How many it asks for of a crop that
         * only grows in a greenhouse goes by the tiles in those, and of the others by the whole farm.
         */
        function newOffer(s) {
            const made = s.contracted.made++;
            const factories = CONFIG.factories.flatMap((factory, n) => (contractCrops(s, n).length ? [n] : []));
            const n = factories[roll(s.seed, made, SALT_CONTRACT, factories.length)];
            const crops = contractCrops(s, n);
            const kinds = 1 + roll(s.seed, made, SALT_CONTRACT_KINDS, Math.min(CONFIG.contractKinds, crops.length));
            const [cols, rows] = size(s);
            const [least, most] = CONFIG.contractTiles;
            const known = reputation(s, n);
            const big = 1000 + Math.floor(known * CONFIG.reputationSize / 1000); // thousandths of a contract with no reputation
            const wants = {};
            let worth = 0;
            for (let k = 0; k < kinds; k++) {
                const luck = made * CONFIG.contractKinds + k;
                const [id] = crops.splice(roll(s.seed, luck, SALT_CONTRACT_CROP, crops.length), 1);
                const field = CROPS[id].glass ? s.greenhouses.reduce((sum, house) => sum + glassSize(house), 0) : cols * rows;
                const tiles = Math.max(1, Math.floor(field * (least + roll(s.seed, luck, SALT_CONTRACT_SIZE, most - least + 1)) * big / 1000000));
                const { count: [fewest, mostCount], sells } = CROPS[id];
                wants[id] = tiles * Math.floor((fewest + mostCount) / 2);
                worth += sells * wants[id];
            }
            const pay = CONFIG.contractPay + Math.floor(known * CONFIG.reputationPay / 1000);
            return { factory: n, wants, pays: Math.floor(worth * pay / 1000), rounds: Math.floor(CONFIG.contractRounds * big / 1000) };
        }

        /** The goods a contract from factory n can ask for now: the ones it orders that the player can make. What's made from a greenhouse's crops takes one. */
        const contractGoods = (s, n) => CONFIG.factories[n].goods.filter((id) => canMake(s, id) && (s.greenhouses.length > 0 || !usesGlass(id)));

        /**
         * Draws a contract for goods, from a factory in factories (the numbers of the ones with goods to ask for), as big, as
         * long and as well paid as that one's reputation makes it. The batches are shared between the goods it asks for, as
         * one kitchen may have to make all of them.
         */
        function newGoodsOffer(s, factories) {
            const made = s.contracted.made++;
            const n = factories[roll(s.seed, made, SALT_GOODS_FACTORY, factories.length)];
            const goods = contractGoods(s, n);
            const kinds = 1 + roll(s.seed, made, SALT_GOODS_KINDS, Math.min(CONFIG.contractGoodsKinds, goods.length));
            const [least, most] = CONFIG.contractBatches;
            const known = reputation(s, n);
            const big = 1000 + Math.floor(known * CONFIG.reputationSize / 1000);
            const wants = {};
            let worth = 0;
            for (let k = 0; k < kinds; k++) {
                const luck = made * CONFIG.contractGoodsKinds + k;
                const [id] = goods.splice(roll(s.seed, luck, SALT_GOODS_WHICH, goods.length), 1);
                const batches = Math.max(1, Math.floor((least + roll(s.seed, luck, SALT_GOODS_BATCHES, most - least + 1)) * big / (1000 * kinds)));
                wants[id] = batches * GOODS[id].makes;
                worth += GOODS[id].sells * wants[id];
            }
            const pay = CONFIG.contractGoodsPay + Math.floor(known * CONFIG.reputationPay / 1000);
            return { factory: n, wants, pays: Math.floor(worth * pay / 1000), rounds: Math.floor(CONFIG.contractRounds * big / 1000) };
        }

        /**
         * The next contracts to choose from. One that asks for the same as another is drawn again, up to 10 times for
         * each in all: with only a few crops open there aren't that many different ones. Once the player can make goods that a
         * factory orders, the first one is for goods, and some of the others.
         */
        function newOffers(s) {
            s.offers = [];
            const asked = [];
            const forGoods = CONFIG.factories.flatMap((factory, n) => (contractGoods(s, n).length ? [n] : []));
            for (let tries = 1; s.offers.length < CONFIG.contractOffers; tries++) {
                const isForGoods = forGoods.length > 0 && (!s.offers.length || roll(s.seed, s.contracted.made, SALT_FOR_GOODS, 1000) < CONFIG.contractGoods);
                const offer = isForGoods ? newGoodsOffer(s, forGoods) : newOffer(s);
                const crops = Object.keys(offer.wants).sort().join();
                if (asked.includes(crops) && tries <= CONFIG.contractOffers * 10) continue;
                asked.push(crops);
                s.offers.push(offer);
            }
        }

        /** What a contract pays when it's taken, which is paid back if it runs out. */
        const contractUpfront = ({ pays }) => Math.floor(pays * CONFIG.contractUpfront / 1000);

        /** What it costs to break a contract. */
        const contractFine = ({ pays }) => Math.floor(pays * CONFIG.contractFine / 1000);

        /** The contract is over: new offers come contractWait rounds from now. */
        function contractOver(s) {
            const [least, most] = CONFIG.contractWait;
            s.contract = null;
            s.offersAt = s.rounds + least + roll(s.seed, s.contracted.made, SALT_CONTRACT_WAIT, most - least + 1);
        }

        /**
         * After a round of the market: a contract that ran out is missed and its upfront part is paid back, as far as the
         * coins go, or new offers come when the wait for them is over.
         */
        function contractRound(s) {
            if (!has(s, 'truck')) return;
            if (s.contract) {
                if (s.contract.until > s.rounds) return;
                s.coins = Math.max(0, s.coins - contractUpfront(s.contract));
                s.contracted.missed++;
                addReputation(s, s.contract.factory, -CONFIG.reputationLoss);
                contractOver(s);
            } else if (!s.offers.length && s.offersAt <= s.rounds) {
                newOffers(s);
            }
        }

        // ----- Outbreaks. The vines have got to the other farms too: from wave outbreakWave of the vines on, and also once the heart has fallen, one of them has an
        // outbreak now and then and needs help at once. It's s.outbreak (what's in it is at the top of this file): a burst of small jobs for vine things, each delivered
        // whole with a button (the move "help") and paid well right away, with a bonus when all of them are done. They run beside the normal contract
        // and have nothing to do with it or its reputation. After outbreakRounds rounds of the market it's over, which costs nothing, and then it's quiet
        // for outbreakWait rounds. As it's looked at after each round, its time stands still with the market.

        /** What an outbreak can ask for now, as far as the player can make it. Fibre comes from the vines, and from Vine Berries once they're gone. */
        const outbreakAsks = (s) => Object.keys(CONFIG.outbreakAsks).filter((id) => isLoose(id) || (isGood(id) ? canMake(s, id) : isReached(s, id)));

        /** What one of the things an outbreak asks for is worth: what it sells for, or what a fence costs to build on the player's own farm. */
        const outbreakWorth = (id) => (isLoose(id) ? CONFIG.loose[id].sells : isGood(id) ? GOODS[id].sells : CONFIG.vineFenceCost);

        /** One of the other farms has an outbreak: one the player hasn't bought, unless they have them all. Each job is for something else until everything has been asked for. */
        function newOutbreak(s) {
            const made = s.outbreaks.made++;
            const all = CONFIG.farms.flatMap(({ isCalm }, n) => (isCalm ? [] : [n]));
            const others = all.filter((n) => !isFarmOwned(s, n));
            const farms = others.length ? others : all;
            const [fewest, most] = CONFIG.outbreakJobs;
            const count = fewest + roll(s.seed, made, SALT_OUTBREAK_JOBS, most - fewest + 1);
            const jobs = [];
            let left = [];
            for (let k = 0; k < count; k++) {
                const luck = made * most + k;
                if (left.length === 0) left = outbreakAsks(s);
                const [id] = left.splice(roll(s.seed, luck, SALT_OUTBREAK_ASK, left.length), 1);
                const [small, big, times] = CONFIG.outbreakAsks[id];
                const many = (small + roll(s.seed, luck, SALT_OUTBREAK_SIZE, big - small + 1)) * times;
                jobs.push({ id, count: many, pays: Math.floor(many * outbreakWorth(id) * CONFIG.outbreakPay / 1000), done: false });
            }
            s.outbreak = {
                farm: farms[roll(s.seed, made, SALT_OUTBREAK, farms.length)],
                jobs,
                bonus: Math.floor(jobs.reduce((sum, { pays }) => sum + pays, 0) * CONFIG.outbreakBonus / 1000),
                until: s.rounds + CONFIG.outbreakRounds,
            };
        }

        /** The outbreak is over, with all of its jobs done or not: it's quiet for a good while from now. */
        function outbreakOver(s) {
            const [least, most] = CONFIG.outbreakWait;
            s.outbreak = null;
            s.outbreakAt = s.rounds + least + roll(s.seed, s.outbreaks.made, SALT_OUTBREAK_WAIT, most - least + 1);
        }

        /** After a round of the market: an outbreak that ran out is over, which costs nothing, or the next one comes when it's time for it. */
        function outbreakRound(s) {
            if (s.outbreak) {
                if (s.outbreak.until <= s.rounds) outbreakOver(s);
                return;
            }
            if (s.vines.wave < CONFIG.outbreakWave || !has(s, 'truck')) return;
            if (s.outbreakAt === 0) s.outbreakAt = s.rounds + CONFIG.outbreakFirst;
            else if (s.outbreakAt <= s.rounds) newOutbreak(s);
        }

        /** How many of the crop or good the contract still needs. */
        const contractNeeds = (s, crop) => (s.contract && isKey(s.contract.wants, crop) ? s.contract.wants[crop] - s.contract.got[crop] : 0);

        /**
         * Moves what the silo and the pantry have of what the contract still needs into it, the low quality crops first and the tasty ones last, and gives
         * back {crop or good: how many}. When that was the last of it, the contract pays the rest and is over.
         */
        function fillContract(s) {
            const { contract } = s;
            const gave = {};
            for (const id of Object.keys(contract.wants)) {
                const count = Math.min(contractNeeds(s, id), keptIn(s, id)[id] ?? 0);
                if (count < 1) continue;
                takeOut(s, id, count);
                contract.got[id] += count;
                gave[id] = count;
            }
            if (Object.keys(contract.wants).every((id) => contract.got[id] === contract.wants[id])) {
                earn(s, contract.pays);
                s.coins -= contractUpfront(contract); // paid when it was taken
                s.contracted.done++;
                if (Object.keys(contract.wants).some(isGood)) s.contracted.goods++;
                s.contracted.got += contract.pays;
                addReputation(s, contract.factory, CONFIG.reputationStep);
                contractOver(s);
            }
            return gave;
        }

        /** Whether there's somewhere to put a harvest of the crop: room in the silo, or a contract that still needs it. */
        const canStore = (s, crop, room = siloCount(s) < siloCap(s)) => room || contractNeeds(s, crop) > 0;

        /**
         * Takes the crop on ripe tile i into the contract, as far as that needs it, and the rest into the silo, and gives back
         * how many it gave. times: how many times as many it gives (a giant pumpkin's tiles), before its genes add to it (see "The DNA Lab"), and being stunted and the weeds take
         * their part. The combo is the player's, so it's in the move.
         */
        function reap(s, i, times = 1) {
            const tile = s.tiles[i];
            const id = tile.crop;
            const { count: [least, most] } = CROPS[id];
            const isTitan = Boolean(tile.dna?.titan);
            let count = (least + roll(s.seed, s.harvests, SALT_COUNT, most - least + 1) + fed(tile, 'more')) * (isTitan ? 1 : times);
            const percent = (isTitan ? CONFIG.titanHarvest : 100) + gene(tile, 'yield');
            count = Math.floor((count * percent + roll(s.seed, s.harvests, SALT_YIELD, 100)) / 100);
            if (tile.dna?.failed === 'stunted') count = Math.floor((count * CONFIG.stuntedHarvest + roll(s.seed, s.harvests, SALT_STUNTED, 1000)) / 1000);
            const isTasty = fed(tile, 'tasty') > 0 || roll(s.seed, s.harvests, SALT_TASTE, 100) < gene(tile, 'taste');
            if (hasWeeds(s, i, s.time)) count = Math.floor((count * CONFIG.weedyHarvest + roll(s.seed, s.harvests, SALT_WEEDY_HARVEST, 1000)) / 1000);
            s.harvests++;
            s.titans += isTitan ? 1 : 0;
            s.picked[id] = (s.picked[id] ?? 0) + count;
            s.silo[id] = (s.silo[id] ?? 0) + count; // the last harvest always fits, also when it's a bit more than there's room for
            s.loose.fibre += CROPS[id].fibre ?? 0;
            if (isTasty && !tile.residue) s.tasty[id] = tasty(s, id) + count;
            if (tile.residue && !isTasty) s.poor[id] = poor(s, id) + count; // both is an ordinary harvest
            if (count > 0) { // the weeds can take all of it, and then there's nothing to put in the book
                if (isTasty && !tile.residue) stick(s, id, 'tasty');
                if (tile.dna) stick(s, id, 'strain');
                if (isTitan) stick(s, id, 'titan');
                if (CROPS[id].night && !isDay(s.time)) stick(s, 'night', id);
            }
            if (contractNeeds(s, id) > 0) fillContract(s);
            harvested(s, i);
            return count;
        }

        /**
         * Tile i once its crop has been taken, by a harvest or a crow: it grows back when it can, or else the tile is empty,
         * and tilled again with the Hand Tiller. What was left of Purge Powder in the soil is gone. A plant with the gene Wild
         * Roots can grow back once more after its last harvest, by luck, but only once (dna.regrown), and not when Root Booster did it.
         */
        function harvested(s, i) {
            const tile = s.tiles[i];
            const id = tile.crop;
            const growsBack = fed(tile, 'again') > 0;
            tile.residue = false; // this crop took the last of the powder with it
            if (tile.left === 0 || !growsBack) tile.fed = null; // used up, but the one that makes it grow back waits for the last harvest
            if (tile.left > 0 || growsBack) {
                setCrop(s, i, id, Math.max(0, tile.left - 1));
            } else if (tile.dna && !tile.dna.regrown && roll(s.seed, s.harvests, SALT_WILD_ROOTS, 100) < gene(tile, 'wildRoots')) {
                tile.dna.regrown = true;
                setCrop(s, i, id, 0);
            } else {
                setCrop(s, i, null, 0);
                tile.tilled = has(s, 'tiller') > 0;
            }
        }

        /**
         * Harvests tile i, which can be harvested (isReady()), and with it the rest of its giant pumpkin: gives back the
         * tiles harvested, how many they gave in all, and whether it was a giant.
         */
        function gather(s, i) {
            const giant = giantOf(s, i);
            const tiles = giant ?? [i];
            let count = 0;
            if (giant) stick(s, s.tiles[i].crop, 'patch');
            for (const n of tiles) count += reap(s, n, giant ? CROPS[s.tiles[n].crop].giant : 1);
            return { tiles, count, giant: giant !== null };
        }

        // ----- Drones (CONFIG.drones). Each one looks for work every `every` ms of its kind: from the tile it's on, through
        // the tiles in order, it does the first of its jobs that a tile needs: harvest a ripe crop ("h", not a golden one,
        // and only with room in the silo or a contract that needs it), till grass ("t"), plant tilled soil with the crop the plan has for it, or else the one the player last
        // planted there ("p", with the player's seeds), pull weeds ("x"), put the plan's fertilizer, or else the one the player
        // last put there, on a tile once it has none ("f", with the player's fertilizer, on tilled soil or a crop that isn't ripe yet), or water
        // a growing crop that's dry ("w"), or cut a vine ("v", see "The vines"). They work in their shift: up to droneShiftMs after the player's last move, and then finish the job they're on.
        // It flies there first (droneSeek()), works on it for the rest of `every`, and only then is the job done (droneWork())
        // and does it look for the next one: until then nothing on the tile has changed. How long the flight takes doesn't
        // depend on how far it is. The tile is taken (aimedAt()): no other drone sets off for it meanwhile. The player can still
        // do anything there, so it looks again when it's done: it does what the tile needs by then, or nothing.
        // One job goes before all others, wherever on the farm it is: a drone that can purge ("k", the Fertilizer Drone) goes
        // to the first sick tile while the player has Purge Powder (purge()), and only does the rest when nothing is sick.
        // After that it goes to the first tile where something grows, also wherever it is, and to the first one with only
        // tilled soil when no crop needs fertilizer.
        // A Farm Drone leaves a job to a drone that only does that one, when both are free: those set off first
        // (specialistsFirst()), and it takes what's left. One that's working or charging isn't waited for.
        //
        // They run on electricity: each job uses one charge of a drone's battery, and a full one has droneCharge. After the
        // last one it goes to the charger that has it full again soonest (plugIn()): the barn's own plug, or a charging
        // station (CONFIG.chargers, the move "e"). Each charges one drone at a time, so it waits in line there when others
        // are first, and it's out again at its first look after chargedAt, with a full battery. A new charger lets the ones
        // in line choose again. Charging goes on outside the shift too. Both numbers are a new drone's: see "One drone".
        //
        // A drone that finds nothing to do sleeps until the first moment it could have something, if nothing else changes
        // (a crop getting ripe or dry, weeds coming up, a golden crop fading). A move wakes them all again. A drone's job only changes its
        // own tile (and fills the silo or uses a seed or fertilizer, which only ever takes work away), but for a giant's and a purge, so it only wakes one of each kind that
        // tile has work for now or sooner than it'd look (none when it stays there for its own next job). That keeps
        // hours of drones cheap to play again. Its looks stay on its own beat: next is always that many ms after the time
        // it was bought (or a job it did with other upgrades, or when it last set off before a Farm Drone).

        // The drone plan (the move "l"): what the player wants on each tile, however it looks now. planCrop and planFed go
        // before what the player last planted and put there by hand, and stay until the plan is changed: planting something
        // else, digging or a sprinkler doesn't touch them. Clearing one of them also forgets what was last put there by hand
        // (BY_HAND), so the drones plant or fertilize nothing there until the player does it or plans it again. A drone whose kind is in avoid never works on that tile, which is
        // a no-work zone for it, though a purge right outside the zone still reaches into it. Only the drones look at the
        // plan: the player can do anything anywhere. A crop that only grows in a greenhouse can only be planned in one, and when that's been
        // moved away since, the drones leave the tile alone until it's back. None of them work on a sick tile (see "Sickness"), but to purge it. A
        // wilted crop (see "The DNA Lab") is only work for the kinds with `clears`, the Tiller Drone: tilling there ("t")
        // takes the crop away as the shovel does, so the tile can be planted again. While Purge Powder is killing what's on
        // a tile none of them do anything there, and the ones with work there afterwards wait for it.

        const BY_HAND = { planCrop: 'replant', planFed: 'refeed' }; // what the drones go by on a tile when that part of the plan is empty
        const cropFor = (tile) => tile.planCrop ?? tile.replant; // the seed the drones plant there (a crop's or a strain's id), or null
        const fertiliserFor = (tile) => tile.planFed ?? tile.refeed; // and what the Fertilizer Drone puts there

        /**
         * Whether the Fertilizer Drone can put its fertilizer (fertiliserFor()) on that tile, but for a ripe crop: it has
         * none now, and the player has one of it.
         */
        const canRefeed = (s, tile) => tile.tilled && tile.fed === null && fertiliserFor(tile) !== null && (s.fertilisers[fertiliserFor(tile)] ?? 0) > 0;

        /** Whether the drones can plant their seed (cropFor()) on tile i, but for what's there already: the player has one of it, and it can grow there. */
        const canReplant = (s, i) => cropFor(s.tiles[i]) !== null && hasSeed(s, cropFor(s.tiles[i])) && (houseOf(s, i) !== -1 || !needsGlass(s, cropFor(s.tiles[i])));

        /** Whether a drone of that kind can purge that tile: it's sick, or an open root or heart, and the player has powder for it. */
        const canPurge = (s, tile, kind) => (tile.sick || canBurn(s, tile)) && hasPurge(s) && CONFIG.drones[kind].jobs.includes('k') && !tile.avoid.includes(kind);

        /**
         * Whether a drone that does only that job can pass tile i by without droneLook(): only when it would find
         * nothing there, now or later. It's the same, only much quicker on a big farm, where a Weeder or Fertilizer Drone
         * goes through thousands of tiles for each job.
         */
        function droneSkips(s, i, job, room) {
            const tile = s.tiles[i];
            if (job === 'h') return tile.crop === null || !canStore(s, tile.crop, room);
            if (job === 't') return tile.tilled && !isWilted(tile);
            if (job === 'p') return tile.crop !== null || !tile.tilled || !canReplant(s, i);
            if (job === 'x') return !weedsDue(tile) && !tile.vine; // the Weeder Drone cuts vines too
            if (job === 'f') return !canRefeed(s, tile) && (tile.vine?.kind ?? 'vine') === 'vine'; // and the one that purges waits for a root to open
            return tile.crop === null; // w
        }

        /**
         * What's known about the tiles, so it's only worked out once while advance() plays a long time: thousands of drone
         * jobs that each look through the whole farm. of: giants(), ready: when each giant can be harvested, by its top left
         * tile, soil: wetEnd() and ripe: ripeAt() by tile, and first: the first time any crop can be harvested. Each is filled
         * in when it's asked for, so a farm without giants doesn't look for them. None of it goes by what time it is, only by
         * what's on the farm: a drone's job on a tile forgets that tile (forget()), and everything else that happens, and a
         * job that changes other tiles too, starts a new one.
         * none: by kind of drone, the first moment each tile that has nothing for it could have something (what droneLook()
         * gave), and till: until when that's so. That's the same moment, or sooner for a drone that waters: a crop that's ripe
         * before it's dry doesn't need water any more. It passes them by until then. Both go by what the player has, so they're
         * only for the same supplies (supplies()).
         * idle: by kind of drone, once one has looked through all of the farm and found nothing: {least: the first moment there
         * could be something on it, end: until when that's so, changed: the tiles to look at before that (the ones other
         * drones were at, and what changed since)}.
         */
        const lookOf = () => ({ of: null, ready: {}, soil: [], ripe: [], first: null, none: {}, till: {}, idle: {}, supplies: null });

        /**
         * What the drones' work goes by that isn't on the tiles, as one text: the seeds they can plant, the fertilizer they
         * can use, whether there's room for a harvest (or else what the contract still needs) and the golden crop.
         */
        function supplies(s, room) {
            let text = `${room ? 'room' : JSON.stringify(s.contract)},${s.golden?.tile},${s.golden?.until}`;
            for (const id in s.seeds) if (s.seeds[id] > 0) text += `,${id}`;
            for (const id in s.fertilisers) if (s.fertilisers[id] > 0) text += `,${id}`;
            return text;
        }

        /**
         * Something changed on tile i, or on the giant it's part of, and on no other one. isGiant: a crop that can be a giant
         * came or went there, so other tiles can be giants now, and only the drones that harvest go by those.
         */
        function forget(look, i, isGiant) {
            const corner = look.of?.[i] ?? -1;
            for (const n of corner === -1 ? [i] : giantSquare(corner)) {
                look.soil[n] = undefined;
                look.ripe[n] = undefined;
                for (const kind in look.till) {
                    const idle = look.idle[kind];
                    if (idle && idle.least !== Infinity && look.none[kind][n] === idle.least) delete look.idle[kind]; // the first moment was this tile's
                    else idle?.changed.add(n);
                    look.till[kind][n] = 0;
                }
            }
            look.ready = {};
            look.first = null;
            if (!isGiant) return;
            look.of = null;
            for (const kind in look.till) {
                if (!CONFIG.drones[kind].jobs.includes('h')) continue;
                delete look.till[kind];
                delete look.idle[kind];
            }
        }

        /** ripeAt() for tile i, kept in look (lookOf()). */
        function ripeBy(s, i, look) {
            if (look.ripe[i] !== undefined) return look.ripe[i];
            const tile = s.tiles[i];
            if (tile.crop === null) return Infinity; // a giant's tile with a vine on it
            const soil = look.soil[i] ??= wetEnd(s, i);
            return look.ripe[i] = ripeAt(s, i, weedsDue(tile) ? Math.min(soil, tile.weedsAt) : soil);
        }

        /** The first ms the crop on tile i can be harvested, as readyAt(): a giant is ready when the last of its tiles is ripe. look: lookOf(). */
        function readyBy(s, i, look) {
            if (!CROPS[s.tiles[i].crop].giant) return ripeBy(s, i, look);
            const corner = (look.of ??= giants(s))[i];
            if (corner === -1) return ripeBy(s, i, look);
            return look.ready[corner] ??= Math.max(...giantSquare(corner).map((n) => ripeBy(s, n, look)));
        }

        /**
         * What tile i has for a drone of that kind now: the job it would do there ("h", "t", "p", "x", "f", "w", "k" or "v"), or
         * else the first moment it could have one there if nothing else changes (its crop getting ripe or dry, weeds coming
         * up, the golden crop on it or its giant fading, Purge Powder being done), Infinity for never. room: whether the silo has room for a harvest (canStore()).
         * look: lookOf(). On a crop the jobs come in the order h, x, f, w, and on empty soil t, p, f. A wilted crop is only
         * work for the drones that clear them (`clears`), and a sick tile only for the ones that can purge it (k).
         */
        function droneLook(s, kind, i, room, look) {
            const tile = s.tiles[i];
            if (!tile || tile.avoid.includes(kind)) return Infinity;
            const { jobs, clears } = CONFIG.drones[kind];
            if (tile.vine) {
                if (tile.vine.kind === 'vine') return jobs.includes('v') ? 'v' : Infinity;
                if (canPurge(s, tile, kind)) return 'k';
                const { hits, needs, shut } = s.tiles[tile.vine.root].vine;
                return jobs.includes('k') && hasPurge(s) && hits + 1 < needs && shut > s.time ? shut : Infinity; // when it opens
            }
            if (isTaken(tile)) return Infinity;
            if (canPurge(s, tile, kind)) return 'k';
            if (isDying(tile, s.time)) return tile.crop === null || clears ? tile.dying : Infinity;
            if (isDead(tile)) return isWilted(tile) && clears ? 't' : Infinity;
            if (tile.crop === null) {
                for (const job of jobs) {
                    if (job === 't' ? !tile.tilled : job === 'p' ? tile.tilled && canReplant(s, i) : job === 'f' && canRefeed(s, tile)) return job;
                }
                return Infinity;
            }
            const picks = jobs.includes('h') && canStore(s, tile.crop, room);
            const feeds = jobs.includes('f') && canRefeed(s, tile);
            const waters = jobs.includes('w');
            const weeds = weedsDue(tile);
            let next = Infinity;
            let soil;
            let ripe;
            if (picks || feeds || waters) { // the rest only need to know about the weeds
                ripe = ripeBy(s, i, look); // ripe now when that's not later (the same as isRipe(), and quicker)
                soil = look.soil[i];
                if (picks) {
                    const ready = readyBy(s, i, look);
                    if (ready > s.time) next = ready;
                    else if (s.golden && (s.golden.tile === i || (CROPS[tile.crop].giant && look.of[i] !== -1 && look.of[s.golden.tile] === look.of[i]))) next = s.golden.until;
                    else return 'h';
                }
            }
            if (weeds && jobs.includes('x')) {
                if (tile.weedsAt <= s.time) return 'x';
                next = Math.min(next, tile.weedsAt);
            }
            if (!(feeds || waters) || ripe <= s.time) return next; // a ripe crop needs nothing more until it's harvested
            if (feeds) return 'f';
            return soil <= s.time ? 'w' : Math.min(next, soil); // Infinity for a crop that needs no water
        }

        /** What the drone's level of that upgrade gives, in percent of what a new one has. */
        const droneLevel = (drone, upgrade) => CONFIG.droneUpgrades[upgrade].levels[drone.upgrades[upgrade]];

        /** How long a job takes the drone: half of it is the flying, which the blades make shorter, and half the work, which the tools do. */
        function droneEvery(drone) {
            const { every } = CONFIG.drones[drone.kind];
            const flying = Math.floor(every / 2);
            return Math.floor((flying * droneLevel(drone, 'blades') + (every - flying) * droneLevel(drone, 'tools')) / 100);
        }

        /** How much of that is the flying. */
        const droneFlying = (drone) => Math.floor(Math.floor(CONFIG.drones[drone.kind].every / 2) * droneLevel(drone, 'blades') / 100);

        /** How many jobs its battery does when it's full. */
        const droneBattery = (drone) => Math.floor(CONFIG.droneCharge * droneLevel(drone, 'battery') / 100);

        /**
         * Moves when the drone looks for work again to the first time on its beat at or after that time, sooner or later. A
         * drone at a charger isn't woken before its battery is full, and one with a job finishes that first.
         */
        function wake(drone, time) {
            if (drone.goal !== -1) return;
            const every = droneEvery(drone);
            const at = drone.plug === -1 ? time : Math.max(time, drone.chargedAt);
            drone.next -= every * Math.floor((drone.next - at) / every);
        }

        /** How long charger p takes to fill a flat battery: 0 is the barn's plug, 1, 2... the charging stations in the order they were bought, and backpackPlug the Battery Backpack. */
        const chargeMs = (s, p) => (p === CONFIG.backpackPlug ? CONFIG.backpackChargeMs : p === 0 ? CONFIG.barnChargeMs : CONFIG.chargers[s.chargers[p - 1]].chargeMs);

        /**
         * Sends drone n, whose battery is flat, to the charger that has it full again soonest: once the drones already
         * there or in line for it are done. The first charger wins a tie, with the backpack after the others.
         */
        function plugIn(s, n) {
            let [best, from, done] = [-1, 0, Infinity];
            const plugs = [...Array(s.chargers.length + 1).keys(), ...(wears(s, 'backpack') ? [CONFIG.backpackPlug] : [])];
            for (const p of plugs) {
                let free = s.time;
                s.drones.forEach((other, m) => { if (m !== n && other.plug === p) free = Math.max(free, other.chargedAt); });
                const end = free + chargeMs(s, p);
                if (end < done) [best, from, done] = [p, free, end];
            }
            Object.assign(s.drones[n], { plug: best, chargeFrom: from, chargedAt: done });
            wake(s.drones[n], done);
        }

        /**
         * The Battery Backpack is taken off: the drone that charges there goes out again with what its battery has got so
         * far, or in line for another charger when that's nothing yet, as the ones that waited for the backpack do.
         */
        function unplug(s) {
            for (const drone of s.drones) {
                if (drone.plug !== CONFIG.backpackPlug || drone.chargeFrom > s.time) continue;
                const charged = Math.min(s.time, drone.chargedAt) - drone.chargeFrom;
                const got = Math.floor(droneBattery(drone) * charged / (drone.chargedAt - drone.chargeFrom));
                Object.assign(drone, got > 0 ? { plug: -1, charge: got } : { chargeFrom: s.time + 1 });
            }
            replug(s);
        }

        /** After there's a new charger or one less, or a drone is sold: the drones still in line for a charger choose again, in the order they'd have started. */
        function replug(s) {
            const waiting = s.drones.flatMap((drone, n) => (drone.plug !== -1 && drone.chargeFrom > s.time ? [n] : []))
                .sort((a, b) => s.drones[a].chargeFrom - s.drones[b].chargeFrom || a - b);
            for (const n of waiting) s.drones[n].plug = -1;
            for (const n of waiting) plugIn(s, n);
        }

        /**
         * The tiles the other drones than n are flying to or working on, which it leaves to them: with the rest of the giant
         * for one that harvests it, and all the tiles a purge reaches (purgeArea()). look: lookOf().
         */
        function aimedAt(s, n, room, look) {
            const tiles = new Set();
            s.drones.forEach((other, m) => {
                if (m === n || other.goal === -1) return;
                const i = other.goal;
                const tile = s.tiles[i];
                tiles.add(i);
                if (canPurge(s, tile, other.kind)) {
                    purgeArea(s, i).forEach((one) => tiles.add(one));
                } else if (tile.crop !== null && CROPS[tile.crop].giant && droneLook(s, other.kind, i, room, look) === 'h') {
                    const corner = (look.of ??= giants(s))[i];
                    if (corner !== -1) giantSquare(corner).forEach((one) => tiles.add(one));
                }
            });
            return tiles;
        }

        /** Whether that kind of drone only does one of the jobs a Farm Drone does. */
        const isSpecialist = (kind) => kind !== 'drone' && CONFIG.drones[kind].jobs.some((job) => CONFIG.drones.drone.jobs.includes(job));

        /**
         * The specialists that are free look for work before a Farm Drone does, also the ones asleep, so it only gets what
         * they leave. When one finds nothing, neither will the others of its kind, so they aren't asked. look: lookOf().
         */
        function specialistsFirst(s, look) {
            if (s.time > s.lastAction + CONFIG.droneShiftMs) return; // the shift is over, so nobody sets off
            const idle = {}; // the kinds with nothing to do
            s.drones.forEach((other, m) => {
                if (idle[other.kind] || !isSpecialist(other.kind) || other.goal !== -1) return;
                if (other.plug !== -1 && other.chargedAt > s.time) return; // still charging
                other.next = s.time;
                droneSeek(s, m, look);
                idle[other.kind] = other.goal === -1;
            });
        }

        /**
         * Drone n's turn, at its time (s.time): it does the job it flew out for, if it has one, and looks for the next.
         * look: lookOf(), kept from the turn before when nothing else happened since.
         */
        function droneTurn(s, n, look) {
            const drone = s.drones[n];
            const i = drone.goal;
            const isAll = i !== -1 && droneWork(s, n, look);
            if (i === -1 || drone.plug === -1) {
                if (drone.kind === 'drone') specialistsFirst(s, look);
                droneSeek(s, n, look);
            }
            if (i === -1 || (!isAll && s.drones.some((other) => other.goal === i))) return; // nothing changed, or it stays there for the next job, or a specialist took that
            const room = siloCount(s) < siloCap(s);
            const looks = {}; // the same for every drone of a kind, and Infinity once one was woken for it
            s.drones.forEach((other, m) => { // the first of each kind this tile has work for now, or sooner than it'd look: one tile is work for one drone
                if (m === n || other.plug !== -1 || other.goal !== -1) return;
                const found = isAll ? s.time + 1 : looks[other.kind] ??= droneLook(s, other.kind, i, room, look);
                const at = typeof found === 'number' ? found : s.time + 1;
                const { next } = other;
                if (at < next) wake(other, at);
                if (!isAll && other.next < next) looks[other.kind] = Infinity; // one that's up already may be for another tile
            });
        }

        /**
         * Drone n is done with the job on its goal: this is when it happens. It uses one charge, and the last one sends the
         * drone to a charger. When the tile needs nothing any more, as the player or a crow was there first, nothing happens
         * and no charge is used. Gives back whether other tiles can have work now too: after a giant's and a purge, which
         * change them, a cut vine, as what grew from it is gone too, and after nothing, as the others also stayed away from the tiles around it (aimedAt()).
         * What it changed is forgotten in look (lookOf()).
         */
        function droneWork(s, n, look) {
            const drone = s.drones[n];
            const i = drone.goal;
            const tile = s.tiles[i];
            Object.assign(drone, { tile: i, goal: -1, there: 0 });
            const job = droneLook(s, drone.kind, i, siloCount(s) < siloCap(s), look);
            if (typeof job === 'number') return true;
            let isFree = false; // whether a vine it cut freed any tiles
            // A giant pumpkin's crop planted, harvested or cleared can change which tiles are giants and when they're ready, also on other tiles
            const crop = job === 'p' ? seedOf(s, cropFor(tile)).crop : job === 'h' || job === 't' ? tile.crop : null;
            if (job === 'h') {
                gather(s, i);
            } else if (job === 't') {
                if (crop !== null) setCrop(s, i, null, 0); // a wilted one: its fertilizer stays in the soil, and it's planted again, as after the shovel
                tile.tilled = true;
            } else if (job === 'p') {
                sow(s, i, cropFor(tile));
            } else if (job === 'x') {
                settle(s, i);
                tile.weeds = NO_WEEDS;
            } else if (job === 'f') {
                settle(s, i);
                const id = fertiliserFor(tile);
                s.fertilisers[id]--;
                tile.fed = id;
                spoil(s, i);
            } else if (job === 'k') {
                purge(s, i);
            } else if (job === 'v') {
                isFree = chop(s, [i], has(s, 'vineBlades') > 0 ? CONFIG.vineStem + 1 : 1).length > 0;
            } else {
                water(s, i);
            }
            Object.assign(drone, { job, done: s.time });
            drone.did[job]++;
            s.droneDone[job]++;
            drone.charge--;
            if (drone.charge === 0) { // that was the last of it
                plugIn(s, n);
                flew(s, spotOf(i), barnSpot(s));
            }
            const isGiant = crop !== null && Boolean(CROPS[crop].giant);
            if (job === 'k' || job === 'v') Object.assign(look, lookOf());
            else forget(look, i, isGiant);
            return job === 'k' || isFree || isGiant;
        }

        /**
         * Drone n looks for work, at its time (s.time), and sets off for the first tile that has some. Fertilizer goes to a
         * crop before it goes to soil with nothing in it, however far away that crop is. look: lookOf().
         */
        function droneSeek(s, n, look) {
            const drone = s.drones[n];
            const isBack = drone.plug !== -1;
            const from = isBack ? barnSpot(s) : spotOf(drone.tile);
            if (isBack) Object.assign(drone, { plug: -1, charge: droneBattery(drone) }); // back from a charger: wake() doesn't wake it before it's full
            const every = droneEvery(drone);
            let until = s.lastAction + CONFIG.droneShiftMs + 1; // after that it's asleep anyway
            if (s.time >= until) { // it only finished its last job
                drone.next += every;
                return;
            }
            const room = siloCount(s) < siloCap(s);
            // Through the patch a row at a time, from the drone's tile (or the first one after it), and round again from
            // the top: the tiles in the order of their numbers, but without going past the ones that aren't part of it
            const [cols, rows] = size(s);
            const open = cols * rows;
            const [col, row] = [drone.tile % STRIDE, Math.floor(drone.tile / STRIDE)];
            const start = row >= rows ? 0 : (row * cols + Math.min(col, cols)) % open;
            const { jobs } = CONFIG.drones[drone.kind];
            const usual = jobs.filter((job) => job !== 'k' && job !== 'v');
            const only = usual.length === 1 ? usual[0] : null; // a drone with one job passes most tiles by (droneSkips())
            const aimed = aimedAt(s, n, room, look);
            const isUrgent = jobs.includes('k') && hasPurge(s) && (s.vines.on.some((i) => !aimed.has(i) && canPurge(s, s.tiles[i], drone.kind))
                || (s.sickAt > 0 && s.tiles.some((tile, i) => tile && !aimed.has(i) && canPurge(s, tile, drone.kind)))); // then it passes all the others by
            const stock = supplies(s, room);
            if (look.supplies !== stock) Object.assign(look, { till: {}, idle: {}, supplies: stock });
            const none = look.none[drone.kind] ??= new Array(s.tiles.length).fill(0);
            const till = look.till[drone.kind] ??= new Array(s.tiles.length).fill(0);
            const waters = jobs.includes('w');
            const lookAt = (i) => { // droneLook(), or Infinity for what it can pass by, and written down when there's nothing
                const job = !isUrgent && only !== null && droneSkips(s, i, only, room) ? Infinity : droneLook(s, drone.kind, i, room, look);
                if (typeof job !== 'number') return job;
                none[i] = job;
                till[i] = waters && look.ripe[i] > s.time ? Math.min(job, look.ripe[i]) : job;
                return job;
            };
            const isSpare = (i, job) => job === 'f' && s.tiles[i].crop === null; // nothing planted there yet, so it can wait for the crops
            let goal = -1;
            let least = Infinity;
            let end = Infinity;
            const idle = isUrgent ? null : look.idle[drone.kind];
            const isQuick = Boolean(idle) && idle.end > s.time // or else the first moment is on a tile this one leaves to another drone, and it has to look for the next one
                && (idle.least === Infinity || ![...aimed].some((i) => none[i] === idle.least));
            if (isQuick) { // the last one of its kind found nothing, so only what changed since can have work: the first of those from here
                let far = 2 * open;
                for (const i of idle.changed) {
                    if (aimed.has(i)) continue;
                    const job = lookAt(i);
                    if (typeof job === 'number') {
                        idle.least = Math.min(idle.least, none[i]);
                        idle.end = Math.min(idle.end, till[i]);
                        idle.changed.delete(i);
                        continue;
                    }
                    const past = (Math.floor(i / STRIDE) * cols + i % STRIDE - start + open) % open + (isSpare(i, job) ? open : 0);
                    if (past < far) [far, goal] = [past, i];
                }
                least = idle.least;
            }
            for (let k = 0; !isQuick && k < open; k++) {
                const spot = start + k < open ? start + k : start + k - open;
                const i = Math.floor(spot / cols) * STRIDE + spot % cols;
                if (goal !== -1 && s.tiles[i].crop === null) continue; // it has soil to go to already, so only a crop is better: this is what keeps a big bare farm quick
                if (aimed.has(i)) continue; // that drone wakes the others when it's done there
                if (isUrgent) {
                    if (!canPurge(s, s.tiles[i], drone.kind)) continue;
                }
                const job = !isUrgent && till[i] > s.time ? none[i] : lookAt(i);
                if (typeof job === 'number') {
                    if (none[i] < least) least = none[i];
                    if (till[i] < end) end = till[i];
                    continue;
                }
                if (isSpare(i, job)) {
                    if (goal === -1) goal = i; // the first of them, if no crop further on needs it
                    continue;
                }
                goal = i;
                break;
            }
            if (goal !== -1) {
                flew(s, from, spotOf(goal));
                drone.goal = goal;
                drone.there = s.time + (isBack || drone.job === null || goal !== drone.tile ? droneFlying(drone) : 0); // over it already (a new one comes from the barn): all of the time is work
                drone.next += every;
                return;
            }
            if (!isQuick && !isUrgent) look.idle[drone.kind] = { least, end, changed: new Set([...aimed].filter((i) => i !== -1)) };
            until = Math.min(until, least);
            if (isBack) flew(s, from, spotOf(drone.tile)); // nothing to do, so it's back over its last tile
            drone.next += every * Math.max(1, Math.ceil((until - drone.next) / every));
        }

        /** The drone whose turn is first, by that time and in their shift (or later, to finish its job), or -1. At the same time a Farm Drone goes last, and else the first bought first. */
        function nextDrone(s, to) {
            const end = Math.min(to, s.lastAction + CONFIG.droneShiftMs);
            let first = -1;
            s.drones.forEach((drone, n) => {
                if (drone.next > (drone.goal === -1 ? end : to)) return;
                const than = s.drones[first];
                if (!than || drone.next < than.next || (drone.next === than.next && than.kind === 'drone' && drone.kind !== 'drone')) first = n;
            });
            return first;
        }

        const droneCount = (s, kind) => s.drones.filter((drone) => drone.kind === kind).length;
        const isDroneOnSale = (s, kind) => isOpen(s, kind);

        /** The price of the next drone of that kind, or null when there are no more. */
        const droneCost = (s, kind) => CONFIG.drones[kind].costs[droneCount(s, kind)] ?? null;

        const chargerCount = (s, kind) => s.chargers.filter((id) => id === kind).length;
        const isChargerOnSale = (s, kind) => isOpen(s, kind);

        /** The price of the next charging station of that kind, or null when there are no more. */
        const chargerCost = (s, kind) => CONFIG.chargers[kind].costs[chargerCount(s, kind)] ?? null;

        /** What's new about a drone (hbHubFarmNewDrone()). paid: what it cost. */
        const newDrone = (s, kind, paid) => ({
            no: ++s.dronesMade, paid, since: s.played, skin: null,
            did: Object.fromEntries(CONFIG.drones[kind].jobs.map((job) => [job, 0])),
            upgrades: Object.fromEntries(Object.keys(CONFIG.droneUpgrades).map((upgrade) => [upgrade, 0])),
            charge: CONFIG.droneCharge, plug: -1, chargeFrom: 0, chargedAt: 0,
        });

        // ----- One drone. Each can be upgraded (CONFIG.droneUpgrades, the move "u"): a better battery does more jobs before
        // it has to charge, which takes as long as before, and faster blades and better tools make each job quicker. It can
        // be painted (CONFIG.droneSkins, "i"), which changes nothing but how it looks, and sold ("z"). What it sells for is a
        // part of what was paid for it and its upgrades, which gets smaller the longer the player plays (not by the clock, so
        // a night away costs nothing). The next drone of that kind costs what the sold one's place in the line did, so it's
        // always more than that. Coins from a sale don't count as earned.

        /** How many percent of what was paid for the drone it's worth now. */
        const droneWorth = (s, drone) => Math.max(CONFIG.droneValueLeast, CONFIG.droneValueStart - Math.floor((s.played - drone.since) / CONFIG.droneValueStepMs));

        /** What selling the drone gives now. */
        const droneValue = (s, drone) => Math.floor(drone.paid * droneWorth(s, drone) / 100);

        /** What the drone's next level of that upgrade costs, or null when there are no more. */
        function upgradeCost(drone, upgrade) {
            const percent = CONFIG.droneUpgrades[upgrade].costs[drone.upgrades[upgrade]];
            return percent === undefined ? null : Math.floor(CONFIG.drones[drone.kind].costs[0] * percent / 100);
        }

        // ----- The moves. Each gives back what happened, for the page to show, or why it can't be done: {no: 'why'}

        const no = (why) => ({ no: why });
        const isKey = (list, id) => typeof id === 'string' && Object.hasOwn(list, id); // ["wheat"] would pass for "wheat"

        /** Why no fertilizer can be put on tile i now, or null when it can. */
        function cantFertilise(s, i) {
            const tile = s.tiles[i];
            if (!tile?.tilled) return 'cantFertilise';
            if (tile.sick) return 'isSick';
            if (isDying(tile, s.time)) return 'isDying';
            if (isDead(tile)) return 'isWilted';
            if (tile.fed !== null) return 'isFed';
            return isRipe(s, i, s.time) ? 'isRipe' : null;
        }

        /** Pays for that many fences, with fibre or with coins, or says what there's too little of. */
        function payFence(s, withFibre, count) {
            if (withFibre) {
                const fibre = CONFIG.vineFenceFibre * count;
                if (s.loose.fibre < fibre) return no('noFibre');
                s.loose.fibre -= fibre;
                return { fibre: -fibre };
            }
            const coins = CONFIG.vineFenceCost * count;
            if (s.coins < coins) return no('coins');
            s.coins -= coins;
            return { coins: -coins };
        }

        const MOVES = {
            // ["t", tile]: till it, and with the Better Hoe also the first one next to it that needs it
            t(s, i) {
                const tile = s.tiles[i];
                if (!tile || tile.tilled || isTaken(tile)) return no('cantTill');
                const tiles = [i];
                if (has(s, 'hoe')) {
                    const other = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([cols, rows]) => beside(s, i, cols, rows))
                        .find((n) => n !== -1 && !s.tiles[n].tilled && !isTaken(s.tiles[n]));
                    if (other !== undefined) tiles.push(other);
                }
                for (const n of tiles) s.tiles[n].tilled = true;
                return { tiles };
            },

            // ["p", tile, seed]: plant one of that crop's or strain's seeds. Some crops only grow in a greenhouse
            p(s, i, id) {
                const tile = s.tiles[i];
                if (!tile || !tile.tilled || tile.crop !== null || !seedOf(s, id)) return no('cantPlant');
                if (tile.sick) return no('isSick');
                if (isDying(tile, s.time)) return no('isDying');
                if (needsGlass(s, id) && houseOf(s, i) === -1) return no('needsGlass');
                if (!hasSeed(s, id)) return no('seeds');
                sow(s, i, id);
                tile.replant = id;
                return {};
            },

            // ["w", tile]: water it, and with the big can also the ones left and right of it
            w(s, i) {
                if (!isShown(s, 'can')) return no('noTool');
                if (!s.tiles[i]?.tilled) return no('cantWater');
                const tiles = [i];
                if (has(s, 'can')) {
                    for (const n of [beside(s, i, -1, 0), beside(s, i, 1, 0)]) {
                        if (n !== -1 && s.tiles[n].tilled) tiles.push(n);
                    }
                }
                for (const n of tiles) water(s, n);
                return { tiles };
            },

            // ["h", tile]: harvest it, or all of its giant pumpkin, and catch the golden crop if it's there. A full silo stops
            // the harvest, but not the catch, or a crop the contract needs. A giant is one harvest for the combo
            h(s, i) {
                const tile = s.tiles[i];
                if (!tile || !isReady(s, i, s.time)) return no('notRipe');
                const giant = giantOf(s, i);
                const golden = s.golden && (giant ?? [i]).includes(s.golden.tile) ? catchGolden(s) : null;
                const id = tile.crop;
                if (!canStore(s, id)) return golden ? { golden } : no('siloFull');

                const weedy = (giant ?? [i]).some((n) => hasWeeds(s, n, s.time));
                const titans = (giant ?? [i]).filter((n) => s.tiles[n].dna?.titan); // the giants of Giant Growth
                const { tiles, count } = gather(s, i);
                s.combo.count = s.time < s.combo.until ? s.combo.count + 1 : 0;
                s.combo.until = s.time + CONFIG.comboMs;
                const percent = comboPercent(s);
                const owed = s.rest + CROPS[id].sells * count * percent;
                const coins = Math.floor(owed / 100);
                s.rest = owed % 100;
                earn(s, coins);
                return { crop: id, count, percent, coins, golden, weedy, again: tile.crop !== null, tiles, giant: giant !== null, titans };
            },

            // ["d", tile]: dig up the crop, or take the sprinkler, scarecrow, solar panel or wind turbine back to put somewhere else (it goes in the barn, also a full
            // one). Fertilizer stays in the soil, and the drones don't plant or fertilize there again without a plan for it.
            // It's also what takes a sickness away, from a crop or bare soil, and then the fertilizer goes with it. Digging up a
            // wilted crop is only clearing up, so there the drones do go on. One that's still dying has to wilt first
            d(s, i) {
                if (!isShown(s, 'shovel')) return no('noTool');
                const tile = s.tiles[i];
                const took = CONFIG.placed.find((id) => tile?.[id]);
                if (took) {
                    const tiles = under(s, cornerOf(s, i), took);
                    if (tiles.some((n) => s.tiles[n].vine)) return no('inVines');
                    settleAll(s);
                    for (const n of tiles) s.tiles[n][took] = newTile()[took];
                    if (took === 'panel' || took === 'turbine') {
                        s.power[took]--;
                        powerTurn(s);
                    }
                    return { took, tiles };
                }
                if (!tile || (tile.crop === null && !tile.sick)) return no('cantDig');
                if (isDying(tile, s.time)) return no('isDying');
                if (s.golden?.tile === i) nextGolden(s, s.time);
                const wasSick = tile.sick;
                const wasWilted = isWilted(tile);
                setCrop(s, i, null, 0);
                if (!wasWilted) {
                    tile.replant = null;
                    tile.refeed = null;
                }
                if (wasSick) {
                    tile.sick = false;
                    tile.fed = null;
                    if (!s.tiles.some((one) => one?.sick)) s.sickAt = 0; // that was the last of it
                }
                return { wasSick };
            },

            // ["cut", tile]: hit the vine, the root or the heart on it (see "The vines")
            cut(s, i) {
                const vine = s.tiles[i]?.vine;
                if (!vine) return no('noVines');
                const { kind, root } = vine;
                if (kind === 'vine') {
                    const level = has(s, 'shears');
                    const tiles = level === 0 ? [i] : [-1, 0, 1].flatMap((rows) => [-1, 0, 1].map((cols) => beside(s, i, cols, rows)))
                        .filter((n) => n !== -1 && s.tiles[n].vine?.kind === 'vine');
                    return { kind, tiles, free: chop(s, tiles, level > 1 ? CONFIG.vineStem + 1 : 1) };
                }
                const why = cantStrike(s, root);
                if (why) return no(why);
                const free = strike(s, root);
                return { kind, tiles: [root], free };
            },

            // ["fence", tile, "fibre" or nothing]: put a fence around the root or the heart there, which holds back the next vines it sends
            // out. It's paid for when it's put up, with coins or with fibre. It can be shut, or have vines in front of it
            fence(s, i, pay) {
                const { vines } = s;
                if (!isOpen(s, 'fence') || vines.plant === null || vines.won > 0) return no('noVines');
                const vine = s.tiles[i]?.vine;
                if (!vine || vine.kind === 'vine') return no('fenceNoRoot');
                const head = s.tiles[vine.root].vine;
                if (head.fence > 0) return no('cantFence');
                const paid = payFence(s, pay === 'fibre', 1);
                if (paid.no) return paid;
                head.fence = CONFIG.vineFenceHolds - vineGene(s, 'fence');
                return { ...paid, kind: vine.kind, root: vine.root };
            },

            // ["spray", tile]: a Weedkiller from the pantry on the root or the heart there, so it isn't shut for as long after the next
            // hits. It can be shut already, or have vines in front of it
            spray(s, i) {
                const vine = s.tiles[i]?.vine;
                if (!vine || vine.kind === 'vine') return no('noRoot');
                if ((s.goods.weedkiller ?? 0) < 1) return no('noWeedkiller');
                const head = s.tiles[vine.root].vine;
                if (head.spray > 0) return no('isSprayed');
                s.goods.weedkiller--;
                head.spray = CONFIG.vineSpray;
                return { kind: vine.kind, root: vine.root };
            },

            // ["glass", tile]: build a greenhouse with that tile as its top left one, or ["glass", tile, shape] a custom one with that tile as its first
            // (see "Greenhouses"). It's paid for when it's built, and switched on
            glass(s, i, shape = null) {
                const isCustom = shape !== null;
                const price = isCustom || !isOpen(s, 'greenhouse') ? null : cost(s, 'greenhouse');
                if (!isCustom && price === null) return no('soldOut');
                const why = isCustom ? cantDraw(s, i, shape) : cantGlass(s, i);
                if (why) return no(why);
                const pays = isCustom ? customCost(shape) : price;
                if (s.coins < pays) return no('coins');
                s.coins -= pays;
                if (!isCustom) get(s, 'greenhouse');
                const tiles = glassTiles(s, i, shape);
                for (const n of tiles) settle(s, n);
                s.greenhouses.push({ at: i, on: true, lit: false, shape: isCustom ? structuredClone(shape) : null });
                shutOut(s);
                powerTurn(s);
                return { tiles, coins: -pays };
            },

            // ["shift", tile, number]: move that greenhouse (its place in s.greenhouses) to stand with that tile as its first one, for free.
            // What grows in it stays where it is
            shift(s, i, number) {
                const house = Number.isInteger(number) ? s.greenhouses[number] : undefined;
                if (!house || house.at === i) return no('cantShift');
                const why = cantGlass(s, i, number, house.shape);
                if (why) return no(why);
                const [before, tiles] = [glassTiles(s, house.at, house.shape), glassTiles(s, i, house.shape)];
                for (const n of [...before, ...tiles]) settle(s, n);
                house.at = i;
                rainOn(s, before);
                shutOut(s);
                return { tiles, before };
            },

            // ["redraw", tile, number, shape]: change that custom greenhouse to that shape, with that tile as its first one. What grows there stays, and so do its
            // place in s.greenhouses and its switch. New tiles are paid for, and for the ones that are gone some of the coins come back
            redraw(s, i, number, shape) {
                const house = Number.isInteger(number) ? s.greenhouses[number] : undefined;
                if (!house?.shape) return no('noHouse');
                const why = cantDraw(s, i, shape, number);
                if (why) return no(why);
                if (house.at === i && JSON.stringify(house.shape) === JSON.stringify(shape)) return no('cantRedraw');
                const pays = redrawCost(house, shape);
                if (s.coins < pays) return no('coins');
                s.coins -= pays;
                const [before, tiles] = [glassTiles(s, house.at, house.shape), glassTiles(s, i, shape)];
                for (const n of [...before, ...tiles]) settle(s, n);
                chargeUp(s); // it has used what the old shape uses until now
                Object.assign(house, { at: i, shape: structuredClone(shape) });
                rainOn(s, before);
                shutOut(s);
                powerTurn(s);
                return { tiles, before, coins: 0 - pays };
            },

            // ["raze", number]: take that greenhouse down, for some of the coins it cost. What grows there stays
            raze(s, number) {
                const house = Number.isInteger(number) ? s.greenhouses[number] : undefined;
                if (!house) return no('noHouse');
                const coins = houseValue(s, house);
                const before = glassTiles(s, house.at, house.shape);
                for (const n of before) settle(s, n);
                chargeUp(s); // as in "redraw"
                s.housesMost = Math.max(s.housesMost, s.greenhouses.length);
                s.greenhouses.splice(number, 1);
                if (!house.shape) s.bought.greenhouse = Math.max(0, has(s, 'greenhouse') - 1); // so the next one costs what this one did
                s.coins += coins;
                rainOn(s, before);
                powerTurn(s);
                return { before, coins };
            },

            // ["m", tile]: shoo the crow or the mole away from it, for a few coins (see "Crows")
            m(s, i) {
                const mole = hasMole(s, i, s.time);
                if (!mole && !hasCrow(s, i, s.time)) return no('noCrow');
                const coins = crowCoins(s, i);
                earn(s, coins);
                if (mole) s.chased++;
                else s.shooed++;
                nextCrow(s, s.time);
                return { coins, mole };
            },

            // ["x", tile]: pull the weeds with the Weeder, which has to be bought first. After the first ones they come by luck (see "Weeds")
            x(s, i) {
                if (!has(s, 'weeder')) return no('noTool');
                if (!s.tiles[i] || !hasWeeds(s, i, s.time)) return no('noWeeds');
                settle(s, i);
                s.tiles[i].weeds = NO_WEEDS;
                show(s, 'weeds');
                return {};
            },

            // ["s", tile, "scarecrow", "giantSprinkler", "panel" or "turbine"]: put one there, or a sprinkler without a name. One of 2x2 tiles
            // gets that tile as its top left one. Fertilizer in the soil is lost
            s(s, i, id = null) {
                const what = id ?? 'sprinkler';
                if (!CONFIG.placed.includes(what) || spare(s, what) < 1) return no('cantPlace');
                if (!hasRoom(s, i, what)) return no(CONFIG.wide.includes(what) ? 'noRoom' : 'cantPlace');
                const tiles = under(s, i, what);
                if (CONFIG.outdoors.includes(what) && tiles.some((n) => houseOf(s, n) !== -1)) return no('underGlass');
                if (tiles.some((n) => s.tiles[n].sick)) return no('isSick');
                if (tiles.some((n) => isDying(s.tiles[n], s.time))) return no('isDying');
                settleAll(s);
                tiles.forEach((n, part) => {
                    const tile = s.tiles[n];
                    tile[what] = CONFIG.wide.includes(what) ? part + 1 : true;
                    tile.tilled = false;
                    tile.fed = null;
                    tile.replant = null;
                    tile.refeed = null;
                });
                if (what === 'panel' || what === 'turbine') {
                    s.power[what]++;
                    powerTurn(s);
                }
                return { tiles };
            },

            // ["f", tile, fertilizer]: put one on it, which can make it sick. The Fertilizer Drone puts the same one there again
            // after the harvest. Purge Powder is only for the drones
            f(s, i, id) {
                if (id === CONFIG.purge) return no('onlyDrones');
                const why = isKey(FERTILISERS, id) ? cantFertilise(s, i) : 'cantFertilise';
                if (why) return no(why);
                if (!(s.fertilisers[id] > 0)) return no('fertilisers');
                settle(s, i);
                s.fertilisers[id]--;
                s.tiles[i].fed = id;
                s.tiles[i].refeed = id;
                return { sick: spoil(s, i) };
            },

            // ["v", crop or good, how many]: sell them from the silo or the pantry
            v(s, id, count) {
                if (isLoose(id)) {
                    if (!Number.isInteger(count) || count < 1 || count > s.loose[id]) return no('cantSell');
                    const coins = CONFIG.loose[id].sells * count;
                    s.loose[id] -= count;
                    earn(s, coins);
                    return { coins };
                }
                if (isGood(id)) {
                    if (!Number.isInteger(count) || count < 1 || count > (s.goods[id] ?? 0)) return no('cantSell');
                    const [coins] = goodsSale(s, id, count);
                    goodsSold(s, id, count, coins);
                    return { coins };
                }
                if (!isKey(CROPS, id) || !Number.isInteger(count) || count < 1 || count > (s.silo[id] ?? 0)) return no('cantSell');
                const [coins] = sale(s, id, count, s.time);
                sold(s, id, count, coins);
                return { coins };
            },

            // ["g", crop or strain, how many]: get that many of its seeds, in the Shop or the DNA Lab, also the free ones
            g(s, id, count) {
                const price = seedOf(s, id)?.price ?? null;
                if (price === null || !Number.isInteger(count) || count < 1 || count > CONFIG.seedsAtOnce) return no('cantBuy');
                if (!isMade(s, id)) return no('notMade');
                if (s.coins < price * count) return no('coins');
                if (count > barnRoom(s)) return no('barnFull');
                s.coins -= price * count;
                s.seeds[id] = (s.seeds[id] ?? 0) + count;
                return { coins: -price * count };
            },

            // ["c", fertilizer, how many]: get that many of it in the Shop
            c(s, id, count) {
                if (!isKey(FERTILISERS, id) || !isOnSale(s, id) || !Number.isInteger(count) || count < 1) return no('cantBuy');
                const { price } = FERTILISERS[id];
                if (s.coins < price * count) return no('coins');
                if (count > barnRoom(s)) return no('barnFull');
                s.coins -= price * count;
                s.fertilisers[id] = (s.fertilisers[id] ?? 0) + count;
                return { coins: -price * count };
            },

            // ["j", seed, fertilizer or something to put down (CONFIG.placed), how many]: throw that many of it out of the barn, to make
            // room. Nothing comes back for it. Only sprinklers and scarecrows not put down can go, and they count as never
            // bought, so the next one costs what they did
            j(s, id, count) {
                if (CONFIG.placed.includes(id)) {
                    if (!Number.isInteger(count) || count < 1 || count > spare(s, id)) return no('cantThrow');
                    s.bought[id] -= count;
                    return {};
                }
                const list = isKey(FERTILISERS, id) ? s.fertilisers : seedOf(s, id) ? s.seeds : null;
                if (list === null || !Number.isInteger(count) || count < 1 || count > (list[id] ?? 0)) return no('cantThrow');
                list[id] -= count;
                return {};
            },

            // ["r", kind]: buy the next drone of that kind in the Shop. It looks for work right away, from the first tile, and then on its own beat
            r(s, id) {
                const price = isKey(CONFIG.drones, id) && isDroneOnSale(s, id) ? droneCost(s, id) : null;
                if (price === null) return no('soldOut');
                if (s.coins < price) return no('coins');
                s.coins -= price;
                s.drones.push({ kind: id, next: s.time + 1, tile: 0, goal: -1, there: 0, job: null, done: 0, ...newDrone(s, id, price) });
                flew(s, barnSpot(s), spotOf(0));
                s.milestones[id + droneCount(s, id)] ??= s.played; // not again after one was sold
                return { coins: -price };
            },

            // ["z", number]: sell that drone. The drones in line for a charger choose again, as it may have been before them
            z(s, number) {
                const n = s.drones.findIndex((drone) => drone.no === number);
                if (n === -1) return no('noDrone');
                const coins = droneValue(s, s.drones[n]);
                s.coins += coins;
                s.drones.splice(n, 1);
                replug(s);
                return { coins };
            },

            // ["u", number, upgrade]: give that drone the next level of it. A better battery comes with the extra jobs
            // charged, but a drone at a charger gets them once it's full
            u(s, number, upgrade) {
                const drone = s.drones.find((one) => one.no === number);
                if (!drone) return no('noDrone');
                const price = isKey(CONFIG.droneUpgrades, upgrade) ? upgradeCost(drone, upgrade) : null;
                if (price === null) return no('soldOut');
                if (s.coins < price) return no('coins');
                s.coins -= price;
                const before = droneBattery(drone);
                drone.upgrades[upgrade]++;
                drone.paid += price;
                if (drone.plug === -1) drone.charge += droneBattery(drone) - before;
                return { coins: -price };
            },

            // ["i", number, skin]: paint that drone, or back in its own colour with null (or nothing, as the server reads a
            // missing one as null)
            i(s, number, skin = null) {
                const drone = s.drones.find((one) => one.no === number);
                if (!drone) return no('noDrone');
                if ((skin !== null && !isKey(CONFIG.droneSkins, skin)) || skin === drone.skin) return no('cantPaint');
                const price = skin === null ? 0 : CONFIG.droneSkins[skin].cost;
                if (s.coins < price) return no('coins');
                s.coins -= price;
                drone.skin = skin;
                return { coins: -price };
            },

            // ["paint", skin]: paint the android, or back in its own colour with null. A skin costs something the first time only
            paint(s, skin = null) {
                if (!isPaintOpen(s) || (skin !== null && !isKey(CONFIG.androidSkins, skin)) || skin === s.skin) return no('cantPaint');
                const price = skin === null || s.skins.includes(skin) ? 0 : CONFIG.androidSkins[skin].cost;
                if (s.coins < price) return no('coins');
                s.coins -= price;
                if (price > 0) s.skins.push(skin);
                s.skin = skin;
                return { coins: -price };
            },

            // ["wear", what, true or false]: put that on the android, or take it off (CONFIG.androidWear). The Battery Backpack
            // is only a charger while it's on
            wear(s, what, on) {
                if (!isPaintOpen(s) || !CONFIG.androidWear.includes(what) || typeof on !== 'boolean' || (what !== 'light' && !has(s, what)) || wears(s, what) === on) return no('cantWear');
                s.off = on ? s.off.filter((one) => one !== what) : [...s.off, what];
                if (what === 'backpack') {
                    if (on) replug(s);
                    else unplug(s);
                }
                return {};
            },

            // ["hat", hat]: give the android that hat, or its straw hat again with null. A hat costs something the first time only
            hat(s, hat = null) {
                if (!isPaintOpen(s) || (hat !== null && !isKey(CONFIG.androidHats, hat)) || hat === s.hat) return no('cantWear');
                const price = hat === null || s.hats.includes(hat) ? 0 : CONFIG.androidHats[hat].cost;
                if (s.coins < price) return no('coins');
                s.coins -= price;
                if (price > 0) s.hats.push(hat);
                s.hat = hat;
                return { coins: -price };
            },

            // ["research", gene]: start researching the next level of that gene in the DNA Lab. It takes the coins, the crops out
            // of the silo (the low quality ones first and the tasty ones last) and the fertilizer out of the barn right away, and
            // then a while, one level at a time
            research(s, id) {
                if (!has(s, 'lab')) return no('noLab');
                const cost = isKey(GENES, id) ? researchCost(s, id) : null;
                if (!cost) return no('cantResearch');
                if (GENES[id].rare && s.vines.won === 0) return no('isRare');
                if (inResearch(s)) return no('researchBusy');
                if (s.coins < cost.coins) return no('coins');
                const [crops, fertilisers] = [Object.entries(cost.crops), Object.entries(cost.fertilisers ?? {})];
                if (crops.some(([crop, count]) => (s.silo[crop] ?? 0) < count) || fertilisers.some(([one, count]) => (s.fertilisers[one] ?? 0) < count)) return no('researchNeeds');
                s.coins -= cost.coins;
                for (const [crop, count] of crops) {
                    s.silo[crop] -= count;
                    takeWorst(s, crop, count);
                }
                for (const [one, count] of fertilisers) s.fertilisers[one] -= count;
                const doneAt = s.time + researchMs(s, id);
                s.researched[id] = researched(s, id) + 1;
                s.researching = { gene: id, doneAt };
                return { coins: -cost.coins, level: s.researched[id] };
            },

            // ["lab", crop, genes]: make a strain of that crop in the DNA Lab, with those genes ({gene: level}, none of them 0),
            // which all have to be researched that far. It costs coins and takes a while, one strain at a time, and then its
            // seeds are bought with "g"
            lab(s, crop, genes) {
                if (!has(s, 'lab')) return no('noLab');
                if (!isKey(CROPS, crop) || !isUnlocked(s, crop) || typeof genes !== 'object' || genes === null || Array.isArray(genes)) return no('cantSplice');
                const isFine = Object.entries(genes).every(([id, level]) => isKey(GENES, id) && Number.isInteger(level) && level > 0 && level <= GENES[id].most
                    && !(id === 'weather' && CROPS[crop].noWater)); // it would do nothing for one that needs no water
                const points = isFine ? genePoints(genes) : 0;
                if (points < 1 || points > CONFIG.genePoints) return no('cantSplice');
                if (Object.entries(genes).some(([id, level]) => level > researched(s, id))) return no('notResearched');
                if (s.strains.some((one) => one.crop === crop && GENE_IDS.every((id) => (one.genes[id] ?? 0) === (genes[id] ?? 0)))) return no('sameStrain');
                if (s.strains.length >= CONFIG.strainsMost) return no('labFull');
                if (inLab(s)) return no('labBusy');
                const cost = makeCost(genes);
                if (s.coins < cost) return no('coins');
                s.coins -= cost;
                const id = `x${++s.strainsMade}`;
                s.strains.push({ id, crop, genes: { ...genes }, madeAt: s.time + makeMs(genes) });
                return { id, coins: -cost };
            },

            // ["bin", strain]: throw out a strain with all of its seeds, for no coins, also one that's still being made. The
            // ones growing go on, and where the drones would have planted it, they plant the plain crop
            bin(s, id) {
                const strain = s.strains.find((one) => one.id === id);
                if (!strain) return no('noStrain');
                s.strains.splice(s.strains.indexOf(strain), 1);
                delete s.seeds[id];
                delete s.keep[id];
                for (const tile of s.tiles) {
                    if (tile?.replant === id) tile.replant = strain.crop;
                    if (tile?.planCrop === id) tile.planCrop = strain.crop;
                    if (tile?.vine?.under.replant === id) tile.vine.under.replant = strain.crop;
                }
                return {};
            },

            // ["l", tiles, what, value]: plan those tiles for the drones (see "The drone plan"). what: "planCrop" with a crop
            // that's open or a strain (only in greenhouses for one that needs it), "planFed" with a fertilizer that's on sale (not Purge Powder), or "avoid" with a list of the kinds of drones that
            // don't work there. null, or [] for avoid, takes that part of the plan away, and null also what was last planted or
            // put there by hand (also under a vine), or else the drones would just go on with that
            l(s, tiles, what, value = null) {
                if (!s.drones.length) return no('noDrones');
                if (!Array.isArray(tiles) || !tiles.length || tiles.length > STRIDE * STRIDE || !tiles.every((i) => Number.isInteger(i) && s.tiles[i])) return no('cantPlan');
                let plan = value;
                if (what === 'planCrop') {
                    if (value !== null && !seedOf(s, value)) return no('cantPlan');
                    if (value !== null && needsGlass(s, value) && tiles.some((i) => houseOf(s, i) === -1)) return no('needsGlass');
                } else if (what === 'planFed') {
                    if (value !== null && !(isKey(FERTILISERS, value) && value !== CONFIG.purge && isOnSale(s, value))) return no('cantPlan');
                } else if (what === 'avoid' && Array.isArray(value)) {
                    plan = Object.keys(CONFIG.drones).filter((kind) => value.includes(kind)); // always in the same order
                    if (plan.length !== value.length) return no('cantPlan');
                } else {
                    return no('cantPlan');
                }
                for (const i of tiles) {
                    const tile = s.tiles[i];
                    tile[what] = plan;
                    if (plan === null) {
                        tile[BY_HAND[what]] = null;
                        if (tile.vine) tile.vine.under[BY_HAND[what]] = null;
                    }
                }
                return {};
            },

            // ["q", farm]: buy that one of the other farms (its number in CONFIG.farms). It goes on as before, and pays a
            // commission on each of its loads from now on
            q(s, n) {
                if (!Number.isInteger(n) || !CONFIG.farms[n] || isFarmOwned(s, n)) return no('cantBuyFarm');
                const price = isBuyoutOpen(s) ? buyoutCost(s) : null;
                if (price === null) return no('soldOut');
                if (s.coins < price) return no('coins');
                s.coins -= price;
                s.owned.push({ farm: n, paid: price, got: 0, avoids: [], field: Array(CONFIG.fieldParts).fill(null), glass: 0, drones: 0, sellAt: null, kept: [] });
                s.milestones[`buyout${s.owned.length}`] = s.played;
                return { coins: -price };
            },

            // ["avoid", farm, crops]: ask that bought farm to stay out of those crops from now on, at most CONFIG.avoidsMost of
            // them and none with []. If it grows one of them, it picks another in the market's next round, before its next load
            avoid(s, n, crops) {
                if (!Number.isInteger(n) || !isFarmOwned(s, n)) return no('notYours');
                if (!Array.isArray(crops) || crops.length > CONFIG.avoidsMost || !crops.every((id) => isKey(CROPS, id) && isTraded(s, id))) return no('cantAvoid');
                const avoids = CROP_IDS.filter((id) => crops.includes(id)); // always in the same order, and each of them once
                if (avoids.join() === avoidsOf(s, n).join()) return no('cantAvoid');
                s.owned.find((one) => one.farm === n).avoids = avoids;
                return {};
            },

            // ["field", farm, part, crop]: that part of the bought farm's field has that crop from now on, or the farmer's own pick with null
            field(s, n, part, crop = null) {
                const one = s.owned.find(({ farm }) => farm === n);
                if (!one) return no('notYours');
                const why = cantSow(s, one, part, crop);
                if (why) return no(why);
                if (one.field[part] === crop) return no('cantSow');
                one.field[part] = crop;
                return {};
            },

            // ["house", farm]: build a greenhouse there, on the first part without one
            house(s, n) {
                const one = s.owned.find(({ farm }) => farm === n);
                if (!one) return no('notYours');
                const price = isHouseOnSale(s) ? farmHouseCost(one) : null;
                if (price === null) return no('soldOut');
                if (s.coins < price) return no('coins');
                s.coins -= price;
                one.paid += price;
                one.glass++;
                return { coins: -price };
            },

            // ["crew", farm]: buy a drone for that farm
            crew(s, n) {
                const one = s.owned.find(({ farm }) => farm === n);
                if (!one) return no('notYours');
                const price = farmDroneCost(one);
                if (price === null) return no('soldOut');
                if (s.coins < price) return no('coins');
                s.coins -= price;
                one.paid += price;
                one.drones++;
                return { coins: -price };
            },

            // ["least", farm, percent]: that farm only sells what pays at least that many percent of its usual price, or at any price with null
            least(s, n, percent = null) {
                const one = s.owned.find(({ farm }) => farm === n);
                if (!one) return no('notYours');
                if (percent !== null && (!Number.isInteger(percent) || percent < 1 || percent > CONFIG.farmLeastMost)) return no('cantSellAt');
                one.sellAt = percent;
                return {};
            },

            // ["e", kind]: buy the next charging station of that kind in the Shop. The drones in line for a charger choose again
            e(s, id) {
                const price = isKey(CONFIG.chargers, id) && isChargerOnSale(s, id) ? chargerCost(s, id) : null;
                if (price === null) return no('soldOut');
                if (s.coins < price) return no('coins');
                s.coins -= price;
                s.chargers.push(id);
                s.milestones[id + chargerCount(s, id)] = s.played;
                replug(s);
                return { coins: -price };
            },

            // ["k", seed or fertilizer, how many]: the Auto Trader keeps that many of it from now on, and none with 0
            k(s, id, count) {
                if (!has(s, 'trader')) return no('noTrader');
                if (!canKeep(s, id) || !Number.isInteger(count) || count < 0 || count > CONFIG.traderKeepMost) return no('cantKeep');
                if (count === 0) delete s.keep[id];
                else s.keep[id] = count;
                return {};
            },

            // ["o", percent, "goods"]: the Auto Trader sells every good that pays at least that many percent of its usual price, or every
            // crop without "goods", and none with null (or nothing, as the server reads a missing one as null)
            o(s, percent = null, what = null) {
                if (!has(s, 'trader')) return no('noTrader');
                if (percent !== null && (!Number.isInteger(percent) || percent < 0 || percent > CONFIG.traderPercentMost)) return no('cantSellAt');
                if (what !== null && what !== 'goods') return no('cantSellAt');
                s[what === null ? 'sellAt' : 'sellGoodsAt'] = percent;
                return {};
            },

            // ["lamps", number, true or false]: switch that greenhouse (its place in s.greenhouses) on or off
            lamps(s, number, on) {
                const house = Number.isInteger(number) ? s.greenhouses[number] : undefined;
                if (!house || typeof on !== 'boolean' || house.on === on) return no('cantSwitch');
                house.on = on;
                powerTurn(s);
                return {};
            },

            // ["rank", number]: that greenhouse goes one place up the list, before the one that kept its light longer than it
            rank(s, number) {
                if (!Number.isInteger(number) || number < 1 || !s.greenhouses[number]) return no('cantSwitch');
                s.greenhouses.splice(number - 1, 2, s.greenhouses[number], s.greenhouses[number - 1]);
                powerTurn(s);
                return {};
            },

            // ["back"]: the player is back after so long that the lamps had gone out. Any move lights them again (see apply()), and this is one that
            // does nothing else, for the page to send as soon as somebody is there
            back(s) {
                return s.power.resting && s.greenhouses.length > 0 ? {} : no('nothingNew');
            },

            // ["reserve", crop or good, how many]: keep that many of it back, so the Auto Trader (and the page's Sell all) leaves
            // them, and none with 0
            reserve(s, id, count) {
                if (!has(s, 'trader') && !hasMachine(s)) return no('cantReserve');
                if (!(isKey(CROPS, id) || isGood(id)) || !Number.isInteger(count) || count < 0 || count > CONFIG.reserveMost) return no('cantReserve');
                if (count === 0) delete s.reserve[id];
                else s.reserve[id] = count;
                return {};
            },

            // ["make", good, batches]: put that many batches of it in its machine's queue. What they need leaves the silo and the
            // pantry now, the low quality crops first
            make(s, id, times) {
                if (!isGood(id) || !canMake(s, id) || !Number.isInteger(times) || times < 1) return no('cantMake');
                const { machine } = GOODS[id];
                const needs = Object.entries(GOODS[id].needs);
                if (s.machines[machine].queue.length + times > queueMost(s, machine)) return no('queueFull');
                if (needs.some(([need, count]) => (keptIn(s, need)[need] ?? 0) < count * times)) return no('makeNeeds');
                for (let n = 0; n < times; n++) {
                    const batch = { no: ++s.batches, id, poor: [], tasty: [] };
                    for (const [need, count] of needs) {
                        const [bad, good] = takeOut(s, need, count);
                        batch.poor.push(bad);
                        batch.tasty.push(good);
                    }
                    s.machines[machine].queue.push(batch);
                }
                startBatch(s, machine);
                return { machine };
            },

            // ["cancel", number]: take that batch out of its queue, when it hasn't been started. All that went in it comes back as
            // it was, also when the silo or the pantry is full by now: they can be over-full, and then nothing more fits until some of it is gone
            cancel(s, number) {
                for (const machine of CONFIG.machines) {
                    const { queue } = s.machines[machine];
                    const n = queue.findIndex((batch) => batch.no === number);
                    if (n === -1) continue;
                    if (n === 0) return no('isStarted');
                    const [batch] = queue.splice(n, 1);
                    Object.entries(GOODS[batch.id].needs).forEach(([need, count], place) => {
                        const list = keptIn(s, need);
                        list[need] = (list[need] ?? 0) + count;
                        if (batch.poor[place] > 0) s.poor[need] = poor(s, need) + batch.poor[place];
                        if (batch.tasty[place] > 0) s.tasty[need] = tasty(s, need) + batch.tasty[place];
                    });
                    if (s.contract) fillContract(s); // a contract taken since may need some of it
                    return { id: batch.id };
                }
                return no('noBatch');
            },

            // ["seen"]: the player has been told about the chapter they're in. Only needed for one that was added after they had
            // finished all the others, as they get there without a move (see chapter below)
            seen(s) {
                const chapter = Math.min(s.chapter, CONFIG.chapters.length);
                if (s.chapterSeen >= chapter) return no('nothingNew');
                s.chapterSeen = chapter;
                return {};
            },

            // ["told", id]: the owner has said that talk (CONFIG.story) to the end, so he doesn't say it again, and the player has what it opens (see
            // "What a new player is shown"). What it takes for him to come is only checked by the page (see "Niels" in farm.js)
            told(s, id) {
                if (typeof id !== 'string' || !isKey(CONFIG.story, id) || CONFIG.story[id].chapter > s.chapter || isFree(s)) return no('noTalk');
                if (s.told.includes(id)) return no('nothingNew');
                s.told.push(id);
                for (const what of CONFIG.story[id].opens ?? []) show(s, what);
                return {};
            },

            // ["a", number]: take that one of the offers. The upfront part is paid now, but only counts as earned once the
            // contract is done. What the silo has for it goes in right away, which can be all of it. The other offers are gone
            a(s, n) {
                const offer = Number.isInteger(n) ? s.offers[n] : undefined;
                if (!offer) return no('noOffer');
                s.contract = { ...offer, got: Object.fromEntries(Object.keys(offer.wants).map((id) => [id, 0])), until: s.rounds + offer.rounds };
                s.offers = [];
                s.coins += contractUpfront(offer);
                return { coins: contractUpfront(offer), gave: fillContract(s) };
            },

            // ["n"]: break the contract, for the fine. What was delivered for it is gone
            n(s) {
                if (!s.contract) return no('noContract');
                const fine = contractFine(s.contract);
                if (s.coins < fine) return no('coins');
                s.coins -= fine;
                s.contracted.broken++;
                s.contracted.fines += fine;
                addReputation(s, s.contract.factory, -CONFIG.reputationLoss);
                contractOver(s);
                return { coins: -fine };
            },

            // ["fresh"]: swap all the offers for new ones, once every contractFresh rounds. Not while the next ones are on their way
            fresh(s) {
                if (!s.offers.length) return no('noOffers');
                if (s.freshAt > s.rounds) return no('tooFresh');
                s.freshAt = s.rounds + CONFIG.contractFresh;
                newOffers(s);
                return {};
            },

            // ["help", n, "fibre"]: deliver job n of the outbreak, all of it at once. Fences are only built with fibre, never paid for with coins,
            // and the move has to say so. The last job also pays the bonus, and then it's over
            help(s, n, pay = null) {
                if (!s.outbreak) return no('noOutbreak');
                const job = Number.isInteger(n) ? s.outbreak.jobs[n] : undefined;
                if (!job || ![null, 'fibre'].includes(pay)) return no('unknown');
                if (job.done) return no('isDelivered');
                const { id, count } = job;
                if (isGood(id) || isLoose(id)) {
                    if ((keptIn(s, id)[id] ?? 0) < count) return no('tooFew');
                    takeOut(s, id, count);
                } else {
                    const paid = pay === 'fibre' ? payFence(s, true, count) : no('onlyFibre');
                    if (paid.no) return paid;
                }
                const { farm, jobs, bonus } = s.outbreak;
                job.done = true;
                s.outbreaks.jobs++;
                const isWhole = jobs.every(({ done }) => done);
                if (isWhole) {
                    s.outbreaks.whole++;
                    outbreakOver(s);
                }
                const pays = job.pays + (isWhole ? bonus : 0);
                earn(s, pays);
                s.outbreaks.got += pays;
                return { farm, pays, isWhole };
            },

            // ["b", id]: buy the next one of it in the shop: More Land, the Weeder, or something to put down, once that's unlocked. A
            // sprinkler or scarecrow goes in the barn until it's put down
            b(s, id) {
                const price = isKey(CONFIG.shop, id) && isOpen(s, id) && id !== 'greenhouse' ? cost(s, id) : null; // that's bought where it's built (the move "glass")
                if (price === null) return no('soldOut');
                if (s.coins < price) return no('coins');
                if (CONFIG.placed.includes(id) && barnRoom(s) < 1) return no('barnFull');
                s.coins -= price;
                get(s, id);
                if (id === 'land') openTiles(s);
                return { coins: -price };
            },

            // ["unlock", id]: unlock that part of the tree, or get an upgrade's next level, which is also how the Shop sells them in Free play. The truck brings the first contracts
            // to choose from
            unlock(s, id) {
                const why = isKey(CONFIG.tree, id) ? cantUnlock(s, id) : 'soldOut';
                if (why) return no(why);
                const price = unlockCost(s, id);
                const room = batteryCap(s);
                chargeUp(s); // as far as the batteries there were could hold
                s.coins -= price;
                if (isUpgrade(id)) get(s, id);
                else s.opened[id] = s.played;
                if (id === 'truck') newOffers(s);
                if (id === 'backpack') replug(s); // a new charger
                if (id === 'powerHouse') {
                    s.power.stored += batteryCap(s) - room; // new batteries come charged
                    powerTurn(s);
                }
                return { coins: -price };
            },

            // ["chapter"]: start the next chapter, once this one's tasks are done. It pays the finished one's reward, and the player has all that the
            // talks before it open, but for a pest they haven't met, which waits for its talk (anytime)
            chapter(s) {
                if (!isChapterDone(s)) return no('chapterNotDone');
                const { reward } = CONFIG.chapters[s.chapter - 1];
                gain(s, reward);
                s.chapter++;
                beginChapter(s);
                s.chapterSeen = Math.min(s.chapter, CONFIG.chapters.length);
                s.milestones[`chapter${s.chapter}`] = s.played;
                show(s, 'weeds');
                for (const talk of Object.values(CONFIG.story)) {
                    if (talk.chapter < s.chapter && !talk.anytime) for (const what of talk.opens ?? []) show(s, what);
                }
                return { coins: reward };
            },
        };

        /** How many percent extra the combo pays now. */
        const comboPercent = (s) => Math.min(CONFIG.comboMax, s.combo.count * CONFIG.comboStep[has(s, 'gloves')]);

        // ----- The game

        /** A new game. mode: 'story' or 'free'. */
        function newState(seed, now, mode = 'story') {
            const s = {
                version: CONFIG.version, mode, seed, time: now,
                coins: 0, earned: 0, rest: 0, income: { n: 0, now: 0, before: 0 },
                chapter: 1, chapterSeen: 1, since: {}, told: [], shown: [], opened: {}, picked: {},
                bought: {}, seeds: {}, fertilisers: {}, silo: {}, tasty: {}, poor: {},
                tiles: Array(STRIDE * STRIDE).fill(null),
                combo: { count: 0, until: 0 },
                golden: null, goldenAt: 0, goldens: 0, caught: 0, harvests: 0, titans: 0, sown: 0,
                growthUntil: 0, priceUntil: 0, weatherAt: 0, sunUntil: 0,
                crow: null, crowAt: 0, crows: 0, shooed: 0, scared: 0, pecked: 0,
                mole: null, moles: 0, chased: 0, dugUp: 0,
                skin: null, skins: [], off: [], hat: null, hats: [],
                stickers: {}, nightCaught: 0,
                sickAt: 0, sickRolls: 0, sickened: 0,
                researched: {}, researching: null, strains: [], strainsMade: 0, failsAt: 0, failures: { wilted: 0, stunted: 0, wild: 0, sick: 0 },
                farms: [], factories: [], stores: [], pricesBefore: {}, prices: {}, rounds: 0, roundAt: now + CONFIG.marketMs,
                drones: [], dronesMade: 0, droneDone: { h: 0, t: 0, p: 0, x: 0, f: 0, w: 0, k: 0, v: 0 },
                keep: {}, sellAt: null, traded: { sold: 0, goods: 0, got: 0, spent: 0 }, chargers: [],
                loose: Object.fromEntries(Object.keys(CONFIG.loose).map((id) => [id, 0])),
                goods: {}, made: {}, goodsWant: Object.fromEntries(GOOD_IDS.map((id) => [id, CONFIG.goodsStart])), goodsSold: { count: 0, got: 0 },
                machines: Object.fromEntries(CONFIG.machines.map((id) => [id, { queue: [], from: 0, doneAt: 0, waits: false }])), batches: 0, reserve: {}, sellGoodsAt: null,
                vines: { plant: null, wave: 0, next: 0, on: [], back: [], luck: 0, cut: 0, pulled: 0, won: 0, notes: 0 },
                berryAt: 0, berries: 0,
                greenhouses: [], housesMost: 0, power: { stored: 0, made: 0, gives: 0, at: now, next: 0, resting: false, ranOut: 0, panel: 0, turbine: 0 },
                offers: [], offersAt: 0, freshAt: 0, contract: null, contracted: { made: 0, done: 0, goods: 0, missed: 0, broken: 0, got: 0, fines: 0 },
                outbreak: null, outbreakAt: 0, outbreaks: { made: 0, jobs: 0, whole: 0, got: 0 },
                reputation: CONFIG.factories.map(() => [0, 0]), owned: [],
                tapTime: 0, played: 0, lastAction: now, milestones: {}, loadedAt: 0, slot: 0,
            };
            if (mode === 'free') freePlay(s);
            openTiles(s);
            openMarket(s);
            nextGolden(s, now);
            nextCrow(s, now + CONFIG.crowFirstMs);
            weatherTurn(s);
            if (mode === 'free') newOffers(s); // it has the truck
            return s;
        }

        /** Golden crops come and fade up to that time. */
        function goldensBy(s, to, look) {
            while (s.golden ? s.golden.until <= to : goldenBy(s, to, look)) {
                if (s.golden.until <= to) nextGolden(s, s.golden.until); // nobody caught it
            }
        }

        /**
         * Plays the game forward to that time. Crops need nothing for it (see "Growing"), only the golden ones, the crows,
         * the drones, the market (with the Auto Trader after each round), the weather, a sickness that spreads, modified crops
         * that fail, the vines, the Vine Berries, the power and the machines (one time for each batch) do. The drones, the crows, the sickness, the failures and the golden crops change the same tiles, the Auto Trader the silo, seeds and fertilizer the drones use, and the weather
         * how fast the crops grow, so they all take turns in the order they happen. A crow lands (or a mole comes up) before anything else
         * happens (that only says where it is, or that it was kept away), and eats the crop at its time like the others. At the
         * same moment the drones go first, then the crow, the market, the weather, the sickness, the failures, the vines, the Vine Berries, the power and the machines.
         */
        function advance(s, to) {
            let look = lookOf(); // kept from one drone's turn to the next
            for (;;) {
                const n = nextDrone(s, to);
                const droneAt = n === -1 ? Infinity : s.drones[n].next;
                const roundAt = s.roundAt <= Math.min(to, s.lastAction + CONFIG.marketAwayMs) ? s.roundAt : Infinity;
                const weatherAt = s.weatherAt <= Math.min(to, s.lastAction + CONFIG.weatherAwayMs) ? s.weatherAt : Infinity;
                const sickAt = s.sickAt > 0 && s.sickAt <= Math.min(to, s.lastAction + CONFIG.sickAwayMs) ? s.sickAt : Infinity;
                const failsAt = s.failsAt > 0 && s.failsAt <= to ? s.failsAt : Infinity; // also away, as there's only one for each seed planted
                const machine = nextMachine(s, to);
                const madeAt = machine === null ? Infinity : s.machines[machine].doneAt;
                const vinesAt = s.vines.next > 0 && s.vines.next <= Math.min(to, s.lastAction + (s.vines.on.length > 0 ? CONFIG.vineAwayMs : CONFIG.vineBackMs)) ? s.vines.next : Infinity;
                const berryAt = s.berryAt > 0 && s.berryAt <= Math.min(to, s.lastAction + CONFIG.berryAwayMs) ? s.berryAt : Infinity;
                const powerTime = powerNext(s, to);
                const next = Math.min(droneAt, roundAt, weatherAt, sickAt, failsAt, vinesAt, berryAt, powerTime, madeAt);
                pestBy(s, next === Infinity ? to : next);
                const pest = s.crow ?? s.mole;
                const pestAt = pest && pest.until <= to ? pest.until : Infinity;
                const at = Math.min(next, pestAt);
                goldensBy(s, at === Infinity ? to : at, look);
                if (at === Infinity) break;
                s.time = at;
                if (droneAt === at) {
                    droneTurn(s, n, look);
                    continue;
                }
                look = lookOf(); // anything else can change any tile, and how fast all of them grow
                if (pestAt === at) {
                    if (s.crow) peck(s);
                    else digUp(s);
                } else if (roundAt === at) {
                    marketRound(s);
                    contractRound(s);
                    outbreakRound(s);
                    trade(s);
                } else if (weatherAt === at) {
                    weatherTurn(s);
                } else if (sickAt === at) {
                    spread(s);
                } else if (failsAt === at) {
                    failBy(s);
                } else if (vinesAt === at) {
                    vineTurn(s);
                } else if (berryAt === at) {
                    berryTurn(s);
                } else if (powerTime === at) {
                    powerTurn(s);
                } else {
                    finishBatch(s, machine);
                }
            }
            s.time = Math.max(s.time, to);
        }

        /** Does a move at that time, and gives back what happened or {no: why it can't be done}. */
        function apply(s, [kind, ...args], at) {
            advance(s, at);
            if (!isKey(MOVES, kind)) return no('unknown');
            const isTap = !['v', 'g', 'c', 'j', 'b', 'r', 'z', 'u', 'i', 'k', 'o', 'e', 'a', 'n', 'fresh', 'l', 'q', 'avoid', 'field', 'house', 'crew', 'least', 'paint', 'wear', 'hat', 'research', 'lab', 'bin', 'unlock', 'chapter', 'make', 'cancel', 'reserve', 'seen', 'told', 'help', 'lamps', 'rank', 'raze', 'back'].includes(kind); // on a tile, so a tile's number comes first
            if (isTap && !Number.isInteger(args[0])) return no('unknown');

            // The tap limit: tapTime is when all the taps so far have been worked off
            const isDrag = ((kind === 'p' || kind === 'f') && has(s, 'seedBag')) || (kind === 'h' && has(s, 'wheelbarrow'));
            const tapTime = Math.max(s.tapTime, s.time) + (isDrag ? CONFIG.dragMs : CONFIG.tapMs);
            if (isTap && tapTime - s.time > CONFIG.tapBurstMs) return no('tooFast');

            const before = s.played;
            s.played += Math.min(s.time - s.lastAction, CONFIG.playedGapMs);
            const result = MOVES[kind](s, ...args);
            if (result.no) {
                s.played = before;
                return result;
            }
            if (s.time - s.lastAction > CONFIG.goldenAwayMs && !s.golden && s.goldenAt <= s.time) nextGolden(s, s.time); // back again
            if (s.time - s.lastAction > CONFIG.crowAwayMs && !s.crow && !s.mole && s.crowAt <= s.time) nextCrow(s, s.time); // and so are the crows and the moles
            if (s.roundAt <= s.time) s.roundAt = s.time + CONFIG.marketMs; // the market stood still, and goes on from here
            if (s.weatherAt <= s.time) weatherTurn(s); // and so did the weather
            if (s.sickAt > 0 && s.sickAt <= s.time) s.sickAt = s.time + CONFIG.sickSpreadMs; // and a sickness
            if (s.berryAt > 0 && s.berryAt <= s.time) s.berryAt = s.time + CONFIG.berryMs; // and the Vine Berries
            if (s.vines.next > 0 && s.vines.next <= s.time) { // and the vines, with the roots that come back
                const later = s.time + CONFIG.vineBackMs - s.vines.next;
                s.vines.next += later;
                for (const one of s.vines.back) one.at += later;
            }
            if (s.vines.plant === null && s.chapter >= CONFIG.vineChapter && !isFree(s)) startVines(s);
            s.drones.forEach((drone) => wake(drone, s.time + 1)); // something changed, and a new shift starts
            unload(s); // a sale, a contract or a batch in the queue may have made room in the pantry
            s.lastAction = s.time;
            if (s.power.resting || (s.power.next > 0 && s.power.next <= s.time)) powerTurn(s); // the lamps come on again, and the power goes on from here
            if (isTap) s.tapTime = tapTime;
            return result;
        }

        // ----- Saving: the moves as they're sent, and playing them again

        /** [{move, at}, ...] as [when the first one was, the moves with the ms since the one before at their end]. */
        function pack(done) {
            return [done[0]?.at ?? 0, done.map(({ move, at }, n) => [...move, n ? at - done[n - 1].at : 0])];
        }

        /**
         * Does moves from pack() on a game, no later than now. A move that isn't newer than the game was already saved, so
         * it's left out: each one has to be at least 1 ms after the one before. The time isn't moved on to now, since
         * advance() gives the same game whenever that happens, and then moves still on their way aren't too old.
         */
        function replay(s, from, moves, now) {
            let at = from;
            for (const packed of moves.slice(0, CONFIG.maxMoves)) {
                if (!Array.isArray(packed)) continue;
                const move = [...packed];
                const ms = move.pop();
                if (!Number.isSafeInteger(ms) || ms < 0) continue;
                at = Math.min(at + ms, now);
                if (at > s.time) apply(s, move, at);
            }
        }

        return {
            newState, advance, apply, pack, replay, random,
            isFree, isGone, isShown, has, wears, size, beside, sprinkled, isWet, isTaken, spare, under, hasRoom, cornerOf,
            needs, grownAt, ripeAt, isRipe, giants, giantOf, readyAt, isReady, isAsleep, hasWeeds, hasCrow, hasMole, crowCoins, BY_HAND, cropFor, fertiliserFor, sunTimes, isDay, sunTurn, nightMs, weatherFor, weatherEnd, dryAt,
            droneLevel, droneEvery, droneBattery, droneWorth, droneValue, upgradeCost,
            droneCount, isDroneOnSale, droneCost, chargerCount, isChargerOnSale, chargerCost, chargeMs, canKeep, contractNeeds, contractUpfront, contractFine, reputation,
            isFarmOwned, avoidsOf, isAsBefore, partMost, partLoad, amountWorth, keptPart, cropsOf, partPays, loadPays, isHouseOnSale, farmHouseCost, farmDroneCost, cantSow, isBuyoutOpen, isPaintOpen, buyoutCost, loadWorth, commissionOf,
            seedOf, researched, researchedLevels, researchCost, researchMs, inResearch, genePoints, strainRisk, strainPrice, makeCost, makeMs, inLab, isMade, isDead, isDying, purgeArea,
            sumOf, siloCap, siloCount, barnCap, barnCount, barnRoom, isUnlocked, creepsTo, creepsAt, outbreakWorth, hasSeed, isOnSale, isOpen, tasty, poor, cantFertilise, hotCrop, isTraded, rowOf, hasSticker, isRowFull, nightCount, hasNightSticker, demand, factoryPrice, bestFactory, marketPrice, sellers, priceBonus, trySale, saleValue, nextLoad, cost, comboPercent, goldenCoins, income,
            isGood, isLoose, keptIn, pantryCap, goodsCount, canMake, hasMachine, queueMost, batchMs, goodPrice, goodsValue, forSale,
            isUpgrade, isReached, unlockCost, cantUnlock, taskCount, chapterCount, isChapterDone,
            vinesMost, vineHeads, vineTrick, vineGene, vineSpeed, stemHits, isStem, isTangled, isArmoured, cantStrike, vineCount, hasVineSticker,
            houseOf, roofOf, glassSize, glassTiles, cantGlass, isJoined, cantDraw, customCost, customCount, houseValue, redrawCost, usesOf, needsGlass, stillBy, batteryCap, givesAt, powerAt, usedNow, comesOnAt, powerAhead, glassCount, hasGlassSticker,
        };
    };
})();
