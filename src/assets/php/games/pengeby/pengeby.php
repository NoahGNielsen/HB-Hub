<?php
// Pengeby's save, kept on the server so your character follows your account instead of one browser. The game itself
// is pengeby.dk's own code (assets/games/pengebyGame/), which HB Hub doesn't change: it keeps everything about the player in
// one object, `user` in game.js (name and looks, wallet, inventory and where each thing stands in the house, wishlist,
// which places were visited, the family game's names), and on pengeby.dk wrote it to localStorage as JSON
// ("pengeby-user") with updateUserCookie() and read it back with getUserCookie(). assets/js/pengebyFrame.js swaps
// those two for its own, which read the save games/pengeby/play.php put in the page (hbHubPengebyLoad()) and send each
// new one to games/pengeby/save (hbHubPengebySave()).
//
// The server can't check a save: Pengeby is a game for kids with coins that are only good in Pengeby, so it takes
// the object as the game sends it, as long as it's a JSON object no bigger than HBHUB_PENGEBY_SAVE_MAX_BYTES (a
// character with everything bought is a few KB). One row per user in HBHub-PengebySaves, deleted with the account
// (hbHubDeleteAccount() in assets/php/account.php) or when a site admin resets it (games/progress.php).

const HBHUB_PENGEBY_SAVE_MAX_BYTES = 65536; // saveUser in HBHub-PengebySaves, as sent; far above any real character
const HBHUB_PENGEBY_SAVE_MAX_DEPTH = 32; // how deep the JSON may nest (the game's own object goes 3 or 4 deep)

/**
 * The user's saved character: ['user' => the JSON text the game wrote, 'made' => when its first save was, which the page
 * sends back with each save (hbHubPengebySave())], or null when they have none yet.
 *
 * @return ?array{user: string, made: string}
 */
function hbHubPengebyLoad(PDO $db, int $userId): ?array
{
    $statement = $db->prepare('SELECT saveUser AS user, saveCreatedTimestamp AS made FROM `HBHub-PengebySaves` WHERE userId = ?');
    $statement->execute([$userId]);
    return $statement->fetch(PDO::FETCH_ASSOC) ?: null;
}

/**
 * True when $json is a save the game could have written: a JSON object, not too big, not too deep. It's decoded as
 * objects (not arrays), so an empty {} inside stays an object and the text is stored just as it came.
 */
function hbHubPengebyIsSave(string $json): bool
{
    if ($json === '' || strlen($json) > HBHUB_PENGEBY_SAVE_MAX_BYTES) {
        return false;
    }
    try {
        return json_decode($json, false, HBHUB_PENGEBY_SAVE_MAX_DEPTH, JSON_THROW_ON_ERROR) instanceof stdClass;
    } catch (JsonException) {
        return false;
    }
}

/**
 * Saves the character (already checked with hbHubPengebyIsSave()), over the one there was, and returns its 'made'
 * (hbHubPengebyLoad()). $made is that of the character the page has, or '' when it had none. If the account's isn't that
 * one any more, a site admin has reset it since (games/progress.php): nothing is saved, so a page left open can't bring
 * the old one back, not even over a new one made in another tab, and null is returned.
 */
function hbHubPengebySave(PDO $db, int $userId, string $json, string $made): ?string
{
    $db->beginTransaction();
    try {
        $select = $db->prepare('SELECT saveCreatedTimestamp FROM `HBHub-PengebySaves` WHERE userId = ? FOR UPDATE');
        if ($made !== '') {
            $select->execute([$userId]);
            if ($select->fetchColumn() !== $made) {
                $db->rollBack();
                return null;
            }
        }
        $db->prepare('INSERT INTO `HBHub-PengebySaves` (userId, saveUser, saveCreatedTimestamp, saveUpdatedTimestamp)
                VALUES (?, ?, UTC_TIMESTAMP(), UTC_TIMESTAMP())
                ON DUPLICATE KEY UPDATE saveUser = VALUES(saveUser), saveUpdatedTimestamp = VALUES(saveUpdatedTimestamp)')
            ->execute([$userId, $json]);
        $select->execute([$userId]);
        $made = $select->fetchColumn();
        $db->commit();
        return $made;
    } catch (Throwable $e) {
        if ($db->inTransaction()) {
            $db->rollBack();
        }
        throw $e;
    }
}
