<?php
// The save slots of Growth out of hand (HBHub-FarmSlots): up to HBHUB_FARM_SLOTS copies of the farm that the player makes with Save
// in the menu, and goes back to with Load. games/growth-out-of-hand/slots.php is its JSON.
//
// The farm that's being played is still the one row in HBHub-FarmSaves, which saves itself (hbHubFarmSync()). A slot is only a copy of it: Save
// puts one there, Load puts the slot's in place of the farm, and New game puts a new farm there (hbHubFarmReplace()). A loaded farm has been
// away since it was saved, as if the game had been closed: the crops have grown, and the drones worked for as long as they do without the player.
//
// Autosave: the slot the player last saved in or loaded is the farm's own ("slot" in the game, 0 for none, as a new game has). The farm's saves
// put a new copy there once the last one is HBHUB_FARM_AUTOSAVE_SECONDS old (hbHubFarmAutosave()), and so does leaving the farm for another slot or a new
// game. The other slots never change by themselves, so saving in another one leaves the old one as it was.
//
// Trades: what's in an offer has left the farm and is kept in the offer's row (trade.php). If a slot just had the farm as it is, someone could save, load
// and take the offer down, and have it all twice. So a slot also gets what the player has in their offers, and Load and New game delete them.
//
// A new game is in one of HBHUB_FARM_MODES, and stays in it. Free play has to be unlocked first, which the collection knows (hbHubFarmIsFreeUnlocked()).
//
// The stickers of a farm that's gone stay in the Global Collection (collection.php).
//
// The test sites have their own slots (slotIsTest), as they have their own farms.
declare(strict_types=1);

require_once __DIR__ . '/farm.php';

const HBHUB_FARM_SLOTS = 5; // also in legal/privacy.php, and the JS makes as many as there are on the page
const HBHUB_FARM_AUTOSAVE_SECONDS = 60; // not with every save, as those come every 15 seconds and a big farm is a lot to write twice. Also in legal/privacy.php and rules.php

/**
 * The number of the slot in the request, or null when there's no such slot.
 */
function hbHubFarmSlotNumber(mixed $slot): ?int
{
    return is_string($slot) && preg_match('/^\d{1,2}$/', $slot) && (int) $slot >= 1 && (int) $slot <= HBHUB_FARM_SLOTS ? (int) $slot : null;
}

/**
 * What's in the player's slots, for the page. The empty ones aren't there. mode is one of HBHUB_FARM_MODES, saved is in UTC (ISO 8601), and played the playing time in ms.
 *
 * @return list<array{slot: int, mode: string, chapter: int, coins: int, played: int, saved: string}>
 */
