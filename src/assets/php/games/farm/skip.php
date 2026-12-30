<?php
// Moving a player forward in Growth out of hand without them having to play their way there: "Move them forward" under Games
// on a user's admin panel page (admin/user.php), for trying out a later chapter, or giving back a farm that was lost.
//
// hbHubFarmSkipTo() is the whole trick. It goes through the chapters one at a time and, in each, unlocks everything in
// the tree, does what's left of the tasks and starts the next chapter, with its reward. Wherever there's a move for it in
// farm.php it does that one, only for free, so the player ends up with the real thing (land, drones, a strain, a farm...),
// and with a game that the page and the server agree on. What only counts what they've done (crops harvested, jobs, contracts)
// is counted up. Everything they had stays, and it only goes forward: going back is a reset (games/progress.php).
//
// A NEW CHAPTER WHOSE TASKS COUNT SOMETHING NEW needs a line in hbHubFarmSkipTask() too, or skipping it throws an
// UnhandledMatchError (and nothing is saved).
//
// A farm in Free play has no chapters, so it can't be moved: it's past the last one from the start.
//
// The game can be open while it happens. The game's time isn't moved, so the page's next save does its moves on the new
// game, and the page carries on from that one (hbHubFarmSync(), adopt() in farm.js).
declare(strict_types=1);

require_once __DIR__ . '/farm.php';

/**
 * Does a move from farm.php without paying for it. It has to be one that can be done: anything but the coins in the way
 * is a mistake in here, and throws.
 *
 * @param callable(array): ?string $move takes the game by reference, and gives back why it couldn't be done, or null
 */
function hbHubFarmSkipFree(array &$state, callable $move): void
{
    $coins = $state['coins'];
    $state['coins'] = HBHUB_FARM_NEVER; // more than anything costs
    $why = $move($state);
    $state['coins'] = $coins;
    if ($why !== null) {
        throw new LogicException('Growth out of hand: could not skip ahead: ' . $why);
    }
}

/**
 * Unlocks everything in the tree up to the chapter the player is in, and the first level of the upgrades.
 */
function hbHubFarmSkipTree(array &$state): void
{
    do { // once more after something was unlocked, for what needed it
        $isMore = false;
        foreach (HBHUB_FARM_TREE as $id => $node) {
            if ($node['chapter'] > $state['chapter'] || hbHubFarmIsReached($state, $id)
                || !array_all($node['needs'], static fn (string $other): bool => hbHubFarmIsReached($state, $other))) {
                continue;
            }
            hbHubFarmSkipFree($state, static fn (array &$state): ?string => hbHubFarmMoveUnlock($state, $id));
            $isMore = true;
        }
    } while ($isMore);
}

/**
 * Does what's left of a task (in HBHUB_FARM_CHAPTERS). Everything its chapter opens has to be unlocked first.
 *
 * @throws DomainException when their farm has no room for the greenhouse it takes, with a message for the admin
 */
