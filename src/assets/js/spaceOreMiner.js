// Ore Mining Inc. (games/spaceOreMiner/): runs the clicker game in the browser and saves it to the server.
// The page gives the game's data and numbers in data-config (hbHubMinerConfig() in
// assets/php/games/spaceOreMiner/miner.php: buildings, upgrades, darkUpgrades, antiUpgrades, achievements, comets and
// the numbers)
// a random id for this tab in data-tab, and where the drawn icons are in data-icons (see iconBox()).The save itself comes from the first save, which also claims the game
// for this tab (a game open in another tab then gets 409 "otherTab" and stops).
// The rules in "The game" below are a copy of miner.php's, function for function, because the server plays every
// action again to check it: each click, purchase, comet, Warp Jump and Big Crunch is done here right away (so it's
// smooth) and also kept in a list with its time, which goes to /games/ore-mining-inc/save every 30 seconds, when the tab is hidden and
// when it's closed. The server answers with the save as it worked it out, and the game carries on from that, with
// whatever was done while the save was on its way done again on top.
// Times are the server's Unix ms (the difference to this computer's clock is measured on every save).
// The page has nine views (Ore, Dark Matter, Antimatter, Strange Matter, Engine, Anomalies, Milky Way, Shard Shop, Skins, in data-miner-view): the menu's links switch
// between them here, with history.pushState, so the game keeps running instead of the page loading again. The Strange
// Matter view has the skill tree, drawn here from the skills (see renderTree()). The Engine view is the Engine
// the whole site is building together (see "The Cosmic Engine"): every save's answer says how far it is. The Anomalies view has
// the challenge runs (see "Anomalies"): while the player is in one, its game is the one played (state), inside the
// save (saveState), and a banner over every view says so. The Shard Shop view spends Star Shards (see "Star Shards"),
// the Skins view picks how the game looks (see "The Skins view"), and the Milky Way view digs into Earth for Geology,
// the layers' perks and the atom's electrons (see "The Milky Way" and "The Milky Way view"; bought once with Dark Matter).
// Stats, achievements, settings and how to play are popups (data-miner-popup), opened by the buttons by the title
// (data-miner-open). The settings are the switches that skip the Warp Jump, Big Crunch and Big Rip's "are you sure?"
// boxes, kept in localStorage (SKIP_CONFIRM_KEYS).
// What hasn't been saved yet is also kept in the browser, so a page that crashes or freezes doesn't lose it: the next
// one sends it with its first save. A watchdog worker (data-watchdog, spaceOreMinerWatchdog.js) notices when the page
// freezes, and the next time the game is opened after one, it asks whether it may send a crash report. See "Crash
// recovery" and "Crash reports" near the end.
//
// The guest version at /play/ore-mining-inc (data-guest, see assets/php/guestGames/guestGames.php) plays the same, but
// saves to /play/ore-mining-inc/save (data-save), which keeps nothing: each answer has the game as a sealed token, kept
// in localStorage (GUEST_KEY, with the tab playing it) and sent with the next save. A guest can't send crash reports,
// so any crashes found are just cleared. On the members' page, a guest token found in the browser goes with the first
// save, to become the account's save if it has none yet (that's where logging in or signing up from /play leads).
(() => {
    const root = document.querySelector('[data-miner]');
    if (!root) return;

    const SAVE_URL = root.dataset.save;
    const IS_GUEST = 'guest' in root.dataset;
    const GUEST_KEY = 'hbHubGuestMiner'; // a guest's game: {tab: the tab playing it, token}

    const CONFIG = JSON.parse(root.dataset.config);
    const TAB = root.dataset.tab;
    const ICONS = root.dataset.icons; // the drawn icons, see iconBox()
    const BUILDINGS = CONFIG.buildings;
    const BUILDING_IDS = Object.keys(BUILDINGS);
    const UPGRADES = CONFIG.upgrades; // cheapest first
    const DARK_UPGRADES = CONFIG.darkUpgrades;
    const ANTI_UPGRADES = CONFIG.antiUpgrades;
    const SKILLS = CONFIG.skills;
    const ACHIEVEMENTS = CONFIG.achievements;
    const COMETS = CONFIG.comets;
    const SALT_CRIT = 1; // HBHUB_MINER_SALT_* in miner.php
    const SALT_COMET_WAIT = 2;
    const SALT_COMET_KIND = 3;
    const SALT_DIAMOND = 4;
    const SALT_LUCKY = 5;
    const SALT_SHIFT = 6;
    const SALT_ANOMALY = 7;
    const SALT_WEEKLY = 8;
    const SALT_SHIFT_SPARE = 9;
    const SALT_SHARD = 10;
    const SALT_DIG_SHARD = 11;
    const SALT_STORM = 12;
    const ENGINE_STAGES = allEngineStages(); // stage 1 first, every build's
    const SHIFTS = CONFIG.shifts;
    const ANOMALIES = CONFIG.anomalies;
    const ANOMALY_IDS = Object.keys(ANOMALIES);
    const ANOMALY_TIERS = CONFIG.anomalyTiers; // by tier number
    const SKINS = CONFIG.skins;
    const BACKDROPS = CONFIG.backdrops;
    const ENGINES = CONFIG.engines; // by number
    const SHOP = CONFIG.shop; // the Shard Shop, in its order
    const PLANETS = CONFIG.planets; // the Milky Way's, in shell order (HBHUB_MINER_PLANETS)
    const LAYER_PERKS = CONFIG.layerPerks;
    const ELECTRONS = CONFIG.electrons;

    // ----- The game: the same as miner.php. s is the save (hbHubMinerNewState() there has its shape).

    // A number from 0 up to 1, always the same for the same seed, counter and salt (hbHubMinerRandom())
    function random(seed, counter, salt) {
        let hash = (seed ^ Math.imul(counter >>> 0, 0x9E3779B1) ^ Math.imul(salt, 0x85EBCA77)) >>> 0;
        hash ^= hash >>> 16;
        hash = Math.imul(hash, 0x7FEB352D) >>> 0;
        hash ^= hash >>> 15;
        hash = Math.imul(hash, 0x846CA68B) >>> 0;
        hash ^= hash >>> 16;
        return (hash >>> 0) / 4294967296;
    }

    const has = (s, id) => s.upgrades.includes(id);
    const hasDark = (s, id) => s.darkUpgrades.includes(id);
    const hasAnti = (s, id) => s.antiUpgrades.includes(id);
    const hasSkill = (s, id) => s.skills.includes(id);
    const mod = (s, id) => s.mods.includes(id); // an Anomaly's game with its rules (hbHubMinerMod())
    const sum = (values) => values.reduce((total, value) => total + value, 0);

    // Whether a skill can be learned now, Strange Matter aside (hbHubMinerSkillOpen())
    const skillOpen = (s, id) => !hasSkill(s, id) && SKILLS[id].after.every((afterId) => hasSkill(s, afterId));

    // What all the skills learned do together (hbHubMinerSkillEffects()), worked out once per set of skills: kept with
    // the skills list it's for, which the copies of a save made below ({...s}) share
    const skillCache = new WeakMap();
    function skillEffects(s) {
        const cached = skillCache.get(s.skills);
        if (cached && cached.count === s.skills.length) return cached.effects;
        const effects = { ...CONFIG.skillNeutral, buildings: {}, start: {}, keep: [] };
        for (const id of s.skills) {
            const skill = SKILLS[id];
            const type = skill.type;
            if (type === 'buildings') {
                for (const buildingId of skill.buildings) effects.buildings[buildingId] = (effects.buildings[buildingId] ?? 1) * skill.times;
            } else if (type === 'start') {
                for (const buildingId of skill.buildings) effects.start[buildingId] = Math.max(effects.start[buildingId] ?? 0, skill.count);
            } else if (type === 'keep') {
                effects.keep = effects.keep.concat(skill.types);
            } else if (skill.times !== undefined) {
                effects[type] *= skill.times;
            } else if (skill.value !== undefined) {
                effects[type] += skill.value;
            } else {
                effects[type] = true;
            }
        }
        skillCache.set(s.skills, { count: s.skills.length, effects });
        return effects;
    }

    // Every stage of every Engine, stage 1 of Engine #1 first (hbHubMinerEngineStageList()): the ones written out by
    // hand (CONFIG.engineStages), then those of each build from #3 on, made from one plan (buildStages())
    function allEngineStages() {
        const base = CONFIG.engineStages.slice(0, CONFIG.engineStageTotal).map((stage) => stage.cost);
        const made = Object.keys(CONFIG.engines).map(Number).filter((number) => CONFIG.engines[number].parts)
            .sort((a, b) => a - b).flatMap((number) => buildStages(number, base));
        return [...CONFIG.engineStages, ...made];
    }

    // The 25 stages of build number (Build #3 on) from CONFIG.buildStages, as hbHubMinerBuildStages() makes them: its
    // parts, a seal for each section and its finale last, costs from Build #1's (base) and the texts filled in
    function buildStages(number, base) {
        const build = CONFIG.engines[number];
        const percent = CONFIG.buildCostFirst + CONFIG.buildCostStep * (number - 3);
        return CONFIG.buildStages.map((plan, index) => {
            const section = 'ABCDE'[Math.floor(index / 5)];
            const fill = (text) => text.replaceAll('{name}', build.name).replaceAll('{section}', build.sections[section])
                .replaceAll('{finale}', build.finale).replaceAll('{crew}', build.crew?.name ?? '');
            const { crewText, ...perk } = plan.perk;
            perk.text = fill(crewText !== undefined && build.crew ? crewText : perk.text);
            return {
                name: index === 24 ? build.finale
                    : index % 5 === 4 ? build.sections[section] + ' Seal' : build.parts[Math.floor(index / 5) * 4 + index % 5],
                section,
                cost: Math.floor(base[index] * percent / 100),
                lock: plan.lock === null ? null : { ...plan.lock, text: fill(plan.lock.text) },
                perk,
            };
        });
    }

    // What the perks of every Engine's stages done so far do together (hbHubMinerEngineEffects()), by how many
    const engineCache = new Map();
    function engineEffects(s) {
        const done = Math.min(s.engineStage ?? 0, ENGINE_STAGES.length);
        if (engineCache.has(done)) return engineCache.get(done);
        const effects = { ...CONFIG.engineNeutral };
        for (const stage of ENGINE_STAGES.slice(0, done)) {
            const perk = stage.perk;
            if (perk.type === 'offline') effects.offline = Math.max(effects.offline, perk.value);
            else if (perk.times !== undefined) effects[perk.type] *= perk.times;
            else if (perk.value !== undefined) effects[perk.type] += perk.value;
        }
        engineCache.set(done, effects);
        return effects;
    }

    // The stages of Engine number (hbHubMinerEngineStages()), the Engine being built from engineStage
    // (hbHubMinerEngineNumber()), and whether a stage with a perk of type is done (hbHubMinerEnginePerk())
    const engineStagesOf = (number) => ENGINE_STAGES.slice((number - 1) * CONFIG.engineStageTotal, number * CONFIG.engineStageTotal);
    const engineNumber = (s) => Math.floor((s.engineStage ?? 0) / CONFIG.engineStageTotal) + 1;
    const enginePerk = (s, type) => ENGINE_STAGES.slice(0, s.engineStage ?? 0).some((stage) => stage.perk.type === type);
    // An Engine's name (HBHUB_MINER_ENGINES), for "the ... is finished"
    const engineNameOf = (number) => ENGINES[number]?.name ?? 'Cosmic Engine';

    // What Ignition does to production at the game's time (hbHubMinerIgnition())
    const ignition = (s) => (s.engineIgnited > 0 && s.tick >= s.engineIgnited && s.tick < s.engineIgnited + CONFIG.ignitionMs ? CONFIG.ignitionTimes : 1);
    // What an Anomaly's Afterglow does to production at the game's time (hbHubMinerAfterglow())
    const afterglow = (s) => (s.tick < (s.afterglow ?? 0) ? CONFIG.afterglowTimes : 1);

    // What a part given from ore is worth now, in quarter parts (hbHubMinerOreQuarters()), and how many can be given a day
    // (hbHubMinerOrePartsMax())
    const oreQuarters = (s) => Math.max(CONFIG.engineOreShare[ENGINE_STAGES[Math.min(s.engineStage ?? 0, ENGINE_STAGES.length - 1)].section],
        engineEffects(s).oreFloor);
    const orePartsMax = (s) => CONFIG.engineOreParts + engineEffects(s).oreParts;

    // Gives gift to the Engine: into given, and counted in engineGiven (hbHubMinerGive())
    function give(s, given, gift) {
        given.push(gift);
        s.engineGiven = (s.engineGiven ?? 0) + gift[1];
    }

    // Whether the player can give the Engine parts right now (hbHubMinerCanGive())
    const canGive = (s) => s.engineOpen === true && s.warps >= 1 && s.strangeEarned >= CONFIG.engineStrange;

    // The daily counts start over on a new UTC day (hbHubMinerEngineDay())
    function engineDay(s) {
        const day = Math.floor(s.tick / CONFIG.dayMs);
        if (day !== s.engineDay) {
            s.engineDay = day;
            s.donatedToday = 0;
            s.shifts = new Array(CONFIG.shiftCount).fill(0);
            s.shiftSwap = -1;
        }
    }

    // The day's Engine Shifts, the same for everyone (hbHubMinerShiftTasks())
    const shiftCache = new Map();
    function shiftTasks(day) {
        if (shiftCache.has(day)) return shiftCache.get(day);
        const left = Object.keys(SHIFTS);
        const tasks = [];
        for (let i = 0; i < CONFIG.shiftCount; i++) {
            const index = Math.floor(random(0, day * CONFIG.shiftCount + i, SALT_SHIFT) * left.length);
            tasks.push(left.splice(index, 1)[0]);
        }
        shiftCache.set(day, tasks);
        return tasks;
    }

    // The day's spare Shift (hbHubMinerShiftSpare()), the player's Shifts with the swapped one as it (hbHubMinerPlayerShifts(),
    // after engineDay()), and swapping one (hbHubMinerShiftSwap())
    function shiftSpare(day) {
        const left = Object.keys(SHIFTS).filter((id) => !shiftTasks(day).includes(id));
        return left[Math.floor(random(0, day, SALT_SHIFT_SPARE) * left.length)];
    }
    function playerShifts(s) {
        const tasks = [...shiftTasks(s.engineDay)];
        if ((s.shiftSwap ?? -1) >= 0) tasks[s.shiftSwap] = shiftSpare(s.engineDay);
        return tasks;
    }
    function shiftSwap(s, index) {
        if (!Number.isInteger(index) || index < 0 || index >= CONFIG.shiftCount || !canGive(s) || engineEffects(s).shiftSwap < 1) return false;
        engineDay(s);
        const task = playerShifts(s)[index];
        if ((s.shiftSwap ?? -1) >= 0 || s.shifts[index] >= SHIFTS[task].goal) return false;
        s.shiftSwap = index;
        s.shifts[index] = 0;
        return true;
    }

    // Counts amount of count (a Shift's 'count') towards each of today's Shifts that counts it, and puts a Shift just
    // done in given, with the bonus on the last of the day's (hbHubMinerShift()). given is null for guests, who can't
    // give parts, and then nothing is counted.
    function shift(s, count, amount, given) {
        if (given === null || !canGive(s)) return;
        engineDay(s);
        const tasks = playerShifts(s);
        tasks.forEach((task, index) => {
            const goal = SHIFTS[task].goal;
            if (SHIFTS[task].count !== count || s.shifts[index] >= goal) return;
            s.shifts[index] = Math.min(goal, s.shifts[index] + amount);
            if (s.shifts[index] < goal) return;
            const done = tasks.filter((id, i) => s.shifts[i] >= SHIFTS[id].goal).length;
            if (done === CONFIG.shiftCount) s.shiftDays = (s.shiftDays ?? 0) + 1;
            give(s, given, [CONFIG.sourceShift, shiftParts(task) + (done === CONFIG.shiftCount ? CONFIG.shiftBonus : 0)]);
        });
    }

    // The parts a Shift is worth, without the bonus (hbHubMinerShiftParts())
    const shiftParts = (task) => (SHIFTS[task].hard ? CONFIG.shiftPartsHard : CONFIG.shiftParts);

    // The ore the next parts parts from ore cost together today (hbHubMinerOreDonationCost())
    function oreDonationCost(s, parts) {
        let part = CONFIG.engineOrePart;
        for (let i = 0; i < s.donatedToday; i++) part *= 10;
        let cost = 0;
        for (let i = 0; i < parts; i++) {
            cost += part;
            part *= 10;
        }
        return cost;
    }

    const darkBonus = (s) => (hasDark(s, 'reactor') ? CONFIG.darkBonusReactor : CONFIG.darkBonus) + skillEffects(s).darkBonus;
    const antiBonus = (s) => (hasAnti(s, 'antiReactor') ? CONFIG.antiBonusReactor : CONFIG.antiBonus) + skillEffects(s).antiBonus;
    const antiMultiplier = (s) => 1 + antiBonus(s) * s.antimatterEarned;
    // base to the power of a whole number, by squaring, with the same multiplications in the same order as
    // hbHubMinerPowInt(), so both get the very same number (** and Math.pow can differ from PHP's in the last digit)
    function powInt(base, exponent) {
        let result = 1;
        while (exponent > 0) {
            if (exponent % 2 === 1) result *= base;
            exponent = Math.floor(exponent / 2);
            if (exponent > 0) base *= base;
        }
        return result;
    }

    // strangeBase to the power of the Strange Matter ever earned (hbHubMinerStrangeMultiplier())
    // What the finished Anomalies give (s.cleared, hbHubMinerClearedList(): Anomaly ids and 'tier1' to 'tier3')
    const hasCleared = (s, id) => (s.cleared ?? []).includes(id);
    function clearedList(s) {
        const cleared = ANOMALY_IDS.filter((id) => anomalyDone(s, id));
        for (const tier of Object.keys(ANOMALY_TIERS).map(Number)) {
            if (ANOMALY_IDS.every((id) => ANOMALIES[id].tier !== tier || cleared.includes(id))) cleared.push('tier' + tier);
        }
        return cleared;
    }
    // Strange Matter's base, more with Iron Universe and every Tier III one finished (hbHubMinerStrangeBase())
    function strangeBase(s) {
        let base = CONFIG.strangeBase;
        if (hasCleared(s, 'ironUniverse')) base += CONFIG.clearedStrangeIron;
        if (hasCleared(s, 'tier3')) base += CONFIG.clearedStrangeTier3;
        return base;
    }
    // ----- The Big Bounce (hbHubMinerBounce*() in miner.php): the player's own game's only, never an Anomaly's

    // PHP's intdiv() for whole numbers from 0 up (a / b in doubles can round up to the next whole number)
    function intdiv(a, b) {
        let q = Math.floor(a / b);
        while (q * b > a) q--;
        while ((q + 1) * b <= a) q++;
        return q;
    }
    const bounces = (s) => ((s.mods ?? []).length === 0 ? s.bounces ?? 0 : 0); // hbHubMinerBounces()
    // A Bounce milestone: had from its 'at' bounces on, never in an Anomaly's game (hbHubMinerBounceNode())
    const bounceNode = (s, id) => CONFIG.bounceNodes[id] !== undefined && bounces(s) >= CONFIG.bounceNodes[id].at;
    const canAutoBuy = (s) => hasDark(s, 'autoBuy') || bounceNode(s, 'autoBuyer'); // the upgrade, or Auto Buyer
    // What the bounces do to production: bounceBonusFirst x bounceBonus for each after the first, up to bounceBonusMax
    // (hbHubMinerBounceBonus())
    function bounceBonus(s) {
        const n = Math.min(bounces(s), CONFIG.bounceBonusMax);
        return n < 1 ? 1 : CONFIG.bounceBonusFirst * powInt(CONFIG.bounceBonus, n - 1);
    }
    // Phase 2's Milky Way dig speed: bounceMilkyCap x (1 - bounceMilkyFade^k) for k bounces past bounceBonusMax, k at
    // most bounceMilkyCountMax, rounded down to thousandths (hbHubMinerBounceMilkyDig())
    function bounceMilkyDig(s) {
        const past = Math.min(bounces(s) - CONFIG.bounceBonusMax, CONFIG.bounceMilkyCountMax);
        if (past < 1) return 0;
        return Math.floor(CONFIG.bounceMilkyCap * (1 - powInt(CONFIG.bounceMilkyFade, past)) * 1000) / 1000;
    }
    // The Human Knowledge the bounces have added: bounceKnowledge times n for bounce n, the first bounceBonusMax only,
    // twice with Archivist
    function bounceKnowledge(s) {
        const n = Math.min(bounces(s), CONFIG.bounceBonusMax);
        const total = intdiv(n * (n + 1), 2) * CONFIG.bounceKnowledge;
        return bounceNode(s, 'archivist') ? total * 2 : total;
    }
    // The ore the next Big Bounce needs mined in one run, the same every time (hbHubMinerBounceGoal())
    const bounceGoal = () => CONFIG.bounceGoal;
    // 1 when a Big Bounce can be done now: the goal mined, rebirthMinSeconds since the last, not in an Anomaly
    // (hbHubMinerBounceGain())
    function bounceGain(s) {
        if ((s.mods ?? []).length > 0 || s.anomaly || s.runOre < bounceGoal(s)
            || s.tick - (s.bounceStarted ?? 0) < CONFIG.rebirthMinSeconds * 1000) return 0;
        return 1;
    }
    // Big Bounce: everything a Big Rip starts over, and the Strange Matter and skills too, but what the milestones keep
    // (hbHubMinerBounce()). Returns 1, or false.
    function bounce(s) {
        if (bounceGain(s) < 1) return false;
        if ((s.bounces ?? 0) > 0) {
            const ms = s.tick - s.bounceStarted;
            s.bounceBest = s.bounceBest > 0 ? Math.min(s.bounceBest, ms) : ms;
        }
        s.bounces = (s.bounces ?? 0) + 1; // (a save the sims read straight from the database has none of these yet)
        s.bounceStarted = s.tick;
        const kept = bounceNode(s, 'strangeMemory') ? intdiv(s.strangeEarned * CONFIG.bounceKeep, 100) : 0;
        s.strange = kept;
        s.strangeEarned = kept;
        if (!bounceNode(s, 'muscleMemory')) s.skills = [];
        if (!bounceNode(s, 'antiMemory')) s.antiUpgrades = [];
        if (!bounceNode(s, 'darkMemory')) s.darkUpgrades = [];
        newMultiverse(s);
        return 1;
    }
    // The base to the power of Strange Matter, never less than 1 + Strange Matter and never past the biggest float
    // (hbHubMinerStrangeMultiplier(), the same steps in the same order)
    function strangeMultiplier(s) {
        const bonus = powInt(strangeBase(s), s.strangeEarned);
        return Math.min(Math.max(1 + s.strangeEarned, bonus), Number.MAX_VALUE);
    }
    const cometPower = (s) => (hasAnti(s, 'antiComets') ? 2 : 1) * skillEffects(s).cometPower;
    const upgradeCost = (s, id) => UPGRADES[id].cost * skillEffects(s).upgradeCost * engineEffects(s).upgradeCost;

    // How much more each of a building costs than the one before (hbHubMinerCostGrowth())
    const costGrowth = (s, id) => (mod(s, 'inflation') ? CONFIG.inflationGrowth : BUILDINGS[id].growth ?? CONFIG.costGrowth)
        - (hasDark(s, 'physics') ? CONFIG.costGrowthPhysics : 0);

    // Whether amount more of a building can be bought, ore aside (hbHubMinerCanBuild()): not one the Unstable Vacuum
    // destroyed, not past minimalistMax in Minimalist, only the kind the run has in One Track
    function canBuild(s, id, amount) {
        if (s.destroyed.includes(id)) return false;
        if (mod(s, 'minimalist') && sum(Object.values(s.buildings)) + amount > CONFIG.minimalistMax) return false;
        if (mod(s, 'oneTrack') && BUILDING_IDS.some((other) => other !== id && s.buildings[other] > 0)) return false;
        return true;
    }

    // How long a run goes before each halving in Entropy, longer in The Gauntlet (hbHubMinerEntropyMs())
    const entropyMs = (s) => (mod(s, 'gauntlet') ? CONFIG.gauntletEntropyMs : CONFIG.entropyMs);
    const entropySteps = (s) => (mod(s, 'gauntlet') ? CONFIG.gauntletEntropySteps : CONFIG.entropySteps); // the most halvings

    // What Entropy leaves of production: halved for every whole entropyMs() of the run (hbHubMinerEntropy())
    // What Echo of Ages leaves of production: 1 / echoSlowFloor when it starts, growing evenly a whole hour at a time to
    // all of it after echoSlowHours (hbHubMinerSlowEcho())
    function slowEcho(s) {
        if (!mod(s, 'echoAges')) return 1;
        const hours = Math.min(CONFIG.echoSlowHours, intdiv(Math.max(0, s.tick - s.started), 3600000));
        return (1 + (CONFIG.echoSlowFloor - 1) * hours / CONFIG.echoSlowHours) / CONFIG.echoSlowFloor;
    }

    function entropy(s) {
        if (!mod(s, 'entropy')) return 1;
        return 0.5 ** Math.min(entropySteps(s), Math.floor(Math.max(0, s.tick - s.runStarted) / entropyMs(s)));
    }

    function buildingCost(s, id, amount) {
        const growth = costGrowth(s, id);
        return Math.ceil(powInt(CONFIG.echoRecoil, s.echoWarps ?? 0) * BUILDINGS[id].cost * skillEffects(s).cost * engineEffects(s).cost
            * (hasAnti(s, 'negativePrices') ? CONFIG.negativePrices : 1) * growth ** s.buildings[id] * (growth ** amount - 1) / (growth - 1));
    }

    // A cost that's grown past the biggest number there is (Infinity) is never affordable: at the ore cap
    // (Number.MAX_VALUE) the leeway itself overflows to Infinity, so without the check every price passed, and Max
    // Buying's count-up in storeAmount() never stopped (crash report #49, a hang on the Max button)
    const canAfford = (s, cost) => Number.isFinite(cost) && cost <= s.ore * (1 + 1e-9) + 1e-9;

    // What the upgrades bought add up to, for buildingRates(), clickValue() and autoClicks(): one pass over them here
    // instead of one in each (miner.php does the same passes inside those three, in the same order, so the numbers come
    // out exactly the same). Auto Buy works it out once and tries each upgrade on top with ratePartsWith(), instead of
    // going through every upgrade bought again for each one it weighs up. Shape: {multipliers, crew (by building),
    // global (before the buildings owned count), click, clickShare, clicks}.
    function rateParts(s) {
        const effects = skillEffects(s);
        // Every step through finite() (product()), in the same order as hbHubMinerBuildingRates()
        let global = product(1 + darkBonus(s) * s.darkEarned, antiMultiplier(s), strangeMultiplier(s));
        if (hasDark(s, 'darkEngines')) global = finite(global * 1.5);
        if (hasDark(s, 'darkTurbines')) global = finite(global * 2);
        if (hasAnti(s, 'annihilation')) global = finite(global * 2);
        global = finite(global * product(effects.production, 1 + effects.perSkill * s.skills.length, 1 + effects.perWarp * s.flights,
            1 + effects.perCrunch * s.crunches, engineEffects(s).production, ignition(s), afterglow(s)));
        global = product(global, entropy(s));
        global = product(global, slowEcho(s));
        if (bounces(s) > 0) global = finite(global * bounceBonus(s));
        const parts = {
            multipliers: Object.fromEntries(BUILDING_IDS.map((id) => [id, 1])),
            crew: Object.fromEntries(BUILDING_IDS.map((id) => [id, 0])),
            global,
            click: hasDark(s, 'darkPickaxe') ? CONFIG.darkPickaxe : 1,
            clickShare: 0,
            clicks: 0,
        };
        for (const upgradeId of s.upgrades) addRatePart(s, parts, UPGRADES[upgradeId], effects);
        return parts;
    }

    // value with Infinity brought down to the biggest float and NaN made 0 (hbHubMinerFinite()): every factor and running
    // product of the production chain goes through it, so Infinity x 0 can never make the rate NaN. Below the biggest
    // float it changes nothing.
    const finite = (value) => (Number.isNaN(value) ? 0 : Math.min(value, Number.MAX_VALUE));
    // The factors multiplied together in order, through finite() at every step (hbHubMinerProduct())
    function product(...factors) {
        let result = 1;
        for (const factor of factors) result = finite(result * finite(factor));
        return result;
    }

    // What a building or synergy upgrade multiplies its building's ore per second by (synergies twice as much with
    // Dark Tethers)
    function upgradeMultiplier(s, upgrade, effects) {
        return upgrade.type === 'building' ? 2 * effects.buildingUpgrade
            : 1 + upgrade.per * (hasDark(s, 'darkTethers') ? 2 : 1) * Math.floor(s.buildings[upgrade.source] / upgrade.every);
    }

    function addRatePart(s, parts, upgrade, effects) {
        if (upgrade.type === 'building' || upgrade.type === 'synergy') {
            parts.multipliers[upgrade.building] = finite(parts.multipliers[upgrade.building] * upgradeMultiplier(s, upgrade, effects));
        } else if (upgrade.type === 'crew') {
            parts.crew[upgrade.building] += upgrade.value * effects.crew * (hasDark(s, 'shadowCrews') ? 2 : 1);
        } else if (upgrade.type === 'global') {
            parts.global = finite(parts.global * (1 + upgrade.value));
        } else if (upgrade.type === 'click') {
            parts.click *= upgrade.value;
        } else if (upgrade.type === 'clickPct') {
            parts.clickShare += upgrade.value;
        } else if (upgrade.type === 'auto') {
            parts.clicks += upgrade.value;
        }
    }

    // The parts with one more upgrade bought, as if it were last in s.upgrades (where buying puts it)
    function ratePartsWith(s, parts, upgradeId) {
        const more = { ...parts, multipliers: { ...parts.multipliers }, crew: { ...parts.crew } };
        addRatePart(s, more, UPGRADES[upgradeId], skillEffects(s));
        return more;
    }

    // The only part that depends on how many there are of each building is the synergy upgrades' multipliers. This is
    // which buildings' multipliers each building is counted for, as a Map {source => [building, ...]}; with more of a
    // building that isn't in it, the same parts still hold.
    function rateSynergies(s) {
        const synergies = new Map();
        for (const upgradeId of s.upgrades) {
            const upgrade = UPGRADES[upgradeId];
            if (upgrade.type !== 'synergy') continue;
            if (!synergies.has(upgrade.source)) synergies.set(upgrade.source, []);
            synergies.get(upgrade.source).push(upgrade.building);
        }
        return synergies;
    }

    // The parts for s, which has more of a building than the save the parts are from: the multipliers of buildings
    // (the ones rateSynergies() gives for it) are worked out again, in the same order rateParts() does
    function ratePartsRecounted(s, parts, buildings) {
        const effects = skillEffects(s);
        const multipliers = { ...parts.multipliers };
        for (const id of buildings) multipliers[id] = 1;
        for (const upgradeId of s.upgrades) {
            const upgrade = UPGRADES[upgradeId];
            if ((upgrade.type === 'building' || upgrade.type === 'synergy') && buildings.includes(upgrade.building)) {
                multipliers[upgrade.building] = finite(multipliers[upgrade.building] * upgradeMultiplier(s, upgrade, effects));
            }
        }
        return { ...parts, multipliers };
    }

    // Calls each(id, ore per second) for every building, in order
    function eachBuildingRate(s, parts, each) {
        const effects = skillEffects(s);
        const owned = sum(Object.values(s.buildings));
        const global = finite(parts.global * (1 + effects.owned * owned));
        for (const id of BUILDING_IDS) {
            each(id, product(BUILDINGS[id].rate + parts.crew[id] * (owned - s.buildings[id]), s.buildings[id], parts.multipliers[id], global, effects.buildings[id] ?? 1));
        }
    }

    function buildingRates(s, parts = rateParts(s)) {
        const rates = {};
        eachBuildingRate(s, parts, (id, value) => {
            rates[id] = value;
        });
        return rates;
    }

    // All the buildings' ore per second added up, the same as sum(Object.values(buildingRates())) without the object
    function production(s, parts) {
        let total = 0;
        eachBuildingRate(s, parts, (id, value) => {
            total += value;
        });
        return finite(total);
    }

    // All the comet effects running on 'production' or 'click', multiplied together, with the Shard Shop's boosts
    // (hbHubMinerBuff())
    function buff(s, kind, time) {
        let multiplier = 1;
        for (const running of Object.values(s.buffs)) {
            if (COMETS[running.kind].buff === kind && running.until > time) multiplier *= running.multiplier;
        }
        for (const [id, until] of Object.entries(s.boosts ?? {})) {
            if (SHOP[id].buff === kind && until > time) multiplier *= SHOP[id].multiplier;
        }
        return multiplier;
    }

    function clickValue(s, time, parts = rateParts(s)) {
        if (mod(s, 'deadHands')) return 0;
        const effects = skillEffects(s);
        const value = parts.click * effects.click;
        const share = parts.clickShare + (effects.clickShare + (mod(s, 'handsOnly') ? CONFIG.handsShare : 0)
            + (hasAnti(s, 'antiKnuckles') ? CONFIG.antiClickShare : 0));
        const steady = share > 0 ? production(s, parts) * buff(s, 'production', time) : 0;
        return (value + share * steady) * buff(s, 'click', time) * engineEffects(s).click;
    }

    // How many times a second the auto upgrades (twice as often with Dark Clockwork) and skills click, together
    // (hbHubMinerAutoClicks())
    function autoClicks(s, parts = rateParts(s)) {
        return parts.clicks * (hasDark(s, 'darkClockwork') ? 2 : 1) + skillEffects(s).auto;
    }

    // time Infinity: the steady rate, without comets. parts: rateParts(s), when it's already been worked out.
    function rate(s, time, parts = rateParts(s)) {
        let total = mod(s, 'handsOnly') ? 0 : production(s, parts) * buff(s, 'production', time); // only clicks mine in Hands Only
        const clicks = autoClicks(s, parts);
        if (clicks > 0) total += clicks * clickValue(s, time, parts);
        return finite(total);
    }

    function earn(s, ore) {
        if (Number.isNaN(ore)) ore = 0; // NaN ore adds nothing (hbHubMinerEarn())
        s.ore = Math.min(s.ore + ore, Number.MAX_VALUE);
        s.runOre = Math.min(s.runOre + ore, Number.MAX_VALUE);
        s.universeOre = Math.min(s.universeOre + ore, Number.MAX_VALUE);
        s.allOre = Math.min(s.allOre + ore, Number.MAX_VALUE);
    }

    function cometWait(s, n) {
        const [min, max] = CONFIG.cometWaitMs;
        let wait = min + random(s.seed, n, SALT_COMET_WAIT) * (max - min);
        wait = (has(s, 'radar') ? wait / 2 : wait) * skillEffects(s).cometWait * engineEffects(s).cometWait;
        return Math.floor(bounceNode(s, 'cometSeason') ? wait * CONFIG.bounceCometWait : wait); // Comet Season
    }

    const cometStay = (s) => Math.floor((has(s, 'magnet') ? CONFIG.cometStayMs * 2 : CONFIG.cometStayMs) * skillEffects(s).cometStay)
        + engineEffects(s).cometStay + Math.trunc(milkyEffects(s).cometStay);

    // How long a comet's effect lasts, in ms (hbHubMinerCometLength())
    const cometLength = (s, kind) => Math.floor(COMETS[kind].ms * (has(s, 'tail') ? 2 : 1) * skillEffects(s).cometLength
        * (kind === 'diamond' ? 1 : engineEffects(s).cometLength));

    // The Diamond chance before the pity, 0 without Lucky Stars or Strange Diamonds (hbHubMinerDiamondChance())
    function diamondChance(s) {
        let chance = (has(s, 'luckyStars') ? CONFIG.diamondChance : 0) + skillEffects(s).diamond;
        if (chance > 0) chance += engineEffects(s).diamond; // only adds to a chance there is
        return chance;
    }

    // With the pity: more likely the longer since the last Diamond Comet, up to diamondPityMax (hbHubMinerCometKind())
    function cometKind(s) {
        const n = s.comet.n;
        let chance = diamondChance(s);
        const pityMax = hasCleared(s, 'tier2') ? CONFIG.clearedPityMax : CONFIG.diamondPityMax;
        if (chance > 0) chance = Math.max(chance, Math.min(pityMax, chance + (s.diamondPity ?? 0) * CONFIG.diamondPityStep));
        if (chance > 0 && random(s.seed, n, SALT_DIAMOND) < chance) return 'diamond';
        const roll = random(s.seed, n, SALT_COMET_KIND);
        return roll < 0.45 ? 'frenzy' : (roll < 0.9 ? 'lucky' : 'storm');
    }

    // Counts the current comet towards the pity just before the next one is lined up (hbHubMinerCometGone())
    function cometGone(s, kind) {
        if (kind === 'diamond') s.diamondPity = 0;
        else if (diamondChance(s) > 0) s.diamondPity = (s.diamondPity ?? 0) + 1;
    }

    function cometsPassed(s) {
        for (let skipped = 0; s.tick > s.comet.at + cometStay(s); skipped++) {
            const leftAt = s.comet.at + cometStay(s);
            cometGone(s, cometKind(s));
            s.comet.n++;
            s.comet.at = (skipped < 10000 ? leftAt : s.tick) + cometWait(s, s.comet.n);
        }
    }

    // given: see shift(). runOreGoal: stops at the first ms the ore this run reaches it (hbHubMinerAdvance())
    function advance(s, to, fullUntil = Infinity, given = null, runOreGoal = Infinity) {
        let offlineOre = 0;
        while (s.tick < to && s.runOre < runOreGoal) {
            let next = to;
            for (const running of Object.values(s.buffs)) {
                if (running.until > s.tick && running.until < next) next = running.until;
            }
            for (const until of Object.values(s.boosts ?? {})) {
                if (until > s.tick && until < next) next = until;
            }
            if (fullUntil > s.tick && fullUntil < next) next = fullUntil;
            const midnight = (Math.floor(s.tick / CONFIG.dayMs) + 1) * CONFIG.dayMs;
            if (midnight < next) next = midnight;
            const steps = Math.floor(Math.max(0, s.tick - s.runStarted) / entropyMs(s)); // Entropy's next halving
            if (mod(s, 'entropy') && steps < entropySteps(s)) {
                const halving = s.runStarted + (steps + 1) * entropyMs(s);
                if (halving < next) next = halving;
            }
            for (const edge of [s.engineIgnited, s.engineIgnited + CONFIG.ignitionMs]) { // Ignition starting or running out
                if (s.engineIgnited > 0 && edge > s.tick && edge < next) next = edge;
            }
            if (s.afterglow > s.tick && s.afterglow < next) next = s.afterglow; // the Afterglow running out
            if (s.milkyWay && s.mods.length === 0) { // a drill's ability running out (abilityOn()), in the player's own game
                for (const [abilityId, at] of Object.entries(s.milkyWay.abilities ?? {})) {
                    const end = at + ABILITIES[abilityId].ms;
                    if (end > s.tick && end < next) next = end;
                }
                const edge = stormEdge(s); // a dust storm starting or ending
                if (edge !== null && edge < next) next = edge;
            }

            const perSecond = rate(s, s.tick);
            const share = s.tick >= fullUntil ? engineEffects(s).offline * (hasDark(s, 'timeDilation') ? 2 : 1) * skillEffects(s).offline : 1;
            let ore = perSecond * (next - s.tick) / 1000 * share;
            if (runOreGoal < Infinity && ore > 0 && s.runOre + ore >= runOreGoal) { // the goal is reached in this piece
                next = Math.min(next, s.tick + Math.max(1, Math.ceil((runOreGoal - s.runOre) / ore * (next - s.tick))));
                ore = perSecond * (next - s.tick) / 1000 * share;
            }
            if (s.tick >= fullUntil) {
                offlineOre = finite(offlineOre + ore); // never Infinity (hbHubMinerAdvance())
            } else {
                shift(s, 'playing', next - s.tick, given);
            }
            earn(s, ore);
            if (s.milkyWay) drillsDig(s, next - s.tick, s.tick >= fullUntil); // the Milky Way's drills (drillAway while away)
            s.tick = next;
            for (const [kind, running] of Object.entries(s.buffs)) {
                if (running.until <= next) delete s.buffs[kind];
            }
            for (const [id, until] of Object.entries(s.boosts ?? {})) {
                if (until <= next) delete s.boosts[id];
            }
        }
        cometsPassed(s);
        return offlineOre;
    }

    function upgradeUnlocked(s, upgrade) {
        if (mod(s, 'bareMetal')) return false;
        const need = upgrade.need;
        if (need.ore !== undefined && s.runOre < need.ore) return false;
        if (need.comets !== undefined && s.comets < need.comets) return false;
        if (need.upgrades && !need.upgrades.every((id) => has(s, id))) return false;
        for (const id in need.owned) { // plain loops, as the store asks this of every upgrade a few times a second
            if (!(s.buildings[id] >= need.owned[id])) return false;
        }
        return true;
    }

    function darkTotal(universeOre) {
        const units = universeOre / CONFIG.darkUnit;
        let total = Math.floor(units ** (1 / 3));
        if ((total + 1) ** 3 <= units) total++;
        if (total > 0 && total ** 3 > units) total--;
        return total;
    }

    function warpGain(s) {
        if (s.runOre < CONFIG.warpOre) return 0;
        const total = Math.floor(darkTotal(s.universeOre) * Math.sqrt(antiMultiplier(s)) * (hasAnti(s, 'converter') ? 2 : 1) * skillEffects(s).darkGain
            * engineEffects(s).darkGain);
        return Math.max(0, total - s.darkEarned);
    }

    function antiTotal(darkEarned) {
        let total = Math.floor(Math.sqrt(darkEarned / CONFIG.antiUnit));
        if ((total + 1) ** 2 * CONFIG.antiUnit <= darkEarned) total++;
        if (total > 0 && total ** 2 * CONFIG.antiUnit > darkEarned) total--;
        return total;
    }

    function crunchGain(s) {
        const effects = skillEffects(s);
        return s.darkEarned >= CONFIG.crunchDark * effects.crunchDark
            ? Math.floor(antiTotal(s.darkEarned) * effects.antiGain * engineEffects(s).antiGain
                * (hasAnti(s, 'mirrorUniverse') ? 2 : 1)) : 0;
    }

    // One for every step the Antimatter earned in this multiverse has passed: strangeUnit times each of strangeSteps
    // times a power of ten (hbHubMinerStrangeTotal()). nextStrange() is how much it takes for the next one.
    function strangeTotal(antimatterEarned) {
        let total = 0;
        let decade = CONFIG.strangeUnit;
        while (decade * 10 <= antimatterEarned && decade * 10 < Infinity) {
            decade *= 10;
            total += CONFIG.strangeSteps.length;
        }
        for (const step of CONFIG.strangeSteps) {
            if (decade * step <= antimatterEarned) total++;
        }
        return total;
    }

    function nextStrange(antimatterEarned) {
        let decade = CONFIG.strangeUnit;
        while (decade * 10 <= antimatterEarned && decade * 10 < Infinity) decade *= 10;
        const step = CONFIG.strangeSteps.find((at) => decade * at > antimatterEarned);
        return step === undefined ? decade * 10 : decade * step;
    }

    function ripGain(s) {
        if (s.antimatterEarned < CONFIG.ripAnti) return 0;
        return Math.max(0, Math.floor(strangeTotal(s.antimatterEarned) * skillEffects(s).strangeGain * (1 + milkyEffects(s).strangeGain)) - s.strangeEarned);
    }

    // For the hint: the first Antimatter earned in this multiverse at which a Big Rip would give more than it does now,
    // and what it would give then ({at, gain}), or null past all numbers. Only for showing, so it's not in the PHP.
    function nextRip(s) {
        const effects = skillEffects(s);
        const milkyGain = 1 + milkyEffects(s).strangeGain;
        const now = ripGain(s);
        let at = Math.max(s.antimatterEarned, CONFIG.ripAnti);
        for (let step = 0; step < 10000 && at < Infinity; step++) {
            const gain = Math.max(0, Math.floor(strangeTotal(at) * effects.strangeGain * milkyGain) - s.strangeEarned);
            if (gain > now) return { at, gain };
            at = nextStrange(at);
        }
        return null;
    }

    // auto: they look like an auto-clicker's (looksAuto()), so each only mines autoValue. Returns the ore mined and how
    // many of the clicks were critical.
    function click(s, count, auto = false) {
        const effects = skillEffects(s);
        const value = clickValue(s, s.tick) * (auto ? CONFIG.autoValue : 1);
        const canCrit = has(s, 'crit') || effects.crit > 0;
        const critChance = CONFIG.critChance + effects.crit;
        const critMultiplier = CONFIG.critMultiplier * effects.critPower;
        let mined = 0;
        let crits = 0;
        for (let i = 0; i < count; i++) {
            let ore = value;
            if (canCrit && random(s.seed, s.clicks, SALT_CRIT) < critChance) {
                ore *= critMultiplier;
                s.crits++;
                crits++;
            }
            s.clicks++;
            mined += ore;
        }
        s.clickOre += mined;
        earn(s, mined);
        return { mined, crits };
    }

    // Returns {kind, ore (what a lucky comet gave)}, or null when there wasn't one on screen
    function catchComet(s) {
        const time = s.tick;
        if (mod(s, 'darkSky') || time < s.comet.at || time > s.comet.at + cometStay(s)) return null;

        const kind = cometKind(s);
        const comet = COMETS[kind];
        let ore = 0;
        if (comet.buff !== null) {
            // The same comet's effect starts over and the others keep running alongside it (hbHubMinerCatchComet())
            for (const [key, running] of Object.entries(s.buffs)) {
                if (running.kind === kind) delete s.buffs[key];
            }
            s.buffs[kind] = { kind, multiplier: comet.multiplier * cometPower(s), until: time + cometLength(s, kind) };
        } else {
            const production = sum(Object.values(buildingRates(s))) * buff(s, 'production', time) * (mod(s, 'handsOnly') ? CONFIG.handsShare : 1);
            const [min, max] = CONFIG.luckySeconds;
            const seconds = min + random(s.seed, s.comet.n, SALT_LUCKY) * (max - min);
            ore = (production * seconds + 13)
                * (has(s, 'stardust') ? 2 : 1) * cometPower(s) * skillEffects(s).luckyOre;
            earn(s, ore);
        }
        s.comets++;
        if (kind === 'diamond') s.diamonds++;
        cometGone(s, kind);
        s.comet.n++;
        s.comet.at = time + cometWait(s, s.comet.n);
        return { kind, ore };
    }

    // ----- Star Shards and the Shard Shop (hbHubMinerShardAt(), hbHubMinerCatchShard() and hbHubMinerShopBuy())

    // When the Star Shard of a slot (time / shardSlotMs) shows up: somewhere in it, gone before the next one starts
    const shardAt = (s, slot) => slot * CONFIG.shardSlotMs
        + Math.floor(random(s.seed, slot, SALT_SHARD) * (CONFIG.shardSlotMs - CONFIG.shardStayMs));

    // The slot of the Star Shard on screen at time (the game being played's), or null when none is (or it's caught)
    function shardOnScreen(s, time) {
        const slot = Math.floor(time / CONFIG.shardSlotMs);
        const at = shardAt(s, slot);
        return slot > (s.shardSlot ?? -1) && time >= at && time <= at + CONFIG.shardStayMs ? slot : null;
    }

    function catchShard(s, time) {
        const slot = shardOnScreen(s, time);
        if (slot === null) return false;
        s.shardSlot = slot;
        s.shards = (s.shards ?? 0) + 1;
        s.shardsCaught = (s.shardsCaught ?? 0) + 1;
        return true;
    }

    // Returns false, or {ore} (what an ore item gave, 0 for the rest). Boosts, ore and comets only in the player's own game.
    function shopBuy(s, id) {
        const item = SHOP[id];
        if (!item || !Object.hasOwn(SHOP, id)) return false;
        const isKept = item.kind === 'skin' || item.kind === 'effect';
        if ((s.shards ?? 0) < item.cost || (isKept ? (s.bought ?? []).includes(id) : s.anomaly)) return false;

        const time = s.tick;
        let ore = 0;
        if (item.kind === 'boost') {
            s.boosts ??= {};
            const until = Math.min(Math.max(s.boosts[id] ?? 0, time) + item.ms, time + CONFIG.shopBoostMaxMs);
            if (until <= (s.boosts[id] ?? 0)) return false; // as far ahead as it goes already
            s.boosts[id] = until;
        } else if (item.kind === 'ore') {
            ore = Math.max(rate(s, Infinity) * item.seconds, CONFIG.shopOreMin);
            earn(s, ore);
        } else if (item.kind === 'comet') {
            if (time >= s.comet.at && time <= s.comet.at + cometStay(s)) return false; // one's here already
            s.comet.at = time;
        } else {
            s.bought = [...(s.bought ?? []), id];
        }
        s.shards -= item.cost;
        return { ore };
    }

    // The buildings a run starts with (hbHubMinerStartBuildings()): none in Minimalist and One Track, nor of the ones the
    // Unstable Vacuum destroyed
    function startBuildings(s) {
        if (mod(s, 'minimalist') || mod(s, 'oneTrack')) return Object.fromEntries(BUILDING_IDS.map((id) => [id, 0]));
        const start = Object.fromEntries(BUILDING_IDS.map((id) => [id, skillEffects(s).start[id] ?? 0]));
        if (hasDark(s, 'headStart')) start.drone = Math.max(start.drone, CONFIG.headStart);
        if (bounceNode(s, 'headStartPlus')) { // Head Start Plus: some of each of the first few
            for (const id of BUILDING_IDS.slice(0, CONFIG.bounceHeadStartKinds)) start[id] = Math.max(start[id], CONFIG.bounceHeadStart);
        }
        for (const id of s.destroyed) start[id] = 0;
        if (mod(s, 'gauntlet')) { // clicks mine nothing there
            for (const [id, count] of Object.entries(CONFIG.gauntletStart)) start[id] = Math.max(start[id], count);
        }
        return start;
    }

    // A new run, for a Warp Jump, Big Crunch or Big Rip (hbHubMinerNewRun())
    function newRun(s) {
        const effects = skillEffects(s);
        const kept = [...(hasDark(s, 'memory') ? CONFIG.clickTypes : []), ...(hasAnti(s, 'eternal') ? CONFIG.eternalTypes : []), ...effects.keep];
        s.upgrades = mod(s, 'bareMetal') ? [] : s.upgrades.filter((id) => kept.includes(UPGRADES[id].type));
        s.buildings = startBuildings(s);
        s.ore = Math.max(hasAnti(s, 'leftovers') ? CONFIG.leftoverOre : 0, effects.startOre);
        s.runOre = 0;
        s.buffs = {};
        s.runStarted = s.tick;
    }

    function warp(s) {
        const gain = warpGain(s);
        if (gain < 1 || mod(s, 'ironUniverse')) return false;

        if (mod(s, 'unstableVacuum')) { // the building there's most of goes for good (hbHubMinerWarp())
            let most = null;
            for (const id of BUILDING_IDS) {
                if (s.buildings[id] > 0 && (most === null || s.buildings[id] >= s.buildings[most])) most = id;
            }
            if (most !== null) s.destroyed.push(most);
        }
        newRun(s);
        if (gain >= s.darkEarned) s.flights++; // only these count for Frequent Flyer Miles (hbHubMinerWarp())
        s.dark += gain;
        s.darkEarned += gain;
        if (mod(s, 'echoHands')) s.echoWarps = (s.echoWarps ?? 0) + 1; // Recoil (hbHubMinerWarp())
        s.warps++;
        return gain;
    }

    function crunch(s) {
        const gain = crunchGain(s);
        if (gain < 1) return false;

        s.dark = 0;
        s.darkEarned = 0;
        if (!hasAnti(s, 'echo') && !bounceNode(s, 'darkMemory')) s.darkUpgrades = [];
        s.universeOre = 0;
        s.antimatter += gain;
        s.antimatterEarned += gain;
        s.echoWarps = 0; // Recoil starts over
        s.crunches++;
        newRun(s);
        return gain;
    }

    function rip(s) {
        const gain = ripGain(s);
        if (gain < 1) return false;

        s.strange += gain;
        s.strangeEarned += gain;
        s.rips++;
        newMultiverse(s);
        return gain;
    }

    // What a Big Rip starts over, and an Anomaly starts with (hbHubMinerNewMultiverse())
    function newMultiverse(s) {
        if (!skillEffects(s).keepAnti && !bounceNode(s, 'antiMemory')) s.antiUpgrades = [];
        s.antimatter = 0;
        s.antimatterEarned = 0;
        if (!hasAnti(s, 'echo') && !bounceNode(s, 'darkMemory')) s.darkUpgrades = [];
        s.dark = 0;
        s.darkEarned = 0;
        s.universeOre = 0;
        newRun(s);
    }

    // ----- The Milky Way (the same as its part of miner.php): digging into the planets of PLANETS, with clicks and
    // drills, for each planet's currency, the layer perks (LAYER_PERKS) and the atom's electrons (ELECTRONS). The player's
    // own game's only: s.milkyWay is {planets: {id: {depth, currency, earned, clicks, drills}}, electrons: {id: level}}.

    const planetEnd = (planetId) => Object.values(PLANETS[planetId].layers).at(-1).to;
    // Whether a planet can be dug again from the top after its centre: every one with layers, unless it says
    // boreholes: false (hbHubMinerHasBoreholes())
    const hasBoreholes = (planetId) => PLANETS[planetId] !== undefined && Object.keys(PLANETS[planetId].layers ?? {}).length > 0
        && PLANETS[planetId].boreholes !== false;
    // How many of a planet's boreholes count toward the borehole bonus (hbHubMinerBoreholeCap())
    const boreholeCap = (planetId) => PLANETS[planetId]?.boreholeCap ?? CONFIG.boreholeCap;
    // The boreholes' part of the dig bonus: counted (each planet's holes up to its cap), extra (the ones past the caps)
    // and soft (their optional extra, a geometric series summed by multiplying; hbHubMinerBoreholeBonus())
    function boreholeBonus(s) {
        let counted = 0;
        let extra = 0;
        for (const [planetId, planet] of Object.entries(s.milkyWay?.planets ?? {})) {
            const holes = planet.boreholes ?? 0;
            const cap = boreholeCap(planetId);
            counted += Math.min(holes, cap);
            extra += Math.max(0, holes - cap);
        }
        let soft = 0;
        let term = CONFIG.boreholeSoft * (1 - CONFIG.boreholeSoftRatio);
        for (let i = 0; i < Math.min(extra, 200); i++) {
            soft += term;
            term *= CONFIG.boreholeSoftRatio;
        }
        return { counted, extra, soft };
    }
    const planetDone = (s, planetId) => s.milkyWay?.planets[planetId] !== undefined && s.milkyWay.planets[planetId].depth >= planetEnd(planetId)
        && (s.milkyWay.planets[planetId].hole ?? null) === null;
    // Whether a planet's centre has ever been reached (its first hole), whatever borehole is dug now (hbHubMinerPlanetReached())
    const planetReached = (s, planetId) => s.milkyWay?.planets[planetId] !== undefined && s.milkyWay.planets[planetId].depth >= planetEnd(planetId);
    // How deep the digging on a planet is now: the borehole being dug, otherwise its depth (hbHubMinerDigDepth())
    const digDepth = (s, planetId) => s.milkyWay.planets[planetId].hole ?? s.milkyWay.planets[planetId].depth;

    // The layer a depth is in ({id, ...the layer}), or null at the centre
    function layerAt(planetId, depth) {
        const entry = Object.entries(PLANETS[planetId].layers).find(([, layer]) => layer.to > depth);
        return entry ? { id: entry[0], ...entry[1] } : null;
    }

    // The layer perks reached, planet by planet and layer by layer from the top (hbHubMinerLayerPerks())
    function layerPerks(s) {
        const perks = [];
        for (const [planetId, planet] of Object.entries(s.milkyWay?.planets ?? {})) {
            let top = 0;
            for (const layer of Object.values(PLANETS[planetId].layers)) {
                if (layer.perk !== undefined && planet.depth >= top) perks.push(layer.perk);
                top = layer.to;
            }
            if (planet.depth >= planetEnd(planetId)) perks.push(PLANETS[planetId].centrePerk);
        }
        return perks;
    }

    const electronValue = (id, level) => ELECTRONS[id].value * (1 + CONFIG.exciteStep * level);

    // What the layer perks and electrons do together, planetDig being {planet: dig for it alone} (hbHubMinerMilkyEffects())
    function milkyEffects(s) {
        const effects = { currency: 0, dig: 0, strangeGain: 0, cometStay: 0, awayDig: 1, boreholeDig: 0, knowledge: 0, storm: 0, planetDig: {} };
        if (!s.milkyWay) return effects;
        for (const perkId of layerPerks(s)) {
            const perk = LAYER_PERKS[perkId];
            if (perk.times !== undefined) effects[perk.type] *= perk.times;
            else effects[perk.type] += perk.value;
        }
        for (const [id, electron] of Object.entries(ELECTRONS)) {
            if (s.milkyWay.electrons[id] === undefined) continue;
            const value = electronValue(id, s.milkyWay.electrons[id]);
            if (electron.target !== undefined) effects.planetDig[electron.target] = (effects.planetDig[electron.target] ?? 0) + value; // one planet's digging
            else effects[electron.type] += value;
        }
        if (hasCleared(s, 'tier1')) effects.currency += CONFIG.clearedCurrency;
        // the main game's Big Crunches and Warp Jumps (all-time), on a log scale
        effects.currency += prestigeBonus(s.crunches, CONFIG.milkyCrunchStep, CONFIG.milkyCrunchCapAt);
        effects.dig += prestigeBonus(s.warps, CONFIG.milkyWarpStep, CONFIG.milkyWarpCapAt);
        effects.dig += bounceMilkyDig(s); // the Big Bounces past the production bonus's (phase 2)
        // every Master node on any planet, then the boreholes finished (each planet's up to its cap, and the optional
        // extra from the ones past the caps)
        for (const planet of Object.values(s.milkyWay.planets)) {
            for (const nodes of Object.values(planet.tree)) {
                if (nodes.includes('ultimate')) effects.dig += CONFIG.ultimateDig;
            }
        }
        const holes = boreholeBonus(s);
        effects.dig += (CONFIG.boreholeDig + effects.boreholeDig) * holes.counted + holes.soft;
        return effects;
    }

    // A prestige count's Milky Way bonus: step x log10(1 + count), the log rounded down to thousandths, no more than
    // capAt of them give (hbHubMinerPrestigeBonus())
    function prestigeBonus(count, step, capAt) {
        const log = Math.min(Math.floor(Math.log10(1 + Math.max(0, count)) * 1000) / 1000, Math.floor(Math.log10(capAt) * 1000) / 1000);
        return step * log;
    }

    // How many times as fast digging planetId goes: the ore per second's log10, rounded down to thousandths, the dig
    // effects (all planets', then its own), the Knowledge Level and the planet's gravity (hbHubMinerDigFactor())
    function digFactor(s, planetId) {
        const perSecond = Math.min(rate(s, Infinity), Number.MAX_VALUE);
        const log = perSecond > 1 ? Math.floor(Math.log10(perSecond) * 1000) / 1000 : 0;
        const effects = milkyEffects(s);
        return (1 + log / CONFIG.digOreDivisor) * (1 + effects.dig + (effects.planetDig[planetId] ?? 0))
            * (1 + knowledgeLevel(s) * CONFIG.knowledgeDig) * (PLANETS[planetId].gravity ?? 1);
    }

    // The Knowledge Level: how many powers of CONFIG.knowledgeBase Human Knowledge has passed, multiplied up rather than
    // taken from a log, so PHP gets exactly the same (hbHubMinerKnowledgeLevel()). Each one digs CONFIG.knowledgeDig faster.
    function knowledgeLevel(s) {
        const knowledge = milkyStat(s, 'knowledge');
        let level = 0;
        for (let next = CONFIG.knowledgeBase; knowledge >= next; next *= CONFIG.knowledgeBase) level++;
        return level;
    }
    // Whether a planet is open: Earth with the Milky Way, the others (CONFIG.planetUnlocks) from their Knowledge Level.
    // Never stored (hbHubMinerPlanetOpen()).
    function planetOpen(s, planetId) {
        if (!s.milkyWay) return false;
        const unlock = CONFIG.planetUnlocks[planetId];
        return unlock === undefined ? planetId === 'earth' : knowledgeLevel(s) >= unlock.level;
    }
    // The Human Knowledge a Knowledge Level starts at (level 0 at 0)
    function knowledgeAt(level) {
        let at = level > 0 ? 1 : 0;
        for (let i = 0; i < level; i++) at *= CONFIG.knowledgeBase;
        return at;
    }

    const TREE = CONFIG.drillTree; // HBHUB_MINER_DRILL_TREE, the same for every drill
    const ABILITIES = CONFIG.drillAbilities; // HBHUB_MINER_DRILL_ABILITIES

    // How many of a drill's tree nodes of type are bought (hbHubMinerTreeCount())
    const treeCount = (s, planetId, drillId, type) => s.milkyWay.planets[planetId].tree[drillId].filter((nodeId) => TREE[nodeId].type === type).length;
    const hasNode = (s, planetId, drillId, nodeId) => s.milkyWay.planets[planetId].tree[drillId].includes(nodeId);

    // Whether an ability is running at the game's time (hbHubMinerAbilityOn())
    function abilityOn(s, abilityId) {
        const at = s.milkyWay.abilities?.[abilityId];
        return at !== undefined && at !== null && s.tick >= at && s.tick < at + ABILITIES[abilityId].ms;
    }
    const planetAbility = (s, planetId, type) => Object.entries(ABILITIES)
        .some(([abilityId, ability]) => ability.planet === planetId && ability.type === type && abilityOn(s, abilityId));

    // How many of a drill can be owned (hbHubMinerDrillCap())
    function drillCap(s, planetId, drillId) {
        let cap = CONFIG.drillCap;
        for (const nodeId of s.milkyWay.planets[planetId].tree[drillId]) {
            if (TREE[nodeId].type === 'cap') cap = Math.max(cap, TREE[nodeId].value);
        }
        return cap;
    }

    // The km a second all of a planet's drillId dig, before the speed-ups and the hardness (hbHubMinerDrillOutput())
    function drillOutput(s, planetId, drillId) {
        const planet = s.milkyWay.planets[planetId];
        let km = PLANETS[planetId].drills[drillId].km * planet.drills[drillId];
        for (const nodeId of planet.tree[drillId]) {
            const node = TREE[nodeId];
            if (node.type === 'speed' || node.type === 'ultimate') {
                km *= node.value;
            } else if (node.type === 'synergy') {
                let others = 0;
                for (const [id, count] of Object.entries(planet.drills)) others += id === drillId ? 0 : count;
                km *= 1 + node.value * others;
            }
        }
        for (const [abilityId, ability] of Object.entries(ABILITIES)) {
            if (ability.planet === planetId && ability.type === 'drills' && abilityOn(s, abilityId)) km *= ability.value;
        }
        return km;
    }

    function drillKm(s, planetId) {
        let km = 0;
        for (const drillId of Object.keys(PLANETS[planetId].drills)) km += drillOutput(s, planetId, drillId);
        return km;
    }

    const drillGeology = (s, planetId, drillId) => 1 + (hasNode(s, planetId, drillId, 'rich') ? TREE.rich.value : 0);
    const drillCost = (s, planetId, drillId) => Math.ceil(PLANETS[planetId].drills[drillId].cost
        * powInt(CONFIG.drillGrowth, s.milkyWay.planets[planetId].drills[drillId])
        * powInt(TREE.cheap1.value, treeCount(s, planetId, drillId, 'cheap')));
    const nodeCost = (planetId, drillId, nodeId) => Math.ceil((PLANETS[planetId].treeCost ?? CONFIG.treeCost) * TREE[nodeId].price
        * powInt(CONFIG.treeTier, PLANETS[planetId].drills[drillId].tier));

    // Whether a tree node can be bought now, apart from the price (hbHubMinerNodeOpen())
    function nodeOpen(s, planetId, drillId, nodeId) {
        const planet = s.milkyWay.planets[planetId];
        const node = TREE[nodeId];
        if (!planet.unlocked.includes(drillId) || planet.tree[drillId].includes(nodeId)
            || planet.drills[drillId] < CONFIG.treeRows[node.row - 1]) return false;
        return node.needs.every((needId) => planet.tree[drillId].includes(needId));
    }

    const exciteCost = (id, level) => Math.ceil(ELECTRONS[id].cost[ELECTRONS[id].planet] * powInt(CONFIG.exciteCost, level + 1));
    // the planets open, dug or not (hbHubMinerExciteMax())
    const exciteMax = (s) => CONFIG.excitePerPlanet * Object.keys(PLANETS).filter((planetId) => planetOpen(s, planetId)).length
        + (hasCleared(s, 'nakedSingularity') ? CONFIG.clearedExcite : 0);

    // Whether there's enough of each currency in costs ({planet: amount}), with canAfford()'s leeway (and its Infinity check)
    const canPay = (s, costs) => Object.entries(costs).every(([planetId, cost]) => s.milkyWay.planets[planetId] !== undefined
        && Number.isFinite(cost) && cost <= s.milkyWay.planets[planetId].currency * (1 + 1e-9) + 1e-9);
    function pay(s, costs) {
        for (const [planetId, cost] of Object.entries(costs)) {
            s.milkyWay.planets[planetId].currency = Math.max(0, s.milkyWay.planets[planetId].currency - cost);
        }
    }

    // Digs with work (km in rock of hardness 1), layer by layer: each layer only goes its hard of that far (all of it
    // during a Meltdown, or with anyRock, a leap), and gives its currency per km, times geology (hbHubMinerDig())
    function dig(s, planetId, work, geology = 1, anyRock = false) {
        const planet = s.milkyWay.planets[planetId];
        const end = planetEnd(planetId);
        const melting = anyRock || planetAbility(s, planetId, 'hardness');
        // A borehole after the first is dug in hole (CONFIG.boreholeDig); finished, it's counted and closed
        const field = (planet.hole ?? null) !== null ? 'hole' : 'depth';
        while (work > 0 && planet[field] < end) {
            const depth = planet[field];
            const layer = layerAt(planetId, depth);
            const hard = melting ? 1 : layer.hard;
            const left = layer.to - depth;
            const need = left / hard; // the work it takes to dig to the bottom of this layer
            const used = Math.min(work, need);
            const km = used >= need ? left : used * hard;
            const gain = km * layer.perKm * (1 + milkyEffects(s).currency) * geology;
            planet[field] = used >= need ? layer.to : depth + km;
            planet.currency += gain;
            planet.earned += gain;
            work -= used;
        }
        if (planet.boreholes !== undefined && planet[field] >= end) {
            if (field === 'hole') {
                planet.boreholes++;
                planet.hole = null;
            } else {
                planet.boreholes = Math.max(1, planet.boreholes);
            }
        }
    }

    // count clicks on a planet: its own bit, then a second of each drill (more with Clicks nodes), times the dig factor
    // and times (hbHubMinerDigClicks())
    // Diamond country: each click on Earth (not auto-clicks) between CONFIG.digShardFrom and digShardTo km finds a Star
    // Shard with a chance of digShardChance, rolled before the clicks dig (hbHubMinerDigShards())
    function digShards(s, planetId, count) {
        const planet = s.milkyWay.planets[planetId];
        const depth = digDepth(s, planetId); // a new borehole goes through diamond country too
        if (planetId !== 'earth' || depth < CONFIG.digShardFrom || depth >= CONFIG.digShardTo) return;
        for (let i = 0; i < count; i++) {
            if (random(s.seed, planet.clicks + i, SALT_DIG_SHARD) < CONFIG.digShardChance) {
                s.shards++;
                s.shardsCaught++;
            }
        }
    }

    function digClicks(s, planetId, count, times) {
        const factor = digFactor(s, planetId);
        dig(s, planetId, CONFIG.earthClickKm * factor * times * count);
        for (const drillId of Object.keys(PLANETS[planetId].drills)) {
            const km = drillOutput(s, planetId, drillId);
            if (km > 0) {
                const seconds = 1 + treeCount(s, planetId, drillId, 'click') * TREE.click1.value;
                dig(s, planetId, km * seconds * factor * times * count, drillGeology(s, planetId, drillId));
            }
        }
    }

    const drillUnlocked = (s, planetId, drillId) => s.milkyWay.planets[planetId].unlocked.includes(drillId);

    // When the dust storm of window (a time / stormEvery) starts: somewhere in its window, by the save's luck, early
    // enough that a full-length storm is over before the next window (hbHubMinerStormAt())
    const stormAt = (s, n) => n * CONFIG.stormEvery + Math.floor(random(s.seed, n, SALT_STORM) * (CONFIG.stormEvery - CONFIG.stormMs));
    // How long a dust storm lasts, shorter with the storm electrons (hbHubMinerStormMs())
    const stormMs = (s) => Math.floor(CONFIG.stormMs * Math.max(0, 1 - milkyEffects(s).storm));
    // Whether a dust storm is blowing at time (hbHubMinerStormOn())
    function stormOn(s, time) {
        const start = stormAt(s, Math.floor(time / CONFIG.stormEvery));
        return time >= start && time < start + stormMs(s);
    }
    // The next time after the game's a dust storm starts or ends, while a planet with storms is being dug, otherwise
    // null (hbHubMinerStormEdge())
    function stormEdge(s) {
        if (!Object.keys(s.milkyWay.planets).some((planetId) => PLANETS[planetId].storms && !planetDone(s, planetId))) return null;
        const length = stormMs(s);
        const n = Math.floor(s.tick / CONFIG.stormEvery);
        for (const at of [n, n + 1]) {
            const start = stormAt(s, at);
            for (const edge of [start, start + length]) {
                if (edge > s.tick) return edge;
            }
        }
        return null;
    }

    // The drills dig for ms, each with its own Rich Seams: while away at drillAway of it, or all of it in a Night Shift.
    // Never in an Anomaly's game, and not on a planet with storms while one blows, unless its Dust Shield is up
    // (hbHubMinerDrillsDig()).
    function drillsDig(s, ms, away) {
        if (!s.milkyWay || s.mods.length > 0) return;
        for (const planetId of Object.keys(s.milkyWay.planets)) {
            if (planetDone(s, planetId)) continue;
            if (PLANETS[planetId].storms && stormOn(s, s.tick) && !planetAbility(s, planetId, 'shield')) continue;
            let factor = null; // each planet's own, worked out at its first drill
            const share = !away || planetAbility(s, planetId, 'away') ? 1 : CONFIG.drillAway * milkyEffects(s).awayDig;
            for (const drillId of Object.keys(PLANETS[planetId].drills)) {
                const km = drillOutput(s, planetId, drillId);
                if (km > 0) {
                    factor ??= digFactor(s, planetId);
                    dig(s, planetId, km * factor * ms / 1000 * share, drillGeology(s, planetId, drillId));
                }
            }
        }
    }

    // A planet with nothing dug yet, as hbHubMinerNormalizeMilkyWay() makes it
    const newPlanet = (planetId) => ({
        depth: 0, currency: 0, earned: 0, clicks: 0,
        drills: Object.fromEntries(Object.keys(PLANETS[planetId].drills).map((id) => [id, 0])),
        unlocked: Object.keys(PLANETS[planetId].drills).filter((id) => PLANETS[planetId].drills[id].unlock <= 0),
        tree: Object.fromEntries(Object.keys(PLANETS[planetId].drills).map((id) => [id, []])),
        ...(hasBoreholes(planetId) ? { boreholes: 0, hole: null } : {}),
    });

    // A new s.milkyWay, with Earth opened (hbHubMinerNormalizeMilkyWay([]))
    const newMilkyWay = () => ({ planets: { earth: newPlanet('earth') }, electrons: {}, abilities: {} });

    // Puts planetId in the save the first time something is done on it, once it's open, the planets kept in PLANETS's
    // order (hbHubMinerPlanetStart())
    function planetStart(s, planetId) {
        if (s.milkyWay.planets[planetId] !== undefined || !PLANETS[planetId] || !planetOpen(s, planetId)) return;
        const planets = { ...s.milkyWay.planets, [planetId]: newPlanet(planetId) };
        s.milkyWay.planets = Object.fromEntries(Object.keys(PLANETS).filter((id) => planets[id] !== undefined).map((id) => [id, planets[id]]));
    }

    // The Milky Way's actions, or undefined for any other (hbHubMinerMilkyApply()). Never in an Anomaly.
    function milkyApply(s, action) {
        if (!['milkyWay', 'dig', 'unlock', 'drill', 'node', 'ability', 'electron', 'excite', 'borehole'].includes(action.type)) return undefined;
        if (s.anomaly || s.mods.length > 0) return false;
        if (action.type === 'milkyWay') {
            if (s.milkyWay || s.dark < CONFIG.milkyWayCost) return false;
            s.dark -= CONFIG.milkyWayCost;
            s.milkyWay = newMilkyWay();
            return true;
        }
        if (!s.milkyWay) return false;
        if (action.type === 'borehole') { // a new borehole from the top, once the centre is reached and none is being dug
            const planetId = action.planet;
            if (typeof planetId !== 'string' || !hasBoreholes(planetId) || !s.milkyWay.planets[planetId]
                || !planetDone(s, planetId)) return false;
            s.milkyWay.planets[planetId].hole = 0;
            return true;
        }
        if (action.type === 'ability') {
            const ability = ABILITIES[action.id];
            if (typeof action.id !== 'string' || !ability) return false;
            const last = s.milkyWay.abilities[action.id];
            if (!s.milkyWay.planets[ability.planet] || !hasNode(s, ability.planet, ability.drill, 'ability')
                || (last !== undefined && s.tick < last + ability.cooldown)) return false;
            s.milkyWay.abilities[action.id] = s.tick;
            if (ability.type === 'leap') dig(s, ability.planet, ability.km, 1, true); // its km at once, through any rock, as if dug
            return true;
        }
        if (['dig', 'unlock', 'drill', 'node'].includes(action.type)) {
            const planetId = action.planet;
            if (typeof planetId === 'string' && Object.hasOwn(PLANETS, planetId)) planetStart(s, planetId);
            if (typeof planetId !== 'string' || !s.milkyWay.planets[planetId] || planetDone(s, planetId)) return false;
            if (action.type === 'dig') {
                const count = Math.trunc(action.count ?? 0);
                if (count < 1) return false;
                let times = action.auto === true ? CONFIG.autoValue : 1;
                if (hasCleared(s, 'handsOnly')) times *= CONFIG.clearedDigClicks;
                for (const [abilityId, ability] of Object.entries(ABILITIES)) { // Elbow Grease
                    if (ability.planet === planetId && ability.type === 'clicks' && abilityOn(s, abilityId)) times *= ability.value;
                }
                if (action.auto !== true) digShards(s, planetId, count);
                s.milkyWay.planets[planetId].clicks += count;
                digClicks(s, planetId, count, times);
                return true;
            }
            const drillId = action.type === 'node' ? action.drill : action.id;
            if (typeof drillId !== 'string' || !PLANETS[planetId].drills[drillId]) return false;
            const planet = s.milkyWay.planets[planetId];
            if (action.type === 'unlock') {
                const cost = { [planetId]: PLANETS[planetId].drills[drillId].unlock };
                if (planet.unlocked.includes(drillId) || !canPay(s, cost)) return false;
                pay(s, cost);
                planet.unlocked = Object.keys(PLANETS[planetId].drills).filter((id) => id === drillId || planet.unlocked.includes(id));
                return true;
            }
            if (action.type === 'node') {
                if (typeof action.node !== 'string' || !TREE[action.node] || !nodeOpen(s, planetId, drillId, action.node)) return false;
                const cost = { [planetId]: nodeCost(planetId, drillId, action.node) };
                if (!canPay(s, cost)) return false;
                pay(s, cost);
                planet.tree[drillId] = Object.keys(TREE).filter((id) => id === action.node || planet.tree[drillId].includes(id)); // in the tree's order
                return true;
            }
            if (!drillUnlocked(s, planetId, drillId) || planet.drills[drillId] >= drillCap(s, planetId, drillId)) return false;
            const cost = { [planetId]: drillCost(s, planetId, drillId) };
            if (!canPay(s, cost)) return false;
            pay(s, cost);
            planet.drills[drillId]++;
            return true;
        }
        const electron = ELECTRONS[action.id];
        if (typeof action.id !== 'string' || !electron || !s.milkyWay.planets[electron.planet]) return false;
        const level = s.milkyWay.electrons[action.id];
        if (action.type === 'electron') {
            if (level !== undefined || !canPay(s, electron.cost)) return false;
            pay(s, electron.cost);
            s.milkyWay.electrons[action.id] = 0;
            return true;
        }
        if (level === undefined || !electron.excite || level >= exciteMax(s)) return false;
        const cost = { [electron.planet]: exciteCost(action.id, level) };
        if (!canPay(s, cost)) return false;
        pay(s, cost);
        s.milkyWay.electrons[action.id] = level + 1;
        return true;
    }

    // The Milky Way's stats for the achievements (hbHubMinerMilkyStat())
    function milkyStat(s, name) {
        if (!s.milkyWay) return 0;
        const planets = Object.values(s.milkyWay.planets);
        const levels = Object.values(s.milkyWay.electrons);
        switch (name) {
            case 'milkyWay': return 1;
            case 'drills': return sum(planets.map((planet) => sum(Object.values(planet.drills))));
            case 'knowledge': { // each planet's currency weighed, plus the layer perks' lumps (hbHubMinerMilkyStat())
                let total = sum(Object.entries(s.milkyWay.planets).map(([planetId, planet]) => planet.earned * (PLANETS[planetId].knowledgeWeight ?? 1)));
                for (const perkId of layerPerks(s)) total += LAYER_PERKS[perkId].knowledge ?? 0;
                if (bounces(s) > 0) total += bounceKnowledge(s); // and the Big Bounces' lumps
                return total * (1 + milkyEffects(s).knowledge); // all of it more with the electrons
            }
            case 'electrons': return levels.length;
            case 'excited': return Math.max(0, ...levels);
            default: return 0;
        }
    }

    // ----- Anomalies (hbHubMinerAnomaly*() in miner.php). s.anomaly is the one the player is in: {mods, started, goal,
    // state (its own game)}, and s.anomalies the ones finished, by key: {done, best}.

    // The Anomalies in a key, or null when it isn't one: in their order, each once, and only stackable ones in a stack
    // (hbHubMinerAnomalyMods())
    function anomalyMods(key) {
        const mods = key.split('+');
        let last = -1;
        for (const id of mods) {
            const at = ANOMALY_IDS.indexOf(id);
            if (at <= last || (mods.length > 1 && ANOMALIES[id].tier > CONFIG.anomalyStackTier)) return null;
            last = at;
        }
        return mods;
    }
    const anomalyKey = (mods) => mods.join('+');
    // Whether a stack can't be done: one that only goes alone, or a pair that clashes (hbHubMinerStackClash())
    const stackClash = (mods) => mods.length > 1 && (mods.some((id) => ANOMALIES[id].alone)
        || CONFIG.anomalyClashes.some(([a, b]) => mods.includes(a) && mods.includes(b)));
    // The rules an Anomaly's game has: each one, and its 'rules' (hbHubMinerAnomalyRules())
    const anomalyRules = (mods) => [...new Set(mods.flatMap((id) => [id, ...(ANOMALIES[id].rules ?? [])]))];
    // Times anomalyLevelGoal for each Anomaly level after the first, one level at a time (not **, so it's PHP's number),
    // and times clearedGoal once The Gauntlet is finished (hbHubMinerAnomalyGoal())
    function anomalyGoal(mods, cleared = [], level = 1) {
        let goal = Math.min(...mods.map((id) => ANOMALIES[id].goal));
        for (let i = 1; i < level; i++) goal *= CONFIG.anomalyLevelGoal;
        return cleared.includes('gauntlet') ? goal * CONFIG.clearedGoal : goal;
    }
    // A stored goal only ever goes down (hbHubMinerAnomalyLowerGoal())
    const anomalyLowerGoal = (anomaly, cleared) => {
        anomaly.goal = Math.min(anomaly.goal, anomalyGoal(anomaly.mods, cleared, anomaly.level ?? 1));
    };
    // Anomaly levels: only the tiers that stack have them (hbHubMinerAnomalyHasLevels()); the highest open for a key
    // (hbHubMinerAnomalyLevelOpen()); and the weekly one's, one below the lowest finished of the Anomalies in it, each
    // alone, at least 1 (hbHubMinerWeeklyLevel())
    const anomalyHasLevels = (mods) => ANOMALIES[mods[0]].tier <= CONFIG.anomalyStackTier;
    const anomalyLevelOpen = (s, mods) => (anomalyHasLevels(mods)
        ? Math.min((s.anomalies[anomalyKey(mods)]?.level ?? 0) + 1, CONFIG.anomalyLevelMax) : 1);
    const weeklyLevel = (s, mods) => Math.max(1, Math.min(...mods.map((id) => s.anomalies[id]?.level ?? (s.anomalies[id] ? 1 : 0))) - 1);
    const anomalyStat = (mods) => ANOMALIES[mods[0]].stat ?? 'antimatterEarned';
    function anomalyParts(s, mods, isWeekly, level = 1) {
        let parts = 0;
        for (const id of mods) parts += ANOMALIES[id].parts ?? ANOMALY_TIERS[ANOMALIES[id].tier].parts;
        parts *= 1 + CONFIG.anomalyLevelParts * (level - 1);
        return Math.floor(parts * CONFIG.anomalyStack ** (mods.length - 1) * (isWeekly ? CONFIG.anomalyWeekly : 1) * engineEffects(s).anomalyParts);
    }
    // How long the Afterglow from finishing one lasts, in ms (hbHubMinerAnomalyAfterglowMs())
    function anomalyAfterglowMs(mods, isWeekly) {
        let ms = 0;
        for (const id of mods) ms += ANOMALIES[id].afterglow ?? ANOMALY_TIERS[ANOMALIES[id].tier].afterglow;
        return ms * (isWeekly ? CONFIG.anomalyWeekly : 1);
    }

    // The week a time is in, from Monday 00:00 UTC (hbHubMinerWeek()), and that week's Anomaly (hbHubMinerWeeklyMods())
    const weekOf = (time) => Math.floor((time + 3 * CONFIG.dayMs) / CONFIG.weekMs);
    const weeklyCache = new Map();
    function weeklyMods(week) {
        if (weeklyCache.has(week)) return weeklyCache.get(week);
        const clashFree = week >= CONFIG.weeklyClashFrom; // never a stack that can't be done, from then on
        let left = ANOMALY_IDS.filter((id) => ANOMALIES[id].tier <= CONFIG.anomalyStackTier && !CONFIG.weeklyLeftOut.includes(id)
            && !(clashFree && ANOMALIES[id].alone));
        const size = CONFIG.weeklySizes[Math.floor(random(0, week * 10, SALT_WEEKLY) * CONFIG.weeklySizes.length)];
        const picked = [];
        for (let i = 0; i < size && left.length > 0; i++) {
            picked.push(left.splice(Math.floor(random(0, week * 10 + i + 1, SALT_WEEKLY) * left.length), 1)[0]);
            if (clashFree) left = left.filter((id) => !stackClash([picked[i], id]));
        }
        const mods = ANOMALY_IDS.filter((id) => picked.includes(id));
        weeklyCache.set(week, mods);
        return mods;
    }

    // Whether the player has finished an Anomaly, alone or in a stack (hbHubMinerAnomalyDone())
    const anomalyDone = (s, id) => Object.keys(s.anomalies).some((key) => key.split('+').includes(id));

    // Whether the player's own game has opened Anomaly tier tier
    function anomalyTierOpen(s, tier) {
        const unlock = ANOMALY_TIERS[tier].unlock;
        return unlock === 'strange' ? s.strangeEarned >= CONFIG.anomalyStrange : unlock === 'theory' ? hasSkill(s, 'theory')
            : unlock === 'echoes' ? bounceNode(s, 'echoes') : false;
    }

    // The game being played: the Anomaly's while the player is in one (hbHubMinerGame())
    const gameOf = (s) => s.anomaly?.state ?? s;

    // level: the Anomaly level to play (undefined: 1, or the weekly one's), open, and the weekly one only at its own
    function anomalyStart(s, mods, level = null) {
        if (s.anomaly || s.mods.length > 0 || !Array.isArray(mods) || mods.length === 0 || !mods.every((id) => typeof id === 'string')) return false;
        mods = anomalyMods(anomalyKey(mods));
        if (!mods || !mods.every((id) => anomalyTierOpen(s, ANOMALIES[id].tier)) || s.saved?.[anomalyKey(mods)]) return false; // a saved one is carried on instead
        if (stackClash(mods) && anomalyKey(mods) !== anomalyKey(weeklyMods(weekOf(s.tick)))) return false; // can't be done (an older week's weekly could be)
        const isWeekly = anomalyKey(mods) === anomalyKey(weeklyMods(weekOf(s.tick)));
        const fixed = isWeekly ? weeklyLevel(s, mods) : null;
        level ??= fixed ?? 1;
        if (!Number.isInteger(level) || (fixed !== null ? level !== fixed : level < 1 || level > anomalyLevelOpen(s, mods))) return false;

        let game = structuredClone({ ...s, anomaly: null, saved: {} });
        game.anomalies = {};
        game.mods = anomalyRules(mods);
        game.destroyed = [];
        game.afterglow = 0; // the player's own game's, not this one's
        game.boosts = {}; // the same
        game.engineOpen = false;
        game.diamondPity = 0; // its comets are its own
        game.seed = Math.floor(random(s.seed, s.tick, SALT_ANOMALY) * 0x7FFFFFFE) + 1;
        game.started = s.tick;
        if (ANOMALY_TIERS[ANOMALIES[mods[0]].tier].fresh) game = { ...game, ...structuredClone(CONFIG.anomalyFresh) }; // Tier III: from nothing
        newMultiverse(game);
        game.comet = { n: 0, at: game.tick + cometWait(game, 0) };
        s.anomaly = { mods, started: s.tick, level, goal: anomalyGoal(mods, s.cleared ?? [], level), state: game };
        s.lastAnomaly = anomalyKey(mods);
        return true;
    }

    // Leaves the Anomaly at its game's time; the player's own game catches up as time away. Returns the ore it mined.
    function anomalyLeave(s) {
        const to = s.anomaly.state.tick;
        s.anomaly = null;
        return advance(s, to, s.tick);
    }

    // Leaves it but keeps it in s.saved (by key) to carry on later; its clock keeps running meanwhile. Not Speed of
    // Light, and at most anomalySavedMax (hbHubMinerAnomalySave())
    function anomalySave(s) {
        const anomaly = s.anomaly;
        s.saved ??= {};
        if (!anomaly || anomaly.mods.includes('speedOfLight') || Object.keys(s.saved).length >= CONFIG.anomalySavedMax) return false;
        s.saved[anomalyKey(anomaly.mods)] = anomaly;
        anomalyLeave(s);
        return true;
    }

    // Goes back into a saved one: its game catches up to now as time away, with the Engine's perks as they are now,
    // which can finish it (hbHubMinerAnomalyResume())
    function anomalyResume(s, key, given) {
        if (s.anomaly || s.mods.length > 0 || typeof key !== 'string' || !s.saved?.[key]) return false;
        const anomaly = s.saved[key];
        delete s.saved[key];
        anomaly.state.engineStage = s.engineStage;
        anomaly.state.engineIgnited = s.engineIgnited;
        anomaly.state.cleared = [...(s.cleared ?? [])];
        anomalyLowerGoal(anomaly, s.cleared ?? []);
        s.anomaly = anomaly;
        s.lastAnomaly = key;
        advanceGame(s, s.tick, anomaly.state.tick, given);
        return true;
    }

    // Done once its goal is reached: its time goes in s.anomalies, its parts in given, the player leaves it, and their
    // own game gets its Afterglow, added to any still running (hbHubMinerAnomalyCheck())
    function anomalyCheck(s, given) {
        if (s.anomaly) anomalyLowerGoal(s.anomaly, s.cleared ?? []);
        const anomaly = s.anomaly;
        if (!anomaly || anomaly.state[anomalyStat(anomaly.mods)] < anomaly.goal) return;
        const key = anomalyKey(anomaly.mods);
        const ms = anomaly.state.tick - anomaly.started;
        const week = weekOf(anomaly.state.tick);
        const isWeekly = anomalyKey(weeklyMods(week)) === key;
        const record = s.anomalies[key] ?? null;
        const level = anomaly.level ?? 1;
        let parts = anomalyParts(s, anomaly.mods, isWeekly, level);
        // All of them the first time each level is finished, the first time for each Engine, and for a new best time at it
        const number = engineNumber(s);
        const bests = [...(record?.bests ?? (record ? [record.best] : []))];
        const old = bests[level - 1] ?? null; // null: opened by a weekly one, with no time of its own yet
        if (bests[level - 1] !== undefined && (record.engine ?? 1) >= number && (old === null || ms > old * (1 - CONFIG.anomalyBestMargin))) {
            parts = Math.floor(parts * CONFIG.anomalyRepeat); // this level again, and not clearly faster
        }
        bests[level - 1] = old === null ? ms : Math.min(old, ms);
        // A level past the next one (the weekly one's) opens the levels below it, with no time (null), so no full parts
        for (let i = level - 2; i >= 0; i--) if (bests[i] === undefined) bests[i] = null;
        s.anomalies[key] = { done: (record?.done ?? 0) + 1, best: bests[0] ?? record?.best ?? ms, engine: number, level: bests.length, bests };
        s.cleared = clearedList(s); // what it gives holds from now on
        if (isWeekly) s.weeklies = (s.weeklies ?? 0) + 1;
        if (given !== null && s.warps >= 1) give(s, given, [CONFIG.sourceAnomaly, parts, key, ms, isWeekly ? week : null, level]);
        anomalyLeave(s);
        s.afterglow = Math.min(Math.max(s.afterglow ?? 0, s.tick) + anomalyAfterglowMs(anomaly.mods, isWeekly), s.tick + CONFIG.afterglowMax);
    }

    // advance() for the game being played; Speed of Light is over at lightMs (hbHubMinerAdvanceGame())
    function advanceGame(s, to, fullUntil = Infinity, given = null) {
        if (!s.anomaly) return advance(s, to, fullUntil, given);
        anomalyLowerGoal(s.anomaly, s.cleared ?? []);
        const limit = s.anomaly.mods.includes('speedOfLight') ? s.anomaly.started + CONFIG.lightMs : Infinity;
        const runOreGoal = anomalyStat(s.anomaly.mods) === 'runOre' ? s.anomaly.goal : Infinity; // reached by time going by
        const offlineOre = advance(s.anomaly.state, Math.min(to, limit), fullUntil, null, runOreGoal);
        if (s.anomaly.state.runOre >= runOreGoal) {
            anomalyCheck(s, given); // done, and back in the player's own game
            return finite(offlineOre + advance(s, to, fullUntil, given));
        }
        if (to < limit) return offlineOre;
        anomalyLeave(s); // out of time
        return finite(offlineOre + advance(s, to, fullUntil, given));
    }

    // Returns false when it didn't count, otherwise something truthy (what click() and catchComet() return, the
    // Dark Matter from a warp, the Antimatter from a crunch, the Strange Matter from a rip). What's given to the Engine
    // goes in given as [source, parts] (and the key, for an Anomaly) (null for guests, who can't give anything), see
    // hbHubMinerApply(). In an Anomaly, the action is played in its game.
    function apply(s, action, given = null) {
        if (action.type === 'skin') { // the player's own, in an Anomaly too
            if (action.id !== null && !skinOpen(s, action.id)) return false;
            s.skin = action.id;
            return true;
        }
        if (action.type === 'backdrop') { // these three too
            if (!enginePerk(s, 'backdrops') || (action.id !== null && !BACKDROPS[action.id])) return false;
            s.backdrop = action.id;
            return true;
        }
        if (action.type === 'sparks') {
            if (!enginePerk(s, 'sparks') || typeof action.on !== 'boolean') return false;
            s.sparks = action.on;
            return true;
        }
        if (action.type === 'shiftSwap') return shiftSwap(s, action.index);
        if (action.type === 'shard') { // these three are the player's own too
            if (!catchShard(s, gameOf(s).tick)) return false;
            if (!s.anomaly) shift(s, 'shards', 1, given); // Shifts only count in the player's own game
            return true;
        }
        if (action.type === 'shopBuy') return shopBuy(s, action.id);
        if (action.type === 'effect') {
            if (action.id !== null && (!(s.bought ?? []).includes(action.id) || SHOP[action.id].kind !== 'effect')) return false;
            s.effect = action.id;
            return true;
        }
        if (action.type === 'anomalySave') return anomalySave(s);
        if (action.type === 'anomalyResume') return anomalyResume(s, action.key, given);
        if (action.type === 'anomalyDrop') { // throws a saved one away, in an Anomaly too
            if (typeof action.key !== 'string' || !s.saved?.[action.key]) return false;
            delete s.saved[action.key];
            return true;
        }
        const milky = milkyApply(s, action); // the Milky Way's, never played in an Anomaly
        if (milky !== undefined) return milky;
        if (s.anomaly && action.type !== 'anomalyStart' && action.type !== 'anomalyQuit') {
            if (['skill', 'rip', 'donate', 'bounce'].includes(action.type)) return false;
            const result = apply(s.anomaly.state, action, null);
            if (!result) return false;
            anomalyCheck(s, given);
            return result;
        }
        switch (action.type) {
            case 'click': {
                if (!(action.count >= 1)) return false;
                const isStorm = Object.values(s.buffs).some((running) => running.kind === 'storm' && running.until > s.tick);
                const result = click(s, action.count, action.auto === true);
                shift(s, 'clicks', action.count, given);
                shift(s, 'crits', result.crits, given);
                if (isStorm) shift(s, 'stormClicks', action.count, given);
                return result;
            }
            case 'buy': {
                const { building, amount } = action;
                const isAutoBuy = action.auto === true && (hasDark(s, 'autoBuy') || bounceNode(s, 'autoBuyer')); // Auto Buy's 10s and 100s don't need Bulk Buying (Auto Buyer: nor the upgrade)
                if (!BUILDINGS[building] || !Number.isInteger(amount) || amount < 1 || (amount > 1 && !has(s, 'bulk') && !isAutoBuy)
                    || (![1, 10, 100].includes(amount) && !has(s, 'bulkMax')) || !canBuild(s, building, amount)) return false;
                const cost = buildingCost(s, building, amount);
                if (!canAfford(s, cost)) return false;
                s.ore = Math.max(0, s.ore - cost);
                s.buildings[building] += amount;
                shift(s, 'buildings', amount, given);
                shift(s, 'buildings:' + building, amount, given);
                return true;
            }
            case 'upgrade': {
                const upgrade = UPGRADES[action.id];
                if (!upgrade || has(s, action.id) || !upgradeUnlocked(s, upgrade) || !canAfford(s, upgradeCost(s, action.id))) return false;
                s.ore = Math.max(0, s.ore - upgradeCost(s, action.id));
                s.upgrades.push(action.id);
                shift(s, 'upgrades', 1, given);
                return true;
            }
            case 'dark': {
                const upgrade = DARK_UPGRADES[action.id];
                if (mod(s, 'echoSilence') || !upgrade || hasDark(s, action.id) || s.dark < upgrade.cost) return false;
                s.dark -= upgrade.cost;
                s.darkUpgrades.push(action.id);
                if (action.id === 'headStart') s.buildings.drone = Math.max(s.buildings.drone, startBuildings(s).drone);
                return true;
            }
            case 'anti': {
                const upgrade = ANTI_UPGRADES[action.id];
                if (mod(s, 'echoSilence') || !upgrade || hasAnti(s, action.id) || s.antimatter < upgrade.cost) return false;
                s.antimatter -= upgrade.cost;
                s.antiUpgrades.push(action.id);
                return true;
            }
            case 'skill': {
                const skill = SKILLS[action.id];
                if (!skill || !skillOpen(s, action.id) || s.strange < skill.cost) return false;
                s.strange -= skill.cost;
                s.skills.push(action.id);
                for (const [buildingId, count] of Object.entries(skillEffects(s).start)) s.buildings[buildingId] = Math.max(s.buildings[buildingId], count);
                return true;
            }
            case 'comet': {
                const result = catchComet(s);
                if (result) {
                    shift(s, 'comets', 1, given);
                    shift(s, 'comets:' + result.kind, 1, given);
                }
                return result;
            }
            case 'warp': {
                const runMs = s.tick - s.runStarted; // before the Warp Jump starts a new run
                const result = warp(s);
                if (result) {
                    shift(s, 'warps', 1, given);
                    if (runMs < CONFIG.shiftFastMs) shift(s, 'fastWarps', 1, given);
                    if (runMs < CONFIG.shiftQuickMs) shift(s, 'quickWarps', 1, given);
                }
                return result;
            }
            case 'donate': {
                const { parts } = action;
                if (given === null || !canGive(s) || !Number.isInteger(parts) || parts < 1) return false;
                engineDay(s);
                if (action.what === 'ore') {
                    if (s.donatedToday + parts > orePartsMax(s) || !canAfford(s, oreDonationCost(s, parts))) return false;
                    s.ore = Math.max(0, s.ore - oreDonationCost(s, parts));
                    s.donatedToday += parts;
                    // Worth less in the later sections; what doesn't make a whole part waits in engineOreRest
                    const quarters = (s.engineOreRest ?? 0) + parts * oreQuarters(s);
                    s.engineOreRest = quarters % CONFIG.engineOreQuarters;
                    if (quarters >= CONFIG.engineOreQuarters) give(s, given, [CONFIG.sourceOre, Math.floor(quarters / CONFIG.engineOreQuarters)]);
                    shift(s, 'oreParts', parts, given);
                    return true;
                }
                if (action.what === 'strange') {
                    if (s.strange < parts * CONFIG.engineStrangePart) return false;
                    s.strange -= parts * CONFIG.engineStrangePart;
                    give(s, given, [CONFIG.sourceStrange, parts]);
                    shift(s, 'strangeParts', parts, given);
                    return true;
                }
                return false;
            }
            case 'crunch': {
                const result = crunch(s);
                if (result) shift(s, 'crunches', 1, given);
                return result;
            }
            case 'rip': {
                const result = rip(s);
                if (result) shift(s, 'rips', 1, given);
                return result;
            }
            case 'bounce':
                return bounce(s);
            case 'anomalyStart':
                return anomalyStart(s, action.mods, action.level);
            case 'anomalyQuit':
                if (!s.anomaly) return false;
                anomalyLeave(s);
                return true;
            default:
                return false;
        }
    }

    // Whether the player has an asteroid skin (hbHubMinerSkinOpen())
    function skinOpen(s, id) {
        const unlock = SKINS[id]?.unlock;
        if (!unlock) return false;
        if (unlock.anomaly) return anomalyDone(s, unlock.anomaly);
        if (unlock.stage) return (s.engineStage ?? 0) >= unlock.stage;
        if (unlock.crew) return (s.crews ?? []).includes(unlock.crew);
        if (unlock.shop) return (s.bought ?? []).includes(id);
        if (unlock.planet) return planetReached(s, unlock.planet);
        if (unlock.bounces) return (s.bounces ?? 0) >= unlock.bounces;
        return false;
    }

    // The most Anomalies finished in one stack (hbHubMinerBiggestStack())
    const biggestStack = (s) => Math.max(0, ...Object.keys(s.anomalies).map((key) => key.split('+').length));

    function stat(s, name) {
        if (name.startsWith('anomaly:')) return anomalyDone(s, name.slice(8)) ? 1 : 0;
        if (name.startsWith('tier:')) return ANOMALY_IDS.filter((id) => ANOMALIES[id].tier === Number(name.slice(5)) && anomalyDone(s, id)).length;
        if (name.startsWith('depth:')) return s.milkyWay?.planets[name.slice(6)]?.depth ?? 0;
        if (['milkyWay', 'drills', 'electrons', 'excited', 'knowledge'].includes(name)) return milkyStat(s, name);
        if (name === 'knowledgeLevel') return knowledgeLevel(s);
        if (name.startsWith('drills:')) return sum(Object.values(s.milkyWay?.planets[name.slice(7)]?.drills ?? {}));
        if (name.startsWith('used:')) return s.milkyWay?.abilities[name.slice(5)] !== undefined ? 1 : 0;
        if (name === 'boreholes') return sum(Object.values(s.milkyWay?.planets ?? {}).map((planet) => planet.boreholes ?? 0));
        if (name === 'stormShield') { // a dust storm blowing on a planet being dug, with its Dust Shield up
            return Object.keys(s.milkyWay?.planets ?? {}).some((planetId) => PLANETS[planetId].storms && stormOn(s, s.tick)
                && planetAbility(s, planetId, 'shield')) ? 1 : 0;
        }
        if (name.startsWith('open:')) return planetOpen(s, name.slice(5)) ? 1 : 0;
        switch (name) {
            case 'anomalies': return Object.keys(s.anomalies).length;
            case 'stack': return biggestStack(s);
            case 'lightHour': return s.anomalies.speedOfLight && s.anomalies.speedOfLight.best < CONFIG.lightHourMs ? 1 : 0;
            case 'engineGiven': case 'shiftDays': case 'weeklies': case 'shardsCaught': return s[name] ?? 0;
            case 'rate': return rate(s, Infinity);
            case 'upgrades': return s.upgrades.length;
            case 'buildings': return sum(Object.values(s.buildings));
            case 'ownedAll': return Math.min(...Object.values(s.buildings));
            case 'skills': return s.skills.length;
            case 'allSkills': return s.skills.length >= Object.keys(SKILLS).length ? 1 : 0;
            case 'allOre': case 'clicks': case 'crits': case 'comets': case 'diamonds': case 'warps': case 'crunches': case 'rips': return s[name];
            default: return s.buildings[name.slice(6)] ?? 0; // owned:<building>
        }
    }

    function checkAchievements(s) {
        for (const [id, achievement] of Object.entries(ACHIEVEMENTS)) {
            if (!s.achievements.includes(id) && stat(s, achievement.stat) >= achievement.at) s.achievements.push(id);
        }
    }

    // ----- Numbers and words

    // [size, word, short], biggest first: from a million (10^6) up to a centillion (10^303), which is as far as a
    // number goes. Past nonillion they're put together from Latin bits, like un + vigint + illion for an
    // unvigintillion (10^66), UVg for short. leaderboardNumberNames() in games/spaceOreMiner/leaderboard.php is the same.
    const BIG_NUMBERS = (() => {
        const names = [['million', 'M'], ['billion', 'B'], ['trillion', 'T'], ['quadrillion', 'Qa'], ['quintillion', 'Qi'],
            ['sextillion', 'Sx'], ['septillion', 'Sp'], ['octillion', 'Oc'], ['nonillion', 'No']];
        const units = [['', ''], ['un', 'U'], ['duo', 'D'], ['tre', 'T'], ['quattuor', 'Qa'], ['quin', 'Qi'], ['sex', 'Sx'],
            ['septen', 'Sp'], ['octo', 'Oc'], ['novem', 'No']];
        const tens = [['dec', 'Dc'], ['vigint', 'Vg'], ['trigint', 'Tg'], ['quadragint', 'Qag'], ['quinquagint', 'Qig'],
            ['sexagint', 'Sxg'], ['septuagint', 'Spg'], ['octogint', 'Ocg'], ['nonagint', 'Nog']];
        for (const [ten, tenShort] of tens) {
            for (const [unit, unitShort] of units) names.push([unit + ten + 'illion', unitShort + tenShort]);
        }
        names.push(['centillion', 'Ce']);
        // Parsed rather than 10 ** n, which can be a hair off this big
        return names.map(([word, short], index) => [Number('1e' + (3 * index + 6)), word, short]).reverse();
    })();

    // How big numbers are written, from the Settings popup, kept in this browser (NOTATION_KEY): names (1.23M, or
    // 1.234 million) or scientific (1.23 × 10⁶). Only how they look: nothing in the game changes.
    const NOTATION_KEY = 'hbHubMinerNotation'; // 'names' or 'scientific'
    let notation = 'names';
    try {
        if (localStorage.getItem(NOTATION_KEY) === 'scientific') notation = 'scientific';
    } catch {
        // no storage: names
    }
    const SUPERSCRIPT_DIGITS = '⁰¹²³⁴⁵⁶⁷⁸⁹';

    // 3.90 × 10¹⁴¹: two decimals, a real ×, and the power in superscript digits, so it works in plain text (every number
    // is put in with textContent or an aria-label). hbHubMinerScientific() in miner.php is the same, for the leaderboard.
    function scientific(number) {
        const [mantissa, power] = number.toExponential(2).split('e');
        return mantissa + ' × 10' + String(Number(power)).replace(/\d/g, (digit) => SUPERSCRIPT_DIGITS[digit]);
    }

    // 1,234 / 1.23M, or 1.234 million with long. decimals: one decimal under 100, for rates like 0.1. From a million up,
    // scientific() instead when that's the setting (long or not).
    function format(number, { long = false, decimals = false } = {}) {
        if (!Number.isFinite(number)) return '∞';
        if (notation === 'scientific' && number >= 1e6) return scientific(number);
        for (const [size, word, short] of BIG_NUMBERS) {
            if (number >= size) {
                return long ? (number / size).toFixed(3) + ' ' + word : String(Number((number / size).toFixed(2))) + short;
            }
        }
        if (decimals && number < 100 && number % 1 !== 0) return number.toFixed(1);
        return Math.floor(number).toLocaleString('en-US');
    }

    function formatDuration(ms) {
        const minutes = Math.round(ms / 60000);
        if (minutes < 60) return minutes <= 1 ? 'a minute' : minutes + ' minutes';
        const hours = Math.round(minutes / 60);
        if (hours < 48) return hours === 1 ? 'an hour' : hours + ' hours';
        return Math.round(hours / 24) + ' days';
    }

    const formatDate = (ms) => new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

    function element(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }

    // One of the game's drawn icons by its name (the 'icon' in the game's data, or a <symbol> id in icons.svg, which
    // data-icons points to), in a span with className. Only decoration: the text next to it says what it is.
    function iconBox(className, name) {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('class', 'miner-icon');
        svg.setAttribute('aria-hidden', 'true');
        const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
        use.setAttribute('href', ICONS + '#' + name);
        svg.append(use);
        const box = element('span', className);
        box.append(svg);
        return box;
    }

    // ----- The page

    const asteroid = root.querySelector('[data-miner-asteroid]');
    const titleHeading = root.querySelector('.casino-title-row h1');
    const field = root.querySelector('[data-miner-field]');
    const oreText = root.querySelector('[data-miner-ore]');
    const rateText = root.querySelector('[data-miner-rate]');
    const clickText = root.querySelector('[data-miner-click]');
    const saveText = root.querySelector('[data-miner-save]');
    const buffList = root.querySelector('[data-miner-buffs]');
    const bot = root.querySelector('[data-miner-bot]');
    const scene = root.querySelector('[data-miner-scene]');
    const surface = root.querySelector('[data-miner-surface]');
    const upgradeList = root.querySelector('[data-miner-upgrades]');
    const upgradesEmpty = root.querySelector('[data-miner-upgrades-empty]');
    const upgradesBox = root.querySelector('[data-miner-upgrades-box]');
    const upgradesMore = root.querySelector('[data-miner-upgrades-more]');
    const buildingList = root.querySelector('[data-miner-buildings]');
    const amounts = root.querySelector('[data-miner-amounts]');
    const keySwitch = root.querySelector('[data-miner-key-switch]');
    const autoSwitch = root.querySelector('[data-miner-auto-switch]');
    const warpView = root.querySelector('[data-miner-warp-view]');
    const darkText = root.querySelector('[data-miner-dark]');
    const warpNumbers = Object.fromEntries([...root.querySelectorAll('[data-miner-warp]')].map((node) => [node.dataset.minerWarp, node]));
    const warpProgress = root.querySelector('[data-miner-warp-progress]');
    const warpButton = root.querySelector('[data-miner-warp-button]');
    const warpHint = root.querySelector('[data-miner-warp-hint]');
    const darkList = root.querySelector('[data-miner-dark-upgrades]');
    const darkOwned = root.querySelector('[data-miner-dark-owned]');
    const crunchView = root.querySelector('[data-miner-crunch-view]');
    const crunchSections = root.querySelectorAll('[data-miner-crunch-section]'); // the jump's half of the top, and the upgrades
    const crunchLocked = root.querySelector('[data-miner-crunch-locked]');
    const antiText = root.querySelector('[data-miner-anti]');
    const crunchNumbers = Object.fromEntries([...root.querySelectorAll('[data-miner-crunch]')].map((node) => [node.dataset.minerCrunch, node]));
    const crunchProgress = root.querySelector('[data-miner-crunch-progress]');
    const crunchButton = root.querySelector('[data-miner-crunch-button]');
    const crunchHint = root.querySelector('[data-miner-crunch-hint]');
    const antiList = root.querySelector('[data-miner-anti-upgrades]');
    const antiOwned = root.querySelector('[data-miner-anti-owned]');
    const crunchDialog = root.querySelector('[data-miner-crunch-dialog]');
    const crunchDialogText = root.querySelector('[data-miner-crunch-dialog-text]');
    const autoWarpSwitch = root.querySelector('[data-miner-auto-warp]');
    const autoCrunchSwitch = root.querySelector('[data-miner-auto-crunch]');
    const autoWarpTimesBox = root.querySelector('[data-miner-auto-warp-times]');
    const autoCrunchTimesBox = root.querySelector('[data-miner-auto-crunch-times]');
    const ripView = root.querySelector('[data-miner-rip-view]');
    const ripSections = root.querySelectorAll('[data-miner-rip-section]');
    const ripLocked = root.querySelector('[data-miner-rip-locked]');
    const strangeText = root.querySelector('[data-miner-strange]');
    const ripNumbers = Object.fromEntries([...root.querySelectorAll('[data-miner-rip]')].map((node) => [node.dataset.minerRip, node]));
    const ripProgress = root.querySelector('[data-miner-rip-progress]');
    const ripButton = root.querySelector('[data-miner-rip-button]');
    const ripHint = root.querySelector('[data-miner-rip-hint]');
    const ripDialog = root.querySelector('[data-miner-rip-dialog]');
    const ripDialogText = root.querySelector('[data-miner-rip-dialog-text]');
    const autoRipSwitch = root.querySelector('[data-miner-auto-rip]');
    const autoRipShareBox = root.querySelector('[data-miner-auto-rip-share]');
    const bounceView = root.querySelector('[data-miner-bounce-view]');
    const bounceSections = root.querySelectorAll('[data-miner-bounce-section]');
    const bounceLocked = root.querySelector('[data-miner-bounce-locked]');
    const bouncePointsText = root.querySelector('[data-miner-bounce-points]');
    const bounceNumbers = Object.fromEntries([...root.querySelectorAll('[data-miner-bounce]')].map((node) => [node.dataset.minerBounce, node]));
    const bounceProgress = root.querySelector('[data-miner-bounce-progress]');
    const bounceButton = root.querySelector('[data-miner-bounce-button]');
    const autoBounceSwitch = root.querySelector('[data-miner-auto-bounce]');
    const bounceHint = root.querySelector('[data-miner-bounce-hint]');
    const bounceOwned = root.querySelector('[data-miner-bounce-owned]');
    const bounceTreeList = root.querySelector('[data-miner-bounce-tree]');
    const bounceDialog = root.querySelector('[data-miner-bounce-dialog]');
    const bounceDialogText = root.querySelector('[data-miner-bounce-dialog-text]');
    const skillsOwned = root.querySelector('[data-miner-skills-owned]');
    const tree = root.querySelector('[data-miner-tree]');
    const skillInfo = Object.fromEntries(['icon', 'name', 'branch', 'text', 'needs', 'cost', 'learn']
        .map((part) => [part, root.querySelector('[data-miner-skill-' + part + ']')]));
    const achievementList = root.querySelector('[data-miner-achievements]');
    const achievementCounts = root.querySelectorAll('[data-miner-achievement-count]'); // on the button and in the popup
    const statList = root.querySelector('[data-miner-stats]');
    const statsPopup = root.querySelector('[data-miner-popup="stats"]');
    const views = Object.fromEntries([...root.querySelectorAll('[data-miner-view]')].map((node) => [node.dataset.minerView, node]));
    const menu = root.querySelector('[data-miner-menu]');
    const menuCounts = Object.fromEntries([...root.querySelectorAll('[data-miner-menu-count]')].map((node) => [node.dataset.minerMenuCount, node]));
    const menuNews = Object.fromEntries([...root.querySelectorAll('[data-miner-menu-news]')].map((node) => [node.dataset.minerMenuNews, node]));
    const cometButton = root.querySelector('[data-miner-comet]');
    const toasts = root.querySelector('[data-miner-toasts]');
    const ticker = root.querySelector('[data-miner-ticker-text]');
    const warpDialog = root.querySelector('[data-miner-warp-dialog]');
    const warpDialogText = root.querySelector('[data-miner-warp-dialog-text]');
    const otherTabDialog = root.querySelector('[data-miner-other-tab]');
    const keysDialog = root.querySelector('[data-miner-keys-dialog]');
    const soundButton = root.querySelector('[data-miner-sound]');
    // The Milky Way's view (renderMilkyWay()) and its unlock card in the Dark Matter view
    const milkyView = root.querySelector('[data-miner-milky-view]');
    const milkySections = root.querySelectorAll('[data-miner-milky-section]');
    const milkyLocked = root.querySelector('[data-miner-milky-locked]');
    const milkyAnomalyNote = root.querySelector('[data-miner-milky-anomaly]');
    const knowledgeText = root.querySelector('[data-miner-knowledge]');
    const milkyNumbers = Object.fromEntries([...root.querySelectorAll('[data-miner-milky]')].map((node) => [node.dataset.minerMilky, node]));
    const earthButton = root.querySelector('[data-miner-dig="earth"]'); // the scene's dig button (the whole scene, inside)
    const mwScene = root.querySelector('[data-mw-scene]'); // the rest of the scene is looked up in "The Milky Way scene"
    const drillList = root.querySelector('[data-miner-drills]');
    const drillTreePopup = root.querySelector('[data-miner-popup="tree"]');
    const drillTreeTitle = root.querySelector('[data-miner-tree-title]');
    const drillTreeSub = root.querySelector('[data-miner-tree-sub]');
    const drillTreeCanvas = root.querySelector('[data-miner-tree-canvas]');
    const drillTreeLines = root.querySelector('[data-miner-tree-lines]');
    const drillTreeInfo = root.querySelector('[data-miner-tree-info]');
    const layerPerkList = root.querySelector('[data-miner-layer-perks]');
    const atomPicture = root.querySelector('[data-miner-atom]');
    const electronInfo = Object.fromEntries([...root.querySelectorAll('[data-miner-electron]')].map((node) => [node.dataset.minerElectron, node]));
    const electronLearn = root.querySelector('[data-miner-electron-learn]');
    const electronExcite = root.querySelector('[data-miner-electron-excite]');
    const milkyUnlock = root.querySelector('[data-miner-milky-unlock]');
    const milkyBuy = root.querySelector('[data-miner-milky-buy]');
    const reduceMotion =hbHubEffects.reducedMotion; // the computer's prefers-reduced-motion, or the settings' Effects choice (effects.js)

    // Whether to keep things still: the player asked for less motion (on the computer, or with the settings' Effects),
    // or Effects is on Auto and the page couldn't keep up (effects.js, so it can turn true while the game is open)
    function isMotionReduced() {
        return reduceMotion.matches;
    }

    // The asteroid changes as more is mined in a run, at this much ore mined this run: plain grey rock, iron, gold,
    // crystal, glowing alien core, molten, amethyst, neutron star, black hole core, nebula heart
    const STAGES = [0, 1e5, 1e8, 1e11, 1e14, 1e17, 1e20, 1e23, 1e26, 1e29];
    // The buildings in the picture of the asteroid, so it fills up as the company grows: one more of a building shows for
    // each number in 'at' that's owned. The ones in SURFACE stand on the asteroid (data-miner-surface, inside it), the rest
    // are around it (data-miner-scene). parts are its pieces, each a span with the class miner-sprite-<part> and one of
    // the drawn icons (see iconBox(); the same as in the store, or a scene* piece of one) or nothing (drawn in CSS: the
    // laser beam, the rocks the Moon Excavator dumps, the Black Hole Siphon's pull and the ore going up it, the embers
    // out of the Star Forge's chimney, the nebula, the Dyson Swarm, the multiverse rift with its flash and the ore
    // that falls out of it, which fill the space around the asteroid, the Loom of Time's
    // thread, the Big Bang Reactor's bang and the Infinity Mine's tunnel). Where the nth
    // one goes and how it moves is in spaceOreMiner.css (.miner-sprite.is-<building>.is-<n>; the Ore Freighters' ways are
    // picked by flyFreighter()). The Dyson Swarm's ring is
    // two from the start: the half behind the asteroid and the half in front of it. The five after the Multiverse Drill
    // are out at the edges of the picture, away from the asteroid.
    const SCENE = {
        pickaxe: { at: [1, 5, 10, 25, 50, 100, 200], parts: { tool: 'pickaxe', body: 'sceneMiner' } },
        drone: { at: [1, 5, 15, 40, 100], parts: { body: 'drone' } },
        laser: { at: [1, 25, 100], parts: { beam: '', body: 'laserDrill' } },
        rig: { at: [1, 50], parts: { body: 'sceneRig' } },
        base: { at: [1], parts: { body: 'sceneBase' } },
        freighter: { at: [1, 10, 50], parts: { body: 'freighter' } },
        station: { at: [1], parts: { body: 'station' } },
        excavator: { at: [1], parts: { body: 'sceneMoon', arm: 'sceneExcavatorArm', rocks: '' } },
        cracker: { at: [1], parts: { body: 'sceneCrackerCore', left: 'sceneCrackerLeft', right: 'sceneCrackerRight', wedge: 'sceneCrackerWedge', sparks: 'sceneCrackerSparks' } },
        siphon: { at: [1], parts: { pull: '', body: 'sceneBlackHole', nozzle: 'sceneSiphon', ore: '' } },
        forge: { at: [1], parts: { rock: 'sceneForgeRock', body: 'sceneForgeFurnace', star: 'sceneForgeSun', grate: 'sceneForgeGrate', bar: 'sceneForgeBar', embers: '' } },
        nebula: { at: [1], parts: { body: '' } },
        dyson: { at: [1, 1], parts: { body: '' } },
        wormhole: { at: [1], parts: { body: 'wormhole' } },
        multiverse: { at: [1], parts: { glow: '', flash: '', edge: '', body: '', ours: 'sceneMultiverseDrill', theirs: 'sceneMultiverseDrillMirror', spill: '' } },
        timeQuarry: { at: [1], parts: { body: 'sceneQuarryRock', rift: 'sceneQuarryRift', gold: 'sceneQuarryOreGold', crystal: 'sceneQuarryOreCrystal', gem: 'sceneQuarryOreGem' } },
        stringLoom: { at: [1], parts: { body: 'sceneLoomFrame', strings: 'sceneLoomStrings', bent: 'sceneLoomStringsBent', thread: '', shuttle: 'sceneLoomShuttle' } },
        bigBangReactor: { at: [1], parts: { body: 'sceneReactorBody', core: 'sceneReactorCore', ring: 'sceneReactorRing', ring2: 'sceneReactorRingPink', blast: '' } },
        realityPrinter: { at: [1], parts: { sheet: 'sceneRealitySheet', body: 'scenePrinter', head: 'sceneRealityHead', planet: 'sceneRealityPlanet' } },
        infinityMine: { at: [1], parts: { tunnel: '', body: 'sceneInfinityFrame', sign: 'sceneInfinitySign', cart: 'sceneInfinityCart' } },
    };
    const SURFACE = ['pickaxe', 'rig', 'base'];
    // (how long it lasts, the ore a lucky one gave, its multiplier with Antimatter Comets)
    const COMET_TEXT = {
        frenzy: (ms, ore, times) => 'Supernova! Everything mines ' + format(times) + ' times as fast for ' + Math.round(ms / 1000) + ' seconds.',
        lucky: (ms, ore) => 'Lucky! The comet was full of ore: +' + format(ore) + '.',
        storm: (ms, ore, times) => 'Click Storm! Clicks mine ' + format(times) + ' times as much for ' + Math.round(ms / 1000) + ' seconds.',
        diamond: (ms, ore, times) => 'DIAMOND RUSH! ' + format(times) + ' times the production for ' + Math.round(ms / 1000) + ' seconds!',
    };
    const BUFF_TEXT = { frenzy: 'Supernova: production', storm: 'Click Storm: clicks', diamond: 'Diamond Rush: production' };

    // The whole save, as the server last sent it with what's been done since, and the game being played: the same, or
    // the Anomaly's game while the player is in one (gameOf()). Nearly everything shows and buys in state; the Engine,
    // the achievements and the stats are the player's own game's, so they use saveState.
    let saveState = null;
    let state = null;
    let isPlaying = false;
    let pending = []; // done since the last save was sent: what hbHubMinerApply() takes, plus at
    const pendingInDiamonds = new WeakMap(); // a pending dig => whether it started in diamond country (see act())
    let isSending = false;
    let lastServerTick = 0; // the time of the save the server last made
    let clockOffset = 0; // the server's clock minus this computer's
    let lastSentAt = 0;
    let lastSavedAt = 0;
    let saveFailed = false;
    let saveFailures = 0; // in a row, for how long the next save waits (pauseSaves())
    let saveRetryAt = 0; // no save before this (performance.now()), after one that failed
    let needsReload = false; // the last save was turned away by the hosting's bot protection (see save())
    let buyAmount = 1;
    let clickTokens = CONFIG.clicksPerSecond; // clicks that would still count right now (the server's limit)
    let clickTokensAt = performance.now();
    let wasAuto = false; // the last click looked like an auto-clicker's (told once, until the clicks are back to normal)
    let press = null; // the pointer pressing the asteroid right now: {id, at (its event's timeStamp)}
    let lastHold = null; // how long the last press on the asteroid lasted, in ms (null when it wasn't let go on it)
    let recentClicks = []; // the last AUTO_CLICKS clicks in a row, for looksAuto(): {at, hold, x, y}
    let announced = new Set(); // achievements already shown
    let storeKey = '';
    let darkKey = '';
    let antiKey = '';
    let treeKey = '';
    let pickedSkill = null; // the skill shown over the tree next to it, null while none is
    let shownComet = -1; // the comet number on screen
    let shownCometAt = 0; // when it was drawn, in performance.now() time (Comet Catcher waits a moment after)
    let saveSoonTimer = 0;
    const sprites = Object.fromEntries(Object.keys(SCENE).map((id) => [id, []])); // the ones in the picture, per building
    let stageTimer = 0; // takes is-changing off the asteroid once it's faded into its new stage (renderStage())

    // The Long-Range Hot Keys switch, kept in this browser like the sound. It only does anything with the upgrade.
    const LATE_KEYS_KEY = 'hbHubMinerLateKeys';
    let lateKeys = false;
    try {
        lateKeys = localStorage.getItem(LATE_KEYS_KEY) === 'on';
    } catch {
        // no storage (a private window): it starts off
    }

    // The Auto Buy switch, kept the same way. It only does anything with the upgrade (see autoBuy()).
    const AUTO_BUY_KEY = 'hbHubMinerAutoBuy';
    let isAutoBuying = false;
    try {
        isAutoBuying = localStorage.getItem(AUTO_BUY_KEY) === 'on';
    } catch {
        // no storage: it starts off
    }

    // The Autopilot and Auto Crunch switches, kept the same way. They only do anything with their skills (see
    // autoPrestige()).
    const AUTO_WARP_KEY = 'hbHubMinerAutoWarp';
    const AUTO_CRUNCH_KEY = 'hbHubMinerAutoCrunch';
    let isAutoWarping = false;
    let isAutoCrunching = false;
    try {
        isAutoWarping = localStorage.getItem(AUTO_WARP_KEY) === 'on';
        isAutoCrunching = localStorage.getItem(AUTO_CRUNCH_KEY) === 'on';
    } catch {
        // no storage: they start off
    }

    // How many times as much Dark Matter (or Antimatter) a jump (or crunch) has to give before they make it: the box
    // next to each switch, 4 until it's changed, at least 2 (lower and they'd go off over and over).
    const AUTO_PRESTIGE_TIMES = 4;
    const AUTO_PRESTIGE_MIN_TIMES = 2;
    const AUTO_WARP_TIMES_KEY = 'hbHubMinerAutoWarpTimes';
    const AUTO_CRUNCH_TIMES_KEY = 'hbHubMinerAutoCrunchTimes';
    const readTimes = (text) => {
        const times = Number(text);
        return text !== null && text !== '' && Number.isFinite(times) && times >= AUTO_PRESTIGE_MIN_TIMES ? times : null;
    };
    let autoWarpTimes = AUTO_PRESTIGE_TIMES;
    let autoCrunchTimes = AUTO_PRESTIGE_TIMES;
    try {
        autoWarpTimes = readTimes(localStorage.getItem(AUTO_WARP_TIMES_KEY)) ?? AUTO_PRESTIGE_TIMES;
        autoCrunchTimes = readTimes(localStorage.getItem(AUTO_CRUNCH_TIMES_KEY)) ?? AUTO_PRESTIGE_TIMES;
    } catch {
        // no storage: 4 each
    }

    // The Auto Rip switch (a Bounce milestone), kept the same way, and its box: the share of the Strange Matter earned a
    // rip has to add before it makes it, in percent, 10 until it's changed, at least 1
    const AUTO_RIP_KEY = 'hbHubMinerAutoRip';
    const AUTO_RIP_SHARE_KEY = 'hbHubMinerAutoRipShare';
    const AUTO_RIP_SHARE = 10;
    const readShare = (text) => {
        const share = Number(text);
        return text !== null && text !== '' && Number.isFinite(share) && share >= 1 ? share : null;
    };
    let isAutoRipping = false;
    let autoRipShare = AUTO_RIP_SHARE;
    try {
        isAutoRipping = localStorage.getItem(AUTO_RIP_KEY) === 'on';
        autoRipShare = readShare(localStorage.getItem(AUTO_RIP_SHARE_KEY)) ?? AUTO_RIP_SHARE;
    } catch {
        // no storage: off, at 10%
    }

    // The Auto Bounce switch (the Bounce milestone at 10), kept the same way: 'on' or 'off', off to start with
    const AUTO_BOUNCE_KEY = 'hbHubMinerAutoBounce';
    let isAutoBouncing = false;
    try {
        isAutoBouncing = localStorage.getItem(AUTO_BOUNCE_KEY) === 'on';
    } catch {
        // no storage: off
    }

    // Whether the popup about the hot keys has been shown in this browser (see showKeysHelp())
    const KEYS_HELP_KEY = 'hbHubMinerKeysHelp';

    // The Settings popup's switches: skip the box that asks "are you sure?" before a Warp Jump, Big Crunch or Big Rip
    // (the button, or W, X and R, then does it at once). Each 'on' or 'off' in this browser, off to start with.
    const SKIP_CONFIRM_KEYS = { warp: 'hbHubMinerSkipWarpConfirm', crunch: 'hbHubMinerSkipCrunchConfirm', rip: 'hbHubMinerSkipRipConfirm' };
    const skipConfirm = { warp: false, crunch: false, rip: false };
    try {
        for (const [name, key] of Object.entries(SKIP_CONFIRM_KEYS)) skipConfirm[name] = localStorage.getItem(key) === 'on';
    } catch {
        // no storage: the boxes always show
    }
    for (const checkbox of root.querySelectorAll('[data-miner-skip]')) {
        const name = checkbox.dataset.minerSkip;
        checkbox.checked = skipConfirm[name];
        checkbox.addEventListener('change', () => {
            skipConfirm[name] = checkbox.checked;
            note('Skip the ' + name + ' box ' + (checkbox.checked ? 'on' : 'off'));
            try {
                localStorage.setItem(SKIP_CONFIRM_KEYS[name], checkbox.checked ? 'on' : 'off');
            } catch {
                // only kept until the page is closed
            }
        });
    }

    // The Settings popup's number setting (see notation): everything is drawn again with the new one
    for (const radio of root.querySelectorAll('[data-miner-notation]')) {
        radio.checked = radio.value === notation;
        radio.addEventListener('change', () => {
            if (!radio.checked) return;
            notation = radio.value === 'scientific' ? 'scientific' : 'names';
            note('Numbers: ' + notation);
            try {
                localStorage.setItem(NOTATION_KEY, notation);
            } catch {
                // only kept until the page is closed
            }
            if (!state) return;
            storeKey = darkKey = antiKey = treeKey = skinsKey = milkyKey = shopKey = '';
            engineListsKey = shiftsKey = rocketKey = stagesKey = anomaliesKey = anomalyBannerKey = '';
            renderAll(false);
        });
    }

    const serverNow = () => Date.now() + clockOffset;

    // Runs the game up to now, but no further than the server will count as playing since its last save (after time
    // away it's the server that works out what was mined, at the offline rate, so the next save is made right away)
    function catchUp() {
        const now = serverNow();
        const limit = lastServerTick + CONFIG.onlineMs;
        const given = IS_GUEST ? null : [];
        const was = anomalyNow();
        advanceGame(saveState, Math.min(now, limit), Infinity, given);
        followGame(was);
        announceGiven(given);
        if (now > limit && Date.now() - lastSentAt > 3000) save();
    }

    // Does something now and keeps it for the next save. Returns what apply() returns.
    function act(action) {
        if (!isPlaying) return false;
        catchUp();
        const at = Math.round(state.tick);
        const given = IS_GUEST ? null : [];
        const was = anomalyNow();
        // Whether a dig starts in diamond country (digShards()), for the merging below
        const inDiamonds = action.type === 'dig' && saveState.milkyWay?.planets[action.planet] !== undefined
            && digDepth(saveState, action.planet) >= CONFIG.digShardFrom && digDepth(saveState, action.planet) < CONFIG.digShardTo;
        const result = apply(saveState, action, given);
        followGame(was, action.type === 'anomalyQuit' ? 'quit' : action.type === 'anomalySave' ? 'saved' : null);
        announceGiven(given);
        if (!result) return false;
        if (!['click', 'buy', 'upgrade', 'dig'].includes(action.type)) note('Did ' + action.type + (action.id ? ' ' + action.id : '')); // not the ones Auto Buy does all the time, or clicks

        // Clicks in the same second go as one (unless one looks like an auto-clicker's and the other doesn't), on the
        // asteroid and on each planet. Not digs across the end of a drill ability (Elbow Grease, Meltdown...): the
        // server replays the merged clicks at the first one's time, so they'd all get the ability.
        const last = pending[pending.length - 1];
        const abilityEnded = (from, to) => Object.entries(saveState.milkyWay?.abilities ?? {})
            .some(([id, startedAt]) => ABILITIES[id] !== undefined && startedAt + ABILITIES[id].ms > from && startedAt + ABILITIES[id].ms <= to);
        // Nor across the edge of diamond country, where the server would roll all of them for Star Shards or none.
        if ((action.type === 'click' || action.type === 'dig') && last?.type === action.type && last.planet === action.planet
            && at - last.at < 1000 && last.auto === action.auto
            && !(action.type === 'dig' && (abilityEnded(last.at, at) || pendingInDiamonds.get(last) !== inDiamonds))) {
            last.count += action.count;
        } else {
            const item = { ...action, at };
            pending.push(item);
            if (action.type === 'dig') pendingInDiamonds.set(item, inDiamonds);
        }
        if (pending.length >= CONFIG.maxActions / 2) save();
        return result;
    }

    // ----- Saving

    // Only shows while loading or when something's wrong; a save that worked says nothing
    function setSaveText(text, isError = false) {
        saveText.textContent = text;
        saveText.hidden = text === '';
        saveText.classList.toggle('is-error', isError);
    }

    // Carries on from the save the server sent, with what was done since it was sent done again on top
    function adopt(saved, isFirst) {
        saveState = saved;
        for (const game of [saveState, saveState.anomaly?.state].filter(Boolean)) {
            if (!game.buffs || Array.isArray(game.buffs)) game.buffs = {};
            if (!game.anomalies || Array.isArray(game.anomalies)) game.anomalies = {};
        }
        lastServerTick = gameOf(saveState).tick;
        for (const action of pending) {
            // Given again, to count the same as the server will: but they were already shown when they were done
            const given = IS_GUEST ? null : [];
            advanceGame(saveState, Math.max(gameOf(saveState).tick, action.at), Infinity, given);
            apply(saveState, action, given);
            checkAchievements(saveState);
        }
        state = gameOf(saveState);
        if (isFirst) announced = new Set(saveState.achievements);
        storeKey = '';
        darkKey = '';
        antiKey = '';
        treeKey = '';
        milkyKey = '';
    }

    const KEEPALIVE_BYTES = 60000; // a bit under the 64 KB browsers allow a keepalive request

    // A guest's game as this browser keeps it ({tab, token}), or null
    function guestSave() {
        try {
            const saved = JSON.parse(localStorage.getItem(GUEST_KEY));
            return typeof saved?.token === 'string' ? saved : null;
        } catch {
            return null; // no storage, or something broken in it
        }
    }

    function keepGuestSave(token) {
        try {
            localStorage.setItem(GUEST_KEY, JSON.stringify({ tab: TAB, token }));
        } catch {
            // no storage, or it's full: the game only lasts as long as the page
        }
    }

    function forgetGuestSave() {
        try {
            localStorage.removeItem(GUEST_KEY);
        } catch {
            // no storage
        }
    }

    // After a save that failed, none is sent for SAVE_RETRY_MS, then twice as long for every one after it that fails too,
    // up to SAVE_RETRY_MAX_MS. Up to a quarter is added at random, so everyone playing doesn't come back at the same
    // moment when the server does. Returns the wait in ms.
    // It's save() that waits, whatever asked for it: with half of CONFIG.maxActions waiting, every action asks for one
    // (act()), and on 16 Dec 2026 a few tabs sent 8 to 14 a second after the server went down for half a minute, which
    // got the whole school turned away by the hosting (429) for ten minutes.
    const SAVE_RETRY_MS = 10000;
    const SAVE_RETRY_MAX_MS = 120000;

    function pauseSaves() {
        const wait = Math.min(SAVE_RETRY_MS * 2 ** saveFailures, SAVE_RETRY_MAX_MS) * (1 + Math.random() / 4);
        saveFailures++;
        saveRetryAt = performance.now() + wait;
        return wait;
    }

    // closing: the page is going away, so this is its last chance and it doesn't wait (pauseSaves()). A claim is only
    // tried again once the wait is over.
    async function save({ claim = false, keepalive = false, closing = false } = {}) {
        if (isSending || (!isPlaying && !claim)) return;
        if (!claim && !closing && performance.now() < saveRetryAt) return;
        // A guest's game opened in another tab since: like the members' 409 "otherTab", but found here, as the
        // browser is the only place that knows
        if (IS_GUEST && !claim && guestSave()?.tab !== TAB) {
            note('Another tab took the game over');
            stop();
            otherTabDialog.showModal();
            return;
        }
        const was = step('save');
        isSending = true;
        clearTimeout(saveSoonTimer);
        // No more than the server replays in one save (it drops the rest): what's over goes with the next one. A lot can
        // pile up while a save is on its way (1600 Warp Jumps in crash report #32)
        // The recovered actions count towards that too, and more of them than that go in parts, one claim each, the
        // page's own actions only with the last (moreRecovered in hbHubMinerReplay()): 1637 of 3637 used to be thrown
        // away (crash report #40)
        const recovering = claim ? recovered.slice(0, CONFIG.maxActions) : [];
        const moreRecovered = recovered.length > recovering.length && claim;
        const room = moreRecovered ? 0 : CONFIG.maxActions - recovering.length;
        const batch = pending.slice(0, room);
        pending = pending.slice(room);
        inflight = batch;
        const sentAt = Date.now();
        lastSentAt = sentAt;
        const body = new URLSearchParams({ action: 'sync', tab: TAB, actions: JSON.stringify(batch) });
        if (claim) body.set('claim', '1');
        if (root.dataset.view === 'starbound') body.set('engine', '1'); // its top contributors and latest parts
        if (recovering.length > 0) body.set('recovered', JSON.stringify(recovering));
        if (moreRecovered) body.set('more', '1');
        const guestToken = guestSave()?.token ?? '';
        if (IS_GUEST) body.set('token', guestToken);
        else if (claim && guestToken !== '') body.set('guest', guestToken); // brought over to the account, see the top
        // A keepalive request can't be bigger than 64 KB (the browser fails it at once), so a big batch goes as a normal
        // one, which still gets there as long as the page isn't closed
        if (body.toString().length > KEEPALIVE_BYTES) keepalive = false;
        writeRun(); // so a crash while it's on its way still has the batch
        note((claim ? 'Loading the save' : 'Saving') + ': ' + batch.length + ' actions'
            + (recovering.length > 0 ? ', ' + recovering.length + ' recovered' + (moreRecovered ? ' (more to come)' : '') : '')
            + (keepalive ? ' (hidden or closing)' : ''));
        step(was);

        let turnedAway = false;
        try {
            const response = await fetch(SAVE_URL, {
                method: 'POST', headers: { Accept: 'application/json' }, body, keepalive,
            });
            step('save: answer');
            const data = await response.json().catch(() => ({}));
            step('save: answer');
            if (response.status === 409 && data.error === 'otherTab') {
                note('Another tab took the game over');
                stop();
                otherTabDialog.showModal();
                return;
            }
            if (response.status === 403) { // blocked, or the games were closed: the page says which
                location.reload();
                return;
            }
            // A 429 that isn't save.php's own (tooFast) is the hosting's bot protection: a page with a check of the
            // browser, which only opening a page gets through, never a fetch(). So the player is asked to reload
            // (what isn't saved is recovered by the next page, see readRuns()).
            turnedAway = response.status === 429 && data.error !== 'tooFast';
            if (!response.ok || !data.state) throw new Error(data.error || 'HTTP ' + response.status);

            clockOffset = Math.round(data.now - (sentAt + Date.now()) / 2);
            if (IS_GUEST && typeof data.token === 'string') keepGuestSave(data.token);
            if (data.guest) {
                forgetGuestSave();
                toast('orePile', data.guest === 'imported'
                    ? 'Your guest game is on your account now. Welcome to HB Hub!'
                    : 'You already had a game on this account, so you\'re carrying on with that one. The guest game was left behind.',
                'is-welcome', 9000);
            }
            step('save: adopt');
            adopt(data.state, claim);
            if (data.engine) adoptEngine(data.engine);
            lastSavedAt = Date.now();
            saveFailed = false;
            saveFailures = 0;
            saveRetryAt = 0;
            note('Saved in ' + (lastSavedAt - sentAt) + ' ms');
            if (moreRecovered) { // the next part, once this one's finished (isSending)
                recoveredCount += data.recovered ?? 0;
                recovered = recovered.slice(recovering.length);
                setTimeout(() => save({ claim: true }), 0);
            } else if (claim) {
                step('save: start');
                finishRecovery(recoveredCount + (data.recovered ?? 0));
                start();
            }
            if (data.offline && data.offline.ms > CONFIG.onlineMs) {
                toast('orePile', 'Welcome back! While you were away for ' + formatDuration(data.offline.ms) + ', your machines mined '
                    + format(data.offline.ore) + ' ore.', 'is-welcome', 9000);
            }
        } catch (error) {
            pending = batch.concat(pending); // they go with the next save
            saveFailed = true;
            needsReload = turnedAway;
            const wait = pauseSaves();
            note('Save failed: ' + (error?.message ?? error) + ', next try in ' + Math.round(wait / 1000) + ' s');
            if (claim) {
                setSaveText(needsReload ? 'Couldn\'t load your save. Reload the page to carry on.'
                    : 'Couldn\'t load your save. Trying again…', true);
                setTimeout(() => save({ claim: true }), wait);
            }
        } finally {
            isSending = false;
            inflight = [];
            writeRun();
            renderSave();
            step(null);
        }
        // More was done while it was on its way. Not after a save that failed: it would be sent again straight away and
        // fail again, over and over, and a request the browser turns down at once (see KEEPALIVE_BYTES) never even lets
        // the page breathe in between, which froze the whole tab. It goes with the next save instead (when the page is
        // shown again, or closed).
        if (document.hidden && pending.length > 0 && !saveFailed) save({ keepalive: true });
    }

    // Soon, for things worth keeping straight away (Warp Jumps, Dark Matter), without a save for every click
    function saveSoon() {
        clearTimeout(saveSoonTimer);
        saveSoonTimer = setTimeout(save, 500);
    }

    function renderSave() {
        if (!isPlaying) return;
        if (saveFailed) {
            setSaveText(needsReload ? 'Couldn\'t save. Reload the page to carry on.'
                : 'Couldn\'t save, trying again soon. Don\'t close the tab yet.', true);
        } else if (lastSavedAt > 0) {
            setSaveText('');
        }
    }

    // Settles once the save has loaded and the game has started (start()), for what has to wait for that (the reload
    // after a crash report, see answerCrashes())
    let markStarted = () => {};
    const started = new Promise((resolve) => { markStarted = resolve; });

    function start() {
        if (isPlaying) return;
        isPlaying = true;
        markStarted();
        root.classList.remove('is-loading');
        asteroid.disabled = false;
        renderAll();
        requestAnimationFrame(frame);
    }

    // The game was opened somewhere else: what wasn't saved here never will be (that page has the game now)
    function stop() {
        isPlaying = false;
        pending = [];
        inflight = []; // turned away too
        isClosed = true;
        writeRun();
        asteroid.disabled = true;
        cometButton.hidden = true;
        setSaveText('Stopped: playing somewhere else.', true);
    }

    // ----- The game's timers. The browser handles clicks and drawing before timers, so with an auto-clicker going and
    // the page slow to draw, setInterval could go seconds without a turn even with every click handled in time: the
    // store, Auto Buy, saving and the watchdog's beat all stopped while the clicks and frames went on, which the
    // watchdog took for a freeze (crash reports #4 and #6). So each timer made with every() is also run by the frame
    // loop (runLateTimers()) once it's TIMER_LATE_MS late.
    const TIMER_LATE_MS = 500;
    const timers = []; // {ms, run, at (performance.now() of its last run)}

    function every(ms, run) {
        const timer = { ms, run, at: performance.now() };
        timers.push(timer);
        setInterval(() => {
            timer.at = performance.now();
            run();
        }, ms);
    }

    function runLateTimers() {
        const now = performance.now();
        for (const timer of timers) {
            if (now - timer.at < timer.ms + TIMER_LATE_MS) continue;
            timer.at = now;
            timer.run();
        }
    }

    // Saves every so often while the page is visible, and when it's hidden or closed. After one that failed, as soon as
    // save() lets it (pauseSaves())
    every(1000, () => {
        step('save timer');
        if (isPlaying && !document.hidden && (saveFailed || Date.now() - lastSentAt >= CONFIG.saveSeconds * 1000)) save();
        renderSave();
        step(null);
    });
    document.addEventListener('visibilitychange', () => {
        note(document.hidden ? 'Hidden' : 'Shown');
        beat(); // straight away, so the watchdog stops (or starts) watching now, not a second later
        if (!isPlaying) return;
        save({ keepalive: document.hidden });
    });
    window.addEventListener('pagehide', () => {
        if (isPlaying && pending.length > 0) save({ keepalive: true, closing: true });
        isClosed = true;
        note('Closed');
        writeRun();
    });
    window.addEventListener('pageshow', (event) => {
        if (!event.persisted) return; // back from the browser's back/forward cache: open again
        isClosed = false;
        note('Opened again (back/forward)');
        writeRun();
    });

    // ----- Drawing

    // The ore you have. From a million up the number's word starts a new line ("293.962\nquattuordecillion", shown
    // by white-space: pre-line in the CSS), so "ore" doesn't jump between lines as the digits change width
    function showOre() {
        oreText.textContent = format(state.ore, { long: true }).replace(' ', '\n');
    }

    let lastFrameAt = 0;
    let frameGap = 0; // ms between the last two frames, for mine(): how slow the page is to draw right now
    let isMilkyDug = false; // Earth was clicked since the last frame, so the Milky Way's view is drawn again in it

    function frame(at) {
        if (!isPlaying) return;
        step('frame');
        framesSinceBeat++; // for the frame rate in crash reports (see beat())
        if (lastFrameAt > 0) frameGap = at - lastFrameAt;
        lastFrameAt = at;
        if (!document.hidden) {
            catchUp();
            showOre();
            rateText.textContent = format(rate(state, state.tick), { decimals: true });
            if (isMilkyDug) {
                isMilkyDug = false;
                announceLandmarks();
                announceKnowledge();
                renderMilkyWay();
            }
            drawRock3d(at); // the 3D asteroid, while the Effects choice has it (see "The 3D asteroid")
            drawSwatches(at);
        }
        requestAnimationFrame(frame);
        step(null);
        runLateTimers();
        // What the browser does next is draw the page, which no other step times. See drawingDone.
        step('drawing');
        drawingDone.port2.postMessage(0);
    }

    // The slower parts, a few times a second. Each part tells the watchdog what it's doing, so a freeze in one of them
    // says which.
    every(200, () => {
        if (!isPlaying || document.hidden) return;
        forgetFieldBox(); // the page may have moved it (see fieldBox())
        step('tick: achievements');
        checkAchievements(saveState);
        renderAchievementsUnlocked();
        step('tick: Autopilot and Auto Crunch');
        autoPrestige();
        step('tick: store');
        renderStore();
        step('tick: comets');
        renderBuffs();
        renderComet();
        autoCatchComet();
        step('tick: Star Shards');
        renderShard();
        renderShardCount();
        step('tick: Warp Jump');
        renderWarp();
        step('tick: Big Crunch');
        renderCrunch();
        step('tick: Big Rip and skill tree');
        renderRip();
        step('tick: Big Bounce');
        renderBounce();
        if (root.dataset.view === 'starbound') {
            step('tick: Engine');
            renderEngine();
        }
        step('tick: Anomalies');
        renderAnomalyBanner();
        if (root.dataset.view === 'anomalies') renderAnomalies();
        if (root.dataset.view === 'skins') {
            step('tick: Skins');
            renderSkins(); // a skin can come from an Anomaly finished or a stage done
        }
        step('tick: Milky Way');
        renderMilkyWay(); // only the unlock card's button while its view isn't open
        announceLandmarks(); // the drills reach new layers by themselves
        announceKnowledge(); // and Human Knowledge new levels
        step('tick: menu');
        renderMenu();
        step(null);
    });
    // Auto Buy on its own, quicker timer (10 times a second, twice the tick above), so it keeps up with fast production
    every(100, () => {
        if (!isPlaying || document.hidden) return;
        step('tick: Auto Buy');
        autoBuy();
        step(null);
    });
    every(1000, () => {
        if (!isPlaying || document.hidden || !statsPopup.open) return;
        step('stats');
        renderStats();
        step(null);
    });
    every(1000, () => {
        if (!isPlaying || document.hidden || shopView.hidden) return;
        step('shop');
        renderShop();
        step(null);
    });

    // withNews: a new line in the news ticker too (not for what Autopilot and Auto Crunch do every few seconds)
    function renderAll(withNews = true) {
        catchUp();
        renderStore();
        renderBuffs();
        renderComet();
        renderShard();
        renderShardCount();
        if (!shopView.hidden) renderShop();
        if (!skinsView.hidden) renderSkins();
        renderWarp();
        renderCrunch();
        renderRip();
        renderBounce();
        renderEngine();
        renderAnomalyBanner();
        renderAnomalies();
        renderMilkyWay();
        announceLandmarks();
        renderMenu();
        renderAchievements();
        renderStats();
        if (withNews) renderTicker();
    }

    // The Dark Matter, Antimatter and Strange Matter in the menu, and a dot on a view with something to do there: a
    // jump, crunch or rip that would give something, an upgrade or skill that can be bought, or the day's parts from
    // ore that can still be given to the Engine
    function renderMenu() {
        const donated = saveState.engineDay === today() ? saveState.donatedToday : 0;
        menuNews.starbound.hidden = !canGiveNow() || donated >= orePartsMax(saveState)
            || !canAfford(saveState, oreDonationCost({ donatedToday: donated }, 1));
        menuCounts.darkMatter.textContent = state.warps > 0 ? format(state.dark) : '';
        menuCounts.antimatter.textContent = state.crunches > 0 ? format(state.antimatter) : '';
        menuCounts.strangeMatter.textContent = saveState.rips > 0 ? format(saveState.strange) : '';
        menuCounts.bigBounce.textContent = (saveState.bounces ?? 0) > 0 ? format(saveState.bounces) : '';
        menuNews.bigBounce.hidden = saveState.anomaly !== null || bounceGain(saveState) < 1;
        const canUnlockMilkyWay = !saveState.milkyWay && saveState.anomaly === null && saveState.dark >= CONFIG.milkyWayCost;
        menuNews.darkMatter.hidden = warpGain(state) < 1 && !canUnlockMilkyWay
            && !Object.entries(DARK_UPGRADES).some(([id, upgrade]) => !mod(state, 'echoSilence') && !hasDark(state, id) && state.dark >= upgrade.cost);
        // The Milky Way: an electron to learn or excite (not the drills, which are like the buildings)
        const milkyWay = saveState.milkyWay ?? null;
        menuNews.milkyWay.hidden = milkyWay === null || saveState.anomaly !== null || !Object.entries(ELECTRONS).some(([id, electron]) => {
            const level = milkyWay.electrons[id];
            if (milkyWay.planets[electron.planet] === undefined) return false;
            if (level === undefined) return canPay(saveState, electron.cost);
            return electron.excite && level < exciteMax(saveState) && canPay(saveState, { [electron.planet]: exciteCost(id, level) });
        });
        menuNews.antimatter.hidden = crunchGain(state) < 1
            && !Object.entries(ANTI_UPGRADES).some(([id, upgrade]) => !mod(state, 'echoSilence') && !hasAnti(state, id) && state.antimatter >= upgrade.cost);
        menuNews.strangeMatter.hidden = saveState.anomaly !== null || (ripGain(state) < 1
            && !Object.entries(SKILLS).some(([id, skill]) => skillOpen(state, id) && state.strange >= skill.cost));
        const finished = Object.keys(saveState.anomalies).length;
        menuNews.anomalies.hidden = saveState.anomaly !== null || finished > 0 || !anomalyTierOpen(saveState, 1); // the first one to try
    }

    // The buildings shown: every one owned or nearly affordable, and the next one as a mystery
    function visibleBuildings() {
        const shown = [];
        let mystery = null;
        BUILDING_IDS.forEach((id, index) => {
            const isShown = index === 0 || state.buildings[id] > 0 || state.runOre >= BUILDINGS[id].cost / 3
                || state.buildings[BUILDING_IDS[index - 1]] > 0;
            if (isShown) shown.push(id);
            else mystery ??= id;
        });
        return { shown, mystery };
    }

    // The hot keys that buy buildings, in the order they're on the keyboard: 1-9, then 0 for the tenth
    const BUILDING_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];

    // Which of the shown buildings the 1 key buys (the rest follow on): the first, or with Long-Range Hot Keys switched
    // on, the one that leaves the last ten for 1-9 and 0
    const keyOffset = (count) => (lateKeys && hasDark(state, 'lateKeys') ? Math.max(0, count - BUILDING_KEYS.length) : 0);

    // The upgrades show one row of this many (the cheapest) until they're opened up with the arrow under them
    const UPGRADES_ROW = 3;

    // The arrow under the upgrades: how many more there are, or that it closes them again
    function renderUpgradesMore() {
        const isOpen = upgradesBox.classList.contains('is-open');
        const more = upgradeList.children.length - UPGRADES_ROW;
        upgradesMore.textContent = isOpen ? '▴ Show less' : '▾ ' + more + ' more upgrade' + (more === 1 ? '' : 's');
        upgradesMore.setAttribute('aria-expanded', String(isOpen));
    }

    function setUpgradesOpen(isOpen) {
        upgradesBox.classList.toggle('is-open', isOpen);
        renderUpgradesMore();
    }

    function availableUpgrades() {
        const owned = new Set(state.upgrades); // has() would look through the whole list for each upgrade
        return Object.keys(UPGRADES).filter((id) => !owned.has(id) && upgradeUnlocked(state, UPGRADES[id]));
    }

    // The store's amount buttons say 1, 10, 100 or max (Max Buying)
    const parseAmount = (value) => (value === 'max' ? 'max' : Number(value));

    // How many of a building a click on it buys, at the amount picked: with Max that's as many as can be afforded, but at
    // least 1, so it still shows what the next one costs when not even that can be. The guess from the cost formula can
    // be one off after the rounding up, so it's checked against buildingCost() both ways.
    function storeAmount(id, amount = buyAmount) {
        if (amount !== 'max') return amount;
        const growth = costGrowth(state, id);
        let n = Math.max(1, Math.floor(Math.log(state.ore * (growth - 1) / buildingCost(state, id, 1) + 1) / Math.log(growth)));
        while (n > 1 && !canAfford(state, buildingCost(state, id, n))) n--;
        while (canAfford(state, buildingCost(state, id, n + 1))) n++;
        if (mod(state, 'minimalist')) n = Math.max(1, Math.min(n, CONFIG.minimalistMax - sum(Object.values(state.buildings))));
        return n;
    }

    // Why a building can't be bought right now, ore aside (canBuild()), for its button: '' when it can
    function buildingBlocked(s, id, amount) {
        if (canBuild(s, id, amount)) return '';
        if (s.destroyed.includes(id)) return 'Destroyed by the Unstable Vacuum.';
        if (mod(s, 'minimalist')) return 'Minimalist: ' + CONFIG.minimalistMax + ' buildings at most.';
        return 'One Track: only ' + BUILDINGS[BUILDING_IDS.find((other) => s.buildings[other] > 0)].plural + ' this run.';
    }

    function renderStore() {
        const { shown, mystery } = visibleBuildings();
        const upgrades = availableUpgrades();
        if (!has(state, 'bulk') || (buyAmount === 'max' && !has(state, 'bulkMax'))) buyAmount = 1;
        const offset = keyOffset(shown.length);
        const hasKeys = has(state, 'quickKeys');
        const key = [shown.join(), mystery, upgrades.join(), buyAmount, has(state, 'bulk'), has(state, 'bulkMax'), hasKeys, hasDark(state, 'lateKeys'), lateKeys, offset,
            canAutoBuy(state), isAutoBuying, skillEffects(state).upgradeCost].join('|');

        if (key !== storeKey) { // something new to show: build the lists again
            storeKey = key;
            amounts.hidden = !has(state, 'bulk');
            autoSwitch.hidden = !canAutoBuy(state);
            autoSwitch.classList.toggle('is-active', isAutoBuying);
            autoSwitch.setAttribute('aria-pressed', String(isAutoBuying));
            keySwitch.hidden = !hasDark(state, 'lateKeys') || !hasKeys; // it only moves the 1-9 and 0 keys
            keySwitch.classList.toggle('is-active', lateKeys);
            keySwitch.setAttribute('aria-pressed', String(lateKeys));
            amounts.querySelector('[data-amount="max"]').hidden = !has(state, 'bulkMax');
            for (const button of amounts.querySelectorAll('[data-amount]')) {
                const isActive = parseAmount(button.dataset.amount) === buyAmount;
                button.classList.toggle('is-active', isActive);
                button.setAttribute('aria-pressed', String(isActive));
            }

            upgradeList.replaceChildren(...upgrades.map((id) => {
                const upgrade = UPGRADES[id];
                const item = element('li');
                const button = element('button', 'btn card miner-upgrade');
                button.type = 'button';
                button.dataset.upgrade = id;
                button.append(
                    // a building's own upgrades show the building, with a ×2 on it (spaceOreMiner.css)
                    iconBox('miner-upgrade-icon' + (upgrade.type === 'building' ? ' is-boost' : ''), upgrade.icon),
                    element('span', 'miner-upgrade-name', upgrade.name),
                    element('span', 'miner-upgrade-cost', format(upgradeCost(state, id)) + ' ore'),
                    element('span', 'miner-upgrade-text', upgrade.text),
                );
                item.append(button);
                return item;
            }));
            upgradesEmpty.textContent = mod(state, 'bareMetal') ? 'No upgrades in Bare Metal: only buildings.' : 'Mine some more ore and upgrades will show up here.';
            upgradesEmpty.hidden = upgrades.length > 0;
            upgradesMore.hidden = upgrades.length <= UPGRADES_ROW;
            renderUpgradesMore();

            buildingList.replaceChildren(...shown.map((id) => {
                const building = BUILDINGS[id];
                const item = element('li');
                const button = element('button', 'btn card miner-building');
                button.type = 'button';
                button.dataset.building = id;
                const main = element('span', 'miner-building-main');
                main.append(
                    element('span', 'miner-building-name', building.name),
                    element('span', 'miner-building-cost'),
                    element('span', 'miner-building-info'),
                );
                button.append(iconBox('miner-building-icon', building.icon), main, element('span', 'miner-building-owned'));
                const index = shown.indexOf(id) - offset;
                if (hasKeys && index >= 0 && index < BUILDING_KEYS.length) { // the hot key that buys it (see "Hot keys" below)
                    button.prepend(element('kbd', 'miner-key', BUILDING_KEYS[index]));
                    button.setAttribute('aria-keyshortcuts', BUILDING_KEYS[index]);
                }
                button.title = building.text;
                item.append(button);
                return item;
            }), ...(mystery ? [(() => {
                const item = element('li');
                const box = element('div', 'card miner-building is-mystery');
                const main = element('span', 'miner-building-main');
                main.append(element('span', 'miner-building-name', '???'),
                    element('span', 'miner-building-cost', format(BUILDINGS[mystery].cost) + ' ore'),
                    element('span', 'miner-building-info', 'Mine more to find out what this is.'));
                box.append(iconBox('miner-building-icon', 'question'), main);
                item.append(box);
                return item;
            })()] : []));
        }

        // What changes all the time: what's affordable, prices and counts
        for (const button of upgradeList.querySelectorAll('[data-upgrade]')) {
            button.classList.toggle('is-affordable', canAfford(state, upgradeCost(state, button.dataset.upgrade)));
        }
        const rates = buildingRates(state);
        const total = sum(Object.values(rates));
        for (const button of buildingList.querySelectorAll('[data-building]')) {
            const id = button.dataset.building;
            const owned = state.buildings[id];
            const amount = storeAmount(id);
            const cost = buildingCost(state, id, amount);
            const each = owned > 0 ? rates[id] / owned : buildingRates({ ...state, buildings: { ...state.buildings, [id]: 1 } })[id];
            const blocked = buildingBlocked(state, id, amount);
            button.classList.toggle('is-affordable', blocked === '' && canAfford(state, cost));
            button.classList.toggle('is-blocked', blocked !== '');
            button.querySelector('.miner-building-cost').textContent = (buyAmount !== 1 ? '×' + format(amount) + ': ' : '') + format(cost) + ' ore';
            button.querySelector('.miner-building-info').textContent = blocked !== '' ? blocked : 'Each mines ' + format(each, { decimals: true }) + '/s'
                + (owned > 0 && total > 0 ? ' · ' + Math.round(rates[id] / total * 100) + '% of your production' : '');
            button.querySelector('.miner-building-owned').textContent = owned > 0 ? format(owned) : '';
            button.setAttribute('aria-label', BUILDINGS[id].name + ', you have ' + owned + '. Buy ' + amount + ' for ' + format(cost) + ' ore.');
        }

        clickText.textContent = format(clickValue(state, state.tick), { decimals: true });
        bot.hidden = autoClicks(state) === 0;
        renderScene();

        renderStage();
    }

    // The asteroid's look (STAGES). When it changes, is-changing fades the colours into the new ones with a flash (see
    // spaceOreMiner.css); not the first time, when the page opens on it, or it would fade in from grey rock every time.
    function renderStage() {
        // The skin picked (data-skin, see renderSkins()) goes over the stage's colours, apart from the flash
        const skin = saveState.skin ?? '';
        if ((asteroid.dataset.skin ?? '') !== skin) {
            if (skin === '') delete asteroid.dataset.skin;
            else asteroid.dataset.skin = skin;
            // The Noah skin renames the game, on the page and in the tab
            const [from, to] = skin === 'noah' ? ['Ore Mining Inc.', 'Noah Clicker'] : ['Noah Clicker', 'Ore Mining Inc.'];
            titleHeading.textContent = to;
            document.title = document.title.replace(from, to);
        }
        // The background picked (data-backdrop on the page, see renderLooks()), while its perk is done
        const backdrop = engineEffectsOn('backdrops') ? saveState.backdrop ?? '' : '';
        if ((root.dataset.backdrop ?? '') !== backdrop) {
            if (backdrop === '') delete root.dataset.backdrop;
            else root.dataset.backdrop = backdrop;
        }
        const stage = String(STAGES.findLastIndex((at) => state.runOre >= at));
        if (asteroid.dataset.stage === stage) return;
        // (Not on the 3D asteroid, which breaks into the next one instead, see "The 3D asteroid")
        if (asteroid.dataset.stage !== undefined && rockCanvas === null) {
            asteroid.classList.remove('is-changing');
            void asteroid.offsetWidth; // so the flash starts over if it's still going
            asteroid.classList.add('is-changing');
            clearTimeout(stageTimer);
            stageTimer = setTimeout(() => asteroid.classList.remove('is-changing'), 1700); // once the colours are done
        }
        asteroid.dataset.stage = stage;
    }

    // ----- The 3D asteroid
    // With the settings' Effects on Auto, Normal or Quality (effects.js), the asteroid is a turning 3D rock drawn on a
    // canvas in the button (spaceOreMinerRock.js draws it; is-3d on the button hides the classic look under it). With
    // Performance or Maximum performance it's the classic CSS asteroid with its ten stages, as it always was; it switches
    // there and then if Auto turns the effects down.
    // On the 3D one, only for the eye (nothing in the game changes):
    // - its colour goes in steps with the run's ore, every 3 powers of ten up to 1e27 and every 10 up to 1e300, each with
    //   a name (ROCK.STEPS), shown under it. A skin goes over the steps: its colours are read from the button's CSS (the
    //   --rock colours of its data-skin), so the moving ones move, and a picture skin (ROCK_PICTURES) fills it.
    // - cracks grow over it as the run's ore goes from one power of ten to the next, and glow at the end. At the next
    //   power it breaks into pieces and the next asteroid swells out from inside, at most once every ROCK_BREAK_GAP_MS
    //   (until then it waits, cracked all over and trembling). Not when the page opens or a new run starts (a Warp Jump,
    //   an Anomaly...), when there's just a new rock.
    // - a click digs a hole where it hit (ROCK.dig()), deepens the cracks a little for a moment (ROCK_CLICK_CRACK) and
    //   knocks off cartoon chips and dust (rockDig() and rockBits(), the latter in place of burst()'s usual bits).
    // With less motion it holds still, and the break is a quiet fade into the next one.
    const ROCK = window.hbHubMinerRock ?? null; // null if spaceOreMinerRock.js didn't load: the classic asteroid
    const ROCK_BREAK_GAP_MS = 8000;
    const ROCK_SETTLE_MS = 3000; // after the save loads, powers passed (the time away) only change the rock, no break
    const ROCK_CLICK_CRACK = 0.005; // per click
    const ROCK_CLICK_CRACK_MAX = 0.15;
    const ROCK_QUIET_MS = 250; // with less motion, drawn at most this often
    const ROCK_PICTURES = { noah: '/assets/images/spaceOreMiner/skinNoah.png' }; // skins that are a picture
    const rockName = root.querySelector('[data-miner-rock-name]');
    let rockCanvas = null; // the 3D asteroid's canvas while it's on, null for the classic one
    let rock = null; // the rock drawn (ROCK.makeRock()): its shape, craters, cracks and the holes dug
    let rockSeed = Math.floor(Math.random() * 100000);
    let rockSize = 0; // the canvas's size in CSS px, kept up to date by rockSizer
    let rockRatio = 1;
    let rockAngle = Math.random() * 6;
    let rockSpin = 0; // extra turning from clicks and breaks, slowing down
    let rockM = null;
    let rockPal = null; // the colours drawn, easing towards rockTarget()'s
    let rockGlint = 0;
    let rockClickCrack = 0;
    let rockPower = null; // the power of ten whose rock is shown (null until the page has one)
    let rockStep = 0;
    let rockReadyAt = null; // performance.now() when the asteroid could first be clicked
    let rockBreakAt = -Infinity;
    let rockSnapUntil = 0; // the break's snap, while every crack blazes
    let rockLastAt = 0;
    let rockDrawnAt = 0;
    let rockLook = ''; // the colours and name last put on the page
    let skinPaint = null; // {skin, pal, at}: a skin's colours, read from the CSS
    let swatchesAt = 0;
    const rockPictures = {}; // skin => its Image, loaded the first time it's needed
    const swatchRock = ROCK?.makeRock(4242) ?? null;

    const rockSizer = new ResizeObserver(() => {
        if (rockCanvas === null) return;
        rockSize = asteroid.offsetWidth * ROCK.SPACE;
        rockRatio = ROCK.ratio();
        const px = Math.max(1, Math.round(rockSize * rockRatio));
        if (rockCanvas.width !== px) rockCanvas.width = rockCanvas.height = px;
        rockRatio = px / Math.max(1, rockSize);
    });

    /** Whether the asteroid should be the 3D one (see above) */
    const wantsRock3d = () => ROCK !== null && (hbHubEffects.level === 'normal' || hbHubEffects.level === 'quality');

    /** Switches between the 3D asteroid and the classic one */
    function setRock3d(isOn) {
        if (isOn) {
            rockCanvas = element('canvas', 'miner-rock');
            rockCanvas.setAttribute('aria-hidden', 'true');
            asteroid.prepend(rockCanvas);
            asteroid.classList.add('is-3d');
            asteroid.classList.remove('is-changing');
            rock = ROCK.makeRock(7919 * ++rockSeed);
            rockPower = null;
            rockLook = '';
            rockPal = null;
            rockSizer.observe(asteroid);
        } else {
            rockSizer.disconnect();
            rockCanvas?.remove();
            rockCanvas = null;
            asteroid.classList.remove('is-3d');
            asteroid.style.removeProperty('--rock-aura');
            rockName.hidden = true;
            for (const swatch of root.querySelectorAll('.miner-shop-swatch.is-3d')) {
                swatch.classList.remove('is-3d');
                swatch.replaceChildren();
            }
        }
    }

    /** A picture skin's Image (null until it has loaded, and for the skins that are colours) */
    function rockPicture(skin) {
        const url = ROCK_PICTURES[skin];
        if (url === undefined) return null;
        if (rockPictures[skin] === undefined) {
            rockPictures[skin] = new Image();
            rockPictures[skin].src = url;
        }
        return rockPictures[skin].complete && rockPictures[skin].naturalWidth > 0 ? rockPictures[skin] : null;
    }

    /** An element's --rock colours (a skin's, from spaceOreMiner.css), as a palette with the light colour for the ore */
    function cssPalette(node) {
        const style = getComputedStyle(node);
        const get = (name, fallback) => style.getPropertyValue(name).trim() || fallback;
        const light = get('--rock-light', '#9a9a9a');
        return ROCK.palette(light, get('--rock', '#6c6c6c'), get('--rock-dark', '#3a3a3a'), get('--rock-glow', 'rgba(0,0,0,0)'), light);
    }

    /** The colours the 3D asteroid should have now: the skin's, or the step's with the next step's colour as the ore */
    function rockTarget(skin, step, at) {
        if (skin !== '') {
            // Read again every frame or so for the moving skins (their CSS fades the colours round), once for the rest
            if (skinPaint?.skin !== skin || (SKINS[skin]?.moving && at - skinPaint.at > 50)) skinPaint = { skin, pal: cssPalette(asteroid), at };
            return skinPaint.pal;
        }
        const [, , light, mid, dark, glow] = ROCK.STEPS[step];
        return ROCK.palette(light, mid, dark, glow, ROCK.STEPS[Math.min(ROCK.STEPS.length - 1, step + 1)][3]);
    }

    /** Draws the 3D asteroid for this frame (frame() calls it), and breaks it at a new power of ten */
    function drawRock3d(at) {
        const isWanted = wantsRock3d();
        if (isWanted !== (rockCanvas !== null)) setRock3d(isWanted);
        if (rockCanvas === null) return;
        const dt = Math.min(0.05, Math.max(0, (at - rockLastAt) / 1000));
        rockLastAt = at;
        const quiet = isMotionReduced();
        const skin = saveState.skin ?? '';
        const power = ROCK.powerOf(state.runOre);
        const step = ROCK.stepAt(state.runOre);

        // A new rock without a break: when the page opens, while the save loads and settles, and for a new run
        if (asteroid.disabled) rockReadyAt = null;
        else rockReadyAt ??= at;
        if (rockPower === null || rockReadyAt === null || at - rockReadyAt < ROCK_SETTLE_MS || power < rockPower) {
            if (rockPower !== null && power !== rockPower) {
                rock = ROCK.makeRock(7919 * ++rockSeed);
                rockClickCrack = 0;
            }
            rockPower = power;
            rockStep = step;
        } else if (power > rockPower && at - rockBreakAt >= ROCK_BREAK_GAP_MS && !views.ore.hidden) {
            rockPower = power;
            if (step > rockStep && skin === '') rockBanner(step);
            rockStep = step;
            breakRock(at, quiet);
        }

        if (!quiet) rockAngle += (0.16 + rockSpin) * dt;
        rockSpin *= Math.pow(0.12, dt);
        rockClickCrack = Math.max(0, rockClickCrack - dt * 0.05);
        if (views.ore.hidden || rockSize === 0) return;
        if (quiet && at - rockDrawnAt < ROCK_QUIET_MS) return;
        rockDrawnAt = at;

        // The colours, eased into new ones (at once the first time)
        const target = rockTarget(skin, step, at);
        if (rockPal === null || quiet) rockPal = target;
        else {
            const k = Math.min(1, dt * 2.2);
            rockPal = Object.fromEntries(Object.entries(rockPal).map(([key, c]) => [key, c.map((v, i) => v + (target[key][i] - v) * k)]));
        }
        rockGlint += ((skin !== '' ? 0.6 : ROCK.glintOf(step)) - rockGlint) * Math.min(1, dt * 2.2);
        // The aura behind it, the chips' colours (CSS variables on the field) and the name under it, when they change
        const look = skin + '|' + step + '|' + (skin !== '' && SKINS[skin]?.moving ? '' : target.glow.join());
        if (look !== rockLook) {
            rockLook = look;
            asteroid.style.setProperty('--rock-aura', ROCK.css(target.glow));
            field.style.setProperty('--rock-chip', ROCK.css(target.mid));
            field.style.setProperty('--rock-chip-dark', ROCK.css(ROCK.mix(target.dark, [8, 6, 20], 0.5)));
            field.style.setProperty('--rock-chip-light', ROCK.css(target.light));
            field.style.setProperty('--rock-chip-ore', ROCK.css(target.ore));
            rockName.textContent = skin !== '' ? (SKINS[skin]?.name ?? 'A') + ' skin' : ROCK.STEPS[step][1] + ' Asteroid';
            rockName.hidden = false;
        }

        const isSnapping = at < rockSnapUntil;
        const isWaiting = power > rockPower; // a new power, but the last break was too recent
        const crack = isSnapping || isWaiting ? 1 : Math.min(1, ROCK.crackOf(state.runOre) + rockClickCrack);
        rockCanvas.classList.toggle('is-trembling', !quiet && !isSnapping && crack > 0.9);
        rockM = ROCK.rotation(rockAngle);
        ROCK.drawRock(rockCanvas, rock, {
            M: rockM, pal: rockPal, crack, heat: isSnapping ? 1 : ROCK.heatOf(crack), glint: rockGlint, time: at / 1000, still: quiet,
            picture: rockPicture(skin), ratio: rockRatio, shadows: hbHubEffects.shadows,
        });
    }

    /**
     * The little rocks in the Skins view and the Shard Shop (.miner-shop-swatch), drawn as the 3D asteroid too while it's
     * on: each gets a canvas the first time it's seen, and the moving skins' are drawn again a few times a second.
     */
    function drawSwatches(at) {
        if (rockCanvas === null || at - swatchesAt < 150) return;
        swatchesAt = at;
        const M = ROCK.rotation(0.4);
        for (const view of [views.skins, views.shop]) {
            if (!view || view.hidden) continue;
            for (const swatch of view.querySelectorAll('.miner-shop-swatch')) {
                const skin = swatch.dataset.skin ?? '';
                const isNew = !swatch.classList.contains('is-3d');
                let canvas = swatch.firstElementChild;
                // Drawn again for a moving skin, a picture that has loaded since, and a new skin (the Skins view's
                // preview of the one worn)
                if (!isNew && canvas.dataset.skin === skin && !SKINS[skin]?.moving && !(ROCK_PICTURES[skin] && !canvas.dataset.pictured)) continue;
                if (isNew) {
                    swatch.classList.add('is-3d');
                    canvas = element('canvas', 'miner-swatch-rock');
                    swatch.replaceChildren(canvas);
                    const size = swatch.offsetWidth * ROCK.SPACE;
                    canvas.width = canvas.height = Math.max(1, Math.round(size * ROCK.ratio()));
                    canvas.dataset.ratio = String(canvas.width / Math.max(1, size));
                }
                const picture = rockPicture(skin);
                canvas.dataset.skin = skin;
                if (picture !== null) canvas.dataset.pictured = '1';
                else delete canvas.dataset.pictured;
                ROCK.drawRock(canvas, swatchRock, {
                    M, pal: cssPalette(swatch), crack: 0, heat: 0, glint: 0.6, time: 1, still: true, picture, ratio: Number(canvas.dataset.ratio),
                    shadows: hbHubEffects.shadows,
                });
            }
        }
    }

    // ----- The 3D asteroid's effects: loose bits in the field (data-miner-field), each removed when its animation ends

    /** A span (or an svg) in the field at x, y (px in the field), with CSS variables, gone when its animation ends */
    function rockBit(className, x, y, vars = {}, tag = 'span') {
        const bit = tag === 'svg' ? document.createElementNS(SVG_NS, 'svg') : element(tag);
        bit.setAttribute('class', className);
        bit.style.setProperty('--x', x + 'px');
        bit.style.setProperty('--y', y + 'px');
        for (const [name, value] of Object.entries(vars)) bit.style.setProperty(name, value);
        bit.addEventListener('animationend', () => bit.remove());
        field.append(bit);
        return bit;
    }

    // Six stone shapes for the chips (made once): a rough outline and a little shine, coloured by the field's
    // --rock-chip variables in spaceOreMiner.css
    const CHIP_SHAPES = Array.from({ length: 6 }, () => {
        const n = 5 + Math.round(Math.random());
        const points = Array.from({ length: n }, (_, i) => {
            const a = (i / n) * Math.PI * 2 + Math.random() * 0.5, r = 3 + Math.random() * 2;
            return (Math.cos(a) * r).toFixed(1) + ' ' + (Math.sin(a) * r).toFixed(1);
        });
        return 'M' + points.join(' L') + ' Z';
    });

    /** A cartoon chip of rock, flying off in an arc and falling */
    function rockChip(x, y, vars) {
        const chip = rockBit('miner-rock-chip', x, y, vars, 'svg');
        chip.setAttribute('viewBox', '-6 -6 12 12');
        const stone = document.createElementNS(SVG_NS, 'path');
        stone.setAttribute('class', 'miner-rock-chip-stone');
        stone.setAttribute('d', CHIP_SHAPES[Math.floor(Math.random() * CHIP_SHAPES.length)]);
        const shine = document.createElementNS(SVG_NS, 'path');
        shine.setAttribute('class', 'miner-rock-chip-shine');
        shine.setAttribute('d', 'M-2.5 -1.5 L-0.5 -3');
        chip.append(stone, shine);
    }

    /**
     * A click on the 3D asteroid at x, y (px in the field; the middle for Space): a hole where it hit (the asteroid and
     * so the canvas are in the middle of the field), the cracks a little deeper for a moment, and a push to its turning
     */
    function rockDig(x, y) {
        const box = fieldBox();
        const point = ROCK.pick(rock, rockM ?? ROCK.rotation(rockAngle), x - box.width / 2, y - box.height / 2, rockSize);
        if (point !== null) ROCK.dig(rock, point, performance.now() / 1000);
        rockClickCrack = Math.min(ROCK_CLICK_CRACK_MAX, rockClickCrack + ROCK_CLICK_CRACK);
        if (!isMotionReduced()) rockSpin += 0.3;
    }

    /** What flies off a click on the 3D asteroid (burst() calls it): chips, dust and impact lines. times: 2 for Supernova. */
    function rockBits(x, y, isCrit, times) {
        const box = fieldBox();
        const nx = (x - box.width / 2) / Math.max(1, rockSize), ny = (y - box.height / 2) / Math.max(1, rockSize);
        const lines = isCrit ? 6 : 4;
        for (let i = 0; i < lines; i++) rockBit('miner-rock-pow', x, y, { '--a': (i / lines) * 360 + Math.random() * 20 + 'deg' });
        for (let i = 0; i < (isCrit ? 3 : 2); i++) {
            const a = Math.atan2(ny, nx) + (Math.random() - 0.5) * 2;
            rockBit('miner-rock-puff', x, y, { '--s': 16 + Math.random() * 14 + 'px', '--dx': Math.cos(a) * 26 + 'px', '--dy': Math.sin(a) * 26 - 8 + 'px', '--dur': '0.55s' });
        }
        for (let i = 0; i < (isCrit ? 8 : 4) * times; i++) {
            rockChip(x, y, {
                '--s': 8 + Math.random() * 6 + 'px', '--dx': nx * 160 + (Math.random() * 70 - 35) + 'px', '--up': -(25 + Math.random() * 35) + 'px',
                '--fall': 60 + Math.random() * 50 + 'px', '--rot': Math.random() * 500 - 250 + 'deg', '--dur': 0.6 + Math.random() * 0.25 + 's',
            });
        }
    }

    /** "New asteroid: Gold Asteroid" over the field for a moment, for a new colour step */
    function rockBanner(step) {
        field.querySelector('.miner-rock-banner')?.remove();
        const banner = element('div', 'miner-rock-banner');
        banner.append(element('small', '', 'New asteroid'), element('b', '', ROCK.STEPS[step][1] + ' Asteroid'));
        banner.style.setProperty('--rock-banner-glow', ROCK.STEPS[step][5]);
        banner.addEventListener('animationend', () => banner.remove());
        field.append(banner);
    }

    /**
     * The break, at a new power of ten. A snap (a hard shake while every crack blazes), then the rock comes apart in
     * tumbling pieces cut from its picture, dust and sparks blow out, nuggets fly into the ore count, and the next
     * asteroid swells out from inside. With less motion: the old one just fades away over the new one.
     */
    function breakRock(at, quiet) {
        rockBreakAt = at;
        sound('break');
        const fieldRect = field.getBoundingClientRect();
        if (quiet) {
            const box = rockCanvas.getBoundingClientRect();
            const ghost = element('canvas', 'miner-rock-ghost');
            ghost.width = rockCanvas.width;
            ghost.height = rockCanvas.height;
            ghost.getContext('2d').drawImage(rockCanvas, 0, 0);
            positionIn(ghost, box, fieldRect, 0, 0, box.width / rockCanvas.width, rockCanvas.width, rockCanvas.height);
            ghost.addEventListener('animationend', () => ghost.remove());
            field.append(ghost);
            rock = ROCK.makeRock(7919 * ++rockSeed);
            rockClickCrack = 0;
            return;
        }
        rockSnapUntil = at + 200;
        rockSpin += 2;
        rockCanvas.animate([{ transform: 'none' }, { transform: 'translate(-4px, 2px) scale(1.02)' }, { transform: 'translate(4px, -2px) scale(1.03)' },
            { transform: 'translate(-3px, -2px) scale(1.04)' }, { transform: 'scale(1.04)' }], { duration: 200 });
        setTimeout(() => {
            if (rockCanvas === null) return;
            const box = rockCanvas.getBoundingClientRect(), k = box.width / rockCanvas.width;
            const cx = box.left - fieldRect.left + box.width / 2, cy = box.top - fieldRect.top + box.height / 2;
            let towardUs = 0;
            for (const piece of ROCK.shatter(rockCanvas, rockPal, rockRatio)) {
                const { el } = piece;
                el.className = 'miner-rock-chunk';
                positionIn(el, box, fieldRect, piece.x, piece.y, k, piece.w, piece.h);
                const a = Math.atan2(piece.my, piece.mx) + (Math.random() - 0.5) * 0.3;
                const distance = piece.inner ? box.width * (0.25 + Math.random() * 0.3) : box.width * (0.6 + Math.random() * 0.45);
                const isAtUs = piece.inner && towardUs++ < 2; // two inner pieces fly out at the player
                el.style.setProperty('--dx', Math.cos(a) * distance + 'px');
                el.style.setProperty('--dy', Math.sin(a) * distance * 0.85 + 'px');
                el.style.setProperty('--dz', (isAtUs ? 380 + Math.random() * 100 : (Math.random() - 0.4) * 300) + 'px');
                el.style.setProperty('--fall', 60 + Math.random() * 90 + 'px');
                el.style.setProperty('--ax', (Math.random() - 0.5).toFixed(2));
                el.style.setProperty('--ay', (Math.random() - 0.5).toFixed(2));
                el.style.setProperty('--az', (Math.random() * 0.6).toFixed(2));
                el.style.setProperty('--rot', (Math.random() < 0.5 ? -1 : 1) * (120 + Math.random() * 300) + 'deg');
                el.style.setProperty('--dur', (isAtUs ? 0.7 : 1 + Math.random() * 0.45) + 's');
                el.addEventListener('animationend', () => el.remove());
                field.append(el);
            }
            // The next asteroid, already there under the shell: it swells to full size with a glow
            rock = ROCK.makeRock(7919 * ++rockSeed);
            rockClickCrack = 0;
            rockCanvas.animate([{ transform: 'scale(0.6)', filter: 'brightness(2)' }, { transform: 'scale(1.05)', filter: 'brightness(1.2)', offset: 0.6 },
                { transform: 'none', filter: 'none' }], { duration: 750, easing: 'cubic-bezier(0.2, 0.9, 0.4, 1)' });
            rockBit('miner-rock-flash', cx, cy);
            rockBit('miner-rock-shock', cx, cy);
            for (let i = 0; i < 12; i++) {
                const a = Math.random() * Math.PI * 2, d = 70 + Math.random() * 110;
                rockBit('miner-rock-puff', cx + Math.cos(a) * 50, cy + Math.sin(a) * 50, {
                    '--s': 34 + Math.random() * 40 + 'px', '--dx': Math.cos(a) * d + 'px', '--dy': Math.sin(a) * d + 'px', '--dur': 0.8 + Math.random() * 0.5 + 's',
                });
            }
            for (let i = 0; i < 18; i++) {
                const a = Math.random() * Math.PI * 2, d = 80 + Math.random() * 170;
                rockBit('miner-rock-spark' + (Math.random() < 0.5 ? ' is-ore' : ''), cx, cy, {
                    '--s': 3 + Math.random() * 4 + 'px', '--dx': Math.cos(a) * d + 'px', '--dy': Math.sin(a) * d + 'px', '--dur': 0.45 + Math.random() * 0.5 + 's',
                });
            }
            for (let i = 0; i < 10; i++) {
                const a = Math.random() * Math.PI * 2;
                rockChip(cx, cy, {
                    '--s': 12 + Math.random() * 10 + 'px', '--dx': Math.cos(a) * (70 + Math.random() * 130) + 'px', '--up': Math.sin(a) * 70 - 50 + 'px',
                    '--fall': 110 + Math.random() * 90 + 'px', '--rot': Math.random() * 720 - 360 + 'deg', '--dur': 0.9 + Math.random() * 0.4 + 's',
                });
            }
            // Nuggets into the ore count, which gives a little bump as each lands
            const count = oreText.getBoundingClientRect();
            const tx = count.left - fieldRect.left + count.width / 2, ty = count.top - fieldRect.top + count.height / 2;
            for (let i = 0; i < 12; i++) {
                const a = Math.random() * Math.PI * 2, d = 120 * (0.4 + Math.random() * 0.6);
                rockBit('miner-rock-nugget', cx, cy, {
                    '--s': 7 + Math.random() * 6 + 'px', '--bx': Math.cos(a) * d + 'px', '--by': Math.sin(a) * d - 36 + 'px',
                    '--tx': tx - cx + 'px', '--ty': ty - cy + 'px', '--dur': 0.9 + Math.random() * 0.5 + 's',
                }).addEventListener('animationend', () => oreText.animate([{ transform: 'scale(1.2)' }, { transform: 'none' }], 260));
            }
            field.animate([{ transform: 'none' }, { transform: 'translate(-6px, 4px)' }, { transform: 'translate(5px, -3px)' },
                { transform: 'translate(-3px, -2px)' }, { transform: 'translate(2px, 1px)' }, { transform: 'none' }], { duration: 380, easing: 'ease-out' });
        }, 200);
    }

    /** Puts a canvas cut from the rock's (at x, y, w, h in its pixels, k CSS px each) where that part is in the field */
    function positionIn(node, box, fieldRect, x, y, k, w, h) {
        node.style.left = box.left - fieldRect.left + x * k + 'px';
        node.style.top = box.top - fieldRect.top + y * k + 'px';
        node.style.width = w * k + 'px';
        node.style.height = h * k + 'px';
    }

    // The buildings in the picture (SCENE). Only what changed is added or taken away, so the rest keep moving instead of
    // all starting over with every purchase.
    function renderScene() {
        for (const [id, { at, parts }] of Object.entries(SCENE)) {
            const count = at.filter((owned) => state.buildings[id] >= owned).length;
            const drawn = sprites[id];
            while (drawn.length < count) {
                const sprite = element('span', 'miner-sprite is-' + id + ' is-' + (drawn.length + 1));
                sprite.append(...Object.entries(parts).map(([part, icon]) => (icon
                    ? iconBox('miner-sprite-' + part, icon) : element('span', 'miner-sprite-' + part))));
                (SURFACE.includes(id) ? surface : scene).append(sprite);
                drawn.push(sprite);
                if (id === 'freighter') {
                    flyFreighter(sprite);
                    // A new way each time it's across (the bob of its body counts its turns too, so only its own flight)
                    sprite.addEventListener('animationiteration', (event) => {
                        if (event.target !== sprite || event.animationName !== 'miner-fly') return;
                        step('Ore Freighter turning');
                        flyFreighter(sprite);
                        step(null);
                    });
                }
            }
            while (drawn.length > count) drawn.pop().remove();
        }
    }

    // Picks the way an Ore Freighter flies next (see .miner-sprite.is-freighter in the CSS): from the left or the right
    // to the other side, at any height on each, so it can go either way, straight or climbing or diving. It's turned to
    // face where it's going (flipped when that's to the left), and goes behind the asteroid when the way crosses it.
    // It's off to the side when this is called, so the jump to the new start can't be seen.
    function flyFreighter(sprite) {
        const fromX = Math.random() < 0.5 ? -12 : 112;
        const toX = 100 - fromX;
        const fromY = 8 + Math.random() * 84;
        const toY = 8 + Math.random() * 84;
        // The angles are in pixels, so they need the picture's size (a guess while the view is hidden)
        const width = scene.clientWidth || 600;
        const height = scene.clientHeight || 300;
        const dx = (toX - fromX) / 100 * width;
        const dy = (toY - fromY) / 100 * height;
        const isLeft = dx < 0;
        const turn = isLeft ? Math.atan2(-dy, -dx) : Math.atan2(dy, dx);

        // How close the way comes to the middle of the picture, where the asteroid is
        const ax = fromX / 100 * width - width / 2;
        const ay = fromY / 100 * height - height / 2;
        const along = Math.min(1, Math.max(0, -(ax * dx + ay * dy) / (dx * dx + dy * dy)));
        const closest = Math.hypot(ax + dx * along, ay + dy * along);
        const rockR = asteroid.offsetWidth / 2 || 110; // --rock-r is a sum on big screens, so it's measured instead

        sprite.style.setProperty('--from-x', fromX + '%');
        sprite.style.setProperty('--to-x', toX + '%');
        sprite.style.setProperty('--from-y', fromY.toFixed(1) + '%');
        sprite.style.setProperty('--to-y', toY.toFixed(1) + '%');
        sprite.style.setProperty('--turn', turn.toFixed(3) + 'rad');
        sprite.style.setProperty('--flip', isLeft ? '-1' : '1');
        sprite.classList.toggle('is-behind', closest < rockR * 1.2);
    }

    function renderBuffs() {
        field.classList.toggle('is-frenzy', buff(state, 'production', state.tick) > 1); // the picture's miners work faster
        const running = Object.values(state.buffs).filter((item) => item.until > state.tick);
        const rows = running.map((item) => {
            const row = element('li', 'miner-buff is-' + item.kind);
            row.append(element('span', 'miner-buff-name', BUFF_TEXT[item.kind] + ' ×' + format(item.multiplier)),
                element('span', 'miner-buff-time', Math.ceil((item.until - state.tick) / 1000) + 's'));
            return row;
        });
        for (const [id, until] of Object.entries(state.boosts ?? {})) { // the Shard Shop's, a clock too
            if (until <= state.tick) continue;
            const row = element('li', 'miner-buff is-boost');
            row.append(element('span', 'miner-buff-name', SHOP[id].name + ': ' + (SHOP[id].buff === 'click' ? 'clicks' : 'production') + ' ×' + format(SHOP[id].multiplier, { decimals: true })),
                element('span', 'miner-buff-time', formatClock(until - state.tick)));
            rows.push(row);
        }
        if (afterglow(state) > 1) { // from finishing an Anomaly, hours long, so it's a clock instead of seconds
            const row = element('li', 'miner-buff is-afterglow');
            row.append(element('span', 'miner-buff-name', 'Afterglow: production ×' + format(CONFIG.afterglowTimes)),
                element('span', 'miner-buff-time', formatClock(state.afterglow - state.tick)));
            rows.push(row);
        }
        if (ignition(state) > 1) { // Project Starbound's launch, 72 hours of it, so a clock too
            const row = element('li', 'miner-buff is-ignition');
            row.append(element('span', 'miner-buff-name', 'Project Starbound: production ×' + format(CONFIG.ignitionTimes)),
                element('span', 'miner-buff-time', formatClock(state.engineIgnited + CONFIG.ignitionMs - state.tick)));
            rows.push(row);
        }
        buffList.replaceChildren(...rows);
    }

    function renderComet() {
        const comet = state.comet;
        const stay = cometStay(state);
        const isOnScreen = state.tick >= comet.at && state.tick <= comet.at + stay;
        if (!isOnScreen || mod(state, 'darkSky')) {
            cometButton.hidden = true;
            return;
        }
        if (shownComet === comet.n && !cometButton.hidden) return;

        // A new comet: a random path across the screen, starting as far along it as the comet already is
        shownComet = comet.n;
        shownCometAt = performance.now();
        const kind = cometKind(state);
        cometButton.classList.toggle('is-diamond', kind === 'diamond');
        cometButton.setAttribute('aria-label', kind === 'diamond' ? 'Catch the Diamond Comet' : 'Catch the Golden Comet');
        cometButton.style.setProperty('--comet-from', (10 + Math.random() * 60) + 'vh');
        cometButton.style.setProperty('--comet-to', (10 + Math.random() * 60) + 'vh');
        cometButton.style.setProperty('--comet-left', (10 + Math.random() * 70) + 'vw');
        cometButton.style.setProperty('--comet-ms', stay + 'ms');
        cometButton.style.setProperty('--comet-delay', -(state.tick - comet.at) + 'ms');
        // The Slag Channels' perk: a Golden Comet in the colours of the asteroid's skin
        const trail = kind !== 'diamond' && engineEffectsOn('cometTrail') ? saveState.skin ?? '' : '';
        if (trail === '') delete cometButton.dataset.skin;
        else cometButton.dataset.skin = trail;
        cometButton.hidden = false;
        cometButton.classList.remove('is-flying');
        void cometButton.offsetWidth; // so the animation starts over
        cometButton.classList.add('is-flying');
        sound('comet');
        // The Anvil Seal's perk: a bell, and the edges of the page glow for a moment (only for a comet that just came)
        if (engineEffectsOn('cometBell') && state.tick - comet.at < 2000) {
            sound('bell');
            root.classList.remove('is-comet-bell');
            void root.offsetWidth;
            root.classList.add('is-comet-bell');
        }
    }

    function renderWarp() {
        const gain = warpGain(state);
        darkText.textContent = format(state.dark);
        warpNumbers.runOre.textContent = format(state.runOre);
        warpNumbers.target.textContent = format(CONFIG.warpOre);
        warpNumbers.gain.textContent = format(gain);
        warpNumbers.bonus.textContent = '+' + format(darkBonus(state) * 100 * state.darkEarned, { decimals: true }) + '%';
        setProgress(warpProgress, state.runOre / CONFIG.warpOre);
        warpView.classList.toggle('is-ready', gain >= 1);
        warpButton.disabled = gain < 1;
        warpHint.textContent = state.runOre < CONFIG.warpOre
            ? 'Mine ' + format(CONFIG.warpOre - state.runOre) + ' more ore this run to unlock the Warp Jump.'
            : gain < 1 ? 'Mine a bit more first: a jump now wouldn\'t give you any Dark Matter.' : '';
        renderAutoSwitch(autoWarpSwitch, autoWarpTimesBox, skillEffects(state).autoWarp && !isNoAuto(), isAutoWarping);

        const key = state.dark + '|' + state.darkUpgrades.join() + '|' + state.mods.join();
        if (key === darkKey) return;
        darkKey = key;
        darkOwned.textContent = state.darkUpgrades.length + ' of ' + Object.keys(DARK_UPGRADES).length + ' bought';
        darkList.replaceChildren(...prestigeUpgrades(DARK_UPGRADES, state.darkUpgrades, state.dark, 'dark', 'Dark Matter'));
    }

    // The bar towards a Warp Jump or Big Crunch: part is how far along it is (1 or more is there)
    function setProgress(bar, part) {
        const percent = Math.min(100, Math.floor(part * 100));
        if (bar.getAttribute('aria-valuenow') === String(percent)) return;
        bar.setAttribute('aria-valuenow', percent);
        bar.style.setProperty('--progress', percent + '%');
        bar.classList.toggle('is-full', percent >= 100);
    }

    // The Dark Matter or Antimatter upgrades' cards, cheapest first: kind is the data-* attribute and the class (is-dark,
    // is-anti). Each one has its icon, name, what it does and its price, or a tick once it's bought.
    function prestigeUpgrades(upgrades, owned, toSpend, kind, currency) {
        return Object.entries(upgrades).sort(([, a], [, b]) => a.cost - b.cost).map(([id, upgrade]) => {
            const item = element('li');
            const button = element('button', 'btn card miner-perk is-' + kind);
            button.type = 'button';
            button.dataset[kind] = id;
            const isOwned = owned.includes(id);
            const isSilenced = !isOwned && mod(state, 'echoSilence'); // none bought in Echo of Silence
            button.classList.toggle('is-owned', isOwned);
            button.classList.toggle('is-affordable', !isOwned && !isSilenced && toSpend >= upgrade.cost);
            button.disabled = isOwned || isSilenced;
            button.append(
                iconBox('miner-perk-icon', upgrade.icon),
                element('span', 'miner-perk-name', upgrade.name),
                element('span', 'miner-perk-text', upgrade.text),
                element('span', 'miner-perk-cost', isOwned ? 'Bought' : isSilenced ? 'Not in Echo of Silence' : format(upgrade.cost) + ' ' + currency),
            );
            item.append(button);
            return item;
        });
    }

    // The Antimatter view is locked until there's Dark Matter to talk about: the first Warp Jump
    function renderCrunch() {
        const isLocked = state.warps === 0;
        crunchView.classList.toggle('is-locked', isLocked);
        crunchSections.forEach((section) => { section.hidden = isLocked; });
        crunchLocked.hidden = !isLocked;
        antiText.textContent = format(state.antimatter);
        if (isLocked) {
            crunchView.classList.remove('is-ready');
            return;
        }
        const gain = crunchGain(state);
        crunchNumbers.dark.textContent = format(state.darkEarned);
        const target = CONFIG.crunchDark * skillEffects(state).crunchDark;
        crunchNumbers.gain.textContent = format(gain);
        crunchNumbers.target.textContent = format(target);
        crunchNumbers.bonus.textContent = '+' + format((antiMultiplier(state) - 1) * 100) + '%';
        setProgress(crunchProgress, state.darkEarned / target);
        crunchView.classList.toggle('is-ready', gain >= 1);
        crunchButton.disabled = gain < 1;
        crunchHint.textContent = gain < 1
            ? 'Earn ' + format(target - state.darkEarned) + ' more Dark Matter in this universe to unlock the Big Crunch.' : '';
        renderAutoSwitch(autoCrunchSwitch, autoCrunchTimesBox, skillEffects(state).autoCrunch && !isNoAuto(), isAutoCrunching);

        const key = state.antimatter + '|' + state.antiUpgrades.join() + '|' + state.mods.join();
        if (key === antiKey) return;
        antiKey = key;
        antiOwned.textContent = state.antiUpgrades.length + ' of ' + Object.keys(ANTI_UPGRADES).length + ' bought';
        antiList.replaceChildren(...prestigeUpgrades(ANTI_UPGRADES, state.antiUpgrades, state.antimatter, 'anti', 'Antimatter'));
    }

    // The Autopilot or Auto Crunch switch and its "x4" box: only there with its skill, the switch lit while it's on
    function renderAutoSwitch(button, timesBox, isThere, isOn) {
        button.hidden = !isThere;
        timesBox.hidden = !isThere;
        button.classList.toggle('is-active', isOn);
        button.setAttribute('aria-pressed', String(isOn));
    }

    // The Strange Matter view is locked until there's Antimatter to talk about: the first Big Crunch
    function renderRip() {
        const isLocked = state.crunches === 0;
        ripView.classList.toggle('is-locked', isLocked);
        ripSections.forEach((section) => { section.hidden = isLocked; });
        ripLocked.hidden = !isLocked;
        strangeText.textContent = format(state.strange);
        if (isLocked) {
            ripView.classList.remove('is-ready');
            return;
        }
        // Until a rip gives something, the bar and the target are for the first Antimatter that does: 10,000 for the
        // first rip, after that whatever beats the best multiverse so far
        const gain = ripGain(state);
        const next = nextRip(state);
        const target = gain < 1 && next ? next.at : CONFIG.ripAnti;
        ripNumbers.anti.textContent = format(state.antimatterEarned);
        ripNumbers.target.textContent = format(target);
        ripNumbers.gain.textContent = format(gain);
        ripNumbers.bonus.textContent = '+' + format((strangeMultiplier(state) - 1) * 100) + '%';
        setProgress(ripProgress, state.antimatterEarned / target);
        ripView.classList.toggle('is-ready', gain >= 1);
        ripButton.disabled = gain < 1 || saveState.anomaly !== null;
        if (saveState.anomaly) {
            ripHint.textContent = 'There are no Big Rips in an Anomaly: its goal is Antimatter.';
        } else if (!next) {
            ripHint.textContent = '';
        } else if (gain >= 1) {
            ripHint.textContent = '+' + format(next.gain - gain) + ' more Strange Matter at ' + format(next.at) + ' Antimatter.';
        } else if (state.strangeEarned === 0) {
            ripHint.textContent = 'Earn ' + format(target - state.antimatterEarned) + ' more Antimatter in this multiverse to unlock the Big Rip.';
        } else {
            ripHint.textContent = 'A Big Rip has to beat your best multiverse: it gives ' + format(next.gain) + ' Strange Matter at '
                + format(next.at) + ' Antimatter.';
        }
        renderAutoSwitch(autoRipSwitch, autoRipShareBox, bounceNode(saveState, 'autoRip') && saveState.anomaly === null, isAutoRipping);
        renderTree();
    }

    // The Big Bounce view (the player's own game, also while in an Anomaly): locked until the first Big Rip, then the
    // ore of this run towards the goal, the button, and the milestones
    let bounceTreeKey = null;
    function renderBounce() {
        const s = saveState;
        const isLocked = (s.rips ?? 0) === 0 && (s.bounces ?? 0) === 0;
        bounceView.classList.toggle('is-locked', isLocked);
        bounceSections.forEach((section) => { section.hidden = isLocked; });
        bounceLocked.hidden = !isLocked;
        bouncePointsText.textContent = format(s.bounces ?? 0);
        if (isLocked) {
            bounceView.classList.remove('is-ready');
            return;
        }
        const gain = bounceGain(s);
        bounceNumbers.ore.textContent = format(s.runOre);
        bounceNumbers.target.textContent = format(bounceGoal(s));
        bounceNumbers.gain.textContent = format((s.bounces ?? 0) + 1);
        bounceNumbers.count.textContent = format(s.bounces ?? 0) + ((s.bounces ?? 0) === 1 ? ' Big Bounce' : ' Big Bounces');
        bounceNumbers.bonus.textContent = '×' + format(bounceBonus(s));
        // The bar fills by orders of magnitude: 1e154 is halfway to 1e308, not nothing
        setProgress(bounceProgress, s.runOre > 1 ? Math.log10(s.runOre) / Math.log10(bounceGoal(s)) : 0);
        bounceView.classList.toggle('is-ready', gain >= 1);
        bounceButton.disabled = gain < 1;
        const wait = CONFIG.rebirthMinSeconds * 1000 - (s.tick - (s.bounceStarted ?? 0));
        if (s.anomaly) {
            bounceHint.textContent = 'There are no Big Bounces in an Anomaly.';
        } else if (gain >= 1) {
            bounceHint.textContent = (s.bounces ?? 0) === 0 ? 'Your first bounce also gives you Strange Memory and Muscle Memory.'
                : (s.bounces ?? 0) < CONFIG.bounceBonusMax ? 'This bounce makes everything mine ' + format(CONFIG.bounceBonus) + ' times faster.'
                    : 'This bounce makes digging in the Milky Way a little faster.';
        } else if (s.runOre >= bounceGoal(s) && wait > 0) {
            bounceHint.textContent = 'Mined. The next bounce can be done in ' + Math.ceil(wait / 1000) + ' seconds'
                + (isAutoBouncing && bounceNode(s, 'autoBounce') ? ', and Auto Bounce will do it.' : '.');
        } else {
            bounceHint.textContent = 'Mine ' + format(bounceGoal(s) - s.runOre) + ' more ore in this run to bounce.';
        }
        autoBounceSwitch.hidden = !bounceNode(s, 'autoBounce') || s.anomaly !== null;
        autoBounceSwitch.classList.toggle('is-active', isAutoBouncing);
        autoBounceSwitch.setAttribute('aria-pressed', String(isAutoBouncing));
        renderBounceTree();
    }

    // The milestones: a card each, had from its number of bounces on, built again only when the count changes
    function renderBounceTree() {
        const s = saveState;
        const count = s.bounces ?? 0;
        const key = [count, s.anomaly !== null].join('|');
        if (key === bounceTreeKey) return;
        bounceTreeKey = key;
        const ids = Object.keys(CONFIG.bounceNodes);
        bounceOwned.textContent = ids.filter((id) => CONFIG.bounceNodes[id].at <= count).length + ' of ' + ids.length + ' milestones';
        bounceTreeList.replaceChildren(...ids.map((id) => {
            const node = CONFIG.bounceNodes[id];
            const isOwned = count >= node.at;
            const row = element('li', 'card miner-shop-item is-bounce' + (isOwned ? ' is-owned' : ''));
            row.append(iconBox('miner-shop-icon', node.icon));
            const info = element('div', 'miner-shop-info');
            info.append(element('span', 'miner-shop-name', node.name), element('span', 'miner-shop-text', node.text));
            const status = element('span', 'btn btn-compact btn-game btn-secondary miner-shop-btn', isOwned ? 'Had' : 'At bounce ' + node.at);
            status.setAttribute('aria-disabled', 'true');
            row.append(info, status);
            return row;
        }));
    }

    // ----- The skill tree. Built once from where the skills are ('at': [column, row]): a grid of buttons, one per
    // skill, over an SVG in the same units (one per cell) with a line from each skill back to each skill it needs. It
    // grows from left to right, a row per branch, with lines between the rows where a skill needs one from the branch
    // next to it. After that only classes change: on the buttons is-learned, is-open (can be learned now),
    // is-affordable and is-picked (the one shown over the tree), and on the lines is-lit (both ends learned) and is-open
    // (only the left one).

    const TREE_ROWS = 5;
    const BRANCH_NAMES = { core: 'Core', industry: 'Industry', hands: 'Hands', sky: 'Sky', cosmos: 'Cosmos' };
    const SVG_NS = 'http://www.w3.org/2000/svg';
    const treeNodes = {}; // skill id => its button
    const treeLines = []; // {line, from (the skill needed), to}
    const skillPanel = root.querySelector('[data-miner-skill-info]');
    const treeWrap = root.querySelector('[data-miner-tree-wrap]'); // what the panel is placed in
    const treeScroll = root.querySelector('[data-miner-tree-scroll]');

    function buildTree() {
        const columns = Math.max(...Object.values(SKILLS).map((skill) => skill.at[0])) + 1;
        tree.style.setProperty('--columns', columns);
        tree.style.setProperty('--rows', TREE_ROWS);
        const lines = document.createElementNS(SVG_NS, 'svg');
        lines.setAttribute('class', 'miner-tree-lines');
        lines.setAttribute('viewBox', '0 0 ' + columns + ' ' + TREE_ROWS);
        lines.setAttribute('preserveAspectRatio', 'none');
        lines.setAttribute('aria-hidden', 'true');
        for (const [id, skill] of Object.entries(SKILLS)) {
            for (const afterId of skill.after) {
                const line = document.createElementNS(SVG_NS, 'line');
                line.setAttribute('class', 'miner-tree-line is-' + skill.branch);
                line.setAttribute('x1', SKILLS[afterId].at[0] + 0.5);
                line.setAttribute('y1', SKILLS[afterId].at[1] + 0.5);
                line.setAttribute('x2', skill.at[0] + 0.5);
                line.setAttribute('y2', skill.at[1] + 0.5);
                lines.append(line);
                treeLines.push({ line, from: afterId, to: id });
            }
        }
        tree.append(lines);
        for (const [id, skill] of Object.entries(SKILLS)) {
            const button = element('button', 'btn btn-icon miner-skill is-' + skill.branch);
            button.type = 'button';
            button.dataset.skill = id;
            button.title = skill.name;
            button.style.gridColumn = String(skill.at[0] + 1);
            button.style.gridRow = String(skill.at[1] + 1);
            button.append(iconBox('miner-skill-icon', skill.icon));
            tree.append(button);
            treeNodes[id] = button;
        }
    }

    function renderTree() {
        if (tree.childElementCount === 0) buildTree();
        const key = state.skills.join() + '|' + state.strange + '|' + pickedSkill;
        if (key === treeKey) return;
        treeKey = key;
        for (const [id, button] of Object.entries(treeNodes)) {
            const skill = SKILLS[id];
            const isLearned = hasSkill(state, id);
            const isOpen = skillOpen(state, id);
            button.classList.toggle('is-learned', isLearned);
            button.classList.toggle('is-open', isOpen);
            button.classList.toggle('is-affordable', isOpen && state.strange >= skill.cost);
            button.classList.toggle('is-picked', id === pickedSkill);
            button.setAttribute('aria-pressed', String(id === pickedSkill));
            button.setAttribute('aria-label', skill.name + ', ' + (isLearned ? 'learned'
                : isOpen ? 'can be learned for ' + format(skill.cost) + ' Strange Matter' : 'needs the skills before it first'));
        }
        for (const { line, from, to } of treeLines) {
            line.classList.toggle('is-lit', hasSkill(state, from) && hasSkill(state, to));
            line.classList.toggle('is-open', hasSkill(state, from) && !hasSkill(state, to));
        }
        skillsOwned.textContent = state.skills.length + ' of ' + Object.keys(SKILLS).length + ' learned';
        renderSkillInfo();
    }

    // "A", "A and B", "A, B and C"
    const listText = (items) => (items.length > 1 ? items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1] : items.join(''));

    // The picked skill, over the tree next to it: what it does, what it needs and the button that learns it
    function renderSkillInfo() {
        skillPanel.hidden = pickedSkill === null;
        if (pickedSkill === null) return;
        const skill = SKILLS[pickedSkill];
        const isLearned = hasSkill(state, pickedSkill);
        const isOpen = skillOpen(state, pickedSkill);
        const missing = skill.after.filter((id) => !hasSkill(state, id)).map((id) => SKILLS[id].name);
        skillPanel.className = 'card miner-skill-info is-' + skill.branch + (isLearned ? ' is-learned' : '');
        skillInfo.icon.replaceChildren(iconBox('miner-skill-info-box', skill.icon));
        skillInfo.name.textContent = skill.name;
        skillInfo.branch.textContent = BRANCH_NAMES[skill.branch];
        skillInfo.text.textContent = skill.text;
        skillInfo.needs.textContent = isLearned ? 'Learned.'
            : missing.length > 0 ? 'Needs ' + listText(missing) + ' first.'
            : saveState.anomaly ? 'Skills can\'t be learned in an Anomaly.'
            : state.strange < skill.cost ? 'You need ' + format(skill.cost - state.strange) + ' more Strange Matter.' : '';
        skillInfo.cost.textContent = format(skill.cost) + ' Strange Matter';
        skillInfo.learn.hidden = isLearned;
        skillInfo.learn.disabled = !isOpen || state.strange < skill.cost || saveState.anomaly !== null;
        placeSkillInfo(); // its height can change with the text
    }

    // Puts the picked skill's panel over the tree beside its button: to the right of it if there's room in the tree's
    // box, else to the left, else under it (on narrow screens), and never past the box's sides. Positions are in px from
    // the box's corner (.miner-tree-wrap), which the panel is absolutely placed in. Again on resizing, scrolling the tree
    // sideways and coming back to the view (showView()).
    function placeSkillInfo() {
        if (pickedSkill === null || treeWrap.offsetParent === null) return; // nothing picked, or on another view
        const box = treeWrap.getBoundingClientRect();
        const node = treeNodes[pickedSkill].getBoundingClientRect();
        const width = skillPanel.offsetWidth;
        const height = skillPanel.offsetHeight;
        const gap = 12;
        const clamp = (value, max) => Math.max(0, Math.min(value, max));
        let left;
        let top;
        if (node.right + gap + width <= box.right) left = node.right - box.left + gap;
        else if (node.left - gap - width >= box.left) left = node.left - box.left - gap - width;
        if (left === undefined) {
            left = clamp(node.left - box.left + node.width / 2 - width / 2, box.width - width);
            top = node.bottom - box.top + gap;
        } else {
            left = clamp(left, box.width - width); // for a button scrolled out of sight
            top = clamp(node.top - box.top + node.height / 2 - height / 2, box.height - height);
        }
        skillPanel.style.left = left + 'px';
        skillPanel.style.top = top + 'px';
    }

    // Shows a skill over the tree, or closes it (null)
    function pickSkill(id) {
        pickedSkill = id;
        renderTree();
    }

    function renderAchievements() {
        achievementList.replaceChildren(...Object.entries(ACHIEVEMENTS).map(([id, achievement]) => {
            const isDone = saveState.achievements.includes(id);
            const item = element('li', 'card miner-achievement' + (isDone ? ' is-done' : ''));
            item.dataset.achievement = id;
            item.append(iconBox('miner-achievement-icon', isDone ? 'trophy' : 'lock'),
                element('span', 'miner-achievement-name', achievement.name),
                element('span', 'miner-achievement-text', achievement.text));
            item.setAttribute('aria-label', achievement.name + ': ' + achievement.text + (isDone ? ' Done.' : ' Not done yet.'));
            return item;
        }));
        for (const count of achievementCounts) count.textContent = saveState.achievements.filter((id) => ACHIEVEMENTS[id]).length + ' / ' + Object.keys(ACHIEVEMENTS).length;
    }

    function renderAchievementsUnlocked() {
        // ones this page doesn't know (from a newer version of the game, open in another tab) are left out
        const fresh = saveState.achievements.filter((id) => !announced.has(id) && ACHIEVEMENTS[id]);
        if (fresh.length === 0) return;
        for (const id of fresh) {
            announced.add(id);
            toast('trophy', 'Achievement: ' + ACHIEVEMENTS[id].name + ' - ' + ACHIEVEMENTS[id].text, 'is-achievement');
        }
        sound('achievement');
        renderAchievements();
    }

    function renderStats() {
        const rows = [
            ['Ore mined ever', format(saveState.allOre)],
            ['Ore mined this run', format(saveState.runOre)],
            ['Ore from clicks', format(saveState.clickOre)],
            ['Clicks', format(saveState.clicks)],
            ['Critical clicks', format(saveState.crits)],
            ['Comets caught', format(saveState.comets)],
            ['Diamond Comets caught', format(saveState.diamonds)],
            ...((saveState.shardsCaught ?? 0) > 0 ? [['Star Shards caught', format(saveState.shardsCaught)]] : []),
            ['Warp Jumps', format(saveState.warps)],
            ...(hasSkill(saveState, 'frequentFlyer') ? [['Warp Jumps for Frequent Flyer Miles', format(saveState.flights)]] : []),
            ...(saveState.crunches > 0 ? [
                ['Ore mined this universe', format(saveState.universeOre)],
                ['Big Crunches', format(saveState.crunches)],
                [saveState.rips > 0 ? 'Antimatter earned this multiverse' : 'Antimatter earned', format(saveState.antimatterEarned)],
            ] : []),
            ...(saveState.rips > 0 ? [
                ['Big Rips', format(saveState.rips)],
                ['Strange Matter earned', format(saveState.strangeEarned)],
                ['Skills', saveState.skills.length + ' / ' + Object.keys(SKILLS).length],
            ] : []),
            ['Buildings', format(sum(Object.values(saveState.buildings)))],
            ['Upgrades', saveState.upgrades.length + ' / ' + Object.keys(UPGRADES).length],
            ...(Object.keys(saveState.anomalies).length > 0 ? [['Anomalies finished', ANOMALY_IDS.filter((id) => saveState.anomalies[id]).length + ' / ' + ANOMALY_IDS.length]] : []),
            ...(Object.keys(saveState.anomalies).length > 0 ? [['Biggest stack finished', String(biggestStack(saveState))]] : []),
            ...(saveState.engineGiven > 0 ? [['Starbound Parts given', format(saveState.engineGiven)]] : []),
            ...(saveState.milkyWay ? [['Dug into Earth', formatKm(saveState.milkyWay.planets.earth.depth)],
                ...(saveState.milkyWay.planets.moon ? [['Dug into the Moon', formatKm(saveState.milkyWay.planets.moon.depth)]] : []),
                ...(saveState.milkyWay.planets.mars ? [['Dug into Mars', formatKm(saveState.milkyWay.planets.mars.depth)]] : []),
                ...(stat(saveState, 'boreholes') > 0 ? [['Boreholes finished', stat(saveState, 'boreholes').toLocaleString('en-US')]] : []),
                ['Human Knowledge', format(milkyStat(saveState, 'knowledge'))],
                ['Knowledge Level', String(knowledgeLevel(saveState))],
                ['Milky Way Geology from Big Crunches', prestigeStat(saveState.crunches, CONFIG.milkyCrunchStep, CONFIG.milkyCrunchCapAt)],
                ['Milky Way digging from Warp Jumps', prestigeStat(saveState.warps, CONFIG.milkyWarpStep, CONFIG.milkyWarpCapAt)]] : []),
            ['Playing since', formatDate(saveState.started)],
            ['This run started', formatDate(saveState.runStarted)],
        ];
        statList.replaceChildren(...rows.map(([name, value]) => {
            const row = element('div', 'card');
            row.append(element('dt', '', name), element('dd', '', value));
            return row;
        }));
    }

    // ----- The Skins view: how the game looks, all in one place. The asteroid skin (CONFIG.skins), the click effect
    // (the Shard Shop's effects) and, with the Starforge's perks, the sparks switch (the Crucible Seal's) and the
    // background (CONFIG.backdrops, the Hammer Head's). Each list starts with the usual look, and its cards are built like
    // the Shard Shop's; the ones not had yet say how to get them (the Shard Shop's with a button that goes there).
    // Picking one is an action like any other (apply()), so it's saved with the game.
    const skinsView = views.skins;
    const skinsPreview = root.querySelector('[data-miner-skins-preview]');
    const skinsCount = root.querySelector('[data-miner-skins-count]');
    const skinsWearing = root.querySelector('[data-miner-skins-wearing]');
    const skinsLists = Object.fromEntries([...root.querySelectorAll('[data-miner-skins-list]')].map((node) => [node.dataset.minerSkinsList, node]));
    const backdropsBox = root.querySelector('[data-miner-backdrops-box]');
    const sparksBox = root.querySelector('[data-miner-sparks-box]');
    const sparksSwitch = root.querySelector('[data-miner-sparks]');
    const EFFECT_IDS = Object.keys(SHOP).filter((id) => SHOP[id].kind === 'effect');
    // Where a skin comes from: how to get it (not had yet), or where it came from (had). The Shard Shop's say what they
    // look like instead, with their price while they're still in the shop.
    const SKIN_UNLOCK_TEXT = (unlock) => (unlock.anomaly ? 'Finish ' + ANOMALIES[unlock.anomaly].name + '.'
        : unlock.bounces ? 'Make your first Big Bounce.'
        : unlock.planet ? 'Dig to the centre of ' + PLANETS[unlock.planet].called + ' in the Milky Way.'
        : unlock.stage ? 'Comes with the ' + engineNameOf(Math.ceil(unlock.stage / CONFIG.engineStageTotal)) + '\'s ' + ENGINE_STAGES[unlock.stage - 1].name + '.'
            : 'For everyone who gives parts to the ' + engineNameOf(unlock.crew) + '\'s last stage, ' + ENGINE_STAGES[unlock.crew * CONFIG.engineStageTotal - 1].name + '.');
    const SKIN_FROM_TEXT = (unlock) => (unlock.anomaly ? 'For finishing ' + ANOMALIES[unlock.anomaly].name + '.'
        : unlock.bounces ? 'For your first Big Bounce.'
        : unlock.planet ? 'For digging to the centre of ' + PLANETS[unlock.planet].called + '.'
        : unlock.stage ? 'From the ' + engineNameOf(Math.ceil(unlock.stage / CONFIG.engineStageTotal)) + '\'s ' + ENGINE_STAGES[unlock.stage - 1].name + '.'
            : 'For giving parts to the ' + engineNameOf(unlock.crew) + '\'s last stage.');
    const shopPriceText = (id) => SHOP[id].text + ' ' + SHOP[id].cost + ' Star Shards in the Shard Shop.';
    let skinsKey = '';

    // A little rock in a skin's colours (none for the usual grey), on the same tile as the icons
    function skinTile(id) {
        const tile = element('span', 'miner-shop-icon');
        const swatch = element('span', 'miner-shop-swatch');
        if (id !== null) swatch.dataset.skin = id;
        tile.append(swatch);
        return tile;
    }

    // A card: the tile, the name and text, and a button to pick it (kind is the action: skin, effect or backdrop). One
    // not had yet gets a button to the Shard Shop if it's sold there, or a greyed-out one if not.
    function skinsCard(kind, id, name, text, tile, isOpen, isOn) {
        const row = element('li', 'card miner-shop-item is-' + kind + (isOpen ? '' : ' is-locked'));
        const info = element('div', 'miner-shop-info');
        info.append(element('span', 'miner-shop-name', name), element('span', 'miner-shop-text', text));
        const button = element('button', 'btn btn-compact btn-game btn-secondary miner-shop-btn');
        button.type = 'button';
        if (isOpen) {
            button.dataset.skinsPick = kind;
            button.dataset.skinsId = id ?? '';
            button.textContent = kind === 'skin' ? (isOn ? 'Wearing' : 'Wear') : (isOn ? 'In use' : 'Use');
            button.setAttribute('aria-label', button.textContent + ': ' + name);
            button.setAttribute('aria-pressed', String(isOn));
        } else if (id !== null && SHOP[id]) {
            button.dataset.skinsShop = '';
            button.append(iconBox('miner-shop-cost-icon', 'shard'), document.createTextNode('Shop'));
            button.setAttribute('aria-label', 'Get ' + name + ' in the Shard Shop');
        } else {
            button.textContent = 'Locked';
            button.disabled = true;
        }
        row.append(tile, info, button);
        return row;
    }

    // Built again only when something on it changes (so a button doesn't lose its focus every second)
    function renderSkins() {
        const hasBackdrops = engineEffectsOn('backdrops');
        const hasSparks = engineEffectsOn('sparks');
        const bought = saveState.bought ?? [];
        const skin = saveState.skin ?? null;
        const effect = saveState.effect ?? null;
        const backdrop = saveState.backdrop ?? null;
        sparksBox.hidden = !hasSparks;
        sparksSwitch.checked = saveState.sparks !== false;
        const open = Object.keys(SKINS).filter((id) => skinOpen(saveState, id));
        const key = [open.join(), bought.join(), skin, effect, backdrop, hasBackdrops].join('|');
        if (key === skinsKey) return;
        skinsKey = key;

        if (skin === null) delete skinsPreview.dataset.skin;
        else skinsPreview.dataset.skin = skin;
        skinsCount.textContent = String(open.length);
        skinsWearing.textContent = skin === null ? 'Your asteroid has its usual colours, which change as you mine more.'
            : 'Your asteroid is wearing ' + SKINS[skin].name + '.';

        skinsLists.skin.replaceChildren(
            skinsCard('skin', null, 'Usual', 'The asteroid\'s own colours, changing as you mine more.', skinTile(null), true, skin === null),
            ...Object.entries(SKINS).map(([id, item]) => {
                const isOpen = open.includes(id);
                const text = item.unlock.shop ? (isOpen ? SHOP[id].text : shopPriceText(id))
                    : (isOpen ? SKIN_FROM_TEXT(item.unlock) : SKIN_UNLOCK_TEXT(item.unlock)) + (item.moving ? ' Animated.' : '');
                return skinsCard('skin', id, item.name, text, skinTile(id), isOpen, skin === id);
            }));
        skinsLists.effect.replaceChildren(
            skinsCard('effect', null, 'Rock', 'Bits of rock fly off where you click.', skinTile(null), true, effect === null),
            ...EFFECT_IDS.map((id) => {
                const isOpen = bought.includes(id);
                return skinsCard('effect', id, SHOP[id].name, isOpen ? SHOP[id].text : shopPriceText(id), iconBox('miner-shop-icon', SHOP[id].icon), isOpen, effect === id);
            }));
        backdropsBox.hidden = !hasBackdrops;
        if (hasBackdrops) {
            skinsLists.backdrop.replaceChildren(...[[null, { name: 'Usual' }], ...Object.entries(BACKDROPS)].map(([id, item]) => {
                const tile = element('span', 'miner-shop-icon miner-skins-backdrop');
                if (id !== null) tile.dataset.backdrop = id;
                return skinsCard('backdrop', id, item.name, id === null ? 'The site\'s own dark background.' : 'Soft light behind the whole game.', tile, true, backdrop === id);
            }));
        }
    }

    skinsView.addEventListener('click', (event) => {
        if (event.target.closest('[data-skins-shop]')) {
            history.pushState(null, '', menu.querySelector('[data-miner-view-link="shop"]').href);
            showView('shop');
            return;
        }
        const button = event.target.closest('[data-skins-pick]');
        if (!button || button.getAttribute('aria-pressed') === 'true') return;
        const kind = button.dataset.skinsPick;
        const id = button.dataset.skinsId;
        if (!act({ type: kind, id: id || null })) return;
        sound('buy');
        renderSkins();
        renderStage();
        renderComet(); // a comet in the skin's colours, with the Slag Channels' perk
        saveSoon();
        // The cards were built again, so the focus goes back to the one picked
        skinsView.querySelector('[data-skins-pick="' + kind + '"][data-skins-id="' + id + '"]')?.focus();
    });
    sparksSwitch.addEventListener('change', () => {
        if (act({ type: 'sparks', on: sparksSwitch.checked })) saveSoon();
        renderSkins();
    });

    // ----- The Milky Way view (the rules are in "The Milky Way" further up): Earth to click, its numbers, the drills, the
    // layers' perks and the atom. Everything in it is the player's own game's (saveState), never an Anomaly's, and while
    // the player is in an Anomaly it all waits (the buttons are off). Also the unlock card in the Dark Matter view.

    // A distance for people: cm under a metre, metres under a km, then km
    function formatKm(km) {
        const trim = (number, decimals) => number.toLocaleString('en-US', { maximumFractionDigits: decimals });
        if (km < 0.001) return trim(km * 100000, 1) + ' cm';
        if (km < 1) return trim(km * 1000, 1) + ' m';
        return trim(km, km < 100 ? 2 : 0) + ' km';
    }

    // What a layer perk or an electron does, for value of it (times: a perk's multiplier; target: the one planet an
    // electron digs faster)
    function milkyEffectText(type, value, times, target) {
        const percent = Number((value * 100).toFixed(1));
        switch (type) {
            case 'currency': return '+' + percent + '% of every planet\'s finds for each km';
            case 'dig': return '+' + percent + '% digging speed' + (target ? ' on ' + PLANETS[target].called : '');
            case 'strangeGain': return '+' + percent + '% Strange Matter from each Big Rip';
            case 'cometStay': return 'Comets stay ' + Number((value / 1000).toFixed(1)) + ' seconds longer';
            case 'awayDig': return times !== undefined ? 'Digging goes ' + times + ' times as fast while you\'re away'
                : 'drills dig ' + Number((value * CONFIG.drillAway * 100).toFixed(1)) + '% more of their full speed while you\'re away';
            case 'boreholeDig': return '+' + percent + '% digging speed for each borehole finished';
            case 'knowledge': return '+' + percent + '% Human Knowledge';
            case 'storm': return percent + '% shorter dust storms';
            default: return '';
        }
    }

    // A price in the planets' currencies: "500 Geology"
    const milkyCostText = (costs) => Object.entries(costs).map(([planetId, cost]) => format(cost) + ' ' + PLANETS[planetId].currency).join(' and ');

    // ----- The drills' cards and their skill trees (HBHUB_MINER_DRILL_TREE, the same for every drill)

    const TREE_LINES = { cap: 'More drills', speed: 'Faster', click: 'Clicks', cheap: 'Cheaper', synergy: 'Special', rich: 'Special', ability: 'Ability', ultimate: 'Ultimate' };
    const TREE_ICONS = { cap: 'treeCap', speed: 'treeSpeed', click: 'treeClick', cheap: 'treeCheap', synergy: 'treeSynergy', rich: 'treeRich', ability: 'treeAbility', ultimate: 'treeUltimate' };
    // Where each node sits in the tree's 780 × 520 drawing, and the drill itself (root) at the top: the four lines of
    // three, Teamwork and Rich Seams at the sides, the ability's diamond in the middle and the Master hexagon at the bottom
    const TREE_PLACES = {
        root: [390, 50], cap1: [170, 150], cap2: [170, 260], cap3: [170, 370], speed1: [280, 150], speed2: [280, 260], speed3: [280, 370],
        click1: [500, 150], click2: [500, 260], click3: [500, 370], cheap1: [610, 150], cheap2: [610, 260], cheap3: [610, 370],
        synergy: [60, 260], rich: [720, 260], ability: [390, 260], ultimate: [390, 470],
    };
    const TREE_SHAPES = { synergy: 'is-circle', rich: 'is-circle', ability: 'is-diamond', ultimate: 'is-hexagon' };
    let drillsKey = '';
    let drillsPlanet = 'earth'; // the planet whose drills the cards are
    let treePlanet = 'earth'; // the planet of the drill whose tree is open
    let treeDrill = null; // the drill whose tree is open
    let treePicked = 'cap1'; // the node described next to it
    let drillTreeKey = '';

    // A node's name for a drill: the diamond is called after the drill's ability, the hexagon after the drill
    function nodeName(planetId, drillId, nodeId) {
        const drill = PLANETS[planetId].drills[drillId];
        if (nodeId === 'ability') return ABILITIES[drill.ability].name;
        if (nodeId === 'ultimate') return 'Master ' + drill.name;
        return TREE[nodeId].name;
    }

    // An ability's time: "30 seconds", "5 minutes", "8 hours"
    const abilityTime = (ms) => (ms < 120000 ? Math.round(ms / 1000) + ' seconds' : formatDuration(ms));

    function nodeText(planetId, drillId, nodeId) {
        const drill = PLANETS[planetId].drills[drillId];
        const node = TREE[nodeId];
        if (node.type === 'cap') return 'Room for up to ' + node.value + ' ' + drill.plural + '.';
        if (node.type === 'ability') {
            const ability = ABILITIES[drill.ability];
            return ability.text + ' Used with its button on the ' + drill.name + ' card, then ready again '
                + abilityTime(ability.cooldown) + ' after it started.';
        }
        return node.text;
    }

    // What a click on the planet digs (hbHubMinerDigClicks()), before the hardness
    function clickKm(s, planetId) {
        let km = CONFIG.earthClickKm;
        for (const drillId of Object.keys(PLANETS[planetId].drills)) {
            km += drillOutput(s, planetId, drillId) * (1 + treeCount(s, planetId, drillId, 'click') * TREE.click1.value);
        }
        let times = hasCleared(s, 'handsOnly') ? CONFIG.clearedDigClicks : 1; // as a dig does it
        for (const [abilityId, ability] of Object.entries(ABILITIES)) {
            if (ability.planet === planetId && ability.type === 'clicks' && abilityOn(s, abilityId)) times *= ability.value;
        }
        return km * digFactor(s, planetId) * times;
    }

    // An ability's button: what it says, and whether it can be used now
    function abilityState(abilityId, inAnomaly) {
        const ability = ABILITIES[abilityId];
        const at = saveState.milkyWay.abilities?.[abilityId];
        const now = saveState.tick;
        if (at !== undefined && now < at + ability.ms) return { text: ability.name + ': ' + formatClock(at + ability.ms - now) + ' left', canUse: false, isOn: true };
        if (at !== undefined && now < at + ability.cooldown) return { text: ability.name + ': ready in ' + formatClock(at + ability.cooldown - now), canUse: false, isOn: false };
        return { text: 'Use ' + ability.name, canUse: !inAnomaly, isOn: false };
    }

    // The drills' cards for a planet (s: the game, with the planet in it, viewState()): owned out of the cap, how fast
    // they dig, the tree's progress, Buy (or Unlock) and Skill tree, and the ability's button once its node is bought.
    // Built again only when something on them changes; the ability buttons' clocks are put in every time.
    function renderDrills(planetId, s, inAnomaly, isDone, hard) {
        drillsPlanet = planetId;
        const planet = s.milkyWay.planets[planetId];
        const factor = digFactor(s, planetId);
        const rows = Object.entries(PLANETS[planetId].drills).map(([id, drill]) => {
            const isUnlocked = planet.unlocked.includes(id);
            const cap = drillCap(s, planetId, id);
            const cost = isUnlocked ? drillCost(s, planetId, id) : drill.unlock;
            const isFull = isUnlocked && planet.drills[id] >= cap;
            const canBuy = !inAnomaly && !isDone && !isFull && canPay(s, { [planetId]: cost });
            return {
                id, drill, isUnlocked, cap, cost, isFull, canBuy, owned: planet.drills[id], nodes: planet.tree[id].length,
                speed: formatKm(drillOutput(s, planetId, id) * factor * hard * 3600),
                ability: planet.tree[id].includes('ability') ? drill.ability : null,
            };
        });
        const key = JSON.stringify([planetId, rows.map((row) => [row.isUnlocked, row.cap, row.cost, row.canBuy, row.owned, row.speed, row.nodes]), inAnomaly, isDone, notation]);
        if (key !== drillsKey) {
            drillsKey = key;
            drillList.replaceChildren(...rows.map((row) => {
                const card = element('li', 'card miner-drill-card' + (row.isUnlocked ? '' : ' is-locked') + (row.canBuy ? ' is-affordable' : ''));
                const head = element('div', 'miner-drill-head');
                const title = element('div', 'miner-drill-title');
                title.append(element('span', 'miner-drill-name', row.drill.name),
                    element('span', 'miner-drill-owned', row.isUnlocked ? row.owned + ' / ' + row.cap : 'Locked'));
                head.append(iconBox('miner-drill-icon', row.isUnlocked ? row.drill.icon : 'lock'), title);
                card.append(head);
                if (row.isUnlocked) {
                    const bar = element('progress', 'miner-drill-bar');
                    bar.max = row.cap;
                    bar.value = row.owned;
                    bar.setAttribute('aria-label', row.owned + ' of ' + row.cap + ' ' + row.drill.plural);
                    card.append(bar,
                        element('span', 'miner-drill-rate', row.owned > 0 ? 'Together they dig ' + row.speed + ' an hour here' : row.drill.text),
                        element('span', 'miner-drill-upgrades', row.nodes + ' of ' + Object.keys(TREE).length + ' upgrades'));
                } else {
                    card.append(element('span', 'miner-drill-rate', row.drill.text));
                }
                if (row.ability) {
                    const use = element('button', 'btn miner-drill-ability');
                    use.type = 'button';
                    use.dataset.drillAbility = row.ability;
                    use.append(iconBox('miner-drill-ability-icon', 'treeAbility'), element('span', '', ''));
                    card.append(use);
                }
                const buttons = element('div', 'miner-drill-buttons');
                const buy = element('button', 'btn miner-drill-buy', !row.isUnlocked ? 'Unlock for ' + format(row.cost) + ' ' + PLANETS[planetId].currency
                    : row.isFull ? 'Full (' + row.cap + ')' : 'Buy for ' + format(row.cost) + ' ' + PLANETS[planetId].currency);
                buy.type = 'button';
                buy.disabled = !row.canBuy;
                buy.dataset[row.isUnlocked ? 'drillBuy' : 'drillUnlock'] = row.id;
                const tree = element('button', 'btn btn-secondary miner-drill-tree', 'Skill tree');
                tree.type = 'button';
                tree.dataset.drillTree = row.id;
                tree.setAttribute('aria-label', row.drill.name + ' skill tree');
                buttons.append(buy, tree);
                card.append(buttons);
                return card;
            }));
        }
        for (const button of drillList.querySelectorAll('[data-drill-ability]')) {
            const ability = abilityState(button.dataset.drillAbility, inAnomaly || isDone);
            button.lastChild.textContent = ability.text;
            button.disabled = !ability.canUse;
            button.classList.toggle('is-on', ability.isOn);
        }
    }

    // The open skill tree: the nodes (owned, ready or locked), the lines between them, and the picked one's details
    function renderDrillTree() {
        if (!drillTreePopup.open || treeDrill === null || !saveState?.milkyWay) return;
        const planetId = treePlanet;
        const s = viewState(planetId);
        const planet = s.milkyWay.planets[planetId];
        const drill = PLANETS[planetId].drills[treeDrill];
        const tree = planet.tree[treeDrill];
        const inAnomaly = saveState.anomaly !== null;
        const isDone = planetDone(s, planetId);
        const nodeIds = Object.keys(TREE);
        const canAfford = nodeIds.map((nodeId) => canPay(s, { [planetId]: nodeCost(planetId, treeDrill, nodeId) }));
        const key = JSON.stringify([planetId, treeDrill, treePicked, tree, planet.drills[treeDrill], planet.unlocked, canAfford, inAnomaly, isDone, notation]);
        if (key === drillTreeKey) return;
        drillTreeKey = key;

        drillTreeTitle.textContent = drill.name + ' skill tree';
        drillTreeSub.textContent = tree.length + ' of ' + nodeIds.length + ' upgrades. They only make ' + drill.plural + ' better. Rows open at '
            + CONFIG.treeRows.join(', ') + ' owned.';
        const place = (nodeId, node) => {
            node.style.setProperty('left', (TREE_PLACES[nodeId][0] / 780 * 100) + '%');
            node.style.setProperty('top', (TREE_PLACES[nodeId][1] / 520 * 100) + '%');
        };

        const rootBox = element('div', 'miner-tree-root');
        rootBox.append(iconBox('miner-tree-root-icon', drill.icon), element('span', '', drill.name + ' × ' + planet.drills[treeDrill]));
        place('root', rootBox);
        const labels = ['cap', 'speed', 'click', 'cheap'].map((line) => {
            const label = element('span', 'miner-tree-label', TREE_LINES[line]);
            label.style.setProperty('left', (TREE_PLACES[line + '1'][0] / 780 * 100) + '%');
            label.style.setProperty('top', (102 / 520 * 100) + '%');
            return label;
        });
        const nodes = nodeIds.map((nodeId) => {
            const isOwned = tree.includes(nodeId);
            const isReady = !isOwned && nodeOpen(s, planetId, treeDrill, nodeId);
            const button = element('button', 'btn btn-icon miner-tree-node ' + (TREE_SHAPES[nodeId] ?? 'is-square')
                + (isOwned ? ' is-owned' : isReady ? ' is-ready' : ' is-locked') + (nodeId === treePicked ? ' is-picked' : ''));
            button.type = 'button';
            button.dataset.treeNode = nodeId;
            button.setAttribute('aria-label', nodeName(planetId, treeDrill, nodeId) + (isOwned ? ', owned' : isReady ? ', ready to buy' : ', locked'));
            button.setAttribute('aria-pressed', String(nodeId === treePicked));
            button.append(iconBox('miner-tree-node-icon', TREE_ICONS[TREE[nodeId].type]));
            place(nodeId, button);
            return button;
        });
        // The lines: from the drill to each line's first node, and from every node to the ones it needs
        const svgLine = (from, to, isOwned) => {
            const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
            line.setAttribute('x1', String(TREE_PLACES[from][0]));
            line.setAttribute('y1', String(TREE_PLACES[from][1]));
            line.setAttribute('x2', String(TREE_PLACES[to][0]));
            line.setAttribute('y2', String(TREE_PLACES[to][1]));
            line.setAttribute('class', isOwned ? 'is-owned' : '');
            return line;
        };
        const lines = [];
        for (const nodeId of nodeIds) {
            const needs = TREE[nodeId].needs.length > 0 ? TREE[nodeId].needs : ['root'];
            for (const needId of needs) lines.push(svgLine(needId, nodeId, tree.includes(nodeId)));
        }
        drillTreeLines.replaceChildren(...lines);
        drillTreeCanvas.replaceChildren(drillTreeLines, rootBox, ...labels, ...nodes);

        // The picked node
        const node = TREE[treePicked];
        const isOwned = tree.includes(treePicked);
        const isReady = !isOwned && nodeOpen(s, planetId, treeDrill, treePicked);
        const cost = nodeCost(planetId, treeDrill, treePicked);
        const kind = TREE_LINES[node.type] + (['cap', 'speed', 'click', 'cheap'].includes(node.type) ? ', row ' + node.row : '');
        const needs = node.needs.map((needId) => nodeName(planetId, treeDrill, needId));
        needs.push(CONFIG.treeRows[node.row - 1] + ' ' + drill.plural + ' (you have ' + planet.drills[treeDrill] + ')');
        if (!planet.unlocked.includes(treeDrill)) needs.unshift(drill.name + ' unlocked');
        const details = element('dl', 'miner-tree-details');
        details.append(element('dt', '', 'Cost'), element('dd', '', format(cost) + ' ' + PLANETS[planetId].currency),
            element('dt', '', 'Needs'), element('dd', '', needs.join(', ')));
        const buy = element('button', 'btn miner-tree-buy', isOwned ? 'Owned' : isReady ? 'Buy for ' + format(cost) + ' ' + PLANETS[planetId].currency : 'Locked');
        buy.type = 'button';
        buy.dataset.treeBuy = treePicked;
        buy.disabled = isOwned || !isReady || inAnomaly || isDone || !canPay(s, { [planetId]: cost });
        drillTreeInfo.replaceChildren(element('span', 'miner-tree-kind', kind), element('h3', 'miner-tree-name', nodeName(planetId, treeDrill, treePicked)),
            element('p', 'miner-tree-text', nodeText(planetId, treeDrill, treePicked)), details, buy);
    }

    function openTree(drillId) {
        treePlanet = drillsPlanet;
        treeDrill = drillId;
        const tree = viewState(treePlanet).milkyWay.planets[treePlanet].tree[drillId];
        treePicked = tree.length > 0 ? Object.keys(TREE).find((nodeId) => !tree.includes(nodeId)) ?? 'ultimate' : 'cap1';
        drillTreeKey = '';
        drillTreePopup.showModal();
        renderDrillTree();
    }

    // ----- The Milky Way scene (data-mw-* in index.php, 12 Dec 2026): the solar system with three zoom levels, the whole
    // Solar System, one planet with its card, and Earth's inside as an opened wedge with the shaft at the depth dug, and
    // one camera flying between them. The SVG is the world, in its own units (the Sun at 0,0, Earth at 86,51.6 with a
    // radius of 9), and the camera is the one transform on data-mw-cam: {x, y, s}, the world point at the scene's middle
    // and how many px a unit is. The HTML over it (labels, buttons, the card, the depth panel, the menu) is placed from
    // the camera too. It only reads saveState and never changes the game: digging is earthButton's click, further down.
    //
    // Drawing: one requestAnimationFrame loop (mwTick()) that only runs while something moves (a flight, the camera
    // following the drill head, Earth turning, a "+X km" rising, the drill head shaking) and while the view can be seen.
    // Each frame only sets transforms, opacities and a few SVG attributes, and only the ones that changed (mwAttr()); the
    // text is written by mwRender() when renderMilkyWay() runs, and only when it's different. Nothing is built again.

    const MILKY_WHEEL_ZOOM = true; // the mouse wheel flies between the levels (when there's one to go to); false: clicks only
    const MW_LEVELS = ['system', 'planet', 'inside'];
    const MW_MIDDLE = 300; // the scene is 600 px tall (CSS): the y of its middle
    const MW_NARROW = 860; // narrower than this (px), the small-screen layout
    const MW_GAUGE = 320; // the depth gauge's height (CSS), px
    const MW_ORDER = ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'];
    // Each planet that can be dug, as drawn (its data-mw-globe in index.php). section: how far from the centre (a share of
    // the radius) each depth (km) is, straight between these. Not to scale on purpose: Earth's real crust (35 km of
    // 6,371) would be a hairline, so it gets the outer 12%. slices: the wedge's coloured pieces (data-mw-slice), from
    // their top (km). colours: each layer's on the depth gauge.
    const MW_INSIDE = {
        earth: {
            section: [[0, 1], [35, 0.88], [2890, 0.55], [5150, 0.3], [6371, 0]],
            slices: { crust: 0, upper: 35, lower: 660, outer: 2890, inner: 5150 },
            colours: { crust: '#8a735f', mantle: '#d96a35', outerCore: '#f2902f', innerCore: '#ffd36b' },
        },
        moon: {
            section: [[0, 1], [40, 0.9], [1250, 0.4], [1400, 0.3], [1500, 0.2], [1737, 0]],
            slices: { crust: 0, mantle: 40, partialMelt: 1250, outerCore: 1400, innerCore: 1500 },
            colours: { crust: '#a9abb2', mantle: '#7b736b', partialMelt: '#c0693c', outerCore: '#f2902f', innerCore: '#ffd36b' },
        },
        mars: {
            section: [[0, 1], [50, 0.9], [1550, 0.5], [1700, 0.42], [3390, 0]],
            slices: { crust: 0, mantle: 50, moltenLayer: 1550, core: 1700 },
            colours: { crust: '#b5532e', mantle: '#8a4a32', moltenLayer: '#d9622b', core: '#f2902f' },
        },
    };
    // What each layer is like, for the hardness under the layer chip (with how fast the drills dig there, from 'hard')
    const MW_LAYER_WORDS = { mantle: 'Harder rock', partialMelt: 'Partly molten rock', outerCore: 'Liquid iron', innerCore: 'Solid iron under huge pressure',
        moltenLayer: 'Molten rock', core: 'Liquid iron, full of sulphur' };
    const MW_SPEED_WORDS = { 2: 'half speed', 5: 'a fifth of the speed', 10: 'a tenth of the speed', 20: 'a twentieth of the speed',
        50: 'a fiftieth of the speed', 100: 'a hundredth of the speed' };
    const MW_FLOATS = 6; // "+X km" floats on screen at once at most (the oldest one is used again)
    const MW_HOLES = 12; // finished boreholes drawn at most (as shafts in the wedge and rigs round the globe), then "+N"
    // Where the small rigs stand round the globe (degrees, 0 = right, 90 = down), away from the main rig and the wedge
    const MW_RIG_ANGLES = [245, 215, 185, 155, 125, 95, 65, 35, 230, 200, 170, 140];

    const mwFind = (name) => mwScene.querySelector('[data-mw-' + name + ']');
    const mwPlanets = JSON.parse(mwScene.dataset.mwPlanets); // id => {name, x, y, r, fit?, inName?, fact, status}
    const MW_EARTH = mwPlanets.earth;
    const mwEls = {
        svg: mwFind('svg'), cam: mwFind('cam'), stars: mwFind('stars'), land: mwFind('land'), clouds: mwFind('clouds'),
        labels: mwFind('labels'), hits: mwFind('hits'), earthHit: mwFind('earth-hit'), moonRing: mwFind('moon-ring'),
        moonTag: mwFind('moon-tag'), moonHead: mwFind('moon-head'), moonSub: mwFind('moon-sub'), digHint: mwFind('dig-hint'),
        floats: mwFind('floats'), card: mwFind('card'), cardName: mwFind('card-name'), cardFact: mwFind('card-fact'),
        cardStatus: mwFind('card-status'), cardStatusText: mwFind('card-status-text'), cardNext: mwFind('card-next'),
        cardEnter: mwFind('card-enter'), cardProgress: mwFind('card-progress'), cardProgressFill: mwFind('card-progress-fill'),
        backEarth: mwFind('back-earth'), panel: mwFind('panel'), depth: mwFind('depth'),
        chip: mwFind('chip'), hard: mwFind('hard'), gauge: mwFind('gauge'), bar: mwFind('bar'), next: mwFind('next'),
        toast: mwFind('toast'), toastTitle: mwFind('toast-title'), toastText: mwFind('toast-text'), hint: mwFind('hint'),
        rail: Object.fromEntries([...mwScene.querySelectorAll('.miner-mw-rail [data-mw-go]')].map((node) => [node.dataset.mwGo, node])),
        railPlanet: mwFind('rail-planet'), railInside: mwFind('rail-inside'),
        holesCount: mwFind('holes-count'),
        holesExtra: mwFind('holes-extra'),
        borehole: mwFind('borehole'), stormLine: mwFind('storm-line'), storm: mwFind('storm'),
        drillsText: milkyView.querySelector('[data-mw-drills-text]'), perkText: milkyView.querySelector('[data-mw-perk-text]'),
        perkBar: milkyView.querySelector('[data-mw-perk-bar]'), perkLeft: milkyView.querySelector('[data-mw-perk-left]'),
        atomText: milkyView.querySelector('[data-mw-atom-text]'), atomElectrons: milkyView.querySelectorAll('[data-mw-atom-electron]'),
        atomShells: milkyView.querySelectorAll('[data-mw-atom-shell]'),
        currencies: [...milkyView.querySelectorAll('[data-mw-currency]')],
    };
    // Each planet that can be dug, as drawn (data-mw-globe): its clip (the "pac-man"), air, wedge, finished boreholes,
    // shaft, drill head and sparks, all in Earth's units (a radius of 9) inside the planet's own group. The boreholes'
    // pieces are made here for every globe, so a new planet's drawing needs none of them: the finished shafts (a path
    // at the end of its wedge) and their small rigs round the surface with "+N" (just before its main rig).
    const MW_SVG = 'http://www.w3.org/2000/svg';
    const mwSvg = (name, attributes) => {
        const node = document.createElementNS(MW_SVG, name);
        for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
        return node;
    };
    const mwGlobes = Object.fromEntries([...mwScene.querySelectorAll('[data-mw-globe]')].map((globe) => {
        const id = globe.dataset.mwGlobe;
        const find = (name) => globe.querySelector('[data-mw-' + name + ']');
        const holes = mwSvg('path', { class: 'miner-mw-holes' });
        find('cut').append(holes);
        const rigs = mwSvg('path', {});
        const rigsMore = mwSvg('text', { class: 'miner-mw-rigs-more', x: '-10.6', y: '7.6' });
        const rigGroup = mwSvg('g', { class: 'miner-mw-rigs' });
        rigGroup.append(rigs, rigsMore);
        globe.insertBefore(rigGroup, globe.querySelector('.miner-mw-rig'));
        return [id, {
            pac: mwScene.querySelector('[data-mw-pac="' + id + '"]'), air: find('air'), cut: find('cut'), shaft: find('shaft'),
            arcs: find('arcs'), edges: find('edges'), head: find('head'), sparks: find('sparks'), holes, rigs, rigsMore,
            shafts: 0, // the boreholes finished before the one the shaft shows (each a shaft and a rig, MW_HOLES at most)
            shaftLines: globe.querySelectorAll('[data-mw-shaft-line]'), sparkDots: globe.querySelectorAll('[data-mw-spark]'),
            slices: Object.fromEntries([...globe.querySelectorAll('[data-mw-slice]')].map((node) => [node.dataset.mwSlice, node])),
        }];
    }));
    const mw = {
        W: 0, // the scene's width in px (0 while it can't be seen)
        level: 'system', planet: 'earth', // where the camera is, or is flying to
        cam: null, flight: null, // {from, to, t0, dur, fromLevel, toLevel} while flying
        t: 1, open: 0, // how far through the flight, and how open the planet's wedge is (0 to 1)
        depth: 0, rot: 0, // the shown planet's depth (km, mwShown()), and how far Earth's land has turned (0 to 18, one copy of it)
        raf: 0, last: 0, lastDig: -1e9, hinted: false, wheelAt: 0, toastTimer: 0,
        floats: [], floatId: 0, // the "+X km" floats: {id, t, text, node}
    };

    // Writes only what changed, so a frame touches nothing it doesn't have to. Kept per node in a WeakMap.
    const mwDone = new WeakMap();
    function mwSame(node, key, value) {
        let done = mwDone.get(node);
        if (!done) mwDone.set(node, done = {});
        if (done[key] === value) return true;
        done[key] = value;
        return false;
    }
    const mwAttr = (node, name, value) => { if (!mwSame(node, '@' + name, value)) node.setAttribute(name, value); };
    const mwStyle = (node, name, value) => { if (!mwSame(node, name, value)) node.style[name] = value; };
    const mwText = (node, text) => { if (!mwSame(node, '#text', text)) node.textContent = text; };
    // Shown at an opacity, and only usable (inert off) once it's fully there and nothing's flying
    function mwShow(node, alpha, usable) {
        mwStyle(node, 'opacity', alpha.toFixed(3));
        const hidden = alpha === 0;
        if (node.hidden !== hidden) node.hidden = hidden;
        if (node.inert !== !usable) node.inert = !usable;
    }

    const mwSmooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    // A planet that can be dug and is open (dug into yet or not: the first click puts it in the save, planetStart())
    const mwCanDig = (planetId) => MW_INSIDE[planetId] !== undefined && PLANETS[planetId] !== undefined && !!saveState?.milkyWay
        && planetOpen(saveState, planetId);
    // The planet the page shows (its depth panel, drills, trees and perks): the one the scene is on if it can be dug,
    // otherwise Earth
    const mwShown = () => (mwCanDig(mw.planet) ? mw.planet : 'earth');
    const mwDepthOf = (planetId) => (saveState?.milkyWay?.planets[planetId] ? digDepth(saveState, planetId) : 0);
    const mwN = (value) => value.toFixed(4);
    const mwPx = (value) => value.toFixed(1) + 'px';
    const mwInside = (planetId) => (MW_INSIDE[planetId] ? planetId : 'earth');
    // the gauge's scale for a planet, 0 to 1
    const mwLog = (depth, planetId = mw.planet) => Math.log10(1 + depth) / Math.log10(1 + planetEnd(mwInside(planetId)));

    // How far from a planet's centre a depth is drawn, as a share of the radius
    function mwShare(depth, planetId = mw.planet) {
        const section = MW_INSIDE[mwInside(planetId)].section;
        for (let i = 1; i < section.length; i++) {
            const [toKm, toShare] = section[i];
            const [fromKm, fromShare] = section[i - 1];
            if (depth <= toKm) return fromShare + (toShare - fromShare) * (depth - fromKm) / (toKm - fromKm);
        }
        return 0;
    }

    // Where the camera goes for a level (the design's framing): the planet left of the middle with its card beside it,
    // or inside, the drill head a little left of the middle, zooming out slowly with depth
    function mwCamFor(level, planetId, depth, W) {
        const wide = W >= MW_NARROW;
        const cx = W / 2;
        const aim = (wx, wy, s, tx, ty) => ({ x: wx - (tx - cx) / s, y: wy - (ty - MW_MIDDLE) / s, s });
        if (level === 'system') {
            const s = wide ? Math.min(1.05, (W - 233) / 674) : Math.max(0.55, Math.min(1.05, (W - 32) / 674));
            const sunX = wide ? Math.min(cx - 26, W - 217 - 380 * s) : (W - 674 * s) / 2 + 294 * s;
            return aim(0, 10, s, sunX, wide ? MW_MIDDLE : 250);
        }
        const p = mwPlanets[planetId] ?? MW_EARTH;
        const fit = p.fit ?? p.r;
        const isEarth = planetId === 'earth';
        if (level === 'planet') {
            if (wide) {
                const pr = isEarth ? Math.max(80, Math.min(150, (W - 616) / 2.878)) : 150;
                const lo = 318 + pr;
                const hi = isEarth ? W - 298 - 1.878 * pr : W - 212 - pr;
                return aim(p.x, p.y, pr / fit, Math.min(Math.max(cx - 90, lo), Math.max(lo, hi)), MW_MIDDLE);
            }
            const pr = Math.min(110, W * 0.22);
            return aim(p.x, p.y, pr / fit, isEarth ? Math.max(pr + 22, cx - 0.583 * pr) : cx, 150);
        }
        // Inside: the same framing for every planet, as it's drawn in Earth's units made smaller (size: how much)
        const g = mwPlanets[mwInside(planetId)];
        const size = g.r / MW_EARTH.r;
        const k = mwLog(depth, planetId);
        const base = (78 + (34 - 78) * k * k * (3 - 2 * k)) / size;
        const headY = g.y - g.r * mwShare(depth, planetId);
        if (wide) return { x: g.x + 2 * size, y: headY + 1.2 * size, s: base };
        return aim(g.x, headY, base * Math.max(0.3, W / 1180) ** 0.6, W * 0.36, 230);
    }

    // ----- Built once: the stars, the planets' labels and buttons, the floats and the depth gauge

    // 170 stars from a fixed seed, as three paths of dots (dim, mid, bright)
    {
        let seed = 7;
        const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        const paths = ['', '', ''];
        for (let i = 0; i < 170; i++) {
            const x = -110 + next() * 1400;
            const y = -100 + next() * 800;
            const roll = next();
            paths[roll < 0.62 ? 0 : roll < 0.9 ? 1 : 2] += 'M' + x.toFixed(1) + ' ' + y.toFixed(1) + 'h0.01';
        }
        mwScene.querySelectorAll('[data-mw-star]').forEach((path) => path.setAttribute('d', paths[Number(path.dataset.mwStar)]));
    }

    const mwLabels = {};
    const mwHits = {};
    for (const id of MW_ORDER) {
        const planet = mwPlanets[id];
        const label = element('div', 'miner-mw-label' + (id === 'earth' ? ' is-here is-kept' : id === 'mars' ? ' is-kept' : ''));
        label.append(element('div', 'miner-mw-label-name', planet.name));
        if (id === 'earth' || id === 'mars') label.append(element('div', 'miner-mw-label-sub', id === 'earth' ? 'You are digging here' : 'After the Moon'));
        mwEls.labels.append(label);
        mwLabels[id] = label;
        const hit = element('button', 'miner-mw-hit');
        hit.type = 'button';
        hit.dataset.mwFly = id;
        hit.setAttribute('aria-label', 'Fly to ' + planet.name);
        mwEls.hits.append(hit);
        mwHits[id] = hit;
    }
    for (let i = 0; i < MW_FLOATS; i++) {
        const node = element('div', 'miner-mw-float');
        node.hidden = true;
        mwEls.floats.append(node);
    }

    // The gauge: the layers as bands, then a tick, a lead line and a label for the surface and each landmark
    // (CONFIG.landmarks, the same list as the toasts), the labels pushed apart to 16 px at least, and the marker. Built
    // for the planet shown, and again when that changes (mwRender()).
    const mwMarks = [];
    let mwMarker = null;
    let mwBarMarker = null;
    let mwGaugeFor = null; // the planet it's built for
    function mwBuildGauge(planetId) {
        mwGaugeFor = planetId;
        mwEls.gauge.replaceChildren();
        mwEls.bar.replaceChildren();
        mwMarks.length = 0;
        let top = 0;
        const layers = Object.entries(PLANETS[planetId].layers);
        const track = element('div', 'miner-mw-bar-track');
        layers.forEach(([layerId, layer], index) => {
            const y0 = MW_GAUGE * mwLog(top, planetId);
            const y1 = MW_GAUGE * mwLog(layer.to, planetId);
            const band = element('div', 'miner-mw-band' + (index === layers.length - 1 ? ' is-last' : ''));
            band.style.top = mwPx(y0);
            band.style.height = mwPx(y1 - y0);
            band.style.background = MW_INSIDE[planetId].colours[layerId] ?? '#888';
            mwEls.gauge.append(band);
            const piece = element('div');
            piece.style.flex = '0 0 ' + (100 * (mwLog(layer.to, planetId) - mwLog(top, planetId))).toFixed(2) + '%';
            piece.style.background = band.style.background;
            track.append(piece);
            top = layer.to;
        });
        mwBarMarker = element('div', 'miner-mw-bar-marker');
        mwEls.bar.append(track, mwBarMarker);

        const points = [{ depth: 0, label: 'Surface, 0 km' }, ...(CONFIG.landmarks[planetId] ?? [])].map((landmark) => ({
            depth: landmark.depth, text: landmark.label, y: MW_GAUGE * mwLog(landmark.depth, planetId),
        }));
        points.forEach((point, i) => { point.ly = i === 0 ? point.y : Math.max(point.y, points[i - 1].ly + 16); });
        points.at(-1).ly = Math.min(points.at(-1).ly, MW_GAUGE);
        for (let i = points.length - 2; i >= 0; i--) points[i].ly = Math.min(points[i].ly, points[i + 1].ly - 16);
        for (const point of points) {
            const mark = element('div', 'miner-mw-mark');
            const tick = element('div', 'miner-mw-tick');
            tick.style.top = mwPx(point.y - 0.5);
            const lead = element('div', 'miner-mw-lead');
            lead.style.top = mwPx(Math.min(point.y, point.ly));
            lead.style.height = mwPx(Math.abs(point.ly - point.y));
            const label = element('div', 'miner-mw-mark-label', point.text);
            label.style.top = mwPx(point.ly - 8);
            mark.append(tick, lead, label);
            mwEls.gauge.append(mark);
            mwMarks.push([point.depth, mark]);
        }
        mwMarker = element('div', 'miner-mw-marker');
        mwEls.gauge.append(mwMarker);
    }

    // ----- What changes with the game (from renderMilkyWay()): the depth panel, the card's words, the cards under the scene

    function mwLayerWords(layer) {
        if (!layer) return '';
        if (layer.hard >= 1) return 'Drills dig at full speed here.';
        const speed = MW_SPEED_WORDS[Math.round(1 / layer.hard)] ?? Math.round(layer.hard * 100) + '% of the speed';
        return (MW_LAYER_WORDS[layer.id] ? MW_LAYER_WORDS[layer.id] + ': drills' : 'Drills') + ' dig at ' + speed + '.';
    }

    function mwRender(planetId, planet, isDone, inAnomaly) {
        if (mwGaugeFor !== planetId) mwBuildGauge(planetId);
        const called = PLANETS[planetId].called;
        const depth = planet.hole ?? planet.depth; // the borehole being dug, if there is one (digDepth())
        // Every planet's boreholes: the finished ones before the one its shaft shows (all of them while a new one is
        // dug), drawn on every globe whichever planet is shown
        let redraw = false;
        for (const [globeId, globe] of Object.entries(mwGlobes)) {
            const dug = saveState.milkyWay.planets[globeId];
            const shafts = dug ? Math.max(0, (dug.boreholes ?? 0) - ((dug.hole ?? null) === null ? 1 : 0)) : 0;
            if (shafts === globe.shafts) continue;
            globe.shafts = shafts;
            const drawn = Math.min(shafts, MW_HOLES);
            mwAttr(globe.rigs, 'd', MW_RIG_ANGLES.slice(0, drawn).map((degrees) => {
                const a = degrees * Math.PI / 180;
                const at = (r, side) => mwN(r * Math.cos(a) - side * Math.sin(a)) + ' ' + mwN(r * Math.sin(a) + side * Math.cos(a));
                return 'M' + at(9, -0.28) + 'L' + at(9.75, 0) + 'L' + at(9, 0.28) + 'M' + at(9.25, -0.19) + 'L' + at(9.25, 0.19);
            }).join(''));
            mwText(globe.rigsMore, shafts > MW_HOLES ? '+' + (shafts - MW_HOLES) : '');
            redraw = true;
        }
        if (redraw) mwDraw(performance.now());
        const hasHoles = hasBoreholes(planetId);
        const holes = hasHoles ? planet.boreholes ?? 0 : 0;
        const allHoles = stat(saveState, 'boreholes'); // every planet's
        const holeBonus = boreholeBonus(saveState);
        const cap = boreholeCap(planetId);
        const allCaps = sum(Object.keys(PLANETS).filter(hasBoreholes).map(boreholeCap)); // the full bonus
        mwEls.holesCount.hidden = !hasHoles || holes === 0;
        mwText(mwEls.holesCount, 'Boreholes: ' + holes.toLocaleString('en-US')
            + (allHoles > holes ? ' here' : '') + ' (' + Math.min(holes, cap) + ' of ' + cap + ' count'
            + (allHoles > holes ? '), ' + holeBonus.counted.toLocaleString('en-US') + ' counted on all planets (' : ', ')
            + '+' + Math.round(CONFIG.boreholeDig * 100 * holeBonus.counted) + '% digging'
            + (holeBonus.counted >= allCaps ? ', the most there is' : '') + ')');
        // the holes past the caps: an extra that needs no planning, so it says it's optional
        mwEls.holesExtra.hidden = mwEls.holesCount.hidden || holeBonus.extra === 0;
        mwText(mwEls.holesExtra, 'Optional bonus: +' + (Math.floor(holeBonus.soft * 1000) / 10).toFixed(1) + '% digging from '
            + holeBonus.extra.toLocaleString('en-US') + ' hole' + (holeBonus.extra === 1 ? '' : 's') + ' past the caps. Each adds less than the last, never more than +'
            + Math.round(CONFIG.boreholeSoft * 100) + '% in all.');
        mwEls.borehole.hidden = !(isDone && !inAnomaly && hasHoles);
        if (depth !== mw.depth) {
            mw.depth = depth;
            if (mw.level === 'inside' || mw.flight) mwKick(); // the camera follows the drill head
            else mwDraw(performance.now()); // the shaft is drawn anyway, for the planet level's wedge
        }
        const layer = layerAt(planetId, depth);
        mwText(mwEls.depth, formatKm(depth));
        mwText(mwEls.chip, layer ? layer.name : 'The centre');
        mwAttr(mwEls.chip, 'class', 'miner-mw-chip is-' + (layer ? layer.id : 'centre'));
        mwText(mwEls.hard, layer ? mwLayerWords(layer) : 'Every layer dug, all the way through.');
        mwStyle(mwMarker, 'transform', 'translateY(' + mwPx(MW_GAUGE * mwLog(depth, planetId)) + ')');
        mwStyle(mwBarMarker, 'left', (100 * mwLog(depth, planetId)).toFixed(2) + '%');
        for (const [at, mark] of mwMarks) {
            if (mark.classList.contains('is-past') !== depth >= at) mark.classList.toggle('is-past', depth >= at);
        }
        const next = (CONFIG.landmarks[planetId] ?? []).find((landmark) => landmark.depth > depth);
        mwText(mwEls.next, next ? 'Next: ' + next.name + ' in ' + formatKm(next.depth - depth)
            : 'You reached the centre of ' + (planetId === 'earth' ? 'the Earth' : called) + '.');
        mwEls.next.hidden = !mwEls.borehole.hidden; // the button takes its place, so the panel still fits the gauge

        // The cards under the scene: the drills, the next perk and the atom
        const drills = Object.values(planet.drills).reduce((total, count) => total + count, 0);
        mwText(mwEls.drillsText, drills === 0
            ? 'Drills dig on their own, even while you\'re away. Each kind of drill has its own skill tree.'
            : 'Your ' + drills.toLocaleString('en-US') + ' drill' + (drills === 1 ? '' : 's') + ' on ' + called + (drills === 1 ? ' digs' : ' dig')
                + ' on their own, even while you\'re away. Each kind of drill has its own skill tree.');
        const perks = [];
        let top = 0;
        let from = 0;
        for (const layerHere of Object.values(PLANETS[planetId].layers)) {
            if (layerHere.perk !== undefined) {
                perks.push({ at: top, from, perk: LAYER_PERKS[layerHere.perk] });
                from = top;
            }
            top = layerHere.to;
        }
        perks.push({ at: top, from, perk: LAYER_PERKS[PLANETS[planetId].centrePerk] });
        const nextPerk = perks.find((item) => planet.depth < item.at); // the perks come from the first hole, never a borehole
        const where = (at) => (CONFIG.landmarks[planetId] ?? []).find((landmark) => landmark.depth === at)?.name ?? formatKm(at) + ' down';
        mwText(mwEls.perkText, nextPerk
            ? nextPerk.perk.name + ', at ' + where(nextPerk.at) + ' (' + formatKm(nextPerk.at) + '). ' + nextPerk.perk.text
            : 'Every perk on ' + called + ' is yours.' + (planetId === 'earth' && planetOpen(saveState, 'moon') ? ' The Moon is open.'
                : planetId === 'moon' && planetOpen(saveState, 'mars') ? ' Mars is open.' : ''));
        mwStyle(mwEls.perkBar, 'transform', 'scaleX(' + (nextPerk ? Math.max(0, Math.min(1, (planet.depth - nextPerk.from) / (nextPerk.at - nextPerk.from))) : 1).toFixed(4) + ')');
        mwText(mwEls.perkLeft, nextPerk ? formatKm(nextPerk.at - planet.depth) + ' to go' : 'Done');
        // The atom in small: each open planet's shell with its electrons learned filled in, and the next planet's to come
        const shellWords = [];
        for (const [shellPlanet, shellOf] of Object.entries(PLANETS)) {
            const ids = Object.keys(ELECTRONS).filter((id) => ELECTRONS[id].planet === shellPlanet);
            const learned = ids.filter((id) => saveState.milkyWay.electrons[id] !== undefined).length;
            const isOpen = planetOpen(saveState, shellPlanet);
            [...mwEls.atomElectrons].filter((dot) => dot.dataset.mwAtomElectron === shellPlanet)
                .forEach((dot, index) => mwAttr(dot, 'class', 'miner-mw-atom-electron' + (isOpen && index < learned ? '' : ' is-empty')));
            mwEls.atomShells.forEach((ring) => { if (ring.dataset.mwAtomShell === shellPlanet) mwAttr(ring, 'class', 'miner-mw-atom-shell' + (isOpen ? '' : ' is-empty')); });
            if (isOpen) shellWords.push('Shell ' + shellOf.shell + ' is ' + shellOf.called + ', with ' + learned + ' of its ' + ids.length + ' electrons learned.');
            else if (shellWords.length === Object.keys(PLANETS).indexOf(shellPlanet)) { // only the next planet to open
                shellWords.push(shellOf.called.charAt(0).toUpperCase() + shellOf.called.slice(1) + ' adds shell ' + shellOf.shell
                    + ', with room for ' + 2 * shellOf.shell * shellOf.shell + ' more.');
            }
        }
        mwText(mwEls.atomText, shellWords.join(' '));

        mwRenderCard(isDone, inAnomaly);
    }

    // The planet card, the Moon's tag, the menu's names and the hint: what they say depends on the planet and the level
    function mwRenderCard(isDone = saveState?.milkyWay ? planetDone(saveState, mwShown()) : false, inAnomaly = (saveState?.anomaly ?? null) !== null) {
        const planet = mwPlanets[mw.planet] ?? MW_EARTH;
        const isEarth = mw.planet === 'earth';
        const canDig = mwCanDig(mw.planet); // a planet with layers, open
        const called = planet.inName ?? planet.name;
        // Planets past Earth open with a Knowledge Level (CONFIG.planetUnlocks), never with Earth's centre
        const knowLevel = saveState?.milkyWay ? knowledgeLevel(saveState) : 0;
        const moonLevel = CONFIG.planetUnlocks.moon.level;
        const moonOpen = saveState ? planetOpen(saveState, 'moon') : false;
        const unlock = CONFIG.planetUnlocks[mw.planet];
        const isOpen = unlock !== undefined && saveState ? planetOpen(saveState, mw.planet) : false;
        const narrow = mw.W > 0 && mw.W < MW_NARROW;
        const level = mw.flight ? mw.flight.toLevel : mw.level;
        mwText(mwEls.cardName, planet.name);
        mwText(mwEls.cardFact, planet.fact);
        const dug = canDig ? saveState.milkyWay.planets[mw.planet] : undefined; // undefined until something is done there
        const holes = dug?.boreholes ?? 0;
        const digging = (dug?.hole ?? null) !== null;
        mwText(mwEls.cardStatusText, canDig ? (digging ? 'Borehole ' + (holes + 1).toLocaleString('en-US') : 'Your hole')
            + ' is ' + formatKm(mwDepthOf(mw.planet)) + ' deep.' + (holes > 0 ? ' Boreholes finished: ' + holes.toLocaleString('en-US') + '.' : '')
            : isOpen ? planet.name + ' is open. Its layers come in a later update.'
                : unlock !== undefined ? 'Opens at Knowledge Level ' + unlock.level + '. You\'re at level ' + knowLevel + '.' : planet.status);
        mwAttr(mwEls.cardStatus, 'class', 'miner-mw-card-status' + (canDig ? ' is-earth' : isOpen ? ' is-open' : ''));
        mwEls.cardProgress.hidden = canDig || isEarth || isOpen || unlock === undefined;
        if (!mwEls.cardProgress.hidden) mwKnowledgeBar(mwEls.cardProgress, mwEls.cardProgressFill, unlock.level);
        mwEls.cardNext.hidden = !(isEarth && narrow);
        mwText(mwEls.cardNext, moonOpen ? 'The Moon is open. Tap it to fly there.' : 'Next: the Moon. It opens at Knowledge Level ' + moonLevel + '.');
        mwEls.cardEnter.hidden = !canDig;
        mwEls.backEarth.hidden = isEarth;
        mwAttr(mwEls.earthHit, 'aria-label', 'Look inside ' + called);
        mwText(mwEls.moonHead, moonOpen ? 'The Moon' : 'Next: the Moon');
        mwText(mwEls.moonSub, moonOpen ? 'Open: fly there' : 'Opens at Knowledge Level ' + moonLevel);
        mwText(mwEls.railPlanet, planet.name);
        mwText(mwEls.railInside, 'Inside ' + (planet.inName ?? planet.name));
        for (const [railLevel, button] of Object.entries(mwEls.rail)) {
            mwAttr(button, 'aria-current', String(railLevel === level));
            button.disabled = railLevel === 'inside' && !mwCanDig(mw.planet);
        }
        const wheel = MILKY_WHEEL_ZOOM && !narrow;
        const hint = level === 'system'
            ? (narrow ? 'Tap a planet to fly there.' : 'Click a planet to fly there.' + (wheel ? ' Scroll to zoom in and out.' : ''))
            : level === 'planet'
                ? (canDig ? (wheel ? 'Click ' + called + ' or scroll in to look inside. Scroll out for the whole Solar System.' : 'Click ' + called + ' to look inside.')
                    : 'This world is not open yet.' + (wheel ? ' Scroll out to see the whole Solar System.' : ''))
                : inAnomaly ? 'You\'re in an Anomaly: the digging waits until you\'re back.'
                    : isDone ? 'You reached the centre of ' + (mw.planet === 'earth' ? 'the Earth' : called) + '.'
                        + (hasBoreholes(mwShown()) ? ' Start a new borehole to dig again.' : '')
                        : 'Click the planet to dig. Your drills keep digging while you are away.';
        mwText(mwEls.hint, hint);
        mwEls.hint.hidden = narrow && level !== 'system';
    }

    // ----- The camera, and drawing a frame

    function mwKick() {
        if (mw.raf === 0 && mw.W > 0 && !milkyView.hidden && !document.hidden) mw.raf = requestAnimationFrame(mwTick);
    }

    function mwLevelClasses() {
        const level = mw.flight ? mw.flight.toLevel : mw.level;
        for (const name of MW_LEVELS) mwScene.classList.toggle('is-level-' + name, name === level);
        mwScene.classList.toggle('is-flying', mw.flight !== null);
    }

    // Flies to a level (of a planet): the scale goes in log space (easeInOutSine), and the point in the middle moves so
    // the planet glides straight to where it's going (easeInOutCubic). The longer the zoom, the longer the flight.
    function mwGoTo(level, planetId = mw.planet) {
        if (level === 'inside' && !mwCanDig(planetId)) return;
        if (!mw.flight && level === mw.level && planetId === mw.planet) return;
        if (mw.cam === null) return;
        const otherPlanet = planetId !== mw.planet;
        if (otherPlanet) mw.depth = mwDepthOf(planetId); // the inside view follows that planet's digging now
        const from = mw.cam;
        const to = mwCamFor(level, planetId, mw.depth, mw.W);
        const dur = isMotionReduced() ? 1 : Math.min(1600, Math.max(700, 650 + 280 * Math.abs(Math.log(to.s / from.s))));
        mw.flight = { from, to, t0: performance.now(), dur, fromLevel: mw.flight ? mw.flight.toLevel : mw.level, toLevel: level };
        mw.level = level;
        mw.planet = planetId;
        mw.t = 0;
        // The button pressed may be about to go (it's on a level that's leaving): the menu's button for where it's going
        // takes the focus instead, so the keyboard isn't sent back to the top of the page
        const focused = document.activeElement;
        if (focused && mwScene.contains(focused) && !Object.values(mwEls.rail).includes(focused)) mwEls.rail[level].focus({ preventScroll: true });
        mwLevelClasses();
        if (otherPlanet && saveState?.milkyWay) renderMilkyWay(); // its drills, depth panel and perks
        mwRenderCard();
        mwKick();
    }

    function mwTick(now) {
        mw.raf = 0;
        if (mw.W === 0 || milkyView.hidden || document.hidden) {
            mw.last = 0;
            return;
        }
        const dt = mw.last ? Math.min(64, now - mw.last) : 16;
        mw.last = now;
        const still = isMotionReduced();
        let again = false;
        const flight = mw.flight;
        if (flight) {
            const t = Math.min(1, (now - flight.t0) / flight.dur);
            const scaleEase = 0.5 - 0.5 * Math.cos(Math.PI * t); // easeInOutSine
            const moveEase = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2; // easeInOutCubic
            const s = flight.from.s * (flight.to.s / flight.from.s) ** scaleEase;
            const dx = flight.from.s * (flight.to.x - flight.from.x);
            const dy = flight.from.s * (flight.to.y - flight.from.y);
            mw.cam = { x: flight.to.x - dx * (1 - moveEase) / s, y: flight.to.y - dy * (1 - moveEase) / s, s };
            const into = flight.toLevel === 'inside';
            const outOf = flight.fromLevel === 'inside';
            // The wedge opens over the last part of the flight in, and closes over the first part of the flight out
            mw.open = into && !outOf ? mwSmooth(0.45, 1, t) : outOf && !into ? 1 - mwSmooth(0, 0.4, t) : (into ? 1 : 0);
            mw.t = t;
            if (t >= 1) {
                mw.flight = null;
                mw.cam = flight.to;
                mw.open = into ? 1 : 0;
                mwLevelClasses();
                mwRenderCard();
            }
            again = true;
        } else if (mw.level === 'inside') {
            // Following the drill head down, smoothly (and zooming out a little the deeper it is)
            const target = mwCamFor('inside', mw.planet, mw.depth, mw.W);
            const c = mw.cam;
            const k = still ? 1 : 1 - Math.exp(-dt / 240);
            const next = { x: c.x + (target.x - c.x) * k, y: c.y + (target.y - c.y) * k, s: Math.exp(Math.log(c.s) + (Math.log(target.s) - Math.log(c.s)) * k) };
            if (Math.abs(next.x - target.x) > 0.0004 || Math.abs(next.y - target.y) > 0.0004 || Math.abs(next.s - target.s) > 0.01) {
                mw.cam = next;
                again = true;
            } else {
                mw.cam = target;
            }
        }
        if (mw.level === 'planet' && mw.planet === 'earth' && !mw.flight && !still) { // Earth turning
            mw.rot = (mw.rot + dt * 0.0006) % 18;
            again = true;
        }
        if (mw.floats.length > 0 || now - mw.lastDig < 300) again = true;
        mwDraw(now);
        if (again) mwKick();
        else mw.last = 0;
    }

    function mwDraw(now) {
        if (mw.W === 0 || mw.cam === null) return;
        const c = mw.cam;
        const W = mw.W;
        const cx = W / 2;
        const R = MW_EARTH.r; // every globe is drawn in Earth's units
        const E = mwPlanets[mwInside(mw.planet)]; // the planet the camera can look inside, and how much smaller than Earth
        const size = E.r / R;
        const X = (x) => cx + (x - c.x) * c.s;
        const Y = (y) => MW_MIDDLE + (y - c.y) * c.s;
        const still = isMotionReduced();
        const flight = mw.flight;
        const t = flight ? mw.t : 1;
        // How much each level's overlays show: crossfading through the flight
        const alpha = (level) => {
            if (!flight) return mw.level === level ? 1 : 0;
            let a = 0;
            if (flight.toLevel === level) a = Math.max(a, mwSmooth(0.55, 1, t));
            if (flight.fromLevel === level) a = Math.max(a, 1 - mwSmooth(0, 0.45, t));
            return a;
        };
        const aSys = alpha('system');
        const aPlanet = alpha('planet');
        const aInside = alpha('inside');
        const live = (a) => a > 0.9 && !flight;
        const isEarth = mw.planet === 'earth';

        mwAttr(mwEls.cam, 'transform', 'translate(' + cx.toFixed(1) + ' ' + MW_MIDDLE + ') scale(' + c.s.toFixed(4) + ') translate(' + (-c.x).toFixed(3) + ' ' + (-c.y).toFixed(3) + ')');
        const k = Math.max(0.8, 1 + 0.1 * Math.log(c.s / 1.05)); // the stars move a little, far behind
        mwAttr(mwEls.stars, 'transform', 'translate(' + cx.toFixed(1) + ' ' + MW_MIDDLE + ') scale(' + k.toFixed(4) + ') translate(' + (-590 - c.x * 0.35).toFixed(2) + ' ' + (-300 - (c.y - 10) * 0.35).toFixed(2) + ')');
        mwAttr(mwEls.land, 'transform', 'translate(' + (-mw.rot).toFixed(3) + ' 0)');
        mwAttr(mwEls.clouds, 'transform', 'translate(' + (-((mw.rot * 1.3) % 18)).toFixed(3) + ' 0)');

        // Each globe's wedge: the globe clipped to a pac-man and the pieces of the cut as wide as it's open (only the
        // one the camera is on opens)
        for (const [globeId, globe] of Object.entries(mwGlobes)) {
            const open = globeId === mwInside(mw.planet) ? mw.open : 0;
            const angle = (-90 + open * 90) * Math.PI / 180;
            const ca = Math.cos(angle);
            const sa = Math.sin(angle);
            const pie = (r) => 'M0 0L0 ' + mwN(-r) + 'A' + mwN(r) + ' ' + mwN(r) + ' 0 0 1 ' + mwN(r * ca) + ' ' + mwN(r * sa) + 'Z';
            const arc = (r) => 'M0 ' + mwN(-r) + 'A' + mwN(r) + ' ' + mwN(r) + ' 0 0 1 ' + mwN(r * ca) + ' ' + mwN(r * sa);
            if (mwSame(globe.cut, 'open', open + ':' + globe.shafts)) continue;
            { // the planet's boreholes finished before: shafts to the centre, spread over the open wedge
                const drawn = Math.min(globe.shafts, MW_HOLES);
                mwAttr(globe.holes, 'd', Array.from({ length: drawn }, (_, i) => {
                    const a = (-90 + open * 90 * (i + 1) / (drawn + 1)) * Math.PI / 180;
                    return 'M' + mwN(R * Math.cos(a)) + ' ' + mwN(R * Math.sin(a)) + 'L0 0';
                }).join(''));
            }
            mwAttr(globe.pac, 'd', open * 90 < 0.3 ? 'M-9 0A9 9 0 1 0 9 0A9 9 0 1 0 -9 0Z' : 'M0 0L' + mwN(R * ca) + ' ' + mwN(R * sa) + 'A9 9 0 1 1 0 -9Z');
            const slices = MW_INSIDE[globeId].slices;
            for (const [slice, top] of Object.entries(slices)) mwAttr(globe.slices[slice], 'd', pie(R * mwShare(top, globeId)));
            const arcs = (CONFIG.landmarks[globeId] ?? []).map((landmark) => landmark.depth)
                .filter((at) => !Object.values(slices).includes(at) && at < planetEnd(globeId) && !Object.values(PLANETS[globeId].layers).some((layer) => layer.to === at));
            mwAttr(globe.arcs, 'd', arcs.map((at) => arc(R * mwShare(at, globeId))).join(''));
            mwAttr(globe.edges, 'd', 'M0 0L0 -9M0 0L' + mwN(R * ca) + ' ' + mwN(R * sa));
            mwAttr(globe.cut, 'opacity', open.toFixed(3));
            mwAttr(globe.shaft, 'opacity', open.toFixed(3));
            if (globe.air) mwAttr(globe.air, 'opacity', (1 - open * 0.7).toFixed(3));
        }

        // The shaft down to the depth dug, and the drill head (shaking for a moment after a dig), in the planet looked into
        const globe = mwGlobes[mwInside(mw.planet)];
        const headY = -R * mwShare(mw.depth);
        const since = now - mw.lastDig;
        const shake = since < 260 && !still ? Math.sin(now / 14) * 0.05 * (1 - since / 260) : 0;
        globe.shaftLines.forEach((line) => mwAttr(line, 'y2', mwN(headY)));
        mwAttr(globe.head, 'd', 'M' + mwN(-0.17 + shake) + ' ' + mwN(headY - 0.24) + 'L' + mwN(0.17 + shake) + ' ' + mwN(headY - 0.24) + 'L' + mwN(shake) + ' ' + mwN(headY + 0.1) + 'Z');
        mwAttr(globe.sparks, 'opacity', since < 500 ? '1' : '0.3');
        [[-0.22, 0.02], [0.24, -0.04], [0.06, 0.18]].forEach(([sx, sy], i) => {
            mwAttr(globe.sparkDots[i], 'cx', mwN(shake + sx));
            mwAttr(globe.sparkDots[i], 'cy', mwN(headY + sy));
        });

        // The Solar System's labels and buttons
        mwShow(mwEls.labels, aSys, false);
        mwShow(mwEls.hits, aSys, live(aSys));
        if (aSys > 0) {
            for (const id of MW_ORDER) {
                const planet = mwPlanets[id];
                const x = X(planet.x);
                const y = Y(planet.y);
                mwStyle(mwLabels[id], 'transform', 'translate(' + mwPx(x) + ',' + mwPx(y + planet.r * c.s + 8) + ') translateX(-50%)');
                const size = Math.max(44, 2 * (planet.fit ?? planet.r) * c.s + 14);
                mwStyle(mwHits[id], 'width', mwPx(size));
                mwStyle(mwHits[id], 'height', mwPx(size));
                mwStyle(mwHits[id], 'transform', 'translate(' + mwPx(x - size / 2) + ',' + mwPx(y - size / 2) + ')');
            }
        }

        // The planet's button to look inside (the planet level, on one that can be dug), and the Moon's ring and tag (on Earth)
        const aGlobe = mwCanDig(mw.planet) ? aPlanet : 0;
        mwShow(mwEls.earthHit, aGlobe, live(aGlobe));
        if (aGlobe > 0) {
            const globeSize = 2 * E.r * c.s;
            mwStyle(mwEls.earthHit, 'width', mwPx(globeSize));
            mwStyle(mwEls.earthHit, 'height', mwPx(globeSize));
            mwStyle(mwEls.earthHit, 'transform', 'translate(' + mwPx(X(E.x) - globeSize / 2) + ',' + mwPx(Y(E.y) - globeSize / 2) + ')');
        }
        const aEarth = isEarth ? aPlanet : 0;
        mwShow(mwEls.moonRing, aEarth, live(aEarth));
        mwShow(mwEls.moonTag, aEarth, live(aEarth));
        if (aEarth > 0) {
            const moon = mwPlanets.moon;
            const ring = Math.max(44, 2 * moon.r * c.s + 16);
            mwStyle(mwEls.moonRing, 'width', mwPx(ring));
            mwStyle(mwEls.moonRing, 'height', mwPx(ring));
            mwStyle(mwEls.moonRing, 'transform', 'translate(' + mwPx(X(moon.x) - ring / 2) + ',' + mwPx(Y(moon.y) - ring / 2) + ')');
            mwStyle(mwEls.moonTag, 'transform', 'translate(' + mwPx(X(moon.x)) + ',' + mwPx(Y(moon.y) + ring / 2 + 8) + ') translateX(-50%)');
        }

        // Inside: the hint to dig (until the first dig) and the "+X km" floats rising from the drill head
        const headX = X(E.x);
        const headScreenY = Y(E.y + headY * size);
        const hintAlpha = mw.hinted || earthButton.disabled ? 0 : aInside; // not at the centre, where there's nothing to dig
        mwShow(mwEls.digHint, hintAlpha, false);
        if (hintAlpha > 0) mwStyle(mwEls.digHint, 'transform', 'translate(' + mwPx(headX + 20) + ',' + mwPx(headScreenY - 16) + ')');
        mw.floats = mw.floats.filter((item) => {
            const age = (now - item.t) / 900;
            if (age >= 1) {
                item.node.hidden = true;
                return false;
            }
            const rise = still ? 0 : age * 46;
            mwStyle(item.node, 'opacity', (1 - age).toFixed(3));
            mwStyle(item.node, 'transform', 'translate(' + mwPx(headX + 22 + (item.id * 23) % 36) + ',' + mwPx(headScreenY - 20 - rise) + ')');
            return true;
        });

        // The card, the panel and the dig button
        mwShow(mwEls.card, aPlanet, live(aPlanet));
        mwShow(mwEls.panel, aInside, live(aInside));
        const canDig = mw.level === 'inside' && !flight;
        if (earthButton.inert !== !canDig) earthButton.inert = !canDig;
    }

    // A dig that counted: the drill head shakes, sparks fly and "+X km" rises (from earthButton's click)
    function mwDug(km) {
        const now = performance.now();
        mw.lastDig = now;
        mw.hinted = true;
        if (km > 0) {
            const nodes = [...mwEls.floats.children];
            const node = nodes.find((candidate) => !mw.floats.some((item) => item.node === candidate)) ?? mw.floats.shift().node;
            mw.floats = mw.floats.filter((item) => item.node !== node);
            mw.floatId++;
            node.textContent = '+' + formatKm(km);
            node.hidden = false;
            mw.floats.push({ id: mw.floatId, t: now, node });
        }
        mwKick();
    }

    // A landmark passed, in the scene (announceLandmarks(), while the Milky Way is open)
    function mwToast(title, text) {
        mwEls.toastTitle.textContent = title;
        mwEls.toastText.textContent = text;
        mwEls.toast.hidden = true;
        void mwEls.toast.offsetWidth; // start its animation over
        mwEls.toast.hidden = false;
        clearTimeout(mw.toastTimer);
        mw.toastTimer = setTimeout(() => { mwEls.toast.hidden = true; }, 4500);
    }

    // The scene's size: the camera is framed for its width, and the small-screen layout below MW_NARROW
    function mwMeasure() {
        const W = Math.round(mwScene.clientWidth);
        if (W === 0 || W === mw.W) return;
        mw.W = W;
        mwEls.svg.setAttribute('viewBox', '0 0 ' + W + ' 600');
        const narrow = W < MW_NARROW;
        mwScene.classList.toggle('is-narrow', narrow);
        mwScene.classList.toggle('is-few-labels', mwCamFor('system', 'earth', 0, W).s < 0.9);
        if (!narrow) { // the toast between the panel and the menu
            const left = 286;
            const right = W - 214;
            const width = Math.min(440, right - left);
            mwEls.toast.style.left = mwPx(left + (right - left - width) / 2);
            mwEls.toast.style.width = mwPx(width);
        } else {
            mwEls.toast.style.left = '';
            mwEls.toast.style.width = '';
        }
        if (!mw.flight) mw.cam = mwCamFor(mw.level, mw.planet, mw.depth, W);
        if (mw.level === 'inside' && !mw.flight) mw.open = 1;
        mwLevelClasses();
        mwRenderCard();
        mwDraw(performance.now());
        mwKick();
    }

    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(mwMeasure).observe(mwScene);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) mwKick(); });

    // Flying: the menu, the planets' buttons, Earth's, the Moon's ring and tag, the card's buttons
    mwScene.addEventListener('click', (event) => {
        const button = event.target.closest('button');
        if (!button || button.disabled || button === earthButton) return;
        if (button.dataset.mwGo) mwGoTo(button.dataset.mwGo);
        else if (button.dataset.mwFly) mwGoTo('planet', button.dataset.mwFly);
        else if (button === mwEls.earthHit) mwGoTo('inside', mw.planet);
        else if (button === mwEls.moonRing || button === mwEls.moonTag) mwGoTo('planet', 'moon');
        else if (button === mwEls.backEarth) mwGoTo('planet', 'earth');
        else if (button === mwEls.borehole) { // back to the top for a new borehole, and the drills start on it
            if (!act({ type: 'borehole', planet: mwShown() })) return;
            sound('buy');
            renderMilkyWay();
            saveSoon();
            earthButton.focus();
        }
    });

    // The mouse wheel: only when there's a level to go to that way, then the page doesn't scroll (at most one level
    // every 650 ms); at either end the page scrolls as usual. MILKY_WHEEL_ZOOM switches it off.
    if (MILKY_WHEEL_ZOOM) {
        mwScene.addEventListener('wheel', (event) => {
            if (Math.abs(event.deltaY) < 4) return;
            const from = MW_LEVELS.indexOf(mw.flight ? mw.flight.toLevel : mw.level);
            const to = from + (event.deltaY < 0 ? 1 : -1);
            if (to < 0 || to >= MW_LEVELS.length || (MW_LEVELS[to] === 'inside' && !mwCanDig(mw.planet))) return;
            event.preventDefault();
            const now = performance.now();
            if (mw.flight || now - mw.wheelAt < 650) return;
            mw.wheelAt = now;
            mwGoTo(MW_LEVELS[to]);
        }, { passive: false });
    }

    // The cards' buttons ("Open drills", "All layer perks", "Open the atom"): each opens its full part under the cards,
    // one at a time, and closes it again. All closed when the page loads, so the page is the scene and the cards.
    const mwPartWords = { drills: ['Open drills', 'Close drills'], perks: ['All layer perks', 'Hide layer perks'], atom: ['Open the atom', 'Close the atom'] };
    milkyView.addEventListener('click', (event) => {
        const button = event.target.closest('[data-mw-part-toggle]');
        if (!button) return;
        const opening = button.getAttribute('aria-expanded') !== 'true';
        for (const toggle of milkyView.querySelectorAll('[data-mw-part-toggle]')) {
            const part = toggle.dataset.mwPartToggle;
            const open = opening && toggle === button;
            toggle.setAttribute('aria-expanded', String(open));
            toggle.textContent = mwPartWords[part][open ? 1 : 0];
            milkyView.querySelector('[data-mw-part="' + part + '"]').hidden = !open;
        }
        if (!opening) return;
        const target = milkyView.querySelector('[data-mw-part="' + button.dataset.mwPartToggle + '"]');
        target.scrollIntoView({ behavior: isMotionReduced() ? 'auto' : 'smooth', block: 'start' });
        target.querySelector('h3').focus({ preventScroll: true });
    });

    // The Knowledge Level under Human Knowledge: the level, how much faster it digs, a bar to the next level (how much of
    // the Human Knowledge between the two is there) and how much is still needed
    const levelEls = {
        level: milkyView.querySelector('[data-mw-level]'), bonus: milkyView.querySelector('[data-mw-level-bonus]'),
        bar: milkyView.querySelector('[data-mw-level-bar]'), fill: milkyView.querySelector('[data-mw-level-fill]'),
        next: milkyView.querySelector('[data-mw-level-next]'), world: milkyView.querySelector('[data-mw-next-world]'),
    };
    // The main game's Big Crunches and Warp Jumps in the Milky Way: what they give now and the most they can
    // ("+15% Geology from 999 Big Crunches (max +30% at 1,000,000)"); for the page and the Stats popup
    const mwPercent = (share) => (Math.round(share * 1000) / 10).toLocaleString('en-US') + '%';
    function prestigeLines(s) {
        const line = (count, step, capAt, what, name) => '+' + mwPercent(prestigeBonus(count, step, capAt)) + ' ' + what + ' from '
            + count.toLocaleString('en-US') + ' ' + name + ' (max +' + mwPercent(prestigeBonus(capAt, step, capAt)) + ' at '
            + capAt.toLocaleString('en-US') + ')';
        return {
            crunch: line(s.crunches, CONFIG.milkyCrunchStep, CONFIG.milkyCrunchCapAt, 'Geology', s.crunches === 1 ? 'Big Crunch' : 'Big Crunches'),
            warp: line(s.warps, CONFIG.milkyWarpStep, CONFIG.milkyWarpCapAt, 'digging speed', s.warps === 1 ? 'Warp Jump' : 'Warp Jumps'),
        };
    }
    // For the Stats popup: "+15% (max +30% at 1,000,000)"
    const prestigeStat = (count, step, capAt) => '+' + mwPercent(prestigeBonus(count, step, capAt)) + ' (max +'
        + mwPercent(prestigeBonus(capAt, step, capAt)) + ' at ' + capAt.toLocaleString('en-US') + ')';
    const prestigeEls = { crunch: milkyView.querySelector('[data-mw-prestige="crunch"]'), warp: milkyView.querySelector('[data-mw-prestige="warp"]') };

    function renderKnowledgeLevel() {
        const lines = prestigeLines(saveState);
        mwText(prestigeEls.crunch, lines.crunch);
        mwText(prestigeEls.warp, lines.warp);
        const knowledge = milkyStat(saveState, 'knowledge');
        const level = knowledgeLevel(saveState);
        const from = knowledgeAt(level);
        const to = knowledgeAt(level + 1);
        const share = Math.max(0, Math.min(1, (knowledge - from) / (to - from)));
        mwText(levelEls.level, 'Knowledge Level ' + level);
        mwText(levelEls.bonus, 'digs +' + Math.round(level * CONFIG.knowledgeDig * 100) + '% faster');
        mwStyle(levelEls.fill, 'transform', 'scaleX(' + share.toFixed(4) + ')');
        mwAttr(levelEls.bar, 'aria-valuenow', String(Math.floor(share * 100)));
        mwText(levelEls.next, format(to - knowledge) + ' more to level ' + (level + 1));
        // The next planet to open (CONFIG.planetUnlocks, the lowest level not reached yet)
        const nextWorld = Object.values(CONFIG.planetUnlocks).filter((unlock) => unlock.level > level).sort((a, b) => a.level - b.level)[0];
        mwText(levelEls.world, nextWorld
            ? 'Next world: ' + nextWorld.name + ' opens at Knowledge Level ' + nextWorld.level + ' (' + (nextWorld.level - level)
                + (nextWorld.level - level === 1 ? ' level' : ' levels') + ' to go).'
            : 'Every world there is so far is open.');
    }

    // A bar for how far Human Knowledge is towards a Knowledge Level, in levels (log10), so each level is the same width
    function mwKnowledgeBar(bar, fill, toLevel) {
        const knowledge = milkyStat(saveState, 'knowledge');
        const share = Math.max(0, Math.min(1, Math.log10(Math.max(1, knowledge)) / (toLevel * Math.log10(CONFIG.knowledgeBase))));
        mwStyle(fill, 'transform', 'scaleX(' + share.toFixed(4) + ')');
        mwAttr(bar, 'aria-valuenow', String(Math.floor(share * 100)));
    }

    // A new Knowledge Level since the last look: a toast, and one for each planet it opens (none on the first look after
    // loading). The achievements come from the stats (open:<planet>).
    let seenKnowledgeLevel = null;
    function announceKnowledge() {
        if (!saveState?.milkyWay) return;
        const level = knowledgeLevel(saveState);
        if (seenKnowledgeLevel !== null && level > seenKnowledgeLevel) {
            toast('milkyWay', 'Knowledge Level ' + level + '! Digging is now ' + Math.round(level * CONFIG.knowledgeDig * 100)
                + '% faster everywhere in the Milky Way.', 'is-landmark', 6000);
            for (const [planetId, unlock] of Object.entries(CONFIG.planetUnlocks)) {
                if (unlock.level > seenKnowledgeLevel && unlock.level <= level) {
                    const name = unlock.name.charAt(0).toUpperCase() + unlock.name.slice(1);
                    toast('milkyWay', name + ' is open! As humans learn more, we learn to travel further. '
                        + (PLANETS[planetId] ? 'Fly there in the Milky Way to start digging, in ' + PLANETS[planetId].currency + '.' : 'Its layers come in a later update.'), 'is-welcome', 9000);
                }
            }
            sound('achievement');
        }
        seenKnowledgeLevel = level;
    }

    let milkyKey = '';
    let pickedElectron = Object.keys(ELECTRONS)[0]; // the one described next to the atom

    // The game as the page shows a planet: an open planet nothing has been done on yet is shown as it will be once
    // something is (newPlanet(); the first action there puts it in the save, planetStart()). Only ever read.
    function viewState(planetId) {
        if (!saveState.milkyWay || saveState.milkyWay.planets[planetId] || !planetOpen(saveState, planetId)) return saveState;
        return { ...saveState, milkyWay: { ...saveState.milkyWay, planets: { ...saveState.milkyWay.planets, [planetId]: newPlanet(planetId) } } };
    }

    // Dust storms (stormOn()): the haze over Mars in the scene while one blows there (on a Mars being dug), and on the
    // shown planet, if it has storms, a line in the depth panel on the one blowing or the next
    function mwRenderStorm(planetId, view, isDone) {
        const mars = saveState.milkyWay.planets.mars;
        const blowing = stormOn(saveState, saveState.tick);
        mwAttr(mwEls.storm, 'display', mars && !planetDone(saveState, 'mars') && blowing && saveState.anomaly === null ? 'inline' : 'none'); // (an SVG group has no hidden)
        const hasStorms = PLANETS[planetId].storms === true && !isDone && saveState.anomaly === null;
        mwEls.stormLine.hidden = !hasStorms;
        if (!hasStorms) return;
        const tick = view.tick;
        const n = Math.floor(tick / CONFIG.stormEvery);
        const start = stormAt(view, n);
        const end = start + stormMs(view);
        const shield = Object.entries(ABILITIES).find(([, ability]) => ability.planet === planetId && ability.type === 'shield');
        const shieldOn = shield !== undefined && abilityOn(view, shield[0]);
        const shieldName = shield ? ABILITIES[shield[0]].name : '';
        const next = tick < start ? start : stormAt(view, n + 1);
        mwText(mwEls.stormLine, blowing
            ? (shieldOn ? 'Dust storm: ' + shieldName + ' keeps the drills digging. It blows for ' + formatDuration(end - tick) + ' more.'
                : 'Dust storm: the drills on ' + PLANETS[planetId].called + ' are stopped for ' + formatDuration(end - tick) + ' more. Clicks still dig.'
                    + (shield && hasNode(view, planetId, shield[1].drill, 'ability') ? ' ' + shieldName + ' keeps them going.' : ''))
            : 'Next dust storm in ' + formatDuration(next - tick) + ', for ' + formatDuration(stormMs(view)) + '.'
                + (shieldOn ? ' ' + shieldName + ' is up.' : ''));
        mwEls.stormLine.classList.toggle('is-blowing', blowing && !shieldOn);
    }

    function renderMilkyWay() {
        const milkyWay = saveState.milkyWay ?? null;
        const inAnomaly = saveState.anomaly !== null;

        // The unlock card in the Dark Matter view, until it's bought
        milkyUnlock.hidden = milkyWay !== null;
        if (milkyWay === null) {
            milkyBuy.disabled = inAnomaly || saveState.dark < CONFIG.milkyWayCost;
            milkyUnlock.classList.toggle('is-ready', !milkyBuy.disabled);
        }

        milkyView.classList.toggle('is-locked', milkyWay === null);
        milkySections.forEach((section) => { section.hidden = milkyWay === null; });
        milkyLocked.hidden = milkyWay !== null;
        if (milkyWay === null || milkyView.hidden) return;

        const planetId = mwShown(); // the planet the scene is on (Earth until another one is open and flown to)
        const view = viewState(planetId);
        const planet = view.milkyWay.planets[planetId];
        const isDone = planetDone(view, planetId);
        const layer = layerAt(planetId, digDepth(view, planetId));
        const factor = digFactor(view, planetId);
        milkyView.classList.toggle('is-paused', inAnomaly);
        milkyAnomalyNote.hidden = !inAnomaly;
        mwText(knowledgeText, format(milkyStat(saveState, 'knowledge')));
        renderKnowledgeLevel();
        for (const counter of mwEls.currencies) { // each open planet's currency
            const id = counter.dataset.mwCurrency;
            counter.hidden = !planetOpen(saveState, id);
            mwText(counter.querySelector('[data-mw-currency-number]'), format(milkyWay.planets[id]?.currency ?? 0, { decimals: true }));
        }
        // how far the work goes in the layer the digging is in (all the way during a Meltdown)
        const hard = layer && !planetAbility(view, planetId, 'hardness') ? layer.hard : 1;
        const stormStopped = PLANETS[planetId].storms === true && !isDone && stormOn(view, view.tick) && !planetAbility(view, planetId, 'shield');
        mwText(milkyNumbers.click, isDone ? '-' : formatKm(clickKm(view, planetId) * hard));
        mwText(milkyNumbers.drills, isDone ? '-' : stormStopped ? 'nothing while the dust storm blows' : formatKm(drillKm(view, planetId) * factor * hard * 3600) + ' an hour');
        earthButton.disabled = inAnomaly || isDone;
        mwScene.classList.toggle('is-drilling', !isDone && !inAnomaly && !stormStopped && drillKm(view, planetId) > 0);
        mwRender(planetId, planet, isDone, inAnomaly); // the scene: the shaft, the depth panel, the card and the cards under it
        mwRenderStorm(planetId, view, isDone);

        // The rest is only built again when something in it changes
        renderDrills(planetId, view, inAnomaly, isDone, hard);
        renderDrillTree();
        const reached = layerPerks(saveState);
        const electron = ELECTRONS[pickedElectron];
        const level = milkyWay.electrons[pickedElectron];
        const max = exciteMax(saveState);
        const exciteCosts = level !== undefined ? { [electron.planet]: exciteCost(pickedElectron, level) } : null;
        const canLearn = level === undefined && !inAnomaly && milkyWay.planets[electron.planet] !== undefined && canPay(saveState, electron.cost);
        const canExcite = exciteCosts !== null && electron.excite && level < max && !inAnomaly && canPay(saveState, exciteCosts);
        const key = JSON.stringify([planetId, reached, milkyWay.electrons, pickedElectron, max, canLearn, canExcite, inAnomaly]);
        if (key === milkyKey) return;
        milkyKey = key;

        // The layers' perks, from the top down, then the centre's
        const perkRows = [];
        let layerTop = 0;
        for (const other of Object.values(PLANETS[planetId].layers)) {
            if (other.perk !== undefined) perkRows.push([other.perk, 'Reach the ' + other.name + ', ' + format(layerTop) + ' km down.']);
            layerTop = other.to;
        }
        const skin = SKINS[PLANETS[planetId].skin];
        perkRows.push([PLANETS[planetId].centrePerk, 'Reach the centre, ' + format(layerTop) + ' km down. Also gives the '
            + (skin ? skin.name + ' ' : '') + 'asteroid skin.']);
        layerPerkList.replaceChildren(...perkRows.map(([perkId, where]) => {
            const perk = LAYER_PERKS[perkId];
            const isReached = reached.includes(perkId);
            const item = element('li', 'card miner-milky-perk' + (isReached ? ' is-reached' : ''));
            const info = element('div', 'miner-milky-perk-info');
            info.append(
                element('span', 'miner-milky-perk-name', perk.name),
                element('span', 'miner-milky-perk-text', perk.text),
                element('span', 'miner-milky-perk-where', isReached ? 'Yours for good.' : where),
            );
            item.append(iconBox('miner-milky-perk-icon', isReached ? 'sparkles' : 'lock'), info);
            return item;
        }));

        renderAtom(milkyWay);

        electronInfo.name.textContent = electron.name;
        electronInfo.text.textContent = electron.text;
        electronInfo.level.textContent = level === undefined
            ? 'Not learned yet. It gives ' + milkyEffectText(electron.type, electronValue(pickedElectron, 0), undefined, electron.target) + '.'
                + (milkyWay.planets[electron.planet] ? '' : ' Dig into ' + PLANETS[electron.planet].called + ' first.')
            : (electron.excite ? 'Energy level ' + level + ' of ' + max + ': ' : 'Learned: ')
                + milkyEffectText(electron.type, electronValue(pickedElectron, level), undefined, electron.target) + '.';
        electronLearn.hidden = level !== undefined;
        electronLearn.disabled = !canLearn;
        electronLearn.textContent = 'Learn for ' + milkyCostText(electron.cost);
        electronExcite.hidden = level === undefined || !electron.excite || level >= max;
        electronExcite.disabled = !canExcite;
        if (!electronExcite.hidden) {
            electronExcite.textContent = 'Excite for ' + milkyCostText(exciteCosts) + ' (+'
                + Number((electron.value * CONFIG.exciteStep * 100).toFixed(1)) + '%)';
        }
        electronInfo.cap.hidden = level === undefined || !electron.excite || level < max;
    }

    // The atom: a shell for each planet open (shell n has room for 2n² electrons, spread round it), each electron a
    // button, and the slots with no electron yet as dots
    function renderAtom(milkyWay) {
        atomPicture.querySelectorAll('.miner-atom-shell, .miner-atom-electron').forEach((node) => node.remove());
        for (const planetId of Object.keys(PLANETS).filter((id) => planetOpen(saveState, id))) {
            const shell = PLANETS[planetId].shell;
            const slots = 2 * shell * shell;
            const ring = element('span', 'miner-atom-shell');
            ring.style.setProperty('--shell', String(shell));
            atomPicture.append(ring);
            const electrons = Object.keys(ELECTRONS).filter((id) => ELECTRONS[id].planet === planetId);
            for (let slot = 0; slot < slots; slot++) {
                const id = electrons[slot];
                const level = id === undefined ? undefined : milkyWay.electrons[id];
                const node = id === undefined ? element('span', 'miner-atom-electron is-empty') : element('button', 'miner-atom-electron');
                if (id !== undefined) {
                    node.type = 'button';
                    node.dataset.electron = id;
                    node.setAttribute('aria-pressed', String(id === pickedElectron));
                    node.setAttribute('aria-label', ELECTRONS[id].name + (level === undefined ? ', not learned' : ', energy level ' + level));
                    node.classList.toggle('is-learned', level !== undefined);
                    node.classList.toggle('is-excited', (level ?? 0) > 0);
                    if (level !== undefined && ELECTRONS[id].excite) node.textContent = String(level);
                }
                node.style.setProperty('--shell', String(shell));
                node.style.setProperty('--angle', (360 * slot / slots - 90) + 'deg');
                atomPicture.append(node);
            }
        }
    }

    // A message when the digging reaches a new layer (by a click or by the drills, now or while away)
    let seenDepths = null; // planet id => how deep it was dug the last time it was looked at (null until the first look)

    // The perk a landmark gives with it: its layer's when it's the top of a layer, the centre's at the centre
    function landmarkPerk(planetId, depth) {
        const planet = PLANETS[planetId];
        if (depth >= planetEnd(planetId)) return LAYER_PERKS[planet.centrePerk] ?? null;
        let top = 0;
        for (const layer of Object.values(planet.layers)) {
            if (top === depth && top > 0) return LAYER_PERKS[layer.perk] ?? null;
            top = layer.to;
        }
        return null;
    }

    // The landmarks (CONFIG.landmarks) passed since the last look: a toast with a flag for the deepest one only, so a
    // big jump (away time, a reload) doesn't bring a pile of them. Nothing on the first look after loading.
    function announceLandmarks() {
        const milkyWay = saveState?.milkyWay ?? null;
        if (milkyWay === null) return;
        const now = Object.fromEntries(Object.keys(milkyWay.planets).map((id) => [id, digDepth(saveState, id)]));
        for (const [planetId, depth] of Object.entries(now)) {
            const before = seenDepths?.[planetId];
            if (before === undefined || depth <= before) continue;
            const passed = (CONFIG.landmarks[planetId] ?? []).filter((landmark) => landmark.depth > before && landmark.depth <= depth);
            if (passed.length === 0) continue;
            const landmark = passed[passed.length - 1];
            const planet = milkyWay.planets[planetId];
            const again = planet.hole !== null && planet.hole !== undefined || (planet.boreholes ?? 0) > 1; // not the first hole
            const perk = again ? null : landmarkPerk(planetId, landmark.depth);
            const isCentre = landmark.depth >= planetEnd(planetId);
            const text = landmark.text + (perk ? ' ' + perk.name + ': ' + perk.text : '')
                + (isCentre && !again && SKINS[PLANETS[planetId].skin] ? ' And ' + SKINS[PLANETS[planetId].skin].name + ' is a new asteroid skin.' : '')
                + (isCentre && again ? ' Borehole ' + planet.boreholes.toLocaleString('en-US') + ' on ' + PLANETS[planetId].called + ' is finished'
                    + (planet.boreholes <= boreholeCap(planetId) ? ': all digging is ' + Math.round(CONFIG.boreholeDig * 100) + '% faster.'
                        : ', past ' + PLANETS[planetId].called + '\'s cap of ' + boreholeCap(planetId) + ', so it adds a little to the optional bonus.') : '');
            if (planetId === mwShown() && !milkyView.hidden) { // in the scene, between the depth panel and the menu
                mwToast(landmark.title, text);
            } else {
                const item = toast('landmark', '', 'is-landmark', 4500);
                item.querySelector('.miner-toast-text').replaceChildren(element('strong', 'miner-toast-title', landmark.title), text);
            }
            sound('achievement');
        }
        seenDepths = now;
    }

    // Digging: a click on Earth. It counts like a click on the asteroid (the same limit and auto-clicker check).
    earthButton.addEventListener('click', (event) => {
        const auto = looksAuto(event, event.detail === 0);
        if (!takeClickToken()) return;
        const shardsBefore = saveState.shardsCaught;
        const planetId = mwShown(); // the planet looked inside
        const depthBefore = mwDepthOf(planetId);
        if (!act(auto ? { type: 'dig', planet: planetId, count: 1, auto: true } : { type: 'dig', planet: planetId, count: 1 })) return;
        if (saveState.shardsCaught > shardsBefore) { // diamond country (digShards())
            toast('shard', 'You dug up a Star Shard! You have ' + saveState.shards + ' now: spend them in the Shard Shop.', 'is-shard', 6000);
            sound('achievement');
            renderShardCount();
        }
        // Behind or slow to draw, as in mine(): the dig counts, but nothing on the page changes for it. Each click
        // used to draw the view again and start the wobble over, and the browser then had to work out the whole page
        // again before it could tell what the next click hit. At an auto-clicker's 50 clicks a second that took longer
        // than the clicks took to come, so they piled up and each freeze was longer than the one before, up to 45 s
        // (crash report #42). The tick's renderMilkyWay() and announceLandmarks() catch the view up afterwards.
        if (performance.now() - event.timeStamp > CLICK_BEHIND_MS || frameGap > SLOW_DRAW_MS) return;
        sound('click');
        mwDug(mwDepthOf(planetId) - depthBefore); // the drill head shakes and "+X km" rises
        isMilkyDug = true; // drawn by the next frame(), once for all the clicks before it
    });
    earthButton.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' && event.repeat) event.preventDefault(); // holding Enter only counts once
    });

    // The drills' cards: Buy, Unlock, Skill tree and the ability
    drillList.addEventListener('click', (event) => {
        const button = event.target.closest('button');
        if (!button || button.disabled) return;
        if (button.dataset.drillTree) {
            openTree(button.dataset.drillTree);
            return;
        }
        const [type, id, attribute] = button.dataset.drillBuy ? ['drill', button.dataset.drillBuy, 'data-drill-buy']
            : button.dataset.drillUnlock ? ['unlock', button.dataset.drillUnlock, 'data-drill-buy']
                : button.dataset.drillAbility ? ['ability', button.dataset.drillAbility, 'data-drill-ability'] : [null];
        if (type === null) return;
        const planetId = type === 'ability' ? ABILITIES[id].planet : drillsPlanet;
        const depthBefore = mwDepthOf(planetId);
        if (!act(type === 'ability' ? { type, id } : { type, planet: planetId, id })) return;
        sound(type === 'ability' ? 'achievement' : 'buy');
        if (type === 'ability') note('Used ' + ABILITIES[id].name);
        if (type === 'ability' && ABILITIES[id].type === 'leap' && planetId === mwShown()) mwDug(mwDepthOf(planetId) - depthBefore); // "+2 km"
        renderMilkyWay();
        saveSoon();
        // the list may have been built again, and the button pressed may be disabled now (can't afford the next, full,
        // the ability used): then its card's Skill tree button
        const again = drillList.querySelector('[' + attribute + '="' + id + '"]');
        const drillId = type === 'ability' ? ABILITIES[id].drill : id;
        (again && !again.disabled ? again : drillList.querySelector('[data-drill-tree="' + drillId + '"]'))?.focus();
    });

    // The skill tree: picking a node, and buying it
    drillTreePopup.addEventListener('click', (event) => {
        const node = event.target.closest('[data-tree-node]');
        if (node) {
            treePicked = node.dataset.treeNode;
            renderDrillTree();
            drillTreeCanvas.querySelector('[data-tree-node="' + treePicked + '"]')?.focus();
            return;
        }
        const buy = event.target.closest('[data-tree-buy]');
        if (!buy || buy.disabled || treeDrill === null) return;
        if (!act({ type: 'node', planet: treePlanet, drill: treeDrill, node: buy.dataset.treeBuy })) return;
        sound('buy');
        renderMilkyWay();
        renderDrillTree();
        saveSoon();
        drillTreeCanvas.querySelector('[data-tree-node="' + treePicked + '"]')?.focus();
    });

    atomPicture.addEventListener('click', (event) => {
        const button = event.target.closest('[data-electron]');
        if (!button) return;
        pickedElectron = button.dataset.electron;
        renderMilkyWay();
        atomPicture.querySelector('[data-electron="' + pickedElectron + '"]')?.focus();
    });

    electronLearn.addEventListener('click', () => {
        if (!act({ type: 'electron', id: pickedElectron })) return;
        sound('buy');
        toast('atom', 'You learned the ' + ELECTRONS[pickedElectron].name + '.');
        renderMilkyWay();
        saveSoon();
    });
    electronExcite.addEventListener('click', () => {
        if (!act({ type: 'excite', id: pickedElectron })) return;
        sound('buy');
        renderMilkyWay();
        saveSoon();
        if (!electronExcite.hidden) electronExcite.focus();
    });

    milkyBuy.addEventListener('click', () => {
        if (!act({ type: 'milkyWay' })) return;
        sound('warp');
        toast('milkyWay', 'The Milky Way is open! Fly inside Earth to start digging.', 'is-welcome', 9000);
        saveSoon();
        history.pushState(null, '', menu.querySelector('[data-miner-view-link="milkyWay"]').href);
        showView('milkyWay');
        renderAll();
    });
    root.querySelector('[data-miner-milky-to-dark]').addEventListener('click', (event) => {
        if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        history.pushState(null, '', menu.querySelector('[data-miner-view-link="darkMatter"]').href);
        showView('darkMatter');
    });

    // ----- Messages in the corner

    // iconName is one of the icons (see iconBox()) to show in front of the text, or '' for none. Gives back the <li>, so
    // a message that gets replaced later (Auto Buy's) can be taken down early.
    function toast(iconName, text, className = '', keepFor = 5000) {
        const item = element('li', 'card miner-toast ' + className);
        if (iconName) item.append(iconBox('miner-toast-icon', iconName));
        item.append(element('span', 'miner-toast-text', text));
        toasts.append(item);
        // At most 4: the oldest goes, but the big ones (is-welcome: an Anomaly finished, welcome back) only once there
        // are no others to take down. Finishing an Anomaly with a Big Crunch brings the crunch's message and up to three
        // achievements right after it, which pushed the finish message out before it was ever seen.
        while (toasts.children.length > 4) {
            ([...toasts.children].find((other) => other !== item && !other.classList.contains('is-welcome')) ?? toasts.firstElementChild).remove();
        }
        setTimeout(() => {
            item.classList.add('is-leaving');
            setTimeout(() => item.remove(), 400);
        }, keepFor);
        return item;
    }

    // ----- The news ticker: a new line every few seconds, some only once you have what they're about

    /** True Monday to Friday from 8:00 to 15:00 (the player's own clock), for the news that only makes sense in school. */
    const schoolHours = () => {
        const now = new Date();
        return now.getDay() >= 1 && now.getDay() <= 5 && now.getHours() >= 8 && now.getHours() < 15;
    };

    /** True from midnight to 5:00 (the player's own clock), for the news telling you to go to bed. */
    const lateNight = () => new Date().getHours() < 5;

    /** True on Saturday and Sunday (the player's own clock). */
    const weekend = () => new Date().getDay() === 0 || new Date().getDay() === 6;

    /** How many buildings the save has, all kinds together. */
    const owned = (s) => Object.values(s.buildings).reduce((total, count) => total + count, 0);

    const NEWS = [
        ['Astronomers still can\'t explain the glittering shards flying past. Miners have stopped asking and started catching.', (s) => (s.shardsCaught ?? 0) > 0],
        ['Shard Shop insists its Ore Crates are "ethically sourced". The ore was not asked.', (s) => (s.shardsCaught ?? 0) > 0],
        ['Local alien files complaint about missing moon.', (s) => s.buildings.excavator > 0],
        ['Scientists confirm: asteroid is "still mostly rock".'],
        ['Geologists baffled by a 10 cm hole in Earth, dug from another galaxy.', (s) => !!s.milkyWay],
        ['Hand Auger owners report blisters, and progress.', (s) => (s.milkyWay?.planets.earth?.drills.auger ?? 0) > 0],
        ['The mantle is confirmed to be "very warm". The drill crew asks for ice cream.', (s) => (s.milkyWay?.planets.earth?.depth ?? 0) >= 35],
        ['Moon dust found in the drill crew\'s sandwiches. It smells of spent gunpowder, as the Apollo crews said.', (s) => !!s.milkyWay?.planets.moon],
        ['The Apollo footprints are doing fine. The hole next to them is new.', (s) => (s.milkyWay?.planets.moon?.depth ?? 0) >= 0.003],
        ['Moonquake reported. The drill crew says it was them.', (s) => (s.milkyWay?.planets.moon?.depth ?? 0) >= 700],
        ['Mars rover spotted following the Rover Corers around. It wants to see what they found.', (s) => !!s.milkyWay?.planets.mars],
        ['InSight\'s mole sends congratulations, from 40 cm down.', (s) => (s.milkyWay?.planets.mars?.depth ?? 0) >= 0.0004],
        ['Dust storm forecast for Mars: dusty, then stormy, then dusty again.', (s) => !!s.milkyWay?.planets.mars],
        ['Water found on Mars. The drill crew fills their kettle.', (s) => (s.milkyWay?.planets.mars?.depth ?? 0) >= 11.5],
        ['Electron caught spinning the wrong way. It says it\'s "just being strange".', (s) => Object.keys(s.milkyWay?.electrons ?? {}).length > 0],
        ['Space Pickaxe Guy asks for a pickaxe that works in zero gravity.', (s) => s.buildings.pickaxe > 0],
        ['Mining Drones form a union. Demands: more batteries, fewer asteroids.', (s) => s.buildings.drone > 0],
        ['Laser Drill accidentally writes "HI MOM" on the side of Mars.', (s) => s.buildings.laser > 0],
        ['Mining Rig spotted taking a nap on the dark side of the asteroid.', (s) => s.buildings.rig > 0],
        ['Asteroid Base opens its first café. The coffee floats away immediately.', (s) => s.buildings.base > 0],
        ['Ore Freighter stuck in traffic behind a slow comet.', (s) => s.buildings.freighter > 0],
        ['Space Station\'s Wi-Fi password is still "password".', (s) => s.buildings.station > 0],
        ['The Moon is now 3% smaller. Werewolves confused.', (s) => s.buildings.excavator > 0],
        ['Planet Cracker cracks a planet. Planet says "ow".', (s) => s.buildings.cracker > 0],
        ['Black Hole Siphon pulls out a sock that went missing in 1987.', (s) => s.buildings.siphon > 0],
        ['Star Forge workers asked to stop calling the Sun "the big oven".', (s) => s.buildings.forge > 0],
        ['Nebula Harvester finds a nebula shaped like a duck. Keeps it.', (s) => s.buildings.nebula > 0],
        ['Dyson Swarm blocks out a star. Nearby planet asks who turned off the lights.', (s) => s.buildings.dyson > 0],
        ['Wormhole Gate opens onto a galaxy that\'s only cats. Gate quickly closed.', (s) => s.buildings.wormhole > 0],
        ['Multiverse Drill meets another you, drilling the other way. Awkward.', (s) => s.buildings.multiverse > 0],
        ['Antimatter and matter meet at a party. Nobody leaves.', (s) => s.crunches > 0],
        ['Universe collapses, starts over. Pluto finally a planet in this one.', (s) => s.crunches > 0],
        ['Breaking: person clicks rock, gets rich. Economists furious.'],
        ['Golden Comet sighted nearby. Experts recommend clicking it.'],
        ['Survey: 9 out of 10 asteroids would rather not be mined.'],
        ['Weather forecast: 40% chance of ore today.'],
        ['Aliens next door ask if they can borrow a cup of ore.'],
        ['Report finds space is "really quite big".'],
        ['Miners name their asteroid Gerald. Gerald has no comment.'],
        ['Your mum called. She wants to know when you\'ll get a real job instead of mining rocks.'],
        ['Pluto still not a planet. Pluto would like everyone to stop bringing it up.'],
        ['Space tourism review: "One star. Nothing to do but rocks."'],
        ['Gravity reported to be working as intended.'],
        ['Teacher confiscates ore from student in the middle of maths.', schoolHours],
        ['Ore found in the school canteen lasagne. Canteen denies everything.', schoolHours],
        ['Rock-paper-scissors tournament on asteroid ends badly for scissors.'],
        ['Historians agree: this is the Ore Age.'],
        ['Comet insurance prices go through the roof.', (s) => s.comets > 0],
        ['Diamond Comet seen. Jewellers everywhere weep.', (s) => s.diamonds > 0],
        ['Auto-Clicker Bot asks for a day off. Request denied: it\'s a robot.', (s) => has(s, 'autoClicker')],
        ['Dark Matter finally found. It was behind the sofa the whole time.', (s) => s.warps > 0],
        ['The galaxy you left behind files a noise complaint about all the warping.', (s) => s.warps > 0],
        ['Stock market crashes as ore becomes worth less than gravel.', (s) => s.allOre >= 1e9],
        ['Billionaire buys a rocket. Ore Mining Inc. buys a thousands.', (s) => s.allOre >= 1e12],

        // The buildings
        ['Space Pickaxe Guy loses his pickaxe. It is now orbiting the asteroid at 3 km/h.', (s) => s.buildings.pickaxe > 0],
        ['Space Pickaxe Guys vote on a team name. "The Rock Botherers" wins by one vote.', (s) => s.buildings.pickaxe > 0],
        ['Space Pickaxe Guy asks about the pension plan. Is told to keep swinging.', (s) => s.buildings.pickaxe > 0],
        ['Space Pickaxe Guy\'s lunchbox drifts off into deep space. Search party sent.', (s) => s.buildings.pickaxe > 0],
        ['So many Space Pickaxe Guys on the asteroid that there\'s now a queue to hit it.', (s) => s.buildings.pickaxe >= 100],
        ['Mining Drone gets stuck in a crater and beeps sadly for three hours.', (s) => s.buildings.drone > 0],
        ['Mining Drones caught racing each other on the night shift.', (s) => s.buildings.drone > 0],
        ['Mining Drone mistakes a passing astronaut for ore. Apologises.', (s) => s.buildings.drone > 0],
        ['Mining Drone update 2.0 adds a "nibble harder" button.', (s) => s.buildings.drone > 0],
        ['Homework eaten by a Mining Drone. Teacher not convinced.', (s) => s.buildings.drone > 0],
        ['Mining Drones now outnumber the stars. They count them at night to make sure.', (s) => s.buildings.drone >= 100],
        ['Laser Drill used to reheat a pizza. The pizza is now a small sun.', (s) => s.buildings.laser > 0],
        ['Laser Drill safety poster: "Do not look into laser with remaining eye."', (s) => s.buildings.laser > 0],
        ['Cats all over the galaxy chase the Laser Drill\'s dot. Production unaffected.', (s) => s.buildings.laser > 0],
        ['Laser Drill operator wins the local laser tag tournament. Banned for life.', (s) => s.buildings.laser > 0],
        ['Laser Drills visible from three galaxies away. Aliens think it\'s a concert.', (s) => s.buildings.laser >= 100],
        ['Mining Rig takes its first steps. Crew cries a little.', (s) => s.buildings.rig > 0],
        ['Mining Rig steps on a smaller Mining Rig. Investigation ongoing.', (s) => s.buildings.rig > 2],
        ['Mining Rig asks for directions to the ore. It is standing on it.', (s) => s.buildings.rig > 0],
        ['Mining Rig gets a parking ticket for standing on the same rock for 400 days.', (s) => s.buildings.rig > 0],
        ['Asteroid Base holds its first quiz night. Every answer is "rock".', (s) => s.buildings.base > 0],
        ['Asteroid Base gym closes after the weights keep floating up to the ceiling.', (s) => s.buildings.base > 0],
        ['Asteroid Base crew: "The view is nice, but it\'s the same view every day."', (s) => s.buildings.base > 0],
        ['Asteroid Base plants its first tree. Tree immediately asks to go home.', (s) => s.buildings.base > 0],
        ['Ore Freighter captain asked to stop doing donuts around Saturn.', (s) => s.buildings.freighter > 0],
        ['Ore Freighter delivery arrives 3 light-years late. Ore still fresh.', (s) => s.buildings.freighter > 0],
        ['Ore Freighter misses the asteroid and delivers ore to the wrong galaxy.', (s) => s.buildings.freighter > 0],
        ['Ore Freighter\'s GPS: "In 400 million kilometres, turn left."', (s) => s.buildings.freighter > 0],
        ['Space Station holds a fire drill. Nobody wants to use the "outside" exit.', (s) => s.buildings.station > 0],
        ['Space Station astronaut films water floating. Video gets 9 billion views.', (s) => s.buildings.station > 0],
        ['Space Station\'s microwave is the most fought-over thing in orbit.', (s) => s.buildings.station > 0],
        ['Space Station flies over the school. Students wave. Station does not wave back.', (s) => s.buildings.station > 0],
        ['Moon Excavator digs up a flag on the Moon. Puts it back, feeling bad.', (s) => s.buildings.excavator > 0],
        ['Moon Excavator finds no cheese at all. Scientists quietly relieved.', (s) => s.buildings.excavator > 0],
        ['Surfers on Earth say the tides are "a bit off" lately.', (s) => s.buildings.excavator > 0],
        ['Moon Excavator drivers asked to stop leaving tyre tracks that spell rude words.', (s) => s.buildings.excavator > 0],
        ['Planet Cracker finds the planet\'s yolk. Ore Mining Inc. makes an omelette.', (s) => s.buildings.cracker > 0],
        ['Astronomers update their star maps for the third time this week.', (s) => s.buildings.cracker > 0],
        ['Planet Cracker cracks the wrong planet. Sends a fruit basket.', (s) => s.buildings.cracker > 0],
        ['People from a cracked planet get 10% off their next planet.', (s) => s.buildings.cracker > 0],
        ['Black Hole Siphon pulls out the TV remote. Nobody wants to know how it got there.', (s) => s.buildings.siphon > 0],
        ['Black Hole Siphon clogged. Plumber refuses to look inside.', (s) => s.buildings.siphon > 0],
        ['Black Hole Siphon worker briefly stretched into spaghetti. Says it tickled.', (s) => s.buildings.siphon > 0],
        ['Time runs slower by the Black Hole Siphon. Workers ask to be paid by the hour.', (s) => s.buildings.siphon > 0],
        ['Star Forge offers a free sunburn to every visitor.', (s) => s.buildings.forge > 0],
        ['Star Forge worker forgets sunscreen. Is now a small star.', (s) => s.buildings.forge > 0],
        ['Star Forge makes a horseshoe the size of Jupiter. Nobody has a horse that big.', (s) => s.buildings.forge > 0],
        ['Star Forge marshmallow night cancelled: no marshmallows survived.', (s) => s.buildings.forge > 0],
        ['Nebula Harvester finds a nebula shaped like a teacher. Miners refuse to touch it.', (s) => s.buildings.nebula > 0],
        ['Space dust allergy season starts early, thanks to the Nebula Harvesters.', (s) => s.buildings.nebula > 0],
        ['Nebula Harvester sneezes. A new star system forms.', (s) => s.buildings.nebula > 0],
        ['Famous telescope picture goes missing. Nebula Harvester looks guilty.', (s) => s.buildings.nebula > 0],
        ['Dyson Swarm panels need cleaning. Window cleaner\'s quote: "a lot".', (s) => s.buildings.dyson > 0],
        ['Star inside the Dyson Swarm asks for a bit of privacy.', (s) => s.buildings.dyson > 0],
        ['Solar panel sellers all over the galaxy retire happy.', (s) => s.buildings.dyson > 0],
        ['From far away, the Dyson Swarm makes the star look like a disco ball.', (s) => s.buildings.dyson > 0],
        ['Wormhole Gate takes a shortcut. Arrives yesterday.', (s) => s.buildings.wormhole > 0],
        ['Wormhole Gate delivers ore before it was mined. Accountants cry.', (s) => s.buildings.wormhole > 0],
        ['Man walks through the Wormhole Gate and comes back with a slightly different haircut.', (s) => s.buildings.wormhole > 0],
        ['Wormhole Gate used to skip Monday. Monday still happens, just somewhere else.', (s) => s.buildings.wormhole > 0],
        ['Multiverse Drill finds a universe where the rocks mine people.', (s) => s.buildings.multiverse > 0],
        ['Multiverse Drill reaches a universe where the asteroid clicks you.', (s) => s.buildings.multiverse > 0],
        ['In one universe you never started mining. That universe is very boring.', (s) => s.buildings.multiverse > 0],
        ['Multiverse Drill finds a universe where Pluto is the only planet. Pluto very smug.', (s) => s.buildings.multiverse > 0],
        ['You from another universe sends a postcard: "The ore is better here."', (s) => s.buildings.multiverse > 0],
        ['There are now more Multiverse Drills than universes. Physicists worried.', (s) => s.buildings.multiverse >= 50],
        ['Time Quarry digs up next week\'s ore. Next week files a complaint.', (s) => s.buildings.timeQuarry > 0],
        ['Time Quarry workers clock out before they clock in. Payroll gives up.', (s) => s.buildings.timeQuarry > 0],
        ['Dinosaurs puzzled by tiny hole in the ground. Ore Mining Inc. says sorry, 66 million years late.', (s) => s.buildings.timeQuarry > 0],
        ['Loom of Time drops a stitch. A small galaxy unravels.', (s) => s.buildings.stringLoom > 0],
        ['Physicists finally prove string theory, then find out it was knitting all along.', (s) => s.buildings.stringLoom > 0],
        ['Cosmic cat finds a Loom of Time. Ore production down 40% for the day.', (s) => s.buildings.stringLoom > 0],
        ['Big Bang Reactor goes off. Lab coat now has a universe stuck to it.', (s) => s.buildings.bigBangReactor > 0],
        ['Health and safety asks Big Bang Reactor staff to stop saying "hold my coffee" first.', (s) => s.buildings.bigBangReactor > 0],
        ['Tiny universe inside a Big Bang Reactor starts its own ore company. Lawyers called.', (s) => s.buildings.bigBangReactor > 0],
        ['Reality Printer out of ink. Universe comes out in black and white.', (s) => s.buildings.realityPrinter > 0],
        ['Reality Printer jams. Somewhere, a planet is printed sideways.', (s) => s.buildings.realityPrinter > 0],
        ['Reality Printer asks for a driver update. It\'s the size of a galaxy.', (s) => s.buildings.realityPrinter > 0],
        ['Infinity Mine reaches a new depth record. Same as yesterday\'s, plus one.', (s) => s.buildings.infinityMine > 0],
        ['Rock dropped into the Infinity Mine still hasn\'t landed. Bets taken.', (s) => s.buildings.infinityMine > 0],
        ['Infinity Mine finds the bottom. Turns out it was a sticker that said "not the bottom".', (s) => s.buildings.infinityMine > 0],
        ['Asteroid now has more machines on it than rock.', (s) => owned(s) >= 500],
        ['Ore Mining Inc. runs out of names for its buildings. Starts calling them "Steve".', (s) => owned(s) >= 1000],

        // Clicks, comets and achievements
        ['Doctors warn of a new illness: "clicker\'s finger".', (s) => s.clicks >= 1000],
        ['Your mouse asks if it can retire.', (s) => s.clicks >= 10000],
        ['Mouse makers name a factory after you.', (s) => s.clicks >= 100000],
        ['Critical click shakes the asteroid. Nearby miners spill their coffee.', (s) => s.crits > 0],
        ['Scientists study your critical clicks. Conclusion: "very clicky".', (s) => s.crits >= 100],
        ['Comet makes a wish on a shooting star. Wishes not to be clicked.', (s) => s.comets > 0],
        ['Comet asks for directions. Gets clicked.', (s) => s.comets > 0],
        ['Comets complain about being caught so much. They\'re advised to hire a lawyer.', (s) => s.comets >= 10],
        ['Comets now take the long way round your asteroid.', (s) => s.comets >= 100],
        ['Diamond prices crash as someone keeps catching Diamond Comets.', (s) => s.diamonds >= 5],
        ['Everything is suddenly going faster. Experts blame a comet.', (s) => Object.values(s.buffs).some((buff) => buff.until > s.tick)],
        ['Local miner gets an achievement. Tells everyone about it.', (s) => s.achievements.length > 0],
        ['Trophy shelf on the asteroid collapses under the weight.', (s) => s.achievements.length >= 10],

        // Warp Jumps and Big Crunches
        ['Warp Jump leaves behind one very confused Space Pickaxe Guy.', (s) => s.warps > 0],
        ['Dark Matter turns out to be normal matter that\'s just shy.', (s) => s.warps > 0],
        ['Old asteroid sends a message: "Did you mean to leave me?"', (s) => s.warps > 0],
        ['Travel agents ask you to stop warping without telling them.', (s) => s.warps >= 5],
        ['Universe guidebook adds a page about you. It just says "warps a lot".', (s) => s.warps >= 10],
        ['Dark Matter scientists turn off the lights to see it better.', (s) => s.darkUpgrades.length > 0],
        ['Big Crunch survivors start a support group. Meetings are very short.', (s) => s.crunches > 0],
        ['Antimatter touches a sandwich. Sandwich and lunch break both gone.', (s) => s.crunches > 0],
        ['Universe 2: now with 20% fewer mistakes.', (s) => s.crunches > 0],
        ['Antimatter shop opens. Everything is sold backwards.', (s) => s.antiUpgrades.length > 0],
        ['Time keeps starting over. Calendars sold out everywhere.', (s) => s.crunches >= 3],
        ['Big Rip survivors say the multiverse felt "a bit drafty" for a second.', (s) => s.rips > 0],
        ['Strange Matter turns out to be normal matter that went to art school.', (s) => s.rips > 0],
        ['Physicist finds a strangelet in their soup. Soup now stranger than before.', (s) => s.rips > 0],
        ['Multiverse sewn back together. A few universes are on inside out.', (s) => s.rips >= 3],
        ['Space Pickaxe Guys try to climb the skill tree. It\'s not that kind of tree.', (s) => s.skills.length > 0],
        ['Skill tree grows a new branch. Gardeners from three galaxies come to look.', (s) => s.skills.length >= 10],
        ['Autopilot warps the company to a new galaxy. Nobody was told.', (s) => hasSkill(s, 'autoWarp')],
        ['Scientists finally write down the Theory of Everything. It just says "mine more ore".', (s) => hasSkill(s, 'theory')],

        // How much ore you've mined
        ['Start-up miner dreams of owning a whole pickaxe one day.', (s) => s.allOre < 1000],
        ['Ore Mining Inc. hits a million ore. Throws a party on the asteroid.', (s) => s.allOre >= 1e6],
        ['Bank asks if you\'d like to open an ore account.', (s) => s.allOre >= 1e6],
        ['Tax office sends you a letter. It is 9 light-years long.', (s) => s.allOre >= 1e9],
        ['Ore now used as money in 14 galaxies.', (s) => s.allOre >= 1e15],
        ['There\'s officially more ore in your storage than in the universe. Nobody knows how.', (s) => s.allOre >= 1e18],
        ['Your ore pile can now be seen from other dimensions.', (s) => s.allOre >= 1e21],

        // School, night and weekend
        ['Student caught mining ore during an English test. Says it counts as reading.', schoolHours],
        ['Headteacher announces: ore is not a good excuse for missing homework.', schoolHours],
        ['IT department notices one computer using all the school Wi-Fi to mine rocks.', schoolHours],
        ['Teacher asks what everyone is doing. Whole class says "maths".', schoolHours],
        ['Physics teacher confirms: a click is not a unit of force.', schoolHours],
        ['Breaking: the break is over. Get back to class.', schoolHours],
        ['It\'s the middle of the night. The asteroid would like to sleep now.', lateNight],
        ['Night shift Space Pickaxe Guys saw you clicking at this hour. They\'re worried.', lateNight],
        ['Fun fact: the asteroid doesn\'t have a bedtime. You do.', lateNight],
        ['It\'s the weekend. Space Pickaxe Guys ask for double pay.', weekend],
        ['Weekend sale on the asteroid: all rocks 0% off.', weekend],

        // Everything else
        ['Scientists find a new mineral. They call it "more ore".'],
        ['Rock reported missing. It was in your pocket.'],
        ['Space lawyer argues the asteroid has the right to remain silent. Asteroid agrees.'],
        ['Astronaut drops a spoon. Spoon is now a satellite :)'],
        ['Survey: rocks rank "being mined" just above "being skipped across a lake".'],
        ['Galaxy\'s first ore museum opens. It\'s just rocks.'],
        ['Ore prices up 2%, down 2%, up 2% again. Economists take a nap.'],
        ['Alien tourist asks where the gift shop is. Is given a rock.'],
        ['New study: staring at ore for hours is "probably fine".'],
        ['Asteroid belt tightened by one notch.'],
        ['Mars sends a strongly worded letter about "all the drilling".'],
        ['Saturn\'s rings checked for ore. Rings say "excuse me?".'],
        ['Venus too hot to mine. Miners go to the beach instead.'],
        ['Jupiter refuses to be mined. Says it\'s "mostly gas, thank you".'],
        ['Neptune complains that nobody ever visits.'],
        ['Mercury asks everyone to stop calling it "the small hot one".'],
        ['Earth sends the miners a care package: socks and a bag of crisps.'],
        ['Astronomers spot a star shaped like a pickaxe. Miners salute.'],
        ['Space radio has played the same song for 4 years. Nobody can reach the off button.'],
        ['Rock band formed on the asteroid. It\'s literally a band of rocks.'],
        ['Meteor shower forecast: bring an umbrella. A strong one.'],
        ['Space pigeon delivers ore order. Wants to be paid in breadcrumbs.'],
        ['Alien inspector gives the asteroid 4 out of 5 stars. Lost a point for being "too rocky".'],
        ['Report: ore mined today could fill 400 swimming pools. Nobody asked.'],
        ['Rocket fuel prices go up. Miners start pedalling.'],
        ['Robot vacuum sent to clean up space. Still going.'],
        ['Astronaut found after 6 years: "I was just getting some ore."'],
        ['Study shows 100% of rocks are made of rock.'],
        ['Space police pull over an ore truck for going faster than light.'],
        ['Alien kids want ore-flavoured ice cream. Ice cream shop says no.'],
        ['Galactic news: nothing happened today. Apart from all the mining.'],
        ['Ore found inside a smaller ore. Scientists: "It\'s ore all the way down."'],
        ['Astronaut tries to whistle in space. Nothing happens.'],
        ['Moonwalk championship cancelled after everyone floats away.'],
        ['Rock collector asks to be left alone with the asteroid for "just five minutes".'],
        ['Martians offer one Mars for two ore. Deal turned down.'],
        ['Space weather: solar wind from the east, light comet showers in the afternoon.'],
        ['New planet discovered. Already has a "Mining soon" sign on it.'],
        ['Satellite photobombs a telescope picture. Says sorry.'],
        ['Self-help book "Just Keep Clicking" tops the galactic bestseller list.'],
        ['Ore Mining Inc. picks a motto. "We rock" wins.'],
        ['Black holes officially less scary than Monday mornings.'],
        ['Galaxy closed for repairs. Nobody notices.'],
        ['Space ant found carrying 50 times its weight in ore. Hired on the spot.'],
        ['Alien chef serves ore soup. Reviews say "crunchy".'],
        ['Asteroid gets a birthday cake. The candles won\'t stay lit in space.'],
        ['Galactic Rock Board rates your rock "decent".'],
        ['Earth sends its best pickaxe. It\'s a spoon.'],
        ['HB Hub chat goes quiet. Everyone is busy mining ore.'],
        ['Casino offers to swap chips for ore. Ore Mining Inc. says no thanks.'],
        ['Matador players ask if the asteroid is for sale. It\'s not.'],
        ['Chess grandmaster loses to an asteroid. The asteroid didn\'t move once.'],
        ['Alien newspaper runs out of rock puns. Uses "ore-some" again.'],
        ['Hamster on a wheel hired to power the asteroid. Asks for a raise.'],
        ['Shooting star turns out to be a lost Ore Freighter. Wish still counts.'],
        ['Scientists fail to explain why the asteroid smells like toast.'],
        ['UFO sighted near the asteroid. It\'s just a frisbee.'],
        ['Galaxy-wide survey: favourite colour of ore is "ore-ange".'],
        ['Astronaut\'s mum asks if they\'re wearing a warm enough spacesuit.'],
        ['Space spider builds a web between two asteroids. Catches a comet.'],
        ['Alien influencer posts selfie with the asteroid. 3 likes.'],
        ['Asteroid voted "Most Likely to Be Mined" in the galaxy yearbook.'],
        ['Galactic lottery won by a rock. Rock spends it all on some ore.'],
        ['Miner discovers the keyboard. Spacebar mines the asteroid, and the Hot Key Panel upgrade adds more. See How to play.'],
        ['Breaking news: rock broken. More at eleven.'],
        ['Area man mines rock for six hours. Buys slightly bigger rock.'],
        ['Asteroid starts therapy. Therapist says it has "a lot of holes".'],
        ['Asteroid enters witness protection. New name: "Asteroid 2".'],
        ['The Moon\'s dark side turns out to just be its emo phase.'],
        ['The Sun announces it will retire in 5 billion years. Asks everyone not to make a fuss.'],
        ['Shooting star grants your wish. You wished for more ore. The shooting star is disappointed in you.'],
        ['Time traveller from the year 3026 arrives with one warning: "Don\'t sell your ore." Then leaves.'],
        ['Alien abducts a cow, sees the ore prices, puts the cow back and takes a rock instead.'],
        ['Alien tries pineapple pizza. Leaves Earth a one-star review and a warning.'],
        ['Astronaut sneezes inside their helmet. Has to live with it for the next six hours.'],
        ['Correction: in space, everyone can hear you scream. They\'re just too polite to say anything.'],
        ['Rock-throwing banned on the asteroid after someone threw the asteroid.'],
        ['Rock promoted to boulder. Throws a party. The party is mostly gravel.'],
        ['Space flat-earth society announces the asteroid is flat. The asteroid is shaped like a potato.'],
        ['Fortune cookie on the asteroid says: "You will find rock." It is right.'],
        ['Astronaut locks the keys inside the rocket. Nearest locksmith is 4 light-years away and charges by the light-year.'],
        ['Astronaut\'s out-of-office email: "I am in space. Very out of the office."'],
        ['Black hole spotted eating crisps. Experts call it "a very messy eater".'],
        ['Scientists ask the asteroid how old it is. It won\'t say, but it looks good for 4.6 billion.'],
        ['Space dentist warns against chewing on asteroids. Business has never been better.'],
        // ...and some sillier ones about what you have
        ['Mining Drone writes a poem. It\'s just "beep" 400 times. Critics call it "moving".', (s) => s.buildings.drone > 0],
        ['Laser Drill pointed at a mirror "just to see what happens". Ore Mining Inc. now has one fewer Laser Drill.', (s) => s.buildings.laser > 0],
        ['The tide goes out and doesn\'t come back. Moon Excavator whistles innocently.', (s) => s.buildings.excavator > 0],
        ['Planet Cracker asked to crack a nut. Cracks the planet the nut was on. The nut is fine.', (s) => s.buildings.cracker > 0],
        ['Black Hole Siphon worker drops their phone in. It comes out in 2071 with 1% battery.', (s) => s.buildings.siphon > 0],
        ['Wormhole Gate review: "Got there before I left and had to wait for myself. 3/5."', (s) => s.buildings.wormhole > 0],
        ['Multiverse Drill finds a universe where you revise for tests. Nobody there is happy either.', (s) => s.buildings.multiverse > 0],
        ['Time Quarry digs up a fossil of a Space Pickaxe Guy. He is still swinging.', (s) => s.buildings.timeQuarry > 0],
        ['Big Bang Reactor\'s user manual has one page. It just says "don\'t".', (s) => s.buildings.bigBangReactor > 0],
        ['Reality Printer asked to print a cat. Prints the word "cat" in Comic Sans. Technically correct.', (s) => s.buildings.realityPrinter > 0],
        ['The Infinity Mine\'s lift music has been playing for 40 years. It\'s still on the first verse.', (s) => s.buildings.infinityMine > 0],
        ['Your mouse button files for divorce. It wants half the ore.', (s) => s.clicks >= 25000],
        ['Golden Comet clicked so often it takes out a restraining order.', (s) => s.comets >= 10],
        ['Star Shard caught. Somewhere, a star is checking its pockets.', (s) => (s.shardsCaught ?? 0) > 0],
        ['Achievement unlocked: so many achievements that this is one. (It isn\'t.)', (s) => s.achievements.length >= 25],
        ['Warp Jump pilot admits they "just press the big button and hope".', (s) => s.warps > 0],
        ['The Big Crunch flattens the whole universe. Someone\'s toast still lands butter side down.', (s) => s.crunches > 0],
        ['Strange Matter caught moving the furniture around when nobody is looking.', (s) => s.rips > 0],
        ['Your ore pile collapses into a black hole. The accountants count it as an asset.', (s) => s.allOre >= 1e24],
        ['Cosmic Engine crew find a spare screw. Nobody knows where it goes. The Engine works anyway. For now.', (s) => s.engineStage >= 1],
        ['Student mining ore in class says it\'s "a geology project". Teacher gives it a B-.', schoolHours],
        ['Teacher walking past. Quick, open a spreadsheet.', schoolHours],
        ['Your bed called. It misses you.', lateNight],
        ['The ore will still be here in the morning. You, on the other hand, will be very tired.', lateNight],
        ['It\'s the weekend. The asteroid put up a "closed" sign. Everyone ignored it.', weekend],
        // The Cosmic Engine, once there's something built
        ['Scientists ask what the Cosmic Engine is for. The engineers say: "You\'ll see."', (s) => s.warps > 0],
        ['Cosmic Engine news: the Scaffolding is up. Machines keep working a little while their miners are away.', (s) => s.engineStage >= 1],
        ['Cosmic Engine news: the Cargo Bay opens. Comets slow down to have a look.', (s) => s.engineStage >= 2],
        ['Cosmic Engine news: Fuel Lines connected. Comets are queuing up to get in.', (s) => s.engineStage >= 3],
        ['Cosmic Engine news: the Crew Deck is done. Badges handed out, snacks still missing.', (s) => s.engineStage >= 4],
        ['Cosmic Engine news: the Foundation Seal holds. Everything mines a bit more, out of pride.', (s) => s.engineStage >= 5],
        ['Cosmic Engine news: the Reactor Ring spins up. Warp Jumps feel a little darker already.', (s) => s.engineStage >= 6],
        ['Cosmic Engine news: Coolant Loops installed. The machines say it\'s nice and chilly in there.', (s) => s.engineStage >= 7],
        ['Cosmic Engine news: Power Grid online. Someone already plugged a kettle into it.', (s) => s.engineStage >= 9],
        ['Cosmic Engine news: Thruster Mounts bolted on. Big Crunches now feel slightly crunchier.', (s) => s.engineStage >= 11],
        // The Exhaust Nozzle's perk: lines that only come once it's done
        ['Cosmic Engine news: the Exhaust Nozzle works. Neighbouring galaxies complain about the noise.', (s) => s.engineStage >= 14],
        ['Engine Crew union demands a second Exhaust Nozzle "for symmetry".', (s) => s.engineStage >= 14],
        ['The Cosmic Engine burps. Three nebulas are now slightly warmer.', (s) => s.engineStage >= 14],
        ['Tourists queue for selfies with the Cosmic Engine. It does not smile back.', (s) => s.engineStage >= 14],
        ['Engine inspector finds a Space Pickaxe Guy asleep in the Plasma Chamber. He says it\'s "cosy".', (s) => s.engineStage >= 14],
        ['Cosmic Engine news: the Star Charts are in. Nobody can fold them back up.', (s) => s.engineStage >= 16],
        ['Cosmic Engine news: the Bridge has a captain\'s chair now. Everyone wants to sit in it.', (s) => s.engineStage >= 19],
        ['Cosmic Engine news: the Countdown Clock is ticking. Very loudly. All night.', (s) => s.engineStage >= 23],
        ['Cosmic Engine news: Launch Clamps fitted. The Cosmic Engine is straining to go somewhere.', (s) => s.engineStage >= 24],
        ['IGNITION! The Cosmic Engine roars to life. The universe will need a moment.', (s) => s.engineStage >= 25],
        ['Scientists confirm: stacking Anomalies is "not recommended". Miners stack them anyway.', (s) => s.engineStage >= 14],
        ['Survivor of The Gauntlet asked how it was. Just stares into the distance.', (s) => s.engineStage >= 14],
        // Engine #2, the Starforge (its Bedrock's perk: lines that only come once it's done)
        ['Starforge news: Bedrock laid. Blacksmiths from three galaxies have applied for the job.', (s) => s.engineStage >= 26],
        ['Starforge news: the Anvil Plate is in. It is very, very heavy. Nobody knows how it got there.', (s) => s.engineStage >= 27],
        ['Starforge news: Tool Racks fitted. Every hammer has a name. Most of them are "Gerald".', (s) => s.engineStage >= 28],
        ['Starforge news: the Anvil Seal holds. A bell has been hung, "for the comets".', (s) => s.engineStage >= 30],
        ['Starforge news: the Bellows breathe. The forge sounds like it\'s snoring.', (s) => s.engineStage >= 32],
        ['Starforge news: Heat Shields up. Somebody can finally see next week coming.', (s) => s.engineStage >= 34],
        ['Starforge news: the Crucible is poured. It smells faintly of hot ore and ambition.', (s) => s.engineStage >= 36],
        ['Starforge news: the Starbound Hall opens. The Cosmic Engine gets the best spot by the window.', (s) => s.engineStage >= 39],
        ['Starforge news: the Hammer Head is mounted. Please do not stand under the Hammer Head.', (s) => s.engineStage >= 41],
        ['Starforge news: Shockwave Dampers fitted. Neighbouring galaxies say thank you.', (s) => s.engineStage >= 44],
        ['Starforge news: Quench Tanks filled. The steam can be seen from the next universe over.', (s) => s.engineStage >= 46],
        ['Starforge news: the Master Mould is ready. It is star-shaped. Of course it is.', (s) => s.engineStage >= 49],
        ['FIRST LIGHT! The Starforge strikes its first star. Astronomers have to update every chart.', (s) => s.engineStage >= 50],
        ['A Forgemaster was asked what they forge. "Stars," they said, and went back to work.', (s) => s.engineStage >= 26],
        ['The Starforge\'s anvil rings again. Somewhere, a comet flinches.', (s) => s.engineStage >= 26],
        // Build #3 on (HBHUB_MINER_BUILDS): each one's own line once its first stage is done, and its finale once it's
        // all done, only while it's the build being built or one of the 2 before it, so old builds don't crowd the ticker
        ...Object.keys(ENGINES).map(Number).filter((number) => ENGINES[number].news).flatMap((number) => {
            const start = (number - 1) * CONFIG.engineStageTotal;
            const isRecent = (s) => engineNumber(s) - number <= 2;
            return [
                [ENGINES[number].news, (s) => s.engineStage > start && isRecent(s)],
                [ENGINES[number].finale + '! The ' + ENGINES[number].name + ' is done. On to the next build.',
                    (s) => s.engineStage >= start + CONFIG.engineStageTotal && isRecent(s)],
            ];
        }),
    ];
    let lastNews = -1;

    function renderTicker() {
        if (engineNews !== null) { // a stage just done (adoptEngine()) goes first
            ticker.textContent = engineNews;
            engineNews = null;
            ticker.classList.remove('is-new');
            void ticker.offsetWidth;
            ticker.classList.add('is-new');
            return;
        }
        const choices = NEWS.map((news, index) => index).filter((index) => index !== lastNews && (!NEWS[index][1] || NEWS[index][1](state)));
        lastNews = choices[Math.floor(Math.random() * choices.length)];
        ticker.textContent = NEWS[lastNews][0];
        ticker.classList.remove('is-new');
        void ticker.offsetWidth;
        ticker.classList.add('is-new');
    }
    setInterval(() => {
        if (!isPlaying || document.hidden) return;
        step('news ticker');
        renderTicker();
        step(null);
    }, 9000);

    // ----- Sounds, made here rather than loaded. Browsers only let a page play sound once it's been clicked.

    const SOUND_KEY = 'hbHubMinerSound';
    let isSoundOn = true;
    try {
        isSoundOn = localStorage.getItem(SOUND_KEY) !== 'off';
    } catch {
        // no storage (a private window): the sound is just on
    }
    let audio = null;
    // The sounds an auto-clicker (or a hot key held down) can play dozens of times a second: [the group, the least ms
    // between two of the group], so they don't pile up into hundreds of tones at once. A click and a crit share theirs.
    const SOUND_GAPS = { click: ['click', 35], crit: ['click', 35], buy: ['buy', 60] };
    const lastSoundAt = {}; // group => performance.now() of the last one played

    function wakeAudio() {
        try {
            audio ??= new AudioContext();
            if (audio.state === 'suspended') audio.resume();
        } catch {
            audio = null; // no Web Audio: no sounds
        }
    }

    // One note: [frequency, starts after (s), lasts (s), wave, volume, slides to frequency]
    function tone([frequency, after, length, wave = 'sine', volume = 0.2, slideTo = null]) {
        const now = audio.currentTime + after;
        const oscillator = audio.createOscillator();
        const gain = audio.createGain();
        oscillator.type = wave;
        oscillator.frequency.setValueAtTime(frequency, now);
        if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, now + length);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(volume, now + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + length);
        oscillator.connect(gain).connect(audio.destination);
        oscillator.start(now);
        oscillator.stop(now + length + 0.05);
    }

    const SOUNDS = {
        click: [[200, 0, 0.07, 'triangle', 0.12, 90]],
        crit: [[520, 0, 0.12, 'square', 0.08, 1040], [200, 0, 0.08, 'triangle', 0.12, 90]],
        buy: [[660, 0, 0.1, 'sine', 0.15], [990, 0.07, 0.14, 'sine', 0.15]],
        comet: [[1200, 0, 0.3, 'sine', 0.06], [1500, 0.12, 0.3, 'sine', 0.06], [1800, 0.24, 0.4, 'sine', 0.06]],
        catch: [[523, 0, 0.15, 'triangle', 0.2], [659, 0.08, 0.15, 'triangle', 0.2], [784, 0.16, 0.15, 'triangle', 0.2], [1047, 0.24, 0.35, 'triangle', 0.2]],
        achievement: [[784, 0, 0.18, 'square', 0.07], [988, 0.12, 0.18, 'square', 0.07], [1175, 0.24, 0.4, 'square', 0.07]],
        warp: [[80, 0, 1.2, 'sawtooth', 0.1, 2400], [120, 0.1, 1.1, 'sine', 0.15, 3000]],
        rip: [[1600, 0, 0.9, 'sawtooth', 0.08, 50], [220, 0.05, 0.5, 'square', 0.05, 1800], [60, 0.4, 1.1, 'sine', 0.18, 30]],
        // The Cosmic Engine (once the Exhaust Nozzle is done): a clunk and a hiss when it gets parts, a roar for a stage
        engine: [[90, 0, 0.18, 'square', 0.08, 60], [140, 0.1, 0.25, 'triangle', 0.1, 70], [2400, 0.15, 0.3, 'sawtooth', 0.02, 1200]],
        engineStage: [[55, 0, 1.6, 'sawtooth', 0.12, 220], [110, 0.2, 1.4, 'square', 0.06, 440], [880, 0.9, 0.6, 'sine', 0.1, 1760]],
        // The Starforge (once its Bedrock is done): an anvil ringing when it gets parts, a hammer blow and a long ring for
        // a stage. And the Anvil Seal's comet bell.
        forge: [[1760, 0, 0.3, 'triangle', 0.09, 1700], [2637, 0, 0.45, 'sine', 0.05, 2600], [880, 0.01, 0.12, 'square', 0.03, 600]],
        forgeStage: [[110, 0, 0.5, 'square', 0.12, 55], [1319, 0.05, 1.6, 'sine', 0.1, 1300], [1976, 0.1, 1.4, 'triangle', 0.06, 1960], [2637, 0.6, 1.0, 'sine', 0.05]],
        bell: [[2093, 0, 0.8, 'sine', 0.08], [2637, 0.05, 0.7, 'sine', 0.05], [3136, 0.1, 0.6, 'sine', 0.03]],
        // The 3D asteroid breaking (breakRock()): a crackle, a deep crunch, then the nuggets landing
        break: [[2400, 0, 0.04, 'square', 0.025, 1800], [3100, 0.07, 0.04, 'square', 0.02, 2200], [2000, 0.14, 0.04, 'square', 0.02, 1400],
            [180, 0.2, 0.5, 'sawtooth', 0.13, 30], [90, 0.22, 0.7, 'square', 0.08, 25], [55, 0.2, 0.9, 'sine', 0.2, 28],
            [1568, 0.9, 0.12, 'triangle', 0.04], [2093, 1.0, 0.12, 'triangle', 0.035], [2637, 1.1, 0.18, 'triangle', 0.03]],
        // A Star Shard: a glittery shimmer when one shows up, and a run up the scale when it's caught
        shard: [[1568, 0, 0.25, 'sine', 0.05], [2349, 0.08, 0.25, 'sine', 0.04], [3136, 0.16, 0.4, 'sine', 0.03]],
        shardCatch: [[1047, 0, 0.12, 'triangle', 0.15], [1319, 0.06, 0.12, 'triangle', 0.15], [1568, 0.12, 0.12, 'triangle', 0.15],
            [2093, 0.18, 0.4, 'sine', 0.12], [2637, 0.26, 0.5, 'sine', 0.08]],
    };

    function sound(name) {
        if (!isSoundOn) return;
        const gap = SOUND_GAPS[name];
        if (gap) {
            const now = performance.now();
            if (now - (lastSoundAt[gap[0]] ?? 0) < gap[1]) return;
            lastSoundAt[gap[0]] = now;
        }
        wakeAudio();
        if (audio === null) return;
        SOUNDS[name].forEach(tone);
    }

    function renderSound() {
        soundButton.setAttribute('aria-pressed', String(isSoundOn));
        soundButton.title = isSoundOn ? 'Sound on' : 'Sound off';
    }

    soundButton.addEventListener('click', () => {
        isSoundOn = !isSoundOn;
        try {
            localStorage.setItem(SOUND_KEY, isSoundOn ? 'on' : 'off');
        } catch {
            // only kept until the page is closed
        }
        renderSound();
        sound('buy');
    });
    renderSound();
    document.addEventListener('pointerdown', wakeAudio, { once: true });
    document.addEventListener('keydown', wakeAudio, { once: true });

    // ----- Clicking the asteroid: a floating number where it was clicked and bits of rock flying off

    // The Shard Shop's click effects that change the bits (.miner-bit.is-<look> in spaceOreMiner.css): effect => look.
    // Shockwave only adds a ring, Supernova a gold ring as well as its stars, and Darts throws darts (.miner-dart) instead
    // of bits.
    const BIT_LOOKS = {
        confetti: 'confetti', twinkle: 'twinkle', bubbles: 'bubbles', pixels: 'pixels', snowfall: 'snowfall',
        embers: 'embers', coins: 'coins', supernova: 'twinkle',
    };

    function burst(x, y, ore, isCrit) {
        // Plenty on screen already, or none to see (mined with Space from another view, where they'd never finish
        // animating and so never go away)
        if (field.childElementCount > 120 || views.ore.hidden) return;
        const number = element('span', 'miner-float' + (isCrit ? ' is-crit' : ''), '+' + format(ore, { decimals: true }) + (isCrit ? ' CRIT!' : ''));
        number.style.setProperty('--x', x + 'px');
        number.style.setProperty('--y', y + 'px');
        number.addEventListener('animationend', () => number.remove());
        field.append(number);
        if (isMotionReduced()) return;

        // The click effect bought in the Shard Shop: something else instead of rock (BIT_LOOKS), and/or a ring going out
        const effect = saveState.effect ?? null;
        // (Darts only on a crit, for the bullseye)
        if (effect === 'shockwave' || effect === 'supernova' || (effect === 'darts' && isCrit)) {
            const ring = element('span', 'miner-ring' + (isCrit || effect === 'supernova' ? ' is-crit' : ''));
            ring.style.setProperty('--x', x + 'px');
            ring.style.setProperty('--y', y + 'px');
            ring.addEventListener('animationend', () => ring.remove());
            field.append(ring);
        }
        // Darts: one flies in from the side and sticks where the click hit (three around it on a crit, with gold
        // flights and a gold ring for the bullseye), wobbles and fades. No bits, so it's just the darts.
        if (effect === 'darts') {
            for (let i = 0; i < (isCrit ? 3 : 1); i++) {
                const dart = element('span', 'miner-dart' + (isCrit ? ' is-crit' : ''));
                const spread = i === 0 ? 0 : 14;
                // Pointing the way it flew: from the left or the right, a bit up or down
                const angle = (Math.random() < 0.5 ? 0 : 180) + (Math.random() - 0.5) * 60;
                dart.style.setProperty('--x', x + (Math.random() - 0.5) * spread * 2 + 'px');
                dart.style.setProperty('--y', y + (Math.random() - 0.5) * spread * 2 + 'px');
                dart.style.setProperty('--angle', angle + 'deg');
                dart.style.animationDelay = i * 90 + 'ms';
                dart.addEventListener('animationend', () => dart.remove());
                field.append(dart);
            }
        }
        const look = BIT_LOOKS[effect] ?? null;
        // The 3D asteroid's cartoon chips and dust instead of the usual bits (a Shard Shop look still has its own)
        const isRockBits = rockCanvas !== null && look === null && effect !== 'darts';
        if (isRockBits) rockBits(x, y, isCrit, effect === 'supernova' ? 2 : 1);
        for (let i = 0; i < (effect === 'darts' || isRockBits ? 0 : (isCrit ? 10 : 5) * (effect === 'supernova' ? 2 : 1)); i++) {
            const bit = element('span', 'miner-bit' + (look !== null ? ' is-' + look : ''));
            if (look === 'confetti' || look === 'pixels') bit.style.setProperty('--hue', String(Math.floor(Math.random() * 360)));
            // Embers float up and snow drifts down; the rest fly off every way
            const angle = look === 'embers' ? -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 0.9
                : look === 'snowfall' ? Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 0.9 : Math.random() * Math.PI * 2;
            const distance = 40 + Math.random() * (isCrit ? 120 : 70);
            bit.style.setProperty('--x', x + 'px');
            bit.style.setProperty('--y', y + 'px');
            bit.style.setProperty('--dx', Math.cos(angle) * distance + 'px');
            bit.style.setProperty('--dy', Math.sin(angle) * distance + 'px');
            bit.style.setProperty('--size', 4 + Math.random() * 6 + 'px');
            bit.addEventListener('animationend', () => bit.remove());
            field.append(bit);
        }
        // The Crucible Seal's sparks, unless they've been turned off
        if (!engineEffectsOn('sparks') || saveState.sparks === false) return;
        for (let i = 0; i < (isCrit ? 8 : 3); i++) {
            const spark = element('span', 'miner-spark');
            const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.4; // mostly upwards
            const distance = 50 + Math.random() * (isCrit ? 140 : 90);
            spark.style.setProperty('--x', x + 'px');
            spark.style.setProperty('--y', y + 'px');
            spark.style.setProperty('--dx', Math.cos(angle) * distance + 'px');
            spark.style.setProperty('--dy', Math.sin(angle) * distance + 'px');
            spark.addEventListener('animationend', () => spark.remove());
            field.append(spark);
        }
    }

    // ----- Spotting auto-clickers. The server can't (all it gets is how many clicks there were each second), so the page
    // looks at each click as it happens and marks the ones that look like an auto-clicker's, which then only mine
    // autoValue (the click action's 'auto'). A click does when:
    // - it isn't from a person at all (isTrusted is false: a script or an extension clicked the asteroid), or
    // - it ends AUTO_CLICKS clicks in a row (each less than AUTO_GAP_MS after the one before) that were all pressed for
    //   less than AUTO_HOLD_MS (an auto-clicker presses and lets go at once, a finger can't), or that all came at the
    //   same pace (the gaps between them within AUTO_STEADY_MS of each other) without the pointer moving a pixel.
    // So one human-looking click, or a second's break, starts it over. None of it is saved or sent anywhere.
    const AUTO_CLICKS = 40;
    const AUTO_GAP_MS = 1000;
    const AUTO_HOLD_MS = 10;
    const AUTO_STEADY_MS = 20;

    // How long each press on the asteroid (or a planet in the Milky Way) was held
    for (const target of [asteroid, earthButton]) {
        target.addEventListener('pointerdown', (event) => {
            press = { id: event.pointerId, at: event.timeStamp };
        });
        target.addEventListener('pointerup', (event) => {
            if (press?.id === event.pointerId) lastHold = event.timeStamp - press.at;
            press = null;
        });
    }

    // Whether a click (or the Space press that mined) looks like an auto-clicker's. fromKeyboard: it had no pointer.
    function looksAuto(event, fromKeyboard) {
        const hold = fromKeyboard ? null : lastHold;
        lastHold = null;
        if (!event.isTrusted) return true;

        const at = event.timeStamp;
        if (recentClicks.length > 0 && at - recentClicks[recentClicks.length - 1].at >= AUTO_GAP_MS) recentClicks = [];
        recentClicks.push({ at, hold, x: fromKeyboard ? null : event.clientX, y: fromKeyboard ? null : event.clientY });
        if (recentClicks.length > AUTO_CLICKS) recentClicks.shift();
        if (recentClicks.length < AUTO_CLICKS) return false;

        if (recentClicks.every((recent) => recent.hold !== null && recent.hold < AUTO_HOLD_MS)) return true;
        const first = recentClicks[0];
        if (!recentClicks.every((recent) => recent.x === first.x && recent.y === first.y)) return false;
        const gaps = recentClicks.slice(1).map((recent, i) => recent.at - recentClicks[i].at);
        return Math.max(...gaps) - Math.min(...gaps) <= AUTO_STEADY_MS;
    }

    // Whether one more click counts: only as many as the server counts (clicksPerSecond, with a second's worth to start
    // with), the asteroid's and the planets' together, as the server counts them
    function takeClickToken() {
        const now = performance.now();
        clickTokens = Math.min(CONFIG.clicksPerSecond, clickTokens + (now - clickTokensAt) / 1000 * CONFIG.clicksPerSecond);
        clickTokensAt = now;
        if (clickTokens < 1) return false;
        clickTokens--;
        return true;
    }

    // Mines once, for a click on the asteroid or Space (event is the click or the keydown)
    function mine(event, fromKeyboard) {
        const auto = looksAuto(event, fromKeyboard);
        if (!takeClickToken()) return;

        const result = act(auto ? { type: 'click', count: 1, auto: true } : { type: 'click', count: 1 });
        if (!result) return;
        if (auto && !wasAuto) {
            toast('robot', 'Hey! Looks like you\'re using an auto-clicker, so your clicks are only worth '
                + CONFIG.autoValue * 100 + '% now.', '', 9000);
        }
        wasAuto = auto;
        showOre();

        // Behind: the clicks are coming in faster than this computer can show them (an auto-clicker on a slow one), so
        // they only count until it's caught up. The browser always handles clicks waiting before its timers, so without
        // this they piled up and the game's timers never got a turn: the store, Auto Buy and the watchdog's beat all
        // stopped, which looked like a freeze (crash report #3)
        // Slow to draw (under 1000 / SLOW_DRAW_MS frames a second): the bits flying off each click are much of what it
        // has to draw, so they wait until it's quicker again (crash reports #4 and #6, at about 14 frames a second)
        if (performance.now() - event.timeStamp > CLICK_BEHIND_MS || frameGap > SLOW_DRAW_MS) return;
        const box = fieldBox();
        const x = fromKeyboard ? box.width / 2 : event.clientX - box.left;
        const y = fromKeyboard ? box.height / 2 : event.clientY - box.top;
        if (rockCanvas !== null) rockDig(x, y); // a hole where it hit the 3D asteroid
        burst(x, y, result.mined, result.crits > 0);
        sound(result.crits > 0 ? 'crit' : 'click');
        // The shake, started over: switching to its other name does that (see .is-hit-again in the CSS)
        const hit = asteroid.classList.contains('is-hit') ? 'is-hit-again' : 'is-hit';
        asteroid.classList.remove('is-hit', 'is-hit-again');
        asteroid.classList.add(hit);
    }

    const CLICK_BEHIND_MS = 100; // a click handled this long after it happened: mine() is behind
    const SLOW_DRAW_MS = 50; // this long between frames: the page is slow to draw (under 20 frames a second)

    // Where the picture is on the screen, for the clicks' bursts. Kept, because asking for it right after the last
    // click's bits were added makes the browser lay the whole page out there and then, which on a slow computer took
    // most of a click's time; forgotten a few times a second (the tick below) and when the page scrolls or resizes.
    let fieldBoxKept = null;
    const fieldBox = () => (fieldBoxKept ??= field.getBoundingClientRect());
    const forgetFieldBox = () => {
        fieldBoxKept = null;
    };
    addEventListener('resize', forgetFieldBox);
    addEventListener('scroll', forgetFieldBox, { capture: true, passive: true });

    asteroid.addEventListener('click', (event) => mine(event, event.detail === 0));

    // Holding Enter on the asteroid would click it over and over, so like Space, only the first press counts
    asteroid.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' && event.repeat) event.preventDefault();
    });

    // ----- The store

    amounts.addEventListener('click', (event) => {
        const button = event.target.closest('[data-amount]');
        if (!button) return;
        buyAmount = parseAmount(button.dataset.amount);
        renderStore();
    });

    keySwitch.addEventListener('click', () => {
        setLateKeys(!lateKeys);
        sound('buy');
    });

    function setLateKeys(isOn) {
        lateKeys = isOn;
        try {
            localStorage.setItem(LATE_KEYS_KEY, isOn ? 'on' : 'off');
        } catch {
            // only kept until the page is closed
        }
        renderStore();
    }

    autoSwitch.addEventListener('click', () => {
        setAutoBuying(!isAutoBuying);
        sound('buy');
    });

    function setAutoBuying(isOn) {
        isAutoBuying = isOn;
        note('Auto Buy ' + (isOn ? 'on' : 'off'));
        try {
            localStorage.setItem(AUTO_BUY_KEY, isOn ? 'on' : 'off');
        } catch {
            // only kept until the page is closed
        }
        renderStore();
    }

    // The shown building that adds the most ore per second for each ore it costs, of those that can be afforded amount at
    // a time, as {id, cost, gain (how much the ore per second goes up)}, or null. The gain is how much the whole steady
    // rate goes up, so crew, synergy and click-share upgrades count too. The B key and Auto Buy both pick with this.
    // amount can be 'max' too (storeAmount()). parts: rateParts(state), when it's already been worked out; each building
    // is tried on top of it.
    function bestBuilding(amount, parts = rateParts(state)) {
        const before = weighRate(state, parts);
        const synergies = rateSynergies(state);
        let best = null;
        for (const id of visibleBuildings().shown) {
            const count = storeAmount(id, amount);
            const cost = buildingCost(state, id, count);
            if (!canAfford(state, cost) || !canBuild(state, id, count)) continue;
            const after ={ ...state, buildings: { ...state.buildings, [id]: state.buildings[id] + count } };
            const counted = synergies.get(id);
            const gain = weighRate(after, counted ? ratePartsRecounted(after, parts, counted) : parts) - before;
            if (!best || gain / cost > best.gain / best.cost) best = { id, cost, gain };
        }
        return best;
    }

    // The ore per second the B key and Auto Buy weigh their choices by: the steady rate, and in Hands Only, where the
    // buildings only mine through clicks, HANDS_WEIGH_CLICKS of the player's own clicks a second on top. Without an
    // auto-clicker the steady rate there is 0, so nothing ever added to it and Auto Buy bought nothing at all, not even
    // the 100-ore click upgrade (the balance sim, 30 October 2026).
    const HANDS_WEIGH_CLICKS = 1;
    function weighRate(s, parts) {
        const steady = rate(s, Infinity, parts);
        return mod(s, 'handsOnly') ? steady + HANDS_WEIGH_CLICKS * clickValue(s, Infinity, parts) : steady;
    }

    // ----- Auto Buy (the Dark Matter upgrade): while it's switched on, 10 times a second it buys whatever pays for
    // itself soonest. The choices are the building the B key would buy (one at a time) and every upgrade in the store,
    // affordable or not. Each one's payback time is how long until it can be afforded (at the ore per second now) plus
    // how long the ore per second it adds takes to earn its price back. When the best is an upgrade that can't be
    // afforded yet, it waits and saves up for it instead of spending the ore on buildings that would only slow it down.
    // Upgrades that don't add to the steady ore per second (clicks without auto-clickers, comets, hot keys, Bulk
    // Buying) are bought once they cost no more than AUTO_BUY_EXTRA_SECONDS of production. It buys through act(), like a
    // click on the store would, so the server checks every purchase as usual.
    const AUTO_BUY_EXTRA_SECONDS = 60;
    const AUTO_BUY_PER_TICK = 15; // at most, so a full wallet after a Warp Jump doesn't send hundreds of actions at once
    // And for no longer than this a tick (it always buys at least one). A fast computer buys all 15 well within it; a
    // slower or busier one buys fewer each time and catches up over the next ticks, instead of Auto Buy alone taking
    // a third of every second (30-40 ms, 10 times a second, in crash report #34, after a Warp Jump in a Bare Metal
    // Anomaly, where everything is bought one at a time)
    const AUTO_BUY_MS = 5;
    // When there's a lot of ore, the building it picks is bought 100 or 10 at a time instead of one by one: the most of
    // these that cost no more than AUTO_BUY_BATCH_SHARE of the ore there is. Buying them one at a time, it would have
    // bought them within a moment anyway, but each was its own action for the server to replay (saves took seconds
    // after a Warp Jump in Bare Metal, where there's no Bulk Buying). The server lets Auto Buy's buys ('auto': true)
    // be 10 or 100 without Bulk Buying (apply()). It's still the best building for one; whatever's best after the
    // batch is picked again the next time round.
    const AUTO_BUY_BATCHES = [100, 10];
    const AUTO_BUY_BATCH_SHARE = 0.1;

    // How many of building id Auto Buy buys at once (see AUTO_BUY_BATCHES)
    function autoBuyAmount(id) {
        return AUTO_BUY_BATCHES.find((amount) => canBuild(state, id, amount) && buildingCost(state, id, amount) <= state.ore * AUTO_BUY_BATCH_SHARE) ?? 1;
    }

    // What Auto Buy should do now: {type: 'buy', ...} or {type: 'upgrade', ...} (the action to take), or null to wait
    function autoBuyChoice() {
        const parts = rateParts(state);
        const before = weighRate(state, parts);
        // In One Track a run's first building is the only kind it can have, so Auto Buy leaves that pick to the player:
        // it would always take the one that pays back soonest (Mining Drones), which never reaches the goal
        const building = mod(state, 'oneTrack') && BUILDING_IDS.every((id) => state.buildings[id] === 0) ? null : bestBuilding(1, parts);
        let best = building && building.gain > 0
            ? { action: { type: 'buy', building: building.id, amount: autoBuyAmount(building.id), auto: true }, payback: building.cost / building.gain }
            : null;
        for (const id of availableUpgrades()) {
            const cost = upgradeCost(state, id);
            const gain = weighRate(state, ratePartsWith(state, parts, id)) - before;
            if (gain <= 0) {
                if (canAfford(state, cost) && cost <= before * AUTO_BUY_EXTRA_SECONDS) return { type: 'upgrade', id };
                continue;
            }
            const payback = (canAfford(state, cost) ? 0 : (cost - state.ore) / before) + cost / gain; // Infinity with no production yet
            if (!best || payback < best.payback) best = { action: { type: 'upgrade', id }, payback };
        }
        if (!best || (best.action.type === 'upgrade' && !canAfford(state, upgradeCost(state, best.action.id)))) return null;
        return best.action;
    }

    // Auto Buy only ever has one message in the corner. autoBuyToast is it (null when there's none showing) and
    // autoBuyToastCount how many upgrades it's about: one shows that upgrade like before, more shows "Auto Buy bought 3
    // upgrades", and a new upgrade while it's still up replaces it with the count one higher.
    let autoBuyToast = null;
    let autoBuyToastCount = 0;

    function autoBuy() {
        if (!isAutoBuying || !canAutoBuy(state)) return;
        catchUp();
        const bought = []; // the upgrades bought this time, for the message
        const until = performance.now() + AUTO_BUY_MS;
        for (let i = 0; i < AUTO_BUY_PER_TICK && (i === 0 || performance.now() < until); i++) {
            const action = autoBuyChoice();
            if (!action || !act(action)) break;
            if (action.type === 'upgrade') bought.push(action.id);
        }
        if (!bought.length) return;
        const isStillShowing = autoBuyToast && autoBuyToast.isConnected && !autoBuyToast.classList.contains('is-leaving');
        autoBuyToastCount = (isStillShowing ? autoBuyToastCount : 0) + bought.length;
        if (autoBuyToast) autoBuyToast.remove();
        const upgrade = UPGRADES[bought[0]];
        autoBuyToast = autoBuyToastCount === 1
            ? toast(upgrade.icon, 'Auto Buy: ' + upgrade.name + ': ' + upgrade.text)
            : toast('autoBuy', 'Auto Buy bought ' + autoBuyToastCount + ' upgrades');
    }

    // A building bought from the store (a click, or its hot key) redraws the store on the next frame instead of straight
    // away. With an auto-clicker on a building, or a hot key held down, that's dozens of buys a second, and redrawing
    // the whole store for each one was more than a slower computer could keep up with: the clicks queued up faster than
    // they were handled until the page, and the computer with it, ground to a halt (crash report #34). One redraw a
    // frame looks the same.
    let storeFrame = 0;

    function renderStoreSoon() {
        if (storeFrame !== 0) return;
        storeFrame = requestAnimationFrame(() => {
            storeFrame = 0;
            renderStore();
        });
    }

    buildingList.addEventListener('click', (event) => {
        const button = event.target.closest('[data-building]');
        if (!button) return;
        if (act({ type: 'buy', building: button.dataset.building, amount: storeAmount(button.dataset.building) })) {
            sound('buy');
            renderStoreSoon();
        }
    });

    upgradeList.addEventListener('click', (event) => {
        const button = event.target.closest('[data-upgrade]');
        if (!button) return;
        if (act({ type: 'upgrade', id: button.dataset.upgrade })) {
            sound('buy');
            toast(UPGRADES[button.dataset.upgrade].icon, UPGRADES[button.dataset.upgrade].name + ': ' + UPGRADES[button.dataset.upgrade].text);
            renderStore();
            if (button.dataset.upgrade === 'quickKeys') showKeysHelp();
        }
    });

    /**
     * The first time the Hot Key Panel is bought in this browser, a popup says what the keys do, with a link to the
     * whole list in the docs. Not on touch screens (no keyboard to use them with, like the number keys in the store), and
     * not while another popup is open. Only from a click in the store: Auto Buy doesn't stop the game for it.
     */
    function showKeysHelp() {
        if (!matchMedia('(hover: hover)').matches || document.querySelector('dialog[open]')) return;
        try {
            if (localStorage.getItem(KEYS_HELP_KEY) === 'seen') return;
            localStorage.setItem(KEYS_HELP_KEY, 'seen');
        } catch {
            return; // no storage: it would pop up every time, so it's left out
        }
        keysDialog.showModal();
    }

    keysDialog.addEventListener('click', (event) => {
        if (event.target === keysDialog || event.target.closest('[data-miner-keys-close]')) keysDialog.close();
    });

    // Pointing the mouse at the arrow opens all the upgrades, and they stay open until the mouse leaves them. Only for a
    // mouse: a tap also sends pointer events, and the click right after would close them again. Clicking (or a tap, or
    // Enter) opens and closes them too.
    upgradesMore.addEventListener('pointerenter', (event) => {
        if (event.pointerType === 'mouse') setUpgradesOpen(true);
    });

    upgradesBox.addEventListener('pointerleave', (event) => {
        if (event.pointerType === 'mouse') setUpgradesOpen(false);
    });

    upgradesMore.addEventListener('click', () => setUpgradesOpen(!upgradesBox.classList.contains('is-open')));

    darkList.addEventListener('click', (event) => {
        const button = event.target.closest('[data-dark]');
        if (!button) return;
        if (act({ type: 'dark', id: button.dataset.dark })) {
            sound('buy');
            if (button.dataset.dark === 'lateKeys') setLateKeys(true); // bought to be used, so it starts on
            if (button.dataset.dark === 'autoBuy') setAutoBuying(true); // same
            toast(DARK_UPGRADES[button.dataset.dark].icon, DARK_UPGRADES[button.dataset.dark].name + ': ' + DARK_UPGRADES[button.dataset.dark].text);
            renderWarp();
            renderStore();
            saveSoon();
        }
    });

    // ----- Comets

    cometButton.addEventListener('click', () => takeComet(false));

    // Catches the comet on screen, from a click (or the C key) or from Comet Catcher (isAuto)
    function takeComet(isAuto) {
        const result = act({ type: 'comet' });
        cometButton.hidden = true;
        if (!result) return;
        const comet = COMETS[result.kind];
        sound('catch');
        toast(isAuto ? 'cometCatcher' : result.kind === 'diamond' ? 'diamond' : 'comet',
            (isAuto ? 'Comet Catcher: ' : '') + COMET_TEXT[result.kind](comet.ms > 0 ? cometLength(state, result.kind) : 0, result.ore, comet.multiplier * cometPower(state)),
            'is-comet is-' + result.kind, 6000);
        renderBuffs();
        renderStore();
    }

    // ----- Comet Catcher (the Antimatter upgrade): a few times a second, once a Golden Comet has been on screen for
    // AUTO_COMET_DELAY_MS (so it's seen flying in first), it catches it through act(), like a click would, so the server
    // checks it as usual. Diamond Comets are left for the player. Only while the page is open and shown, like Auto Buy.
    const AUTO_COMET_DELAY_MS = 1500;

    function autoCatchComet() {
        if (!hasAnti(state, 'cometCatcher') || cometButton.hidden || shownComet !== state.comet.n) return;
        if (performance.now() - shownCometAt < AUTO_COMET_DELAY_MS || cometKind(state) === 'diamond') return;
        takeComet(true);
    }

    // ----- Star Shards (shardOnScreen()): one flies past in every shardSlotMs, right to left (the comets go the other
    // way), on every view and in Anomalies too, as they're the player's own. Comet Catcher leaves them alone. They're
    // spent in the Shard Shop view (CONFIG.shop). Catching one and buying are actions like any other, so the server
    // checks them.

    const shardButton = root.querySelector('[data-miner-shard]');
    const shardCounts = root.querySelectorAll('[data-miner-shard-count]'); // at the top of the shop
    const shardWord = root.querySelector('[data-miner-shard-word]');
    const shopView = views.shop;
    const shopNote = root.querySelector('[data-miner-shop-note]');
    const shopLists = Object.fromEntries([...root.querySelectorAll('[data-miner-shop-list]')].map((node) => [node.dataset.minerShopList, node]));
    const SHOP_LIST_OF = { boost: 'boost', comet: 'boost', ore: 'ore', skin: 'skin', effect: 'effect' }; // which list each kind is in
    const SHOP_BOUGHT_TEXT = {
        boost: (item) => item.name + '! ' + item.text,
        ore: (item, ore) => item.name + ': +' + format(ore) + ' ore.',
        comet: () => 'Comet Beacon: a Golden Comet is on its way!',
        skin: (item) => item.name + ' is yours, and your asteroid is wearing it.',
        effect: (item) => item.name + ' is yours, and switched on.',
    };
    let shownShard = null; // the slot of the Star Shard on screen
    let shopKey = '';

    function renderShard() {
        const slot = shardOnScreen(saveState, state.tick);
        if (slot === null) {
            shardButton.hidden = true;
            return;
        }
        if (shownShard === slot && !shardButton.hidden) return;

        // A new one: a random path across the screen, starting as far along it as it already is, like a comet
        shownShard = slot;
        shardButton.style.setProperty('--shard-from', (10 + Math.random() * 60) + 'vh');
        shardButton.style.setProperty('--shard-to', (10 + Math.random() * 60) + 'vh');
        shardButton.style.setProperty('--shard-left', (10 + Math.random() * 70) + 'vw');
        shardButton.style.setProperty('--shard-ms', CONFIG.shardStayMs + 'ms');
        shardButton.style.setProperty('--shard-delay', -(state.tick - shardAt(saveState, slot)) + 'ms');
        shardButton.hidden = false;
        shardButton.classList.remove('is-flying');
        void shardButton.offsetWidth; // so the animation starts over
        shardButton.classList.add('is-flying');
        sound('shard');
    }

    function renderShardCount() {
        const shards = saveState.shards ?? 0;
        for (const node of shardCounts) node.textContent = String(shards);
        shardWord.textContent = shards === 1 ? 'Star Shard' : 'Star Shards';
    }

    shardButton.addEventListener('click', () => {
        const result = act({ type: 'shard' });
        shardButton.hidden = true;
        if (!result) return;
        sound('shardCatch');
        toast('shard', '+1 Star Shard! You have ' + saveState.shards + ' now: spend them in the Shard Shop.', 'is-shard', 6000);
        renderShardCount();
        if (!shopView.hidden) renderShop();
        saveSoon(); // they're rare, so this one isn't left waiting for the next save
    });

    // Whether a Golden Comet is on screen in the player's own game (the Comet Beacon can't be bought then)
    const cometHere = () => saveState.tick >= saveState.comet.at && saveState.tick <= saveState.comet.at + cometStay(saveState);

    // What changes from second to second on an item: how long a boost has left, and how much ore an ore item gives now
    function shopLiveText(id, item) {
        if (item.kind === 'boost') {
            const left = (saveState.boosts?.[id] ?? 0) - saveState.tick;
            return left > 0 ? 'Running, ' + formatClock(left) + ' left. Buying it again adds the time on.' : '';
        }
        if (item.kind === 'ore') return 'About ' + format(Math.max(rate(saveState, Infinity) * item.seconds, CONFIG.shopOreMin)) + ' ore now.';
        return '';
    }

    // The items, built again only when what can be bought or picked changes (so a button doesn't lose its focus every
    // second), and their live text every time
    function renderShop() {
        const shards = saveState.shards ?? 0;
        const inAnomaly = saveState.anomaly !== null;
        const bought = saveState.bought ?? [];
        const key = [shards, inAnomaly, bought.join(), saveState.skin, saveState.effect, cometHere()].join('|');
        if (key !== shopKey) {
            shopKey = key;
            shopNote.hidden = !inAnomaly;
            const rows = { boost: [], ore: [], skin: [], effect: [] };
            for (const [id, item] of Object.entries(SHOP)) {
                const isKept = item.kind === 'skin' || item.kind === 'effect';
                const row = element('li', 'card miner-shop-item is-' + item.kind);
                if (item.kind === 'skin') { // a little rock in its colours, on the same tile as the icons
                    const tile = element('span', 'miner-shop-icon');
                    const swatch = element('span', 'miner-shop-swatch');
                    swatch.dataset.skin = id;
                    tile.append(swatch);
                    row.append(tile);
                } else {
                    row.append(iconBox('miner-shop-icon', item.icon));
                }
                const info = element('div', 'miner-shop-info');
                const live = element('span', 'miner-shop-live');
                live.dataset.shopLive = id;
                info.append(element('span', 'miner-shop-name', item.name), element('span', 'miner-shop-text', item.text), live);
                const button = element('button', 'btn btn-compact btn-game btn-secondary miner-shop-btn');
                button.type = 'button';
                button.dataset.shopItem = id;
                if (isKept && bought.includes(id)) {
                    const isOn = item.kind === 'skin' ? saveState.skin === id : saveState.effect === id;
                    button.dataset.shopDo = item.kind === 'skin' ? 'wear' : 'use';
                    button.textContent = item.kind === 'skin' ? (isOn ? 'Wearing' : 'Wear') : (isOn ? 'In use' : 'Use');
                    button.setAttribute('aria-pressed', String(isOn));
                } else {
                    button.dataset.shopDo = 'buy';
                    button.append(iconBox('miner-shop-cost-icon', 'shard'), document.createTextNode(String(item.cost)));
                    button.setAttribute('aria-label', 'Buy ' + item.name + ' for ' + item.cost + ' Star Shard' + (item.cost === 1 ? '' : 's'));
                    button.disabled = shards < item.cost || (!isKept && inAnomaly) || (item.kind === 'comet' && cometHere());
                    button.classList.toggle('btn-primary', !button.disabled);
                    button.classList.toggle('btn-secondary', button.disabled);
                }
                row.append(info, button);
                rows[SHOP_LIST_OF[item.kind]].push(row);
            }
            for (const [list, items] of Object.entries(rows)) shopLists[list].replaceChildren(...items);
        }
        for (const live of shopView.querySelectorAll('[data-shop-live]')) {
            const text = shopLiveText(live.dataset.shopLive, SHOP[live.dataset.shopLive]);
            if (live.textContent !== text) live.textContent = text;
        }
    }

    shopView.addEventListener('click', (event) => {
        const button = event.target.closest('[data-shop-item]');
        if (!button || button.disabled) return;
        const id = button.dataset.shopItem;
        const item = SHOP[id];
        if (button.dataset.shopDo === 'buy') {
            const result = act({ type: 'shopBuy', id });
            if (!result) return;
            sound('buy');
            if (item.kind === 'skin') act({ type: 'skin', id }); // put on straight away
            if (item.kind === 'effect') act({ type: 'effect', id });
            toast(item.icon ?? 'shard', SHOP_BOUGHT_TEXT[item.kind](item, result.ore), 'is-shard', 6000);
        } else if (!act(button.dataset.shopDo === 'wear' ? { type: 'skin', id: saveState.skin === id ? null : id }
            : { type: 'effect', id: saveState.effect === id ? null : id })) {
            return;
        } else {
            sound('buy');
        }
        renderShop();
        renderShardCount();
        renderStage();
        renderBuffs();
        renderComet();
        renderStore();
        saveSoon();
    });

    // ----- Warp Jump

    warpButton.addEventListener('click', () => {
        const gain = warpGain(state);
        if (gain < 1) return;
        if (skipConfirm.warp) { // the Settings popup's switch
            doWarp(false);
            return;
        }
        const keepSkills = state.skills.filter((id) => SKILLS[id].type === 'keep').map((id) => 'what ' + SKILLS[id].name + ' keeps');
        const kept = [...(hasDark(state, 'memory') ? ['your click upgrades'] : []), ...(hasAnti(state, 'eternal') ? ['Bulk Buying and your comet upgrades'] : []),
            ...keepSkills];
        warpDialogText.textContent = 'You\'ll get ' + format(gain) + ' Dark Matter, which makes everything mine '
            + format(darkBonus(state) * 100 * gain, { decimals: true }) + '% faster until the next Big Crunch. Your ore, buildings and upgrades start over'
            + (kept.length > 0 ? ', but you keep ' + listText(kept) + '.' : '.');
        warpDialog.showModal();
    });
    root.querySelector('[data-miner-warp-cancel]').addEventListener('click', () => warpDialog.close());
    root.querySelector('[data-miner-warp-confirm]').addEventListener('click', () => {
        warpDialog.close();
        doWarp(false);
    });

    // Plays the "everything jumps" animation on the views: is-warping, is-crunching or is-ripping on the page
    function shake(className) {
        root.classList.remove('is-warping', 'is-crunching', 'is-ripping');
        void root.offsetWidth;
        root.classList.add(className);
    }

    // A Warp Jump, from the box (isAuto false) or Autopilot (quieter: no sound or animation, as it can be every few
    // seconds). Jumps from the box straight after each other (hot keys held by a macro) only get the sound and shake
    // once every WARP_FX_GAP_MS: each is a second of sound piling up, and the shake makes the browser lay the page out
    // again there and then.
    const WARP_FX_GAP_MS = 500;
    let lastWarpFxAt = -Infinity;

    function doWarp(isAuto) {
        const gain = act({ type: 'warp' });
        if (!gain) return;
        if (!isAuto && performance.now() - lastWarpFxAt >= WARP_FX_GAP_MS) {
            lastWarpFxAt = performance.now();
            sound('warp');
            shake('is-warping');
        }
        toast('warp', (isAuto ? 'Autopilot: a' : 'Welcome to a') + ' new galaxy! You got ' + format(gain) + ' Dark Matter.', 'is-comet', isAuto ? 4000 : 7000);
        renderAll(!isAuto);
        saveSoon();
    }

    // ----- Big Crunch

    antiList.addEventListener('click', (event) => {
        const button = event.target.closest('[data-anti]');
        if (!button) return;
        if (act({ type: 'anti', id: button.dataset.anti })) {
            sound('buy');
            toast(ANTI_UPGRADES[button.dataset.anti].icon, ANTI_UPGRADES[button.dataset.anti].name + ': ' + ANTI_UPGRADES[button.dataset.anti].text);
            renderCrunch();
            renderStore();
            saveSoon();
        }
    });

    crunchButton.addEventListener('click', () => {
        const gain = crunchGain(state);
        if (gain < 1) return;
        if (skipConfirm.crunch) {
            doCrunch(false);
            return;
        }
        const percent = format(antiBonus(state) * 100 * gain);
        crunchDialogText.textContent = 'You\'ll get ' + format(gain) + ' Antimatter, which makes everything mine '
            + percent + '% faster and Warp Jumps give ' + percent
            + '% more Dark Matter, until the next Big Rip. Your ore, buildings, upgrades and Dark Matter start over'
            + (hasAnti(state, 'echo') ? ', but you keep your Dark Matter upgrades.' : ', and so do your Dark Matter upgrades.');
        crunchDialog.showModal();
    });
    root.querySelector('[data-miner-crunch-cancel]').addEventListener('click', () => crunchDialog.close());
    root.querySelector('[data-miner-crunch-confirm]').addEventListener('click', () => {
        crunchDialog.close();
        doCrunch(false);
    });

    // A Big Crunch, from the box or Auto Crunch (quieter, like doWarp())
    function doCrunch(isAuto) {
        const gain = act({ type: 'crunch' });
        if (!gain) return;
        if (!isAuto) {
            sound('warp');
            shake('is-crunching');
        }
        toast('bigCrunch', (isAuto ? 'Auto Crunch: the' : 'The') + ' universe collapsed and started over. You got ' + format(gain) + ' Antimatter.',
            'is-comet', isAuto ? 4000 : 7000);
        renderAll(!isAuto);
        saveSoon();
    }

    // ----- Autopilot and Auto Crunch (the skills): while one is switched on, a few times a second it Warp Jumps once a
    // jump would make the Dark Matter earned in this universe at least autoWarpTimes as much, or Big Crunches once a
    // crunch would make the Antimatter earned in this multiverse at least autoCrunchTimes as much (the boxes next to the
    // switches). Through act(), like the buttons, so the server checks them as usual. Only while the page is open, like
    // Auto Buy.
    function autoPrestige() {
        if (isNoAuto()) return; // off in Tier II Anomalies
        // Auto Bounce (a Bounce milestone, the player's own game only): as soon as a bounce can be done, so once the run
        // has mined the goal and HBHUB_MINER_REBIRTH_MIN_SECONDS have passed (the server checks that too). Before Auto
        // Rip, so a rip doesn't keep taking the run's turn.
        if (isAutoBouncing && saveState.anomaly === null && bounceNode(saveState, 'autoBounce')) {
            catchUp();
            if (bounceGain(saveState) >= 1) {
                doBounce(true);
                return;
            }
        }
        // Auto Rip (a Bounce milestone, the player's own game only): once a rip adds at least autoRipShare% of the
        // Strange Matter earned
        if (isAutoRipping && saveState.anomaly === null && bounceNode(saveState, 'autoRip')) {
            catchUp();
            const gain = ripGain(state);
            if (gain >= 1 && gain >= state.strangeEarned * autoRipShare / 100) {
                doRip(true);
                return;
            }
        }
        const effects = skillEffects(state);
        if (isAutoCrunching && effects.autoCrunch) {
            catchUp();
            const gain = crunchGain(state);
            if (gain >= 1 && gain >= state.antimatterEarned * (autoCrunchTimes - 1)) {
                doCrunch(true);
                return;
            }
        }
        if (isAutoWarping && effects.autoWarp) {
            catchUp();
            const gain = warpGain(state);
            if (gain >= 1 && gain >= state.darkEarned * (autoWarpTimes - 1)) doWarp(true);
        }
    }

    function setAutoWarping(isOn) {
        isAutoWarping = isOn;
        note('Autopilot ' + (isOn ? 'on' : 'off'));
        try {
            localStorage.setItem(AUTO_WARP_KEY, isOn ? 'on' : 'off');
        } catch {
            // only kept until the page is closed
        }
        renderWarp();
    }

    function setAutoCrunching(isOn) {
        isAutoCrunching = isOn;
        note('Auto Crunch ' + (isOn ? 'on' : 'off'));
        try {
            localStorage.setItem(AUTO_CRUNCH_KEY, isOn ? 'on' : 'off');
        } catch {
            // only kept until the page is closed
        }
        renderCrunch();
    }

    autoWarpSwitch.addEventListener('click', () => {
        setAutoWarping(!isAutoWarping);
        sound('buy');
    });
    autoCrunchSwitch.addEventListener('click', () => {
        setAutoCrunching(!isAutoCrunching);
        sound('buy');
    });

    // The "x4" boxes: a number of 2 or more is kept (in this browser, like the switches); anything else puts the old
    // one back. onTimes gets the new number.
    function bindTimesBox(box, times, key, name, onTimes) {
        const input = box.querySelector('input');
        input.min = String(AUTO_PRESTIGE_MIN_TIMES);
        input.value = String(times);
        input.addEventListener('change', () => {
            const newTimes = readTimes(input.value.trim());
            if (newTimes === null) {
                input.value = String(times);
                return;
            }
            times = newTimes;
            input.value = String(times);
            onTimes(times);
            note(name + ' at x' + times);
            try {
                localStorage.setItem(key, String(times));
            } catch {
                // only kept until the page is closed
            }
        });
    }

    bindTimesBox(autoWarpTimesBox, autoWarpTimes, AUTO_WARP_TIMES_KEY, 'Autopilot', (times) => { autoWarpTimes = times; });
    bindTimesBox(autoCrunchTimesBox, autoCrunchTimes, AUTO_CRUNCH_TIMES_KEY, 'Auto Crunch', (times) => { autoCrunchTimes = times; });

    // ----- Big Rip and the skill tree

    ripButton.addEventListener('click', () => {
        const gain = ripGain(state);
        if (gain < 1) return;
        if (skipConfirm.rip) {
            doRip();
            return;
        }
        // What it does to production: the multiplier with the new Strange Matter, next to the one now
        const faster = strangeMultiplier({ ...state, strangeEarned: state.strangeEarned + gain }) / strangeMultiplier(state) - 1;
        ripDialogText.textContent = 'You\'ll get ' + format(gain) + ' Strange Matter to spend on skills, and it makes everything mine '
            + format(faster * 100, { decimals: true }) + '% faster for good. Your ore, buildings, upgrades, Dark Matter and Antimatter start over'
            + (skillEffects(state).keepAnti ? ', but you keep your Antimatter upgrades.' : ', and so do your Antimatter upgrades.');
        ripDialog.showModal();
    });
    root.querySelector('[data-miner-rip-cancel]').addEventListener('click', () => ripDialog.close());
    root.querySelector('[data-miner-rip-confirm]').addEventListener('click', () => {
        ripDialog.close();
        doRip();
    });

    // quiet: Auto Rip made it, so the screen doesn't shake
    function doRip(quiet = false) {
        const gain = act({ type: 'rip' });
        if (!gain) return;
        sound('rip');
        if (!quiet) shake('is-ripping');
        toast('bigRip', (quiet ? 'Auto Rip: the' : 'The') + ' multiverse tore apart and started over. You got ' + format(gain) + ' Strange Matter.', 'is-comet', 7000);
        renderAll();
        saveSoon();
    }

    // The Big Bounce: always asked first, as it takes the Strange Matter too
    bounceButton.addEventListener('click', () => {
        const gain = bounceGain(saveState);
        if (gain < 1) return;
        const isFirst = (saveState.bounces ?? 0) === 0;
        const count = saveState.bounces ?? 0;
        bounceDialogText.textContent = (count < CONFIG.bounceBonusMax
            ? 'Everything will mine ' + format(isFirst ? CONFIG.bounceBonusFirst : CONFIG.bounceBonus) + ' times faster for good'
            : 'Digging in the Milky Way gets a little faster')
            + '. Your ore, buildings, upgrades, Dark Matter, Antimatter and Strange Matter start over'
            + ', apart from ' + CONFIG.bounceKeep + '% of the Strange Matter you\'ve earned'
            + (isFirst || bounceNode(saveState, 'muscleMemory') ? '. You keep your skills.' : ', and so do your skills.');
        bounceDialog.showModal();
    });
    root.querySelector('[data-miner-bounce-cancel]').addEventListener('click', () => bounceDialog.close());
    root.querySelector('[data-miner-bounce-confirm]').addEventListener('click', () => {
        bounceDialog.close();
        doBounce(false);
    });

    // A Big Bounce, from the dialog or Auto Bounce (quieter, like doRip())
    function doBounce(isAuto) {
        if (!act({ type: 'bounce' })) return;
        sound('rip');
        if (!isAuto) shake('is-ripping');
        const reached = Object.values(CONFIG.bounceNodes).filter((node) => node.at === saveState.bounces).map((node) => node.name);
        toast('bigBang', (isAuto ? 'Auto Bounce: the' : 'The') + ' multiverse bounced. That\'s Big Bounce number ' + format(saveState.bounces) + '.'
            + (reached.length ? ' New: ' + reached.join(' and ') + '.' : ''), 'is-comet', isAuto ? 4000 : 7000);
        if (bounceDialog.open) bounceDialog.close(); // asked about the bounce Auto Bounce just did
        renderAll(!isAuto);
        saveSoon();
    }

    // Auto Bounce's switch, kept in this browser
    autoBounceSwitch.addEventListener('click', () => {
        isAutoBouncing = !isAutoBouncing;
        note('Auto Bounce ' + (isAutoBouncing ? 'on' : 'off'));
        try {
            localStorage.setItem(AUTO_BOUNCE_KEY, isAutoBouncing ? 'on' : 'off');
        } catch {
            // only kept until the page is closed
        }
        renderBounce();
    });

    // Auto Rip's switch and its % box, kept in this browser
    autoRipSwitch.addEventListener('click', () => {
        isAutoRipping = !isAutoRipping;
        note('Auto Rip ' + (isAutoRipping ? 'on' : 'off'));
        try {
            localStorage.setItem(AUTO_RIP_KEY, isAutoRipping ? 'on' : 'off');
        } catch {
            // only kept until the page is closed
        }
        renderRip();
    });
    {
        const input = autoRipShareBox.querySelector('input');
        input.value = String(autoRipShare);
        input.addEventListener('change', () => {
            const share = readShare(input.value.trim());
            if (share !== null) {
                autoRipShare = share;
                note('Auto Rip at +' + share + '%');
                try {
                    localStorage.setItem(AUTO_RIP_SHARE_KEY, String(share));
                } catch {
                    // only kept until the page is closed
                }
            }
            input.value = String(autoRipShare);
        });
    }

    // A skill opens its panel (or closes it, if it's the one already open). The panel closes again with its ×, Escape
    // or a click anywhere outside it and the skills.
    tree.addEventListener('click', (event) => {
        const button = event.target.closest('[data-skill]');
        if (!button) return;
        pickSkill(button.dataset.skill === pickedSkill ? null : button.dataset.skill);
    });
    root.querySelector('[data-miner-skill-close]').addEventListener('click', () => {
        const button = treeNodes[pickedSkill];
        pickSkill(null);
        button?.focus();
    });
    document.addEventListener('click', (event) => {
        // A target that's no longer on the page was replaced by the click itself (the panel's icon), so it was inside
        if (pickedSkill === null || !event.target.isConnected || event.target.closest('[data-miner-skill-info], [data-skill]')) return;
        pickSkill(null);
    });
    document.addEventListener('keydown', (event) => {
        if (event.key !== 'Escape' || pickedSkill === null || document.querySelector('dialog[open]')) return;
        const button = treeNodes[pickedSkill];
        const wasInside = skillPanel.contains(document.activeElement);
        pickSkill(null);
        if (wasInside) button.focus();
    });
    addEventListener('resize', placeSkillInfo);
    treeScroll.addEventListener('scroll', placeSkillInfo, { passive: true });

    skillInfo.learn.addEventListener('click', () => {
        const id = pickedSkill;
        if (!act({ type: 'skill', id })) return;
        const skill = SKILLS[id];
        sound('buy');
        if (skill.type === 'autoWarp') setAutoWarping(true); // learned to be used, so it starts on, like Auto Buy
        if (skill.type === 'autoCrunch') setAutoCrunching(true);
        toast(skill.icon, skill.name + ': ' + skill.text);
        renderAll(false);
        saveSoon();
    });

    // ----- The Cosmic Engine (the Engine view): the stage being built and its lock, what you can give it, today's
    // Engine Shifts, every stage with its perk, the top contributors and the latest parts given. engine is the
    // server's, from every save's answer (hbHubMinerEngineSummary() in assets/php/games/spaceOreMiner/engine.php: number,
    // done, parts, total, costs, finished, open, lock); top, feed, mine and hall only come while this view is open
    // (engine=1 in save()), and the last ones are kept until the next. It's the Engine being built (number, ENGINES):
    // done and the stages are its own, while the save's engineStage counts every Engine's.

    const engineView = root.querySelector('[data-miner-engine-view]');
    const engineNumbers = Object.fromEntries([...root.querySelectorAll('[data-miner-engine]')].map((node) => [node.dataset.minerEngine, node]));
    const engineProgress = root.querySelector('[data-miner-engine-progress]');
    const engineLock = root.querySelector('[data-miner-engine-lock]');
    const engineSections = root.querySelectorAll('[data-miner-engine-section]'); // the facts and every card under the rocket
    const engineLocked = root.querySelector('[data-miner-engine-locked]');
    const engineGiveNote = root.querySelector('[data-miner-engine-give-note]');
    const oreDonateButton = root.querySelector('[data-miner-donate="ore"]');
    const strangeDonateButton = root.querySelector('[data-miner-donate="strange"]');
    const strangeDonateCount = root.querySelector('[data-miner-donate-count]');
    const strangeSteps = root.querySelectorAll('[data-miner-donate-step]'); // - and + next to the box
    const strangeMaxButton = root.querySelector('[data-miner-donate-max]');
    const engineSlots = root.querySelector('[data-miner-engine-slots]'); // a dot for each of today's parts from ore
    const shiftList = root.querySelector('[data-miner-shifts]');
    const shiftNote = root.querySelector('[data-miner-shifts-note]');
    const shiftReset = root.querySelector('[data-miner-shifts-reset]');
    const shiftDone = root.querySelector('[data-miner-shifts-done]');
    const engineStageList = root.querySelector('[data-miner-engine-stages]');
    const engineStagesDone = root.querySelector('[data-miner-engine-stages-done]');
    const engineTop = root.querySelector('[data-miner-engine-top]');
    const engineFeed = root.querySelector('[data-miner-engine-feed]');
    const engineHall = root.querySelector('[data-miner-engine-hall]');
    const engineHallList = root.querySelector('[data-miner-engine-hall-list]');
    const SOURCE_TEXT = { [CONFIG.sourceOre]: 'ore', [CONFIG.sourceStrange]: 'Strange Matter', [CONFIG.sourceShift]: 'a Starbound Shift' };
    // The icons next to the parts in Latest parts (an Anomaly's is its own; each Shift has its own 'icon')
    const SOURCE_ICONS = { [CONFIG.sourceOre]: 'orePile', [CONFIG.sourceStrange]: 'strangelet', [CONFIG.sourceShift]: 'clipboard' };

    let engine = null;
    let engineListsKey = '';
    let shiftsKey = '';
    let engineNews = null; // a stage just done, for the news ticker's next line (see renderTicker())

    // The rocket at the top (renderRocket()): its parts by stage, counting from 0, and where each one is in the picture
    // (data-box: x1 y1 x2 y2)
    const rocket = root.querySelector('[data-miner-rocket]');
    const rocketParts = [];
    rocket.querySelectorAll('[data-miner-rocket-part]').forEach((node) => {
        rocketParts[Number(node.dataset.minerRocketPart)] = node;
    });
    const rocketBoxes = rocketParts.map((node) => node.dataset.box.split(' ').map(Number));
    const rocketFill = rocket.querySelector('[data-miner-rocket-fill]');
    const rocketClip = rocket.querySelector('[data-miner-rocket-clip]');
    const rocketWelder = rocket.querySelector('[data-miner-rocket-welder]');
    const rocketPadlock = rocket.querySelector('[data-miner-rocket-padlock]');
    const rocketCable = rocket.querySelector('[data-miner-rocket-cable]');
    const rocketTrolley = rocket.querySelector('[data-miner-rocket-trolley]');
    const rocketClock = rocket.querySelector('[data-miner-rocket-clock]');
    const rocketFleet = rocket.querySelector('[data-miner-rocket-fleet]');
    const rocketTrack = root.querySelector('[data-miner-rocket-track]');
    const ROCKET_LAUNCH_MS = 6000; // as long as miner-rocket-launch in spaceOreMiner.css
    let rocketKey = '';
    let rocketLaunch = null; // { number, until }: a build just done, lifting off before the next one shows
    let rocketPicked = -1; // the stage pointed at, on the rocket, the pips or the Stages list

    // A new answer from the server. A stage done since the one before gets a toast and the ticker straight away (not
    // on the first answer, which only says how far it is).
    function adoptEngine(next) {
        if (engine && (next.number > engine.number || next.done > engine.done)) {
            // Counted over every Engine, so the last stages of one that was done meanwhile come first
            const from = (engine.number - 1) * CONFIG.engineStageTotal + engine.done;
            const to = Math.min((next.number - 1) * CONFIG.engineStageTotal + next.done, ENGINE_STAGES.length);
            for (let stage = from + 1; stage <= to; stage++) {
                const { name, perk } = ENGINE_STAGES[stage - 1];
                const engineName = engineNameOf(Math.ceil(stage / CONFIG.engineStageTotal));
                toast('starForge', 'The ' + engineName + '\'s ' + name + ' is finished! ' + perk.text, 'is-welcome', 9000);
                engineNews = engineName + ' news: the ' + name + ' is finished. ' + perk.text;
            }
            // The rocket that was just done lifts off, if anyone's watching
            if (next.number > engine.number && root.dataset.view === 'starbound' && !isMotionReduced()) {
                rocketLaunch = { number: engine.number, until: performance.now() + ROCKET_LAUNCH_MS };
            }
            if (next.number > engine.number && ENGINES[next.number]) {
                toast('starForge', 'Build #' + next.number + ', the ' + engineNameOf(next.number) + ', has started! Every stage of it is new.', 'is-welcome', 9000);
            }
            if (engineEffectsOn('news')) sound(newsSounds() + 'Stage');
            renderTicker();
        }
        engine = engine && next.number === engine.number ? { ...engine, ...next } : next;
        engineListsKey = '';
    }

    // Whether the player can give parts from their own game right now: not from inside an Anomaly
    const canGiveNow = () => canGive(saveState) && !saveState.anomaly;

    // Whether the perk of 'type' that isn't a number (news, skin, title, ...) is done, so everyone has it
    const engineEffectsOn = (type) => saveState !== null && enginePerk(saveState, type);
    // The sounds the Engines make when they get parts: the last news perk's (engine, or the Starforge's forge)
    const newsSounds = () => ENGINE_STAGES.slice(0, saveState?.engineStage ?? 0).filter((stage) => stage.perk.type === 'news').at(-1)?.perk.sounds ?? 'engine';

    // What was just given (apply()'s given): a toast for each Shift done (donations and Anomalies have their own), and
    // the parts on the bar straight away, until the next save says how far the Engine really is
    function announceGiven(given) {
        if (!given || given.length === 0) return;
        if (engineEffectsOn('news')) sound(newsSounds()); // the Exhaust Nozzle's Engine sounds, or the Bedrock's anvil
        for (const [source, parts] of given) {
            if (engine) {
                engine.parts += parts;
                engine.total += parts;
            }
            if (source === CONFIG.sourceShift) {
                sound('buy');
                toast('clipboard', 'Starbound Shift done! +' + format(parts) + ' Starbound Parts for the ' + engineNameOf(engine?.number ?? engineNumber(saveState)) + '.');
            }
        }
        if (!isSending) saveSoon();
    }

    const partsText = (parts) => format(parts) + (parts === 1 ? ' part' : ' parts');
    const today = () => Math.floor(state.tick / CONFIG.dayMs);

    function renderEngine() {
        // Locked until CONFIG.engineStrange Strange Matter has been earned: only the rocket and its progress show then
        const isLocked = (saveState?.strangeEarned ?? 0) < CONFIG.engineStrange;
        engineSections.forEach((section) => { section.hidden = isLocked; });
        engineLocked.hidden = !isLocked;
        if (!engine) return;
        const done = engine.done;
        const stages = engineStagesOf(engine.number);
        const isAllDone = done >= stages.length; // every stage there is so far
        const index = Math.min(done, stages.length - 1);
        const stage = stages[index];
        const cost = engine.costs[index];
        engineNumbers.number.textContent = '#' + engine.number + ': the ' + engineNameOf(engine.number);
        engineNumbers.name.textContent = isAllDone ? 'Done!' : stage.name;
        engineNumbers.stage.textContent = isAllDone ? 'All ' + stages.length + ' stages done. Build #' + (engine.number + 1) + ' is coming.'
            : 'Stage ' + (done + 1) + ' of ' + CONFIG.engineStageTotal + ', ' + ENGINES[engine.number].sections[stage.section];
        engineNumbers.parts.textContent = format(isAllDone ? cost : engine.parts);
        engineNumbers.cost.textContent = format(cost);
        engineNumbers.total.textContent = format(engine.total);
        setProgress(engineProgress, isAllDone ? 1 : engine.parts / cost);
        renderRocket(cost);
        let lockText = '';
        if (!isAllDone && stage.lock) {
            const lock = engine.lock ?? { have: 0, need: stage.lock.count };
            lockText = 'Lock: ' + stage.lock.text + ' (' + format(Math.min(lock.have, lock.need)) + ' / ' + format(lock.need) + ').'
                + (engine.parts >= cost ? ' The stage is full and finishes once this is met.' : '');
        } else if (!isAllDone && engine.countdown > 0) { // Ignition (hbHubMinerEngineDrain())
            lockText = 'Time left to fill it: ' + formatDuration(Math.max(0, engine.countdown - serverNow())) + '. If it isn\'t full by then, '
                + (1 - CONFIG.engineDrain) * 100 + '% of its parts are lost and the time starts over.';
        } else if (isAllDone && engine.ignited > 0) {
            const left = engine.ignited + CONFIG.ignitionMs - serverNow();
            lockText = left > 0 ? 'Everything mines ' + CONFIG.ignitionTimes + ' times as much for another ' + formatDuration(left) + '.'
                : 'Project Starbound was done ' + formatDate(engine.ignited) + '.';
        }
        // The Engine before this one was just done: its boost still runs for a while
        const boostLeft = (saveState.engineIgnited ?? 0) + CONFIG.ignitionMs - serverNow();
        if (!isAllDone && saveState.engineIgnited > 0 && boostLeft > 0) {
            lockText = 'Build #' + (engine.number - 1) + ' is done: everything mines ' + CONFIG.ignitionTimes + ' times as much for another '
                + formatDuration(boostLeft) + '.' + (lockText !== '' ? ' ' + lockText : '');
        }
        engineLock.textContent = lockText;
        engineLock.hidden = lockText === '';
        engineView.classList.toggle('is-ready', canGiveNow());
        if (isLocked) return;
        renderEngineGive();
        renderShifts();
        renderEngineLists();
    }

    // The donation buttons, or why you can't give anything
    function renderEngineGive() {
        let note = '';
        if (IS_GUEST) note = 'Only players with an account can give Project Starbound parts. Sign up to help build it!';
        else if (!saveState.engineOpen) {
            note = engine.done >= engineStagesOf(engine.number).length ? 'The ' + engineNameOf(engine.number) + ' is done! Build #' + (engine.number + 1)
                + ' is coming. Parts from Anomalies are kept for it.'
                : 'Project Starbound is full and waiting for its lock, so it only takes parts from Anomalies until then.';
        } else if (saveState.anomaly) note = 'You\'re in an Anomaly: leave it, or finish it, to give parts from your own game.';
        engineGiveNote.textContent = note;
        engineGiveNote.hidden = note === '';
        const isOpen = canGiveNow();

        const donated = saveState.engineDay === today() ? saveState.donatedToday : 0;
        const most = orePartsMax(saveState);
        const left = most - donated;
        const oreCost = oreDonationCost({ donatedToday: donated }, 1);
        engineNumbers.oreCost.textContent = left > 0 ? format(oreCost) : '-';
        engineNumbers.oreCostButton.textContent = format(oreCost);
        engineNumbers.oreLeft.textContent = left > 0 ? left + ' of ' + most + ' left today' : 'All ' + most + ' given today';
        // A dot for each of today's parts from ore, lit for the ones given
        if (engineSlots.childElementCount !== most || engineSlots.dataset.given !== String(donated)) {
            engineSlots.dataset.given = String(donated);
            engineSlots.replaceChildren(...Array.from({ length: most }, (_, i) => element('li', 'miner-engine-slot' + (i < donated ? ' is-given' : ''))));
        }
        const share = oreQuarters(saveState) / CONFIG.engineOreQuarters; // less in the later sections
        engineNumbers.oreShare.textContent = 'In this section a part from ore counts as ' + (share === 0.5 ? 'half' : 'a quarter') + ' a part.';
        engineNumbers.oreShare.hidden = share >= 1;
        oreDonateButton.disabled = !isOpen || left < 1 || !canAfford(saveState, oreCost);

        const strangeMost = Math.floor(saveState.strange / CONFIG.engineStrangePart);
        const count = strangeCount();
        strangeDonateCount.max = String(Math.max(1, strangeMost));
        engineNumbers.strangeParts.textContent = 'Give ' + partsText(count);
        engineNumbers.strangeCost.textContent = format(count * CONFIG.engineStrangePart);
        engineNumbers.strangeHave.textContent = format(saveState.strange);
        strangeDonateButton.disabled = !isOpen || strangeMost < 1;
        strangeSteps.forEach((button) => {
            button.disabled = !isOpen || strangeMost < 1 || (Number(button.dataset.minerDonateStep) < 0 ? count <= 1 : count >= strangeMost);
        });
        strangeMaxButton.disabled = !isOpen || strangeMost < 1 || count >= strangeMost;
    }

    // How many parts of Strange Matter the box asks for: at least 1, at most what there is
    const strangeCount = () => Math.max(1, Math.min(Math.floor(Number(strangeDonateCount.value)) || 1,
        Math.floor(saveState.strange / CONFIG.engineStrangePart)));

    // Today's Shifts, with how far each is (none yet when the save's day is an older one), and a Swap button on the
    // ones that aren't done while the player can still swap one today (the shiftSwap perk)
    function renderShifts() {
        const isToday = saveState.engineDay === today();
        const tasks = isToday ? playerShifts(saveState) : shiftTasks(today());
        const progress = isToday ? saveState.shifts : tasks.map(() => 0);
        const canSwap = canGiveNow() && engineEffects(saveState).shiftSwap >= 1 && (!isToday || (saveState.shiftSwap ?? -1) < 0);
        const key = tasks.join() + '|' + progress.join() + '|' + canGiveNow() + '|' + canSwap;
        if (key === shiftsKey) return;
        shiftsKey = key;
        let done = 0;
        shiftList.replaceChildren(...tasks.map((id, i) => {
            const goal = SHIFTS[id].goal;
            const isDone = progress[i] >= goal;
            if (isDone) done++;
            const item = element('li', 'miner-shift' + (isDone ? ' is-done' : ''));
            const bar = element('div', 'miner-progress-bar');
            bar.setAttribute('role', 'progressbar');
            bar.setAttribute('aria-label', SHIFTS[id].text);
            bar.setAttribute('aria-valuemin', '0');
            bar.setAttribute('aria-valuemax', '100');
            bar.append(element('span', 'miner-progress-fill'));
            setProgress(bar, progress[i] / goal);
            const count = SHIFTS[id].count === 'playing' ? Math.floor(progress[i] / 60000) + ' / ' + Math.floor(goal / 60000) + ' min'
                : format(progress[i]) + ' / ' + format(goal);
            // A hard one says so after its name, with what it's worth
            const name = element('span', 'miner-shift-name', SHIFTS[id].text);
            if (SHIFTS[id].hard) name.append(' ', element('span', 'miner-shift-hard', 'Hard · ' + CONFIG.shiftPartsHard + ' parts'));
            item.append(iconBox('miner-shift-icon', SHIFTS[id].icon ?? 'clipboard'), name,
                element('span', 'miner-shift-count', isDone ? 'Done' : count), bar);
            if (canSwap && !isDone) {
                const swap = element('button', 'btn btn-compact miner-shift-swap', 'Swap');
                swap.type = 'button';
                swap.title = 'Swap this Shift for another one (once a day). It starts from nothing.';
                swap.dataset.minerShiftSwap = String(i);
                item.append(swap);
            }
            return item;
        }));
        shiftDone.textContent = done + ' / ' + tasks.length + ' done';
        shiftDone.classList.toggle('is-lit', done === tasks.length);
        const midnight = new Date((today() + 1) * CONFIG.dayMs).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
        shiftReset.textContent = 'New Shifts at ' + midnight;
        shiftNote.textContent = (canGiveNow() ? '' : IS_GUEST || saveState.warps < 1 ? 'Shifts start after your first Warp Jump. '
            : saveState.anomaly ? 'Shifts only count in your own game, not in an Anomaly. ' : 'Shifts are paused while Project Starbound waits for its lock. ')
            + 'Each Shift gives ' + CONFIG.shiftParts + ' parts (hard ones ' + CONFIG.shiftPartsHard + '), and doing all '
            + CONFIG.shiftCount + ' gives ' + CONFIG.shiftBonus + ' more.';
    }

    // The stages, the top contributors and the latest parts given, built again only when they change
    function renderEngineLists() {
        renderEngineStages();
        const key = engine.number + '|' + (engine.top ? engine.feed.length + ':' + (engine.feed[0]?.at ?? 0) + ':' + engine.mine + ':' + (engine.hall?.length ?? 0) : '');
        if (key === engineListsKey) return;
        engineListsKey = key;

        engineNumbers.mine.hidden = IS_GUEST || engine.mine === undefined;
        engineNumbers.mine.textContent = 'You\'ve given ' + partsText(engine.mine ?? 0);
        renderEngineHall();
        if (!engine.top) { // guests never get them: players' names are only for members
            const text = IS_GUEST ? 'Sign up or log in to see who\'s building Project Starbound.' : 'Loading…';
            engineTop.replaceChildren(element('li', 'miner-engine-empty', text));
            engineFeed.replaceChildren(element('li', 'miner-engine-empty', text));
            return;
        }
        // Medals for the first three, and a bar under each for how much that is next to the one who gave the most
        const most = Math.max(1, engine.top[0]?.parts ?? 1);
        engineTop.replaceChildren(...(engine.top.length === 0 ? [element('li', 'miner-engine-empty', 'Nobody has given parts yet. Be the first!')]
            : engine.top.map((row, index) => {
                const item = element('li', 'miner-engine-row' + (index < 3 ? ' is-medal is-' + (index + 1) : '') + (row.you ? ' is-you' : ''));
                const who = element('span', 'miner-engine-who', row.name);
                if (row.you) who.append(element('span', 'miner-engine-you', 'You'));
                const share = element('span', 'miner-engine-share');
                share.style.setProperty('--share', Math.max(2, Math.round(row.parts / most * 100)) + '%');
                item.append(element('span', 'miner-engine-rank', String(index + 1)), who, element('span', 'miner-engine-parts', format(row.parts)), share);
                return item;
            })));
        engineFeed.replaceChildren(...(engine.feed.length === 0 ? [element('li', 'miner-engine-empty', 'Nothing yet.')]
            : engine.feed.map((row) => {
                const isAnomaly = row.source === CONFIG.sourceAnomaly;
                const iconName = isAnomaly ? ANOMALIES[anomalyMods(row.anomaly ?? '')?.[0]]?.icon ?? 'question' : SOURCE_ICONS[row.source] ?? 'blueprint';
                const item = element('li', 'miner-engine-feed-row' + (isAnomaly ? ' is-anomaly' : ''));
                const text = element('div', 'miner-engine-feed-text');
                const top = element('p', 'miner-engine-feed-top');
                top.append(element('span', 'miner-engine-who', row.name), element('span', 'miner-engine-gain', '+' + partsText(row.parts)));
                text.append(top, element('p', 'miner-engine-what', 'from ' + (isAnomaly ? anomalyName(row.anomaly) : SOURCE_TEXT[row.source] ?? 'somewhere')
                    + ' · ' + formatDuration(Math.max(0, serverNow() - row.at)) + ' ago'));
                item.append(iconBox('miner-engine-feed-icon', iconName), text);
                return item;
            })));
    }

    // Every stage of the Engine being built, a folding block per section: the one being built open, done and later ones
    // folded (with how many of their stages are done on the outside), unless the player opened or folded it themself
    // (stagesFolded, kept until the next build). Built again only when a stage is done.
    let stagesKey = '';
    const stagesFolded = {}; // section => true (folded) or false (open), from the player's own clicks
    function renderEngineStages() {
        const key = engine.number + '|' + engine.done + '|' + engine.costs.join();
        if (key === stagesKey) return;
        if (stagesKey.split('|')[0] !== String(engine.number)) Object.keys(stagesFolded).forEach((section) => delete stagesFolded[section]);
        stagesKey = key;

        const stages = engineStagesOf(engine.number);
        const sections = [];
        stages.forEach((stage, index) => {
            if (sections.at(-1)?.section !== stage.section) sections.push({ section: stage.section, from: index, stages: [] });
            sections.at(-1).stages.push(stage);
        });
        engineStagesDone.textContent = Math.min(engine.done, stages.length) + ' / ' + stages.length + ' built';
        engineStageList.replaceChildren(...sections.map(({ section, from, stages: own }) => {
            const doneHere = Math.max(0, Math.min(own.length, engine.done - from));
            const isNow = engine.done >= from && engine.done < from + own.length;
            const part = element('details', 'card card-flush miner-engine-part' + (doneHere === own.length ? ' is-done' : isNow ? ' is-now' : ''));
            part.dataset.minerEngineSection = section;
            part.open = stagesFolded[section] !== undefined ? !stagesFolded[section] : isNow;
            const head = element('summary', 'miner-engine-part-head');
            const bar = element('span', 'miner-engine-part-bar');
            bar.style.setProperty('--progress', Math.round(doneHere / own.length * 100) + '%');
            head.append(element('span', 'miner-engine-part-letter', section), element('span', 'miner-engine-part-name', ENGINES[engine.number].sections[section]),
                bar, element('span', 'miner-engine-part-count', doneHere === own.length ? 'Done' : doneHere + ' / ' + own.length));
            const list = element('ol', 'miner-engine-stage-list');
            list.start = from + 1;
            list.append(...own.map((stage, i) => {
                const index = from + i;
                const isDone = index < engine.done;
                const item = element('li', 'miner-engine-stage' + (isDone ? ' is-done' : index === engine.done ? ' is-now' : ''));
                item.dataset.minerEngineStageIndex = String(index); // for the rocket's parts (pickRocket())
                const finishedAt = engine.finished[index + 1];
                const body = element('div', 'miner-engine-stage-body');
                const title = element('p', 'miner-engine-stage-head');
                title.append(element('span', 'miner-engine-stage-name', stage.name),
                    element('span', 'miner-engine-stage-cost', isDone ? (finishedAt ? 'Done ' + formatDate(finishedAt) : 'Done')
                        : index === engine.done ? 'Being built · ' + partsText(engine.costs[index]) : partsText(engine.costs[index])));
                body.append(title, element('p', 'miner-engine-stage-perk', stage.perk.text));
                if (stage.lock) {
                    const lock = element('p', 'miner-engine-stage-lock');
                    lock.append(iconBox('miner-engine-stage-lock-icon', 'lock'), document.createTextNode('Lock: ' + stage.lock.text + '.'));
                    body.append(lock);
                }
                item.append(element('span', 'miner-engine-stage-number', String(index + 1)), body);
                return item;
            }));
            part.append(head, list);
            return part;
        }));
        pickRocket(rocketPicked);
    }

    // The Hall of Engines (the hall perk): every Engine done so far, with when, how many parts from how many players, and
    // who gave the most. Only there once the server sends it (engine.hall, with the top contributors).
    function renderEngineHall() {
        engineHall.hidden = !engine.hall || engine.hall.length === 0;
        if (engineHall.hidden) return;
        engineHallList.replaceChildren(...engine.hall.map((row) => {
            const item = element('li', 'card miner-engine-hall-row');
            const text = element('div', 'miner-engine-hall-text');
            text.append(element('p', 'miner-engine-hall-name', 'The ' + engineNameOf(row.number)),
                element('p', 'miner-engine-what', 'Build #' + row.number + ' · done ' + formatDate(row.ignited)));
            const stats = element('p', 'miner-engine-hall-stats');
            stats.append(element('span', 'miner-engine-chip', partsText(row.parts)),
                element('span', 'miner-engine-chip', format(row.players) + (row.players === 1 ? ' player' : ' players')));
            text.append(stats);
            if (row.top.length > 0) text.append(element('p', 'miner-engine-what', 'Built most by ' + row.top.join(', ')));
            item.append(element('span', 'miner-engine-hall-number', '#' + row.number), text);
            return item;
        }));
    }

    // ----- The rocket: the Engine drawn as a rocket being built, one part for each of its stages. Parts of stages done
    // are in the Engine's own paint, the stage being built fills up from the bottom as its parts come in (with the
    // welder on the line and the crane's hook at the top), or shows a padlock once it's full and waiting on its lock, and
    // the rest are blueprint outlines. The pips under the stage's name are the same, one a stage. When an Engine is
    // done while the view is open its rocket lifts off first (rocketLaunch), and from then on flies in the sky with the
    // ones done before it. The Countdown Clock on the tower counts the stages left, or Ignition's time to fill it.

    function svgElement(tag, className) {
        const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
        if (className) node.setAttribute('class', className);
        return node;
    }

    function svgPath(className, d) {
        const node = svgElement('path', className);
        node.setAttribute('d', d);
        return node;
    }

    // cost is what the stage being built costs (engine.costs). Built again only when a stage is done or locked; the
    // fill, the welder and the clock move every time.
    function renderRocket(cost) {
        if (rocketLaunch !== null && performance.now() >= rocketLaunch.until) rocketLaunch = null;
        const isLaunching = rocketLaunch !== null;
        const number = isLaunching ? rocketLaunch.number : engine.number;
        const stages = engineStagesOf(number);
        const built = isLaunching ? stages.length : Math.min(engine.done, stages.length);
        const now = built < stages.length ? built : -1; // the stage being built
        const isLocked = now >= 0 && Boolean(stages[now].lock) && engine.parts >= cost;
        const [x1, y1, x2, y2] = now >= 0 ? rocketBoxes[now] : [0, 0, 0, 0];
        const middle = (x1 + x2) / 2;

        const key = number + '|' + built + '|' + isLocked + '|' + isLaunching;
        if (key !== rocketKey) {
            rocketKey = key;
            rocket.dataset.engine = String(number);
            paintRocket(rocket, number);
            rocket.classList.toggle('is-launching', isLaunching);
            rocket.classList.toggle('is-built', now < 0 && !isLaunching);
            rocket.classList.toggle('is-building', now >= 0 && !isLocked);
            rocket.classList.toggle('is-locked', isLocked);
            rocket.setAttribute('aria-label', 'The ' + engineNameOf(number) + ' drawn as a rocket: ' + built + ' of ' + stages.length + ' parts built.');
            rocketParts.forEach((node, index) => {
                node.classList.toggle('is-done', index < built);
                node.classList.toggle('is-now', index === now);
                const title = node.querySelector('title') ?? node.insertBefore(svgElement('title'), node.firstChild);
                title.textContent = 'Stage ' + (index + 1) + ': ' + stages[index].name
                    + (index < built ? ' (done)' : index === now ? ' (being built)' : '');
            });
            rocketFill.replaceChildren(...(now < 0 ? [] : [...rocketParts[now].children]
                .filter((node) => node.tagName !== 'title').map((node) => node.cloneNode(true))));
            if (now >= 0) { // the crane's hook comes down to the top of the part
                rocketTrolley.setAttribute('x', middle - 6);
                rocketCable.setAttribute('x1', middle);
                rocketCable.setAttribute('x2', middle);
                rocketCable.setAttribute('y2', y1);
                rocketPadlock.setAttribute('transform', 'translate(' + middle + ' ' + (y1 + y2) / 2 + ')');
            }
            rocketTrack.replaceChildren(...stages.map((stage, index) => {
                const pip = element('li', 'miner-rocket-pip' + (index < built ? ' is-done' : index === now ? ' is-now' : '')
                    + (index > 0 && stage.section !== stages[index - 1].section ? ' is-section' : ''));
                pip.title = 'Stage ' + (index + 1) + ': ' + stage.name;
                pip.dataset.minerRocketPip = String(index);
                return pip;
            }));
            renderRocketFleet(number - 1);
            pickRocket(rocketPicked);
        }

        if (now >= 0) {
            const part = isLocked ? 1 : Math.min(1, Math.max(0, engine.parts / cost));
            const line = y2 - (y2 - y1) * part;
            rocketClip.setAttribute('y', line);
            rocketClip.setAttribute('height', y2 - line);
            rocketWelder.setAttribute('transform', 'translate(' + middle + ' ' + line + ')');
            rocketTrack.children[now]?.style.setProperty('--progress', Math.floor(part * 100) + '%');
        }

        // The Countdown Clock: the stages left, Ignition's time left (red on its last day), or GO! once it's done
        let clock = now < 0 ? 'GO!' : 'T-' + (stages.length - built);
        let isUrgent = false;
        if (now === stages.length - 1 && engine.countdown > 0) {
            const left = Math.max(0, engine.countdown - serverNow());
            const hours = Math.floor(left / 3600000);
            clock = hours >= 24 ? Math.floor(hours / 24) + 'd ' + (hours % 24) + 'h' : hours + 'h ' + (Math.floor(left / 60000) % 60) + 'm';
            isUrgent = hours < 24;
        }
        if (rocketClock.textContent !== clock) rocketClock.textContent = clock;
        rocket.classList.toggle('is-urgent', isUrgent);
    }

    // The paint of a build from #3 on (its hue in HBHUB_MINER_BUILDS) on node, as the --rk-* colours; the first two
    // have theirs in spaceOreMiner.css (data-engine), so they get none here
    function paintRocket(node, number) {
        const hue = ENGINES[number]?.hue;
        const paint = hue === undefined ? {} : {
            hull: 'hsl(' + hue + ' 18% 82%)', light: 'hsl(' + hue + ' 30% 96%)', shade: 'hsl(' + hue + ' 16% 38%)',
            'hull-2': 'hsl(' + hue + ' 72% 52%)', trim: 'hsl(' + ((hue + 40) % 360) + ' 85% 66%)', glass: 'hsl(' + ((hue + 180) % 360) + ' 75% 72%)',
            glow: 'hsl(' + hue + ' 90% 76%)', pipe: 'hsl(' + hue + ' 80% 62%)',
        };
        ['hull', 'light', 'shade', 'hull-2', 'trim', 'glass', 'glow', 'pipe'].forEach((name) => {
            if (paint[name]) node.style.setProperty('--rk-' + name, paint[name]);
            else node.style.removeProperty('--rk-' + name);
        });
    }

    // The Engines done before this one (count of them), as little rockets flying off in the sky, each in its paint:
    // only the last ROCKET_FLEET_MOST, so a hundred builds don't fill the sky
    const ROCKET_FLEET_MOST = 6;
    function renderRocketFleet(count) {
        const first = Math.max(0, count - ROCKET_FLEET_MOST);
        if (rocketFleet.dataset.count === String(count)) return;
        rocketFleet.dataset.count = String(count);
        rocketFleet.replaceChildren(...Array.from({ length: count - first }, (_, place) => {
            const index = first + place;
            const mini = svgElement('g', 'miner-rocket-mini');
            mini.dataset.engine = String(index + 1);
            paintRocket(mini, index + 1);
            mini.setAttribute('transform', 'translate(' + (186 - (place % 3) * 16) + ' ' + (48 + place * 24) + ') rotate(24)');
            const title = svgElement('title');
            title.textContent = 'Build #' + (index + 1) + ', the ' + engineNameOf(index + 1) + ': done';
            const body = svgElement('g', 'miner-rocket-mini-body');
            body.append(svgPath('is-flame', 'M-3 6 L0 15 L3 6 Z'), svgPath('is-hull-2', 'M-5 1 L-8 9 H-5 Z M5 1 L8 9 H5 Z'),
                svgPath('is-hull', 'M0 -12 C4 -8 5 -2 5 6 H-5 C-5 -2 -4 -8 0 -12 Z'));
            mini.append(title, body);
            return mini;
        }));
    }

    // Lights up stage index (-1 for none) on the rocket, the pips and the Stages list together
    function pickRocket(index) {
        rocketPicked = index;
        rocketParts.forEach((node, i) => node.classList.toggle('is-picked', i === index));
        [...rocketTrack.children].forEach((pip, i) => pip.classList.toggle('is-picked', i === index));
        engineStageList.querySelectorAll('[data-miner-engine-stage-index]').forEach((item) => {
            item.classList.toggle('is-picked', Number(item.dataset.minerEngineStageIndex) === index);
        });
        // A folded section lights up too, so it's clear where the part is
        engineStageList.querySelectorAll('[data-miner-engine-section]').forEach((part) => {
            part.classList.toggle('is-picked', part.querySelector('.miner-engine-stage.is-picked') !== null);
        });
    }

    // The stage of a part, pip or Stages list item (or -1)
    function rocketIndexOf(target) {
        const node = target.closest('[data-miner-rocket-part], [data-miner-rocket-pip], [data-miner-engine-stage-index]');
        return node ? Number(node.dataset.minerRocketPart ?? node.dataset.minerRocketPip ?? node.dataset.minerEngineStageIndex) : -1;
    }

    engineView.addEventListener('pointerover', (event) => {
        const index = rocketIndexOf(event.target);
        if (index !== rocketPicked) pickRocket(index);
    });
    engineView.addEventListener('pointerleave', () => pickRocket(-1));
    // A part or pip clicked: its stage in the list (its section unfolded), which flashes
    engineView.addEventListener('click', (event) => {
        if (!event.target.closest('[data-miner-rocket-part], [data-miner-rocket-pip]')) return;
        const item = engineStageList.querySelector('[data-miner-engine-stage-index="' + rocketIndexOf(event.target) + '"]');
        if (!item) return;
        const part = item.closest('details');
        if (part && !part.open) {
            part.open = true;
            stagesFolded[part.dataset.minerEngineSection] = false;
        }
        item.scrollIntoView({ behavior: isMotionReduced() ? 'auto' : 'smooth', block: 'center' });
        item.classList.remove('is-flash');
        void item.offsetWidth; // so the animation starts over
        item.classList.add('is-flash');
    });

    shiftList.addEventListener('click', (event) => {
        const button = event.target.closest('[data-miner-shift-swap]');
        if (!button || !act({ type: 'shiftSwap', index: Number(button.dataset.minerShiftSwap) })) return;
        sound('buy');
        toast('clipboard', 'Shift swapped. The new one starts from nothing.');
        renderShifts();
    });

    oreDonateButton.addEventListener('click', () => {
        const donated = saveState.engineDay === today() ? saveState.donatedToday : 0;
        const cost = oreDonationCost({ donatedToday: donated }, 1);
        const share = oreQuarters(saveState) / CONFIG.engineOreQuarters;
        if (!act({ type: 'donate', what: 'ore', parts: 1 })) return;
        sound('buy');
        toast('orePile', 'You gave the ' + engineNameOf(engine?.number ?? engineNumber(saveState)) + ' ' + (share === 1 ? '1 part' : share === 0.5 ? 'half a part' : 'a quarter of a part')
            + ' for ' + format(cost) + ' ore. Thanks!');
        renderEngine(); // the parts are on the bar already, see announceGiven()
    });
    strangeDonateButton.addEventListener('click', () => {
        const parts = strangeCount();
        if (!act({ type: 'donate', what: 'strange', parts })) return;
        sound('buy');
        toast('strangelet', 'You gave the ' + engineNameOf(engine?.number ?? engineNumber(saveState)) + ' ' + partsText(parts) + ' for ' + format(parts * CONFIG.engineStrangePart) + ' Strange Matter. Thanks!');
        renderEngine();
    });
    strangeDonateCount.addEventListener('input', () => {
        if (saveState) renderEngineGive();
    });
    // - and + next to the box, and Max for all the Strange Matter there is
    strangeSteps.forEach((button) => button.addEventListener('click', () => {
        if (!saveState) return;
        strangeDonateCount.value = String(Math.max(1, strangeCount() + Number(button.dataset.minerDonateStep)));
        renderEngineGive();
    }));
    strangeMaxButton.addEventListener('click', () => {
        if (!saveState) return;
        strangeDonateCount.value = String(Math.max(1, Math.floor(saveState.strange / CONFIG.engineStrangePart)));
        renderEngineGive();
    });
    // A section opened or folded by the player stays that way while the list is built again
    engineStageList.addEventListener('click', (event) => {
        const head = event.target.closest('.miner-engine-part-head');
        if (head) stagesFolded[head.parentElement.dataset.minerEngineSection] = head.parentElement.open; // open now, so folded next
    });

    // ----- Anomalies (the Anomalies view, and the banner over every view while the player is in one). The rules are in
    // "The game" (anomalyStart() and the rest); this is the list to pick one from, going in and out, and telling how a
    // run ended. saveState.anomalies has the ones finished ({done, best} by key), saveState.anomaly the one being played.

    const anomalyTierList = root.querySelector('[data-miner-anomaly-tiers]');
    const anomaliesCount = root.querySelector('[data-miner-anomalies-count]');
    const anomaliesNow = root.querySelector('[data-miner-anomalies-now]');
    const anomaliesOpen = root.querySelector('[data-miner-anomalies-open]'); // everything under the hero
    const anomaliesLocked = root.querySelector('[data-miner-anomalies-locked]');
    const anomalyBanner = root.querySelector('[data-miner-anomaly-banner]');
    const anomalyBannerIcon = root.querySelector('[data-miner-anomaly-banner-icon]');
    const anomalyBannerName = root.querySelector('[data-miner-anomaly-banner-name]');
    const anomalyBannerInfo = root.querySelector('[data-miner-anomaly-banner-info]');
    const anomalySaveButton = root.querySelector('[data-miner-anomaly-save]');
    const savedBox = root.querySelector('[data-miner-saved]');
    const savedList = root.querySelector('[data-miner-saved-list]');
    const anomalyDialog = root.querySelector('[data-miner-anomaly-dialog]');
    const anomalyDialogTitle = root.querySelector('[data-miner-anomaly-dialog-title]');
    const anomalyDialogText = root.querySelector('[data-miner-anomaly-dialog-text]');
    const anomalyDialogConfirm = root.querySelector('[data-miner-anomaly-confirm]');
    const anomaliesBadges = root.querySelector('[data-miner-anomalies-badges]');
    const savedCount = root.querySelector('[data-miner-saved-count]');
    const weeklyName = root.querySelector('[data-miner-weekly-name]');
    const weeklyRules = root.querySelector('[data-miner-weekly-mods]');
    const weeklyStats = root.querySelector('[data-miner-weekly-stats]');
    const weeklyBest = root.querySelector('[data-miner-weekly-best]');
    const weeklyStart = root.querySelector('[data-miner-weekly-start]');
    const weeklyNext = root.querySelector('[data-miner-weekly-next]');
    const stackPicks = root.querySelector('[data-miner-stack-picks]');
    const stackCount = root.querySelector('[data-miner-stack-count]');
    const stackInfo = root.querySelector('[data-miner-stack-text]');
    const stackStats = root.querySelector('[data-miner-stack-stats]');
    const stackStart = root.querySelector('[data-miner-stack-start]');
    const TIER_NUMERALS = { 1: 'I', 2: 'II', 3: 'III', 4: 'IV' };
    const TIER_UNLOCK_TEXT = { strange: 'Opens once you\'ve earned ' + CONFIG.anomalyStrange + ' Strange Matter.', theory: 'Opens once you\'ve learned the Theory of Everything.',
        echoes: 'Opens with Echoes, the milestone at Big Bounce ' + CONFIG.bounceNodes.echoes.at + '.' };

    let anomaliesKey = '';
    let anomalyBannerKey = '';
    // What the dialog asks: the key of the Anomaly to go into, 'leave', or 'resume:' / 'drop:' and the key of a saved one
    let anomalyAsked = null;
    let anomalyAskedLevel = 1; // and the Anomaly level to go in at
    // The Anomaly level picked for each Anomaly or stack, by key (the ‹ › buttons on its Level tile), until the page reloads
    const levelPicked = {};

    // The Anomaly level an Anomaly or stack would be played at now: this week's weekly one at its own (weeklyLevel()),
    // Tier III at 1, and any other at the one picked, or the highest open (anomalyLevelOpen()) until one is
    function levelFor(mods) {
        if (anomalyKey(mods) === anomalyKey(weeklyMods(weekOf(state.tick)))) return weeklyLevel(saveState, mods);
        const open = anomalyLevelOpen(saveState, mods);
        return Math.min(Math.max(1, levelPicked[anomalyKey(mods)] ?? open), open);
    }
    // The best time at a level of an Anomaly's record (saveState.anomalies), or undefined
    // (undefined for a level opened by a weekly one, which has no time of its own yet)
    const levelBest = (record, level) => (record?.bests ? record.bests[level - 1] ?? undefined : level === 1 ? record?.best : undefined);

    const anomalyName = (key) => (anomalyMods(key ?? '') ?? []).map((id) => ANOMALIES[id].name).join(' + ') || 'an Anomaly';

    // Whether the Anomaly being played turns Autopilot and Auto Crunch off (Tier II)
    const isNoAuto = () => saveState?.anomaly?.mods.some((id) => ANOMALY_TIERS[ANOMALIES[id].tier].noAuto) ?? false;

    // A run's time as 1:02:03 (or 2:03 under an hour)
    function formatClock(ms) {
        const seconds = Math.floor(ms / 1000);
        const hours = Math.floor(seconds / 3600);
        const rest = String(Math.floor(seconds / 60) % 60).padStart(hours > 0 ? 2 : 1, '0') + ':' + String(seconds % 60).padStart(2, '0');
        return hours > 0 ? hours + ':' + rest : rest;
    }

    // The Anomaly the player is in right now, for followGame() to compare with afterwards, or null
    function anomalyNow() {
        const anomaly = saveState.anomaly;
        if (!anomaly) return null;
        const key = anomalyKey(anomaly.mods);
        // runOre, not allOre, for what the player's own game mines meanwhile: late in the game allOre is so much bigger
        // than a run's ore that adding hours of it doesn't change the number at all (a float keeps ~16 digits)
        return { key, record: saveState.anomalies[key] ?? null, runOre: saveState.runOre, started: anomaly.started, level: anomaly.level ?? 1 };
    }

    // After anything that can take the player into or out of an Anomaly: state is the game being played again, and how
    // the run ended is told (finished, out of time, or left: leaving is 'quit', or 'saved' when it was kept). was is
    // anomalyNow() from before.
    function followGame(was, leaving = null) {
        const game = gameOf(saveState);
        if (game === state) return;
        state = game;
        storeKey = ''; // everything is built again for the other game, on the next tick
        darkKey = '';
        antiKey = '';
        treeKey = '';
        milkyKey = '';
        anomaliesKey = '';
        shownComet = -1;
        if (!was || saveState.anomaly) return;

        const name = anomalyName(was.key);
        const away = ' Your own game mined ' + format(Math.max(0, saveState.runOre - was.runOre)) + ' ore meanwhile.';
        const record = saveState.anomalies[was.key];
        if (record && record.done > (was.record?.done ?? 0)) {
            const ms = saveState.tick - was.started;
            const before = levelBest(was.record, was.level);
            const isFirst = !was.record || (was.record.bests ? was.record.bests[was.level - 1] === undefined : was.level > 1);
            const isBest = isFirst || newForEngine(was.record) || (before !== undefined && ms <= before * (1 - CONFIG.anomalyBestMargin));
            const full = anomalyParts(saveState, anomalyMods(was.key), anomalyKey(weeklyMods(weekOf(saveState.tick))) === was.key, was.level);
            const parts = isBest ? full : Math.floor(full * CONFIG.anomalyRepeat);
            const levelText = anomalyHasLevels(anomalyMods(was.key)) ? ' (level ' + was.level + ')' : '';
            sound('achievement');
            toast(ANOMALIES[anomalyMods(was.key)[0]].icon, name + levelText + ' finished in ' + formatClock(ms)
                + (isFirst ? ', for the first time!' : before === undefined || ms < before ? ', a new best time!' : '.')
                + (levelText && record.level > (was.record?.level ?? 0) && record.level < CONFIG.anomalyLevelMax ? ' Level ' + (record.level + 1) + ' is open now.' : '')
                + (IS_GUEST || saveState.warps < 1 ? '' : ' +' + partsText(parts) + ' for the ' + engineNameOf(engineNumber(saveState)) + '.')
                + ' Afterglow: your own game mines ' + CONFIG.afterglowTimes + ' times as much for the next ' + formatDuration(saveState.afterglow - saveState.tick) + '.'
                + away, 'is-welcome', 12000);
        } else if (leaving === 'saved') {
            toast('warp', 'You saved ' + name + ' to carry on later, from the Anomalies menu. Its clock keeps going meanwhile.' + away, '', 8000);
        } else if (leaving === 'quit') {
            toast('warp', 'You left ' + name + '.' + away, '', 7000);
        } else {
            toast('hourglass', 'Out of time: ' + name + ' is over.' + away, 'is-welcome', 9000);
        }
        saveSoon();
    }

    // The banner over every view while in an Anomaly: its name, the time (left, in Speed of Light) and the goal
    function renderAnomalyBanner() {
        const anomaly = saveState.anomaly;
        anomalyBanner.hidden = !anomaly;
        root.classList.toggle('is-in-anomaly', Boolean(anomaly));
        if (!anomaly) {
            anomalyBannerKey = '';
            return;
        }
        const key = anomalyKey(anomaly.mods);
        const level = anomaly.level ?? 1;
        if (key + '|' + level !== anomalyBannerKey) {
            anomalyBannerKey = key + '|' + level;
            anomalyBannerIcon.replaceChildren(iconBox('miner-anomaly-banner-box', ANOMALIES[anomaly.mods[0]].icon));
            anomalyBannerName.textContent = 'In ' + anomalyName(key) + (anomalyHasLevels(anomaly.mods) ? ', level ' + level : '') + ':';
        }
        const time = anomaly.mods.includes('speedOfLight')
            ? formatClock(Math.max(0, anomaly.started + CONFIG.lightMs - state.tick)) + ' left'
            : formatClock(state.tick - anomaly.started);
        const stat = anomalyStat(anomaly.mods);
        // The Tempering Ring's perk: the best time to beat, and how far ahead or behind it the run is
        const best = levelBest(saveState.anomalies[key] ?? null, level); // at this level
        const pace = engineEffectsOn('pace') && best !== undefined ? ' · Best ' + formatClock(best)
            + (state.tick - anomaly.started <= best ? ' (still ahead)' : ' (behind it now)') : '';
        anomalyBannerInfo.textContent = time + ' · ' + format(state[stat]) + ' of ' + format(anomaly.goal) + ' ' + GOAL_STAT_TEXT[stat] + pace
            + (isNoAuto() ? ' · Autopilot and Auto Crunch are off in here' : '');
        // Save and leave: not in Speed of Light (its time runs on), or with anomalySavedMax saved already (anomalySave())
        const isLight = anomaly.mods.includes('speedOfLight');
        const isFull = Object.keys(saveState.saved ?? {}).length >= CONFIG.anomalySavedMax;
        anomalySaveButton.disabled = isLight || isFull;
        anomalySaveButton.title = isLight ? 'Speed of Light can\'t be saved: its 2 hours run on either way.'
            : isFull ? 'You have ' + CONFIG.anomalySavedMax + ' saved already: throw one away in the Anomalies menu first.'
                : 'Go back to your own game, and carry on with this run later.';
    }

    // What an Anomaly's goal counts, in words (anomalyStat())
    const GOAL_STAT_TEXT = { antimatterEarned: 'Antimatter', runOre: 'ore this run', darkEarned: 'Dark Matter' };
    function goalText(mods, level = 1) {
        const goal = format(anomalyGoal(mods, saveState.cleared ?? [], level));
        const stat = anomalyStat(mods);
        return stat === 'runOre' ? 'mine ' + goal + ' ore in one run' : 'earn ' + goal + ' ' + GOAL_STAT_TEXT[stat] + ' in it';
    }

    // The parts an Anomaly or stack is worth now: in full the first time and for a new best time, and twice as many as
    // the weekly one this week
    const partsNow = (mods, level = 1) => anomalyParts(saveState, mods, anomalyKey(weeklyMods(weekOf(state.tick))) === anomalyKey(mods), level);
    // The same for its Afterglow, as text ("an hour", "6 hours")
    const afterglowNow = (mods) => formatDuration(anomalyAfterglowMs(mods, anomalyKey(weeklyMods(weekOf(state.tick))) === anomalyKey(mods)));

    // An Anomaly's or stack's numbers as tiles in a <dl> (.miner-anomaly-stats): the goal, the parts and Afterglow it's
    // worth now, and the best time at it (record, from saveState.anomalies, or null). With levels (anomalyHasLevels()), all of it is
    // for the level it would be played at (levelFor()), with a Level tile to pick it (‹ ›, data-level-step) and the
    // highest level finished.
    function anomalyStats(list, mods, record) {
        const stat = anomalyStat(mods);
        const hasLevels = anomalyHasLevels(mods);
        const level = levelFor(mods);
        const best = levelBest(record, level);
        list.replaceChildren(...[
            ...(hasLevels ? [['Level', levelPicker(mods, level)]] : []),
            ['Goal', format(anomalyGoal(mods, saveState.cleared ?? [], level)) + ' ' + (stat === 'runOre' ? 'ore in a run' : GOAL_STAT_TEXT[stat])],
            ['Parts', format(partsNow(mods, level))],
            ['Afterglow', afterglowNow(mods)],
            [hasLevels ? 'Best at level ' + level : 'Best time', best !== undefined ? formatClock(best) : '-'],
            ...(hasLevels ? [['Highest level', record ? 'Level ' + (record.level ?? 1) : 'None yet']] : []),
            // what finishing it gives for good (HBHUB_MINER_CLEARED_*), the Tier III ones'
            ...(mods.length === 1 && ANOMALIES[mods[0]].reward ? [['Reward', ANOMALIES[mods[0]].reward]] : []),
        ].map(([name, value]) => {
            const tile = element('div', 'card miner-anomaly-stat' + (name === 'Reward' ? ' is-wide' : ''));
            const dd = element('dd', '', typeof value === 'string' ? value : '');
            if (typeof value !== 'string') dd.append(value);
            tile.append(element('dt', '', name), dd);
            return tile;
        }));
        return list;
    }

    // The Level tile's picker: ‹ Level N › for any level from 1 to the highest open, or the weekly one's own level, which
    // isn't picked (the highest level finished of any Anomaly in it)
    function levelPicker(mods, level) {
        const key = anomalyKey(mods);
        const box = element('span', 'miner-level-picker');
        if (key === anomalyKey(weeklyMods(weekOf(state.tick)))) {
            box.append(element('span', 'miner-level-number', String(level)));
            box.title = 'The weekly Anomaly is played one level below the lowest you\'ve finished of the Anomalies in it.';
            return box;
        }
        const open = anomalyLevelOpen(saveState, mods);
        const step = (by, text, label) => {
            const button = element('button', 'btn btn-compact btn-icon miner-level-step', text);
            button.type = 'button';
            button.dataset.levelKey = key;
            button.dataset.levelStep = String(by);
            button.disabled = level + by < 1 || level + by > open;
            button.setAttribute('aria-label', label);
            return button;
        };
        box.append(step(-1, '‹', 'A level lower'), element('span', 'miner-level-number', String(level)), step(1, '›', 'A level higher'));
        box.title = 'Levels 1 to ' + open + ' are open. Finish a level to open the next.';
        return box;
    }
    // A ‹ or › anywhere in the Anomalies view: picks that level and shows its numbers, keeping the focus on the button
    root.addEventListener('click', (event) => {
        const button = event.target.closest('[data-level-step]');
        if (!button || button.disabled) return;
        const { levelKey: key, levelStep: by } = button.dataset;
        const mods = anomalyMods(key);
        if (!mods) return;
        levelPicked[key] = levelFor(mods) + Number(by);
        const inStack = button.closest('[data-miner-stack-stats]') !== null;
        renderAnomalies();
        const again = root.querySelector((inStack ? '[data-miner-stack-stats] ' : '') + `[data-level-key="${CSS.escape(key)}"][data-level-step="${by}"]`);
        (again && !again.disabled ? again : root.querySelector(`[data-level-key="${CSS.escape(key)}"]:not(:disabled)`))?.focus();
    });

    // A row per Anomaly in mods with its badge, name and rule (the weekly one's, and Go in's dialog says the same)
    const anomalyRuleRows = (mods) => mods.map((id) => {
        const item = element('li', 'miner-anomaly-rule');
        const text = element('div');
        text.append(element('p', 'miner-anomaly-rule-name', ANOMALIES[id].name), element('p', 'miner-anomaly-rule-text', ANOMALIES[id].text));
        item.append(iconBox('miner-anomaly-rule-icon', ANOMALIES[id].icon), text);
        return item;
    });

    // Whether the player can go into these Anomalies now: in none already, every one's tier open, and not a stack that
    // can't be done (stackClash()), unless it's saved or this week's weekly one
    const canStart = (mods) => !saveState.anomaly && mods.length > 0 && mods.every((id) => anomalyTierOpen(saveState, ANOMALIES[id].tier))
        && (!stackClash(mods) || !!saveState.saved?.[anomalyKey(mods)] || anomalyKey(mods) === anomalyKey(weeklyMods(weekOf(state.tick))));

    // The Tool Racks' Again button: the last Anomaly or stack gone into (lastAnomaly), while the player could go in
    const againButton = root.querySelector('[data-miner-anomaly-again]');
    function renderAgain() {
        const key = saveState.lastAnomaly ?? null;
        const mods = key ? anomalyMods(key) : null;
        againButton.hidden = !engineEffectsOn('again') || !mods;
        if (againButton.hidden) return;
        againButton.textContent = 'Again: ' + anomalyName(key);
        againButton.dataset.anomalyStart = key;
        againButton.disabled = !canStart(mods);
    }
    againButton.addEventListener('click', () => askStart(againButton));

    // Whether an Anomaly or stack hasn't been finished for the Engine being built yet, so it pays in full again
    const newForEngine = (record) => record !== null && (record.engine ?? 1) < engineNumber(saveState);

    // This week's Anomaly: a row per Anomaly in it with its rule, its numbers and the player's best time at it, and
    // next week's with the Heat Shields' perk
    function renderWeekly() {
        const nextMods = weeklyMods(weekOf(state.tick) + 1);
        weeklyNext.hidden = !engineEffectsOn('weeklyPreview');
        weeklyNext.textContent = 'Next week: ' + anomalyName(anomalyKey(nextMods)) + ' (' + nextMods.map((id) => ANOMALIES[id].text).join(' ') + ')';
        const mods = weeklyMods(weekOf(state.tick));
        const key = anomalyKey(mods);
        const record = saveState.anomalies[key] ?? null;
        weeklyName.textContent = anomalyName(key);
        weeklyRules.replaceChildren(...anomalyRuleRows(mods));
        anomalyStats(weeklyStats, mods, record);
        weeklyBest.textContent = (record ? 'Finished ' + (record.done === 1 ? 'once' : record.done + ' times') + '.'
            + (newForEngine(record) ? ' Not finished for this build yet: full parts.' : '') : 'You haven\'t finished it yet.')
            + ' It\'s played at level ' + levelFor(mods) + ', one below the lowest you\'ve finished of the Anomalies in it.';
        weeklyStart.dataset.anomalyStart = key;
        weeklyStart.disabled = !canStart(mods);
    }

    // The stack builder: a tile for each stackable Anomaly, and the numbers of the ones picked. One that only goes
    // alone, or that can't be done together with one already picked (stackClash()), can't be picked.
    let stackPicked = [];
    function renderStack() {
        const ids = ANOMALY_IDS.filter((id) => ANOMALIES[id].tier <= CONFIG.anomalyStackTier);
        if (stackPicks.childElementCount === 0) {
            stackPicks.replaceChildren(...ids.map((id) => {
                const button = element('button', 'btn btn-compact miner-stack-pick');
                button.type = 'button';
                button.dataset.stackPick = id;
                button.append(iconBox('miner-stack-pick-icon', ANOMALIES[id].icon), element('span', 'miner-stack-pick-name', ANOMALIES[id].name));
                return button;
            }));
        }
        stackPicked = stackPicked.filter((id) => anomalyTierOpen(saveState, ANOMALIES[id].tier) && !ANOMALIES[id].alone);
        for (const button of stackPicks.children) {
            const id = button.dataset.stackPick;
            const isPicked = stackPicked.includes(id);
            const clashesWith = isPicked ? null : stackPicked.find((other) => stackClash([other, id])) ?? null;
            button.setAttribute('aria-pressed', String(isPicked));
            button.disabled = !anomalyTierOpen(saveState, ANOMALIES[id].tier) || !!ANOMALIES[id].alone || clashesWith !== null;
            button.title = ANOMALIES[id].alone ? ANOMALIES[id].name + ' doesn\'t stack: it can only be played on its own.'
                : clashesWith ? ANOMALIES[id].name + ' and ' + ANOMALIES[clashesWith].name + ' can\'t be done together.' : '';
        }
        const mods = ids.filter((id) => stackPicked.includes(id));
        const record = mods.length > 1 ? saveState.anomalies[anomalyKey(mods)] ?? null : null;
        stackCount.textContent = mods.length > 0 ? mods.length + ' picked' : '';
        stackCount.classList.toggle('is-lit', mods.length > 1);
        stackInfo.hidden = mods.length > 1;
        stackInfo.textContent = mods.length === 0 ? 'Pick at least two.' : 'Pick at least one more.';
        stackStats.hidden = mods.length < 2;
        if (mods.length > 1) anomalyStats(stackStats, mods, record);
        stackStart.textContent = mods.length > 1 ? 'Go into ' + anomalyName(anomalyKey(mods)) : 'Go in';
        stackStart.dataset.anomalyStart = anomalyKey(mods);
        stackStart.disabled = mods.length < 2 || !canStart(mods);
    }

    // The Anomalies view: the badges in the hero, and a box per tier with its Anomalies as cards (badge, name, how it
    // stands, its rule, its numbers and the button to go in), built again only when something in it changes
    function renderAnomalies() {
        // Locked until CONFIG.anomalyStrange Strange Matter has been earned: only the hero and a padlock note show then
        const isLocked = (saveState?.strangeEarned ?? 0) < CONFIG.anomalyStrange;
        anomaliesOpen.hidden = isLocked;
        anomaliesLocked.hidden = !isLocked;
        anomaliesBadges.hidden = isLocked;
        const finished = ANOMALY_IDS.filter((id) => saveState.anomalies[id]).length; // each on its own, not the stacks
        anomaliesCount.textContent = finished + ' of ' + ANOMALY_IDS.length;
        anomaliesNow.textContent = saveState.anomaly ? 'You\'re in ' + anomalyName(anomalyKey(saveState.anomaly.mods)) + ' right now.' : '';
        const week = weekOf(state.tick);
        const key = JSON.stringify(saveState.anomalies) + '|' + (saveState.anomaly ? anomalyKey(saveState.anomaly.mods) : '')
            + '|' + Object.keys(ANOMALY_TIERS).map((tier) => anomalyTierOpen(saveState, Number(tier))).join() + '|' + week + '|' + saveState.engineStage
            + '|' + stackPicked.join() + '|' + (saveState.lastAnomaly ?? '') + '|' + Object.keys(saveState.saved ?? {}).join()
            + '|' + JSON.stringify(levelPicked);
        if (key === anomaliesKey) return;
        anomaliesKey = key;
        renderSaved();
        renderWeekly();
        renderStack();
        renderAgain();

        anomaliesBadges.replaceChildren(...ANOMALY_IDS.map((id) => {
            const isDone = Boolean(saveState.anomalies[id]);
            const badge = iconBox('miner-anomaly-badge', ANOMALIES[id].icon);
            badge.title = ANOMALIES[id].name + (isDone ? '' : ': not finished yet');
            const item = element('li', isDone ? 'is-done' : '');
            item.append(badge, element('span', 'games-visually-hidden', ANOMALIES[id].name + (isDone ? ', finished' : ', not finished yet')));
            return item;
        }));

        anomalyTierList.replaceChildren(...Object.entries(ANOMALY_TIERS).map(([tierText, tier]) => {
            const tierNumber = Number(tierText);
            const isOpen = anomalyTierOpen(saveState, tierNumber);
            const ids = ANOMALY_IDS.filter((id) => ANOMALIES[id].tier === tierNumber);
            const doneHere = ids.filter((id) => saveState.anomalies[id]).length;
            const box = element('section', 'card miner-engine-card is-wide miner-anomaly-tier' + (isOpen ? '' : ' is-locked'));
            const head = element('div', 'miner-engine-head');
            const headText = element('div', 'miner-engine-head-text');
            headText.append(element('h3', 'miner-store-title', 'Tier ' + TIER_NUMERALS[tierNumber] + ': ' + tier.name),
                element('p', 'miner-engine-sub', (tier.fresh ? 'From nothing: no skills, no Strange Matter and no upgrades. They don\'t stack.'
                    : 'With your skills and Strange Matter, but no Dark Matter or Antimatter.')
                    + (tier.noAuto ? ' Autopilot and Auto Crunch are off in these.' : '')
                    + (tier.reward ? ' Finish them all: ' + tier.reward + '.' : '')));
            const chip = element('p', 'miner-engine-chip' + (doneHere === ids.length ? ' is-lit' : ''), doneHere + ' / ' + ids.length + ' finished');
            head.append(element('span', 'miner-anomaly-numeral', TIER_NUMERALS[tierNumber]), headText, chip);
            box.append(head);
            if (!isOpen) {
                const note = element('p', 'miner-engine-note miner-anomaly-lock');
                note.append(iconBox('miner-anomaly-lock-icon', 'lock'), document.createTextNode(TIER_UNLOCK_TEXT[tier.unlock]));
                box.append(note);
            }
            const list = element('ul', 'miner-anomaly-list');
            list.append(...ids.map((id) => {
                const anomaly = ANOMALIES[id];
                const record = saveState.anomalies[id] ?? null;
                const isIn = saveState.anomaly !== null && anomalyKey(saveState.anomaly.mods) === id;
                const isSaved = Boolean(saveState.saved?.[id]);
                const item = element('li', 'card miner-anomaly' + (record ? ' is-done' : '') + (isIn ? ' is-now' : '') + (isSaved ? ' is-saved' : ''));
                // The top: the badge (its icon, lit once it's finished), the name and how it stands
                const top = element('div', 'miner-anomaly-top');
                const badge = iconBox('miner-anomaly-badge', anomaly.icon);
                badge.title = record ? anomaly.name + ' badge' : 'Finish it for its badge';
                const name = element('div', 'miner-anomaly-head');
                name.append(element('p', 'miner-anomaly-name', anomaly.name),
                    element('p', 'miner-anomaly-state', isIn ? 'You\'re in it' : isSaved ? 'Saved' : record
                        ? 'Finished ' + (record.done === 1 ? 'once' : record.done + ' times')
                            + (anomalyHasLevels([id]) ? ', up to level ' + (record.level ?? 1) : '') : 'Not finished yet'));
                top.append(badge, name);
                item.append(top, element('p', 'miner-anomaly-text', anomaly.text), anomalyStats(element('dl', 'miner-anomaly-stats'), [id], record));
                if (newForEngine(record)) item.append(element('p', 'miner-anomaly-new', 'Not finished for this build yet: full parts.'));
                // "Go again" (finished, not saved) is dimmed and only lights up on hover, see .is-again in the CSS
                const isAgain = !isIn && !isSaved && record !== null;
                const button = element('button', 'btn btn-compact btn-game ' + (isIn ? 'btn-secondary' : 'btn-primary') + (isAgain ? ' is-again' : ''),
                    isIn ? 'You\'re in it' : isSaved ? 'Carry on' : isAgain ? 'Go again' : 'Go in');
                button.type = 'button';
                button.dataset.anomalyStart = id;
                button.disabled = !isOpen || saveState.anomaly !== null;
                item.append(button);
                return item;
            }));
            box.append(list);
            return box;
        }));
    }

    // The saved Anomalies (saveState.saved, see anomalySave()): each with a bar of how far it had got towards its goal
    // when it was saved, and buttons to carry on with it or throw it away
    function renderSaved() {
        const saved = Object.entries(saveState.saved ?? {});
        savedBox.hidden = saved.length === 0;
        savedCount.textContent = saved.length + ' / ' + CONFIG.anomalySavedMax;
        savedCount.classList.toggle('is-lit', saved.length >= CONFIG.anomalySavedMax);
        savedList.replaceChildren(...saved.map(([key, anomaly]) => {
            const stat = anomalyStat(anomaly.mods);
            const have = anomaly.state[stat];
            const item = element('li', 'card miner-anomaly-saved');
            const main = element('div', 'miner-anomaly-saved-main');
            const bar = element('span', 'miner-engine-part-bar');
            bar.style.setProperty('--progress', Math.round(Math.min(1, have / anomaly.goal) * 100) + '%');
            main.append(element('p', 'miner-anomaly-name', anomalyName(key) + (anomalyHasLevels(anomaly.mods) ? ', level ' + (anomaly.level ?? 1) : '')), bar,
                element('p', 'miner-anomaly-state', 'Saved ' + formatClock(anomaly.state.tick - anomaly.started) + ' in, with '
                    + format(have) + ' of ' + format(anomaly.goal) + ' ' + GOAL_STAT_TEXT[stat]));
            const resume = element('button', 'btn btn-compact btn-game btn-primary', 'Carry on');
            resume.type = 'button';
            resume.dataset.anomalyStart = key;
            resume.disabled = saveState.anomaly !== null;
            const drop = element('button', 'btn btn-compact btn-game btn-secondary', 'Throw away');
            drop.type = 'button';
            drop.dataset.anomalyDrop = key;
            const buttons = element('div', 'miner-anomaly-saved-buttons');
            buttons.append(resume, drop);
            item.append(iconBox('miner-anomaly-badge', ANOMALIES[anomaly.mods[0]].icon), main, buttons);
            return item;
        }));
    }
    savedList.addEventListener('click', (event) => {
        const drop = event.target.closest('[data-anomaly-drop]');
        if (drop) {
            anomalyAsked = 'drop:' + drop.dataset.anomalyDrop;
            anomalyDialogTitle.textContent = 'Throw away ' + anomalyName(drop.dataset.anomalyDrop) + '?';
            anomalyDialogText.textContent = 'The saved run is lost for good: next time you go in, it starts over.';
            anomalyDialogConfirm.textContent = 'Throw away';
            anomalyDialog.showModal();
            return;
        }
        askStart(event.target.closest('[data-anomaly-start]'));
    });

    // Asks before going into an Anomaly or stack (its key in the button's data-anomaly-start), or carrying on with it
    // when it's saved
    function askStart(button) {
        if (!button || button.disabled) return;
        const key = button.dataset.anomalyStart;
        const mods = anomalyMods(key);
        if (!mods) return;
        const saved = saveState.saved?.[key];
        if (saved) {
            anomalyAsked = 'resume:' + key;
            anomalyDialogTitle.textContent = 'Carry on with ' + anomalyName(key) + '?';
            anomalyDialogText.textContent = 'You saved it ' + formatClock(saved.state.tick - saved.started) + ' in. It has mined as if you were away since,'
                + ' and its clock has kept going: it\'s at ' + formatClock(state.tick - saved.started) + ' now. Your own game waits and mines as if you were away until you\'re back.';
            anomalyDialogConfirm.textContent = 'Carry on';
            anomalyDialog.showModal();
            return;
        }
        const tiers = mods.map((id) => ANOMALY_TIERS[ANOMALIES[id].tier]);
        anomalyAsked = key;
        anomalyAskedLevel = levelFor(mods);
        anomalyDialogTitle.textContent = 'Go into ' + anomalyName(key) + (anomalyHasLevels(mods) ? ' at level ' + anomalyAskedLevel : '') + '?';
        anomalyDialogText.textContent = mods.map((id) => ANOMALIES[id].text).join(' ') + ' To finish it, ' + goalText(mods, anomalyAskedLevel) + '. '
            + (tiers[0].fresh ? 'You start from nothing: no skills, no Strange Matter and no upgrades'
                : 'You start with your skills and Strange Matter, but no Dark Matter or Antimatter'
                    + (tiers.some((tier) => tier.noAuto) ? ', and Autopilot and Auto Crunch are off' : ''))
            + '. Your own game waits and mines as if you were away until you\'re back, and you can leave whenever you like.';
        anomalyDialogConfirm.textContent = 'Go in';
        anomalyDialog.showModal();
    }
    anomalyTierList.addEventListener('click', (event) => askStart(event.target.closest('[data-anomaly-start]')));
    weeklyStart.addEventListener('click', () => askStart(weeklyStart));
    stackStart.addEventListener('click', () => askStart(stackStart));
    stackPicks.addEventListener('click', (event) => {
        const button = event.target.closest('[data-stack-pick]');
        if (!button || button.disabled) return;
        const id = button.dataset.stackPick;
        stackPicked = stackPicked.includes(id) ? stackPicked.filter((other) => other !== id) : [...stackPicked, id];
        renderStack();
    });
    root.querySelector('[data-miner-anomaly-leave]').addEventListener('click', () => {
        if (!saveState?.anomaly) return;
        anomalyAsked = 'leave';
        anomalyDialogTitle.textContent = 'Leave ' + anomalyName(anomalyKey(saveState.anomaly.mods)) + '?';
        anomalyDialogText.textContent = 'You\'ll go back to your own game, and this run is lost: next time you go in, it starts over.'
            + (anomalySaveButton.disabled ? '' : ' To carry on with it later, use Save and leave instead.');
        anomalyDialogConfirm.textContent = 'Leave';
        anomalyDialog.showModal();
    });
    anomalySaveButton.addEventListener('click', () => {
        if (!saveState?.anomaly || anomalySaveButton.disabled || !act({ type: 'anomalySave' })) return;
        renderAll();
        saveSoon();
    });
    root.querySelector('[data-miner-anomaly-cancel]').addEventListener('click', () => anomalyDialog.close());
    anomalyDialogConfirm.addEventListener('click', () => {
        anomalyDialog.close();
        if (anomalyAsked === 'leave') {
            if (!act({ type: 'anomalyQuit' })) return;
        } else if (anomalyAsked.startsWith('drop:')) {
            if (!act({ type: 'anomalyDrop', key: anomalyAsked.slice(5) })) return;
        } else {
            const isResume = anomalyAsked.startsWith('resume:');
            const key = isResume ? anomalyAsked.slice(7) : anomalyAsked;
            const mods = anomalyMods(key);
            if (!act(isResume ? { type: 'anomalyResume', key } : { type: 'anomalyStart', mods, level: anomalyAskedLevel })) return;
            sound('rip');
            shake('is-ripping');
            toast(ANOMALIES[mods[0]].icon, (isResume ? 'Back in ' : 'Welcome to ') + anomalyName(key) + '. ' + mods.map((id) => ANOMALIES[id].text).join(' '), 'is-comet', 7000);
            if (root.dataset.view !== 'ore') {
                history.pushState(null, '', menu.querySelector('[data-miner-view-link="ore"]').href);
                showView('ore');
            }
        }
        renderAll();
        saveSoon();
    });

    // ----- Hot keys: each one presses the button it stands for, so they do exactly what a click would.
    // Space mines (a held-down key only counts once), C catches the comet (once the Comet Hot Key upgrade is bought, it's
    // lost on a Warp Jump like the other upgrades). With the Hot Key Panel upgrade (lost the same way, and needed before
    // the Comet Hot Key shows up), 1-9 and 0 buy the buildings in the order they're
    // listed (the last ten, with Long-Range Hot Keys switched on: see keyOffset()), U buys the
    // cheapest upgrade you can afford and B the affordable building with the most ore/s for its price (at the ×1/×10/×100
    // picked). K flips the Long-Range switch, A switches between ×1, ×10
    // and ×100, W opens the Warp Jump box, X the Big Crunch box, R the Big Rip box (Y or the same key again says yes in
    // them, N not yet) and M turns the sound on or off. They're left alone while typing, with Ctrl/Alt/Cmd held (the browser's own
    // shortcuts) and while a box is open. The buying keys (1-9, 0, B and U) can be held down to keep buying; the others
    // only count once per press, so holding M doesn't flick the sound on and off.

    // In the Warp Jump, Big Crunch and Big Rip boxes, Y (or the key that opened the box, pressed again) says yes and N
    // not yet. A held-down key doesn't count, so holding W can't open the box and jump straight away.
    for (const [dialog, openKey, name] of [[warpDialog, 'w', 'warp'], [crunchDialog, 'x', 'crunch'], [ripDialog, 'r', 'rip']]) {
        dialog.addEventListener('keydown', (event) => {
            if (event.repeat || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
            const key = event.key.toLowerCase();
            const button = key === 'y' || key === openKey ? 'confirm' : key === 'n' ? 'cancel' : null;
            if (!button) return;
            event.preventDefault();
            root.querySelector('[data-miner-' + name + '-' + button + ']').click();
        });
    }

    const REPEAT_KEYS = ['b', 'u'];
    const HOT_KEYS = {
        c: () => {
            if (has(state, 'cometKey') && !cometButton.hidden) cometButton.click();
        },
        u: () => {
            // Picked by cost from the buttons in the store, so it doesn't depend on the order they're listed in or on
            // an upgrade that's only just shown up and isn't drawn yet
            if (!has(state, 'quickKeys')) return;
            catchUp();
            let cheapest = null;
            for (const button of upgradeList.querySelectorAll('[data-upgrade]')) {
                const cost = upgradeCost(state, button.dataset.upgrade);
                if (canAfford(state, cost) && (!cheapest || cost < upgradeCost(state, cheapest.dataset.upgrade))) cheapest = button;
            }
            cheapest?.click();
        },
        b: () => {
            // The affordable building (at the amount picked) that adds the most ore per second for each ore it costs
            if (!has(state, 'quickKeys')) return;
            catchUp();
            const best = bestBuilding(buyAmount);
            if (best) buildingList.querySelector('[data-building="' + best.id + '"]')?.click();
        },
        a: () => {
            if (amounts.hidden) return;
            const options = [...amounts.querySelectorAll('[data-amount]')].filter((button) => !button.hidden);
            const now = options.findIndex((button) => parseAmount(button.dataset.amount) === buyAmount);
            options[(now + 1) % options.length].click();
        },
        k: () => {
            if (!keySwitch.hidden) keySwitch.click();
        },
        w: () => warpButton.click(), // does nothing while it's disabled
        x: () => crunchButton.click(), // same
        r: () => ripButton.click(), // same
        m: () => soundButton.click(),
    };

    document.addEventListener('keydown', (event) => {
        // defaultPrevented: a box's Y/N/W key (above) that's already been used. The box is closed by the time the key
        // gets here, so without it the W that said yes to a Warp Jump opened the box again at once, and every press
        // was a whole jump: with a key-repeating macro, 30 jumps a second froze the page (crash reports #31 and #32)
        if (!isPlaying || event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey || document.querySelector('dialog[open]')) return;
        const target = event.target;
        if (target.closest?.('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return;

        if (event.key === ' ') {
            // Space presses whatever has focus, as usual - except the menu's links, which Space does nothing to (and
            // which keep the focus after being clicked)
            if (target.closest?.('button, a:not([data-miner-view-link]), summary')) return;
            event.preventDefault(); // instead of scrolling the page
            if (!event.repeat && !asteroid.disabled) mine(event, true); // not asteroid.click(), which a script would do too
            return;
        }
        const keyIndex = BUILDING_KEYS.indexOf(event.key);
        if (keyIndex >= 0) {
            // Held down, these keep buying (as fast as the keyboard repeats), like B and U below
            if (!has(state, 'quickKeys')) return;
            const buttons = buildingList.querySelectorAll('[data-building]');
            buttons[keyOffset(buttons.length) + keyIndex]?.click();
            return;
        }
        const key = event.key.toLowerCase();
        if (event.repeat && !REPEAT_KEYS.includes(key)) return;
        const hotKey = HOT_KEYS[key];
        if (hotKey && !event.shiftKey) hotKey();
    });

    // ----- The views: the menu's links show their view here instead of loading the page again (Ctrl/middle click still
    // open it in a new tab, which takes the game over from this one). The address changes with it, so Back and
    // Forward go between the views and a refresh stays on the same one.

    function viewFromAddress() {
        const view = new URLSearchParams(location.search).get('view');
        return view && views[view] ? view : 'ore';
    }

    function showView(view) {
        root.dataset.view = view;
        note('View: ' + view);
        for (const [name, node] of Object.entries(views)) node.hidden = name !== view;
        for (const link of menu.querySelectorAll('[data-miner-view-link]')) {
            if (link.dataset.minerViewLink === view) link.setAttribute('aria-current', 'page');
            else link.removeAttribute('aria-current');
        }
        if (scrollY > 0) scrollTo({ top: 0 }); // the Ore view fits the screen from the top
        forgetFieldBox(); // a hidden picture has no box
        placeSkillInfo(); // the screen may have changed size while the tree was out of sight
        if (view === 'starbound' && isPlaying) {
            renderEngine();
            saveSoon(); // for the top contributors and the latest parts given, which only come while it's open
        }
        if (view === 'shop' && isPlaying) renderShop();
        if (view === 'skins' && isPlaying) renderSkins();
        if (view === 'milkyWay' && isPlaying) renderMilkyWay();
        if (view === 'milkyWay') { // the scene had no size while hidden: frame the camera for it now
            mwMeasure();
            mwKick();
        }
    }

    menu.addEventListener('click', (event) => {
        const link = event.target.closest('[data-miner-view-link]');
        if (!link || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        if (link.dataset.minerViewLink === root.dataset.view) return;
        history.pushState(null, '', link.href);
        showView(link.dataset.minerViewLink);
    });
    addEventListener('popstate', () => showView(viewFromAddress()));

    // ----- The popups: stats, achievements and how to play. Closed with ×, Escape or a click outside them.

    for (const button of root.querySelectorAll('[data-miner-open]')) {
        button.addEventListener('click', () => {
            const popup = root.querySelector('[data-miner-popup="' + button.dataset.minerOpen + '"]');
            if (popup === statsPopup && state) renderStats();
            popup.showModal();
        });
    }
    for (const popup of root.querySelectorAll('[data-miner-popup]')) {
        popup.addEventListener('click', (event) => {
            if (event.target === popup || event.target.closest('[data-miner-close]')) popup.close();
        });
    }

    // ----- Playing somewhere else

    otherTabDialog.addEventListener('cancel', (event) => event.preventDefault());
    root.querySelector('[data-miner-reload]').addEventListener('click', () => location.reload());

    // ----- The trail: the last TRAIL_MAX things that happened, as [Unix ms, text], for a crash report: saves and how
    // they went, errors, slow frames, freezes, the page being hidden or shown, views, the auto switches and the bigger
    // actions (Warp Jumps, upgrades bought with Dark Matter...). The same text twice in a row is one line that counts.
    // Never what's typed, and nothing goes anywhere unless the player agrees to send a crash report.

    const TRAIL_MAX = 100;
    const NOTE_MAX = 500; // characters in one line
    const trail = [];
    let lastNote = '';
    let lastNoteCount = 0;

    function note(text) {
        text = String(text).slice(0, NOTE_MAX);
        const last = trail[trail.length - 1];
        if (last && text === lastNote) {
            lastNoteCount++;
            last[0] = Date.now();
            last[1] = text + ' (' + lastNoteCount + ' times)';
            return;
        }
        lastNote = text;
        lastNoteCount = 1;
        trail.push([Date.now(), text]);
        if (trail.length > TRAIL_MAX) trail.shift();
    }

    // "spaceOreMiner.js" from "https://.../assets/js/spaceOreMiner.js?v=123"
    const fileName = (url) => String(url ?? '').split('?')[0].split('/').pop() || '?';

    // Where an error came from: the first few lines of its stack, with the addresses cut down to the file
    function stackText(error) {
        const lines = String(error?.stack ?? '').split('\n').slice(1, 5)
            .map((line) => line.trim().replace(/https?:\/\/[^\s)]+\//g, '').replace(/\?v=\d+/g, ''));
        return lines.length > 0 ? ' < ' + lines.join(' < ') : '';
    }

    addEventListener('error', (event) => {
        note('Error: ' + event.message + ' (' + fileName(event.filename) + ':' + event.lineno + ':' + event.colno + ')' + stackText(event.error));
    });
    addEventListener('unhandledrejection', (event) => {
        note('Error in a promise: ' + (event.reason?.message ?? String(event.reason)) + stackText(event.reason));
    });

    // Slow frames: the browser tells (long-animation-frame, or in older ones only longtask) when a frame took long,
    // and with long-animation-frame which scripts it ran and for how long (invoker is what started them, like
    // "TimerHandler:setInterval" or "FrameRequestCallback", and sourceCharPosition where in the file the function is).
    // The ones over SLOW_FRAME_MS are put together and go in the trail once a second, with the worst one's details.
    const SLOW_FRAME_MS = 200;
    let slowFrames = null; // since the last beat: {count, worst (ms), text}

    function watchSlowFrames() {
        const types = window.PerformanceObserver?.supportedEntryTypes ?? [];
        const type = types.includes('long-animation-frame') ? 'long-animation-frame' : types.includes('longtask') ? 'longtask' : null;
        if (type === null) return; // a browser that doesn't say: no slow frames in the trail
        new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) {
                if (entry.duration < SLOW_FRAME_MS) continue;
                slowFrames ??= { count: 0, worst: 0, text: '' };
                slowFrames.count++;
                if (entry.duration > slowFrames.worst) {
                    slowFrames.worst = entry.duration;
                    slowFrames.text = slowFrameText(entry);
                }
            }
        }).observe({ type, buffered: true });
    }

    function slowFrameText(entry) {
        if (!entry.scripts) return ''; // a longtask, which doesn't say
        const parts = [...entry.scripts].sort((a, b) => b.duration - a.duration).slice(0, 3).map((script) => (script.invoker || script.invokerType)
            + (script.sourceFunctionName ? ' in ' + script.sourceFunctionName : '')
            + (script.sourceURL ? ' (' + fileName(script.sourceURL) + ' at ' + script.sourceCharPosition + ')' : '')
            + ' ' + Math.round(script.duration) + ' ms');
        if (entry.styleAndLayoutStart > 0) parts.push('drawing ' + Math.round(entry.startTime + entry.duration - entry.styleAndLayoutStart) + ' ms');
        return parts.join('; ');
    }

    function noteSlowFrames() {
        if (!slowFrames) return;
        note((slowFrames.count === 1 ? 'A slow frame' : slowFrames.count + ' slow frames') + ', the worst ' + Math.round(slowFrames.worst) + ' ms'
            + (slowFrames.text ? ': ' + slowFrames.text : ''));
        slowFrames = null;
    }

    // ----- The watchdog (spaceOreMinerWatchdog.js, a worker, so it keeps running when this page freezes): step()
    // tells it what the page is doing right now (null: nothing, it's waiting), and beat() that the page is fine, every
    // second, with the crash report it would save if the page froze before the next beat. The game's timers and its
    // save each name their steps; clicks and key presses are named by the listeners below, which come first and last.

    let watchdog = null;
    let stepName = null;
    try {
        watchdog = new Worker(root.dataset.watchdog);
        watchdog.addEventListener('message', (event) => {
            if (event.data.type === 'recovered') note('The page answered again after freezing for ' + (event.data.ms / 1000).toFixed(1) + ' s');
        });
    } catch {
        // no workers: freezes aren't noticed while they happen, but a page that's closed by one still is (isCrash())
    }

    // How long each step takes, since the last sample (see beat()): name => {count, total, max} in ms. The watchdog
    // also keeps the last few steps itself, with their times (at is this page's performance.now(), for that).
    let stepStartedAt = performance.now();
    let stepTimes = new Map();

    // Times the browser's own work on a frame (styles, layout, painting on this thread), which crash report #36 couldn't
    // see: 35 fps with hardly any time in the game's own steps. frame() starts the 'drawing' step and posts a message
    // here, and a message can't be handled until the frame is drawn, so that's when it ends. Anything that gets a turn
    // first ends it early (it's then a different step), so it's a little under the real time, never over. In a sample,
    // a lot of drawing means this thread is what's slow, and low fps with little drawing means the graphics card or
    // the browser holding the page back.
    const drawingDone = new MessageChannel();
    drawingDone.port1.onmessage = () => {
        if (stepName === 'drawing') step(null);
    };

    // Returns the step it was doing before, for the ones that go on with it afterwards
    function step(name) {
        const was = stepName;
        if (name !== stepName) {
            const now = performance.now();
            if (stepName !== null) {
                const time = stepTimes.get(stepName) ?? { count: 0, total: 0, max: 0 };
                time.count++;
                time.total += now - stepStartedAt;
                time.max = Math.max(time.max, now - stepStartedAt);
                stepTimes.set(stepName, time);
            }
            stepName = name;
            stepStartedAt = now;
            watchdog?.postMessage({ type: 'step', name, at: now });
        }
        return was;
    }

    // What a click or key press was on, like "button[data-building=drone]". Not which key while typing in a box.
    function describeEvent(event) {
        const target = event.target instanceof Element ? event.target : null;
        if (event.type === 'keydown') return target?.closest('input, textarea, [contenteditable]') ? 'typing' : event.key;
        const node = target?.closest('button, a, summary, dialog') ?? target;
        if (!node) return '?';
        const [data] = Object.entries(node.dataset);
        return node.tagName.toLowerCase() + (data ? '[data-' + data[0].replace(/[A-Z]/g, (letter) => '-' + letter.toLowerCase())
            + (data[1] ? '=' + data[1] : '') + ']' : '');
    }

    for (const type of ['click', 'keydown', 'pointerdown', 'pointerup']) {
        addEventListener(type, (event) => step(type + ': ' + describeEvent(event)), { capture: true });
        addEventListener(type, () => step(null));
    }

    const BEAT_MS = 1000;
    const STALL_MS = 3000; // a beat this late while the page is shown: it froze for a moment
    const LOW_FPS = 20; // frames a second, under which the trail says the frame rate dropped (and back over 1.5 times it)
    const SAMPLE_MS = 30000;
    const SAMPLES_MAX = 20; // the last 10 minutes
    const SAMPLE_STEPS = 5; // the slowest steps in each sample
    // Every SAMPLE_MS: {at (Unix ms), memory (MB used by scripts, null where the browser doesn't say), elements (on the
    // page), animations (running on it), fps and lowestFps (frames a second: on average, and in its slowest second, while
    // the page was shown and playing; null when it wasn't), drawing (ms in all the browser spent drawing, see
    // drawingDone), slowest (the SAMPLE_STEPS steps that took longest at once: [name, longest ms, ms in all, times])}
    const samples = [];
    let lastBeatAt = Date.now();
    let wasVisible = !document.hidden;
    let lastSampleAt = 0;
    let framesSinceBeat = 0; // counted by frame()
    let sampleFrames = 0;
    let sampleSeconds = 0;
    let lowestFps = null;
    let isFpsLow = false;
    let gpu; // the graphics card's name (graphicsCard()), looked up on the first beat so it doesn't slow the start

    // The graphics card, as WebGL tells it, or null. Some browsers (like Brave) can give a general or made-up one.
    function graphicsCard() {
        try {
            const gl = document.createElement('canvas').getContext('webgl');
            if (!gl) return null;
            const info = gl.getExtension('WEBGL_debug_renderer_info');
            const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)).slice(0, 200);
            gl.getExtension('WEBGL_lose_context')?.loseContext();
            return name;
        } catch {
            return null;
        }
    }

    // Effects: Auto (effects.js) turning the effects down because the frame rate stayed very low
    document.addEventListener('effects:lowered', (event) => {
        note('The frame rate stayed very low (' + event.detail.fps + ' fps), so Effects: Auto turned the effects down');
    });

    function beat() {
        step('beat');
        const now = Date.now();
        const isVisible = !document.hidden;
        if (isVisible && wasVisible && now - lastBeatAt > STALL_MS) note('The page froze for about ' + ((now - lastBeatAt - BEAT_MS) / 1000).toFixed(1) + ' s');
        if (isVisible && wasVisible && isPlaying && now > lastBeatAt) {
            const fps = framesSinceBeat / ((now - lastBeatAt) / 1000);
            sampleFrames += framesSinceBeat;
            sampleSeconds += (now - lastBeatAt) / 1000;
            lowestFps = Math.min(lowestFps ?? Infinity, Math.round(fps));
            if (!isFpsLow && fps < LOW_FPS) {
                isFpsLow = true;
                note('The frame rate dropped to ' + Math.round(fps) + ' fps');
            } else if (isFpsLow && fps >= LOW_FPS * 1.5) {
                isFpsLow = false;
                note('The frame rate is back up to ' + Math.round(fps) + ' fps');
            }
        }
        framesSinceBeat = 0;
        lastBeatAt = now;
        wasVisible = isVisible;
        if (gpu === undefined) gpu = graphicsCard();
        noteSlowFrames();
        if (now - lastSampleAt >= SAMPLE_MS) {
            lastSampleAt = now;
            samples.push({
                at: now,
                memory: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576 * 10) / 10 : null,
                elements: document.getElementsByTagName('*').length,
                animations: document.getAnimations?.().length ?? null,
                fps: sampleSeconds > 0 ? Math.round(sampleFrames / sampleSeconds) : null,
                lowestFps,
                drawing: Math.round(stepTimes.get('drawing')?.total ?? 0),
                slowest: [...stepTimes].sort(([, a], [, b]) => b.max - a.max).slice(0, SAMPLE_STEPS)
                    .map(([name, time]) => [name, Math.round(time.max * 10) / 10, Math.round(time.total), time.count]),
            });
            if (samples.length > SAMPLES_MAX) samples.shift();
            stepTimes = new Map();
            sampleFrames = 0;
            sampleSeconds = 0;
            lowestFps = null;
        }
        const report = crashReport();
        writeRun(report);
        watchdog?.postMessage({ type: 'beat', visible: isVisible, report });
        step(null);
    }

    // What a crash report about this page would say right now: {kind, page (tab, opened and lastSeen in Unix ms,
    // visible, closed, view, screen, cores, deviceMemory (GB, rounded by the browser), gpu (graphicsCard()), switches
    // (what's switched on)}, pending (actions not saved yet), trail, samples, state (the save as the page has it)}. The
    // watchdog adds hang.
    function crashReport() {
        const switches = [
            [isAutoBuying && state && canAutoBuy(state), 'Auto Buy'],
            [isAutoWarping && state && skillEffects(state).autoWarp, 'Autopilot'],
            [isAutoCrunching && state && skillEffects(state).autoCrunch, 'Auto Crunch'],
            [state && hasAnti(state, 'cometCatcher'), 'Comet Catcher'],
            [lateKeys && state && hasDark(state, 'lateKeys'), 'Late-game keys'],
            [isSoundOn, 'Sound'],
            [reduceMotion.matches, 'Reduced motion'],
            [hbHubEffects.chosen !== 'auto', 'Effects: ' + hbHubEffects.chosen],
            [hbHubEffects.chosen === 'auto' && hbHubEffects.level === 'performance', 'Effects: auto, turned down for a low frame rate'],
        ];
        return {
            kind: 'closed',
            page: {
                tab: TAB,
                opened: openedAt,
                lastSeen: Date.now(),
                visible: !document.hidden,
                closed: isClosed,
                view: root.dataset.view,
                screen: innerWidth + '×' + innerHeight + ' at ' + devicePixelRatio + 'x',
                cores: navigator.hardwareConcurrency ?? null,
                deviceMemory: navigator.deviceMemory ?? null,
                gpu: gpu ?? null,
                switches: switches.filter(([isOn]) => isOn).map(([, name]) => name),
            },
            pending: inflight.length + pending.length,
            trail: trail.slice(),
            samples: samples.slice(),
            state: saveState,
        };
    }

    // ----- Crash recovery. What hasn't been saved yet is kept in this browser's local storage, under RUN_KEY + this
    // page's tab id, as {report (crashReport()), actions (the last save's while it's on its way, then what's been done
    // since)}: written every second (beat()), when a save is sent or answered, and when the page is hidden or closed,
    // and taken away once the page is closed with nothing left to save. A page that crashes, freezes until the browser
    // closes it, or is closed before its last save got there leaves it behind, and the next page of the game sends those
    // actions with its first save (recovered, see hbHubMinerSync()), or its first few when there are more than one save
    // takes (see save()). Only the ones newer than the save count there, so the ones that did get there aren't counted
    // twice. Then they're taken away, except from a page that crashed
    // (isCrash()), which stays (without its actions) until the player has answered about its crash report.

    const RUN_KEY = IS_GUEST ? 'hbHubGuestMinerRun:' : 'hbHubMinerRun:'; // a guest's never end up in an account's game
    const CRASH_STALE_MS = 10000; // a page on screen says something every second: after this long without, it's gone
    const openedAt = Date.now();
    let inflight = []; // the last save's actions while it's on its way
    let isClosed = false; // the page was closed (or the game opened somewhere else): it ended properly
    const leftovers = readRuns(); // what other pages of the game left behind: [{key, report, actions}]
    let recovered = leftovers.flatMap((run) => run.actions).sort((a, b) => a.at - b.at); // what's still to send
    const recoveredTotal = recovered.length;
    let recoveredCount = 0; // how many counted in the parts sent so far, when there are too many for one save

    function readRuns() {
        const runs = [];
        try {
            const keys = [];
            for (let i = 0; i < localStorage.length; i++) keys.push(localStorage.key(i));
            for (const key of keys) {
                if (!key?.startsWith(RUN_KEY) || key === RUN_KEY + TAB) continue;
                let run = null;
                try {
                    run = JSON.parse(localStorage.getItem(key));
                } catch {
                    // broken: taken away like the others
                }
                runs.push({
                    key,
                    report: run?.report?.page ? run.report : null,
                    actions: Array.isArray(run?.actions) ? run.actions.filter((action) => action && Number.isFinite(action.at)) : [],
                });
            }
        } catch {
            // no storage: nothing to recover
        }
        return runs;
    }

    // A page that went away while it was on screen, without closing properly
    function isCrash(run) {
        const page = run.report?.page;
        return Boolean(page) && !page.closed && page.visible && Date.now() - page.lastSeen > CRASH_STALE_MS;
    }

    // report: crashReport(), when it's already been made
    function writeRun(report = crashReport()) {
        try {
            const actions = inflight.concat(pending);
            if (isClosed && actions.length === 0) localStorage.removeItem(RUN_KEY + TAB);
            else localStorage.setItem(RUN_KEY + TAB, JSON.stringify({ report, actions }));
        } catch {
            // no storage, or it's full: nothing to recover from
        }
    }

    // After the first save, with how many of the recovered actions counted
    function finishRecovery(count) {
        if (recoveredTotal > 0) note('Recovered ' + count + ' of ' + recoveredTotal + ' actions from before');
        if (count > 0) {
            toast('orePile', 'The game didn\'t close properly last time, but what you did just before has been saved now.', 'is-welcome', 9000);
        }
        recovered = [];
        for (const run of leftovers) {
            try {
                if (!crashesAnswered && crashRuns.includes(run)) localStorage.setItem(run.key, JSON.stringify({ report: run.report, actions: [] }));
                else localStorage.removeItem(run.key);
            } catch {
                // no storage
            }
        }
    }

    // ----- Crash reports. When the page opens, it looks for crashes: the freezes the watchdog saved in IndexedDB, and
    // the pages that crashed (isCrash()). If there are any, it asks whether it may send a crash report, with the
    // newest one in the words and all that would be sent under "What's in it". If the player says yes, it goes to
    // /games/ore-mining-inc/crash as one report: the newest crash, with up to CRASH_EARLIER_MAX older ones in it under
    // earlier (sentReport()), so one yes is one report, not one per freeze (a page that struggles can freeze several
    // times before it's closed). Either way they're deleted. Closing the popup without answering keeps them, to ask
    // again next time.
    // Whatever the answer, the browser's cache of the site is then thrown away (crash.php answers with Clear-Site-Data:
    // "cache"), in case the crash came from old files it kept, and after a yes or no the page reloads on fresh ones,
    // once the save has loaded (started), so what was recovered has got there first. Not after closing the popup: the
    // next page would just ask again. Nor when the report couldn't be sent: its toast would go with the reload. A sent
    // one's thanks is shown by the next page (the "minerCrashSent" toast crash.php leaves).

    const CRASH_EARLIER_MAX = 4;
    const crashDialog = root.querySelector('[data-miner-crash-dialog]');
    const crashDialogText = root.querySelector('[data-miner-crash-text]');
    const crashDialogJson = root.querySelector('[data-miner-crash-json]');
    const crashRuns = leftovers.filter(isCrash);
    let crashes = []; // what's asked about, newest first
    let hangIds = []; // their records in IndexedDB
    let crashesAnswered = false;

    function crashDatabase() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open('hbHubMiner', 1);
            request.onupgradeneeded = () => request.result.createObjectStore('crashes', { keyPath: 'id' });
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    // The freezes the watchdog saved (its records, see spaceOreMinerWatchdog.js), or none without IndexedDB
    async function readHangs() {
        try {
            const db = await crashDatabase();
            return await new Promise((resolve, reject) => {
                const request = db.transaction('crashes').objectStore('crashes').getAll();
                request.onsuccess = () => resolve(request.result.filter((record) => record?.page && record.hang));
                request.onerror = () => reject(request.error);
            });
        } catch {
            return [];
        }
    }

    // Settles once they're gone (or that failed), so a reload doesn't cut it short
    async function deleteHangs(ids) {
        if (ids.length === 0) return;
        try {
            const transaction = (await crashDatabase()).transaction('crashes', 'readwrite');
            const done = new Promise((resolve) => {
                transaction.oncomplete = resolve;
                transaction.onerror = resolve;
                transaction.onabort = resolve;
            });
            const store = transaction.objectStore('crashes');
            for (const id of ids) store.delete(id);
            await done;
        } catch {
            // they're asked about again next time
        }
    }

    // "1.2 seconds", "40 seconds", "3 minutes"
    const secondsText = (ms) => (ms < 10000 ? (ms / 1000).toFixed(1) + ' seconds' : ms < 60000 ? Math.round(ms / 1000) + ' seconds' : formatDuration(ms));

    function crashText(report) {
        const when = new Date(report.hang?.at ?? report.page.lastSeen)
            .toLocaleString('en-GB', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
        if (report.kind === 'hang') {
            return 'On ' + when + ', Ore Mining Inc. froze and stopped answering' + (report.hang.recovered
                ? ' for ' + secondsText(report.hang.lasted) + ' before it came back.'
                : '. It was still frozen ' + secondsText(report.hang.lasted) + ' later, so the browser most likely closed it.');
        }
        return 'On ' + when + ', Ore Mining Inc. stopped while you were playing, without closing properly. That happens when the '
            + 'browser closes a page that froze or ran out of memory, or when the computer turns off.';
    }

    // The report as it's sent: the newest crash (without the watchdog's id for it), and the older ones as earlier, newest
    // first, each with only its kind, page and hang (the save, trail and samples are much the same as the newest's)
    function sentReport() {
        const { id, ...newest } = crashes[0];
        const earlier = crashes.slice(1, 1 + CRASH_EARLIER_MAX).map(({ kind, page, hang }) => ({ kind, page, ...(hang ? { hang } : {}) }));
        return earlier.length > 0 ? { ...newest, earlier } : newest;
    }

    async function askAboutCrashes() {
        const hangs = await readHangs();
        const hungTabs = new Set(hangs.map((hang) => hang.page.tab));
        crashes = [...hangs, ...crashRuns.map((run) => run.report).filter((report) => !hungTabs.has(report.page.tab))]
            .sort((a, b) => b.page.lastSeen - a.page.lastSeen);
        hangIds = hangs.map((hang) => hang.id);
        if (crashes.length === 0) return;
        note('Found ' + crashes.length + ' crash' + (crashes.length === 1 ? '' : 'es') + ' from before');
        if (IS_GUEST) {
            answerCrashes(false); // a guest can't send crash reports (the page has no popup for it): just cleared
            return;
        }
        const more = crashes.length - 1;
        crashDialogText.textContent = crashText(crashes[0]) + (more > 0 ? ' It happened ' + more + ' more ' + (more === 1 ? 'time' : 'times') + ' before that too.' : '');
        crashDialogJson.textContent = JSON.stringify(sentReport(), null, 2);
        crashDialog.showModal();
    }

    const CRASH_URL = '/games/ore-mining-inc/crash';

    // Only has the browser throw away its cache of the site (see above); true when the server answered
    async function clearCache() {
        try {
            const response = await fetch(CRASH_URL, {
                method: 'POST', headers: { Accept: 'application/json' }, body: new URLSearchParams({ action: 'clearCache' }),
            });
            return response.ok;
        } catch {
            return false;
        }
    }

    async function answerCrashes(isSending) {
        if (crashesAnswered) return; // answered already (a second click before the popup closed)
        crashesAnswered = true; // before close(), so its close event doesn't count it as closed without an answer
        crashDialog?.close();
        for (const run of crashRuns) {
            try {
                localStorage.removeItem(run.key);
            } catch {
                // no storage
            }
        }
        const hangsDeleted = deleteHangs(hangIds);
        if (IS_GUEST) return; // no popup and no crash.php for them: nothing more to do

        if (isSending) {
            let isSent = false;
            try {
                const response = await fetch(CRASH_URL, {
                    method: 'POST',
                    headers: { Accept: 'application/json' },
                    body: new URLSearchParams({ action: 'report', kind: crashes[0].kind, report: JSON.stringify(sentReport()) }),
                });
                isSent = response.ok;
            } catch {
                // not sent
            }
            if (!isSent) {
                toast('', 'Couldn\'t send the crash report, sorry.', '', 6000);
                return;
            }
        } else if (!(await clearCache())) {
            return; // the cache is as it was, so a reload wouldn't bring fresh files
        }

        note('Cache cleared after the crash report, reloading');
        await Promise.all([hangsDeleted, started]);
        location.reload();
    }

    root.querySelector('[data-miner-crash-send]')?.addEventListener('click', () => answerCrashes(true));
    root.querySelector('[data-miner-crash-skip]')?.addEventListener('click', () => answerCrashes(false));
    // Closed without an answer (Esc): the reports stay to ask about next time, but the cache goes now all the same
    crashDialog?.addEventListener('close', () => {
        if (crashesAnswered) return;
        note('Crash report popup closed without an answer');
        clearCache();
    });

    note('Opened on the ' + root.dataset.view + ' view');
    watchSlowFrames();
    every(BEAT_MS, beat);
    askAboutCrashes();
    save({ claim: true });
})();
