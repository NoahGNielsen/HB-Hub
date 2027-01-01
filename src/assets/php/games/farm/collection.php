<?php
// The Global Collection of Growth out of hand (HBHub-FarmCollections): every sticker the player has had in the Collection Book of any of their
// farms. The start screen's menu opens it ("The Global Collection" in farm.js), and games/growth-out-of-hand/collection.php is its JSON.
//
// It's a row of its own, apart from the farm (HBHub-FarmSaves) and the save slots (HBHub-FarmSlots), and stickers are only ever added to it. So a new
// game, loading a slot or saving over one takes nothing out of it. Only an admin's reset (games/progress.php) and deleting the account do.
//
// What goes in is worked out here from games the server has played itself, never from anything the page says: from the farm with every save, and right
// before another farm takes its place (hbHubFarmCollect()). The first time, and again when the game has got new stickers, it's also from everything in
// the slots, so players from before there was a collection get what they had already.
//
// That they have finished chapter HBHUB_FARM_FREE_AFTER on one of their farms, which unlocks Free play, is kept here too, as one of the parts
// (freePlay, hbHubFarmIsFreeUnlocked()), so it also stays when the farm is gone.
//
// It pays nothing: what a full row gives belongs to the farm that filled it (hbHubFarmIsRowFull()).
//
// The test sites have their own collections (collectionIsTest), as they have their own farms.
declare(strict_types=1);

require_once __DIR__ . '/farm.php';

/**
 * The stickers in that farm's Collection Book, by the names farm.js has for them: "corn.tasty", "gene.speed", "night.mole", "vine.heart" or
 * "glass.power". As aboutSticker() there.
 *
 * @return list<string>
 */
function hbHubFarmStickers(array $state): array
{
    $has = [];
    foreach (array_keys(HBHUB_FARM_CROPS) as $crop) {
        foreach (array_keys(HBHUB_FARM_STICKERS) as $id) {
            $has["$crop.$id"] = hbHubFarmHasSticker($state, $crop, $id);
        }
    }
    foreach (HBHUB_FARM_GENES as $id => $gene) {
        $has["gene.$id"] = hbHubFarmResearched($state, $id) >= $gene['most'];
    }
    foreach (HBHUB_FARM_NIGHT_STICKERS as $id => $sticker) {
        $has["night.$id"] = isset($sticker['what']) ? $state[$sticker['what']] >= $sticker['count'] : isset($state['stickers']["night.$id"]);
    }
    foreach (['vine' => HBHUB_FARM_VINE_STICKERS, 'glass' => HBHUB_FARM_GLASS_STICKERS] as $page => $stickers) {
        foreach ($stickers as $id => $sticker) {
            $has["$page.$id"] = hbHubFarmTaskCount($state, $sticker) >= $sticker['count'];
        }
    }
    return array_keys(array_filter($has));
}

/**
 * The parts of the book the player knows about on that farm, besides the crops. The others are a surprise. As HAS_PAGE in farm.js. freePlay isn't a part
 * of the book: that one is there when the farm has unlocked Free play, which only one in story mode does.
 *
 * @return list<string>
 */
function hbHubFarmBookParts(array $state): array
{
    return array_keys(array_filter([
        'genes' => $state['chapter'] >= HBHUB_FARM_TREE['lab']['chapter'],
        'night' => hbHubFarmIsShown($state, 'mole'),
        'vines' => !hbHubFarmIsFree($state) && ($state['chapter'] >= HBHUB_FARM_VINE_CHAPTER || $state['vines']['won'] > 0),
        'glass' => $state['chapter'] >= HBHUB_FARM_TREE['greenhouse']['chapter'],
        'freePlay' => !hbHubFarmIsFree($state) && $state['chapter'] > HBHUB_FARM_FREE_AFTER,
    ]));
}

/**
 * A short id of the stickers there are and what they take, and of what unlocks Free play. When it's another one than in the player's row, the slots are looked through again: a farm
 * in there may have done what a new sticker is for already.
 */
function hbHubFarmBookId(): string
{
    return substr(hash('sha256', json_encode([
        array_keys(HBHUB_FARM_CROPS), HBHUB_FARM_STICKERS, HBHUB_FARM_STICKER_LOTS, array_map(static fn (array $gene): int => $gene['most'], HBHUB_FARM_GENES),
        HBHUB_FARM_NIGHT_STICKERS, HBHUB_FARM_VINE_STICKERS, HBHUB_FARM_GLASS_STICKERS, HBHUB_FARM_FREE_AFTER,
    ], JSON_THROW_ON_ERROR)), 0, 16);
}