function hbHubFarmSkipTask(array &$state, array $task): void
{
    $left = $task['count'] - hbHubFarmChapterCount($state, $task);
    if ($left <= 0) {
        return;
    }
    switch ($task['what']) {
        case 'bought':
            for (; $left > 0; $left--) {
                hbHubFarmGet($state, $task['id']); // a sprinkler goes in the barn, also when that's full
            }
            hbHubFarmOpenTiles($state); // for More Land
            return;
        case 'greenhouses':
            for (; $left > 0; $left--) {
                hbHubFarmSkipGreenhouse($state);
            }
            return;
        case 'drones': // one of each kind before a second one of any
            for (; $left > 0; $left--) {
                $kinds = array_filter(array_keys(HBHUB_FARM_DRONES), static fn (string $kind): bool => hbHubFarmIsOpen($state, $kind)
                    && hbHubFarmDroneCount($state, $kind) < count(HBHUB_FARM_DRONES[$kind]['costs']));
                usort($kinds, static fn (string $one, string $other): int => hbHubFarmDroneCount($state, $one) <=> hbHubFarmDroneCount($state, $other));
                hbHubFarmSkipFree($state, static fn (array &$state): ?string => hbHubFarmMoveBuyDrone($state, $kinds[0]));
            }
            return;
        case 'research': // the first levels of different genes, without the crops and fertilizer it takes
            for ($left = $task['count'] - hbHubFarmChapterCount($state, $task); $left > 0; $left--) {
                $genes = array_filter(array_keys(HBHUB_FARM_GENES), static fn (string $gene): bool => !isset(HBHUB_FARM_GENES[$gene]['rare'])
                    && hbHubFarmResearched($state, $gene) < HBHUB_FARM_GENES[$gene]['most']);
                usort($genes, static fn (string $one, string $other): int => hbHubFarmResearched($state, $one) <=> hbHubFarmResearched($state, $other));
                $state['researched'][$genes[0]] = hbHubFarmResearched($state, $genes[0]) + 1;
            }
            return;
        case 'strains': // only for someone who has never made one, so the lab is empty. Theirs is ready right away
            $gene = array_find_key(HBHUB_FARM_GENES, static fn (array $one, string $id): bool => hbHubFarmResearched($state, $id) > 0);
            hbHubFarmSkipFree($state, static fn (array &$state): ?string => hbHubFarmMoveSplice($state, 'carrot', [$gene => 1]));
            $state['strains'][array_key_last($state['strains'])]['madeAt'] = $state['time'];
            return;
        case 'farms':
            foreach (array_keys(HBHUB_FARM_FARMS) as $n) {
                if ($left > 0 && !hbHubFarmIsFarmOwned($state, $n)) {
                    hbHubFarmSkipFree($state, static fn (array &$state): ?string => hbHubFarmMoveBuyFarm($state, $n));
                    $left--;
                }
            }
            return;
        case 'heart':
            hbHubFarmSkipVines($state);
            return;
    }
    // The rest only counts what they've done
    match ($task['what']) {
        'picked' => $state['picked'][$task['id']] = ($state['picked'][$task['id']] ?? 0) + $left,
        'caught' => $state['caught'] += $left,
        'jobs' => $state['droneDone']['h'] += $left,
        'contracts' => $state['contracted']['done'] += $left,
        'goodsContracts' => [$state['contracted']['goods'] += $left, $state['contracted']['done'] += $left], // they're contracts too
        'traded' => $state['traded']['sold'] += $left,
        'made' => $state['made'][$task['id']] = ($state['made'][$task['id']] ?? 0) + $left,
        'dishes' => $state['made']['bread'] = ($state['made']['bread'] ?? 0) + $left,
        'vines' => $state['vines']['cut'] += $left,
        'sprout', 'roots' => $state['vines']['pulled'] += $left,
        'power' => $state['power']['made'] += $left * HBHUB_FARM_KWH,
    };
}

/**
 * Builds a greenhouse on the first place there's room for one.
 */
function hbHubFarmSkipGreenhouse(array &$state): void
{
    foreach (array_keys(array_filter($state['tiles'], is_array(...))) as $i) {
        if (hbHubFarmCantGlass($state, $i) === null) {
            hbHubFarmSkipFree($state, static fn (array &$state): ?string => hbHubFarmMoveGlass($state, $i));
            return;
        }
    }
    throw new DomainException('There\'s no room for a greenhouse on their farm, which chapter 10 takes. They have to clear 4×4 tiles first.');
}

/**
 * The heart of the vines has fallen, as if the player had brought it down (the end of hbHubFarmStrike()): whatever vines there
 * are on the farm are gone and what was under them is back, and they get all the lab notes and the seeds from the stump.
 */
function hbHubFarmSkipVines(array &$state): void
{
    $state['vines']['plant'] ??= hbHubFarmEscaped($state);
    hbHubFarmStrip($state, $state['vines']['on']);
    $state['vines'] = ['wave' => count(HBHUB_FARM_VINE_WAVES) + 1, 'next' => 0, 'back' => [], 'won' => $state['time'],
        'notes' => count(HBHUB_FARM_VINE_NOTES)] + $state['vines'];
    hbHubFarmStumpSeeds($state);
}