function hbHubFarmSlots(PDO $db, int $userId): array
{
    $statement = $db->prepare('SELECT slotNumber, slotSavedTimestamp, slotState->>\'$.mode\' AS mode, slotState->>\'$.chapter\' AS chapter, slotState->>\'$.coins\' AS coins, slotState->>\'$.played\' AS played
        FROM `HBHub-FarmSlots` WHERE userId = ? AND slotIsTest = ? ORDER BY slotNumber');
    $statement->execute([$userId, (int) hbHubIsDevSite()]);
    return array_map(static fn (array $row): array => [
        'slot' => (int) $row['slotNumber'],
        'mode' => $row['mode'] ?? 'story', // saved before there was Free play
        'chapter' => (int) $row['chapter'],
        'coins' => (int) $row['coins'],
        'played' => (int) $row['played'],
        'saved' => str_replace(' ', 'T', $row['slotSavedTimestamp']) . 'Z',
    ], $statement->fetchAll());
}

/**
 * Puts a copy of the game in the slot, over what was there. Call it as a trade in hbHubFarmSync(), so it's the game with all the player has done.
 */
function hbHubFarmSlotSave(PDO $db, int $userId, array $state, int $slot): void
{
    hbHubFarmTradesPutBack($db, $userId, $state); // only in the copy: the offers are still up
    $db->prepare('INSERT INTO `HBHub-FarmSlots` (userId, slotIsTest, slotNumber, slotState, slotSavedTimestamp) VALUES (?, ?, ?, ?, UTC_TIMESTAMP()) AS new
        ON DUPLICATE KEY UPDATE slotState = new.slotState, slotSavedTimestamp = new.slotSavedTimestamp')
        ->execute([$userId, (int) hbHubIsDevSite(), $slot, json_encode(hbHubFarmView($state), JSON_THROW_ON_ERROR)]);
}

/**
 * Puts a copy of the game in its own slot, when it has one and the last copy is old enough. Every save with moves in it does this (hbHubFarmSync()).
 */
function hbHubFarmAutosave(PDO $db, int $userId, array $state): void
{
    if ($state['slot'] === 0) {
        return;
    }
    $statement = $db->prepare('SELECT 1 FROM `HBHub-FarmSlots` WHERE userId = ? AND slotIsTest = ? AND slotNumber = ?
        AND slotSavedTimestamp <= UTC_TIMESTAMP() - INTERVAL ' . HBHUB_FARM_AUTOSAVE_SECONDS . ' SECOND');
    $statement->execute([$userId, (int) hbHubIsDevSite(), $state['slot']]);
    if ($statement->fetchColumn() !== false) {
        hbHubFarmSlotSave($db, $userId, $state, $state['slot']);
    }
}

/**
 * Puts the game in the slot in place of the one the player has now, or a new one in that mode when $slot is null. The old farm is put in its own slot first, if it has
 * one (not when that's the one to load). Their offers are taken down, and what's in
 * them goes with the old farm. No tab has the game afterwards, so nothing the old farm's page still sends is done on this one: the
 * page has to load again. Gives back null, or 'otherTab' as hbHubFarmSync() does, or 'emptySlot', or
 * 'freeLocked' for a new game in Free play that they can't have yet, and then nothing has changed.
 */
function hbHubFarmReplace(PDO $db, int $userId, string $tab, ?int $slot, string $mode = 'story'): ?string
{
    $table = hbHubFarmSavesTable();
    $isTest = (int) hbHubIsDevSite();
    $db->beginTransaction();
    try {
        $statement = $db->prepare('SELECT saveTab, saveState FROM ' . $table . ' WHERE userId = ? FOR UPDATE');
        $statement->execute([$userId]);
        $row = $statement->fetch();
        if (!$row || $row['saveTab'] !== $tab) {
            $db->rollBack();
            return 'otherTab';
        }
        $now = hbHubFarmNow();
        if ($slot === null) {
            $state = hbHubFarmNewState(random_int(0, 0xFFFFFFFF), $now, $mode);
        } else {
            $statement = $db->prepare('SELECT slotState FROM `HBHub-FarmSlots` WHERE userId = ? AND slotIsTest = ? AND slotNumber = ?');
            $statement->execute([$userId, $isTest, $slot]);
            $saved = $statement->fetchColumn();
            if ($saved === false) {
                $db->rollBack();
                return 'emptySlot';
            }
            $state = hbHubFarmNormalize(json_decode($saved, true, 16, JSON_THROW_ON_ERROR));
        }
        $state['loadedAt'] = $now;
        $state['slot'] = $slot ?? 0;
        $old = hbHubFarmNormalize(json_decode($row['saveState'], true, 16, JSON_THROW_ON_ERROR));
        hbHubFarmCollect($db, $userId, $old); // before the old farm or what's in its slot is gone
        if ($slot === null && $mode === 'free' && !hbHubFarmIsFreeUnlocked($db, $userId)) { // now that the farm they have counts too
            $db->rollBack();
            return 'freeLocked';
        }
        if ($old['slot'] !== 0 && $old['slot'] !== $slot) {
            hbHubFarmSlotSave($db, $userId, $old, $old['slot']); // before the offers are gone, as what's in them goes in the copy
        }
        $db->prepare('DELETE FROM `HBHub-FarmTrades` WHERE userId = ? AND tradeIsTest = ?')->execute([$userId, $isTest]);
        $db->prepare('UPDATE ' . $table . ' SET saveState = ?, saveTab = \'\', saveCoinsAllTime = ?, saveUpdatedTimestamp = UTC_TIMESTAMP() WHERE userId = ?')
            ->execute([json_encode(hbHubFarmView($state), JSON_THROW_ON_ERROR), $state['earned'], $userId]);
        $db->commit();
    } catch (Throwable $e) {
        if ($db->inTransaction()) {
            $db->rollBack();
        }
        throw $e;
    }
    return null;
}