/**
 * The player's row: what's in it, and whether the slots have to be looked through (first).
 *
 * @return array{stickers: list<string>, parts: list<string>, isOld: bool}
 */
function hbHubFarmCollectionRow(PDO $db, int $userId): array
{
    $statement = $db->prepare('SELECT collectionStickers, collectionParts, collectionBook FROM `HBHub-FarmCollections` WHERE userId = ? AND collectionIsTest = ?');
    $statement->execute([$userId, (int) hbHubIsDevSite()]);
    $row = $statement->fetch();
    return [
        'stickers' => $row ? json_decode($row['collectionStickers'], true, 4, JSON_THROW_ON_ERROR) : [],
        'parts' => $row ? json_decode($row['collectionParts'], true, 4, JSON_THROW_ON_ERROR) : [],
        'isOld' => !$row || $row['collectionBook'] !== hbHubFarmBookId(),
    ];
}

/**
 * The games in the player's slots.
 *
 * @return list<array>
 */
function hbHubFarmSlotGames(PDO $db, int $userId): array
{
    $statement = $db->prepare('SELECT slotState FROM `HBHub-FarmSlots` WHERE userId = ? AND slotIsTest = ?');
    $statement->execute([$userId, (int) hbHubIsDevSite()]);
    return array_map(static fn (string $saved): array => hbHubFarmNormalize(json_decode($saved, true, 16, JSON_THROW_ON_ERROR)), $statement->fetchAll(PDO::FETCH_COLUMN));
}

/**
 * $collection with what those farms have added to it.
 *
 * @param array{stickers: list<string>, parts: list<string>} $collection
 * @param list<array> $states
 * @return array{stickers: list<string>, parts: list<string>}
 */
function hbHubFarmCollectionWith(array $collection, array $states): array
{
    return [
        'stickers' => array_values(array_unique(array_merge($collection['stickers'], ...array_map(hbHubFarmStickers(...), $states)))),
        'parts' => array_values(array_unique(array_merge($collection['parts'], ...array_map(hbHubFarmBookParts(...), $states)))),
    ];
}

/**
 * Puts the stickers of the player's farm in their collection, and the slots' too when that's still to be done. Call it with the farm's row locked, so two
 * saves can't both write it, and before anything is put in a slot.
 */
function hbHubFarmCollect(PDO $db, int $userId, array $state): void
{
    $row = hbHubFarmCollectionRow($db, $userId);
    $new = hbHubFarmCollectionWith($row, [$state, ...($row['isOld'] ? hbHubFarmSlotGames($db, $userId) : [])]);
    if (!$row['isOld'] && count($new['stickers']) === count($row['stickers']) && count($new['parts']) === count($row['parts'])) {
        return; // as with nearly every save
    }
    $db->prepare('INSERT INTO `HBHub-FarmCollections` (userId, collectionIsTest, collectionStickers, collectionParts, collectionBook) VALUES (?, ?, ?, ?, ?) AS new
        ON DUPLICATE KEY UPDATE collectionStickers = new.collectionStickers, collectionParts = new.collectionParts, collectionBook = new.collectionBook')
        ->execute([$userId, (int) hbHubIsDevSite(), json_encode($new['stickers'], JSON_THROW_ON_ERROR), json_encode($new['parts'], JSON_THROW_ON_ERROR), hbHubFarmBookId()]);
}

/**
 * The player's collection, for the page. It can be opened before the page's first save has been here, so when there's still something to put in it,
 * that's in the answer already. Nothing is written: the save does that.
 *
 * @return array{stickers: list<string>, parts: list<string>}
 */
function hbHubFarmCollection(PDO $db, int $userId): array
{
    $row = hbHubFarmCollectionRow($db, $userId);
    $states = [];
    if ($row['isOld']) {
        $states = hbHubFarmSlotGames($db, $userId);
        $statement = $db->prepare('SELECT saveState FROM ' . hbHubFarmSavesTable() . ' WHERE userId = ?');
        $statement->execute([$userId]);
        $saved = $statement->fetchColumn();
        if ($saved !== false) {
            $states[] = hbHubFarmNormalize(json_decode($saved, true, 16, JSON_THROW_ON_ERROR));
        }
    }
    return hbHubFarmCollectionWith($row, $states);
}

/**
 * Whether the player can start a new game in Free play: they have finished chapter HBHUB_FARM_FREE_AFTER on a farm in story mode, also one that's gone.
 */
function hbHubFarmIsFreeUnlocked(PDO $db, int $userId): bool
{
    return in_array('freePlay', hbHubFarmCollection($db, $userId)['parts'], true);
}