/**
 * Moves the player forward to the start of that chapter, or past the last one with one more than there are. Nothing happens
 * when they're already there or further. The page tells them about the chapter they're in now the next time it's opened.
 *
 * @throws DomainException when it can't be done on their farm, with a message for the admin
 */
function hbHubFarmSkipTo(array &$state, int $chapter): void
{
    $before = $state['chapter'];
    if ($before < $chapter && isset($state['researching'])) {
        $state['researching'] = null; // the gene level the DNA Lab is working on is done now, so it counts
    }
    while ($state['chapter'] < min($chapter, count(HBHUB_FARM_CHAPTERS) + 1)) {
        hbHubFarmSkipTree($state);
        foreach (HBHUB_FARM_CHAPTERS[$state['chapter'] - 1]['tasks'] as $task) {
            hbHubFarmSkipTask($state, $task);
        }
        $why = hbHubFarmMoveChapter($state);
        if ($why !== null) {
            throw new LogicException('Growth out of hand: could not finish chapter ' . $state['chapter'] . ': ' . $why);
        }
    }
    if ($state['chapter'] > $before && hbHubFarmHas($state, 'weeder') === 0) {
        hbHubFarmGet($state, 'weeder'); // which chapter 1 teaches them to buy
    }
    if ($state['chapter'] > $before && $state['chapter'] <= count(HBHUB_FARM_CHAPTERS)) {
        $state['chapterSeen'] = $state['chapter'] - 1; // tellChapter() in farm.js
    }
}

/**
 * The user's saved game, or null when they have none. chapter in it is the number of the one they're in, one more than there are after the last and in Free play.
 */
function hbHubFarmSavedGame(PDO $db, int $userId): ?array
{
    $statement = $db->prepare('SELECT saveState FROM ' . hbHubFarmSavesTable() . ' WHERE userId = ?');
    $statement->execute([$userId]);
    $saved = $statement->fetchColumn();
    return $saved === false ? null : hbHubFarmNormalize(json_decode($saved, true, 16, JSON_THROW_ON_ERROR));
}

/**
 * Moves the user's saved game forward to that chapter (hbHubFarmSkipTo()) and saves it. Someone who has never opened the
 * game gets a new one first. Call it in a transaction. On the test sites it's their test game (hbHubFarmSavesTable()).
 *
 * @return int|null the chapter they were in, or null when they were already that far, and nothing was changed
 * @throws DomainException when it can't be done on their farm, with a message for the admin
 */
function hbHubFarmSkipSave(PDO $db, int $userId, int $chapter): ?int
{
    $table = hbHubFarmSavesTable();
    // No tab has the id '', and the first page they open takes the game over from it
    $db->prepare('INSERT IGNORE INTO ' . $table . ' (userId, saveState, saveTab, saveStartTimestamp, saveUpdatedTimestamp)
        VALUES (?, ?, \'\', UTC_TIMESTAMP(), UTC_TIMESTAMP())')
        ->execute([$userId, json_encode(hbHubFarmView(hbHubFarmNewState(random_int(0, 0xFFFFFFFF), hbHubFarmNow())), JSON_THROW_ON_ERROR)]);
    $statement = $db->prepare('SELECT saveState FROM ' . $table . ' WHERE userId = ? FOR UPDATE');
    $statement->execute([$userId]);
    $state = hbHubFarmNormalize(json_decode($statement->fetchColumn(), true, 16, JSON_THROW_ON_ERROR));
    $before = $state['chapter'];
    if ($before >= $chapter) {
        return null;
    }
    hbHubFarmSkipTo($state, $chapter);
    $db->prepare('UPDATE ' . $table . ' SET saveState = ?, saveCoinsAllTime = ?, saveUpdatedTimestamp = UTC_TIMESTAMP() WHERE userId = ?')
        ->execute([json_encode(hbHubFarmView($state), JSON_THROW_ON_ERROR), $state['earned'], $userId]);
    return $before;
}
