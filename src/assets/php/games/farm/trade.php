<?php
// Trading in Growth out of hand (HBHub-FarmTrades): players put up offers, and others take them. The Trade part of the chat's
// panel shows them (farmTrade.js), and games/growth-out-of-hand/trade.php is its JSON. They're also in the chat, among the messages
// (chat.php next to that).
//
// Every trade is worth the same for both of them, so nobody can be cheated and nobody can give a fortune away:
// - An item is worth its usual price (hbHubFarmTradeWorth()), which is the same for everyone. Not what the market pays, as
//   every player's market has its own prices.
// - The players only choose the items. The coins that make up the difference are worked out here (hbHubFarmTradeCoins()),
//   and a price in the request is never looked at.
//
// An item is written as the list in the game it's in and its id, like "silo.corn", "seeds.corn" or "goods.bread", as a crop and
// its seed have the same id. What can be traded is crops, goods, fibre, seeds and fertilizer. Not low quality and tasty crops, which aren't
// worth the usual price, not a strain's seeds, as a strain is only in the game of whoever made it, not what the Shop gives away (wheat's
// seeds), and not sprinklers and the like, whose price depends on how many the player has. Someone can only
// get what they have unlocked themselves, so a trade never skips a part of the game.
//
// Putting up an offer and taking one needs the Truck ('truck' in farm.php). Taking an offer down doesn't, and neither does getting what came of
// one, as someone can have offers from before it was needed.
//
// What's offered, also the coins, leaves the maker's farm when the offer is put up, and is kept in the row. So it can't be sold
// meanwhile, and taking an offer only changes the taker's farm. The maker's side is put in their game by their own next save
// (hbHubFarmTradesDone() in hbHubFarmSync()), which deletes the row. The same happens with an offer nobody took in
// HBHUB_FARM_TRADE_HOURS: then they get their things back. Those go in even when there's no more room.
//
// The coins don't count as earned (hbHubFarmGain(), hbHubFarmEarn()): they're not for the leaderboard or the tasks, and golden crops don't
// pay by them, or two players could trade back and forth for more of all that.
//
// An offer belongs to one site (tradeIsTest), as the test sites have their own farms.
//
// Needs farm.php for everything that has a game in it, and chat.php (who has blocked whom, and the androids) for the lists.
declare(strict_types=1);

const HBHUB_FARM_TRADE_HOURS = 48; // how long an offer is up. Also in legal/privacy.php
const HBHUB_FARM_TRADES_MOST = 5; // offers a player can have up at once
const HBHUB_FARM_TRADE_KINDS = 6; // different items on each side
const HBHUB_FARM_TRADE_COUNT = 100000; // of each item: what the biggest silo holds
const HBHUB_FARM_TRADES_SHOWN = 50; // the most of the others' offers on the list

// ----- The rules

/**
 * What one of the item is worth in a trade: its usual price, or what the Shop takes for a seed or fertilizer. 0 for what can't be traded.
 * As tradeItems() in farm.js.
 */
function hbHubFarmTradeWorth(string $item): int
{
    [$list, $id] = explode('.', $item, 2) + [1 => ''];
    return match ($list) {
        'silo' => HBHUB_FARM_CROPS[$id]['sells'] ?? 0,
        'goods' => HBHUB_FARM_GOODS[$id]['sells'] ?? 0,
        'loose' => HBHUB_FARM_LOOSE[$id]['sells'] ?? 0,
        'seeds' => HBHUB_FARM_CROPS[$id]['seed'] ?? 0,
        'fertilisers' => HBHUB_FARM_FERTILISERS[$id]['price'] ?? 0,
        default => 0,
    };
}

/**
 * The item's name in a sentence: "corn", "corn seeds", "flour".
 */
function hbHubFarmTradeName(string $item): string
{
    [$list, $id] = explode('.', $item, 2);
    $one = HBHUB_FARM_CROPS[$id] ?? HBHUB_FARM_GOODS[$id] ?? HBHUB_FARM_LOOSE[$id] ?? HBHUB_FARM_FERTILISERS[$id];
    return mb_strtolower($one['name']) . ($list === 'seeds' ? ' seeds' : '');
}

