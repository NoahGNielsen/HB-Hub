<?php
// Tetris Climb's rooms in the database: opening and joining them, who sits where, and loading and saving the round
// (HBHub-ClimbRooms and HBHub-ClimbSeats). The round itself is in game.php. Built the same way as the UNO rooms
// (../uno/room.php), without invites or a chat.
//
// Who can join (hbHubClimbJoin()): between rounds, while there's a free seat: anyone a public game, and anyone with its
// code a code game. The host starts a round once there are 2 in it, bots included.
//
// Everything that changes a room goes through hbHubClimbPlay(), which locks its row first, so the players' reports are
// played one at a time whatever arrives at once. A person whose page hasn't checked in for HBHUB_CLIMB_GRACE_SECONDS
// leaves the room (they're out of the round sooner, see HBHUB_CLIMB_GONE_MS). hbHubClimbSweep() tidies up rooms nobody
// has open anymore.
require_once __DIR__ . '/../../database.php';
require_once __DIR__ . '/../../userAvatar.php';
require_once __DIR__ . '/available.php';
require_once __DIR__ . '/game.php';
require_once __DIR__ . '/results.php';

const HBHUB_CLIMB_ROOM_PUBLIC = 1; // roomType
const HBHUB_CLIMB_ROOM_CODE = 3; // the same numbers as UNO's, so invite-only games can be 2 later
const HBHUB_CLIMB_ROOM_TYPES = [HBHUB_CLIMB_ROOM_PUBLIC => 'public', HBHUB_CLIMB_ROOM_CODE => 'code'];
const HBHUB_CLIMB_ROOM_TYPE_NAMES = [HBHUB_CLIMB_ROOM_PUBLIC => 'Public game', HBHUB_CLIMB_ROOM_CODE => 'Game with a code'];
const HBHUB_CLIMB_PHASES = ['lobby' => 1, 'playing' => 2, 'ended' => 3]; // roomPhase
const HBHUB_CLIMB_ROOM_NAME_MAX = 48; // roomName column
const HBHUB_CLIMB_CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0 O 1 I L, as they look alike
const HBHUB_CLIMB_CODE_LENGTH = 6;
const HBHUB_CLIMB_AWAY_SECONDS = 10; // a page that hasn't checked in for this long counts as away
const HBHUB_CLIMB_GRACE_SECONDS = 60; // and after this long the player has left the room
const HBHUB_CLIMB_SEEN_EVERY = 2; // seconds between updates of seatLastSeenTimestamp
const HBHUB_CLIMB_SWEEP_ROOMS = 10; // the most rooms hbHubClimbSweep() tidies at once
const HBHUB_CLIMB_LOBBY_ROOMS = 50;
const HBHUB_CLIMB_LOBBY_WATCH = 20;

/**
 * The room the user sits in, or null.
 *
 * @return ?array{roomId: int, seat: int}
 */
function hbHubClimbUserSeat(PDO $db, int $userId): ?array
{
    $statement = $db->prepare('SELECT roomId, seatNumber FROM `HBHub-ClimbSeats` WHERE userId = ?');
    $statement->execute([$userId]);
    $seat = $statement->fetch();
    return $seat !== false ? ['roomId' => (int) $seat['roomId'], 'seat' => (int) $seat['seatNumber']] : null;
}

/**
 * Opens a room with the user as its host, in seat 1, and returns its id. Throws a PDOException with the duplicate key
 * error (1062) when they already sit in one. A code another room already has is tried again with another one.
 */
