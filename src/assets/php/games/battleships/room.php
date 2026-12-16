<?php
require_once __DIR__ . '/game.php';
require_once __DIR__ . '/results.php';
require_once __DIR__ . '/../spectators.php';

// Caller holds the transaction. Every change to a game is serialized by its room row.
function fleetRequest(PDO $db, int $user, string $name, array $data): array
{
    $query = static function (string $sql, array $args = []) use ($db): PDOStatement {
        $statement = $db->prepare($sql);
        $statement->execute($args);
        return $statement;
    };
    $now = gmdate('Y-m-d H:i:s');
    $action = $data['action'] ?? 'poll';
    $view = ($data['view'] ?? '') === '3D' ? '3D' : '2D';
    $seat = $query('SELECT roomId, seatNumber FROM `HBHub-BattleshipsSeats` WHERE userId = ?', [$user])->fetch();
    $lock = $db->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql' ? ' FOR UPDATE' : '';

    if ($action === 'watch') {
        $code = is_string($data['code'] ?? null) ? strtoupper(trim($data['code'])) : '';
        $watch = $code !== ''
            ? $query('SELECT * FROM `HBHub-BattleshipsRooms` WHERE roomCode = ? AND roomType IN (1, 2)', [$code])->fetch()
            : $query('SELECT * FROM `HBHub-BattleshipsRooms` WHERE roomId = ? AND roomType = 1', [(int) ($data['id'] ?? 0)])->fetch();
        $state = $watch ? json_decode($watch['roomState'], true, 512, JSON_THROW_ON_ERROR) : null;
        if ($seat || !$state || !hbHubGamesSpectatorsOn($state) || !$state['ships'][0] || !$state['ships'][1]) {
            throw new DomainException('This game is not available to watch.');
        }
        return fleetSpectatorView($state) + ['id' => (int) $watch['roomId'], 'view' => $watch['roomView']];
    }
    if ($seat && in_array($action, ['create', 'join'], true)) {
        $action = 'poll';
    }
    if (!$seat && $action === 'poll') {
        $query('DELETE FROM `HBHub-BattleshipsRooms` WHERE updatedAt < ?', [gmdate('Y-m-d H:i:s', time() - 86400)]);
        $list = ['rooms' => [], 'invites' => [], 'watch' => []];
        $rooms = $query('SELECT r.roomId, r.roomView, r.roomType, r.roomPhase, r.roomState, u.userName, s.seatLastSeenTimestamp
            FROM `HBHub-BattleshipsRooms` r
            JOIN `HBHub-BattleshipsSeats` s ON s.roomId = r.roomId AND s.seatNumber = 0
            JOIN `HBHub-Users` u ON u.userId = s.userId
            WHERE (roomPhase = 1 OR (roomType = 1 AND roomPhase = 2))
            ORDER BY r.roomId DESC');
        $recent = gmdate('Y-m-d H:i:s', time() - 90);
        while ($row = $rooms->fetch()) {
            $entry = ['roomId' => (int) $row['roomId'], 'roomView' => $row['roomView'], 'userName' => $row['userName']];
            $state = json_decode($row['roomState'], true, 512, JSON_THROW_ON_ERROR);
            if ((int) $row['roomPhase'] === 1 && in_array($user, $state['invites'] ?? [], true)) {
                $list['invites'][] = $entry;
            }
            if ((int) $row['roomType'] !== 1 || $row['seatLastSeenTimestamp'] < $recent) continue;
            if ((int) $row['roomPhase'] === 1) {
                $list['rooms'][] = $entry;
            } elseif (hbHubGamesSpectatorsOn($state) && $state['ships'][0] && $state['ships'][1]) {
                $list['watch'][] = $entry + ['opponent' => $state['names'][1]];
            }
        }
        return $list;
    }

    if (!$seat && $action === 'create') {
        $type = match ($data['type'] ?? '') {
            'public' => 1, 'code' => 2, 'ai' => 3,
            default => throw new DomainException('Choose a game type.'),
        };
        $alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
        $code = '';
        for ($i = 0; $i < 6; $i++) {
            $code .= $alphabet[random_int(0, strlen($alphabet) - 1)];
        }
        $width = 10;
        $depth = $view === '3D' ? 10 : 1;
        $state = ['spectators' => $type !== 3 && ($data['spectators'] ?? true) === true, 'invites' => [],
            'sizes' => FLEET_STANDARD, 'width' => $width, 'depth' => $depth, 'names' => [$name, $type === 3 ? 'AI' : null], 'ships' => [[], $type === 3 ? fleetBot($width, $depth) : []],
            'shots' => [[], []], 'winner' => null, 'turn' => 0];
        $query('INSERT INTO `HBHub-BattleshipsRooms` (roomCode, roomType, roomPhase, roomView, roomState, updatedAt)
            VALUES (?, ?, ?, ?, ?, ?)', [$code, $type, $type === 3 ? 2 : 1, $view, json_encode($state, JSON_THROW_ON_ERROR), $now]);
        $id = (int) $db->lastInsertId();
        $query('INSERT INTO `HBHub-BattleshipsSeats` (userId, roomId, seatNumber, seatLastSeenTimestamp) VALUES (?, ?, 0, ?)',
            [$user, $id, $now]);
        $seat = ['roomId' => $id, 'seatNumber' => 0];
    }

    if (!$seat && $action === 'join') {
        $code = is_string($data['code'] ?? null) ? strtoupper(trim($data['code'])) : '';
        $room = $code !== ''
            ? $query('SELECT * FROM `HBHub-BattleshipsRooms` WHERE roomCode = ? AND roomType IN (1, 2)' . $lock, [$code])->fetch()
            : $query('SELECT * FROM `HBHub-BattleshipsRooms` WHERE roomId = ? AND roomType IN (1, 2)' . $lock, [(int) ($data['id'] ?? 0)])->fetch();
        $invited = $room && in_array($user, json_decode($room['roomState'], true)['invites'] ?? [], true);
        if (!$room || ($code === '' && (int) $room['roomType'] !== 1 && !$invited) || (int) $room['roomPhase'] !== 1
            || !$query('SELECT 1 FROM `HBHub-BattleshipsSeats` WHERE roomId = ? AND seatNumber = 0', [$room['roomId']])->fetchColumn()) {
            throw new DomainException('Game unavailable. Check the code or choose another game.');
        }
        $query('INSERT INTO `HBHub-BattleshipsSeats` (userId, roomId, seatNumber, seatLastSeenTimestamp) VALUES (?, ?, 1, ?)',
            [$user, $room['roomId'], $now]);
        $seat = ['roomId' => $room['roomId'], 'seatNumber' => 1];
    } elseif (!$seat || !in_array($action, ['create', 'poll'], true) && ($data['id'] ?? null) !== (int) $seat['roomId']) {
        throw new DomainException('Game changed. Refresh the page.');
    } else {
        $room = $query('SELECT * FROM `HBHub-BattleshipsRooms` WHERE roomId = ?' . $lock, [$seat['roomId']])->fetch();
    }
    if (!$room) {
        return ['rooms' => []];
    }
    $id = (int) $room['roomId'];
    $me = (int) $seat['seatNumber'];
    $state = json_decode($room['roomState'], true, 512, JSON_THROW_ON_ERROR);
    $ai = (int) $room['roomType'] === 3;
    if ($action === 'join') {
        $state['names'][1] = $name;
        $state['invites'] = [];
    } elseif ($action === 'spectators') {
        $error = hbHubGamesSetSpectators($state, !$ai && $me === 0, $data['on'] ?? null);
        if ($error !== null) throw new DomainException($error);
    } elseif ($action === 'invite') {
        if ($ai || $me !== 0 || (int) $room['roomPhase'] !== 1) {
            throw new DomainException('Only a waiting host can invite players.');
        }
        $recipient = is_string($data['name'] ?? null) ? trim($data['name']) : '';
        $target = (int) $query('SELECT userId FROM `HBHub-Users` WHERE userName = ? AND userStatus <> 4', [$recipient])->fetchColumn();
        if (!$target || $target === $user) throw new DomainException('Choose another player by username.');
        if (in_array($target, $state['invites'] ?? [], true)) throw new DomainException('Already invited.');
        if (count($state['invites'] ?? []) >= 20) throw new DomainException('This room has reached its invitation limit.');
        $state['invites'][] = $target;
        hbHubNotify($db, $target, 'games.battleshipsInvite', $user, ['roomId' => $id]);
    } elseif ($action === 'place') {
        if ($state['ships'][$me] || $state['winner'] !== null) {
            throw new DomainException('Placement is closed.');
        }
        $state['ships'][$me] = fleetPlace($data['lines'] ?? null, $state['width'] ?? 8,
            $state['depth'] ?? 1, $state['sizes'] ?? FLEET_LEGACY);
    } elseif ($action === 'move') {
        fleetMove($state, $me, $data['cell'] ?? null);
        if ($ai && $state['winner'] === null) {
            fleetMove($state, 1, fleetChoose($state['shots'][1], $state['width'] ?? 8, $state['depth'] ?? 1));
        }
        if ($state['winner'] !== null) fleetRecord($db, $room, $state, false);
    } elseif ($action === 'leave') {
        if ($state['winner'] === null && !$ai && $state['names'][1] !== null) {
            $state['winner'] = 1 - $me;
            fleetRecord($db, $room, $state, true);
        }
        $query('DELETE FROM `HBHub-BattleshipsSeats` WHERE roomId = ? AND userId = ?', [$id, $user]);
        if (!$query('SELECT 1 FROM `HBHub-BattleshipsSeats` WHERE roomId = ?' . $lock, [$id])->fetchColumn()) {
            $query('DELETE FROM `HBHub-BattleshipsRooms` WHERE roomId = ?', [$id]);
            return ['rooms' => []];
        }
        $state['winner'] ??= 1 - $me;
    }
    $phase = $state['winner'] !== null ? 3 : ($state['names'][1] === null ? 1 : 2);
    if ($action !== 'poll') {
        $query('UPDATE `HBHub-BattleshipsRooms` SET roomState = ?, roomPhase = ?, updatedAt = ? WHERE roomId = ?',
            [json_encode($state, JSON_THROW_ON_ERROR), $phase, $now, $id]);
    }
    $query('UPDATE `HBHub-BattleshipsSeats` SET seatLastSeenTimestamp = ? WHERE userId = ? AND roomId = ?', [$now, $user, $id]);
    return $action === 'leave' ? ['rooms' => []] : fleetView($state, $me) + [
        'host' => !$ai && $me === 0, 'spectators' => hbHubGamesSpectatorsOn($state),
        'id' => $id, 'view' => $room['roomView'], 'code' => $ai ? null : $room['roomCode'],
    ];
}