/**
 * What the items are worth together.
 *
 * @param array<string, int> $items item => how many
 */
function hbHubFarmTradeSum(array $items): int
{
    $sum = 0;
    foreach ($items as $item => $count) {
        $sum += hbHubFarmTradeWorth($item) * $count;
    }
    return $sum;
}

/**
 * The coins that make both sides worth the same: what the maker of the offer gets on top, or pays when it's under 0.
 */
function hbHubFarmTradeCoins(array $gives, array $wants): int
{
    return hbHubFarmTradeSum($gives) - hbHubFarmTradeSum($wants);
}

/**
 * How many of the item the player can trade away: of a crop only the ones that are worth the usual price.
 */
function hbHubFarmTradeHas(array $state, string $item): int
{
    [$list, $id] = explode('.', $item, 2);
    $count = $state[$list][$id] ?? 0;
    return $list === 'silo' ? max(0, $count - hbHubFarmPoor($state, $id) - hbHubFarmTasty($state, $id)) : $count;
}

/**
 * Whether the player can get the item in a trade: only what they could have grown, made or bought themselves.
 */
function hbHubFarmCanTradeFor(array $state, string $item): bool
{
    [$list, $id] = explode('.', $item, 2);
    return match ($list) {
        'silo', 'seeds' => hbHubFarmIsUnlocked($state, $id),
        'goods' => hbHubFarmCanMake($state, $id),
        'loose' => $state['vines']['plant'] !== null,
        'fertilisers' => hbHubFarmIsOnSale($state, $id),
    };
}

/**
 * Takes the items out of the player's game. They have to be there (hbHubFarmTradeHas()).
 */
function hbHubFarmTradeTakeOut(array &$state, array $items): void
{
    foreach ($items as $item => $count) {
        [$list, $id] = explode('.', $item, 2);
        $state[$list][$id] -= $count;
    }
}

/**
 * Puts the items in the player's game, also when there's no room. What the contract still needs goes on into that, and the drones look
 * for work again, as after a move (hbHubFarmApply()).
 */
function hbHubFarmTradePutIn(array &$state, array $items): void
{
    foreach ($items as $item => $count) {
        [$list, $id] = explode('.', $item, 2);
        $state[$list][$id] = ($state[$list][$id] ?? 0) + $count;
    }
    if ($state['contract'] !== null) {
        hbHubFarmFillContract($state);
    }
    hbHubFarmUnload($state); // what was traded away may have made room in the pantry
    foreach (array_keys($state['drones']) as $n) {
        hbHubFarmWake($state, $n, $state['time'] + 1);
    }
}

/**
 * Where there's no room for the items: "silo", "pantry" or "barn", or null when they all fit.
 */
function hbHubFarmTradeFull(array $state, array $items): ?string
{
    $counts = ['silo' => 0, 'goods' => 0, 'loose' => 0, 'seeds' => 0, 'fertilisers' => 0];
    foreach ($items as $item => $count) {
        $counts[explode('.', $item, 2)[0]] += $count;
    }
    return match (true) {
        $counts['silo'] > 0 && hbHubFarmSiloCount($state) + $counts['silo'] > hbHubFarmSiloCap($state) => 'silo',
        $counts['goods'] > 0 && hbHubFarmGoodsCount($state) + $counts['goods'] > hbHubFarmPantryCap($state) => 'pantry',
        $counts['seeds'] + $counts['fertilisers'] > hbHubFarmBarnRoom($state) => 'barn',
        default => null,
    };
}

/**
 * One side of an offer as the page sent it (JSON, item => how many), or null when it can't be one. Nothing is a side too.
 *
 * @return array<string, int>|null
 */
function hbHubFarmTradeSide(mixed $json): ?array
{
    $items = is_string($json) ? json_decode($json, true, 2) : null;
    if (!is_array($items) || count($items) > HBHUB_FARM_TRADE_KINDS) {
        return null;
    }
    foreach ($items as $item => $count) {
        if (!is_string($item) || hbHubFarmTradeWorth($item) === 0 || !is_int($count) || $count < 1 || $count > HBHUB_FARM_TRADE_COUNT) {
            return null;
        }
    }
    return $items;
}

