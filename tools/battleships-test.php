<?php
// Run with php -d zend.assertions=1 tools/battleships-test.php (PDO SQLite).
require_once __DIR__ . '/../src/assets/php/games/battleships/room.php';
if (ini_get('zend.assertions') != 1) {
    throw new RuntimeException('Enable assertions with -d zend.assertions=1');
}
$db = new PDO('sqlite::memory:');
$db->exec('CREATE TABLE `HBHub-Users` (userId INTEGER PRIMARY KEY, userName TEXT);
    INSERT INTO `HBHub-Users` VALUES (1,"One"), (2,"Two"), (3,"Three");
    CREATE TABLE `HBHub-BattleshipsRooms` (roomId INTEGER PRIMARY KEY, roomType INTEGER, roomPhase INTEGER,
        roomView TEXT, roomCode TEXT UNIQUE, roomState TEXT, updatedAt TEXT);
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
$legacy = ['names' => ['One', 'Two'], 'ships' => [fleetBot(8), fleetBot(8)],
    'shots' => [[], []], 'winner' => null, 'turn' => 0];
assert(fleetView($legacy, 0)['width'] === 8);
fleetMove($legacy, 0, 63);
assert(isset($legacy['shots'][0][63]));
assert(!fleetNear(9, 10, 10) && fleetNear(88, 99, 10));
assert(fleetChoose(array_fill(0, 99, 0), 10) === 99);
foreach (['2D', '3D'] as $view) {
    $w = $view === '2D' ? 10 : 8;
    $a = ['lines' => [[0, 1], [$w, 1], [2 * $w, 1]]];
    $last = $w ** 2 - 1;
    $b = ['lines' => [[$last, -$w], [$last - 1, -1], [5, $w]]];
    foreach (['code', 'public'] as $type) {
        $host = request(1, 'create', compact('type'));
        $id = $host['id'];
        assert($host['width'] === $w);
        request(1, 'place', ['lines' => [[$w, -1], [0, 1], [5, $w]]], true);
        request(1, 'place', ['lines' => [[0, -$w], [4, 1], [5, $w]]], true);
        $rooms = request(2, 'poll')['rooms'];
        assert(count($rooms) === (int) ($type === 'public'));
        request(1, 'place', ['lines' => [[7, 1], [0, $w], [1, $w]]], true);
        request(1, 'place', ['lines' => [[0, 1], [0, $w], [1, $w]]], true);
        request(1, 'place', $a);
        request(1, 'move', ['cell' => 7], true);
        if ($type === 'code') request(2, 'join', [], true);
        $join = request(2, 'join', $type === 'code' ? ['code' => strtolower($host['code'])] : []);
        assert($join['ready'] && $join['ships'] === [] && count((array) $join['incoming']) === 0);
        request(3, 'join', ['code' => $host['code']], true);
        request(2, 'place', $b);
        request(2, 'place', $a, true);
        request(2, 'move', ['cell' => 0], true);
        request(1, 'move', ['cell' => $last + 1], true);
        $targets = fleetPlace($b['lines'], $w);
        foreach ($targets as $i => $cell) {
            $reply = request(1, 'move', compact('cell'));
            assert($reply['ships'] === fleetPlace($a['lines'], $w));
            if ($i < 8) request(2, 'move', ['cell' => 56 + $i]);
        }
        assert($reply['result'] === 'You won!');
        assert(request(2, 'poll')['result'] === 'You lost');
        request(1, 'leave');
        request(2, 'leave');
    }
    $id = request(1, 'create', ['type' => 'ai'])['id'];
    $reply = request(1, 'place', $a);
    for ($i = 0; !$reply['result'] && $i < $w ** 2; $i++) {
        $reply = request(1, 'move', ['cell' => $i]);
        assert($reply['ships'] === fleetPlace($a['lines'], $w));
    }
    assert($reply['result'] !== null);
    request(1, 'leave');
}
echo "Lobby, placement, turns and AI passed in both views.\n";
