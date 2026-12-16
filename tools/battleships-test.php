<?php
// Run with php -d zend.assertions=1 tools/battleships-test.php (PDO SQLite).
require_once __DIR__ . '/../src/assets/php/games/battleships/room.php';
if (ini_get('zend.assertions') != 1) {
    throw new RuntimeException('Enable assertions with -d zend.assertions=1');
}
function hbHubNotify(PDO $db, int $userId, string $type, int $from, array $data): void
{
    assert($type === 'games.battleshipsInvite' && $userId === 2 && $from === 1);
}
$db = new PDO('sqlite::memory:');
$db->exec('CREATE TABLE `HBHub-Users` (userId INTEGER PRIMARY KEY, userName TEXT, userStatus INTEGER DEFAULT 1, userSettings TEXT);
    INSERT INTO `HBHub-Users` (userId,userName) VALUES (1,"One"), (2,"Two"), (3,"Three");
    CREATE TABLE `HBHub-BattleshipsRooms` (roomId INTEGER PRIMARY KEY AUTOINCREMENT, roomType INTEGER, roomPhase INTEGER,
        roomView TEXT, roomCode TEXT UNIQUE, roomState TEXT, updatedAt TEXT);
    CREATE TABLE `HBHub-BattleshipsResults` (roomId INTEGER, userId INTEGER, roomView TEXT, playerWon INTEGER, shots INTEGER, PRIMARY KEY(roomId,userId));
    CREATE TABLE `HBHub-BattleshipsSeats` (userId INTEGER PRIMARY KEY, roomId INTEGER, seatNumber INTEGER,
        seatLastSeenTimestamp TEXT, UNIQUE(roomId, seatNumber))');

function request(int $user, string $action, array $params = [], bool $reject = false): array
{
    global $db, $view, $id;
    $db->beginTransaction();
    try {
        $reply = fleetRequest($db, $user, "Player$user", $params + compact('action', 'view', 'id'));
        $db->commit();
        assert(!$reject, "Unexpected acceptance of $action");
        return $reply;
    } catch (DomainException $e) {
        $db->rollBack();
        assert($reject, $e->getMessage());
        return [];
    }
}

$id = 0;
// Rooms created before the 10x10 update have no width in their saved state.
$legacy = ['names' => ['One', 'Two'], 'ships' => [fleetBot(8, 1, FLEET_LEGACY), fleetBot(8, 1, FLEET_LEGACY)],
    'shots' => [[], []], 'winner' => null, 'turn' => 0];
assert(fleetView($legacy, 0)['width'] === 8);
fleetMove($legacy, 0, 63);
assert(isset($legacy['shots'][0][63]));
assert(!fleetNear(9, 10, 10) && fleetNear(88, 99, 10));
assert(fleetChoose(array_fill(0, 99, 0), 10) === 99);
assert(fleetChoose(array_fill(0, 999, 0), 10, 10) === 999);
assert(fleetNear(444, 555, 10) && !fleetNear(99, 100, 10) && !fleetNear(0, 200, 10));
$volume = ['width' => 10, 'depth' => 10, 'turn' => 0, 'winner' => null, 'shots' => [[], []],
    'ships' => [fleetBot(10, 10, FLEET_LEGACY), fleetPlace([[333, 1], [555, 100], [999, -1]], 10, 10, FLEET_LEGACY)]];
fleetMove($volume, 0, 444);
assert($volume['shots'][0][444] === 4); // Three sections above, one below.
foreach (['2D', '3D'] as $view) {
    $w = 10;
    $depth = $view === '3D' ? 10 : 1;
    $a = ['lines' => [[0, 1], [$w, 1], [2 * $w, 1], [30, 1], [40, 1]]];
    $last = $w ** 2 * $depth - 1;
    $b = ['lines' => [[$last, $depth > 1 ? -100 : -$w], [$last - 1, -1], [5, $w], [30, 1], [40, 1]]];
    foreach (['code', 'public'] as $type) {
        $host = request(1, 'create', compact('type'));
        $id = $host['id'];
        assert($host['width'] === $w && $host['depth'] === $depth);
        request(1, 'place', ['lines' => [[0, 100], [100, 1], [5, $w], [30, 1], [40, 1]]], true);
        request(1, 'place', ['lines' => [[0, -100], [10, 1], [5, $w], [30, 1], [40, 1]]], true);
        request(1, 'place', ['lines' => [[800, 100], [0, 1], [5, $w], [30, 1], [40, 1]]], true);
        request(1, 'place', ['lines' => [[90, 10], [0, 1], [5, $w], [30, 1], [40, 1]]], true);
        request(1, 'place', ['lines' => [[$w, -1], [0, 1], [5, $w], [30, 1], [40, 1]]], true);
        request(1, 'place', ['lines' => [[0, -$w], [4, 1], [5, $w], [30, 1], [40, 1]]], true);
        assert($host['sizes'] === [5, 4, 3, 3, 2]);
        request(1, 'place', ['lines' => array_slice($a['lines'], 0, 3)], true);
        $otherView = $view === '3D' ? '2D' : '3D';
        $rooms = request(2, 'poll', ['view' => $otherView])['rooms'];
        if ($type === 'public') assert($rooms[0]['roomView'] === $view);
        assert(count($rooms) === (int) ($type === 'public'));
        request(1, 'place', ['lines' => [[7, 1], [0, $w], [1, $w], [33, 1], [43, 1]]], true);
        request(1, 'place', ['lines' => [[0, 1], [0, $w], [1, $w], [33, 1], [43, 1]]], true);
        request(1, 'invite', ['name' => 'Two']);
        request(1, 'invite', ['name' => 'Two'], true);
        assert(count(request(2, 'poll')['invites']) === 1);
        assert(request(3, 'poll')['invites'] === []);
        request(1, 'place', $a);
        request(1, 'move', ['cell' => 7], true);
        if ($type === 'code') request(3, 'join', [], true);
        $join = request(2, 'join', $type === 'code' ? ['code' => strtolower($host['code']), 'view' => $otherView] : []);
        assert($join['view'] === $view && $join['ready'] && $join['ships'] === [] && count((array) $join['incoming']) === 0);
        request(3, 'join', ['code' => $host['code']], true);
        $watch = ['code' => $host['code']];
        request(3, 'watch', $watch, true);
        request(2, 'place', $b);
        request(2, 'watch', $watch, true);
        request(2, 'spectators', ['on' => 'off'], true);
        request(1, 'spectators', ['on' => 'off']);
        request(3, 'watch', $watch, true);
        request(1, 'spectators', ['on' => 'on']);
        assert(count(request(3, 'poll')['watch']) === (int) ($type === 'public'));
        if ($type === 'code') request(3, 'watch', [], true);
        request(3, 'move', ['cell' => 44], true);
        request(2, 'place', $a, true);
        request(2, 'move', ['cell' => 0], true);
        request(1, 'move', ['cell' => $last + 1], true);
        $targets = fleetPlace($b['lines'], $w, $depth);
        foreach ($targets as $i => $cell) {
            $reply = request(1, 'move', compact('cell'));
            assert($reply['ships'] === fleetPlace($a['lines'], $w, $depth));
            assert($reply['lastShot']['outcome'] === (in_array($i, [4, 8, 11, 14, 16]) ? 'Sunk!' : 'Hit'));
            assert(($reply['result'] !== null) === ($i === 16));
            $public = request(3, 'watch', $watch);
            assert(!isset($public['ships']) && !isset($public['sunk']) && !isset($public['code']));
            assert(count((array) $reply['sunk']) === count(array_filter([4,8,11,14,16], fn ($end) => $i >= $end)));
            if ($i > 0) assert(((array) $public['incoming'])[56] === 'miss');
            if ($i < 16) request(2, 'move', ['cell' => 56 + $i]);
        }
        assert($reply['result'] === 'You won!');
        assert(request(2, 'poll')['result'] === 'You lost');
        request(1, 'leave');
        request(2, 'leave');
    }
    $id = request(1, 'create', ['type' => 'ai'])['id'];
    $reply = request(1, 'place', $a);
    for ($i = 0; !$reply['result'] && $i < $w ** 2 * $depth; $i++) {
        $reply = request(1, 'move', ['cell' => $i]);
        assert($reply['ships'] === fleetPlace($a['lines'], $w, $depth));
    }
    assert($reply['result'] !== null);
    request(1, 'leave');
}
assert((int) $db->query('SELECT COUNT(*) FROM `HBHub-BattleshipsResults`')->fetchColumn() === 8);
$id = request(1, 'create', ['type' => 'code'])['id'];
request(1, 'invite', ['name' => 'Two']);
request(2, 'join');
request(1, 'place', $a);
request(2, 'place', $b);
request(1, 'move', ['cell' => 33]);
request(2, 'move', ['cell' => 43]);
request(1, 'leave');
request(2, 'leave');
assert((int) $db->query('SELECT COUNT(*) FROM `HBHub-BattleshipsResults` WHERE shots IS NULL')->fetchColumn() === 2);
echo "Lobby, placement, turns and AI passed in both views.\n";