const HBHUB_FARM_TRADE_NO_TRUCK = 'You need a Truck to trade with other players. You get it under Progress.'; // farm.js says so before it comes to this

// ----- Doing it. These are called in hbHubFarmSync()'s transaction, with the player's own game locked, and give back null when it's done or
// why it couldn't be. They never lock or change anyone else's game, so two players can't wait for each other.

/**
 * Puts up an offer: $gives and $wants as the page sent them, and $to the id of who it's for, or '' for anyone.
 *
 * @param array $user $hbHubUser from session.php
 */
function hbHubFarmTradeMake(PDO $db, array $user, array &$state, mixed $gives, mixed $wants, mixed $to): ?string
{
    if (!hbHubFarmHas($state, 'truck')) {
        return HBHUB_FARM_TRADE_NO_TRUCK;
    }
    $gives = hbHubFarmTradeSide($gives);
    $wants = hbHubFarmTradeSide($wants);
    if ($gives === null || $wants === null || $gives + $wants === [] || array_intersect_key($gives, $wants) !== []) {
        return 'That can\'t be traded.';
    }
    $toId = null;
    if ($to !== '') {
        $toId = is_string($to) && preg_match('/^\d{1,10}$/', $to) ? (int) $to : 0;
        if (!in_array($toId, array_column(hbHubFarmTradePeople($db, $user), 'id'), true)) {
            return 'That player can\'t trade.';
        }
    }
    foreach ($gives as $item => $count) {
        if ($count > hbHubFarmTradeHas($state, $item)) {
            return 'You don\'t have that many ' . hbHubFarmTradeName($item) . ' any more.';
        }
    }
    foreach (array_keys($wants) as $item) {
        if (!hbHubFarmCanTradeFor($state, $item)) {
            return 'You haven\'t unlocked ' . hbHubFarmTradeName($item) . ' yet.';
        }
    }
    $coins = hbHubFarmTradeCoins($gives, $wants);
    if (-$coins > $state['coins']) {
        return 'You don\'t have enough coins for that.';
    }
    $statement = $db->prepare('SELECT COUNT(*) FROM `HBHub-FarmTrades` WHERE userId = ? AND tradeIsTest = ?');
    $statement->execute([$user['userId'], (int) hbHubIsDevSite()]);
    if ((int) $statement->fetchColumn() >= HBHUB_FARM_TRADES_MOST) {
        return 'You can have ' . HBHUB_FARM_TRADES_MOST . ' offers up at once.';
    }

    $db->prepare('INSERT INTO `HBHub-FarmTrades` (userId, tradeToUserId, tradeIsTest, tradeGives, tradeWants, tradeCoins, tradeTimestamp)
        VALUES (?, ?, ?, ?, ?, ?, UTC_TIMESTAMP())')
        ->execute([$user['userId'], $toId, (int) hbHubIsDevSite(), json_encode((object) $gives, JSON_THROW_ON_ERROR),
            json_encode((object) $wants, JSON_THROW_ON_ERROR), $coins]);
    $state['coins'] += min(0, $coins); // what they pay is kept with the offer too
    hbHubFarmTradeTakeOut($state, $gives);
    hbHubFarmTradePutIn($state, []);
    return null;
}

/**
 * Takes someone's offer: the player gets what it gives, and pays with what it wants.
 *
 * @param array $user $hbHubUser from session.php
 */
function hbHubFarmTradeTake(PDO $db, array $user, array &$state, mixed $tradeId): ?string
{
    if (!hbHubFarmHas($state, 'truck')) {
        return HBHUB_FARM_TRADE_NO_TRUCK;
    }
    $gone = 'That offer is gone. Someone else may have taken it.';
    if (!is_string($tradeId) || !preg_match('/^\d{1,10}$/', $tradeId)) {
        return $gone;
    }
    $statement = $db->prepare('SELECT t.tradeGives, t.tradeWants, t.tradeCoins FROM `HBHub-FarmTrades` t
        JOIN `HBHub-Users` u ON u.userId = t.userId
        WHERE t.tradeId = ? AND ' . hbHubFarmTradesOthersSql($user));
    $statement->execute([$tradeId]);
    $row = $statement->fetch();
    if (!$row) {
        return $gone;
    }
    $gives = json_decode($row['tradeGives'], true, 2, JSON_THROW_ON_ERROR);
    $wants = json_decode($row['tradeWants'], true, 2, JSON_THROW_ON_ERROR);
    $coins = (int) $row['tradeCoins'];

    foreach (array_keys($gives) as $item) {
        if (!hbHubFarmCanTradeFor($state, $item)) {
            return 'You haven\'t unlocked ' . hbHubFarmTradeName($item) . ' yet.';
        }
    }
    foreach ($wants as $item => $count) {
        if ($count > hbHubFarmTradeHas($state, $item)) {
            return 'You don\'t have enough ' . hbHubFarmTradeName($item) . '.';
        }
    }
    if ($coins > $state['coins']) {
        return 'You don\'t have enough coins.';
    }
    $after = $state;
    hbHubFarmTradeTakeOut($after, $wants); // that makes room
    $full = hbHubFarmTradeFull($after, $gives);
    if ($full !== null) {
        return 'There\'s no room for it in your ' . $full . '.';
    }

    // Only one of the players who press at the same moment changes the row, and it can't be taken down any more after that
    $statement = $db->prepare('UPDATE `HBHub-FarmTrades` SET tradeTakerId = ?, tradeTakenTimestamp = UTC_TIMESTAMP()
        WHERE tradeId = ? AND tradeTakenTimestamp IS NULL');
    $statement->execute([$user['userId'], $tradeId]);
    if ($statement->rowCount() === 0) {
        return $gone;
    }
    $state = $after;
    $state['coins'] -= $coins; // or gets them, when it's under 0
    hbHubFarmTradePutIn($state, $gives);
    return null;
}

/**
 * Takes down the player's own offer, and gives them back what they had put in it. Also without the Truck.
 */
function hbHubFarmTradeCancel(PDO $db, array $user, array &$state, mixed $tradeId): ?string
{
    $gone = 'That offer is gone already.';
    if (!is_string($tradeId) || !preg_match('/^\d{1,10}$/', $tradeId)) {
        return $gone;
    }
    $statement = $db->prepare('SELECT * FROM `HBHub-FarmTrades` WHERE tradeId = ? AND userId = ? AND tradeIsTest = ?');
    $statement->execute([$tradeId, $user['userId'], (int) hbHubIsDevSite()]);
    $row = $statement->fetch();
    return $row && hbHubFarmTradeGiveBack($db, $state, $row) ? null : $gone;
}

/**
 * Puts what the maker of an offer is owed in their game: the other side when it was taken, and otherwise what they had put in it.
 */
function hbHubFarmTradeSettle(array &$state, array $row): void
{
    $isTaken = $row['tradeTakenTimestamp'] !== null;
    $coins = (int) $row['tradeCoins'];
    $state['coins'] += max(0, $isTaken ? $coins : -$coins); // what they pay themselves was taken when it was put up
    hbHubFarmTradePutIn($state, json_decode($row[$isTaken ? 'tradeWants' : 'tradeGives'], true, 2, JSON_THROW_ON_ERROR));
}

/**
 * Puts what the player is owed from all their offers in a copy of their game, for a save slot (slots.php). The offers stay as they are.
 */
function hbHubFarmTradesPutBack(PDO $db, int $userId, array &$copy): void
{
    $statement = $db->prepare('SELECT * FROM `HBHub-FarmTrades` WHERE userId = ? AND tradeIsTest = ? ORDER BY tradeId');
    $statement->execute([$userId, (int) hbHubIsDevSite()]);
    foreach ($statement->fetchAll() as $row) {
        hbHubFarmTradeSettle($copy, $row);
    }
}

/**
 * Deletes an offer nobody took and puts what was in it back in the maker's game. False when someone has just taken it.
 */
function hbHubFarmTradeGiveBack(PDO $db, array &$state, array $row): bool
{
    $statement = $db->prepare('DELETE FROM `HBHub-FarmTrades` WHERE tradeId = ? AND tradeTakenTimestamp IS NULL');
    $statement->execute([$row['tradeId']]);
    if ($statement->rowCount() === 0) {
        return false;
    }
    hbHubFarmTradeSettle($state, $row);
    return true;
}

/**
 * Puts the other side of the player's offers that were taken in their game, and gives back the ones that were up too long. Every save
 * does this (hbHubFarmSync()).
 *
 * @return list<array{by: ?string, gives: array<string, int>, wants: array<string, int>, coins: int}> what to tell the
 *     player: who took it (null when nobody did), and the offer
 */
function hbHubFarmTradesDone(PDO $db, int $userId, array &$state): array
{
    $statement = $db->prepare('SELECT t.*, u.userName FROM `HBHub-FarmTrades` t
        LEFT JOIN `HBHub-Users` u ON u.userId = t.tradeTakerId
        WHERE t.userId = ? AND t.tradeIsTest = ? AND ' . hbHubFarmTradesDoneSql() . '
        ORDER BY t.tradeId');
    $statement->execute([$userId, (int) hbHubIsDevSite()]);
    $done = [];
    foreach ($statement->fetchAll() as $row) {
        $wants = json_decode($row['tradeWants'], true, 2, JSON_THROW_ON_ERROR);
        $coins = (int) $row['tradeCoins'];
        if ($row['tradeTakenTimestamp'] !== null) {
            $db->prepare('DELETE FROM `HBHub-FarmTrades` WHERE tradeId = ?')->execute([$row['tradeId']]);
            hbHubFarmTradeSettle($state, $row);
        } elseif (!hbHubFarmTradeGiveBack($db, $state, $row)) {
            continue; // taken just now: the next save has it
        }
        $done[] = [
            'by' => $row['tradeTakenTimestamp'] === null ? null : ($row['userName'] ?? 'Someone'),
            'gives' => (object) json_decode($row['tradeGives'], true, 2, JSON_THROW_ON_ERROR), 'wants' => (object) $wants, 'coins' => $coins,
        ];
    }
    return $done;
}

// ----- The lists

/**
 * The SQL for which rows of HBHub-FarmTrades (as t) are over: taken, or up for too long.
 */
function hbHubFarmTradesDoneSql(): string
{
    return '(t.tradeTakenTimestamp IS NOT NULL OR t.tradeTimestamp <= UTC_TIMESTAMP() - INTERVAL ' . HBHUB_FARM_TRADE_HOURS . ' HOUR)';
}

/**
 * The SQL for which rows of HBHub-FarmTrades (as t, with its maker as u) the user can take: someone else's, for anyone or for them, and
 * as in the chat not from someone they've blocked or who is banned or ghost banned. The ids are put in as numbers, so it needs no parameters.
 */
function hbHubFarmTradesOthersSql(array $user): string
{
    $userId = (int) $user['userId'];
    return 't.tradeIsTest = ' . (int) hbHubIsDevSite() . ' AND NOT ' . hbHubFarmTradesDoneSql() . '
        AND (t.tradeToUserId IS NULL OR t.tradeToUserId = ' . $userId . ')
        AND t.userId NOT IN (' . implode(',', [$userId, ...hbHubFarmChatBlockedIds($user)]) . ')
        AND u.userStatus <> ' . HBHUB_FARM_CHAT_STATUS_BANNED . ' AND u.userGhostBannedTimestamp IS NULL';
}

/**
 * Everyone the user can make an offer to, from A to Z: whoever has a farm on this site, but not those they've blocked, or who are
 * banned or ghost banned.
 *
 * @return list<array{id: int, name: string}>
 */
function hbHubFarmTradePeople(PDO $db, array $user): array
{
    $table = hbHubIsDevSite() ? '`HBHub-FarmDevSaves`' : '`HBHub-FarmSaves`'; // hbHubFarmSavesTable()
    $rows = $db->query('SELECT u.userId, u.userName FROM ' . $table . ' s
        JOIN `HBHub-Users` u ON u.userId = s.userId
        WHERE u.userStatus <> ' . HBHUB_FARM_CHAT_STATUS_BANNED . ' AND u.userGhostBannedTimestamp IS NULL
            AND u.userId NOT IN (' . implode(',', [(int) $user['userId'], ...hbHubFarmChatBlockedIds($user)]) . ')
        ORDER BY u.userNameLower')->fetchAll();
    return array_map(static fn (array $row): array => ['id' => (int) $row['userId'], 'name' => $row['userName']], $rows);
}

/**
 * The offers as the user sees them: the ones for them first, then their own, then the ones for anyone, the newest first. gives, wants and coins are
 * the maker's side, as in the table. time, when it was put up, and until are in UTC (ISO 8601).
 *
 * @return list<array{id: int, name: string, look: array{skin: ?string, hat: ?string}, isYou: bool, isForYou: bool,
 *     to: ?string, gives: object, wants: object, coins: int, time: string, until: string}>
 */
function hbHubFarmTradeOffers(PDO $db, array $user): array
{
    $userId = (int) $user['userId'];
    $rows = $db->query('SELECT t.*, t.tradeTimestamp + INTERVAL ' . HBHUB_FARM_TRADE_HOURS . ' HOUR AS tradeUntil, u.userName, o.userName AS toName
        FROM `HBHub-FarmTrades` t
        JOIN `HBHub-Users` u ON u.userId = t.userId
        LEFT JOIN `HBHub-Users` o ON o.userId = t.tradeToUserId
        WHERE (t.userId = ' . $userId . ' AND t.tradeIsTest = ' . (int) hbHubIsDevSite() . ' AND NOT ' . hbHubFarmTradesDoneSql() . ')
            OR (' . hbHubFarmTradesOthersSql($user) . ')
        ORDER BY t.tradeToUserId <=> ' . $userId . ' DESC, t.userId = ' . $userId . ' DESC, t.tradeId DESC
        LIMIT ' . HBHUB_FARM_TRADES_SHOWN)->fetchAll();
    $looks = hbHubFarmChatLooks($db, array_column($rows, 'userId'));
    return array_map(static fn (array $row): array => [
        'id' => (int) $row['tradeId'],
        'name' => $row['userName'],
        'look' => $looks[(int) $row['userId']] ?? ['skin' => null, 'hat' => null],
        'isYou' => (int) $row['userId'] === $userId,
        'isForYou' => (int) $row['tradeToUserId'] === $userId,
        'to' => $row['toName'],
        'gives' => json_decode($row['tradeGives'], false, 2, JSON_THROW_ON_ERROR),
        'wants' => json_decode($row['tradeWants'], false, 2, JSON_THROW_ON_ERROR),
        'coins' => (int) $row['tradeCoins'],
        'time' => str_replace(' ', 'T', $row['tradeTimestamp']) . 'Z',
        'until' => str_replace(' ', 'T', $row['tradeUntil']) . 'Z',
    ], $rows);
}

/**
 * What the page keeps an eye on while the offers aren't shown (navUpdates.php): count, how many of the others' offers there are, for the number on
 * the Trade button, forYou, the ones that are only for the user, and isDone, whether one of their own is over, so the page saves to get what came of it.
 *
 * @return array{count: int, forYou: list<array{id: int, name: string}>, isDone: bool}
 */
function hbHubFarmTradeNews(PDO $db, array $user): array
{
    $rows = $db->query('SELECT t.tradeId, t.tradeToUserId, u.userName FROM `HBHub-FarmTrades` t
        JOIN `HBHub-Users` u ON u.userId = t.userId
        WHERE ' . hbHubFarmTradesOthersSql($user) . '
        ORDER BY t.tradeToUserId IS NULL, t.tradeId DESC
        LIMIT ' . HBHUB_FARM_TRADES_SHOWN)->fetchAll();
    $forYou = array_filter($rows, static fn (array $row): bool => $row['tradeToUserId'] !== null);
    $statement = $db->prepare('SELECT EXISTS (SELECT 1 FROM `HBHub-FarmTrades` t WHERE t.userId = ? AND t.tradeIsTest = ? AND ' . hbHubFarmTradesDoneSql() . ')');
    $statement->execute([$user['userId'], (int) hbHubIsDevSite()]);
    return [
        'count' => count($rows),
        'forYou' => array_values(array_map(static fn (array $row): array => ['id' => (int) $row['tradeId'], 'name' => $row['userName']], $forYou)),
        'isDone' => (bool) $statement->fetchColumn(),
    ];
}