function hbHubClimbCreateRoom(PDO $db, int $userId, string $userName, string $name, int $type): int
{
    $state = hbHubClimbNewState();
    hbHubClimbAddPlayer($state, hbHubClimbNewPlayer(1, $userId, $userName));

    $db->beginTransaction();
    try {
        for ($attempt = 1; ; $attempt++) {
            try {
                $db->prepare('INSERT INTO `HBHub-ClimbRooms` (roomName, roomType, roomCode, roomHostUserId, roomPhase, roomState, roomCreatedTimestamp)
                    VALUES (?, ?, ?, ?, ?, ?, UTC_TIMESTAMP())')
                    ->execute([$name, $type, hbHubClimbNewCode(), $userId, HBHUB_CLIMB_PHASES['lobby'], json_encode($state, JSON_THROW_ON_ERROR)]);
                break;
            } catch (PDOException $e) {
                if (($e->errorInfo[1] ?? null) !== 1062 || !str_contains($e->getMessage(), 'roomCode') || $attempt >= 5) {
                    throw $e;
                }
            }
        }
        $roomId = (int) $db->lastInsertId();
        hbHubClimbInsertSeat($db, $roomId, $userId, 1);
        $db->commit();
        return $roomId;
    } catch (Throwable $e) {
        $db->rollBack();
        throw $e;
    }
}

function hbHubClimbInsertSeat(PDO $db, int $roomId, int $userId, int $seat): void
{
    $db->prepare('INSERT INTO `HBHub-ClimbSeats` (roomId, userId, seatNumber, seatJoinedTimestamp, seatLastSeenTimestamp)
        VALUES (?, ?, ?, UTC_TIMESTAMP(), UTC_TIMESTAMP())')
        ->execute([$roomId, $userId, $seat]);
}

function hbHubClimbNewCode(): string
{
    $code = '';
    for ($i = 0; $i < HBHUB_CLIMB_CODE_LENGTH; $i++) {
        $code .= HBHUB_CLIMB_CODE_LETTERS[random_int(0, strlen(HBHUB_CLIMB_CODE_LETTERS) - 1)];
    }
    return $code;
}

/**
 * A join code as typed in: any case, spaces and dashes left out. Null when it can't be one of the codes.
 */
function hbHubClimbCleanCode(mixed $code): ?string
{
    if (!is_string($code)) {
        return null;
    }
    $code = strtoupper(preg_replace('~[\s-]+~', '', $code) ?? '');
    return strlen($code) === HBHUB_CLIMB_CODE_LENGTH && strspn($code, HBHUB_CLIMB_CODE_LETTERS) === HBHUB_CLIMB_CODE_LENGTH
        ? $code
        : null;
}

/**
 * The name for a new game as typed in, on one line and cut to fit. Without one it's "Alice's game".
 */
function hbHubClimbRoomName(mixed $name, string $userName): string
{
    $name = is_string($name) ? trim(preg_replace('~[\p{Cc}\s]+~u', ' ', $name) ?? '') : '';
    if ($name === '') {
        $suffix = '\'s game';
        return mb_substr($userName, 0, HBHUB_CLIMB_ROOM_NAME_MAX - mb_strlen($suffix)) . $suffix;
    }
    return mb_substr($name, 0, HBHUB_CLIMB_ROOM_NAME_MAX);
}

/**
 * The room with its state (roomState decoded into 'state'), or null when there's no such room. With $lock it's locked
 * until the transaction ends - only hbHubClimbPlay() does that.
 */
function hbHubClimbRoom(PDO $db, int $roomId, bool $lock = false): ?array
{
    $statement = $db->prepare('SELECT roomId, roomName, roomType, roomCode, roomHostUserId, roomState
        FROM `HBHub-ClimbRooms` WHERE roomId = ?' . ($lock ? ' FOR UPDATE' : ''));
    $statement->execute([$roomId]);
    $room = $statement->fetch();
    if ($room === false) {
        return null;
    }
    $room['roomId'] = (int) $room['roomId'];
    $room['roomType'] = (int) $room['roomType'];
    $room['roomHostUserId'] = $room['roomHostUserId'] !== null ? (int) $room['roomHostUserId'] : null;
    $room['state'] = json_decode($room['roomState'], true, 512, JSON_THROW_ON_ERROR);
    unset($room['roomState']);
    return $room;
}

function hbHubClimbRoomIdByCode(PDO $db, string $code): ?int
{
    $statement = $db->prepare('SELECT roomId FROM `HBHub-ClimbRooms` WHERE roomCode = ?');
    $statement->execute([$code]);
    $roomId = $statement->fetchColumn();
    return $roomId !== false ? (int) $roomId : null;
}

/**
 * The room with the code (as typed in or sent) when it can be watched: it's there and spectator mode is on. Null otherwise.
 */
function hbHubClimbWatchedRoom(PDO $db, mixed $code): ?array
{
    $code = hbHubClimbCleanCode($code);
    $roomId = $code !== null ? hbHubClimbRoomIdByCode($db, $code) : null;
    $room = $roomId !== null ? hbHubClimbRoom($db, $roomId) : null;
    return $room !== null && hbHubGamesSpectatorsOn($room['state']) ? $room : null;
}

/**
 * The people in the room, in seat order (bots have no seat row), and how long since their page last checked in.
 *
 * @return list<array{userId: int, idleSeconds: int}>
 */
function hbHubClimbSeats(PDO $db, int $roomId): array
{
    // The time is worked out by the database, so PHP's time zone doesn't matter
    $statement = $db->prepare('SELECT userId, TIMESTAMPDIFF(SECOND, seatLastSeenTimestamp, UTC_TIMESTAMP()) AS idleSeconds
        FROM `HBHub-ClimbSeats` WHERE roomId = ? ORDER BY seatNumber');
    $statement->execute([$roomId]);
    return array_map(static fn(array $seat): array => ['userId' => (int) $seat['userId'], 'idleSeconds' => (int) $seat['idleSeconds']],
        $statement->fetchAll());
}

/**
 * Notes that the user's page is open. Only every few seconds, not on every check-in.
 */
function hbHubClimbTouchSeat(PDO $db, int $userId): void
{
    $db->prepare('UPDATE `HBHub-ClimbSeats` SET seatLastSeenTimestamp = UTC_TIMESTAMP()
        WHERE userId = ? AND seatLastSeenTimestamp <= UTC_TIMESTAMP() - INTERVAL ' . HBHUB_CLIMB_SEEN_EVERY . ' SECOND')
        ->execute([$userId]);
}

/**
 * Locks the room, runs $action on it (if any), moves the round on to now, takes out whoever has been gone for the grace
 * period, stores the results of a round that just ended, and saves the room when anything changed. A room nobody is left
 * in is deleted. Returns [room, seats, what $action returned, what $view returned], or null when the room is gone (deleted
 * just now, too).
 *
 * $action (array &$room, array &$seats, int $now): mixed comes first, so a report that was on its way when the time ran out
 * still counts. $view (array &$room, array $seats, mixed $result, int $now): mixed is last, and can still change the state.
 */
function hbHubClimbPlay(PDO $db, int $roomId, ?callable $action = null, ?callable $view = null): ?array
{
    for ($attempt = 1; ; $attempt++) {
        $db->beginTransaction();
        try {
            $room = hbHubClimbRoom($db, $roomId, true);
            if ($room === null) {
                $db->rollBack();
                return null;
            }
            $seats = hbHubClimbSeats($db, $roomId);
            $before = [$room['state'], $room['roomHostUserId']];
            $now = hbHubClimbNowMs(); // after the wait for the lock

            $result = $action !== null ? $action($room, $seats, $now) : null;
            foreach ($seats as $seat) {
                if ($seat['idleSeconds'] >= HBHUB_CLIMB_GRACE_SECONDS) {
                    hbHubClimbRemoveSeat($db, $room, $seats, $seat['userId'], true, $now);
                }
            }
            hbHubClimbAdvance($room['state'], $now);
            hbHubClimbRecordResults($db, $room);

            if ($seats === []) {
                $db->prepare('DELETE FROM `HBHub-ClimbRooms` WHERE roomId = ?')->execute([$roomId]);
                $db->commit();
                return null;
            }
            if (!in_array($room['roomHostUserId'], array_column($seats, 'userId'), true)) {
                $room['roomHostUserId'] = $seats[0]['userId'];
            }
            $answer = $view !== null ? $view($room, $seats, $result, $now) : null;
            if ([$room['state'], $room['roomHostUserId']] !== $before) {
                $db->prepare('UPDATE `HBHub-ClimbRooms` SET roomPhase = ?, roomState = ?, roomHostUserId = ? WHERE roomId = ?')
                    ->execute([HBHUB_CLIMB_PHASES[$room['state']['phase']], json_encode($room['state'], JSON_THROW_ON_ERROR),
                        $room['roomHostUserId'], $roomId]);
            }
            $db->commit();
            return [$room, $seats, $result, $answer];
        } catch (Throwable $e) {
            if ($db->inTransaction()) {
                $db->rollBack();
            }
            // Two requests waiting on each other's locks: MySQL gives up on one, which can just try again
            if ($e instanceof PDOException && in_array($e->errorInfo[1] ?? null, [1205, 1213], true) && $attempt < 3) {
                continue;
            }
            throw $e;
        }
    }
}

/**
 * Whether just looking at the room has to go through hbHubClimbPlay(): the round has stood still for a while, someone has
 * been gone for the grace period, or the host isn't there.
 */
function hbHubClimbNeedsPlay(array $room, array $seats): bool
{
    return hbHubClimbIsDue($room['state'], hbHubClimbNowMs())
        || !in_array($room['roomHostUserId'], array_column($seats, 'userId'), true)
        || max([0, ...array_column($seats, 'idleSeconds')]) >= HBHUB_CLIMB_GRACE_SECONDS;
}

/**
 * Sits the user down in the room, when they may (see the top). $hasCode says they typed in its code. Returns null when
 * they sat down, otherwise why not.
 */
function hbHubClimbJoin(PDO $db, int $userId, string $userName, int $roomId, bool $hasCode): ?string
{
    $alreadyIn = 'You\'re already in a game of Tetris Climb. Leave it first.';
    if (hbHubClimbUserSeat($db, $userId) !== null) {
        return $alreadyIn;
    }
    try {
        $played = hbHubClimbPlay($db, $roomId, static function (array &$room, array &$seats) use ($db, $userId, $userName, $hasCode): ?string {
            if ($room['state']['phase'] === 'playing') {
                return 'That round is being played. You can join once it\'s over, or watch it until then.';
            }
            if ($room['roomType'] !== HBHUB_CLIMB_ROOM_PUBLIC && !$hasCode) {
                return 'That game can only be joined with its code.';
            }
            $free = hbHubClimbFreeSeats($room['state']);
            if ($free === []) {
                return 'That game is full.';
            }
            hbHubClimbAddPlayer($room['state'], hbHubClimbNewPlayer($free[0], $userId, $userName));
            hbHubClimbInsertSeat($db, $room['roomId'], $userId, $free[0]);
            $seats[] = ['userId' => $userId, 'idleSeconds' => 0];
            return null;
        });
    } catch (PDOException $e) {
        if (($e->errorInfo[1] ?? null) === 1062) {
            return $alreadyIn; // sat down in another tab meanwhile
        }
        throw $e;
    }
    return $played !== null ? $played[2] : 'That game isn\'t there anymore.';
}

/**
 * Takes the user out of the room, and out of the round when they're still up in it. When the host leaves, the next person
 * in seat order becomes the host (hbHubClimbPlay()). $isGone says their page just stopped checking in.
 */
function hbHubClimbRemoveSeat(PDO $db, array &$room, array &$seats, int $userId, bool $isGone, int $now): void
{
    $db->prepare('DELETE FROM `HBHub-ClimbSeats` WHERE roomId = ? AND userId = ?')->execute([$room['roomId'], $userId]);
    $seats = array_values(array_filter($seats, static fn(array $other): bool => $other['userId'] !== $userId));
    hbHubClimbDrop($room['state'], $userId, $isGone, $now);
}

/**
 * Takes the user out of the room they're in, if any.
 */
function hbHubClimbLeave(PDO $db, int $userId): void
{
    $seat = hbHubClimbUserSeat($db, $userId);
    if ($seat !== null) {
        hbHubClimbPlay($db, $seat['roomId'], static function (array &$room, array &$seats, int $now) use ($db, $userId): void {
            hbHubClimbRemoveSeat($db, $room, $seats, $userId, false, $now);
        });
    }
}

/**
 * Tidies up rooms nobody has open anymore, a few at a time: from the lobby and the nightly clean-up. A room someone has
 * open does this itself.
 */
function hbHubClimbSweep(PDO $db): void
{
    $stale = $db->query('SELECT DISTINCT roomId FROM `HBHub-ClimbSeats`
        WHERE seatLastSeenTimestamp <= UTC_TIMESTAMP() - INTERVAL ' . HBHUB_CLIMB_GRACE_SECONDS . ' SECOND
        LIMIT ' . HBHUB_CLIMB_SWEEP_ROOMS)->fetchAll(PDO::FETCH_COLUMN);
    $empty = $db->query('SELECT r.roomId FROM `HBHub-ClimbRooms` r
        WHERE NOT EXISTS (SELECT 1 FROM `HBHub-ClimbSeats` s WHERE s.roomId = r.roomId)
        LIMIT ' . HBHUB_CLIMB_SWEEP_ROOMS)->fetchAll(PDO::FETCH_COLUMN);
    foreach (array_unique([...$stale, ...$empty]) as $roomId) {
        try {
            hbHubClimbPlay($db, (int) $roomId);
        } catch (PDOException $e) {
            error_log('Tetris Climb: could not tidy room ' . $roomId . ': ' . $e->getMessage()); // the next visit tries again
        }
    }
}

/**
 * The public games that can be joined, for the lobby: the fullest first. Bots take up seats too.
 *
 * @return list<array{id: int, name: string, host: ?string, players: int, seats: int, settings: string}>
 */
function hbHubClimbPublicRooms(PDO $db): array
{
    $statement = $db->prepare('SELECT r.roomId, r.roomName, u.userName AS hostName, r.roomState->>\'$.settings.minutes\' AS minutes,
            JSON_LENGTH(r.roomState->\'$.players\') AS players
        FROM `HBHub-ClimbRooms` r
        LEFT JOIN `HBHub-Users` u ON u.userId = r.roomHostUserId
        WHERE r.roomType = ? AND r.roomPhase IN (?, ?) AND EXISTS (SELECT 1 FROM `HBHub-ClimbSeats` s WHERE s.roomId = r.roomId)
        HAVING players < ?
        ORDER BY players DESC, r.roomId DESC
        LIMIT ' . HBHUB_CLIMB_LOBBY_ROOMS);
    $statement->execute([HBHUB_CLIMB_ROOM_PUBLIC, HBHUB_CLIMB_PHASES['lobby'], HBHUB_CLIMB_PHASES['ended'], HBHUB_CLIMB_MAX_PLAYERS]);
    return array_map(static fn(array $room): array => [
        'id' => (int) $room['roomId'],
        'name' => $room['roomName'],
        'host' => $room['hostName'],
        'players' => (int) $room['players'],
        'seats' => HBHUB_CLIMB_MAX_PLAYERS,
        'settings' => (int) $room['minutes'] . ' min',
    ], $statement->fetchAll());
}

/**
 * The public games being played that can be watched, for the lobby (lobbyWatch.js): the newest first.
 *
 * @return list<array{id: int, code: string, name: string, players: list<string>, tags: list<string>}>
 */
function hbHubClimbWatchRooms(PDO $db): array
{
    $statement = $db->prepare('SELECT roomId, roomCode, roomName, roomState->\'$.players[*].name\' AS players, roomState->>\'$.settings.minutes\' AS minutes
        FROM `HBHub-ClimbRooms`
        WHERE roomType = ? AND roomPhase = ? AND roomState->>\'$.spectators\' = \'true\'
        ORDER BY roomId DESC
        LIMIT ' . HBHUB_CLIMB_LOBBY_WATCH);
    $statement->execute([HBHUB_CLIMB_ROOM_PUBLIC, HBHUB_CLIMB_PHASES['playing']]);
    return array_map(static fn(array $room): array => [
        'id' => (int) $room['roomId'],
        'code' => $room['roomCode'],
        'name' => $room['roomName'],
        'players' => json_decode($room['players'] ?? 'null', true) ?? [],
        'tags' => [(int) $room['minutes'] . ' min'],
    ], $statement->fetchAll());
}

/**
 * The names and profile pictures of the users, by userId.
 *
 * @param list<int> $userIds
 * @return array<int, array{name: string, avatar: ?string}>
 */
function hbHubClimbPeople(PDO $db, array $userIds): array
{
    $userIds = array_values(array_unique(array_filter($userIds)));
    if ($userIds === []) {
        return [];
    }
    $statement = $db->prepare('SELECT userId, userName, userAvatarAttachmentId FROM `HBHub-Users`
        WHERE userId IN (' . implode(', ', array_fill(0, count($userIds), '?')) . ')');
    $statement->execute($userIds);
    $people = [];
    foreach ($statement->fetchAll() as $user) {
        $userId = (int) $user['userId'];
        $people[$userId] = ['name' => $user['userName'],
            'avatar' => hbHubAvatarUrl($userId, $user['userAvatarAttachmentId'] !== null ? (int) $user['userAvatarAttachmentId'] : null)];
    }
    return $people;
}
